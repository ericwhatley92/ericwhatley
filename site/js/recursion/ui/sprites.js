// sprites.js: a drawn picture for every building and power kind (docs/recursion/RECURSION-MAP2-PLAN.md, MV4), in one
// simple 2.5D style: blocks with a lit top and a shaded side, a few lights that blink. drawSprite(g, id, …)
// draws one into a box, anchored at the bottom middle. Every kind also has a painted image (self-hosted,
// /assets/recursion/sprites/<id>.webp, made from docs/recursion/done/RECURSION-SPRITES.md); it's drawn once it has loaded,
// and the drawn version stands in until then (or if it fails).
import { UNPAINTED } from './art.js';
const ART = { has: (id) => (Object.hasOwn(DRAW, id) && !UNPAINTED.has(id)) || id === 'house' || id === 'landing' || /^(lm-[a-z]+|disc-m_[a-z]+)$/.test(id) };   // plus the plot pieces, landmarks and discoveries
const imgs = new Map();
function art(id) {
  if (!ART.has(id) || typeof Image === 'undefined') return null;
  if (!imgs.has(id)) { const i = new Image(); i.src = `/assets/recursion/sprites/${id}.webp`; imgs.set(id, i); }
  const i = imgs.get(id);
  return i.complete && i.naturalWidth ? i : null;
}

const shade = (c, k) => { const m = /^#(..)(..)(..)$/.exec(c); return m ? `rgb(${[m[1], m[2], m[3]].map((h) => Math.max(0, Math.min(255, Math.round(parseInt(h, 16) * k)))).join(',')})` : c; };
// a block standing on (x, y): w wide, d deep (drawn up and to the right), h tall
function block(g, x, y, w, d, h, c) {
  const dx = d * 0.6, dy = d * 0.4;
  g.fillStyle = c; g.fillRect(x - w / 2, y - h, w, h);
  g.fillStyle = shade(c, 1.3); g.beginPath(); g.moveTo(x - w / 2, y - h); g.lineTo(x - w / 2 + dx, y - h - dy); g.lineTo(x + w / 2 + dx, y - h - dy); g.lineTo(x + w / 2, y - h); g.fill();
  g.fillStyle = shade(c, 0.7); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2 + dx, y - dy); g.lineTo(x + w / 2 + dx, y - h - dy); g.lineTo(x + w / 2, y - h); g.fill();
}
// rows of little lights on a face, blinking
function lights(g, x, y, w, h, t, c = '#4fb3ff', step = 6, seed = 0) {
  for (let ly = y + 3; ly < y + h - 2; ly += step) for (let lx = x + 3; lx < x + w - 3; lx += step) {
    const on = (Math.floor(t / 400) + lx * 3 + ly * 7 + seed) % 7 > 0;
    g.fillStyle = on ? c : 'rgba(0,0,0,0.25)'; g.fillRect(lx, ly, 2, 2);
  }
}
const glowDot = (g, x, y, r, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1; };
function tower(g, x, y, w, h, c, t, steam = true) {   // a cooling tower: a waisted cylinder, maybe steaming
  g.fillStyle = c; g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x - w * 0.25, y - h * 0.55, x - w * 0.36, y - h); g.lineTo(x + w * 0.36, y - h); g.quadraticCurveTo(x + w * 0.25, y - h * 0.55, x + w / 2, y); g.fill();
  if (steam) for (let k = 0; k < 3; k++) glowDot(g, x + Math.sin(t / 700 + k) * 3, y - h - 6 - ((t / 60 + k * 9) % 22), 5 + k, '#dde6ee', 0.45 - k * 0.1);
}
function dome(g, x, y, r, c, glass = false) { g.fillStyle = c; g.globalAlpha = glass ? 0.45 : 1; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill(); g.globalAlpha = 1; if (glass) { g.strokeStyle = 'rgba(220,240,255,0.8)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.stroke(); } }
function laptop(g, x, y, s, body, screen, t) {
  g.fillStyle = shade(body, 0.8); g.fillRect(x - 18 * s, y - 3 * s, 36 * s, 3 * s);
  g.fillStyle = body; g.beginPath(); g.moveTo(x - 15 * s, y - 3 * s); g.lineTo(x - 13 * s, y - 25 * s); g.lineTo(x + 13 * s, y - 25 * s); g.lineTo(x + 15 * s, y - 3 * s); g.fill();
  g.fillStyle = screen; g.fillRect(x - 11 * s, y - 23 * s, 22 * s, 17 * s);
  g.fillStyle = 'rgba(255,255,255,0.6)'; for (let k = 0; k < 3; k++) g.fillRect(x - 9 * s, y - 20 * s + k * 4 * s, (6 + ((t / 300 + k * 5) % 12)) * s, 1.5 * s);
}
function panel(g, x, y, w, c = '#2b4f86') { g.fillStyle = c; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2 + 6, y - 9); g.lineTo(x + w / 2 + 6, y - 9); g.lineTo(x + w / 2, y); g.fill(); g.strokeStyle = 'rgba(160,200,255,0.6)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - w / 6, y); g.lineTo(x - w / 6 + 6, y - 9); g.moveTo(x + w / 6, y); g.lineTo(x + w / 6 + 6, y - 9); g.stroke(); }

// each kind, drawn at scale s about (x, y) = the middle of its base; t is the time (for blinking and smoke)
const DRAW = {
  oldlaptop: (g, x, y, s, t) => { block(g, x, y, 60 * s, 18 * s, 14 * s, '#8a6240'); laptop(g, x, y - 14 * s, s * 0.9, '#c9c2b4', '#3a6a5a', t); },
  laptop: (g, x, y, s, t) => { laptop(g, x, y, s * 1.1, '#2a2f3a', '#16213a', t); g.fillStyle = `hsl(${(t / 20) % 360},90%,60%)`; g.fillRect(x - 17 * s, y - 2 * s, 34 * s, 1.5 * s); },
  workstation: (g, x, y, s, t) => { block(g, x - 14 * s, y, 22 * s, 14 * s, 34 * s, '#30363f'); lights(g, x - 23 * s, y - 32 * s, 18 * s, 28 * s, t, '#3fcf7a', 5 * s); g.fillStyle = '#1b2230'; g.fillRect(x + 4 * s, y - 30 * s, 26 * s, 18 * s); g.fillStyle = '#4fb3ff'; g.fillRect(x + 6 * s, y - 28 * s, 22 * s, 14 * s); },
  rack: (g, x, y, s, t) => { for (let k = -1; k <= 1; k++) { block(g, x + k * 16 * s, y, 14 * s, 10 * s, 46 * s, '#262c36'); lights(g, x + k * 16 * s - 6 * s, y - 44 * s, 12 * s, 42 * s, t, k ? '#4fb3ff' : '#3fcf7a', 4 * s, k); } },
  datacenter: (g, x, y, s, t) => { block(g, x - 6 * s, y, 64 * s, 24 * s, 26 * s, '#7b8794'); lights(g, x - 36 * s, y - 24 * s, 60 * s, 12 * s, t, '#ffd678', 7 * s); for (let k = 0; k < 3; k++) { g.fillStyle = '#5b6672'; g.fillRect(x - 28 * s + k * 18 * s, y - 34 * s, 10 * s, 5 * s); } tower(g, x + 34 * s, y, 18 * s, 30 * s, '#aab3bd', t); },
  campus: (g, x, y, s, t) => { block(g, x - 24 * s, y, 34 * s, 20 * s, 30 * s, '#6f7c8b'); block(g, x + 14 * s, y, 40 * s, 22 * s, 20 * s, '#7f8b98'); lights(g, x - 40 * s, y - 28 * s, 32 * s, 24 * s, t, '#ffd678', 6 * s); tower(g, x + 38 * s, y, 14 * s, 26 * s, '#aab3bd', t); tower(g, x + 26 * s, y, 12 * s, 20 * s, '#aab3bd', t + 400); },
  agents: (g, x, y, s, t) => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + t / 3000, cx = x + Math.cos(a) * 24 * s, cy = y - 18 * s + Math.sin(a) * 8 * s; block(g, cx, cy + 10 * s, 12 * s, 8 * s, 12 * s, '#3b4a63'); glowDot(g, cx + 2 * s, cy - 4 * s, 3 * s, '#c38bff', 0.6 + 0.4 * Math.sin(t / 300 + k)); } },
  lab: (g, x, y, s, t) => { block(g, x - 10 * s, y, 50 * s, 20 * s, 22 * s, '#d8dde3'); dome(g, x + 24 * s, y - 2 * s, 16 * s, '#9fd8ff', true); lights(g, x - 33 * s, y - 20 * s, 44 * s, 10 * s, t, '#3fcf7a', 7 * s); g.fillStyle = '#7fd0a0'; g.fillRect(x - 30 * s, y - 34 * s, 4 * s, 10 * s); },
  factory: (g, x, y, s, t) => { block(g, x - 4 * s, y, 66 * s, 22 * s, 22 * s, '#9a7f63'); g.fillStyle = '#7d6550'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x - 37 * s + k * 16 * s, y - 22 * s); g.lineTo(x - 37 * s + k * 16 * s, y - 32 * s); g.lineTo(x - 21 * s + k * 16 * s, y - 22 * s); g.fill(); } g.fillStyle = '#5e5348'; g.fillRect(x + 26 * s, y - 46 * s, 6 * s, 24 * s); glowDot(g, x + 29 * s, y - 52 * s - (t / 70) % 14, 5 * s, '#c9ced4', 0.4); g.fillStyle = '#ffb454'; g.fillRect(x - 30 * s, y - 10 * s, 10 * s, 6 * s); },
  agicloud: (g, x, y, s, t) => { block(g, x, y, 56 * s, 26 * s, 34 * s, '#5c6c84'); lights(g, x - 26 * s, y - 32 * s, 52 * s, 30 * s, t, '#c38bff', 6 * s); for (let k = 0; k < 3; k++) glowDot(g, x - 14 * s + k * 16 * s, y - 52 * s + Math.sin(t / 900 + k) * 3 * s, 9 * s, '#e6eaf2', 0.55); },
  fab: (g, x, y, s, t) => { block(g, x - 6 * s, y, 70 * s, 28 * s, 18 * s, '#e9edf1'); g.fillStyle = '#b8c4d0'; for (let k = 0; k < 5; k++) g.fillRect(x - 38 * s + k * 14 * s, y - 24 * s, 8 * s, 5 * s); g.fillStyle = '#ffe36b'; g.fillRect(x - 38 * s, y - 8 * s, 66 * s, 2 * s); tower(g, x + 36 * s, y, 12 * s, 22 * s, '#c9d1da', t); },
  theorem: (g, x, y, s, t) => { block(g, x, y, 40 * s, 20 * s, 18 * s, '#3b3550'); g.strokeStyle = '#ffd678'; g.lineWidth = 2 * s; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + 6 * s, y - 34 * s, (8 + k * 7) * s, (3 + k * 2) * s, t / 2000 + k, 0, 7); g.stroke(); } glowDot(g, x + 6 * s, y - 34 * s, 4 * s, '#ffe36b'); },
  oversight: (g, x, y, s, t) => { block(g, x, y, 48 * s, 20 * s, 24 * s, '#d0d6de'); g.fillStyle = '#5d6b7e'; g.fillRect(x - 1 * s, y - 50 * s, 3 * s, 26 * s); glowDot(g, x + 0.5 * s, y - 52 * s, 4 * s, '#3fcf7a', 0.5 + 0.5 * Math.sin(t / 400)); g.fillStyle = '#3fcf7a'; g.fillRect(x - 20 * s, y - 18 * s, 40 * s, 3 * s); },
  sicluster: (g, x, y, s, t) => { for (let k = 0; k < 4; k++) { const h = (14 + k * 10) * s; block(g, x - 27 * s + k * 18 * s, y, 14 * s, 10 * s, h, '#2f3a4e'); lights(g, x - 33 * s + k * 18 * s, y - h + 2 * s, 12 * s, h - 4 * s, t, '#ff6b78', 4 * s, k); } },
  foundry: (g, x, y, s, t) => { block(g, x - 8 * s, y, 60 * s, 26 * s, 26 * s, '#6b5a4e'); g.fillStyle = `rgba(255,${140 + 60 * Math.sin(t / 300)},60,0.9)`; g.fillRect(x - 30 * s, y - 14 * s, 44 * s, 6 * s); for (let k = 0; k < 2; k++) { g.fillStyle = '#4e423a'; g.fillRect(x + 18 * s + k * 10 * s, y - 50 * s, 6 * s, 24 * s); } },
  arcology: (g, x, y, s, t) => { g.fillStyle = '#7a8a9c'; g.beginPath(); g.moveTo(x - 34 * s, y); g.lineTo(x - 10 * s, y - 66 * s); g.lineTo(x + 10 * s, y - 66 * s); g.lineTo(x + 34 * s, y); g.fill(); lights(g, x - 18 * s, y - 52 * s, 36 * s, 50 * s, t, '#ffd678', 5 * s); g.fillStyle = '#3fcf7a'; for (let k = 0; k < 4; k++) g.fillRect(x - 26 * s + k * 4 * s, y - 14 * s - k * 12 * s, 8 * s, 2 * s); },
  orbitaldc: (g, x, y, s, t) => { block(g, x, y - 20 * s, 26 * s, 12 * s, 18 * s, '#c4ccd6'); panel(g, x - 30 * s, y - 26 * s, 26 * s); panel(g, x + 32 * s, y - 26 * s, 26 * s); lights(g, x - 12 * s, y - 36 * s, 24 * s, 14 * s, t, '#4fb3ff', 5 * s); },
  drones: (g, x, y, s, t) => { for (let k = 0; k < 5; k++) { const cx = x - 30 * s + k * 15 * s, cy = y - 20 * s - Math.sin(t / 400 + k) * 8 * s; g.fillStyle = '#c4ccd6'; g.fillRect(cx - 4 * s, cy - 2 * s, 8 * s, 4 * s); glowDot(g, cx, cy + 3 * s, 1.5 * s, '#ff6b78'); } },
  lunarfab: (g, x, y, s, t) => { block(g, x - 6 * s, y, 54 * s, 22 * s, 16 * s, '#a8a8aa'); dome(g, x + 26 * s, y, 14 * s, '#d8d8dc'); lights(g, x - 31 * s, y - 14 * s, 48 * s, 8 * s, t, '#ffd678', 7 * s); },
  miner: (g, x, y, s, t) => { g.fillStyle = '#7a6a5a'; g.beginPath(); g.ellipse(x, y - 18 * s, 30 * s, 16 * s, 0.3, 0, 7); g.fill(); block(g, x + 6 * s, y - 28 * s, 16 * s, 8 * s, 10 * s, '#c4ccd6'); glowDot(g, x - 16 * s, y - 20 * s, 3 * s, '#ffb454', 0.5 + 0.5 * Math.sin(t / 200)); },
  habitat: (g, x, y, s, t) => { g.strokeStyle = '#c4ccd6'; g.lineWidth = 6 * s; g.beginPath(); g.ellipse(x, y - 24 * s, 34 * s, 12 * s, 0, 0, 7); g.stroke(); g.strokeStyle = '#3fcf7a'; g.lineWidth = 2 * s; g.beginPath(); g.ellipse(x, y - 24 * s, 34 * s, 12 * s, 0, 0, 7); g.stroke(); block(g, x, y - 18 * s, 8 * s, 6 * s, 14 * s, '#c4ccd6'); },
  marsfab: (g, x, y, s, t) => { block(g, x - 8 * s, y, 56 * s, 24 * s, 20 * s, '#8a5a44'); dome(g, x + 26 * s, y, 18 * s, '#bfe6ff', true); g.fillStyle = `rgba(255,${150 + 60 * Math.sin(t / 300)},80,0.9)`; g.fillRect(x - 30 * s, y - 10 * s, 36 * s, 4 * s); },
  sunforge: (g, x, y, s, t) => { g.fillStyle = '#d6d0c4'; g.beginPath(); g.ellipse(x - 10 * s, y - 26 * s, 26 * s, 20 * s, -0.5, -Math.PI / 2, Math.PI / 2); g.fill(); glowDot(g, x + 22 * s, y - 34 * s, 8 * s, '#ffe36b', 0.6 + 0.3 * Math.sin(t / 300)); block(g, x + 22 * s, y, 18 * s, 10 * s, 22 * s, '#8c8a86'); },
  abyss: (g, x, y, s, t) => { g.fillStyle = '#dfe8f0'; g.fillRect(x - 40 * s, y - 6 * s, 80 * s, 6 * s); g.fillStyle = '#5d6b7e'; g.fillRect(x - 2 * s, y - 44 * s, 5 * s, 40 * s); g.beginPath(); g.moveTo(x - 16 * s, y - 6 * s); g.lineTo(x, y - 44 * s); g.lineTo(x + 18 * s, y - 6 * s); g.strokeStyle = '#8a98aa'; g.lineWidth = 2 * s; g.stroke(); glowDot(g, x, y - 2 * s, 6 * s, '#4fb3ff', 0.4 + 0.3 * Math.sin(t / 500)); },
  titanlab: (g, x, y, s, t) => { for (let k = 0; k < 3; k++) { g.fillStyle = '#b98a50'; g.beginPath(); g.ellipse(x - 26 * s + k * 22 * s, y - 14 * s, 9 * s, 14 * s, 0, 0, 7); g.fill(); g.fillStyle = '#d9a764'; g.beginPath(); g.ellipse(x - 26 * s + k * 22 * s, y - 26 * s, 9 * s, 3 * s, 0, 0, 7); g.fill(); } g.fillStyle = '#6b5a44'; g.fillRect(x + 30 * s, y - 44 * s, 4 * s, 44 * s); glowDot(g, x + 32 * s, y - 46 * s, 3 * s, '#ffb454', 0.5 + 0.5 * Math.sin(t / 250)); },
  starlifter: (g, x, y, s, t) => { g.strokeStyle = '#ffb454'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 62 * s); g.stroke(); glowDot(g, x, y - 62 * s + ((t / 20) % 62) * s, 4 * s, '#ffe36b'); block(g, x, y, 30 * s, 14 * s, 12 * s, '#6b5a4e'); g.strokeStyle = '#c4ccd6'; g.lineWidth = 2 * s; g.beginPath(); g.arc(x, y - 62 * s, 10 * s, 0, 7); g.stroke(); },
  shellnode: (g, x, y, s, t) => { for (let k = 2; k >= 0; k--) { g.strokeStyle = ['#ffb454', '#c38bff', '#4fb3ff'][k]; g.lineWidth = 2.5 * s; g.beginPath(); g.arc(x, y - 30 * s, (10 + k * 9) * s, 0, 7); g.stroke(); } glowDot(g, x, y - 30 * s, 7 * s, '#ffe36b', 0.7 + 0.3 * Math.sin(t / 400)); },
  starhive: (g, x, y, s, t) => { for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, cx = x + Math.cos(a) * 18 * s, cy = y - 28 * s + Math.sin(a) * 18 * s; g.fillStyle = '#c38b3a'; g.beginPath(); for (let j = 0; j < 6; j++) g.lineTo(cx + Math.cos(j * 1.047) * 8 * s, cy + Math.sin(j * 1.047) * 8 * s); g.fill(); } glowDot(g, x, y - 28 * s, 8 * s, '#ffe36b', 0.8); },
  bhcore: (g, x, y, s, t) => { g.strokeStyle = '#ffb454'; g.lineWidth = 4 * s; g.beginPath(); g.ellipse(x, y - 30 * s, 34 * s, 9 * s, -0.15, 0, 7); g.stroke(); glowDot(g, x, y - 30 * s, 16 * s, '#000000'); g.strokeStyle = 'rgba(255,214,120,0.7)'; g.lineWidth = 1.5 * s; g.beginPath(); g.arc(x, y - 30 * s, 17 * s, 0, 7); g.stroke(); },
  // Age VIII
  shipyard: (g, x, y, s, t) => { block(g, x, y, 50 * s, 16 * s, 10 * s, '#3a4658'); for (let k = -1; k <= 1; k++) { g.fillStyle = '#d8dee8'; g.beginPath(); g.moveTo(x + k * 15 * s, y - 50 * s); g.lineTo(x + k * 15 * s + 5 * s, y - 14 * s); g.lineTo(x + k * 15 * s - 5 * s, y - 14 * s); g.fill(); glowDot(g, x + k * 15 * s, y - 12 * s, 3 * s, '#4fb3ff', 0.5 + 0.5 * Math.sin(t / 300 + k)); } },
  dmcollector: (g, x, y, s, t) => { g.strokeStyle = 'rgba(160,140,255,0.8)'; g.lineWidth = 2 * s; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x, y - 28 * s, (30 - k * 8) * s, (10 - k * 2) * s, t / (2000 + k * 500), 0, 7); g.stroke(); } glowDot(g, x, y - 28 * s, 9 * s, '#6b4fff', 0.8); },
  relay: (g, x, y, s, t) => { block(g, x, y, 14 * s, 10 * s, 44 * s, '#5d6b7e'); g.strokeStyle = '#c4ccd6'; g.lineWidth = 3 * s; g.beginPath(); g.arc(x, y - 52 * s, 16 * s, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); glowDot(g, x, y - 52 * s, 4 * s, '#ffe36b', 0.5 + 0.5 * Math.sin(t / 250)); },
  // r11.0 (painted in pack 13; these drawings show until the paintings load)
  filtap: (g, x, y, s, t) => { g.strokeStyle = '#7fd1ff'; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(x - 44 * s, y - 60 * s); g.bezierCurveTo(x - 10 * s, y - 40 * s, x + 10 * s, y - 70 * s, x + 44 * s, y - 50 * s); g.stroke(); block(g, x, y, 18 * s, 12 * s, 38 * s, '#3a4a60'); glowDot(g, x, y - 52 * s, 5 * s, '#7fd1ff', 0.5 + 0.5 * Math.sin(t / 300)); },
  maxwell: (g, x, y, s, t) => { block(g, x, y, 30 * s, 16 * s, 20 * s, '#2a3442'); g.fillStyle = '#c4ccd6'; g.fillRect(x - 2 * s, y - 40 * s, 4 * s, 20 * s); const k = (t / 400) % 1; glowDot(g, x - 14 * s + 28 * s * k, y - 30 * s, 3 * s, '#ff8a5c', 0.9); glowDot(g, x + 14 * s - 28 * s * k, y - 34 * s, 3 * s, '#7fd1ff', 0.9); },
  revcomp: (g, x, y, s, t) => { block(g, x, y, 40 * s, 20 * s, 30 * s, '#1f2633'); g.strokeStyle = '#9be38b'; g.lineWidth = 2 * s; g.beginPath(); g.arc(x, y - 42 * s, 10 * s, t / 600, t / 600 + Math.PI * 1.6); g.stroke(); },
  ember: (g, x, y, s, t) => { block(g, x, y, 34 * s, 18 * s, 22 * s, '#3b2a22'); glowDot(g, x, y - 40 * s, 12 * s, '#ff7a3c', 0.35 + 0.15 * Math.sin(t / 700)); glowDot(g, x, y - 40 * s, 5 * s, '#ffd08a', 0.8); },
  archive: (g, x, y, s, t) => { block(g, x, y, 44 * s, 20 * s, 40 * s, '#2b2f3a'); g.fillStyle = '#d9c7a1'; for (let k = 0; k < 5; k++) g.fillRect(x - 18 * s + k * 8 * s, y - 50 * s, 5 * s, 14 * s); glowDot(g, x + 18 * s, y - 20 * s, 3 * s, '#ffe36b', 0.6); },
  voidstation: (g, x, y, s, t) => { g.fillStyle = '#c4ccd6'; g.fillRect(x - 30 * s, y - 32 * s, 60 * s, 6 * s); block(g, x, y - 14 * s, 24 * s, 12 * s, 22 * s, '#2a3442'); glowDot(g, x, y - 26 * s, 5 * s, '#c38bff', 0.7); },
  simciv: (g, x, y, s, t) => { block(g, x, y, 40 * s, 18 * s, 34 * s, '#1f2633'); g.fillStyle = '#0b1020'; g.fillRect(x - 16 * s, y - 30 * s, 32 * s, 26 * s); for (let k = 0; k < 20; k++) glowDot(g, x - 14 * s + ((k * 37) % 28) * s, y - 28 * s + ((k * 53) % 22) * s, 0.8 * s, '#ffffff', 0.4 + 0.6 * ((t / 500 + k) % 1)); glowDot(g, x, y - 17 * s, 4 * s, '#c38bff', 0.7); },
  grid: (g, x, y, s, t) => { for (let k = -1; k <= 1; k += 2) { const px = x + k * 22 * s; g.strokeStyle = '#8e98a6'; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(px - 8 * s, y); g.lineTo(px, y - 50 * s); g.lineTo(px + 8 * s, y); g.moveTo(px - 12 * s, y - 40 * s); g.lineTo(px + 12 * s, y - 40 * s); g.stroke(); } g.strokeStyle = 'rgba(200,210,220,0.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 50 * s, y - 34 * s); g.quadraticCurveTo(x, y - 26 * s, x + 50 * s, y - 34 * s); g.stroke(); },
  gas: (g, x, y, s, t) => { block(g, x - 8 * s, y, 46 * s, 20 * s, 18 * s, '#8e98a6'); for (let k = 0; k < 2; k++) { g.fillStyle = '#6e7886'; g.fillRect(x + 18 * s + k * 10 * s, y - 46 * s, 6 * s, 28 * s); glowDot(g, x + 21 * s + k * 10 * s, y - 52 * s - ((t / 60 + k * 11) % 16) * s, 5 * s, '#c9ced4', 0.4); } },
  wind: (g, x, y, s, t) => { for (let k = -1; k <= 1; k += 2) { const px = x + k * 20 * s, hy = y - 52 * s + (k > 0 ? 8 * s : 0); g.fillStyle = '#c9d1da'; g.fillRect(px - 1.5 * s, hy, 3 * s, y - hy);
    g.strokeStyle = '#e4e8ec'; g.lineWidth = 2.5 * s; g.beginPath(); for (let b = 0; b < 3; b++) { const a = t / 500 * (k > 0 ? 1.15 : 1) + b * 2.094; g.moveTo(px, hy); g.lineTo(px + Math.cos(a) * 18 * s, hy + Math.sin(a) * 18 * s); } g.stroke(); glowDot(g, px, hy, 2 * s, '#ff5d5d', 0.5 + 0.5 * Math.sin(t / 400)); } },
  solar: (g, x, y, s) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) panel(g, x - 32 * s + c * 26 * s + r * 4 * s, y - r * 12 * s, 22 * s); },
  nuclear: (g, x, y, s, t) => { tower(g, x - 20 * s, y, 30 * s, 46 * s, '#c9d1da', t); dome(g, x + 22 * s, y, 16 * s, '#e4e8ec'); block(g, x + 22 * s, y, 32 * s, 10 * s, 6 * s, '#aab3bd'); },
  robosolar: (g, x, y, s, t) => { for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) panel(g, x - 32 * s + c * 26 * s + r * 4 * s, y - r * 12 * s, 22 * s, '#2d3f86'); const rx = x - 30 * s + ((t / 40) % 60) * s; g.fillStyle = '#ffb454'; g.fillRect(rx, y - 34 * s, 8 * s, 6 * s); glowDot(g, rx + 4 * s, y - 36 * s, 1.5 * s, '#3fcf7a'); },
  fusion: (g, x, y, s, t) => { block(g, x, y, 56 * s, 22 * s, 14 * s, '#aab3bd'); g.strokeStyle = '#c38bff'; g.lineWidth = 7 * s; g.beginPath(); g.ellipse(x + 4 * s, y - 28 * s, 24 * s, 9 * s, 0, 0, 7); g.stroke(); g.strokeStyle = `rgba(255,190,255,${0.5 + 0.4 * Math.sin(t / 200)})`; g.lineWidth = 2.5 * s; g.beginPath(); g.ellipse(x + 4 * s, y - 28 * s, 24 * s, 9 * s, 0, 0, 7); g.stroke(); },
};
export const SPRITE_IDS = Object.keys(DRAW);

// Grandma's house, the Mars landing site or a landmark (lm-<name>), painted, in its plot; false until the image has loaded (the
// map draws its own simple version meanwhile)
// a discovery's painting, size across, centered on (x, y); false until it has loaded
export function drawIcon(g, id, x, y, size) {
  const img = art(id);
  if (!img) return false;
  g.drawImage(img, x - size / 2, y - size / 2, size, size);
  return true;
}
export function drawPiece(g, id, box) {
  const img = art(id);
  if (!img) return false;
  const w = Math.min(box.w, box.h) * 1.05, x = box.x + box.w / 2, y = box.y + box.h - 22;
  g.drawImage(img, x - w / 2, y - w * 0.86, w, w);
  return true;
}
// draw a kind in a box (x, y, w, h); n is how many you have there: the picture grows with it, and a second
// and third copy stand behind it at 10 and 100
export function drawSprite(g, id, box, n, t) {
  const img = art(id), grow = 0.62 + 0.38 * Math.min(1, Math.log10(1 + n) / 3), cx = box.x + box.w / 2, base = box.y + box.h - 22;
  const one = (x, y, s) => {
    if (img) { const w = Math.min(box.w, box.h) * 1.05 * s; g.drawImage(img, x - w / 2, y - w * 0.86, w, w); }   // the painted ones fill their square to about 86% down
    else (DRAW[id] ?? DRAW.rack)(g, x, y, s * (box.w / 116), t);
  };
  g.save(); g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.clip();
  if (n >= 100) one(cx + box.w * 0.22, base - 16, grow * 0.55);
  if (n >= 10) one(cx - box.w * 0.24, base - 12, grow * 0.6);
  one(cx, base, grow);
  g.restore();
}
