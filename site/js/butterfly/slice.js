// slice.js: the "living world" test slice for BUTTERFLY EFFECT.
// One branch of the Block, played out on screen: you bark at Rex → Rex barks → the cat on the third floor
// jumps → the geranium pot falls → it smashes the mayor's campaign car → the alarm brings Gus out.
// Everything is SVG puppets driven by one game clock (so speed and slow motion apply to everything).

const NS = 'http://www.w3.org/2000/svg';
const svg = document.getElementById('world-svg');
const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function shade(hex, f = 0.78) {
  const n = parseInt(hex.slice(1), 16);
  const c = (s) => Math.round(((n >> s) & 255) * f).toString(16).padStart(2, '0');
  return '#' + c(16) + c(8) + c(0);
}

// ── clock, tweens, waits ─────────────────────────────────────────────
const EASE = {
  lin: (t) => t, in: (t) => t * t, out: (t) => 1 - (1 - t) * (1 - t),
  io: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  back: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};
const S = { T: 0, speed: 1, slow: 1, run: 0, tweens: [], waits: [], updaters: [], things: [], parts: [] };

function wait(sec) { return new Promise((res) => S.waits.push({ at: S.T + sec, res })); }
function realWait(ms) { const run = S.run; return new Promise((res) => setTimeout(() => { if (run === S.run) res(); }, ms / S.speed)); }
function tween(obj, to, dur, e = 'io') {
  return new Promise((res) => {
    for (const tw of S.tweens) if (tw.obj === obj) for (const k in to) delete tw.to[k];
    const from = {};
    for (const k in to) from[k] = obj[k];
    S.tweens.push({ obj, from, to, t0: S.T, dur: Math.max(dur, 1e-4), e: typeof e === 'function' ? e : EASE[e], res });
  });
}
function every(sec, fn) {
  let acc = 0;
  const u = (dt) => { acc += dt; while (acc >= sec) { acc -= sec; if (fn() === false) return false; } return true; };
  S.updaters.push(u);
  return () => { u.dead = true; };
}

// ── camera ───────────────────────────────────────────────────────────
const cam = { x: 800, y: 450, z: 1, shake: 0 };
const camTo = (x, y, z, dur, e = 'io') => tween(cam, { x, y, z }, dur, e);

// ── things (everything drawn that moves) ─────────────────────────────
class Thing {
  constructor(g) {
    this.g = g; this.x = 0; this.y = 0; this.rot = 0; this.s = 1; this.face = 1; this.op = 1; this.vis = true; this.bob = 0;
    S.things.push(this);
  }
  base() {
    this.g.setAttribute('transform', `translate(${this.x.toFixed(1)} ${(this.y - this.bob).toFixed(1)}) rotate(${this.rot.toFixed(1)}) scale(${(this.s * this.face).toFixed(3)} ${this.s.toFixed(3)})`);
    this.g.style.opacity = this.op;
    this.g.style.display = this.vis ? '' : 'none';
  }
  render() { this.base(); }
  top() { return { x: this.x, y: this.y - 40 }; }
  async walkTo(x, speed = 130, run = false) {
    const d = Math.abs(x - this.x);
    if (d < 1) return;
    this.face = x > this.x ? 1 : -1;
    this.walking = true; this.cadence = run ? 17 : 10; this.gait = run ? 1.4 : 1;
    await tween(this, { x }, d / speed, 'lin');
    this.walking = false; this.bob = 0;
  }
}

// A paper-cutout person: two legs, two arms, torso, head. Angles are "forward raise" in degrees.
class Person extends Thing {
  constructor(parent, o) {
    super(el('g', {}, parent));
    Object.assign(this, { armF: 0, armB: 0, legF: 0, legB: 0, head: 0, crouch: 0, walking: false, phase: 0, gait: 1, cadence: 10, eyes: 'open', mouth: 'flat', o });
    const body = (this.body = el('g', {}, this.g));
    const leg = (fill) => { const g = el('g', {}, body); el('rect', { x: -6, y: 0, width: 12, height: 42, rx: 5, fill }, g); el('ellipse', { cx: 4, cy: 42, rx: 9, ry: 4.5, fill: o.shoe || '#2b2b2b' }, g); return g; };
    const arm = (fill) => { const g = el('g', {}, body); el('rect', { x: -4.5, y: -2, width: 9, height: 38, rx: 4.5, fill }, g); el('circle', { cx: 0, cy: 38, r: 5.5, fill: o.skin }, g); return g; };
    this.gLegB = leg(shade(o.pants));
    this.gArmB = arm(shade(o.shirt));
    this.gLegF = leg(o.pants);
    el('rect', { x: -15, y: -94, width: 30, height: 54, rx: 11, fill: o.shirt }, body);
    if (o.tie) el('path', { d: 'M8,-90 L12,-90 L11,-62 L9,-60 Z', fill: o.tie }, body);
    if (o.bag) el('rect', { x: -22, y: -64, width: 14, height: 18, rx: 3, fill: o.bag }, body);
    const head = (this.gHead = el('g', {}, body));
    el('rect', { x: -4, y: 8, width: 8, height: 8, fill: o.skin }, head);
    const H = HAIR[o.hair] || HAIR.short;
    if (H.back) el('path', { d: H.back, fill: H.bc || o.hairColor }, head);
    el('circle', { cx: 0, cy: 0, r: 15, fill: o.skin }, head);
    el('path', { d: H.front, fill: H.fc || o.hairColor }, head);
    if (H.extra) el('path', { d: H.extra, fill: H.ec || o.hairColor }, head);
    this.gEyes = el('g', {}, head);
    this.gMouth = el('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, head);
    this.gArmF = arm(o.shirt);
    if (o.cup) { const c = el('g', { transform: 'translate(0,40)' }, this.gArmF); el('rect', { x: -1, y: -9, width: 11, height: 12, rx: 2, fill: '#fff' }, c); el('rect', { x: -1, y: -9, width: 11, height: 3, fill: '#7a4a2a' }, c); }
    if (o.phone) { this.gPhone = el('rect', { x: -4, y: 34, width: 8, height: 13, rx: 2, fill: '#222' }, this.gArmF); }
    this._eyes = this._mouth = null;
  }
  top() { return { x: this.x, y: this.y - 130 * this.s + this.crouch }; }
  tick(dt) { if (this.walking) this.phase += dt * this.cadence; }
  render() {
    let { armF, armB, legF, legB } = this;
    if (this.walking) {
      const sw = Math.sin(this.phase) * 26 * this.gait;
      legF += sw; legB -= sw; armF -= sw * 0.8; armB += sw * 0.8;
      this.bob = Math.abs(Math.cos(this.phase)) * 3 * this.gait;
    }
    this.base();
    this.body.setAttribute('transform', `translate(0 ${this.crouch.toFixed(1)})`);
    this.gLegF.setAttribute('transform', `translate(3 -44) rotate(${(-legF).toFixed(1)})`);
    this.gLegB.setAttribute('transform', `translate(-3 -44) rotate(${(-legB).toFixed(1)})`);
    this.gArmF.setAttribute('transform', `translate(2 -86) rotate(${(-armF).toFixed(1)})`);
    this.gArmB.setAttribute('transform', `translate(-2 -86) rotate(${(-armB).toFixed(1)})`);
    this.gHead.setAttribute('transform', `translate(2 -110) rotate(${this.head.toFixed(1)})`);
    if (this._eyes !== this.eyes) { this._eyes = this.eyes; drawEyes(this.gEyes, this.eyes); }
    if (this._mouth !== this.mouth) { this._mouth = this.mouth; const m = MOUTH[this.mouth] || MOUTH.flat; this.gMouth.setAttribute('d', m.d); this.gMouth.setAttribute('fill', m.fill || 'none'); this.gMouth.setAttribute('stroke', '#4a2a20'); this.gMouth.setAttribute('stroke-width', '2.2'); }
  }
}
const HAIR = {
  short: { front: 'M-15,-3 Q-15,-17 0,-17 Q13,-17 15,-6 Q4,-11 -6,-8 Q-12,-6 -15,-3 Z' },
  cap: { front: 'M-16,-4 Q-15,-19 1,-18 Q14,-17 16,-7 L24,-4 Q10,-1 -16,-4 Z', fc: '#6b4a2f', extra: 'M-15,-3 Q-16,6 -10,8 Q-11,2 -9,-2 Z', ec: '#d7d2c8' },
  chauffeur: { front: 'M-15,-5 L-14,-20 L13,-20 L15,-5 Z M3,-6 L23,-4 L3,-1 Z', fc: '#1d2433' },
  hood: { back: 'M-19,4 Q-22,-22 0,-22 Q20,-22 19,0 L19,16 L-19,16 Z', bc: '#ff8a3d', front: 'M-15,-4 Q-14,-16 0,-16 Q12,-16 15,-7 Q4,-10 -15,-4 Z' },
  bun: { back: 'M-20,-12 a7,7 0 1,0 14,0 a7,7 0 1,0 -14,0 Z', front: 'M-15,-2 Q-15,-17 1,-16 Q12,-15 14,-6 Q2,-12 -15,-2 Z' },
  pony: { back: 'M-14,-8 Q-28,-2 -24,18 Q-18,8 -12,0 Z', front: 'M-15,-1 Q-15,-18 1,-17 Q13,-16 15,-5 Q3,-12 -15,-1 Z' },
};
const MOUTH = {
  flat: { d: 'M6,7 L11,7' }, smile: { d: 'M5,6 Q8.5,10 12,6' }, frown: { d: 'M5,9 Q8.5,5 12,9' },
  o: { d: 'M7,5 Q10,5 10,8 Q10,11 7,11 Q5,11 5,8 Q5,5 7,5 Z', fill: '#4a2a20' },
  yell: { d: 'M4,4 L14,4 L12,12 L6,12 Z', fill: '#4a2a20' },
};
function drawEyes(g, kind) {
  g.textContent = '';
  if (kind === 'closed') el('path', { d: 'M3,-2 Q6,0 9,-2', stroke: '#222', 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' }, g);
  else if (kind === 'wide') { el('circle', { cx: 7, cy: -3, r: 4.2, fill: '#fff', stroke: '#222', 'stroke-width': 1.3 }, g); el('circle', { cx: 8, cy: -3, r: 1.8, fill: '#222' }, g); }
  else if (kind === 'angry') { el('circle', { cx: 7, cy: -2, r: 2.3, fill: '#222' }, g); el('path', { d: 'M2,-9 L11,-5', stroke: '#222', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, g); }
  else if (kind === 'down') el('circle', { cx: 7, cy: 0, r: 2.3, fill: '#222' }, g);
  else el('circle', { cx: 7, cy: -2, r: 2.3, fill: '#222' }, g);
}

// Rex. Drawn facing right; face = -1 flips him.
class Dog extends Thing {
  constructor(parent) {
    super(el('g', {}, parent));
    Object.assign(this, { head: 0, jaw: 0, ear: 0, tail: -20, wag: 4, wagAmp: 18, walking: false, phase: 0, cadence: 14, gait: 1, mood: 'happy', hopY: 0 });
    const g = this.g, fur = '#c0803f', dark = '#8a5426';
    const leg = (x, fill) => { const lg = el('g', {}, g); el('rect', { x: -4, y: 0, width: 8, height: 22, rx: 3, fill }, lg); lg._x = x; return lg; };
    this.legs = [leg(-20, dark), leg(16, dark)];
    this.gTail = el('g', {}, g);
    el('path', { d: 'M0,0 Q-14,-8 -10,-24', stroke: fur, 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round' }, this.gTail);
    el('ellipse', { cx: 0, cy: -31, rx: 31, ry: 14, fill: fur }, g);
    el('ellipse', { cx: -4, cy: -24, rx: 18, ry: 6, fill: '#d9a066', opacity: 0.6 }, g);
    this.legs.push(leg(-12, fur), leg(24, fur));
    el('rect', { x: 16, y: -46, width: 8, height: 16, rx: 3, fill: '#d33' }, g);
    const head = (this.gHead = el('g', {}, g));
    el('path', { d: 'M-4,-10 Q-16,-2 -12,14 Q-6,10 0,0 Z', fill: dark }, head);
    el('circle', { cx: 0, cy: 0, r: 13, fill: fur }, head);
    this.gJaw = el('g', {}, head);
    el('path', { d: 'M0,0 L15,0 L13,5 L0,5 Z', fill: '#a8642e' }, this.gJaw);
    el('path', { d: 'M5,1 L13,1', stroke: '#e86a7a', 'stroke-width': 2.5 }, this.gJaw);
    el('ellipse', { cx: 12, cy: 3, rx: 10, ry: 6.5, fill: '#d9a066' }, head);
    el('circle', { cx: 21, cy: 0.5, r: 3.6, fill: '#222' }, head);
    this.gEye = el('g', {}, head);
    this.gEar = el('g', {}, head);
    el('path', { d: 'M0,0 Q-11,5 -9,19 Q-2,15 3,2 Z', fill: dark }, this.gEar);
    this._mood = null;
  }
  top() { return { x: this.x + this.face * 26, y: this.y - 82 }; }
  mouth() { return { x: this.x + this.face * 50, y: this.y - 44 - this.hopY }; }
  collar() { return { x: this.x + this.face * 20, y: this.y - 38 - this.hopY }; }
  tick(dt) { if (this.walking) this.phase += dt * this.cadence; }
  render() {
    this.bob = this.hopY + (this.walking ? Math.abs(Math.sin(this.phase)) * 4 : 0);
    this.base();
    this.legs.forEach((lg, i) => {
      const sw = this.walking ? Math.sin(this.phase + (i % 2 ? Math.PI : 0)) * 30 : 0;
      lg.setAttribute('transform', `translate(${lg._x} -22) rotate(${sw.toFixed(1)})`);
    });
    const tail = this.tail + Math.sin(S.T * this.wag * Math.PI) * this.wagAmp;
    this.gTail.setAttribute('transform', `translate(-28 -36) rotate(${tail.toFixed(1)})`);
    this.gHead.setAttribute('transform', `translate(28 -46) rotate(${this.head.toFixed(1)})`);
    this.gJaw.setAttribute('transform', `translate(7 7) rotate(${this.jaw.toFixed(1)})`);
    this.gEar.setAttribute('transform', `translate(-5 -9) rotate(${this.ear.toFixed(1)})`);
    if (this._mood !== this.mood) {
      this._mood = this.mood; this.gEye.textContent = '';
      el('circle', { cx: 4, cy: -4, r: 2.3, fill: '#222' }, this.gEye);
      if (this.mood === 'offended') el('path', { d: 'M-2,-11 L9,-7', stroke: '#5a3416', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, this.gEye);
      if (this.mood === 'sorry') el('path', { d: 'M-1,-7 L9,-10', stroke: '#5a3416', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, this.gEye);
    }
  }
}

// Mr. Whiskers, a grey tabby loaf. puff 0..1 puffs his fur.
class Cat extends Thing {
  constructor(parent) {
    super(el('g', {}, parent));
    Object.assign(this, { puff: 0, tail: 0, ear: 0, eyes: 'closed', asleep: true });
    const fur = '#8c919b';
    this.gPuff = el('g', {}, this.g);
    this.gSpikes = el('path', { d: spikes(0, -11, 27, 17, 18), fill: shade(fur, 0.9) }, this.gPuff);
    this.gTail = el('g', {}, this.gPuff);
    el('path', { d: 'M0,0 Q-14,2 -20,-10', stroke: fur, 'stroke-width': 5.5, fill: 'none', 'stroke-linecap': 'round' }, this.gTail);
    el('ellipse', { cx: 0, cy: -10, rx: 18, ry: 10.5, fill: fur }, this.gPuff);
    el('path', { d: 'M-8,-19 Q-6,-12 -9,-3 M-1,-20 Q1,-12 -2,-1 M6,-19 Q8,-12 5,-2', stroke: '#6c717a', 'stroke-width': 2.2, fill: 'none' }, this.gPuff);
    const head = (this.gHead = el('g', {}, this.gPuff));
    this.gEars = el('g', {}, head);
    el('path', { d: 'M-7,-4 L-4,-15 L1,-7 Z M2,-7 L7,-15 L9,-3 Z', fill: fur }, this.gEars);
    el('circle', { cx: 0, cy: 0, r: 9.5, fill: fur }, head);
    el('path', { d: 'M5,3 L7,5 L5,6 Z', fill: '#e89aa8' }, head);
    this.gEyes = el('g', {}, head);
    this._eyes = null;
  }
  top() { return { x: this.x, y: this.y - 42 }; }
  render() {
    this.base();
    const k = 1 + this.puff * 0.32;
    this.gPuff.setAttribute('transform', `translate(0 -10) scale(${k.toFixed(3)}) translate(0 10)`);
    this.gSpikes.style.opacity = this.puff;
    const breathe = this.asleep ? Math.sin(S.T * 2.2) * 6 : 0;
    this.gTail.setAttribute('transform', `translate(-16 -5) rotate(${(this.tail + breathe).toFixed(1)})`);
    this.gHead.setAttribute('transform', `translate(14 -18) rotate(${this.asleep ? 12 : 0})`);
    this.gEars.setAttribute('transform', `translate(0 ${this.ear.toFixed(1)})`);
    if (this._eyes !== this.eyes) {
      this._eyes = this.eyes; this.gEyes.textContent = '';
      if (this.eyes === 'closed') el('path', { d: 'M-1,-1 Q1.5,1.5 4,-1 M4.5,-1 Q6.5,1.5 8.5,-1', stroke: '#333', 'stroke-width': 1.5, fill: 'none' }, this.gEyes);
      else { for (const cx of [0.5, 6.5]) { el('circle', { cx, cy: -1, r: 3, fill: '#f6e56b', stroke: '#333', 'stroke-width': 1 }, this.gEyes); el('rect', { x: cx - 0.6, y: -3.4, width: 1.2, height: 4.8, fill: '#111' }, this.gEyes); } }
    }
  }
}
function spikes(cx, cy, rx, ry, n) {
  let d = '';
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 0.82 : 1.12;
    d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rx * r).toFixed(1) + ',' + (cy + Math.sin(a) * ry * r).toFixed(1);
  }
  return d + 'Z';
}

class Pot extends Thing {
  constructor(parent) {
    super(el('g', {}, parent));
    const g = this.g;
    for (const [x, y, r] of [[-9, -34, 7], [8, -36, 7], [0, -40, 8], [-13, -28, 5], [13, -29, 5]]) el('ellipse', { cx: x, cy: y, rx: r, ry: r * 0.6, fill: '#3f8f4a' }, g);
    for (const [x, y] of [[-6, -44], [3, -47], [10, -41], [-12, -38], [5, -38]]) {
      for (let k = 0; k < 4; k++) el('circle', { cx: x + Math.cos(k * 1.57) * 3, cy: y + Math.sin(k * 1.57) * 3, r: 3, fill: '#e2403a' }, g);
      el('circle', { cx: x, cy: y, r: 1.6, fill: '#ffd54a' }, g);
    }
    el('path', { d: 'M-14,-26 L14,-26 L10,0 L-10,0 Z', fill: '#c8643b' }, g);
    el('rect', { x: -16, y: -28, width: 32, height: 6, rx: 2, fill: '#d9774a' }, g);
  }
  top() { return { x: this.x, y: this.y - 50 }; }
}

class Car extends Thing {
  constructor(parent, o = {}) {
    super(el('g', {}, parent));
    Object.assign(this, { b: 0, bv: 0, alarm: false, wheelA: 0, lastX: 0, o });
    const color = o.color || '#f7f5ef';
    el('ellipse', { cx: 0, cy: 0, rx: 190, ry: 9, fill: '#0003' }, this.g);
    this.gBody = el('g', {}, this.g);
    const B = this.gBody;
    el('path', { d: 'M-182,-15 L-182,-50 Q-180,-63 -162,-65 L-67,-69 L-19,-120 L93,-120 L136,-69 L172,-64 Q184,-60 182,-15 Z', fill: color, stroke: shade(color, 0.6), 'stroke-width': 2 }, B);
    el('path', { d: 'M-60,-69 L-16,-114 L32,-114 L32,-69 Z', fill: '#9fd0ea', stroke: '#566', 'stroke-width': 1.5 }, B);
    el('path', { d: 'M40,-69 L40,-114 L90,-114 L128,-69 Z', fill: '#9fd0ea', stroke: '#566', 'stroke-width': 1.5 }, B);
    el('path', { d: 'M-40,-75 L-12,-104', stroke: '#fff', 'stroke-width': 4, opacity: 0.6 }, B);
    if (o.campaign) {
      el('rect', { x: -180, y: -50, width: 360, height: 9, fill: '#2f5fd0' }, B);
      el('circle', { cx: -44, cy: -34, r: 15, fill: '#ffe4c4', stroke: '#2f5fd0', 'stroke-width': 3 }, B);
      el('path', { d: 'M-55,-38 Q-44,-56 -32,-38 Q-36,-46 -44,-46 Q-52,-46 -55,-38 Z', fill: '#7a3b1e' }, B);
      el('path', { d: 'M-49,-28 Q-44,-24 -39,-28', stroke: '#7a3b1e', 'stroke-width': 1.6, fill: 'none' }, B);
      const t = el('text', { x: 22, y: -22, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, fill: '#2f5fd0', 'letter-spacing': 2 }, B); t.textContent = 'PELL';
    }
    this.gHead = el('circle', { cx: -176, cy: -52, r: 6, fill: '#fff6c8', stroke: '#888' }, B);
    this.gTail = el('rect', { x: 174, y: -60, width: 8, height: 14, rx: 2, fill: '#b33' }, B);
    this.gHeadGlow = el('circle', { cx: -178, cy: -52, r: 34, fill: '#ffe46b', opacity: 0 }, B);
    this.gTailGlow = el('circle', { cx: 180, cy: -53, r: 30, fill: '#ff4a3a', opacity: 0 }, B);
    this.gCrack = el('g', { stroke: '#fff', 'stroke-width': 2.2, fill: 'none', 'stroke-linecap': 'round' }, B);
    this.wheels = [-110, 100].map((x) => {
      const w = el('g', {}, this.g);
      el('circle', { cx: 0, cy: 0, r: 27, fill: '#222' }, w); el('circle', { cx: 0, cy: 0, r: 13, fill: '#bbb' }, w);
      el('path', { d: 'M-12,0 L12,0 M0,-12 L0,12', stroke: '#777', 'stroke-width': 3 }, w);
      w._x = x; return w;
    });
  }
  top() { return { x: this.x, y: this.y - 150 }; }
  crack(cx, cy) {
    const lines = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rnd(-0.2, 0.2), r = rnd(14, 30);
      const mx = cx + Math.cos(a) * r * 0.5 + rnd(-3, 3), my = cy + Math.sin(a) * r * 0.5 + rnd(-3, 3);
      lines.push(`M${cx},${cy} L${mx.toFixed(1)},${my.toFixed(1)} L${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
    }
    lines.push(`M${cx - 9},${cy - 3} Q${cx},${cy - 12} ${cx + 9},${cy - 2} Q${cx + 6},${cy + 9} ${cx - 4},${cy + 8} Z`);
    for (const d of lines) {
      const p = el('path', { d }, this.gCrack);
      const L = p.getTotalLength();
      const st = { o: L };
      p.setAttribute('stroke-dasharray', L.toFixed(1)); p.setAttribute('stroke-dashoffset', L.toFixed(1));
      S.things.push({ render() { p.setAttribute('stroke-dashoffset', st.o.toFixed(1)); } });
      tween(st, { o: 0 }, 0.18, 'out');
    }
  }
  tick(dt) {
    this.bv += (-260 * this.b - 9 * this.bv) * dt; this.b += this.bv * dt;
    this.wheelA += (this.x - this.lastX) * 2.2; this.lastX = this.x;
  }
  render() {
    this.base();
    this.gBody.setAttribute('transform', `translate(0 ${this.b.toFixed(2)})`);
    this.wheels.forEach((w) => w.setAttribute('transform', `translate(${w._x} -28) rotate(${(this.wheelA * this.face * -1).toFixed(1)})`));
    const on = this.alarm && Math.floor(S.T * 3.2) % 2 === 0;
    this.gHead.setAttribute('fill', on ? '#fffbe0' : '#fff6c8');
    this.gHeadGlow.setAttribute('opacity', on ? 0.55 : 0);
    this.gTailGlow.setAttribute('opacity', on ? 0.5 : 0);
    this.gTail.setAttribute('fill', on ? '#ff3b2b' : '#b33');
  }
}

class Pigeon extends Thing {
  constructor(parent, x, y) {
    super(el('g', {}, parent));
    Object.assign(this, { x, y, hop: 0, flap: 0, peck: 0, seed: Math.random() * 10 });
    el('ellipse', { cx: 0, cy: -8, rx: 11, ry: 7, fill: '#8d93a3' }, this.g);
    this.gWing = el('path', { d: 'M-6,-12 Q4,-26 10,-10 Z', fill: '#6f7586' }, this.g);
    this.gHead = el('g', {}, this.g);
    el('circle', { cx: 0, cy: 0, r: 5, fill: '#7e8496' }, this.gHead);
    el('path', { d: 'M4,-1 L9,1 L4,2 Z', fill: '#e0a24a' }, this.gHead);
    el('circle', { cx: 2, cy: -1, r: 1.2, fill: '#222' }, this.gHead);
    el('path', { d: 'M-10,-6 L-18,-2 L-10,-3 Z', fill: '#6f7586' }, this.g);
  }
  render() {
    this.bob = this.hop;
    this.base();
    const p = Math.max(0, Math.sin(S.T * 1.3 + this.seed) - 0.85) * 40;
    this.gHead.setAttribute('transform', `translate(10 -14) rotate(${(p + this.peck).toFixed(1)})`);
    const f = this.flap ? Math.sin(S.T * 40) * 50 * this.flap : 0;
    this.gWing.setAttribute('transform', `rotate(${f.toFixed(1)} 2 -12)`);
  }
}

// ── short-lived effects ──────────────────────────────────────────────
let L = {}; // layers
function bubble(target, text, o = {}) {
  const size = o.size || 22, w = text.length * size * 0.56 + 26, h = size + 16;
  const g = el('g', {}, L.fx);
  el('rect', { x: -w / 2, y: -h - 12, width: w, height: h, rx: 12, fill: o.yell ? '#fff3a8' : '#fff', stroke: '#1f1a17', 'stroke-width': 3 }, g);
  el('path', { d: 'M-9,-13.5 L0,0 L9,-13.5', fill: o.yell ? '#fff3a8' : '#fff', stroke: '#1f1a17', 'stroke-width': 3, 'stroke-linejoin': 'round' }, g);
  el('rect', { x: -7.5, y: -15.5, width: 15, height: 4, fill: o.yell ? '#fff3a8' : '#fff' }, g);
  const t = el('text', { x: 0, y: -12 - h / 2 + size * 0.36, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700, fill: '#1f1a17' }, g);
  t.textContent = text;
  const b = new Thing(g);
  b.s = 0;
  const dx = o.dx || 0, dy = o.dy || 0;
  b.render = function () {
    if (target.top) { const p = target.top(); this.x = p.x + dx; this.y = p.y + dy; } else { this.x = target.x + dx; this.y = target.y + dy; }
    this.base();
  };
  (async () => {
    await tween(b, { s: o.scale || 1 }, 0.22, 'back');
    await wait(o.dur || 1.3);
    await tween(b, { op: 0, s: (o.scale || 1) * 0.9 }, 0.2);
    kill(b);
  })();
  return b;
}
function ring(x, y, o = {}) {
  const c = el('circle', { cx: x, cy: y, r: 1, fill: 'none', stroke: o.color || '#fff', 'stroke-width': o.width || 5 }, L.fx);
  const st = { r: o.r0 || 10, op: o.op || 0.9 };
  const t = { render() { c.setAttribute('r', st.r.toFixed(1)); c.style.opacity = st.op; }, g: c };
  S.things.push(t);
  tween(st, { r: o.r1 || 90 }, o.dur || 0.7, o.ease || 'out');
  tween(st, { op: 0 }, o.dur || 0.7, 'in').then(() => kill(t));
}
function kill(t) { const i = S.things.indexOf(t); if (i >= 0) S.things.splice(i, 1); t.g && t.g.remove(); }
function particle(node, o) {
  S.parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 900, life: 2, age: 0, rot: 0, vr: 0, drag: 0, sway: 0, rest: null, node }, o));
}
function flash() { $('flash').animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 260 / S.speed, easing: 'ease-out' }); }

// ── the scene ────────────────────────────────────────────────────────
const FEET = 692;
let A = {}; // actors and props

function build() {
  svg.textContent = '';
  const defs = el('defs', {}, svg);
  const sky = el('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#7cc4ef' }, sky); el('stop', { offset: 1, 'stop-color': '#dff1f7' }, sky);
  const aw = el('pattern', { id: 'awning', width: 40, height: 10, patternUnits: 'userSpaceOnUse' }, defs);
  el('rect', { width: 20, height: 10, fill: '#2e8f6e' }, aw); el('rect', { x: 20, width: 20, height: 10, fill: '#f4ead3' }, aw);
  const aw2 = el('pattern', { id: 'awning2', width: 40, height: 10, patternUnits: 'userSpaceOnUse' }, defs);
  el('rect', { width: 20, height: 10, fill: '#d9506a' }, aw2); el('rect', { x: 20, width: 20, height: 10, fill: '#fff' }, aw2);
  const c1 = el('clipPath', { id: 'cafe-clip' }, defs); el('rect', { x: 110, y: 470, width: 320, height: 155 }, c1);
  const c2 = el('clipPath', { id: 'apt-clip' }, defs); el('rect', { x: 962, y: 192, width: 116, height: 96 }, c2);

  const world = (L.world = el('g', {}, svg));
  const layer = (name, attrs) => (L[name] = el('g', attrs || {}, world));
  layer('far'); layer('build'); layer('cafeIn', { 'clip-path': 'url(#cafe-clip)' }); layer('cafeFront');
  layer('aptIn', { 'clip-path': 'url(#apt-clip)' }); layer('aptFront'); layer('sill'); layer('wire');
  layer('ground'); layer('walk'); layer('street'); layer('traffic'); layer('fx'); layer('hot');

  // sky, sun, skyline, clouds
  el('rect', { x: -200, y: -200, width: 2000, height: 1300, fill: 'url(#sky)' }, L.far);
  el('circle', { cx: 1440, cy: 110, r: 46, fill: '#fff4b0' }, L.far);
  el('circle', { cx: 1440, cy: 110, r: 70, fill: '#fff4b0', opacity: 0.25 }, L.far);
  for (const [x, w, h] of [[0, 90, 260], [100, 70, 330], [180, 110, 220], [600, 80, 300], [690, 60, 380], [1250, 90, 280], [1350, 70, 350], [1450, 120, 240]]) el('rect', { x, y: 660 - h - 160, width: w, height: h + 160, fill: '#b9cfdc' }, L.far);
  A.clouds = [[200, 120, 1], [900, 80, 0.8], [1300, 190, 0.7]].map(([x, y, s]) => {
    const g = el('g', {}, L.far);
    for (const [cx, cy, r] of [[0, 0, 26], [28, -10, 32], [60, 0, 24], [30, 8, 24]]) el('circle', { cx, cy, r, fill: '#fff', opacity: 0.9 }, g);
    const c = new Thing(g); c.x = x; c.y = y; c.s = s; return c;
  });

  // ground: sidewalk, curb, street
  el('rect', { x: -200, y: 660, width: 2000, height: 52, fill: '#cfc8bb' }, L.build);
  for (let x = -200; x < 1800; x += 80) el('path', { d: `M${x},660 L${x - 14},712`, stroke: '#b9b1a3', 'stroke-width': 2 }, L.build);
  el('rect', { x: -200, y: 712, width: 2000, height: 10, fill: '#a39c90' }, L.build);
  el('rect', { x: -200, y: 722, width: 2000, height: 400, fill: '#56565e' }, L.build);
  for (let x = -160; x < 1800; x += 120) el('rect', { x, y: 838, width: 60, height: 7, fill: '#e8d36a' }, L.build);

  // café (left)
  el('rect', { x: 40, y: 250, width: 540, height: 410, fill: '#c9744a' }, L.build);
  for (let y = 262; y < 400; y += 22) el('path', { d: `M40,${y} L580,${y}`, stroke: '#b5643d', 'stroke-width': 2 }, L.build);
  for (const x of [80, 230, 380]) { el('rect', { x, y: 280, width: 100, height: 90, fill: '#f6e6b8', stroke: '#7a3f22', 'stroke-width': 6 }, L.build); el('path', { d: `M${x + 50},280 L${x + 50},370`, stroke: '#7a3f22', 'stroke-width': 4 }, L.build); }
  el('rect', { x: 110, y: 470, width: 320, height: 155, fill: '#6b4430' }, L.cafeIn);
  el('rect', { x: 110, y: 470, width: 320, height: 60, fill: '#7d5038' }, L.cafeIn);
  for (const x of [140, 230, 320]) { el('circle', { cx: x + 20, cy: 482, r: 7, fill: '#ffd98a' }, L.cafeIn); el('path', { d: `M${x + 20},470 L${x + 20},476`, stroke: '#222', 'stroke-width': 2 }, L.cafeIn); }
  el('rect', { x: 300, y: 500, width: 120, height: 10, fill: '#4a2c1c' }, L.cafeIn);
  for (let i = 0; i < 5; i++) el('rect', { x: 310 + i * 22, y: 486, width: 12, height: 14, rx: 2, fill: ['#e2403a', '#3f8f4a', '#2f5fd0', '#f5b83d', '#e2403a'][i] }, L.cafeIn);

  A.gus = new Person(L.cafeIn, { shirt: '#4f7b5a', pants: '#5b5048', skin: '#f0c9a6', hair: 'cap', hairColor: '#d7d2c8', cup: true });
  Object.assign(A.gus, { x: 200, y: 652, face: 1, armF: 45 });
  A.driver = new Person(L.cafeIn, { shirt: '#24314f', pants: '#1d2433', skin: '#c98b5e', hair: 'chauffeur', hairColor: '#222', tie: '#b33', cup: true });
  Object.assign(A.driver, { x: 370, y: 652, face: -1, armF: 40 });
  el('rect', { x: 150, y: 592, width: 130, height: 9, rx: 3, fill: '#3b2416' }, L.cafeIn);
  el('rect', { x: 210, y: 600, width: 10, height: 30, fill: '#3b2416' }, L.cafeIn);
  el('rect', { x: 330, y: 594, width: 110, height: 40, fill: '#4a2c1c' }, L.cafeIn);
  el('rect', { x: 330, y: 590, width: 110, height: 8, fill: '#7a4a2a' }, L.cafeIn);
  // glass, frame, awning, door, sign
  el('rect', { x: 110, y: 470, width: 320, height: 155, fill: '#bfe6ff', opacity: 0.16 }, L.cafeFront);
  el('path', { d: 'M140,480 L190,480 L130,600 Z M330,480 L350,480 L300,600 L290,600 Z', fill: '#fff', opacity: 0.12 }, L.cafeFront);
  el('rect', { x: 110, y: 470, width: 320, height: 155, fill: 'none', stroke: '#3b2416', 'stroke-width': 10 }, L.cafeFront);
  el('path', { d: 'M270,470 L270,625', stroke: '#3b2416', 'stroke-width': 6 }, L.cafeFront);
  el('rect', { x: 104, y: 625, width: 332, height: 14, fill: '#3b2416' }, L.cafeFront);
  A.door = el('rect', { x: 462, y: 478, width: 78, height: 182, fill: '#2e8f6e', stroke: '#1d5c46', 'stroke-width': 5 }, L.cafeFront);
  el('rect', { x: 474, y: 492, width: 54, height: 70, fill: '#bfe6ff', opacity: 0.5 }, L.cafeFront);
  A.knob = el('circle', { cx: 528, cy: 580, r: 4, fill: '#f5d061' }, L.cafeFront);
  el('path', { d: 'M60,410 L560,410 L580,458 L40,458 Z', fill: 'url(#awning)' }, L.cafeFront);
  el('path', { d: 'M40,458 Q53,470 67,458 Q80,470 94,458 Q107,470 121,458 Q134,470 148,458 Q161,470 175,458 Q188,470 202,458 Q215,470 229,458 Q242,470 256,458 Q269,470 283,458 Q296,470 310,458 Q323,470 337,458 Q350,470 364,458 Q377,470 391,458 Q404,470 418,458 Q431,470 445,458 Q458,470 472,458 Q485,470 499,458 Q512,470 526,458 Q539,470 553,458 Q566,470 580,458 Z', fill: '#2e8f6e' }, L.cafeFront);
  const sign = el('text', { x: 310, y: 395, 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 700, fill: '#fff8ea', 'letter-spacing': 6 }, L.cafeFront); sign.textContent = 'PRIYA’S CAFÉ';

  // apartments (middle)
  el('rect', { x: 720, y: 60, width: 540, height: 600, fill: '#d9b58c' }, L.build);
  el('rect', { x: 710, y: 50, width: 560, height: 18, fill: '#b8916a' }, L.build);
  for (const y of [180, 320, 460]) el('rect', { x: 720, y: y + 118, width: 540, height: 4, fill: '#c49f78' }, L.build);
  for (const [x, y] of [[782, 192], [1142, 192], [782, 332], [962, 332], [1142, 332], [782, 472]]) {
    el('rect', { x, y, width: 116, height: 96, fill: '#5d7891' }, L.build);
    el('rect', { x, y, width: 116, height: 96, fill: 'none', stroke: '#fff8ea', 'stroke-width': 7 }, L.build);
    el('path', { d: `M${x + 58},${y} L${x + 58},${y + 96} M${x},${y + 48} L${x + 116},${y + 48}`, stroke: '#fff8ea', 'stroke-width': 4 }, L.build);
    el('rect', { x: x - 6, y: y + 96, width: 128, height: 8, fill: '#b8916a' }, L.build);
  }
  el('rect', { x: 960, y: 480, width: 120, height: 180, fill: '#6b4430', stroke: '#fff8ea', 'stroke-width': 6 }, L.build);
  el('rect', { x: 1140, y: 480, width: 110, height: 120, fill: '#f6e6b8', stroke: '#fff8ea', 'stroke-width': 6 }, L.build);
  // the window that matters: third floor, lower sash open
  el('rect', { x: 962, y: 192, width: 116, height: 96, fill: '#4a3a4f' }, L.aptIn);
  el('rect', { x: 990, y: 200, width: 60, height: 40, fill: '#e7c97a', opacity: 0.4 }, L.aptIn);
  A.alv = new Person(L.aptIn, { shirt: '#8b5fb8', pants: '#555', skin: '#e8b88f', hair: 'bun', hairColor: '#cfcfd6' });
  Object.assign(A.alv, { x: 1030, y: 420, face: -1 });
  el('rect', { x: 962, y: 192, width: 116, height: 44, fill: '#bfe6ff', opacity: 0.35 }, L.aptFront);
  el('rect', { x: 962, y: 192, width: 116, height: 96, fill: 'none', stroke: '#fff8ea', 'stroke-width': 7 }, L.aptFront);
  el('rect', { x: 962, y: 232, width: 116, height: 6, fill: '#fff8ea' }, L.aptFront);
  el('rect', { x: 954, y: 288, width: 132, height: 10, fill: '#b8916a' }, L.aptFront);
  el('rect', { x: 960, y: 297, width: 120, height: 12, fill: '#7a5a3c' }, L.aptFront);

  A.cat = new Cat(L.sill); Object.assign(A.cat, { x: 995, y: 289, face: -1 });
  A.pot = new Pot(L.sill); Object.assign(A.pot, { x: 1052, y: 289 });

  // bakery (right)
  el('rect', { x: 1280, y: 220, width: 360, height: 440, fill: '#e8a0a8' }, L.build);
  el('rect', { x: 1310, y: 480, width: 250, height: 150, fill: '#f6e6b8', stroke: '#8a3a4a', 'stroke-width': 8 }, L.build);
  for (const [x, y] of [[1340, 560], [1390, 570], [1450, 556], [1500, 566]]) el('ellipse', { cx: x, cy: y, rx: 20, ry: 11, fill: '#d99a4e' }, L.build);
  el('path', { d: 'M1290,420 L1630,420 L1640,462 L1280,462 Z', fill: 'url(#awning2)' }, L.build);
  for (const x of [1320, 1450]) el('rect', { x, y: 270, width: 90, height: 90, fill: '#5d7891', stroke: '#fff8ea', 'stroke-width': 6 }, L.build);
  const bk = el('text', { x: 1440, y: 405, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, fill: '#fff8ea', 'letter-spacing': 5 }, L.build); bk.textContent = 'BAKERY';

  // wire + pigeons
  el('path', { d: 'M1262,318 Q1430,350 1610,322', stroke: '#2b2b2b', 'stroke-width': 3, fill: 'none' }, L.wire);
  A.pigeons = [1320, 1370, 1420, 1470, 1525].map((x) => { const t = (x - 1262) / 348; const y = (1 - t) * (1 - t) * 318 + 2 * (1 - t) * t * 350 + t * t * 322; const p = new Pigeon(L.wire, x, y + 1); p.face = Math.random() < 0.5 ? 1 : -1; return p; });

  // tree, post, lamp
  const tree = el('g', {}, L.ground);
  el('rect', { x: 642, y: 470, width: 18, height: 200, fill: '#7a5332' }, tree);
  el('ellipse', { cx: 651, cy: 680, rx: 40, ry: 8, fill: '#8a7a5c' }, tree);
  A.canopy = new Thing(el('g', {}, tree)); A.canopy.x = 651; A.canopy.y = 470;
  for (const [cx, cy, r] of [[-40, -10, 44], [30, -20, 50], [0, -60, 52], [-20, 20, 36], [40, 20, 36]]) el('circle', { cx, cy, r, fill: '#4f9a4f' }, A.canopy.g);
  for (const [cx, cy, r] of [[-30, -30, 20], [20, -60, 22]]) el('circle', { cx, cy, r, fill: '#6bb86b' }, A.canopy.g);
  el('rect', { x: 600, y: 618, width: 10, height: 76, fill: '#4a4a52' }, L.ground);
  el('circle', { cx: 605, cy: 616, r: 8, fill: 'none', stroke: '#4a4a52', 'stroke-width': 4 }, L.ground);

  // sidewalk actors
  A.leash = el('path', { stroke: '#c0392b', 'stroke-width': 3, fill: 'none' }, L.walk);
  A.rex = new Dog(L.walk); Object.assign(A.rex, { x: 668, y: FEET + 2, face: -1 });
  A.you = new Person(L.walk, { shirt: '#ff8a3d', pants: '#3a4f7a', skin: '#e8b88f', hair: 'hood', hairColor: '#5a3a24' });
  Object.assign(A.you, { x: 300, y: FEET, face: 1 });
  A.walker = new Person(L.walk, { shirt: '#2ec4b6', pants: '#44415a', skin: '#a8714a', hair: 'pony', hairColor: '#2b1a10', bag: '#e8b04a', phone: true });
  Object.assign(A.walker, { x: 1480, y: FEET - 8, face: -1, s: 0.94 });
  A.gusOut = new Person(L.walk, A.gus.o); Object.assign(A.gusOut, { x: 500, y: FEET, vis: false });
  A.driverOut = new Person(L.walk, A.driver.o); Object.assign(A.driverOut, { x: 500, y: FEET, vis: false });

  // the parked campaign car
  A.car = new Car(L.street, { campaign: true }); Object.assign(A.car, { x: 1050, y: 800 }); A.car.lastX = 1050;
  A.leashHolder = null;
  S.things.push({ render: renderLeash });
}

function renderLeash() {
  const c = A.rex.collar();
  let hx = 605, hy = 618;
  if (A.leashHolder) { const h = A.leashHolder; hx = h.x + h.face * 10; hy = h.y - 50 + h.crouch; }
  const sag = Math.max(8, 40 - Math.abs(c.x - hx) * 0.3);
  A.leash.setAttribute('d', `M${hx.toFixed(1)},${hy.toFixed(1)} Q${((hx + c.x) / 2).toFixed(1)},${(Math.max(hy, c.y) + sag).toFixed(1)} ${c.x.toFixed(1)},${c.y.toFixed(1)}`);
}

// ── ambient life ─────────────────────────────────────────────────────
let mode = 'idle';
function ambient() {
  // clouds drift, the tree sways
  S.updaters.push((dt) => { for (const c of A.clouds) { c.x += dt * 9 * c.s; if (c.x > 1750) c.x = -150; } A.canopy.rot = Math.sin(S.T * 0.9) * 1.6; return true; });
  // Gus and the driver sip coffee
  const sipper = (p, period, off) => S.updaters.push(() => {
    if (!p.vis || p.busy) return true;
    const ph = ((S.T + off) % period) / period;
    const up = ph > 0.75 ? Math.sin(((ph - 0.75) / 0.25) * Math.PI) : 0;
    p.armF = 45 + up * 85; p.head = -up * 8; return true;
  });
  sipper(A.gus, 6, 0); sipper(A.driver, 7.5, 3);
  every(0.5, () => { for (const p of [A.gus, A.driver]) if (p.vis && !p.busy && Math.random() < 0.5) steam(p.x + p.face * 18, 574); });
  // the cat dozes
  every(1.3, () => { if (A.cat.asleep) zzz(A.cat.x - 6, A.cat.y - 34); });
  // Rex idles: wags, sniffs
  S.updaters.push(() => { if (mode === 'idle') A.rex.head = Math.max(0, Math.sin(S.T * 0.7) - 0.6) * 60; return true; });
  // a passer-by strolls the sidewalk
  A.walker.walking = true; A.walker.cadence = 8; A.walker.gait = 0.8;
  S.updaters.push((dt) => {
    const w = A.walker;
    if (!w.walking) return true;
    w.x += w.face * 38 * dt;
    if (w.x < -120) w.x = 1720;
    return true;
  });
  // traffic, while nothing is happening
  let nextCar = 3;
  S.updaters.push((dt) => {
    nextCar -= dt;
    if (nextCar > 0 || mode !== 'idle') return true;
    nextCar = rnd(8, 12);
    const c = new Car(L.traffic, { color: ['#e2403a', '#3f6fb5', '#f5b83d', '#3f8f4a'][Math.floor(rnd(0, 4))] });
    c.y = 905; c.s = 0.9; c.face = -1; c.x = -260; c.lastX = c.x;
    tween(c, { x: 1900 }, 5.5, 'lin').then(() => kill(c));
    return true;
  });
}
function steam(x, y) {
  const n = el('circle', { r: 4, fill: '#fff', opacity: 0.6 }, L.cafeIn);
  particle(n, { x, y, vx: rnd(-6, 6), vy: -18, g: -6, life: 1.6, sway: 6 });
}
function zzz(x, y) {
  const n = el('text', { 'font-size': 16, 'font-weight': 700, fill: '#fff' }, L.fx); n.textContent = 'z';
  particle(n, { x, y, vx: -10, vy: -22, g: -4, life: 2.2, sway: 8 });
}

// ── UI ───────────────────────────────────────────────────────────────
function caption(html) { $('cap').innerHTML = html; }
function note(icon, text, you) {
  const li = document.createElement('li');
  if (you) li.className = 'you';
  li.innerHTML = `<img src="/assets/butterfly/icons/${icon}.svg" alt=""> ${text}`;
  $('ribbon').appendChild(li);
}
function hotspot() {
  const g = el('g', { class: 'hot', tabindex: 0, role: 'button', 'aria-label': 'Rex, the dog. Choose a nudge.' }, L.hot);
  const pulse = el('circle', { cx: 655, cy: 655, r: 60, fill: 'none', stroke: '#fff', 'stroke-width': 4 }, g);
  el('rect', { x: 600, y: 600, width: 120, height: 100, fill: 'transparent' }, g);
  S.things.push({ g, render() { const k = (S.T * 0.8) % 1; pulse.setAttribute('r', (46 + k * 26).toFixed(1)); pulse.style.opacity = (1 - k) * 0.9; } });
  const open = () => { if (mode === 'idle') $('menu').hidden = false; };
  g.addEventListener('click', (e) => { e.stopPropagation(); open(); });
  g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); $('do-bark').focus(); } });
  A.hot = g;
}

// ── the chain ────────────────────────────────────────────────────────
async function bark(big) {
  const r = A.rex;
  tween(r, { head: -16, jaw: 30 }, 0.07, 'out');
  const m = r.mouth();
  if (big) {
    for (let i = 0; i < 3; i++) setTimeout(() => ring(m.x, m.y, { r0: 20, r1: 640, dur: 1.9, width: 7 - i * 2, op: 0.95 - i * 0.2, ease: 'lin' }), i * 120 / S.speed);
  } else {
    ring(m.x, m.y, { r0: 10, r1: 90, dur: 0.6 });
  }
  bubble(r, 'WOOF!', { yell: true, dur: big ? 0.9 : 0.45, size: big ? 30 : 22, dx: r.face * 6 });
  await wait(0.14);
  await tween(r, { head: 0, jaw: 0 }, 0.12);
}
let barkLoop = null;

async function chain() {
  const { you, rex, cat, pot, car, gus, driver, alv, walker, gusOut, driverOut } = A;
  mode = 'chain';
  $('menu').hidden = true;
  A.hot.remove();

  // 1. your nudge
  note('you', 'You bark at Rex', true);
  caption('<span class="lbl">Your nudge</span> You walk up to Rex, crouch down, and bark at him.');
  camTo(520, 560, 1.55, 1.6);
  await you.walkTo(588, 135);
  you.face = 1;
  await tween(you, { crouch: 12, armF: 50, armB: 30, head: 10 }, 0.25);
  you.mouth = 'yell';
  bubble(you, 'BARK!', { yell: true, dur: 0.8 });
  await wait(0.25);
  rex.mood = 'offended'; rex.wagAmp = 0;
  tween(rex, { ear: 35, head: 8, tail: 30 }, 0.2);
  await wait(0.7);
  you.mouth = 'smile';
  await tween(you, { crouch: 0, armF: 0, armB: 0, head: 0 }, 0.3);
  await you.walkTo(415, 110);
  you.face = 1;
  bubble(rex, '…', { dur: 0.6 });
  await wait(0.9);

  // 2. Rex barks
  note('loud', 'Rex barks');
  caption('Rex jumps up and barks. And barks. And barks.');
  you.eyes = 'wide'; you.mouth = 'o';
  tween(rex, { ear: -40, tail: -30 }, 0.15);
  await tween(rex, { hopY: 18 }, 0.14, 'out'); await tween(rex, { hopY: 0 }, 0.14, 'in');
  await bark(false); await wait(0.15); await bark(false); await wait(0.2);
  camTo(1015, 255, 2.6, 1.9, 'io');
  await bark(true);
  barkLoop = every(0.75, () => { if (!barkLoop) return false; bark(false); });
  await wait(1.6);

  // 3. the cat
  note('cat', 'Mr. Whiskers jumps');
  caption('Up on the third floor, Mr. Whiskers jumps out of his skin.');
  cat.asleep = false; cat.eyes = 'wide';
  const bang = el('text', { 'font-size': 34, 'font-weight': 700, fill: '#ffde3b', stroke: '#1f1a17', 'stroke-width': 2 }, L.fx); bang.textContent = '!';
  particle(bang, { x: cat.x - 6, y: cat.y - 40, vx: 0, vy: -60, g: 120, life: 0.9 });
  tween(cat, { ear: -3 }, 0.08);
  await tween(cat, { puff: 1, y: cat.y - 18, tail: -60 }, 0.13, 'out');
  await tween(cat, { y: 289 }, 0.12, 'in');
  S.slow = 0.3; await realWait(420); S.slow = 1;

  // 4. the pot
  note('plant', 'The pot falls');
  caption('He bolts for the open window. His tail sweeps the geranium pot…');
  tween(cat, { tail: 55 }, 0.12, 'out');
  (async () => {
    await tween(cat, { y: 262, x: 1002, s: 0.9 }, 0.16, 'out');
    L.aptIn.appendChild(cat.g);
    await tween(cat, { y: 360, s: 0.8 }, 0.22, 'in');
    cat.vis = false;
  })();
  await wait(0.06);
  await tween(pot, { rot: 14 }, 0.1, 'out');
  await tween(pot, { rot: -6 }, 0.16);
  await tween(pot, { rot: 19 }, 0.2);
  await tween(pot, { rot: -2 }, 0.22);
  await wait(0.18);
  caption('…it teeters… and tips over the edge.');
  await tween(pot, { rot: 34, x: pot.x + 14 }, 0.24, 'in');
  L.fx.appendChild(pot.g);
  camTo(1040, 540, 1.6, 0.95);
  tween(pot, { rot: 34 + 320 }, 1.0, 'lin');
  await tween(pot, { y: 640, x: 1036 }, 0.8, 'in');
  S.slow = 0.16;
  await tween(pot, { y: 704, x: 1030 }, 0.074, 'lin');
  S.slow = 1;

  // 5. impact
  smash(1030, 704);
  note('siren', 'Windshield! Car alarm');
  caption('The pot smashes onto the windshield of Mayor Pell’s campaign car. <b>WEE-OO WEE-OO.</b>');
  barkLoop && barkLoop(); barkLoop = null;
  let wee = 0;
  const siren = every(0.62, () => {
    if (!car.alarm) return false;
    ring(car.x - 40, car.y - 80, { r0: 30, r1: 260, dur: 1.1, color: '#ffd23f', width: 5, op: 0.8 });
    bubble({ x: car.x + (wee++ % 2 ? 120 : -150), y: car.y - 120 }, 'WEE-OO!', { yell: true, dur: 0.35, size: 24 });
  });
  await wait(1.3);

  // 6. the street reacts
  camTo(800, 520, 1.12, 1.8);
  rex.mood = 'happy';
  barkLoop = every(0.8, () => { if (!barkLoop) return false; bark(false); });
  const reactions = [
    (async () => { // Mrs. Alvarez leans out
      await wait(0.4);
      await tween(alv, { y: 338 }, 0.45, 'out');
      alv.mouth = 'o'; alv.eyes = 'wide';
      bubble(alv, 'WHISKERS?!', { dur: 1.2 });
      await wait(1.7);
      alv.eyes = 'down'; alv.mouth = 'frown';
      await tween(alv, { head: 18 }, 0.3);
      bubble(alv, '…oh no.', { dur: 1.2 });
    })(),
    (async () => { // the driver
      driver.busy = true;
      await tween(driver, { armF: 120, head: -10 }, 0.2);
      driver.eyes = 'wide'; driver.mouth = 'o';
      for (let i = 0; i < 9; i++) {
        const n = el('circle', { r: rnd(2, 4), fill: '#7a4a2a' }, L.fx);
        particle(n, { x: driver.x - 14, y: 548, vx: rnd(-160, -40), vy: rnd(-120, 20), g: 600, life: 0.6 });
      }
      bubble(driver, 'PFFT!', { dur: 0.6 });
      await wait(0.9);
      driver.vis = false;
      openDoor();
      Object.assign(driverOut, { vis: true, x: 500, eyes: 'wide', mouth: 'yell' });
      await driverOut.walkTo(838, 260, true);
      driverOut.face = 1;
      await tween(driverOut, { armF: 165, armB: 160 }, 0.2);
      bubble(driverOut, 'MY CAR!', { yell: true, dur: 1.3 });
      await wait(1.6);
      driverOut.mouth = 'frown';
      await tween(driverOut, { armF: 20, armB: 10 }, 0.3);
    })(),
    (async () => { // you
      await wait(0.6);
      you.face = 1; you.eyes = 'open'; you.mouth = 'flat';
      await tween(you, { armF: 150, head: -6 }, 0.25);
      bubble(you, '…oops.', { dur: 1.2 });
      await wait(1.4);
      await tween(you, { armF: 0, head: 0 }, 0.3);
    })(),
    (async () => { // pigeons
      for (const p of A.pigeons) {
        (async () => {
          await wait(rnd(0, 0.3)); p.flap = 1;
          await tween(p, { hop: rnd(40, 80) }, 0.35, 'out'); await tween(p, { hop: 0 }, 0.6, 'in'); p.flap = 0;
        })();
      }
    })(),
    (async () => { // the passer-by
      const w = walker;
      if (w.x < 40 || w.x > 1560) return;
      w.walking = false; w.bob = 0; w.face = car.x > w.x ? 1 : -1; w.eyes = 'wide'; w.mouth = 'o';
      bubble(w, 'Whoa!', { dur: 0.9 });
      await wait(1.2);
      w.mouth = 'smile';
      await tween(w, { armF: 100, head: -4 }, 0.3);
      const fl = el('circle', { r: 16, fill: '#fff' }, L.fx);
      particle(fl, { x: w.x + w.face * 22, y: w.y - 96, g: 0, life: 0.25 });
    })(),
  ];
  await Promise.all(reactions);

  // 7. Gus
  note('gus', 'Gus storms out');
  caption('Gus storms out of the café: <b>"Rex! Hush!"</b> He drags Rex off to the park early.');
  gus.busy = true;
  await tween(gus, { armF: 10, head: 0 }, 0.15);
  gus.eyes = 'angry'; gus.mouth = 'yell';
  bubble(gus, 'REX!', { yell: true, dur: 0.6 });
  await wait(0.8);
  gus.vis = false;
  openDoor();
  Object.assign(gusOut, { vis: true, x: 500, eyes: 'angry', mouth: 'yell' });
  camTo(560, 560, 1.35, 1.2);
  await gusOut.walkTo(622, 110);
  gusOut.face = 1;
  bubble(gusOut, 'REX! HUSH!', { yell: true, dur: 1.2 });
  barkLoop && barkLoop(); barkLoop = null;
  rex.mood = 'sorry';
  tween(rex, { ear: 40, tail: 50, head: 12 }, 0.25);
  await wait(0.9);
  gusOut.mouth = 'frown';
  await tween(gusOut, { crouch: 8, armF: 55 }, 0.25);
  await wait(0.35);
  A.leashHolder = gusOut;
  await tween(gusOut, { crouch: 0, armF: 25 }, 0.25);
  camTo(380, 560, 1.25, 3);
  const g1 = gusOut.walkTo(-140, 95);
  await wait(0.3);
  rex.walking = true; rex.cadence = 11;
  await Promise.all([g1, tween(rex, { x: -80 }, (rex.x + 80) / 95, 'lin')]);
  rex.walking = false;

  // 8. the alarm gets switched off, and the street settles with the damage still there
  camTo(800, 480, 1.05, 1.8);
  await wait(0.6);
  bubble(driverOut, '*beep beep*', { dur: 0.8 });
  await tween(driverOut, { armF: 80 }, 0.2);
  car.alarm = false; siren();
  await wait(0.9);
  await tween(driverOut, { armF: 10 }, 0.3);
  driverOut.mouth = 'frown';
  await camTo(800, 450, 1, 1.2);
  trail();
  caption('<b>That’s the branch.</b> One bark, five links, and the shattered windshield and broken pot stay on the street for the rest of the day. The dotted line traces the chain you just watched.');
  mode = 'done';
}

function smash(x, y) {
  const { pot, car } = A;
  pot.vis = false;
  flash();
  cam.shake = 18;
  car.bv = 140;
  car.crack(x - car.x, y - car.y);
  car.alarm = true;
  const restAt = (px) => (px > 866 && px < 984 ? 733 : 796);
  for (let i = 0; i < 8; i++) {
    const n = el('path', { d: `M0,0 L${rnd(6, 12)},${rnd(-3, 3)} L${rnd(2, 8)},${rnd(6, 10)} Z`, fill: i % 3 ? '#c8643b' : '#d9774a' }, L.fx);
    const vx = rnd(-220, 60);
    particle(n, { x, y, vx, vy: rnd(-300, -120), vr: rnd(-500, 500), life: Infinity, rest: null, restFn: restAt });
  }
  for (let i = 0; i < 22; i++) {
    const n = el('circle', { r: rnd(2, 5), fill: i % 2 ? '#5a3a24' : '#6e4a2e' }, L.fx);
    particle(n, { x, y, vx: rnd(-260, 200), vy: rnd(-320, -60), life: Infinity, restFn: restAt });
  }
  for (let i = 0; i < 12; i++) {
    const n = el('ellipse', { rx: 4, ry: 2.5, fill: i % 4 ? '#e2403a' : '#3f8f4a' }, L.fx);
    particle(n, { x: x + rnd(-10, 10), y: y - 10, vx: rnd(-90, 90), vy: rnd(-260, -120), g: 220, drag: 1.6, sway: 30, vr: rnd(-200, 200), life: Infinity, restFn: restAt });
  }
  for (let i = 0; i < 10; i++) {
    const n = el('path', { d: 'M0,0 L5,-2 L3,4 Z', fill: '#e8f6ff' }, L.fx);
    particle(n, { x, y, vx: rnd(-200, 200), vy: rnd(-260, -40), vr: rnd(-700, 700), life: 0.8 });
  }
  const pow = el('text', { 'font-size': 54, 'font-weight': 800, fill: '#ffde3b', stroke: '#1f1a17', 'stroke-width': 3, 'text-anchor': 'middle' }, L.fx); pow.textContent = 'SMASH!';
  particle(pow, { x: x - 60, y: y - 70, vx: 0, vy: -40, g: 0, life: 0.9 });
}
function openDoor() {
  A.door.setAttribute('fill', '#3a2418'); A.knob.style.display = 'none';
  setTimeout(() => { A.door.setAttribute('fill', '#2e8f6e'); A.knob.style.display = ''; }, 900 / S.speed);
}
function trail() {
  const pts = [[600, 640, 'you'], [1012, 250, 'cat'], [1030, 700, 'siren'], [500, 560, 'gus']];
  const g = el('g', { opacity: 0 }, L.fx);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const mx = (x1 + x2) / 2 + (y2 - y1) * 0.25, my = (y1 + y2) / 2 - (x2 - x1) * 0.25;
    el('path', { d: `M${x1},${y1} Q${mx},${my} ${x2},${y2}`, stroke: '#ff8a3d', 'stroke-width': 4, 'stroke-dasharray': '2 10', 'stroke-linecap': 'round', fill: 'none' }, g);
  }
  pts.forEach(([x, y], i) => {
    el('circle', { cx: x, cy: y, r: 17, fill: '#ff8a3d', stroke: '#fff', 'stroke-width': 3 }, g);
    const t = el('text', { x, y: y + 7, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 700, fill: '#1f1a17' }, g); t.textContent = i + 1;
  });
  const st = { o: 0 };
  S.things.push({ g, render() { g.style.opacity = st.o; } });
  tween(st, { o: 1 }, 0.8);
}

// ── main loop ────────────────────────────────────────────────────────
let last = performance.now();
function frame(now) {
  const raw = Math.min(0.05, (now - last) / 1000);
  last = now;
  const dt = raw * S.speed * S.slow;
  S.T += dt;
  for (let i = S.tweens.length - 1; i >= 0; i--) {
    const tw = S.tweens[i];
    const p = Math.min(1, (S.T - tw.t0) / tw.dur), k = tw.e(p);
    for (const key in tw.to) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * k;
    if (p >= 1) { S.tweens.splice(i, 1); tw.res(); }
  }
  for (let i = S.waits.length - 1; i >= 0; i--) if (S.waits[i].at <= S.T) { const w = S.waits[i]; S.waits.splice(i, 1); w.res(); }
  S.updaters = S.updaters.filter((u) => !u.dead && u(dt) !== false);
  for (const t of S.things) if (t.tick) t.tick(dt);
  for (let i = S.parts.length - 1; i >= 0; i--) {
    const p = S.parts[i];
    p.age += dt;
    if (!p.still) {
      p.vy += p.g * dt;
      if (p.drag) { p.vx *= Math.exp(-p.drag * dt); p.vy *= Math.exp(-p.drag * dt * 0.5); }
      p.x += p.vx * dt + (p.sway ? Math.sin(p.age * 5) * p.sway * dt : 0);
      p.y += p.vy * dt; p.rot += p.vr * dt;
      const rest = p.restFn ? p.restFn(p.x) : p.rest;
      if (rest != null && p.y >= rest && p.vy > 0) {
        p.y = rest; p.vy = -p.vy * 0.25; p.vx *= 0.5; p.vr *= 0.4;
        if (Math.abs(p.vy) < 40) { p.still = true; }
      }
    }
    p.node.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)})`);
    if (p.life !== Infinity) {
      p.node.style.opacity = clamp((p.life - p.age) / 0.35, 0, 1);
      if (p.age >= p.life) { p.node.remove(); S.parts.splice(i, 1); }
    }
  }
  for (const t of S.things) t.render();
  // camera
  cam.shake *= Math.exp(-dt * 7);
  const z = Math.max(1, cam.z), hw = 800 / z, hh = 450 / z;
  const cx = clamp(cam.x, hw, 1600 - hw) + rnd(-1, 1) * cam.shake, cy = clamp(cam.y, hh, 900 - hh) + rnd(-1, 1) * cam.shake;
  L.world.setAttribute('transform', `translate(800 450) scale(${z.toFixed(3)}) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})`);
  const m = 450 + Math.floor(S.T / 4);
  $('clock').textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  requestAnimationFrame(frame);
}

function start() {
  S.run++;
  S.T = 0; S.slow = 1; S.tweens = []; S.waits = []; S.updaters = []; S.things = []; S.parts = [];
  Object.assign(cam, { x: 800, y: 450, z: 1, shake: 0 });
  barkLoop = null; mode = 'idle';
  $('menu').hidden = true; $('ribbon').textContent = '';
  caption('It’s 7:30 on Maple Street. Everyone is going about their morning. <b>Click Rex</b>, the dog tied up outside the café.');
  build();
  ambient();
  hotspot();
}

$('do-bark').addEventListener('click', () => { if (mode === 'idle') chain(); });
document.addEventListener('click', (e) => { if (!$('menu').hidden && !$('menu').contains(e.target)) $('menu').hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('menu').hidden = true; });
$('replay').addEventListener('click', start);
document.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => {
  S.speed = +b.dataset.speed;
  document.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('on', x === b));
}));

start();
requestAnimationFrame(frame);
window.__slice = { S, A: () => A, cam };
