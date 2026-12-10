// frames.js: the cards' frames, which grow up with the world. UI only.
// Each card (HUD, lab, panels) gets one decorative layer on its edge: an SVG drawn in a band from 6 px
// outside the border to 8 px inside it, where the card's padding (at least 10 px) keeps text away, plus
// the rounded corners, which are always empty. It never takes clicks. A new stage's frame fades in over
// the old one (2.5 s), and a reset flashes the frames. Stages: ui/world.js; plan: docs/RECURSION-LOOK-PLAN.md.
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

// the frame styles, by the stage they start at
export const FRAMES = [
  { from: 'I.a', name: 'pencil', svg: (w, h, which) => edges(w, h, which).map(([k, ...p], i) => `<path class="pencil" d="${sketch(p[0] + (k === 'l' ? -3 : k === 'r' ? 3 : 0), p[1] + (k === 't' ? -3 : k === 'b' ? 3 : 0), p[2] + (k === 'l' ? -3 : k === 'r' ? 3 : 0), p[3] + (k === 't' ? -3 : k === 'b' ? 3 : 0), i + w)}"/>`).join('') },
  { from: 'I.b', name: 'tape', svg: (w, h, which) => FRAMES[0].svg(w, h, which) + corners(w, h, which).map(([x, y, sx, sy], i) => tape(x, y, sx, sy, i + h)).join('') },
];
export const frameFor = (stage) => { let f = FRAMES[0]; for (const x of FRAMES) if (stage >= stageIndex(x.from)) f = x; return f; };
export const frameSvg = (f, w, h, which) => `<svg class="fr-svg" width="${w + OUT * 2}" height="${h + OUT * 2}" viewBox="0 0 ${w + OUT * 2} ${h + OUT * 2}">${f.svg(w, h, which)}</svg>`;

const state = new Map();   // card → { which, f, w, h, el }
export function updateFrames(w) {
  const f = frameFor(w.stage);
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
