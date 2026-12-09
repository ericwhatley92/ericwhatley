// rng.js: the only source of randomness in the simulation. Its whole state is one integer kept in the
// game state ({ r }), so a saved game replays exactly (mulberry32).
export function rand(s) {
  s.r = (s.r + 0x6d2b79f5) >>> 0;
  let t = s.r;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length)];
