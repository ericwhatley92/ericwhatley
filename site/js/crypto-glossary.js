// crypto-glossary.js: the field guide for /crypto. t: term, d: plain-English definition, g: group.
export const GLOSSARY = {
  hash: { g: 'Hashing', t: 'Hash function', d: 'Turns any input into a fixed-size fingerprint. The same input always gives the same output, and you can’t work backwards from the fingerprint to the input.' },
  sha256: { g: 'Hashing', t: 'SHA-256', d: 'A widely used hash function with a 256-bit (64 hex character) output. Git, TLS certificates, software signing and Bitcoin all lean on it.' },
  avalanche: { g: 'Hashing', t: 'Avalanche effect', d: 'Change one bit of the input and about half the output bits flip, unpredictably. Similar inputs give unrelated hashes, so a hash leaks nothing about how close two inputs are.' },
  preimage: { g: 'Hashing', t: 'Preimage resistance', d: 'Given a hash, you can’t find an input that produces it, except by guessing. That’s what “you can’t work backwards” means formally.' },
  collision: { g: 'Hashing', t: 'Collision', d: 'Two different inputs with the same hash. They must exist (infinite inputs, finite outputs), but for a good hash nobody can find one. MD5 and SHA-1 are broken because people can.' },
  pwhash: { g: 'Hashing', t: 'Password hashing', d: 'Passwords need a deliberately slow, salted hash such as Argon2, scrypt or bcrypt. SHA-256 is fast, which is exactly wrong for passwords: attackers can try billions of guesses a second.' },

  signature: { g: 'Signatures', t: 'Digital signature', d: 'Proof that the holder of a private key approved these exact bytes. Anyone with the matching public key can check it. Change one byte and the check fails.' },
  keypair: { g: 'Signatures', t: 'Key pair', d: 'A private key you keep secret and a public key you share. The private key signs (or decrypts); the public key verifies (or encrypts).' },
  ecdsa: { g: 'Signatures', t: 'ECDSA (P-256)', d: 'A signature algorithm based on elliptic curves. Small keys, fast, and built into every browser. Each signature uses a fresh random number, so signing the same message twice gives two different, equally valid signatures.' },
  integrity: { g: 'Signatures', t: 'Integrity vs secrecy', d: 'A signature proves who approved a message and that it wasn’t changed. It does not hide the message. Hiding is encryption’s job.' },

  merkle: { g: 'Merkle trees', t: 'Merkle tree', d: 'A tree of hashes: each leaf is the hash of a record, and each parent is the hash of its two children. The single hash at the top fingerprints every record below it.' },
  root: { g: 'Merkle trees', t: 'Merkle root', d: 'The hash at the top of a Merkle tree. Publish it and you’ve committed to every record; change any record and the root changes.' },
  proof: { g: 'Merkle trees', t: 'Inclusion proof', d: 'The sibling hashes along the path from one record to the root. With them, anyone holding only the root can confirm that a record is in the set. For a million records that’s about 20 hashes.' },
  domainsep: { g: 'Merkle trees', t: 'Domain separation', d: 'Hashing leaves with a 0x00 prefix and inner nodes with 0x01, so a leaf can never be passed off as an inner node. Certificate Transparency logs do exactly this.' },

  cert: { g: 'Certificates', t: 'Certificate', d: 'A signed statement: “this public key belongs to this name, from this date to that date,” signed by a certificate authority.' },
  ca: { g: 'Certificates', t: 'Certificate authority (CA)', d: 'An organization trusted to check who owns a domain and sign certificates for it.' },
  rootstore: { g: 'Certificates', t: 'Trust store', d: 'The list of root CAs your browser or operating system trusts out of the box. Every valid chain has to end at one of them.' },
  intermediate: { g: 'Certificates', t: 'Intermediate CA', d: 'A CA certificate signed by a root, used for day-to-day signing so the root’s key can stay offline. Servers must send it along with their own certificate.' },
  chain: { g: 'Certificates', t: 'Chain of trust', d: 'Leaf signed by intermediate, intermediate signed by root, root in your trust store. Break any link and the browser refuses the connection.' },
  san: { g: 'Certificates', t: 'Subject Alternative Name (SAN)', d: 'The list of hostnames a certificate is valid for. If the address bar’s host isn’t on the list, it’s a name mismatch.' },
  revocation: { g: 'Certificates', t: 'Revocation', d: 'Cancelling a certificate before it expires, usually because its private key leaked. Browsers check revocation lists or OCSP, with mixed reliability, which is one reason certificates keep getting shorter.' },
  exception: { g: 'Certificates', t: 'Certificate exception', d: 'Clicking “proceed anyway” past a certificate warning. Browsers remember that choice for a while, and the address bar keeps saying “Not secure” even after the site is fixed, until the browser is fully restarted.' },

  aes: { g: 'Encryption', t: 'AES', d: 'The standard symmetric block cipher. It scrambles 16-byte blocks with a secret key. How you chain those blocks together (the mode) matters as much as AES itself.' },
  ecb: { g: 'Encryption', t: 'ECB mode', d: 'Encrypting each 16-byte block on its own with the same key. Identical plaintext blocks give identical ciphertext blocks, so patterns survive encryption. Never use it for real data.' },
  gcm: { g: 'Encryption', t: 'AES-GCM', d: 'A modern mode that encrypts with a keystream and adds an authentication tag, so tampering is detected. It needs a unique nonce for every message under the same key.' },
  nonce: { g: 'Encryption', t: 'Nonce', d: '“Number used once.” A value that makes each encryption under a key different. Reusing one with a stream mode like GCM or CTR is catastrophic.' },
  keystream: { g: 'Encryption', t: 'Keystream', d: 'The pseudorandom bytes a stream mode generates from the key and nonce. Ciphertext = plaintext XOR keystream. Same key and nonce means the same keystream.' },
  xor: { g: 'Encryption', t: 'XOR', d: 'Bitwise “exclusive or.” XOR-ing with the same value twice cancels out, which is why two ciphertexts made with the same keystream XOR to the XOR of their plaintexts.' },
  tag: { g: 'Encryption', t: 'Authentication tag', d: 'A short value GCM appends to the ciphertext. Decryption fails if the ciphertext was modified. Encryption without authentication lets attackers flip bits undetected.' },
};
