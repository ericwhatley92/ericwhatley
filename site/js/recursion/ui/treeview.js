// treeview.js: the specialization trees as graphs you pan around (T3 of docs/RECURSION-TREE-PLAN.md).
// A full-screen dialog: one tree per currency (Knowledge, Shards, Legacy), laid out from the prerequisites
// alone, so content only says what needs what. Nodes are buttons (Tab and the arrow keys move between
// them); the side panel shows the picked node and its Buy button, which is the same data-node command the
// rest of the page uses (main.js runs it). The view only reads the state.
import * as S from '../engine/sim.js';
import { NODES, NODE_IDS, TREES, needsOf, lockedBy } from '../content/tree.js';
import { num } from '../engine/num.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const CURS = [
  { cur: 'knowledge', name: 'Knowledge', unit: (n) => 'Knowledge', open: (s) => s.prestige.distills > 0 || s.prestige.knowledgeAll > 0 || s.prestige.tree.length > 0 },
  { cur: 'shards', name: 'Shards', unit: (n) => (n === 1 ? 'Shard' : 'Shards'), open: (s) => s.prestige.sings > 0 },
  { cur: 'legacy', name: 'Legacy', unit: () => 'Legacy', open: (s) => s.prestige.migrations > 0 },
];
const curOf = (id) => NODES[id].cur ?? 'knowledge';
export const treesOf = (cur) => Object.keys(TREES).filter((t) => (TREES[t].cur ?? 'knowledge') === cur && !TREES[t].later);
const NW = 128, NH = 50;   // a node's box, in world units
const R0 = 190, STEP = 150;   // the first ring's radius, and the step out (wider than a box, so spokes that run sideways don't overlap)

// ── layout (pure; tested). Depth is the longest chain of prerequisites inside the same currency. With
// several regions (the Knowledge tree) each region gets a sector of a circle and depth is the radius; with
// one, the tree grows downward. A node sits at the mean of its parents, then each ring (or row) is spread
// out so no two boxes overlap.
export function layoutTree(cur) {
  const ids = Object.keys(NODES).filter((id) => curOf(id) === cur && treesOf(cur).includes(NODES[id].tree));
  const parents = (id) => [...needsOf(NODES[id]), ...(NODES[id].any ?? [])].filter((p) => ids.includes(p));
  const depth = {};
  const d = (id, seen = new Set()) => { if (depth[id] !== undefined) return depth[id]; if (seen.has(id)) return 0; seen.add(id); const ps = parents(id); return (depth[id] = ps.length ? 1 + Math.max(...ps.map((p) => d(p, seen))) : 0); };
  ids.forEach((id) => d(id));
  const regions = treesOf(cur), radial = regions.length > 1, pos = {}, u = {};
  const maxD = Math.max(0, ...Object.values(depth));
  for (let k = 0; k <= maxD; k++) {
    const layer = ids.filter((id) => depth[id] === k);
    const R = R0 + k * STEP, gap = radial ? (NW + 22) / R : NW + 26;
    for (const id of layer) {
      const ps = parents(id), reg = regions.indexOf(NODES[id].tree);
      const home = radial ? -Math.PI / 2 + (2 * Math.PI * reg) / regions.length : (reg + 0.5) * 400;
      if (!ps.length) { const sib = layer.filter((x) => !parents(x).length && NODES[x].tree === NODES[id].tree); u[id] = home + (sib.indexOf(id) - (sib.length - 1) / 2) * gap; }
      else if (radial) { let x = 0, y = 0; for (const p of ps) { x += Math.cos(u[p]); y += Math.sin(u[p]); } u[id] = Math.atan2(y, x); }
      else u[id] = ps.reduce((a, p) => a + u[p], 0) / ps.length;
      if (ps.length && radial) u[id] += 0.15 * angleDiff(home, u[id]);   // a little toward its own region
    }
    // spread: sort by position, then push apart until every neighbor is at least `gap` away
    const order = layer.sort((a, b) => u[a] - u[b] || (a < b ? -1 : 1));
    for (let it = 0; it < 60; it++) {
      let moved = false;
      for (let i = 1; i < order.length; i++) {
        const a = order[i - 1], b = order[i], over = gap - (u[b] - u[a]);
        if (over > 1e-9) { u[a] -= over / 2; u[b] += over / 2; moved = true; }
      }
      if (radial && order.length > 1) { const a = order[order.length - 1], b = order[0], over = gap - (u[b] + 2 * Math.PI - u[a]); if (over > 1e-9) { u[a] -= over / 2; u[b] += over / 2; moved = true; } }
      if (!moved) break;
    }
    for (const id of layer) pos[id] = radial ? { x: Math.cos(u[id]) * R, y: Math.sin(u[id]) * R } : { x: u[id], y: k * 110 };
  }
  // the world's box, with room around it
  const rim = radial ? R0 + (maxD + 0.75) * STEP + 30 : 0;   // room for the region names
  const xs = [...ids.map((id) => pos[id].x), -rim, rim], ys = [...ids.map((id) => pos[id].y), -rim, rim];
  const x0 = Math.min(0, ...xs) - NW, y0 = Math.min(0, ...ys) - NH * 1.5, x1 = Math.max(0, ...xs) + NW, y1 = Math.max(0, ...ys) + NH * 1.5;
  for (const id of ids) { pos[id].x -= x0; pos[id].y -= y0; }
  const edges = [];
  for (const id of ids) {
    for (const p of needsOf(NODES[id])) if (ids.includes(p)) edges.push({ from: p, to: id, any: false });
    for (const p of NODES[id].any ?? []) if (ids.includes(p)) edges.push({ from: p, to: id, any: true });
  }
  return { ids, pos, edges, w: x1 - x0, h: y1 - y0, center: radial ? { x: -x0, y: -y0 } : null, regions, depth };
}
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// a node's state, for its look and the panel
export function nodeState(s, id) {
  const own = s.prestige.tree.includes(id), N = NODES[id];
  if (own && !N.repeat) return 'own';
  if (lockedBy(id, s.prestige.tree)) return 'shut';
  const why = S.nodeNeed(s, id);
  if (!why) return own ? 'own can' : 'can';
  return /^Needs/.test(why) ? 'locked' : own ? 'own' : 'open';
}

export function startTreeView(dlg, getState, opts = {}) {
  const view = dlg.querySelector('[data-tv-view]'), world = dlg.querySelector('[data-tv-world]'), side = dlg.querySelector('[data-tv-side]'), tabs = dlg.querySelector('[data-tv-tabs]');
  let cur = 'knowledge', L = null, sel = null, cam = { x: 0, y: 0, z: 1 }, timer = 0, sig = '', sideSig = '';
  const apply = () => { world.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})`; };
  const fit = () => {
    const vw = view.clientWidth || 800, vh = view.clientHeight || 600;
    cam.z = Math.max(vw < 600 ? 0.55 : 0.3, Math.min(1, vw / L.w, vh / L.h));   // on a phone, start close enough to read
    cam.x = (vw - L.w * cam.z) / 2; cam.y = (vh - L.h * cam.z) / 2; apply();
  };
  const zoomAt = (z, px, py) => { z = Math.max(0.3, Math.min(2, z)); cam.x = px - ((px - cam.x) * z) / cam.z; cam.y = py - ((py - cam.y) * z) / cam.z; cam.z = z; apply(); };
  const show = (id) => {   // pan so a node is in view
    const p = L.pos[id], vw = view.clientWidth, vh = view.clientHeight, x = cam.x + p.x * cam.z, y = cam.y + p.y * cam.z, m = 90;
    if (x < m || x > vw - m || y < m || y > vh - m) { cam.x = vw / 2 - p.x * cam.z; cam.y = vh / 2 - p.y * cam.z; apply(); }
  };

  function build() {
    const s = getState();
    L = layoutTree(cur);
    tabs.innerHTML = CURS.filter((c) => c.open(s) || c.cur === cur).map((c) => `<button type="button" class="btn btn-sm ${c.cur === cur ? 'on' : ''}" data-tv-cur="${c.cur}" aria-pressed="${c.cur === cur}">${c.name}</button>`).join('');
    const line = (e) => { const a = L.pos[e.from], b = L.pos[e.to]; return `<line data-e="${e.from}>${e.to}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="tv-edge${e.any ? ' any' : ''}"/>`; };
    const rings = L.center ? Array.from({ length: 1 + Math.max(0, ...Object.values(L.depth)) }, (_, k) => `<circle cx="${L.center.x}" cy="${L.center.y}" r="${R0 + k * STEP}" class="tv-ring"/>`).join('') : '';
    const labels = L.center ? L.regions.map((t, i) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / L.regions.length, r = R0 + (Math.max(0, ...Object.values(L.depth)) + 0.75) * STEP; return `<text x="${L.center.x + Math.cos(a) * r}" y="${L.center.y + Math.sin(a) * r}" class="tv-region">${TREES[t].icon} ${esc(TREES[t].name)}</text>`; }).join('') : '';
    // Tab order: by region, then depth
    const order = [...L.ids].sort((a, b) => L.regions.indexOf(NODES[a].tree) - L.regions.indexOf(NODES[b].tree) || L.depth[a] - L.depth[b]);
    world.style.width = `${L.w}px`; world.style.height = `${L.h}px`;
    world.innerHTML = `<svg class="tv-svg" width="${L.w}" height="${L.h}" aria-hidden="true">${rings}${labels}${L.edges.map(line).join('')}</svg>`
      + order.map((id) => { const N = NODES[id], p = L.pos[id]; return `<button type="button" class="tv-node${N.repeat ? ' deep' : ''}${N.group ? ' key' : ''}" data-tv="${id}" style="left:${p.x - NW / 2}px;top:${p.y - NH / 2}px;width:${NW}px;height:${NH}px"><b>${esc(N.name)}</b><span class="mono" data-tv-cost></span></button>`; }).join('');
    sig = ''; sideSig = '';
    if (!sel || !L.ids.includes(sel)) sel = null;
    refresh();
  }

  function refresh() {
    if (!dlg.open || !L) return;
    const s = getState(), P = s.prestige;
    const now = `${cur}|${P.tree.join(',')}|${JSON.stringify(P.lv)}|${P.knowledge}|${P.shards}|${P.legacy}|${s.t < 60}`;
    if (now !== sig) {
      sig = now;
      for (const b of world.querySelectorAll('[data-tv]')) {
        const id = b.dataset.tv, st = nodeState(s, id), N = NODES[id], lv = S.nodeLevel(s, id);
        b.className = `tv-node ${st}${N.repeat ? ' deep' : ''}${N.group ? ' key' : ''}${id === sel ? ' sel' : ''}`;
        b.querySelector('[data-tv-cost]').textContent = st === 'own' && !N.repeat ? '✓' : `${N.repeat ? `Lv ${lv} · ` : ''}${num(S.nodeCost(s, id))}`;
        b.setAttribute('aria-label', `${N.name}. ${st.includes('own') && !N.repeat ? 'Owned' : st === 'shut' ? 'Locked by your other choice' : st === 'locked' ? 'Not reachable yet' : st.includes('can') ? 'Can buy' : 'Not enough to buy'}.`);
      }
      for (const l of world.querySelectorAll('[data-e]')) { const [a, b] = l.dataset.e.split('>'); l.classList.toggle('lit', P.tree.includes(a) && P.tree.includes(b)); l.classList.toggle('near', P.tree.includes(a) && !P.tree.includes(b)); }
    }
    const side2 = `${now}|${sel}`;
    if (side2 !== sideSig) { sideSig = side2; const f = document.activeElement?.dataset?.node; side.innerHTML = panel(s); if (f) side.querySelector(`[data-node="${f}"]`)?.focus(); }
  }

  function panel(s) {
    const C = CURS.find((c) => c.cur === cur), have = s.prestige[cur], P = s.prestige;
    const owned = L.ids.filter((id) => P.tree.includes(id)).length;
    const head = `<p class="small">${num(have)} ${C.unit(have)} to spend · ${owned}/${L.ids.length} nodes</p>`;
    const back = S.respecRefund(s, cur);
    const respec = back > 0 ? `<p class="small"><button type="button" class="btn btn-sm" data-respec="${cur}">↺ Take back ${num(back)} ${C.unit(back)}</button> <span class="muted">${s.t < 60 ? 'Free now.' : 'Restarts this run.'}</span></p>` : '';
    if (!sel) return `${head}<p class="small muted">Pick a node to see what it does. Drag or use the arrow keys to move around; + and − zoom.</p>${respec}${legend()}`;
    const N = NODES[sel], st = nodeState(s, sel), why = S.nodeNeed(s, sel), cost = S.nodeCost(s, sel), lv = S.nodeLevel(s, sel);
    const needs = [needsOf(N).length ? `Needs ${needsOf(N).map((a) => esc(NODES[a].name)).join(' and ')}` : '', N.any ? `Needs ${N.any.map((a) => esc(NODES[a].name)).join(' or ')}` : ''].filter(Boolean).join('. ');
    const lock = lockedBy(sel, P.tree), pair = N.group ? NODE_IDS.filter((x) => x !== sel && NODES[x].group === N.group).map((x) => NODES[x].name) : [];
    const kind = N.repeat ? `Depth · Lv ${lv} · each level ×${N.repeat} the price` : N.group ? 'Keystone' : '';
    return `${head}<h3>${esc(N.name)}</h3>${kind ? `<p class="small muted">${kind}</p>` : ''}<p>${esc(N.desc)}</p>
      ${needs ? `<p class="small muted">${needs}.</p>` : ''}
      ${pair.length ? `<p class="small ${lock ? 'warn' : 'muted'}">One or the other: ${esc(pair.join(', '))}.${lock ? ' Take back to switch.' : ''}</p>` : ''}
      ${st === 'own' && !N.repeat ? '<p class="small">✓ Owned.</p>'
        : `<button type="button" class="btn ${why ? '' : 'btn-primary'}" data-node="${sel}" ${why ? 'disabled' : ''}>Buy for ${num(cost)} ${C.unit(cost)}</button>${why ? `<p class="small warn">${esc(why)}</p>` : ''}`}
      ${respec}`;
  }
  const legend = () => '<p class="small muted tv-legend"><span class="tv-key own"></span> owned <span class="tv-key can"></span> can buy <span class="tv-key open"></span> reachable <span class="tv-key locked"></span> not yet <span class="tv-key shut"></span> the other choice</p>';

  function pick(id) {
    sel = id; sig = '';
    refresh();
    if (id) show(id);
  }
  // arrow keys: the nearest node in that direction
  function step(dir, at) {
    const here = at ?? sel, from = here && L.pos[here];
    if (!from) { const first = world.querySelector('[data-tv]'); first?.focus(); pick(first?.dataset.tv ?? null); return; }
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[dir];
    let best = null, bv = Infinity;
    for (const id of L.ids) {
      if (id === here) continue;
      const vx = L.pos[id].x - from.x, vy = L.pos[id].y - from.y, along = vx * dx + vy * dy, across = Math.abs(vx * dy - vy * dx);
      if (along <= 1) continue;
      const v = along + 2 * across;
      if (v < bv) { bv = v; best = id; }
    }
    if (best) { world.querySelector(`[data-tv="${best}"]`)?.focus(); pick(best); }
  }

  // input
  world.addEventListener('focusin', (e) => { const id = e.target.closest('[data-tv]')?.dataset.tv; if (id && id !== sel) pick(id); });
  world.addEventListener('click', (e) => { const id = e.target.closest('[data-tv]')?.dataset.tv; if (id && !dragged) pick(id); });
  dlg.addEventListener('keydown', (e) => {
    const n = e.target.closest('[data-tv]');
    if (n && e.key.startsWith('Arrow')) { e.preventDefault(); step(e.key, n.dataset.tv); }
    else if ((e.key === '+' || e.key === '=') && !e.target.matches('input')) zoomAt(cam.z * 1.25, view.clientWidth / 2, view.clientHeight / 2);
    else if (e.key === '-' && !e.target.matches('input')) zoomAt(cam.z / 1.25, view.clientWidth / 2, view.clientHeight / 2);
  });
  dlg.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tv-cur],[data-tv-zoom],[data-tv-close]');
    if (!t) return;
    if (t.dataset.tvCur) { cur = t.dataset.tvCur; sel = null; build(); fit(); }
    else if (t.dataset.tvZoom) zoomAt(cam.z * (t.dataset.tvZoom === 'in' ? 1.25 : 0.8), view.clientWidth / 2, view.clientHeight / 2);
    else api.close();
  });
  view.addEventListener('wheel', (e) => { e.preventDefault(); const r = view.getBoundingClientRect(); zoomAt(cam.z * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  const pts = new Map();
  let dragged = false, pinch = 0;
  view.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); dragged = false; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  view.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    if (pts.size === 2) {
      p.x = e.clientX; p.y = e.clientY;
      const [a, b] = [...pts.values()], dd = Math.hypot(a.x - b.x, a.y - b.y), r = view.getBoundingClientRect();
      if (pinch) zoomAt(cam.z * (dd / pinch), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      pinch = dd; dragged = true; return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    if (!dragged) view.setPointerCapture(e.pointerId);
    dragged = true; cam.x += dx; cam.y += dy; p.x = e.clientX; p.y = e.clientY; apply();
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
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
    pick(id) { if (L?.ids.includes(id)) { pick(id); return true; } return false; },
    refresh,
    get layout() { return L; },
  };
  return api;
}
