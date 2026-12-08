// deps.js: the /deps page. Open a lockfile, browse the tree, read the risk signals.
import { $, html, toHTML } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { tabs, readFile, dropTarget } from './lab/tabs.js';
import { treeHTML, pathTo, depths, dependents } from './lab/tree.js';
import { parseLock, signals } from './deps/parse.js';
import { npmLock, REQUIREMENTS, POETRY, GOSUM } from './deps/samples.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const tab = tabs($('[role=tablist]'));

let G = null, sel = null, SIG = [], depth = new Map();
const kids = (id) => (G.kids.get(id) ?? []).filter((k) => !($('#nodev').checked && G.nodes.get(k)?.dev));
const allKids = (id) => G.kids.get(id) ?? [];
const parents = (id) => G.parents.get(id) ?? [];
const node = (id) => G.nodes.get(id);
const label = (n) => `${n.name}${n.version ? `@${n.version}` : ''}`;
const flagsOf = (id) => SIG.filter((s) => s.items.some((n) => n.id === id));

function load(text, from) {
  try { G = parseLock(text, from); } catch (e) { put($('#load-msg'), html`<p class="bad">✗ ${e.message}</p>`); return; }
  sel = null; SIG = signals(G); depth = depths(G.roots, allKids);
  $('#search').value = '';
  put($('#load-msg'), html`<p class="good">✓ Opened ${from} as ${G.file}.</p>`);
  $('#view').hidden = false;
  renderStats(); renderTree(); renderDetail(); renderRisk(); renderShape();
  tab.select('tree');
}

function renderStats() {
  const list = [...G.nodes.values()].filter((n) => !n.isRoot);
  const direct = allKids(G.roots[0]).length, dev = list.filter((n) => n.dev).length;
  const maxD = Math.max(0, ...depth.values());
  const bad = SIG.filter((s) => s.level === 'bad').reduce((a, s) => a + s.items.length, 0);
  const warn = SIG.filter((s) => s.level === 'warn').reduce((a, s) => a + s.items.length, 0);
  const stat = (n, l, cls = '') => html`<div class="stat"><b class="mono ${cls}">${n}</b><span>${l}</span></div>`;
  put($('#stats'), html`${stat(list.length, 'packages')}${stat(direct, G.hasGraph ? 'you asked for directly' : 'listed (no graph)')}
    ${G.hasGraph ? stat(Math.max(0, list.length - direct), html`came along ${T('transitive', 'transitively')}`) : ''}
    ${G.hasGraph ? stat(maxD, 'levels deep') : ''}${dev ? stat(dev, 'dev-only (not shipped)') : ''}
    ${stat(bad, 'serious signals', bad ? 'bad' : 'good')}${stat(warn, 'worth a look', warn ? 'warn' : '')}`);
  put($('#notes'), html`${G.notes.map((n) => html`<p class="small note">ℹ ${n}</p>`)}`);
}

function renderTree() {
  const q = $('#search').value.trim().toLowerCase();
  const match = q ? (id) => { const n = node(id); return `${n.name}@${n.version}`.toLowerCase().includes(q); } : null;
  const r = treeHTML({
    roots: G.roots, kids, parents, match, openDepth: 1,
    label: (id, o) => {
      const n = node(id), f = flagsOf(id);
      const worst = f.some((s) => s.level === 'bad') ? 'bad' : f.some((s) => s.level === 'warn') ? 'warn' : '';
      return html`<button type="button" class="tnode ${o.hit ? 'hit' : ''} ${sel === id ? 'sel' : ''}" data-ref="${id}">${n.name}<span class="muted">${n.version ? `@${n.version}` : ''}</span></button>
        ${n.dev ? html`<span class="chip">dev</span>` : ''}${worst ? html`<span class="chip ${worst}">${f.filter((s) => s.level !== 'info').map((s) => SHORT[s.key] ?? s.key).join(' · ')}</span>` : ''}
        ${o.n ? html`<span class="muted small">· ${o.n} dep${o.n === 1 ? '' : 's'}</span>` : ''}${o.dup ? html`<span class="muted small">↺ expanded above</span>` : ''}${o.cycle ? html`<span class="warn small">⟳ loop</span>` : ''}`;
    },
  });
  put($('#tree'), r.html);
  put($('#tree-note'), q ? html`${r.matched} match${r.matched === 1 ? '' : 'es'}, with the chain that pulls each one in.` : html`Click a package for details. Each one is expanded once; later appearances point back to it.`);
}
const SHORT = { script: 'install script', http: 'plain HTTP', source: 'off-registry', integrity: 'no hash', unpinned: 'unpinned', pseudo: 'untagged commit' };

function renderDetail() {
  if (!sel || !G.nodes.has(sel) || node(sel).isRoot) { put($('#detail'), html`<p class="muted small">Select a package to see why it’s here and what depends on it.</p>`); return; }
  const n = node(sel), path = pathTo(sel, G.roots, allKids), deps = dependents(sel, parents), f = flagsOf(sel);
  const desc = new Set(), q = [sel];
  while (q.length) for (const k of allKids(q.pop())) if (!desc.has(k)) { desc.add(k); q.push(k); }
  put($('#detail'), html`<h3 class="mono">${label(n)}</h3>
    <dl class="kv small">
      ${G.eco === 'npm' ? html`<dt>Installed at</dt><dd class="mono">${sel}</dd>` : ''}
      <dt>Source</dt><dd class="mono">${n.resolved || (G.eco === 'go' ? 'module proxy' : 'package registry')}</dd>
      ${G.eco === 'npm' ? html`<dt>Integrity</dt><dd>${n.integrity ? html`<span class="good">sha512 hash recorded</span>` : html`<span class="warn">none</span>`}</dd>` : ''}
      ${n.unpinned ? html`<dt>Version</dt><dd class="warn">${n.unpinned} (not pinned)</dd>` : ''}
      ${n.others?.length ? html`<dt>Also listed</dt><dd class="mono">${n.others.join(', ')}</dd>` : ''}
      <dt>Shipped?</dt><dd>${n.dev ? 'No: development only' : n.modOnly ? 'No: only its go.mod was read' : 'Yes'}</dd>
      <dt>Brings in</dt><dd>${desc.size} other package${desc.size === 1 ? '' : 's'}</dd>
    </dl>
    ${f.length ? html`<ul class="small sigs">${f.map((s) => html`<li class="${s.level}">${s.title}</li>`)}</ul>` : ''}
    ${G.hasGraph ? html`<p class="small"><b>Why is it here?</b></p>
      ${path ? html`<ol class="chain small mono">${path.map((id) => html`<li><button type="button" class="tnode" data-ref="${id}">${label(node(id))}</button></li>`)}</ol>` : ''}
      <p class="small">${deps.size - 1 > 0 ? html`${deps.size - 1} package${deps.size - 1 === 1 ? '' : 's'} depend on it, directly or not. If it were compromised, that’s the reach.` : 'Only your project uses it directly.'}</p>` : ''}`);
}

function renderRisk() {
  if (!SIG.length) { put($('#risk'), html`<p class="good">No signals in this file. That doesn’t make it safe: it just means nothing stands out from the file alone.</p>`); return; }
  const ORDER = { bad: 0, warn: 1, info: 2 };
  put($('#risk'), html`${[...SIG].sort((a, b) => ORDER[a.level] - ORDER[b.level]).map((s) => html`<div class="sig ${s.level}">
    <div class="row" style="justify-content:space-between"><b>${s.level === 'bad' ? '✗' : s.level === 'warn' ? '⚠' : 'ℹ'} ${s.title}</b><span class="mono small">${s.items.length || ''}</span></div>
    <p class="small muted">${s.why}</p>
    ${s.items.length ? html`<p class="small">${s.items.map((n, i) => html`${i ? ', ' : ''}<button type="button" class="linkish" data-goto="${n.id}">${label(n)}</button>${n.dev ? html` <span class="muted">(dev)</span>` : ''}`)}</p>` : ''}
  </div>`)}
  <p class="small muted">Not shown, because they need a registry lookup: how many maintainers a package has, when it last changed, and known vulnerabilities. Those are the next things to check for anything flagged here.</p>`);
}

function renderShape() {
  if (!G.hasGraph) { put($('#shape'), html`<p class="muted">This file has no dependency graph, so there’s no shape to show.</p>`); return; }
  const list = [...G.nodes.values()].filter((n) => !n.isRoot);
  const byD = [];
  for (const n of list) { const d = depth.get(n.id) ?? 0; byD[d] = (byD[d] ?? 0) + 1; }
  const maxC = Math.max(...byD.filter(Boolean));
  const radius = list.map((n) => ({ n, reach: dependents(n.id, parents).size - 1 })).filter((x) => x.reach > 0).sort((a, b) => b.reach - a.reach).slice(0, 8);
  const deepest = list.reduce((a, n) => ((depth.get(n.id) ?? 0) > (depth.get(a?.id) ?? -1) ? n : a), null);
  const chain = deepest ? pathTo(deepest.id, G.roots, allKids) : [];
  put($('#shape'), html`<h3 class="h3">How deep it goes</h3>
    <table class="benchtab"><tbody>${byD.map((c, d) => (d === 0 ? '' : html`<tr><td class="mono">level ${d}</td><td class="barcell"><span class="hbar lvl" style="width:${((c ?? 0) / maxC) * 100}%"></span></td><td class="mono">${c ?? 0}</td></tr>`))}</tbody></table>
    <p class="small muted">Level 1 is what you asked for. Everything below came along.</p>
    <h3 class="h3">Biggest blast radius</h3>
    <p class="small muted">How many packages depend on each one, directly or through others. A compromise here reaches all of them.</p>
    <ol class="small radius">${radius.map(({ n, reach }) => html`<li><button type="button" class="linkish" data-goto="${n.id}">${label(n)}</button> <span class="muted">· ${reach} package${reach === 1 ? '' : 's'} depend on it · ${(depth.get(n.id) ?? 0)} level${depth.get(n.id) === 1 ? '' : 's'} down</span></li>`)}</ol>
    ${chain.length > 2 ? html`<h3 class="h3">Longest chain</h3><p class="small mono">${chain.map((id, i) => html`${i ? ' → ' : ''}${label(node(id))}`)}</p>` : ''}`);
}

// ── controls
const pick = (id) => { sel = id; renderTree(); renderDetail(); };
$('#tree').addEventListener('click', (e) => { const b = e.target.closest('[data-ref]'); if (b) { e.preventDefault(); pick(b.dataset.ref); } });
$('#detail').addEventListener('click', (e) => { const b = e.target.closest('[data-ref]'); if (b) pick(b.dataset.ref); });
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-goto]'); if (!g || !G) return;
  sel = g.dataset.goto; $('#search').value = node(sel).name; tab.select('tree'); renderTree(); renderDetail();
  $('#detail').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
let t = 0;
$('#search').addEventListener('input', () => { clearTimeout(t); t = setTimeout(renderTree, 120); });
$('#nodev').addEventListener('change', renderTree);
const SAMPLES = { npm: [npmLock, 'the npm sample'], req: [() => REQUIREMENTS, 'the pip-compile sample'], poetry: [() => POETRY, 'the Poetry sample'], go: [() => GOSUM, 'the Go sample'] };
document.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => { const [f, n] = SAMPLES[b.dataset.sample]; $('#paste').value = f(); load(f(), n); }));
$('#paste-t').addEventListener('click', () => { $('#paste-box').hidden = !$('#paste-box').hidden; if (!$('#paste-box').hidden) $('#paste').focus(); });
$('#paste-go').addEventListener('click', () => load($('#paste').value, 'pasted text'));
const fromFile = async (f) => { try { load(await readFile(f), f.name); } catch (e) { put($('#load-msg'), html`<p class="bad">✗ ${e.message}</p>`); } };
$('#file').addEventListener('change', (e) => { if (e.target.files[0]) fromFile(e.target.files[0]); e.target.value = ''; });
dropTarget($('#drop'), fromFile);

put($('#lede'), html`Your ${T('lockfile', 'lockfile')} records every package your project installs, including the ones nobody on the team chose. Open one to see the whole tree, why each package is there, and the ${T('supply', 'supply-chain')} risk signals hiding in it.`);
$('#paste').value = npmLock();
load(npmLock(), 'the npm sample');

function GLOSSARY() {
  return {
    lockfile: { g: 'Basics', t: 'Lockfile', d: 'A file the package manager writes listing the exact version, source and hash of everything installed, so every machine gets the same thing. package.json says what you’d accept; the lockfile says what you got.' },
    transitive: { g: 'Basics', t: 'Transitive dependency', d: 'A dependency of a dependency. Usually most of the tree.' },
    supply: { g: 'Security', t: 'Software supply chain', d: 'Everything that goes into your software that you didn’t write: packages, build tools, CI services. Attackers compromise one popular piece to reach everyone downstream.' },
    script: { g: 'Security', t: 'Install script', d: 'Code a package runs automatically when installed (npm’s preinstall/postinstall). Legitimate for native modules; also the most common way malicious packages execute. npm can be told to skip them (--ignore-scripts).' },
    integrity: { g: 'Security', t: 'Integrity hash', d: 'A hash of the package file recorded in the lockfile. On the next install, a different file means a different hash, and the install fails instead of silently using it.' },
    pin: { g: 'Security', t: 'Pinning', d: 'Locking a dependency to one exact version (==1.2.3) instead of a range (>=1.2). Ranges let a new, unreviewed release in on the next install.' },
    blast: { g: 'Security', t: 'Blast radius', d: 'How much breaks or is exposed if one component fails or is compromised. In a dependency tree, it’s everything that depends on that package, directly or not.' },
  };
}
