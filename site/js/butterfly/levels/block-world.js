// block-world.js: Maple Street, drawn as a living SVG world (1600 × 900). The scene, the cast,
// their daily routines, the time of day, and nudge previews. The beats are in block-beats.js.
import { W, el, rnd, pick, mix, tween, every, onTick, Thing, kill, particle, sprite, clamp } from '../world/core.js';
import { Person, Dog, Cat, Pigeon, Vehicle, prop } from '../world/rigs.js';
import { burst } from '../world/fx.js';
import { sfx, panOf, ambience } from '../world/audio.js';

export const FEET = 672, IN_Y = 662;
export const LANE = { park: 792, a: 842, b: 892 };
export const DOOR = 296;            // café door
export const WIN = { x: 1000, sill: 288 };
// Where you stand to use each object.
export const SPOT = { rex: 440, sign: 195, phone: 72, hydrant: 505, rig: 760, pigeons: 880, trafficbox: 812, news: 935, window: 862,
  postbox: 1195, banana: 1215, bakery: 1385, busstop: 1205, lena: 1262, car: 1080, banner: 520, balloons: 1462 };

// The wire over the street (a quadratic curve) and the banner and pigeons that hang from it.
const WIRE = [[330, 230], [700, 290], [1215, 95]];
function wireAt(t) { const [a, b, c] = WIRE, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; }
export function wireY(x) { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (wireAt(m)[0] < x) lo = m; else hi = m; } return wireAt(lo)[1]; }

export const LAYERS = ['far', 'bld', 'cafeIn', 'cafeFront', 'aptIn', 'aptFront', 'sill', 'wire', 'props', 'walk', 'park', 'laneA', 'water', 'laneB', 'fx', 'tint', 'glow'];

export function person(parent, kind, extra = {}) {
  const P = {
    you: { shirt: '#ff8a3d', pants: '#3a4f7a', skin: '#e8b88f', hair: 'messy', hairColor: '#5a3a24', voice: 1.15 },
    gus: { shirt: '#4f7b5a', pants: '#5b5048', skin: '#f0c9a6', hair: 'cap', hairColor: '#d7d2c8', cup: true, voice: 0.7 },
    priya: { shirt: '#c0392b', pants: '#333', skin: '#b07a52', hair: 'bun', hairColor: '#1d1410', apron: '#2e8f6e', voice: 1.45 },
    sal: { shirt: '#24314f', pants: '#1d2433', skin: '#c98b5e', hair: 'chauffeur', hairColor: '#222', tie: '#b33', cup: true, voice: 0.85 },
    marco: { shirt: '#f0c419', pants: '#2f5fd0', skin: '#d9a273', hair: 'ballcap', hairColor: '#333', overalls: '#2f5fd0', voice: 1.0 },
    lena: { shirt: '#f4f1e6', pants: '#2c2f45', skin: '#f2c9a5', hair: 'bob', hairColor: '#8a4b2a', coat: '#3c4a7a', folder: true, voice: 1.35 },
    alv: { shirt: '#8b5fb8', pants: '#555', skin: '#e8b88f', hair: 'bun', hairColor: '#cfcfd6', voice: 1.25 },
    theo: { shirt: '#2ec4b6', pants: '#222', skin: '#8a5a3a', hair: 'short', hairColor: '#1a1a1a', sleeve: 'short', voice: 1.05 },
    dot: { shirt: '#5d84b8', pants: '#2c3a55', skin: '#f0c9a6', hair: 'pony', hairColor: '#b5651d', mailbag: '#8a5a2b', voice: 1.4 },
    ruiz: { shirt: '#ddd', pants: '#444', skin: '#c99a6e', hair: 'curly', hairColor: '#555', coat: '#f4f4f4', glasses: true, voice: 1.2 },
    hal: { shirt: '#e2403a', pants: '#333', skin: '#e8b88f', hair: 'bald', hairColor: '#777', beard: '#777', vest: '#ff8a3d', voice: 0.8 },
    ff: { shirt: '#2b2b2b', pants: '#2b2b2b', skin: '#d9a273', hair: 'helmet', hairColor: '#333', vest: '#c9a227', glove: '#444', voice: 0.95 },
    mayor: { shirt: '#2f5fd0', pants: '#22305a', skin: '#ffe4c4', hair: 'long', hairColor: '#7a3b1e', coat: '#2f5fd0', badge: '#f5d061', voice: 1.3 },
    reporter: { shirt: '#e2403a', pants: '#333', skin: '#c98b5e', hair: 'bob', hairColor: '#222', voice: 1.3 },
  }[kind] || {};
  const p = new Person(parent, { ...P, ...extra });
  p.kind = kind;
  return p;
}
const SHIRTS = ['#e2403a', '#3f6fb5', '#f5b83d', '#3f8f4a', '#8b5fb8', '#ff8a3d', '#2ec4b6', '#d9506a', '#7a7a7a'];
const SKINS = ['#f2c9a5', '#e8b88f', '#c98b5e', '#a8714a', '#8a5a3a', '#6b4430'];
const HAIRS = ['short', 'messy', 'pony', 'bob', 'curly', 'long', 'bald', 'ballcap'];
export function townsperson(parent, extra = {}) {
  return new Person(parent, { shirt: pick(SHIRTS), pants: pick(['#333', '#3a4f7a', '#5b5048', '#2c2f45']), skin: pick(SKINS), hair: pick(HAIRS),
    hairColor: pick(['#1a1a1a', '#5a3a24', '#b5651d', '#d7d2c8', '#8a4b2a']), voice: rnd(0.8, 1.5), ...extra });
}

// ── building the street ──────────────────────────────────────────────
export function build(b) {
  const L = W.L, A = {}, S = b.state;
  const defs = W.defs;
  const grad = (id, stops, vertical = true) => { const g = el('linearGradient', { id, x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0 }, defs); return stops.map(([o, c]) => el('stop', { offset: o, 'stop-color': c }, g)); };
  A.skyStops = grad('sky', [[0, '#8cc8ee'], [1, '#fde7c8']]);
  const pat = (id, w, h, draw) => { const p = el('pattern', { id, width: w, height: h, patternUnits: 'userSpaceOnUse' }, defs); draw(p); };
  pat('awn-green', 40, 10, (p) => { el('rect', { width: 20, height: 10, fill: '#2e8f6e' }, p); el('rect', { x: 20, width: 20, height: 10, fill: '#f4ead3' }, p); });
  pat('awn-pink', 40, 10, (p) => { el('rect', { width: 20, height: 10, fill: '#d9506a' }, p); el('rect', { x: 20, width: 20, height: 10, fill: '#fff' }, p); });
  pat('brick', 40, 22, (p) => { el('rect', { width: 40, height: 22, fill: '#c9744a' }, p); el('path', { d: 'M0,21 H40 M0,10 H40 M20,0 V10 M0,10 V21 M40,10 V21', stroke: '#b5643d', 'stroke-width': 2 }, p); });
  pat('stone', 60, 30, (p) => { el('rect', { width: 60, height: 30, fill: '#ddd6c6' }, p); el('path', { d: 'M0,29 H60 M30,0 V15 M0,15 H60 M0,15 V29 M60,15 V29', stroke: '#cbc3b1', 'stroke-width': 2 }, p); });
  const clip = (id, x, y, w, h) => { const c = el('clipPath', { id }, defs); el('rect', { x, y, width: w, height: h }, c); };
  clip('cafe-clip', 30, 470, 222, 142); clip('apt-clip', 952, 190, 96, 96);
  L.cafeIn.setAttribute('clip-path', 'url(#cafe-clip)'); L.aptIn.setAttribute('clip-path', 'url(#apt-clip)');

  // sky, sun, moon, stars, skyline, clouds
  el('rect', { x: -400, y: -400, width: 2400, height: 1700, fill: 'url(#sky)' }, L.far);
  A.stars = el('g', { opacity: 0 }, L.far);
  for (let i = 0; i < 90; i++) el('circle', { cx: rnd(0, 1600), cy: rnd(0, 520), r: rnd(0.8, 2.2), fill: '#fff' }, A.stars);
  A.sun = new Thing(el('g', {}, L.far));
  el('circle', { cx: 0, cy: 0, r: 70, fill: '#fff4b0', opacity: 0.25 }, A.sun.g); el('circle', { cx: 0, cy: 0, r: 46, fill: '#fff4b0' }, A.sun.g);
  A.moon = new Thing(el('g', {}, L.far));
  el('circle', { cx: 0, cy: 0, r: 34, fill: '#f4f1de' }, A.moon.g); el('circle', { cx: 12, cy: -8, r: 30, fill: '#1a2147', opacity: 0.9 }, A.moon.g);
  A.moon.vis = false;
  for (const [x, w, h] of [[0, 90, 260], [100, 70, 330], [380, 110, 200], [600, 80, 380], [690, 60, 430], [1250, 90, 280], [1350, 70, 350], [1450, 120, 240]]) el('rect', { x, y: 640 - h - 120, width: w, height: h + 120, fill: '#b9cfdc' }, L.far);
  A.clouds = [[200, 120, 1], [900, 70, 0.8], [1350, 170, 0.7], [600, 200, 0.6]].map(([x, y, s]) => {
    const c = new Thing(el('g', {}, L.far)); c.x = x; c.y = y; c.s = s;
    for (const [cx, cy, r] of [[0, 0, 26], [28, -10, 32], [60, 0, 24], [30, 8, 24]]) el('circle', { cx, cy, r, fill: '#fff', opacity: 0.9 }, c.g);
    return c;
  });

  // ground
  el('rect', { x: -200, y: 640, width: 2000, height: 62, fill: '#cfc8bb' }, L.bld);
  for (let x = -200; x < 1800; x += 80) el('path', { d: `M${x},640 L${x - 16},702`, stroke: '#b9b1a3', 'stroke-width': 2 }, L.bld);
  el('rect', { x: -200, y: 702, width: 2000, height: 10, fill: '#a39c90' }, L.bld);
  el('rect', { x: -200, y: 712, width: 2000, height: 400, fill: '#56565e' }, L.bld);
  for (let x = -160; x < 1800; x += 120) el('rect', { x, y: 862, width: 60, height: 6, fill: '#e8d36a' }, L.bld);
  for (let x = 1175; x < 1265; x += 18) el('rect', { x, y: 714, width: 10, height: 180, fill: '#e9e6dd', opacity: 0.8 }, L.bld);

  // ── café: BEAN THERE ──
  el('rect', { x: 0, y: 250, width: 420, height: 390, fill: 'url(#brick)' }, L.bld);
  el('rect', { x: -4, y: 240, width: 428, height: 14, fill: '#8a4a2c' }, L.bld);
  A.winC = [[40, 280], [160, 280], [280, 280]].map(([x, y]) => { el('rect', { x, y, width: 90, height: 80, fill: '#5d7891', stroke: '#7a3f22', 'stroke-width': 6 }, L.bld); return [x, y, 90, 80]; });
  el('rect', { x: 30, y: 470, width: 222, height: 142, fill: '#6b4430' }, L.cafeIn);
  el('rect', { x: 30, y: 470, width: 222, height: 54, fill: '#7d5038' }, L.cafeIn);
  for (const x of [70, 150, 220]) { el('circle', { cx: x, cy: 484, r: 7, fill: '#ffd98a' }, L.cafeIn); el('path', { d: `M${x},470 L${x},477`, stroke: '#222', 'stroke-width': 2 }, L.cafeIn); }
  el('rect', { x: 36, y: 528, width: 46, height: 30, rx: 4, fill: '#9aa5b1' }, L.cafeIn);
  el('text', { x: 40, y: 512, 'font-size': 11, fill: '#f4ead3', 'font-family': 'Space Grotesk' }, L.cafeIn).textContent = 'LATTE $5';
  A.priya = person(L.cafeIn, 'priya'); Object.assign(A.priya, { x: 70, y: IN_Y });
  A.sal = person(L.cafeIn, 'sal'); Object.assign(A.sal, { x: 150, y: IN_Y, face: -1, armF: 45, elbowF: 80 });
  A.gus = person(L.cafeIn, 'gus'); Object.assign(A.gus, { x: 222, y: IN_Y, face: -1, armF: 45, elbowF: 80 }); A.gus.sit();
  el('rect', { x: 30, y: 590, width: 100, height: 22, fill: '#4a2c1c' }, L.cafeIn);
  el('rect', { x: 30, y: 586, width: 100, height: 7, fill: '#7a4a2a' }, L.cafeIn);
  el('rect', { x: 190, y: 594, width: 62, height: 8, rx: 3, fill: '#3b2416' }, L.cafeIn);
  el('rect', { x: 30, y: 470, width: 222, height: 142, fill: '#bfe6ff', opacity: 0.14 }, L.cafeFront);
  el('path', { d: 'M50,480 L90,480 L40,600 Z M180,480 L196,480 L156,600 L146,600 Z', fill: '#fff', opacity: 0.12 }, L.cafeFront);
  el('rect', { x: 30, y: 470, width: 222, height: 142, fill: 'none', stroke: '#3b2416', 'stroke-width': 9 }, L.cafeFront);
  el('rect', { x: 24, y: 612, width: 234, height: 14, fill: '#3b2416' }, L.cafeFront);
  A.door = el('rect', { x: 264, y: 478, width: 66, height: 162, fill: '#2e8f6e', stroke: '#1d5c46', 'stroke-width': 5 }, L.cafeFront);
  A.doorGlass = el('rect', { x: 274, y: 490, width: 46, height: 62, fill: '#bfe6ff', opacity: 0.5 }, L.cafeFront);
  el('path', { d: 'M10,420 L410,420 L424,462 L-4,462 Z', fill: 'url(#awn-green)' }, L.cafeFront);
  el('text', { x: 210, y: 404, 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 700, fill: '#fff8ea', 'letter-spacing': 6 }, L.cafeFront).textContent = 'BEAN THERE';

  // ── bank: FIRST MAPLE BANK, with Marco's scaffold ──
  el('rect', { x: 420, y: 170, width: 400, height: 470, fill: 'url(#stone)' }, L.bld);
  el('path', { d: 'M410,170 L620,110 L830,170 Z', fill: '#cbc3b1' }, L.bld);
  el('rect', { x: 410, y: 166, width: 420, height: 12, fill: '#b9b1a0' }, L.bld);
  el('text', { x: 620, y: 160, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#6b6455', 'letter-spacing': 3 }, L.bld).textContent = 'FIRST MAPLE BANK';
  A.winB = [];
  for (const y of [200, 300, 400]) for (const x of [450, 545, 640, 735]) { el('rect', { x, y, width: 60, height: 70, fill: '#5d7891', stroke: '#fff8ea', 'stroke-width': 5 }, L.bld); A.winB.push([x, y, 60, 70]); }
  for (const x of [440, 520, 700, 780]) el('rect', { x, y: 500, width: 22, height: 140, fill: '#efe9dc', stroke: '#cbc3b1', 'stroke-width': 2 }, L.bld);
  el('rect', { x: 580, y: 520, width: 80, height: 120, fill: '#5a4a3a', stroke: '#cbc3b1', 'stroke-width': 4 }, L.bld);
  // scaffold: ropes from the roof davits, a platform, and a safety line down to a cleat by the bucket
  A.ropes = el('path', { stroke: '#8a7a5c', 'stroke-width': 3, fill: 'none' }, L.bld);
  A.safety = el('path', { stroke: '#c0392b', 'stroke-width': 3, fill: 'none' }, L.props);
  A.knot = el('circle', { cx: 776, cy: 646, r: 6, fill: '#c0392b' }, L.props);
  el('rect', { x: 770, y: 640, width: 14, height: 20, fill: '#555' }, L.props);
  A.plat = new Thing(el('g', {}, L.wire));
  el('rect', { x: -80, y: 0, width: 160, height: 10, fill: '#8a6a4a' }, A.plat.g); el('rect', { x: -80, y: -28, width: 4, height: 30, fill: '#8a6a4a' }, A.plat.g); el('rect', { x: 76, y: -28, width: 4, height: 30, fill: '#8a6a4a' }, A.plat.g); el('rect', { x: -80, y: -30, width: 160, height: 4, fill: '#8a6a4a' }, A.plat.g);
  A.plat.x = 640; A.plat.y = 330;
  A.marco = person(L.wire, 'marco'); Object.assign(A.marco, { x: 740, y: FEET, face: -1 }); A.marco.holding('squeegee');
  sprite(() => {
    const p = A.plat, a = p.rot * Math.PI / 180;
    const lx = p.x - Math.cos(a) * 76, ly = p.y - Math.sin(a) * 76, rx = p.x + Math.cos(a) * 76, ry = p.y + Math.sin(a) * 76;
    A.ropes.setAttribute('d', `M${562},166 L${lx.toFixed(1)},${(ly - 28).toFixed(1)} M718,166 L${rx.toFixed(1)},${(ry - 28).toFixed(1)}`);
    const slack = S.ropeLoose ? 40 : 6;
    A.safety.setAttribute('d', S.safetyCut ? '' : `M${rx.toFixed(1)},${ry.toFixed(1)} Q${790},${(ry + 646) / 2 + slack} 776,646`);
    A.knot.setAttribute('r', S.ropeLoose ? 8 : 6);
  });
  A.bucket = prop(L.props, (g) => { el('path', { d: 'M-14,-26 L14,-26 L11,0 L-11,0 Z', fill: '#3f6fb5' }, g); el('ellipse', { cx: 0, cy: -26, rx: 14, ry: 4, fill: '#cfe8ff' }, g); el('path', { d: 'M-12,-26 Q0,-44 12,-26', stroke: '#555', 'stroke-width': 2, fill: 'none' }, g); }, 735, FEET + 6);
  A.suds = el('g', { opacity: 0 }, L.props);
  for (let i = 0; i < 26; i++) el('ellipse', { cx: rnd(560, 800), cy: rnd(650, 698), rx: rnd(8, 26), ry: rnd(3, 7), fill: '#fff', opacity: rnd(0.5, 0.9) }, A.suds);

  // ── apartments, with the cat's window and the fire escape ──
  el('rect', { x: 820, y: 40, width: 390, height: 600, fill: '#d9b58c' }, L.bld);
  el('rect', { x: 812, y: 32, width: 406, height: 16, fill: '#b8916a' }, L.bld);
  A.winA = [];
  for (const y of [60, 190, 330]) for (const x of [837, 952, 1067]) {
    if (x === 952 && y === 190) continue;
    el('rect', { x, y, width: 96, height: 96, fill: '#5d7891' }, L.bld);
    el('rect', { x, y, width: 96, height: 96, fill: 'none', stroke: '#fff8ea', 'stroke-width': 6 }, L.bld);
    el('path', { d: `M${x + 48},${y} V${y + 96} M${x},${y + 48} H${x + 96}`, stroke: '#fff8ea', 'stroke-width': 3 }, L.bld);
    el('rect', { x: x - 6, y: y + 96, width: 108, height: 8, fill: '#b8916a' }, L.bld);
    A.winA.push([x, y, 96, 96]);
  }
  el('rect', { x: 860, y: 480, width: 190, height: 130, fill: '#f6e6b8', stroke: '#fff8ea', 'stroke-width': 6 }, L.bld);
  el('rect', { x: 1090, y: 470, width: 80, height: 170, fill: '#6b4430', stroke: '#fff8ea', 'stroke-width': 6 }, L.bld);
  // the cat window: interior, Mrs. Alvarez, a lifting sash, the sill, the cat and the pot
  el('rect', { x: 952, y: 190, width: 96, height: 96, fill: '#4a3a4f' }, L.aptIn);
  el('rect', { x: 975, y: 198, width: 50, height: 34, fill: '#e7c97a', opacity: 0.4 }, L.aptIn);
  A.alv = person(L.aptIn, 'alv'); Object.assign(A.alv, { x: 1010, y: 470, face: -1 });
  A.sash = new Thing(el('g', {}, L.aptFront));
  el('rect', { x: 952, y: 238, width: 96, height: 48, fill: '#bfe6ff', opacity: 0.4 }, A.sash.g);
  el('rect', { x: 952, y: 238, width: 96, height: 48, fill: 'none', stroke: '#fff8ea', 'stroke-width': 5 }, A.sash.g);
  el('rect', { x: 952, y: 190, width: 96, height: 48, fill: '#bfe6ff', opacity: 0.35 }, L.aptFront);
  el('rect', { x: 952, y: 190, width: 96, height: 96, fill: 'none', stroke: '#fff8ea', 'stroke-width': 6 }, L.aptFront);
  el('rect', { x: 944, y: 286, width: 112, height: 10, fill: '#b8916a' }, L.aptFront);
  A.cat = new Cat(L.sill); Object.assign(A.cat, { x: 978, y: WIN.sill, face: 1 });
  A.pot = prop(L.sill, (g) => {
    for (const [x, y, r] of [[-9, -34, 7], [8, -36, 7], [0, -40, 8], [-13, -28, 5], [13, -29, 5]]) el('ellipse', { cx: x, cy: y, rx: r, ry: r * 0.6, fill: '#3f8f4a' }, g);
    for (const [x, y] of [[-6, -44], [3, -47], [10, -41], [-12, -38], [5, -38]]) { for (let k = 0; k < 4; k++) el('circle', { cx: x + Math.cos(k * 1.57) * 3, cy: y + Math.sin(k * 1.57) * 3, r: 3, fill: '#e2403a' }, g); el('circle', { cx: x, cy: y, r: 1.6, fill: '#ffd54a' }, g); }
    el('path', { d: 'M-14,-26 L14,-26 L10,0 L-10,0 Z', fill: '#c8643b' }, g); el('rect', { x: -16, y: -28, width: 32, height: 6, rx: 2, fill: '#d9774a' }, g);
  }, 1030, WIN.sill);
  // fire escape over the left column
  const fe = L.aptFront;
  for (const y of [158, 288, 428]) { el('rect', { x: 828, y, width: 116, height: 6, fill: '#3a3a42' }, fe); for (let x = 830; x <= 940; x += 12) el('rect', { x, y: y - 30, width: 2, height: 30, fill: '#3a3a42' }, fe); el('rect', { x: 828, y: y - 32, width: 116, height: 3, fill: '#3a3a42' }, fe); }
  for (const [y1, y2] of [[158, 288], [288, 428]]) { el('path', { d: `M920,${y1} L860,${y2}`, stroke: '#3a3a42', 'stroke-width': 4 }, fe); for (let k = 1; k < 8; k++) { const t = k / 8; el('path', { d: `M${920 - 60 * t - 8},${y1 + (y2 - y1) * t} h16`, stroke: '#3a3a42', 'stroke-width': 2 }, fe); } }
  el('path', { d: 'M860,428 L860,560', stroke: '#3a3a42', 'stroke-width': 4 }, fe); el('path', { d: 'M876,428 L876,560', stroke: '#3a3a42', 'stroke-width': 4 }, fe);
  for (let y = 440; y < 560; y += 16) el('path', { d: `M860,${y} h16`, stroke: '#3a3a42', 'stroke-width': 2 }, fe);

  // ── bakery: CRUMB & CO. ──
  el('rect', { x: 1210, y: 250, width: 420, height: 390, fill: '#e8a0a8' }, L.bld);
  el('rect', { x: 1204, y: 242, width: 430, height: 12, fill: '#c97a86' }, L.bld);
  A.winK = [[1250, 290], [1380, 290], [1500, 290]].map(([x, y]) => { el('rect', { x, y, width: 80, height: 80, fill: '#5d7891', stroke: '#fff8ea', 'stroke-width': 6 }, L.bld); return [x, y, 80, 80]; });
  el('path', { d: 'M1214,420 L1630,420 L1640,462 L1206,462 Z', fill: 'url(#awn-pink)' }, L.bld);
  el('text', { x: 1420, y: 405, 'text-anchor': 'middle', 'font-size': 28, 'font-weight': 700, fill: '#fff8ea', 'letter-spacing': 5 }, L.bld).textContent = 'CRUMB & CO.';
  el('rect', { x: 1430, y: 480, width: 160, height: 130, fill: '#f6e6b8', stroke: '#8a3a4a', 'stroke-width': 7 }, L.bld);
  for (const [x, y] of [[1460, 570], [1500, 578], [1540, 566], [1480, 540], [1525, 535]]) el('ellipse', { cx: x, cy: y, rx: 16, ry: 9, fill: '#d99a4e' }, L.bld);
  A.closed = el('g', { opacity: 0 }, L.bld);
  el('rect', { x: 1462, y: 492, width: 96, height: 32, rx: 4, fill: '#c0392b' }, A.closed);
  el('text', { x: 1510, y: 515, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800, fill: '#fff' }, A.closed).textContent = 'CLOSED';
  A.bdoor = el('rect', { x: 1360, y: 500, width: 52, height: 140, fill: '#8a3a4a', stroke: '#5a2430', 'stroke-width': 4 }, L.bld);
  el('text', { x: 1386, y: 494, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#5a2430' }, L.bld).textContent = 'STAFF';
  A.lineB = el('g', { opacity: 0 }, L.props);

  // ── the wire over the street, the banner, the pigeons, festival lights ──
  el('path', { d: `M${WIRE[0]} Q${WIRE[1]} ${WIRE[2]}`, stroke: '#2b2b2b', 'stroke-width': 3, fill: 'none' }, L.wire);
  el('rect', { x: 326, y: 226, width: 8, height: 14, fill: '#2b2b2b' }, L.wire);
  A.bulbs = [];
  for (let t = 0.04; t < 0.98; t += 0.035) { const [x, y] = wireAt(t); A.bulbs.push(el('circle', { cx: x, cy: y + 7, r: 4.5, fill: pick(['#ff6b6b', '#ffd93b', '#6bcBff', '#7dff8a', '#ff8ae0']), opacity: 0 }, L.glow)); el('circle', { cx: x, cy: y + 7, r: 3, fill: '#666' }, L.wire); }
  A.banner = new Thing(el('g', {}, L.wire));
  A.banner.x = 770; A.banner.y = wireY(770) + 4;
  const bg = A.banner.g;
  A.bannerStr = el('path', { d: 'M0,0 L-140,0', stroke: '#444', 'stroke-width': 2 }, bg);
  el('rect', { x: -460, y: -2, width: 320, height: 42, rx: 4, fill: '#ff8a3d', stroke: '#b3561a', 'stroke-width': 3 }, bg);
  el('text', { x: -300, y: 26, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 800, fill: '#fff', 'letter-spacing': 2 }, bg).textContent = 'MAPLE FESTIVAL TONIGHT';
  A.bannerTie = el('path', { d: `M-460,0 L-460,${(wireY(310) - A.banner.y).toFixed(1)}`, stroke: '#444', 'stroke-width': 2 }, bg);
  A.pigeons = [820, 850, 880, 905, 935, 960, 990].map((x) => { const p = new Pigeon(L.wire, x, wireY(x) + 1); p.face = Math.random() < 0.5 ? 1 : -1; p.home = [x, wireY(x) + 1]; return p; });

  // ── street furniture ──
  // payphone
  prop(L.props, (g) => { el('rect', { x: -4, y: -120, width: 8, height: 120, fill: '#555' }, g); el('rect', { x: -22, y: -150, width: 44, height: 58, rx: 4, fill: '#3f6fb5' }, g); el('rect', { x: -14, y: -140, width: 16, height: 26, fill: '#222' }, g); el('text', { x: 0, y: -156, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#3f6fb5' }, g).textContent = 'PHONE'; }, 45, FEET + 4);
  A.receiver = el('rect', { x: 52, y: 532, width: 8, height: 24, rx: 3, fill: '#222' }, L.props);
  // café sandwich board
  A.sign = prop(L.props, (g, t) => {
    el('path', { d: 'M-22,0 L-12,-62 L12,-62 L22,0', stroke: '#6b4a2f', 'stroke-width': 4, fill: 'none' }, g);
    el('rect', { x: -18, y: -58, width: 36, height: 50, fill: '#222' }, g);
    t.label = el('text', { x: 0, y: -38, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: '#fff' }, g); t.label.textContent = 'LATTE';
    t.label2 = el('text', { x: 0, y: -24, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: '#fff' }, g); t.label2.textContent = '$5';
  }, 165, FEET + 8);
  // hitching post and Rex
  el('rect', { x: 356, y: 600, width: 9, height: 76, fill: '#4a4a52' }, L.props);
  el('circle', { cx: 360, cy: 598, r: 7, fill: 'none', stroke: '#4a4a52', 'stroke-width': 4 }, L.props);
  A.leash = el('path', { stroke: '#c0392b', 'stroke-width': 3, fill: 'none' }, L.walk);
  A.rex = new Dog(L.walk); Object.assign(A.rex, { x: 410, y: FEET + 6, face: -1 });
  S.leash = 'post';
  sprite(() => {
    if (!S.leash || !A.rex.vis) { A.leash.setAttribute('d', ''); return; }
    const c = A.rex.collar();
    let hx = 360, hy = 600;
    if (S.leash !== 'post') { const h = S.leash; hx = h.x + h.face * 12; hy = h.y - 56 + h.crouch; }
    const sag = Math.max(6, 34 - Math.abs(c.x - hx) * 0.3);
    A.leash.setAttribute('d', `M${hx.toFixed(1)},${hy.toFixed(1)} Q${((hx + c.x) / 2).toFixed(1)},${(Math.max(hy, c.y) + sag).toFixed(1)} ${c.x.toFixed(1)},${c.y.toFixed(1)}`);
  });
  // hydrant (and its geyser)
  A.hydrant = prop(L.props, (g) => { el('rect', { x: -12, y: -40, width: 24, height: 40, rx: 4, fill: '#d9342b' }, g); el('rect', { x: -16, y: -44, width: 32, height: 8, rx: 3, fill: '#b52a22' }, g); el('circle', { cx: 0, cy: -48, r: 9, fill: '#d9342b' }, g); el('rect', { x: -20, y: -30, width: 40, height: 8, rx: 3, fill: '#b52a22' }, g); }, 470, FEET + 22);
  // street lamps
  A.lamps = [140, 560, 1150, 1560].map((x) => { el('rect', { x: x - 3, y: 440, width: 6, height: 240, fill: '#3a3a42' }, L.props); el('path', { d: `M${x},444 q0,-14 16,-14 h10`, stroke: '#3a3a42', 'stroke-width': 5, fill: 'none' }, L.props); el('rect', { x: x + 18, y: 428, width: 20, height: 8, rx: 2, fill: '#3a3a42' }, L.props); return el('ellipse', { cx: x + 28, cy: 446, rx: 30, ry: 14, fill: '#ffe9a8', opacity: 0 }, L.glow); });
  // traffic signal and its control box
  el('rect', { x: 836, y: 300, width: 8, height: 380, fill: '#3a3a42' }, L.props);
  el('rect', { x: 822, y: 300, width: 36, height: 92, rx: 6, fill: '#222' }, L.props);
  A.tl = ['#e2403a', '#f5b83d', '#3fbf5a'].map((c, i) => el('circle', { cx: 840, cy: 316 + i * 30, r: 11, fill: c, opacity: 0.25 }, L.props));
  A.tbox = el('rect', { x: 846, y: 560, width: 28, height: 40, rx: 3, fill: '#6b737d', stroke: '#444' }, L.props);
  // newspaper box
  A.news = prop(L.props, (g, t) => { el('rect', { x: -20, y: -62, width: 40, height: 62, rx: 4, fill: '#2f5fd0' }, g); el('rect', { x: -15, y: -54, width: 30, height: 22, fill: '#cfe3ff' }, g); t.papers = el('rect', { x: -12, y: -48, width: 24, height: 14, fill: '#f4f1e6' }, g); el('text', { x: 0, y: -18, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, fill: '#fff' }, g).textContent = 'MAPLE LEAF'; }, 905, FEET + 6);
  // postbox
  A.postbox = prop(L.props, (g, t) => { el('rect', { x: -18, y: -70, width: 36, height: 66, rx: 10, fill: '#2f5fd0' }, g); el('rect', { x: -14, y: -4, width: 6, height: 8, fill: '#1d3b8a' }, g); el('rect', { x: 8, y: -4, width: 6, height: 8, fill: '#1d3b8a' }, g); el('rect', { x: -10, y: -56, width: 20, height: 4, rx: 2, fill: '#111' }, g); t.gum = el('circle', { cx: 0, cy: -54, r: 5, fill: '#ff8ae0', opacity: 0 }, g); el('text', { x: 0, y: -30, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, fill: '#fff' }, g).textContent = 'MAIL'; }, 1165, FEET + 4);
  // bus stop shelter and timetable
  el('rect', { x: 1228, y: 520, width: 112, height: 8, fill: '#3a3a42' }, L.props);
  el('rect', { x: 1232, y: 528, width: 4, height: 148, fill: '#3a3a42' }, L.props); el('rect', { x: 1334, y: 528, width: 4, height: 148, fill: '#3a3a42' }, L.props);
  el('rect', { x: 1238, y: 530, width: 94, height: 100, fill: '#bfe6ff', opacity: 0.25 }, L.props);
  el('rect', { x: 1218, y: 560, width: 30, height: 40, rx: 3, fill: '#fff', stroke: '#3a3a42', 'stroke-width': 3 }, L.props);
  A.tt = el('text', { x: 1233, y: 585, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: '#2f5fd0' }, L.props); A.tt.textContent = '8:15';
  el('circle', { cx: 1233, cy: 512, r: 12, fill: '#2f5fd0' }, L.props); el('text', { x: 1233, y: 517, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 800, fill: '#fff' }, L.props).textContent = 'B';
  A.lena = person(L.walk, 'lena'); Object.assign(A.lena, { x: 1290, y: FEET, face: -1, armF: 30, elbowF: 60 });
  // balloon cart
  A.cart = prop(L.props, (g) => { el('rect', { x: -30, y: -40, width: 60, height: 30, rx: 4, fill: '#ff8ae0' }, g); el('circle', { cx: -18, cy: -6, r: 8, fill: '#333' }, g); el('circle', { cx: 18, cy: -6, r: 8, fill: '#333' }, g); el('rect', { x: -2, y: -110, width: 4, height: 72, fill: '#888' }, g); }, 1500, FEET + 8);
  A.balloons = new Thing(el('g', {}, L.props)); A.balloons.x = 1500; A.balloons.y = 560;
  for (let i = 0; i < 26; i++) { const x = rnd(-50, 50), y = rnd(-90, 0); el('path', { d: `M0,${36 - 560 + 560} L${x},${y}`, stroke: '#ccc', 'stroke-width': 0.8 }, A.balloons.g); el('ellipse', { cx: x, cy: y, rx: 11, ry: 13, fill: pick(['#e2403a', '#3f6fb5', '#f5b83d', '#3f8f4a', '#ff4f9a', '#8b5fb8']) }, A.balloons.g); }
  // you
  A.you = person(L.walk, 'you'); Object.assign(A.you, { x: 700, y: FEET + 2, face: 1 });
  // campaign car, parked under the window
  A.car = new Vehicle(L.park, 'car', { campaign: true }); Object.assign(A.car, { x: 1000, y: LANE.park, face: -1 });
  // flood water and the night tint
  A.water = new Thing(el('g', {}, L.water));
  el('rect', { x: -200, y: 0, width: 2000, height: 300, fill: '#4a9ad8', opacity: 0.55 }, A.water.g);
  el('path', { d: Array.from({ length: 40 }, (_, i) => `M${i * 50 - 200},2 q12,-6 25,0 t25,0`).join(' '), stroke: '#cfe8ff', 'stroke-width': 2, fill: 'none', opacity: 0.8 }, A.water.g);
  A.water.y = 905; S.water = 0;
  A.tint = el('rect', { x: -200, y: -200, width: 2000, height: 1300, fill: '#0b1030', opacity: 0, 'pointer-events': 'none' }, L.tint);
  A.glowWin = el('g', { opacity: 0 }, L.glow);
  for (const [x, y, w, h] of [...A.winC, ...A.winB, ...A.winA, ...A.winK]) if (Math.random() < 0.75) el('rect', { x: x + 3, y: y + 3, width: w - 6, height: h - 6, fill: '#ffd98a', opacity: 0.85 }, A.glowWin);
  el('rect', { x: 34, y: 474, width: 214, height: 134, fill: '#ffd98a', opacity: 0.35 }, A.glowWin);
  return A;
}

// ── time of day ──────────────────────────────────────────────────────
const SKY = [[420, '#8cc8ee', '#fde7c8'], [600, '#6fb8ec', '#d6eef8'], [960, '#6fb8ec', '#d6eef8'], [1080, '#6a8fd0', '#ffcf8a'], [1170, '#3b3f7a', '#ff8a5c'], [1230, '#141a3a', '#3b2f5a'], [1440, '#0a0f26', '#1d1b3a']];
const lerpKeys = (keys, t, i) => { for (let k = 1; k < keys.length; k++) if (t <= keys[k][0]) { const a = keys[k - 1], b = keys[k], u = (t - a[0]) / (b[0] - a[0]); return [mix(a[1], b[1], u), mix(a[2], b[2], u)]; } return [keys.at(-1)[1], keys.at(-1)[2]]; };
const ramp = (t, pts) => { for (let k = 1; k < pts.length; k++) if (t <= pts[k][0]) { const a = pts[k - 1], b = pts[k]; return a[1] + (b[1] - a[1]) * clamp((t - a[0]) / (b[0] - a[0]), 0, 1); } return pts.at(-1)[1]; };
export function setTime(b, min, instant = false) {
  const A = b.A, S = b.state;
  const st = S.sky || (S.sky = { t: min });
  const apply = () => {
    const t = st.t;
    const [top, bot] = lerpKeys(SKY, t);
    A.skyStops[0].setAttribute('stop-color', top); A.skyStops[1].setAttribute('stop-color', bot);
    const night = ramp(t, [[1080, 0], [1170, 0.3], [1230, 0.85], [1440, 1]]);
    const dark = S.blackout ? 0.78 : ramp(t, [[1080, 0], [1170, 0.15], [1230, 0.42], [1440, 0.52]]);
    A.tint.setAttribute('opacity', dark.toFixed(3));
    A.glowWin.setAttribute('opacity', S.blackout ? 0 : ramp(t, [[1140, 0], [1230, 1]]).toFixed(3));
    for (const l of A.lamps) l.setAttribute('opacity', S.blackout ? 0 : ramp(t, [[1160, 0], [1220, 0.9]]).toFixed(3));
    A.stars.setAttribute('opacity', (S.blackout ? 1 : night * 0.55).toFixed(3));
    const sunU = clamp((t - 420) / (1230 - 420), 0, 1);
    A.sun.x = 200 + sunU * 1300; A.sun.y = 300 - Math.sin(sunU * Math.PI) * 240 + (t > 1170 ? (t - 1170) * 3 : 0);
    A.sun.vis = t < 1240;
    A.moon.vis = t > 1200; A.moon.x = 1300 - (t - 1200) * 1.5; A.moon.y = 140;
    for (const c of A.clouds) c.op = 1 - night * 0.7;
    ambience(t >= 1200 ? 'night' : 'day');
  };
  if (instant) { st.t = min; apply(); return; }
  if (!S.skyTick) S.skyTick = onTick(() => { apply(); return true; });
  return tween(st, { t: min }, 0.8);
}

// ── ambient life ─────────────────────────────────────────────────────
export function ambient(b) {
  const A = b.A, S = b.state;
  onTick((dt) => { for (const c of A.clouds) { c.x += dt * 8 * c.s; if (c.x > 1750) c.x = -150; } return true; });
  // sipping coffee, wiping the counter
  const sipper = (p, period, off) => onTick(() => {
    if (!p.vis || p.busy || p.g.parentNode !== W.L.cafeIn) return true;
    const ph = ((W.T + off) % period) / period;
    const up = ph > 0.75 ? Math.sin(((ph - 0.75) / 0.25) * Math.PI) : 0;
    p.armF = 45 + up * 70; p.elbowF = 80 + up * 50; p.head = -up * 8; return true;
  });
  sipper(A.gus, 6, 0); sipper(A.sal, 7.5, 3);
  onTick(() => { const p = A.priya; if (!p.busy && p.g.parentNode === W.L.cafeIn) { p.armF = 50 + Math.sin(W.T * 3) * 18; p.elbowF = 40; } return true; });
  every(0.5, () => { for (const p of [A.gus, A.sal]) if (p.vis && !p.busy && p.g.parentNode === W.L.cafeIn && Math.random() < 0.4) burst('steam', p.x + p.face * 22, 560, { n: 1, vx: [-6, 6], vy: [-20, -14], g: -6, life: 1.5, sway: 6, layer: 'cafeIn' }); });
  // the cat dozes; pigeons peck and coo; Lena fidgets; Marco squeegees; Rex idles
  every(1.4, () => { if (A.cat.asleep && A.cat.vis) burst('z', A.cat.x - 6, A.cat.y - 34, { n: 1, vx: [-12, -6], vy: [-24, -18], g: -4, life: 2.1, sway: 8 }); });
  every(5, () => { const p = pick(A.pigeons); if (p.vis && !p.flying) { tween(p, { peck: 50 }, 0.1).then(() => tween(p, { peck: 0 }, 0.15)); } });
  onTick(() => { const l = A.lena; if (!l.busy && l.vis && S.lenaWaiting !== false) { const k = Math.max(0, Math.sin(W.T * 0.5) - 0.8) * 5; l.armB = k * 18; l.head = -k * 3; } return true; });
  onTick(() => { const m = A.marco; if (S.marcoUp && !m.busy) { m.armF = 120 + Math.sin(W.T * 4) * 25; m.elbowF = 30; m.x = A.plat.x + Math.sin(W.T * 0.4) * 30; } return true; });
  onTick(() => { const r = A.rex; if (S.leash === 'post' && !r.busy) r.head = Math.max(0, Math.sin(W.T * 0.7) - 0.6) * 60; return true; });
  // traffic lights
  onTick(() => {
    const m = S.lights || 'cycle';
    let on;
    if (m === 'dead') on = [0.12, 0.12, 0.12];
    else if (m === 'blink') on = [Math.floor(W.T * 2.5) % 2 ? 1 : 0.15, 0.15, 0.15];
    else { const c = (W.T % 12); on = c < 6 ? [0.2, 0.2, 1] : c < 8 ? [0.2, 1, 0.2] : [1, 0.2, 0.2]; }
    A.tl.forEach((l, i) => l.setAttribute('opacity', on[i]));
    return true;
  });
  // festival lights twinkle
  onTick(() => { if (S.festival && !S.blackout) A.bulbs.forEach((l, i) => l.setAttribute('opacity', (0.65 + Math.sin(W.T * 3 + i) * 0.35).toFixed(2))); else if (S._bulbs !== false) { A.bulbs.forEach((l) => l.setAttribute('opacity', 0)); } S._bulbs = !!S.festival; return true; });
  // flood water level and the geyser
  onTick(() => { A.water.y = 905 - S.water * 255 + Math.sin(W.T * 2) * 2 * S.water; A.water.vis = S.water > 0.01; return true; });
  every(0.04, () => { if (S.gushing) burst('water', 470, 622, { n: 2, vx: [-60, 60], vy: [-720, -560], g: 900, life: 1.5, rest: FEET + 20 }); });
  // planning-mode extras: traffic and a passer-by
  let nextCar = 4;
  onTick((dt) => {
    if (b.mode !== 'idle') return true;
    nextCar -= dt;
    if (nextCar > 0) return true;
    nextCar = rnd(9, 14);
    const c = new Vehicle(W.L.laneB, 'car', { color: pick(['#e2403a', '#3f6fb5', '#f5b83d', '#3f8f4a', '#8b5fb8']) });
    c.y = LANE.b; c.face = -1; c.x = -260;
    sfx('engine', { pan: -0.6, d: 2.5 });
    tween(c, { x: 1900 }, 6, 'lin').then(() => kill(c));
    return true;
  });
}

/** Show chosen nudges in the scene before the day plays (the cut banner). */
export function preview(b, nudges) {
  const A = b.A, cut = nudges.includes('banner.cut');
  A.banner.rot = cut ? -90 : 0;
  A.bannerTie.style.display = cut ? 'none' : '';
}
