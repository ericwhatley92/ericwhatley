// world/core.js: the living world's heart. One game clock drives tweens, waits, updaters, particles
// and every drawn thing, so speed changes and slow motion apply to everything at once.

export const NS = 'http://www.w3.org/2000/svg';
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
export function shade(hex, f = 0.78) {
  const n = parseInt(hex.slice(1), 16);
  const c = (s) => Math.min(255, Math.round(((n >> s) & 255) * f)).toString(16).padStart(2, '0');
  return '#' + c(16) + c(8) + c(0);
}
export function mix(a, b, k) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k).toString(16).padStart(2, '0');
  return '#' + c(16) + c(8) + c(0);
}

export const EASE = {
  lin: (t) => t, in: (t) => t * t, out: (t) => 1 - (1 - t) * (1 - t),
  io: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  back: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  bounce: (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
};

// The world. Single instance per page.
export const W = {
  T: 0, speed: 1, slow: 1, run: 0, w: 1600, h: 900,
  tweens: [], waits: [], updaters: [], things: [], parts: [],
  cam: { x: 800, y: 450, z: 1, shake: 0 }, zoomOK: true,
  L: {}, svg: null, root: null, onFrame: null,
};

export function wait(sec) { return new Promise((res) => W.waits.push({ at: W.T + Math.max(0, sec), res })); }
export function realWait(ms) { const run = W.run; return new Promise((res) => setTimeout(() => { if (run === W.run) res(); }, ms / W.speed)); }
export function tween(obj, to, dur, e = 'io') {
  return new Promise((res) => {
    for (const tw of W.tweens) if (tw.obj === obj) for (const k in to) delete tw.to[k];
    const from = {};
    for (const k in to) from[k] = obj[k];
    W.tweens.push({ obj, from, to, t0: W.T, dur: Math.max(dur, 1e-4), e: typeof e === 'function' ? e : EASE[e], res });
  });
}
/** Stop any tween on these keys (or all keys) of obj. */
export function still(obj, keys) { for (const tw of W.tweens) if (tw.obj === obj) for (const k of keys || Object.keys(tw.to)) delete tw.to[k]; }
export function every(sec, fn) {
  let acc = 0;
  const u = (dt) => { acc += dt; while (acc >= sec) { acc -= sec; if (fn() === false) return false; } return true; };
  W.updaters.push(u);
  return () => { u.dead = true; };
}
export function onTick(fn) { W.updaters.push(fn); return () => { fn.dead = true; }; }
export const all = (...ps) => Promise.all(ps);

export const camTo = (x, y, z, dur, e = 'io') => (W.zoomOK ? tween(W.cam, { x, y, z }, dur, e) : tween(W.cam, { x, y, z: 1 }, dur, e));
export const shake = (n = 14) => { W.cam.shake = Math.max(W.cam.shake, n); };

export class Thing {
  constructor(g) {
    this.g = g; this.x = 0; this.y = 0; this.rot = 0; this.s = 1; this.face = 1; this.op = 1; this.vis = true; this.bob = 0;
    W.things.push(this);
  }
  base() {
    const g = this.g;
    if (!this.vis) { if (this._v !== false) { g.style.display = 'none'; this._v = false; } return false; }
    if (this._v !== true) { g.style.display = ''; this._v = true; }
    g.setAttribute('transform', `translate(${this.x.toFixed(1)} ${(this.y - this.bob).toFixed(1)}) rotate(${this.rot.toFixed(1)}) scale(${(this.s * this.face).toFixed(3)} ${this.s.toFixed(3)})`);
    if (this._op !== this.op) { g.style.opacity = this.op; this._op = this.op; }
    return true;
  }
  render() { this.base(); }
  top() { return { x: this.x, y: this.y - 40 * this.s }; }
  into(layer) { (W.L[layer] || layer).appendChild(this.g); return this; }
  async walkTo(x, speed = 120, run = false) {
    const d = Math.abs(x - this.x);
    if (d < 1) return;
    this.face = x > this.x ? 1 : -1;
    this.walking = true; this.cadence = run ? 17 : 9.5; this.gait = run ? 1.45 : 1;
    await tween(this, { x }, d / speed, 'lin');
    this.walking = false; this.bob = 0;
  }
}
export function kill(t) { const i = W.things.indexOf(t); if (i >= 0) W.things.splice(i, 1); t.g && t.g.remove(); }
export function particle(node, o) {
  W.parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 900, life: 2, age: 0, rot: 0, vr: 0, drag: 0, sway: 0, rest: null, node, s: 1 }, o));
}
/** A thing that just runs a render function every frame (and can be killed). */
export function sprite(render, g) { const t = { g, render }; W.things.push(t); return t; }

/** Clear the world and build named layers, back to front. `screen` layers are not moved by the camera. */
export function resetWorld(svg, layers, screen = []) {
  W.run++;
  W.T = 0; W.slow = 1; W.tweens = []; W.waits = []; W.updaters = []; W.things = []; W.parts = [];
  Object.assign(W.cam, { x: W.w / 2, y: W.h / 2, z: 1, shake: 0 });
  W.svg = svg; svg.textContent = ''; W.L = {};
  W.defs = el('defs', {}, svg);
  W.root = el('g', {}, svg);
  for (const n of layers) W.L[n] = el('g', { 'data-layer': n }, W.root);
  for (const n of screen) W.L[n] = el('g', { 'data-layer': n }, svg);
  return W.L;
}

let last = 0, looping = false;
function frame(now) {
  const raw = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  const dt = raw * W.speed * W.slow;
  W.T += dt;
  for (let i = W.tweens.length - 1; i >= 0; i--) {
    const tw = W.tweens[i];
    if (!tw) continue;
    const p = Math.min(1, (W.T - tw.t0) / tw.dur), k = tw.e(p);
    for (const key in tw.to) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * k;
    if (p >= 1) { W.tweens.splice(W.tweens.indexOf(tw), 1); tw.res(); }
  }
  for (let i = W.waits.length - 1; i >= 0; i--) { const w = W.waits[i]; if (w && w.at <= W.T) { W.waits.splice(i, 1); w.res(); } }
  W.updaters = W.updaters.filter((u) => !u.dead && u(dt) !== false);
  for (const t of W.things) if (t.tick) t.tick(dt);
  for (let i = W.parts.length - 1; i >= 0; i--) {
    const p = W.parts[i];
    p.age += dt;
    if (!p.still) {
      p.vy += p.g * dt;
      if (p.drag) { p.vx *= Math.exp(-p.drag * dt); p.vy *= Math.exp(-p.drag * dt * 0.5); }
      p.x += p.vx * dt + (p.sway ? Math.sin(p.age * 5 + (p.ph || 0)) * p.sway * dt : 0);
      p.y += p.vy * dt; p.rot += p.vr * dt;
      const rest = p.restFn ? p.restFn(p.x) : p.rest;
      if (rest != null && p.y >= rest && p.vy > 0) {
        p.y = rest; p.vy = -p.vy * 0.25; p.vx *= 0.45; p.vr *= 0.4;
        if (Math.abs(p.vy) < 40) p.still = true;
      }
    }
    p.node.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)}) scale(${p.s})`);
    if (p.life !== Infinity) {
      p.node.style.opacity = clamp((p.life - p.age) / 0.35, 0, 1);
      if (p.age >= p.life) { p.node.remove(); W.parts.splice(i, 1); }
    }
  }
  for (const t of W.things) t.render();
  const c = W.cam;
  c.shake *= Math.exp(-dt * 7);
  const z = Math.max(1, c.z), hw = W.w / 2 / z, hh = W.h / 2 / z;
  const cx = clamp(c.x, hw, W.w - hw) + rnd(-1, 1) * c.shake, cy = clamp(c.y, hh, W.h - hh) + rnd(-1, 1) * c.shake;
  if (W.root) W.root.setAttribute('transform', `translate(${W.w / 2} ${W.h / 2}) scale(${z.toFixed(4)}) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})`);
  if (W.onFrame) W.onFrame(dt);
  requestAnimationFrame(frame);
}
export function startLoop() { if (looping) return; looping = true; last = performance.now(); requestAnimationFrame(frame); }
