// world.js: seeded valley generation. A river, grassland, forests, rocky hills with iron veins,
// and clay on the riverbanks. The same seed always makes the same valley.
import { noise, hash2 } from './rng.js';

export const W = 64, H = 40;
// the land each age can build on (Age I is the original 34 x 22 valley, in the middle)
export const LAND = [{ x: 15, y: 9, w: 34, h: 22 }, { x: 7, y: 4, w: 50, h: 32 }, { x: 0, y: 0, w: W, h: H }];
export const landFor = (age) => LAND[Math.min(age, LAND.length) - 1];
export const inLand = (land, x, y) => x >= land.x && y >= land.y && x < land.x + land.w && y < land.y + land.h;
export const T = { water: 0, grass: 1, forest: 2, rock: 3, clay: 4, ore: 5 };
export const TNAME = ['water', 'grass', 'forest', 'rock', 'clay', 'ore'];
export const idx = (x, y) => y * W + x;
export const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

export function generate(seed) {
  const t = new Array(W * H).fill(T.grass);
  // a river: wanders from the top edge to the bottom
  let rx = Math.floor(W * (0.25 + hash2(1, 1, seed) * 0.5));
  for (let y = 0; y < H; y++) {
    rx += Math.round((noise(0, y, seed + 3, 4) - 0.5) * 2.2);
    rx = Math.max(2, Math.min(W - 3, rx));
    t[idx(rx, y)] = T.water;
    if (noise(rx, y, seed + 5, 3) > 0.55) t[idx(rx + 1, y)] = T.water;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (t[i] === T.water) continue;
    const hill = noise(x, y, seed + 11, 6) * 0.75 + noise(x, y, seed + 13, 2.5) * 0.25;
    const wet = noise(x, y, seed + 17, 5);
    if (hill > 0.66) t[i] = hash2(x, y, seed + 19) > 0.86 ? T.ore : T.rock;
    else if (wet > 0.56) t[i] = T.forest;
  }
  // clay where the river touches land
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y);
    if (t[i] !== T.grass) continue;
    const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inMap(x + dx, y + dy) && t[idx(x + dx, y + dy)] === T.water);
    if (nearWater && hash2(x, y, seed + 23) > 0.55) t[i] = T.clay;
  }
  // Age I needs rock and an iron vein inside its land
  const L = LAND[0], inL = (i) => inLand(L, i % W, Math.floor(i / W));
  if (!t.some((v, i) => inL(i) && (v === T.rock || v === T.ore))) {
    const cx = L.x + 4, cy = L.y + L.h - 5;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (t[idx(cx + i, cy + j)] !== T.water) t[idx(cx + i, cy + j)] = T.rock;
  }
  if (!t.some((v, i) => inL(i) && v === T.ore)) { const r = t.findIndex((v, i) => inL(i) && v === T.rock); if (r >= 0) t[r] = T.ore; }
  const forest = t.map((v) => (v === T.forest ? 1 : 0));
  return { w: W, h: H, t, forest, start: startSite(t, seed) };
}

// a good start: grass with forest, rock and water all within reach
function startSite(t, seed) {
  let best = null, bestScore = -1;
  const L = LAND[0];
  for (let y = L.y + 3; y < L.y + L.h - 3; y++) for (let x = L.x + 3; x < L.x + L.w - 3; x++) {
    if (t[idx(x, y)] !== T.grass) continue;
    let f = 0, r = 0, w = 0, g = 0;
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      if (!inMap(x + i, y + j)) continue;
      const v = t[idx(x + i, y + j)], d = Math.abs(i) + Math.abs(j);
      if (v === T.forest && d <= 5) f++;
      if ((v === T.rock || v === T.ore) && d <= 6) r++;
      if (v === T.water && d <= 6) w++;
      if (v === T.grass && d <= 4) g++;
    }
    const score = Math.min(f, 10) + Math.min(r, 5) * 2 + Math.min(w, 3) * 3 + Math.min(g, 20) * 0.5 + hash2(x, y, seed) * 0.5;
    if (score > bestScore) { bestScore = score; best = { x, y }; }
  }
  return best ?? { x: L.x + (L.w >> 1), y: L.y + (L.h >> 1) };
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
