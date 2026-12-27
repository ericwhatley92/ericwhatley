// tier3.js: Master, part 1 (P4): three-phase power, three-phase loads, feeders, building transformers and
// motors. NEC references are to the 2023 edition.
import { jn, W, W60, nearly, probes } from './kit.js';
import { motorFLA } from '../engine/parts.js';

const none = { parts: [], links: [] };
const Q = (text, unit, answer, explain, tol = 0.02) => ({ type: 'predict', text, unit, answer, tol, explain });
const C = (text, options, correct, explain) => ({ type: 'choice', text, options, correct, explain });
const src3 = (id, x, y, vph, label) => ({ id, kind: 'src3', x, y, vph, z: 0.005, label });
const run = (id, x, y, gauge, len, label, extra = {}) => ({ id, kind: 'run', x, y, gauge, len, intact: true, label, ...extra });
const heater = (id, x, y, w, vr, label) => ({ id, kind: 'heater', x, y, rot: 90, w, vr, label });
const vac = (L, a, b, lo, hi) => L.find((e) => e.mode === 'VAC' && probes(e, a, b) && e.value >= lo && e.value <= hi);
const clamp = (L, id, lo, hi = Infinity, cond = () => true) => L.find((e) => e.mode === 'CLAMP' && e.clamp === id && e.value >= lo && e.value <= hi && cond(e));
const S3 = Math.sqrt(3);

// ---------------------------------------------------------------- 3.1 three-phase power
const wyeBoard = () => ({
  omega: W60, w: 720, h: 400,
  parts: [
    src3('SRC', 40, 60, 120, '208Y/120 V service'),
    run('RA', 200, 60, '10', 30, 'A'), run('RB', 200, 100, '10', 30, 'B'), run('RC', 200, 140, '10', 30, 'C'), run('RN', 200, 180, '10', 30, 'neutral'),
    heater('HA', 380, 240, 2400, 120, 'A to N'), heater('HB', 480, 240, 2400, 120, 'B to N'), heater('HC', 580, 240, 2400, 120, 'C to N'),
    jn('NJ', 480, 370, 'neutral bar'),
  ],
  links: [W('SRC.A', 'RA.a'), W('SRC.B', 'RB.a'), W('SRC.C', 'RC.a'), W('SRC.N', 'RN.a'), W('RA.b', 'HA.a'), W('RB.b', 'HB.a'), W('RC.b', 'HC.a'), W('HA.b', 'NJ.a'), W('HB.b', 'NJ.a'), W('HC.b', 'NJ.a'), W('RN.b', 'NJ.a')],
});
const L31 = {
  id: '3.1', title: 'Three-phase power', hours: { class: 4, ojt: 2 },
  steps: [
    {
      title: 'Three phases, 120° apart',
      body: `<p>Commercial buildings get <b>three-phase</b> power: three hot conductors, A, B and C, each a sine wave 120° behind the one before, plus (in a <b>wye</b> system) a neutral from the transformer’s center point.</p>
<p>Line to neutral you get the <b>phase voltage</b>. Between two lines you get the <b>line voltage</b>, and because the phases are 120° apart (not 180° like a house’s two legs), it’s <code>√3 × V<sub>phase</sub></code>, not double. That’s where the odd number <b>208</b> comes from: 120 × 1.732. The same rule makes a 277 V system 480 V line to line.</p>`,
      board: wyeBoard(), meter: ['VAC', 'CLAMP'], stateParams: ['w'],
      controls: [{ parts: 'HC', param: 'w', label: 'Load on phase C', options: [[2400, '2,400 W (balanced)'], [1200, '1,200 W'], [600, '600 W']] }],
      tasks: [
        { type: 'check', text: 'Measure A to N at the source.', test: (L) => vac(L, 'SRC.A', 'SRC.N', 115, 125) },
        Q('What do you expect from A to B? (120 × √3)', 'V', 120 * S3, '120 × 1.732 = 207.8 V.'),
        { type: 'check', text: 'Measure A to B.', test: (L) => vac(L, 'SRC.A', 'SRC.B', 200, 212), explain: '208 V. Two phases 120° apart: the difference between them is √3 times either one.' },
        { type: 'check', text: 'With the three heaters equal, clamp the neutral.', test: (L) => clamp(L, 'RN', 0, 0.5, (e) => e.state['HC.w'] === 2400), explain: 'Nearly nothing. Three equal currents 120° apart add up to zero, so a balanced wye load puts no current on the neutral at all.' },
        { type: 'check', text: 'Turn phase C down to 1,200 W.', test: (L) => L.part('HC').w === 1200 },
        Q('Now about 20 A flows on A, 20 A on B and 10 A on C. What does the neutral carry?', 'A', (L) => L.I('RN'), 'About 10 A. Add the three currents as arrows 120° apart: A and B cancel C’s worth of each other, leaving the 10 A that C is short of. The neutral carries the imbalance.', 0.05),
        { type: 'check', text: 'Clamp the neutral to check.', test: (L) => clamp(L, 'RN', 5, 15, (e) => e.state['HC.w'] === 1200) },
      ],
      leavesOut: 'Heaters are pure resistance. Electronic loads (computers, LED drivers) draw harmonic currents that don’t cancel on the neutral, which is why shared neutrals in offices can carry more than the phase currents.',
    },
  ],
};

// ---------------------------------------------------------------- 3.2 three-phase loads
const deltaBoard = () => ({
  omega: W60, w: 760, h: 360,
  parts: [
    src3('SRC', 40, 60, 277, '480Y/277 V'),
    run('RA', 200, 60, '6', 50, 'A · 50 ft 6 AWG'), run('RB', 200, 100, '6', 50, 'B'), run('RC', 200, 140, '6', 50, 'C'),
    heater('HAB', 420, 220, 10000, 480, 'A–B 10 kW'), heater('HBC', 540, 220, 10000, 480, 'B–C 10 kW'), heater('HCA', 660, 220, 10000, 480, 'C–A 10 kW'),
  ],
  links: [W('SRC.A', 'RA.a'), W('SRC.B', 'RB.a'), W('SRC.C', 'RC.a'), W('RA.b', 'HAB.a'), W('RB.b', 'HAB.b'), W('RB.b', 'HBC.a'), W('RC.b', 'HBC.b'), W('RC.b', 'HCA.a'), W('RA.b', 'HCA.b')],
});
const L32 = {
  id: '3.2', title: 'Power in three-phase circuits', hours: { class: 3, ojt: 2 },
  steps: [
    {
      title: 'P = √3 × V × I × PF',
      body: `<p>A three-phase load’s power, in terms of the line voltage and the current in each line:</p>
<p><code>P = √3 × V<sub>L</sub> × I<sub>L</sub> × PF</code></p>
<p>Here three 10 kW, 480 V heaters are connected in <b>delta</b>: each one between two lines, none to neutral. Each heater’s own current is its power over 480 V. Each line feeds two heaters, 120° apart, so the line current is √3 times a heater’s current.</p>`,
      board: deltaBoard(), meter: ['VAC', 'CLAMP'],
      tasks: [
        { type: 'check', text: 'Measure A to B.', test: (L) => vac(L, 'SRC.A', 'SRC.B', 465, 490) },
        Q('Each heater draws how much current (10 kW at 480 V)?', 'A', 10000 / 480, '10,000 ÷ 480 = 20.8 A.', 0.03),
        Q('The total is 30 kW. What current flows in each line? (P ÷ (√3 × V))', 'A', 30000 / (S3 * 480), '30,000 ÷ (1.732 × 480) = 36.1 A.', 0.03),
        { type: 'check', text: 'Clamp line A, then one heater.', test: (L) => clamp(L, 'RA', 34, 38) && L.find((e) => e.mode === 'CLAMP' && ['HAB', 'HBC', 'HCA'].includes(e.clamp) && nearly(e.value, 20.8, 0.04)), explain: '36 A in the line, 20.8 A in a heater: a ratio of 1.732.' },
        C('Why use three-phase for big loads?', ['It’s safer to touch', 'For the same power and voltage it needs less copper, and motors run smoothly and start themselves', 'It doesn’t need breakers'], 1, 'Three conductors carry √3 times the power of two at the same current, and the rotating field lets a motor start with no extra parts.'),
      ],
    },
  ],
};

// ---------------------------------------------------------------- 3.3 feeders
const feederBoard = () => ({
  omega: W60, w: 760, h: 400,
  parts: [
    src3('SRC', 40, 60, 120, '208Y/120 V'),
    run('RA', 200, 60, '1/0', 150, 'A · 150 ft 1/0'), run('RB', 200, 100, '1/0', 150, 'B'), run('RC', 200, 140, '1/0', 150, 'C'), run('RN', 200, 180, '1/0', 150, 'neutral'),
    heater('HA', 420, 240, 12000, 120, 'panel A–N'), heater('HB', 520, 240, 12000, 120, 'B–N'), heater('HC', 620, 240, 12000, 120, 'C–N'),
    jn('NJ', 520, 370, 'subpanel neutral bar'),
  ],
  links: [W('SRC.A', 'RA.a'), W('SRC.B', 'RB.a'), W('SRC.C', 'RC.a'), W('SRC.N', 'RN.a'), W('RA.b', 'HA.a'), W('RB.b', 'HB.a'), W('RC.b', 'HC.a'), W('HA.b', 'NJ.a'), W('HB.b', 'NJ.a'), W('HC.b', 'NJ.a'), W('RN.b', 'NJ.a')],
});
const R10 = (150 * 0.122) / 1000;
const L33 = {
  id: '3.3', title: 'Feeders and panelboards', hours: { class: 4, ojt: 2 },
  code: ['215.2(A)(1)', '215.3', '110.14(C)(1)', '240.4(B)', '240.21(B)'],
  steps: [
    {
      title: 'Sizing a feeder',
      body: `<p>A <b>feeder</b> runs from the service (or another panel) to a panelboard, and the branch circuits leave from there. The rules follow the branch-circuit ones:</p>
<ul><li>Conductors: at least <b>125% of the continuous load plus 100% of the noncontinuous</b> (215.2(A)(1)). The overcurrent device follows the same rule (215.3).</li>
<li>Above 100 A (or for conductors larger than 1 AWG) terminations are usually rated 75 °C, so the 75 °C column of Table 310.16 applies (110.14(C)(1)).</li>
<li>If a conductor’s ampacity doesn’t match a standard breaker size, the next size up is allowed up to 800 A (240.4(B)).</li></ul>
<p>A subpanel feeds 120 A of continuous load (lighting in a store that’s open 12 hours) and 60 A of noncontinuous load.</p>`,
      board: none,
      tasks: [
        Q('Minimum feeder ampacity?', 'A', 210, '120 × 1.25 + 60 = 150 + 60 = 210 A.', 0.005),
        C('Which copper conductor, 75 °C column?', ['3/0 (200 A)', '4/0 (230 A)', '2/0 (175 A)'], 1, '3/0 at 200 A is short of 210 A; 4/0 at 230 A is the smallest that works.'),
        C('Which breaker?', ['200 A', '225 A', '250 A'], 1, 'At least 210 A, so the next standard size, 225 A, and 4/0 at 230 A is protected by it.'),
        C('A 10 ft tap from this feeder to a small panel needs conductors with an ampacity of at least…', ['The feeder’s rating', 'The rating of the device the tap supplies (and, for field taps leaving the enclosure, at least a tenth of the feeder breaker)', 'Anything: taps are unprotected'], 1, 'The 10 ft tap rule (240.21(B)(1)), in short. The 25 ft rule needs a third of the feeder rating. Taps are exceptions to protecting conductors at their source, so the conditions are strict.'),
      ],
    },
    {
      title: 'Voltage drop on a three-phase feeder',
      body: `<p>Three-phase voltage drop, line to line, for a balanced load: <code>VD = √3 × I × R</code>, where R is the resistance of <b>one</b> conductor, one way. (Single-phase uses 2 × R because the current goes out and back on two conductors; in a balanced three-phase circuit the returns share the other two lines.)</p>
<p>This feeder is 150 ft of 1/0 copper: 0.122 Ω per 1,000 ft, so 0.0183 Ω per conductor.</p>`,
      board: feederBoard(), meter: ['VAC', 'CLAMP'],
      tasks: [
        { type: 'check', text: 'Clamp line A.', test: (L) => clamp(L, 'RA', 80, 110) },
        Q('Using your reading, what’s the line-to-line voltage drop? (√3 × I × 0.0183)', 'V', (L) => S3 * L.I('RA') * R10, '√3 × about 97 A × 0.0183 Ω ≈ 3.1 V, about 1.5% of 208 V: comfortably inside the 3% that an informational note suggests for a feeder (215.2(A)(2), Informational Note No. 2).', 0.04),
        { type: 'check', text: 'Measure A to B at the subpanel (the tops of the heaters).', test: (L) => vac(L, 'HA.a', 'HB.a', 198, 207) },
      ],
    },
  ],
};

// ---------------------------------------------------------------- 3.4 transformers in buildings
const bldgXfmrBoard = () => ({
  omega: W60, w: 900, h: 400,
  parts: [
    src3('SRC', 40, 60, 277, '480Y/277 V'),
    { id: 'CBP', kind: 'brk3', x: 180, y: 60, rating: 125, on: true, label: 'primary 125 A' },
    { id: 'XF', kind: 'xfmr3', x: 320, y: 60, kva: 75, vp: 480, vs: 208, pctZ: 5, label: '75 kVA dry-type' },
    { id: 'CBS', kind: 'brk3', x: 500, y: 60, rating: 250, on: true, label: 'secondary 250 A' },
    heater('L1', 640, 220, 8000, 120, 'X1–X0 8 kW'), heater('L2', 740, 220, 8000, 120, 'X2–X0'), heater('L3', 840, 220, 8000, 120, 'X3–X0'),
    jn('NJ', 740, 370, 'neutral bar'),
  ],
  links: [W('SRC.A', 'CBP.A1'), W('SRC.B', 'CBP.B1'), W('SRC.C', 'CBP.C1'), W('CBP.A2', 'XF.H1'), W('CBP.B2', 'XF.H2'), W('CBP.C2', 'XF.H3'), W('XF.X1', 'CBS.A1'), W('XF.X2', 'CBS.B1'), W('XF.X3', 'CBS.C1'),
    W('CBS.A2', 'L1.a'), W('CBS.B2', 'L2.a'), W('CBS.C2', 'L3.a'), W('L1.b', 'NJ.a'), W('L2.b', 'NJ.a'), W('L3.b', 'NJ.a'), W('XF.X0', 'NJ.a')],
});
const bondBoard = () => ({
  omega: W60, w: 820, h: 380,
  parts: [
    src3('SRC', 40, 60, 277, '480Y/277 V'),
    { id: 'XF', kind: 'xfmr3', x: 200, y: 60, kva: 45, vp: 480, vs: 208, pctZ: 5, label: '45 kVA', bonded: true },
    { id: 'CB', kind: 'breaker', x: 400, y: 60, rating: 20, on: true, label: '20 A' },
    run('RH', 520, 60, '12', 40, 'hot · 40 ft'), run('RN', 520, 180, '12', 40, 'neutral'), run('RG', 520, 260, '12', 40, 'equipment ground'),
    { id: 'TO', kind: 'toaster', x: 680, y: 60, w: 1200, vr: 120, fault: false, label: 'appliance (metal case)' },
  ],
  links: [W('SRC.A', 'XF.H1'), W('SRC.B', 'XF.H2'), W('SRC.C', 'XF.H3'), W('XF.X1', 'CB.line'), W('CB.load', 'RH.a'), W('RH.b', 'TO.h'), W('TO.n', 'RN.b'), W('RN.a', 'XF.X0'), W('TO.g', 'RG.b'), W('RG.a', 'XF.G')],
});
const L34 = {
  id: '3.4', title: 'Transformers in buildings', hours: { class: 4, ojt: 2 },
  code: ['450.3(B)', '250.30(A)'],
  steps: [
    {
      title: '480 V in, 208Y/120 V out',
      body: `<p>Big buildings take 480Y/277 V: motors and lighting run on it efficiently. Receptacles need 120 V, so a <b>dry-type transformer</b> on each floor steps 480 V down to 208Y/120 V. The usual connection is <b>delta</b> on the primary (three windings between the lines, no neutral needed) and <b>wye</b> on the secondary (which makes the new neutral).</p>
<p>Full-load current: <code>I = kVA × 1,000 ÷ (√3 × V)</code> on each side. The primary overcurrent device is generally sized at <b>125%</b> of the primary current, with the next standard size allowed (450.3(B)).</p>`,
      board: bldgXfmrBoard(), meter: ['VAC', 'CLAMP'],
      tasks: [
        { type: 'check', text: 'Measure X1 to X0 on the secondary.', test: (L) => vac(L, 'XF.X1', 'XF.X0', 112, 125) },
        { type: 'check', text: 'Measure X1 to X2.', test: (L) => vac(L, 'XF.X1', 'XF.X2', 195, 212) },
        Q('Primary full-load current of a 75 kVA, 480 V transformer?', 'A', 75000 / (S3 * 480), '75,000 ÷ (1.732 × 480) = 90.2 A.'),
        Q('Secondary full-load current at 208 V?', 'A', 75000 / (S3 * 208), '75,000 ÷ (1.732 × 208) = 208.2 A.'),
        C('Primary protection at 125%?', ['100 A', '125 A', '150 A'], 1, '90.2 × 1.25 = 112.8 A. Not a standard size, so the next one up, 125 A, is allowed (450.3(B)).'),
      ],
    },
    {
      title: 'The secondary is a new system: bond it',
      body: `<p>A transformer’s secondary has no wire connection to the primary, so it’s a <b>separately derived system</b>. Its neutral (X0) must be bonded to its enclosure and the equipment grounding conductors with a <b>system bonding jumper</b>, and connected to a grounding electrode (250.30(A)). Without the bond, nothing connects the equipment grounds back to X0.</p>
<p>Click the appliance to put a fault on its case, with the bond in. Then take the bond out and try again.</p>`,
      board: bondBoard(), meter: ['VAC'], toggles: ['TO', 'CB'], stateParams: ['bonded', 'fault'],
      controls: [{ parts: 'XF', param: 'bonded', label: 'System bonding jumper', options: [[true, 'in place'], [false, 'missing']] }],
      tasks: [
        { type: 'check', text: 'With the bond in place, fault the appliance.', test: (L) => L.part('XF').bonded !== false && L.trips.some((t) => t.id === 'CB'), explain: 'Hundreds of amps flow out on the hot, into the case, back on the equipment ground to the transformer, and through the bond to X0. The breaker trips in a cycle.' },
        { type: 'check', text: 'Take the bond out, reset the breaker, and fault it again (click the appliance off and on if needed).', test: (L) => L.part('XF').bonded === false && L.part('TO').fault && !L.part('CB').tripped && L.V('TO.g', 'XF.X0') > 100, explain: 'Nothing trips. The fault current has no way back to X0, so the breaker never sees it, and the case sits at 120 V from the neutral, waiting for someone to touch it and something connected to the neutral.' },
        C('What does the system bonding jumper do?', ['Lowers the voltage', 'Connects the secondary’s neutral to the equipment grounds and enclosure, so a ground fault has a path back to the source', 'Protects the primary'], 1, 'It’s the separately derived system’s version of the service’s main bonding jumper, and like that one it goes in one place only.'),
      ],
    },
  ],
};

// ---------------------------------------------------------------- 3.5 motors
const MOTOR = { id: 'MOT', kind: 'motor3', x: 660, y: 60, hp: 10, vll: 460, eff: 0.9, pf: 0.85, lr: 6, starting: false };
const FLA = +motorFLA(MOTOR).toFixed(1), OLR = +(FLA * 1.25).toFixed(1);
const motorBoard = (fused = false) => ({
  omega: W60, w: 800, h: 360,
  parts: [
    src3('SRC', 40, 60, 277, '480Y/277 V'),
    ...(fused ? ['A', 'B', 'C'].map((ph, i) => ({ id: 'F' + ph, kind: 'fuse', x: 160, y: 60 + 40 * i, rating: 25, label: i === 0 ? '25 A fuses' : '' })) : [{ id: 'CB', kind: 'brk3', x: 160, y: 60, rating: 35, on: true, label: 'breaker 35 A' }]),
    { id: 'M', kind: 'contactor', x: 290, y: 60, closed: fused, label: 'contactor' },
    { id: 'OL', kind: 'brk3', x: 400, y: 60, rating: OLR, olr: true, on: true, label: `overloads ${OLR} A` },
    run('RA', 520, 60, '12', 60, 'A'), run('RB', 520, 100, '12', 60, 'B'), run('RC', 520, 140, '12', 60, 'C'),
    { ...MOTOR, label: `10 hp · 460 V · ${FLA} A` },
  ],
  links: [
    ...(fused ? [W('SRC.A', 'FA.a'), W('SRC.B', 'FB.a'), W('SRC.C', 'FC.a'), W('FA.b', 'M.A1'), W('FB.b', 'M.B1'), W('FC.b', 'M.C1')] : [W('SRC.A', 'CB.A1'), W('SRC.B', 'CB.B1'), W('SRC.C', 'CB.C1'), W('CB.A2', 'M.A1'), W('CB.B2', 'M.B1'), W('CB.C2', 'M.C1')]),
    W('M.A2', 'OL.A1'), W('M.B2', 'OL.B1'), W('M.C2', 'OL.C1'), W('OL.A2', 'RA.a'), W('OL.B2', 'RB.a'), W('OL.C2', 'RC.a'), W('RA.b', 'MOT.A'), W('RB.b', 'MOT.B'), W('RC.b', 'MOT.C'),
  ],
});
const L35 = {
  id: '3.5', title: 'Motors and motor circuits', hours: { class: 5, ojt: 3 },
  code: ['430.6(A)', '430.22', '430.32(A)(1)', '430.37', '430.52(C)(1)', '430.250'],
  steps: [
    {
      title: 'Sizing a motor circuit',
      body: `<p>Motor circuits follow Article 430, and they’re different because a motor draws about <b>six times</b> its running current while it starts. Three separate protections do three jobs:</p>
<ul><li><b>Conductors</b>: at least <b>125%</b> of the motor’s full-load current (430.22).</li>
<li><b>Short-circuit and ground-fault protection</b> (the breaker or fuses): big enough to ride through the start. For an inverse-time breaker, up to <b>250%</b> (Table 430.52(C)(1)), with the next size up allowed (430.52(C)(1)(a)).</li>
<li><b>Overload protection</b> (the overload relay in the starter): about <b>125%</b> of the nameplate current for most motors (430.32(A)(1)). It protects the motor and the wires from running too hot for too long.</li></ul>
<p>Conductors and the breaker use the current from the <b>NEC table</b> (Table 430.250 for three-phase), not the nameplate. The overloads use the <b>nameplate</b> (430.6(A)). For a 10 hp, 460 V motor the table says <b>14 A</b>; this motor’s nameplate says ${FLA} A.</p>`,
      board: none,
      tasks: [
        Q('Minimum conductor ampacity?', 'A', 17.5, '14 × 1.25 = 17.5 A (Table current, not nameplate). 14 AWG copper is 20 A in the 75 °C column, and motor circuits are one of the cases the small-conductor rule lets Article 430 govern.', 0.01),
        Q('Largest inverse-time breaker at 250%?', 'A', 35, '14 × 2.5 = 35 A, a standard size.', 0.01),
        Q(`Overload setting at 125% of the nameplate ${FLA} A?`, 'A', OLR, `${FLA} × 1.25 = ${OLR} A.`, 0.01),
        C('Why can the breaker be 250% of the motor current when the wire is only sized at 125%?', ['It can’t', 'The overload relay protects the wire from overloads; the breaker only has to catch short circuits and ground faults, and must not trip on the start', 'Motors never overload'], 1, 'Each device has its job. The overloads trip on sustained overcurrent long before the wire is hurt; the breaker handles faults.'),
      ],
    },
    {
      title: 'Starting current',
      body: `<p>Press RUN (click the contactor) to start the motor, and clamp a motor lead. Then set the rotor to “just started” to see the first moment of a start, before the motor has picked up speed.</p>`,
      board: motorBoard(), meter: ['VAC', 'CLAMP'], toggles: ['M', 'CB', 'OL'], stateParams: ['starting'],
      controls: [{ parts: 'MOT', param: 'starting', label: 'Rotor', options: [[false, 'up to speed'], [true, 'just started (locked rotor)']] }],
      tasks: [
        { type: 'check', text: 'Start the motor and clamp lead A.', test: (L) => L.part('M').closed && clamp(L, 'RA', 9, 16, (e) => !e.state['MOT.starting']) },
        Q('About how much current flows in the first moment of the start, roughly six times that?', 'A', (L) => 6 * L.I('RA'), 'About 6 × 12.8 ≈ 77 A.', 0.06),
        { type: 'check', text: 'Set the rotor to “just started” and clamp lead A.', test: (L) => clamp(L, 'RA', 60, 95, (e) => e.state['MOT.starting']) && !L.part('CB').tripped && !L.part('OL').tripped, explain: 'About 77 A, and nothing trips. On the breaker that’s 2.2 × 35 A: its thermal element would take most of a minute, and the start is over in a few seconds. The overloads would need about 8 s. A breaker sized at 125% (20 A) would see almost 4 × its rating and trip on a long start.' },
      ],
      leavesOut: 'The motor is modeled at two operating points, running and locked rotor, not as it accelerates between them. A real start’s current falls off over a few seconds as the motor speeds up.',
    },
    {
      title: 'Single-phasing',
      body: `<p>This motor is fed through fuses. A fuse blowing on one line leaves the motor on two lines: <b>single-phasing</b>. A running motor may keep turning, badly; a stopped one hums and can’t start. Either way the currents in the two remaining lines climb far above normal, and the motor cooks unless the overloads catch it. That’s why a three-phase motor needs an overload element in <b>every</b> phase (430.37).</p>`,
      board: motorBoard(true), meter: ['VAC', 'CLAMP'], toggles: ['FA', 'FB', 'FC', 'M', 'OL'],
      tasks: [
        { type: 'check', text: 'The motor is running. Clamp lead A.', test: (L) => clamp(L, 'RA', 9, 16) },
        { type: 'check', text: 'Pull fuse B (click it) and watch.', test: (L) => L.part('FB').tripped && L.trips.some((t) => t.id === 'OL'), explain: 'The motor stalls, the two good lines carry around 65 A, and the overload relay trips in about 10 s, before the 25 A fuses would.' },
        C('An electrician finds a tripped overload on a three-phase motor. What should they check before resetting it?', ['Nothing: reset it', 'All three line voltages at the line side of the starter (a blown fuse?), and the motor’s current in each phase once it’s running', 'Only the motor’s nameplate'], 1, 'A trip is a symptom. Resetting it into a single-phase condition just cooks the motor again.'),
      ],
      leavesOut: 'A real single-phased motor that was already running often keeps turning at reduced speed with high current. Here it stalls, which is what happens if it was stopped, and the overload trips either way.',
    },
  ],
};

export const TIER3_A = [L31, L32, L33, L34, L35];
