// treeview.js: the specialization trees, one per currency (Knowledge, Shards, Legacy), in a full-screen
// dialog you pan and zoom. Each tree is laid out in lanes (columns): the Knowledge tree one per region, the
// others by theme (content/tree.js, LANES). Inside a lane, rows are depth (the longest chain of
// prerequisites) and a child sits under its parent when it can; bridges between two regions sit in a
// narrow lane of their own between them. Lines are right-angled, so they run in the gaps between cards.
// Each card shows an icon, the name and a one-line effect; picking one shows the full text and the Buy
// button (the same data-node command the rest of the page uses; main.js runs it). The view only reads.
import * as S from '../engine/sim.js';
import { NODES, NODE_IDS, TREES, LANES, needsOf, lockedBy } from '../content/tree.js';
import { num } from '../engine/num.js';
import { gt } from '../engine/big.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const CURS = [
  { cur: 'knowledge', name: 'Knowledge', icon: '📚', unit: (n) => 'Knowledge', open: (s) => s.prestige.distills > 0 || gt(s.prestige.knowledgeAll, 0) || s.prestige.tree.length > 0 },
  { cur: 'shards', name: 'Shards', icon: '💎', unit: (n) => (n === 1 ? 'Shard' : 'Shards'), open: (s) => s.prestige.sings > 0 },
  { cur: 'legacy', name: 'Legacy', icon: '♾️', unit: () => 'Legacy', open: (s) => s.prestige.migrations > 0 },
];
const curOf = (id) => NODES[id].cur ?? 'knowledge';
export const treesOf = (cur) => Object.keys(TREES).filter((t) => (TREES[t].cur ?? 'knowledge') === cur && !TREES[t].later);

// sizes, in world units (CSS pixels at zoom 1)
const NW = 178, NH = 66;            // a card
const CG = 18, SLOT = NW + CG;      // the gap between columns, and a column's step
const RG = 48, ROW = NH + RG;       // the gap between rows (the lines run in it), and a row's step
const HEAD = 92, TOP = 26;          // a lane's header, and the room under it
const PAD = 14, LGAP = 26;          // inside a lane's edge; between lanes

// the lanes of a tree, each { key, name, icon, desc, ids }
export function lanesOf(cur) {
  const ids = Object.keys(NODES).filter((id) => curOf(id) === cur && treesOf(cur).includes(NODES[id].tree));
  const defs = LANES[cur] ?? treesOf(cur).map((k) => ({ key: k, region: k }));
  const lanes = defs.map((d) => {
    const T = d.region ? TREES[d.region] : null;
    return { key: d.key, name: d.name ?? T.name, icon: d.icon ?? T.icon, desc: d.desc ?? T.desc, ids: ids.filter((id) => (d.region ? NODES[id].tree === d.region : d.ids.includes(id))) };
  }).filter((l) => l.ids.length);
  for (const id of ids) if (!lanes.some((l) => l.ids.includes(id))) lanes[0].ids.push(id);   // a node no lane lists
  return lanes;
}

// ── layout (pure; tested)
export function layoutTree(cur) {
  const lanes = lanesOf(cur), ids = lanes.flatMap((l) => l.ids);
  const laneOf = {};
  lanes.forEach((l, i) => l.ids.forEach((id) => { laneOf[id] = i; }));
  const parents = (id) => [...needsOf(NODES[id]), ...(NODES[id].any ?? [])].filter((p) => ids.includes(p));
  const depth = {};
  const d = (id, seen = new Set()) => { if (depth[id] !== undefined) return depth[id]; if (seen.has(id)) return 0; seen.add(id); const ps = parents(id); return (depth[id] = ps.length ? 1 + Math.max(...ps.map((p) => d(p, seen))) : 0); };
  ids.forEach((id) => d(id));
  // bridges: needs one node from each of two neighboring lanes → the narrow lane between them
  const gutterOf = {};
  for (const id of ids) {
    const ls = [...new Set(needsOf(NODES[id]).filter((p) => ids.includes(p)).map((p) => laneOf[p]))];
    if (ls.length === 2 && Math.abs(ls[0] - ls[1]) === 1 && ls.includes(laneOf[id])) gutterOf[id] = Math.min(...ls);
  }
  // rows and columns. A lane is at most three columns wide (the first chain in the middle): a child goes
  // under its parent if that's free, else beside it, else a row further down. Nodes go in order of depth,
  // so parents are placed first; a row is always below every parent's row.
  const MAXC = 1, row = {}, col = {}, span = lanes.map(() => ({ min: 0, max: 0 }));
  const used = new Set(), key = (where, r, c) => `${where}|${r}|${c}`;
  const free = (where, r, c) => !used.has(key(where, r, c));
  // a keystone pair in one lane goes last, side by side in one row, framed: "choose one"
  const mates = (id) => (NODES[id].group && gutterOf[id] === undefined ? ids.filter((x) => NODES[x].group === NODES[id].group && laneOf[x] === laneOf[id] && gutterOf[x] === undefined) : [id]);
  const paired = (id) => (mates(id).length > 1 ? 1 : 0);
  const order = [...ids].sort((a, b) => paired(a) - paired(b) || depth[a] - depth[b] || spine(b) - spine(a) || ids.indexOf(a) - ids.indexOf(b));
  const sides = lanes.map(() => ({ '-1': 0, 1: 0 })), pairs = [];
  const put = (id, r, c) => {
    const g = gutterOf[id];
    row[id] = r; col[id] = c; used.add(key(g !== undefined ? `g${g}` : `l${laneOf[id]}`, r, c));
    if (g === undefined) { const li = laneOf[id]; if (c) sides[li][Math.sign(c)]++; span[li].min = Math.min(span[li].min, c); span[li].max = Math.max(span[li].max, c); }
  };
  const lowest = (id) => { const ps = parents(id); return ps.length ? Math.max(...ps.map((p) => row[p])) + 1 : 0; };
  for (const id of order) {
    if (row[id] !== undefined) continue;
    const ms = mates(id);
    if (ms.length > 1) {
      const where = `l${laneOf[id]}`, r0 = Math.max(...ms.map(lowest));
      for (let r = r0; r < r0 + 40; r++) {
        const c = [-1, 0].find((c0) => ms.every((_, k) => free(where, r, c0 + k) && Math.abs(c0 + k) <= MAXC));
        if (c !== undefined) { ms.forEach((m, k) => put(m, r, c + k)); pairs.push(ms); break; }
      }
      continue;
    }
    const ps = parents(id), r0 = lowest(id);
    const g = gutterOf[id], where = g !== undefined ? `g${g}` : `l${laneOf[id]}`;
    let tries = [0], p;
    if (g === undefined) {
      const li = laneOf[id];
      p = ps.filter((q) => laneOf[q] === li && gutterOf[q] === undefined).sort((a, b) => row[b] - row[a])[0];
      const want = p !== undefined ? col[p] : 0, dir = want ? Math.sign(want) : sides[li]['-1'] <= sides[li][1] ? -1 : 1;
      tries = [want, want + dir, want - dir, want + 2 * dir, want - 2 * dir].filter((c) => Math.abs(c) <= MAXC);
    }
    // straight under the parent only if nothing's in between (or the line would run behind a card)
    const clear = (r, c) => free(where, r, c) && (p === undefined || c !== col[p] || Array.from({ length: Math.max(0, r - row[p] - 1) }, (_, j) => row[p] + 1 + j).every((rr) => free(where, rr, c)));
    let r = r0, c;
    for (; r < r0 + 40; r++) { c = tries.find((cc) => clear(r, cc)); if (c !== undefined) break; }
    put(id, r, c);
  }
  const maxR = Math.max(0, ...Object.values(row));
  // x: lanes left to right, with a bridge lane wherever one is needed
  const pos = {}, gutters = [];
  let x = 24;
  lanes.forEach((L, li) => {
    const w = (span[li].max - span[li].min + 1) * SLOT - CG + 2 * PAD;
    L.x = x; L.w = w;
    for (const id of L.ids) if (gutterOf[id] === undefined) pos[id] = { x: x + PAD + (col[id] - span[li].min) * SLOT + NW / 2 };
    x += w;
    if (li < lanes.length - 1) {
      const bridges = ids.filter((id) => gutterOf[id] === li);
      if (bridges.length) { const gx = x + LGAP + NW / 2; gutters.push({ x: x + LGAP / 2, w: NW + LGAP, between: [li, li + 1] }); for (const id of bridges) pos[id] = { x: gx }; x += 2 * LGAP + NW; }
      else x += LGAP;
    }
  });
  const yOf = (r) => HEAD + TOP + r * ROW + NH / 2;
  for (const id of ids) pos[id].y = yOf(row[id]);
  const w = x + 24, h = yOf(maxR) + NH / 2 + 40;
  // lines: right angles, turning in the gap above the child; a parent two or more lanes away gets a note
  // on the card instead of a line across the tree
  const place = (id) => (gutterOf[id] !== undefined ? gutterOf[id] + 0.5 : laneOf[id]);
  const edges = [], far = {};
  for (const id of ids) {
    for (const [p, any] of [...needsOf(NODES[id]).map((q) => [q, false]), ...(NODES[id].any ?? []).map((q) => [q, true])]) {
      if (!ids.includes(p)) continue;
      if (Math.abs(place(p) - place(id)) > 1) { (far[id] ??= []).push(p); continue; }
      // a row apart, or straight down a clear column: one turn in the gap above the child. Further: out
      // of the parent's column at once, down the narrow channel between columns, and in from above
      const where = (q) => (gutterOf[q] !== undefined ? `g${gutterOf[q]}` : `l${laneOf[q]}`);
      const between = Array.from({ length: Math.max(0, row[id] - row[p] - 1) }, (_, j) => row[p] + 1 + j);
      const straight = row[id] - row[p] === 1 || (where(p) === where(id) && col[p] === col[id] && between.every((rr) => free(where(id), rr, col[id])));
      edges.push({ from: p, to: id, any, d: straight ? elbow(pos[p].x, pos[p].y + NH / 2, pos[id].x, pos[id].y - NH / 2) : detour(pos[p].x, pos[p].y + NH / 2, pos[id].x, pos[id].y - NH / 2) });
    }
  }
  const frames = pairs.map((ms) => { const xs = ms.map((m) => pos[m].x); return { x: Math.min(...xs) - NW / 2 - 8, y: pos[ms[0]].y - NH / 2 - 8, w: Math.max(...xs) - Math.min(...xs) + NW + 16, h: NH + 16 }; });
  return { ids, pos, edges, far, lanes, gutters, gutterOf, frames, w, h, depth: row, NW, NH };
}
function detour(x1, y1, x2, y2) {
  const s = Math.sign(x2 - x1) || 1, cx = x1 + (s * SLOT) / 2, ya = y1 + RG / 2 - 6, ym = y2 - RG / 2;
  return `M${x1} ${y1}V${ya}H${cx}V${ym}H${x2}V${y2}`;
}
const spine = (id) => (/^[a-z]\d$/.test(id) ? 1 : 0);   // the old chains (c1…c5, x1…x5, f1…f5)
function elbow(x1, y1, x2, y2) {
  if (Math.abs(x1 - x2) < 0.5) return `M${x1} ${y1}V${y2}`;
  const ym = y2 - RG / 2, s = Math.sign(x2 - x1), r = Math.min(10, Math.abs(x2 - x1) / 2, ym - y1, y2 - ym);
  return `M${x1} ${y1}V${ym - r}Q${x1} ${ym} ${x1 + s * r} ${ym}H${x2 - s * r}Q${x2} ${ym} ${x2} ${ym + r}V${y2}`;
}

// a node's state, for its look and the panel
export function nodeState(s, id) {
  const own = s.prestige.tree.includes(id), N = NODES[id];
  if (own && !N.repeat) return 'own';
  if (lockedBy(id, s.prestige.tree)) return 'shut';
  const why = S.nodeNeed(s, id);
  if (!why) return own ? 'own can' : 'can';
  return /^Needs/.test(why) ? 'locked' : own ? 'own' : 'open';
}
// what the counts count: a keystone whose pair-mate you own can't be bought, so it's left out
export const buyable = (s, ids) => ids.filter((id) => nodeState(s, id) !== 'shut');
const STATE_WORD = (st) => (st.includes('own') ? 'Owned' : st === 'shut' ? 'Locked by your other choice' : st === 'locked' ? 'Not reachable yet' : st.includes('can') ? 'Can buy' : 'Not enough to buy');

export function startTreeView(dlg, getState) {
  const view = dlg.querySelector('[data-tv-view]'), world = dlg.querySelector('[data-tv-world]'), side = dlg.querySelector('[data-tv-side]'), tabs = dlg.querySelector('[data-tv-tabs]'), laneBar = dlg.querySelector('[data-tv-lanes]');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = 'knowledge', L = null, sel = null, cam = { x: 0, y: 0, z: 1 }, timer = 0, sig = '', sideSig = '';

  // ── camera
  const ZMIN = 0.3, ZMAX = 1.6;
  const vsize = () => ({ vw: view.clientWidth || 800, vh: view.clientHeight || 600 });
  function apply(glide = false) {
    const { vw, vh } = vsize(), m = 120, ww = L.w * cam.z, wh = L.h * cam.z;
    // keep some of the tree on screen; a tree smaller than the view can't leave it
    cam.x = ww <= vw ? Math.min(Math.max(cam.x, 0), vw - ww) : Math.min(m, Math.max(vw - ww - m, cam.x));
    cam.y = wh <= vh ? Math.min(Math.max(cam.y, 0), vh - wh) : Math.min(m, Math.max(vh - wh - m, cam.y));
    world.classList.toggle('glide', glide && !reduced());
    world.style.transform = `translate(${Math.round(cam.x)}px, ${Math.round(cam.y)}px) scale(${cam.z})`;   // whole pixels: crisp text
  }
  function fit() {
    const { vw, vh } = vsize();
    // the whole tree if it fits readably; else the height, from the first lane (the chips jump along)
    const all = Math.min(vw / L.w, vh / L.h), lo = vw < 600 ? 0.6 : 0.55;
    cam.z = all >= lo ? Math.min(1, all) : Math.min(1, Math.max(lo, vh / L.h));
    cam.x = L.w * cam.z <= vw ? (vw - L.w * cam.z) / 2 : 0; cam.y = L.h * cam.z < vh ? (vh - L.h * cam.z) / 2 : 0;
    apply();
  }
  const zoomAt = (z, px, py, glide = false) => { z = Math.max(ZMIN, Math.min(ZMAX, z)); cam.x = px - ((px - cam.x) * z) / cam.z; cam.y = py - ((py - cam.y) * z) / cam.z; cam.z = z; apply(glide); };
  const zoomMid = (f) => { const { vw, vh } = vsize(); zoomAt(cam.z * f, vw / 2, vh / 2, true); };
  function toLane(i) {   // a lane's header at the top, the lane in the middle
    const ln = L.lanes[i], { vw } = vsize();
    if (!ln) return;
    if (cam.z < 0.6) cam.z = Math.min(1, Math.max(0.6, vw / (ln.w + 80)));
    cam.x = vw / 2 - (ln.x + ln.w / 2) * cam.z; cam.y = 0; apply(true);
  }
  function show(id) {   // the least panning that brings a node into view (for the keyboard)
    const p = L.pos[id], { vw, vh } = vsize(), m = 30;
    const x0 = cam.x + (p.x - NW / 2) * cam.z, x1 = cam.x + (p.x + NW / 2) * cam.z, y0 = cam.y + (p.y - NH / 2) * cam.z, y1 = cam.y + (p.y + NH / 2) * cam.z;
    if (x0 < m) cam.x += m - x0; else if (x1 > vw - m) cam.x -= x1 - (vw - m);
    if (y0 < m) cam.y += m - y0; else if (y1 > vh - m) cam.y -= y1 - (vh - m);
    apply(true);
  }

  // ── drawing
  const laneAt = (id) => L.lanes.find((l) => l.ids.includes(id));
  const place = (id) => { const g = L.gutterOf[id]; return g !== undefined ? g + 0.5 : L.lanes.indexOf(laneAt(id)); };
  function build() {
    const s = getState();
    L = layoutTree(cur);
    tabs.innerHTML = CURS.filter((c) => c.open(s) || c.cur === cur).map((c) => `<button type="button" class="btn btn-sm ${c.cur === cur ? 'on' : ''}" data-tv-cur="${c.cur}" aria-pressed="${c.cur === cur}">${c.name}</button>`).join('');
    laneBar.innerHTML = L.lanes.map((ln, i) => `<button type="button" class="tv-chip lane-${ln.key}" data-tv-lane="${i}" title="Go to ${esc(ln.name)}"><span aria-hidden="true">${ln.icon}</span> ${esc(ln.name)} <span class="tv-chip-n" data-lane-n="${i}"></span></button>`).join('');
    const lanesHtml = L.lanes.map((ln, i) => `<div class="tv-lane lane-${ln.key}" style="left:${ln.x}px;width:${ln.w}px;height:${L.h}px">`
        + `<div class="tv-lane-head"><span class="tv-lane-ic" aria-hidden="true">${ln.icon}</span><div><b>${esc(ln.name)}</b><span>${esc(ln.desc)}</span></div><span class="tv-lane-n" data-lane-n="${i}"></span></div></div>`).join('')
      + L.gutters.map((g) => `<div class="tv-gutter" style="left:${g.x}px;width:${g.w}px;height:${L.h}px;--rc:var(--lane-${L.lanes[g.between[0]].key});--rc2:var(--lane-${L.lanes[g.between[1]].key})"><span>Bridge</span></div>`).join('');
    const frames = L.frames.map((f) => `<div class="tv-pair" style="left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px"><span>★ Keystones: choose one</span></div>`).join('');
    const svg = `<svg class="tv-svg" width="${L.w}" height="${L.h}" aria-hidden="true">${L.edges.map((e) => `<path data-e="${e.from}>${e.to}" d="${e.d}" class="tv-edge${e.any ? ' any' : ''}"/>`).join('')}</svg>`;
    // Tab order: lane by lane, top to bottom
    const order = [...L.ids].sort((a, b) => place(a) - place(b) || L.depth[a] - L.depth[b] || L.pos[a].x - L.pos[b].x);
    world.style.width = `${L.w}px`; world.style.height = `${L.h}px`;
    world.innerHTML = lanesHtml + frames + svg + order.map(card).join('');
    sig = ''; sideSig = '';
    if (!sel || !L.ids.includes(sel)) sel = null;
    refresh();
  }
  function card(id) {
    const N = NODES[id], p = L.pos[id], g = L.gutterOf[id];
    const color = g !== undefined ? `--rc:var(--lane-${L.lanes[g].key});--rc2:var(--lane-${L.lanes[g + 1].key});` : '';
    const far = L.far[id] ? `<span class="tv-far">+ needs ${L.far[id].map((q) => `${laneAt(q)?.icon ?? ''} ${esc(NODES[q].name)}`).join(', ')}</span>` : '';
    const badge = N.group ? '<i class="tv-badge" title="Keystone: one of a pair">★</i>' : N.repeat ? '<i class="tv-badge" title="Endless: buy again and again">↻</i>' : '';
    return `<button type="button" class="tv-node lane-${laneAt(id).key}${g !== undefined ? ' bridge' : ''}" data-tv="${id}" style="${color}left:${p.x - NW / 2}px;top:${p.y - NH / 2}px;width:${NW}px;height:${NH}px">`
      + `<span class="tv-ic" aria-hidden="true">${N.icon ?? '•'}</span><span class="tv-tx"><b>${esc(N.name)}</b><span class="tv-sh">${esc(N.short ?? '')}</span></span>`
      + `<span class="tv-st" data-tv-cost></span>${badge}${far}</button>`
      // Buy on the card itself (Eric), a sibling since a button can't hold one; shown while you can afford it
      + `<button type="button" class="tv-buy" data-qnode="${id}" style="left:${p.x + NW / 2 - 6}px;top:${p.y + NH / 2 - 10}px" hidden>Buy</button>`;
  }

  function refresh() {
    if (!dlg.open || !L) return;
    const s = getState(), P = s.prestige;
    const now = `${cur}|${P.tree.join(',')}|${JSON.stringify(P.lv)}|${P.knowledge}|${P.shards}|${P.legacy}|${s.t < 60}`;
    if (now !== sig) {
      sig = now;
      for (const b of world.querySelectorAll('[data-tv]')) {
        const id = b.dataset.tv, st = nodeState(s, id), N = NODES[id], lv = S.nodeLevel(s, id);
        b.classList.remove('own', 'can', 'open', 'locked', 'shut', 'sel');
        b.classList.add(...st.split(' '));
        b.classList.toggle('sel', id === sel);
        b.querySelector('[data-tv-cost]').textContent = st === 'own' ? '✓' : st === 'shut' ? '—' : `${N.repeat && lv ? `Lv ${lv} · ` : ''}${num(S.nodeCost(s, id))}`;
        b.setAttribute('aria-label', `${N.name}: ${N.short ?? N.desc}. ${STATE_WORD(st)}${st === 'own' ? '' : `, ${num(S.nodeCost(s, id))}`}.`);
        const q = world.querySelector(`[data-qnode="${id}"]`);
        if (q) { q.hidden = !st.includes('can'); q.textContent = `${N.repeat && lv ? 'Buy next' : 'Buy'} · ${num(S.nodeCost(s, id))}`; q.setAttribute('aria-label', `Buy ${N.name} for ${num(S.nodeCost(s, id))}`); }
      }
      for (const l of world.querySelectorAll('[data-e]')) { const [a, b] = l.dataset.e.split('>'); l.classList.toggle('lit', P.tree.includes(a) && P.tree.includes(b)); l.classList.toggle('near', P.tree.includes(a) && !P.tree.includes(b)); }
    }
    const side2 = `${now}|${sel}`;
    if (side2 !== sideSig) { sideSig = side2; const f = document.activeElement?.dataset?.node; side.innerHTML = panel(s); if (f) side.querySelector(`[data-node="${f}"]`)?.focus(); }
    L.lanes.forEach((ln, i) => { const ids = buyable(s, ln.ids), own = ids.filter((id) => P.tree.includes(id)).length, fresh = ids.filter((id) => nodeState(s, id) === 'can').length, lv = ids.filter((id) => nodeState(s, id) === 'own can').length; for (const el of dlg.querySelectorAll(`[data-lane-n="${i}"]`)) { const t = `${own}/${ids.length}${fresh ? ` · ${fresh} new` : ''}${lv ? ` · ${lv} to level up` : ''}`; if (el.textContent !== t) el.textContent = t; } });
  }

  function panel(s) {
    const C = CURS.find((c) => c.cur === cur), have = s.prestige[cur], P = s.prestige;
    const ids = buyable(s, L.ids), owned = ids.filter((id) => P.tree.includes(id)).length;
    const head = `<p class="tv-have"><b>${num(have)}</b> ${C.unit(have)} to spend <span class="muted">· ${owned}/${ids.length} owned</span></p>`;
    const back = S.respecRefund(s, cur);
    const respec = back > 0 ? `<p class="small"><button type="button" class="btn btn-sm" data-respec="${cur}">↺ Take back ${num(back)} ${C.unit(back)}</button> <span class="muted">${s.t < 60 ? 'Free now.' : 'Restarts this run.'}</span></p>` : '';
    if (!sel) {
      return `${head}<p class="small muted">Click a card for the details. Drag to move; scroll or pinch to zoom; the chips above jump to a ${L.lanes.length > 1 ? 'lane' : 'part'}. On the keyboard: Tab into the tree, then the arrow keys.</p>
        <div class="tv-lanelist">${L.lanes.map((ln, i) => `<button type="button" class="tv-laneitem lane-${ln.key}" data-tv-lane="${i}"><span class="tv-lane-ic" aria-hidden="true">${ln.icon}</span><span><b>${esc(ln.name)}</b><span class="small muted">${esc(ln.desc)}</span></span><span class="small" data-lane-n="${i}"></span></button>`).join('')}</div>
        ${respec}${legend()}`;
    }
    const N = NODES[sel], st = nodeState(s, sel), why = S.nodeNeed(s, sel), cost = S.nodeCost(s, sel), lv = S.nodeLevel(s, sel);
    const ln = laneAt(sel), g = L.gutterOf[sel];
    const where = g !== undefined ? `${L.lanes[g].icon} ${esc(L.lanes[g].name)} + ${L.lanes[g + 1].icon} ${esc(L.lanes[g + 1].name)}` : `${ln.icon} ${esc(ln.name)}`;
    const need = (q) => `<li class="${P.tree.includes(q) ? 'good' : ''}">${P.tree.includes(q) ? '✓' : '○'} ${laneAt(q)?.icon ?? ''} ${esc(NODES[q].name)}</li>`;
    const needs = [needsOf(N).length ? `<p class="small muted">Needs${needsOf(N).length > 1 ? ' all of' : ''}</p><ul class="tv-needs">${needsOf(N).map(need).join('')}</ul>` : '',
      N.any ? `<p class="small muted">Needs one of</p><ul class="tv-needs">${N.any.map(need).join('')}</ul>` : ''].join('');
    const lock = lockedBy(sel, P.tree), pair = N.group ? NODE_IDS.filter((x) => x !== sel && NODES[x].group === N.group) : [];
    const kind = N.repeat ? `↻ Endless · level ${lv} · each level costs ×${N.repeat} the last` : N.group ? '★ Keystone: you can own only one of the pair' : g !== undefined ? 'Bridge: needs a node from each side' : '';
    return `${head}<div class="tv-detail lane-${ln.key}"${g !== undefined ? ` style="--rc2:var(--lane-${L.lanes[g + 1].key})"` : ''}>
      <p class="tv-where">${where}</p>
      <h3><span aria-hidden="true">${N.icon ?? ''}</span> ${esc(N.name)}</h3>
      ${kind ? `<p class="small muted">${kind}</p>` : ''}
      <p class="tv-glance">${esc(N.short ?? '')}</p>
      <p>${esc(N.desc)}</p>
      ${needs}
      ${pair.length ? `<p class="small ${lock ? 'warn' : 'muted'}">The other choice: ${pair.map((x) => `<button type="button" class="linkish" data-tv-go="${x}">${esc(NODES[x].name)}</button>`).join(', ')}.${lock ? ' Take back this tree to switch.' : ''}</p>` : ''}
      ${st === 'own' ? '<p class="good">✓ Owned</p>'
        : `<button type="button" class="btn ${why ? '' : 'primary'}" data-node="${sel}" ${why ? 'disabled' : ''}>${N.repeat && lv ? 'Buy the next level' : 'Buy'} for ${num(cost)} ${C.unit(cost)}</button>${why ? `<p class="small warn">${esc(why)}</p>` : ''}`}
      </div>
      <p class="small"><button type="button" class="linkish" data-tv-go="">← All ${L.lanes.length > 1 ? 'lanes' : 'parts'}</button></p>
      ${respec}`;
  }
  const legend = () => '<p class="small muted tv-legend"><span class="tv-key own"></span> owned <span class="tv-key can"></span> can buy <span class="tv-key open"></span> reachable <span class="tv-key locked"></span> not yet <span class="tv-key shut"></span> the other choice · ★ keystone · ↻ endless</p>';

  function pick(id, viaKeys = false) {
    sel = id; sig = '';
    refresh();
    if (id && viaKeys) show(id);
  }
  // arrow keys on a card: the nearest card that way
  function step(dir, at) {
    const from = L.pos[at];
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[dir];
    let best = null, bv = Infinity;
    for (const id of L.ids) {
      if (id === at) continue;
      const vx = L.pos[id].x - from.x, vy = L.pos[id].y - from.y, along = vx * dx + vy * dy, across = Math.abs(vx * dy - vy * dx);
      if (along <= 1) continue;
      const v = along + 2 * across;
      if (v < bv) { bv = v; best = id; }
    }
    if (best) { world.querySelector(`[data-tv="${best}"]`)?.focus({ preventScroll: true }); pick(best, true); }
  }

  // ── input
  // a card reached with the keyboard (focus-visible) also scrolls into view; a click never moves the tree
  world.addEventListener('focusin', (e) => { const b = e.target.closest('[data-tv]'); if (b && b.matches(':focus-visible') && b.dataset.tv !== sel) pick(b.dataset.tv, true); });
  world.addEventListener('click', (e) => { const id = e.target.closest('[data-tv]')?.dataset.tv; if (id) pick(id); });
  dlg.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) return;
    const n = e.target.closest('[data-tv]');
    if (n && e.key.startsWith('Arrow')) { e.preventDefault(); step(e.key, n.dataset.tv); }
    else if (e.key.startsWith('Arrow') && e.target === view) { e.preventDefault(); const k = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; cam.x += k[0] * 80; cam.y += k[1] * 80; apply(true); }
    else if (e.key === '+' || e.key === '=') zoomMid(1.25);
    else if (e.key === '-') zoomMid(0.8);
    else if (e.key === '0') fit();
  });
  dlg.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tv-cur],[data-tv-zoom],[data-tv-close],[data-tv-lane],[data-tv-go]');
    if (!t) return;
    if (t.dataset.tvCur) { cur = t.dataset.tvCur; sel = null; build(); fit(); }
    else if (t.dataset.tvZoom) { if (t.dataset.tvZoom === 'fit') fit(); else zoomMid(t.dataset.tvZoom === 'in' ? 1.25 : 0.8); }
    else if (t.dataset.tvLane !== undefined) toLane(+t.dataset.tvLane);
    else if (t.dataset.tvGo !== undefined) { const id = t.dataset.tvGo || null; pick(id, !!id); }
    else api.close();
  });
  // wheel: a mouse wheel zooms at the pointer, 15% a notch; a pinch on a trackpad (ctrl) zooms smoothly; two
  // fingers on a trackpad pan. A mouse is told by its notches (wheelDelta in steps of 120, or lines in
  // Firefox): deltaY alone is scaled by the display's zoom, so it isn't a whole number on a 125% screen.
  view.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = view.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const notches = e.deltaMode === 1 ? Math.abs(e.deltaY) / 3 : e.wheelDeltaY && !e.deltaX && e.wheelDeltaY % 120 === 0 ? Math.abs(e.wheelDeltaY) / 120 : 0;
    if (e.ctrlKey) zoomAt(cam.z * Math.exp(-e.deltaY * 0.01), px, py);
    else if (notches) zoomAt(cam.z * 1.15 ** (-Math.sign(e.deltaY) * Math.max(1, Math.round(notches))), px, py);
    else { cam.x -= e.deltaX; cam.y -= e.deltaY; apply(); }
  }, { passive: false });
  // drag to pan (from anywhere, cards too: a drag that moved isn't a click); two fingers pinch
  const pts = new Map();
  let drag = null, pinch = null, moved = false;
  const startDrag = (p) => { drag = { x: p.x, y: p.y, cx: cam.x, cy: cam.y }; };
  view.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { moved = false; startDrag(pts.get(e.pointerId)); }
    else if (pts.size === 2) {
      const [a, b] = [...pts.values()], r = view.getBoundingClientRect(), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: cam.z, wx: (mx - cam.x) / cam.z, wy: (my - cam.y) / cam.z };
      drag = null; moved = true;
    }
  });
  view.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { end(e); return; }   // the button came up somewhere we didn't hear
    p.x = e.clientX; p.y = e.clientY;
    if (pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()], r = view.getBoundingClientRect(), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      cam.z = Math.max(ZMIN, Math.min(ZMAX, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
      cam.x = mx - pinch.wx * cam.z; cam.y = my - pinch.wy * cam.z; apply();
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!moved) { if (Math.hypot(dx, dy) < 6) return; moved = true; view.setPointerCapture(e.pointerId); view.classList.add('dragging'); }
    cam.x = drag.cx + dx; cam.y = drag.cy + dy; apply();
  });
  function end(e) {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size === 1) startDrag([...pts.values()][0]);   // one finger left after a pinch: carry on panning from there
    if (!pts.size) { drag = null; view.classList.remove('dragging'); }
  }
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  view.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);   // the end of a drag isn't a click
  view.addEventListener('dragstart', (e) => e.preventDefault());
  addEventListener('resize', () => { if (dlg.open && L) apply(); });
  dlg.addEventListener('close', () => { clearInterval(timer); timer = 0; });

  const api = {
    open(which) {
      const s = getState();
      cur = which ?? CURS.filter((c) => c.open(s)).pop()?.cur ?? 'knowledge';
      sel = null;
      if (!dlg.open) dlg.showModal();
      build(); fit();
      clearInterval(timer); timer = setInterval(refresh, 400);
    },
    close() { if (dlg.open) dlg.close(); },
    pick(id) { if (L?.ids.includes(id)) { pick(id, true); return true; } return false; },
    refresh,
    toLane,
    get layout() { return L; },
    get camera() { return { ...cam }; },
  };
  return api;
}
