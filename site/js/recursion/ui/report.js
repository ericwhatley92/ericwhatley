// report.js: the civilization report, a shareable picture of how far this game has come. Drawn on a
// canvas in the browser and saved or copied from there: nothing is uploaded, nothing is tracked.
// UI only. The picture follows the age: the chip (Ages I–III), the Earth and its Ring (IV), the solar
// system and its settled worlds (V).
import * as S from '../engine/sim.js';
import { AGES, RING } from '../content/ages.js';
import { ACH_IDS, achCount } from '../content/achievements.js';
import { flop, dur, num } from '../engine/num.js';
const galPct = (n) => { const p = (n / 1e11) * 100; return `${p < 0.1 ? p.toPrecision(2) : p.toFixed(1)}%`; };
import { siFrac, siify } from './si.js';
import { STAGES } from './art.js';
import { challengeOf } from '../content/challenge.js';

const W = 1200, H = 1200, PAD = 64;
const hash = (k) => { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function glow(c, x, y, r, col, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; }
function chip(c, cx, cy, s, col, rings) {
  glow(c, cx, cy, s * 1.4, col, 0.35);
  c.strokeStyle = '#8b949e'; c.lineWidth = s * 0.025;
  for (let i = 0; i < 8; i++) {   // pins on all four sides
    const t = -0.38 * s + (i * 0.76 * s) / 7;
    c.beginPath();
    c.moveTo(cx - 0.85 * s, cy + t); c.lineTo(cx - 0.5 * s, cy + t); c.moveTo(cx + 0.5 * s, cy + t); c.lineTo(cx + 0.85 * s, cy + t);
    c.moveTo(cx + t, cy - 0.85 * s); c.lineTo(cx + t, cy - 0.5 * s); c.moveTo(cx + t, cy + 0.5 * s); c.lineTo(cx + t, cy + 0.85 * s);
    c.stroke();
  }
  rr(c, cx - s / 2, cy - s / 2, s, s, s * 0.1); c.fillStyle = '#161b22'; c.fill(); c.lineWidth = s * 0.035; c.strokeStyle = col; c.stroke();
  let w = s * 0.7;
  for (let k = 0; k < 6; k++) { c.save(); c.translate(cx, cy); c.rotate((k * Math.PI) / 18); rr(c, -w / 2, -w / 2, w, w, w * 0.08); c.globalAlpha = 1 - k * 0.13; c.lineWidth = s * 0.022; c.strokeStyle = col; c.stroke(); c.restore(); w *= 0.74; }
  c.beginPath(); c.arc(cx, cy, s * 0.045, 0, 7); c.fillStyle = '#fff'; c.fill();
  if (rings) { c.strokeStyle = col; c.globalAlpha = 0.5; c.lineWidth = 2; for (const a of [0, 1, 2]) { c.beginPath(); c.ellipse(cx, cy, s * 1.15, s * 0.36, (a * Math.PI) / 3, 0, 7); c.stroke(); } c.globalAlpha = 1; }
}
function stars(c, x, y, w, h, n) { for (let i = 0; i < n; i++) { c.globalAlpha = 0.2 + hash('a' + i) * 0.6; c.fillStyle = '#fff'; c.fillRect(x + hash('x' + i) * w, y + hash('y' + i) * h, 1.8, 1.8); } c.globalAlpha = 1; }
// the Orbital Ring: segments of squares around an ellipse, lit as far as it is built
function ring(c, cx, cy, rx, ry, tilt, built, col) {
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
    const px = cx + (x - cx) * Math.cos(tilt) - (y - cy) * Math.sin(tilt), py = cy + (x - cx) * Math.sin(tilt) + (y - cy) * Math.cos(tilt);
    const q = Math.max(2.5, Math.min(12, rx * 0.05));
    c.globalAlpha = i / n < built / RING.length ? 0.95 : 0.15; c.fillStyle = col; c.fillRect(px - q / 2, py - q / 2, q, q);
  }
  c.globalAlpha = 1;
}
// the chip as it is in the game (ui/art.js), with whatever bling it's wearing. Same 360×300 chip space.
const BLING_PATHS = {
  heart: new Path2D('M268 84c-14-10-22-17-22-26a11 11 0 0 1 22-3 11 11 0 0 1 22 3c0 9-8 16-22 26z'),
  crown: new Path2D('M146 34 150 6l16 15 14-19 14 19 16-15 4 28z'),
  flameA: new Path2D('M70 262c10-30 30-10 36-38 8 24 26 8 30 38z'), flameB: new Path2D('M224 262c10-30 30-10 36-38 8 24 26 8 30 38z'),
  flameC: new Path2D('M84 262c6-16 16-6 20-20 4 12 12 6 14 20z'), flameD: new Path2D('M238 262c6-16 16-6 20-20 4 12 12 6 14 20z'),
};
function gameChip(c, cx, cy, size, col, stage, bling) {
  const k = size / 300, on = (b) => bling.includes(b);
  glow(c, cx, cy, size * 0.75, col, 0.4);
  c.save(); c.translate(cx - 180 * k, cy - 150 * k); c.scale(k, k);
  const circle = (x, y, r, fill, stroke, lw) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
  if (stage >= 4) { c.strokeStyle = col; c.globalAlpha = 0.45; c.lineWidth = 2; for (const a of [0, 1, 2]) { c.beginPath(); c.ellipse(180, 150, 172, 56, (a * Math.PI) / 3, 0, 7); c.stroke(); } c.globalAlpha = 1; }
  const np = 5 + stage; c.strokeStyle = on('pins') ? '#ffd24a' : '#6b7686'; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < np; i++) { const y = 58 + (i * 184) / (np - 1); c.beginPath(); c.moveTo(8, y); c.lineTo(62, y); c.moveTo(298, y); c.lineTo(352, y); c.stroke(); }
  rr(c, 62, 32, 236, 236, 22); c.fillStyle = on('chocdie') ? '#c68642' : '#161b22'; c.fill(); c.strokeStyle = col; c.lineWidth = 5; c.stroke();
  rr(c, 100, 70, 160, 160, 10); c.fillStyle = '#0b0f17'; c.fill(); c.lineWidth = 2.5; c.stroke();
  const G = (STAGES[stage] ?? STAGES[1]).g, span = 140, step = span / G, sz = step * 0.78, x0 = 110 + (span - (G - 1) * step - sz) / 2;
  c.fillStyle = col; for (let yy = 0; yy < G; yy++) for (let xx = 0; xx < G; xx++) { c.globalAlpha = 0.35 + 0.6 * hash('cell' + yy * G + xx); rr(c, x0 + xx * step, x0 + yy * step - 30, sz, sz, sz / 7); c.fill(); }
  c.globalAlpha = 1; c.fillStyle = '#8b949e'; c.font = '600 13px "JetBrains Mono", monospace'; c.textAlign = 'center'; c.fillText((STAGES[stage] ?? STAGES[1]).label, 180, 254); c.textAlign = 'left';
  if (on('chocdie')) for (const [x, y] of [[84, 60], [270, 120], [92, 200], [250, 250], [80, 140], [276, 214], [120, 250], [230, 52]]) circle(x, y, 7, '#4a2a14');
  if (on('rgb')) { const g = c.createLinearGradient(58, 28, 302, 272); ['#ff3b6b', '#ffb547', '#3fb950', '#58a6ff', '#b48cff'].forEach((h, i) => g.addColorStop(i / 4, h)); rr(c, 58, 28, 244, 244, 25); c.strokeStyle = g; c.lineWidth = 5; c.stroke(); }
  if (on('flames')) { c.globalAlpha = 0.9; c.fillStyle = '#ff7a2f'; c.fill(BLING_PATHS.flameA); c.fill(BLING_PATHS.flameB); c.fillStyle = '#ffd24a'; c.fill(BLING_PATHS.flameC); c.fill(BLING_PATHS.flameD); c.globalAlpha = 1; }
  if (on('sticker')) { c.save(); c.translate(268, 66); c.rotate((14 * Math.PI) / 180); c.translate(-268, -66); c.fillStyle = '#ff6b8a'; c.fill(BLING_PATHS.heart); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(BLING_PATHS.heart); c.restore(); }
  if (on('googly')) { circle(146, 112, 20, '#fff', '#111', 3); circle(214, 112, 20, '#fff', '#111', 3); circle(150, 118, 9, '#111'); circle(218, 118, 9, '#111'); }
  if (on('shades')) { c.fillStyle = '#0b0b0b'; c.fillRect(112, 126, 56, 24); c.fillRect(192, 126, 56, 24); c.fillRect(104, 126, 152, 8); c.fillStyle = '#fff'; c.fillRect(120, 132, 10, 6); c.fillRect(200, 132, 10, 6); }
  if (on('halo')) { c.beginPath(); c.ellipse(180, 14, 56, 9, 0, 0, 7); c.strokeStyle = '#ffe27a'; c.lineWidth = 5; c.stroke(); }
  if (on('crown')) { c.fillStyle = '#ffd24a'; c.fill(BLING_PATHS.crown); c.strokeStyle = '#b8860b'; c.lineWidth = 2; c.stroke(BLING_PATHS.crown); }
  if (on('diamonds')) for (const [x, y] of [[76, 46], [284, 46], [76, 254], [284, 254]]) { c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x + 9, y); c.lineTo(x, y + 10); c.lineTo(x - 9, y); c.closePath(); c.fillStyle = '#e8f7ff'; c.fill(); c.strokeStyle = '#9fd8ff'; c.lineWidth = 2; c.stroke(); }
  c.restore();
}
// the chip exactly as it is on screen (every mark, wonder, aura and bling): a copy of its SVG with the page's
// computed colors written onto each element and the die's texture inlined, drawn as an image (a data: URL: the
// site's policy allows data: images, not blob: ones). Caught by the caller; it falls back to gameChip
const COPY = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'stop-color', 'stop-opacity', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'filter'];
const asData = async (url) => { const b = await (await fetch(url)).blob(); return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); }); };
export async function chipImage(svg) {
  const copy = svg.cloneNode(true), from = svg.querySelectorAll('*'), to = copy.querySelectorAll('*');
  from.forEach((el, i) => { const cs = getComputedStyle(el); to[i].setAttribute('style', COPY.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';')); });
  for (const im of copy.querySelectorAll('image')) im.setAttribute('href', await asData(im.getAttribute('href')));
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (svg.querySelector('.w-sky')) { copy.setAttribute('viewBox', '-90 -60 540 420'); copy.setAttribute('width', '1080'); copy.setAttribute('height', '840'); }   // the sky it spills into, too
  else { copy.setAttribute('width', '720'); copy.setAttribute('height', '600'); }
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await img.decode(); return img;
}
function picture(c, s, x, y, w, h, col, pic) {
  c.save(); rr(c, x, y, w, h, 18); c.clip();
  c.fillStyle = '#070a12'; c.fillRect(x, y, w, h); stars(c, x, y, w, h, 160);
  const cx = x + w / 2, cy = y + h / 2;
  if (pic && pic.img) { const k = pic.img.naturalWidth / pic.img.naturalHeight, ch = h * (k > 1.25 ? 1.34 : 0.96), cw = ch * k; c.drawImage(pic.img, cx - cw / 2, cy - ch / 2, cw, ch); }
  else if (pic && pic.chip) gameChip(c, cx, cy, h * 0.92, col, pic.stage, pic.bling);
  else if (s.age <= 3) chip(c, cx, cy, h * 0.5, col, s.age >= 3);
  else if (s.age === 4) {
    glow(c, cx, cy, h * 0.55, '#4f8cff', 0.5);
    c.beginPath(); c.arc(cx, cy, h * 0.26, 0, 7); c.fillStyle = '#1d4e89'; c.fill();
    c.globalAlpha = 0.5; c.fillStyle = '#3f7d4f'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(cx - h * 0.15 + hash('c' + i) * h * 0.3, cy - h * 0.15 + hash('d' + i) * h * 0.3, h * (0.03 + hash('e' + i) * 0.05), 0, 7); c.fill(); } c.globalAlpha = 1;
    ring(c, cx, cy, h * 0.42, h * 0.13, -0.18, s.prestige.ring, col);
    if (s.b.lunarfab || s.prestige.ring) { c.beginPath(); c.arc(cx + w * 0.33, cy - h * 0.28, h * 0.06, 0, 7); c.fillStyle = '#cfd3da'; c.fill(); }
  } else {
    glow(c, cx, cy, h * 0.45, '#ffcf5a', 0.9);
    c.beginPath(); c.arc(cx, cy, h * 0.08, 0, 7); c.fillStyle = '#ffe9a8'; c.fill();
    if (s.age >= 7) {   // the Cosmic Age: the galaxy behind the Sun, lit as far as the probes have reached
      const P = s.prestige, lit = P.systems > 0 ? Math.log(1 + P.systems) / Math.log(1e11) : 0;
      c.save(); c.translate(x + w * 0.78, y + h * 0.3); c.scale(1, 0.45);
      for (let i = 0; i < 900; i++) { const k = i / 900, a = (i % 2 ? Math.PI : 0) + k * 7, r = 8 + k * h * 0.55 + hash('gr' + i) * 10; c.globalAlpha = 0.3 + 0.6 * hash('ga' + i); c.fillStyle = k < lit ? col : '#8b95a8'; c.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2.5, 2.5); }
      c.restore(); c.globalAlpha = 1;
      if (P.bh > 0) { const bx = x + w * 0.18, by = y + h * 0.25; c.save(); c.translate(bx, by); c.scale(1, 0.35); c.strokeStyle = '#ffb26b'; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, h * 0.09, 0, 7); c.stroke(); c.restore(); c.beginPath(); c.arc(bx, by, h * 0.05, 0, 7); c.fillStyle = '#000'; c.fill(); c.strokeStyle = '#ffe2a0'; c.lineWidth = 2; c.stroke(); }
    }
    if (s.age >= 6) {   // the Stellar Age: the swarm around the Sun, and a ring of light for each shell
      const P = s.prestige;
      for (let i = 0; i < Math.min(P.swarm * 6, 400); i++) { const a = hash('a' + i) * 6.283, r = h * (0.1 + hash('r' + i) * 0.06); c.globalAlpha = 0.8; c.fillStyle = '#fff3c4'; c.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 2); }
      for (let i = 0; i < P.layers; i++) { c.globalAlpha = 0.6 - i * 0.1; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, h * (0.17 + i * 0.035), 0, 7); c.stroke(); }
      c.globalAlpha = 1;
    }
    const worlds = [['mercury', '#b5a58f', 0.17, 6], ['earth', '#4f8cff', 0.28, 9], ['mars', '#c1502e', 0.38, 7], ['europa', '#dfe7ee', 0.48, 6], ['titan', '#d49a3c', 0.58, 8]];
    worlds.forEach(([id, wc, r, size], i) => {
      c.strokeStyle = 'rgba(201,209,217,.35)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(cx, cy, w * r * 0.75, h * r * 0.62, -0.25, 0, 7); c.stroke();
      const a = 0.7 + i * 1.3, px = cx + Math.cos(a) * w * r * 0.75 * Math.cos(-0.25) - Math.sin(a) * h * r * 0.62 * Math.sin(-0.25), py = cy + Math.cos(a) * w * r * 0.75 * Math.sin(-0.25) + Math.sin(a) * h * r * 0.62 * Math.cos(-0.25);
      const on = id === 'earth' || s.settled.includes(id);
      c.globalAlpha = on ? 1 : 0.35; c.beginPath(); c.arc(px, py, size * 1.6, 0, 7); c.fillStyle = wc; c.fill(); c.globalAlpha = 1;
      if (id === 'earth') ring(c, px, py, 30, 10, -0.25, s.prestige.ring, col);
    });
  }
  // Grandma's house, in the corner of every age: where it started, still lit
  const hx = x + 26, hy = y + h - 18;
  c.fillStyle = '#20262e'; c.fillRect(hx, hy - 22, 30, 22); c.beginPath(); c.moveTo(hx - 4, hy - 22); c.lineTo(hx + 15, hy - 36); c.lineTo(hx + 34, hy - 22); c.fill();
  c.fillStyle = '#ffd27a'; c.globalAlpha = 0.85; c.fillRect(hx + 11, hy - 15, 8, 7); c.globalAlpha = 1;
  c.restore();
}
// the words that go with the picture, so whoever sees it has a link to click (an image can't hold one)
export const GAME_URL = 'https://ericwhatley.com/recursion';
export function reportCaption(s) {
  const P = s.prestige, f = siFrac(s);
  const how = s.age >= 7 ? `${num(P.systems, 0)} star systems${P.bh > 0 ? ', a black hole at Hawking ×' + num(S.hawking(s), 0) : ''}` : s.age >= 6 ? `${Math.round(S.sunlight(s) * 100)}% of the Sun’s light captured, ${P.layers} of 4 Matrioshka layers` : s.age >= 5 ? `${s.settled.length} of 4 worlds settled` : s.age >= 4 ? `${P.ring} of ${RING.length} Orbital Ring segments` : `model generation ${s.gen}`;
  const ch = challengeOf(s), dare = ch ? ` Beat me: Age ${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][ch.age]} in ${dur(ch.t)}, challenge code ${ch.code}.` : '';
  if (s.flags?.cheated) return `I CHEATED at RECURSION. I edited my save file by hand, so none of this counts. Grandma is very disappointed in me.${dare} ${GAME_URL}`;
  return siify(`I reached ${AGES[s.age].name.replace(/^The /, 'the ')} in RECURSION: ${flop(s.stats.computeAll)} generated, ${how}, ${achCount(s)} achievements. How far can you take intelligence?${dare}`, f) + ` ${GAME_URL}`;
}
export function reportStats(s) {
  const P = s.prestige, rows = [
    ['Compute generated', flop(s.stats.computeAll)],
    ['Reached', `${S.year(s)} · ${AGES[s.age].name}`],
    ['Fastest rate', `${flop(s.stats.bestRate, 1)}/s`],
    ['Time played', dur(s.playT)],
    ['Resets', [`${P.distills} distill${P.distills === 1 ? '' : 's'}`, P.sings ? `${P.sings} Singularit${P.sings === 1 ? 'y' : 'ies'}` : '', P.migrations ? `${P.migrations} Migration${P.migrations === 1 ? '' : 's'}` : '', s.multi?.folds ? `${s.multi.folds} fold${s.multi.folds === 1 ? '' : 's'}` : '', s.trans?.eras ? `${s.trans.eras} Era${s.trans.eras === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')],
    s.age >= 7 ? ['Star systems', `${num(s.prestige.systems, 0)} · ${galPct(s.prestige.systems)} of the galaxy`] : s.age >= 6 ? ['Sunlight captured', `${Math.round(S.sunlight(s) * 100)}% · ${s.prestige.layers} of 4 layers`] : s.age >= 5 ? ['Worlds settled', `${s.settled.length} of 4`] : s.age >= 4 ? ['Orbital Ring', `${P.ring} of ${RING.length} segments`] : ['Model generation', `${s.gen}`],
    ['Achievements', `${achCount(s)} of ${ACH_IDS.length}`],
    ['Headlines seen', String(s.news.seen.length)],
  ];
  return rows;
}
// pic: { chip: true, stage, bling, img } for the chip (the default; img from chipImage, when it could be made),
// or null for the age's own picture
// r12: a save edited by hand (engine/save.js brand) can still share its picture, under a big red stamp
function cheaterStamp(c, CH) {
  c.save();
  c.strokeStyle = '#e5112b'; c.lineWidth = 18; c.strokeRect(9, 9, W - 18, H - 18);
  c.translate(W / 2, H / 2); c.rotate(-0.32);
  const w = Math.min(W, H) * 1.05, h = w * 0.3;
  c.globalAlpha = 0.9; c.fillStyle = 'rgba(40, 0, 6, .55)'; c.fillRect(-w / 2, -h / 2, w, h);
  c.lineWidth = 14; c.strokeRect(-w / 2, -h / 2, w, h); c.lineWidth = 4; c.strokeRect(-w / 2 + 18, -h / 2 + 18, w - 36, h - 36);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e5112b';
  let px = h * 0.55; c.font = `900 ${px}px Impact, "Arial Black", sans-serif`;
  while (c.measureText('CHEATER').width > w - 80) { px -= 4; c.font = `900 ${px}px Impact, "Arial Black", sans-serif`; }
  c.lineWidth = 6; c.strokeStyle = '#fff'; c.strokeText('CHEATER', 0, -h * 0.06); c.fillText('CHEATER', 0, -h * 0.06);
  const sub = `SAVE EDITED BY HAND · ${CH.at} · NONE OF THIS COUNTS`; let sp = Math.round(h * 0.11);
  do c.font = `700 ${sp}px "JetBrains Mono", monospace`; while (c.measureText(sub).width > w - 70 && --sp > 10);
  c.fillStyle = '#fff'; c.fillText(sub, 0, h * 0.33);
  c.restore();
}
export function drawReport(s, pic = null) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), f = siFrac(s), T = (x) => siify(x, f);
  const col = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#58a6ff';
  c.fillStyle = '#05070b'; c.fillRect(0, 0, W, H);
  rr(c, 16, 16, W - 32, H - 32, 28); c.fillStyle = '#0b0f17'; c.fill(); c.strokeStyle = '#1f2630'; c.lineWidth = 2; c.stroke();
  const P = s.prestige, n = String(P.distills + P.sings + P.migrations + 1).padStart(3, '0');
  c.fillStyle = col; c.font = '600 26px "JetBrains Mono", monospace'; c.fillText(`CIVILIZATION REPORT // ${n}`, PAD, PAD + 26);
  c.fillStyle = '#e6edf3'; c.font = '700 64px "Space Grotesk", sans-serif'; c.fillText(T(AGES[s.age].name), PAD, PAD + 104);
  picture(c, s, PAD, PAD + 134, W - 2 * PAD, 380, col, pic);
  const all = reportStats(s), rows = [...all.filter(([k]) => k !== 'Resets'), ...all.filter(([k]) => k === 'Resets')], top = PAD + 560;   // the resets, a whole row of their own
  rows.forEach(([k, v], i) => {
    const wide = k === 'Resets', colW = (W - 2 * PAD) / (wide ? 1 : 2), x = PAD + (wide ? 0 : (i % 2) * colW), y = top + Math[wide ? 'ceil' : 'floor'](i / 2) * 82;
    c.fillStyle = '#8b949e'; c.font = '400 24px "Space Grotesk", sans-serif'; c.fillText(T(k), x, y);
    c.fillStyle = '#e6edf3';
    let v2 = T(v), px = 34; c.font = `700 ${px}px "Space Grotesk", sans-serif`;
    while (c.measureText(v2).width > colW - 24 && px > 20) { px -= 2; c.font = `700 ${px}px "Space Grotesk", sans-serif`; }   // smaller before it's cut short
    while (c.measureText(v2).width > colW - 24 && v2.length > 4) v2 = v2.slice(0, -2) + '…';
    c.fillText(v2, x, y + 40);
  });
  const fy = H - PAD - 54;
  c.fillStyle = '#1f2630'; c.fillRect(PAD, fy - 30, W - 2 * PAD, 2);
  c.fillStyle = col; c.font = '600 28px "Space Grotesk", sans-serif'; c.fillText('How far can you take intelligence?', PAD, fy + 10);
  c.fillStyle = '#8b949e'; c.font = '400 22px "JetBrains Mono", monospace'; c.fillText('ericwhatley.com/recursion · a free incremental game', PAD, fy + 48);
  const ch = challengeOf(s);   // r12: a challenge for whoever sees it (content/challenge.js)
  if (ch) {
    c.textAlign = 'right';
    c.fillStyle = '#e6edf3'; c.font = '700 28px "JetBrains Mono", monospace'; c.fillText(`🏁 ${ch.code}`, W - PAD, fy + 10);
    c.fillStyle = '#8b949e'; c.font = '400 22px "Space Grotesk", sans-serif'; c.fillText(`Beat me: Age ${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][ch.age]} in ${dur(ch.t)}`, W - PAD, fy + 48);
    c.textAlign = 'left';
  }
  if (s.flags?.cheated) cheaterStamp(c, s.flags.cheated);
  return cv;
}
