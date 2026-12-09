// map.js: draws the valley and handles the camera. Drag to pan, wheel or pinch to zoom, and a
// click (a press that didn't move) goes to the game. The terrain is cached in an offscreen canvas
// and redrawn only when trees, seasons or the land change; everything alive is drawn per frame.
// Read-only with respect to the game state.
import { BUILDINGS } from '../content/buildings.js';
import { T, idx, inLand } from '../engine/world.js';
import { siteProblem, land, seasonIdx, hourOf } from '../engine/sim.js';
import { AGES } from '../content/ages.js';
import { drawBuilding } from './art.js';
import { createLife } from './life.js';
import { UNITS } from '../content/units.js';
import { fx as combatFx } from '../systems/combat.js';
import { drawFounderSprite } from './portrait.js';
import { CALLINGS } from '../content/callings.js';

export const TS = 24;   // world units per tile
const GROUND = { [T.water]: '#2a5a86', [T.grass]: '#5a763e', [T.forest]: '#4f6d37', [T.rock]: '#77746c', [T.clay]: '#94623d', [T.ore]: '#6a5c66' };
const WINTER_GRASS = '#8d9a86';
const LEAF = [['#2f5a24', '#4a8a34'], ['#2a4f20', '#3f7a2c'], ['#7a4a1e', '#c0782a'], ['#3a4a3a', '#e8eef0']];   // by season: shade, light

export function createMap(canvas, { onClick, onHover, onLeave, sound }) {
  const ctx = canvas.getContext('2d');
  const life = createLife({ sound });
  let gfx = {}, sharp = true, simT = -1, tickAt = 0, shots = [], hero = null;
  const cam = { x: 0, y: 0, z: 24, fitted: false };   // x, y: the world tile at the top-left; z: screen px per tile
  let cw = 0, ch = 0, dpr = 1, last = null, ground = null, groundSig = '', lastT = performance.now(), shade = 0;

  // ── sizing
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    cw = Math.max(200, Math.floor(r.width)); ch = Math.max(160, Math.floor(r.height));
    dpr = sharp ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
    if (last) { clamp(last[0]); }
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();

  // ── camera
  const minZ = (s) => Math.min(cw / s.map.w, ch / s.map.h) * 0.98;
  function clamp(s) {
    const zmin = minZ(s);
    cam.z = Math.max(zmin, Math.min(56, cam.z));
    const vw = cw / cam.z, vh = ch / cam.z;
    cam.x = vw >= s.map.w ? (s.map.w - vw) / 2 : Math.max(-2, Math.min(s.map.w - vw + 2, cam.x));
    cam.y = vh >= s.map.h ? (s.map.h - vh) / 2 : Math.max(-2, Math.min(s.map.h - vh + 2, cam.y));
  }
  function fitLand(s) {
    const L = land(s);
    if (cw < 600) {   // phones: close enough to tap, centered on the town hall
      const h = s.b.find((b) => b.type === 'hall') ?? s.map.start;
      cam.z = cw / 14;
      cam.x = h.x + 0.5 - cw / cam.z / 2; cam.y = h.y + 0.5 - ch / cam.z / 2;
    } else {
      cam.z = Math.min(cw / (L.w + 1), ch / (L.h + 1));
      cam.x = L.x + L.w / 2 - cw / cam.z / 2; cam.y = L.y + L.h / 2 - ch / cam.z / 2;
    }
    clamp(s);
  }
  function zoomAt(s, factor, sx, sy) {
    const wx = cam.x + sx / cam.z, wy = cam.y + sy / cam.z;
    cam.z *= factor; clamp(s);
    cam.x = wx - sx / cam.z; cam.y = wy - sy / cam.z; clamp(s);
  }
  const toWorld = (sx, sy) => ({ x: cam.x + sx / cam.z, y: cam.y + sy / cam.z });
  const toScreen = (wx, wy) => [(wx - cam.x) * cam.z, (wy - cam.y) * cam.z];
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const tileAt = (e) => {
    if (!last) return null;
    const [sx, sy] = local(e), w = toWorld(sx, sy), x = Math.floor(w.x), y = Math.floor(w.y);
    return x >= 0 && y >= 0 && x < last[0].map.w && y < last[0].map.h ? { x, y } : null;
  };

  // ── pointer: drag pans, a still press clicks, two fingers pinch
  const ptrs = new Map();
  let drag = null, pinch = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, local(e));
    if (ptrs.size === 1) drag = { start: local(e), cam: { x: cam.x, y: cam.y }, moved: false, button: e.button };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z }; drag = null; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, local(e));
    if (pinch && ptrs.size === 2 && last) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomAt(last[0], (pinch.z * d / pinch.d) / cam.z, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      return;
    }
    if (drag && last) {
      const [sx, sy] = local(e), dx = sx - drag.start[0], dy = sy - drag.start[1];
      if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; canvas.classList.add('panning'); }
      if (drag.moved) { cam.x = drag.cam.x - dx / cam.z; cam.y = drag.cam.y - dy / cam.z; clamp(last[0]); return; }
    }
    onHover(tileAt(e), e);
  });
  const end = (e) => {
    const wasDrag = drag;
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (e.type === 'pointerup' && wasDrag && !wasDrag.moved && ptrs.size === 0) {
      const t = tileAt(e);
      if (wasDrag.button === 2) onClick(-1, -1, e);
      else if (t) onClick(t.x, t.y, e);
    }
    if (ptrs.size === 0) { drag = null; canvas.classList.remove('panning'); }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('mouseleave', () => onLeave());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    if (!last) return;
    e.preventDefault();
    const [sx, sy] = local(e);
    zoomAt(last[0], Math.exp(-Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) / 600), sx, sy);
  }, { passive: false });

  // ── the terrain cache: one image of the whole valley at TS per tile
  function groundLayer(s) {
    const m = s.map, si = seasonIdx(s);
    let fsum = 0; for (let k = 0; k < m.forest.length; k += 3) fsum += Math.round(m.forest[k] * 8);
    const sig = `${m.w}x${m.h}:${si}:${fsum}:${s.age}:${gfx.grid !== false}`;
    if (sig === groundSig && ground) return ground;
    groundSig = sig;
    ground ??= document.createElement('canvas');
    ground.width = m.w * TS; ground.height = m.h * TS;
    const g = ground.getContext('2d');
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const k = idx(x, y), t = m.t[k], v = ((x * 7 + y * 13) % 5) / 5;
      const bare = t === T.forest && m.forest[k] < 0.15;
      g.fillStyle = si === 3 && (t === T.grass || t === T.forest || bare) ? WINTER_GRASS : GROUND[bare ? T.grass : t];
      g.fillRect(x * TS, y * TS, TS, TS);
      if (t === T.grass || bare) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(x * TS + 3 + v * 12, y * TS + 5 + v * 9, 2, 2); g.fillRect(x * TS + 15 - v * 8, y * TS + 16, 2, 2); }
      if (t === T.forest && m.forest[k] > 0.02) trees(g, x, y, m.forest[k], si);
      if (bare && m.forest[k] < 0.15) { g.fillStyle = '#6a4a2a'; g.fillRect(x * TS + 7, y * TS + 12, 3, 2); g.fillRect(x * TS + 15, y * TS + 7, 3, 2); }
      if (t === T.rock || t === T.ore) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x * TS + 5, y * TS + 6 + v * 4, 6, 4); g.fillRect(x * TS + 13, y * TS + 13, 5, 4); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x * TS + 5, y * TS + 5 + v * 4, 6, 1); }
      if (t === T.ore) { g.fillStyle = '#c0703a'; g.fillRect(x * TS + 7, y * TS + 15, 3, 3); g.fillRect(x * TS + 15, y * TS + 7, 3, 3); }
      if (t === T.clay) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x * TS + 4, y * TS + 12, 14, 2); }
      if (si === 3 && (t === T.rock || t === T.ore)) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x * TS + 4, y * TS + 4, 8, 3); }
      // soft shoreline
      if (t === T.water) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < m.w && ny < m.h && m.t[idx(nx, ny)] !== T.water) { g.fillStyle = 'rgba(200,190,140,0.35)'; g.fillRect(x * TS + (dx > 0 ? TS - 2 : 0), y * TS + (dy > 0 ? TS - 2 : 0), dx ? 2 : TS, dy ? 2 : TS); }
      }
    }
    if (gfx.grid !== false) {
    g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 1; g.beginPath();
    for (let x = 1; x < m.w; x++) { g.moveTo(x * TS + 0.5, 0); g.lineTo(x * TS + 0.5, m.h * TS); }
    for (let y = 1; y < m.h; y++) { g.moveTo(0, y * TS + 0.5); g.lineTo(m.w * TS, y * TS + 0.5); }
    g.stroke();
    }
    return ground;
  }
  function trees(g, x, y, d, si) {
    const n = Math.max(1, Math.round(d * 4)), spots = [[6, 8], [16, 6], [10, 16], [18, 17]], [shade, light] = LEAF[si];
    for (let i = 0; i < n; i++) {
      const [px, py] = spots[(i + x + y) % 4];
      g.fillStyle = '#4a3220'; g.fillRect(x * TS + px - 0.6, y * TS + py + 2, 1.4, 3);
      g.fillStyle = shade; g.beginPath(); g.arc(x * TS + px, y * TS + py, 4.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = light; g.beginPath(); g.arc(x * TS + px - 1, y * TS + py - 1.2, si === 3 ? 2.2 : 2.6, 0, Math.PI * 2); g.fill();
    }
  }

  // ── a frame
  function draw(s, view, gameRate = 1, g = {}) {
    gfx = g;
    if ((g.sharp !== false) !== sharp) { sharp = g.sharp !== false; resize(); }
    last = [s, view];
    if (!cam.fitted) { cam.fitted = true; resize(); fitLand(s); }
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    life.update(s, dt, gameRate, gfx);
    const c = ctx, k = cam.z / TS;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#14181f'; c.fillRect(0, 0, cw, ch);
    c.setTransform(dpr * k, 0, 0, dpr * k, -cam.x * cam.z * dpr, -cam.y * cam.z * dpr);
    c.imageSmoothingEnabled = cam.z < TS;
    c.drawImage(groundLayer(s), 0, 0);
    const vx0 = Math.max(0, Math.floor(cam.x)), vy0 = Math.max(0, Math.floor(cam.y));
    const vx1 = Math.min(s.map.w, Math.ceil(cam.x + cw / cam.z)), vy1 = Math.min(s.map.h, Math.ceil(cam.y + ch / cam.z));
    // moving water
    c.fillStyle = 'rgba(255,255,255,0.13)';
    if (gfx.water !== false) for (let y = vy0; y < vy1; y++) for (let x = vx0; x < vx1; x++) if (s.map.t[idx(x, y)] === T.water) {
      const ph = (now / 900 + x * 0.7 + y * 1.3) % 1;
      c.fillRect(x * TS + ph * 16, y * TS + 7 + (x % 3) * 4, 6, 1.4);
    }
    // overlays under buildings
    const ring = (cx, cy, r, color) => { c.strokeStyle = color; c.setLineDash([4, 4]); c.lineWidth = 1.5; c.beginPath(); c.arc(cx * TS + TS / 2, cy * TS + TS / 2, (r + 0.5) * TS, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); };
    if (view.overlay === 'reach' || view.placing === 'store') for (const b of s.b) { const d = BUILDINGS[b.type]; if (d.reach) ring(b.x, b.y, d.reach, 'rgba(242,181,68,0.55)'); }
    if (view.overlay === 'water' || ['well', 'hut', 'stonehouse'].includes(view.placing)) for (const b of s.b) if (b.type === 'well') ring(b.x, b.y, BUILDINGS.well.water, 'rgba(124,196,255,0.7)');
    const sel = view.sel && s.b.find((b) => b.id === view.sel);
    if (sel && BUILDINGS[sel.type].guard === 'archer') ring(sel.x, sel.y, UNITS.archer.range - 0.5 + (s.map.t[idx(sel.x, sel.y)] === T.rock ? 1 : 0), 'rgba(255,107,120,0.85)');
    if (sel) { const d = BUILDINGS[sel.type]; if (d.reach) ring(sel.x, sel.y, d.reach, 'rgba(242,181,68,0.9)'); if (d.water) ring(sel.x, sel.y, d.water, 'rgba(124,196,255,0.9)'); }

    // buildings, back to front
    const si = seasonIdx(s), hour = hourOf(s), night = shade > 0.08;
    const sorted = s.b.filter((b) => b.x >= vx0 - 1 && b.x <= vx1 && b.y >= vy0 - 1 && b.y <= vy1).sort((a, b) => a.y - b.y || a.x - b.x);
    for (const b of sorted) building(c, b, s, si, night, now, b.id === view.sel);
    life.draw(c, s, TS, now);
    drawSites(c, s, now);
    drawHero(c, s, now, dt, gameRate);
    drawCombat(c, s, now, gameRate);

    // locked land: fog with a label
    const L = land(s);
    c.fillStyle = 'rgba(12,15,22,0.58)';
    c.fillRect(0, 0, s.map.w * TS, L.y * TS);
    c.fillRect(0, (L.y + L.h) * TS, s.map.w * TS, (s.map.h - L.y - L.h) * TS);
    c.fillRect(0, L.y * TS, L.x * TS, L.h * TS);
    c.fillRect((L.x + L.w) * TS, L.y * TS, (s.map.w - L.x - L.w) * TS, L.h * TS);
    c.strokeStyle = 'rgba(242,181,68,0.55)'; c.setLineDash([8, 6]); c.lineWidth = 2; c.strokeRect(L.x * TS, L.y * TS, L.w * TS, L.h * TS); c.setLineDash([]);

    // hover and placement ghost
    const h = view.hover;
    if (h && view.placing) {
      const bad = siteProblem(s, view.placing, h.x, h.y), d = BUILDINGS[view.placing];
      c.globalAlpha = 0.8; drawBuilding(c, view.placing, h.x * TS, h.y * TS, TS, { season: si }); c.globalAlpha = 1;
      if (bad) { c.fillStyle = 'rgba(192,57,43,0.45)'; c.fillRect(h.x * TS, h.y * TS, TS, TS); }
      c.strokeStyle = bad ? '#ff6b78' : '#57d08a'; c.lineWidth = 2; c.strokeRect(h.x * TS + 1, h.y * TS + 1, TS - 2, TS - 2);
      if (d.reach) ring(h.x, h.y, d.reach, 'rgba(242,181,68,0.9)');
      if (d.water) ring(h.x, h.y, d.water, 'rgba(124,196,255,0.9)');
      if (d.site?.near) ring(h.x, h.y, d.site.near.radius - 0.5, 'rgba(255,255,255,0.6)');
      if (d.guard === 'archer') ring(h.x, h.y, UNITS.archer.range - 0.5 + (s.map.t[idx(h.x, h.y)] === T.rock ? 1 : 0), 'rgba(255,107,120,0.8)');
    } else if (h) { c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.5; c.strokeRect(h.x * TS + 1, h.y * TS + 1, TS - 2, TS - 2); }

    // night falls (and lights come on after it)
    // a gentle dusk: faint, eased, and switched off at high speed where days flash past
    const nightness = hour >= 21 || hour < 4 ? 1 : hour >= 18 ? (hour - 18) / 3 : hour < 7 ? (7 - hour) / 3 : 0;
    const maxDark = gfx.daynight === false ? 0 : gameRate <= 1 ? 0.2 : gameRate <= 2 ? 0.1 : 0;
    shade += (nightness * maxDark - shade) * Math.min(1, dt * 0.8);
    const dark = shade;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (dark > 0) { c.fillStyle = `rgba(14,20,48,${dark})`; c.fillRect(0, 0, cw, ch); }
    if (dark > 0.08) {
      c.setTransform(dpr * k, 0, 0, dpr * k, -cam.x * cam.z * dpr, -cam.y * cam.z * dpr);
      for (const b of sorted) if (['hut', 'stonehouse', 'hall', 'scholar', 'store', 'workshop'].includes(b.type) && !b.fire) {
        const gx = b.x * TS + 12, gy = b.y * TS + 14, grd = c.createRadialGradient(gx, gy, 0, gx, gy, 14);
        grd.addColorStop(0, `rgba(255,200,110,${Math.min(0.3, shade * 1.5)})`); grd.addColorStop(1, 'rgba(255,200,110,0)');
        c.fillStyle = grd; c.fillRect(gx - 14, gy - 14, 28, 28);
      }
      for (const b of sorted) if (b.fire || (['kiln', 'smelter', 'charcoal', 'smithy'].includes(b.type) && b.status === 'working')) {
        const gx = b.x * TS + 12, gy = b.y * TS + 14, grd = c.createRadialGradient(gx, gy, 0, gx, gy, 22);
        grd.addColorStop(0, `rgba(255,140,60,${Math.min(0.4, shade * 2)})`); grd.addColorStop(1, 'rgba(255,140,60,0)');
        c.fillStyle = grd; c.fillRect(gx - 22, gy - 22, 44, 44);
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    // fog labels, kept upright and readable
    if (L.w < s.map.w) {
      c.font = '600 12px "Space Grotesk", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(242,181,68,0.85)';
      const next = AGES[s.age]; const txt = next ? `Opens in Age ${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][s.age + 1]}: ${next.name}` : '';
      const [ax, ay] = toScreen(L.x + L.w / 2, L.y - 1.2), [bx, by] = toScreen(L.x + L.w / 2, L.y + L.h + 1.2);
      if (ay > 10) c.fillText(txt, ax, ay); if (by < ch - 10) c.fillText(txt, bx, by);
    }
    life.drawScreen(c, cw, ch, toScreen);
  }

  // ── the three ancient sites: faint until the Wayfarer points them out, then marked until visited
  function drawSites(c, s, now) {
    for (const o of s.story?.sites ?? []) {
      const x = o.x * TS, y = o.y * TS;
      c.globalAlpha = o.seen ? 1 : 0.55;
      if (o.kind === 'stones') {
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, sx = x + 12 + Math.cos(a) * 7, sy = y + 13 + Math.sin(a) * 5; c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(sx - 1.6, sy + 1, 3.4, 1.4); c.fillStyle = '#9a978e'; c.beginPath(); c.roundRect(sx - 1.6, sy - 4.5, 3.2, 5.5, 1); c.fill(); }
        if (o.seen) { c.strokeStyle = `rgba(150,170,255,${0.25 + 0.2 * Math.sin(now / 600)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(x + 12, y + 13, 9, 6.5, 0, 0, Math.PI * 2); c.stroke(); }
      } else if (o.kind === 'barrow') {
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x + 12, y + 17, 11, 4, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#4f6b37'; c.beginPath(); c.ellipse(x + 12, y + 14, 10.5, 6.5, 0, Math.PI, 0); c.fill(); c.fillRect(x + 1.5, y + 14, 21, 2);
        c.fillStyle = '#7a776e'; c.fillRect(x + 9.5, y + 10, 5, 6); c.fillStyle = '#2a2a2a'; c.fillRect(x + 10.5, y + 11, 3, 5);
      } else {
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x + 12, y + 18, 9, 3, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#3a3e44'; c.beginPath(); c.arc(x + 12, y + 15, 7.5, Math.PI, 0); c.fill();
        c.strokeStyle = '#5a5e66'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + 12, y + 15, 5, Math.PI, 0); c.stroke();
        for (let i = 0; i < 5; i++) { const a = Math.PI + i * Math.PI / 4; c.fillStyle = '#5a5e66'; c.fillRect(x + 12 + Math.cos(a) * 8 - 1, y + 15 + Math.sin(a) * 8 - 1, 2, 2); }
        if (Math.floor(now / 900) % 2) { c.fillStyle = '#7af2c8'; c.beginPath(); c.arc(x + 15, y + 11, 1.1, 0, Math.PI * 2); c.fill(); }
      }
      c.globalAlpha = 1;
      if (o.seen && !o.visited) {
        const by = y - 4 + Math.sin(now / 300) * 1.5;
        c.fillStyle = '#f2b544'; c.beginPath(); c.arc(x + 12, by, 4.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#1d1404'; c.font = '700 7px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x + 12, by + 0.4);
      }
    }
  }
  // the Founder wanders: hall, the work, the sites, the trouble
  function drawHero(c, s, now, dt, rate) {
    if (!s.founder || !s.b.length) return;
    const hall = s.b.find((b) => b.type === 'hall') ?? s.b[0];
    hero ??= { x: hall.x + 0.5, y: hall.y + 1, tx: hall.x + 0.5, ty: hall.y + 1, wait: 2 };
    const d = Math.hypot(hero.tx - hero.x, hero.ty - hero.y), g = Math.min(rate, 4);
    if (d < 0.05) {
      hero.wait -= dt * Math.max(0.5, g);
      if (hero.wait <= 0) {
        const fire = s.b.find((b) => b.fire), fight = s.units?.find((u) => UNITS[u.kind].side === 'them');
        const spots = [hall, ...s.b.slice(-6), ...(s.story?.sites.filter((o) => o.seen) ?? [])];
        const t = fire ?? (fight && Math.random() < 0.5 ? { x: fight.x - 1, y: fight.y } : spots[Math.floor(Math.random() * spots.length)]);
        hero.tx = Math.floor(t.x) + 0.3 + Math.random() * 0.4; hero.ty = Math.floor(t.y) + 1.05; hero.wait = 3 + Math.random() * 5;
      }
    } else if (g > 0) {
      const step = Math.min(d, 1.4 * dt * g);
      hero.x += (hero.tx - hero.x) / d * step; hero.y += (hero.ty - hero.y) / d * step;
    }
    drawFounderSprite(c, s.founder, CALLINGS[s.story?.calling]?.path ?? 'founder', hero.x * TS, hero.y * TS, now, d >= 0.05 && g > 0);
  }

  // ── soldiers, raiders, wolves, arrows. Positions ease between simulation steps.
  function drawCombat(c, s, now, rate) {
    if (s.t !== simT) { simT = s.t; tickAt = now; }
    const hourMs = rate > 0 ? 500 / rate : Infinity, f = rate > 0 ? Math.min(1, (now - tickAt) / hourMs) : 1;
    // new arrows, hits and deaths from the simulation
    while (combatFx.length) {
      const e = combatFx.shift();
      shots.push({ ...e, born: now });
      if (sound) sound(e.k === 'arrow' ? 'arrow' : e.k === 'death' ? 'death' : e.wall ? 'chop' : 'clash');
    }
    shots = shots.filter((e) => now - e.born < (e.k === 'death' ? 2500 : e.k === 'arrow' ? 350 : 300));
    const rally = s.combat?.rally;
    if (rally) {
      const x = rally.x * TS, y = rally.y * TS, wave = Math.sin(now / 300) * 1.5;
      c.fillStyle = '#3a2a1a'; c.fillRect(x - 0.7, y - 14, 1.4, 15);
      c.fillStyle = '#3a6ac8'; c.beginPath(); c.moveTo(x + 0.7, y - 14); c.lineTo(x + 10, y - 11 + wave); c.lineTo(x + 0.7, y - 8); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x, y + 1, 3, 1.2, 0, 0, Math.PI * 2); c.fill();
    }
    for (const u of s.units) {
      const d = UNITS[u.kind], x = ((u.px ?? u.x) + (u.x - (u.px ?? u.x)) * f) * TS, y = ((u.py ?? u.y) + (u.y - (u.py ?? u.y)) * f) * TS;
      if (u.kind === 'archer') continue;   // they're up in the towers; their arrows show
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x, y + 2.6, 2.6, 1, 0, 0, Math.PI * 2); c.fill();
      if (d.beast) {
        c.fillStyle = d.color; c.beginPath(); c.ellipse(x, y, 3.2, 1.8, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(x + 2.8, y - 1.2, 1.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffd27a'; c.fillRect(x + 3.2, y - 1.8, 0.8, 0.8);
      } else {
        const big = u.kind === 'marauder' ? 1.25 : 1;
        c.fillStyle = '#3a2e24'; c.fillRect(x - 1.2, y + 1, 0.9, 1.6); c.fillRect(x + 0.3, y + 1, 0.9, 1.6);
        c.fillStyle = d.color; c.beginPath(); c.roundRect(x - 1.7 * big, y - 2.8 * big, 3.4 * big, 4.2 * big, 1); c.fill();
        c.fillStyle = '#e8c4a0'; c.beginPath(); c.arc(x, y - 4 * big, 1.45, 0, Math.PI * 2); c.fill();
        if (u.kind === 'spearman') { c.strokeStyle = '#c8b898'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x + 2.2, y + 2); c.lineTo(x + 2.2, y - 7); c.stroke(); c.fillStyle = '#d8dce2'; c.beginPath(); c.moveTo(x + 1.6, y - 7); c.lineTo(x + 2.2, y - 9); c.lineTo(x + 2.8, y - 7); c.fill(); }
        else if (u.kind === 'slinger') { c.strokeStyle = '#6a4a2a'; c.lineWidth = 0.6; c.beginPath(); c.arc(x + 2.2, y - 2, 1.6, 0, Math.PI); c.stroke(); }
        else { c.fillStyle = '#5a3a1a'; c.fillRect(x + 1.8, y - 5, 0.8, 5); c.fillStyle = `rgba(255,${150 + Math.sin(now / 70 + u.id) * 60},40,0.95)`; c.beginPath(); c.arc(x + 2.2, y - 5.6, 1.2, 0, Math.PI * 2); c.fill(); }
      }
      if (u.hp < d.hp) {
        c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x - 3, y - 8.5, 6, 1.3);
        c.fillStyle = d.side === 'us' ? '#57d08a' : '#ff6b78'; c.fillRect(x - 3, y - 8.5, 6 * Math.max(0, u.hp / d.hp), 1.3);
      }
    }
    for (const e of shots) {
      const k = (now - e.born) / (e.k === 'arrow' ? 350 : e.k === 'death' ? 2500 : 300);
      if (e.k === 'arrow') {
        const x = (e.x0 + (e.x1 - e.x0) * k) * TS, y = (e.y0 + (e.y1 - e.y0) * k) * TS - Math.sin(k * Math.PI) * 6;
        const ang = Math.atan2((e.y1 - e.y0) * TS - Math.cos(k * Math.PI) * 6 * Math.PI, (e.x1 - e.x0) * TS);
        c.strokeStyle = '#f2efe6'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(ang) * 4, y - Math.sin(ang) * 4); c.stroke();
      } else if (e.k === 'hit') {
        c.fillStyle = e.wall ? `rgba(200,170,120,${1 - k})` : `rgba(255,90,70,${0.9 * (1 - k)})`;
        c.beginPath(); c.arc(e.x * TS, e.y * TS - 2, 1.5 + k * 3, 0, Math.PI * 2); c.fill();
      } else if (e.k === 'death') {
        c.globalAlpha = 1 - k; c.strokeStyle = e.side === 'us' ? '#3a6ac8' : '#7a2a24'; c.lineWidth = 1.4;
        const x = e.x * TS, y = e.y * TS;
        c.beginPath(); c.moveTo(x - 2.5, y); c.lineTo(x + 2.5, y + 1); c.stroke();
        c.fillStyle = '#e8c4a0'; c.beginPath(); c.arc(x + 3.4, y + 1, 1.2, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 1;
      }
    }
  }

  function building(c, b, s, si, night, now, selected) {
    const x = b.x * TS, y = b.y * TS;
    drawBuilding(c, b.type, x, y, TS, { season: si, on: b.on, night, working: b.status === 'working', t: now });
    const maxHp = BUILDINGS[b.type].hp;
    if (b.hp != null && maxHp) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(x + 3, y + 1, TS - 6, 2); c.fillStyle = '#ffb454'; c.fillRect(x + 3, y + 1, (TS - 6) * Math.max(0, b.hp / maxHp), 2); }
    if (selected) { c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.setLineDash([3, 2]); c.strokeRect(x + 0.5, y + 0.5, TS - 1, TS - 1); c.setLineDash([]); }
    if (b.fire) {
      for (let i = 0; i < 3; i++) {
        const f = 0.7 + 0.3 * Math.sin(now / 90 + i * 2), fx = x + 6 + i * 6;
        c.fillStyle = `rgba(255,${110 + i * 40},40,0.9)`;
        c.beginPath(); c.moveTo(fx - 3, y + TS - 4); c.quadraticCurveTo(fx, y + TS - 18 * f, fx + 3, y + TS - 4); c.fill();
      }
      return;
    }
    const d = BUILDINGS[b.type];
    if (d.workers && b.status && b.status !== 'working') {
      const slow = /half speed|thin|storage full|short of/.test(b.status);
      c.fillStyle = slow ? '#ffb454' : '#ff6b78';
      c.beginPath(); c.arc(x + TS - 4, y + 4, 3.4, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#1a1a1a'; c.font = '700 5px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', x + TS - 4, y + 4.2);
    }
  }

  return {
    draw,
    poke: (s, x, y) => life.poke(s, x, y),
    zoom: (f) => last && zoomAt(last[0], f, cw / 2, ch / 2),
    home: () => last && fitLand(last[0]),
    whole: () => { if (last) { cam.z = minZ(last[0]); clamp(last[0]); } },
    pan: (dx, dy) => { if (last) { cam.x += dx / cam.z * 60; cam.y += dy / cam.z * 60; clamp(last[0]); } },
    refit: () => { cam.fitted = false; hero = null; },
    heroAt: (x, y) => !!hero && Math.abs(hero.x - (x + 0.5)) < 0.9 && Math.abs(hero.y - 0.3 - (y + 0.5)) < 0.9,
    centerOn: (x, y) => { if (!last) return; cam.z = Math.max(cam.z, 30); cam.x = x + 0.5 - cw / cam.z / 2; cam.y = y + 0.5 - ch / cam.z / 2; clamp(last[0]); },
    inLand: (s, x, y) => inLand(land(s), x, y),
  };
}
