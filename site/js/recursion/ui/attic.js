// attic.js (ui): Grandma's Attic as a round map (docs/recursion/RECURSION-FINAL-TREE.md). The shoebox in the middle, the
// eight wings as spokes (one per ending), five rings outward, bridges between neighbouring wings, a capstone
// and a deep-shelf repeatable at each spoke's end, the heart under the shoebox, and the four far shelves on the
// diagonals. Small round nodes (234 cards wouldn't fit); the side panel has the details and the Buy button
// (data-hbuy, which main.js routes to S.atticBuy). Drag to pan, wheel or pinch to zoom, as in the tree view.
import * as S from '../engine/sim.js';
import { HEIR, HEIR_IDS, FIXED_IDS, WINGS, WING_IDS, SHELVES, RINGS } from '../content/attic.js';
import { num, dur } from '../engine/num.js';

// art pack 27 (docs/recursion/done/RECURSION-IMAGES-PACK27.md): painted keepsakes in /assets/recursion/attic/<name>.webp. The
// shoebox, heart, capstones, deep shelves, bridges, far shelves, the special kinds and each wing's recipe are
// painted; and (pack 28, RECURSION-IMAGES-PACK28.md) every ordinary ring keepsake as its own object, h_light10 →
// light10.webp, with its effect glyph (or the special kind's picture) as a corner badge. Emoji if a picture is missing
const WS_ = ['light', 'matter', 'time', 'mind', 'entropy', 'chance', 'bare', 'chord'];
const SHELF_ART = ['shelf-box', 'shelf-trunk', 'shelf-crate', 'shelf-chest'];
const KIND_ART = { '🌙': 'k-offline', '🧳': 'k-away', '🏁': 'k-start', '🎁': 'k-heir' };
const RING_ART = HEIR_IDS.filter((id) => HEIR[id].kind === 'node').map((id) => id.slice(2));   // pack 28: all 208
export const ATTIC_ART = new Set(['shoebox', 'heart', 'bridge', 'taped', ...SHELF_ART, ...Object.values(KIND_ART), ...RING_ART, ...WS_.flatMap((w) => [`wing-${w}`, `cap-${w}`, `deep-${w}`])]);
export function heirArt(id) {
  const N = HEIR[id];
  if (!N) return null;
  return id === 'shoebox' ? 'shoebox' : N.kind === 'heart' ? 'heart' : N.kind === 'bridge' ? 'bridge' : N.kind === 'cap' ? `cap-${N.wing}` : N.kind === 'deep' ? `deep-${N.wing}`
    : N.kind === 'shelf' ? SHELF_ART[N.shelf] : N.kind === 'node' ? (ATTIC_ART.has(id.slice(2)) ? id.slice(2) : KIND_ART[N.icon] ?? null) : null;
}
// a ring keepsake's effect, in the corner of its picture: the special kind's picture, or the effect glyph
export const heirBadge = (id) => { const N = HEIR[id]; if (N?.kind !== 'node' || !ATTIC_ART.has(id.slice(2))) return '';
  const k = KIND_ART[N.icon]; return `<b class="at-badge" aria-hidden="true">${k && ATTIC_ART.has(k) ? `<img src="/assets/recursion/attic/${k}.webp" alt="" width="16" height="16">` : esc(N.icon)}</b>`; };
export const atticImg = (name, glyph, px) => (name && ATTIC_ART.has(name) ? `<img class="at-pic" src="/assets/recursion/attic/${name}.webp" alt="" width="${px}" height="${px}" decoding="async">` : glyph);
export const heirIcon = (id, px) => atticImg(heirArt(id), HEIR[id].icon, px);
export const wingIcon = (w, px) => atticImg(`wing-${w}`, WINGS[w].icon, px);
export const shelfIcon = (k, px) => atticImg(SHELF_ART[k], SHELVES[k].icon, px);
const svgPic = (name, x, y, d) => (ATTIC_ART.has(name) ? `<image href="/assets/recursion/attic/${name}.webp" x="${x - d / 2}" y="${y - d / 2}" width="${d}" height="${d}"/>` : '');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ND = 40;                                              // a node's diameter
const R = [0, 220, 360, 510, 680, 860, 1020, 1140];         // ring radii: the shoebox, rings 1–5, capstones, the deep shelf
const SPAN = [0, 34, 38, 36, 40, 36];                       // degrees of its wing each ring spreads across
const HALF = 1500, SIZE = 2 * HALF;                         // the world: a square around the shoebox
const rad = (d) => (d * Math.PI) / 180;
const wingAngle = (w) => -90 + 45 * WING_IDS.indexOf(w);
const at = (deg, r) => ({ x: HALF + r * Math.cos(rad(deg)), y: HALF + r * Math.sin(rad(deg)) });

// every node's place on the map
export function layout() {
  const pos = {};
  pos.shoebox = at(0, 0);
  pos.h_heart = { x: HALF, y: HALF + 80 };
  for (const id of HEIR_IDS) {
    const N = HEIR[id];
    if (N.kind === 'node') {
      const n = HEIR_IDS.filter((q) => HEIR[q].kind === 'node' && HEIR[q].wing === N.wing && HEIR[q].ring === N.ring).length;
      const step = SPAN[N.ring] / n;
      pos[id] = at(wingAngle(N.wing) + (N.i - (n - 1) / 2) * step, R[N.ring]);
    } else if (N.kind === 'bridge') pos[id] = at(wingAngle(N.wing) + 22.5, R[N.ring]);
    else if (N.kind === 'cap') pos[id] = at(wingAngle(N.wing), R[6]);
    else if (N.kind === 'deep') pos[id] = at(wingAngle(N.wing), R[7]);
    else if (N.kind === 'shelf') pos[id] = at(-67.5 + 90 * N.shelf, 1230 + 105 * N.i);
  }
  return pos;
}
// owned · can (buy now) · open (reachable, short of Heirlooms) · locked (needs come first) · shut (taped: an ending, a shelf)
export function nodeState(s, id) {
  const N = HEIR[id], A = s.trans.attic, why = S.atticNeed(s, id);
  if (N.repeat && A.own.includes(id)) return why ? 'own' : 'own can';
  if (A.own.includes(id)) return 'own';
  if (!why) return 'can';
  if (/taped shut/.test(why)) return 'shut';
  if (N.needs.some((q) => !A.own.includes(q))) return 'locked';
  return 'open';
}
const WORD = { own: 'owned', can: 'can buy', 'own can': 'owned, next level ready', open: 'reachable', locked: 'not yet', shut: 'taped shut' };
const wingOf = (N) => N.wing ?? (N.kind === 'shelf' ? 'shelf' : 'home');
export const ownedFixed = (s) => FIXED_IDS.filter((id) => s.trans.attic.own.includes(id)).length;

export function startAttic(dlg, getState) {
  const view = dlg.querySelector('[data-at-view]'), world = dlg.querySelector('[data-at-world]'), side = dlg.querySelector('[data-at-side]'), chips = dlg.querySelector('[data-at-wings]');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pos = layout();
  let sel = null, cam = { x: 0, y: 0, z: 0.3 }, timer = 0, sig = '', sideSig = '';
  const ZMIN = 0.15, ZMAX = 1.6;
  const vsize = () => ({ vw: view.clientWidth || 800, vh: view.clientHeight || 600 });
  function apply(glide = false) {
    const { vw, vh } = vsize(), m = 120, ww = SIZE * cam.z, wh = SIZE * cam.z;
    cam.x = ww <= vw ? Math.min(Math.max(cam.x, 0), vw - ww) : Math.min(m, Math.max(vw - ww - m, cam.x));
    cam.y = wh <= vh ? Math.min(Math.max(cam.y, 0), vh - wh) : Math.min(m, Math.max(vh - wh - m, cam.y));
    world.classList.toggle('glide', glide && !reduced());
    world.style.transform = `translate(${Math.round(cam.x)}px, ${Math.round(cam.y)}px) scale(${cam.z})`;
  }
  const centerOn = (p, z = cam.z, glide = true) => { const { vw, vh } = vsize(); cam.z = Math.max(ZMIN, Math.min(ZMAX, z)); cam.x = vw / 2 - p.x * cam.z; cam.y = vh / 2 - p.y * cam.z; apply(glide); };
  function fit() { const { vw, vh } = vsize(); centerOn({ x: HALF, y: HALF }, Math.min(vw, vh) / (2 * 1250), false); }
  const zoomAt = (z, px, py, glide = false) => { z = Math.max(ZMIN, Math.min(ZMAX, z)); cam.x = px - ((px - cam.x) * z) / cam.z; cam.y = py - ((py - cam.y) * z) / cam.z; cam.z = z; apply(glide); };
  const zoomMid = (f) => { const { vw, vh } = vsize(); zoomAt(cam.z * f, vw / 2, vh / 2, true); };
  const toWing = (w) => centerOn(at(wingAngle(w), 600), Math.max(cam.z, 0.55));

  function build() {
    const rings = R.slice(1, 6).map((r) => `<circle cx="${HALF}" cy="${HALF}" r="${r}" class="at-ring"/>`).join('');
    const spokes = WING_IDS.map((w) => { const a = at(wingAngle(w), 160), b = at(wingAngle(w), R[7]); return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="at-spoke wing-${w}"/>`; }).join('');
    const edges = HEIR_IDS.filter((id) => id !== 'h_heart').flatMap((id) => HEIR[id].needs.map((q) => `<line data-e="${q}>${id}" x1="${pos[q].x}" y1="${pos[q].y}" x2="${pos[id].x}" y2="${pos[id].y}" class="at-edge"/>`)).join('');
    const labels = WING_IDS.map((w) => { const p = at(wingAngle(w), R[7] + 95), q = at(wingAngle(w), R[7] + 150), a = ATTIC_ART.has(`wing-${w}`); return `${svgPic(`wing-${w}`, q.x, q.y, 72)}<text x="${p.x}" y="${p.y}" class="at-label">${a ? '' : `${esc(WINGS[w].icon)} `}${esc(WINGS[w].name)}</text>`; }).join('')
      + SHELVES.map((sh, k) => { const p = at(-67.5 + 90 * k, 1150), a = ATTIC_ART.has(SHELF_ART[k]); return `${svgPic(SHELF_ART[k], p.x, p.y - 46, 56)}<text x="${p.x}" y="${p.y}" class="at-label small">${a ? '' : `${esc(sh.icon)} `}${esc(sh.name)}</text>`; }).join('');
    const nodes = HEIR_IDS.map((id) => {
      const N = HEIR[id], p = pos[id], big = N.kind === 'cap' || N.kind === 'heart' || N.kind === 'root', d = big ? ND + 16 : ND;
      return `<button type="button" class="at-node wing-${wingOf(N)} k-${N.kind}" data-at="${id}" style="left:${p.x - d / 2}px;top:${p.y - d / 2}px;width:${d}px;height:${d}px"><span aria-hidden="true">${heirIcon(id, d)}</span>${heirBadge(id)}<i data-at-cost></i></button>`;
    }).join('');
    world.style.width = `${SIZE}px`; world.style.height = `${SIZE}px`;
    world.innerHTML = `<svg class="at-svg" width="${SIZE}" height="${SIZE}" aria-hidden="true">${rings}${spokes}${edges}${labels}</svg>${nodes}`;
    chips.innerHTML = WING_IDS.map((w) => `<button type="button" class="tv-chip wing-${w}" data-at-wing="${w}" title="Go to ${esc(WINGS[w].name)}"><span aria-hidden="true">${wingIcon(w, 20)}</span> ${esc(WINGS[w].short)}</button>`).join('');
    sig = ''; sideSig = '';
    refresh();
  }
  function refresh() {
    if (!dlg.open) return;
    const s = getState(), A = s.trans.attic;
    const now = `${A.own.join(',')}|${JSON.stringify(A.lv)}|${Math.floor(A.h)}|${A.shelves.join(',')}|${(s.trans.endings ?? []).join(',')}`;
    if (now !== sig) {
      sig = now;
      for (const b of world.querySelectorAll('[data-at]')) {
        const id = b.dataset.at, N = HEIR[id], st = nodeState(s, id), lv = S.atticLevel(s, id);
        b.className = b.className.replace(/ (own|can|open|locked|shut|sel)\b/g, '');
        b.classList.add(...st.split(' '));
        b.classList.toggle('sel', id === sel);
        b.querySelector('[data-at-cost]').textContent = st === 'own' && !N.repeat ? '' : st === 'shut' ? '' : `${N.repeat && lv ? `${lv}·` : ''}${num(S.atticCost(s, id), 0)}`;
        b.setAttribute('aria-label', `${N.name}: ${N.desc} ${WORD[st]}${st === 'own' ? '' : `, ${num(S.atticCost(s, id), 0)} Heirlooms`}.`);
        b.title = N.name;
      }
      for (const l of world.querySelectorAll('[data-e]')) { const [a, b] = l.dataset.e.split('>'); l.classList.toggle('lit', A.own.includes(a) && A.own.includes(b)); l.classList.toggle('near', A.own.includes(a) && !A.own.includes(b)); }
    }
    const side2 = `${now}|${sel}`;
    if (side2 !== sideSig) { sideSig = side2; side.innerHTML = panel(s); }
  }
  function panel(s) {
    const A = s.trans.attic, rate = S.atticRate(s);
    const head = `<p class="tv-have"><b>${num(A.h, 0)}</b> Heirlooms <span class="muted">· +${num(rate, 1)} an hour · ${ownedFixed(s)}/${FIXED_IDS.length} found</span></p>`;
    if (!sel) {
      const wings = WING_IDS.map((w) => { const ids = FIXED_IDS.filter((id) => HEIR[id].wing === w && HEIR[id].kind !== 'bridge'), own = ids.filter((id) => A.own.includes(id)).length, seen = (s.trans.endings ?? []).includes(w);
        return `<button type="button" class="tv-laneitem wing-${w}" data-at-wing="${w}"><span class="tv-lane-ic" aria-hidden="true">${wingIcon(w, 30)}</span><span><b>${esc(WINGS[w].name)}</b><span class="small muted">${esc(WINGS[w].desc)}${seen ? '' : ` Rings 3–5 open with ${esc(WINGS[w].ending)}.`}</span></span><span class="tv-lane-n">${own}/${ids.length}</span></button>`; }).join('');
      return `${head}<p class="small muted">Everything Grandma kept, from every universe you’ve run. Heirlooms come by the hour, here or away (up to ${S.atticAway(s)} days away), and a few with each Transcendence. Click a keepsake for the details; drag to move, scroll or pinch to zoom.</p>
        <div class="tv-lanelist">${wings}</div>${legend()}`;
    }
    const N = HEIR[sel], st = nodeState(s, sel), why = S.atticNeed(s, sel), cost = S.atticCost(s, sel), lv = S.atticLevel(s, sel);
    const where = N.kind === 'bridge' ? `${wingIcon(N.wing, 18)} ${esc(WINGS[N.wing].name)} + ${wingIcon(N.wing2, 18)} ${esc(WINGS[N.wing2].name)}` : N.wing ? `${wingIcon(N.wing, 18)} ${esc(WINGS[N.wing].name)}${N.ring <= RINGS ? ` · ring ${N.ring}` : ''}`
      : N.kind === 'shelf' ? `${shelfIcon(N.shelf, 18)} ${esc(SHELVES[N.shelf].name)}` : 'The middle of the attic';
    const kind = { cap: 'Capstone: needs the whole outer ring of its wing', deep: `↻ The deep shelf · level ${lv} · each level costs ×${N.repeat} the last`, bridge: 'Bridge: needs the facing keepsake on both sides', heart: 'The heart: needs all eight capstones', shelf: `A far shelf: opened by one run past ${SHELVES[N.shelf]?.at} FLOP` }[N.kind] ?? '';
    const needs = N.needs.length ? `<p class="small muted">Needs${N.needs.length > 1 ? ' all of' : ''}</p><ul class="tv-needs">${N.needs.map((q) => `<li class="${A.own.includes(q) ? 'good' : ''}">${A.own.includes(q) ? '✓' : '○'} <button type="button" class="linkish" data-at-go="${q}">${esc(HEIR[q].name)}</button></li>`).join('')}</ul>` : '';
    return `${head}<div class="tv-detail wing-${wingOf(N)}">
      <p class="tv-where">${where}</p>
      <h3><span class="at-h3pic" aria-hidden="true">${heirIcon(sel, 44)}${heirBadge(sel)}</span> ${esc(N.name)}</h3>
      ${kind ? `<p class="small muted">${kind}</p>` : ''}
      <p class="tv-glance">${esc(N.desc)}</p>
      ${needs}
      ${st === 'own' ? '<p class="good">✓ Yours</p>'
        : `<button type="button" class="btn ${why ? '' : 'primary'}" data-hbuy="${sel}" ${why ? 'disabled' : ''}>${N.repeat && lv ? 'Buy the next level' : 'Keep it'} for ${num(cost, 0)} Heirlooms</button>${why ? `<p class="small warn">${esc(why)}</p>` : ''}${why === 'Not enough Heirlooms.' && rate > 0 ? `<p class="small muted">About ${dur(((cost - A.h) / rate) * 3600)} at today’s rate.</p>` : ''}`}
      </div>
      <p class="small"><button type="button" class="linkish" data-at-go="">← All wings</button></p>`;
  }
  const legend = () => '<p class="small muted tv-legend"><span class="tv-key own"></span> yours <span class="tv-key can"></span> can keep <span class="tv-key open"></span> reachable <span class="tv-key locked"></span> not yet <span class="tv-key shut"></span> taped shut</p>';
  function pick(id, move = false) { sel = id; sig = ''; refresh(); if (id && move) centerOn(pos[id], Math.max(cam.z, 0.7)); }

  world.addEventListener('click', (e) => { const id = e.target.closest('[data-at]')?.dataset.at; if (id) pick(id); });
  world.addEventListener('focusin', (e) => { const b = e.target.closest('[data-at]'); if (b && b.matches(':focus-visible') && b.dataset.at !== sel) pick(b.dataset.at, true); });
  dlg.addEventListener('click', (e) => {
    const t = e.target.closest('[data-at-zoom],[data-at-close],[data-at-wing],[data-at-go]');
    if (!t) return;
    if (t.dataset.atZoom) { if (t.dataset.atZoom === 'fit') fit(); else zoomMid(t.dataset.atZoom === 'in' ? 1.25 : 0.8); }
    else if (t.dataset.atWing) toWing(t.dataset.atWing);
    else if (t.dataset.atGo !== undefined) pick(t.dataset.atGo || null, !!t.dataset.atGo);
    else api.close();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) return;
    if (e.key.startsWith('Arrow') && e.target === view) { e.preventDefault(); const k = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; cam.x += k[0] * 80; cam.y += k[1] * 80; apply(true); }
    else if (e.key === '+' || e.key === '=') zoomMid(1.25);
    else if (e.key === '-') zoomMid(0.8);
    else if (e.key === '0') fit();
  });
  view.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = view.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const notches = e.deltaMode === 1 ? Math.abs(e.deltaY) / 3 : e.wheelDeltaY && !e.deltaX && e.wheelDeltaY % 120 === 0 ? Math.abs(e.wheelDeltaY) / 120 : 0;
    if (e.ctrlKey) zoomAt(cam.z * Math.exp(-e.deltaY * 0.01), px, py);
    else if (notches) zoomAt(cam.z * 1.15 ** (-Math.sign(e.deltaY) * Math.max(1, Math.round(notches))), px, py);
    else { cam.x -= e.deltaX; cam.y -= e.deltaY; apply(); }
  }, { passive: false });
  const pts = new Map();
  let drag = null, pinch = null, moved = false;
  const startDrag = (p) => { drag = { x: p.x, y: p.y, cx: cam.x, cy: cam.y }; };
  view.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) { moved = false; startDrag(pts.get(e.pointerId)); }
    else if (pts.size === 2) {
      const [a, b] = [...pts.values()], r = view.getBoundingClientRect(), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: cam.z, wx: (mx - cam.x) / cam.z, wy: (my - cam.y) / cam.z }; drag = null; moved = true;
    }
  });
  view.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { end(e); return; }
    p.x = e.clientX; p.y = e.clientY;
    if (pinch && pts.size >= 2) {
      const [a, b] = [...pts.values()], r = view.getBoundingClientRect(), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top;
      cam.z = Math.max(ZMIN, Math.min(ZMAX, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d)); cam.x = mx - pinch.wx * cam.z; cam.y = my - pinch.wy * cam.z; apply();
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
    if (pts.size === 1) startDrag([...pts.values()][0]);
    if (!pts.size) { drag = null; view.classList.remove('dragging'); }
  }
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  view.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  view.addEventListener('dragstart', (e) => e.preventDefault());
  addEventListener('resize', () => { if (dlg.open) apply(); });
  dlg.addEventListener('close', () => { clearInterval(timer); timer = 0; });

  const api = {
    open(id = null) {
      if (!dlg.open) dlg.showModal();
      build(); fit();
      if (id && HEIR[id]) pick(id, true); else pick(null);
      clearInterval(timer); timer = setInterval(refresh, 400);
    },
    close() { if (dlg.open) dlg.close(); },
    refresh,
  };
  return api;
}
