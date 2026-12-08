// whatif.js: the model behind the "what if" dial. Algorithms with their security levels (in bits:
// 128 means about 2^128 operations to break), the hypothetical capabilities that would erode them,
// and the everyday systems that depend on them. A system is only as strong as its weakest algorithm.

export const FAMILIES = {
  symmetric: 'Symmetric encryption', hash: 'Hash functions', factoring: 'Factoring-based', dlog: 'Discrete-log / elliptic curve', lattice: 'Lattice-based (post-quantum)', password: 'Human passwords',
};
export const ALGOS = {
  aes128: { name: 'AES-128', family: 'symmetric', bits: 128 },
  aes256: { name: 'AES-256', family: 'symmetric', bits: 256 },
  sha256: { name: 'SHA-256', family: 'hash', bits: 128, note: 'collision resistance' },
  rsa2048: { name: 'RSA-2048', family: 'factoring', bits: 112 },
  ecc: { name: 'Elliptic curves (P-256, X25519)', family: 'dlog', bits: 128 },
  secp: { name: 'secp256k1 (Bitcoin keys)', family: 'dlog', bits: 128 },
  dh: { name: 'Diffie-Hellman 2048', family: 'dlog', bits: 112 },
  mlkem: { name: 'ML-KEM-768 (post-quantum)', family: 'lattice', bits: 180 },
  mldsa: { name: 'ML-DSA-65 (post-quantum)', family: 'lattice', bits: 190 },
  slhdsa: { name: 'SLH-DSA (hash-based signatures)', family: 'hash', bits: 128 },
  // passwords are only ~40–65 bits on their own; a deliberately slow hash (bcrypt, Argon2) adds ~25–40
  pw: { name: 'Typical password, slow-hashed', family: 'password', bits: 80 },
  phrase: { name: 'Long passphrase, slow-hashed', family: 'password', bits: 112 },
};

export const CAPS = {
  bugs: { name: 'Finds implementation bugs at scale', d: 'AI reads code and binaries faster than people and finds the flaws: bad randomness, timing leaks, missed checks. The math is fine; the software around it isn’t.', real: 'Already happening in a small way: AI-assisted fuzzing and code review find real vulnerabilities today.' },
  passwords: { name: 'Guesses human passwords far better', d: 'Models trained on leaked passwords guess the ones people actually choose much sooner.', real: 'Already happening: machine-learned password guessers beat older rule lists.' },
  bitsOff: { name: 'Smarter cryptanalysis shaves bits off', d: 'New mathematical shortcuts make every algorithm somewhat easier to attack, the way past research shaved bits off older ciphers.', real: 'Speculative. Classical cryptanalysis improves slowly and in small steps; there’s no sign AI changes that yet.' },
  factoring: { name: 'Solves factoring and discrete logs', d: 'A breakthrough that makes the hard problems behind RSA and elliptic curves easy, the same thing a large quantum computer running Shor’s algorithm would do.', real: 'Speculative for AI. For quantum computers it’s the expected outcome once they’re big enough, which is why the post-quantum migration is under way.' },
  lattice: { name: 'Also breaks lattice problems', d: 'The same breakthrough also falls on the problems behind the new post-quantum algorithms.', real: 'Highly speculative. This is why some systems also deploy hash-based signatures, which rely only on hash functions.' },
};
export const PRESETS = {
  today: { name: 'What’s real today', caps: { bugs: false, passwords: false, bitsOff: 0, factoring: false, lattice: false } },
  analyst: { name: 'AI as a better analyst', caps: { bugs: true, passwords: true, bitsOff: 8, factoring: false, lattice: false } },
  breakthrough: { name: 'The big breakthrough', caps: { bugs: true, passwords: true, bitsOff: 8, factoring: true, lattice: false } },
  worst: { name: 'Worst case', caps: { bugs: true, passwords: true, bitsOff: 24, factoring: true, lattice: true } },
};

export function strength(id, c) {
  const a = ALGOS[id];
  if (c.factoring && (a.family === 'factoring' || a.family === 'dlog')) return 0;
  if (c.lattice && a.family === 'lattice') return 0;
  let b = a.bits - c.bitsOff;
  if (c.passwords && a.family === 'password') b -= 18;
  return Math.max(0, b);
}
// 112+ bits: safe for decades; 80-111: a nation-state might; under 80: feasible; under 56: anyone with a cloud account
export function verdict(bits) {
  if (bits >= 112) return { level: 'safe', label: 'safe' };
  if (bits >= 80) return { level: 'weak', label: 'weakened: big budgets only' };
  if (bits >= 56) return { level: 'broken', label: 'broken by well-funded attackers' };
  return { level: 'broken', label: bits === 0 ? 'broken outright' : 'broken by almost anyone' };
}

// everyday systems, what they use today, and what they use once migrated to post-quantum
export const SYSTEMS = [
  { name: 'Websites (HTTPS)', icon: '🌐', today: ['ecc', 'rsa2048', 'aes128'], migrated: ['mlkem', 'mldsa', 'aes256'], bugs: false,
    fall: 'Anyone on the network path can read and change traffic, or impersonate any site with a forged certificate.' },
  { name: 'Software updates', icon: '📦', today: ['rsa2048', 'ecc', 'sha256'], migrated: ['mldsa', 'slhdsa', 'sha256'], dual: ['mldsa', 'slhdsa'], bugs: false,
    fall: 'Forged update signatures: malware delivered as an official update to millions of devices at once.' },
  { name: 'Messaging apps', icon: '💬', today: ['ecc', 'aes256'], migrated: ['mlkem', 'ecc', 'aes256'], hybrid: true, bugs: false,
    fall: 'Recorded conversations can be decrypted, and future ones intercepted.' },
  { name: 'VPNs and remote access', icon: '🛡️', today: ['dh', 'ecc', 'aes256'], migrated: ['mlkem', 'aes256'], bugs: true,
    fall: 'Corporate tunnels become readable; anyone who recorded the traffic can open it.' },
  { name: 'SSH server logins', icon: '>_', today: ['ecc', 'aes256'], migrated: ['mlkem', 'ecc', 'aes256'], hybrid: true, bugs: false,
    fall: 'Attackers impersonate servers or users and take over infrastructure.' },
  { name: 'Card payments', icon: '💳', today: ['rsa2048', 'aes128'], migrated: ['mldsa', 'aes256'], bugs: true,
    fall: 'Card authentication can be forged; terminals and back ends need replacing, slowly.' },
  { name: 'Bitcoin and crypto wallets', icon: '₿', today: ['secp', 'sha256'], migrated: ['secp', 'sha256'], bugs: false, stuck: true,
    fall: 'Any wallet whose public key has been seen can be emptied. Changing the algorithm needs every participant to agree.' },
  { name: 'Disk encryption', icon: '💽', today: ['aes256', 'phrase'], migrated: ['aes256', 'phrase'], bugs: false,
    fall: 'The cipher holds; the password protecting the key is what goes.' },
  { name: 'Password databases', icon: '🔑', today: ['pw'], migrated: ['phrase'], bugs: true,
    fall: 'Leaked password hashes crack quickly, and people reuse passwords everywhere.' },
  { name: 'Encrypted email archives', icon: '📨', today: ['rsa2048', 'aes128'], migrated: ['mlkem', 'aes256'], past: true, bugs: false,
    fall: 'Every message ever sent under the old keys can be decrypted. Migrating now doesn’t protect what was already sent.' },
];
export function systemStatus(sys, caps, migrated) {
  const algos = migrated && !sys.stuck ? sys.migrated : sys.today;
  let worst = Infinity, weakest = null;
  for (const id of algos) {
    let b = strength(id, caps);
    // dual-signed: a forgery needs both signatures, so the stronger one decides
    if (migrated && sys.dual?.includes(id)) b = Math.max(...sys.dual.map((x) => strength(x, caps)));
    // hybrid designs combine a classical and a post-quantum exchange: both must fall
    if (migrated && sys.hybrid && ALGOS[id].family === 'dlog') b = Math.max(b, strength('mlkem', caps));
    if (b < worst) { worst = b; weakest = id; }
  }
  if (caps.bugs && sys.bugs) worst = Math.min(worst, 70);   // legacy implementations, lots of attack surface
  const v = verdict(worst);
  return { ...v, bits: worst, weakest, algos, pastExposed: sys.past && migrated && (caps.factoring || caps.bitsOff > 30) };
}
