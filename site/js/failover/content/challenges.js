// challenges.js: practical jobs you can do any time, apart from the lessons. Each one hides a fault picked from a
// seed, so a retry is a new fault. They get harder down the list: a string of lights on the bench, then house
// circuits, then (with Tier 3) building systems. Scored like the troubleshooting lesson: readings against par,
// and no good parts replaced.
import { rng } from '../engine/rng.js';
import { ac, jn, W, W60 } from './kit.js';
import { brk, run, src, step, deadLight, deadOutlets, looseSplice } from './trouble.js';
import { BUILDING_CHALLENGES } from './challenges3.js';

const one = (id, level, title, blurb, build) => ({ id, level, title, blurb, challenge: true, trouble: true, hours: { class: 0, ojt: 0 }, make: (seed) => [build(rng(seed))] });

// ---------------------------------------------------------------- bench
function seriesString(R) {
  const n = 8, k = R.int(0, n - 1);
  const parts = [ac('SRC', 30, 100, 120, 0.05, '120 V outlet')];
  const links = [];
  for (let i = 0; i < n; i++) parts.push({ id: 'B' + (i + 1), kind: 'lamp', x: 110 + i * 100, y: 40, w: 3, vr: 15, label: `bulb ${i + 1}` });
  parts.push(jn('END', 890, 240, 'end of the string'));
  links.push(W('SRC.L', 'B1.a'));
  for (let i = 1; i < n; i++) links.push(W(`B${i}.b`, `B${i + 1}.a`));
  links.push(W(`B${n}.b`, 'END.a'), W('END.a', 'SRC.N'));
  parts.find((p) => p.id === 'B' + (k + 1)).defect = 'open';
  return step({
    title: 'A string of lights is out',
    body: `<p><b>The call:</b> “The whole string went dark.” Eight 15 V bulbs in series across 120 V: one broken filament opens the loop, and every bulb goes out.</p>
<p>The open one has the full 120 V across it; every good bulb has 0 V (no current, so no drop). Checking them one at a time takes up to eight readings. Measuring from the start of the string to the middle tells you which half it’s in.</p>`,
    board: { omega: W60, w: 920, h: 300, parts, links },
    par: 4,
    tasks: [
      { type: 'diagnose', text: 'Which bulb is open?', options: parts.filter((p) => p.kind === 'lamp').map((p) => ({ text: p.label.replace(/^b/, 'B'), part: p.id })), correct: k, explain: `Bulb ${k + 1}. Real mini-light strings put a shunt in each bulb so a dead one doesn’t take out the string. When the shunt fails too, this is how you find it.` },
      { type: 'check', text: 'Replaced. Check that the string lights.', test: (L) => L.I('B1') > 0.1 },
    ],
  });
}

function parallelBank(R) {
  const n = 4, k = R.int(0, n - 1), which = R.int(0, 2);
  const parts = [ac('SRC', 30, 150, 120, 0.05, '120 V')];
  const links = [W('SRC.L', 'HB1.a'), W('SRC.N', 'NB1.a')];
  const suspects = [];
  for (let i = 1; i <= n; i++) {
    const x = 140 + (i - 1) * 175;
    parts.push(jn('HB' + i, x, 30), run('F' + i, x, 50, '14', 3, 'hot lead', { rot: 90 }), { id: 'LP' + i, kind: 'lamp', x, y: 150, rot: 90, w: 100, vr: 120, label: `lamp ${i}` }, run('N' + i, x, 250, '14', 3, 'return lead', { rot: 90 }), jn('NB' + i, x, 350));
    links.push(W(`HB${i}.a`, `F${i}.a`), W(`F${i}.b`, `LP${i}.a`), W(`LP${i}.b`, `N${i}.a`), W(`N${i}.b`, `NB${i}.a`));
    if (i > 1) links.push(W(`HB${i - 1}.a`, `HB${i}.a`), W(`NB${i - 1}.a`, `NB${i}.a`));
    suspects.push({ text: `Lamp ${i}’s hot lead`, part: 'F' + i }, { text: `Lamp ${i}`, part: 'LP' + i }, { text: `Lamp ${i}’s return lead`, part: 'N' + i });
  }
  const c = (k * 3) + which;
  parts.find((p) => p.id === suspects[c].part).defect = 'open';
  const why = ['The lamp’s hot terminal read 0 V to the neutral bus while the hot bus read 120 V: the full voltage was across the hot lead.', 'The full 120 V was across the lamp itself, so both leads are good and the lamp is open.', 'The lamp’s return terminal read 120 V to the neutral bus: it’s connected to the hot through the cold lamp and to nothing else. The full voltage was across the return lead.'][which];
  return step({
    title: 'One lamp of four is dark',
    body: `<p><b>The call:</b> “Lamp ${k + 1} doesn’t light. The others are fine.” Four lamps in parallel, each with its own hot lead and return lead from the bus bars.</p>
<p>The other lamps lighting proves the source and the buses. So the fault is in lamp ${k + 1}’s own branch: its hot lead, the lamp, or its return lead. One or two readings should do it.</p>`,
    board: { omega: W60, w: 820, h: 380, parts, links },
    par: 2,
    tasks: [
      { type: 'diagnose', text: 'What’s open?', options: suspects, correct: c, explain: why },
      { type: 'check', text: 'Fixed. All four lamps lit?', test: (L) => [1, 2, 3, 4].every((i) => L.I('LP' + i) > 0.7) },
    ],
  });
}

// ---------------------------------------------------------------- house
function reversedChain(R) {
  const k = R.int(1, 3);
  const parts = [src(), brk('CB', 60, 40, 20), jn('PG', 30, 290, 'panel ground bar')];
  const links = [W('SRC.L', 'CB.line'), W('SRC.N', 'PG.a')];
  const X = [260, 480, 700];
  for (let s = 1; s <= 3; s++) {
    const x = X[s - 1], rx = x - 110;
    parts.push({ id: 'R' + s, kind: 'recep', x, y: 40, load: 60, label: `R${s} · lamp plugged in` });
    parts.push(run('HA' + s, rx, 210, '12', 25, 'black'), run('NA' + s, rx, 250, '12', 25, 'white'), run('GA' + s, rx, 290, '12', 25, 'bare'));
    const [ph, pn, pg] = s === 1 ? ['CB.load', 'SRC.N', 'PG.a'] : [`R${s - 1}.H2`, `R${s - 1}.N2`, `R${s - 1}.G`];
    const swap = s === k;
    links.push(W(ph, `HA${s}.a`), W(pn, `NA${s}.a`), W(pg, `GA${s}.a`), W(`GA${s}.b`, `R${s}.G`));
    links.push(W(`HA${s}.b`, swap ? `R${s}.N1` : `R${s}.H1`, { id: 'xh' + s }), W(`NA${s}.b`, swap ? `R${s}.H1` : `R${s}.N1`, { id: 'xn' + s }));
  }
  const suspects = [1, 2, 3].map((s) => ({ text: `R${s}: black and white swapped on its screws`, part: 'R' + s }));
  return step({
    title: 'Reversed polarity on a chain of receptacles',
    body: `<p><b>The call:</b> the home inspector’s plug-in tester showed <b>“hot/neutral reversed”</b> at R3. Everything works: a lamp doesn’t care which way round it’s fed. But a reversed receptacle leaves a lamp’s screw shell live (NEC 200.11).</p>
<p>Someone landed the black and white the wrong way round at one receptacle, and every receptacle fed through it is reversed too. Find the first one. On a correctly wired receptacle the brass (H) screw reads 120 V to ground and the silver (N) reads about 0 V.</p>`,
    board: { omega: W60, w: 820, h: 340, parts, links },
    toggles: ['CB'], par: 3,
    tasks: [
      { type: 'diagnose', text: 'Where were the conductors swapped?', options: suspects, correct: k - 1, explain: `At R${k}: the brass screw there read about 0 V to ground and the silver 120 V, while ${k === 1 ? 'the panel feed' : `R${k - 1}`} upstream was right. Everything after R${k} inherited the swap through its brass and silver screws.`,
        repair(L) { const h = L.board.links.find((l) => l.id === 'xh' + k), n = L.board.links.find((l) => l.id === 'xn' + k); h.b = `R${k}.H1`; n.b = `R${k}.N1`; } },
      { type: 'check', text: 'Swapped back. Check R3’s brass screw reads 120 V to ground.', test: (L) => L.V('R3.H1', 'R3.G') > 110 && L.V('R3.N1', 'R3.G') < 3 },
    ],
  });
}

function threeWayFault(R) {
  const k = R.int(0, 3);
  const suspects = [
    { text: 'The first traveler (red)', part: 'T1' },
    { text: 'The second traveler (black)', part: 'T2' },
    { text: 'The switch leg to the light', part: 'SL' },
    { text: 'The neutral back from the light', part: 'NR' },
    { text: 'Switch S1', part: 'S1' },
    { text: 'Switch S2', part: 'S2' },
  ];
  const traveler = k < 2, pos = traveler ? k + 1 : R.int(1, 2);
  const parts = [
    src(), brk('CB', 60, 40, 15),
    { id: 'S1', kind: 'spdt', x: 200, y: 100, pos, label: 'S1 (by the stairs)' },
    run('T1', 340, 80, '14', 30, 'traveler · red'), run('T2', 340, 120, '14', 30, 'traveler · black'),
    { id: 'S2', kind: 'spdt', x: 480, y: 100, pos, flip: true, label: 'S2 (at the top)' },
    run('SL', 620, 100, '14', 10, 'switch leg'),
    { id: 'LP', kind: 'lamp', x: 760, y: 100, rot: 90, w: 100, vr: 120, label: 'stair light' },
    run('NR', 400, 260, '14', 40, 'neutral'),
  ];
  parts.find((p) => p.id === suspects[k].part).defect = 'open';
  const call = traveler ? '“The stair light works from some switch positions but not others. Sometimes flipping a switch does nothing.”' : '“The stair light won’t come on from either switch.”';
  const why = traveler
    ? `The ${k === 0 ? 'red' : 'black'} traveler is open. With both switches on it, there was 120 V across it and the light was off; with both on the other traveler the light worked. A traveler fault always gives exactly this: the light works in two of the four switch combinations.`
    : k === 2 ? 'The switch leg: there was 120 V on S2’s common, but none at the light. No switch position could fix that, which is the clue that it isn’t a traveler.' : 'The neutral: the light’s hot terminal read 120 V to the panel neutral, but there was nothing across the lamp. Its neutral side was sitting at 120 V too, connected to the hot through the lamp and to nothing else.';
  return step({
    title: 'A three-way that only half works',
    body: `<p><b>The call:</b> ${call}</p><p>Two three-way switches: the feed lands on S1’s common, two travelers run between the switches, and S2’s common feeds the switch leg to the light. Flip the switches (click them) as part of your testing: which combinations work is itself a measurement.</p>`,
    board: { omega: W60, w: 860, h: 320, parts, links: [W('SRC.L', 'CB.line'), W('CB.load', 'S1.c'), W('S1.t1', 'T1.a'), W('S1.t2', 'T2.a'), W('T1.b', 'S2.t1'), W('T2.b', 'S2.t2'), W('S2.c', 'SL.a'), W('SL.b', 'LP.a'), W('LP.b', 'NR.b'), W('NR.a', 'SRC.N')] },
    toggles: ['CB', 'S1', 'S2'], par: 4,
    tasks: [
      { type: 'diagnose', text: 'Find the fault.', options: suspects, correct: k, explain: why },
      { type: 'check', text: 'Repaired. Turn the light on.', test: (L) => L.I('LP') > 0.5 },
    ],
  });
}

function sharedNeutral(R) {
  const k = R.int(0, 1), mode = R.next() < 0.5 ? 'open' : 'loose', ohms = R.pick([6, 8, 12]);
  const suspects = [
    { text: 'The neutral lug at the panel', part: 'NL' },
    { text: 'The shared neutral, panel to the splice box', part: 'N1' },
    { text: 'Room A’s neutral, splice box to room A', part: 'NA' },
    { text: 'Room B’s neutral, splice box to room B', part: 'NB' },
    { text: 'Hot A', part: 'RA' },
    { text: 'Hot B', part: 'RB' },
  ];
  const parts = [
    { id: 'U', kind: 'utility', x: 40, y: 80, label: 'service' },
    brk('CBA', 200, 60, 20), brk('CBB', 200, 280, 20),
    run('RA', 340, 60, '12', 40, 'hot A · 40 ft'), run('RB', 340, 280, '12', 40, 'hot B · 40 ft'),
    run('NL', 200, 170, '12', 0.5, 'neutral lug'), run('N1', 340, 170, '12', 40, 'shared neutral · 40 ft'),
    jn('J', 470, 170, 'splice box'),
    run('NA', 520, 130, '12', 15, 'neutral A'), run('NB', 520, 210, '12', 15, 'neutral B'),
    { id: 'LA', kind: 'heater', x: 700, y: 60, rot: 90, w: 600, vr: 120, label: 'room A · 600 W of lights' },
    { id: 'LB', kind: 'heater', x: 760, y: 200, rot: 90, w: 1200, vr: 120, label: 'room B · 1,200 W' },
  ];
  Object.assign(parts.find((p) => p.id === suspects[k].part), mode === 'open' ? { defect: 'open' } : { defect: 'loose', defectR: ohms });
  return step({
    title: 'Bright lights in one room, dim in the other',
    body: `<p><b>The call:</b> “The lights in room A are much too bright and burning out, and room B’s are dim.” Rooms A and B share one neutral: a multiwire branch circuit, with hot A on one leg of the service and hot B on the other.</p>
<p>When the shared neutral opens (or gets loose), the two rooms end up in series across 240 V, and the room with the smaller load gets the larger share of the voltage. Measure each room’s voltage, then hunt along the neutral for the volts that shouldn’t be there.</p>`,
    board: { omega: W60, w: 860, h: 340, parts, links: [W('U.X1', 'CBA.line'), W('U.X2', 'CBB.line'), W('CBA.load', 'RA.a'), W('CBB.load', 'RB.a'), W('RA.b', 'LA.a'), W('RB.b', 'LB.a'), W('U.X0', 'NL.a'), W('NL.b', 'N1.a'), W('N1.b', 'J.a'), W('J.a', 'NA.a'), W('J.a', 'NB.a'), W('NA.b', 'LA.b'), W('NB.b', 'LB.b')] },
    toggles: ['CBA', 'CBB'], par: 4,
    tasks: [
      { type: 'diagnose', text: 'Where’s the neutral fault?', options: suspects, correct: k, explain: `It was ${k === 0 ? 'the lug at the panel' : 'the shared neutral run'}, ${mode === 'open' ? 'open' : `loose, with about ${ohms} Ω in it`}. Both rooms’ neutral currents pass through it, so it’s the only point that unbalances both rooms at once. A fault in neutral A or B alone would just take out (or dim) that one room. This is why multiwire circuits need handle-tied breakers (NEC 210.4(B)) and why a lost service neutral can wreck electronics all over a house.` },
      { type: 'check', text: 'Repaired. Check both rooms are close to 120 V.', test: (L) => [['LA.a', 'LA.b'], ['LB.a', 'LB.b']].every(([a, b]) => L.V(a, b) > 112 && L.V(a, b) < 125) },
    ],
  });
}

function gfciTrips(R) {
  const k = R.int(1, 3);
  const parts = [src(), brk('CB', 60, 40, 20), jn('PG', 30, 330, 'panel ground bar'),
    { id: 'GF', kind: 'gfci', x: 170, y: 40, tripped: true, label: 'GFCI (protects R1–R3)' }];
  const links = [W('SRC.L', 'CB.line'), W('SRC.N', 'PG.a'), W('CB.load', 'GF.LH'), W('SRC.N', 'GF.LN'), W('PG.a', 'GF.G')];
  const X = [380, 570, 760];
  for (let s = 1; s <= 3; s++) {
    const x = X[s - 1], rx = x - 105;
    parts.push({ id: 'R' + s, kind: 'recep', x, y: 40, load: 60, label: `R${s}${s === 3 ? ' · outdoors' : s === 2 ? ' · garage' : ' · bath'}` });
    parts.push(run('HA' + s, rx, 230, '12', 25, 'hot'), run('NA' + s, rx, 270, '12', 25, 'neutral'), run('GA' + s, rx, 310, '12', 25, 'ground'));
    parts.push({ id: 'LK' + s, kind: 'leak', x: x + 20, y: 400, r: 2000, hidden: true });
    const [ph, pn, pg] = s === 1 ? ['GF.H', 'GF.N', 'GF.G'] : [`R${s - 1}.H2`, `R${s - 1}.N2`, `R${s - 1}.G`];
    links.push(W(ph, `HA${s}.a`, { removable: true }), W(pn, `NA${s}.a`, { removable: true }), W(pg, `GA${s}.a`), W(`HA${s}.b`, `R${s}.H1`), W(`NA${s}.b`, `R${s}.N1`), W(`GA${s}.b`, `R${s}.G`));
    links.push(W(`R${s}.H1`, `LK${s}.a`, { hidden: true }), W(`LK${s}.b`, `R${s}.G`, { hidden: true }));
  }
  parts.find((p) => p.id === 'LK' + k).defect = 'leak';
  const suspects = [{ text: 'The GFCI itself is faulty', part: 'GF' }, ...[1, 2, 3].map((s) => ({ text: `R${s}’s box: the hot is leaking to ground`, part: 'LK' + s }))];
  return step({
    title: 'A GFCI that won’t stay reset',
    body: `<p><b>The call:</b> “The GFCI in the bathroom trips the moment I reset it, and the garage and outdoor outlets are dead too.” It protects R1–R3 downstream. Something is leaking current from hot to ground, a few tens of milliamps: water in a box, or a nicked conductor touching a metal box.</p>
<p>The GFCI is doing its job; the leak is the fault. With the GFCI tripped the downstream wiring is dead, so the ohmmeter is safe to use. Measure <b>hot to ground</b> at a receptacle. A clean circuit reads OL (open); a leak reads a few kΩ. But every receptacle on the chain shares the same hot, so they all read the leak. <b>Lift a hot (and its neutral) with the Wire tool</b> to split the chain, then measure each piece. Put the wires back when you’re done.</p>
<p class="muted small">On a real job you’d use an insulation-resistance tester, which tests at 500 or 1,000 V and finds leaks an ordinary ohmmeter misses.</p>`,
    board: { omega: W60, w: 880, h: 360, parts, links },
    toggles: ['CB', 'GF'], par: 5, meter: ['VAC', 'OHM', 'NCV'],
    tasks: [
      { type: 'diagnose', text: 'Which box has the leak?', options: suspects, correct: k, explain: `R${k}’s box. With the chain split, only that piece read about 2 kΩ hot to ground; everything else read OL. 120 V across 2 kΩ is 60 mA, twelve times the GFCI’s 5 mA trip level.` },
      { type: 'check', text: 'Dried out and remade. Reconnect anything you lifted, reset the GFCI, and check R3 has power.', test: (L) => !L.part('GF').tripped && [1, 2, 3].every((s) => L.V(`R${s}.H1`, `R${s}.N1`) > 110) },
    ],
    leavesOut: 'Real leaks vary with moisture and come and go. This one is a fixed 2 kΩ.',
  });
}

export const CHALLENGE_LEVELS = [
  { n: 1, name: 'Bench' },
  { n: 2, name: 'House' },
  { n: 3, name: 'Building' },
];

export const CHALLENGES = [
  one('c.1', 1, 'A string of lights', 'Eight bulbs in series, one open', seriesString),
  one('c.2', 1, 'One lamp of four', 'Find the open in one branch', parallelBank),
  one('c.3', 2, 'The hall light', 'Six suspects, one open', deadLight),
  one('c.4', 2, 'Dead receptacles', 'Open hot or open neutral, and where', deadOutlets),
  one('c.5', 2, 'Reversed polarity', 'Find the receptacle that was wired backwards', reversedChain),
  one('c.6', 2, 'A three-way that half works', 'Use the switch positions as evidence', threeWayFault),
  one('c.7', 2, 'A loose splice', 'Volts where there should be none', looseSplice),
  one('c.8', 2, 'Bright and dim rooms', 'A shared neutral gone bad', sharedNeutral),
  one('c.9', 2, 'A GFCI that won’t reset', 'Split the circuit to find a leak', gfciTrips),
  ...BUILDING_CHALLENGES,
];
