// world/rigs.js: paper-cutout puppets. People have shoulders, elbows, hips and knees; animals and
// vehicles have their own parts. Everything is drawn facing right; face = -1 mirrors it.
import { W, el, shade, rnd, tween, Thing } from './core.js';

// ── people ───────────────────────────────────────────────────────────
const HAIR = {
  short: { front: 'M-15,-3 Q-15,-17 0,-17 Q13,-17 15,-6 Q4,-11 -6,-8 Q-12,-6 -15,-3 Z' },
  messy: { front: 'M-16,-2 L-17,-12 L-11,-14 L-9,-20 L-2,-17 L3,-22 L8,-16 L15,-15 L15,-6 Q4,-11 -6,-8 Q-12,-6 -16,-2 Z' },
  cap: { front: 'M-16,-4 Q-15,-19 1,-18 Q14,-17 16,-7 L24,-4 Q10,-1 -16,-4 Z', fc: '#6b4a2f', extra: 'M-15,-3 Q-16,6 -10,8 Q-11,2 -9,-2 Z', ec: '#d7d2c8' },
  ballcap: { front: 'M-15,-4 Q-15,-19 1,-19 Q14,-18 15,-6 L27,-5 Q14,-2 -15,-4 Z', fc: '#2f5fd0' },
  chauffeur: { front: 'M-15,-5 L-14,-20 L13,-20 L15,-5 Z M3,-6 L23,-4 L3,-1 Z', fc: '#1d2433' },
  hood: { back: 'M-19,4 Q-22,-22 0,-22 Q20,-22 19,0 L19,16 L-19,16 Z', bc: '#ff8a3d', front: 'M-15,-4 Q-14,-16 0,-16 Q12,-16 15,-7 Q4,-10 -15,-4 Z' },
  bun: { back: 'M-20,-12 a7,7 0 1,0 14,0 a7,7 0 1,0 -14,0 Z', front: 'M-15,-2 Q-15,-17 1,-16 Q12,-15 14,-6 Q2,-12 -15,-2 Z' },
  pony: { back: 'M-14,-8 Q-28,-2 -24,18 Q-18,8 -12,0 Z', front: 'M-15,-1 Q-15,-18 1,-17 Q13,-16 15,-5 Q3,-12 -15,-1 Z' },
  long: { back: 'M-16,-6 Q-20,14 -14,24 L4,24 Q-6,10 -6,-2 Z', front: 'M-15,-1 Q-15,-18 1,-17 Q13,-16 15,-5 Q3,-12 -15,-1 Z' },
  bob: { back: 'M-17,-4 Q-19,10 -12,14 L8,14 Q2,6 2,-4 Z', front: 'M-16,0 Q-16,-18 1,-17 Q14,-16 15,-4 Q3,-12 -16,0 Z' },
  bald: { front: 'M-15,-2 Q-16,6 -11,9 Q-12,2 -10,-3 Z' },
  helmet: { front: 'M-17,-3 Q-16,-22 1,-21 Q16,-20 17,-6 L26,-3 Q12,0 -17,-3 Z M-6,-21 L-2,-26 L2,-21 Z', fc: '#d9342b' },
  curly: { front: 'M-15,-2 a5,5 0 0,1 2,-9 a5,5 0 0,1 7,-6 a5,5 0 0,1 8,-1 a5,5 0 0,1 7,4 a5,5 0 0,1 0,8 Q4,-9 -6,-7 Q-11,-5 -15,-2 Z' },
};
const MOUTH = {
  flat: { d: 'M6,7 L11,7' }, smile: { d: 'M5,6 Q8.5,10 12,6' }, grin: { d: 'M4,5 L13,5 Q11,11 8,11 Q5,11 4,5 Z', fill: '#fff' },
  frown: { d: 'M5,9 Q8.5,5 12,9' }, o: { d: 'M7,5 Q10,5 10,8 Q10,11 7,11 Q5,11 5,8 Q5,5 7,5 Z', fill: '#4a2a20' },
  yell: { d: 'M4,4 L14,4 L12,12 L6,12 Z', fill: '#4a2a20' }, talk: { d: 'M5,6 L12,6 L10,9 L7,9 Z', fill: '#4a2a20' },
};
function drawEyes(g, kind) {
  g.textContent = '';
  const dot = (cx, cy, r = 2.3) => el('circle', { cx, cy, r, fill: '#222' }, g);
  if (kind === 'closed') el('path', { d: 'M3,-2 Q6,0 9,-2', stroke: '#222', 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' }, g);
  else if (kind === 'happy') el('path', { d: 'M3,-1 Q6,-5 9,-1', stroke: '#222', 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' }, g);
  else if (kind === 'wide') { el('circle', { cx: 7, cy: -3, r: 4.2, fill: '#fff', stroke: '#222', 'stroke-width': 1.3 }, g); dot(8, -3, 1.8); }
  else if (kind === 'angry') { dot(7, -2); el('path', { d: 'M2,-9 L11,-5', stroke: '#222', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, g); }
  else if (kind === 'sad') { dot(7, -1); el('path', { d: 'M3,-6 L11,-8', stroke: '#222', 'stroke-width': 2, 'stroke-linecap': 'round' }, g); }
  else if (kind === 'down') dot(7, 0);
  else if (kind === 'up') dot(7, -4);
  else if (kind === 'x') el('path', { d: 'M4,-5 L10,1 M10,-5 L4,1', stroke: '#222', 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
  else dot(7, -2);
}

/**
 * A person. Angles are in degrees: arm / leg = forward raise at the shoulder / hip,
 * elbow = forward bend of the forearm, knee = backward bend of the shin.
 * o: { skin, shirt, pants, hair, hairColor, shoe, tie, apron, coat, bag, mailbag, vest, beard, glasses, cup, phone, folder, voice, kid }
 */
export class Person extends Thing {
  constructor(parent, o) {
    super(el('g', {}, parent));
    Object.assign(this, { armF: 0, armB: 0, elbowF: 12, elbowB: 12, legF: 0, legB: 0, kneeF: 0, kneeB: 0, head: 0, lean: 0, crouch: 0,
      walking: false, phase: 0, gait: 1, cadence: 9.5, eyes: 'open', mouth: 'flat', o, talking: 0 });
    if (o.kid) this.s = 0.72;
    const body = (this.body = el('g', {}, this.g));
    const shirtB = shade(o.shirt), pantsB = shade(o.pants);
    const leg = (fill) => {
      const hip = el('g', {}, body);
      el('rect', { x: -6.5, y: -2, width: 13, height: 27, rx: 6, fill }, hip);
      const knee = el('g', { transform: 'translate(0 23)' }, hip);
      el('rect', { x: -5.5, y: -2, width: 11, height: 25, rx: 5, fill }, knee);
      el('ellipse', { cx: 4, cy: 23, rx: 9, ry: 4.5, fill: o.shoe || '#2b2b2b' }, knee);
      hip._knee = knee; return hip;
    };
    const arm = (fill) => {
      const sh = el('g', {}, body);
      el('rect', { x: -4.5, y: -3, width: 9.5, height: 23, rx: 4.7, fill }, sh);
      const elb = el('g', { transform: 'translate(0 19)' }, sh);
      el('rect', { x: -4, y: -2, width: 8.5, height: 21, rx: 4.2, fill: o.sleeve === 'short' ? o.skin : fill }, elb);
      const hand = el('g', { transform: 'translate(0 20)' }, elb);
      el('circle', { cx: 0, cy: 0, r: 5.4, fill: o.glove || o.skin }, hand);
      sh._elb = elb; sh._hand = hand; return sh;
    };
    this.gLegB = leg(pantsB);
    this.gArmB = arm(shirtB);
    this.gLegF = leg(o.pants);
    // torso
    this.gTorso = el('g', {}, body);
    const T = this.gTorso;
    if (o.coat) el('path', { d: 'M-16,-92 L16,-92 L19,-28 L-19,-28 Z', fill: o.coat }, T);
    el('rect', { x: -15, y: -94, width: 30, height: 54, rx: 11, fill: o.shirt }, T);
    if (o.overalls) { el('rect', { x: -13, y: -70, width: 26, height: 30, rx: 5, fill: o.overalls }, T); el('path', { d: 'M-9,-70 L-7,-92 M9,-70 L7,-92', stroke: o.overalls, 'stroke-width': 4 }, T); }
    if (o.apron) el('path', { d: 'M-12,-80 L12,-80 L14,-34 L-14,-34 Z', fill: o.apron }, T);
    if (o.vest) { el('path', { d: 'M-15,-90 L-3,-90 L-3,-42 L-15,-42 Z M15,-90 L3,-90 L3,-42 L15,-42 Z', fill: o.vest }, T); el('rect', { x: -15, y: -62, width: 30, height: 4, fill: '#e8e84a' }, T); }
    if (o.tie) el('path', { d: 'M8,-90 L12,-90 L11,-62 L9,-60 Z', fill: o.tie }, T);
    if (o.mailbag) { el('path', { d: 'M-12,-92 L14,-50', stroke: '#6b4a2f', 'stroke-width': 4 }, T); el('rect', { x: -24, y: -60, width: 18, height: 20, rx: 4, fill: o.mailbag }, T); }
    if (o.bag) el('rect', { x: -22, y: -64, width: 14, height: 18, rx: 3, fill: o.bag }, T);
    if (o.badge) el('circle', { cx: 7, cy: -82, r: 3.5, fill: o.badge }, T);
    // head
    const head = (this.gHead = el('g', {}, body));
    el('rect', { x: -4, y: 8, width: 8, height: 8, fill: o.skin }, head);
    const H = HAIR[o.hair] || HAIR.short;
    this.gHairB = el('path', { d: H.back || '', fill: H.bc || o.hairColor }, head);
    el('circle', { cx: 0, cy: 0, r: 15, fill: o.skin }, head);
    el('circle', { cx: 3, cy: 5, r: 3, fill: '#e8806a', opacity: 0.25 }, head);
    if (o.beard) el('path', { d: 'M-6,4 Q-2,18 8,15 Q15,12 14,4 Q8,10 -6,4 Z', fill: o.beard }, head);
    this.gHairF = el('path', { d: H.front, fill: H.fc || o.hairColor }, head);
    this.gHairE = el('path', { d: H.extra || '', fill: H.ec || o.hairColor }, head);
    this.gEyes = el('g', {}, head);
    if (o.glasses) el('path', { d: 'M2,-6 h10 v7 h-10 Z M-6,-3 L2,-3', stroke: '#222', 'stroke-width': 1.6, fill: 'none' }, head);
    this.gMouth = el('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', stroke: '#4a2a20', 'stroke-width': 2.2 }, head);
    this.gArmF = arm(o.shirt);
    this.hand = this.gArmF._hand;
    if (o.cup) this.holding('cup');
    if (o.phone) this.holding('phone');
    if (o.folder) this.holding('folder');
    this._eyes = this._mouth = null;
  }
  /** Put something in the front hand: cup, phone, folder, letter, paper, squeegee, mic, none. */
  holding(what) {
    if (this.gHeld) this.gHeld.remove();
    this.gHeld = null; this.held = what;
    if (!what || what === 'none') return;
    const g = (this.gHeld = el('g', {}, this.hand));
    if (what === 'cup') { el('rect', { x: -1, y: -9, width: 11, height: 12, rx: 2, fill: '#fff' }, g); el('rect', { x: -1, y: -9, width: 11, height: 3, fill: '#7a4a2a' }, g); }
    if (what === 'phone') el('rect', { x: -4, y: -4, width: 8, height: 13, rx: 2, fill: '#222' }, g);
    if (what === 'folder') el('rect', { x: -2, y: -14, width: 18, height: 22, rx: 2, fill: '#3f6fb5' }, g);
    if (what === 'letter' || what === 'note') el('rect', { x: -2, y: -8, width: 16, height: 11, fill: what === 'note' ? '#ffd1dc' : '#fff', stroke: '#999' }, g);
    if (what === 'paper') { el('rect', { x: -4, y: -18, width: 24, height: 28, fill: '#f4f1e6', stroke: '#aaa' }, g); el('path', { d: 'M0,-12 h16 M0,-6 h16 M0,0 h12', stroke: '#999' }, g); }
    if (what === 'squeegee') { el('rect', { x: -1.5, y: -30, width: 3, height: 32, fill: '#888' }, g); el('rect', { x: -10, y: -34, width: 20, height: 5, rx: 2, fill: '#333' }, g); }
    if (what === 'mic') { el('rect', { x: -2, y: -14, width: 4, height: 16, fill: '#333' }, g); el('circle', { cx: 0, cy: -16, r: 5, fill: '#555' }, g); }
    if (what === 'wrench') el('path', { d: 'M-2,-24 L2,-24 L2,4 L-2,4 Z M-6,-30 L6,-30 L6,-22 L-6,-22 Z', fill: '#9aa' }, g);
    if (what === 'sign') { el('rect', { x: -2, y: -60, width: 4, height: 62, fill: '#8a6a4a' }, g); el('rect', { x: -26, y: -84, width: 52, height: 30, rx: 3, fill: '#fff', stroke: '#2f5fd0', 'stroke-width': 3 }, g); }
    if (what === 'money') el('rect', { x: -6, y: -6, width: 18, height: 10, rx: 1, fill: '#7cc47c', stroke: '#3a7a3a' }, g);
    if (what === 'briefcase') { el('rect', { x: -14, y: 2, width: 28, height: 20, rx: 3, fill: '#4a3226', stroke: '#2a1a12' }, g); el('path', { d: 'M-5,2 v-4 h10 v4', stroke: '#2a1a12', 'stroke-width': 2, fill: 'none' }, g); }
    if (what === 'ukulele') { el('rect', { x: -2, y: -34, width: 4, height: 26, fill: '#6b4a2f' }, g); el('ellipse', { cx: 0, cy: -2, rx: 9, ry: 11, fill: '#d99a4e', stroke: '#8a5a2b' }, g); el('circle', { cx: 0, cy: -4, r: 3, fill: '#5a3a1a' }, g); }
    if (what === 'cards') for (let i = 0; i < 3; i++) el('rect', { x: -6 + i * 4, y: -10 - i, width: 9, height: 13, rx: 1.5, fill: '#fff', stroke: '#c33', transform: `rotate(${(i - 1) * 14})` }, g);
    if (what === 'clipboard') { el('rect', { x: -2, y: -16, width: 18, height: 24, rx: 2, fill: '#b5895a' }, g); el('rect', { x: 1, y: -12, width: 12, height: 16, fill: '#fff' }, g); }
    if (what === 'tray') { el('rect', { x: -6, y: -4, width: 44, height: 4, fill: '#888' }, g); for (let i = 0; i < 5; i++) el('rect', { x: -4 + i * 8, y: -12, width: 6, height: 8, rx: 1, fill: '#fff', stroke: '#7a4a2a' }, g); }
    if (what === 'umbrella') { el('rect', { x: -1.5, y: -40, width: 3, height: 44, fill: '#333' }, g); el('path', { d: 'M-1,4 q0,6 6,6', stroke: '#333', 'stroke-width': 3, fill: 'none' }, g); el('path', { d: 'M-5,-40 L0,-12 L5,-40 Z', fill: '#2f5fd0' }, g); }
    if (what === 'sandwich') el('rect', { x: -2, y: -6, width: 20, height: 9, rx: 3, fill: '#e8b04a', stroke: '#a33' }, g);
    if (what === 'badge') el('rect', { x: -4, y: -6, width: 10, height: 13, rx: 2, fill: '#f5d061', stroke: '#8a6a1a' }, g);
  }
  /** Restyle the hair (a hood coming off, a cap going on). */
  setHair(kind, color = this.o.hairColor) {
    const H = HAIR[kind] || HAIR.short;
    this.o.hair = kind; this.o.hairColor = color;
    this.gHairB.setAttribute('d', H.back || ''); this.gHairB.setAttribute('fill', H.bc || color);
    this.gHairF.setAttribute('d', H.front); this.gHairF.setAttribute('fill', H.fc || color);
    this.gHairE.setAttribute('d', H.extra || ''); this.gHairE.setAttribute('fill', H.ec || color);
  }
  top() { return { x: this.x + this.face * 3 * this.s, y: this.y - (138 - this.crouch) * this.s }; }
  mouthAt() { return { x: this.x + this.face * 11 * this.s, y: this.y - (103 - this.crouch) * this.s }; }
  handAt() { return { x: this.x + this.face * 20 * this.s, y: this.y - (60 - this.crouch) * this.s }; }
  tick(dt) { if (this.walking) this.phase += dt * this.cadence; if (this.talking > 0) this.talking -= dt; }
  render() {
    let { armF, armB, legF, legB, kneeF, kneeB, elbowF, elbowB } = this;
    if (this.walking) {
      const s = Math.sin(this.phase), c = Math.cos(this.phase), g = this.gait;
      legF += s * 26 * g; legB -= s * 26 * g;
      kneeF += Math.max(0, c) * 38 * g; kneeB += Math.max(0, -c) * 38 * g;
      armF -= s * 22 * g; armB += s * 22 * g;
      if (g > 1.2) { elbowF += 55; elbowB += 55; }
      this.bob = Math.abs(c) * 3 * g;
    }
    if (!this.base()) return;
    this.body.setAttribute('transform', `translate(0 ${this.crouch.toFixed(1)}) rotate(${this.lean.toFixed(1)} 0 -46)`);
    this.gLegF.setAttribute('transform', `translate(3 -46) rotate(${(-legF).toFixed(1)})`);
    this.gLegB.setAttribute('transform', `translate(-3 -46) rotate(${(-legB).toFixed(1)})`);
    this.gLegF._knee.setAttribute('transform', `translate(0 23) rotate(${kneeF.toFixed(1)})`);
    this.gLegB._knee.setAttribute('transform', `translate(0 23) rotate(${kneeB.toFixed(1)})`);
    this.gArmF.setAttribute('transform', `translate(2 -87) rotate(${(-armF).toFixed(1)})`);
    this.gArmB.setAttribute('transform', `translate(-2 -87) rotate(${(-armB).toFixed(1)})`);
    this.gArmF._elb.setAttribute('transform', `translate(0 19) rotate(${(-elbowF).toFixed(1)})`);
    this.gArmB._elb.setAttribute('transform', `translate(0 19) rotate(${(-elbowB).toFixed(1)})`);
    this.gHead.setAttribute('transform', `translate(2 -110) rotate(${this.head.toFixed(1)})`);
    if (this._eyes !== this.eyes) { this._eyes = this.eyes; drawEyes(this.gEyes, this.eyes); }
    const m = this.talking > 0 ? (Math.floor(W.T * 12) % 2 ? 'talk' : this.mouth === 'talk' ? 'flat' : this.mouth) : this.mouth;
    if (this._mouth !== m) { this._mouth = m; const d = MOUTH[m] || MOUTH.flat; this.gMouth.setAttribute('d', d.d); this.gMouth.setAttribute('fill', d.fill || 'none'); }
  }
  pose(p, dur = 0.25, e = 'io') { return tween(this, p, dur, e); }
  rest(dur = 0.3) { return tween(this, { armF: 0, armB: 0, elbowF: 12, elbowB: 12, legF: 0, legB: 0, kneeF: 0, kneeB: 0, head: 0, lean: 0, crouch: 0 }, dur); }
  sit() { Object.assign(this, { legF: 85, legB: 80, kneeF: -85, kneeB: -80, crouch: 22 }); }
}

// ── animals ──────────────────────────────────────────────────────────
export class Dog extends Thing {
  constructor(parent, o = {}) {
    super(el('g', {}, parent));
    Object.assign(this, { head: 0, jaw: 0, ear: 0, tail: -20, wag: 4, wagAmp: 18, walking: false, phase: 0, cadence: 14, gait: 1, mood: 'happy', hopY: 0, lean: 0 });
    const g = this.g, fur = o.fur || '#c0803f', dark = shade(fur, 0.7);
    const leg = (x, fill) => { const lg = el('g', {}, g); el('rect', { x: -4, y: 0, width: 8, height: 22, rx: 3, fill }, lg); el('ellipse', { cx: 2, cy: 22, rx: 5, ry: 3, fill }, lg); lg._x = x; return lg; };
    this.legs = [leg(-20, dark), leg(16, dark)];
    this.gTail = el('g', {}, g);
    el('path', { d: 'M0,0 Q-14,-8 -10,-24', stroke: fur, 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round' }, this.gTail);
    this.gBody = el('g', {}, g);
    el('ellipse', { cx: 0, cy: -31, rx: 31, ry: 14, fill: fur }, this.gBody);
    el('ellipse', { cx: -4, cy: -24, rx: 18, ry: 6, fill: '#ffffff', opacity: 0.18 }, this.gBody);
    this.legs.push(leg(-12, fur), leg(24, fur));
    el('rect', { x: 16, y: -46, width: 8, height: 16, rx: 3, fill: '#d33' }, g);
    const head = (this.gHead = el('g', {}, g));
    el('path', { d: 'M-4,-10 Q-16,-2 -12,14 Q-6,10 0,0 Z', fill: dark }, head);
    el('circle', { cx: 0, cy: 0, r: 13, fill: fur }, head);
    this.gJaw = el('g', {}, head);
    el('path', { d: 'M0,0 L15,0 L13,5 L0,5 Z', fill: shade(fur, 0.85) }, this.gJaw);
    el('path', { d: 'M5,1 L13,1', stroke: '#e86a7a', 'stroke-width': 2.5 }, this.gJaw);
    el('ellipse', { cx: 12, cy: 3, rx: 10, ry: 6.5, fill: shade(fur, 1.15) }, head);
    el('circle', { cx: 21, cy: 0.5, r: 3.6, fill: '#222' }, head);
    this.gEye = el('g', {}, head);
    this.gEar = el('g', {}, head);
    el('path', { d: 'M0,0 Q-11,5 -9,19 Q-2,15 3,2 Z', fill: dark }, this.gEar);
    this.gMouthItem = el('g', { transform: 'translate(20 6)' }, head);
    this._mood = null;
  }
  top() { return { x: this.x + this.face * 26, y: this.y - 82 }; }
  mouthAt() { return { x: this.x + this.face * 50, y: this.y - 44 - this.hopY }; }
  collar() { return { x: this.x + this.face * 20, y: this.y - 38 - this.hopY }; }
  carry(what) {
    this.gMouthItem.textContent = '';
    if (what === 'rocket') { el('rect', { x: -2, y: -4, width: 26, height: 7, rx: 3, fill: '#e2403a' }, this.gMouthItem); el('path', { d: 'M24,-5 L32,0 L24,5 Z', fill: '#f5b83d' }, this.gMouthItem); }
    if (what === 'sandwich') el('rect', { x: 0, y: -3, width: 18, height: 8, rx: 2, fill: '#e8b04a' }, this.gMouthItem);
  }
  tick(dt) { if (this.walking) this.phase += dt * this.cadence; }
  render() {
    this.bob = this.hopY + (this.walking ? Math.abs(Math.sin(this.phase)) * 4 : 0);
    if (!this.base()) return;
    this.legs.forEach((lg, i) => {
      const sw = this.walking ? Math.sin(this.phase + (i % 2 ? Math.PI : 0)) * 32 : 0;
      lg.setAttribute('transform', `translate(${lg._x} -22) rotate(${sw.toFixed(1)})`);
    });
    const tail = this.tail + Math.sin(W.T * this.wag * Math.PI) * this.wagAmp;
    this.gTail.setAttribute('transform', `translate(-28 -36) rotate(${tail.toFixed(1)})`);
    this.gHead.setAttribute('transform', `translate(28 -46) rotate(${this.head.toFixed(1)})`);
    this.gJaw.setAttribute('transform', `translate(7 7) rotate(${this.jaw.toFixed(1)})`);
    this.gEar.setAttribute('transform', `translate(-5 -9) rotate(${this.ear.toFixed(1)})`);
    if (this._mood !== this.mood) {
      this._mood = this.mood; this.gEye.textContent = '';
      if (this.mood === 'sleep') el('path', { d: 'M1,-4 Q4,-2 7,-4', stroke: '#222', 'stroke-width': 2, fill: 'none' }, this.gEye);
      else el('circle', { cx: 4, cy: -4, r: 2.3, fill: '#222' }, this.gEye);
      if (this.mood === 'offended') el('path', { d: 'M-2,-11 L9,-7', stroke: '#5a3416', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, this.gEye);
      if (this.mood === 'sorry') el('path', { d: 'M-1,-7 L9,-10', stroke: '#5a3416', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, this.gEye);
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
export class Cat extends Thing {
  constructor(parent) {
    super(el('g', {}, parent));
    Object.assign(this, { puff: 0, tail: 0, ear: 0, eyes: 'closed', asleep: true, walking: false, phase: 0, cadence: 12, stretch: 0 });
    const fur = '#8c919b';
    this.gPuff = el('g', {}, this.g);
    this.gSpikes = el('path', { d: spikes(0, -11, 27, 17, 18), fill: shade(fur, 0.9) }, this.gPuff);
    this.legs = [-10, 8].map((x) => { const l = el('rect', { x: x - 2.5, y: -6, width: 5, height: 10, rx: 2, fill: shade(fur, 0.85) }, this.gPuff); l._x = x; return l; });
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
  top() { return { x: this.x, y: this.y - 44 }; }
  tick(dt) { if (this.walking) this.phase += dt * this.cadence; }
  render() {
    if (!this.base()) return;
    const k = 1 + this.puff * 0.32;
    this.gPuff.setAttribute('transform', `translate(0 -10) scale(${k.toFixed(3)}) translate(0 ${(10 - (this.walking || !this.asleep ? 6 : 0)).toFixed(1)})`);
    this.gSpikes.style.opacity = this.puff;
    this.legs.forEach((l, i) => { const sw = this.walking ? Math.sin(this.phase + i * Math.PI) * 25 : 0; l.setAttribute('transform', `rotate(${sw.toFixed(1)} ${l._x} -6)`); l.style.display = this.asleep && !this.walking ? 'none' : ''; });
    const breathe = this.asleep ? Math.sin(W.T * 2.2) * 6 : Math.sin(W.T * 3) * 10;
    this.gTail.setAttribute('transform', `translate(-16 -5) rotate(${(this.tail + breathe).toFixed(1)})`);
    this.gHead.setAttribute('transform', `translate(14 -18) rotate(${this.asleep ? 12 : 0})`);
    this.gEars.setAttribute('transform', `translate(0 ${this.ear.toFixed(1)})`);
    if (this._eyes !== this.eyes) {
      this._eyes = this.eyes; this.gEyes.textContent = '';
      if (this.eyes === 'closed') el('path', { d: 'M-1,-1 Q1.5,1.5 4,-1 M4.5,-1 Q6.5,1.5 8.5,-1', stroke: '#333', 'stroke-width': 1.5, fill: 'none' }, this.gEyes);
      else for (const cx of [0.5, 6.5]) { el('circle', { cx, cy: -1, r: 3, fill: '#f6e56b', stroke: '#333', 'stroke-width': 1 }, this.gEyes); el('rect', { x: cx - 0.6, y: -3.4, width: 1.2, height: 4.8, fill: '#111' }, this.gEyes); }
    }
  }
}

export class Pigeon extends Thing {
  constructor(parent, x, y) {
    super(el('g', {}, parent));
    Object.assign(this, { x, y, hop: 0, flap: 0, peck: 0, seed: Math.random() * 10, flying: false });
    el('ellipse', { cx: 0, cy: -8, rx: 11, ry: 7, fill: '#8d93a3' }, this.g);
    this.gWing = el('path', { d: 'M-6,-12 Q4,-26 10,-10 Z', fill: '#6f7586' }, this.g);
    this.gHead = el('g', {}, this.g);
    el('circle', { cx: 0, cy: 0, r: 5, fill: '#7e8496' }, this.gHead);
    el('circle', { cx: -1, cy: 3, r: 3, fill: '#5fa58a', opacity: 0.7 }, this.gHead);
    el('path', { d: 'M4,-1 L9,1 L4,2 Z', fill: '#e0a24a' }, this.gHead);
    el('circle', { cx: 2, cy: -1, r: 1.2, fill: '#222' }, this.gHead);
    el('path', { d: 'M-10,-6 L-18,-2 L-10,-3 Z', fill: '#6f7586' }, this.g);
  }
  render() {
    this.bob = this.hop;
    if (!this.base()) return;
    const p = this.flying ? 0 : Math.max(0, Math.sin(W.T * 1.3 + this.seed) - 0.85) * 40;
    this.gHead.setAttribute('transform', `translate(10 -14) rotate(${(p + this.peck).toFixed(1)})`);
    const f = this.flap ? Math.sin(W.T * 40 + this.seed) * 55 * this.flap : 0;
    this.gWing.setAttribute('transform', `rotate(${f.toFixed(1)} 2 -12)`);
  }
}

// ── vehicles ─────────────────────────────────────────────────────────
// Drawn facing left (front at -x). Origin: ground under the middle. face = -1 to drive right.
const KIND = {
  car: { len: 182, wheels: [-110, 100] },
  van: { len: 160, wheels: [-95, 100] },
  truck: { len: 200, wheels: [-130, 60, 130] },
  armored: { len: 190, wheels: [-120, 70, 125] },
  fire: { len: 240, wheels: [-160, 90, 160] },
  bus: { len: 250, wheels: [-170, 170] },
  tow: { len: 190, wheels: [-120, 110] },
};
export class Vehicle extends Thing {
  constructor(parent, kind = 'car', o = {}) {
    super(el('g', {}, parent));
    const K = KIND[kind];
    Object.assign(this, { kind, b: 0, bv: 0, alarm: false, siren: false, wheelA: 0, lastX: null, o, mast: 0, doorsOpen: 0, texts: [] });
    const color = o.color || '#f7f5ef', line = shade(color, 0.6), glass = '#9fd0ea';
    el('ellipse', { cx: 0, cy: 0, rx: K.len + 6, ry: 9, fill: '#0003' }, this.g);
    const B = (this.gBody = el('g', {}, this.g));
    this.gHeadGlow = el('circle', { cx: -K.len + 4, cy: -52, r: 34, fill: '#ffe46b', opacity: 0 });
    this.gTailGlow = el('circle', { cx: K.len - 2, cy: -53, r: 30, fill: '#ff4a3a', opacity: 0 });
    const txt = (x, y, s, fill, t, w = 700) => { const e = el('text', { x, y, 'text-anchor': 'middle', 'font-size': s, 'font-weight': w, fill, 'font-family': 'Space Grotesk, sans-serif' }, B); e.textContent = t; e._x = x; this.texts.push(e); return e; };
    if (kind === 'car') {
      el('path', { d: 'M-182,-15 L-182,-50 Q-180,-63 -162,-65 L-67,-69 L-19,-120 L93,-120 L136,-69 L172,-64 Q184,-60 182,-15 Z', fill: color, stroke: line, 'stroke-width': 2 }, B);
      el('path', { d: 'M-60,-69 L-16,-114 L32,-114 L32,-69 Z', fill: glass, stroke: '#566', 'stroke-width': 1.5 }, B);
      el('path', { d: 'M40,-69 L40,-114 L90,-114 L128,-69 Z', fill: glass, stroke: '#566', 'stroke-width': 1.5 }, B);
      el('path', { d: 'M-40,-75 L-12,-104', stroke: '#fff', 'stroke-width': 4, opacity: 0.6 }, B);
      if (o.campaign) {
        el('rect', { x: -180, y: -50, width: 360, height: 9, fill: '#2f5fd0' }, B);
        el('circle', { cx: -44, cy: -34, r: 15, fill: '#ffe4c4', stroke: '#2f5fd0', 'stroke-width': 3 }, B);
        el('path', { d: 'M-55,-38 Q-44,-56 -32,-38 Q-36,-46 -44,-46 Q-52,-46 -55,-38 Z', fill: '#7a3b1e' }, B);
        el('path', { d: 'M-49,-28 Q-44,-24 -39,-28', stroke: '#7a3b1e', 'stroke-width': 1.6, fill: 'none' }, B);
        txt(22, -22, 22, '#2f5fd0', 'PELL', 800).setAttribute('letter-spacing', 2);
      }
    } else if (kind === 'van') {
      el('path', { d: 'M-160,-15 L-160,-70 Q-158,-112 -118,-118 L160,-118 L160,-15 Z', fill: color, stroke: line, 'stroke-width': 2 }, B);
      el('path', { d: 'M-152,-72 Q-148,-104 -118,-108 L-96,-108 L-96,-72 Z', fill: glass, stroke: '#566' }, B);
      el('rect', { x: -60, y: -100, width: 200, height: 48, rx: 6, fill: '#e2403a' }, B);
      txt(40, -64, 32, '#fff', 'CHANNEL 6', 800);
      this.gMast = el('g', { transform: 'translate(90 -118)' }, B);
      this.gMastPole = el('rect', { x: -4, y: -20, width: 8, height: 20, fill: '#999' }, this.gMast);
      this.gDish = el('g', {}, this.gMast);
      el('path', { d: 'M-18,-6 Q0,-22 18,-6 Z', fill: '#ddd', stroke: '#888' }, this.gDish);
    } else if (kind === 'truck' || kind === 'armored') {
      const box = kind === 'truck' ? (o.color || '#f5f0e0') : '#7c8590';
      el('path', { d: 'M-200,-15 L-200,-80 Q-198,-112 -165,-115 L-120,-115 L-120,-15 Z', fill: kind === 'truck' ? '#e2403a' : '#59616b', stroke: '#333', 'stroke-width': 2 }, B);
      el('path', { d: 'M-192,-80 Q-188,-104 -165,-106 L-140,-106 L-140,-80 Z', fill: glass, stroke: '#566' }, B);
      el('rect', { x: -118, y: -165, width: 318, height: 150, rx: 6, fill: box, stroke: '#333', 'stroke-width': 2 }, B);
      if (kind === 'truck') { txt(40, -100, 28, '#e2403a', "HAL'S", 800); txt(40, -66, 28, '#2f5fd0', 'FIREWORKS', 800); for (const [x, y] of [[-80, -140], [150, -140], [-70, -40], [160, -45]]) txt(x, y, 22, '#f5b83d', '★'); }
      else {
        txt(40, -95, 22, '#e8e8e8', 'MAPLE SECURE', 800);
        el('rect', { x: 0, y: -80, width: 80, height: 40, fill: '#6b737d' }, B);
        this.gDoors = el('g', { transform: 'translate(200 -165)' }, B);
        this.gDoorL = el('rect', { x: -2, y: 4, width: 6, height: 142, fill: '#59616b', stroke: '#333' }, this.gDoors);
      }
    } else if (kind === 'fire') {
      el('path', { d: 'M-240,-15 L-240,-90 Q-236,-122 -200,-125 L-150,-125 L-150,-110 L240,-110 L240,-15 Z', fill: '#d9342b', stroke: '#7a1a14', 'stroke-width': 2 }, B);
      el('path', { d: 'M-232,-92 Q-228,-114 -200,-116 L-172,-116 L-172,-92 Z', fill: glass, stroke: '#566' }, B);
      el('rect', { x: -140, y: -100, width: 370, height: 12, fill: '#f0f0f0' }, B);
      this.gLadder = el('g', { transform: 'translate(-120 -118)' }, B);
      el('rect', { x: 0, y: -8, width: 340, height: 6, fill: '#ccc' }, this.gLadder); el('rect', { x: 0, y: 2, width: 340, height: 6, fill: '#ccc' }, this.gLadder);
      for (let i = 0; i < 340; i += 24) el('rect', { x: i, y: -8, width: 4, height: 16, fill: '#bbb' }, this.gLadder);
      txt(60, -48, 28, '#fff', 'ENGINE 9', 800);
      this.gBar = el('rect', { x: -205, y: -134, width: 50, height: 9, rx: 3, fill: '#933' }, B);
    } else if (kind === 'bus') {
      el('rect', { x: -250, y: -175, width: 500, height: 160, rx: 18, fill: '#f5b83d', stroke: '#8a6a1a', 'stroke-width': 2 }, B);
      for (let x = -200; x < 230; x += 70) el('rect', { x, y: -158, width: 56, height: 50, rx: 6, fill: glass, stroke: '#566' }, B);
      el('rect', { x: -244, y: -158, width: 36, height: 80, rx: 6, fill: glass, stroke: '#566' }, B);
      el('rect', { x: -250, y: -60, width: 500, height: 10, fill: '#2f5fd0' }, B);
      this.gDoor = el('rect', { x: -195, y: -102, width: 40, height: 86, fill: '#c9e6f5', stroke: '#566' }, B);
      txt(60, -76, 20, '#5a4a1a', 'MAPLE TRANSIT · 8:15', 700);
    } else if (kind === 'tow') {
      el('path', { d: 'M-190,-15 L-190,-80 Q-188,-112 -150,-115 L-90,-115 L-90,-15 Z', fill: '#f5b83d', stroke: '#333', 'stroke-width': 2 }, B);
      el('path', { d: 'M-182,-80 Q-178,-104 -150,-106 L-110,-106 L-110,-80 Z', fill: glass, stroke: '#566' }, B);
      el('rect', { x: -90, y: -60, width: 280, height: 45, fill: '#444' }, B);
      el('path', { d: 'M-40,-60 L150,-150 L160,-140 L-20,-60 Z', fill: '#666' }, B);
      el('path', { d: 'M155,-145 L190,-40', stroke: '#222', 'stroke-width': 3 }, B);
      txt(40, -28, 18, '#f5b83d', 'TOW', 800);
    }
    B.appendChild(this.gHeadGlow); B.appendChild(this.gTailGlow);
    this.gLamp = el('circle', { cx: -K.len + 6, cy: -52, r: 6, fill: '#fff6c8', stroke: '#888' }, B);
    this.gRear = el('rect', { x: K.len - 8, y: -60, width: 8, height: 14, rx: 2, fill: '#b33' }, B);
    this.gCrack = el('g', { stroke: '#fff', 'stroke-width': 2.2, fill: 'none', 'stroke-linecap': 'round' }, B);
    this.gDirt = el('g', {}, B);
    this.wheels = K.wheels.map((x) => {
      const w = el('g', {}, this.g);
      el('circle', { cx: 0, cy: 0, r: 27, fill: '#222' }, w); el('circle', { cx: 0, cy: 0, r: 13, fill: '#bbb' }, w);
      el('path', { d: 'M-12,0 L12,0 M0,-12 L0,12', stroke: '#777', 'stroke-width': 3 }, w);
      w._x = x; return w;
    });
  }
  top() { return { x: this.x, y: this.y - (this.kind === 'car' ? 150 : 190) }; }
  tick(dt) {
    this.bv += (-260 * this.b - 9 * this.bv) * dt; this.b += this.bv * dt;
    if (this.lastX == null) this.lastX = this.x;
    this.wheelA += (this.x - this.lastX) * 2.2; this.lastX = this.x;
  }
  render() {
    if (!this.base()) return;
    if (this._f !== this.face) { this._f = this.face; for (const t of this.texts) t.setAttribute('transform', this.face < 0 ? `translate(${2 * t._x} 0) scale(-1 1)` : ''); }
    this.gBody.setAttribute('transform', `translate(0 ${this.b.toFixed(2)})`);
    for (const w of this.wheels) w.setAttribute('transform', `translate(${w._x} -28) rotate(${(-this.wheelA * this.face).toFixed(1)})`);
    const on = (this.alarm || this.siren) && Math.floor(W.T * 3.2) % 2 === 0;
    this.gLamp.setAttribute('fill', on ? '#fffbe0' : '#fff6c8');
    this.gHeadGlow.setAttribute('opacity', this.alarm && on ? 0.55 : 0);
    this.gTailGlow.setAttribute('opacity', this.alarm && on ? 0.5 : 0);
    if (this.gBar) this.gBar.setAttribute('fill', this.siren ? (Math.floor(W.T * 6) % 2 ? '#ff3b2b' : '#3b6bff') : '#933');
    if (this.gMast) { this.gMastPole.setAttribute('y', -20 - this.mast); this.gMastPole.setAttribute('height', 20 + this.mast); this.gDish.setAttribute('transform', `translate(0 ${-20 - this.mast})`); this.gDish.style.display = this.broken ? 'none' : ''; }
    if (this.gDoors) this.gDoors.setAttribute('transform', `translate(200 -165) rotate(${(-this.doorsOpen * 100).toFixed(1)} 0 0)`);
  }
  /** Drive to x with a smooth start and stop (or linear with ease 'lin'). */
  async driveTo(x, speed = 300, e = 'io') {
    const d = Math.abs(x - this.x);
    if (d < 1) return;
    this.face = x > this.x ? -1 : 1;
    await tween(this, { x }, Math.max(0.3, d / speed), e);
  }
  crack(cx, cy) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rnd(-0.2, 0.2), r = rnd(14, 30);
      const mx = cx + Math.cos(a) * r * 0.5 + rnd(-3, 3), my = cy + Math.sin(a) * r * 0.5 + rnd(-3, 3);
      const p = el('path', { d: `M${cx},${cy} L${mx.toFixed(1)},${my.toFixed(1)} L${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}` }, this.gCrack);
      const L = p.getTotalLength(), st = { o: L };
      p.setAttribute('stroke-dasharray', L.toFixed(1)); p.setAttribute('stroke-dashoffset', L.toFixed(1));
      W.things.push({ render() { p.setAttribute('stroke-dashoffset', st.o.toFixed(1)); } });
      tween(st, { o: 0 }, 0.18, 'out');
    }
  }
  splat(n = 14) {
    for (let i = 0; i < n; i++) {
      const x = rnd(-170, 170), y = rnd(-118, -50);
      el('path', { d: `M${x},${y} q4,-6 8,0 q3,6 -2,7 q-7,2 -6,-7 Z`, fill: '#f4f4ee', stroke: '#ccc', 'stroke-width': 0.8 }, this.gDirt);
    }
  }
}

// ── aircraft ─────────────────────────────────────────────────────────
/** An airliner seen side-on, nose to the left. s scales it (far planes are small). */
export class Plane extends Thing {
  constructor(parent, o = {}) {
    super(el('g', {}, parent));
    const c = o.color || '#f7f7f2', tail = o.tail || '#2f5fd0';
    const g = this.g;
    el('path', { d: 'M150,-30 L196,-96 L222,-96 L206,-28 Z', fill: tail }, g);
    el('path', { d: 'M-210,-20 Q-238,-22 -238,-36 Q-236,-56 -200,-60 L190,-62 Q214,-60 214,-40 L200,-18 Z', fill: c, stroke: shade(c, 0.7), 'stroke-width': 2 }, g);
    el('path', { d: 'M-226,-46 Q-224,-54 -206,-56 L-200,-46 Z', fill: '#2a3a4a' }, g);
    for (let x = -180; x < 160; x += 22) el('circle', { cx: x, cy: -46, r: 4, fill: '#5b7aa0' }, g);
    el('rect', { x: -238, y: -30, width: 452, height: 6, fill: tail, opacity: 0.85 }, g);
    el('path', { d: 'M-40,-30 L60,-30 L120,6 L90,6 Z', fill: shade(c, 0.85), stroke: shade(c, 0.6) }, g);
    el('ellipse', { cx: 40, cy: -8, rx: 34, ry: 12, fill: '#c9ccd2', stroke: '#888' }, g);
    this.gGear = el('g', {}, g);
    for (const x of [-170, 40, 70]) { el('rect', { x: x - 2, y: -20, width: 4, height: 18, fill: '#555' }, this.gGear); el('circle', { cx: x, cy: 2, r: 7, fill: '#222' }, this.gGear); }
    if (o.label) { const t = el('text', { x: -60, y: -66, 'font-size': 18, 'font-weight': 800, fill: tail, 'font-family': 'Space Grotesk, sans-serif' }, g); t.textContent = o.label; }
    this.gear = 1;
  }
  render() { if (!this.base()) return; this.gGear.style.opacity = this.gear; }
}

/** A prop drawn by a function into its own group. */
export function prop(parent, draw, x = 0, y = 0) {
  const t = new Thing(el('g', {}, parent));
  t.x = x; t.y = y;
  draw(t.g, t);
  return t;
}
