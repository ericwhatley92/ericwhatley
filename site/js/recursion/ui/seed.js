// seed.js: seeded randomness for the artwork (the map's coastlines, plots, planets). Never touches the
// simulation's own random numbers (engine/rng.js), so looking at the map can't change the game.

// mulberry32: a small fast generator; the same seed gives the same sequence
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// FNV-1a over the parts: a stable 32-bit number for "this seed, this thing"
export function hash(...parts) {
  let h = 0x811c9dc5;
  for (const ch of parts.join('|')) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  return h >>> 0;
}
// smooth value noise in 2D, a few octaves; returns 0..1
export function noise2(seed) {
  const r = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const sm = (t) => t * t * (3 - 2 * t);
  const one = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
    const a = r(xi, yi), b = r(xi + 1, yi), c = r(xi, yi + 1), d = r(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  return (x, y, oct = 4) => { let v = 0, amp = 0.5, f = 1, tot = 0; for (let i = 0; i < oct; i++) { v += amp * one(x * f, y * f); tot += amp; amp *= 0.5; f *= 2; } return v / tot; };
}
// a seed as people read and type it: 7F3A-91C2
export const seedCode = (seed) => { const h = (seed >>> 0).toString(16).toUpperCase().padStart(8, '0'); return `${h.slice(0, 4)}-${h.slice(4)}`; };
// what a player typed: a seed code is read as one; any other text is hashed to 32 bits; blank is null (random)
export function parseSeed(txt) {
  const t = String(txt ?? '').trim();
  if (!t) return null;
  const m = /^([0-9a-f]{4})-?([0-9a-f]{4})$/i.exec(t);
  return m ? parseInt(m[1] + m[2], 16) >>> 0 : hash(t);
}
