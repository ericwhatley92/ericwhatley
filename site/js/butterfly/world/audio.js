// world/audio.js: every sound in BUTTERFLY EFFECT, synthesized live with the Web Audio API.
// No audio files. The context starts on the first click (browsers require a gesture).
// Sound effects follow the game speed; voices are little gibberish blips per character.

let ctx = null, master = null, sfxBus = null, ambBus = null, noiseBuf = null;
let muted = localStorage.getItem('bfx:mute') === '1';
let rate = 1;
const loops = new Set();

function init() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(comp);
  ambBus = ctx.createGain(); ambBus.gain.value = 0.5; ambBus.connect(comp);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
export function unlock() { if (!init()) return; if (ctx.state === 'suspended') ctx.resume(); }
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m; localStorage.setItem('bfx:mute', m ? '1' : '0');
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05);
}
export function setRate(r) { rate = r; }
const ok = () => ctx && ctx.state === 'running' && !muted;
const now = () => ctx.currentTime;

// ── building blocks ──────────────────────────────────────────────────
function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
}
function tone({ type = 'sine', f = 440, f2 = null, t = 0, a = 0.005, d = 0.2, vol = 0.3, pan = 0, bus = sfxBus, filter = null }) {
  const st = now() + t, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, st);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), st + a + d);
  env(g, st, a, vol, d);
  let node = o;
  if (filter) { const fl = ctx.createBiquadFilter(); Object.assign(fl, {}); fl.type = filter.type; fl.frequency.value = filter.f; fl.Q.value = filter.q || 1; o.connect(fl); node = fl; }
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (p) { p.pan.value = pan; node.connect(g); g.connect(p); p.connect(bus); } else { node.connect(g); g.connect(bus); }
  o.start(st); o.stop(st + a + d + 0.05);
  return o;
}
function noise({ t = 0, a = 0.005, d = 0.2, vol = 0.3, type = 'bandpass', f = 1000, f2 = null, q = 1, pan = 0, bus = sfxBus }) {
  const st = now() + t, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, st); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, st + a + d);
  env(g, st, a, vol, d);
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  s.connect(fl); fl.connect(g);
  if (p) { p.pan.value = pan; g.connect(p); p.connect(bus); } else g.connect(bus);
  s.start(st, Math.random()); s.stop(st + a + d + 0.05);
}
const R = (a, b) => a + Math.random() * (b - a);
/** Pan from a world x (0..1600). */
export const panOf = (x) => Math.max(-0.8, Math.min(0.8, (x - 800) / 900));

// ── the sound library ────────────────────────────────────────────────
const SFX = {
  click: () => tone({ type: 'triangle', f: 900, f2: 1300, d: 0.06, vol: 0.12 }),
  nudge: () => { tone({ type: 'triangle', f: 660, d: 0.12, vol: 0.15 }); tone({ type: 'triangle', f: 990, t: 0.08, d: 0.2, vol: 0.12 }); },
  sparkle: (o) => { for (let i = 0; i < 5; i++) tone({ type: 'sine', f: R(1800, 3200), t: i * 0.05, d: 0.25, vol: 0.06, pan: o.pan }); },
  step: (o) => noise({ type: 'lowpass', f: 500, d: 0.05, vol: 0.06, pan: o.pan }),
  bark: (o) => {
    const big = o.big ? 1.3 : 1;
    tone({ type: 'sawtooth', f: 520 * big, f2: 230, a: 0.01, d: 0.13, vol: 0.22, pan: o.pan, filter: { type: 'bandpass', f: 900, q: 1.5 } });
    noise({ type: 'bandpass', f: 1400, q: 2, d: 0.09, vol: 0.12, pan: o.pan });
  },
  whine: (o) => tone({ type: 'sine', f: 900, f2: 600, a: 0.05, d: 0.5, vol: 0.1, pan: o.pan }),
  growl: (o) => tone({ type: 'sawtooth', f: 90, f2: 70, a: 0.05, d: 0.6, vol: 0.12, pan: o.pan, filter: { type: 'lowpass', f: 400 } }),
  meow: (o) => { const f = o.yowl ? 700 : 560; tone({ type: 'sawtooth', f, f2: f * 1.5, a: 0.06, d: 0.18, vol: 0.12, pan: o.pan, filter: { type: 'bandpass', f: 1500, q: 2 } }); tone({ type: 'sawtooth', f: f * 1.5, f2: f * 0.8, t: 0.2, d: 0.3, vol: 0.1, pan: o.pan, filter: { type: 'bandpass', f: 1400, q: 2 } }); },
  hiss: (o) => noise({ type: 'highpass', f: 3000, a: 0.02, d: 0.5, vol: 0.18, pan: o.pan }),
  coo: (o) => { tone({ type: 'sine', f: 330, f2: 300, a: 0.04, d: 0.2, vol: 0.06, pan: o.pan }); tone({ type: 'sine', f: 300, f2: 260, t: 0.22, a: 0.04, d: 0.3, vol: 0.05, pan: o.pan }); },
  flap: (o) => { for (let i = 0; i < (o.n || 10); i++) noise({ type: 'bandpass', f: R(500, 1100), q: 1, t: i * 0.05 + R(0, 0.03), d: 0.05, vol: 0.09, pan: o.pan }); },
  chirp: (o) => { const f = R(2400, 3600); tone({ type: 'sine', f, f2: f * 1.3, d: 0.08, vol: 0.04, pan: o.pan }); tone({ type: 'sine', f: f * 1.1, f2: f * 1.5, t: 0.1, d: 0.08, vol: 0.035, pan: o.pan }); },
  smash: (o) => {
    noise({ type: 'lowpass', f: 300, d: 0.25, vol: 0.5, pan: o.pan });
    tone({ type: 'sine', f: 120, f2: 40, d: 0.25, vol: 0.4, pan: o.pan });
    noise({ type: 'highpass', f: 2500, d: 0.4, vol: 0.25, pan: o.pan });
    for (let i = 0; i < 9; i++) tone({ type: 'sine', f: R(2500, 6000), t: R(0, 0.35), d: R(0.08, 0.3), vol: 0.06, pan: o.pan });
  },
  crash: (o) => { noise({ type: 'lowpass', f: 900, d: 0.5, vol: 0.5, pan: o.pan }); tone({ type: 'square', f: 80, f2: 40, d: 0.3, vol: 0.2, pan: o.pan }); for (let i = 0; i < 6; i++) noise({ type: 'bandpass', f: R(1500, 4000), q: 5, t: R(0, 0.4), d: 0.12, vol: 0.1, pan: o.pan }); },
  thud: (o) => { tone({ type: 'sine', f: 140, f2: 50, d: 0.18, vol: 0.4, pan: o.pan }); noise({ type: 'lowpass', f: 400, d: 0.08, vol: 0.2, pan: o.pan }); },
  boing: (o) => tone({ type: 'sine', f: 200, f2: 700, a: 0.01, d: 0.35, vol: 0.18, pan: o.pan }),
  slip: (o) => { tone({ type: 'sine', f: 300, f2: 1400, d: 0.25, vol: 0.15, pan: o.pan }); noise({ type: 'bandpass', f: 2000, q: 3, d: 0.25, vol: 0.06, pan: o.pan }); },
  whoosh: (o) => noise({ type: 'bandpass', f: 400, f2: 2400, q: 1.5, a: 0.08, d: 0.35, vol: 0.18, pan: o.pan }),
  pop: (o) => { noise({ type: 'highpass', f: 1500, d: 0.06, vol: 0.4, pan: o.pan }); tone({ type: 'sine', f: 400, f2: 80, d: 0.08, vol: 0.3, pan: o.pan }); },
  bang: (o) => { noise({ type: 'lowpass', f: 1200, f2: 200, d: 0.7, vol: 0.7, pan: o.pan }); tone({ type: 'sine', f: 90, f2: 30, d: 0.6, vol: 0.6, pan: o.pan }); },
  firework: (o) => { tone({ type: 'sine', f: 300, f2: 1400, a: 0.02, d: 0.35, vol: 0.05, pan: o.pan }); setTimeout(() => { if (!ok()) return; SFX.bang(o); for (let i = 0; i < 14; i++) noise({ type: 'highpass', f: 3000, t: 0.1 + R(0, 0.6), d: 0.03, vol: 0.12, pan: o.pan }); }, 350); },
  crackle: (o) => { for (let i = 0; i < 20; i++) noise({ type: 'highpass', f: 2500, t: R(0, 0.8), d: 0.02, vol: 0.1, pan: o.pan }); },
  zap: (o) => { for (let i = 0; i < 8; i++) tone({ type: 'sawtooth', f: R(100, 300), t: i * 0.04, d: 0.04, vol: 0.12, pan: o.pan }); noise({ type: 'highpass', f: 4000, d: 0.4, vol: 0.15, pan: o.pan }); },
  powerdown: () => { tone({ type: 'sawtooth', f: 240, f2: 30, a: 0.01, d: 1.6, vol: 0.2, filter: { type: 'lowpass', f: 800 } }); },
  honk: (o) => { const d = o.long ? 1.1 : 0.35; tone({ type: 'square', f: 392, d, a: 0.02, vol: 0.09, pan: o.pan, filter: { type: 'lowpass', f: 1800 } }); tone({ type: 'square', f: 494, d, a: 0.02, vol: 0.08, pan: o.pan, filter: { type: 'lowpass', f: 1800 } }); },
  beep: (o) => { tone({ type: 'square', f: 1400, d: 0.07, vol: 0.06, pan: o.pan }); tone({ type: 'square', f: 1400, t: 0.12, d: 0.07, vol: 0.06, pan: o.pan }); },
  engine: (o) => tone({ type: 'sawtooth', f: o.f || 55, f2: (o.f || 55) * 1.6, a: 0.2, d: o.d || 1.2, vol: 0.09, pan: o.pan, filter: { type: 'lowpass', f: 380 } }),
  brakes: (o) => tone({ type: 'sawtooth', f: 2400, f2: 1800, a: 0.05, d: 0.5, vol: 0.04, pan: o.pan, filter: { type: 'bandpass', f: 2200, q: 6 } }),
  hiss_door: (o) => noise({ type: 'highpass', f: 2000, a: 0.02, d: 0.35, vol: 0.12, pan: o.pan }),
  bell: (o) => { tone({ type: 'sine', f: 1568, d: 0.6, vol: 0.08, pan: o.pan }); tone({ type: 'sine', f: 2093, t: 0.03, d: 0.5, vol: 0.05, pan: o.pan }); },
  ding: (o) => tone({ type: 'sine', f: 1046, d: 0.8, vol: 0.12, pan: o.pan }),
  ring: (o) => { for (let i = 0; i < 6; i++) tone({ type: 'square', f: i % 2 ? 900 : 1100, t: i * 0.05, d: 0.04, vol: 0.05, pan: o.pan }); },
  dial: (o) => { for (let i = 0; i < 7; i++) tone({ type: 'sine', f: R(700, 1400), t: i * 0.11, d: 0.07, vol: 0.06, pan: o.pan }); },
  snip: (o) => { noise({ type: 'highpass', f: 3500, d: 0.04, vol: 0.25, pan: o.pan }); tone({ type: 'triangle', f: 2000, t: 0.03, d: 0.04, vol: 0.08, pan: o.pan }); },
  rip: (o) => noise({ type: 'bandpass', f: 1200, f2: 3000, q: 1, a: 0.01, d: 0.4, vol: 0.2, pan: o.pan }),
  splash: (o) => { noise({ type: 'lowpass', f: 2500, f2: 400, a: 0.01, d: 0.45, vol: 0.3, pan: o.pan }); for (let i = 0; i < 6; i++) tone({ type: 'sine', f: R(600, 1400), f2: R(1400, 2200), t: R(0, 0.3), d: 0.06, vol: 0.05, pan: o.pan }); },
  slosh: (o) => noise({ type: 'lowpass', f: 600, f2: 300, a: 0.1, d: 0.6, vol: 0.15, pan: o.pan }),
  gush: (o) => noise({ type: 'bandpass', f: 1200, q: 0.6, a: 0.05, d: 0.8, vol: 0.25, pan: o.pan }),
  squeak: (o) => tone({ type: 'sine', f: 1800, f2: 2600, d: 0.08, vol: 0.06, pan: o.pan }),
  scrape: (o) => noise({ type: 'bandpass', f: 800, q: 3, a: 0.02, d: 0.3, vol: 0.18, pan: o.pan }),
  clang: (o) => { tone({ type: 'triangle', f: 520, d: 0.5, vol: 0.15, pan: o.pan }); tone({ type: 'triangle', f: 1310, d: 0.4, vol: 0.08, pan: o.pan }); },
  rustle: (o) => { for (let i = 0; i < 6; i++) noise({ type: 'bandpass', f: R(2000, 5000), q: 2, t: i * 0.04, d: 0.05, vol: 0.06, pan: o.pan }); },
  clap: (o) => { for (let i = 0; i < 2; i++) noise({ type: 'bandpass', f: 1500, q: 1.2, t: i * 0.28, d: 0.07, vol: 0.4, pan: o.pan }); },
  cheer: (o) => { noise({ type: 'bandpass', f: 1200, q: 0.5, a: 0.2, d: 1.4, vol: 0.18, pan: o.pan }); for (let i = 0; i < 6; i++) tone({ type: 'sawtooth', f: R(300, 600), f2: R(500, 900), t: R(0, 0.6), a: 0.05, d: 0.4, vol: 0.02, pan: o.pan, filter: { type: 'bandpass', f: 1000 } }); },
  gasp: (o) => noise({ type: 'bandpass', f: 1800, q: 1, a: 0.03, d: 0.35, vol: 0.12, pan: o.pan }),
  laugh: (o) => { for (let i = 0; i < 4; i++) tone({ type: 'triangle', f: 380 - i * 15, f2: 300, t: i * 0.13, d: 0.08, vol: 0.08, pan: o.pan }); },
  sip: (o) => noise({ type: 'bandpass', f: 3000, q: 4, a: 0.05, d: 0.2, vol: 0.03, pan: o.pan }),
  spray: (o) => { noise({ type: 'bandpass', f: 2500, q: 0.8, a: 0.01, d: 0.4, vol: 0.2, pan: o.pan }); tone({ type: 'sawtooth', f: 180, f2: 90, d: 0.25, vol: 0.06, pan: o.pan }); },
  coins: (o) => { for (let i = 0; i < 10; i++) tone({ type: 'sine', f: R(2500, 4500), t: R(0, 0.6), d: 0.15, vol: 0.04, pan: o.pan }); },
  shutter: (o) => { noise({ type: 'highpass', f: 2000, d: 0.03, vol: 0.2, pan: o.pan }); noise({ type: 'highpass', f: 2500, t: 0.06, d: 0.03, vol: 0.15, pan: o.pan }); },
  heart: (o) => { tone({ type: 'sine', f: 784, d: 0.18, vol: 0.08, pan: o.pan }); tone({ type: 'sine', f: 1175, t: 0.1, d: 0.3, vol: 0.07, pan: o.pan }); },
  sad: (o) => { tone({ type: 'triangle', f: 392, d: 0.3, vol: 0.08, pan: o.pan }); tone({ type: 'triangle', f: 330, t: 0.3, d: 0.5, vol: 0.08, pan: o.pan }); },
  stamp: () => { tone({ type: 'sine', f: 110, f2: 55, d: 0.2, vol: 0.35 }); noise({ type: 'lowpass', f: 600, d: 0.1, vol: 0.25 }); [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', f, t: 0.15 + i * 0.08, d: 0.35, vol: 0.08 })); },
  cut: () => { tone({ type: 'triangle', f: 700, f2: 1000, d: 0.12, vol: 0.06 }); noise({ type: 'bandpass', f: 1500, f2: 3500, q: 1, d: 0.2, vol: 0.06 }); },
  tvjingle: () => [784, 988, 1175, 1568].forEach((f, i) => tone({ type: 'square', f, t: i * 0.12, d: 0.15, vol: 0.05, filter: { type: 'lowpass', f: 2500 } })),
  alien: () => { for (let i = 0; i < 8; i++) tone({ type: 'sine', f: [440, 494, 392, 196, 294][i % 5] * 2, t: i * 0.22, a: 0.05, d: 0.2, vol: 0.08 }); },
  rumble: (o) => tone({ type: 'sine', f: 50, f2: 35, a: 0.2, d: 1.5, vol: 0.25, pan: o.pan }),
  // airport
  chime: () => [659, 523, 392].forEach((f, i) => { tone({ type: 'sine', f, t: i * 0.32, d: 0.7, vol: 0.12 }); tone({ type: 'sine', f: f * 2, t: i * 0.32, d: 0.4, vol: 0.03 }); }),
  jet: (o) => { noise({ type: 'bandpass', f: 300, f2: 1400, q: 0.7, a: 0.8, d: 3, vol: 0.22, pan: o.pan }); tone({ type: 'sawtooth', f: 60, f2: 120, a: 0.8, d: 3, vol: 0.06, pan: o.pan, filter: { type: 'lowpass', f: 300 } }); },
  thunder: () => { noise({ type: 'lowpass', f: 400, f2: 80, a: 0.02, d: 2.4, vol: 0.5 }); tone({ type: 'sine', f: 45, f2: 28, a: 0.05, d: 2, vol: 0.35 }); },
  strum: (o) => { const root = o.f || 262; [1, 1.26, 1.5, 2].forEach((k, i) => tone({ type: 'triangle', f: root * k, t: i * 0.025, d: 0.6, vol: 0.06, pan: o.pan })); },
  sing: (o) => { const notes = o.notes || [392, 440, 494, 523, 494, 440]; notes.forEach((f, i) => tone({ type: 'triangle', f: f * (o.k || 1), f2: f * (o.k || 1) * (o.sour ? 0.94 : 1.005), t: i * 0.22, a: 0.04, d: 0.24, vol: o.sour ? 0.05 : 0.07, pan: o.pan, filter: { type: 'lowpass', f: 2400 } })); },
  tada: () => [523, 659, 784, 1046].forEach((f, i) => tone({ type: 'triangle', f, t: i * 0.07, d: i === 3 ? 0.6 : 0.12, vol: 0.09 })),
  snore: (o) => noise({ type: 'lowpass', f: 300, f2: 500, a: 0.4, d: 0.8, vol: 0.12, pan: o.pan }),
  buzz: (o) => { for (let i = 0; i < 3; i++) tone({ type: 'square', f: 180, t: i * 0.14, d: 0.08, vol: 0.05, pan: o.pan, filter: { type: 'lowpass', f: 900 } }); },
  grind: (o) => { tone({ type: 'sawtooth', f: 140, f2: 30, a: 0.02, d: 0.9, vol: 0.14, pan: o.pan, filter: { type: 'lowpass', f: 700 } }); noise({ type: 'bandpass', f: 900, q: 4, d: 0.6, vol: 0.12, pan: o.pan }); },
  type: (o) => { for (let i = 0; i < 6; i++) noise({ type: 'highpass', f: 3000, t: i * 0.07 + R(0, 0.03), d: 0.015, vol: 0.05, pan: o.pan }); },
};
export function sfx(name, o = {}) {
  if (!ok() || !SFX[name]) return;
  try { SFX[name](o); } catch { /* ignore */ }
}

// ── loops: car alarm, fire siren, gushing water, crowd murmur ────────
const LOOPS = {
  alarm: (pan) => { let i = 0; return setInterval(() => { if (!ok()) return; tone({ type: 'square', f: i++ % 2 ? 680 : 960, d: 0.26, a: 0.01, vol: 0.06, pan, filter: { type: 'lowpass', f: 2600 } }); }, 300 / rate); },
  siren: (pan) => { const iv = () => { if (!ok()) return; tone({ type: 'sawtooth', f: 620, f2: 1250, a: 0.6, d: 0.6, vol: 0.05, pan, filter: { type: 'lowpass', f: 2200 } }); }; iv(); return setInterval(iv, 1250 / rate); },
  gush: (pan) => { const iv = () => { if (ok()) noise({ type: 'bandpass', f: 900, q: 0.5, a: 0.3, d: 0.9, vol: 0.12, pan }); }; iv(); return setInterval(iv, 1000 / rate); },
  crowd: (pan) => { const iv = () => { if (ok()) { noise({ type: 'bandpass', f: R(500, 900), q: 0.7, a: 0.4, d: 1, vol: 0.06, pan }); tone({ type: 'sawtooth', f: R(150, 260), a: 0.1, d: 0.3, vol: 0.012, pan, filter: { type: 'bandpass', f: 600 } }); } }; iv(); return setInterval(iv, 700 / rate); },
  traffic: (pan) => { const iv = () => { if (ok()) { tone({ type: 'sawtooth', f: R(45, 70), a: 0.5, d: 1.2, vol: 0.025, pan: R(-0.6, 0.6), filter: { type: 'lowpass', f: 300 } }); if (Math.random() < 0.35) SFX.honk({ pan: R(-0.7, 0.7) }); } }; iv(); return setInterval(iv, 1300 / rate); },
  sparks: (pan) => setInterval(() => { if (ok() && Math.random() < 0.6) noise({ type: 'highpass', f: 4000, d: 0.05, vol: 0.08, pan }); }, 180),
  rain: () => { const iv = () => { if (ok()) noise({ type: 'highpass', f: 1800, a: 0.4, d: 1.2, vol: 0.06, pan: R(-0.5, 0.5) }); }; iv(); return setInterval(iv, 600 / rate); },
  evac: (pan) => { let i = 0; return setInterval(() => { if (!ok()) return; tone({ type: 'square', f: i++ % 2 ? 880 : 660, d: 0.45, a: 0.01, vol: 0.05, pan, filter: { type: 'lowpass', f: 2200 } }); }, 500 / rate); },
  uke: (pan) => { const ch = [262, 220, 175, 196]; let i = 0; const iv = () => { if (ok()) { SFX.strum({ f: ch[i % 4], pan }); setTimeout(() => ok() && SFX.strum({ f: ch[i % 4], pan }), 260 / rate); i++; } }; iv(); return setInterval(iv, 560 / rate); },
  disco: (pan) => { let i = 0; return setInterval(() => { if (!ok()) return; tone({ type: 'sine', f: 55, f2: 40, d: 0.12, vol: 0.18, pan }); if (i++ % 2) noise({ type: 'highpass', f: 6000, d: 0.04, vol: 0.06, pan }); }, 300 / rate); },
};
/** Start a loop; returns a stop function. */
export function loop(name, x = 800) {
  if (!ctx) init();
  const id = LOOPS[name](panOf(x));
  const h = { id };
  loops.add(h);
  return () => { clearInterval(h.id); loops.delete(h); };
}
export function stopAll() { for (const h of loops) clearInterval(h.id); loops.clear(); }

// ── voices: a blip per syllable, pitched per character ───────────────
export function voice(text, pitch = 1, x = 800, type = 'square') {
  if (!ok()) return 0;
  const letters = text.replace(/[^a-z0-9]/gi, '');
  const n = Math.min(14, Math.max(2, Math.ceil(letters.length / 2)));
  const loud = /[A-Z]{3,}|!/.test(text) ? 1.6 : 1;
  const pan = panOf(x), step = 0.07 / rate;
  for (let i = 0; i < n; i++) {
    const c = letters.charCodeAt((i * 2) % Math.max(1, letters.length)) || 80;
    const f = 180 * pitch * (1 + ((c * 7) % 13) / 26) * (text.endsWith('?') && i === n - 1 ? 1.35 : 1);
    tone({ type, f, f2: f * 0.92, t: i * step, a: 0.005, d: step * 0.8, vol: 0.045 * loud, pan, filter: { type: 'lowpass', f: 2400 } });
  }
  return n * step;
}

// ── ambience: street hum and birds by day, crickets at night ─────────
let ambT = null, ambMode = 'day';
export function ambience(mode) {
  ambMode = mode;
  if (ambT) return;
  ambT = setInterval(() => {
    if (!ok()) return;
    if (ambMode === 'day') {
      noise({ type: 'lowpass', f: 300, a: 0.8, d: 1.5, vol: 0.025, bus: ambBus });
      if (Math.random() < 0.45) SFX.chirp({ pan: R(-0.8, 0.8) });
      if (Math.random() < 0.08) SFX.coo({ pan: -0.6 });
    } else if (ambMode === 'night') {
      for (let i = 0; i < 3; i++) tone({ type: 'sine', f: 4200, t: i * 0.07, d: 0.04, vol: 0.012, pan: R(-0.8, 0.8), bus: ambBus });
    } else if (ambMode === 'terminal') {
      noise({ type: 'lowpass', f: 220, a: 0.8, d: 1.6, vol: 0.03, bus: ambBus });
      if (Math.random() < 0.25) for (let i = 0; i < 3; i++) noise({ type: 'bandpass', f: R(400, 900), q: 3, t: i * 0.12, d: 0.1, vol: 0.012, pan: R(-0.8, 0.8), bus: ambBus });
      if (Math.random() < 0.05) tone({ type: 'sine', f: R(70, 110), a: 0.6, d: 2.5, vol: 0.03, bus: ambBus });
    }
  }, 1100);
}
