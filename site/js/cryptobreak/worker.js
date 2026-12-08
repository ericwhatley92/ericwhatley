// worker.js: factors an RSA modulus with Pollard's rho (Brent's variant), off the main thread.
// Rho finds a factor p in about sqrt(p) steps, so each extra 4 bits of key roughly doubles the time.
// The page kills this worker when it takes too long.
const gcd = (a, b) => { a = a < 0n ? -a : a; while (b) [a, b] = [b, a % b]; return a; };

function rho(n) {
  if (n % 2n === 0n) return 2n;
  for (let c = 1n; ; c++) {
    let y = 2n, r = 1, q = 1n, g = 1n, x = 2n, ys = 2n, steps = 0;
    const f = (v) => (v * v + c) % n;
    while (g === 1n) {
      x = y;
      for (let i = 0; i < r; i++) y = f(y);
      let k = 0;
      while (k < r && g === 1n) {
        ys = y;
        const m = Math.min(128, r - k);
        for (let i = 0; i < m; i++) { y = f(y); q = (q * (x > y ? x - y : y - x)) % n; }
        g = gcd(q, n); k += m; steps += m;
      }
      r *= 2;
    }
    if (g === n) { do { ys = f(ys); g = gcd(x > ys ? x - ys : ys - x, n); } while (g === 1n); }
    if (g !== n) return g;
  }
}

onmessage = ({ data }) => {
  const n = BigInt(data.n), t0 = performance.now();
  const p = rho(n);
  postMessage({ id: data.id, p: p.toString(), ms: performance.now() - t0 });
};
