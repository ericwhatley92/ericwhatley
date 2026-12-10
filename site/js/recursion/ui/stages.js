// stages.js: the interface grows up. UI only; nothing here is saved in the game state.
// The era is one number for how far the story has got: (age − 1) + the age's goal progress, 0 … 7, eased so
// it never jumps. Every visual feature (tape on the cards, a blueprint backdrop, HUD brackets…) has a window
// on the era: it fades in, holds, and fades out as the next feature takes over. Its weight is published as a
// CSS variable (--f-tape: 0 … 1) and, while above zero, a body class (f-tape); recursion-eras.css draws it
// at that weight. A few things can't blend (a typeface); those go by stage, three per age, 1a … 7c.
// See docs/RECURSION-LOOK-PLAN.md.

// [id, in, full, fade, out] in era units. Overlaps are deliberate: that's how one thing replaces another.
export const FEATURES = [
  // Age I: Grandma's spare room → a hobby rig → the first data center
  ['paper', -1, 0, 0.3, 0.55],     // card stock: warm paper with grain, a desk lamp's glow behind
  ['tape', -1, 0, 0.25, 0.45],     // masking tape holding the cards up
  ['note', -1, 0, 0.35, 0.55],     // Grandma's sticky note on the lab card
  ['soft', -1, 0, 0.45, 0.8],      // round, deep-shadowed homemade cards
  ['peg', 0.2, 0.4, 0.6, 0.8],     // a pegboard wall behind the hobby rig
  ['ties', 0.3, 0.45, 0.65, 0.8],  // zip ties replace the tape
  ['mono', 0.35, 0.65, 98, 99],    // monospace labels creep in, and stay
  ['metal', 0.6, 0.85, 1.0, 1.25], // brushed-metal cards with rack screws
  ['led', 0.6, 0.85, 1.05, 1.3],   // an LED strip along each card's top
  ['rack', 0.65, 0.9, 1.1, 1.35],  // server-rack rails and status lights behind
  // Age II: a startup → the automation → the automated city
  ['mesh', 0.95, 1.15, 1.45, 1.7], // a startup's soft color blobs behind
  ['glass', 0.95, 1.15, 1.45, 1.7],// frosted glass cards over them
  ['pill', 0.9, 1.1, 1.4, 1.6],    // pill buttons
  ['dash', 1.3, 1.5, 1.7, 1.95],   // a dashboard grid, status lights on the readouts
  ['scan', 1.35, 1.55, 1.8, 2.05], // a slow scanline
  ['blue', 1.6, 1.85, 2.05, 2.35], // a blueprint backdrop, and blueprint paper on the cards
  ['build', 1.65, 1.9, 2.0, 2.25], // dashed construction lines and dimension ticks
];
// things that can't blend, swapped one group at a time: [class, from era, to era]
export const SWAPS = [
  ['hand', -1, 0.45],      // handwritten kickers in Grandma's room
  ['monohead', 0.7, 99],   // panel headings in mono from the first data center on
  ['upper', 1.6, 2.4],     // construction-site capitals on the kickers
];

// shapes that several features share, as keyframes on the era: [era, value]; interpolated, never stepped.
// Past the last keyframe the value holds (later ages add their own in V2–V3).
export const PARAMS = {
  r: [[0, 18], [0.5, 14], [0.9, 6], [1.2, 14], [1.5, 10], [1.95, 2], [2.4, 14]],    // card corner radius, px
  br: [[0, 10], [0.9, 4], [1.2, 18], [1.5, 18], [1.8, 3], [2.4, 8]],               // button radius, px (18 reads as a pill)
  track: [[0, 0], [0.9, 0.06], [1.2, 0.02], [1.9, 0.16], [2.4, 0.08]],             // kicker letter-spacing, em
};
const lerpKeys = (keys, e) => {
  if (e <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (e <= keys[i][0]) { const [a, va] = keys[i - 1], [b, vb] = keys[i]; return va + (vb - va) * ((e - a) / (b - a)); }
  return keys[keys.length - 1][1];
};
export const paramsAt = (e) => Object.fromEntries(Object.entries(PARAMS).map(([k, keys]) => [k, lerpKeys(keys, e)]));

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export function weight([, a, b, c, d], e) {
  if (e <= a || e >= d) return 0;
  if (e < b) return smooth((e - a) / (b - a));
  if (e <= c) return 1;
  return 1 - smooth((e - c) / (d - c));
}
export const stageOf = (e) => { const age = Math.min(7, Math.floor(e) + 1); return `${age}${'abc'[Math.min(2, Math.floor((e - (age - 1)) * 3))]}`; };
export const weightsAt = (e) => Object.fromEntries(FEATURES.map((f) => [f[0], weight(f, e)]));

let shown = {}, stage = '';
export function applyStages(e) {
  const b = document.body;
  for (const f of FEATURES) {
    const w = Math.round(weight(f, e) * 1000) / 1000, id = f[0];
    if (shown[id] === w) continue;
    b.style.setProperty('--f-' + id, String(w));
    b.classList.toggle('f-' + id, w > 0);
    shown[id] = w;
  }
  for (const [id, from, to] of SWAPS) b.classList.toggle('s-' + id, e >= from && e < to);
  const st = stageOf(e);
  if (st !== stage) { b.dataset.stage = st; stage = st; }
  for (const [k, v] of Object.entries(paramsAt(e))) {
    const val = k === 'track' ? `${v.toFixed(3)}em` : `${v.toFixed(1)}px`;
    if (shown['p:' + k] !== val) { b.style.setProperty('--p-' + k, val); shown['p:' + k] = val; }
  }
  b.style.setProperty('--e', e.toFixed(3));
}
