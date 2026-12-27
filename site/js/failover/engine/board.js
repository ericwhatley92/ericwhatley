// board.js: a bench (or a house) as plain data, compiled to a netlist and solved, with the meter as one more
// element in the circuit and protective devices allowed to trip.
//
// board = { omega, parts: [...], links: [{ id, a, b, fixed }], meter: { mode, red, black, fuseOk, clamp } }
// Terminal keys are "partId.terminal". Links are the wires (or wire-nut splices) you add between terminals.
import { solve } from './mna.js';
import { C, abs, sub, add } from './complex.js';
import { KINDS, CONTACT, termsOf } from './parts.js';
import { breakerTrip, METER_FUSE_AMPS, GFCI_TRIP_AMPS, GFCI_TRIP_TIME } from './protect.js';

export const METER = {
  VDC: { label: 'V⎓', name: 'DC volts', z: 10e6, unit: 'V' },
  VAC: { label: 'V~', name: 'AC volts', z: 10e6, unit: 'V' },
  LOZ: { label: 'LoZ', name: 'Low-impedance AC volts', z: 3000, unit: 'V' },
  A: { label: 'A', name: 'Amps', z: 0.1, unit: 'A' },
  OHM: { label: 'Ω', name: 'Ohms and continuity', z: 10e6, unit: 'Ω' }, // 10 MΩ while it checks for voltage
  CLAMP: { label: 'Clamp', name: 'Clamp ammeter', unit: 'A' },
  NCV: { label: 'NCV', name: 'Non-contact voltage tester', unit: '' },
};
export const OHM_TEST_AMPS = 1e-3;
export const LIVE_LIMIT = 0.5; // volts across the probes above which an ohmmeter reading means nothing

export function compile(board, { ohm = false, protect = null, window = null } = {}) {
  const elements = [];
  const ctx = { omega: ohm ? 0 : board.omega, ohm, protect, window };
  for (const p of board.parts) {
    const k = KINDS[p.kind];
    k.build(p, ctx, (e) => elements.push(e), (t) => `${p.id}.${t}`, (n) => `${p.id}#${n}`);
  }
  for (const l of board.links) elements.push({ type: 'R', a: l.a, b: l.b, r: l.r ?? CONTACT, id: l.id });
  return elements;
}

function meterElement(board) {
  const m = board.meter;
  if (!m || !m.red || !m.black || m.red === m.black) return null;
  const spec = METER[m.mode];
  if (!spec?.z) return null;
  if (m.mode === 'A' && !m.fuseOk) return null;
  return { type: 'R', a: m.red, b: m.black, r: spec.z, id: 'meter' };
}

// Solve, let protective devices act, solve again, until nothing else trips. Mutates part.tripped and
// meter.fuseOk, which is the point: a tripped breaker stays tripped until you reset it.
export function simulate(board, extra = []) {
  const trips = [];
  let sol;
  for (let iter = 0; iter < 16; iter++) {
    const protects = [], windows = [];
    // window(s): a part in a transient state that lasts s seconds (a motor accelerating); devices that would take
    // longer than that to trip don't, because the state is over first
    const els = compile(board, { protect: (x) => protects.push(x), window: (s) => windows.push(s) });
    const horizon = windows.length ? Math.min(...windows) : Infinity;
    const me = meterElement(board);
    if (me) els.push(me);
    els.push(...extra);
    sol = solve(els, { omega: board.omega });
    // parts whose model depends on the solution (a motor that stalls when it loses a line) settle first
    let changed = false;
    for (const p of board.parts) if (KINDS[p.kind].adapt?.(p, sol)) changed = true;
    if (changed && iter < 15) continue;
    if (me && board.meter.mode === 'A') {
      const amps = abs(sol.current('meter'));
      if (amps > METER_FUSE_AMPS) { board.meter.fuseOk = false; trips.push({ kind: 'meterFuse', amps }); continue; }
    }
    let best = null;
    const cands = [];
    for (const p of protects) {
      if (p.gfci) {
        // hot out minus neutral back: in normal use they're equal and opposite around the loop
        const leak = abs(sub(sol.current(p.id), sol.current(p.gfci)));
        if (leak >= GFCI_TRIP_AMPS && (!best || GFCI_TRIP_TIME < best.t)) best = { t: GFCI_TRIP_TIME, why: 'ground fault', part: p.part, amps: leak, gfci: true };
        continue;
      }
      const amps = abs(sol.current(p.id));
      const tr = breakerTrip(amps, p.rating, p.thermalOnly);
      if (tr && tr.t <= horizon) { cands.push({ ...tr, part: p.part, amps }); if (!best || tr.t < best.t) best = cands[cands.length - 1]; }
    }
    if (!best) break;
    // Devices that both trip within the same cycle (two breakers in series, both past their instantaneous pickup)
    // both open: nothing makes one wait for the other. That's a lack of selective coordination.
    const hit = best.gfci ? [best] : cands.filter((c) => c.t <= best.t * 1.001);
    const seen = new Set();
    for (const h of hit) {
      if (seen.has(h.part)) continue;
      seen.add(h.part);
      h.part.tripped = true;
      trips.push({ kind: h.gfci ? 'gfci' : 'breaker', id: h.part.id, t: h.t, why: h.why, amps: h.amps, rating: h.part.rating });
    }
  }
  return { sol, trips };
}

// Resistance between two terminals as an ohmmeter would see it: sources become their internal resistance,
// lamps are cold, and the meter pushes 1 mA through whatever is between its probes.
export function ohms(board, a, b) {
  const els = compile(board, { ohm: true });
  els.push({ type: 'I', a: b, b: a, i: OHM_TEST_AMPS, id: 'ohm' });
  const s = solve(els, { omega: 0 });
  return s.vab(a, b).re / OHM_TEST_AMPS;
}

// Net current through the jaws of a clamp meter placed around a part (a cable: all its conductors at once).
export function clampAmps(board, sol, id) {
  const p = board.parts.find((x) => x.id === id);
  if (p?.kind === 'cable') return abs(p.cond.reduce((s, c) => add(s, sol.current(`${p.id}:${c}`)), C(0)));
  return abs(sol.current(id));
}

export function read(board, sol) {
  const m = board.meter, w = board.omega;
  const r = { mode: m.mode, value: null, text: '', note: '' };
  if (m.mode === 'CLAMP') {
    if (!m.clamp) { r.text = '—'; r.note = 'Click a wire run or cable to clamp around it.'; return r; }
    r.value = clampAmps(board, sol, m.clamp);
    if (w === 0) { r.value = 0; r.note = 'This clamp reads AC only (most do; DC clamps use a Hall-effect sensor).'; }
    r.text = fmt(r.value, 'A'); return r;
  }
  if (m.mode === 'NCV') {
    if (!m.red) { r.text = '—'; r.note = 'Touch the tester’s tip to a terminal (red probe).'; return r; }
    const v = abs(sol.v(m.red));
    r.value = w > 0 && v > 40 ? 1 : 0;
    r.text = r.value ? '🔊 BEEP' : '· quiet ·';
    if (w === 0) r.note = 'Non-contact testers sense a changing electric field, so they never detect DC.';
    return r;
  }
  if (!m.red || !m.black) { r.text = '—'; r.note = 'Place both probes.'; return r; }
  const v = sol.vab(m.red, m.black);
  if (m.mode === 'VDC') {
    r.value = w === 0 ? v.re : 0;
    if (w > 0) r.note = 'AC circuit: a DC voltmeter averages a sine to zero. Switch to V~.';
  } else if (m.mode === 'VAC' || m.mode === 'LOZ') {
    r.value = w > 0 ? abs(v) : 0;
    if (w === 0) r.note = 'DC circuit: an AC voltmeter blocks DC. Switch to V⎓.';
  } else if (m.mode === 'A') {
    if (!m.fuseOk) { r.value = 0; r.text = 'fuse ✗'; r.note = 'The meter’s current fuse is blown. Replace it before measuring current.'; return r; }
    const i = sol.current('meter');
    r.value = w === 0 ? i.re : abs(i);
  } else if (m.mode === 'OHM') {
    if (abs(v) > LIVE_LIMIT) {
      r.live = true; r.text = '⚠ LIVE'; r.note = 'There is voltage across the probes. An ohmmeter reading on a live circuit means nothing, and on mains it can destroy the meter. De-energize first.';
      return r;
    }
    const R = ohms(board, m.red, m.black);
    if (R > 40e6 || !isFinite(R)) { r.ol = true; r.value = Infinity; r.text = 'OL'; r.note = 'Over limit: an open circuit (or more than 40 MΩ).'; return r; }
    r.value = R; r.beep = R < 30;
    r.text = fmt(R, 'Ω') + (r.beep ? ' 🔊' : '');
    return r;
  }
  const res = METER[m.mode].unit === 'A' ? 1e-7 : 1e-4; // an autoranging DMM's finest step: 0.1 µA, 0.1 mV
  const shown = Math.round(r.value / res) * res;
  r.text = shown === 0 ? (METER[m.mode].unit === 'A' ? '0.0 µA' : '0.0 mV') : fmt(shown, METER[m.mode].unit);
  return r;
}

export function fmt(x, unit) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  if (!isFinite(x)) return 'OL';
  const a = Math.abs(x);
  const pre = a >= 1e6 ? ['M', 1e6] : a >= 1e3 && unit !== 'V' ? ['k', 1e3] : a >= 1 || a === 0 ? ['', 1] : a >= 1e-3 ? ['m', 1e-3] : ['µ', 1e-6];
  const y = x / pre[1];
  const digits = Math.abs(y) >= 100 ? 1 : Math.abs(y) >= 10 ? 2 : 3;
  return `${y.toFixed(digits)} ${pre[0]}${unit}`;
}

export const allTerms = (board) => board.parts.flatMap((p) => termsOf(p).map((t) => ({ ...t, key: `${p.id}.${t.t}`, part: p })));
export const termPos = (board, key) => allTerms(board).find((t) => t.key === key);
export { sub };
