// fedlearn.js: challenge 4. Federated learning on 6x6 pictures. Each device computes a gradient on
// its own picture and sends only that. For a linear model with one example, the gradient is the
// picture times a number, so the server can read it straight back. Secure aggregation fixes that:
// each pair of devices agrees on a random mask that one adds and the other subtracts. Every single
// upload looks like noise, but the masks cancel in the sum, so the average is still exact.
export const N = 36;

export const SHAPES = {
  smile: '..........#..#..........#....#..####.',
  cross: '#....#.#..#...##.....##...#..#.#....#',
  house: '...##...#..#.#....######.#....#.####.',
  tree: '..##....####..######...##.....##..###',
};
export const toPx = (str) => Array.from({ length: N }, (_, i) => (str[i] === '#' ? 1 : 0));   // first 36 characters

// a seeded generator for the masks, standing in for a key two devices agreed on
function prng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// one round: every device's gradient for squared loss on (picture, label = 1)
export function round(devices, w, { secureAgg = false, noise = 0, seed = 7 } = {}) {
  const grads = devices.map((x) => { const pred = x.reduce((a, xi, i) => a + xi * w[i], 0); const err = pred - 1; return x.map((xi) => err * xi); });
  let uploads = grads.map((g) => [...g]);
  if (secureAgg) {
    for (let i = 0; i < devices.length; i++) for (let j = i + 1; j < devices.length; j++) {
      const r = prng(seed * 131 + i * 17 + j);
      for (let k = 0; k < N; k++) { const m = (r() - 0.5) * 20; uploads[i][k] += m; uploads[j][k] -= m; }
    }
  }
  if (noise) { const r = prng(seed + 999); uploads = uploads.map((u) => u.map((x) => x + (r() - 0.5) * 2 * noise)); }
  const sum = Array.from({ length: N }, (_, k) => uploads.reduce((a, u) => a + u[k], 0));
  const trueSum = Array.from({ length: N }, (_, k) => grads.reduce((a, g) => a + g[k], 0));
  return { grads, uploads, sum, trueSum };
}
// the server's attack: rescale one upload into a picture
export function reconstruct(u) {
  const lo = Math.min(...u), hi = Math.max(...u), span = hi - lo || 1;
  const img = u.map((x) => (x - lo) / span);
  // the gradient is (pred - 1) * picture, so the sign is unknown: assume the ink is the minority
  const mean = img.reduce((a, x) => a + x, 0) / N;
  return img.map((x) => (mean > 0.5 ? 1 - x : x));
}
export function similarity(a, b) {
  let s = 0; for (let i = 0; i < N; i++) s += (a[i] > 0.5 ? 1 : 0) === b[i] ? 1 : 0;
  return s / N;
}
