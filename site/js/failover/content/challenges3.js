// challenges3.js: the Building level of the challenges. Three-phase and commercial service calls, each with a
// hidden fault picked from a seed. Uses the Tier 3 parts (src3, motor3, brk3, contactor, fuse, xfmr3).
import { rng } from '../engine/rng.js';
import { ac, jn, W, W60 } from './kit.js';
import { brk, run, step } from './trouble.js';

const one = (id, title, blurb, build) => ({ id, level: 3, title, blurb, challenge: true, trouble: true, hours: { class: 0, ojt: 0 }, make: (seed) => [build(rng(seed))] });
const src3 = (vph, label) => ({ id: 'SRC', kind: 'src3', x: 40, y: 60, vph, z: 0.005, label });
const PH = ['A', 'B', 'C'];

// ---------------------------------------------------------------- a motor that hums and won't start
function motorWontStart(R) {
  const k = R.int(0, 6), pole = R.pick(PH);
  const parts = [
    src3(277, '480Y/277 V'),
    { id: 'DS', kind: 'brk3', x: 170, y: 60, rating: 60, on: true, label: 'disconnect' },
    ...PH.map((ph, i) => ({ id: 'F' + ph, kind: 'fuse', x: 290, y: 60 + 40 * i, rating: 25, label: `fuse ${ph}` })),
    { id: 'M', kind: 'contactor', x: 420, y: 60, closed: true, label: 'contactor' },
    { id: 'OL', kind: 'brk3', x: 540, y: 60, rating: 15.3, olr: true, on: true, tripped: true, label: 'overloads 15.3 A' },
    ...PH.map((ph, i) => run('R' + ph, 660, 60 + 40 * i, '12', 80, `lead ${ph}`)),
    { id: 'MOT', kind: 'motor3', x: 800, y: 60, hp: 10, vll: 460, eff: 0.9, pf: 0.85, lr: 6, label: 'pump · 10 hp' },
  ];
  const links = [...PH.map((ph) => W('SRC.' + ph, `DS.${ph}1`)), ...PH.map((ph) => W(`DS.${ph}2`, `F${ph}.a`)), ...PH.map((ph) => W(`F${ph}.b`, `M.${ph}1`)),
    ...PH.map((ph) => W(`M.${ph}2`, `OL.${ph}1`)), ...PH.map((ph) => W(`OL.${ph}2`, `R${ph}.a`)), ...PH.map((ph) => W(`R${ph}.b`, `MOT.${ph}`))];
  const suspects = [...PH.map((ph) => ({ text: `Fuse ${ph}`, part: 'F' + ph })), { text: 'The contactor (a burned contact)', part: 'M' }, ...PH.map((ph) => ({ text: `Lead ${ph} to the motor`, part: 'R' + ph }))];
  const bad = suspects[k].part;
  parts.find((p) => p.id === bad).defect = bad === 'M' ? pole : 'open';
  const why = k < 3 ? `Fuse ${PH[k]} had blown, though it looked fine. With the disconnect open, it read OL across it while the other two read about 0 Ω.`
    : k === 3 ? `The contactor’s ${pole} contact had burned open: OL across that pole with the contactor pulled in, near 0 Ω across the others.`
      : `Lead ${PH[k - 4]} was open between the starter and the motor: OL from the overload’s load terminal to the motor terminal on that phase.`;
  return step({
    title: 'The pump hums and won’t start',
    body: `<p><b>The call:</b> “The pump motor hums, doesn’t turn, and trips its overloads. We’ve reset them twice.” A three-phase motor that hums and won’t start has lost one of its three lines: it’s <b>single-phasing</b>. Resetting the overloads again just cooks it.</p>
<p>Lock it out first: open the disconnect. Then use the ohmmeter. With the overloads reset (they stay reset with the power off), phase-to-phase from the disconnect’s load side reads through both fuses, both contactor poles, both overloads, both leads and two motor windings: about 1 Ω if that pair is whole. Find the pair that reads open, then split it.</p>`,
    board: { omega: W60, w: 940, h: 340, parts, links },
    toggles: ['DS', 'M', 'OL'], par: 5,
    tasks: [
      { type: 'diagnose', text: 'What’s open?', options: suspects, correct: k, explain: why + ' On a real job, also find out why a fuse blew before you replace it.' },
      { type: 'check', text: 'Repaired. Close the disconnect, make sure the overloads are reset and the contactor is in, and check the motor runs.', test: (L) => L.I('MOT:A') > 9 && L.I('MOT:A') < 16 && !L.part('MOT').stalled },
    ],
    leavesOut: 'A real motor starter has a control circuit (a coil, start and stop buttons, the overload contact). Here you push the contactor in by hand.',
  });
}

// ---------------------------------------------------------------- 277 V lighting
function lights277(R) {
  const k = R.int(2, 4), neutral = R.next() < 0.5;
  const X = [360, 500, 640, 780];
  const parts = [src3(277, '480Y/277 V panel'), brk('CB', 150, 60, 20), jn('PG', 120, 390, 'panel ground bar')];
  const links = [W('SRC.A', 'CB.line'), W('SRC.N', 'PG.a')];
  for (let i = 1; i <= 4; i++) {
    const x = X[i - 1];
    parts.push(run('H' + i, x - 115, 60, '12', 30, `hot to ${i}`), jn('HJ' + i, x, 60), { id: 'F' + i, kind: 'heater', x, y: 150, rot: 90, w: 220, vr: 277, label: `fixture ${i}` }, jn('NJ' + i, x, 320), run('N' + i, x - 115, 320, '12', 30, `neutral to ${i}`));
    links.push(W(i === 1 ? 'CB.load' : `HJ${i - 1}.a`, `H${i}.a`), W(`H${i}.b`, `HJ${i}.a`), W(`HJ${i}.a`, `F${i}.a`), W(`F${i}.b`, `NJ${i}.a`), W(`NJ${i}.a`, `N${i}.b`), W(i === 1 ? 'SRC.N' : `NJ${i - 1}.a`, `N${i}.a`));
  }
  parts.find((p) => p.id === (neutral ? 'N' : 'H') + k).defect = 'open';
  const suspects = [1, 2, 3, 4].flatMap((i) => [{ text: `The hot run to fixture ${i}`, part: 'H' + i }, { text: `The neutral run to fixture ${i}`, part: 'N' + i }]);
  const c = (k - 1) * 2 + (neutral ? 1 : 0);
  return step({
    title: 'Half a row of lights is out',
    body: `<p><b>The call:</b> “The office lights from fixture ${k} on are dark.” A 277 V lighting circuit: one phase of a 480Y/277 V system to neutral, daisy-chained fixture to fixture. Fixtures 1 to ${k - 1} work, so the fault is at fixture ${k}’s feed: its hot or its neutral.</p>
<p><b>277 V is far more dangerous than 120 V.</b> Same method, more care. Measure across fixture ${k}, then each of its terminals to the panel ground bar. A hot terminal should read 277 V to ground; a neutral terminal near 0.</p>`,
    board: { omega: W60, w: 880, h: 410, parts, links },
    toggles: ['CB'], par: 3,
    tasks: [
      { type: 'diagnose', text: 'What’s open?', options: suspects, correct: c, explain: neutral ? `The neutral to fixture ${k}. Its neutral terminal read 277 V to ground: connected to the hot through the cold fixtures and to nothing else. An open neutral leaves the fixture’s “neutral” wire live, which surprises people who only check the hot.` : `The hot to fixture ${k}. Its hot terminal read 0 V to ground, while fixture ${k - 1}’s read 277 V.` },
      { type: 'check', text: 'Repaired. Check fixture 4 has 277 V.', test: (L) => L.V('F4.a', 'F4.b') > 265 },
    ],
  });
}

// ---------------------------------------------------------------- a transformer with no bond
function noBond(R) {
  const k = R.int(0, 1);
  const parts = [
    src3(277, '480Y/277 V'),
    { id: 'XF', kind: 'xfmr3', x: 200, y: 60, kva: 45, vp: 480, vs: 208, pctZ: 5, label: '45 kVA' },
    brk('CB', 400, 40, 20),
    run('RH', 520, 40, '12', 40, 'hot · 40 ft'), run('RN', 520, 200, '12', 40, 'neutral'), run('RG', 520, 280, '12', 40, 'equipment ground'),
    { id: 'TO', kind: 'toaster', x: 700, y: 40, w: 1200, vr: 120, fault: true, label: 'coffee maker (metal case)' },
  ];
  const links = [W('SRC.A', 'XF.H1'), W('SRC.B', 'XF.H2'), W('SRC.C', 'XF.H3'), W('XF.X1', 'CB.line'), W('CB.load', 'RH.a'), W('RH.b', 'TO.h'), W('TO.n', 'RN.b'), W('RN.a', 'XF.X0'), W('TO.g', 'RG.b'), W('RG.a', 'XF.G')];
  parts.find((p) => p.id === (k === 0 ? 'XF' : 'RG')).defect = k === 0 ? 'nobond' : 'open';
  const suspects = [
    { text: 'The transformer’s system bonding jumper is missing', part: 'XF' },
    { text: 'The equipment grounding conductor is open', part: 'RG' },
    { text: 'The transformer’s grounding electrode conductor', part: 'GEC' },
    { text: 'The breaker is faulty', part: 'CB' },
  ];
  return step({
    title: 'A tingle from the coffee maker',
    body: `<p><b>The call:</b> “Someone got a shock off the coffee maker in the break room.” Its hot has rubbed through onto the metal case, and the 20 A breaker hasn’t tripped. The circuit comes from a floor transformer, 480 V to 208Y/120 V.</p>
<p>For the breaker to trip, fault current has to get from the case back to the transformer’s X0. That path is the equipment grounding conductor, then the system bonding jumper from the enclosure to X0. One of them is missing. Measure the case to the transformer’s enclosure (G), and the enclosure to X0.</p>`,
    board: { omega: W60, w: 860, h: 360, parts, links },
    toggles: ['CB'], par: 3,
    tasks: [
      { type: 'diagnose', text: 'Why didn’t the breaker trip?', options: suspects, correct: k, explain: k === 0 ? 'No system bonding jumper. The case read 0 V to the enclosure (the ground wire is fine), but the enclosure read 120 V to X0: nothing joins them. NEC 250.30(A) requires the bond for a separately derived system. The grounding electrode conductor is there and doesn’t help: earth is no path back to X0.' : 'The equipment grounding conductor was open. The case read 120 V to the transformer enclosure, and the enclosure read 0 V to X0 (the bond is in). Without the ground wire, nothing carries the fault current back.' },
      { type: 'check', text: 'Repaired. With the fault still on the case, does the breaker trip now?', test: (L) => L.part('CB').tripped || L.trips.some((t) => t.id === 'CB') },
    ],
  });
}

// ---------------------------------------------------------------- one low phase at a subpanel
function lowPhase(R) {
  const k = R.int(0, 8), ph = k % 3, ohms = R.pick([0.3, 0.4, 0.5]);
  const parts = [src3(120, '208Y/120 V main')];
  const links = [];
  PH.forEach((p, i) => {
    const y = 60 + 40 * i;
    parts.push(run('LM' + p, 170, y, '2/0', 0.5, `main lug ${p}`), run('FD' + p, 300, y, '2/0', 200, `feeder ${p} · 200 ft`), run('LS' + p, 430, y, '2/0', 0.5, `sub lug ${p}`), { id: 'H' + p, kind: 'heater', x: 600 + 90 * i, y: 220, rot: 90, w: 6000, vr: 120, label: `${p}–N 6 kW` });
    links.push(W('SRC.' + p, `LM${p}.a`), W(`LM${p}.b`, `FD${p}.a`), W(`FD${p}.b`, `LS${p}.a`), W(`LS${p}.b`, `H${p}.a`), W(`H${p}.b`, 'NJ.a'));
  });
  parts.push(run('RN', 300, 180, '2/0', 200, 'neutral · 200 ft'), jn('NJ', 690, 380, 'subpanel neutral bar'));
  links.push(W('SRC.N', 'RN.a'), W('RN.b', 'NJ.a'));
  const kinds = ['LM', 'FD', 'LS'], names = ['The main lug', 'The feeder conductor', 'The subpanel lug'];
  const suspects = kinds.flatMap((kd, j) => PH.map((p) => ({ text: `${names[j]}, phase ${p}`, part: kd + p })));
  const j = Math.floor(k / 3), i = ph, c = k; // suspects run lug, feeder, lug, each A, B, C
  Object.assign(parts.find((p) => p.id === kinds[j] + PH[i]), { defect: 'loose', defectR: ohms });
  return step({
    title: 'One phase is low at the subpanel',
    body: `<p><b>The call:</b> “Everything on phase ${PH[ph]} at the back subpanel runs slow and dim.” A 200 ft feeder in 2/0 copper carries about 50 A per phase. A healthy feeder drops a couple of volts; something on phase ${PH[ph]} is dropping much more.</p>
<p>A loose lug is a resistance in series, and with 50 A through it, it has volts across it. Measure the drop across each piece of phase ${PH[ph]}: the main lug, the feeder, the subpanel lug. Compare with another phase. (On a real job you’d also take an infrared picture: a loose lug runs hot.)</p>`,
    board: { omega: W60, w: 860, h: 400, parts, links },
    par: 3, meter: ['VAC', 'CLAMP'],
    tasks: [
      { type: 'diagnose', text: 'Where’s the high resistance?', options: suspects, correct: c, explain: `${names[j]} on phase ${PH[i]}, with about ${ohms} Ω in it: at 50 A that’s ${Math.round(ohms * 45)} V or so across a connection that should drop millivolts, and ${Math.round(ohms * 45 * 45)} W of heat in one lug. Loose lugs start fires. Torque connections to the manufacturer’s value (NEC 110.14(D)).` },
      { type: 'check', text: 'Torqued. Check phase ' + PH[ph] + ' at the subpanel reads close to 120 V.', test: (L) => L.V(`H${PH[ph]}.a`, `H${PH[ph]}.b`) > 114 },
    ],
  });
}

// ---------------------------------------------------------------- the generator runs, the lights don't
function genNoLights(R) {
  const k = R.int(1, 5);
  const parts = [
    ac('UT', 30, 40, 120, 0.05, 'utility'), { id: 'UB', kind: 'breaker', x: 120, y: 40, rating: 100, on: false, label: 'utility main (outage)' }, run('NR', 250, 40, '6', 50, 'normal feed'),
    ac('GEN', 30, 220, 120, 0.2, 'generator · running'), brk('GB', 120, 220, 60), run('GR', 250, 220, '6', 100, 'generator feeder'),
    { id: 'ATS', kind: 'spdt', x: 400, y: 130, flip: true, pos: 2, label: 'transfer switch · EMERGENCY' },
    run('ER', 520, 130, '12', 120, 'emergency circuit'), { id: 'EL', kind: 'heater', x: 700, y: 130, rot: 90, w: 500, vr: 120, label: 'egress lights' },
    run('EN', 520, 320, '12', 120, 'neutral'), jn('NB', 400, 320, 'neutral bar'),
  ];
  const links = [W('UT.L', 'UB.line'), W('UB.load', 'NR.a'), W('NR.b', 'ATS.t1'), W('GEN.L', 'GB.line'), W('GB.load', 'GR.a'), W('GR.b', 'ATS.t2'), W('ATS.c', 'ER.a'), W('ER.b', 'EL.a'), W('EL.b', 'EN.b'), W('EN.a', 'NB.a'), W('UT.N', 'NB.a'), W('GEN.N', 'NB.a')];
  const suspects = [
    { text: 'The generator itself', part: 'GEN' },
    { text: 'The generator breaker (contacts failed)', part: 'GB' },
    { text: 'The generator feeder', part: 'GR' },
    { text: 'The transfer switch (stuck on normal)', part: 'ATS' },
    { text: 'The emergency circuit’s hot', part: 'ER' },
    { text: 'The emergency circuit’s neutral', part: 'EN' },
  ];
  parts.find((p) => p.id === suspects[k].part).defect = k === 3 ? 'stuck' : 'open';
  const why = [
    '', 'The generator breaker: its line side read 120 V to neutral, its load side nothing, with the handle on.',
    'The generator feeder: 120 V at the breaker’s load side, nothing at the transfer switch’s emergency terminal.',
    'The transfer switch: 120 V on its emergency terminal, but its output followed the dead normal side. Its panel said EMERGENCY; its contacts hadn’t moved. Transfer switches must be tested regularly under load for exactly this reason (NEC 700.3).',
    'The emergency circuit’s hot: 120 V at the transfer switch output, nothing at the lights.',
    'The neutral: the lights’ neutral terminal read 120 V to the neutral bar.',
  ][k];
  return step({
    title: 'The generator runs; the egress lights don’t',
    body: `<p><b>The call:</b> “Power’s out, the generator started, the transfer switch says EMERGENCY, and the exit-path lights are still dark.” An <b>automatic transfer switch</b> moves the emergency loads from the utility to the generator when the utility fails.</p>
<p>Work from the generator toward the lights, or split it in the middle at the transfer switch: its emergency terminal (t2), and its output (c), each to the neutral bar.</p>`,
    board: { omega: W60, w: 860, h: 380, parts, links },
    par: 3,
    tasks: [
      { type: 'diagnose', text: 'What failed?', options: suspects, correct: k, explain: why },
      { type: 'check', text: 'Repaired. Are the egress lights on?', test: (L) => L.I('EL') > 3 },
    ],
  });
}

export const BUILDING_CHALLENGES = [
  one('c.10', 'The pump won’t start', 'A three-phase motor single-phasing', motorWontStart),
  one('c.11', 'Half a row of lights', 'A 277 V lighting circuit', lights277),
  one('c.12', 'A tingle from the coffee maker', 'Why didn’t the breaker trip?', noBond),
  one('c.13', 'One low phase', 'High resistance on a feeder', lowPhase),
  one('c.14', 'Dark egress lights', 'Generator, transfer switch, circuit', genNoLights),
];
