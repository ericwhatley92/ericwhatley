// frames.js: the cards' frames, which grow up with the world. UI only.
// Each card (HUD, lab, panels) gets one decorative layer on its edge: an SVG drawn in a band from 6 px
// outside the border to 8 px inside it, where the card's padding (at least 10 px) keeps text away, plus
// the rounded corners, which are always empty. It never takes clicks. A new stage's frame fades in over
// the old one (2.5 s), and a reset flashes the frames. Stages: ui/world.js; plan: docs/recursion/RECURSION-LOOK-PLAN.md.
import { stageIndex } from './world.js';

export const OUT = 6, IN = 8;   // the band, in px outside and inside the card's border edge
const CARDS = [['.hud', 'tlr'], ['.core', 'lrb'], ['.side', 'tlrb']];   // which edges each card shows
const hash = (i, k) => { const x = Math.sin(i * 91.7 + k * 47.3) * 43758.5453; return x - Math.floor(x); };

// a hand-drawn line from a to b: slightly wobbly, overshooting its ends a little
function sketch(x1, y1, x2, y2, seed) {
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 60)), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len, over = 3 + hash(seed, 9) * 4;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, j = i === 0 || i === n ? 0 : (hash(seed, i) - 0.5) * 1.6;
    pts.push([x1 + dx * f + nx * j - (i === 0 ? dx / len * over : 0) + (i === n ? dx / len * over : 0), y1 + dy * f + ny * j - (i === 0 ? dy / len * over : 0) + (i === n ? dy / len * over : 0)]);
  }
  return `M${pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L')}`;
}
// the card's edges in frame coordinates (the frame starts OUT px outside the card)
function edges(w, h, which) {
  const L = OUT, T = OUT, R = OUT + w, B = OUT + h, e = [];
  if (which.includes('t')) e.push(['t', L, T, R, T]);
  if (which.includes('r')) e.push(['r', R, T, R, B]);
  if (which.includes('b')) e.push(['b', R, B, L, B]);
  if (which.includes('l')) e.push(['l', L, B, L, T]);
  return e;
}
function corners(w, h, which) {
  const c = [];
  if (which.includes('t') && which.includes('l')) c.push([OUT, OUT, -1, -1]);
  if (which.includes('t') && which.includes('r')) c.push([OUT + w, OUT, 1, -1]);
  if (which.includes('b') && which.includes('r')) c.push([OUT + w, OUT + h, 1, 1]);
  if (which.includes('b') && which.includes('l')) c.push([OUT, OUT + h, -1, 1]);
  return c;
}
// a strip of masking tape across a corner, its ends torn
function tape(cx, cy, sx, sy, i) {
  const ang = (sx * sy > 0 ? 45 : -45) + (hash(i, 2) - 0.5) * 12, L = 24 + hash(i, 3) * 6, H = 10;
  const torn = (x, dir) => [0, 1, 2, 3, 4].map((k) => `${(x + dir * (k % 2 ? 1.6 : 0)).toFixed(1)} ${(-H / 2 + (H * k) / 4).toFixed(1)}`);
  const left = torn(-L / 2, -1), right = torn(L / 2, 1).reverse();
  const ox = cx, oy = cy;   // centred on the corner: half on the card, in its empty rounded corner
  return `<g transform="translate(${ox.toFixed(1)} ${oy.toFixed(1)}) rotate(${ang.toFixed(1)})"><path class="tape" d="M${left.join(' L')} L${right.join(' L')} Z"/></g>`;
}

// pieces to build frames from. o: px outward from the edge (negative: inward, at most IN)
const outward = (k, o) => ({ t: [0, -o], b: [0, o], l: [-o, 0], r: [o, 0] }[k]);
const f1 = (v) => v.toFixed(1);
const lines = (cls, w, h, which, o, only = 'tlrb') => edges(w, h, which).filter(([k]) => only.includes(k)).map(([k, x1, y1, x2, y2]) => { const [dx, dy] = outward(k, o); return `<line class="${cls}" x1="${f1(x1 + dx)}" y1="${f1(y1 + dy)}" x2="${f1(x2 + dx)}" y2="${f1(y2 + dy)}"/>`; }).join('');
// marks spaced along each edge, kept 24 px from the corners: fn(x, y, edge, i) → svg
const marks = (w, h, which, step, fn, skip = 24) => edges(w, h, which).flatMap(([k, x1, y1, x2, y2]) => {
  const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(0, Math.floor((L - 2 * skip) / step)), out = [];
  for (let i = 0; i <= n; i++) { const f = (skip + (L - 2 * skip) * (n ? i / n : 0.5)) / L; out.push(fn(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, k, i)); }
  return out;
}).join('');
const pencil = (w, h, which) => edges(w, h, which).map(([k, ...p], i) => { const [dx, dy] = outward(k, 3); return `<path class="pencil" d="${sketch(p[0] + dx, p[1] + dy, p[2] + dx, p[3] + dy, i + w)}"/>`; }).join('');
const ties = (w, h, which) => marks(w, h, which, 130, (x, y, k) => (k === 't' || k === 'b' ? `<rect class="tie" x="${f1(x - 1.5)}" y="${f1(y - 5)}" width="3" height="10" rx="1"/>` : `<rect class="tie" x="${f1(x - 5)}" y="${f1(y - 1.5)}" width="10" height="3" rx="1"/>`));
const led = (w, h, which) => (which.includes('t') ? `<circle class="led" cx="${f1(OUT + w - 30)}" cy="${OUT - 3}" r="2.4"/>` : which.includes('b') ? `<circle class="led" cx="${f1(OUT + w - 30)}" cy="${f1(OUT + h + 3)}" r="2.4"/>` : '');
const screws = (w, h, which) => marks(w, h, which, 46, (x, y, k) => { const [dx, dy] = outward(k, 3); return `<circle class="screw" cx="${f1(x + dx)}" cy="${f1(y + dy)}" r="1.9"/>`; });
const rails = (w, h, which) => lines('rail', w, h, which, 1) + lines('rail', w, h, which, 5, 'lr');
const chips = (w, h, which) => corners(w, h, which).map(([x, y]) => `<rect class="chipc" x="${f1(x - 4)}" y="${f1(y - 4)}" width="8" height="8" rx="1.5"/>`).join('');
const hazard = (w, h, which) => '<defs><pattern id="fr-hz" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="8" class="hz-a"/><rect x="4" width="4" height="8" class="hz-b"/></pattern></defs>'
  + corners(w, h, which).map(([cx, cy, sx, sy]) => `<rect fill="url(#fr-hz)" x="${f1(sx < 0 ? cx : cx - 34)}" y="${f1(sy < 0 ? cy - 5 : cy)}" width="34" height="5"/><rect fill="url(#fr-hz)" x="${f1(sx < 0 ? cx - 5 : cx)}" y="${f1(sy < 0 ? cy : cy - 34)}" width="5" height="34"/>`).join('');
const rivets = (w, h, which) => marks(w, h, which, 60, (x, y, k) => { const [dx, dy] = outward(k, 3); return `<circle class="rivet" cx="${f1(x + dx)}" cy="${f1(y + dy)}" r="1.5"/>`; }, 44);
const brackets = (w, h, which, cls, o = 5, L = 14) => corners(w, h, which).map(([cx, cy, sx, sy]) => { const x = cx + sx * o, y = cy + sy * o; return `<path class="${cls}" d="M${f1(x - sx * L)} ${f1(y)} L${f1(x)} ${f1(y)} L${f1(x)} ${f1(y - sy * L)}"/>`; }).join('');
const solar = (w, h, which) => corners(w, h, which).map(([cx, cy]) => `<g class="solar"><rect x="${f1(cx - 6)}" y="${f1(cy - 6)}" width="12" height="12"/><path d="M${f1(cx)} ${f1(cy - 6)} V${f1(cy + 6)} M${f1(cx - 6)} ${f1(cy)} H${f1(cx + 6)}"/></g>`).join('');
const sparkles = (w, h, which) => corners(w, h, which).map(([cx, cy, sx, sy]) => { const x = cx + sx * 5, y = cy + sy * 5, s = 5; return `<path class="sparkle" d="M${f1(x)} ${f1(y - s)} Q${f1(x)} ${f1(y)} ${f1(x + s)} ${f1(y)} Q${f1(x)} ${f1(y)} ${f1(x)} ${f1(y + s)} Q${f1(x)} ${f1(y)} ${f1(x - s)} ${f1(y)} Q${f1(x)} ${f1(y)} ${f1(x)} ${f1(y - s)} Z"/>`; }).join('');
const lens = (w, h, which) => corners(w, h, which).map(([cx, cy, sx, sy]) => [5, 9, 13].map((r) => `<path class="lens" d="M${f1(cx + sx * r)} ${f1(cy)} A${r} ${r} 0 0 ${sx * sy > 0 ? 1 : 0} ${f1(cx)} ${f1(cy + sy * r)}"/>`).join('')).join('');
const stardots = (w, h, which) => marks(w, h, which, 38, (x, y, k, i) => { const [dx, dy] = outward(k, 2 + hash(i, x) * 4); return `<circle class="stardot" cx="${f1(x + dx + (hash(i, y) - 0.5) * 20)}" cy="${f1(y + dy)}" r="${f1(0.6 + hash(i, 3) * 0.9)}"/>`; }, 16);

// the frame styles, by the stage they start at; each age's replaces the last
export const FRAMES = [
  { from: 'I.a', name: 'pencil', svg: pencil },                                                          // Grandma's spare room: a sketch
  { from: 'I.b', name: 'tape', svg: (w, h, x) => pencil(w, h, x) + corners(w, h, x).map(([cx, cy, sx, sy], i) => tape(cx, cy, sx, sy, i + h)).join('') },
  { from: 'I.c', name: 'ties', svg: (w, h, x) => pencil(w, h, x) + ties(w, h, x) + led(w, h, x) },          // the hobby rig: cable ties, a status light
  { from: 'I.d', name: 'rails', svg: (w, h, x) => rails(w, h, x) + screws(w, h, x) + led(w, h, x) },        // the first data center: rack rails
  { from: 'II.a', name: 'glow', svg: (w, h, x) => rails(w, h, x) + lines('glow', w, h, x, 1) + led(w, h, x) },
  { from: 'II.b', name: 'bus', svg: (w, h, x) => lines('bus', w, h, x, 2) + chips(w, h, x) + led(w, h, x) },   // data buses between agents
  { from: 'II.c', name: 'hazard', svg: (w, h, x) => lines('rail', w, h, x, 1) + hazard(w, h, x) + rivets(w, h, x) },   // the robot factories
  { from: 'III.a', name: 'clean', svg: (w, h, x) => lines('clean', w, h, x, 1) + lines('clean', w, h, x, 4) + chips(w, h, x) },   // self-designed: nothing wasted
  { from: 'III.b', name: 'guard', svg: (w, h, x) => lines('guard', w, h, x, 2) + brackets(w, h, x, 'guard') },   // guard rails: oversight
  { from: 'IV.a', name: 'orbit', svg: (w, h, x) => lines('clean', w, h, x, 1) + lines('orbit', w, h, x, 4) },
  { from: 'IV.b', name: 'solar', svg: (w, h, x) => lines('clean', w, h, x, 1) + solar(w, h, x) },
  { from: 'IV.c', name: 'ring', svg: (w, h, x) => lines('clean', w, h, x, 1) + lines('orbit', w, h, x, 4) + solar(w, h, x) },   // the Orbital Ring turns
  { from: 'V.a', name: 'lag', svg: (w, h, x) => lines('clean', w, h, x, 1) + lines('echo', w, h, x, 5) + solar(w, h, x) },   // light-lag: an echo of the edge
  { from: 'VI.a', name: 'glare', svg: (w, h, x) => lines('glare', w, h, x, 1) + sparkles(w, h, x) },       // sunlight on every edge
  { from: 'VII.a', name: 'void', svg: (w, h, x) => lines('clean', w, h, x, 1) + stardots(w, h, x) },
  { from: 'VII.b', name: 'lens', svg: (w, h, x) => lines('clean', w, h, x, 1) + stardots(w, h, x) + lens(w, h, x) },   // light bending round the corners
];
export const frameFor = (stage) => { let f = FRAMES[0]; for (const x of FRAMES) if (stage >= stageIndex(x.from)) f = x; return f; };
export const frameSvg = (f, w, h, which) => `<svg class="fr-svg" width="${w + OUT * 2}" height="${h + OUT * 2}" viewBox="0 0 ${w + OUT * 2} ${h + OUT * 2}">${f.svg(w, h, which)}</svg>`;

const state = new Map();   // card → { which, f, w, h, el }
export function updateFrames(w) {
  const f = frameFor(w.stage);
  document.body.classList.toggle('w-misaligned', w.mood === 'misaligned');
  tickerLook(w);
  for (const [sel, which] of CARDS) {
    const card = document.querySelector(sel);
    if (!card) continue;
    let st = state.get(card);
    if (!st) {
      const el = document.createElement('i'); el.className = 'frame'; el.setAttribute('aria-hidden', 'true'); card.prepend(el);
      st = { which, f: null, w: 0, h: 0, el };
      state.set(card, st);
      new ResizeObserver(() => draw(card, st, st.f, false)).observe(card);
    }
    if (st.f !== f) draw(card, st, f, st.f != null);
  }
}
function draw(card, st, f, fade) {
  if (!f) return;
  const w = card.offsetWidth, h = card.offsetHeight;
  if (!fade && st.f === f && w === st.w && h === st.h) return;
  const layer = document.createElement('span'); layer.className = 'fr'; layer.dataset.frame = f.name; layer.innerHTML = frameSvg(f, w, h, st.which);
  if (fade) {
    layer.classList.add('in'); st.el.append(layer);
    requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.remove('in')));
    const old = [...st.el.children].filter((c) => c !== layer);
    old.forEach((c) => c.classList.add('out'));
    setTimeout(() => old.forEach((c) => c.remove()), 2600);
  } else st.el.replaceChildren(layer);
  Object.assign(st, { f, w, h });
}
// a reset passes through the frames
export function flashFrames() {
  for (const { el } of state.values()) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
}

// the news ticker's chrome grows up too (only its label and bottom edge; the headline keeps its look):
// a paper strip, an LED marquee, a holographic band, a laser link, starlight
const TICKER = [['I.a', 'paper'], ['I.d', 'led'], ['IV.a', 'holo'], ['V.a', 'laser'], ['VI.a', 'star']];
let tk = '';
function tickerLook(w) {
  let k = TICKER[0][1]; for (const [from, name] of TICKER) if (w.stage >= stageIndex(from)) k = name;
  if (k === tk) return;
  const el = document.getElementById('ticker'); if (!el) return;
  el.classList.remove(...TICKER.map(([, n]) => `tk-${n}`)); el.classList.add(`tk-${k}`); tk = k;
}
