// models.js: challenge 1. A model registry with five downloads. Hashes and signatures are real
// (SHA-256 and ECDSA P-256 through WebCrypto); the "weights" are a few kilobytes of made-up bytes.
import { enc, toHex, sha256hex } from '../lab/kit.js';

const weights = (label) => { const out = new Uint8Array(4096); let h = 2166136261; for (let i = 0; i < out.length; i++) { h ^= label.charCodeAt(i % label.length) + i; h = Math.imul(h, 16777619); out[i] = h & 255; } return out; };
const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

export const POLICY = { publisher: 'Example AI Lab', minVersion: '2.0' };

export async function buildRegistry() {
  const lab = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
  const mirror = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
  const labPub = toHex(await crypto.subtle.exportKey('raw', lab.publicKey)).slice(0, 24);
  const mirrorPub = toHex(await crypto.subtle.exportKey('raw', mirror.publicKey)).slice(0, 24);
  const sign = async (key, manifest) => b64(await crypto.subtle.sign(SIG, key.privateKey, enc.encode(JSON.stringify(manifest))));
  const make = async (id, opts) => {
    const w = weights(opts.wLabel ?? `${opts.name}-${opts.version}`);
    const manifest = { name: opts.name, version: opts.version, publisher: POLICY.publisher, sha256: await sha256hex(w) };
    if (opts.tamper) w[1234] ^= 0x5a; // a backdoor inserted after signing
    return { id, title: opts.title, from: opts.from, weights: w, manifest, signature: opts.signer === 'none' ? null : await sign(opts.signer === 'mirror' ? mirror : lab, manifest), keyHint: opts.signer === 'mirror' ? mirrorPub : labPub, answer: opts.answer, why: opts.why };
  };
  const items = [
    await make('a', { title: 'helpdesk-classifier 2.3', from: 'models.example-ai-lab.com', name: 'helpdesk-classifier', version: '2.3', signer: 'lab', answer: 'load',
      why: 'The hash matches, the signature verifies with the lab’s key, and the version meets the policy. This is the one.' }),
    await make('b', { title: 'helpdesk-classifier 2.3', from: 'fast-mirror.example.net', name: 'helpdesk-classifier', version: '2.3', signer: 'lab', tamper: true, answer: 'reject',
      why: 'The manifest and signature are genuine, copied from the lab, but the weights were changed afterwards. The hash of what you downloaded doesn’t match the hash that was signed.' }),
    await make('c', { title: 'helpdesk-classifier 2.4', from: 'community-models.example.org', name: 'helpdesk-classifier', version: '2.4', signer: 'mirror', wLabel: 'evil-2.4', answer: 'reject',
      why: 'Hash and signature are consistent, but the signature was made with someone else’s key. A valid signature from an unknown signer proves only that the unknown signer signed it.' }),
    await make('d', { title: 'helpdesk-classifier 1.2', from: 'models.example-ai-lab.com', name: 'helpdesk-classifier', version: '1.2', signer: 'lab', answer: 'reject',
      why: 'Genuinely signed by the lab, and untouched, but it’s version 1.2, which the policy forbids. Attackers replay old signed releases with known flaws: a rollback attack.' }),
    await make('e', { title: 'helpdesk-classifier 2.3 (README hash)', from: 'paste.example.com', name: 'helpdesk-classifier', version: '2.3', signer: 'none', wLabel: 'paste-2.3', answer: 'reject',
      why: 'No signature at all. The hash in the README matches, but it came from the same untrusted place as the file. Anyone who can change the file can change the README.' }),
  ];
  return { items, labKey: lab.publicKey, labPub, mirrorPub };
}

export async function checkHash(item) {
  const actual = await sha256hex(item.weights);
  return { actual, expected: item.manifest.sha256, ok: actual === item.manifest.sha256 };
}
export async function checkSignature(item, labKey) {
  if (!item.signature) return { ok: false, why: 'unsigned' };
  const sig = Uint8Array.from(atob(item.signature), (c) => c.charCodeAt(0));
  const ok = await crypto.subtle.verify(SIG, labKey, sig, enc.encode(JSON.stringify(item.manifest)));
  return { ok, why: ok ? 'valid, from the lab’s key' : 'doesn’t verify with the lab’s key' };
}
export function versionOk(v) {
  const [a, b] = v.split('.').map(Number), [ma, mb] = POLICY.minVersion.split('.').map(Number);
  return a > ma || (a === ma && b >= mb);
}
