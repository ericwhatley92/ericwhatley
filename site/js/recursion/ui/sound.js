// sound.js: small synthesized sound effects (Web Audio, no files). Off unless the player turns them on.
let ctx = null, on = false, lastClick = 0;
export const setSound = (v) => { on = !!v; };
function tone(freq, dur = 0.08, type = 'sine', vol = 0.06, slide = 0) {
  if (!on) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* no audio: stay quiet */ }
}
export const sfx = {
  click() { const n = performance.now(); if (n - lastClick < 45) return; lastClick = n; tone(520 + Math.random() * 120, 0.05, 'triangle', 0.035); },
  buy() { tone(330, 0.07, 'square', 0.025, 1.5); },
  upgrade() { tone(440, 0.09, 'triangle', 0.05, 2); setTimeout(() => tone(880, 0.12, 'triangle', 0.04), 70); },
  spark() { tone(1200, 0.25, 'sine', 0.04, 1.6); },
  catch() { [660, 880, 1320].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'sine', 0.05), i * 60)); },
  ach() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.045), i * 80)); },
  proof() { [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.05), i * 70)); setTimeout(() => [523, 659, 784].forEach((f) => tone(f, 0.6, 'sine', 0.035)), 420); },   // r14.1: a Theorem tier proved
  reset() { tone(880, 0.9, 'sine', 0.06, 0.25); },
  bad() { tone(180, 0.12, 'sawtooth', 0.025); },
};
