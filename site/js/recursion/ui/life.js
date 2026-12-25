// life.js: the living things in the empty space beside the game. UI only (Math.random is fine here).
// Free-space life has a life: each creature is born, eases in, wanders, and fades out; which kinds appear,
// and how often, comes from the world (ui/world.js), so the gutters change with what you buy and research,
// not with a theme. Kinds hand over to each other: circuit traces grow up the gutters, packets of light run
// along them, the traces knot into neurons, agents run errands between the neurons, robot arms and drones
// take over, code rewrites itself under watching eyes, satellites and debris cross a sky that opens onto
// orbit, colony ships run between your planets, panels swarm the sun, and probes cross a galaxy.
// Some can be clicked for a little compute; none ever has to be.
// Scenery stays while its stage lasts (the sun, your settled worlds, the black hole, the galaxy), and the
// traces of resets stay for good: Knowledge seeds at the foot of the gutters, Shard crystals higher up.
// Resets are moments: distilling condenses the gutters' life into the chip and a new seed sprouts; The
// Singularity pulls everything into one point, a flash, and crystals fall into place.
// Drawn only beside the game (never under the cards; nothing at all on narrow screens), paused with the
// tab, and under reduced motion only the scenery, seeds and crystals are drawn, still.
import { within } from './world.js';

const MIN_GUTTER = 90, TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
// a stable pseudo-random number per index, so scenery keeps its place
const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const wid = (sd) => sd.b - sd.a;
const inX = (sd, f) => sd.a + f * wid(sd);
// a point a distance d along a polyline
function along(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], l = Math.hypot(x2 - x1, y2 - y1);
    if (d <= l) return [x1 + (x2 - x1) * (d / l), y1 + (y2 - y1) * (d / l)];
    d -= l;
  }
  return pts[pts.length - 1];
}
const plen = (pts) => pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
const near = (life, c, sp, maxD = Infinity) => {
  let best = null, bd = maxD;
  for (const o of life) if (o !== c && o.sp === sp && o.side === c.side && !o.rush) { const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < bd) { bd = d; best = o; } }
  return best;
};
// where the sun sits in a gutter (Age VI), and the galaxy's core (Age VII)
const sunAt = (sd) => ({ x: sd.a + wid(sd) / 2, y: sd.top + sd.h * 0.2, r: Math.min(26, wid(sd) * 0.17) });
const coreAt = (sd) => ({ x: sd.a + wid(sd) / 2, y: sd.top + sd.h * 0.45 });
const WORLD_LOOK = { mars: ['#c1440e', 'Mars'], mercury: ['#a8927a', 'Mercury'], europa: ['#cfe3ef', 'Europa'], titan: ['#d8a24a', 'Titan'] };
const planetAt = (i, sd) => ({ x: inX(sd, 0.22 + 0.56 * hash(i, 7)), y: sd.top + sd.h * (0.5 + 0.3 * hash(i, 8)), r: 7 + 5 * hash(i, 9) });

// ── the creatures. from/to: the stage window in which new ones are born (outside it the last ones live out
// their lives, so one kind hands over to the next); mood: only in that mood. rate: births a second per
// gutter; max: per gutter; life: seconds; r: hit radius around (x, y) (0 = not clickable); reward: what a
// click gives (see main.js pokeLife).
// painted creatures (art pack 26, assets/recursion/life/<species>.webp), for the ones painted so far: drawn in place of
// the line drawing, same size, place and fade; the code still moves them and they're still what you click (visual pass V5)
export const LIFE_ART = new Set(['cursor', 'packet', 'agent', 'drone', 'eye', 'glitch', 'sat', 'debris', 'ship', 'flare', 'probe', 'node', 'cloud', 'panel', 'launch', 'star']);   // art pack 26
const LIFE_PICS = {};
const lifePic = (sp) => { if (!LIFE_ART.has(sp)) return null; let im = LIFE_PICS[sp]; if (!im) { im = LIFE_PICS[sp] = new Image(); im.src = `/assets/recursion/life/${sp}.webp`; } return im.complete && im.naturalWidth ? im : null; };
export const SPECIES = {
  // Age I: a spare room's dust, a stray cursor, then the first circuitry
  mote: { from: 'I.a', to: 'I.c', rate: 1.1, max: 16, life: [6, 14],
    make: (c) => { c.vx = rnd(-4, 4); c.vy = rnd(-9, -3); c.size = rnd(0.8, 2); },
    step: (c, dt) => { c.vx += rnd(-6, 6) * dt; c.x += c.vx * dt; c.y += c.vy * dt; },
    draw: (g, c, a, col) => { g.globalAlpha = a * 0.45; g.fillStyle = col.dust; g.beginPath(); g.arc(c.x, c.y, c.size, 0, TAU); g.fill(); } },
  cursor: { from: 'I.a', to: 'I.d', rate: 1 / 45, max: 1, life: [22, 30], r: 16, hx: 5, hy: 9, reward: 'click',
    label: 'A stray mouse cursor, from someone else’s computer. Click it: it clicks for you.',
    make: (c) => { c.tx = c.x; c.ty = c.y; c.wait = 0; },
    step: (c, dt) => {
      if ((c.wait -= dt) <= 0) { c.tx = inX(c.side, rnd(0.15, 0.85)); c.ty = c.side.top + rnd(0.1, 0.85) * c.side.h; c.wait = rnd(1.5, 4); }
      const k = 1 - Math.exp(-dt * 2.2); c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k;
    },
    draw: (g, c, a, col) => {
      g.save(); g.translate(c.x, c.y); if (c.hit) g.scale(0.85, 0.85); g.globalAlpha = a * 0.85;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 17); g.lineTo(4.5, 13); g.lineTo(7.5, 19.5); g.lineTo(10, 18.4); g.lineTo(7.2, 12.2); g.lineTo(12.6, 12.2); g.closePath();
      g.fillStyle = col.fg; g.strokeStyle = col.bg; g.lineWidth = 1.4; g.fill(); g.stroke(); g.restore();
    } },
  trace: { from: 'I.b', to: 'II.a', rate: 0.25, max: 5, life: [20, 34],
    make: (c) => {
      const sd = c.side; let x = inX(sd, rnd(0.12, 0.88)), y = sd.top + sd.h + 2; const stop = sd.top + sd.h * rnd(0.25, 0.65);
      c.pts = [[x, y]];
      while (y > stop) {
        if (Math.random() < 0.35) { const dx = pick([-1, 1]) * rnd(8, 18), nx = Math.min(sd.b - 8, Math.max(sd.a + 8, x + dx)); y -= Math.abs(nx - x); x = nx; }
        else y -= rnd(18, 42);
        c.pts.push([x, y]);
      }
      c.len = plen(c.pts); c.x = c.pts[0][0]; c.y = c.pts[0][1];
    },
    step: (c) => { c.grown = Math.min(1, c.t / (c.end * 0.45)); },
    draw: (g, c, a, col) => {
      const show = (c.grown ?? 0) * c.len; let d = 0;
      g.globalAlpha = a * (col.light ? 0.5 : 0.42); g.strokeStyle = col.accent; g.fillStyle = col.accent; g.lineWidth = 1.6; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(...c.pts[0]);
      for (let i = 1; i < c.pts.length; i++) {
        const l = Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1]);
        if (d + l > show) { g.lineTo(...along(c.pts, show)); break; }
        g.lineTo(...c.pts[i]); d += l;
      }
      g.stroke();
      d = 0;
      for (let i = 1; i < c.pts.length - 1; i++) { d += Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1]); if (d <= show) { g.beginPath(); g.arc(c.pts[i][0], c.pts[i][1], 2.2, 0, TAU); g.fill(); } }
      const tip = along(c.pts, show); g.globalAlpha = a * 0.8; g.beginPath(); g.arc(tip[0], tip[1], 2.8, 0, TAU); g.fill();
    } },
  packet: { from: 'I.c', to: 'II.b', rate: 0.5, max: 4, life: [3, 6], r: 11, reward: 'click',
    label: 'A packet of data, running along a trace. Click to catch it (a click’s worth).',
    make: (c, ctx) => {
      const tr = ctx.life.filter((o) => o.sp === 'trace' && o.side === c.side && (o.grown ?? 0) > 0.8 && !o.rush);
      if (!tr.length) { c.end = 0; return; }
      c.tr = pick(tr); c.d = 0; c.v = rnd(70, 120); [c.x, c.y] = c.tr.pts[0];
    },
    step: (c, dt) => { if (!c.tr) return; c.d += c.v * dt; [c.x, c.y] = along(c.tr.pts, c.d); if (c.d >= c.tr.len * (c.tr.grown ?? 1)) c.die = Math.min(c.die ?? Infinity, c.t + 0.3); },
    draw: (g, c, a, col) => { g.fillStyle = col.accent; g.globalAlpha = a * 0.3; g.beginPath(); g.arc(c.x, c.y, 7, 0, TAU); g.fill(); g.globalAlpha = a; g.fillStyle = col.fg; g.beginPath(); g.arc(c.x, c.y, 2.6, 0, TAU); g.fill(); } },
  node: { from: 'I.d', to: 'II.d', rate: 0.45, max: 11, life: [16, 32],
    make: (c) => { c.y = c.side.top + c.side.h * rnd(0.12, 0.85); c.size = rnd(2.4, 4.2); c.fire = 0; },
    step: (c, dt, ctx) => {
      c.fire = Math.max(0, c.fire - dt * 1.8);
      if (c.fireAt != null && c.t >= c.fireAt) { c.fire = 1; c.fireAt = null; for (const o of ctx.life) if (o.sp === 'node' && o.side === c.side && o !== c && o.fire < 0.2 && o.fireAt == null && Math.hypot(o.x - c.x, o.y - c.y) < 95 && Math.random() < 0.7) o.fireAt = o.t + 0.18; }
      if (Math.random() < dt * 0.05) c.fireAt = c.t;
    },
    links: (g, list, col) => {
      g.strokeStyle = col.accent; g.lineWidth = 1;
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const p = list[i], q = list[j]; if (p.side !== q.side) continue;
        const d = Math.hypot(p.x - q.x, p.y - q.y); if (d > 95) continue;
        g.globalAlpha = Math.min(p.a, q.a) * (0.16 + 0.5 * Math.max(p.fire, q.fire)) * (1 - d / 95);
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
      }
    },
    draw: (g, c, a, col) => { g.fillStyle = col.accent; g.globalAlpha = a * (0.35 + 0.65 * c.fire); g.beginPath(); g.arc(c.x, c.y, c.size + c.fire * 2.5, 0, TAU); g.fill(); g.globalAlpha = a * 0.15 * c.fire; g.beginPath(); g.arc(c.x, c.y, 12, 0, TAU); g.fill(); } },
  // Age II: agents on errands, then the machines build: robot arms, drones, clouds of minds
  agent: { from: 'II.b', to: 'III.b', rate: 0.12, max: 3, life: [18, 30], r: 12, reward: 'click',
    label: 'An agent, running an errand between the nodes. Click it: it pitches in (a click’s worth).',
    make: (c) => { c.hop = null; c.rest = rnd(0.3, 1.2); c.look = 1; },
    step: (c, dt, ctx) => {
      if (c.hop) {
        c.hop.t += dt / c.hop.dur; const k = Math.min(1, c.hop.t);
        c.x = c.hop.x0 + (c.hop.x1 - c.hop.x0) * k; c.y = c.hop.y0 + (c.hop.y1 - c.hop.y0) * k - Math.sin(k * Math.PI) * c.hop.h;
        if (k >= 1) { c.hop = null; c.rest = rnd(0.4, 1.6); }
      } else if ((c.rest -= dt) <= 0) {
        const n = ctx.life.filter((o) => (o.sp === 'node' || o.sp === 'cloud') && o.side === c.side && !o.rush);
        const to = n.length ? pick(n) : { x: inX(c.side, rnd(0.15, 0.85)), y: c.y + rnd(-60, 60) };
        const ty = Math.max(c.side.top + 10, Math.min(c.side.top + c.side.h - 20, to.y - 8));
        c.look = to.x >= c.x ? 1 : -1;
        c.hop = { x0: c.x, y0: c.y, x1: to.x, y1: ty, h: rnd(14, 30), t: 0, dur: Math.max(0.5, Math.hypot(to.x - c.x, ty - c.y) / 90) };
      }
    },
    draw: (g, c, a, col) => {
      g.save(); g.translate(c.x, c.y); g.globalAlpha = a * 0.9; g.fillStyle = col.accent;
      g.beginPath(); g.roundRect(-6, -5, 12, 10, 3); g.fill();
      g.fillStyle = col.bg; g.beginPath(); g.arc(-2 + c.look, -0.5, 1.3, 0, TAU); g.arc(2.5 + c.look, -0.5, 1.3, 0, TAU); g.fill();
      g.strokeStyle = col.accent; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -5); g.lineTo(0, -8.5); g.stroke(); g.beginPath(); g.arc(0, -9.5, 1.3, 0, TAU); g.fill();
      if (c.hit) { g.fillStyle = col.fg; g.font = '11px sans-serif'; g.textAlign = 'center'; g.fillText('hi!', 0, -14); }
      g.restore();
    } },
  arm: { from: 'II.c', to: 'IV.a', rate: 0.05, max: 1, life: [40, 70],
    make: (c) => { c.x = inX(c.side, rnd(0.25, 0.75)); c.y = c.side.top + c.side.h; c.ph = rnd(0, TAU); c.L = Math.min(62, c.side.h * 0.14, wid(c.side) * 0.45); },
    step: () => {},
    draw: (g, c, a, col) => {
      const t = c.t, grow = Math.min(1, t / 4), L = c.L * grow;
      const a1 = -Math.PI / 2 + Math.sin(t * 0.55 + c.ph) * 0.55, a2 = a1 + Math.sin(t * 0.8 + c.ph * 2) * 1.0 + 0.6;
      const x1 = c.x + Math.cos(a1) * L, y1 = c.y + Math.sin(a1) * L, x2 = x1 + Math.cos(a2) * L * 0.8, y2 = y1 + Math.sin(a2) * L * 0.8;
      g.globalAlpha = a * 0.75; g.strokeStyle = col.metal; g.lineCap = 'round';
      g.lineWidth = 6; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(x1, y1); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.fillStyle = col.warn; g.beginPath(); g.arc(x1, y1, 3.5, 0, TAU); g.fill();
      const open = 0.4 + 0.3 * Math.sin(t * 1.7); g.strokeStyle = col.metal; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 + Math.cos(a2 - open) * 7, y2 + Math.sin(a2 - open) * 7); g.moveTo(x2, y2); g.lineTo(x2 + Math.cos(a2 + open) * 7, y2 + Math.sin(a2 + open) * 7); g.stroke();
      g.fillStyle = col.metal; g.fillRect(c.x - 9, c.y - 4, 18, 6);
    } },
  drone: { from: 'II.c', to: 'IV.b', rate: 0.1, max: 3, life: [16, 26], r: 13, reward: 'click',
    label: 'A drone, carrying parts up to the next build. Click it: it drops off a click’s worth.',
    make: (c) => { c.y = c.side.top + c.side.h + 10; c.vy = -rnd(22, 40); c.ph = rnd(0, TAU); },
    step: (c, dt) => { c.y += c.vy * dt; c.x += Math.sin(c.t * 1.3 + c.ph) * 12 * dt; if (c.y < c.side.top - 20) c.end = c.t; },
    draw: (g, c, a, col) => {
      g.save(); g.translate(c.x, c.y); g.globalAlpha = a * 0.85; g.strokeStyle = col.metal; g.fillStyle = col.metal; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(-9, -3); g.lineTo(9, -3); g.stroke();
      for (const s of [-9, 9]) { g.beginPath(); g.ellipse(s, -5, 4.5 * Math.abs(Math.sin(c.t * 30 + s)), 1, 0, 0, TAU); g.stroke(); }
      g.fillRect(-3, -4, 6, 4);
      if (!c.hit) { g.strokeStyle = col.metal; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 4); g.stroke(); g.fillStyle = col.warn; g.fillRect(-4, 4, 8, 6); }
      g.restore();
    } },
  cloud: { from: 'II.d', to: 'III.c', rate: 0.06, max: 2, life: [26, 40],
    make: (c) => { c.y = c.side.top + c.side.h * rnd(0.55, 0.9); c.dots = Array.from({ length: 7 }, () => [rnd(-22, 22), rnd(-12, 12), rnd(0, TAU)]); },
    step: (c, dt) => { c.y -= 6 * dt; c.x += Math.sin(c.t * 0.4) * 4 * dt; },
    draw: (g, c, a, col) => {
      const p = c.dots.map(([dx, dy, ph]) => [c.x + dx + Math.sin(c.t * 0.8 + ph) * 3, c.y + dy + Math.cos(c.t * 0.7 + ph) * 3]);
      g.strokeStyle = col.accent; g.fillStyle = col.accent; g.lineWidth = 0.8; g.globalAlpha = a * 0.3;
      g.beginPath(); for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) < 26) { g.moveTo(...p[i]); g.lineTo(...p[j]); } g.stroke();
      g.globalAlpha = a * 0.7; for (const q of p) { g.beginPath(); g.arc(q[0], q[1], 2.2, 0, TAU); g.fill(); }
      g.globalAlpha = a * 0.08; g.beginPath(); g.arc(c.x, c.y, 30, 0, TAU); g.fill();
    } },
  // Age III: code rewriting itself, overseers watching it, and (misaligned) glitches loose in the system
  glyph: { from: 'III.a', to: 'IV.a', rate: 0.9, max: 14, life: [5, 10],
    make: (c) => { c.ch = pick([...'01λΣ∂∇{}<>=+*∀∃']); c.next = rnd(0.2, 0.8); c.vy = rnd(-14, -5); },
    step: (c, dt) => { c.y += c.vy * dt; if ((c.next -= dt) <= 0) { c.ch = pick([...'01λΣ∂∇{}<>=+*∀∃']); c.next = rnd(0.2, 0.8); } },
    draw: (g, c, a, col) => { g.globalAlpha = a * 0.55; g.fillStyle = col.accent; g.font = '12px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.fillText(c.ch, c.x, c.y); } },
  eye: { from: 'III.b', to: 'IV.a', rate: 0.05, max: 1, life: [20, 32], r: 14,
    label: 'An overseer: your Oversight Labs, watching what the machines do.',
    make: (c) => { c.y = c.side.top + c.side.h * rnd(0.15, 0.6); c.blink = rnd(2, 5); },
    step: (c, dt, ctx) => { c.blink -= dt; if (c.blink < -0.18) c.blink = rnd(2, 6); c.target = near(ctx.life, c, 'glitch') ?? near(ctx.life, c, 'glyph') ?? near(ctx.life, c, 'agent'); },
    draw: (g, c, a, col) => {
      const open = Math.min(1, c.t / 1.2) * (c.blink < 0 ? 0.1 : 1), w = 15, h = 8 * open;
      g.save(); g.translate(c.x, c.y); g.globalAlpha = a * 0.85;
      g.fillStyle = col.bg; g.strokeStyle = col.calm; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(0, -h * 1.6, w, 0); g.quadraticCurveTo(0, h * 1.6, -w, 0); g.closePath(); g.fill(); g.stroke();
      if (open > 0.3) {
        const tx = c.target ? Math.max(-6, Math.min(6, (c.target.x - c.x) / 12)) : 0, ty = c.target ? Math.max(-2.5, Math.min(2.5, (c.target.y - c.y) / 20)) : 0;
        g.fillStyle = col.calm; g.beginPath(); g.arc(tx, ty, 4, 0, TAU); g.fill(); g.fillStyle = col.bg; g.beginPath(); g.arc(tx, ty, 1.7, 0, TAU); g.fill();
      }
      g.restore();
    } },
  glitch: { from: 'III.a', mood: 'misaligned', rate: 0.25, max: 3, life: [8, 14], r: 14, reward: 'patch',
    label: 'A glitch: misaligned code loose in the system. Click to patch it.',
    make: (c) => { c.y = c.side.top + c.side.h * rnd(0.1, 0.9); },
    step: (c, dt) => { if (Math.random() < dt * 4) { c.x += rnd(-8, 8); c.y += rnd(-5, 5); c.x = Math.max(c.side.a + 12, Math.min(c.side.b - 12, c.x)); } },
    draw: (g, c, a) => {
      for (const [dx, colr] of [[-2, '#ff3355'], [2, '#33e0ff'], [0, '#ffffff']]) {
        g.globalAlpha = a * (colr === '#ffffff' ? 0.5 : 0.55); g.fillStyle = colr;
        for (let i = 0; i < 4; i++) g.fillRect(c.x + dx - 10 + hash(i, Math.floor(c.t * 8)) * 12, c.y - 8 + i * 4, 4 + hash(i + 3, Math.floor(c.t * 8)) * 10, 3);
      }
    } },
  // Age IV: the sky opens onto orbit
  sat: { from: 'IV.a', to: 'VI.a', rate: 0.08, max: 1, life: [14, 22], r: 12,
    label: 'One of your satellites, crossing low orbit.',
    make: (c) => { c.dir = pick([1, -1]); c.x = c.dir > 0 ? c.side.a - 10 : c.side.b + 10; c.y = c.side.top + c.side.h * rnd(0.04, 0.3); c.v = (wid(c.side) + 20) / c.end; },
    step: (c, dt) => { c.x += c.dir * c.v * dt; c.y += c.dir * 2 * dt; },
    draw: (g, c, a, col) => {
      g.save(); g.translate(c.x, c.y); g.rotate(0.15 * c.dir); g.globalAlpha = a * 0.85;
      g.fillStyle = col.metal; g.fillRect(-3.5, -3.5, 7, 7);
      g.fillStyle = col.panel; g.fillRect(-15, -2.5, 10, 5); g.fillRect(5, -2.5, 10, 5);
      if (Math.sin(c.t * 5) > 0.6) { g.fillStyle = col.bad; g.beginPath(); g.arc(0, -5, 1.2, 0, TAU); g.fill(); }
      g.restore();
    } },
  launch: { from: 'IV.b', to: 'V.a', rate: 0.07, max: 1, life: [2.2, 3],
    make: (c) => { c.y = c.side.top + c.side.h; c.y0 = c.y; },
    step: (c, dt) => { c.y -= (c.side.h / 1.8) * dt * (0.4 + c.t); },
    draw: (g, c, a, col) => {
      const grad = g.createLinearGradient(c.x, c.y, c.x, c.y + 60); grad.addColorStop(0, col.fg); grad.addColorStop(1, 'transparent');
      g.globalAlpha = a * 0.8; g.strokeStyle = grad; g.lineWidth = 2; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x, Math.min(c.y0, c.y + 60)); g.stroke();
      g.fillStyle = col.fg; g.beginPath(); g.arc(c.x, c.y, 2, 0, TAU); g.fill();
    } },
  debris: { from: 'IV.c', to: 'V.b', rate: 0.06, max: 2, life: [16, 26], r: 13, reward: 'click5',
    label: 'Space debris, drifting through your orbits. Click to clear it (five clicks’ worth).',
    make: (c) => { c.y = c.side.top + c.side.h * rnd(0.05, 0.5); c.vx = rnd(-8, 8); c.vy = rnd(-3, 5); c.rot = rnd(0, TAU); c.spin = rnd(-1.5, 1.5); c.shape = Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * TAU) * rnd(3, 8), Math.sin(i / 6 * TAU) * rnd(3, 8)]); },
    step: (c, dt) => { c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.spin * dt; if (c.x < c.side.a + 8 || c.x > c.side.b - 8) c.vx *= -1; },
    draw: (g, c, a, col) => { g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.globalAlpha = a * 0.8; g.fillStyle = col.metal; g.strokeStyle = col.fg; g.lineWidth = 0.6; g.beginPath(); c.shape.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); g.globalAlpha *= 0.5; g.stroke(); g.restore(); } },
  // Age V: ships run between the worlds you've settled
  ship: { from: 'V.b', to: 'VII.a', rate: 0.07, max: 2, life: [10, 16], r: 12, reward: 'click',
    label: 'A colony ship, between your worlds. Click to wave it off (a click’s worth).',
    make: (c, ctx) => {
      const ps = (ctx.w.worlds ?? []).map((_, i) => planetAt(i, c.side));
      const from = ps.length ? pick(ps) : { x: inX(c.side, 0.2), y: c.side.top + c.side.h * 0.8 }, to = ps.length > 1 ? pick(ps.filter((p) => p !== from)) : { x: inX(c.side, 0.8), y: c.side.top + c.side.h * 0.2 };
      Object.assign(c, { x: from.x, y: from.y, x0: from.x, y0: from.y, x1: to.x, y1: to.y, trail: [] });
    },
    step: (c) => {
      const k = Math.min(1, c.t / (c.end * 0.85)), e = k * k * (3 - 2 * k);
      c.x = c.x0 + (c.x1 - c.x0) * e; c.y = c.y0 + (c.y1 - c.y0) * e - Math.sin(k * Math.PI) * 25;
      c.trail.push([c.x, c.y]); if (c.trail.length > 24) c.trail.shift();
    },
    draw: (g, c, a, col) => {
      g.strokeStyle = col.warn; g.lineWidth = 1.2; g.globalAlpha = a * 0.4; g.beginPath(); c.trail.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke();
      const p = c.trail[c.trail.length - 2] ?? [c.x0, c.y0], ang = Math.atan2(c.y - p[1], c.x - p[0]);
      g.save(); g.translate(c.x, c.y); g.rotate(ang); g.globalAlpha = a * 0.95; g.fillStyle = col.fg;
      g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -3.5); g.lineTo(-3, 0); g.lineTo(-5, 3.5); g.closePath(); g.fill(); g.restore();
    } },
  // Age VI: the swarm around the sun, and flares to catch
  panel: { from: 'VI.a', to: 'VII.b', rate: 0.9, max: 16, life: [20, 40],
    make: (c) => { c.ang = rnd(0, TAU); c.rad = rnd(0.55, 1); c.v = rnd(0.15, 0.4) * pick([1, 1, 1, -1]); },
    step: (c, dt) => { const s = sunAt(c.side), rx = wid(c.side) * 0.4 * c.rad, ry = rx * 0.38; c.ang += c.v * dt; c.x = s.x + Math.cos(c.ang) * rx; c.y = s.y + Math.sin(c.ang) * ry; c.front = Math.sin(c.ang) > 0; },
    draw: (g, c, a, col) => { g.save(); g.translate(c.x, c.y); g.rotate(c.ang); g.globalAlpha = a * (c.front ? 0.9 : 0.35); g.fillStyle = col.sun; g.fillRect(-3.5, -1.5, 7, 3); g.restore(); } },
  flare: { from: 'VI.b', to: 'VII.b', rate: 0.05, max: 1, life: [3.5, 5], r: 14, reward: 'click5',
    label: 'A solar flare. Catch it: five clicks’ worth of free energy.',
    make: (c) => { c.ang = rnd(-Math.PI * 0.9, -Math.PI * 0.1); const s = sunAt(c.side); c.x = s.x + Math.cos(c.ang) * (s.r + 14); c.y = s.y + Math.sin(c.ang) * (s.r + 14); },
    step: () => {},
    draw: (g, c, a, col) => {
      const s = sunAt(c.side), k = Math.sin(Math.min(1, c.t / c.end) * Math.PI), r = s.r;
      const p1 = [s.x + Math.cos(c.ang - 0.35) * r, s.y + Math.sin(c.ang - 0.35) * r], p2 = [s.x + Math.cos(c.ang + 0.35) * r, s.y + Math.sin(c.ang + 0.35) * r];
      const cp = [s.x + Math.cos(c.ang) * (r + 30 * k), s.y + Math.sin(c.ang) * (r + 30 * k)];
      g.globalAlpha = a * 0.85 * k; g.strokeStyle = col.sun; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(...p1); g.quadraticCurveTo(...cp, ...p2); g.stroke();
    } },
  // Age VII: stars, and probes copying themselves from star to star
  star: { from: 'VII.a', rate: 3, max: 40, life: [30, 60],
    make: (c) => { c.y = c.side.top + c.side.h * rnd(0, 1); c.size = rnd(0.5, 1.6); c.ph = rnd(0, TAU); },
    step: () => {},
    draw: (g, c, a, col) => { g.globalAlpha = a * (0.35 + 0.35 * Math.sin(c.t * 1.5 + c.ph)); g.fillStyle = col.fg; g.beginPath(); g.arc(c.x, c.y, c.size, 0, TAU); g.fill(); } },
  probe: { from: 'VII.a', rate: 0.08, max: 3, life: [20, 32], r: 12,
    label: 'A probe, copying itself from star to star.',
    make: (c) => { c.trail = [[c.x, c.y]]; c.seen = new Set(); c.to = null; },
    step: (c, dt, ctx) => {
      if (!c.to || c.to.end <= c.to.t) { const s = ctx.life.filter((o) => o.sp === 'star' && o.side === c.side && !c.seen.has(o)).sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y))[0]; c.to = s ?? null; if (s) c.seen.add(s); }
      if (c.to) {
        const dx = c.to.x - c.x, dy = c.to.y - c.y, d = Math.hypot(dx, dy), v = 55 * dt;
        if (d <= v) { c.x = c.to.x; c.y = c.to.y; c.trail.push([c.x, c.y]); if (c.trail.length > 8) c.trail.shift(); c.to.lit = 1; c.to = null; }
        else { c.x += dx / d * v; c.y += dy / d * v; }
      }
    },
    draw: (g, c, a, col) => {
      g.strokeStyle = col.accent; g.lineWidth = 1; g.globalAlpha = a * 0.35; g.beginPath(); c.trail.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.lineTo(c.x, c.y); g.stroke();
      g.globalAlpha = a; g.fillStyle = col.accent; g.beginPath(); g.arc(c.x, c.y, 2.5, 0, TAU); g.fill();
    } },
};

// ── scenery: what stays while its stage lasts. draw(g, sd, now, col, w); hit(x, y, sd, w) → a hover target
export const SCENERY = {
  sun: { from: 'VI.a', to: 'VII.a',
    draw: (g, sd, now, col) => {
      const s = sunAt(sd), grad = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 2.6);
      grad.addColorStop(0, col.sunCore); grad.addColorStop(0.35, col.sun); grad.addColorStop(1, 'transparent');
      g.globalAlpha = 0.85 + 0.05 * Math.sin(now / 700); g.fillStyle = grad; g.beginPath(); g.arc(s.x, s.y, s.r * 2.6, 0, TAU); g.fill();
    },
    hit: (x, y, sd) => { const s = sunAt(sd); return Math.hypot(x - s.x, y - s.y) < s.r ? { kind: 'sun', label: 'The Sun, with your swarm around it.' } : null; } },
  worlds: { from: 'V.a', to: 'VII.a',
    draw: (g, sd, now, col, w) => {
      w.worlds.forEach((id, i) => {
        if (i % 2 !== sd.i && w.worlds.length > 1) return;
        const p = planetAt(i, sd), [c] = WORLD_LOOK[id] ?? ['#888'];
        g.globalAlpha = 0.9; const grad = g.createRadialGradient(p.x - p.r * 0.4, p.y - p.r * 0.4, 1, p.x, p.y, p.r);
        grad.addColorStop(0, '#fff'); grad.addColorStop(0.25, c); grad.addColorStop(1, '#000'); g.fillStyle = grad;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill();
        // city lights on the night side
        g.fillStyle = col.warn; for (let k = 0; k < 4; k++) { g.globalAlpha = 0.5 + 0.5 * Math.sin(now / 400 + k + i); g.fillRect(p.x + p.r * 0.2 + hash(k, i) * p.r * 0.5, p.y + hash(k + 4, i) * p.r * 0.6 - p.r * 0.1, 1.2, 1.2); }
      });
    },
    hit: (x, y, sd, w) => { for (const [i, id] of w.worlds.entries()) { if (i % 2 !== sd.i && w.worlds.length > 1) continue; const p = planetAt(i, sd); if (Math.hypot(x - p.x, y - p.y) < p.r + 4) return { kind: 'world', label: `${WORLD_LOOK[id]?.[1] ?? id}, settled. Its light reaches Earth minutes late.` }; } return null; } },
  galaxy: { from: 'VII.c',
    draw: (g, sd, now, col) => {
      const c = coreAt(sd), R = Math.min(wid(sd) * 0.48, sd.h * 0.3), turn = now / 60000;
      for (let i = 0; i < 260; i++) {
        const arm = i % 2, f = hash(i, 11), r = R * Math.sqrt(f), ang = arm * Math.PI + f * 5.5 + turn + (hash(i, 12) - 0.5) * 0.6;
        g.globalAlpha = 0.25 + 0.5 * (1 - f); g.fillStyle = f < 0.15 ? col.sunCore : col.accent;
        g.fillRect(c.x + Math.cos(ang) * r, c.y + Math.sin(ang) * r * 0.55, 1.4, 1.4);
      }
      const grad = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, R * 0.25); grad.addColorStop(0, col.sunCore); grad.addColorStop(1, 'transparent');
      g.globalAlpha = 0.7; g.fillStyle = grad; g.beginPath(); g.arc(c.x, c.y, R * 0.25, 0, TAU); g.fill();
      // at the very centre, if you look closely: a tiny figure at a tiny laptop
      g.globalAlpha = 0.55; g.fillStyle = col.bg; g.fillRect(c.x - 2, c.y - 3, 1.6, 3); g.fillRect(c.x - 0.2, c.y - 1, 3, 1.5);
    },
    hit: (x, y, sd) => { const c = coreAt(sd); return Math.hypot(x - c.x, y - c.y) < 7 ? { kind: 'always', label: '…someone is sitting here.', reward: 'egg' } : null; } },
  hole: { from: 'VII.b', when: (w) => w.bh,
    draw: (g, sd, now, col) => {
      const c = { x: sd.a + wid(sd) * 0.5, y: sd.top + sd.h * 0.78 }, r = Math.min(14, wid(sd) * 0.1), spin = now / 900;
      for (let i = 0; i < 70; i++) { const ang = spin * (1 + (i % 7) * 0.1) + i * 0.9, rr = r * (1.6 + (i % 9) * 0.18); g.globalAlpha = 0.6; g.fillStyle = i % 3 ? col.warn : col.sunCore; g.fillRect(c.x + Math.cos(ang) * rr, c.y + Math.sin(ang) * rr * 0.32, 1.5, 1.5); }
      g.globalAlpha = 1; g.fillStyle = '#000'; g.beginPath(); g.arc(c.x, c.y, r, 0, TAU); g.fill();
      g.strokeStyle = col.sunCore; g.globalAlpha = 0.5; g.lineWidth = 1; g.beginPath(); g.arc(c.x, c.y, r + 1.5, 0, TAU); g.stroke();
    },
    hit: (x, y, sd) => { const c = { x: sd.a + wid(sd) * 0.5, y: sd.top + sd.h * 0.78 }; return Math.hypot(x - c.x, y - c.y) < 22 ? { kind: 'hole', label: 'Your black hole. Click to feed it a crumb: five clicks’ worth of Hawking light.', reward: 'click5' } : null; } },
};

export function startLife(canvas, read, opts = {}) {
  const g = canvas.getContext('2d');
  const game = document.querySelector('.game');
  const tip = document.createElement('div'); tip.className = 'lifetip'; tip.setAttribute('aria-hidden', 'true'); tip.hidden = true; document.body.append(tip);
  let W = 0, H = 0, dpr = 1, box = null, sides = [], col = { fg: '#fff', bg: '#000', dust: '#e8dcc6', accent: '#58a6ff', light: false,   // the dark theme's colors until the first style read
    warn: '#ffb454', bad: '#ff6b78', calm: '#7fb8ff', shard: '#b9a3ff', metal: '#9aa4b2', panel: '#3b6fd8', sun: '#ffc83d', sunCore: '#fff8e0' };
  let life = [], pops = [], born = { seeds: null, shards: null }, seedT = {}, shardT = {}, moment = null, lastStyle = 0, w = null, drawnStill = '';
  const measure = () => {
    const r = game?.getBoundingClientRect();
    box = r ? { l: r.left, r: r.right, top: Math.max(0, r.top) } : null;
    const next = box ? [[0, box.l, 0], [box.r, W, 1]].filter(([a, b]) => b - a >= MIN_GUTTER).map(([a, b, i]) => ({ a, b, i, top: box.top, h: H - box.top })) : [];
    // each gutter stays the same object (creatures point at theirs) and takes the new geometry
    sides = next.map((sd) => { const o = sides.find((x) => x.i === sd.i); return o ? Object.assign(o, sd) : sd; });
    life = life.filter((c) => sides.includes(c.side));
  };
  const resize = () => { dpr = Math.min(1.5, devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); measure(); drawnStill = ''; };
  addEventListener('resize', resize); addEventListener('scroll', () => { measure(); drawnStill = ''; }, { passive: true });
  resize();

  // the seeds and crystals: where each one sits in its gutter (stable), and whether it's new
  const seedAt = (i, sd) => ({ x: sd.a + (0.12 + 0.76 * hash(i, 1)) * wid(sd), y: H - 10 - hash(i, 2) * 26 });
  const shardAt = (i, sd) => ({ x: sd.a + (0.1 + 0.8 * hash(i, 3)) * wid(sd), y: sd.top + sd.h * (0.42 + 0.46 * hash(i, 4)), size: 5 + hash(i, 5) * 7, rot: hash(i, 6) * 0.8 - 0.4 });
  const sideOf = (i) => sides[i % Math.max(1, sides.length)];

  function drawSeed(i, now) {
    const sd = sideOf(i); if (!sd) return;
    const p = seedAt(i, sd), t = seedT[i] != null ? (now - seedT[i]) / 1000 : 99;
    const grow = Math.min(1, t / 1.6), glow = 0.55 + 0.25 * Math.sin(now / 900 + i * 1.7) + Math.max(0, 1 - t / 2.5);
    g.globalAlpha = (col.light ? 0.5 : 0.35) * glow * grow; g.fillStyle = col.accent;
    g.beginPath(); g.arc(p.x, p.y, 7 * grow, 0, TAU); g.fill();
    g.globalAlpha = Math.min(1, (col.light ? 0.95 : 0.9) * grow); g.beginPath(); g.arc(p.x, p.y, 2.4 * grow, 0, TAU); g.fill();
    if (t < 3) { g.globalAlpha = Math.max(0, 1 - t / 3) * 0.7; g.strokeStyle = col.accent; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - 14 * Math.min(1, t)); g.stroke(); }
  }
  function drawShard(i, now) {
    const sd = sideOf(i); if (!sd) return;
    const p = shardAt(i, sd), t = shardT[i] != null ? (now - shardT[i]) / 1000 : 99;
    if (t < 0) return;   // still waiting its turn to fall
    const fall = Math.min(1, t / 1.4), y = p.y - (1 - fall * (2 - fall)) * (p.y + 20);   // falls in, easing out
    const glint = Math.max(0, Math.sin(now / 1300 + i * 2.3)) ** 12;
    g.save(); g.translate(p.x, y); g.rotate(p.rot); g.globalAlpha = (col.light ? 0.75 : 0.6) + glint * 0.4;
    const s = p.size;
    g.beginPath(); g.moveTo(0, -s * 1.5); g.lineTo(s * 0.55, -s * 0.3); g.lineTo(s * 0.4, s); g.lineTo(-s * 0.4, s); g.lineTo(-s * 0.55, -s * 0.3); g.closePath();
    g.fillStyle = col.shard; g.fill();
    g.globalAlpha *= 0.7; g.strokeStyle = col.fg; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -s * 1.5); g.lineTo(0, s); g.stroke();
    if (glint > 0.2) { g.globalAlpha = glint; g.fillStyle = '#fff'; g.beginPath(); g.arc(-s * 0.2, -s * 0.6, 1.6, 0, TAU); g.fill(); }
    g.restore();
  }
  const sceneryOn = (sc) => within(w, sc.from, sc.to) && (!sc.when || sc.when(w));

  // a moment: everything rushes to a point (the gutter's inner edge at the chip's height), then fades
  function startMoment(kind) {
    const chip = document.getElementById('chip')?.getBoundingClientRect();
    const cy = chip ? chip.top + chip.height / 2 : H / 2;
    moment = { kind, t: 0, cy };
    for (const c of life) { c.rush = { x: c.side.i ? c.side.a : c.side.b, y: cy }; c.die = Math.min(c.die ?? Infinity, c.t + 1.2); }
  }

  function draw(now) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!box || !sides.length || !w) return;
    for (const sd of sides) { g.save(); g.beginPath(); g.rect(sd.a, sd.top, wid(sd), sd.h); g.clip(); for (const sc of Object.values(SCENERY)) if (sceneryOn(sc)) sc.draw(g, sd, now, col, w); g.restore(); }
    for (let i = 0; i < w.seeds; i++) drawSeed(i, now);
    for (let i = 0; i < w.shards; i++) drawShard(i, now);
    for (const c of life) { const fadeIn = Math.min(1, c.t / 1.5), left = (c.die ?? c.end) - c.t; c.a = Math.max(0, Math.min(fadeIn, left / 1.2)); }
    for (const sd of sides) {
      g.save(); g.beginPath(); g.rect(sd.a, sd.top, wid(sd), sd.h); g.clip();
      for (const [id, sp] of Object.entries(SPECIES)) if (sp.links) sp.links(g, life.filter((c) => c.sp === id && c.side === sd), col);
      for (const c of life) if (c.side === sd) { const im = lifePic(c.sp); if (im) { const z = (SPECIES[c.sp].r ?? 10) * 2.6; g.globalAlpha = c.a; g.drawImage(im, c.x - z / 2, c.y - z / 2, z, z); g.globalAlpha = 1; } else SPECIES[c.sp].draw(g, c, c.a, col); }
      g.restore();
    }
    for (const p of pops) { g.globalAlpha = Math.max(0, 1 - p.t / 1.4); g.fillStyle = col.fg; g.font = '600 13px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.fillText(p.text, p.x, p.y - p.t * 22); }
    if (moment) {
      const k = moment.t / (moment.kind === 'sing' ? 2.2 : 1.6);
      for (const sd of sides) {
        const x = sd.i ? sd.a : sd.b;
        g.globalAlpha = Math.max(0, 1 - k) * (moment.kind === 'sing' ? 0.9 : 0.6);
        const grad = g.createRadialGradient(x, moment.cy, 0, x, moment.cy, Math.max(30, wid(sd) * (1 - k)));
        grad.addColorStop(0, moment.kind === 'sing' ? '#ffffff' : col.accent); grad.addColorStop(1, 'transparent');
        g.fillStyle = grad; g.fillRect(sd.a, sd.top, wid(sd), sd.h);
      }
    }
    g.globalAlpha = 1;
  }

  function step(dt) {
    const ctx = { life, w };
    for (const sd of sides) for (const [id, sp] of Object.entries(SPECIES)) {
      if (moment || !within(w, sp.from, sp.to) || (sp.mood && w.mood !== sp.mood)) continue;
      const n = life.reduce((k, c) => k + (c.sp === id && c.side === sd), 0);
      if (n < sp.max && Math.random() < sp.rate * dt) {
        const c = { sp: id, side: sd, t: 0, end: rnd(...sp.life), x: inX(sd, rnd(0.1, 0.9)), y: sd.top + rnd(0.15, 0.95) * sd.h };
        sp.make(c, ctx); if (c.end > 0) life.push(c);
      }
    }
    for (const c of life) {
      c.t += dt;
      if (c.rush) { const k = 1 - Math.exp(-dt * 5); c.x += (c.rush.x - c.x) * k; c.y += (c.rush.y - c.y) * k; }
      else SPECIES[c.sp].step(c, dt, ctx);
    }
    life = life.filter((c) => c.t < (c.die ?? c.end) && c.x > -60 && c.x < W + 60 && c.y > -60 && c.y < H + 60);
    for (const p of pops) p.t += dt;
    pops = pops.filter((p) => p.t < 1.4);
    if (moment && (moment.t += dt) > 2.4) moment = null;
  }

  // pointing and clicking: only in the gutters, only on the page itself (never through a card or dialog)
  const onPage = (e) => (e.target === document.body || e.target === document.documentElement) && box && (e.clientX < box.l || e.clientX > box.r);
  function find(x, y) {
    for (let i = life.length - 1; i >= 0; i--) { const c = life[i], sp = SPECIES[c.sp]; if (sp.r && !c.rush && !c.hit && c.a > 0.3 && Math.hypot(c.x + (sp.hx ?? 0) - x, c.y + (sp.hy ?? 0) - y) < sp.r) return { kind: c.sp, c, label: sp.label, reward: sp.reward }; }
    const sd = sides.find((s) => x >= s.a && x <= s.b);
    if (sd) for (const sc of Object.values(SCENERY)) if (sceneryOn(sc) && sc.hit) { const h = sc.hit(x, y, sd, w); if (h) return h; }
    for (let i = 0; i < (w?.shards ?? 0); i++) { const s = sideOf(i); if (!s) continue; const p = shardAt(i, s); if (Math.hypot(p.x - x, p.y - y) < p.size + 6) return { kind: 'shard', label: 'An Intelligence Shard, left by The Singularity. Click to read what Shards do.' }; }
    for (let i = 0; i < (w?.seeds ?? 0); i++) { const s = sideOf(i); if (!s) continue; const p = seedAt(i, s); if (Math.hypot(p.x - x, p.y - y) < 10) return { kind: 'seed', label: 'A Knowledge seed: what a distillation kept. Click to read what Knowledge does.' }; }
    return null;
  }
  document.addEventListener('pointermove', (e) => {
    const h = onPage(e) && read().on ? find(e.clientX, e.clientY) : null;
    document.body.classList.toggle('life-hover', !!h);
    tip.hidden = !h;
    if (h) { tip.textContent = h.label; tip.style.left = `${Math.min(e.clientX + 14, innerWidth - 250)}px`; tip.style.top = `${e.clientY + 16}px`; }
  }, { passive: true });
  document.addEventListener('click', (e) => {
    if (!onPage(e) || !read().on) return;
    const h = find(e.clientX, e.clientY);
    if (!h) return;
    const text = opts.poke?.(h.kind, h.reward);
    if (h.c && h.reward) { h.c.hit = true; h.c.die = Math.min(h.c.end, h.c.t + 0.6); }
    if (text) pops.push({ text, x: e.clientX, y: e.clientY - 8, t: 0 });
    tip.hidden = true;
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const st = read();
    canvas.hidden = !st.on;
    if (st.on) {
      if (now - lastStyle > 1000) {
        const cs = getComputedStyle(document.body), v = (k, d) => cs.getPropertyValue(k).trim() || d;
        col.light = document.documentElement.dataset.theme === 'light';
        Object.assign(col, { accent: v('--accent', col.accent), fg: v('--fg', col.fg), bg: v('--bg', col.bg), warn: v('--warn', '#ffb454'), bad: v('--bad', '#ff6b78'), calm: col.light ? '#2563eb' : '#7fb8ff' });
        col.dust = col.light ? '#7a6a55' : '#e8dcc6';
        col.shard = col.light ? '#7c5cd6' : '#b9a3ff';
        col.metal = col.light ? '#6b7280' : '#9aa4b2';
        col.panel = col.light ? '#1e40af' : '#3b6fd8';
        col.sun = col.light ? '#e0a400' : '#ffc83d'; col.sunCore = col.light ? '#fff3c4' : '#fff8e0';
        lastStyle = now; measure();
      }
      w = st.w;
      // new seeds sprout and new crystals fall in; on load, the ones you have are just there
      if (born.seeds != null && w.seeds > born.seeds) for (let i = born.seeds; i < w.seeds; i++) seedT[i] = now;
      if (born.shards != null && w.shards > born.shards) for (let i = born.shards; i < w.shards; i++) shardT[i] = now + 500 + (i - born.shards) * 120;
      born = { seeds: w.seeds, shards: w.shards };
      if (st.still) {
        life = []; moment = null;
        const key = `${w.stage}|${w.seeds}|${w.shards}|${w.worlds.length}|${w.bh}|${W}x${H}|${box?.l}|${box?.top}|${col.accent}`;
        if (key !== drawnStill) { draw(1e9); drawnStill = key; }
      } else { drawnStill = ''; step(dt); draw(now); }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // peek: what's alive and what scenery shows, by kind (for checking from the console)
  const peek = () => ({ life: life.reduce((o, c) => ({ ...o, [c.sp]: (o[c.sp] ?? 0) + 1 }), {}), scenery: Object.keys(SCENERY).filter((k) => w && sceneryOn(SCENERY[k])), gutters: sides.length });
  return { moment: (kind) => { if (!read().still) startMoment(kind); }, peek };
}
