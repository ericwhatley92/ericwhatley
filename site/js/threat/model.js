// model.js: the logic behind /threat-model. A data-flow diagram (processes, data stores, external
// entities, flows, trust boundaries), which flows cross a boundary, STRIDE prompts for those flows,
// and Markdown/JSON export. Everything stays in the browser.

export const TYPES = {
  external: { name: 'External entity', hint: 'A person or system outside your control.' },
  process: { name: 'Process', hint: 'Code you run: a service, a function, a job.' },
  store: { name: 'Data store', hint: 'Where data rests: a database, a bucket, a queue, a file.' },
};
export const TRUST = { untrusted: 'Untrusted', partial: 'Partly trusted', trusted: 'Trusted' };
const TRUST_RANK = { internet: 0, untrusted: 0, partial: 1, trusted: 2 };

export const STRIDE = {
  S: { name: 'Spoofing', prop: 'authentication', d: 'Pretending to be someone or something else.' },
  T: { name: 'Tampering', prop: 'integrity', d: 'Changing data or code without permission.' },
  R: { name: 'Repudiation', prop: 'non-repudiation', d: 'Denying you did something, with no way to prove otherwise.' },
  I: { name: 'Information disclosure', prop: 'confidentiality', d: 'Exposing data to someone who shouldn’t see it.' },
  D: { name: 'Denial of service', prop: 'availability', d: 'Making the system unavailable or too slow to use.' },
  E: { name: 'Elevation of privilege', prop: 'authorization', d: 'Getting abilities you weren’t granted.' },
};

// ── geometry: which boundaries contain an element (by its center), innermost last
export function boundariesOf(m, el) {
  return m.boundaries.filter((b) => el.x >= b.x && el.x <= b.x + b.w && el.y >= b.y && el.y <= b.y + b.h)
    .sort((a, b) => b.w * b.h - a.w * a.h);
}
export const zoneName = (m, el) => boundariesOf(m, el).at(-1)?.name ?? 'Internet / outside';
const trustOf = (m, el) => { const b = boundariesOf(m, el).at(-1); return b ? TRUST_RANK[b.trust] : 0; };

// a flow crosses a boundary when its ends sit in different sets of boundaries
export function crossings(m, f) {
  const a = m.elements.find((e) => e.id === f.from), b = m.elements.find((e) => e.id === f.to);
  if (!a || !b) return [];
  const A = new Set(boundariesOf(m, a).map((x) => x.id)), B = new Set(boundariesOf(m, b).map((x) => x.id));
  return m.boundaries.filter((x) => A.has(x.id) !== B.has(x.id));
}

// ── STRIDE prompts for every flow that crosses a trust boundary
export function threats(m) {
  const out = [];
  const el = (id) => m.elements.find((e) => e.id === id);
  for (const f of m.flows) {
    const cross = crossings(m, f);
    if (!cross.length) continue;
    const src = el(f.from), dst = el(f.to), what = f.label || 'this data';
    const inbound = trustOf(m, dst) > trustOf(m, src);
    const P = (gap) => (gap && inbound ? 'high' : gap || inbound ? 'medium' : 'low');
    const t = (cat, target, q, gap, ideas) => out.push({ id: `${f.id}:${cat}`, flow: f.id, cat, target, q, gap, priority: P(gap), ideas });
    t('S', dst.name, `Can ${dst.name} be sure “${what}” really comes from ${src.name}?`, !f.auth,
      f.auth ? ['Check how credentials are issued, stored and rotated.'] : ['Authenticate the sender: mutual TLS, signed tokens or API keys.', 'Never trust an identity claimed in the payload itself.']);
    t('T', what, `Could someone change “${what}” between ${src.name} and ${dst.name}?`, !f.encrypted,
      f.encrypted ? ['TLS protects the wire; consider signing data that is stored and forwarded.'] : ['Use TLS for the connection.', 'Validate on the receiving side; don’t rely on the sender’s checks.']);
    if (src.type === 'external') t('R', src.name, `If ${src.name} later denies sending “${what}”, can you prove it did?`, false,
      ['Log who did what and when, at the receiver, somewhere the sender can’t edit.', 'Keep enough detail to reconstruct a dispute.']);
    t('I', what, `Could “${what}” leak, in transit, in logs or in error messages?`, !f.encrypted || /pass|secret|card|token|key|ssn|health|personal|pii/i.test(what) && !f.encrypted,
      ['Encrypt in transit.', 'Keep secrets and personal data out of logs, URLs and error pages.', 'Send only the fields the receiver needs.']);
    t('D', dst.name, `Can ${src.name} overwhelm ${dst.name}, by volume or with input that’s slow to process?`, false,
      ['Rate limits and quotas per caller.', 'Timeouts, size limits and queues in front of slow work.']);
    if (dst.type === 'process') t('E', dst.name, `Could input from ${src.name} make ${dst.name} do something ${src.name} isn’t allowed to?`, inbound,
      ['Validate and parameterize all input (injection, deserialization, path traversal).', 'Check authorization on every request, not just at login.', 'Run with the least privilege the job needs.']);
    if (dst.type === 'store') t('E', dst.name, `Can ${src.name} read or write more of ${dst.name} than it should?`, inbound,
      ['Give each caller its own credentials, scoped to what it needs.', 'Encrypt sensitive data at rest.']);
  }
  const rank = { high: 0, medium: 1, low: 2 };
  return out.sort((a, b) => rank[a.priority] - rank[b.priority]);
}

// sanity checks on the diagram itself
export function lint(m) {
  const out = [];
  const used = new Set(m.flows.flatMap((f) => [f.from, f.to]));
  for (const e of m.elements) if (!used.has(e.id)) out.push(`${e.name} has no data flows. Connect it, or remove it.`);
  for (const f of m.flows) {
    const a = m.elements.find((e) => e.id === f.from), b = m.elements.find((e) => e.id === f.to);
    if (a?.type === 'store' && b?.type === 'store') out.push(`“${f.label}” goes from one data store straight to another. Data only moves through a process: what code does the copying?`);
    if (a?.type === 'external' && b?.type === 'external') out.push(`“${f.label}” runs between two external entities. That happens outside your system, so it isn’t yours to model.`);
  }
  if (!m.boundaries.length) out.push('There are no trust boundaries, so nothing crosses one. Draw a box around the parts you control.');
  return out;
}

// ── export
export function toMarkdown(m, th, status) {
  const el = (id) => m.elements.find((e) => e.id === id);
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const L = [`# Threat model: ${m.title || 'Untitled system'}`, '', `_Generated ${new Date().toISOString().slice(0, 10)} with the Threat Modeler at ericwhatley.com/threat-model._`, ''];
  if (m.notes) L.push(m.notes, '');
  L.push('## Elements', '', '| Name | Type | Zone |', '|---|---|---|', ...m.elements.map((e) => `| ${esc(e.name)} | ${TYPES[e.type].name} | ${esc(zoneName(m, e))} |`), '');
  L.push('## Trust boundaries', '', ...(m.boundaries.length ? m.boundaries.map((b) => `- **${esc(b.name)}** (${TRUST[b.trust]})`) : ['- None']), '');
  L.push('## Data flows', '', '| From | To | Data | Encrypted | Authenticated | Crosses |', '|---|---|---|---|---|---|',
    ...m.flows.map((f) => `| ${esc(el(f.from)?.name)} | ${esc(el(f.to)?.name)} | ${esc(f.label)} | ${f.encrypted ? 'yes' : '**no**'} | ${f.auth ? 'yes' : '**no**'} | ${crossings(m, f).map((b) => esc(b.name)).join(', ') || '-'} |`), '');
  const n = (s) => th.filter((x) => (status[x.id]?.s ?? 'open') === s).length;
  L.push('## Threats (STRIDE, boundary-crossing flows)', '', `${th.length} prompts: ${n('open')} open, ${n('mitigated')} mitigated, ${n('accepted')} accepted, ${n('na')} not applicable.`, '',
    '| Priority | STRIDE | Flow | Question | Status | Notes |', '|---|---|---|---|---|---|',
    ...th.map((x) => { const f = m.flows.find((y) => y.id === x.flow); return `| ${x.priority} | ${STRIDE[x.cat].name} | ${esc(el(f.from)?.name)} → ${esc(el(f.to)?.name)} | ${esc(x.q)} | ${STATUS[status[x.id]?.s ?? 'open']} | ${esc(status[x.id]?.note)} |`; }), '');
  return L.join('\n');
}
export const STATUS = { open: 'Open', mitigated: 'Mitigated', accepted: 'Accepted risk', na: 'Not applicable' };

export function toJSON(m, status) { return JSON.stringify({ format: 'ericwhatley-threat-model', version: 1, model: m, status }, null, 2); }
export function fromJSON(text) {
  let o;
  try { o = JSON.parse(text); } catch (e) { throw new Error(`Not valid JSON (${e.message}).`); }
  const m = o.model ?? o;
  if (!Array.isArray(m.elements) || !Array.isArray(m.flows)) throw new Error('This JSON doesn’t look like a threat model exported from this page.');
  const num = (v, d) => (Number.isFinite(+v) ? +v : d);
  const str = (v, n = 80) => String(v ?? '').slice(0, n);
  const clean = {
    title: str(m.title, 120), notes: str(m.notes, 2000),
    elements: m.elements.filter((e) => TYPES[e.type]).slice(0, 80).map((e) => ({ id: str(e.id, 20), type: e.type, name: str(e.name), x: num(e.x, 100), y: num(e.y, 100) })),
    boundaries: (m.boundaries ?? []).slice(0, 30).map((b) => ({ id: str(b.id, 20), name: str(b.name), trust: TRUST[b.trust] ? b.trust : 'trusted', x: num(b.x, 50), y: num(b.y, 50), w: Math.max(60, num(b.w, 200)), h: Math.max(60, num(b.h, 150)) })),
  };
  const ids = new Set(clean.elements.map((e) => e.id));
  clean.flows = m.flows.filter((f) => ids.has(f.from) && ids.has(f.to)).slice(0, 200).map((f) => ({ id: str(f.id, 20), from: f.from, to: f.to, label: str(f.label), encrypted: !!f.encrypted, auth: !!f.auth }));
  const status = {};
  for (const [k, v] of Object.entries(o.status ?? {})) if (STATUS[v?.s]) status[str(k, 50)] = { s: v.s, note: str(v.note, 500) };
  return { m: clean, status };
}

// ── the sample: a made-up online bookshop
export function sample() {
  return {
    title: 'Example bookshop', notes: 'A small online bookshop: customers browse and buy, staff manage the catalog, a worker sends emails and receipts.',
    elements: [
      { id: 'cust', type: 'external', name: 'Customer browser', x: 90, y: 150 },
      { id: 'staff', type: 'external', name: 'Staff member', x: 90, y: 430 },
      { id: 'pay', type: 'external', name: 'Payment provider', x: 900, y: 80 },
      { id: 'mail', type: 'external', name: 'Email service', x: 900, y: 520 },
      { id: 'web', type: 'process', name: 'Web app', x: 330, y: 150 },
      { id: 'admin', type: 'process', name: 'Admin portal', x: 330, y: 430 },
      { id: 'api', type: 'process', name: 'Orders API', x: 560, y: 220 },
      { id: 'worker', type: 'process', name: 'Email worker', x: 650, y: 470 },
      { id: 'db', type: 'store', name: 'Orders database', x: 560, y: 360 },
      { id: 'queue', type: 'store', name: 'Job queue', x: 760, y: 340 },
    ],
    boundaries: [
      { id: 'edge', name: 'Edge (public-facing)', trust: 'partial', x: 230, y: 70, w: 200, h: 460 },
      { id: 'core', name: 'Internal network', trust: 'trusted', x: 470, y: 150, w: 360, h: 400 },
    ],
    flows: [
      { id: 'f1', from: 'cust', to: 'web', label: 'login and orders', encrypted: true, auth: true },
      { id: 'f2', from: 'web', to: 'api', label: 'order requests', encrypted: false, auth: false },
      { id: 'f3', from: 'api', to: 'db', label: 'order records', encrypted: true, auth: true },
      { id: 'f4', from: 'api', to: 'pay', label: 'card payment token', encrypted: true, auth: true },
      { id: 'f5', from: 'pay', to: 'api', label: 'payment webhook', encrypted: true, auth: false },
      { id: 'f6', from: 'staff', to: 'admin', label: 'catalog edits', encrypted: true, auth: true },
      { id: 'f7', from: 'admin', to: 'db', label: 'catalog updates', encrypted: false, auth: true },
      { id: 'f8', from: 'api', to: 'queue', label: 'email jobs', encrypted: false, auth: false },
      { id: 'f9', from: 'queue', to: 'worker', label: 'email jobs', encrypted: false, auth: false },
      { id: 'f10', from: 'worker', to: 'mail', label: 'receipts (personal data)', encrypted: true, auth: true },
    ],
  };
}
