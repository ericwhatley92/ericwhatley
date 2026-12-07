// Dependency Hell: pick one version of each package so every semver range is satisfied,
// without shipping a known vulnerability or a major upgrade nobody needed.
import { html, toHTML } from '../utils.js';

const SEV = { critical: 'bad', high: 'bad', medium: 'warn', low: 'warn' };
const RANK = { critical: 4, high: 3, medium: 2, low: 1 };
const FULL = 20, BONUS = 5;
// Each level: what the app asks for, the packages, the lockfile you start from, and the smallest clean answer.
// A version is [version, { dependency: range }, [severity, what the CVE does] or nothing].
const LEVELS = [
  { name: 'One bad patch', brief: 'The scanner flagged logfmt. Fix it before Friday’s release.',
    app: { logfmt: '>=2.1.0 <4.0.0', httpkit: '^3.0.0' },
    pkgs: {
      logfmt: [['2.1.0', {}, ['critical', 'log messages can run format strings']], ['2.1.4', {}], ['2.2.0', {}], ['3.0.0', {}]],
      httpkit: [['3.0.2', {}], ['3.2.0', {}], ['4.0.0', {}]],
    },
    from: { logfmt: '2.1.0', httpkit: '3.2.0' }, ideal: { logfmt: '2.1.4', httpkit: '3.2.0' },
    why: '2.1.4 is the patch release for that CVE. 3.0.0 also resolves, but a major version means breaking changes: you’d be rewriting logging calls to fix one bug. httpkit 4.0.0 is outside the app’s ^3.0.0.' },
  { name: 'The one you didn’t pick', brief: 'The CVE is in yamlkit. Your manifest doesn’t mention yamlkit.',
    app: { webfw: '>=5.0.0' },
    pkgs: {
      webfw: [['5.0.0', { yamlkit: '~1.4.0' }], ['5.1.0', { yamlkit: '^1.4.2' }], ['5.2.0', { yamlkit: '^1.6.0' }], ['6.0.0', { yamlkit: '^2.0.0' }]],
      yamlkit: [['1.4.0', {}, ['high', 'unsafe load runs object constructors']], ['1.4.3', {}], ['1.6.1', {}], ['2.0.0', {}]],
    },
    from: { webfw: '5.0.0', yamlkit: '1.4.0' }, ideal: { webfw: '5.0.0', yamlkit: '1.4.3' },
    why: 'yamlkit comes in through webfw: a transitive dependency. webfw 5.0.0 asks for ~1.4.0, which already allows the patched 1.4.3, so the fix is a patch bump of something you never chose directly. webfw 6 drags yamlkit to 2.x: two major upgrades for one patch.' },
  { name: 'Diamond', brief: 'authlib and reportgen both need cryptolib. Only one copy of cryptolib gets in.',
    app: { authlib: '^2.0.0', reportgen: '^1.0.0' },
    pkgs: {
      authlib: [['2.0.0', { cryptolib: '^3.0.0' }], ['2.4.0', { cryptolib: '^3.2.0' }], ['3.0.0', { cryptolib: '^4.0.0' }]],
      reportgen: [['1.2.0', { cryptolib: '^3.0.0' }], ['1.3.1', { cryptolib: '^3.2.0' }], ['1.5.0', { cryptolib: '~3.1.0' }]],
      cryptolib: [['3.1.2', {}, ['critical', 'padding check leaks the key']], ['3.2.1', {}], ['3.3.0', {}], ['4.0.1', {}]],
    },
    from: { authlib: '2.4.0', reportgen: '1.5.0', cryptolib: '3.1.2' }, ideal: { authlib: '2.4.0', reportgen: '1.3.1', cryptolib: '3.2.1' },
    why: 'Two packages, one shared dependency: a diamond. The newest reportgen pins ~3.1.0 (it hit a bug in 3.2), which only allows the vulnerable 3.1.2. Step reportgen back to 1.3.1 and cryptolib can move to 3.2.1. Newest isn’t always safest.' },
  { name: 'Not the shiny one', brief: 'imgproc 4.2.0 has a high CVE. imgproc 5 is out and the release notes look exciting.',
    app: { imgproc: '>=4.0.0', zipper: '^2.0.0' },
    pkgs: {
      imgproc: [['4.2.0', { zipper: '^2.0.0' }, ['high', 'crafted PNG overflows a buffer']], ['4.3.0', { zipper: '^2.1.0' }], ['5.0.0', { zipper: '^3.0.0' }], ['5.1.0', { zipper: '^3.0.0' }]],
      zipper: [['2.0.3', {}, ['medium', 'path traversal on extract']], ['2.1.2', {}], ['3.0.0', {}]],
    },
    from: { imgproc: '4.2.0', zipper: '2.0.3' }, ideal: { imgproc: '4.3.0', zipper: '2.1.2' },
    why: 'imgproc 5 needs zipper 3, and the app pins zipper ^2.0.0, so the shiny upgrade can’t resolve. The fix shipped in 4.3.0, a minor release that wants zipper ^2.1.0. Two small bumps instead of a migration, and the medium in zipper goes away too.' },
  { name: 'Everything at once', brief: 'Four packages, one shared serializer, and a lockfile nobody has touched in a year.',
    app: { apiserver: '^7.0.0', dbdriver: '^2.0.0', metrics: '>=1.0.0 <3.0.0' },
    pkgs: {
      apiserver: [['7.1.0', { jsonpack: '~1.8.0' }], ['7.4.2', { jsonpack: '^1.9.0' }], ['8.0.0', { jsonpack: '^2.0.0' }]],
      dbdriver: [['2.0.0', { jsonpack: '^1.8.0' }, ['high', 'SQL injection in batch insert']], ['2.2.5', { jsonpack: '^1.9.3' }], ['2.3.0', { jsonpack: '>=2.0.0' }]],
      metrics: [['1.4.0', { jsonpack: '^1.0.0' }], ['2.0.0', { jsonpack: '^1.9.0' }]],
      jsonpack: [['1.8.2', {}, ['critical', 'deserializes arbitrary types']], ['1.9.1', {}, ['high', 'deep nesting exhausts memory']], ['1.9.4', {}], ['2.0.1', {}]],
    },
    from: { apiserver: '7.1.0', dbdriver: '2.0.0', metrics: '1.4.0', jsonpack: '1.8.2' },
    ideal: { apiserver: '7.4.2', dbdriver: '2.2.5', metrics: '1.4.0', jsonpack: '1.9.4' },
    why: 'apiserver 7.1.0 asks for ~1.8.0, which only allows the critical jsonpack 1.8.2, so apiserver moves to 7.4.2. dbdriver 2.0.0 has its own CVE; 2.2.5 is clean and needs jsonpack ^1.9.3. dbdriver 2.3.0 wants jsonpack 2, which apiserver won’t take. jsonpack 1.9.4 satisfies everyone. metrics was fine where it was.' },
];
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
const major = (v) => +v.split('.')[0];
// Every range here becomes [lowest allowed, first not allowed (or null)].
function bounds(r) {
  let m = r.match(/^\^(\d+)\.(\d+)\.\d+$/);
  if (m) return [r.slice(1), +m[1] > 0 ? `${+m[1] + 1}.0.0` : `0.${+m[2] + 1}.0`];
  m = r.match(/^~(\d+)\.(\d+)\.\d+$/);
  if (m) return [r.slice(1), `${m[1]}.${+m[2] + 1}.0`];
  const [lo, hi] = r.split(' ');
  return [lo.replace('>=', ''), hi ? hi.replace('<', '') : null];
}
const sat = (v, r) => { const [lo, hi] = bounds(r); return cmp(v, lo) >= 0 && (!hi || cmp(v, hi) < 0); };
const span = (r) => { const [lo, hi] = bounds(r); return hi ? `≥${lo} and <${hi}` : `≥${lo}`; };
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

export default {
  id: 'resolve', title: 'Dependency Hell', icon: '🕸️',
  tagline: 'Pick one version of everything. Satisfy every range. Ship nothing with a known critical.',
  howto: [
    'Your app depends on a few packages, and those packages depend on others. Pick one version of each so every range is satisfied.',
    'Versions are MAJOR.MINOR.PATCH (semver). Patch means bug fixes, minor means new features, major means something will break.',
    '^1.2.0 means 1.2.0 or newer, but still 1.x. ~1.2.0 means 1.2.0 or newer, but still 1.2.x. >=3.0.0 <4.0.0 just says it out loud.',
    `Lock it when every constraint is green. ${FULL} points with no high or critical CVEs, +${BONUS} if you skipped major upgrades you didn’t need. Locking a known critical costs 10.`,
    'Five levels. ⚠ marks a version with a known CVE.',
  ],
  learned: [
    'Semver ranges let a package say which versions of its dependencies it can live with. ^ allows minor and patch updates, ~ allows patch updates only.',
    'Most of your dependency tree is transitive: things your dependencies pulled in. When two of them need different ranges of the same package, that’s a diamond conflict.',
    'A lockfile records the exact versions that resolved, so every build ships the same tree, and so you can see what changed when you upgrade.',
    'OWASP lists vulnerable and outdated components among the top web app risks because the vulnerable code is often three layers down in something nobody chose on purpose.',
    'A patch or minor upgrade that fixes the CVE usually beats a big-bang major upgrade. Smaller change, less breakage, and it ships this week.',
  ],
  start(root, finish) {
    const order = [LEVELS[0], ...shuffle(LEVELS.slice(1, -1)), LEVELS[LEVELS.length - 1]];
    const ids = new Map();
    let i = 0, score = 0, clean = 0, crits = 0, picks, names, fb;
    function load() { picks = { ...order[i].from }; names = shuffle(Object.keys(order[i].pkgs)); fb = null; }
    const ver = (p, v) => order[i].pkgs[p].find((x) => x[0] === v);
    function cveOf(p, v) {
      const c = ver(p, v)[2]; if (!c) return null;
      const k = `${i}:${p}:${v}`;
      if (!ids.has(k)) ids.set(k, `CVE-2026-${10000 + ((Math.random() * 89999) | 0)}`);
      return { sev: c[0], what: c[1], id: ids.get(k) };
    }
    function edges() {
      const out = Object.entries(order[i].app).map(([p, r]) => ({ from: 'app', p, r, ok: sat(picks[p], r) }));
      for (const p of names) for (const [q, r] of Object.entries(ver(p, picks[p])[1])) out.push({ from: `${p} ${picks[p]}`, p: q, r, ok: sat(picks[q], r) });
      return out;
    }
    const worst = () => names.map((p) => cveOf(p, picks[p])?.sev).filter(Boolean).sort((a, b) => RANK[b] - RANK[a])[0];

    const pkgBox = (p, done) => {
      const c = cveOf(p, picks[p]);
      return html`<div class="box stack" style="gap:8px">
        <b class="mono">${p}</b>
        <div class="row" role="group" aria-label="${p} version">${order[i].pkgs[p].map(([v, , cv]) => html`<button type="button" class="chip ${picks[p] === v ? 'on' : ''}" data-pkg="${p}" data-v="${v}" aria-pressed="${picks[p] === v}" ${done ? html`disabled` : ''}>${v}${cv ? ' ⚠' : ''}</button>`)}</div>
        ${c ? html`<span class="small"><span class="tag ${SEV[c.sev]}">${c.sev}</span> <span class="mono">${c.id}</span> ${c.what}</span>`
          : html`<span class="small good">no known CVEs in ${picks[p]}</span>`}
      </div>`;
    };
    function render() {
      const L = order[i], E = edges(), ok = E.every((e) => e.ok), done = !!fb;
      root.innerHTML = toHTML(html`
        <div class="meter"><span>level <b>${i + 1}/${order.length}</b></span><span>score <b>${score}</b></span><span>constraints <b>${E.filter((e) => e.ok).length}/${E.length}</b></span></div>
        <div class="box"><b>${L.name}</b><p class="small" style="margin:4px 0 0">${L.brief}</p></div>
        <div class="grid2" style="margin-top:12px">${names.map((p) => pkgBox(p, done))}</div>
        <div class="box stack" style="margin-top:12px;gap:6px">
          <span class="muted small mono">constraint check</span>
          <ul class="small" style="margin:0;padding:0;list-style:none">${E.map((e) => html`<li style="margin:4px 0;overflow-wrap:anywhere"><b class="${e.ok ? 'good' : 'bad'}">${e.ok ? '✓' : '✗'}</b> <span class="mono">${e.from} → ${e.p} ${e.r}</span> <span class="muted">${picks[e.p]} ${e.ok ? 'is' : 'is not'} ${span(e.r)}</span></li>`)}</ul>
        </div>
        <div class="row" style="margin-top:14px">
          ${done ? html`<button type="button" class="btn primary" data-next>${i + 1 < order.length ? 'Next level →' : 'See results →'}</button>`
          : html`<button type="button" class="btn primary" data-lock ${ok ? '' : html`disabled`}>🔒 Lock it</button>
            <button type="button" class="btn btn-sm" data-skip>Skip level (0 points)</button>
            ${ok ? '' : html`<span class="small muted">Every constraint has to be ✓ before you can lock.</span>`}`}
        </div>
        ${fb ? html`<div class="box feedback ${fb.good ? '' : 'badfb'}" style="margin-top:12px"><b class="${fb.good ? 'good' : 'bad'}">${fb.head}</b> ${fb.pts >= 0 ? '+' : ''}${fb.pts}
          <p class="small mono" style="margin:6px 0 0;overflow-wrap:anywhere">smallest clean lock: ${Object.entries(L.ideal).map(([p, v]) => `${p} ${v}`).join(' · ')}</p>
          <p class="small" style="margin:6px 0 0">${L.why}</p></div>` : ''}`);
    }
    function lock() {
      const L = order[i], w = worst(), small = names.every((p) => major(picks[p]) <= major(L.ideal[p]));
      if (w === 'critical') { crits++; fb = { good: false, pts: -10, head: 'Locked with a known critical. It ships in the next build.' }; }
      else if (w === 'high') fb = { good: false, pts: 5, head: 'It resolves, but a high-severity CVE is still in the tree.' };
      else {
        clean++;
        fb = small ? { good: true, pts: FULL + BONUS, head: 'Clean lock, smallest upgrade that works.' }
          : { good: true, pts: FULL, head: 'Clean, but you took a major upgrade you didn’t need.' };
      }
      score += fb.pts; render();
      root.querySelector('[data-next]')?.focus();
    }

    root.addEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.pkg && !fb) {
        const { pkg, v } = b.dataset;
        picks[pkg] = v; render();
        root.querySelector(`[data-pkg="${pkg}"][data-v="${v}"]`)?.focus();
      } else if (b.dataset.lock !== undefined) lock();
      else if (b.dataset.skip !== undefined) {
        fb = { good: false, pts: 0, head: 'Skipped. The old lockfile stays, CVEs and all.' }; render();
        root.querySelector('[data-next]')?.focus();
      } else if (b.dataset.next !== undefined) {
        if (++i < order.length) { load(); render(); root.scrollIntoView({ block: 'start' }); return; }
        finish({
          score: Math.max(0, score), max: order.length * (FULL + BONUS),
          verdict: clean === order.length ? 'Every lock clean.' : crits ? `${crits} known critical${crits > 1 ? 's' : ''} shipped.` : `${clean} of ${order.length} locks clean.`,
          notes: [`Clean locks: ${clean} of ${order.length}. Locked with a critical: ${crits}.`],
        });
      }
    }
    load(); render();
    return () => root.removeEventListener('click', onClick);
  },
};
