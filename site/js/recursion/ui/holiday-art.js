// holiday-art.js: the decorations for a holiday (content/holidays.js), drawn into the living scene by
// ui/diorama.js: a garland along the top of Grandma's kitchen, something by her window, a piece on the floor
// between the table and her chair, and the sky (in her window, and outdoors). All drawn, no pictures.
// g: { c (the 2d context), W, H, fy (her floor), t (seconds; 0 when still), box, dot }.
import { HOLIDAYS, hanukkahNight } from '../content/holidays.js';

const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const on = (key, t, rate = 1.2) => hash(key + Math.floor(t * rate)) > 0.3;

function heart(c, x, y, r, col, a = 1) {
  c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(x, y + r);
  c.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4);
  c.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.7, y - r * 0.2, x, y + r); c.fill(); c.globalAlpha = 1;
}
function tri(c, x, top, w, h, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x, top); c.lineTo(x - w / 2, top + h); c.lineTo(x + w / 2, top + h); c.closePath(); c.fill(); }
function star(c, x, y, r, col) {
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
}
function pumpkin(g, x, b, r, glow, key) {
  const { c, dot, t } = g;
  c.fillStyle = '#e07a22'; c.beginPath(); c.ellipse(x, b - r * 0.8, r, r * 0.8, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(120,50,10,.5)'; c.lineWidth = 0.7; for (const k of [-0.45, 0, 0.45]) { c.beginPath(); c.ellipse(x + k * r, b - r * 0.8, r * 0.35, r * 0.78, 0, 0, 7); c.stroke(); }
  g.box(x - 0.8, b - r * 1.75, 1.6, r * 0.3, '#4b6b2a');
  if (!glow) return;
  const f = 0.75 + 0.25 * Math.sin(t * 9 + hash(key) * 6);
  c.globalAlpha = f; tri(c, x - r * 0.38, b - r * 1.1, r * 0.3, r * 0.28, '#ffe066'); tri(c, x + r * 0.38, b - r * 1.1, r * 0.3, r * 0.28, '#ffe066');
  c.fillStyle = '#ffe066'; c.fillRect(x - r * 0.45, b - r * 0.55, r * 0.9, r * 0.18); c.globalAlpha = 1;
  dot(x, b - r * 0.8, r * 1.6, '#ffb030', 0.08 * f);
}
function diya(g, x, b, key) {
  const { c, dot, t } = g;
  c.fillStyle = '#b0562a'; c.beginPath(); c.ellipse(x, b - 1.2, 3, 1.4, 0, 0, Math.PI); c.fill();
  const fl = 1 + 0.25 * Math.sin(t * 11 + hash(key) * 6);
  dot(x, b - 2.6 * fl, 1, '#ffd24a'); dot(x, b - 3 * fl, 0.55, '#fff6c0'); dot(x, b - 2.6, 4, '#ffb547', 0.15);
}

// the garland: swags along the top of her wall, hung with the holiday's own things
export function garland(g, id) {
  const { c, W, t, dot } = g, H = HOLIDAYS[id], cols = H.colors, n = Math.max(4, Math.round(W / 70)), sw = W / n, y0 = 1.5, sag = 6;
  c.strokeStyle = id === 'christmas' ? '#2f6b3a' : '#4a3a2c'; c.lineWidth = id === 'christmas' ? 2.4 : 0.8;
  for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(i * sw, y0); c.quadraticCurveTo(i * sw + sw / 2, y0 + sag * 2, (i + 1) * sw, y0); c.stroke(); }
  if (id === 'lunar') {   // red lanterns at the joins, swaying
    for (let i = 1; i < n; i++) {
      const x = i * sw + Math.sin(t * 1.3 + i) * 0.8, y = y0 + 6;
      c.strokeStyle = '#4a3a2c'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(i * sw, y0); c.lineTo(x, y - 3); c.stroke();
      dot(x, y + 1, 7, '#ff5a3a', 0.12); c.fillStyle = '#e23b3b'; c.beginPath(); c.ellipse(x, y + 1, 4, 3.4, 0, 0, 7); c.fill();
      g.box(x - 2, y - 2.8, 4, 1, '#ffd24a'); g.box(x - 2, y + 4.2, 4, 1, '#ffd24a'); g.box(x - 0.3, y + 5.2, 0.6, 3, '#ffd24a');
    }
    return;
  }
  const per = 6;
  for (let i = 0; i < n; i++) for (let j = 1; j < per; j++) {
    const u = j / per, x = i * sw + u * sw, y = y0 + 4 * sag * u * (1 - u), k = i * per + j, col = cols[k % cols.length];
    switch (id) {
      case 'christmas': case 'diwali': dot(x, y + 1.6, 1.3, col, on(`gb${k}`, t, 0.8) ? 1 : 0.35); if (id === 'christmas') dot(x, y + 1.6, 3, col, on(`gb${k}`, t, 0.8) ? 0.15 : 0); break;
      case 'halloween': if (k % 3 === 0) { c.fillStyle = '#1b1b22'; c.beginPath(); c.moveTo(x - 3, y + 1); c.quadraticCurveTo(x - 1.5, y - 0.5, x, y + 2); c.quadraticCurveTo(x + 1.5, y - 0.5, x + 3, y + 1); c.lineTo(x, y + 3.2); c.fill(); } else dot(x, y + 1.6, 1.2, k % 2 ? '#ff8a2a' : '#8a4fd8', on(`gb${k}`, t) ? 1 : 0.4); break;
      case 'valentine': heart(c, x, y + 2, 1.8, col); break;
      case 'stpat': for (const a of [0, 2.1, 4.2]) dot(x + Math.cos(a - 1.57) * 1.2, y + 2 + Math.sin(a - 1.57) * 1.2, 1.1, '#3fae5a'); break;
      case 'thanksgiving': c.save(); c.translate(x, y + 2); c.rotate(hash(`lf${k}`) * 3 - 1.5); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, 2.4, 1.3, 0, 0, 7); c.fill(); c.restore(); break;
      case 'newyear': dot(x, y + 1, 1, col); if (k % 2) { c.strokeStyle = col; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y + 1); c.quadraticCurveTo(x + Math.sin(t * 2 + k) * 1.5, y + 5, x, y + 9 + (k % 3) * 2); c.stroke(); } break;
      default: c.fillStyle = col; c.beginPath(); c.moveTo(x - 2, y); c.lineTo(x + 2, y); c.lineTo(x, y + 5); c.closePath(); c.fill();   // pennants: Easter, the Fourth, Hanukkah
    }
  }
  if (id === 'halloween') {   // and a cobweb in the corner by the fridge
    const x0 = W, y = 0; c.strokeStyle = 'rgba(230,230,230,.35)'; c.lineWidth = 0.5;
    for (const a of [1.6, 2.0, 2.4, 2.8, 3.1]) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + Math.cos(a) * 22, y + Math.sin(a) * 22); c.stroke(); }
    for (const r of [7, 13, 19]) { c.beginPath(); c.arc(x0, y, r, 1.6, 3.1); c.stroke(); }
  }
}

// in her window's glass (gx, gy, gw, gh): snow, fireworks, bats
export function windowSky(g, id, gx, gy, gw, gh) {
  const fx = { christmas: 'snow', hanukkah: 'snow', newyear: 'fireworks', lunar: 'fireworks', july4: 'fireworks', diwali: 'fireworks', halloween: 'bats', valentine: 'hearts', thanksgiving: 'leaves', easter: 'petals', stpat: 'rainbow' }[id];
  if (fx) sky(g, id, fx, gx, gy, gw, gh, 0.35);
}
// on her windowsill (sx: the sill's left, sw its width, sy the sill's top)
export function sill(g, id, sx, sw, sy) {
  const { c, dot, t } = g;
  if (id === 'hanukkah') {   // the menorah: the shamash in the middle, and a candle for each night so far
    const x = sx + sw / 2, n = hanukkahNight();
    g.box(x - 9, sy - 1, 18, 1.2, '#c9a24a'); g.box(x - 0.6, sy - 5, 1.2, 4, '#c9a24a');
    for (let i = 0; i < 9; i++) {
      const cx = x - 8 + i * 2, mid = i === 4, h = mid ? 6 : 4, lit = mid || (i < 4 ? 4 - i <= n : i - 4 <= n - 4);
      g.box(cx - 0.4, sy - 1 - h, 0.8, h - 0.5, '#e8eef7');
      if (lit) { const f = 1 + 0.2 * Math.sin(t * 12 + i); dot(cx, sy - 2 - h - 0.6 * f, 0.6 * f, '#ffd24a'); dot(cx, sy - 2 - h, 2, '#ffb547', 0.15); }
    }
  } else if (id === 'diwali') for (let i = 0; i < 3; i++) diya(g, sx + sw * (0.25 + i * 0.25), sy, `sd${i}`);
  else if (id === 'halloween') pumpkin(g, sx + sw * 0.8, sy, 3, true, 'sp');
  else if (id === 'christmas') { const x = sx + sw * 0.18; g.box(x - 0.8, sy - 5, 1.6, 5, '#f4f1e8'); dot(x, sy - 5.8 - 0.3 * Math.sin(t * 10), 0.8, '#ffd24a'); dot(x, sy - 6, 3, '#ffb547', 0.15); }
}

// the floor piece, between her table and her rocking chair, standing on fy around x
export function floor(g, id, x) {
  const { c, dot, t, fy } = g, H = HOLIDAYS[id], cols = H.colors, b = fy + 1;
  switch (id) {
    case 'christmas': {
      g.box(x - 2, b - 6, 4, 6, '#6b4a33');
      for (let i = 0; i < 3; i++) tri(c, x, b - 22 - i * 9 + i * 0, 22 - i * 6, 14, i % 2 ? '#2a6e3e' : '#2f7a45');
      star(c, x, b - 38, 2.6, '#ffd24a'); dot(x, b - 38, 5, '#ffd24a', 0.15);
      for (let k = 0; k < 14; k++) { const v = hash(`tl${k}`), w = hash(`tw${k}`), yy = b - 10 - v * 26, half = (11 - (b - 10 - yy) * 0.33) * (w - 0.5) * 1.6; dot(x + half, yy, 0.9, cols[k % cols.length], on(`tl${k}`, t, 0.9) ? 1 : 0.4); }
      g.box(x - 13, b - 6, 7, 6, '#e23b3b'); g.box(x - 10, b - 6, 1, 6, '#ffd24a'); g.box(x + 7, b - 5, 6, 5, '#5aa9ff'); g.box(x + 9.5, b - 5, 1, 5, '#f4f1e8');
      break;
    }
    case 'hanukkah': {   // a gift and a dreidel, spinning
      g.box(x - 8, b - 7, 8, 7, '#3b7dd8'); g.box(x - 4.5, b - 7, 1, 7, '#e8eef7'); g.box(x - 8, b - 4, 8, 1, '#e8eef7');
      c.save(); c.translate(x + 7, b - 4); c.rotate(Math.sin(t * 6) * 0.25); g.box(-2.5, -2.5, 5, 5, '#c9d4e8'); g.box(-0.4, -5, 0.8, 2.5, '#8a96aa'); c.fillStyle = '#c9d4e8'; c.beginPath(); c.moveTo(-2.5, 2.5); c.lineTo(0, 4.5); c.lineTo(2.5, 2.5); c.fill(); c.restore();
      break;
    }
    case 'newyear': {   // balloons
      for (let k = 0; k < 5; k++) {
        const bx = x - 8 + k * 4 + Math.sin(t * 1.1 + k) * 1, by = b - 30 - hash(`bn${k}`) * 10;
        c.strokeStyle = 'rgba(240,240,240,.5)'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(bx, by + 4); c.quadraticCurveTo(bx + 2, by + 14, x, b - 2); c.stroke();
        c.fillStyle = cols[k % cols.length]; c.beginPath(); c.ellipse(bx, by, 3, 3.8, 0, 0, 7); c.fill(); dot(bx - 1, by - 1.4, 0.7, '#fff', 0.6);
      }
      g.box(x - 2, b - 3, 4, 3, '#c0c8d8');
      break;
    }
    case 'lunar': {   // a potted plum in blossom
      c.fillStyle = '#b33a2a'; c.beginPath(); c.moveTo(x - 6, b - 8); c.lineTo(x + 6, b - 8); c.lineTo(x + 4.5, b); c.lineTo(x - 4.5, b); c.fill(); g.box(x - 6.5, b - 9, 13, 1.5, '#ffd24a');
      c.strokeStyle = '#4a2e20'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, b - 9); c.lineTo(x - 2, b - 22); c.lineTo(x - 9, b - 30); c.moveTo(x - 2, b - 22); c.lineTo(x + 6, b - 32); c.moveTo(x + 2, b - 27); c.lineTo(x + 10, b - 26); c.stroke();
      for (let k = 0; k < 16; k++) dot(x - 10 + hash(`pb${k}`) * 22, b - 34 + hash(`pc${k}`) * 14, 1.1, k % 3 ? '#ff9fbf' : '#ffd0dc');
      break;
    }
    case 'valentine': {   // roses in a tall vase
      c.fillStyle = 'rgba(255,208,220,.75)'; c.beginPath(); c.moveTo(x - 3, b - 14); c.lineTo(x + 3, b - 14); c.lineTo(x + 4, b); c.lineTo(x - 4, b); c.fill();
      c.strokeStyle = '#3f8a3a'; c.lineWidth = 0.7; for (const [dx, h] of [[-4, 24], [0, 28], [4, 23]]) { c.beginPath(); c.moveTo(x, b - 13); c.lineTo(x + dx, b - h); c.stroke(); dot(x + dx, b - h, 2.2, '#d42a4a'); dot(x + dx - 0.5, b - h - 0.5, 1, '#ff6b8a'); }
      heart(c, x + 10, b - 4, 2.5, '#ff6b8a');
      break;
    }
    case 'stpat': {   // a pot of gold at the end of a rainbow
      const R = ['#e23b3b', '#ff8a2a', '#ffd24a', '#3fae5a', '#3b6fd1', '#8a4fd8']; c.lineWidth = 1.2; c.globalAlpha = 0.55;
      R.forEach((col, i) => { c.strokeStyle = col; c.beginPath(); c.arc(x - 18, b - 6, 22 - i * 1.3, Math.PI * 1.05, Math.PI * 1.85); c.stroke(); }); c.globalAlpha = 1;
      c.fillStyle = '#1b1b22'; c.beginPath(); c.ellipse(x, b - 4, 6, 4.5, 0, 0, 7); c.fill(); g.box(x - 6.5, b - 9, 13, 1.6, '#2a2a30');
      for (let k = 0; k < 9; k++) dot(x - 5 + k * 1.25, b - 9.6 - Math.sin(k * 1.3) * 1.2, 1.2, '#ffd24a');
      dot(x, b - 10, 6, '#ffd24a', 0.12);
      break;
    }
    case 'easter': {   // a basket of eggs
      c.strokeStyle = '#8a5a2a'; c.lineWidth = 1; c.beginPath(); c.arc(x, b - 7, 6, Math.PI, 0); c.stroke();
      for (let k = 0; k < 5; k++) { c.fillStyle = cols[k % cols.length]; c.beginPath(); c.ellipse(x - 4.5 + k * 2.3, b - 7.5 - (k % 2), 1.4, 1.9, (k - 2) * 0.2, 0, 7); c.fill(); }
      c.fillStyle = '#b07a3c'; c.beginPath(); c.moveTo(x - 7, b - 7); c.lineTo(x + 7, b - 7); c.lineTo(x + 5.5, b); c.lineTo(x - 5.5, b); c.fill();
      c.strokeStyle = 'rgba(80,50,20,.5)'; c.lineWidth = 0.5; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x - 7 + k * 0.4, b - 7 + k * 1.75); c.lineTo(x + 7 - k * 0.4, b - 7 + k * 1.75); c.stroke(); }
      for (const [dx, col] of [[11, '#c9e8ff'], [-11, '#fff3a8']]) { c.fillStyle = col; c.beginPath(); c.ellipse(x + dx, b - 2, 1.5, 2, 0, 0, 7); c.fill(); }
      break;
    }
    case 'july4': {   // a flag on a pole, waving
      g.box(x - 7, b - 34, 1, 34, '#c0c8d8'); dot(x - 6.5, b - 34.5, 1, '#ffd24a');
      for (let r = 0; r < 7; r++) for (let k = 0; k < 8; k++) g.box(x - 6 + k * 2, b - 33 + r * 1.6 + Math.sin(t * 3 - k * 0.7) * 0.8 * (k / 8), 2.1, 1.7, r % 2 ? '#f4f1e8' : '#d42a2a');
      for (let k = 0; k < 4; k++) g.box(x - 6 + k * 2, b - 33 + Math.sin(t * 3 - k * 0.7) * 0.8 * (k / 8), 2.1, 6.4, '#2a4fa8');
      for (let k = 0; k < 6; k++) dot(x - 5 + (k % 3) * 2.4, b - 31.5 + Math.floor(k / 3) * 2.6, 0.35, '#fff');
      break;
    }
    case 'halloween': pumpkin(g, x - 5, b, 5.5, true, 'p1'); pumpkin(g, x + 6, b, 4, true, 'p2'); pumpkin(g, x + 1, b - 8.5, 3.2, true, 'p3'); break;
    case 'diwali': {   // a rangoli, ringed with diyas
      const R = ['#ff6bb5', '#ffd24a', '#3fae5a', '#ff8a2a', '#5aa9ff'];
      R.forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, b - 2, 12 - i * 2.2, 3.4 - i * 0.62, 0, 0, 7); c.fill(); });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; dot(x + Math.cos(a) * 8, b - 2 + Math.sin(a) * 2.2, 0.7, '#fff'); }
      for (const dx of [-15, 15]) diya(g, x + dx, b, `fd${dx}`);
      break;
    }
    case 'thanksgiving': {   // pumpkins and a sheaf of corn
      c.strokeStyle = '#d8b46a'; c.lineWidth = 0.9; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(x + 2, b); c.lineTo(x - 2 + k * 1.6, b - 26 + (k % 2) * 3); c.stroke(); }
      g.box(x - 1, b - 12, 6, 1.5, '#8a5a2a');
      for (const [dx, r, col] of [[-6, 4.5, '#c8602a'], [9, 3.4, '#e8a33a']]) { c.fillStyle = col; c.beginPath(); c.ellipse(x + dx, b - r * 0.8, r, r * 0.8, 0, 0, 7); c.fill(); g.box(x + dx - 0.6, b - r * 1.75, 1.2, 1.4, '#4b6b2a'); }
      break;
    }
  }
}

// the sky effects: fx in a box (x, y, w, h), at strength a (the outdoor sky full, her window fainter)
const FLAKE = 50;
export function sky(g, id, fx, x, y, w, h, a = 1) {
  const { c, dot, t } = g, cols = HOLIDAYS[id].colors;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (fx === 'snow' || fx === 'leaves' || fx === 'petals') {
    const n = Math.round(FLAKE * Math.min(1, w / 300) + 6);
    for (let k = 0; k < n; k++) {
      const v = 6 + hash(`fv${k}`) * 8, px = x + ((hash(`fx${k}`) * w + Math.sin(t * 0.8 + k) * 5) % w), py = y + ((hash(`fy${k}`) * h + t * v) % h);
      if (fx === 'snow') dot(px, py, 0.6 + hash(`fr${k}`) * 0.7, '#fff', 0.75 * a + 0.1);
      else { c.save(); c.translate(px, py); c.rotate(t * 1.5 + k); c.globalAlpha = Math.min(1, a + 0.3); c.fillStyle = fx === 'petals' ? ['#ffd0dc', '#fff3a8', '#c9e8ff'][k % 3] : cols[k % cols.length]; c.beginPath(); c.ellipse(0, 0, 1.6, 0.9, 0, 0, 7); c.fill(); c.restore(); }
    }
  } else if (fx === 'fireworks') {
    for (let k = 0; k < 3; k++) {
      const P = 2.2, ph = t / P + k / 3, cyc = Math.floor(ph), d = ph - cyc;
      const bx = x + (0.15 + hash(`fw${k}${cyc}`) * 0.7) * w, by = y + (0.15 + hash(`fh${k}${cyc}`) * 0.4) * h, col = cols[(cyc + k) % cols.length];
      if (d < 0.25) { dot(bx, by + (1 - d / 0.25) * h * 0.5, 0.7, '#ffe8b0', a); continue; }   // the rocket going up
      const e = (d - 0.25) / 0.75, r = Math.min(w, h) * 0.22 * Math.sqrt(e);
      for (let i = 0; i < 14; i++) { const an = (i / 14) * Math.PI * 2; dot(bx + Math.cos(an) * r, by + Math.sin(an) * r + e * e * 4, a >= 1 ? 1.25 : 0.8, col, (1 - e) * a + 0.05); }
      if (a >= 1 && e < 0.3) dot(bx, by, r * 1.2 + 2, col, 0.18 * (1 - e / 0.3));   // the flash
    }
  } else if (fx === 'lanterns') {
    for (let k = 0; k < 9; k++) {
      const px = x + hash(`ln${k}`) * w + Math.sin(t * 0.5 + k) * 3, py = y + h - ((t * (3 + hash(`lv${k}`) * 3) + hash(`ly${k}`) * (h + 20)) % (h + 20)) + 10;
      dot(px, py, 4, '#ffb547', 0.15 * a); c.globalAlpha = a; c.fillStyle = '#ff8a3a'; c.fillRect(px - 1.6, py - 2, 3.2, 4); c.globalAlpha = 1;
    }
  } else if (fx === 'bats') {
    dot(x + w * 0.75, y + h * 0.3, Math.min(w, h) * 0.12, '#ffb04a', 0.8);
    for (let k = 0; k < 5; k++) {
      const px = x + ((hash(`bt${k}`) * w + t * (10 + k * 3)) % (w + 20)) - 10, py = y + h * (0.2 + hash(`bh${k}`) * 0.5) + Math.sin(t * 3 + k) * 3, fl = Math.sin(t * 14 + k) * 1.6;
      c.fillStyle = '#14141a'; c.globalAlpha = Math.min(1, a + 0.4); c.beginPath(); c.moveTo(px - 4, py - fl); c.quadraticCurveTo(px - 2, py, px, py + 1); c.quadraticCurveTo(px + 2, py, px + 4, py - fl); c.lineTo(px, py + 2.5); c.closePath(); c.fill(); c.globalAlpha = 1;
    }
  } else if (fx === 'hearts') {
    for (let k = 0; k < 8; k++) { const px = x + hash(`ht${k}`) * w, py = y + h - ((t * 5 + hash(`hy${k}`) * h) % h); heart(c, px, py, 1.8, cols[k % cols.length], 0.5 * a); }
  } else if (fx === 'rainbow') {
    const R = ['#e23b3b', '#ff8a2a', '#ffd24a', '#3fae5a', '#3b6fd1', '#8a4fd8']; c.lineWidth = Math.max(1.2, h * 0.025); c.globalAlpha = 0.3 * a + 0.1;
    R.forEach((col, i) => { c.strokeStyle = col; c.beginPath(); c.arc(x + w * 0.55, y + h * 1.05, h * 0.8 - i * c.lineWidth, Math.PI, 0); c.stroke(); }); c.globalAlpha = 1;
  }
  c.restore();
}
// outdoors: what the holiday puts in the sky over the skyline (some only over the ground ages, I–III)
export function outdoorSky(g, id, age) {
  const fx = { christmas: ['snow'], hanukkah: ['snow'], newyear: ['fireworks', 'snow'], lunar: ['lanterns', 'fireworks'], july4: ['fireworks'], diwali: ['fireworks', 'lanterns'], halloween: ['bats'], valentine: ['hearts'], thanksgiving: ['leaves'], easter: ['petals'], stpat: ['rainbow'] }[id] ?? [];
  for (const f of fx) if (age <= 3 || !['snow', 'leaves', 'petals', 'rainbow'].includes(f)) sky(g, id, f, 0, 0, g.W, g.H * 0.85, 1);
}
