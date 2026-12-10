// life.js: the living things in the empty space beside the game. UI only (Math.random is fine here).
// Free-space life has a life: each creature is born, eases in, wanders, and fades out (or turns into its
// successor); which kinds appear, and how often, comes from the world (ui/world.js), so the gutters change
// with what you buy and research, not with a theme. Some can be clicked; none ever has to be.
// What stays: the traces of resets. Every distillation leaves Knowledge seeds glowing at the foot of the
// gutters, and every Singularity Intelligence Shard crystals higher up; they accumulate for good.
// Resets are moments: distilling condenses the gutters' life into the chip and a new seed sprouts; The
// Singularity pulls everything into one point, a flash, and crystals fall into place.
// Drawn only beside the game (never under the cards; nothing at all on narrow screens), paused with the
// tab, and under reduced motion only the seeds and crystals are drawn, still.
import { within } from './world.js';

const MIN_GUTTER = 90, TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
// a stable pseudo-random number per index, so seeds and crystals keep their places
const hash = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ── the creatures. from/to: the stage window (ui/world.js) in which new ones are born; outside it the
// last ones live out their lives, so one kind hands over to the next instead of switching off.
// rate: births per second per gutter; max: per gutter; life: seconds; r: hit radius (0 = not clickable).
export const SPECIES = {
  mote: { from: 'I.a', to: 'I.c', rate: 1.1, max: 16, life: [6, 14], r: 0,
    make: (c) => { c.vx = rnd(-4, 4); c.vy = rnd(-9, -3); c.size = rnd(0.8, 2); },
    step: (c, dt) => { c.vx += rnd(-6, 6) * dt; c.x += c.vx * dt; c.y += c.vy * dt; },
    draw: (g, c, a, col) => { g.globalAlpha = a * 0.45; g.fillStyle = col.dust; g.beginPath(); g.arc(c.x, c.y, c.size, 0, TAU); g.fill(); } },
  cursor: { from: 'I.a', to: 'I.d', rate: 1 / 45, max: 1, life: [22, 30], r: 16,
    label: 'A stray mouse cursor, from someone else’s computer. Click it: it clicks for you.',
    make: (c, b) => { c.tx = c.x; c.ty = c.y; c.wait = 0; c.b = b; },
    step: (c, dt) => {
      if ((c.wait -= dt) <= 0) { c.tx = c.b.a + rnd(0.15, 0.85) * (c.b.b - c.b.a); c.ty = c.b.top + rnd(0.1, 0.85) * (c.b.h); c.wait = rnd(1.5, 4); }
      const k = 1 - Math.exp(-dt * 2.2); c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k;
    },
    draw: (g, c, a, col) => {
      const s = c.hit ? 0.85 : 1;
      g.save(); g.translate(c.x, c.y); g.scale(s, s); g.globalAlpha = a * 0.85;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 17); g.lineTo(4.5, 13); g.lineTo(7.5, 19.5); g.lineTo(10, 18.4); g.lineTo(7.2, 12.2); g.lineTo(12.6, 12.2); g.closePath();
      g.fillStyle = col.fg; g.strokeStyle = col.bg; g.lineWidth = 1.4; g.fill(); g.stroke(); g.restore();
    } },
};

export function startLife(canvas, read, opts = {}) {
  const g = canvas.getContext('2d');
  const game = document.querySelector('.game');
  const tip = document.createElement('div'); tip.className = 'lifetip'; tip.setAttribute('aria-hidden', 'true'); tip.hidden = true; document.body.append(tip);
  let W = 0, H = 0, dpr = 1, box = null, sides = [], col = { fg: '#fff', bg: '#000', dust: '#fff', accent: '#58a6ff', light: false };
  let life = [], pops = [], born = { seeds: null, shards: null }, seedT = {}, shardT = {}, moment = null, lastStyle = 0, hover = null, w = null, still = false, drawnStill = '';
  const measure = () => {
    const r = game?.getBoundingClientRect();
    box = r ? { l: r.left, r: r.right, top: Math.max(0, r.top) } : null;
    sides = box ? [[0, box.l, 0], [box.r, W, 1]].filter(([a, b]) => b - a >= MIN_GUTTER).map(([a, b, i]) => ({ a, b, i, top: box.top, h: H - box.top })) : [];
  };
  const resize = () => { dpr = Math.min(1.5, devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); measure(); drawnStill = ''; };
  addEventListener('resize', resize); addEventListener('scroll', () => { measure(); drawnStill = ''; }, { passive: true });
  resize();

  // the seeds and crystals: where each one sits in its gutter (stable), and whether it's new
  const seedAt = (i, sd) => ({ x: sd.a + (0.12 + 0.76 * hash(i, 1)) * (sd.b - sd.a), y: H - 10 - hash(i, 2) * 26 });
  const shardAt = (i, sd) => ({ x: sd.a + (0.1 + 0.8 * hash(i, 3)) * (sd.b - sd.a), y: sd.top + sd.h * (0.42 + 0.46 * hash(i, 4)), size: 5 + hash(i, 5) * 7, rot: hash(i, 6) * 0.8 - 0.4 });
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

  // a moment: everything rushes to a point (the gutter's inner edge at the chip's height), then fades
  function startMoment(kind) {
    const chip = document.getElementById('chip')?.getBoundingClientRect();
    const cy = chip ? chip.top + chip.height / 2 : H / 2;
    moment = { kind, t: 0, cy };
    for (const c of life) { c.rush = { x: c.side.i ? c.side.a : c.side.b, y: cy }; c.die = Math.min(c.die ?? Infinity, c.t + 1.2); }
  }

  function draw(now, dt) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!box || !sides.length || !w) return;
    for (let i = 0; i < w.seeds; i++) drawSeed(i, now);
    for (let i = 0; i < w.shards; i++) drawShard(i, now);
    for (const c of life) {
      const sp = SPECIES[c.sp], fadeIn = Math.min(1, c.t / 1.5), left = (c.die ?? c.end) - c.t;
      sp.draw(g, c, Math.max(0, Math.min(fadeIn, left / 1.2)), col);
    }
    for (const p of pops) { g.globalAlpha = Math.max(0, 1 - p.t / 1.4); g.fillStyle = col.fg; g.font = '600 13px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.fillText(p.text, p.x, p.y - p.t * 22); }
    if (moment) {
      // the pull: lines from each gutter toward the chip's height, brightest at the start
      const k = moment.t / (moment.kind === 'sing' ? 2.2 : 1.6);
      for (const sd of sides) {
        const x = sd.i ? sd.a : sd.b;
        g.globalAlpha = Math.max(0, 1 - k) * (moment.kind === 'sing' ? 0.9 : 0.6);
        const grad = g.createRadialGradient(x, moment.cy, 0, x, moment.cy, Math.max(30, (sd.b - sd.a) * (1 - k)));
        grad.addColorStop(0, moment.kind === 'sing' ? '#ffffff' : col.accent); grad.addColorStop(1, 'transparent');
        g.fillStyle = grad; g.fillRect(sd.a, sd.top, sd.b - sd.a, sd.h);
      }
    }
    g.globalAlpha = 1;
  }

  function step(dt) {
    for (const sd of sides) for (const [id, sp] of Object.entries(SPECIES)) {
      if (moment || !within(w, sp.from, sp.to)) continue;
      const n = life.filter((c) => c.sp === id && c.side === sd).length;
      const cap = sp.max === 1 ? (life.some((c) => c.sp === id) ? 0 : 1) : sp.max;
      if (n < cap && Math.random() < sp.rate * dt) {
        const c = { sp: id, side: sd, t: 0, end: rnd(...sp.life), x: sd.a + rnd(0.1, 0.9) * (sd.b - sd.a), y: sd.top + rnd(0.15, 0.95) * sd.h };
        sp.make(c, sd); life.push(c);
      }
    }
    for (const c of life) {
      c.t += dt;
      if (c.rush) { const k = 1 - Math.exp(-dt * 5); c.x += (c.rush.x - c.x) * k; c.y += (c.rush.y - c.y) * k; }
      else SPECIES[c.sp].step(c, dt);
    }
    life = life.filter((c) => c.t < (c.die ?? c.end) && c.x > -40 && c.x < W + 40 && c.y > -40);
    for (const p of pops) p.t += dt;
    pops = pops.filter((p) => p.t < 1.4);
    if (moment && (moment.t += dt) > 2.4) moment = null;
  }

  // pointing and clicking: only in the gutters, only on the page itself (never through a card or dialog)
  const onPage = (e) => (e.target === document.body || e.target === document.documentElement) && box && (e.clientX < box.l || e.clientX > box.r);
  function find(x, y) {
    for (const c of life) { const r = SPECIES[c.sp].r; if (r && !c.rush && Math.hypot(c.x + 5 - x, c.y + 9 - y) < r) return { kind: c.sp, c, label: SPECIES[c.sp].label }; }
    for (let i = 0; i < (w?.shards ?? 0); i++) { const sd = sideOf(i); if (!sd) continue; const p = shardAt(i, sd); if (Math.hypot(p.x - x, p.y - y) < p.size + 6) return { kind: 'shard', label: 'An Intelligence Shard, left by The Singularity. Click to read what Shards do.' }; }
    for (let i = 0; i < (w?.seeds ?? 0); i++) { const sd = sideOf(i); if (!sd) continue; const p = seedAt(i, sd); if (Math.hypot(p.x - x, p.y - y) < 10) return { kind: 'seed', label: 'A Knowledge seed: what a distillation kept. Click to read what Knowledge does.' }; }
    return null;
  }
  document.addEventListener('pointermove', (e) => {
    const h = onPage(e) ? find(e.clientX, e.clientY) : null;
    hover = h;
    document.body.classList.toggle('life-hover', !!h);
    tip.hidden = !h;
    if (h) { tip.textContent = h.label; tip.style.left = `${Math.min(e.clientX + 14, innerWidth - 250)}px`; tip.style.top = `${e.clientY + 16}px`; }
  }, { passive: true });
  document.addEventListener('click', (e) => {
    if (!onPage(e)) return;
    const h = find(e.clientX, e.clientY);
    if (!h) return;
    const text = opts.poke?.(h.kind);
    if (h.c) { h.c.hit = true; h.c.die = Math.min(h.c.end, h.c.t + 0.5); }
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
        const cs = getComputedStyle(document.body);
        col.light = document.documentElement.dataset.theme === 'light';
        col.accent = cs.getPropertyValue('--accent').trim() || col.accent;
        col.fg = cs.getPropertyValue('--fg').trim() || col.fg;
        col.bg = cs.getPropertyValue('--bg').trim() || col.bg;
        col.dust = col.light ? '#7a6a55' : '#e8dcc6';
        col.shard = col.light ? '#7c5cd6' : '#b9a3ff';
        lastStyle = now; measure();
      }
      w = st.w;
      // new seeds sprout and new crystals fall in; on load, the ones you have are just there
      if (born.seeds != null && w.seeds > born.seeds) for (let i = born.seeds; i < w.seeds; i++) seedT[i] = now;
      if (born.shards != null && w.shards > born.shards) for (let i = born.shards; i < w.shards; i++) shardT[i] = now + 500 + (i - born.shards) * 120;
      born = { seeds: w.seeds, shards: w.shards };
      if (st.still) {
        life = []; moment = null;
        const key = `${w.seeds}|${w.shards}|${W}x${H}|${box?.l}|${box?.top}|${col.accent}`;
        if (key !== drawnStill) { draw(1e9, 0); drawnStill = key; }
      } else { drawnStill = ''; step(dt); draw(now, dt); }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { moment: (kind) => { if (!read().still) startMoment(kind); } };
}
