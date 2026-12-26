// world/fx.js: speech bubbles (with voices), rings, particle bursts, reactions, cutaway insets and stamps.
import { W, el, rnd, pick, tween, wait, Thing, kill, particle, sprite, clamp } from './core.js';
import { sfx, voice, panOf } from './audio.js';

const ICON = (k) => `/assets/butterfly/icons/${k}.svg`;

/** A speech bubble above a target (a Thing with top(), or {x,y}). Returns a promise for when it's gone. */
export function say(target, text, o = {}) {
  const size = o.size || 22, w = Math.max(44, text.length * size * 0.55 + 26), h = size + 16;
  const fill = o.yell ? '#fff3a8' : o.think ? '#eef' : '#fff';
  const g = el('g', {}, W.L.fx);
  el('rect', { x: -w / 2, y: -h - 12, width: w, height: h, rx: o.think ? h / 2 : 12, fill, stroke: '#1f1a17', 'stroke-width': 3 }, g);
  if (o.think) { el('circle', { cx: -4, cy: -6, r: 5, fill, stroke: '#1f1a17', 'stroke-width': 2.5 }, g); el('circle', { cx: -9, cy: 4, r: 3, fill, stroke: '#1f1a17', 'stroke-width': 2 }, g); }
  else { el('path', { d: 'M-9,-13.5 L0,0 L9,-13.5', fill, stroke: '#1f1a17', 'stroke-width': 3, 'stroke-linejoin': 'round' }, g); el('rect', { x: -7.5, y: -15.5, width: 15, height: 4, fill }, g); }
  const t = el('text', { x: 0, y: -12 - h / 2 + size * 0.36, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700, fill: '#1f1a17' }, g);
  t.textContent = text;
  const b = new Thing(g);
  b.s = 0;
  const dx = o.dx || 0, dy = o.dy || 0;
  b.render = function () {
    const p = target.top ? target.top() : target;
    this.x = clamp(p.x + dx, w / 2 + 6, W.w - w / 2 - 6); this.y = Math.max(h + 18, p.y + dy);
    this.base();
  };
  const x = (target.top ? target.top() : target).x;
  let talk = 0;
  if (o.voice !== false && target.o && target.o.voice) talk = voice(text, target.o.voice, x);
  else if (o.voice) talk = voice(text, o.voice, x, o.voiceType);
  if (target.talking !== undefined) target.talking = Math.max(0.3, talk * W.speed);
  const dur = o.dur ?? Math.min(2.6, 0.9 + text.length * 0.045);
  return (async () => {
    await tween(b, { s: o.scale || 1 }, 0.2, 'back');
    await wait(dur);
    await tween(b, { op: 0 }, 0.18);
    kill(b);
  })();
}
export const yell = (t, text, o = {}) => say(t, text, { yell: true, ...o });

/** An expanding ring (sound, alarm, shockwave). */
export function ring(x, y, o = {}) {
  const c = el('circle', { cx: x, cy: y, r: 1, fill: 'none', stroke: o.color || '#fff', 'stroke-width': o.width || 5 }, W.L.fx);
  const st = { r: o.r0 || 10, op: o.op || 0.9 };
  const t = sprite(() => { c.setAttribute('r', st.r.toFixed(1)); c.style.opacity = st.op; }, c);
  tween(st, { r: o.r1 || 90 }, o.dur || 0.7, o.ease || 'out');
  return tween(st, { op: 0 }, o.dur || 0.7, 'in').then(() => kill(t));
}

/** A floating reaction over someone: '!', '?', '♥', '♪', 'z', '!?', '$', or an icon name with icon:true. */
export function emote(target, what, o = {}) {
  const g = el('g', {}, W.L.fx);
  if (o.icon) el('image', { href: ICON(what), x: -20, y: -20, width: 40, height: 40 }, g);
  else {
    const color = { '♥': '#ff4f7a', '!': '#ffde3b', '?': '#8fd3ff', '!?': '#ffde3b', '$': '#7cc47c', '♪': '#fff', 'z': '#fff', '💢': '#ff4a3a' }[what] || '#fff';
    if (what === '💢') el('path', { d: 'M-10,-4 L-3,-4 L-3,-11 M10,-4 L3,-4 L3,-11 M-10,4 L-3,4 L-3,11 M10,4 L3,4 L3,11', stroke: color, 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' }, g);
    else { const t = el('text', { x: 0, y: 12, 'text-anchor': 'middle', 'font-size': o.size || 36, 'font-weight': 800, fill: color, stroke: '#1f1a17', 'stroke-width': 2, 'paint-order': 'stroke' }, g); t.textContent = what; }
  }
  const b = new Thing(g); b.s = 0;
  let k = 0;
  b.render = function () { const p = target.top ? target.top() : target; this.x = p.x + (o.dx || 0); this.y = p.y - 10 - k * 18 + (o.dy || 0); this.base(); };
  const st = { get k() { return k; }, set k(v) { k = v; } };
  if (what === '♥') sfx('heart', { pan: panOf(b.x || 800) });
  return (async () => {
    tween(st, { k: 1 }, o.dur || 1.2, 'out');
    await tween(b, { s: 1 }, 0.2, 'back');
    await wait((o.dur || 1.2) - 0.4);
    await tween(b, { op: 0 }, 0.2);
    kill(b);
  })();
}

// ── particles ────────────────────────────────────────────────────────
const SHAPES = {
  soil: () => ['circle', { r: rnd(2, 5), fill: pick(['#5a3a24', '#6e4a2e']) }],
  shard: () => ['path', { d: `M0,0 L${rnd(6, 12)},${rnd(-3, 3)} L${rnd(2, 8)},${rnd(6, 10)} Z`, fill: pick(['#c8643b', '#d9774a']) }],
  petal: () => ['ellipse', { rx: 4, ry: 2.5, fill: pick(['#e2403a', '#e2403a', '#3f8f4a']) }],
  glass: () => ['path', { d: 'M0,0 L5,-2 L3,4 Z', fill: '#e8f6ff' }],
  water: () => ['circle', { r: rnd(2.5, 5), fill: pick(['#7cc4ef', '#a8dcf7', '#5aa8e0']) }],
  suds: () => ['circle', { r: rnd(3, 7), fill: '#fff', stroke: '#cde', 'stroke-width': 1 }],
  money: () => ['g', { _money: 1 }],
  mail: () => ['g', { _mail: 1 }],
  paper: () => ['rect', { x: -7, y: -9, width: 14, height: 18, fill: '#f4f1e6', stroke: '#aaa' }],
  feather: () => ['ellipse', { rx: 6, ry: 2, fill: '#c4c8d2' }],
  spark: () => ['path', { d: 'M0,-6 L1.5,-1.5 L6,0 L1.5,1.5 L0,6 L-1.5,1.5 L-6,0 L-1.5,-1.5 Z', fill: pick(['#ffde3b', '#fff', '#ffb03b']) }],
  confetti: () => ['rect', { x: -3, y: -2, width: 6, height: 4, fill: pick(['#e2403a', '#2f5fd0', '#f5b83d', '#3f8f4a', '#ff4f9a']) }],
  coffee: () => ['circle', { r: rnd(2, 4), fill: '#7a4a2a' }],
  frosting: () => ['circle', { r: rnd(3, 6), fill: pick(['#fff', '#ffd1dc', '#f5e6c8']) }],
  crumb: () => ['circle', { r: rnd(1.5, 3), fill: '#d9a066' }],
  salt: () => ['rect', { x: -1.5, y: -1.5, width: 3, height: 3, fill: '#fff' }],
  smoke: () => ['circle', { r: rnd(8, 16), fill: pick(['#888', '#999', '#aaa']), opacity: 0.6 }],
  heart: () => ['text', { _t: '♥', 'font-size': 22, fill: '#ff4f7a', 'text-anchor': 'middle' }],
  note: () => ['text', { _t: '♪', 'font-size': 22, fill: '#fff', 'text-anchor': 'middle' }],
  z: () => ['text', { _t: 'z', 'font-size': 16, 'font-weight': 700, fill: '#fff' }],
  steam: () => ['circle', { r: 4, fill: '#fff', opacity: 0.6 }],
  poo: () => ['path', { d: 'M0,-4 q4,-4 6,1 q2,5 -3,6 q-6,1 -3,-7 Z', fill: '#f4f4ee', stroke: '#bbb' }],
};
function node(kind, layer) {
  const [tag, a] = SHAPES[kind]();
  const n = el(tag, {}, W.L[layer || 'fx']);
  for (const k in a) if (k[0] !== '_') n.setAttribute(k, a[k]);
  if (a._t) n.textContent = a._t;
  if (a._money) { el('rect', { x: -9, y: -5, width: 18, height: 10, rx: 1, fill: '#7cc47c', stroke: '#3a7a3a' }, n); el('circle', { cx: 0, cy: 0, r: 3, fill: '#3a7a3a' }, n); }
  if (a._mail) { el('rect', { x: -9, y: -6, width: 18, height: 12, fill: '#fff', stroke: '#999' }, n); el('path', { d: 'M-9,-6 L0,1 L9,-6', stroke: '#999', fill: 'none' }, n); }
  return n;
}
/**
 * Throw n particles of a kind from (x, y). o: { n, vx:[a,b], vy:[a,b], g, life, rest (y or fn), drag, sway, spin, layer, s }
 */
export function burst(kind, x, y, o = {}) {
  const n = o.n ?? 10;
  const [vx0, vx1] = o.vx || [-200, 200], [vy0, vy1] = o.vy || [-300, -80];
  for (let i = 0; i < n; i++) {
    particle(node(kind, o.layer), {
      x: x + rnd(-(o.spread || 0), o.spread || 0), y: y + rnd(-(o.spreadY || 0), o.spreadY || 0),
      vx: rnd(vx0, vx1), vy: rnd(vy0, vy1), g: o.g ?? 900, life: o.life ?? 1.2, drag: o.drag || 0,
      sway: o.sway || 0, ph: rnd(0, 6), vr: o.spin ? rnd(-o.spin, o.spin) : 0, rest: typeof o.rest === 'number' ? o.rest : null,
      restFn: typeof o.rest === 'function' ? o.rest : null, s: o.s || 1,
    });
  }
}
/** Rain particles down across a span: drop('money', 100, 1500, -20, {n:60, rest: 700}). */
export function drop(kind, x0, x1, y, o = {}) {
  const n = o.n ?? 30;
  for (let i = 0; i < n; i++) {
    particle(node(kind, o.layer), { x: rnd(x0, x1), y: y - rnd(0, o.height || 300), vx: rnd(-20, 20), vy: rnd(10, 60), g: o.g ?? 80, drag: 0.4,
      sway: o.sway ?? 40, ph: rnd(0, 6), vr: rnd(-120, 120), life: o.life ?? Infinity, rest: o.rest ?? null, restFn: o.restFn || null, s: o.s || 1 });
  }
}

/** White flash over everything. */
export function flash(op = 0.85) {
  const st = { o: op };
  const r = el('rect', { x: 0, y: 0, width: W.w, height: W.h, fill: '#fff', 'pointer-events': 'none' }, W.L.screen);
  const t = sprite(() => r.style.opacity = st.o, r);
  tween(st, { o: 0 }, 0.3, 'out').then(() => kill(t));
}
/** Big comic text that pops and fades: SMASH!, BANG! */
export function pow(text, x, y, o = {}) {
  const n = el('text', { 'font-size': o.size || 54, 'font-weight': 800, fill: o.color || '#ffde3b', stroke: '#1f1a17', 'stroke-width': 3, 'paint-order': 'stroke', 'text-anchor': 'middle' }, W.L.fx);
  n.textContent = text;
  particle(n, { x, y, vx: 0, vy: -50, g: 0, life: o.life || 0.9, vr: 0, rot: rnd(-8, 8) });
}

// ── screen overlays: cutaway insets and ending stamps ────────────────
/** An inset panel in the corner for things that happen off the street. */
export async function cutaway(title, icons = [], o = {}) {
  sfx(o.tv ? 'tvjingle' : 'cut');
  const g = el('g', {}, W.L.screen);
  const w = 520, h = 250, x = o.right ? W.w - w - 24 : 24, y = 24;
  const panel = new Thing(g); panel.x = x + w / 2; panel.y = y + h / 2; panel.s = 0.6; panel.op = 0;
  const inner = el('g', { transform: `translate(${-w / 2} ${-h / 2})` }, g);
  if (o.tv) {
    el('rect', { x: -14, y: -14, width: w + 28, height: h + 28, rx: 22, fill: '#2a2a33', stroke: '#111', 'stroke-width': 4 }, inner);
    el('rect', { x: 0, y: 0, width: w, height: h, rx: 10, fill: '#1e3c66' }, inner);
    el('rect', { x: 0, y: h - 46, width: w, height: 46, fill: '#e2403a' }, inner);
    const ch = el('text', { x: 14, y: h - 15, 'font-size': 22, 'font-weight': 800, fill: '#fff' }, inner); ch.textContent = 'CHANNEL 6 · ' + title;
  } else {
    el('rect', { x: 0, y: 0, width: w, height: h, rx: 18, fill: o.night ? '#1c2340' : '#fff8ea', stroke: '#1f1a17', 'stroke-width': 4 }, inner);
    el('rect', { x: 0, y: 0, width: w, height: 46, rx: 18, fill: '#1f1a17' }, inner);
    el('rect', { x: 0, y: 28, width: w, height: 18, fill: '#1f1a17' }, inner);
    const tt = el('text', { x: 18, y: 31, 'font-size': 21, 'font-weight': 700, fill: '#fff8ea' }, inner); tt.textContent = title;
  }
  const top = o.tv ? 30 : 64, size = 104, gap = 20;
  const total = icons.length * size + (icons.length - 1) * gap;
  const imgs = icons.map((k, i) => {
    const im = new Thing(el('g', {}, inner));
    el('image', { href: ICON(k), x: -size / 2, y: -size / 2, width: size, height: size }, im.g);
    im.x = (w - total) / 2 + i * (size + gap) + size / 2; im.y = top + size / 2 + 10; im.s = 0;
    return im;
  });
  await tween(panel, { s: 1, op: 1 }, 0.25, 'back');
  for (const im of imgs) { tween(im, { s: 1 }, 0.25, 'back'); await wait(0.18); }
  const hop = imgs.map((im, i) => (async () => { for (let k = 0; k < 2; k++) { await tween(im, { y: im.y - 14 }, 0.18, 'out'); await tween(im, { y: im.y + 14 }, 0.18, 'in'); await wait(0.1 * i); } })());
  await Promise.all(hop);
  await wait(o.hold ?? 0.6);
  await tween(panel, { s: 0.85, op: 0 }, 0.2);
  kill(panel); imgs.forEach(kill);
}
/** "★ Ending" stamp in the middle of the screen. */
export async function stamp(title, sub, color = '#ff8a3d') {
  sfx('stamp');
  const g = el('g', {}, W.L.screen);
  const s = new Thing(g); s.x = W.w / 2; s.y = W.h * 0.42; s.s = 2.4; s.op = 0; s.rot = -8;
  const w = Math.max(460, title.length * 26 + 80);
  el('rect', { x: -w / 2, y: -70, width: w, height: 140, rx: 14, fill: '#1d1b2ef0', stroke: color, 'stroke-width': 8 }, g);
  const a = el('text', { x: 0, y: -22, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 700, fill: color, 'letter-spacing': 3 }, g); a.textContent = `★ ${sub.toUpperCase()}`;
  const b = el('text', { x: 0, y: 30, 'text-anchor': 'middle', 'font-size': 44, 'font-weight': 800, fill: '#fff8ea' }, g); b.textContent = title;
  await tween(s, { s: 1, op: 1, rot: -4 }, 0.28, 'in');
  W.cam.shake = 8;
  await wait(1.8);
  await tween(s, { op: 0, s: 0.95 }, 0.3);
  kill(s);
}
