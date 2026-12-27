// suite.js: the test suites. Each test throws on failure. Expected values are worked by hand in the comments.
import { solve } from '../engine/mna.js';
import { C, abs, argDeg, polar, add, sub } from '../engine/complex.js';
import { simulate, read, ohms } from '../engine/board.js';
import { breakerTrip } from '../engine/protect.js';
import { CU_OHMS_PER_KFT, CU_AMPACITY } from '../content/reference.js';
import { register as lessonTests } from './lessons.test.js';
import * as Save from '../engine/save.js';
import { Lab } from '../engine/lab.js';
import { evaluate, show } from '../engine/calc.js';
import { EXAM1, examQuestions, passMark } from '../content/exam1.js';
import { TIER1 } from '../content/tier1.js';
import { GLOSSARY, GLOSSARY_BY_ID } from '../content/glossary.js';
import { TROUBLE, jobStars } from '../content/trouble.js';
import { CHALLENGES } from '../content/challenges.js';
import { EXAM2 } from '../content/exam2.js';
import { EXAM3 } from '../content/exam3.js';
import { CARDS } from '../content/review.js';
import * as Deck from '../engine/review.js';
import { TIER2 } from '../content/tier2.js';

const tests = [];
let group = 'Solver';
const T = (name, fn) => tests.push({ group, name, fn });
const near = (got, want, tol, what = '') => {
  const ok = Math.abs(want) < 1e-12 ? Math.abs(got) <= tol : Math.abs(got - want) <= tol * Math.max(1, Math.abs(want));
  if (!ok) throw new Error(`${what} expected ${want}, got ${got} (tol ${tol})`);
};
const nearRel = (got, want, rel, what = '') => { if (Math.abs(got - want) > rel * Math.abs(want)) throw new Error(`${what} expected ${want}, got ${got} (±${rel * 100}%)`); };
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const W60 = 2 * Math.PI * 60;

// ---------------------------------------------------------------- solver
T('voltage divider: 12 V across 1 kΩ + 1 kΩ gives 6 V', () => {
  const s = solve([{ type: 'V', a: 'p', b: '0', v: 12 }, { type: 'R', a: 'p', b: 'm', r: 1000 }, { type: 'R', a: 'm', b: '0', r: 1000 }]);
  near(s.v('m').re, 6, 1e-8);
});
T('a battery’s internal resistance: 12 V, 0.5 Ω, 5.5 Ω load gives 11 V and 2 A', () => {
  const s = solve([{ type: 'V', a: 'p', b: '0', v: 12, z: 0.5, id: 'B' }, { type: 'R', a: 'p', b: '0', r: 5.5, id: 'L' }]);
  near(s.v('p').re, 11, 1e-8); near(s.current('L').re, 2, 1e-8); near(s.current('B').re, -2, 1e-8, 'source current a→b is negative (it delivers)');
});
T('Norton and ideal sources agree', () => {
  const a = solve([{ type: 'V', a: 'p', b: '0', v: 9, z: 2 }, { type: 'R', a: 'p', b: '0', r: 7 }]);
  const b = solve([{ type: 'V', a: 'q', b: '0', v: 9 }, { type: 'R', a: 'q', b: 'p', r: 2 }, { type: 'R', a: 'p', b: '0', r: 7 }]);
  near(a.v('p').re, b.v('p').re, 1e-8); near(a.v('p').re, 7, 1e-8);
});
T('Wheatstone bridge balanced (100/200 = 150/300) reads 0 V', () => {
  const s = solve([{ type: 'V', a: 't', b: '0', v: 10 }, { type: 'R', a: 't', b: 'l', r: 100 }, { type: 'R', a: 'l', b: '0', r: 200 }, { type: 'R', a: 't', b: 'r', r: 150 }, { type: 'R', a: 'r', b: '0', r: 300 }, { type: 'R', a: 'l', b: 'r', r: 50 }]);
  near(abs(s.vab('l', 'r')), 0, 1e-8);
});
T('Kirchhoff lesson network: Vx = 972/116 = 8.379 V', () => {
  // (12 − Vx)/100 + (6 − Vx)/220 = Vx/330  →  ×6600: 66(12 − Vx) + 30(6 − Vx) = 20 Vx  →  Vx = 972/116
  const s = solve([{ type: 'V', a: 'a', b: '0', v: 12 }, { type: 'V', a: 'b', b: '0', v: 6 }, { type: 'R', a: 'a', b: 'x', r: 100 }, { type: 'R', a: 'b', b: 'x', r: 220 }, { type: 'R', a: 'x', b: '0', r: 330 }]);
  near(s.v('x').re, 972 / 116, 1e-8);
});
T('current source: 2 mA into 4.7 kΩ gives 9.4 V', () => {
  const s = solve([{ type: 'I', a: '0', b: 'n', i: 0.002 }, { type: 'R', a: 'n', b: '0', r: 4700 }]);
  near(s.v('n').re, 9.4, 1e-8);
});
T('Thevenin: open-circuit voltage ÷ short-circuit current = R_th', () => {
  // 10 V, 1 kΩ to node, 1 kΩ node to ground: Vth = 5 V, Rth = 500 Ω, Isc = 10 mA
  const base = [{ type: 'V', a: 's', b: '0', v: 10 }, { type: 'R', a: 's', b: 'n', r: 1000 }, { type: 'R', a: 'n', b: '0', r: 1000 }];
  const voc = solve(base).v('n').re, isc = solve([...base, { type: 'R', a: 'n', b: '0', r: 1e-9, id: 'sc' }]).current('sc').re;
  near(voc / isc, 500, 1e-6);
});
T('series RLC at resonance: |Z| = R and current is in phase', () => {
  const L = 0.1, Cap = 1 / (W60 * W60 * L);
  const s = solve([{ type: 'V', a: 'a', b: '0', v: 120, id: 'V' }, { type: 'R', a: 'a', b: 'b', r: 50, id: 'R' }, { type: 'L', a: 'b', b: 'c', l: L }, { type: 'C', a: 'c', b: '0', c: Cap }], { omega: W60 });
  const i = s.current('R'); near(abs(i), 120 / 50, 1e-8); near(argDeg(i), 0, 1e-6);
});
T('inductor: X_L = 2πfL and current lags voltage by 90°', () => {
  const L = 0.3183; // X_L = 377·0.3183 = 120.0 Ω
  const s = solve([{ type: 'V', a: 'a', b: '0', v: 120 }, { type: 'L', a: 'a', b: '0', l: L, id: 'L' }], { omega: W60 });
  near(abs(s.current('L')), 120 / (W60 * L), 1e-8); near(argDeg(s.current('L')), -90, 1e-8);
});
T('capacitor: current leads voltage by 90°; open at DC', () => {
  const s = solve([{ type: 'V', a: 'a', b: '0', v: 120 }, { type: 'C', a: 'a', b: '0', c: 22e-6, id: 'C' }], { omega: W60 });
  near(abs(s.current('C')), 120 * W60 * 22e-6, 1e-8); near(argDeg(s.current('C')), 90, 1e-8);
  const d = solve([{ type: 'V', a: 'a', b: '0', v: 12, z: 1 }, { type: 'C', a: 'a', b: '0', c: 22e-6, id: 'C' }]);
  near(abs(d.current('C')), 0, 1e-15); near(d.v('a').re, 12, 1e-8);
});
T('series RL lesson: 100 Ω + 0.2 H at 60 Hz, |Z| = 125.2 Ω, angle 37.0°', () => {
  const s = solve([{ type: 'V', a: 'a', b: '0', v: 120, id: 'V' }, { type: 'R', a: 'a', b: 'm', r: 100, id: 'R' }, { type: 'L', a: 'm', b: '0', l: 0.2, id: 'L' }], { omega: W60 });
  const z = Math.hypot(100, W60 * 0.2); near(z, 125.18, 1e-3);
  near(abs(s.current('R')), 120 / z, 1e-8);
  near(abs(s.vab('a', 'm')) ** 2 + abs(s.v('m')) ** 2, 120 * 120, 1e-8, 'V_R and V_L add as phasors');
});
T('ideal transformer 10:1: 120 V → 12 V; 1 A secondary is 0.1 A primary', () => {
  const s = solve([{ type: 'V', a: 'p', b: '0', v: 120, id: 'V' }, { type: 'X', a: 'p', b: '0', c: 's', d: 'sr', n: 10, id: 'X' }, { type: 'R', a: 's', b: 'sr', r: 12, id: 'R' }], { omega: W60 });
  near(abs(s.vab('s', 'sr')), 12, 1e-8); near(abs(s.current('R')), 1, 1e-8); near(abs(s.current('X')), 0.1, 1e-8);
});
T('three-phase wye: 120 V phases at 0°, −120°, +120° give 207.8 V line to line', () => {
  const s = solve([{ type: 'V', a: 'A', b: '0', v: polar(120, 0) }, { type: 'V', a: 'B', b: '0', v: polar(120, -120) }, { type: 'V', a: 'C', b: '0', v: polar(120, 120) }]);
  near(abs(s.vab('A', 'B')), 120 * Math.sqrt(3), 1e-8); near(abs(s.vab('B', 'C')), 120 * Math.sqrt(3), 1e-8);
});
T('balanced wye load: neutral current is zero', () => {
  const els = [];
  [0, -120, 120].forEach((d, i) => { els.push({ type: 'V', a: 'P' + i, b: '0', v: polar(120, d) }, { type: 'R', a: 'P' + i, b: 'n', r: 12 }); });
  els.push({ type: 'R', a: 'n', b: '0', r: 0.01, id: 'N' });
  near(abs(solve(els).current('N')), 0, 1e-8);
});
T('a floating island (battery with no path to earth) still solves', () => {
  const s = solve([{ type: 'V', a: 'p', b: 'q', v: 9, z: 1 }, { type: 'R', a: 'p', b: 'q', r: 8 }]);
  ok(s.ok, 'solved'); near(s.vab('p', 'q').re, 8, 1e-8);
});
T('a node connected to nothing reads 0 V and does not break the solve', () => {
  const s = solve([{ type: 'V', a: 'p', b: '0', v: 9 }, { type: 'R', a: 'p', b: '0', r: 8 }, { type: 'R', a: 'x', b: 'y', r: 100 }]);
  ok(s.ok, 'solved'); near(abs(s.v('x')), 0, 1e-8);
});
T('random circuits: KCL holds at every node (100 circuits)', () => {
  for (let k = 0; k < 100; k++) {
    const r = rng(1000 + k), els = randomCircuit(r), omega = r() < 0.5 ? 0 : W60, s = solve(els, { omega });
    const sum = new Map(); let maxI = 0;
    for (const e of s.elements) {
      if (e.type === 'X') {
        const ip = s.currentOf(e), is = { re: -e.n * ip.re, im: -e.n * ip.im };
        for (const [n, i, sg] of [[e.a, ip, 1], [e.b, ip, -1], [e.c, is, 1], [e.d, is, -1]]) { const c = sum.get(n) ?? C(0); sum.set(n, add(c, { re: sg * i.re, im: sg * i.im })); }
        continue;
      }
      const i = s.currentOf(e); maxI = Math.max(maxI, abs(i));
      sum.set(e.a, add(sum.get(e.a) ?? C(0), i)); sum.set(e.b, sub(sum.get(e.b) ?? C(0), i));
    }
    for (const [n, i] of sum) if (n !== '0') ok(abs(i) <= 1e-7 * Math.max(1, maxI) + 1e-9, `circuit ${k}, node ${n}: currents sum to ${abs(i)}`);
  }
});
T('random circuits: complex power is conserved (Tellegen’s theorem, 100 circuits)', () => {
  for (let k = 0; k < 100; k++) {
    const r = rng(5000 + k), els = randomCircuit(r), omega = r() < 0.5 ? 0 : W60, s = solve(els, { omega });
    let tot = C(0), scale = 0;
    for (const e of s.elements) { const p = s.powerOf(e); tot = add(tot, p); scale = Math.max(scale, abs(p)); }
    ok(abs(tot) <= 1e-7 * Math.max(1, scale), `circuit ${k}: net power ${abs(tot)} of ${scale}`);
  }
});
function randomCircuit(r) {
  const n = 3 + Math.floor(r() * 5), nodes = ['0', ...Array.from({ length: n }, (_, i) => 'n' + i)], els = [];
  const pick = () => nodes[Math.floor(r() * nodes.length)];
  for (let i = 1; i < nodes.length; i++) els.push({ type: 'R', a: nodes[i], b: nodes[Math.floor(r() * i)], r: 1 + r() * 1000 });
  for (let i = 0; i < n + 2; i++) {
    let a = pick(), b = pick(); if (a === b) continue;
    const t = r();
    if (t < 0.4) els.push({ type: 'R', a, b, r: 0.5 + r() * 2000 });
    else if (t < 0.55) els.push({ type: 'L', a, b, l: 0.001 + r() * 0.5 });
    else if (t < 0.7) els.push({ type: 'C', a, b, c: 1e-6 + r() * 1e-4 });
    else if (t < 0.85) els.push({ type: 'V', a, b, v: polar(1 + r() * 200, r() * 360), z: 0.1 + r() * 5 });
    else els.push({ type: 'I', a, b, i: polar(r() * 0.5, r() * 360) });
  }
  if (r() < 0.3) els.push({ type: 'X', a: 'n0', b: '0', c: 'x1', d: 'x2', n: 0.5 + r() * 10 }, { type: 'R', a: 'x1', b: 'x2', r: 1 + r() * 100 }, { type: 'R', a: 'x2', b: '0', r: 1e3 });
  els.push({ type: 'V', a: 'n0', b: '0', v: polar(120, 0), z: 0.5 });
  return els;
}

// ---------------------------------------------------------------- meter and protection
group = 'Meter and protection';
const bench = (parts, links, meter = {}, omega = 0) => ({ omega, parts, links: links.map(([a, b], i) => ({ id: 'w' + i, a, b })), meter: { mode: 'VDC', red: null, black: null, fuseOk: true, ...meter } });
const divider = (r, meter) => bench([
  { id: 'B', kind: 'battery', v: 12, rs: 0.02 }, { id: 'R1', kind: 'resistor', r }, { id: 'R2', kind: 'resistor', r },
], [['B.+', 'R1.a'], ['R1.b', 'R2.a'], ['R2.b', 'B.-']], meter);
T('a 10 MΩ voltmeter loads a 1 MΩ divider: reads 5.71 V, not 6 V', () => {
  // 1 MΩ ∥ 10 MΩ = 0.9091 MΩ; 12 · 0.9091/1.9091 = 5.714 V
  const b = divider(1e6, { red: 'R2.a', black: 'R2.b' }); const r = read(b, simulate(b).sol);
  near(r.value, 12 * (1e6 * 1e7 / 1.1e7) / (1e6 + 1e6 * 1e7 / 1.1e7), 1e-5); // the battery and contacts add a few µV
});
T('the same meter barely loads a 1 kΩ divider: reads 6.00 V', () => {
  const b = divider(1000, { red: 'R2.a', black: 'R2.b' }); near(read(b, simulate(b).sol).value, 6, 1e-3);
});
T('ohmmeter on a dead resistor reads its value; on a live one it refuses', () => {
  const parts = [{ id: 'B', kind: 'battery', v: 12, rs: 0.02 }, { id: 'S', kind: 'switch', closed: false }, { id: 'R', kind: 'resistor', r: 100 }];
  const links = [['B.+', 'S.a'], ['S.b', 'R.a'], ['R.b', 'B.-']];
  const dead = bench(parts, links, { mode: 'OHM', red: 'R.a', black: 'R.b' });
  near(read(dead, simulate(dead).sol).value, 100, 1e-6);
  const live = bench(parts.map((p) => (p.id === 'S' ? { ...p, closed: true } : p)), links, { mode: 'OHM', red: 'R.a', black: 'R.b' });
  ok(read(live, simulate(live).sol).live, 'flags a live circuit');
});
T('ohmmeter across an open switch reads OL', () => {
  const b = bench([{ id: 'S', kind: 'switch', closed: false }], [], { mode: 'OHM', red: 'S.a', black: 'S.b' });
  ok(read(b, simulate(b).sol).ol, 'OL');
});
T('a 60 W lamp measures about 18 Ω cold, 240 Ω hot', () => {
  const b = bench([{ id: 'L', kind: 'lamp', w: 60, vr: 120 }], [], { mode: 'OHM', red: 'L.a', black: 'L.b' });
  near(read(b, simulate(b).sol).value, 240 / 13, 1e-6);
});
T('amps mode across a 12 V battery blows the meter fuse (≈100 A)', () => {
  const b = bench([{ id: 'B', kind: 'battery', v: 12, rs: 0.02 }], [], { mode: 'A', red: 'B.+', black: 'B.-' });
  const { trips } = simulate(b);
  ok(trips[0]?.kind === 'meterFuse', 'fuse blew'); near(trips[0].amps, 12 / 0.12, 1e-6); ok(!b.meter.fuseOk, 'fuse state');
});
T('amps mode in series reads the loop current', () => {
  const b = bench([{ id: 'B', kind: 'battery', v: 12, rs: 0.02 }, { id: 'L', kind: 'lamp', w: 6, vr: 12 }], [['B.+', 'L.a']], { mode: 'A', red: 'L.b', black: 'B.-' });
  near(read(b, simulate(b).sol).value, 12 / (24 + 0.02 + 0.1 + 0.005), 1e-8);
});
T('voltage across an open switch is the full source voltage', () => {
  const b = bench([{ id: 'B', kind: 'battery', v: 12, rs: 0.02 }, { id: 'S', kind: 'switch', closed: false }, { id: 'L', kind: 'lamp', w: 6, vr: 12 }],
    [['B.+', 'S.a'], ['S.b', 'L.a'], ['L.b', 'B.-']], { red: 'S.a', black: 'S.b' });
  near(read(b, simulate(b).sol).value, 12, 1e-4);
});
T('breaker curve: no trip at 100%, about 3.7 min at 135%, 60 s at 200%, one cycle at 10×', () => {
  ok(breakerTrip(20, 20) === null, '100%'); near(breakerTrip(27, 20).t, 180 / (1.35 ** 2 - 1), 1e-8);
  ok(breakerTrip(27, 20).t < 3600, 'UL 489: within an hour at 135%'); ok(breakerTrip(40, 20).t <= 120, 'UL 489: within 2 min at 200%');
  ok(breakerTrip(200, 20).why === 'magnetic', 'magnetic');
});
T('clamp around both conductors of a cable reads the net (≈0) current', () => {
  const b = { omega: W60, parts: [
    { id: 'P', kind: 'panel', rating: 15, x: 0, y: 0 },
    { id: 'C', kind: 'cable', gauge: '14', len: 50, cond: ['blk', 'wht', 'gnd'], A: { x: 0, y: 0 }, B: { x: 0, y: 0 } },
    { id: 'H', kind: 'heater', w: 1200, vr: 120 },
  ], links: [{ id: 'a', a: 'P.L', b: 'C.A.blk' }, { id: 'b', a: 'P.N', b: 'C.A.wht' }, { id: 'c', a: 'C.B.blk', b: 'H.a' }, { id: 'd', a: 'C.B.wht', b: 'H.b' }],
  meter: { mode: 'CLAMP', clamp: 'C', fuseOk: true } };
  const s = simulate(b).sol; ok(read(b, s).value < 1e-6, 'net current ≈ 0'); ok(abs(s.current('C:blk')) > 9, 'but 10 A flows');
});

// ---------------------------------------------------------------- reference tables
group = 'Reference tables';
T('copper resistance falls by about half every 3 gauges (area doubles)', () => {
  near(CU_OHMS_PER_KFT['14'] / CU_OHMS_PER_KFT['8'], 4, 0.03); near(CU_OHMS_PER_KFT['12'] / CU_OHMS_PER_KFT['6'], 4, 0.03);
});
T('Chapter 9 Table 8 resistances match a second, hand-typed copy', () => {
  const second = { '14': 3.07, '12': 1.93, '10': 1.21, '8': 0.778, '6': 0.491, '4': 0.308, '3': 0.245, '2': 0.194, '1': 0.154, '1/0': 0.122, '2/0': 0.0967, '3/0': 0.0766, '4/0': 0.0608 };
  for (const k in second) near(CU_OHMS_PER_KFT[k], second[k], 0, k);
});
T('Table 310.16 copper ampacities match a second, hand-typed copy and rise with temperature rating', () => {
  const second = { '14': [15, 20, 25], '12': [20, 25, 30], '10': [30, 35, 40], '8': [40, 50, 55], '6': [55, 65, 75], '4': [70, 85, 95], '3': [85, 100, 115], '2': [95, 115, 130], '1': [110, 130, 145], '1/0': [125, 150, 170], '2/0': [145, 175, 195], '3/0': [165, 200, 225], '4/0': [195, 230, 260] };
  for (const k in second) { ok(JSON.stringify(CU_AMPACITY[k]) === JSON.stringify(second[k]), k); ok(second[k][0] < second[k][1] && second[k][1] < second[k][2], k + ' order'); }
});
T('Table 8 copper agrees with resistivity: 12 AWG (6530 cmil) at 75 °C ≈ 1.98 Ω/kft stranded, 1.93 solid', () => {
  // ρ(20 °C) = 10.37 Ω·cmil/ft; at 75 °C × (1 + 0.00393·55) = 12.61 Ω·cmil/ft; 12.61 / 6530 cmil × 1000 = 1.93 Ω/kft
  near((10.37 * (1 + 0.00393 * 55)) / 6530 * 1000, CU_OHMS_PER_KFT['12'], 0.01);
});

lessonTests(T, { ok, setGroup: (g) => { group = g; } });

// ---------------------------------------------------------------- saves
group = 'Saves';
const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
T('a fresh profile validates and round-trips through storage', () => {
  const st = memStore(), p = Save.fresh('2026-12-26T00:00:00.000Z');
  p.lessons['1.1'] = { step: 3, done: true, wrong: 0, nearMisses: 0 };
  Save.save(p, st); const { profile, broken } = Save.load(st);
  ok(!broken, 'loads'); ok(profile.lessons['1.1'].done, 'progress kept');
});
T('definitions met are saved, and a bad definitions list is refused', () => {
  const st = memStore(), p = Save.fresh('2026-12-26T00:00:00.000Z');
  p.terms = { ohm: '1.1', milli: '1.1' };
  Save.save(p, st); ok(Save.load(st).profile.terms.milli === '1.1', 'kept');
  let threw = false; try { Save.validate({ ...p, terms: { 'Bad Key!': '1.1' } }); } catch { threw = true; }
  ok(threw, 'bad key refused');
});
T('every recorded fixture (v1) still loads', async () => {
  for (const f of ['profile-v1.json']) {
    const raw = await (await fetch(new URL('./fixtures/' + f, import.meta.url), { cache: 'no-store' })).text();
    const st = memStore(); st.setItem(Save.KEY, raw);
    const { profile, broken, error } = Save.load(st);
    ok(!broken, f + ': ' + error); ok(profile.version === Save.VERSION, 'migrated to current');
  }
});
T('export then import gives back the same profile (gzip + SHA-256)', async () => {
  const p = Save.fresh('2026-12-26T00:00:00.000Z'); p.lessons['2.3'] = { step: 2, done: false };
  const back = await Save.importBlob(await Save.exportBlob(p));
  ok(JSON.stringify(back) === JSON.stringify(p), 'identical');
});
T('a tampered export is refused by its checksum', async () => {
  const p = Save.fresh('2026-12-26T00:00:00.000Z');
  const env = JSON.parse(await new Response((await Save.exportBlob(p)).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  env.profile = env.profile.replace('"lessons":{}', '"lessons":{"1.1":{"step":3,"done":true}}');
  let msg = ''; try { await Save.importBlob(new Blob([JSON.stringify(env)])); } catch (e) { msg = e.message; }
  ok(/checksum/.test(msg), 'refused: ' + msg);
});
T('a profile that won’t load is set aside, never deleted', () => {
  const st = memStore(); st.setItem(Save.KEY, '{"format":"failover-profile","version":1,"lessons":{"x":1}}');
  const r = Save.load(st); ok(r.broken, 'flagged'); ok(st.getItem(Save.BROKEN_KEY).includes('"x"'), 'kept aside');
});
T('a profile from a newer version is refused, not mangled', () => {
  let msg = ''; try { Save.validate({ ...Save.fresh(), version: Save.VERSION + 1 }); } catch (e) { msg = e.message; }
  ok(/newer/.test(msg), msg);
});

group = 'Lab flow';
// Lesson 1.1, “Voltage is between two points”: predict closed, measure closed, predict open, measure open, predict across the switch, measure it.
const step11 = () => new Lab(TIER1.find((l) => l.id === '1.1').steps.find((st) => st.title === 'Voltage is between two points'));
T('opening the switch while answering the prediction counts for the next task', () => {
  const L = step11();
  L.probe('red', 'LP.a'); L.probe('black', 'LP.b'); L.toggle('S');
  ok(L.answerValue(12).ok, 'first prediction'); ok(L.task === 2, `measuring closed should finish at once, task ${L.task}`);
  L.toggle('S'); // open it before answering, as the prediction suggests
  ok(L.answerValue(0).ok, 'open prediction');
  ok(L.task === 4, `already open and measured: should skip to the next prediction, task ${L.task}`);
  L.probe('red', 'S.a'); L.probe('black', 'S.b'); // probes moved before answering
  ok(L.answerValue(12).ok, 'across-switch prediction');
  ok(L.done, `already measuring across the open switch: should be done, task ${L.task}`);
});
T('a task still needs its action when the circuit isn’t set up yet', () => {
  const L = step11();
  L.answerValue(12); ok(L.task === 1, 'no measurement yet');
  L.probe('red', 'LP.a'); L.probe('black', 'LP.b'); ok(L.task === 1, 'switch still open');
  L.toggle('S'); ok(L.task === 2, 'closed and measured');
  L.answerValue(0); ok(L.task === 3, 'switch is closed: must open it');
  L.toggle('S'); ok(L.task === 4, 'opened once is enough');
});

group = 'Definitions';
T('every definition has a unique id, a pattern that matches its own name, and real see-also links', () => {
  ok(Object.keys(GLOSSARY_BY_ID).length === GLOSSARY.length, 'duplicate id');
  for (const gl of GLOSSARY) {
    ok(gl.def.length > 20, gl.id + ' has no real definition');
    for (const k of gl.see ?? []) ok(GLOSSARY_BY_ID[k], `${gl.id} sees missing ${k}`);
    ok(!gl.re.global, gl.id + ' pattern must not be global');
  }
});
T('the symbols a beginner trips on are all defined', () => {
  const text = 'Ω µA 5 mA kΩ MΩ ρ θ Φ π √2 I² 120∠0° V⎓ V~ AWG RMS Hz';
  for (const id of ['ohm', 'micro', 'milli', 'kilo', 'mega', 'resistivity', 'theta', 'flux', 'pi', 'sqrt', 'squared', 'angle-notation', 'vdc', 'vac', 'awg', 'rms', 'hertz']) ok(GLOSSARY_BY_ID[id].re.test(text), id + ' does not match');
});

group = 'Calculator';
T('arithmetic, order of operations and brackets', () => {
  near(evaluate('2 + 3 × 4'), 14, 1e-12); near(evaluate('(2 + 3) × 4'), 20, 1e-12); near(evaluate('12 ÷ 470'), 12 / 470, 1e-12);
  near(evaluate('-3^2'), -9, 1e-12); near(evaluate('2^3^2'), 512, 1e-12); near(evaluate('10 − 4'), 6, 1e-12);
});
T('prefixes and units after numbers', () => {
  near(evaluate('250m'), 0.25, 1e-12); near(evaluate('4.7k'), 4700, 1e-9); near(evaluate('10M'), 1e7, 1e-6); near(evaluate('47µ'), 47e-6, 1e-15);
  near(evaluate('250mA'), 0.25, 1e-12); near(evaluate('4.7kΩ'), 4700, 1e-9); near(evaluate('12V / 470Ω'), 12 / 470, 1e-12); near(evaluate('16.7ms'), 0.0167, 1e-12);
});
T('roots, squares, π, trig in degrees and implicit multiplication', () => {
  near(evaluate('√(100² + 75.4²)'), Math.hypot(100, 75.4), 1e-9); near(evaluate('2π60 × 0.2'), 2 * Math.PI * 60 * 0.2, 1e-9);
  near(evaluate('2pi'), 2 * Math.PI, 1e-12); near(evaluate('cos(60)'), 0.5, 1e-12); near(evaluate('atan(75.4/100)'), Math.atan(0.754) * 180 / Math.PI, 1e-9);
  near(evaluate('3(4 + 1)'), 15, 1e-12); near(evaluate('2√9'), 6, 1e-12); near(evaluate('ans × 2', 21), 42, 1e-12);
});
T('mistakes get a plain explanation, not a crash', () => {
  for (const bad of ['', '2 +', '(3', '3)', '1/0', 'hello', '√(-4)']) { let msg = ''; try { evaluate(bad); } catch (e) { msg = e.message; } ok(msg.length > 5, `no message for “${bad}”`); }
  ok(show(12 / 470) === '0.0255319149', show(12 / 470)); ok(show(4700) === '4,700', show(4700)); ok(show(0.1 + 0.2) === '0.3', show(0.1 + 0.2));
});

group = 'Apprentice exam';
T('the same seed gives the same exam, a new seed new numbers', () => {
  const a = EXAM1.make(12345), b = EXAM1.make(12345), c = EXAM1.make(999);
  ok(JSON.stringify(a.map((st) => st.tasks.map((t) => t.text))) === JSON.stringify(b.map((st) => st.tasks.map((t) => t.text))), 'same seed differs');
  ok(a.some((st, i) => st.tasks.some((t, k) => t.text !== c[i].tasks[k].text)), 'different seeds gave identical exams');
});
T('every generated question is well formed, over 300 seeds', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const steps = EXAM1.make(seed * 7919);
    ok(examQuestions(steps) === 13, 'question count');
    for (const st of steps) for (const t of st.tasks) {
      ok(Number.isFinite(t.answer) && t.answer > 0, `bad answer in “${t.text}”`);
      ok(!/NaN|undefined|Infinity/.test(t.text + t.explain), `bad text: ${t.text}`);
      ok(t.unit !== undefined && st.exam === true, 'unit or exam flag missing');
    }
  }
  ok(passMark(EXAM1, 13) === 10, 'pass mark for 13 is 10');
});
T('an exam question takes one try: a wrong answer is recorded and it moves on', () => {
  const st = EXAM1.make(42)[0], L = new Lab(st), want = st.tasks[0].answer;
  L.answerValue(want * 3);
  ok(L.task === 1 && L.results[0].ok === false && L.results[0].want === want, 'wrong answer did not move on');
  L.answerValue(st.tasks[1].answer * 1.005);
  ok(L.task === 2 && L.results[1].ok === true, 'close-enough answer not accepted');
});
T('worked solutions agree with the answers they explain', () => {
  for (let seed = 1; seed <= 50; seed++) for (const st of EXAM1.make(seed)) for (const t of st.tasks) {
    const b = /<b>([\d,.]+)/.exec(t.explain);
    ok(b, 'no bold answer in the explanation'); near(parseFloat(b[1].replace(/,/g, '')), t.answer, 0.006 * t.answer);
  }
});

group = 'Journeyman exam';
T('generated over 300 seeds: well formed, 14 questions, worked answers agree', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const steps = EXAM2.make(seed * 7919);
    ok(examQuestions(steps) === 14, 'question count ' + examQuestions(steps));
    for (const st of steps) for (const t of st.tasks) {
      ok(!/NaN|undefined|Infinity/.test(t.text + t.explain), `bad text: ${t.text}`);
      if (t.type === 'predict') { ok(Number.isFinite(t.answer) && t.answer > 0, 'answer'); const b = /<b>([\d,.]+)/.exec(t.explain); ok(b, 'no bold answer: ' + t.explain); near(parseFloat(b[1].replace(/,/g, '')), t.answer, 0.006 * t.answer); }
      else ok(t.options[t.correct], 'choice');
    }
  }
  ok(JSON.stringify(EXAM2.make(77)) === JSON.stringify(EXAM2.make(77)), 'not deterministic');
});

group = 'Master exam';
T('generated over 300 seeds: well formed, 14 questions, worked answers agree', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const steps = EXAM3.make(seed * 7919);
    ok(examQuestions(steps) === 14, 'question count ' + examQuestions(steps));
    for (const st of steps) for (const t of st.tasks) {
      ok(!/NaN|undefined|Infinity/.test(t.text + t.explain), `bad text: ${t.text}`);
      if (t.type === 'predict') { ok(Number.isFinite(t.answer) && t.answer > 0, 'answer'); const b = /<b>([\d,.]+)/.exec(t.explain); ok(b, 'no bold answer: ' + t.explain); near(parseFloat(b[1].replace(/,/g, '')), t.answer, 0.006 * t.answer); }
      else ok(t.options[t.correct], 'choice');
    }
  }
  ok(JSON.stringify(EXAM3.make(77)) === JSON.stringify(EXAM3.make(77)), 'not deterministic');
});

group = 'Troubleshooting jobs';
const ENDS = { breaker: ['line', 'load'] };
const across = (L, id, mode = 'VAC') => { const k = L.part(id).kind, [a, b] = ENDS[k] ?? ['a', 'b']; L.mode(mode); L.probe('red', `${id}.${a}`); L.probe('black', `${id}.${b}`); return Math.abs(L.reading.value ?? 0); };
const faultsSeen = () => { const seen = new Map(); for (let seed = 1; seed <= 400; seed++) TROUBLE.make(seed * 7919).forEach((st, j) => { const t = st.tasks[0], key = j + ':' + t.correct; if (!seen.has(key)) seen.set(key, st); }); return seen; };
T('the seed picks every possible fault, and the same seed the same ones', () => {
  const seen = faultsSeen();
  for (const j of [0, 1, 2]) { const st = TROUBLE.make(1)[j], n = j === 0 ? 6 : j === 1 ? 6 : 4; const got = [...seen.keys()].filter((k) => k.startsWith(j + ':')).length; ok(got === n, `job ${j + 1}: ${got} of ${n} faults seen (${st.title})`); }
  ok(JSON.stringify(TROUBLE.make(5).map((s) => s.tasks[0].correct)) === JSON.stringify(TROUBLE.make(5).map((s) => s.tasks[0].correct)), 'not deterministic');
});
T('an open fault has the full voltage across it, and the good suspects almost none', () => {
  for (const [key, st] of faultsSeen()) {
    if (key.startsWith('2:')) continue;
    const t = st.tasks[0];
    t.options.forEach((o, k) => {
      if (o.part === 'G1') return;
      const L = new Lab(st), v = across(L, o.part);
      if (k === t.correct) ok(v > 110, `${st.title}, ${o.text}: ${v.toFixed(2)} V across the open part`);
      else ok(v < 2, `${st.title}, ${o.text}: ${v.toFixed(2)} V across a good part`);
    });
  }
});
T('the loose splice has volts across it; good splices hundredths', () => {
  for (const [key, st] of faultsSeen()) {
    if (!key.startsWith('2:')) continue;
    const t = st.tasks[0];
    t.options.forEach((o, k) => {
      if (o.part === 'HT') return;
      const v = across(new Lab(st), o.part);
      if (k === t.correct) ok(v > 7, `${o.text}: ${v.toFixed(2)} V`); else ok(v < 0.2, `${o.text}: ${v.toFixed(3)} V across a good splice`);
    });
    const L = new Lab(st); ok(L.ctx().V('HT.a', 'HT.b') < 114, 'heater already over 114 V with the fault');
  }
});
T('a wrong pick counts as a replaced part; the right one repairs it and the proof check passes', () => {
  for (const [, st] of faultsSeen()) {
    const L = new Lab(st), t = st.tasks[0], wrongK = (t.correct + 1) % t.options.length;
    ok(!st.tasks[1].test(L.ctx()), `${st.title}: proof check passes before the repair`);
    across(L, t.options[t.correct].part);
    L.answerDiagnose(wrongK);
    ok(L.task === 0 && L.replaced.length === 1 && /still there/.test(L.feedback), 'wrong pick not recorded');
    L.answerDiagnose(wrongK); ok(L.replaced.length === 1, 'the same wrong pick counted twice');
    L.answerDiagnose(t.correct);
    ok(L.task >= 1 && !L.part(t.options[t.correct].part).defect, 'right pick did not repair');
    ok(L.measurements() === 1, `measurements ${L.measurements()}, expected 1`);
    ok(st.tasks[1].test(L.ctx()), `${st.title}: proof check fails after the repair`);
  }
  ok(jobStars(3, 0, 5) === 3 && jobStars(6, 0, 5) === 2 && jobStars(2, 1, 5) === 2 && jobStars(9, 2, 5) === 1 && jobStars(0, 0, 5) === 2, 'job stars');
});

group = 'Challenges';
const challengeFaults = (c, seeds = 300) => { const seen = new Map(); for (let seed = 1; seed <= seeds; seed++) { const st = c.make(seed * 104729)[0]; if (!seen.has(st.tasks[0].correct)) seen.set(st.tasks[0].correct, st); } return seen; };
T('every challenge is well formed and its seed reaches every fault it can have', () => {
  const ids = new Set();
  for (const c of CHALLENGES) {
    ok(/^c\.\d+$/.test(c.id) && !ids.has(c.id), 'bad id ' + c.id); ids.add(c.id);
    const st = c.make(1)[0], t = st.tasks[0];
    ok(t.type === 'diagnose' && st.par > 0 && st.trouble, c.id + ' shape');
    const faulty = new Set(); for (let seed = 1; seed <= 300; seed++) faulty.add(c.make(seed * 104729)[0].tasks[0].correct);
    ok(faulty.size >= 2, `${c.id}: only ${faulty.size} faults over 300 seeds`);
  }
});
T('each fault shows itself to the meter, and the proof check passes only after the repair', () => {
  for (const c of CHALLENGES.filter((x) => x.level < 3)) for (const [k, st] of challengeFaults(c)) {
    const t = st.tasks[0], o = t.options[k], L = new Lab(st), part = L.part(o.part);
    ok(!st.tasks[1].test(L.ctx()), `${c.id} (${o.text}): proof check passes before the repair`);
    if (part.kind === 'recep') { ok(L.ctx().V(`${o.part}.H1`, `${o.part}.G`) < 3 && L.ctx().V(`${o.part}.N1`, `${o.part}.G`) > 110, `${c.id}: ${o.part} not reversed`); }
    else if (part.kind === 'leak') { ok(L.part('GF').tripped, 'GFCI not tripped at the start'); }
    else {
      const v = across(L, o.part);
      ok(part.defect === 'open' ? v > 110 : v > 5, `${c.id} (${o.text}): only ${v.toFixed(2)} V across the fault`);
    }
    const M = new Lab(st);
    M.answerDiagnose(k);
    if (M.part('GF')) M.toggle('GF');
    ok(st.tasks[1].test(M.ctx()), `${c.id} (${o.text}): proof check fails after the repair`);
  }
});
T('GFCI challenge: splitting the chain finds the leak with the ohmmeter', () => {
  const c = CHALLENGES.find((x) => x.id === 'c.9');
  for (const [k, st] of challengeFaults(c)) {
    const L = new Lab(st);
    // lift the hot and the neutral into R2 and R3 (lamps bridge hot to neutral, so the neutral has to come off too)
    for (const s of [2, 3]) for (const t of ['H2', 'N2']) L.removeLink(L.board.links.find((x) => x.a === `R${s - 1}.${t}`).id);
    L.mode('OHM');
    for (const s of [1, 2, 3]) {
      L.probe('red', `R${s}.H1`); L.probe('black', `R${s}.G`);
      const r = L.reading;
      if (s === k) ok(!r.ol && Math.abs(r.value - 2000) < 50, `R${s} should read 2 kΩ, read ${r.text}`); else ok(r.ol, `R${s} should read OL, read ${r.text}`);
    }
    ok(L.notes.length === 0, 'ohms on a live circuit: ' + L.notes.join());
  }
});

T('building challenges: each fault shows itself the way the explanation says, and the repair passes the proof check', () => {
  const ohm = (L, a, b) => { L.mode('OHM'); L.probe('red', a); L.probe('black', b); return L.reading; };
  const v = (L, a, b) => { L.mode('VAC'); L.probe('red', a); L.probe('black', b); return Math.abs(L.reading.value ?? 0); };
  for (const c of CHALLENGES.filter((x) => x.level === 3)) {
    const faults = challengeFaults(c, 400);
    ok(faults.size === { 'c.10': 7, 'c.11': 6, 'c.12': 2, 'c.13': 9, 'c.14': 5 }[c.id], `${c.id}: ${faults.size} faults seen`);
    for (const [k, st] of faults) {
      const o = st.tasks[0].options[k], L = new Lab(st), where = `${c.id} (${o.text})`;
      ok(!st.tasks[1].test(L.ctx()), where + ': proof passes before the repair');
      if (c.id === 'c.10') {
        L.toggle('DS'); L.toggle('OL');
        const p = L.part(o.part), [a, b] = p.kind === 'fuse' || p.kind === 'run' ? [o.part + '.a', o.part + '.b'] : [`M.${p.defect}1`, `M.${p.defect}2`];
        ok(ohm(L, a, b).ol, where + ': should read OL'); ok(!ohm(L, 'FA.a', 'FA.b').ol || o.part === 'FA', where + ': good fuse reads OL');
        ok(L.notes.length === 0, where + ': ' + L.notes.join());
      } else if (c.id === 'c.11') {
        const n = o.part.slice(1), hot = o.part[0] === 'H';
        ok(hot ? v(L, `F${n}.a`, 'PG.a') < 5 : v(L, `F${n}.b`, 'PG.a') > 250, where + ': terminals don’t show it');
      } else if (c.id === 'c.12') {
        ok(k === 0 ? v(L, 'TO.g', 'XF.G') < 3 && v(L, 'XF.G', 'XF.X0') > 100 : v(L, 'TO.g', 'XF.G') > 100 && v(L, 'XF.G', 'XF.X0') < 3, where + ': readings don’t match');
      } else if (c.id === 'c.13') {
        ok(across(L, o.part) > 8, `${where}: only ${across(L, o.part).toFixed(2)} V across`);
      } else if (c.id === 'c.14') {
        ok(o.part === 'ATS' ? v(L, 'ATS.t2', 'NB.a') > 110 && v(L, 'ATS.c', 'NB.a') < 5 : across(L, o.part) > 110, where + ': not shown');
      }
      const M = new Lab(st);
      M.answerDiagnose(k);
      if (c.id === 'c.10') M.toggle('OL');
      ok(st.tasks[1].test(M.ctx()), where + ': proof fails after the repair');
    }
  }
});

group = 'Review deck';
T('every card is well formed, over 40 sessions', () => {
  const ids = new Set(), lessons = new Set(['1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7', '1.8', '1.9', '2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '2.7', '2.8', '2.9', '2.10', '2.11', '2.12', '2.13', '2.14', '2.15', '2.16', '2.18', '3.1', '3.2', '3.3', '3.4', '3.5', '3.6', '3.7', '3.8', '3.9', '3.10', '3.12', ...[...TIER1, EXAM1, ...TIER2, TROUBLE].map((l) => l.id)]);
  for (const c of CARDS) {
    ok(!ids.has(c.id) && /^[a-z0-9-]{1,40}$/.test(c.id), 'bad or repeated id ' + c.id); ids.add(c.id);
    ok(lessons.has(c.lesson), `${c.id}: no lesson ${c.lesson}`);
    for (let s = 0; s < 40; s++) {
      const i = Deck.instance(c, s);
      ok(!/NaN|undefined|Infinity/.test(i.q + i.explain), `${c.id}: bad text ${i.q}`);
      if (i.options) ok(Number.isInteger(i.correct) && i.options[i.correct], c.id + ': bad correct');
      else { ok(Number.isFinite(i.answer) && i.answer > 0 && i.unit, `${c.id}: bad answer`); ok(Deck.check(i, i.answer * 1.01) && !Deck.check(i, i.answer * 1.1), c.id + ': tolerance'); }
    }
    if (c.make) ok(new Set(Array.from({ length: 10 }, (_, s) => Deck.instance(c, s).q)).size > 1, c.id + ': numbers never change');
  }
});
T('cards come from finished lessons, spaced by sessions, new ones a few at a time', () => {
  const p = { sessions: 1, review: {} }, done = new Set(['1.1', '1.3', '1.4', '1.5']);
  let due = Deck.dueCards(CARDS, p, done);
  ok(due.length === Deck.NEW_PER_SESSION && due.every((c) => done.has(c.lesson)), 'first session');
  const c = due[0];
  p.review[c.id] = Deck.mark(undefined, true, 1); ok(p.review[c.id][0] === 0 && p.review[c.id][1] === 2, 'right first time: box 0, next session');
  ok(!Deck.dueCards(CARDS, p, done).includes(c), 'answered card still due this session');
  p.sessions = 2; ok(Deck.dueCards(CARDS, p, done)[0] === c, 'not due next session');
  p.review[c.id] = Deck.mark(p.review[c.id], true, 2); ok(p.review[c.id][1] === 4, 'box 1 waits two sessions');
  p.review[c.id] = Deck.mark(p.review[c.id], false, 4); ok(p.review[c.id][0] === 0 && p.review[c.id][1] === 5, 'a miss goes back to box 0');
  ok(Deck.dueCards(CARDS, { sessions: 3 }, new Set()).length === 0, 'cards from unfinished lessons');
});
T('saves keep the deck and reject a bad one', () => {
  const p = Save.fresh(); p.sessions = 4; p.review = { 'ohm-i': [2, 7] };
  ok(Save.validate(JSON.parse(JSON.stringify(p))).review['ohm-i'][1] === 7, 'deck not kept');
  for (const bad of [{ sessions: -1 }, { review: [] }, { review: { 'Bad Id': [0, 1] } }, { review: { x: [0] } }, { review: { x: [1.5, 2] } }]) {
    let threw = false; try { Save.validate({ ...Save.fresh(), ...bad }); } catch { threw = true; } ok(threw, 'accepted ' + JSON.stringify(bad));
  }
});

export const extraSuites = [];
export async function run(report) {
  for (const s of extraSuites) await s(T, { near, nearRel, ok, bench, setGroup: (g) => { group = g; } });
  let passed = 0, failed = 0;
  for (const t of tests) {
    let error = null;
    try { await t.fn(); passed++; } catch (e) { failed++; error = e?.stack || String(e); }
    report({ group: t.group, name: t.name, ok: !error, error });
  }
  return { passed, failed, total: tests.length };
}
export { near, nearRel, ok, bench, ohms };
