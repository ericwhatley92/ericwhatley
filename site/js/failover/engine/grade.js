// grade.js: the commissioning test for a wiring job, done the way an inspector or a commissioning tech does
// it: by testing, not by comparing your wiring to an answer key. Any wiring that behaves correctly and safely
// and meets the code rules passes, however it's arranged.
//
// spec = {
//   panel: 'P',                         the panel part (its L, N and G terminals)
//   switches: ['S'],                    switch devices to try in every combination
//   lamps: [{ id: 'LH', on: (st) => st.S }],   when each lamp should be lit, given switch states
//          { id: 'LH', flip: true }            three-way/four-way control: every flip of any switch changes it
//          { id: 'R1', recep: true }           a receptacle: always live, hot on brass (H1), neutral on silver (N1)
//          { id: 'GF', gfci: true }            a GFCI receptacle: always live at its face (H, N), fed on LINE
//   grounds: ['S.G', 'LH.G'],           metal that must be bonded to the panel's ground bar
//   cables: ['C1', 'C2'],               cables in the job (for gauge and white-conductor rules)
//   neutralAt: { label, terms: [...] }  a box where a neutral must be available (NEC 404.2(C)), if any
//   whiteAsSupply: true                 a white re-identified as the supply to a switch is expected (old switch loop)
// }
import { simulate, ohms } from './board.js';
import { abs } from './complex.js';
import { SMALL_CONDUCTOR_MAX_OCPD } from '../content/reference.js';
import { describeTime } from './protect.js';

const clone = (x) => (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)));

export function gradeBox(board0, spec) {
  const results = [];
  const add = (ok, label, detail = '', ref = '') => results.push({ ok, label, detail, ref });
  const b = clone(board0);
  b.meter = { mode: 'VAC', red: null, black: null, fuseOk: true };
  const panel = b.parts.find((p) => p.id === spec.panel);
  const G = `${spec.panel}.G`;
  const parts = (id) => b.parts.find((p) => p.id === id);
  const combos = 1 << spec.switches.length;
  const cables = (spec.cables ?? []).map(parts);
  const whiteEnds = cables.flatMap((c) => (c.cond.includes('wht') ? [`${c.id}.A.wht`, `${c.id}.B.wht`] : []));
  const whiteHot = new Map(whiteEnds.map((k) => [k, []]));

  // 1. Every switch combination: lamps on exactly when they should be, polarity right, nothing trips.
  let behaves = true, polarity = true, switchedNeutral = false, egcCurrent = 0, shorted = null;
  const hotT = (l) => (l.gfci ? `${l.id}.H` : l.recep ? `${l.id}.H1` : `${l.id}.hot`), neuT = (l) => (l.gfci ? `${l.id}.N` : l.recep ? `${l.id}.N1` : `${l.id}.neu`);
  let gfciTrip = false;
  const lit = new Map(spec.lamps.map((l) => [l.id, []]));
  for (let c = 0; c < combos; c++) {
    const st = {};
    spec.switches.forEach((id, i) => { st[id] = !!(c & (1 << i)); parts(id).closed = st[id]; });
    panel.tripped = false; panel.on = true;
    for (const p of b.parts) if (p.kind === 'gfci' || p.kind === 'breaker') p.tripped = false; // reset anything that tripped while wiring
    const { sol, trips } = simulate(b);
    const label = spec.switches.map((id) => `${id} ${st[id] ? 'on' : 'off'}`).join(', ') || 'the power on';
    if (trips.some((t) => t.kind === 'breaker' || t.kind === 'gfci')) { shorted = shorted ?? label; gfciTrip ||= !trips.some((t) => t.kind === 'breaker'); behaves = false; continue; }
    for (const l of spec.lamps) {
      const v = abs(sol.vab(hotT(l), neuT(l)));
      if (l.flip) {
        if (v > 2 && v < 108) { behaves = false; add(false, `Lamp ${l.id} is dim with ${label}`, `It gets ${v.toFixed(1)} V: it’s in series with something.`); }
        lit.get(l.id)[c] = v >= 108;
      }
      const want = l.flip ? v >= 108 : l.recep || l.gfci ? true : l.on(st);
      if (want && v < 108) { behaves = false; add(false, `Lamp ${l.id} should be on with ${label}`, `It gets ${v.toFixed(1)} V.`); }
      if (!want && v > 2) { behaves = false; add(false, `Lamp ${l.id} should be off with ${label}`, `It gets ${v.toFixed(1)} V.`); }
      const shell = abs(sol.vab(neuT(l), G));
      if (shell > 3 && (l.recep || l.gfci)) { polarity = false; add(false, `Receptacle ${l.id} has reversed polarity (${shell.toFixed(0)} V from its neutral slot to ground) with ${label}`, 'The hot (black) goes on the brass screw, the neutral (white) on the silver one. Reversed, the wide slot is live and the shell of a lamp plugged into it is hot.', '200.11'); }
      else if (shell > 3) { polarity = false; add(false, `The screw shell of ${l.id} is live (${shell.toFixed(0)} V to ground) with ${label}`, 'The shell must connect to the grounded (neutral) conductor; it’s the part a finger touches while changing a bulb.', '200.10(C), 410.90'); }
      if (!want && abs(sol.vab(hotT(l), G)) > 3) switchedNeutral = true;
    }
    for (const cab of cables) if (cab.cond.includes('gnd')) egcCurrent = Math.max(egcCurrent, abs(sol.current(`${cab.id}:gnd`)));
    for (const k of whiteEnds) whiteHot.get(k).push(abs(sol.vab(k, G)) > 30);
  }
  for (const l of spec.lamps) if (l.flip && !shorted && behaves) {
    const st = lit.get(l.id), bad = [];
    for (let c = 0; c < combos; c++) spec.switches.forEach((id, i) => { if (st[c] === st[c ^ (1 << i)]) bad.push(id); });
    if (bad.length) { behaves = false; add(false, `Flipping ${[...new Set(bad)].join(' or ')} doesn’t always change lamp ${l.id}`, 'Each switch must turn the light on or off whatever the others are doing. Check that the travelers run between the travelers (brass) of each switch, and the common (dark screw) of one takes the hot and the other the lamp.', '404.2(A)'); }
  }
  if (shorted && gfciTrip) add(false, 'The GFCI trips', `With ${shorted} the GFCI trips with nothing faulted: the current out on its hot doesn’t all come back on its neutral. A load’s neutral is probably landed on the LINE side (or on another circuit’s neutral). Everything downstream must take its hot and its neutral from the LOAD terminals.`);
  else if (shorted) add(false, 'The breaker trips', `With ${shorted} the breaker trips: there’s a short circuit somewhere (a hot touching a neutral or ground).`);
  if (behaves && !shorted) add(true, 'Works in every switch position', `${combos} combinations tried.`);
  if (switchedNeutral && !shorted) { polarity = false; add(false, 'The switch is in the neutral, not the hot', 'With the switch off the lamp is dark, but its center contact is still at 120 V to ground. Switch the ungrounded (hot) conductor.', '404.2(B)'); }
  if (polarity && behaves && !shorted) add(true, 'Polarity: shell on the neutral, switch on the hot', '', '200.10(C), 404.2(B)');
  if (egcCurrent > 0.05) add(false, 'Current flows on the grounding conductor in normal use', `${egcCurrent.toFixed(2)} A. A neutral is connected to ground somewhere other than the service. The equipment grounding conductor must carry current only during a fault.`, '250.24(B), 250.142(B)');

  // 2. Grounding: every piece of metal has a low-resistance path back to the ground bar (de-energized test).
  panel.on = false;
  for (const g of spec.grounds ?? []) {
    const r = ohms(b, g, G);
    const okG = isFinite(r) && r < 1;
    add(okG, `${g.split('.')[0]} is grounded`, okG ? `${r.toFixed(3)} Ω to the ground bar.` : 'No path to the panel’s ground bar. Connect the bare conductors together and to the green screw.', '250.4(A)(3), 250.148');
  }
  panel.on = true;

  // 3. Fault test: put the lamp's hot on its metal fixture and see whether the breaker clears it fast.
  if (behaves && !shorted && spec.lamps.length) {
    spec.switches.forEach((id) => { parts(id).closed = true; });
    panel.tripped = false;
    const l = spec.lamps[0];
    // a lamp that's off in this switch position is no test: flip a switch until it's lit
    for (let c = 0; c < combos && abs(simulate(clone(b)).sol.vab(hotT(l), neuT(l))) < 108; c++) spec.switches.forEach((id, i) => { parts(id).closed = !!((c + 1) & (1 << i)); });
    panel.tripped = false;
    for (const p of b.parts) if (p.kind === 'gfci' || p.kind === 'breaker') p.tripped = false;
    const { trips } = simulate(b, [{ type: 'R', a: hotT(l), b: `${l.id}.G`, r: 0.01, id: 'fault' }]);
    const t = trips.find((x) => x.kind === 'breaker') ?? trips.find((x) => x.kind === 'gfci');
    if (t && t.t < 0.1) add(true, `A fault to the ${l.recep || l.gfci ? 'receptacle’s grounding' : 'fixture'} ${t.kind === 'gfci' ? 'trips the GFCI' : 'trips the breaker'} at once`, `${t.amps.toFixed(0)} A of fault current, cleared in ${describeTime(t.t)}.`, '250.4(A)(5)');
    else add(false, 'A fault to the fixture would not trip the breaker quickly', t ? `It would take ${describeTime(t.t)}.` : 'The fixture would stay energized.', '250.4(A)(5)');
  }

  // 4. Code rules that aren't electrical behavior.
  for (const cab of cables) {
    const max = SMALL_CONDUCTOR_MAX_OCPD[cab.gauge];
    if (max && panel.rating > max) add(false, `${cab.gauge} AWG on a ${panel.rating} A breaker`, `${cab.gauge} AWG copper is limited to ${max} A overcurrent protection.`, '240.4(D)');
  }
  const taped = new Set(board0.taped ?? []);
  for (const [k, hot] of whiteHot) {
    if (!hot.some(Boolean)) continue;
    const always = hot.every(Boolean);
    if (!taped.has(k)) add(false, `A white conductor is used as a hot and isn’t re-identified (${k.split('.')[0]}, ${k.split('.')[1] === 'A' ? 'first' : 'second'} end)`, 'A white conductor used as an ungrounded conductor in a cable must be re-identified (black or red tape, paint) wherever it’s visible.', '200.7(C)');
    if (!always) add(false, 'The white conductor is the switched return', 'In a switch loop, the re-identified white may supply the switch, but the return from the switch to the light must be a colored conductor.', '200.7(C)(1)');
  }
  if (spec.neutralAt) {
    const found = spec.neutralAt.terms.some((t) => connected(board0, t, `${spec.panel}.N`));
    add(found, `A neutral is available in the ${spec.neutralAt.label}`, found ? '' : 'Lighting switch boxes generally need a grounded (neutral) conductor for future smart switches and occupancy sensors (with exceptions).', '404.2(C)');
  }
  for (const l of board0.links) if (l.pigtail) { /* spliced automatically; nothing to flag */ }

  const pass = results.every((r) => r.ok);
  return { pass, results };
}

// Are two terminals joined by conductors and splices alone (not through a load or a switch)?
export function connected(board, from, to) {
  const adj = new Map();
  const edge = (a, b) => { (adj.get(a) ?? adj.set(a, []).get(a)).push(b); (adj.get(b) ?? adj.set(b, []).get(b)).push(a); };
  for (const l of board.links) edge(l.a, l.b);
  for (const p of board.parts) if (p.kind === 'cable') for (const c of p.cond) edge(`${p.id}.A.${c}`, `${p.id}.B.${c}`);
  const seen = new Set([from]), q = [from];
  while (q.length) { const x = q.shift(); if (x === to) return true; for (const y of adj.get(x) ?? []) if (!seen.has(y)) { seen.add(y); q.push(y); } }
  return false;
}
