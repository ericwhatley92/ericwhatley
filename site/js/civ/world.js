// world.js: the deterministic building blocks for /civilization. Every visitor must compute exactly
// the same world, so this file uses only arithmetic that every JavaScript engine rounds the same
// way: + - * /, Math.floor, Math.sqrt, Math.min/max, Math.imul. No Math.sin, exp, pow or random.

// a small seeded generator whose whole state is one number, so it can be saved in a checkpoint
export function next(s) {
  s.r = (s.r + 0x6d2b79f5) >>> 0;
  let t = s.r;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = (s, arr) => arr[Math.floor(next(s) * arr.length)];
export const chance = (s, p) => next(s) < p;

// integer hash of grid coordinates, for terrain
function h2(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y, seed, scale) {
  const fx = x / scale, fy = y / scale, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = smooth(fx - x0), ty = smooth(fy - y0);
  const a = h2(x0, y0, seed), b = h2(x0 + 1, y0, seed), c = h2(x0, y0 + 1, seed), d = h2(x0 + 1, y0 + 1, seed);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

export const W = 34, H = 22;
export const TERRAIN = { water: 0, plains: 1, forest: 2, hills: 3 };
export function makeMap(seed) {
  const t = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2);
    const edge = Math.sqrt(dx * dx + dy * dy);
    const e = noise(x, y, seed, 7) * 0.7 + noise(x, y, seed + 9, 3) * 0.3 - edge * 0.38 + 0.16;
    const m = noise(x, y, seed + 17, 6);
    t.push(e < 0.3 ? 0 : e > 0.62 ? 3 : m > 0.56 ? 2 : 1);
  }
  return t;
}
export const tile = (map, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : map[y * W + x]);
export function regionOf(x, y) {
  const dx = x - W / 2, dy = y - H / 2;
  return Math.abs(dx) * 0.65 > Math.abs(dy) ? (dx < 0 ? 'west' : 'east') : (dy < 0 ? 'north' : 'south');
}
// what a village's surroundings are good for: plains feed farms, forest gives wood, hills give stone
export function surroundings(map, x, y) {
  const n = [0, 0, 0, 0];
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j <= 10) n[tile(map, x + i, y + j)]++;
  return { farm: 0.45 + n[1] / 40, wood: 0.35 + n[2] / 14, stone: 0.35 + n[3] / 10, water: n[0] };
}

// ── names
const ON = ['Ash', 'Bram', 'Wil', 'Hollow', 'Thorn', 'Elder', 'Marsh', 'Stone', 'Fern', 'Oak', 'Rook', 'Sorrel', 'Kestrel', 'Bright', 'Cold', 'Wren', 'Mill', 'Heath', 'Briar', 'Dun'];
const OFF = ['ford', 'mere', 'wick', 'stead', 'holm', 'by', 'ton', 'well', 'brook', 'fell', 'gate', 'moor', 'haven', 'ridge'];
const F1 = ['Ma', 'Ri', 'Ta', 'Eli', 'Bo', 'Ka', 'Ne', 'Lu', 'Ol', 'Ise', 'Ar', 'Pe', 'Sa', 'Wy', 'Do', 'Fen', 'Gre', 'Ha', 'Io', 'Jo'];
const F2 = ['ra', 'n', 'ssa', 'm', 'lin', 'ta', 'ric', 'ne', 'via', 'des', 'na', 'ro', 'th', 'wen', 'lo', 'mer', 'a', 'ly'];
const SUR = ['Ashby', 'Miller', 'Cooper', 'Thatcher', 'Fletcher', 'Hale', 'Rowe', 'Penn', 'Lark', 'Marsh', 'Wynn', 'Brook', 'Stone', 'Fallow', 'Reed', 'Quill', 'Tanner', 'Holt', 'Vale', 'Crane', 'Dale', 'Frost'];
export const placeName = (s) => pick(s, ON) + pick(s, OFF);
export const firstName = (s) => pick(s, F1) + pick(s, F2);
export const surname = (s) => pick(s, SUR);
