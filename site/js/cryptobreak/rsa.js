// rsa.js: textbook RSA with BigInt, small enough to break in a browser. Real RSA uses 2048+ bit
// keys and padding; this is the bare math, so you can watch it fall.

export const modpow = (b, e, m) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; };
export const gcd = (a, b) => { a = a < 0n ? -a : a; while (b) [a, b] = [b, a % b]; return a; };
export function modinv(a, m) { let [r0, r1, s0, s1] = [a % m, m, 1n, 0n]; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; } return ((s0 % m) + m) % m; }

function randBits(bits) {
  const bytes = crypto.getRandomValues(new Uint8Array(Math.ceil(bits / 8)));
  let x = 0n; for (const b of bytes) x = (x << 8n) | BigInt(b);
  x &= (1n << BigInt(bits)) - 1n;
  return x | (1n << BigInt(bits - 1)) | 1n;    // top bit set (full size), odd
}
const SMALL = [3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
export function isPrime(n) {
  if (n < 2n) return false;
  for (const p of SMALL) { if (n === p) return true; if (n % p === 0n) return false; }
  let d = n - 1n, s = 0; while (!(d & 1n)) { d >>= 1n; s++; }
  for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {   // deterministic below 2^64, overwhelmingly likely above
    if (a >= n) continue;
    let x = modpow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    let comp = true;
    for (let r = 1; r < s; r++) { x = (x * x) % n; if (x === n - 1n) { comp = false; break; } }
    if (comp) return false;
  }
  return true;
}
export function randPrime(bits) { for (;;) { const c = randBits(bits); if (isPrime(c)) return c; } }

export function keygen(bits) {
  const e = 65537n;
  for (;;) {
    const p = randPrime(Math.ceil(bits / 2)), q = randPrime(Math.floor(bits / 2));
    if (p === q) continue;
    const n = p * q, phi = (p - 1n) * (q - 1n);
    if (gcd(e, phi) !== 1n) continue;
    return { n, e, d: modinv(e, phi), p, q, bits: n.toString(2).length };
  }
}
// encrypt text a few bytes at a time, each block smaller than n
export function blockBytes(n) { return Math.max(1, Math.floor((n.toString(2).length - 1) / 8)); }
export function encryptText(text, { n, e }) {
  const bytes = new TextEncoder().encode(text), k = blockBytes(n), out = [];
  for (let i = 0; i < bytes.length; i += k) { let m = 0n; for (const b of bytes.slice(i, i + k)) m = (m << 8n) | BigInt(b); out.push({ c: modpow(m, e, n), len: Math.min(k, bytes.length - i) }); }
  return out;
}
export function decryptText(blocks, { n, d }) {
  const bytes = [];
  for (const { c, len } of blocks) { let m = modpow(c, d, n); const chunk = []; for (let i = 0; i < len; i++) { chunk.unshift(Number(m & 255n)); m >>= 8n; } bytes.push(...chunk); }
  return new TextDecoder().decode(new Uint8Array(bytes));
}
// with the factors, anyone can rebuild the private key
export const privateFromFactors = (n, e, p) => { const q = n / p; return modinv(e, (p - 1n) * (q - 1n)); };

// ── the honest extrapolation. The best known classical attack on real RSA is the general number
// field sieve; its cost grows like L(n) = exp(1.923 · (ln n)^(1/3) · (ln ln n)^(2/3)). RSA-768 was
// factored in 2009 with about 2,000 core-years of work, which anchors the scale.
export function gnfsCoreYears(bits) {
  const L = (b) => { const ln = b * Math.LN2; return 1.923 * Math.cbrt(ln) * Math.pow(Math.log(ln), 2 / 3); };
  return 2000 * Math.exp(L(bits) - L(768));
}
