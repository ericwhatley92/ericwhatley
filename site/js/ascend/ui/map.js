// map.js: draws the valley on a canvas and turns pointer events into tile coordinates.
// Read-only with respect to the game state: it only draws what it's given.
import { BUILDINGS } from '../content/buildings.js';
import { T, idx } from '../engine/world.js';
import { siteProblem } from '../engine/sim.js';

export const TS = 24;   // tile size in CSS pixels at full size
const GROUND = { [T.water]: '#2a5a86', [T.grass]: '#55713c', [T.forest]: '#4b6a35', [T.rock]: '#74716a', [T.clay]: '#94623d', [T.ore]: '#6a5c66' };

export function createMap(canvas, { onClick, onHover, onLeave }) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, fitW = 0, last = null;
  // scale the canvas to fill its box, and keep the backing store sharp at that size
  function fit() {
    if (!W) return;
    const box = canvas.parentElement, cs = getComputedStyle(box);
    const pw = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const ph = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const narrow = matchMedia('(max-width: 900px)').matches;
    const k = Math.max(0.3, narrow ? pw / (W * TS) : Math.min(pw / (W * TS), ph / (H * TS)));
    const cw = Math.floor(W * TS * k), ch = Math.floor(H * TS * k);
    if (cw === fitW) return;
    fitW = cw;
    canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    ctx.setTransform(k * dpr * (canvas.width / (cw * dpr)), 0, 0, k * dpr * (canvas.height / (ch * dpr)), 0, 0);
    if (last) draw(...last);
  }
  new ResizeObserver(fit).observe(canvas.parentElement);
  function size(map) {
    if (W === map.w && H === map.h) return;
    W = map.w; H = map.h; fitW = 0;
    fit();
  }
  const tileOf = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * W), y = Math.floor(((e.clientY - r.top) / r.height) * H);
    return x >= 0 && y >= 0 && x < W && y < H ? { x, y } : null;
  };
  canvas.addEventListener('click', (e) => { const t = tileOf(e); if (t) onClick(t.x, t.y, e); });
  canvas.addEventListener('mousemove', (e) => onHover(tileOf(e), e));
  canvas.addEventListener('mouseleave', () => onLeave());
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); onClick(-1, -1, e); });

  function draw(s, view) {
    last = [s, view];
    size(s.map);
    const m = s.map;
    // ground
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = idx(x, y), t = m.t[k];
      ctx.fillStyle = GROUND[t === T.forest && m.forest[k] < 0.15 ? T.grass : t];
      ctx.fillRect(x * TS, y * TS, TS, TS);
      const v = ((x * 7 + y * 13) % 5) / 5;
      if (t === T.water) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x * TS + 4 + v * 8, y * TS + 8, 7, 1.5); ctx.fillRect(x * TS + 10 - v * 4, y * TS + 16, 6, 1.5); }
      if (t === T.forest && m.forest[k] > 0.02) trees(x, y, m.forest[k]);
      if (t === T.rock || t === T.ore) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x * TS + 5, y * TS + 6 + v * 4, 6, 4); ctx.fillRect(x * TS + 13, y * TS + 13, 5, 4); }
      if (t === T.ore) { ctx.fillStyle = '#c0703a'; ctx.fillRect(x * TS + 7, y * TS + 15, 3, 3); ctx.fillRect(x * TS + 15, y * TS + 7, 3, 3); }
      if (t === T.clay) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x * TS + 4, y * TS + 12, 14, 2); }
    }
    // soft grid
    ctx.strokeStyle = 'rgba(0,0,0,0.10)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < W; x++) { ctx.moveTo(x * TS + 0.5, 0); ctx.lineTo(x * TS + 0.5, H * TS); }
    for (let y = 1; y < H; y++) { ctx.moveTo(0, y * TS + 0.5); ctx.lineTo(W * TS, y * TS + 0.5); }
    ctx.stroke();

    // radius overlays: the selected building's reach, or the placement ghost's
    const ring = (cx, cy, r, color) => { ctx.strokeStyle = color; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx * TS + TS / 2, cy * TS + TS / 2, (r + 0.5) * TS, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); };
    if (view.overlay === 'reach' || view.placing === 'store') for (const b of s.b) { const d = BUILDINGS[b.type]; if (d.reach) ring(b.x, b.y, d.reach, 'rgba(242,181,68,0.55)'); }
    if (view.overlay === 'water' || view.placing === 'well' || view.placing === 'hut' || view.placing === 'stonehouse') for (const b of s.b) if (b.type === 'well') ring(b.x, b.y, BUILDINGS.well.water, 'rgba(124,196,255,0.7)');
    const sel = view.sel && s.b.find((b) => b.id === view.sel);
    if (sel) { const d = BUILDINGS[sel.type]; if (d.reach) ring(sel.x, sel.y, d.reach, 'rgba(242,181,68,0.9)'); if (d.water) ring(sel.x, sel.y, d.water, 'rgba(124,196,255,0.9)'); }

    // buildings
    for (const b of s.b) building(b, s.t, b.id === view.sel);

    // hover and placement ghost
    const h = view.hover;
    if (h && view.placing) {
      const bad = siteProblem(s, view.placing, h.x, h.y);
      const d = BUILDINGS[view.placing];
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = bad ? '#c0392b' : d.color;
      round(h.x * TS + 2, h.y * TS + 2, TS - 4, TS - 4, 5); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = bad ? '#ff6b78' : '#57d08a'; ctx.lineWidth = 2;
      round(h.x * TS + 1, h.y * TS + 1, TS - 2, TS - 2, 5); ctx.stroke();
      if (d.reach) ring(h.x, h.y, d.reach, 'rgba(242,181,68,0.9)');
      if (d.water) ring(h.x, h.y, d.water, 'rgba(124,196,255,0.9)');
      if (d.site?.near) ring(h.x, h.y, d.site.near.radius - 0.5, 'rgba(255,255,255,0.6)');
    } else if (h) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(h.x * TS + 1, h.y * TS + 1, TS - 2, TS - 2);
    }
  }

  function trees(x, y, d) {
    const n = Math.max(1, Math.round(d * 4)), spots = [[6, 7], [16, 6], [10, 15], [18, 16]];
    for (let i = 0; i < n; i++) {
      const [px, py] = spots[(i + x + y) % 4];
      ctx.fillStyle = '#2c4a22'; ctx.beginPath(); ctx.arc(x * TS + px, y * TS + py, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d6a2c'; ctx.beginPath(); ctx.arc(x * TS + px - 1, y * TS + py - 1, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  function round(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function building(b, t, selected) {
    const d = BUILDINGS[b.type], x = b.x * TS, y = b.y * TS;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; round(x + 3, y + 4, TS - 5, TS - 5, 5); ctx.fill();
    ctx.fillStyle = b.on ? d.color : '#666'; round(x + 2, y + 2, TS - 5, TS - 5, 5); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 12px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(d.letter, x + TS / 2 - 0.5, y + TS / 2);
    if (selected) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; round(x + 1, y + 1, TS - 3, TS - 3, 6); ctx.stroke(); }
    if (b.fire) {
      const f = (t % 2) ? 1 : 0.7;
      ctx.fillStyle = `rgba(255,${120 + f * 60},40,0.85)`;
      ctx.beginPath(); ctx.moveTo(x + 6, y + TS - 4); ctx.quadraticCurveTo(x + TS / 2, y - 2 * f, x + TS - 6, y + TS - 4); ctx.fill();
      return;
    }
    // a status dot when a working building isn't working
    if (d.workers && b.status && b.status !== 'working') {
      const slow = /half speed|thin|storage full|short of/.test(b.status);
      ctx.fillStyle = slow ? '#ffb454' : '#ff6b78';
      ctx.beginPath(); ctx.arc(x + TS - 5, y + 5, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  return { draw };
}
