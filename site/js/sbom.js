// sbom.js: the /sbom page. Open an SBOM, browse its dependency tree, licenses, VEX and quality.
import { $, html, toHTML } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { tabs, readFile, dropTarget } from './lab/tabs.js';
import { treeHTML, pathTo, depths, dependents } from './lab/tree.js';
import { parseSBOM, parseVEX, vexIssues, licenseKind, KIND_TEXT, quality } from './sbom/model.js';
import { cyclonedx, spdx, openvex } from './sbom/sample.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const tab = tabs($('[role=tablist]'));

let B = null, sel = null;
const kids = (id) => B.kids.get(id) ?? [];
const parents = (id) => B.parents.get(id) ?? [];
const comp = (id) => B.comps.get(id) ?? { ref: id, name: id, version: '', licenses: [], purl: '', supplier: '', hashes: 0 };
const label = (c) => `${c.name}${c.version ? `@${c.version}` : ''}`;
const vulnsOn = (id) => B.vulns.filter((v) => v.affects.includes(id));
const KIND_ORDER = ['strong', 'weak', 'other', 'unknown', 'permissive'];
const kindOf = (c) => c.licenses.length ? c.licenses.map(licenseKind).sort((a, b) => KIND_ORDER.indexOf(a) - KIND_ORDER.indexOf(b))[0] : 'unknown';

function load(text, from) {
  try {
    B = parseSBOM(text);
  } catch (e) { put($('#load-msg'), html`<p class="bad">✗ ${e.message}</p>`); return; }
  sel = null;
  B.depth = depths(B.roots, kids);
  put($('#load-msg'), html`<p class="good">✓ Opened ${from}: ${B.format} ${B.spec}, “${B.name}”.</p>`);
  $('#view').hidden = false; $('#vex-msg').textContent = '';
  renderAll();
  tab.select('tree');
}
function renderAll() { renderStats(); renderTree(); renderDetail(); renderLic(); renderVex(); renderQ(); }

function renderStats() {
  const cs = [...B.comps.values()].filter((c) => !c.isRoot);
  const direct = B.root ? kids(B.root).length : 0, maxD = Math.max(0, ...B.depth.values());
  const names = new Map();
  for (const c of cs) names.set(c.name, (names.get(c.name) ?? new Set()).add(c.version));
  const dupes = [...names.values()].filter((v) => v.size > 1).length;
  const kinds = cs.reduce((m, c) => (m[kindOf(c)] = (m[kindOf(c)] ?? 0) + 1, m), {});
  const open = B.vulns.filter((v) => !v.status || v.status === 'affected' || v.status === 'under_investigation').length;
  const stat = (n, l, cls = '') => html`<div class="stat"><b class="mono ${cls}">${n}</b><span>${l}</span></div>`;
  put($('#stats'), html`${stat(cs.length, 'components')}${stat(direct, html`direct, ${Math.max(0, cs.length - direct)} ${T('transitive', 'transitive')}`)}${stat(maxD, 'levels deep')}
    ${stat(dupes, 'with two or more versions', dupes ? 'warn' : '')}${stat((kinds.strong ?? 0) + (kinds.unknown ?? 0), 'copyleft or unknown license', kinds.strong || kinds.unknown ? 'warn' : '')}
    ${stat(B.vulns.length ? `${open}/${B.vulns.length}` : '0', 'findings still open', open ? 'bad' : '')}`);
}

// ── dependency tree
function renderTree() {
  const q = $('#search').value.trim().toLowerCase();
  const match = q ? (id) => { const c = comp(id); return [c.name, c.version, c.purl, ...c.licenses].some((x) => String(x).toLowerCase().includes(q)); } : null;
  const r = treeHTML({
    roots: B.roots, kids, parents, match, openDepth: 1,
    label: (id, o) => {
      const c = comp(id), k = kindOf(c), vs = vulnsOn(id);
      return html`<button type="button" class="tnode ${o.hit ? 'hit' : ''} ${sel === id ? 'sel' : ''}" data-ref="${id}">${c.name}<span class="muted">${c.version ? `@${c.version}` : ' (no version)'}</span></button>
        ${c.isRoot ? html`<span class="chip">this product</span>` : html`<span class="lk lk-${k}" title="${KIND_TEXT[k][0]}"></span>`}
        ${vs.length ? html`<span class="chip bad">${vs.length} CVE</span>` : ''}
        ${o.n ? html`<span class="muted small">· ${o.n} dep${o.n === 1 ? '' : 's'}</span>` : ''}${o.dup ? html`<span class="muted small">↺ expanded above</span>` : ''}${o.cycle ? html`<span class="warn small">⟳ loop</span>` : ''}`;
    },
  });
  put($('#tree'), r.html);
  put($('#tree-note'), q ? html`${r.matched} match${r.matched === 1 ? '' : 'es'}, shown with the path that brings each one in.` : html`${B.hasGraph ? 'Click a name for details. Each package is expanded once; later appearances point back to it.' : html`<span class="warn">This SBOM has no dependency relationships, so everything is listed flat under the product. You can’t tell what pulls in what.</span>`}`);
}
function renderDetail() {
  if (!sel || !B.comps.has(sel)) { put($('#detail'), html`<p class="muted small">Select a component to see where it comes from.</p>`); return; }
  const c = comp(sel), path = pathTo(sel, B.roots, kids), deps = dependents(sel, parents), direct = parents(sel);
  const k = kindOf(c), vs = vulnsOn(sel);
  put($('#detail'), html`<h3 class="mono">${label(c)}</h3>
    <dl class="kv small">
      <dt>${T('purl', 'Package URL')}</dt><dd class="mono">${c.purl || html`<span class="warn">none</span>`}</dd>
      <dt>Supplier</dt><dd>${c.supplier || html`<span class="warn">not stated</span>`}</dd>
      <dt>License</dt><dd>${c.licenses.length ? c.licenses.join(', ') : html`<span class="warn">none stated</span>`} <span class="muted">· ${KIND_TEXT[k][0]}</span></dd>
      <dt>Hashes</dt><dd>${c.hashes ? `${c.hashes}` : html`<span class="warn">none</span>`}</dd>
      <dt>Type</dt><dd>${c.type}</dd>
    </dl>
    ${c.isRoot ? '' : html`<p class="small"><b>Why is it here?</b></p>
      ${path ? html`<ol class="chain small mono">${path.map((id) => html`<li><button type="button" class="tnode" data-ref="${id}">${label(comp(id))}</button></li>`)}</ol>` : html`<p class="small muted">Nothing in the SBOM depends on it.</p>`}
      <p class="small">Pulled in directly by ${direct.length} package${direct.length === 1 ? '' : 's'}${direct.length ? html`: ${direct.map((p, i) => html`${i ? ', ' : ''}${comp(p).name}`)}` : ''}. ${deps.size} package${deps.size === 1 ? '' : 's'} depend on it, directly or not${deps.size > 3 ? ': a problem here reaches a lot of the product.' : '.'}</p>`}
    ${vs.length ? html`<p class="small"><b>Findings:</b></p><ul class="small">${vs.map((v) => html`<li><span class="mono">${v.id}</span> · <span class="sev sev-${v.severity}">${v.severity}</span> · ${v.status ? v.status.replace(/_/g, ' ') : html`<span class="bad">no analysis</span>`}</li>`)}</ul>` : ''}`);
}

// ── licenses
function renderLic() {
  const cs = [...B.comps.values()].filter((c) => !c.isRoot), groups = {};
  for (const c of cs) {
    const ids = c.licenses.length ? c.licenses : ['(none stated)'];
    for (const id of ids) {
      const kd = id === '(none stated)' ? 'unknown' : licenseKind(id);
      ((groups[kd] ??= {})[id] ??= []).push(c);
    }
  }
  const total = cs.length || 1;
  put($('#lic'), html`<p class="small muted">Grouped by what the license asks of you. A rough guide to where to look first, not legal advice. Expressions like “MIT OR Apache-2.0” count under each license named.</p>
    ${KIND_ORDER.filter((k) => groups[k]).map((k) => {
      const n = Object.values(groups[k]).reduce((s, a) => s + a.length, 0);
      return html`<div class="licgroup lk-${k}-group">
        <div class="row" style="justify-content:space-between"><b><span class="lk lk-${k}"></span>${KIND_TEXT[k][0]}</b><span class="mono small">${n} component${n === 1 ? '' : 's'}</span></div>
        <div class="bar"><span class="lkbar-${k}" style="width:${(n / total) * 100}%"></span></div>
        <p class="small muted">${KIND_TEXT[k][1]}</p>
        <ul class="small">${Object.entries(groups[k]).sort((a, b) => b[1].length - a[1].length).map(([id, list]) => html`<li><span class="mono">${id}</span> <span class="muted">(${list.length})</span>: ${list.map((c, i) => html`${i ? ', ' : ''}<button type="button" class="linkish" data-goto="${c.ref}">${label(c)}</button>`)}</li>`)}</ul>
      </div>`;
    })}`);
}

// ── vulnerabilities and VEX
const STATUS_CLS = { affected: 'bad', not_affected: 'good', fixed: 'good', under_investigation: 'warn' };
function renderVex() {
  if (!B.vulns.length) {
    put($('#vex'), html`<p class="muted">No vulnerability information in this SBOM. Many teams publish ${T('vex', 'VEX')} separately: add a VEX file above to overlay it.</p>`);
    return;
  }
  const by = (s) => B.vulns.filter((v) => v.status === s).length;
  const none = B.vulns.filter((v) => !v.status).length;
  const issues = B.vulns.map((v) => vexIssues(v, B));
  const flagged = issues.filter((x) => x.some(([lvl]) => lvl === 'bad')).length;
  put($('#vex'), html`<p class="small">${B.vulns.length} statement${B.vulns.length === 1 ? '' : 's'}: <span class="bad">${by('affected')} affected</span> · <span class="good">${by('not_affected')} not affected</span> · <span class="good">${by('fixed')} fixed</span> · <span class="warn">${by('under_investigation')} under investigation</span>${none ? html` · <span class="bad">${none} with no analysis</span>` : ''}.
    ${flagged ? html`<b class="bad">${flagged} need${flagged === 1 ? 's' : ''} a closer look.</b>` : ''}</p>
    <div class="vexlist">${B.vulns.map((v, i) => html`<div class="vexcard ${issues[i].some(([l]) => l === 'bad') ? 'flag' : ''}">
      <div class="row" style="justify-content:space-between">
        <b class="mono">${v.id}</b>
        <span class="row">${v.severity !== 'unknown' ? html`<span class="sev sev-${v.severity}">${v.severity}</span>` : ''}<span class="chip ${STATUS_CLS[v.status] ?? 'bad'}">${v.status ? v.status.replace(/_/g, ' ') : 'no analysis'}</span></span>
      </div>
      <p class="small">On ${v.affects.map((r, k) => html`${k ? ', ' : ''}${B.comps.has(r) ? html`<button type="button" class="linkish" data-goto="${r}">${label(comp(r))}</button>` : html`<span class="mono">${r}</span>`}`)} <span class="muted">· from ${v.source}${v.rawState && v.rawState !== v.status ? ` (“${v.rawState}”)` : ''}</span></p>
      ${v.justification ? html`<p class="small"><span class="muted">Justification:</span> <span class="mono">${v.justification}</span></p>` : ''}
      ${v.detail ? html`<p class="small"><span class="muted">Detail:</span> ${v.detail}</p>` : ''}
      ${v.response.length ? html`<p class="small"><span class="muted">Response:</span> ${v.response.join(', ')}</p>` : ''}
      ${issues[i].map(([lvl, msg]) => html`<p class="small ${lvl}">${lvl === 'bad' ? '✗' : '⚠'} ${msg}</p>`)}
    </div>`)}</div>
    <p class="small muted">Practice spotting bad VEX in <a href="/career?game=vex">Trust but VEX</a>, where an AI drafts the statements and you decide which to sign.</p>`);
}

// ── quality
function renderQ() {
  const rows = quality(B), core = rows.filter((r) => !r.extra), score = core.reduce((s, r) => s + r.v, 0) / core.length;
  const cls = (v) => (v >= 0.95 ? 'good' : v >= 0.7 ? 'warn' : 'bad');
  put($('#q'), html`<p>Coverage of the ${T('minimum', 'minimum elements')}: <b class="${cls(score)}">${(score * 100).toFixed(0)}%</b></p>
    <div class="qlist">${rows.map((r) => html`<div class="qrow ${r.extra ? 'extra' : ''}">
      <div class="row" style="justify-content:space-between"><b>${r.k}${r.extra ? html` <span class="muted small">(extra)</span>` : ''}</b><span class="mono ${cls(r.v)}">${(r.v * 100).toFixed(0)}%</span></div>
      <div class="bar"><span class="q-${cls(r.v)}" style="width:${r.v * 100}%"></span></div>
      <p class="small muted">${r.why}</p></div>`)}</div>`);
}

// ── controls
$('#tree').addEventListener('click', (e) => { const b = e.target.closest('[data-ref]'); if (b) { e.preventDefault(); sel = b.dataset.ref; renderTree(); renderDetail(); } });
$('#detail').addEventListener('click', (e) => { const b = e.target.closest('[data-ref]'); if (b) { sel = b.dataset.ref; renderTree(); renderDetail(); } });
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-goto]'); if (!g || !B) return;
  sel = g.dataset.goto; $('#search').value = comp(sel).name; tab.select('tree'); renderTree(); renderDetail();
  $('#detail').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
let t = 0;
$('#search').addEventListener('input', () => { clearTimeout(t); t = setTimeout(renderTree, 120); });
$('#s-cdx').addEventListener('click', () => load(JSON.stringify(cyclonedx(), null, 2), 'the CycloneDX sample'));
$('#s-spdx').addEventListener('click', () => load(JSON.stringify(spdx(), null, 2), 'the SPDX sample'));
$('#paste-t').addEventListener('click', () => { $('#paste-box').hidden = !$('#paste-box').hidden; if (!$('#paste-box').hidden) $('#paste').focus(); });
$('#paste-go').addEventListener('click', () => load($('#paste').value, 'pasted JSON'));
const fromFile = async (f) => { try { load(await readFile(f), f.name); } catch (e) { put($('#load-msg'), html`<p class="bad">✗ ${e.message}</p>`); } };
$('#file').addEventListener('change', (e) => { if (e.target.files[0]) fromFile(e.target.files[0]); e.target.value = ''; });
dropTarget($('#drop'), fromFile);
function addVex(text, from) {
  try {
    const vs = parseVEX(text, B);
    const key = (v) => `${v.id}|${v.affects.join()}`;
    const have = new Map(B.vulns.map((v) => [key(v), v]));
    let added = 0, replaced = 0;
    for (const v of vs) { if (have.has(key(v))) { Object.assign(have.get(key(v)), { ...v, severity: v.severity === 'unknown' ? have.get(key(v)).severity : v.severity }); replaced++; } else { B.vulns.push(v); added++; } }
    put($('#vex-msg'), html`<span class="good">✓ ${from}: ${added} new statement${added === 1 ? '' : 's'}${replaced ? `, ${replaced} updated` : ''}.</span>`);
    renderAll(); tab.select('vex');
  } catch (e) { put($('#vex-msg'), html`<span class="bad">✗ ${e.message}</span>`); }
}
$('#s-vex').addEventListener('click', () => addVex(JSON.stringify(openvex()), 'sample OpenVEX'));
$('#vexfile').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) addVex(await readFile(f), f.name); });

put($('#lede'), html`An ${T('sbom', 'SBOM')} lists every component in a piece of software. Open one in ${T('cyclonedx', 'CycloneDX')} or ${T('spdx', 'SPDX')} format to see what pulls in what, which licenses come along, what the ${T('vex', 'VEX')} statements claim, and whether the SBOM itself is complete enough to trust.`);
load(JSON.stringify(cyclonedx(), null, 2), 'the CycloneDX sample');

function GLOSSARY() {
  return {
    sbom: { g: 'Basics', t: 'SBOM', d: 'Software bill of materials: a machine-readable list of every component in a piece of software, with versions and, ideally, who depends on what. Increasingly required by customers and regulators.' },
    cyclonedx: { g: 'Formats', t: 'CycloneDX', d: 'An OWASP SBOM standard built for security use. It can carry dependency relationships, vulnerabilities and VEX analysis in the same file.' },
    spdx: { g: 'Formats', t: 'SPDX', d: 'A Linux Foundation SBOM standard (also ISO/IEC 5962) with roots in license compliance. Relationships like DEPENDS_ON link packages.' },
    purl: { g: 'Basics', t: 'Package URL (purl)', d: 'A standard identifier like pkg:npm/tinyparse@1.4.0: ecosystem, name and version in one string. It’s how tools match an SBOM entry to a vulnerability or a VEX statement.' },
    transitive: { g: 'Basics', t: 'Transitive dependency', d: 'A dependency of a dependency. You never chose it, but you ship it, and its vulnerabilities are yours too.' },
    vex: { g: 'Vulnerabilities', t: 'VEX', d: 'Vulnerability Exploitability eXchange: statements saying whether a known vulnerability actually affects a product: affected, not affected (and why), fixed, or under investigation.' },
    minimum: { g: 'Quality', t: 'Minimum elements', d: 'The fields US guidance (from NTIA, now CISA) says every SBOM entry needs: supplier, name, version, a unique identifier, dependency relationships, plus who made the SBOM and when.' },
    copyleft: { g: 'Licenses', t: 'Copyleft', d: 'Licenses that require derived works to be shared under the same terms. Strong copyleft (GPL, AGPL) reaches your code; weak copyleft (LGPL, MPL) mostly covers the library itself.' },
  };
}
