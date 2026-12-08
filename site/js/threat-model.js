// threat-model.js: the /threat-model page. An SVG data-flow diagram editor, STRIDE prompts for
// boundary-crossing flows, and export. Saved to this browser only.
import { $, html, toHTML, store } from './utils.js';
import { themeToggle, svg } from './lab/kit.js';
import { learning } from './learn.js';
import { readFile, download } from './lab/tabs.js';
import { TYPES, TRUST, STRIDE, STATUS, crossings, zoneName, threats, lint, toMarkdown, toJSON, fromJSON, sample } from './threat/model.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };

const KEY = 'threat:v1';
const saved = store.get(KEY);
let M = saved?.m ?? sample(), ST = saved?.status ?? { 'f1:S': { s: 'mitigated', note: 'Session cookies are HttpOnly and Secure; passwords go through the identity provider.' } };
let sel = null, connect = false, connectFrom = null;
const VW = 1000, VH = 600;
const SIZE = { external: [132, 52], process: [140, 58], store: [140, 48] };
const el = (id) => M.elements.find((e) => e.id === id);
const flow = (id) => M.flows.find((f) => f.id === id);
const bnd = (id) => M.boundaries.find((b) => b.id === id);
const uid = (p) => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
let saveT = 0;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => store.set(KEY, { m: M, status: ST }), 300); };

// ── drawing
const dfd = $('#dfd');
function edgePoint(e, tx, ty) {
  const [w, h] = SIZE[e.type], dx = tx - e.x, dy = ty - e.y;
  if (!dx && !dy) return [e.x, e.y];
  const t = Math.min((w / 2 + 3) / Math.abs(dx || 1e-9), (h / 2 + 3) / Math.abs(dy || 1e-9));
  return [e.x + dx * t, e.y + dy * t];
}
const short = (s, n = 22) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function draw() {
  dfd.replaceChildren();
  const defs = svg('defs', {}, dfd);
  for (const [id, cls] of [['arr', 'arrow'], ['arr-x', 'arrow x'], ['arr-s', 'arrow s']]) {
    const mk = svg('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    svg('path', { d: 'M0,0 L10,5 L0,10 z', class: cls }, mk);
  }
  // boundaries
  for (const b of M.boundaries) {
    const g = svg('g', { class: `bnd ${sel?.id === b.id ? 'sel' : ''}` }, dfd);
    svg('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, class: 'bline' }, g);
    svg('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 10, class: 'bhit', 'data-b': b.id }, g);
    const tab = svg('g', { 'data-b': b.id, tabindex: 0, role: 'button', 'aria-label': `Trust boundary: ${b.name}, ${TRUST[b.trust]}`, class: 'btab' }, g);
    svg('text', { x: b.x + 10, y: b.y + 18, class: 'blabel' }, tab).textContent = `${short(b.name, 30)} · ${TRUST[b.trust].toLowerCase()}`;
    svg('rect', { x: b.x + b.w - 14, y: b.y + b.h - 14, width: 14, height: 14, rx: 3, class: 'bhandle', 'data-resize': b.id }, g);
  }
  // flows
  const pairs = new Set(M.flows.map((f) => `${f.from}>${f.to}`));
  for (const f of M.flows) {
    const a = el(f.from), b = el(f.to);
    if (!a || !b) continue;
    const both = pairs.has(`${f.to}>${f.from}`), cross = crossings(M, f).length > 0, gap = cross && (!f.encrypted || !f.auth);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const off = both ? 22 : 0, cx = mx + (-(b.y - a.y) / len) * off, cy = my + ((b.x - a.x) / len) * off;
    const [x1, y1] = edgePoint(a, cx, cy), [x2, y2] = edgePoint(b, cx, cy);
    const d = `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;
    const g = svg('g', { class: `flow ${cross ? 'cross' : ''} ${gap ? 'gap' : ''} ${sel?.id === f.id ? 'sel' : ''}`, 'data-flow': f.id }, dfd);
    svg('path', { d, class: 'fhit' }, g);
    svg('path', { d, class: 'fline', 'marker-end': `url(#${sel?.id === f.id ? 'arr-s' : cross ? 'arr-x' : 'arr'})` }, g);
    const lx = 0.25 * x1 + 0.5 * cx + 0.25 * x2, ly = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
    svg('text', { x: lx, y: ly - 4, class: 'flabel', 'text-anchor': 'middle' }, g).textContent = `${gap ? '⚠ ' : ''}${short(f.label || 'data', 26)}`;
  }
  // elements
  for (const e of M.elements) {
    const [w, h] = SIZE[e.type];
    const g = svg('g', { class: `el t-${e.type} ${sel?.id === e.id ? 'sel' : ''} ${connectFrom === e.id ? 'from' : ''}`, 'data-el': e.id, tabindex: 0, role: 'button', 'aria-label': `${TYPES[e.type].name}: ${e.name}` }, dfd);
    if (e.type === 'store') {
      svg('rect', { x: e.x - w / 2, y: e.y - h / 2, width: w, height: h, class: 'shape fillonly' }, g);
      svg('line', { x1: e.x - w / 2, x2: e.x + w / 2, y1: e.y - h / 2, y2: e.y - h / 2, class: 'shape' }, g);
      svg('line', { x1: e.x - w / 2, x2: e.x + w / 2, y1: e.y + h / 2, y2: e.y + h / 2, class: 'shape' }, g);
    } else svg('rect', { x: e.x - w / 2, y: e.y - h / 2, width: w, height: h, rx: e.type === 'process' ? h / 2 : 4, class: 'shape' }, g);
    svg('text', { x: e.x, y: e.y + 5, 'text-anchor': 'middle', class: 'elabel' }, g).textContent = short(e.name, 20);
  }
}

// ── pointer: drag elements and boundaries, resize boundaries, draw flows
const toSvg = (ev) => { const pt = dfd.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(dfd.getScreenCTM().inverse()); };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let drag = null, moved = false;
dfd.addEventListener('pointerdown', (ev) => {
  const p = toSvg(ev), t = ev.target;
  const eId = t.closest('[data-el]')?.dataset.el, rId = t.closest('[data-resize]')?.dataset.resize, bId = t.closest('[data-b]')?.dataset.b, fId = t.closest('[data-flow]')?.dataset.flow;
  moved = false;
  if (eId && connect) {
    if (!connectFrom) { connectFrom = eId; hint(); draw(); return; }
    if (connectFrom !== eId) {
      const f = { id: uid('f'), from: connectFrom, to: eId, label: 'data', encrypted: false, auth: false };
      M.flows.push(f); sel = { kind: 'flow', id: f.id };
    }
    connect = false; connectFrom = null; hint(); all(); setTimeout(() => $('#p-label')?.select(), 0);
    return;
  }
  if (eId) { const e = el(eId); drag = { kind: 'el', id: eId, dx: e.x - p.x, dy: e.y - p.y }; sel = { kind: 'el', id: eId }; }
  else if (rId) { const b = bnd(rId); drag = { kind: 'resize', id: rId, ox: b.x, oy: b.y }; sel = { kind: 'b', id: rId }; }
  else if (bId) { const b = bnd(bId); drag = { kind: 'b', id: bId, dx: b.x - p.x, dy: b.y - p.y }; sel = { kind: 'b', id: bId }; }
  else if (fId) sel = { kind: 'flow', id: fId };
  else sel = null;
  if (drag) dfd.setPointerCapture(ev.pointerId);
  draw(); panel();
});
dfd.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const p = toSvg(ev);
  moved = true;
  if (drag.kind === 'el') { const e = el(drag.id); e.x = Math.round(clamp(p.x + drag.dx, 70, VW - 70)); e.y = Math.round(clamp(p.y + drag.dy, 30, VH - 30)); }
  else if (drag.kind === 'b') { const b = bnd(drag.id); b.x = Math.round(clamp(p.x + drag.dx, 0, VW - b.w)); b.y = Math.round(clamp(p.y + drag.dy, 0, VH - b.h)); }
  else { const b = bnd(drag.id); b.w = Math.round(clamp(p.x - b.x, 80, VW - b.x)); b.h = Math.round(clamp(p.y - b.y, 60, VH - b.y)); }
  draw();
});
const endDrag = () => { if (drag) { drag = null; if (moved) all(); } };
dfd.addEventListener('pointerup', endDrag);
dfd.addEventListener('pointercancel', endDrag);
dfd.addEventListener('keydown', (ev) => {
  const g = ev.target.closest?.('[data-el],[data-b]');
  if (!g) return;
  const isEl = !!g.dataset.el, id = g.dataset.el ?? g.dataset.b, o = isEl ? el(id) : bnd(id);
  const step = ev.shiftKey ? 40 : 10, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
  if (mv) { ev.preventDefault(); o.x += mv[0]; o.y += mv[1]; sel = { kind: isEl ? 'el' : 'b', id }; all(); refocus(isEl ? 'el' : 'b', id); }
  else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); sel = { kind: isEl ? 'el' : 'b', id }; all(); refocus(isEl ? 'el' : 'b', id); }
  else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); remove(isEl ? 'el' : 'b', id); }
});
const refocus = (k, id) => dfd.querySelector(`[data-${k}="${CSS.escape(id)}"]${k === 'b' ? '.btab' : ''}`)?.focus();

function remove(kind, id) {
  if (kind === 'el') { M.elements = M.elements.filter((e) => e.id !== id); M.flows = M.flows.filter((f) => f.from !== id && f.to !== id); }
  if (kind === 'b') M.boundaries = M.boundaries.filter((b) => b.id !== id);
  if (kind === 'flow') M.flows = M.flows.filter((f) => f.id !== id);
  sel = null; all();
}
function hint() {
  $('#connect').setAttribute('aria-pressed', connect);
  $('#mode-hint').textContent = connect ? (connectFrom ? `From ${el(connectFrom).name}: now click where the data goes.` : 'Click the element the data comes from.') : '';
}

// ── side panel: edit whatever is selected
function panel() {
  const P = $('#panel');
  if (!sel || (sel.kind === 'el' && !el(sel.id)) || (sel.kind === 'b' && !bnd(sel.id)) || (sel.kind === 'flow' && !flow(sel.id))) {
    put(P, html`<p class="small"><b>${M.elements.length}</b> elements, <b>${M.flows.length}</b> flows, <b>${M.boundaries.length}</b> trust boundaries. <b>${M.flows.filter((f) => crossings(M, f).length).length}</b> flows cross a boundary.</p>
      <p class="small muted">Drag things to move them. Click one to edit it. Drag a boundary by its edge or label; resize it from the corner. Elements are inside a boundary when their center is.</p>
      <ul class="small legend-l"><li><span class="lg ext"></span>${T('external', 'External entity')}</li><li><span class="lg proc"></span>${T('process', 'Process')}</li><li><span class="lg store"></span>${T('store', 'Data store')}</li><li><span class="lg bnd"></span>${T('boundary', 'Trust boundary')}</li><li><span class="lg crossl"></span>Flow crossing a boundary</li></ul>`);
    return;
  }
  if (sel.kind === 'el') {
    const e = el(sel.id), out = M.flows.filter((f) => f.from === e.id), inn = M.flows.filter((f) => f.to === e.id);
    put(P, html`<h3>${TYPES[e.type].name}</h3>
      <label class="f">Name<input class="t" id="p-name" value="${e.name}" maxlength="80"></label>
      <label class="f">Type<select class="t" id="p-type">${Object.entries(TYPES).map(([k, t]) => html`<option value="${k}" ${k === e.type ? 'selected' : ''}>${t.name}</option>`)}</select></label>
      <p class="small muted">${TYPES[e.type].hint} Zone: <b>${zoneName(M, e)}</b>.</p>
      <p class="small"><b>Flows</b></p>
      <ul class="small flist">${[...inn.map((f) => html`<li><button type="button" class="linkish" data-pick="${f.id}">← ${f.label}</button> <span class="muted">from ${el(f.from)?.name}</span></li>`), ...out.map((f) => html`<li><button type="button" class="linkish" data-pick="${f.id}">→ ${f.label}</button> <span class="muted">to ${el(f.to)?.name}</span></li>`)]}</ul>
      <div class="row"><select class="t" id="p-to" aria-label="Send data to">${M.elements.filter((x) => x.id !== e.id).map((x) => html`<option value="${x.id}">${x.name}</option>`)}</select><button type="button" class="btn btn-sm" id="p-addflow">Add flow</button></div>
      <div class="row" style="margin-top:12px"><button type="button" class="btn btn-sm" id="p-del">Delete</button></div>`);
  } else if (sel.kind === 'b') {
    const b = bnd(sel.id);
    put(P, html`<h3>Trust boundary</h3>
      <label class="f">Name<input class="t" id="p-name" value="${b.name}" maxlength="80"></label>
      <label class="f">How much do you trust what’s inside?<select class="t" id="p-trust">${Object.entries(TRUST).map(([k, t]) => html`<option value="${k}" ${k === b.trust ? 'selected' : ''}>${t}</option>`)}</select></label>
      <p class="small muted">Inside: ${M.elements.filter((e) => e.x >= b.x && e.x <= b.x + b.w && e.y >= b.y && e.y <= b.y + b.h).map((e) => e.name).join(', ') || 'nothing yet'}. Data moving from lower trust to higher gets higher priority.</p>
      <div class="row" style="margin-top:12px"><button type="button" class="btn btn-sm" id="p-del">Delete</button></div>`);
  } else {
    const f = flow(sel.id), cr = crossings(M, f);
    put(P, html`<h3>Data flow</h3>
      <label class="f">What data?<input class="t" id="p-label" value="${f.label}" maxlength="80"></label>
      <label class="f">From<select class="t" id="p-from">${M.elements.map((x) => html`<option value="${x.id}" ${x.id === f.from ? 'selected' : ''}>${x.name}</option>`)}</select></label>
      <label class="f">To<select class="t" id="p-to2">${M.elements.map((x) => html`<option value="${x.id}" ${x.id === f.to ? 'selected' : ''}>${x.name}</option>`)}</select></label>
      <label class="chk small"><input type="checkbox" id="p-enc" ${f.encrypted ? 'checked' : ''}> Encrypted in transit (TLS or similar)</label>
      <label class="chk small"><input type="checkbox" id="p-auth" ${f.auth ? 'checked' : ''}> Receiver authenticates the sender</label>
      <p class="small ${cr.length ? 'warn' : 'muted'}">${cr.length ? html`Crosses: ${cr.map((b) => b.name).join(', ')}. STRIDE questions below.` : 'Doesn’t cross a trust boundary, so no questions are generated for it.'}</p>
      <div class="row" style="margin-top:12px"><button type="button" class="btn btn-sm" id="p-rev">Reverse</button><button type="button" class="btn btn-sm" id="p-del">Delete</button></div>`);
  }
}
$('#panel').addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.id === 'p-name') { (sel.kind === 'el' ? el(sel.id) : bnd(sel.id)).name = t.value; draw(); soonThreats(); }
  if (t.id === 'p-label') { flow(sel.id).label = t.value; draw(); soonThreats(); }
});
$('#panel').addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.id === 'p-type') el(sel.id).type = t.value;
  else if (t.id === 'p-trust') bnd(sel.id).trust = t.value;
  else if (t.id === 'p-from') flow(sel.id).from = t.value;
  else if (t.id === 'p-to2') flow(sel.id).to = t.value;
  else if (t.id === 'p-enc') flow(sel.id).encrypted = t.checked;
  else if (t.id === 'p-auth') flow(sel.id).auth = t.checked;
  else return;
  all();
});
$('#panel').addEventListener('click', (ev) => {
  const t = ev.target;
  if (t.id === 'p-del') remove(sel.kind, sel.id);
  if (t.id === 'p-rev') { const f = flow(sel.id); [f.from, f.to] = [f.to, f.from]; all(); }
  if (t.id === 'p-addflow') { const f = { id: uid('f'), from: sel.id, to: $('#p-to').value, label: 'data', encrypted: false, auth: false }; M.flows.push(f); sel = { kind: 'flow', id: f.id }; all(); $('#p-label')?.select(); }
  const pk = t.closest('[data-pick]'); if (pk) { sel = { kind: 'flow', id: pk.dataset.pick }; all(); }
});

// ── threats
let thT = 0;
const soonThreats = () => { clearTimeout(thT); thT = setTimeout(() => { renderThreats(); save(); }, 250); };
function renderThreats() {
  const th = threats(M);
  const onlyOpen = $('#only-open').checked, onlyGaps = $('#only-gaps').checked;
  const st = (x) => ST[x.id]?.s ?? 'open';
  const shown = th.filter((x) => (!onlyOpen || st(x) === 'open') && (!onlyGaps || x.gap));
  const n = (s) => th.filter((x) => st(x) === s).length;
  put($('#t-sum'), html`${th.length} questions from ${new Set(th.map((x) => x.flow)).size} boundary-crossing flows: <b>${n('open')}</b> open, ${n('mitigated')} mitigated, ${n('accepted')} accepted, ${n('na')} not applicable. ${th.filter((x) => x.gap).length} look like gaps from what the diagram says.`);
  put($('#threats'), shown.length ? html`${shown.map((x) => {
    const f = flow(x.flow);
    return html`<div class="tcard p-${x.priority} s-${st(x)}">
      <div class="row" style="justify-content:space-between">
        <span class="row"><span class="stride mono" title="${STRIDE[x.cat].name}">${x.cat}</span><b class="small">${STRIDE[x.cat].name}</b><span class="chip ${x.priority === 'high' ? 'bad' : x.priority === 'medium' ? 'warn' : ''}">${x.priority}</span>${x.gap ? html`<span class="chip warn">likely gap</span>` : ''}</span>
        <button type="button" class="linkish small" data-pick="${f.id}">${el(f.from)?.name} → ${el(f.to)?.name}</button>
      </div>
      <p>${x.q}</p>
      <details class="small"><summary>Ideas</summary><ul>${x.ideas.map((i) => html`<li>${i}</li>`)}</ul></details>
      <div class="row small">
        <select class="t tsel" data-tid="${x.id}" aria-label="Status">${Object.entries(STATUS).map(([k, v]) => html`<option value="${k}" ${k === st(x) ? 'selected' : ''}>${v}</option>`)}</select>
        <input class="t tnote" data-tnote="${x.id}" value="${ST[x.id]?.note ?? ''}" placeholder="What are we doing about it?" aria-label="Notes" maxlength="500">
      </div>
    </div>`;
  })}` : html`<p class="muted">${th.length ? 'Nothing matches the filters.' : 'No flow crosses a trust boundary yet. Draw a boundary around the parts you control, and connect things across it.'}</p>`);
  const L = lint(M);
  put($('#lint'), L.length ? html`<ul class="lintl">${L.map((l) => html`<li class="warn">⚠ ${l}</li>`)}</ul>` : '');
}
$('#threats').addEventListener('change', (ev) => {
  const id = ev.target.dataset.tid; if (!id) return;
  ST[id] = { ...(ST[id] ?? {}), s: ev.target.value };
  renderThreats(); save();
});
$('#threats').addEventListener('input', (ev) => {
  const id = ev.target.dataset.tnote; if (!id) return;
  ST[id] = { s: ST[id]?.s ?? 'open', note: ev.target.value };
  save();
});
$('#threats').addEventListener('click', (ev) => { const pk = ev.target.closest('[data-pick]'); if (pk) { sel = { kind: 'flow', id: pk.dataset.pick }; all(); $('#d-h').scrollIntoView({ behavior: 'smooth' }); } });
$('#only-open').addEventListener('change', renderThreats);
$('#only-gaps').addEventListener('change', renderThreats);

// ── toolbar and export
document.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.new, j = () => Math.round((Math.random() - 0.5) * 80);
  if (k === 'boundary') { const nb = { id: uid('b'), name: 'New boundary', trust: 'trusted', x: 360 + j(), y: 180 + j(), w: 280, h: 220 }; M.boundaries.push(nb); sel = { kind: 'b', id: nb.id }; }
  else { const ne = { id: uid('e'), type: k, name: `New ${TYPES[k].name.toLowerCase()}`, x: 500 + j(), y: 300 + j() }; M.elements.push(ne); sel = { kind: 'el', id: ne.id }; }
  all(); $('#p-name')?.select();
}));
$('#connect').addEventListener('click', () => { connect = !connect; connectFrom = null; hint(); draw(); });
addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && connect) { connect = false; connectFrom = null; hint(); draw(); } });
$('#title').addEventListener('input', (ev) => { M.title = ev.target.value; save(); });
const fname = () => (M.title || 'threat-model').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'threat-model';
$('#dl-md').addEventListener('click', () => download(`${fname()}.md`, toMarkdown(M, threats(M), ST), 'text/markdown'));
$('#cp-md').addEventListener('click', () => navigator.clipboard?.writeText(toMarkdown(M, threats(M), ST)).then(() => msg('Markdown copied.'), () => msg('Copy failed. Use Download instead.')));
$('#dl-json').addEventListener('click', () => download(`${fname()}.json`, toJSON(M, ST), 'application/json'));
$('#open-json').addEventListener('change', async (ev) => {
  const f = ev.target.files[0]; ev.target.value = '';
  if (!f) return;
  try { const r = fromJSON(await readFile(f, 2_000_000)); M = r.m; ST = r.status; sel = null; all(); msg(`Opened ${f.name}.`); } catch (e) { msg(e.message, 'bad'); }
});
$('#sample').addEventListener('click', () => { if (confirmReplace()) { M = sample(); ST = {}; sel = null; all(); msg('Loaded the example.'); } });
$('#blank').addEventListener('click', () => { if (confirmReplace()) { M = { title: 'My system', notes: '', elements: [], boundaries: [], flows: [] }; ST = {}; sel = null; all(); msg('Started blank. Add elements with the buttons above the diagram.'); } });
const confirmReplace = () => M.elements.length < 2 || window.confirm('Replace the current diagram? Download it first if you want to keep it.');
const msg = (t, cls = 'good') => put($('#x-msg'), html`<span class="${cls}">${t}</span>`);

function all() { $('#title').value = M.title ?? ''; draw(); panel(); renderThreats(); save(); }

put($('#lede'), html`Draw what you’re building as a ${T('dfd', 'data-flow diagram')}, draw ${T('boundary', 'trust boundaries')} around the parts you trust differently, and get ${T('stride', 'STRIDE')} questions for every flow that crosses one. Answer them, then export the result for the design doc.`);
all();

function GLOSSARY() {
  return {
    dfd: { g: 'Diagram', t: 'Data-flow diagram', d: 'A picture of how data moves: external entities (who and what you don’t control), processes (your code), data stores, and arrows for the data between them. The usual starting point for threat modeling.' },
    external: { g: 'Diagram', t: 'External entity', d: 'A person or system outside your control: users, partners, third-party APIs. You can’t fix them, only decide how much to trust what they send.' },
    process: { g: 'Diagram', t: 'Process', d: 'Code that transforms data: a web app, an API, a background job. Processes are where input gets validated, or doesn’t.' },
    store: { g: 'Diagram', t: 'Data store', d: 'Anywhere data rests: databases, buckets, queues, caches, files. Data never moves between stores by itself; a process does it.' },
    boundary: { g: 'Diagram', t: 'Trust boundary', d: 'A line between parts of a system that trust each other differently: internet to your servers, your app to a partner, a user’s role to an admin’s. Every flow across one deserves questions.' },
    stride: { g: 'Method', t: 'STRIDE', d: 'Six kinds of threat, each the opposite of a security property: Spoofing (authentication), Tampering (integrity), Repudiation (non-repudiation), Information disclosure (confidentiality), Denial of service (availability), Elevation of privilege (authorization).' },
    mitigate: { g: 'Method', t: 'Mitigate, accept, or rule out', d: 'Each threat gets a decision: a control that reduces it, an explicit acceptance of the risk by someone who can accept it, or a reason it doesn’t apply.' },
  };
}
