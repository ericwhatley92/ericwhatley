// terminal-world.js: Terminal B, drawn as a living SVG world (1600 × 900). The concourse, the window
// onto the tarmac, the cast, their routines, the departures board, and the time of day and weather.
// The beats are in terminal-beats.js.
import { W, el, rnd, pick, mix, tween, wait, every, onTick, Thing, kill, particle, sprite, clamp } from '../world/core.js';
import { Person, Dog, Pigeon, Plane, prop } from '../world/rigs.js';
import { burst } from '../world/fx.js';
import { sfx, panOf, ambience, loop } from '../world/audio.js';

export const BACK = 700, MID = 778, FRONT = 852, WALK_Y = 884, LOUNGE_Y = 690;
export const DOOR = { lounge: 270, b5: 785, b7: 1330, b9: 1530, b12: -60, exit: -80 };
export const WALKWAY = [600, 1100];
// Where you stand to use each object.
export const SPOT = { board: 300, pa: 1150, kiosk: 470, belt: 990, biscuit: 530, walkway: 610, gerald: 735, dutyfree: 705, thermostat: 915,
  lounge: 300, kask: 1150, charging: 1350, wendell: 1150, june: 1440, vela: 250 };
export const SPOTY = { board: 300, gerald: 300 };
export const LOOK_Y = 640;
export const LAYERS = ['sky', 'outside', 'plane', 'glass', 'rafters', 'wall', 'shopIn', 'shopFront', 'back', 'props', 'floor', 'mid', 'front', 'frontmost', 'fx', 'tint', 'glow'];

export function person(parent, kind, extra = {}) {
  const P = {
    you: { shirt: '#ff8a3d', pants: '#3a4f7a', skin: '#e8b88f', hair: 'messy', hairColor: '#5a3a24', voice: 1.15 },
    wendell: { shirt: '#f4f4f4', pants: '#1d3b6e', skin: '#d9a273', hair: 'short', hairColor: '#e2e2e2', coat: '#1d3b6e', tie: '#c0392b', glasses: true, badge: '#f5d061', voice: 0.8 },
    okafor: { shirt: '#f4f4f4', pants: '#1d2433', skin: '#6b4430', hair: 'chauffeur', hairColor: '#111', coat: '#1d2433', tie: '#1d2433', badge: '#f5d061', voice: 1.25 },
    thorne: { shirt: '#f0ece4', pants: '#3a2030', skin: '#f0c9a6', hair: 'bob', hairColor: '#b9b9c2', coat: '#7a2c3e', voice: 1.2 },
    kask: { shirt: '#ddd', pants: '#2a2f38', skin: '#e8b88f', hair: 'bald', hairColor: '#666', beard: '#555', coat: '#333a44', tie: '#2f5fd0', voice: 0.7 },
    sato: { shirt: '#3a5fa8', pants: '#3a5fa8', skin: '#f2c9a5', hair: 'short', hairColor: '#111', badge: '#ff8a3d', voice: 1.3 },
    vela: { shirt: '#d9506a', pants: '#222', skin: '#c98b5e', hair: 'hood', hairColor: '#f2d16b', glasses: true, voice: 1.55 },
    june: { kid: true, shirt: '#f5b83d', pants: '#3f6fb5', skin: '#a8714a', hair: 'pony', hairColor: '#2a1a10', voice: 1.85 },
    escort: { shirt: '#f4f4f4', pants: '#1d3b6e', skin: '#f2c9a5', hair: 'bun', hairColor: '#5a3a24', coat: '#1d3b6e', badge: '#f5d061', voice: 1.35 },
    handler: { shirt: '#2c3a55', pants: '#2c3a55', skin: '#8a5a3a', hair: 'ballcap', hairColor: '#111', badge: '#f5d061', voice: 0.9 },
    barista: { shirt: '#7a4a2a', pants: '#333', skin: '#c98b5e', hair: 'curly', hairColor: '#1a1a1a', apron: '#2e8f6e', voice: 1.4 },
    cleaner: { shirt: '#5aa08a', pants: '#3a5a50', skin: '#e8b88f', hair: 'bun', hairColor: '#888', voice: 1.1 },
    maint: { shirt: '#f5b83d', pants: '#555', skin: '#a8714a', hair: 'ballcap', hairColor: '#333', overalls: '#555', voice: 0.9 },
    security: { shirt: '#222', pants: '#222', skin: '#c98b5e', hair: 'short', hairColor: '#111', badge: '#f5d061', voice: 0.85 },
    crew: { shirt: '#ff8a3d', pants: '#333', skin: '#a8714a', hair: 'ballcap', hairColor: '#333', vest: '#e8e84a', voice: 1 },
  }[kind] || {};
  const p = new Person(parent, { ...P, ...extra });
  p.kind = kind;
  if (kind === 'vela') p.gHairB.setAttribute('fill', '#4a4a55');
  return p;
}
const SHIRTS = ['#e2403a', '#3f6fb5', '#f5b83d', '#3f8f4a', '#8b5fb8', '#ff8a3d', '#2ec4b6', '#d9506a', '#7a7a7a', '#f4f4f4'];
const SKINS = ['#f2c9a5', '#e8b88f', '#c98b5e', '#a8714a', '#8a5a3a', '#6b4430'];
const HAIRS = ['short', 'messy', 'pony', 'bob', 'curly', 'long', 'bald', 'ballcap', 'bun'];
export function traveller(parent, extra = {}) {
  return new Person(parent, { shirt: pick(SHIRTS), pants: pick(['#333', '#3a4f7a', '#5b5048', '#2c2f45']), skin: pick(SKINS), hair: pick(HAIRS),
    hairColor: pick(['#1a1a1a', '#5a3a24', '#b5651d', '#d7d2c8', '#8a4b2a']), voice: rnd(0.8, 1.5), coat: Math.random() < 0.3 ? pick(['#5a4a3a', '#2c3a55', '#7a2c3e']) : undefined, ...extra });
}
/** A rolling suitcase that trails behind a person. */
export function roller(p, color = pick(['#e2403a', '#2f5fd0', '#3f8f4a', '#333', '#8b5fb8', '#f5b83d'])) {
  const g = el('g', {}, null);
  el('rect', { x: -44, y: -40, width: 26, height: 36, rx: 4, fill: color, stroke: '#0004' }, g);
  el('path', { d: 'M-22,-40 L-12,-62', stroke: '#555', 'stroke-width': 3 }, g);
  el('circle', { cx: -38, cy: -3, r: 3.5, fill: '#222' }, g); el('circle', { cx: -24, cy: -3, r: 3.5, fill: '#222' }, g);
  p.g.insertBefore(g, p.body);
  p.gRoller = g;
  return g;
}
/** A suitcase on the belt or the tarmac: { color, tag, kind: 'case'|'guitar'|'bunny'|'floral'|'black' }. */
export function suitcase(parent, o = {}) {
  return prop(parent, (g, t) => {
    if (o.kind === 'guitar') { el('path', { d: 'M-34,-10 Q-34,-26 -18,-26 L4,-20 L30,-20 L30,-8 L4,-8 L-18,-2 Q-34,-2 -34,-10 Z', fill: '#222', stroke: '#000' }, g); }
    else {
      el('rect', { x: -20, y: -30, width: 40, height: 30, rx: 4, fill: o.kind === 'black' ? '#222' : o.color || pick(['#e2403a', '#2f5fd0', '#3f8f4a', '#8b5fb8', '#f5b83d', '#5aa08a']), stroke: '#0005' }, g);
      if (o.kind === 'floral') for (let i = 0; i < 6; i++) el('circle', { cx: rnd(-14, 14), cy: rnd(-24, -6), r: 3.5, fill: pick(['#ff8ae0', '#ffde3b', '#fff']) }, g);
      if (o.kind === 'bunny') { el('ellipse', { cx: -6, cy: -38, rx: 4, ry: 10, fill: '#fff', stroke: '#ccc' }, g); el('ellipse', { cx: 6, cy: -38, rx: 4, ry: 10, fill: '#fff', stroke: '#ccc' }, g); }
      el('rect', { x: -6, y: -36, width: 12, height: 6, rx: 2, fill: 'none', stroke: '#333', 'stroke-width': 2 }, g);
    }
    t.tag = el('rect', { x: 10, y: -22, width: 10, height: 14, rx: 1, fill: o.tag || '#fff', stroke: '#888' }, g);
  });
}

// ── the departures board ─────────────────────────────────────────────
export const FLIGHTS = [
  { id: 'f1', dest: 'HONOLULU', t: 420, gate: 'B7' },
  { id: 'f2', dest: 'GENEVA', t: 600, gate: 'B7' },
  { id: 'f3', dest: 'CAPE CANAVERAL', t: 660, gate: 'B5' },
  { id: 'f4', dest: 'LOS ANGELES', t: 840, gate: 'B12' },
  { id: 'f5', dest: 'DENVER', t: 930, gate: 'B9' },
  { id: 'f6', dest: 'GENEVA', t: 990, gate: 'B3' },
];
const hhmm = (m) => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')}`;
function paintBoard(b, A = b.A) {
  const S = b.state, now = S.min ?? 300;
  const rows = FLIGHTS.map((f) => ({ ...f, ...(S.fl[f.id] || {}) })).filter((f) => !f.gone).sort((a, c) => a.t - c.t).slice(0, 5);
  A.boardRows.forEach((r, i) => {
    const f = rows[i];
    if (!f) { r.forEach((t) => (t.textContent = '')); return; }
    const status = S.closed ? 'CANCELLED' : f.status || (S.storm && now >= 960 && now < 1080 ? 'GROUND STOP' : f.t - now <= 30 ? 'BOARDING' : 'ON TIME');
    r[0].textContent = hhmm(f.t); r[1].textContent = f.dest; r[2].textContent = f.gate; r[3].textContent = status;
    r[3].setAttribute('fill', /CANCEL|STOP|DELAY|HOLD/.test(status) ? '#ff6b5a' : status === 'BOARDING' ? '#7dff8a' : '#ffd23f');
  });
}

// ── building the terminal ────────────────────────────────────────────
export function build(b) {
  const L = W.L, A = {}, S = b.state;
  const defs = W.defs;
  S.fl = {}; S.temp = 72; S.walkDir = 1; S.perfume = 0; S.min = 300;
  const grad = (id, stops) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs); return stops.map(([o, c]) => el('stop', { offset: o, 'stop-color': c }, g)); };
  A.skyStops = grad('tsky', [[0, '#8cc8ee'], [1, '#fde7c8']]);
  const pat = (id, w, h, draw) => { const p = el('pattern', { id, width: w, height: h, patternUnits: 'userSpaceOnUse' }, defs); draw(p); return p; };
  pat('carpet', 60, 40, (p) => { el('rect', { width: 60, height: 40, fill: '#5d6f8e' }, p); el('path', { d: 'M0,20 L15,10 L30,20 L45,10 L60,20 M0,40 L15,30 L30,40 L45,30 L60,40', stroke: '#6b7fa0', 'stroke-width': 3, fill: 'none' }, p); el('circle', { cx: 30, cy: 5, r: 2, fill: '#e8b04a', opacity: 0.6 }, p); });
  A.walkPat = pat('walkway', 40, 30, (p) => { el('rect', { width: 40, height: 30, fill: '#3a3f48' }, p); el('rect', { x: 0, width: 4, height: 30, fill: '#575d68' }, p); el('rect', { x: 20, width: 4, height: 30, fill: '#575d68' }, p); });
  const clip = (id, x, y, w, h) => { const c = el('clipPath', { id }, defs); el('rect', { x, y, width: w, height: h }, c); };
  clip('t-window', 0, 50, 1600, 282); clip('t-hatch', 946, 566, 84, 66);
  for (const n of ['sky', 'outside', 'plane']) L[n].setAttribute('clip-path', 'url(#t-window)');

  // ── outside: sky, sun, moon, stars, clouds, hills, the tower, the tarmac ──
  el('rect', { x: -100, y: 0, width: 1800, height: 400, fill: 'url(#tsky)' }, L.sky);
  A.stars = el('g', { opacity: 0 }, L.sky);
  for (let i = 0; i < 70; i++) el('circle', { cx: rnd(0, 1600), cy: rnd(55, 250), r: rnd(0.8, 2), fill: '#fff' }, A.stars);
  A.sun = new Thing(el('g', {}, L.sky)); el('circle', { r: 60, fill: '#fff4b0', opacity: 0.25 }, A.sun.g); el('circle', { r: 36, fill: '#fff4b0' }, A.sun.g);
  A.moon = new Thing(el('g', {}, L.sky)); el('circle', { r: 26, fill: '#f4f1de' }, A.moon.g); el('circle', { cx: 9, cy: -6, r: 23, fill: '#141a3a', opacity: 0.9 }, A.moon.g); A.moon.vis = false;
  A.clouds = [[150, 110, 1], [700, 80, 0.8], [1200, 140, 0.9], [1500, 90, 0.6]].map(([x, y, s]) => {
    const c = new Thing(el('g', {}, L.sky)); c.x = x; c.y = y; c.s = s;
    for (const [cx, cy, r] of [[0, 0, 24], [26, -9, 30], [56, 0, 22], [28, 8, 22]]) el('circle', { cx, cy, r, fill: '#fff', opacity: 0.92 }, c.g);
    return c;
  });
  A.stormSky = el('rect', { x: -100, y: 0, width: 1800, height: 400, fill: '#3a4152', opacity: 0 }, L.sky);
  el('path', { d: 'M-20,272 Q200,236 420,262 Q640,230 900,258 Q1150,226 1400,256 Q1520,240 1640,262 L1640,300 L-20,300 Z', fill: '#8fa8a0' }, L.outside);
  // control tower
  el('rect', { x: 1452, y: 150, width: 36, height: 130, fill: '#cfd6dc' }, L.outside);
  el('path', { d: 'M1432,150 L1508,150 L1498,118 L1442,118 Z', fill: '#2f4a5f' }, L.outside);
  el('rect', { x: 1436, y: 110, width: 68, height: 10, fill: '#e8eef2' }, L.outside);
  A.beacon = el('circle', { cx: 1470, cy: 104, r: 4, fill: '#ff4a3a' }, L.outside);
  el('rect', { x: -20, y: 282, width: 1640, height: 60, fill: '#7e848c' }, L.outside);
  for (let x = 0; x < 1600; x += 90) el('rect', { x, y: 300, width: 46, height: 4, fill: '#f4f1e6', opacity: 0.8 }, L.outside);
  for (const x of [250, 720, 1230, 1520]) el('path', { d: `M${x - 10},330 L${x - 10},300`, stroke: '#f5d34a', 'stroke-width': 3, opacity: 0.7 }, L.outside);
  // ground crew by the B7 plane, and the baggage cart
  A.crew = [1120, 1160, 1190].map((x) => { const p = person(L.plane, 'crew'); Object.assign(p, { x, y: 330, s: 0.42 }); return p; });
  A.cart = prop(L.plane, (g, t) => { el('rect', { x: -40, y: -14, width: 80, height: 10, fill: '#555' }, g); el('circle', { cx: -30, cy: -2, r: 5, fill: '#222' }, g); el('circle', { cx: 30, cy: -2, r: 5, fill: '#222' }, g); t.bags = el('g', {}, g); for (let i = 0; i < 6; i++) el('rect', { x: -38 + i * 13, y: -28 - (i % 2) * 8, width: 12, height: 14, rx: 2, fill: pick(['#e2403a', '#2f5fd0', '#3f8f4a', '#f5b83d']) }, t.bags); }, 1080, 332);
  // the planes at their gates
  A.planes = {};
  const park = (gate, x, s, color, tail, label) => { const p = new Plane(L.plane, { color, tail, label }); Object.assign(p, { x, y: 322, s }); p.gate = gate; p.home = x; A.planes[gate] = p; return p; };
  park('B12', 250, 0.48, '#f7f7f2', '#e2403a', 'SKYLINE');
  park('B5', 735, 0.44, '#f4f4f4', '#1d3b6e', 'NASA');
  park('B7', 1250, 0.62, '#f7f7f2', '#2f5fd0', 'AIR MAPLE');
  park('B9', 1530, 0.45, '#f7f7f2', '#3f8f4a', 'GREENJET');
  A.outTint = el('rect', { x: 0, y: 50, width: 1600, height: 282, fill: '#0b1030', opacity: 0, 'pointer-events': 'none' }, L.glass);
  A.lightning = el('rect', { x: 0, y: 50, width: 1600, height: 282, fill: '#eef3ff', opacity: 0, 'pointer-events': 'none' }, L.glass);
  A.rain = el('g', { opacity: 0 }, L.glass);
  A.rainLines = [];
  for (let i = 0; i < 90; i++) A.rainLines.push(el('path', { d: '', stroke: '#cfe0ff', 'stroke-width': 1.5, opacity: rnd(0.3, 0.8) }, A.rain)), A.rainLines.at(-1)._p = [rnd(0, 1600), rnd(50, 330), rnd(500, 800)];

  // ── the glass: reflections, mullions, the sill ──
  el('path', { d: 'M80,50 L180,50 L60,332 L-40,332 Z M520,50 L560,50 L440,332 L400,332 Z M1080,50 L1170,50 L1050,332 L960,332 Z', fill: '#fff', opacity: 0.1 }, L.glass);
  for (let x = 0; x <= 1600; x += 200) el('rect', { x: x - 6, y: 50, width: 12, height: 284, fill: '#4b535f' }, L.glass);
  el('rect', { x: 0, y: 186, width: 1600, height: 6, fill: '#4b535f' }, L.glass);
  el('rect', { x: -20, y: 330, width: 1640, height: 16, fill: '#3a414b' }, L.glass);

  // ── rafters and Gerald ──
  el('rect', { x: -20, y: 0, width: 1640, height: 50, fill: '#5a6270' }, L.rafters);
  for (let x = -40; x < 1640; x += 80) el('path', { d: `M${x},0 L${x + 40},46 L${x + 80},0`, stroke: '#6e7684', 'stroke-width': 5, fill: 'none' }, L.rafters);
  el('rect', { x: -20, y: 44, width: 1640, height: 8, fill: '#454c58' }, L.rafters);
  A.gerald = new Pigeon(L.rafters, 735, 46); A.gerald.face = -1; A.gerald.home = [735, 46];
  // the departures board
  prop(L.rafters, (g) => { el('path', { d: 'M140,0 L140,70 M410,0 L410,70', stroke: '#333', 'stroke-width': 3 }, g); }, 0, 0);
  el('rect', { x: 86, y: 70, width: 370, height: 166, rx: 8, fill: '#15171d', stroke: '#3a3f48', 'stroke-width': 6 }, L.rafters);
  el('text', { x: 100, y: 96, 'font-size': 17, 'font-weight': 800, fill: '#ffd23f', 'letter-spacing': 3 }, L.rafters).textContent = 'DEPARTURES';
  A.boardRows = [0, 1, 2, 3, 4].map((i) => [100, 150, 318, 400].map((x, k) => el('text', { x, y: 124 + i * 24, 'font-size': k === 1 ? 13 : 13, 'font-weight': 700, fill: k === 3 ? '#ffd23f' : '#f4f1e6', 'font-family': 'Space Mono, monospace', 'text-anchor': k === 3 ? 'middle' : 'start' }, L.rafters)));
  A.boardRows.forEach((r) => r[3].setAttribute('font-size', 11));
  A.panel = new Thing(el('g', {}, L.rafters));
  el('rect', { x: 0, y: 0, width: 46, height: 30, fill: '#2a2e36', stroke: '#555' }, A.panel.g);
  for (let i = 0; i < 4; i++) el('circle', { cx: 9 + i * 9, cy: 12, r: 2.5, fill: pick(['#e2403a', '#3fbf5a', '#f5b83d']) }, A.panel.g);
  A.panel.x = 404; A.panel.y = 238; A.panel.rot = 24;

  // ── the back wall, floor and shops ──
  el('rect', { x: -20, y: 344, width: 1640, height: 350, fill: '#e9e4da' }, L.wall);
  el('rect', { x: -20, y: 344, width: 1640, height: 14, fill: '#cfc8ba' }, L.wall);
  el('rect', { x: -20, y: 690, width: 1640, height: 220, fill: 'url(#carpet)' }, L.wall);
  el('rect', { x: -20, y: 686, width: 1640, height: 8, fill: '#a39c90' }, L.wall);
  // VIP lounge
  el('rect', { x: 30, y: 400, width: 262, height: 290, fill: '#3b2a24' }, L.wall);
  el('rect', { x: 30, y: 400, width: 262, height: 100, fill: '#4a352c' }, L.shopIn);
  for (const x of [70, 150, 230]) el('rect', { x: x - 18, y: 430, width: 36, height: 50, fill: '#c9a46a', opacity: 0.5 }, L.shopIn);
  A.buffet = prop(L.shopIn, (g, t) => { el('rect', { x: -40, y: -46, width: 80, height: 8, fill: '#e8e0d0' }, g); el('rect', { x: -36, y: -38, width: 72, height: 38, fill: '#7a4a2a' }, g); t.dish = el('ellipse', { cx: 0, cy: -50, rx: 14, ry: 5, fill: '#fff' }, g); }, 230, LOUNGE_Y);
  A.chair = prop(L.shopIn, (g) => { el('rect', { x: -34, y: -60, width: 14, height: 60, rx: 6, fill: '#8a2c3e' }, g); el('rect', { x: -30, y: -30, width: 60, height: 22, rx: 6, fill: '#a33a50' }, g); el('rect', { x: -34, y: -12, width: 68, height: 12, fill: '#6a1c2e' }, g); }, 130, LOUNGE_Y);
  A.case = prop(L.shopIn, (g) => { el('rect', { x: -14, y: -22, width: 28, height: 20, rx: 3, fill: '#4a3226', stroke: '#2a1a12' }, g); el('path', { d: 'M-5,-22 v-4 h10 v4', stroke: '#2a1a12', 'stroke-width': 2, fill: 'none' }, g); }, 172, LOUNGE_Y);
  A.case.vis = false;
  el('rect', { x: 30, y: 400, width: 262, height: 290, fill: '#bfe6ff', opacity: 0.16 }, L.shopFront);
  el('path', { d: 'M60,410 L100,410 L50,680 L20,680 Z M190,410 L205,410 L160,680 L145,680 Z', fill: '#fff', opacity: 0.12 }, L.shopFront);
  el('rect', { x: 30, y: 400, width: 262, height: 290, fill: 'none', stroke: '#8a7a5c', 'stroke-width': 7 }, L.shopFront);
  el('rect', { x: 250, y: 404, width: 40, height: 284, fill: '#e9e4da', opacity: 0.0 }, L.shopFront);
  el('rect', { x: 30, y: 366, width: 262, height: 30, fill: '#1f1a17' }, L.wall);
  el('text', { x: 161, y: 388, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 700, fill: '#e8c97a', 'letter-spacing': 4 }, L.wall).textContent = 'VIP LOUNGE';
  // coffee kiosk: BEANS
  el('rect', { x: 372, y: 420, width: 136, height: 270, fill: '#c9643b' }, L.wall);
  el('rect', { x: 372, y: 400, width: 136, height: 30, fill: '#7a3a22' }, L.wall);
  el('text', { x: 440, y: 422, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800, fill: '#fff8ea', 'letter-spacing': 3 }, L.wall).textContent = 'BEANS';
  el('rect', { x: 386, y: 446, width: 108, height: 50, rx: 4, fill: '#2a2a2a' }, L.wall);
  el('text', { x: 440, y: 470, 'text-anchor': 'middle', 'font-size': 11, fill: '#f4ead3' }, L.wall).textContent = 'LATTE · ESPRESSO';
  A.beans = el('text', { x: 440, y: 488, 'text-anchor': 'middle', 'font-size': 10, fill: '#ffd23f' }, L.wall); A.beans.textContent = 'EXTRA BOLD';
  A.barista = person(L.shopIn, 'barista'); Object.assign(A.barista, { x: 440, y: BACK - 10, face: 1 });
  el('rect', { x: 372, y: 600, width: 136, height: 90, fill: '#7a3a22' }, L.shopFront);
  el('rect', { x: 366, y: 592, width: 148, height: 12, fill: '#e8e0d0' }, L.shopFront);
  for (let i = 0; i < 5; i++) el('rect', { x: 386 + i * 22, y: 614, width: 16, height: 22, rx: 3, fill: '#d9b98a' }, L.shopFront);
  // duty free
  el('rect', { x: 560, y: 400, width: 150, height: 290, fill: '#b08ad0' }, L.wall);
  el('rect', { x: 560, y: 380, width: 150, height: 28, fill: '#5a3a7a' }, L.wall);
  el('text', { x: 635, y: 400, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 800, fill: '#fff', 'letter-spacing': 3 }, L.wall).textContent = 'DUTY FREE';
  for (const y of [440, 500, 560]) { el('rect', { x: 572, y, width: 126, height: 6, fill: '#e8e0f0' }, L.wall); for (let x = 580; x < 694; x += 14) el('rect', { x, y: y - 20, width: 9, height: 20, rx: 2, fill: pick(['#ff9ad5', '#ffd23f', '#9ad5ff', '#c9a2ff']) }, L.wall); }
  A.pyramid = prop(L.props, (g, t) => {
    el('rect', { x: -44, y: -54, width: 88, height: 54, rx: 4, fill: '#e8e0f0', stroke: '#8a6ab0' }, g);
    t.bottles = [];
    for (let row = 0; row < 4; row++) for (let i = 0; i < 4 - row; i++) t.bottles.push(el('rect', { x: -30 + i * 16 + row * 8, y: -76 - row * 22, width: 12, height: 20, rx: 3, fill: pick(['#ff9ad5', '#ffd23f', '#9ad5ff', '#c9a2ff']), stroke: '#0003' }, g));
  }, 660, BACK + 4);
  // gate B5
  el('rect', { x: 748, y: 470, width: 76, height: 220, fill: '#3a414b' }, L.wall);
  el('rect', { x: 756, y: 480, width: 60, height: 210, fill: '#596372' }, L.wall);
  signBox(L.wall, 786, 440, 'B5');
  // the pillar and its thermostat
  el('rect', { x: 860, y: 344, width: 44, height: 346, fill: '#d6d0c4' }, L.wall);
  el('rect', { x: 856, y: 50, width: 52, height: 296, fill: '#bdb6a8' }, L.rafters);
  A.thermo = prop(L.props, (g, t) => { el('rect', { x: -16, y: -30, width: 32, height: 40, rx: 5, fill: '#f4f4f4', stroke: '#888' }, g); t.disp = el('text', { x: 0, y: -8, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#2f5fd0', 'font-family': 'Space Mono, monospace' }, g); t.disp.textContent = '72°'; }, 882, 520);
  // the baggage hatch and belt
  el('rect', { x: 938, y: 558, width: 100, height: 82, rx: 4, fill: '#2a2e36' }, L.wall);
  el('rect', { x: 946, y: 566, width: 84, height: 66, fill: '#1a1d22' }, L.wall);
  A.hatchIn = el('g', { 'clip-path': 'url(#t-hatch)' }, L.wall);
  el('rect', { x: 946, y: 616, width: 84, height: 10, fill: '#444' }, A.hatchIn);
  A.beltBags = el('g', {}, A.hatchIn);
  A.flaps = el('g', {}, L.wall);
  for (let x = 948; x < 1030; x += 10) el('rect', { x, y: 566, width: 8, height: 52, fill: '#111', opacity: 0.6 }, A.flaps);
  el('rect', { x: 930, y: 640, width: 116, height: 50, fill: '#6b737d' }, L.wall);
  signBox(L.wall, 988, 540, 'BAGGAGE', 11);
  A.pile = el('g', {}, L.props);
  // B3 sign and a wall clock
  signBox(L.wall, 1080, 440, 'B3');
  A.clock = prop(L.wall, (g, t) => { el('circle', { r: 26, fill: '#fff', stroke: '#333', 'stroke-width': 4 }, g); t.h = el('path', { d: 'M0,0 L0,-14', stroke: '#222', 'stroke-width': 4, 'stroke-linecap': 'round' }, g); t.m = el('path', { d: 'M0,0 L0,-21', stroke: '#222', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, g); }, 1080, 390);
  // gate B7: door, sign, the desk and Wendell
  el('rect', { x: 1300, y: 470, width: 70, height: 220, fill: '#3a414b' }, L.wall);
  el('rect', { x: 1307, y: 480, width: 56, height: 210, fill: '#596372' }, L.wall);
  signBox(L.wall, 1220, 410, 'B7', 26);
  A.partyDeco = el('g', { opacity: 0 }, L.wall);
  el('path', { d: 'M1120,456 Q1220,486 1320,456', stroke: '#e2403a', 'stroke-width': 3, fill: 'none' }, A.partyDeco);
  el('rect', { x: 1132, y: 440, width: 176, height: 28, rx: 4, fill: '#ff8a3d' }, A.partyDeco);
  el('text', { x: 1220, y: 460, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: '#fff' }, A.partyDeco).textContent = 'HAPPY RETIREMENT!';
  for (const [x, c] of [[1120, '#e2403a'], [1150, '#2f5fd0'], [1290, '#f5b83d'], [1320, '#3f8f4a']]) { el('path', { d: `M${x},470 L${x},520`, stroke: '#888' }, A.partyDeco); el('ellipse', { cx: x, cy: 456, rx: 13, ry: 16, fill: c }, A.partyDeco); }
  A.wendell = person(L.back, 'wendell'); Object.assign(A.wendell, { x: 1230, y: BACK - 4, face: -1 });
  A.desk = prop(L.props, (g) => { el('rect', { x: -76, y: -96, width: 152, height: 96, rx: 6, fill: '#2a8f8a' }, g); el('rect', { x: -82, y: -104, width: 164, height: 12, rx: 4, fill: '#e8e0d0' }, g); el('text', { x: 0, y: -46, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 800, fill: '#fff' }, g).textContent = 'B7'; el('rect', { x: 20, y: -130, width: 34, height: 26, rx: 3, fill: '#222' }, g); }, 1220, BACK + 6);
  A.mic = prop(L.props, (g) => { el('path', { d: 'M0,0 Q-4,-26 10,-40', stroke: '#333', 'stroke-width': 3, fill: 'none' }, g); el('circle', { cx: 12, cy: -42, r: 5, fill: '#555' }, g); }, 1166, BACK - 98);
  A.cake = prop(L.props, (g, t) => { el('rect', { x: -50, y: -52, width: 100, height: 52, fill: '#e8e0d0' }, g); el('rect', { x: -40, y: -80, width: 80, height: 28, rx: 3, fill: '#fff', stroke: '#ffb3c6', 'stroke-width': 3 }, g); el('rect', { x: -2, y: -96, width: 4, height: 16, fill: '#ffd23f' }, g); t.cheese = el('g', {}, g); for (let i = 0; i < 5; i++) el('path', { d: `M${-46 + i * 9},-56 l8,-8 l0,8 Z`, fill: '#f5d34a', stroke: '#c9a227' }, t.cheese); }, 1100, BACK + 2);
  A.cake.vis = false;
  // charging station
  A.charger = prop(L.props, (g, t) => {
    el('rect', { x: -22, y: -150, width: 44, height: 150, rx: 6, fill: '#3f4a5a' }, g);
    el('rect', { x: -18, y: -146, width: 36, height: 14, rx: 3, fill: '#2a8f8a' }, g);
    t.lights = []; t.phones = [];
    for (let i = 0; i < 8; i++) { const y = -124 + i * 14; t.phones.push(el('rect', { x: -16 + (i % 2) * 18, y, width: 12, height: 11, rx: 2, fill: '#111' }, g)); t.lights.push(el('circle', { cx: -10 + (i % 2) * 18, cy: y + 5, r: 2, fill: '#3fbf5a' }, g)); }
    t.plug = el('path', { d: 'M22,-20 Q40,-10 40,4', stroke: '#222', 'stroke-width': 4, fill: 'none' }, g);
  }, 1395, BACK + 2);
  // gate B9
  el('rect', { x: 1496, y: 470, width: 70, height: 220, fill: '#3a414b' }, L.wall);
  el('rect', { x: 1503, y: 480, width: 56, height: 210, fill: '#596372' }, L.wall);
  signBox(L.wall, 1530, 440, 'B9');
  signBox(L.rafters, 240, 266, 'B12', 18);

  // ── the floor: benches, the walkway, Biscuit ──
  A.benches = { b12: bench(L.floor, 150, 360), biscuit: bench(L.floor, 410, 540), b3: bench(L.floor, 1130, 1290), b9: bench(L.floor, 1410, 1590) };
  A.walk = el('rect', { x: WALKWAY[0], y: 866, width: WALKWAY[1] - WALKWAY[0], height: 30, fill: 'url(#walkway)' }, L.floor);
  el('rect', { x: WALKWAY[0] - 20, y: 862, width: 24, height: 38, rx: 6, fill: '#6b737d' }, L.floor);
  el('rect', { x: WALKWAY[1] - 4, y: 862, width: 24, height: 38, rx: 6, fill: '#6b737d' }, L.floor);
  el('rect', { x: WALKWAY[0] - 20, y: 836, width: WALKWAY[1] - WALKWAY[0] + 40, height: 8, rx: 4, fill: '#2a2e36' }, L.frontmost);
  el('rect', { x: WALKWAY[0] - 20, y: 844, width: WALKWAY[1] - WALKWAY[0] + 40, height: 6, fill: '#9aa5b1', opacity: 0.5 }, L.frontmost);
  A.walkSwitch = prop(L.floor, (g, t) => { el('rect', { x: -10, y: -40, width: 20, height: 40, rx: 3, fill: '#c0392b' }, g); t.lever = el('rect', { x: -2, y: -54, width: 4, height: 18, fill: '#222' }, g); }, 572, 896);
  A.handler = person(L.front, 'handler'); Object.assign(A.handler, { x: 430, y: FRONT, face: 1 });
  A.biscuit = new Dog(L.front, { fur: '#c58a4a' }); Object.assign(A.biscuit, { x: 490, y: FRONT + 4, face: 1, s: 0.8 });
  A.leash = el('path', { stroke: '#2f5fd0', 'stroke-width': 3, fill: 'none' }, L.front);
  S.leash = true;
  sprite(() => {
    const d = A.biscuit, h = A.handler;
    if (!S.leash || !d.vis || !h.vis) { A.leash.setAttribute('d', ''); return; }
    const c = d.collar(), hx = h.x + h.face * 16, hy = h.y - 58 + h.crouch;
    const cx = d.x + d.face * 16 * d.s, cy = d.y - 30 * d.s - d.hopY;
    A.leash.setAttribute('d', `M${hx.toFixed(1)},${hy.toFixed(1)} Q${((hx + cx) / 2).toFixed(1)},${(Math.max(hy, cy) + 20).toFixed(1)} ${cx.toFixed(1)},${cy.toFixed(1)}`);
    void c;
  });
  // the cast, offstage until their beats bring them on
  const cast = (k, layer = 'mid') => { const p = person(W.L[layer], k); p.vis = false; p.x = -100; p.y = MID; return p; };
  A.okafor = cast('okafor'); A.thorne = cast('thorne', 'shopIn'); A.kask = cast('kask', 'front'); A.sato = cast('sato', 'back');
  A.vela = cast('vela', 'front'); A.june = cast('june', 'front'); A.escort = cast('escort', 'front'); A.cleaner = cast('cleaner');
  A.satoBag = prop(L.back, (g, t) => { el('rect', { x: -18, y: -28, width: 36, height: 28, rx: 5, fill: '#596b8a', stroke: '#2a3a55' }, g); t.lid = el('rect', { x: -18, y: -32, width: 36, height: 8, rx: 3, fill: '#4a5a75' }, g); t.open = el('g', { opacity: 0 }, g); el('ellipse', { cx: 0, cy: -28, rx: 16, ry: 5, fill: '#2a3a55' }, t.open); }, 815, BACK);
  A.satoBag.vis = false;
  A.uke = prop(L.front, (g) => { el('rect', { x: -26, y: -6, width: 30, height: 4, fill: '#6b4a2f' }, g); el('ellipse', { cx: 10, cy: -4, rx: 12, ry: 9, fill: '#d99a4e', stroke: '#8a5a2b' }, g); el('circle', { cx: 10, cy: -4, r: 3, fill: '#5a3a1a' }, g); }, 230, FRONT - 36);
  A.uke.vis = false;
  A.note = prop(L.front, (g) => { el('rect', { x: -9, y: -7, width: 18, height: 12, fill: '#fff', stroke: '#999' }, g); el('path', { d: 'M-5,-3 h10 M-5,0 h8', stroke: '#2f5fd0' }, g); }, 1205, FRONT - 34);
  A.note.vis = false;
  // you
  A.you = person(L.mid, 'you'); Object.assign(A.you, { x: 900, y: MID, face: -1 });
  // atmosphere
  A.perfume = el('g', { opacity: 0 }, L.fx);
  for (let i = 0; i < 18; i++) el('ellipse', { cx: rnd(420, 980), cy: rnd(460, 760), rx: rnd(60, 140), ry: rnd(30, 60), fill: pick(['#ff9ad5', '#e8b0ff', '#ffc8e8']), opacity: 0.18 }, A.perfume);
  A.heat = el('rect', { x: -20, y: 0, width: 1640, height: 920, fill: '#ff8a3d', opacity: 0, 'pointer-events': 'none' }, L.tint);
  A.tint = el('rect', { x: -20, y: 0, width: 1640, height: 920, fill: '#0b1030', opacity: 0, 'pointer-events': 'none' }, L.tint);
  A.alarm = el('rect', { x: -20, y: 0, width: 1640, height: 920, fill: '#ff2a2a', opacity: 0, 'pointer-events': 'none' }, L.tint);
  A.disco = el('g', { opacity: 0 }, L.glow);
  A.spots = ['#ff4f9a', '#4fd8ff', '#ffde3b', '#7dff8a'].map((c) => el('ellipse', { cx: 1200, cy: 740, rx: 80, ry: 26, fill: c, opacity: 0.35 }, A.disco));
  A.glowWin = el('g', { opacity: 0 }, L.glow);
  for (const x of [1452, 1470]) el('rect', { x: x - 6, y: 122, width: 20, height: 12, fill: '#ffe9a8', opacity: 0.8 }, A.glowWin);
  paintBoard(b, A);
  return A;
}
function signBox(layer, x, y, text, size = 20) {
  const w = Math.max(48, text.length * size * 0.7 + 18);
  el('rect', { x: x - w / 2, y: y - size, width: w, height: size + 14, rx: 5, fill: '#ffd23f', stroke: '#1f1a17', 'stroke-width': 3 }, layer);
  el('text', { x, y: y + 2, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 800, fill: '#1f1a17' }, layer).textContent = text;
}
function bench(layer, x0, x1) {
  const g = el('g', {}, layer);
  const n = Math.round((x1 - x0) / 54);
  for (let i = 0; i < n; i++) { const x = x0 + i * 54; el('rect', { x: x + 4, y: FRONT - 92, width: 46, height: 40, rx: 8, fill: '#3f6fb5' }, g); el('rect', { x: x + 2, y: FRONT - 52, width: 50, height: 12, rx: 4, fill: '#335d99' }, g); }
  el('rect', { x: x0, y: FRONT - 42, width: x1 - x0, height: 6, fill: '#888' }, g);
  for (const x of [x0 + 8, x1 - 12]) el('rect', { x, y: FRONT - 40, width: 5, height: 40, fill: '#666' }, g);
  return { x0, x1, seat: (i) => x0 + 27 + i * 54 };
}

// ── time of day and weather ──────────────────────────────────────────
const SKY = [[300, '#0e1530', '#2a2650'], [360, '#3a3f7a', '#ff9a6a'], [420, '#8cc8ee', '#fde7c8'], [600, '#6fb8ec', '#d6eef8'], [1080, '#6fb8ec', '#d6eef8'], [1140, '#6a8fd0', '#ffcf8a'], [1200, '#3b3f7a', '#ff8a5c'], [1260, '#141a3a', '#3b2f5a'], [1440, '#0a0f26', '#1d1b3a']];
const lerpKeys = (keys, t) => { for (let k = 1; k < keys.length; k++) if (t <= keys[k][0]) { const a = keys[k - 1], c = keys[k], u = (t - a[0]) / (c[0] - a[0]); return [mix(a[1], c[1], u), mix(a[2], c[2], u)]; } return [keys.at(-1)[1], keys.at(-1)[2]]; };
const ramp = (t, pts) => { for (let k = 1; k < pts.length; k++) if (t <= pts[k][0]) { const a = pts[k - 1], c = pts[k]; return a[1] + (c[1] - a[1]) * clamp((t - a[0]) / (c[0] - a[0]), 0, 1); } return pts.at(-1)[1]; };
export function setTime(b, min, instant = false) {
  const A = b.A, S = b.state;
  const st = S.sky || (S.sky = { t: min });
  const apply = () => {
    const t = st.t;
    S.min = t;
    const [top, bot] = lerpKeys(SKY, t);
    A.skyStops[0].setAttribute('stop-color', top); A.skyStops[1].setAttribute('stop-color', bot);
    const night = ramp(t, [[300, 1], [390, 0], [1140, 0], [1230, 0.85], [1440, 1]]);
    const storm = S.storm ? ramp(t, [[960, 0], [975, 1], [1060, 1], [1090, 0]]) : 0;
    A.stormSky.setAttribute('opacity', (storm * 0.85).toFixed(3));
    A.outTint.setAttribute('opacity', Math.max(night * 0.45, storm * 0.3).toFixed(3));
    A.rain.setAttribute('opacity', storm.toFixed(3));
    A.tint.setAttribute('opacity', (S.closed && t > 1260 ? 0.32 : night * 0.08 + storm * 0.06).toFixed(3));
    A.stars.setAttribute('opacity', (night * (1 - storm) * 0.7).toFixed(3));
    A.glowWin.setAttribute('opacity', night.toFixed(3));
    const sunU = clamp((t - 390) / (1230 - 390), 0, 1);
    A.sun.x = 120 + sunU * 1350; A.sun.y = 300 - Math.sin(sunU * Math.PI) * 220; A.sun.vis = t > 370 && t < 1240 && storm < 0.5;
    A.moon.vis = (t > 1200 || t < 380) && storm < 0.5; A.moon.x = t < 600 ? 1300 : 1450 - (t - 1200) * 1.2; A.moon.y = 110;
    for (const c of A.clouds) c.op = 1 - night * 0.7 - storm * 0.6;
    A.clock.h.setAttribute('transform', `rotate(${((t / 60) % 12) * 30})`); A.clock.m.setAttribute('transform', `rotate(${(t % 60) * 6})`);
    const temp = Math.round(S.temp);
    if (A.thermo._t !== temp) { A.thermo._t = temp; A.thermo.disp.textContent = `${temp}°`; A.thermo.disp.setAttribute('fill', temp > 80 ? '#e2403a' : '#2f5fd0'); }
    paintBoard(b);
    ambience('terminal');
  };
  S.paint = apply;
  if (instant) { st.t = min; apply(); return; }
  if (!S.skyTick) S.skyTick = onTick(() => { apply(); return true; });
  return tween(st, { t: min }, 0.8);
}

// ── ambient life ─────────────────────────────────────────────────────
const BELT = [[360, 405], [540, 585], [720, 780], [900, 920]];
export function ambient(b) {
  const A = b.A, S = b.state;
  onTick((dt) => { for (const c of A.clouds) { c.x += dt * 7 * c.s; if (c.x > 1700) c.x = -120; } return true; });
  onTick(() => { A.beacon.setAttribute('opacity', Math.floor(W.T * 1.5) % 2 ? 1 : 0.2); return true; });
  // rain on the glass, lightning and thunder
  onTick((dt) => {
    if (+A.rain.getAttribute('opacity') < 0.01) return true;
    for (const r of A.rainLines) { const p = r._p; p[1] += p[2] * dt; p[0] -= p[2] * dt * 0.25; if (p[1] > 335) { p[1] = 50; p[0] = rnd(0, 1700); } r.setAttribute('d', `M${p[0].toFixed(0)},${p[1].toFixed(0)} l-5,18`); }
    return true;
  });
  every(5, () => {
    if (!S.storm || S.min < 962 || S.min > 1075) return;
    const st = { o: 0.85 };
    const t = sprite(() => A.lightning.setAttribute('opacity', st.o.toFixed(2)), A.lightning);
    tween(st, { o: 0 }, 0.5, 'out').then(() => { A.lightning.setAttribute('opacity', 0); const i = W.things.indexOf(t); if (i >= 0) W.things.splice(i, 1); });
    setTimeout(() => sfx('thunder'), 250);
  });
  // Gerald pecks and shuffles on his rafter
  every(3.2, () => { const g = A.gerald; if (!g.vis || g.flying || g.busy) return; tween(g, { peck: 45 }, 0.1).then(() => tween(g, { peck: 0 }, 0.15)); if (Math.random() < 0.3) sfx('coo', { pan: panOf(g.x) }); });
  // the barista wipes; Wendell types
  onTick(() => { const p = A.barista; if (!p.busy) { p.armF = 50 + Math.sin(W.T * 3) * 18; p.elbowF = 40; } return true; });
  onTick(() => { const w = A.wendell; if (!w.busy && w.vis && Math.abs(w.x - 1230) < 4) { w.armF = 48 + Math.sin(W.T * 14) * 4 * (Math.sin(W.T * 0.7) > 0 ? 1 : 0); w.elbowF = 70; } return true; });
  // the belt: bags roll past while a flight is loading; a jam piles them up
  let bagT = 0;
  onTick((dt) => {
    const t = S.min ?? 0, loading = BELT.some(([a, c]) => t >= a && t <= c) || S.beltOn;
    if ((S.beltJam && t < S.beltJam) || !loading) return true;
    bagT -= dt * (S.wired ? 2.5 : 1);
    if (bagT > 0) return true;
    bagT = rnd(0.9, 1.6);
    const bag = suitcase(A.beltBags, {}); bag.x = 1060; bag.y = 618; bag.s = 0.7;
    tween(bag, { x: 920 }, S.wired ? 0.8 : 2.2, 'lin').then(() => kill(bag));
    return true;
  });
  // the walkway's treads, in whichever direction it runs
  let off = 0;
  onTick((dt) => { off += dt * 40 * S.walkDir; A.walkPat.setAttribute('patternTransform', `translate(${(off % 40).toFixed(1)} 0)`); return true; });
  // heat haze, the perfume cloud, the evacuation strobe, the karaoke lights
  onTick(() => {
    A.heat.setAttribute('opacity', S.temp > 80 ? (0.07 + Math.sin(W.T * 2) * 0.02).toFixed(3) : 0);
    A.perfume.setAttribute('opacity', (S.perfume * (0.85 + Math.sin(W.T * 1.3) * 0.15)).toFixed(3));
    A.alarm.setAttribute('opacity', S.evac ? (Math.floor(W.T * 2.5) % 2 ? 0.16 : 0.02) : 0);
    A.disco.setAttribute('opacity', S.disco ? 1 : 0);
    if (S.disco) A.spots.forEach((s, i) => s.setAttribute('cx', (1200 + Math.sin(W.T * 1.7 + i * 1.6) * 260).toFixed(0)));
    return true;
  });
  every(0.6, () => { if (S.temp > 80 && !S.evac) burst('steam', rnd(0, 1600), rnd(700, 880), { n: 1, vx: [-5, 5], vy: [-40, -20], g: -10, life: 1.4, sway: 10 }); });
  // phones on the charger blink green; dead phones go dark
  onTick(() => { A.charger.lights.forEach((l, i) => l.setAttribute('fill', S.unplugged ? '#333' : Math.floor(W.T * 1.2 + i) % 3 ? '#3fbf5a' : '#8f8')); return true; });
  // travellers with rolling suitcases cross the concourse
  let nextT = 1;
  onTick((dt) => {
    nextT -= dt;
    if (nextT > 0) return true;
    nextT = b.mode === 'idle' ? rnd(3, 6) : rnd(5, 9);
    if (S.evac || S.closed || S.min > 1320) return true;
    const p = traveller(W.L.mid); roller(p);
    const left = Math.random() < 0.5;
    p.x = left ? -60 : 1660; p.y = MID + rnd(-10, 10);
    p.walkTo(left ? 1660 : -60, rnd(110, 160)).then(() => kill(p));
    return true;
  });
}

/** Planes push back and take off. Gate planes come back for later flights. */
export function takeoff(b, gate) {
  const A = b.A, p = A.planes[gate];
  if (!p || p.busy || !p.vis) return Promise.resolve();
  p.busy = true;
  return (async () => {
    sfx('engine', { pan: panOf(p.x), d: 2 });
    await tween(p, { x: p.home + 90 }, 1.4, 'io');
    sfx('jet', { pan: panOf(p.x) });
    await tween(p, { x: p.home - 500 }, 2, 'in');
    tween(p, { gear: 0 }, 0.6);
    await tween(p, { x: -700, y: 120, rot: -9, s: p.s * 0.55 }, 2.2, 'lin');
    p.vis = false;
    await wait(2);
    Object.assign(p, { x: 1900, y: 322, rot: 0, s: p.s / 0.55, gear: 1, vis: true });
    sfx('engine', { pan: 0.7, d: 2 });
    await tween(p, { x: p.home }, 3, 'out');
    p.busy = false;
  })();
}
/** Background departures as the clock passes each flight's time (the beats handle the dramatic ones). */
export function between(b, t0, t1) {
  const has = (f) => b.has(f), S = b.state, A = b.A;
  const go = (id, at, gate, when = true) => { if (when && at > t0 && at <= t1) { S.fl[id] = { ...(S.fl[id] || {}), gone: true }; takeoff(b, gate); return true; } return false; };
  go('f1', 420, 'B7', !has('f1_late') && !has('f1_early'));
  go('f2', 575, 'B7', has('f2_early') && !b.happens('f2_early_miss'));
  go('f2', 600, 'B7', !has('f2_early') && !has('f2_late') && !b.happens('thorne_miss'));
  go('f2', 660, 'B7', has('f2_late') && !b.happens('thorne_miss_late'));
  go('f3', 660, 'B5', !b.happens('sato_miss'));
  const vt = has('f4_late') ? 900 : has('f4_early') ? 795 : 840;
  if (go('f4', vt, 'B12', true) && A.vela.vis && !S.concert && !S.velaMob) { A.vela.walking = false; A.vela.rest(); A.vela.walkTo(-80, 140).then(() => { A.vela.vis = false; }); }
  go('f5', 930, 'B9', !has('f5_late') && !has('storm_starts'));
  if (t1 >= 960) for (const f of ['f5', 'f6']) if (!S.fl[f]?.gone) S.fl[f] = { ...(S.fl[f] || {}), status: S.closed ? 'CANCELLED' : 'DELAYED' };
}

/** Show chosen nudges in the scene before the day plays. */
export function preview(b, nudges) {
  const A = b.A;
  A.panel.rot = nudges.some((n) => n.startsWith('board.')) ? 60 : 24;
  A.note.vis = nudges.includes('kask.note');
}

/** Terminal-only helpers for the beats. */
export function director(d) {
  d.takeoff = (gate) => takeoff(d, gate);
  d.flight = (id, o) => { d.state.fl[id] = { ...(d.state.fl[id] || {}), ...o }; d.state.paint?.(); };
}
