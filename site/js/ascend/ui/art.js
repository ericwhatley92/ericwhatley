// art.js: hand-drawn (well, code-drawn) building icons. Each one is a few canvas paths in a
// 24 × 24 box, so the map and the panels share exactly the same pictures and nothing is downloaded.
// opts: { season: 0-3, on, night, working, t (ms, for little animations) }

const ROOF = '#9a4a32', ROOF2 = '#7d3a27', WALL = '#d9c39a', WALL2 = '#b9a27a', WOOD = '#8a5a34', WOOD2 = '#6a4224';
const STONE = '#a8a59c', STONE2 = '#86837a', DARK = '#3a332c', GLOW = '#ffd27a';

function P(c, pts, fill, stroke) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
}
const R = (c, x, y, w, h, fill) => { c.fillStyle = fill; c.fillRect(x, y, w, h); };
const O = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };
const E = (c, x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };
const shadow = (c, w = 9) => E(c, 12, 20.5, w, 2.6, 'rgba(0,0,0,0.28)');
const win = (c, x, y, night) => R(c, x, y, 2.5, 2.5, night ? GLOW : '#4b3a2a');

const DRAW = {
  hall(c, o) {
    shadow(c, 11);
    R(c, 3, 10, 18, 10, WALL); R(c, 3, 17, 18, 3, WALL2);
    P(c, [1, 11, 12, 3, 23, 11], ROOF); P(c, [1, 11, 12, 3, 12, 5, 3, 11.5], ROOF2);
    R(c, 10, 14, 4, 6, WOOD2); win(c, 5, 13, o.night); win(c, 16.5, 13, o.night);
    R(c, 11.5, 0, 1, 5, DARK); P(c, [12.5, 0, 17, 1.2, 12.5, 2.6], '#e8b13c');
  },
  hut(c, o) {
    shadow(c);
    R(c, 5, 12, 14, 8, WALL2); R(c, 10.5, 15, 3, 5, WOOD2); win(c, 6.5, 14, o.night);
    P(c, [3, 13, 12, 5, 21, 13], '#c9a55a'); P(c, [3, 13, 12, 5, 12, 7, 5, 13], '#a98840');
    c.strokeStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.moveTo(7, 10); c.lineTo(17, 10); c.stroke();
  },
  stonehouse(c, o) {
    shadow(c, 10);
    R(c, 3, 10, 18, 10, STONE); for (let y = 12; y < 20; y += 3) R(c, 3, y, 18, 0.8, STONE2);
    R(c, 10, 14, 4, 6, WOOD2); win(c, 5, 13, o.night); win(c, 16.5, 13, o.night);
    P(c, [1.5, 11, 12, 4, 22.5, 11], '#5f6670'); R(c, 16, 3, 3, 6, STONE2);
  },
  forager(c, o) {
    shadow(c);
    const leaf = ['#4f8a3a', '#5e9a3c', '#8a7a34', '#5a6a4a'][o.season ?? 0];
    O(c, 8, 12, 5.5, leaf); O(c, 15, 11, 5, leaf); O(c, 12, 8, 4.5, leaf);
    if (o.season !== 3) for (const [x, y] of [[7, 11], [10, 14], [15, 9], [16, 13], [12, 7]]) O(c, x, y, 1.1, '#c8324a');
    P(c, [7, 16, 17, 16, 15.5, 21, 8.5, 21], WOOD); R(c, 7, 16, 10, 1.2, WOOD2);
  },
  well(c) {
    shadow(c, 8);
    E(c, 12, 16, 7, 3.5, STONE2); E(c, 12, 15, 7, 3.5, STONE); E(c, 12, 15, 4.5, 2, '#2a5a86');
    R(c, 5, 5, 1.5, 10, WOOD2); R(c, 17.5, 5, 1.5, 10, WOOD2);
    P(c, [3, 6, 12, 1, 21, 6], ROOF); R(c, 11.5, 6, 1, 6, DARK); R(c, 10.5, 11, 3, 2.5, WOOD);
  },
  woodcutter(c, o) {
    shadow(c);
    for (const [y, x0] of [[17, 4], [13.5, 6]]) for (let i = 0; i < (y === 17 ? 3 : 2); i++) { const x = x0 + i * 5; O(c, x + 2.5, y, 2.6, WOOD); O(c, x + 2.5, y, 1.4, '#c9955a'); }
    // an axe in a stump
    R(c, 15, 7, 6, 4, WOOD2); R(c, 17.5, 2, 1.2, 7, '#5a3a1a');
    P(c, [16, 2, 21, 1.5, 21, 5, 16, 4.5], '#b8c0c8');
    if (o.working) { const k = Math.sin((o.t ?? 0) / 160) > 0.6; if (k) R(c, 14, 1, 1, 1, '#fff'); }
  },
  quarry(c) {
    shadow(c, 10);
    P(c, [2, 20, 5, 9, 12, 6, 19, 9, 22, 20], STONE2); P(c, [5, 20, 7, 12, 12, 10, 17, 12, 19, 20], '#6e6b63');
    R(c, 13, 14, 5, 4, STONE); R(c, 6.5, 15, 5, 4, STONE); R(c, 9, 11, 5, 4, '#bcb8ae');
  },
  store(c, o) {
    shadow(c, 10);
    R(c, 3, 10, 18, 10, WOOD); for (let x = 5; x < 21; x += 3) R(c, x, 10, 0.8, 10, WOOD2);
    P(c, [1.5, 11, 6, 4, 18, 4, 22.5, 11], ROOF2);
    R(c, 9, 13, 6, 7, WOOD2); c.strokeStyle = '#c9955a'; c.beginPath(); c.moveTo(9, 13); c.lineTo(15, 20); c.moveTo(15, 13); c.lineTo(9, 20); c.stroke();
    R(c, 17, 16, 3.5, 3.5, '#c9a55a'); win(c, 4.5, 13, o.night);
  },
  scholar(c, o) {
    shadow(c);
    R(c, 5, 11, 14, 9, WALL); P(c, [3, 12, 12, 4, 21, 12], '#6a5aa0');
    R(c, 10.5, 15, 3, 5, WOOD2); win(c, 6.5, 13.5, o.night); win(c, 15, 13.5, o.night);
    O(c, 12, 9, 2, '#f2e6c4'); O(c, 12, 9, 0.9, '#6a5aa0');   // a round window: the reading room
  },
  farm(c, o) {
    // the whole tile is a field; rows change with the season
    const soil = '#7a5a34', crop = ['#7cc04a', '#d7c14a', '#d9a23a', '#8a7a64'][o.season ?? 0];
    R(c, 0.5, 0.5, 23, 23, soil);
    for (let y = 2; y < 23; y += 4) {
      R(c, 1.5, y, 21, 2.2, o.season === 3 ? 'rgba(255,255,255,0.18)' : crop);
      if (o.season === 1 || o.season === 2) for (let x = 2; x < 23; x += 3) R(c, x, y - 1, 1, 1.2, crop);
    }
    R(c, 0.5, 0.5, 23, 1, '#5a4224'); R(c, 0.5, 22.5, 23, 1, '#5a4224');
  },
  claypit(c) {
    shadow(c, 10);
    E(c, 12, 14, 9, 6, '#7a4a2a'); E(c, 12, 14, 6.5, 4, '#5a3220'); E(c, 13, 15, 3, 1.6, '#3f6a8a');
    R(c, 17, 5, 1.2, 9, WOOD2); P(c, [16, 4, 20, 4, 19, 7, 17, 7], '#9a9a9a');
    for (const [x, y] of [[4, 8], [7, 6]]) E(c, x, y, 2.4, 1.6, '#a0673f');
  },
  kiln(c, o) {
    shadow(c, 9);
    c.beginPath(); c.moveTo(3, 20); c.quadraticCurveTo(12, -2, 21, 20); c.closePath(); c.fillStyle = '#b06a4a'; c.fill();
    c.beginPath(); c.moveTo(8, 20); c.quadraticCurveTo(12, 11, 16, 20); c.closePath(); c.fillStyle = o.working ? '#ff9a3a' : DARK; c.fill();
    if (o.working) { c.beginPath(); c.moveTo(10, 20); c.quadraticCurveTo(12, 15, 14, 20); c.fillStyle = GLOW; c.fill(); }
    for (const [x, y] of [[7, 13], [15, 12], [11, 8]]) R(c, x, y, 2.5, 0.8, '#8a4a32');
  },
  workshop(c, o) {
    shadow(c, 10);
    R(c, 3, 10, 18, 10, WOOD); P(c, [2, 11, 12, 5, 22, 11], ROOF2);
    R(c, 6, 13, 12, 7, '#4a3420');
    // a hammer over the door
    R(c, 11.3, 6.5, 1.4, 6, '#d9c39a'); R(c, 9, 6, 6, 2.4, '#9aa2ac');
    win(c, 4, 13, o.night);
  },
  granary(c) {
    shadow(c, 8);
    R(c, 6, 7, 12, 13, '#d9b870'); for (let y = 9; y < 20; y += 3) R(c, 6, y, 12, 0.7, '#b8984a');
    c.beginPath(); c.moveTo(5, 8); c.quadraticCurveTo(12, -1, 19, 8); c.closePath(); c.fillStyle = ROOF; c.fill();
    R(c, 10.5, 15, 3, 5, WOOD2); R(c, 2, 16, 4, 4, '#c08a4a');
  },
  mine(c, o) {
    shadow(c, 10);
    P(c, [1, 20, 6, 6, 12, 3, 18, 6, 23, 20], STONE2);
    c.beginPath(); c.moveTo(7, 20); c.lineTo(7, 12); c.quadraticCurveTo(12, 6, 17, 12); c.lineTo(17, 20); c.closePath(); c.fillStyle = '#1e1a16'; c.fill();
    R(c, 6.5, 11, 1.5, 9, WOOD); R(c, 16, 11, 1.5, 9, WOOD); R(c, 6.5, 10, 11, 1.6, WOOD);
    if (o.working) O(c, 12, 15, 0.9, GLOW);
    R(c, 9, 19, 6, 1, '#7a7a7a');
  },
  charcoal(c, o) {
    shadow(c, 10);
    c.beginPath(); c.moveTo(2, 20); c.quadraticCurveTo(12, 2, 22, 20); c.closePath(); c.fillStyle = '#3e3a36'; c.fill();
    for (const [x, y] of [[7, 15], [12, 11], [16, 15], [10, 18]]) R(c, x, y, 2.5, 1, '#5a544c');
    if (o.working) O(c, 12, 18.5, 1.6, '#ff7a3a');
  },
  smelter(c, o) {
    shadow(c, 9);
    P(c, [5, 20, 7, 8, 17, 8, 19, 20], '#8a5a4a'); R(c, 9, 2, 6, 7, '#7a4a3a');
    for (let y = 10; y < 20; y += 3) R(c, 6, y, 12, 0.8, '#6a3e30');
    R(c, 9.5, 14, 5, 6, o.working ? '#ff8a2a' : DARK);
    if (o.working) R(c, 10.5, 16, 3, 4, GLOW);
  },
  smithy(c, o) {
    shadow(c, 10);
    R(c, 3, 11, 18, 9, STONE); P(c, [2, 12, 12, 5, 22, 12], '#4a4f58'); R(c, 16, 4, 3, 6, STONE2);
    // anvil
    P(c, [6, 15, 15, 15, 13, 17, 11.5, 17, 12, 19, 9, 19, 9.5, 17, 8, 17], '#2e3238');
    if (o.working && Math.sin((o.t ?? 0) / 120) > 0.7) for (const [x, y] of [[15, 13], [16.5, 12], [14, 12]]) R(c, x, y, 1, 1, GLOW);
  },
  palisade(c) {
    shadow(c, 11);
    for (let x = 1.5; x < 23; x += 3.6) { P(c, [x, 21, x, 7, x + 1.6, 3.5, x + 3.2, 7, x + 3.2, 21], WOOD); R(c, x + 0.4, 8, 0.6, 12, WOOD2); }
    R(c, 1, 11, 22, 1.4, WOOD2); R(c, 1, 17, 22, 1.4, WOOD2);
  },
  watchtower(c, o) {
    shadow(c, 7);
    R(c, 7, 9, 1.6, 12, WOOD2); R(c, 15.4, 9, 1.6, 12, WOOD2);
    c.strokeStyle = WOOD; c.lineWidth = 1; c.beginPath(); c.moveTo(8, 20); c.lineTo(16, 12); c.moveTo(16, 20); c.lineTo(8, 12); c.stroke();
    R(c, 5, 6, 14, 4, WOOD); for (let x = 5.5; x < 19; x += 3) R(c, x, 4, 1.5, 2.5, WOOD);
    P(c, [4, 5, 12, 0, 20, 5], ROOF2);
    if (o.working) { R(c, 9, 3.5, 1.2, 2, '#2a9a6a'); R(c, 13.5, 3.5, 1.2, 2, '#2a9a6a'); }
  },
  barracks(c, o) {
    shadow(c, 11);
    R(c, 2, 10, 20, 10, STONE); for (let y = 12; y < 20; y += 3) R(c, 2, y, 20, 0.7, STONE2);
    P(c, [1, 11, 12, 5, 23, 11], '#4a4f58');
    R(c, 9.5, 14, 5, 6, WOOD2); win(c, 4, 13, o.night); win(c, 17.5, 13, o.night);
    // crossed spears and a shield over the door
    c.strokeStyle = '#d8dce2'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(7, 3); c.lineTo(17, 12); c.moveTo(17, 3); c.lineTo(7, 12); c.stroke();
    c.beginPath(); c.arc(12, 8.5, 2.6, 0, Math.PI * 2); c.fillStyle = '#3a6ac8'; c.fill();
  },
};

// draw building `type` into a size × size box at (x, y)
export function drawBuilding(c, type, x, y, size, opts = {}) {
  const f = DRAW[type];
  c.save(); c.translate(x, y); c.scale(size / 24, size / 24);
  if (opts.on === false) c.globalAlpha = 0.55;
  if (f) f(c, opts); else O(c, 12, 12, 8, '#999');
  c.restore();
}

// small images for the panels, drawn once with the same code
const cache = new Map();
export function iconURL(type, season = 1) {
  const k = `${type}:${season}`;
  if (cache.has(k)) return cache.get(k);
  const cv = document.createElement('canvas'); cv.width = 48; cv.height = 48;
  drawBuilding(cv.getContext('2d'), type, 0, 0, 48, { season, on: true });
  const url = cv.toDataURL('image/png');
  cache.set(k, url);
  return url;
}
