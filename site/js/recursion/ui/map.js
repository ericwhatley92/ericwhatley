// map.js: the map (docs/RECURSION-MAP-PLAN.md). A full-screen dialog with a canvas and semantic zoom:
// each level is its own drawing, and zooming far enough into a place crossfades into it. It only reads
// the state (never writes it) and is never required: every number it shows is also in the panels.
// Layout and looks come from the game's seed (ui/seed.js), so each player's Earth differs but their own
// is the same every time. Where you are on the map is not saved.
import * as S from '../engine/sim.js';
import { BUILDINGS, COMPUTE_IDS, POWER_IDS, TIERS } from '../content/buildings.js';
import { RING } from '../content/ages.js';
import { num, flop } from '../engine/num.js';
import { rng, hash, noise2 } from './seed.js';

const W = 1000, H = 700;                 // every level is drawn in a 1000 × 700 world
const ZIN = 3.2, ZOUT = 0.8, ZMAX = 4;   // zoom past ZIN into a place to enter it; under ZOUT to leave
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ── layouts (pure, seeded; tested)
const PR = 280, PX = 500, PY = 350;      // the planet on the Earth level
// Earth's land: a function of a point on the visible disk (-1..1); true where there's land
export function landAt(seed) {
  const n = noise2(hash(seed, 'land')), m = noise2(hash(seed, 'land2'));
  return (x, y) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return 0.62 * n(x * 1.9 + 7, y * 1.9 + z * 1.2 + 3) + 0.38 * m(x * 4.1 + z, y * 4.1 - 2) > 0.53; };
}
// regions: up to 24 places on land, the first is home
export function regionSpots(seed) {
  const land = landAt(seed), R = rng(hash(seed, 'regions')), out = [];
  for (let i = 0; i < 4000 && out.length < 24; i++) {
    const x = R() * 1.6 - 0.8, y = R() * 1.6 - 0.8;
    if (x * x + y * y > 0.64 || !land(x, y)) continue;
    if (out.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 0.012)) continue;
    out.push({ x, y });
  }
  while (out.length < 24) out.push({ x: R() * 1.2 - 0.6, y: R() * 1.2 - 0.6 });   // a water world: build on rafts
  return out;
}
// the region: a 7 × 5 grid of plots, Grandma's house in the middle, the rest in a seeded order
export const GRID = { cols: 7, rows: 5, cw: 130, ch: 120, x0: 45, y0: 50 };
export function plotOrder(seed) {
  const cells = [];
  for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) if (!(r === 2 && c === 3)) cells.push({ c, r });
  const R = rng(hash(seed, 'plots'));
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  // the nearest cells to the house first, shuffled within each ring, so your first buildings are by Grandma's
  return cells.sort((a, b) => Math.max(Math.abs(a.c - 3), Math.abs(a.r - 2)) - Math.max(Math.abs(b.c - 3), Math.abs(b.r - 2)));
}
const cellRect = ({ c, r }) => ({ x: GRID.x0 + c * GRID.cw, y: GRID.y0 + r * GRID.ch, w: GRID.cw - 14, h: GRID.ch - 14 });
// what's on the ground in your home region (orbital and other-world buildings live on other levels)
const groundIds = (s) => [...COMPUTE_IDS, ...POWER_IDS].filter((id) => (s.b[id] ?? 0) > 0 && !BUILDINGS[id].orbital && !BUILDINGS[id].world);
const orbitalIds = (s) => COMPUTE_IDS.filter((id) => (s.b[id] ?? 0) > 0 && BUILDINGS[id].orbital);
const totalBuilt = (s) => Object.values(s.b).reduce((a, n) => a + (n ?? 0), 0);
export const litRegions = (s) => Math.min(24, 1 + Math.floor(Math.log2(1 + totalBuilt(s)) * 1.4));
const generation = (i) => TIERS.filter((t) => i + 1 >= t).length;   // the 25th machine is the second generation…

// ── the things on each level: where they are, what they say, and where zooming into them goes
function thingsOf(s, lv, r) {
  if (lv.kind === 'earth') {
    const spots = regionSpots(s.seed), lit = litRegions(s), out = [];
    spots.slice(0, lit).forEach((p, i) => out.push({
      key: i ? `reg${i}` : 'home', x: PX + p.x * PR, y: PY + p.y * PR, r: i ? 9 : 14,
      label: i ? `Region ${i + 1}` : 'Home region',
      child: i ? null : { kind: 'region' },
      info: i ? `Lit as your lab grows: ${lit} of 24 regions. Its buildings are counted in your home region for now.` : 'Where it started: Grandma’s house, and everything you’ve built on the ground since.',
    }));
    if (s.age >= 4 || orbitalIds(s).length) out.push({ key: 'orbit', x: PX + PR * 1.18, y: PY - PR * 0.42, r: 18, label: 'Orbit',
      info: orbitalIds(s).map((id) => `${BUILDINGS[id].name}: ${num(s.b[id])}`).join(' · ') || 'Nothing in orbit yet.',
      extra: s.prestige.ring ? `The Orbital Ring: ${s.prestige.ring} of ${RING.length} segments.` : '' });
    return out;
  }
  if (lv.kind === 'region') {
    const order = plotOrder(s.seed), ids = groundIds(s), out = [{ key: 'grandma', ...cellRect({ c: 3, r: 2 }), label: 'Grandma’s house', info: 'Where it started. The old laptop is still on the kitchen table.' }];
    ids.slice(0, order.length).forEach((id, i) => {
      const B = BUILDINGS[id], n = s.b[id];
      out.push({ key: id, id, ...cellRect(order[i]), label: B.name, child: { kind: 'facility', id },
        info: B.kind === 'power' ? `${num(n)} owned · ${num(n * B.cap)} MW of capacity` : `${num(n)} owned · ${r.per[id] ? `making ${flop(r.per[id])}/s` : 'not making compute'}${B.draw ? ` · draws ${num(n * B.draw * S.M(s, 'draw'), 1)} MW` : ''}` });
    });
    return out;
  }
  if (lv.kind === 'facility') {
    const B = BUILDINGS[lv.id], n = s.b[lv.id] ?? 0, gen = generation(n - 1);
    return [{ key: 'floor', x: W / 2, y: H / 2, r: 0, label: B.name,
      info: `${num(n)} in all · ${gen + 1} generation${gen ? 's' : ''} of hardware (each one at 25, 50, 100… doubles the output)${B.kind === 'compute' && r.per[lv.id] ? ` · ${flop(r.per[lv.id])}/s, ${(100 * r.per[lv.id] / Math.max(1e-9, r.compute)).toFixed(1)}% of your compute` : ''}` }];
  }
  return [];
}
const parentOf = (lv) => (lv.kind === 'facility' ? { kind: 'region' } : lv.kind === 'region' ? { kind: 'earth' } : null);
const crumbName = (lv) => (lv.kind === 'earth' ? 'Earth' : lv.kind === 'region' ? 'Home region' : BUILDINGS[lv.id]?.name ?? '?');
const pathOf = (lv) => { const p = []; for (let x = lv; x; x = parentOf(x)) p.unshift(x); return p; };
const hitThing = (t, x, y) => (t.w ? x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h : (x - t.x) ** 2 + (y - t.y) ** 2 <= (t.r + 8) ** 2);
const centerOf = (t) => (t.w ? { x: t.x + t.w / 2, y: t.y + t.h / 2 } : { x: t.x, y: t.y });

// ── drawing
let planetCache = null;
function planetImage(seed, col) {
  const key = `${seed}|${col.dark}`;
  if (planetCache?.key === key) return planetCache.img;
  const size = 420, img = document.createElement('canvas'); img.width = img.height = size;
  const g = img.getContext('2d'), d = g.createImageData(size, size), land = landAt(seed), tint = noise2(hash(seed, 'tint'));
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x = (px / size) * 2 - 1, y = (py / size) * 2 - 1, rr = x * x + y * y;
    if (rr > 1) continue;
    const z = Math.sqrt(1 - rr), light = 0.35 + 0.65 * Math.max(0, z * 0.8 - x * 0.25 - y * 0.3), k = (py * size + px) * 4;
    let c;
    if (land(x, y)) { const dry = tint(x * 3 + 9, y * 3) > 0.55; c = Math.abs(y) > 0.86 ? [225, 232, 240] : dry ? [150, 130, 88] : [52, 104, 66]; }
    else c = [22, 66, 112];
    d.data[k] = c[0] * light; d.data[k + 1] = c[1] * light; d.data[k + 2] = c[2] * light; d.data[k + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  planetCache = { key, img };
  return img;
}
function drawEarth(g, s, things, t, col, sel) {
  // stars
  const R = rng(hash(s.seed, 'sky'));
  g.fillStyle = col.dark ? '#ffffff' : '#5d6878';
  for (let i = 0; i < 140; i++) { g.globalAlpha = 0.2 + 0.5 * R(); g.fillRect(R() * W * 1.4 - W * 0.2, R() * H * 1.4 - H * 0.2, 1.4, 1.4); }
  g.globalAlpha = 1;
  // atmosphere, the planet, and its night lights
  const glow = g.createRadialGradient(PX, PY, PR * 0.9, PX, PY, PR * 1.12);
  glow.addColorStop(0, 'rgba(90,170,255,0.35)'); glow.addColorStop(1, 'rgba(90,170,255,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(PX, PY, PR * 1.12, 0, 7); g.fill();
  g.drawImage(planetImage(s.seed, col), PX - PR, PY - PR, PR * 2, PR * 2);
  // the Orbital Ring, segment by segment
  if (s.age >= 4 || s.prestige.ring) {
    g.lineWidth = 5;
    for (let i = 0; i < RING.length; i++) {
      g.strokeStyle = i < s.prestige.ring ? 'rgba(255,210,120,0.9)' : 'rgba(150,170,200,0.18)';
      g.beginPath(); g.ellipse(PX, PY, PR * 1.32, PR * 0.32, -0.2, (i / RING.length) * Math.PI * 2 + 0.04, ((i + 1) / RING.length) * Math.PI * 2 - 0.04); g.stroke();
    }
  }
  // orbital hardware going round
  const orb = orbitalIds(s).reduce((a, id) => a + Math.min(12, Math.ceil(Math.log2(1 + s.b[id]))), 0);
  for (let i = 0; i < orb; i++) {
    const a = t * 0.00012 * (1 + (i % 3) * 0.3) + i * 2.399, ex = PR * (1.15 + (i % 4) * 0.05);
    const x = PX + Math.cos(a) * ex, y = PY + Math.sin(a) * ex * 0.3;
    g.fillStyle = '#cfe6ff'; g.fillRect(x - 2, y - 1.5, 4, 3);
  }
  for (const th of things) {
    if (th.key === 'orbit') { ring(g, th, col.accent, th === sel); label(g, th.label, th.x, th.y + th.r + 16, col); continue; }
    const home = th.key === 'home', pulse = 0.6 + 0.4 * Math.sin(t / 600 + th.x);
    g.fillStyle = home ? col.accent : `rgba(255,214,120,${0.55 + 0.35 * pulse})`;
    g.beginPath(); g.arc(th.x, th.y, home ? 7 : 4, 0, 7); g.fill();
    if (home || th === sel) { ring(g, th, home ? col.accent : '#ffd678', th === sel); label(g, th.label, th.x, th.y - th.r - 10, col); }
  }
}
function ring(g, th, color, on) { g.strokeStyle = color; g.lineWidth = on ? 3 : 1.5; g.beginPath(); g.arc(th.x, th.y, th.r, 0, 7); g.stroke(); }
function label(g, text, x, y, col, size = 15) {
  g.font = `600 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeStyle = col.bg; g.strokeText(text, x, y); g.fillStyle = col.fg; g.fillText(text, x, y);
}
function drawRegion(g, s, things, t, col, sel) {
  const n = noise2(hash(s.seed, 'ground'));
  for (let y = 0; y < H; y += 20) for (let x = 0; x < W; x += 20) {
    const v = n(x / 160, y / 160);
    g.fillStyle = col.dark ? `rgb(${24 + v * 18},${38 + v * 26},${30 + v * 14})` : `rgb(${196 + v * 30},${214 + v * 22},${186 + v * 20})`;
    g.fillRect(x, y, 20, 20);
  }
  // roads between the plots
  g.strokeStyle = col.dark ? '#3a4452' : '#a9b3bf'; g.lineWidth = 6;
  for (let c = 0; c <= GRID.cols; c++) { const x = GRID.x0 + c * GRID.cw - 7; g.beginPath(); g.moveTo(x, GRID.y0 - 20); g.lineTo(x, GRID.y0 + GRID.rows * GRID.ch + 6); g.stroke(); }
  for (let r = 0; r <= GRID.rows; r++) { const y = GRID.y0 + r * GRID.ch - 7; g.beginPath(); g.moveTo(GRID.x0 - 20, y); g.lineTo(GRID.x0 + GRID.cols * GRID.cw + 6, y); g.stroke(); }
  for (const th of things) {
    g.fillStyle = col.dark ? 'rgba(10,14,20,0.55)' : 'rgba(255,255,255,0.6)';
    g.fillRect(th.x, th.y, th.w, th.h);
    if (th.key === 'grandma') drawHouse(g, th, col, t);
    else drawPlot(g, s, th, col, t);
    if (th === sel) { g.strokeStyle = col.accent; g.lineWidth = 3; g.strokeRect(th.x - 2, th.y - 2, th.w + 4, th.h + 4); }
    label(g, th.label.length > 20 ? th.label.slice(0, 19) + '…' : th.label, th.x + th.w / 2, th.y + th.h - 10, col, 12);
  }
}
function drawHouse(g, th, col, t) {
  const cx = th.x + th.w / 2, by = th.y + th.h - 26;
  g.fillStyle = '#b9805a'; g.fillRect(cx - 30, by - 36, 60, 36);
  g.fillStyle = '#8c3b32'; g.beginPath(); g.moveTo(cx - 38, by - 34); g.lineTo(cx, by - 64); g.lineTo(cx + 38, by - 34); g.fill();
  g.fillStyle = `rgba(255,214,120,${0.75 + 0.25 * Math.sin(t / 900)})`; g.fillRect(cx - 20, by - 26, 13, 12); g.fillRect(cx + 7, by - 26, 13, 12);
  g.fillStyle = '#5b3a26'; g.fillRect(cx - 5, by - 18, 10, 18);
}
// a plot: one little building per few you own (up to 12), taller for the bigger kinds; power is drawn as plants
function drawPlot(g, s, th, col, t) {
  const B = BUILDINGS[th.id], n = s.b[th.id], k = Math.min(12, Math.ceil(Math.log2(1 + n) * 2)), R = rng(hash(s.seed, th.id));
  const tall = 10 + Math.min(40, Math.log10(B.cost) * 3.4), cols = Math.min(4, k), rows = Math.ceil(k / cols);
  const bw = (th.w - 20) / cols, bh = (th.h - 34) / rows;
  for (let i = 0; i < k; i++) {
    const c = i % cols, rr = Math.floor(i / cols), x = th.x + 10 + c * bw, base = th.y + 10 + (rr + 1) * bh;
    const h = Math.min(bh - 4, tall * (0.6 + 0.4 * R()));
    if (B.kind === 'power') {
      if (th.id === 'solar' || th.id === 'robosolar') { g.fillStyle = '#2b4f86'; g.fillRect(x + 2, base - 9, bw - 6, 7); g.fillStyle = '#7fb0ff'; g.fillRect(x + 3, base - 8, bw - 8, 1); }
      else { g.fillStyle = col.dark ? '#7d8796' : '#8e98a6'; g.fillRect(x + bw / 2 - 6, base - h, 12, h); g.fillStyle = 'rgba(220,230,240,0.5)'; g.beginPath(); g.arc(x + bw / 2 + 2, base - h - 6 - (t / 90 + i * 13) % 10, 5, 0, 7); g.fill(); }
    } else {
      g.fillStyle = col.dark ? '#5d6b7e' : '#7b8897'; g.fillRect(x + 2, base - h, bw - 6, h);
      g.fillStyle = (Math.floor(t / 400 + i * 7) % 5) ? col.accent : '#3fcf7a';
      for (let ly = base - h + 4; ly < base - 3; ly += 6) g.fillRect(x + 5, ly, 3, 2);
    }
  }
  // the count badge
  const txt = num(n);
  g.font = '700 12px system-ui, sans-serif';
  const w = g.measureText(txt).width + 10;
  g.fillStyle = col.accent; g.fillRect(th.x + th.w - w - 4, th.y + 4, w, 17);
  g.fillStyle = col.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, th.x + th.w - w / 2 - 4, th.y + 13);
}
// a facility: the machines inside, row on row; the color is the hardware generation
function drawFacility(g, s, lv, t, col) {
  const B = BUILDINGS[lv.id], n = s.b[lv.id] ?? 0, shown = Math.min(n, 120), per = n / Math.max(1, shown);
  g.fillStyle = col.dark ? '#11161d' : '#e4e9ef'; g.fillRect(0, 0, W, H);
  g.strokeStyle = col.dark ? '#1f2833' : '#cdd5df'; g.lineWidth = 1;
  for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  const cols = 15, cw = 52, ch = 62, x0 = (W - cols * cw) / 2, y0 = 70;
  const GEN = ['#5d6b7e', '#4fb3ff', '#3fcf7a', '#ffb454', '#c38bff', '#ff6b78', '#ffe36b', '#ffffff'];
  for (let i = 0; i < shown; i++) {
    const c = i % cols, r = Math.floor(i / cols), x = x0 + c * cw, y = y0 + r * ch, gen = generation(Math.floor(i * per));
    if (B.kind === 'power') { g.fillStyle = GEN[gen]; g.beginPath(); g.arc(x + cw / 2, y + ch / 2 - 4, 16, 0, 7); g.fill(); g.fillStyle = col.dark ? '#0d1117' : '#f3f5f8'; g.beginPath(); g.arc(x + cw / 2, y + ch / 2 - 4, 7, 0, 7); g.fill(); continue; }
    g.fillStyle = col.dark ? '#1c2430' : '#ffffff'; g.fillRect(x + 6, y + 4, cw - 12, ch - 14);
    g.strokeStyle = GEN[gen]; g.lineWidth = 2; g.strokeRect(x + 6, y + 4, cw - 12, ch - 14);
    for (let k = 0; k < 5; k++) { const on = (Math.floor(t / 250) + i * 3 + k * 7) % 9 > 1; g.fillStyle = on ? GEN[gen] : 'transparent'; g.fillRect(x + 11, y + 10 + k * 8, 4, 3); g.fillStyle = col.dark ? '#2a3442' : '#d5dce6'; g.fillRect(x + 18, y + 10 + k * 8, cw - 30, 3); }
  }
  label(g, `${B.name}: ${num(n)}${per > 1.05 ? ` (each shape is about ${num(per)})` : ''}`, W / 2, 34, col, 16);
}

// ── the controller
export function startMap(dlg, getState, opts = {}) {
  const cv = dlg.querySelector('canvas'), side = dlg.querySelector('[data-map-side]'), crumbs = dlg.querySelector('[data-map-crumbs]');
  const g = cv.getContext('2d');
  let lv = { kind: 'earth' }, cam = { x: W / 2, y: H / 2, z: 1 }, sel = null, raf = 0, fade = null, fly = null, col = null, things = [], lastSide = '', sideT = 0;
  const still = () => opts.still?.() ?? false;
  const colors = () => { const cs = getComputedStyle(document.body), v = (k) => cs.getPropertyValue(k).trim(); return { bg: v('--bg') || '#0d1117', fg: v('--fg') || '#e6ebf2', accent: v('--accent') || '#4fb3ff', ink: v('--accent-ink') || '#04121f', dark: document.documentElement.dataset.theme !== 'light' }; };
  const fit = () => Math.min(cv.width / W, cv.height / H);
  const toWorld = (sx, sy) => { const f = fit() * cam.z; return { x: (sx - cv.width / 2) / f + cam.x, y: (sy - cv.height / 2) / f + cam.y }; };
  const clampCam = () => { cam.z = Math.max(0.5, Math.min(ZMAX, cam.z)); cam.x = Math.max(0, Math.min(W, cam.x)); cam.y = Math.max(0, Math.min(H, cam.y)); };
  const size = () => { const d = devicePixelRatio || 1, b = cv.getBoundingClientRect(); const w = Math.max(1, Math.round(b.width * d)), h = Math.max(1, Math.round(b.height * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };

  function go(next, from) {
    // crossfade from a snapshot of what was on screen (cut instead with reduced motion)
    if (!still() && cv.width > 1) { const snap = document.createElement('canvas'); snap.width = cv.width; snap.height = cv.height; snap.getContext('2d').drawImage(cv, 0, 0); fade = { snap, t0: performance.now(), into: !from }; }
    lv = next; sel = null; fly = null;
    if (from) { const c = centerOf(from); cam = { x: c.x, y: c.y, z: ZIN * 0.75 }; } else cam = { x: W / 2, y: H / 2, z: 1 };
    refresh(true);
  }
  const enter = (th) => { if (th?.child) go(th.child); };
  function out() {
    const p = parentOf(lv); if (!p) return false;
    const s = getState(), back = thingsOf(s, p, S.rates(s)).find((th) => th.child && JSON.stringify(th.child) === JSON.stringify(lv));
    go(p, back ?? { x: W / 2, y: H / 2 });
    return true;
  }
  const flyTo = (th) => { if (!th?.child) return; if (still()) { enter(th); return; } const c = centerOf(th); fly = { th, from: { ...cam }, to: { x: c.x, y: c.y, z: ZIN + 0.05 }, t0: performance.now() }; };
  function select(th) { sel = th; refresh(true); }

  function refresh(force) {
    const s = getState(), r = S.rates(s);
    things = thingsOf(s, lv, r);
    if (sel) sel = things.find((t) => t.key === sel.key) ?? null;
    const path = pathOf(lv);
    const ch = path.map((p, i) => i === path.length - 1 ? `<b aria-current="location">${esc(crumbName(p))}</b>` : `<button type="button" class="linkish" data-map-crumb="${i}">${esc(crumbName(p))}</button>`).join(' <span class="muted">›</span> ');
    if (crumbs.innerHTML !== ch) crumbs.innerHTML = ch;
    const now = performance.now();
    if (!force && now - sideT < 1000) return;
    sideT = now;
    const pickable = things.filter((t) => t.key !== 'floor' && !/^reg\d/.test(t.key));   // the other lit regions are scenery
    const html = `${sel ? `<h3>${esc(sel.label)}</h3><p class="small">${esc(sel.info)}</p>${sel.extra ? `<p class="small">${esc(sel.extra)}</p>` : ''}${sel.child ? `<button type="button" class="btn btn-sm primary" data-map-in="${esc(sel.key)}">Zoom in ⤵</button>` : ''}`
      : `<h3>${esc(crumbName(lv))}</h3><p class="small">${esc(things.find((t) => t.key === 'floor')?.info ?? (lv.kind === 'earth' ? `Your Earth, drawn from your seed. ${litRegions(s)} of 24 regions lit by what you’ve built.` : 'Your buildings, one plot per kind. Zoom into one to see inside.'))}</p>`}
      ${pickable.length ? `<h4 class="small muted">Here</h4><div class="map-list">${pickable.map((t) => `<button type="button" class="map-item${t === sel ? ' on' : ''}" data-map-sel="${esc(t.key)}" aria-pressed="${t === sel}">${esc(t.label)}</button>`).join('')}</div>` : ''}
      <p class="small muted map-help">${parentOf(lv) ? 'Esc or Backspace: back out. ' : ''}Everything here is also in the panels; the map is just a way to look.</p>`;
    if (html !== lastSide) { side.innerHTML = html; lastSide = html; }
  }

  function draw(now) {
    size();
    const s = getState();
    col = col ?? colors();
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / 450), e = k * k * (3 - 2 * k);
      cam = { x: fly.from.x + (fly.to.x - fly.from.x) * e, y: fly.from.y + (fly.to.y - fly.from.y) * e, z: fly.from.z + (fly.to.z - fly.from.z) * e };
      if (k >= 1) { const th = fly.th; fly = null; enter(th); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = col.bg; g.fillRect(0, 0, cv.width, cv.height);
    const f = fit() * cam.z;
    g.setTransform(f, 0, 0, f, cv.width / 2 - cam.x * f, cv.height / 2 - cam.y * f);
    const t = still() ? 0 : now;
    if (lv.kind === 'earth') drawEarth(g, s, things, t, col, sel);
    else if (lv.kind === 'region') drawRegion(g, s, things, t, col, sel);
    else drawFacility(g, s, lv, t, col);
    if (fade) {
      const k = Math.min(1, (now - fade.t0) / 380);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 - k;
      const z = fade.into ? 1 + k * 1.5 : 1 - k * 0.4, w = cv.width * z, h = cv.height * z;
      g.drawImage(fade.snap, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
      g.globalAlpha = 1;
      if (k >= 1) fade = null;
    }
  }
  function loop(now) { if (!dlg.open) { raf = 0; return; } refresh(false); draw(now); raf = requestAnimationFrame(loop); }

  // zoom about a screen point; far enough in over a place enters it, far enough out leaves
  function zoomAt(sx, sy, factor) {
    const before = toWorld(sx, sy);
    cam.z *= factor; clampCam();
    const after = toWorld(sx, sy);
    cam.x += before.x - after.x; cam.y += before.y - after.y; clampCam();
    if (cam.z >= ZIN) { const p = toWorld(sx, sy), th = things.find((x) => x.child && hitThing(x, p.x, p.y)) ?? things.filter((x) => x.child).sort((a, b) => dist(a, cam) - dist(b, cam))[0]; if (th && dist(th, cam) < 160) enter(th); else cam.z = ZIN - 0.01; }
    else if (cam.z <= ZOUT && !out()) cam.z = Math.max(cam.z, ZOUT);
  }
  const dist = (th, p) => { const c = centerOf(th); return Math.hypot(c.x - p.x, c.y - p.y); };
  const local = (e) => { const b = cv.getBoundingClientRect(), d = devicePixelRatio || 1; return { x: (e.clientX - b.left) * d, y: (e.clientY - b.top) * d }; };

  cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = local(e); zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  const ptrs = new Map(); let drag = null, pinch = null, lastTap = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, local(e)); if (ptrs.size === 1) drag = { start: local(e), cam: { ...cam }, moved: false }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; drag = null; } });
  cv.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) { const p = toWorld(...Object.values(local(e))); cv.style.cursor = things.some((t) => t.key !== 'floor' && hitThing(t, p.x, p.y)) ? 'pointer' : 'grab'; return; }
    ptrs.set(e.pointerId, local(e));
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch.d); pinch.d = d; return; }
    if (drag) { const p = local(e), f = fit() * cam.z; if (Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > 6) drag.moved = true; cam.x = drag.cam.x - (p.x - drag.start.x) / f; cam.y = drag.cam.y - (p.y - drag.start.y) / f; clampCam(); }
  });
  const up = (e) => {
    const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (drag && p && !drag.moved) {
      const w = toWorld(p.x, p.y), th = things.find((t) => t.key !== 'floor' && hitThing(t, w.x, w.y)) ?? null, now = performance.now();
      if (th && th === sel && now - lastTap < 400) flyTo(th); else select(th);
      lastTap = now;
    }
    drag = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('dblclick', (e) => { const p = local(e), w = toWorld(p.x, p.y), th = things.find((t) => t.child && hitThing(t, w.x, w.y)); if (th) flyTo(th); else zoomAt(p.x, p.y, 1.6); });
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.mapSel) select(things.find((t) => t.key === d.mapSel) ?? null);
    else if (d.mapIn) flyTo(things.find((t) => t.key === d.mapIn));
    else if (d.mapCrumb) { const p = pathOf(lv)[+d.mapCrumb]; while (pathOf(lv).length - 1 > +d.mapCrumb && out()); if (p) select(null); }
    else if (d.mapZoom) { zoomAt(cv.width / 2, cv.height / 2, d.mapZoom === 'in' ? 1.5 : 1 / 1.5); }
    else if ('mapClose' in d) dlg.close();
  });
  // Esc backs out a level before it closes the map; Backspace backs out; + and − zoom
  dlg.addEventListener('cancel', (e) => { if (parentOf(lv)) { e.preventDefault(); out(); } });
  dlg.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) return;
    if (e.key === 'Backspace' && out()) e.preventDefault();
    else if (e.key === '+' || e.key === '=') zoomAt(cv.width / 2, cv.height / 2, 1.5);
    else if (e.key === '-') zoomAt(cv.width / 2, cv.height / 2, 1 / 1.5);
  });
  return {
    open() { col = colors(); lv = { kind: 'earth' }; cam = { x: W / 2, y: H / 2, z: 1 }; sel = null; fade = fly = null; lastSide = ''; if (!dlg.open) dlg.showModal(); refresh(true); if (!raf) raf = requestAnimationFrame(loop); },
    close() { if (dlg.open) dlg.close(); },
    // for tests: go to a level and draw it once
    show(level) { col = colors(); lv = level; sel = null; refresh(true); draw(performance.now()); return things.map((t) => t.key); },
  };
}
