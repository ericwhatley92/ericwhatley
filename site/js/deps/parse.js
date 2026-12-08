// parse.js: the logic behind /deps. Reads package-lock.json (v1–v3), requirements.txt (including
// pip-compile's "# via" comments), poetry.lock and go.sum into one graph, then looks for risk
// signals that are visible in the file alone. No registry lookups: nothing leaves the browser.

// graph: { eco, file, nodes: Map(id → {id, name, version, dev, flags}), kids: Map, parents: Map, roots, notes, hasGraph }
export function parseLock(text, filename = '') {
  const t = text.trim();
  if (!t) throw new Error('The file is empty.');
  if (t[0] === '{') {
    let j;
    try { j = JSON.parse(t); } catch (e) { throw new Error(`Looks like JSON but doesn’t parse (${e.message}).`); }
    if (j.lockfileVersion) return npm(j);
    if (j.bomFormat || j.spdxVersion) throw new Error('That’s an SBOM. Try the SBOM Explorer.');
    throw new Error('A JSON file without "lockfileVersion". If it’s package.json, use package-lock.json instead: package.json lists ranges, not what was installed.');
  }
  if (/^\s*\[\[package\]\]/m.test(t)) return poetry(t);
  if (/^\S+ v\S+?(\/go\.mod)? h1:/m.test(t)) return gosum(t);
  if (/^\s*(module|require)\b/m.test(t) && /^go \d/m.test(t)) throw new Error('That’s go.mod. go.sum (next to it) lists what was actually downloaded.');
  if (/^[A-Za-z0-9][\w.-]*\s*(\[.*\])?\s*(==|>=|<=|~=|!=|>|<|===|@)|^-e |^git\+/m.test(t) || /^[A-Za-z0-9][\w.-]*\s*$/m.test(t)) return requirements(t);
  throw new Error(`Don’t recognize ${filename || 'this file'}. Supported: package-lock.json, requirements.txt, poetry.lock, go.sum.`);
}

function graph(eco, file) {
  return { eco, file, nodes: new Map(), kids: new Map(), parents: new Map(), roots: [], notes: [], hasGraph: true };
}
function edge(g, a, b) {
  if (!g.kids.has(a)) g.kids.set(a, []);
  if (!g.kids.get(a).includes(b)) g.kids.get(a).push(b);
  if (!g.parents.has(b)) g.parents.set(b, []);
  if (!g.parents.get(b).includes(a)) g.parents.get(b).push(a);
}
const lastName = (path) => path.slice(path.lastIndexOf('node_modules/') + 13);

// ── npm: package-lock.json. v2/v3 has a flat "packages" map keyed by install path; v1 nests.
function npm(j) {
  const g = graph('npm', 'package-lock.json');
  let pkgs = j.packages;
  if (!pkgs) { pkgs = { '': { name: j.name, version: j.version } }; flattenV1(j.dependencies ?? {}, '', pkgs); g.notes.push('Lockfile v1 doesn’t record which packages you depend on directly, so top-level packages that nothing else needs are treated as direct.'); }
  const ROOT = '';
  for (const [path, p] of Object.entries(pkgs)) {
    if (path !== ROOT && !path.includes('node_modules/')) continue; // workspace source folders
    const name = path === ROOT ? (p.name ?? j.name ?? 'your project') : (p.name ?? lastName(path));
    g.nodes.set(path, { id: path, name, version: p.version ?? '', dev: !!p.dev || !!p.devOptional, optional: !!p.optional,
      resolved: p.resolved ?? '', integrity: p.integrity ?? '', installScript: !!p.hasInstallScript, link: !!p.link, license: p.license ?? '', isRoot: path === ROOT });
  }
  // node's resolution: look in my own node_modules, then each parent's, up to the top
  const find = (from, name) => {
    let base = from;
    for (;;) {
      const cand = base ? `${base}/node_modules/${name}` : `node_modules/${name}`;
      if (g.nodes.has(cand)) return cand;
      if (!base) return null;
      const i = base.lastIndexOf('/node_modules/');
      base = i < 0 ? '' : base.slice(0, i);
    }
  };
  const missing = new Set();
  for (const [path, p] of Object.entries(pkgs)) {
    if (!g.nodes.has(path)) continue;
    const want = { ...(p.dependencies ?? p.requires ?? {}), ...(p.optionalDependencies ?? {}), ...(path === ROOT ? p.devDependencies ?? {} : {}) };
    for (const n of Object.keys(want)) {
      let to = find(path, n);
      if (to) edge(g, path, to);
      else if (!(p.optionalDependencies ?? {})[n]) missing.add(n);
    }
  }
  if (!j.packages) for (const id of g.nodes.keys()) if (id !== ROOT && !g.parents.has(id) && id.split('node_modules/').length === 2) edge(g, ROOT, id);
  if (missing.size) g.notes.push(`Declared but not in the lockfile: ${[...missing].slice(0, 8).join(', ')}${missing.size > 8 ? '…' : ''}. Out of date, or peer dependencies you’re expected to install.`);
  g.roots = [ROOT];
  return g;
}
function flattenV1(deps, base, out) {
  for (const [name, d] of Object.entries(deps)) {
    const path = base ? `${base}/node_modules/${name}` : `node_modules/${name}`;
    out[path] = { version: d.version, resolved: d.resolved, integrity: d.integrity, dev: d.dev, optional: d.optional, requires: d.requires };
    if (d.dependencies) flattenV1(d.dependencies, path, out);
  }
}

// ── Python: requirements.txt. Flat unless pip-compile left "# via" comments.
const norm = (n) => n.toLowerCase().replace(/[_.]+/g, '-');
function requirements(t) {
  const g = graph('pypi', 'requirements.txt');
  const ROOT = '(you)';
  g.nodes.set(ROOT, { id: ROOT, name: 'requirements.in / you', version: '', isRoot: true });
  let cur = null, inVia = false, sawVia = false;
  const viaEdges = [];
  const lines = t.replace(/\\\n/g, ' ').split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      const c = line.replace(/^#\s*/, '');
      if (/^via\b/.test(c)) { sawVia = true; inVia = true; const rest = c.replace(/^via\s*/, ''); if (rest) via(rest); continue; }
      if (inVia && cur) { via(c); continue; }
      continue;
    }
    inVia = false;
    if (line.startsWith('--') || line.startsWith('-r ') || line.startsWith('-c ') || line.startsWith('-i ')) continue;
    const editable = line.startsWith('-e ');
    const body = line.replace(/^-e\s+/, '').replace(/\s+#.*$/, '');
    let name, version = '', flags = {};
    const vcs = /^(git|hg|svn|bzr)\+\S+?(?:#egg=([\w.-]+))?$/.exec(body.split(/\s/)[0]);
    const direct = /^([A-Za-z0-9][\w.-]*)\s*(?:\[[^\]]*\])?\s*@\s*(\S+)/.exec(body);
    if (vcs) { name = vcs[2] ?? body.split('/').pop().replace(/\.git.*$/, ''); flags.source = body.split(/\s/)[0]; }
    else if (direct) { name = direct[1]; flags.source = direct[2]; }
    else {
      const m = /^([A-Za-z0-9][\w.-]*)\s*(?:\[[^\]]*\])?\s*(===|==|~=|>=|<=|!=|>|<)?\s*([^\s;,]*)/.exec(body);
      if (!m) continue;
      name = m[1];
      if (m[2] === '==' || m[2] === '===') version = m[3]; else { flags.unpinned = m[2] ? `${m[2]}${m[3]}` : 'any version'; }
    }
    const id = norm(name);
    g.nodes.set(id, { id, name, version, editable, hashed: /--hash[= ]/.test(line), resolved: flags.source ?? '', unpinned: flags.unpinned ?? '' });
    cur = id;
  }
  function via(s) {
    for (const part of s.split(/,\s*/)) {
      const p = part.trim();
      if (!p || !cur) continue;
      if (/^-r\s|^-c\s|requirements|\.in$|\.txt$|pyproject|setup\.(py|cfg)/.test(p)) edge(g, ROOT, cur);
      else viaEdges.push([norm(p.split(/\s/)[0]), cur]);
    }
  }
  // second pass for parents (a package can be listed after the one that needs it)
  for (const [a, b] of viaEdges) if (g.nodes.has(a)) edge(g, a, b); else edge(g, ROOT, b);
  for (const id of g.nodes.keys()) if (id !== ROOT && !g.parents.has(id)) edge(g, ROOT, id);
  if (!sawVia) { g.hasGraph = false; g.notes.push('A plain requirements.txt is a flat list: it doesn’t say which package needs which. Files generated by pip-compile include “# via” comments, and then you get the full graph.'); }
  g.roots = [ROOT];
  return g;
}

// ── Python: poetry.lock (TOML). Just enough TOML for this file's shape.
function poetry(t) {
  const g = graph('pypi', 'poetry.lock');
  const pk = [];
  let cur = null, section = null;
  for (const raw of t.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line === '[[package]]') { cur = { deps: [], groups: [] }; pk.push(cur); section = 'package'; continue; }
    const h = /^\[([^\]]+)\]$/.exec(line);
    if (h) { section = h[1]; if (section === 'metadata') cur = null; continue; }
    if (line.startsWith('[[')) { section = line; continue; }
    if (!cur) continue;
    const kv = /^("?)([\w.-]+)\1\s*=\s*(.*)$/.exec(line);
    if (!kv) continue;
    const [, , k, v] = kv;
    const str = /^"(.*)"$/.exec(v)?.[1];
    if (section === 'package') {
      if (k === 'name') cur.name = str; else if (k === 'version') cur.version = str;
      else if (k === 'optional') cur.optional = v === 'true';
      else if (k === 'category') cur.groups = [str];
      else if (k === 'groups') cur.groups = [...v.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    } else if (section === 'package.dependencies') cur.deps.push(k);
    else if (section === 'package.source') { if (k === 'type') cur.sourceType = str; if (k === 'url') cur.sourceUrl = str; }
  }
  for (const p of pk) if (p.name) g.nodes.set(norm(p.name), { id: norm(p.name), name: p.name, version: p.version ?? '', dev: p.groups.length > 0 && !p.groups.includes('main'), optional: !!p.optional, resolved: p.sourceType && p.sourceType !== 'legacy' ? `${p.sourceType}: ${p.sourceUrl ?? ''}` : '' });
  for (const p of pk) for (const d of p.deps) if (g.nodes.has(norm(d))) edge(g, norm(p.name), norm(d));
  const ROOT = '(you)';
  g.nodes.set(ROOT, { id: ROOT, name: 'pyproject.toml / you', version: '', isRoot: true });
  for (const id of g.nodes.keys()) if (id !== ROOT && !g.parents.has(id)) edge(g, ROOT, id);
  g.roots = [ROOT];
  g.notes.push('poetry.lock doesn’t record what you asked for directly (that’s in pyproject.toml), so packages nothing else needs are shown as direct.');
  return g;
}

// ── Go: go.sum. Checksums for every module version considered, not a graph.
function gosum(t) {
  const g = graph('go', 'go.sum');
  const mods = new Map();
  for (const line of t.split('\n')) {
    const m = /^(\S+) (v\S+?)(\/go\.mod)? (h1:\S+)/.exec(line.trim());
    if (!m) continue;
    const [, mod, ver, gomod] = m;
    if (!mods.has(mod)) mods.set(mod, new Map());
    const v = mods.get(mod).get(ver) ?? { full: false };
    if (!gomod) v.full = true;
    mods.get(mod).set(ver, v);
  }
  const ROOT = '(your module)';
  g.nodes.set(ROOT, { id: ROOT, name: 'your module', version: '', isRoot: true });
  for (const [mod, vs] of mods) {
    const all = [...vs.keys()].sort(semverCmp), withCode = all.filter((v) => vs.get(v).full);
    const sel = withCode.at(-1) ?? all.at(-1);
    const id = mod;
    g.nodes.set(id, { id, name: mod, version: sel, others: all.filter((v) => v !== sel), modOnly: !withCode.length, pseudo: /-\d{14}-[0-9a-f]{12}$/.test(sel), incompatible: sel.endsWith('+incompatible'), hashed: true });
    edge(g, ROOT, id);
  }
  g.hasGraph = false;
  g.notes.push('go.sum is a list of checksums for every module version Go looked at, not a dependency graph. The highest version with a code checksum is shown as the one in use; run “go mod graph” for who-needs-what.');
  g.roots = [ROOT];
  return g;
}
function semverCmp(a, b) {
  const p = (v) => v.replace(/^v/, '').split(/[-+]/)[0].split('.').map(Number);
  const [x, y] = [p(a), p(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return a.length - b.length || (a < b ? -1 : 1);
}

// ── risk signals visible in the file alone
export function signals(g) {
  const list = [...g.nodes.values()].filter((n) => !n.isRoot);
  const out = [];
  const add = (key, level, title, why, items) => { if (items.length) out.push({ key, level, title, why, items }); };
  add('script', 'bad', 'Runs code when installed', 'Install scripts execute on every developer laptop and build server that installs them. Most supply-chain attacks on npm arrive this way.', list.filter((n) => n.installScript));
  add('http', 'bad', 'Downloaded over plain HTTP', 'Anyone on the network path can swap the file.', list.filter((n) => /^http:\/\//.test(n.resolved)));
  add('source', 'warn', 'Not from the package registry', 'Git URLs, tarballs and local paths skip the registry’s checks and can change under you if they point to a branch.', list.filter((n) => n.resolved && !/^https:\/\/registry\.(npmjs\.org|yarnpkg\.com)\//.test(n.resolved) && !/^http:\/\//.test(n.resolved) && !n.link));
  if (g.eco === 'npm') add('integrity', 'warn', 'No integrity hash', 'Without a hash, the install can’t verify it got the same bytes as last time.', list.filter((n) => !n.integrity && !n.link));
  if (g.eco === 'pypi' && g.file === 'requirements.txt') {
    add('unpinned', 'warn', 'Not pinned to one version', 'A range means tomorrow’s install can pull a different (possibly malicious) release.', list.filter((n) => n.unpinned));
    const hashed = list.filter((n) => n.hashed).length;
    if (!hashed && list.length) out.push({ key: 'nohash', level: 'info', title: 'No hashes', why: 'pip can check hashes (--require-hashes); this file doesn’t include any.', items: [] });
  }
  if (g.eco === 'go') {
    add('pseudo', 'warn', 'Untagged commits (pseudo-versions)', 'A commit, not a release. Harder to track for fixes, and no one promised it was ready.', list.filter((n) => n.pseudo));
    add('modonly', 'info', 'Only the go.mod was checked', 'Go read this module’s requirements while choosing versions, but none of its code is in your build.', list.filter((n) => n.modOnly));
    add('many', 'info', 'Several versions checked', 'Go records every version it considered. Only one is used; the rest are history.', list.filter((n) => n.others?.length >= 2));
  }
  add('zero', 'info', 'Still on version 0.x', 'Pre-1.0 packages make no compatibility promises; updates can break things.', list.filter((n) => /^v?0\./.test(n.version)));
  // duplicates: same name, different versions
  const byName = new Map();
  for (const n of list) { if (!byName.has(n.name)) byName.set(n.name, new Set()); byName.get(n.name).add(n.version); }
  const dupNames = [...byName].filter(([, v]) => v.size > 1).map(([n]) => n);
  add('dupes', 'info', 'More than one version installed', 'Each copy is separate code to patch, and bigger bundles. Often fixable by updating whichever package pins the old one.', list.filter((n) => dupNames.includes(n.name)));
  return out;
}
