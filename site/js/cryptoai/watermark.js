// watermark.js: challenge 2. A toy version of statistical text watermarking. A keyed hash splits
// every (previous word, word) pair into "green" or "red". The watermarking writer prefers green
// words when it has a choice; ordinary writing lands on green about half the time. A detector with
// the key counts greens and computes a z-score. Without the key, it's just text.

const SLOTS = [
  ['The', 'This', 'Our'], ['new', 'latest', 'updated', 'revised'], ['policy', 'process', 'procedure', 'approach'], ['helps', 'allows', 'encourages', 'enables'],
  ['teams', 'groups', 'staff', 'people'], ['to', 'to'], ['respond', 'react', 'reply', 'answer'], ['faster', 'sooner', 'more quickly', 'promptly'],
  ['when', 'whenever', 'as soon as', 'once'], ['customers', 'clients', 'users', 'buyers'], ['report', 'raise', 'flag', 'mention'], ['problems', 'issues', 'faults', 'concerns'],
  ['and', 'and'], ['it', 'it'], ['also', 'additionally', 'further', 'likewise'], ['reduces', 'lowers', 'cuts', 'decreases'], ['the', 'the'], ['number', 'count', 'volume', 'amount'],
  ['of', 'of'], ['repeated', 'duplicate', 'redundant', 'recurring'], ['tickets', 'requests', 'cases', 'messages'], ['each', 'every', 'per', 'a'], ['week', 'month', 'quarter', 'day'],
  ['Most', 'Many', 'Several', 'Some'], ['people', 'employees', 'colleagues', 'workers'], ['found', 'felt', 'thought', 'said'], ['it', 'it'], ['simple', 'easy', 'clear', 'straightforward'],
  ['to', 'to'], ['follow', 'use', 'adopt', 'learn'], ['and', 'and'], ['the', 'the'], ['results', 'outcomes', 'effects', 'benefits'], ['were', 'have been', 'seemed', 'looked'],
  ['good', 'positive', 'strong', 'encouraging'], ['overall', 'generally', 'broadly', 'mostly'],
];

// FNV-1a, then a final mix so every output bit depends on every input character
function h(key, a, b) {
  let x = 2166136261;
  for (const c of `${key}|${a.toLowerCase()}|${b.toLowerCase()}`) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); }
  x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b); x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b); x ^= x >>> 16;
  return x >>> 0;
}
export const green = (key, prev, word) => ((h(key, prev, word) >>> 11) & 1) === 1;

// write a passage: watermarked writers pick a green option with probability `bias` whenever one exists
const ALL = [...SLOTS, ...SLOTS];   // two paragraphs: more words, a clearer signal
export function write(rand, { key, bias = 0 }) {
  const words = [];
  for (const opts of ALL) {
    const prev = words.at(-1) ?? '';
    const greens = opts.filter((w) => green(key, prev, w));
    words.push(bias && greens.length && rand() < bias ? greens[Math.floor(rand() * greens.length)] : opts[Math.floor(rand() * opts.length)]);
  }
  return words;
}
// paraphrase: swap a share of the words for other options in the same slot
export function paraphrase(rand, words, share) {
  return words.map((w, i) => (rand() < share ? ALL[i][Math.floor(rand() * ALL[i].length)] : w));
}
// the detector: count green pairs, compare with the 50% expected by chance
export function detect(key, words) {
  let g = 0, n = 0;
  const marks = words.map((w, i) => { const prev = words[i - 1] ?? ''; const isG = green(key, prev, w); n++; if (isG) g++; return isG; });
  const z = (g - n / 2) / Math.sqrt(n / 4);
  return { g, n, z, marks };
}
// sentence breaks before the words that start a sentence
export const render = (words) => words.map((w, i) => (i > 0 && /^(The|This|Our|Most|Many|Several|Some)$/.test(w) ? `. ${w}` : (i ? ` ${w}` : w))).join('') + '.';
export const isBreak = (w, i) => i > 0 && /^(The|This|Our|Most|Many|Several|Some)$/.test(w);
