// paillier.js: challenge 3. The Paillier cryptosystem with BigInt. It's additively homomorphic:
// multiplying two ciphertexts adds the plaintexts, and raising a ciphertext to a power multiplies
// the plaintext by that number. That's enough for a linear model to run on encrypted inputs.
// The primes are fixed Mersenne primes so the numbers stay printable; real keys are 2048+ bits.

const P = 2147483647n, Q = 2305843009213693951n;          // 2^31-1 and 2^61-1, both prime
const modpow = (b, e, m) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; };
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
const modinv = (a, m) => { let [r0, r1, s0, s1] = [a % m, m, 1n, 0n]; while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; } return ((s0 % m) + m) % m; };

export function keygen() {
  const n = P * Q, n2 = n * n, lambda = ((P - 1n) * (Q - 1n)) / gcd(P - 1n, Q - 1n);
  return { pub: { n, n2 }, priv: { lambda, mu: modinv(lambda, n) } };
}
function randBelow(n) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let r = 0n; for (const b of bytes) r = (r << 8n) | BigInt(b);
  r = r % (n - 2n) + 1n;
  return gcd(r, n) === 1n ? r : randBelow(n);
}
// negative numbers wrap around n, the usual trick for signed values
const toZn = (m, n) => ((BigInt(m) % n) + n) % n;
const fromZn = (x, n) => (x > n / 2n ? x - n : x);

export function encrypt(pub, m) {
  const { n, n2 } = pub, r = randBelow(n);
  return ((1n + toZn(m, n) * n) % n2) * modpow(r, n, n2) % n2;   // g = n + 1
}
export function decrypt(pub, priv, c) {
  const { n, n2 } = pub, u = modpow(c, priv.lambda, n2);
  return fromZn((((u - 1n) / n) * priv.mu) % n, n);
}
// what the server can do without the key
export const addEnc = (pub, a, b) => (a * b) % pub.n2;
export const mulPlain = (pub, c, k) => modpow(c, toZn(k, pub.n), pub.n2);
