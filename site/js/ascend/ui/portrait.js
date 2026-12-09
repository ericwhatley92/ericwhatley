// portrait.js: the Founder, drawn in code. A bust for cards and the Founder tab, and a small walker
// for the map. Clothing follows the path (Hand, Veil, Ash): the same person, dressed by their calling.
import { SKIN, HAIR_COLORS, EYES, CLOTH } from '../content/founder.js';

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(c * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const BG = { founder: ['#2a3140', '#3a4458'], hand: ['#3a2a1a', '#6a4a2a'], veil: ['#1a2440', '#3a4a8a'], ash: ['#1a1a1e', '#3a3a44'] };

// draw into a 64 x 64 box at (x, y) scaled to size
export function drawPortrait(c, f, path = 'founder', x = 0, y = 0, size = 64) {
  const L = f.look, skin = SKIN[L.skin], hair = HAIR_COLORS[L.hairColor], cloth = CLOTH[L.cloth], trim = CLOTH[L.accent];
  const base = path.split('+')[0];
  c.save(); c.translate(x, y); c.scale(size / 64, size / 64);
  // background medallion
  const [b0, b1] = BG[base] ?? BG.founder;
  const g = c.createRadialGradient(32, 26, 4, 32, 32, 40); g.addColorStop(0, b1); g.addColorStop(1, b0);
  c.fillStyle = g; c.beginPath(); c.roundRect(0, 0, 64, 64, 10); c.fill();
  if (base === 'veil') { c.fillStyle = 'rgba(180,200,255,0.5)'; for (const [sx, sy] of [[10, 10], [52, 14], [8, 40], [56, 44], [46, 6]]) c.fillRect(sx, sy, 1.4, 1.4); }
  if (base === 'ash') { c.strokeStyle = 'rgba(200,200,210,0.12)'; c.lineWidth = 1; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(32, 70, 30 + i * 8, Math.PI, 0); c.stroke(); } }
  const G = f.gender === 'man' ? 1 : f.gender === 'woman' ? -1 : 0;   // a gentle visual lean, not a rule
  const w = [0.9, 1, 1.14][L.build] * (1 + G * 0.06);
  // shoulders and clothes by path
  c.fillStyle = base === 'ash' ? '#26262c' : base === 'veil' ? shade(cloth, 0.75) : cloth;
  c.beginPath(); c.moveTo(32 - 24 * w, 64); c.quadraticCurveTo(32 - 22 * w, 44, 32, 43); c.quadraticCurveTo(32 + 22 * w, 44, 32 + 24 * w, 64); c.fill();
  if (base === 'hand') { c.fillStyle = '#8a5a34'; c.fillRect(24, 50, 16, 14); c.fillStyle = '#6a4224'; c.fillRect(24, 50, 16, 1.5); c.fillStyle = '#c8c8c8'; c.fillRect(27, 55, 2, 6); c.fillRect(35, 54, 1.5, 7); }
  if (base === 'veil') { c.strokeStyle = trim; c.lineWidth = 1.2; c.beginPath(); c.moveTo(32, 44); c.lineTo(32, 64); c.stroke(); for (let i = 0; i < 3; i++) { c.fillStyle = '#d8e0ff'; c.fillRect(29 - i * 6, 52 + i * 3, 1.5, 1.5); c.fillRect(34 + i * 6, 52 + i * 3, 1.5, 1.5); } }
  if (base === 'ash') { c.fillStyle = '#e8e2d4'; c.beginPath(); c.arc(32, 47, 2.6, 0, Math.PI * 2); c.fill(); c.fillStyle = '#3a3a40'; c.fillRect(31, 46.2, 2, 1.6); }
  if (base === 'founder') { c.fillStyle = trim; c.fillRect(32 - 22 * w, 60, 44 * w, 2); c.beginPath(); c.moveTo(28, 44); c.lineTo(32, 50); c.lineTo(36, 44); c.fill(); }
  // neck and head
  c.fillStyle = shade(skin, 0.9); c.fillRect(28 + (G < 0 ? 0.8 : G > 0 ? -0.6 : 0), 36, 8 + (G < 0 ? -1.6 : G > 0 ? 1.2 : 0), 9);
  const fw = [11.5, 10.5, 11.5, 10][L.face] - (G < 0 ? 0.6 : 0), fh = [12, 13, 12.5, 14.5][L.face], jaw = Math.max(0.6, (L.face === 2 ? 3 : L.face === 0 ? 1 : 2) + G * 1.1);
  // long hair falls behind the head
  if ([3, 4, 5].includes(L.hair)) { c.fillStyle = shade(hair, 0.85); c.beginPath(); c.roundRect(32 - fw - 2, 20, 2 * fw + 4, L.hair === 3 ? 22 : 30, 6); c.fill(); }
  c.fillStyle = skin;
  c.beginPath(); c.moveTo(32 - fw, 24); c.quadraticCurveTo(32 - fw, 24 + fh, 32 - jaw, 24 + fh + 2); c.lineTo(32 + jaw, 24 + fh + 2); c.quadraticCurveTo(32 + fw, 24 + fh, 32 + fw, 24);
  c.quadraticCurveTo(32 + fw, 24 - fh * 0.9, 32, 24 - fh * 0.9); c.quadraticCurveTo(32 - fw, 24 - fh * 0.9, 32 - fw, 24); c.fill();
  c.fillStyle = shade(skin, 0.9); c.beginPath(); c.arc(32 - fw, 26, 2, 0, Math.PI * 2); c.arc(32 + fw, 26, 2, 0, Math.PI * 2); c.fill();
  // eyes, brows, nose, mouth
  c.fillStyle = '#f4f0e8'; c.beginPath(); c.ellipse(27.5, 25, 2.2, 1.4, 0, 0, Math.PI * 2); c.ellipse(36.5, 25, 2.2, 1.4, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = base === 'ash' ? '#9ab8c8' : EYES[L.eyes]; c.beginPath(); c.arc(27.7, 25.1, 1.1, 0, Math.PI * 2); c.arc(36.7, 25.1, 1.1, 0, Math.PI * 2); c.fill();
  c.strokeStyle = shade(hair, 0.9); c.lineWidth = G > 0 ? 1.7 : G < 0 ? 0.9 : 1.2; c.beginPath();
  if (G < 0) { c.moveTo(25, 22.4); c.quadraticCurveTo(27.5, 20.6, 30, 21.8); c.moveTo(34, 21.8); c.quadraticCurveTo(36.5, 20.6, 39, 22.4); }
  else { c.moveTo(25, 22 + (G > 0 ? 0.3 : 0)); c.lineTo(30, 21.6); c.moveTo(34, 21.6); c.lineTo(39, 22 + (G > 0 ? 0.3 : 0)); }
  c.stroke();
  if (G < 0) { c.strokeStyle = '#2a1e18'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(25.4, 24.4); c.lineTo(24.4, 23.6); c.moveTo(38.6, 24.4); c.lineTo(39.6, 23.6); c.stroke(); }
  c.strokeStyle = shade(skin, 0.75); c.lineWidth = 1; c.beginPath(); c.moveTo(32, 26); c.lineTo(31, 30); c.lineTo(33, 30.4); c.stroke();
  if (G < 0) { c.fillStyle = shade('#b8584a', L.skin > 4 ? 0.7 : 1); c.beginPath(); c.moveTo(29.3, 32.8); c.quadraticCurveTo(32, 31.9, 34.7, 32.8); c.quadraticCurveTo(32, 35, 29.3, 32.8); c.fill(); }
  else { c.strokeStyle = shade(skin, 0.6); c.beginPath(); c.moveTo(29.5, 33); c.quadraticCurveTo(32, 34.4, 34.5, 33); c.stroke(); }
  // beard
  if (L.beard) {
    c.fillStyle = L.beard === 1 ? `${hair}55` : hair;
    const len = [0, 2, 4, 8, 11][L.beard];
    // along the jaw, below the mouth line, plus a mustache
    c.beginPath(); c.moveTo(32 - fw + 1.5, 29); c.quadraticCurveTo(32 - fw + 2.5, 33 + len * 0.6, 32, 36 + len); c.quadraticCurveTo(32 + fw - 2.5, 33 + len * 0.6, 32 + fw - 1.5, 29);
    c.quadraticCurveTo(32 + fw - 3, 33.5, 32, 34.5); c.quadraticCurveTo(32 - fw + 3, 33.5, 32 - fw + 1.5, 29); c.fill();
    if (L.beard > 1) { c.beginPath(); c.ellipse(32, 31.6, 3.6, 1.1, 0, 0, Math.PI * 2); c.fill(); }
    if (L.beard === 4) { c.fillStyle = trim; c.fillRect(31, 36 + len - 4, 2, 2); }
    c.strokeStyle = shade(skin, 0.6); c.beginPath(); c.moveTo(29.5, 33); c.quadraticCurveTo(32, 34.4, 34.5, 33); c.stroke();
  }
  // hair on top
  c.fillStyle = hair;
  const top = 24 - fh * 0.9;
  if (L.hair === 1) { c.beginPath(); c.ellipse(32, top + 4, fw + 0.5, 5, 0, Math.PI, 0); c.fill(); }
  else if (L.hair >= 2 && L.hair !== 7) { c.beginPath(); c.moveTo(32 - fw - 1, 26); c.quadraticCurveTo(32 - fw - 2, top - 2, 32, top - 2); c.quadraticCurveTo(32 + fw + 2, top - 2, 32 + fw + 1, 26); c.quadraticCurveTo(36, top + 4, 30, top + 5); c.quadraticCurveTo(26, top + 7, 32 - fw - 1, 26); c.fill(); }
  if (L.hair === 5) { c.fillStyle = shade(hair, 0.85); for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(32 + fw + 1, 32 + i * 5, 2.2, 2.8, 0, 0, Math.PI * 2); c.fill(); } }
  if (L.hair === 6) { c.beginPath(); c.arc(32, top - 3, 5, 0, Math.PI * 2); c.fill(); }
  if (L.hair === 7) { for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(32 - fw + i * (2 * fw / 8), top + 2 + (i % 2) * 2, 3.4, 0, Math.PI * 2); c.fill(); } }
  // path details on the head
  if (base === 'hand') { c.fillStyle = '#5a4a3a'; c.fillRect(32 - fw, top + 4, 2 * fw, 2); c.fillStyle = '#9ac8d8'; c.beginPath(); c.arc(28, top + 5, 2.4, 0, Math.PI * 2); c.arc(36, top + 5, 2.4, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#5a4a3a'; c.lineWidth = 1; c.stroke(); }
  if (base === 'veil') { c.fillStyle = shade(cloth, 0.6); c.beginPath(); c.moveTo(32 - fw - 4, 40); c.quadraticCurveTo(32 - fw - 6, top - 8, 32, top - 6); c.quadraticCurveTo(32 + fw + 6, top - 8, 32 + fw + 4, 40); c.lineTo(32 + fw + 1, 40); c.quadraticCurveTo(32 + fw + 2, top - 1, 32, top - 1); c.quadraticCurveTo(32 - fw - 2, top - 1, 32 - fw - 1, 40); c.fill(); c.fillStyle = '#d8e0ff'; c.beginPath(); c.arc(32, top + 3, 1.3, 0, Math.PI * 2); c.fill(); }
  if (base === 'ash') { c.strokeStyle = 'rgba(160,190,210,0.45)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(25, 28.5); c.lineTo(26, 31); c.moveTo(39, 28.5); c.lineTo(38, 31); c.stroke(); }
  c.restore();
}

const cache = new Map();
export function portraitURL(f, path = 'founder', size = 96) {
  const key = `${JSON.stringify(f)}|${path}|${size}`;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
  drawPortrait(cv.getContext('2d'), f, path, 0, 0, size);
  const url = cv.toDataURL('image/png');
  if (cache.size > 40) cache.clear();
  cache.set(key, url);
  return url;
}

// the walker on the map, a little larger than the settlers, with a banner
export function drawFounderSprite(c, f, path, x, y, t, moving) {
  const L = f.look, base = path.split('+')[0];
  const bob = moving ? Math.abs(Math.sin(t / 110)) * 0.9 : 0;
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x, y + 3, 2.8, 1.1, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#3a2e24'; c.fillRect(x - 1.3, y + 0.8, 1, 2.2); c.fillRect(x + 0.3, y + 0.8, 1, 2.2);
  c.fillStyle = base === 'ash' ? '#26262c' : CLOTH[L.cloth];
  if (f.gender === 'woman') { c.beginPath(); c.moveTo(x - 1.6, y - 3.6 - bob); c.lineTo(x + 1.6, y - 3.6 - bob); c.lineTo(x + 2.4, y + 1.4 - bob); c.lineTo(x - 2.4, y + 1.4 - bob); c.closePath(); c.fill(); }
  else { const bw = f.gender === 'man' ? 4.4 : 4; c.beginPath(); c.roundRect(x - bw / 2, y - 3.6 - bob, bw, 5, 1.2); c.fill(); }
  if (base === 'veil') { c.fillStyle = shade(CLOTH[L.cloth], 0.6); c.beginPath(); c.arc(x, y - 5.2 - bob, 2.1, Math.PI, 0); c.fill(); }
  c.fillStyle = SKIN[L.skin]; c.beginPath(); c.arc(x, y - 5 - bob, 1.6, 0, Math.PI * 2); c.fill();
  if (L.hair && base !== 'veil') { c.fillStyle = HAIR_COLORS[L.hairColor]; c.beginPath(); c.arc(x, y - 5.6 - bob, 1.6, Math.PI, 0); c.fill(); }
  // banner on a pole
  c.fillStyle = '#4a3220'; c.fillRect(x + 2.4, y - 10 - bob, 0.7, 12);
  const wave = Math.sin(t / 260) * 0.8;
  c.fillStyle = base === 'hand' ? '#c8843a' : base === 'veil' ? '#6a7ac8' : base === 'ash' ? '#d8d4cc' : CLOTH[L.accent];
  c.beginPath(); c.moveTo(x + 3.1, y - 10 - bob); c.lineTo(x + 8, y - 8.6 - bob + wave); c.lineTo(x + 3.1, y - 7 - bob); c.fill();
  // a soft glow so you can find them
  c.strokeStyle = 'rgba(242,181,68,0.55)'; c.lineWidth = 0.7; c.beginPath(); c.arc(x, y - 1, 5.2, 0, Math.PI * 2); c.stroke();
}
