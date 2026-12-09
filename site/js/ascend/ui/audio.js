// audio.js: music and sound, synthesized live with the Web Audio API. No recordings, no downloads,
// nothing to license: every note is generated here. The music is generative: each season has its
// own mode and pace, and the harmony darkens when the settlement is in trouble.
// Browsers only allow sound after a click or key press, so nothing starts until unlock().

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
// scales as semitones from the root
const MODES = {
  spring: { root: 60, scale: [0, 2, 4, 7, 9], prog: [0, 5, 3, 4], bpm: 72, density: 0.45 },   // major pentatonic
  summer: { root: 62, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 4, 1, 5], bpm: 76, density: 0.55 },   // lydian, bright
  autumn: { root: 57, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 3, 6, 4], bpm: 66, density: 0.4 },   // dorian, warm
  winter: { root: 52, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 6], bpm: 56, density: 0.22 },   // aeolian, sparse
  crisis: { root: 52, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 0], bpm: 60, density: 0.3 },   // phrygian
};

export function createAudio() {
  let ctx = null, bus = null, noise = null, verb = null;
  let mood = 'spring', next = 0, bar = 0, timer = 0, lastNote = 7, amb = null, fireAmb = null, fires = 0, levels = null;

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    const master = ctx.createGain(); master.connect(comp); comp.connect(ctx.destination);
    bus = { master, music: ctx.createGain(), sfx: ctx.createGain(), amb: ctx.createGain() };
    for (const k of ['music', 'sfx', 'amb']) bus[k].connect(master);
    // a soft hall: a convolver fed with decaying noise
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
    verb.buffer = ir;
    const verbGain = ctx.createGain(); verbGain.gain.value = 0.5; verb.connect(verbGain); verbGain.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // ambience: wind (and the river), always running quietly; fire crackle when something burns
    amb = loopNoise(350, 0.5); amb.g.gain.value = 0.25;
    fireAmb = loopNoise(1800, 1.4, 'bandpass'); fireAmb.g.gain.value = 0;
    if (levels) setLevels(levels);
    next = ctx.currentTime + 0.3;
    timer = setInterval(schedule, 120);
  }
  function loopNoise(freq, q, type = 'lowpass') {
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); src.connect(f); f.connect(g); g.connect(bus.amb); src.start();
    return { src, f, g };
  }

  function setLevels(a) {
    levels = a;
    if (!ctx) return;
    const t = ctx.currentTime, on = a.muted ? 0 : 1;
    bus.master.gain.setTargetAtTime(on * a.master, t, 0.05);
    bus.music.gain.setTargetAtTime(a.music * 0.55, t, 0.1);
    bus.sfx.gain.setTargetAtTime(a.sfx * 0.8, t, 0.05);
    bus.amb.gain.setTargetAtTime(a.ambience * 0.6, t, 0.2);
  }

  // ── instruments
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function voice(type, f, t, dur, peak, out = bus.music, wet = 0.4, attack = 0.01, filter = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    let node = o;
    if (filter) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = filter; o.connect(lp); node = lp; }
    node.connect(g); g.connect(out);
    if (wet) { const s = ctx.createGain(); s.gain.value = wet; g.connect(s); s.connect(verb); }
    env(g, t, attack, peak, dur);
    o.start(t); o.stop(t + attack + dur + 0.1);
    return o;
  }
  const pad = (f, t, dur) => { for (const det of [-7, 7]) { const o = voice('triangle', f, t, dur, 0.05, bus.music, 0.6, dur * 0.35, 900); o.detune.value = det; } };
  const pluck = (f, t, v = 1) => { voice('sine', f, t, 1.3, 0.12 * v, bus.music, 0.5); voice('triangle', f * 2, t, 0.35, 0.025 * v, bus.music, 0.3); };
  const bass = (f, t, dur) => voice('sine', f, t, dur, 0.09, bus.music, 0.15, 0.08);
  const bell = (f, t, v = 1, out = bus.music) => { for (const [k, a, d] of [[1, 0.09, 2.4], [2.76, 0.035, 1.2], [5.4, 0.015, 0.6]]) voice('sine', f * k, t, d, a * v, out, 0.5); };

  // ── the composer: one bar at a time, a little ahead of the clock
  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    while (next < ctx.currentTime + 0.6) { playBar(next); next += barLen(); }
  }
  const barLen = () => (60 / MODES[mood].bpm) * 4;
  function playBar(t) {
    const M = MODES[mood], beat = 60 / M.bpm, sc = M.scale;
    const deg = M.prog[bar % M.prog.length];
    const note = (d, oct = 0) => M.root + sc[((d % sc.length) + sc.length) % sc.length] + 12 * (Math.floor(d / sc.length) + oct);
    // chord: root, third, fifth of the scale degree
    pad(mtof(note(deg, -1)), t, beat * 4.2); pad(mtof(note(deg + 2, -1)), t, beat * 4.2); pad(mtof(note(deg + 4, -1)), t, beat * 4.2);
    if (bar % 2 === 0) bass(mtof(note(deg, -2)), t, beat * 3.5);
    // melody: a random walk near the chord, with rests
    for (let i = 0; i < 8; i++) {
      if (Math.random() > M.density) continue;
      lastNote = Math.max(2, Math.min(12, lastNote + Math.round((Math.random() - 0.5) * 4)));
      if (i % 4 === 0 && Math.random() < 0.5) lastNote = deg + 7;   // lean on the chord at the start of a beat group
      pluck(mtof(note(lastNote)), t + i * beat / 2 + (Math.random() - 0.5) * 0.02, 0.6 + Math.random() * 0.4);
    }
    if (mood === 'winter' && Math.random() < 0.3) bell(mtof(note(deg + 7, 1)), t + beat * 2, 0.6);
    bar++;
  }

  // ── what the game tells us
  function setMood(m) { if (MODES[m] && m !== mood) { mood = m; bar = 0; } }
  function setScene({ season, fires: f, paused }) {
    if (!ctx) return;
    const t = ctx.currentTime;
    amb.f.frequency.setTargetAtTime(season === 'winter' ? 700 : 320, t, 1);
    amb.g.gain.setTargetAtTime(season === 'winter' ? 0.45 : 0.22, t, 1);
    if (f !== fires) { fires = f; fireAmb.g.gain.setTargetAtTime(Math.min(0.5, f * 0.25), t, 0.4); }
    if (fires && Math.random() < 0.3) { const g = ctx.createGain(), src = ctx.createBufferSource(); src.buffer = noise; src.playbackRate.value = 2 + Math.random(); src.connect(g); g.connect(bus.amb); env(g, t, 0.002, 0.15 * Math.min(1, fires), 0.04); src.start(t, Math.random()); src.stop(t + 0.08); }
    bus.music.gain.setTargetAtTime((levels?.music ?? 0.45) * 0.55 * (paused ? 0.6 : 1), t, 0.6);
  }

  // ── sound effects
  function thump(t, f0, f1, dur, peak) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(g); g.connect(bus.sfx); env(g, t, 0.005, peak, dur); o.start(t); o.stop(t + dur + 0.05); }
  function hiss(t, freq, dur, peak, q = 1) { const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; src.connect(f); f.connect(g); g.connect(bus.sfx); env(g, t, 0.005, peak, dur); src.start(t, Math.random()); src.stop(t + dur + 0.05); }
  function chirp(t) { const o = ctx.createOscillator(), g = ctx.createGain(), f = 2600 + Math.random() * 1400; o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.5 : 0.7), t + 0.07); o.connect(g); g.connect(bus.sfx); env(g, t, 0.005, 0.04, 0.07); o.start(t); o.stop(t + 0.12); }
  const SFX = {
    click: (t) => thump(t, 900, 500, 0.04, 0.06),
    build: (t) => { thump(t, 160, 60, 0.18, 0.35); hiss(t, 600, 0.12, 0.12, 0.8); thump(t + 0.11, 220, 90, 0.1, 0.18); },
    demolish: (t) => { for (let i = 0; i < 4; i++) hiss(t + i * 0.05, 300 + Math.random() * 400, 0.15, 0.15, 0.6); thump(t, 120, 40, 0.3, 0.3); },
    error: (t) => { voice('square', 140, t, 0.12, 0.04, bus.sfx, 0, 0.005, 600); voice('square', 110, t + 0.09, 0.14, 0.04, bus.sfx, 0, 0.005, 600); },
    event: (t) => { bell(mtof(76), t, 1, bus.sfx); bell(mtof(83), t + 0.16, 0.8, bus.sfx); },
    choose: (t) => { pluckSfx(mtof(72), t); pluckSfx(mtof(79), t + 0.08); },
    good: (t) => { pluckSfx(mtof(72), t); pluckSfx(mtof(76), t + 0.09); pluckSfx(mtof(79), t + 0.18); },
    bad: (t) => { voice('triangle', mtof(52), t, 0.9, 0.12, bus.sfx, 0.4, 0.02, 800); voice('triangle', mtof(51), t + 0.25, 1.1, 0.1, bus.sfx, 0.4, 0.02, 700); },
    research: (t) => { [72, 76, 79, 84].forEach((m, i) => bell(mtof(m), t + i * 0.11, 0.7, bus.sfx)); },
    win: (t) => { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => bell(mtof(m), t + i * 0.13, 0.9, bus.sfx)); },
    birds: (t) => { for (let i = 0; i < 4; i++) chirp(t + i * 0.09 + Math.random() * 0.05); hiss(t, 2200, 0.25, 0.04, 0.5); },
    plop: (t) => { thump(t, 500, 1200, 0.08, 0.15); thump(t + 0.06, 900, 300, 0.1, 0.06); },
    rustle: (t) => { for (let i = 0; i < 3; i++) hiss(t + i * 0.06, 3000, 0.12, 0.05, 0.4); },
    auto: (t) => voice('sine', mtof(91), t, 0.12, 0.03, bus.sfx, 0.3),
    fire: (t) => { hiss(t, 900, 0.6, 0.18, 0.7); thump(t, 90, 40, 0.5, 0.2); },
    birth: (t) => { pluckSfx(mtof(84), t); pluckSfx(mtof(88), t + 0.1); },
    arrow: (t) => { const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = noise; f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(4500, t); f.frequency.exponentialRampToValueAtTime(1500, t + 0.18); src.connect(f); f.connect(g); g.connect(bus.sfx); env(g, t, 0.01, 0.06, 0.18); src.start(t, Math.random()); src.stop(t + 0.25); },
    clash: (t) => { voice('square', 1200 + Math.random() * 500, t, 0.08, 0.025, bus.sfx, 0.3, 0.002, 3000); voice('square', 1870 + Math.random() * 300, t, 0.06, 0.02, bus.sfx, 0.3, 0.002, 4000); hiss(t, 2500, 0.05, 0.05, 2); },
    chop: (t) => { thump(t, 220, 110, 0.07, 0.18); hiss(t, 1200, 0.05, 0.08, 1.5); },
    death: (t) => { thump(t, 140, 50, 0.35, 0.18); },
    horn: (t) => { for (const [m, d] of [[45, 0], [52, 0.55]]) { const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), v = ctx.createOscillator(), vg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(m); lp.type = 'lowpass'; lp.frequency.value = 900; v.frequency.value = 5; vg.gain.value = 3; v.connect(vg); vg.connect(o.frequency); o.connect(lp); lp.connect(g); g.connect(bus.sfx); const s2 = ctx.createGain(); s2.gain.value = 0.5; g.connect(s2); s2.connect(verb); env(g, t + d, 0.15, 0.12, 0.9); o.start(t + d); v.start(t + d); o.stop(t + d + 1.2); v.stop(t + d + 1.2); } },
    howl: (t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(620, t + 0.5); o.frequency.linearRampToValueAtTime(420, t + 1.6); o.connect(g); g.connect(bus.sfx); const s2 = ctx.createGain(); s2.gain.value = 0.7; g.connect(s2); s2.connect(verb); env(g, t, 0.3, 0.06, 1.3); o.start(t); o.stop(t + 1.8); },
  };
  function pluckSfx(f, t) { voice('sine', f, t, 0.5, 0.12, bus.sfx, 0.4); voice('triangle', f * 2, t, 0.15, 0.03, bus.sfx, 0.2); }
  let lastSfx = {};
  function play(name) {
    if (!ctx || ctx.state !== 'running' || !SFX[name]) return;
    const now = ctx.currentTime;
    if (lastSfx[name] && now - lastSfx[name] < 0.06) return;   // no machine-gunning
    lastSfx[name] = now;
    SFX[name](now + 0.01);
  }

  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else { ctx.resume(); next = ctx.currentTime + 0.2; } });
  return { unlock, setLevels, setMood, setScene, play, get running() { return ctx?.state === 'running'; } };
}
