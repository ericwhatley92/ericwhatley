// uplink.js: after each release, beam the signed image from a ground station up to the spacecraft.
// The celebration grows with the release number: a blink, then sparks, then the ops room,
// then the whole constellation, then fireworks and an aurora for the final release.
import { reducedMotion } from './utils.js';

const CAPS = [
  'ACK from the spacecraft. First release on orbit.',
  'ACK. The spacecraft checked the signature before it loaded the image.',
  'ACK. The ops room is clapping. Somebody brought donuts.',
  'ACK. Crosslinked to the whole constellation. Fireworks authorized.',
  'Final release on orbit across the fleet. Every bit traces back to a commit. Take the rest of the day off.',
];
const FINDINGS = 'Uplinked, with findings. The spacecraft took it. The accreditor noticed.';
const COLORS = ['#3ddc97', '#7cc4ff', '#ffb454', '#ff6b78', '#c792ea', '#ffffff'];
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, p) => a + (b - a) * p;

export function uplink(root, { rel, ok }) {
  const level = ok ? Math.max(1, Math.min(5, rel)) : 0;
  root.hidden = false;
  root.innerHTML = '<canvas aria-hidden="true"></canvas><p class="uplink-cap mono" aria-live="polite"></p><button type="button" class="btn btn-sm uplink-skip">skip ▸▸</button>';
  const cv = root.querySelector('canvas'), cap = root.querySelector('.uplink-cap'), skipB = root.querySelector('.uplink-skip');
  const W = root.clientWidth || 640, H = W < 560 ? 200 : 240, dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.height = `${H}px`;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);

  // ── the scene
  const R = Math.max(W * 1.15, 720), cx = W / 2, cy = H + R - 64;
  const surf = (x) => cy - Math.sqrt(R * R - (x - cx) ** 2);
  const dish = { x: W * 0.24, y: surf(W * 0.24) };
  const sat = (t) => ({ x: W * 0.66 + t * 5, y: 58 - t * 1.2 });
  const fleet = level >= 4 ? [{ x: W * 0.1, y: 74 }, { x: W * 0.42, y: 34 }, { x: W * 0.9, y: 66 }] : [];
  const stars = Array.from({ length: Math.round(W / 5) }, () => ({ x: Math.random() * W, y: Math.random() * (H - 40), r: Math.random() * 1.2 + 0.2, p: Math.random() * 6 }));
  const T0 = 0.5, ACK = 2.3, END = level ? 3.4 + level * 0.9 : 3.6;
  const LINK0 = ACK + 0.3, LINKD = 0.45;                 // crosslink timing (level 4+)
  const DOWN0 = LINK0 + fleet.length * LINKD + 0.2;      // downlink from every satellite (level 5)

  // ── particles
  let parts = [];
  const burst = (x, y, n, sp, opts = {}) => {
    for (let i = 0; i < n; i++) {
      const a = opts.up ? rnd(-Math.PI * 0.85, -Math.PI * 0.15) : rnd(0, Math.PI * 2), s = rnd(sp[0], sp[1]);
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.9, 1.7), age: 0, c: opts.c ?? COLORS[(Math.random() * COLORS.length) | 0],
        g: opts.g ?? 40, sz: opts.sz ?? rnd(1.2, 2.4), conf: !!opts.conf, rot: rnd(0, 6) });
    }
  };
  const rockets = [];
  const firework = () => { const x = rnd(W * 0.12, W * 0.88); rockets.push({ x, y: surf(x) - 4, ty: rnd(36, H * 0.45), vy: -rnd(150, 210) }); };
  const events = [];
  const at = (time, fn) => events.push({ time, fn, done: false });
  if (level >= 2) at(ACK, () => burst(sat(ACK).x, sat(ACK).y, 34, [20, 80], { g: 0, c: '#ffffff', sz: 1.4 }));
  if (level >= 3) at(ACK + 0.2, () => burst(dish.x, dish.y - 6, 110, [90, 230], { up: true, g: 170, conf: true }));
  if (level === 4) [0.7, 1.1, 1.5, 2.1].forEach((d) => at(ACK + d, firework));
  if (level === 5) for (let d = 0.5; ACK + d < END - 0.7; d += 0.3) at(ACK + d, firework);

  function step(dt) {
    for (const r of rockets) {
      r.y += r.vy * dt;
      if (r.y <= r.ty && !r.done) { r.done = true; burst(r.x, r.y, 60, [30, 120], { g: 35, c: COLORS[(Math.random() * 5) | 0] }); }
    }
    for (let i = rockets.length - 1; i >= 0; i--) if (rockets[i].done) rockets.splice(i, 1);
    for (const p of parts) {
      p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 8;
      if (p.conf) { p.vx *= 0.985; p.vy = Math.min(p.vy, 90); }
    }
    parts = parts.filter((p) => p.age < p.life && p.y < H + 10);
  }

  function beam(a, b, p, col, w = 1.5) {
    g.strokeStyle = col; g.globalAlpha = 0.25; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(lerp(a.x, b.x, p), lerp(a.y, b.y, p)); g.stroke();
    g.globalAlpha = 1;
  }
  function packets(a, b, p, t, col) {
    beam(a, b, p, col);
    g.fillStyle = col;
    for (let k = 0; k < 9; k++) {
      const s = (t * 1.4 + k / 9) % 1;
      if (s > p) continue;
      g.fillRect(lerp(a.x, b.x, s) - 2, lerp(a.y, b.y, s) - 2, 4, 4);
    }
    g.shadowColor = col; g.shadowBlur = 12; g.beginPath(); g.arc(lerp(a.x, b.x, p), lerp(a.y, b.y, p), 3.5, 0, 7); g.fill(); g.shadowBlur = 0;
  }
  function drawSat(s, lit, col, scale = 1) {
    g.save(); g.translate(s.x, s.y); g.rotate(-0.12); g.scale(scale, scale);
    g.fillStyle = '#2b5c9e'; g.fillRect(-26, -4, 16, 8); g.fillRect(10, -4, 16, 8);
    g.strokeStyle = '#7cc4ff'; g.lineWidth = 0.6;
    for (const x0 of [-26, 10]) for (let x = x0 + 4; x < x0 + 16; x += 4) { g.beginPath(); g.moveTo(x, -4); g.lineTo(x, 4); g.stroke(); }
    g.fillStyle = '#c9d3de'; g.fillRect(-7, -6, 14, 12);
    g.fillStyle = lit ? col : '#56606b';
    if (lit) { g.shadowColor = col; g.shadowBlur = 14; }
    g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.fill(); g.shadowBlur = 0;
    g.restore();
  }

  function draw(t, still = false) {
    g.fillStyle = '#050a14'; g.fillRect(0, 0, W, H);
    for (const s of stars) { g.globalAlpha = still ? 0.7 : 0.45 + 0.4 * Math.sin(t * 2 + s.p); g.fillStyle = '#dfe9f5'; g.fillRect(s.x, s.y, s.r, s.r); }
    g.globalAlpha = 1;

    // aurora on the final release
    if (level === 5 && t > ACK) {
      const a = clamp01((t - ACK) / 1.2);
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        for (let x = 0; x <= W; x += 8) {
          const y = surf(x) - 26 - k * 9 - 8 * Math.sin(x / 70 + t * 1.5 + k);
          x ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.strokeStyle = ['#3ddc97', '#7cc4ff', '#c792ea'][k]; g.globalAlpha = 0.22 * a; g.lineWidth = 10; g.stroke();
      }
      g.globalAlpha = 1;
    }

    // earth and its atmosphere
    const eg = g.createLinearGradient(0, cy - R, 0, cy - R + 140);
    eg.addColorStop(0, '#1f5d99'); eg.addColorStop(1, '#0a1f3a');
    g.fillStyle = eg; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(124,196,255,0.45)'; g.lineWidth = 5; g.shadowColor = '#7cc4ff'; g.shadowBlur = 18;
    g.beginPath(); g.arc(cx, cy, R + 1, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.shadowBlur = 0;

    // ground station
    g.strokeStyle = '#c9d3de'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(dish.x, dish.y); g.lineTo(dish.x, dish.y - 7); g.stroke();
    g.beginPath(); g.arc(dish.x + 2, dish.y - 9, 7, Math.PI * 0.85, Math.PI * 1.85); g.stroke();

    const S = sat(Math.min(t, END)), col = level ? '#3ddc97' : '#ffb454';
    if (t >= T0 && t < ACK + 0.25) packets({ x: dish.x + 4, y: dish.y - 14 }, S, clamp01((t - T0) / (ACK - T0)), t, '#7cc4ff');
    if (t >= ACK && !still) for (let k = 0; k < (level >= 3 ? 3 : 1); k++) {
      const r = (t - ACK - k * 0.35) * 70;
      if (r > 0 && r < 90) { g.strokeStyle = col; g.globalAlpha = 1 - r / 90; g.lineWidth = 1.5; g.beginPath(); g.arc(S.x, S.y, r, 0, 7); g.stroke(); g.globalAlpha = 1; }
    }

    // the rest of the fleet: crosslinks out, then (release 5) everyone talks back to the ground
    fleet.forEach((f, i) => {
      const s0 = LINK0 + i * LINKD, p = clamp01((t - s0) / LINKD), lit = t >= s0 + LINKD;
      if (t >= s0 && !lit) packets(S, f, p, t, '#c792ea');
      if (lit) beam(S, f, 1, '#c792ea', 1);
      drawSat(f, lit, '#c792ea', 0.7);
      if (level === 5 && t >= DOWN0) {
        const gx = W * (0.15 + 0.3 * i), q = clamp01((t - DOWN0 - i * 0.15) / 0.6);
        if (q > 0) packets(f, { x: gx, y: surf(gx) }, q, t, '#ffb454');
      }
    });
    drawSat(S, t >= ACK, col);

    for (const r of rockets) { g.fillStyle = '#ffe9b0'; g.fillRect(r.x - 1, r.y, 2, 6); }
    for (const p of parts) {
      g.globalAlpha = clamp01(1 - p.age / p.life); g.fillStyle = p.c;
      if (p.conf) { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-2.5, -1.2, 5, 2.4); g.restore(); }
      else g.fillRect(p.x, p.y, p.sz, p.sz);
    }
    g.globalAlpha = 1;

    if (level === 5 && t > ACK + 0.8) {
      g.globalAlpha = clamp01((t - ACK - 0.8) / 0.8);
      g.fillStyle = '#ffffff'; g.font = `700 ${W < 560 ? 15 : 20}px "JetBrains Mono", monospace`; g.textAlign = 'center';
      g.shadowColor = '#3ddc97'; g.shadowBlur = 16; g.fillText('ALL SYSTEMS NOMINAL', W / 2, 30); g.shadowBlur = 0; g.globalAlpha = 1;
    }

    cap.textContent = t < ACK
      ? `uplink r${rel}.0 → spacecraft · ${Math.round(clamp01((t - T0) / (ACK - T0)) * 100)}%`
      : level ? CAPS[level - 1] : FINDINGS;
  }

  let t = 0, last = performance.now(), stopped = false;
  const finish = () => { stopped = true; parts = []; rockets.length = 0; draw(END + 5, true); skipB.hidden = true; };
  skipB.addEventListener('click', finish);
  if (reducedMotion()) return finish();
  (function frame(now) {
    if (stopped || !root.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    for (const e of events) if (!e.done && t >= e.time) { e.done = true; e.fn(); }
    step(dt); draw(t);
    if (t >= END && !parts.length && !rockets.length) return finish();
    requestAnimationFrame(frame);
  })(last);
}
