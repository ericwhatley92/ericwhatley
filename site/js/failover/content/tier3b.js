// tier3b.js: Master, part 2 (P5): conduit fill and bending, commercial lighting and controls, emergency and standby
// power, available fault current and coordination, arc flash, and the tenant fit-out job. NEC references are to
// the 2023 edition; NFPA 70E to 2024.
import { ac, jn, W, W60, probes } from './kit.js';
import { motorFLA } from '../engine/parts.js';

const none = { parts: [], links: [] };
const Q = (text, unit, answer, explain, tol = 0.02) => ({ type: 'predict', text, unit, answer, tol, explain });
const C = (text, options, correct, explain) => ({ type: 'choice', text, options, correct, explain });
const src3 = (vph, label, x = 40, y = 60) => ({ id: 'SRC', kind: 'src3', x, y, vph, z: 0.005, label });
const run = (id, x, y, gauge, len, label, extra = {}) => ({ id, kind: 'run', x, y, gauge, len, intact: true, label, ...extra });
const heater = (id, x, y, w, vr, label) => ({ id, kind: 'heater', x, y, rot: 90, w, vr, label });
const brk = (id, x, y, rating, label) => ({ id, kind: 'breaker', x, y, rating, on: true, label: label ?? `${rating} A` });
const sw = (id, x, y, label, closed = false) => ({ id, kind: 'switch', x, y, closed, label });
const vac = (L, a, b, lo, hi) => L.find((e) => e.mode === 'VAC' && probes(e, a, b) && e.value >= lo && e.value <= hi);
const clamp = (L, id, lo, hi = Infinity) => L.find((e) => e.mode === 'CLAMP' && e.clamp === id && e.value >= lo && e.value <= hi);
const S3 = Math.sqrt(3);

// ---------------------------------------------------------------- 3.6 conduit fill and bending
// Chapter 9: Table 1 (fill percentages), Table 4 (EMT areas), Table 5 (THHN areas).
export const EMT = { '1/2': { total: 0.304, fill: 0.122 }, '3/4': { total: 0.533, fill: 0.213 }, '1': { total: 0.864, fill: 0.346 } };
export const THHN = { '14': 0.0097, '12': 0.0133, '10': 0.0211, '8': 0.0366 };
export const OFFSET = { 10: { mult: 6, shrink: 1 / 16 }, 22.5: { mult: 2.6, shrink: 3 / 16 }, 30: { mult: 2, shrink: 1 / 4 }, 45: { mult: 1.4, shrink: 3 / 8 }, 60: { mult: 1.2, shrink: 1 / 2 } };
const bendBoard = () => ({ omega: 0, w: 760, h: 250, parts: [{ id: 'BND', kind: 'bend', x: 40, y: 200, angle: 10, marks: 6, need: 6 }], links: [] });
const flat = (p) => Math.abs(p.marks * Math.sin((p.angle * Math.PI) / 180) - p.need) <= 0.25;
const L36 = {
  id: '3.6', title: 'Conduit: fill and bending', hours: { class: 4, ojt: 4 },
  code: ['Ch. 9 Table 1', '310.15(C)(1)', '358.24(A)', '358.24(B)'],
  steps: [
    {
      title: 'How many wires fit?',
      body: `<p>In commercial work the wires run in <b>conduit</b>, and there’s a limit to how full it can be: wires need room to be pulled in without damage, and to shed heat. Chapter 9, Table 1 sets the limit as a share of the conduit’s inside area: <b>53%</b> for one wire, <b>31%</b> for two, <b>40%</b> for three or more.</p>
<p>Add up the wires’ areas (Chapter 9 Table 5) and compare with the conduit’s 40% area (Table 4). For EMT (thin-wall steel tubing) and THHN wire:</p>
<table class="sched"><tr><th>EMT</th><th>40% area</th></tr><tr><td>1/2 in</td><td>0.122 in²</td></tr><tr><td>3/4 in</td><td>0.213 in²</td></tr><tr><td>1 in</td><td>0.346 in²</td></tr></table>
<table class="sched"><tr><th>THHN</th><th>area</th></tr><tr><td>14 AWG</td><td>0.0097 in²</td></tr><tr><td>12 AWG</td><td>0.0133 in²</td></tr><tr><td>10 AWG</td><td>0.0211 in²</td></tr><tr><td>8 AWG</td><td>0.0366 in²</td></tr></table>`,
      board: none,
      tasks: [
        Q('What’s the total area of nine 12 AWG THHN?', 'in²', 9 * 0.0133, '9 × 0.0133 = 0.1197 in².', 0.01),
        C('Do they fit in 1/2 in EMT?', ['Yes: 0.1197 is under 0.122', 'No'], 0, 'Just. Nine 12 AWG THHN is the most 1/2 in EMT takes.'),
        Q('Six 12 AWG and three 10 AWG THHN: total area?', 'in²', 6 * 0.0133 + 3 * 0.0211, '6 × 0.0133 + 3 × 0.0211 = 0.0798 + 0.0633 = 0.1431 in².', 0.01),
        C('Smallest EMT for those nine?', ['1/2 in', '3/4 in', '1 in'], 1, '0.1431 is over 1/2 in’s 0.122 and under 3/4 in’s 0.213.'),
        Q('Nine current-carrying conductors in one conduit must be derated to 70% (310.15(C)(1)). 12 AWG THHN is 30 A in the 90 °C column. What’s its adjusted ampacity?', 'A', 21, '30 × 0.70 = 21 A, still enough for a 20 A circuit. Packed wires can’t shed heat, so the more there are, the less each may carry: 80% for 4–6, 70% for 7–9, 50% for 10–20.', 0.01),
      ],
    },
    {
      title: 'Bending an offset',
      body: `<p>EMT is bent by hand with a bender. An <b>offset</b> is two equal bends in opposite directions that lift the run over an obstacle, here onto a box 6 in off the wall. You make two marks on the tubing and bend at each.</p>
<p>The distance between the marks is the offset height times a <b>multiplier</b> for the bend angle (it’s 1 ÷ sin of the angle): 10° × 6, 22½° × 2.6, 30° × 2, 45° × 1.4, 60° × 1.2. Shallow bends pull easier; steep bends take less room. The tubing also gets shorter as it bends up: the <b>shrink</b>, a rule-of-thumb fraction of an inch per inch of offset (30°: ¼ in).</p>
<p>Pick an angle and a distance between marks. The drawing is to scale.</p>`,
      board: bendBoard(), meter: [], stateParams: ['angle', 'marks'],
      controls: [
        { parts: 'BND', param: 'angle', label: 'Bend angle', options: [[10, '10°'], [22.5, '22½°'], [30, '30°'], [45, '45°'], [60, '60°']] },
        { parts: 'BND', param: 'marks', label: 'Between marks', options: [[6, '6 in'], [7, '7 in'], [8.5, '8½ in'], [12, '12 in'], [15.6, '15⅝ in'], [20, '20 in'], [36, '36 in']] },
      ],
      tasks: [
        Q('For a 6 in offset with 30° bends, how far apart are the marks?', 'in', 12, '6 × 2 = 12 in.', 0.01),
        { type: 'check', text: 'Set 30° bends with the marks that far apart.', test: (L) => L.part('BND').angle === 30 && flat(L.part('BND')), explain: 'It sits flat on the box.' },
        Q('The rule of thumb for 30° shrink is ¼ in per inch of offset. How much shorter does the run get?', 'in', 1.5, '6 × ¼ = 1.5 in. The drawing shows the exact figure, 1.61 in: close enough for a mark on a stick of tubing. Measure to the obstacle and add the shrink.', 0.01),
        { type: 'check', text: 'Now do the same offset with 45° bends.', test: (L) => L.part('BND').angle === 45 && flat(L.part('BND')), explain: '6 × 1.4 = 8.4, call it 8½ in. Steeper bends, closer marks, less room along the wall, and harder to pull wire through.' },
        C('A run between two pull points already has two 90° bends and a 30° offset. Can you add a 45° offset?', ['Yes: 90 + 90 + 30 + 30 + 45 + 45 = 330°, under 360°', 'No: that’s over 360°'], 0, 'The total between pull points may not exceed 360°, the same as four 90s (358.24(B)). 330° is allowed; one more 90° kick would not be. Every bend adds pulling tension.'),
      ],
      leavesOut: 'Real benders have their own marks (an arrow, a star, a rim notch) and take-up values that vary by brand. Learn your bender.',
    },
  ],
};

// ---------------------------------------------------------------- 3.7 lighting and controls
const lightBoard = () => ({
  omega: W60, w: 820, h: 360,
  parts: [
    src3(277, '480Y/277 V panel'), brk('CB', 170, 60, 20, '20 A, phase A'),
    run('RH', 290, 60, '12', 100, 'home run · 100 ft'), sw('OS', 440, 60, 'occupancy sensor'),
    heater('NL', 400, 150, 40, 277, 'night light'),
    heater('F1', 580, 150, 100, 277, 'fixture 100 W'), heater('F2', 660, 150, 100, 277, '100 W'), heater('F3', 740, 150, 100, 277, '100 W'),
    run('RN', 290, 310, '12', 100, 'neutral'), jn('NJ', 660, 310),
  ],
  links: [W('SRC.A', 'CB.line'), W('CB.load', 'RH.a'), W('RH.b', 'OS.a'), W('RH.b', 'NL.a'), W('OS.b', 'F1.a'), W('OS.b', 'F2.a'), W('OS.b', 'F3.a'),
    W('F1.b', 'NJ.a'), W('F2.b', 'NJ.a'), W('F3.b', 'NJ.a'), W('NL.b', 'NJ.a'), W('RN.b', 'NJ.a'), W('RN.a', 'SRC.N')],
});
const L37 = {
  id: '3.7', title: 'Commercial lighting and controls', hours: { class: 3, ojt: 3 },
  code: ['220.42(A)', '210.19(A)(1)', '210.20(A)', '404.2(C)'],
  steps: [
    {
      title: 'Lighting load and circuits',
      body: `<p>An office’s lighting load is figured per square foot from Table 220.42(A) (for offices, <b>1.3 VA per ft²</b> in the 2023 code: LED lighting brought it down a long way) or from the actual fixtures, whichever is larger. Office lighting stays on for hours, so it’s a <b>continuous load</b>: circuits are sized at 125%.</p>
<p>Big buildings light at <b>277 V</b> (phase to neutral of 480Y/277), so each circuit carries more than twice the watts it could at 120 V.</p>`,
      board: none,
      tasks: [
        Q('A 12,000 ft² office floor: lighting load at 1.3 VA/ft²?', 'VA', 15600, '12,000 × 1.3 = 15,600 VA.', 0.005),
        Q('At 125% for a continuous load?', 'VA', 19500, '15,600 × 1.25 = 19,500 VA.', 0.005),
        Q('How many 20 A, 277 V circuits? (Each one takes 277 × 20 VA of 125%-adjusted load.)', 'circuits', 4, '277 × 20 = 5,540 VA. 19,500 ÷ 5,540 = 3.5, so 4 circuits. At 120 V it would take 9.', 0.001),
      ],
    },
    {
      title: 'An occupancy sensor',
      body: `<p>Energy codes require most commercial lighting to switch off automatically when nobody’s there: occupancy sensors, timers, daylight dimming. This circuit has an occupancy sensor on the fixtures, and a small night light ahead of it that stays on.</p>
<p>Click the sensor to walk into the room.</p>`,
      board: lightBoard(), meter: ['VAC', 'CLAMP'], toggles: ['OS', 'CB'],
      tasks: [
        { type: 'check', text: 'Walk in (click the sensor) and check the fixtures have 277 V.', test: (L) => L.part('OS').closed && vac(L, 'F1.a', 'F1.b', 265, 280) },
        Q('What current flows on the home run with everything on? (340 W at 277 V)', 'A', (L) => L.I('RH'), 'Three 100 W fixtures and the 40 W night light: 340 ÷ 277 = 1.23 A. This circuit could carry over forty such fixtures.', 0.04),
        { type: 'check', text: 'Clamp the home run.', test: (L) => L.part('OS').closed && clamp(L, 'RH', 1, 1.5) },
        C('Most occupancy sensors and smart switches need a neutral at the switch box. Why?', ['To ground the switch', 'Their electronics need power all the time, even when the lights are off, and the neutral completes that circuit', 'For a second switch leg'], 1, 'That’s why the code now requires a neutral in most switch boxes (404.2(C)): without it, these devices leak their power through the ground wire or the lamps.'),
      ],
      leavesOut: 'LED drivers draw distorted (harmonic) current and inrush at switch-on, which is why sensors and relays are rated for LED loads.',
    },
  ],
};

// ---------------------------------------------------------------- 3.8 emergency and standby
const atsBoard = () => ({
  omega: W60, w: 860, h: 380,
  parts: [
    ac('UT', 30, 40, 120, 0.05, 'utility'), brk('UB', 120, 40, 100, 'utility main'), run('NR', 250, 40, '6', 50, 'normal feed'),
    ac('GEN', 30, 220, 120, 0.2, 'generator'), brk('GB', 120, 220, 60, 'generator breaker'), run('GR', 250, 220, '6', 100, 'generator feeder'),
    { id: 'ATS', kind: 'spdt', x: 400, y: 130, flip: true, pos: 1, label: 'automatic transfer switch' },
    run('ER', 520, 130, '12', 120, 'emergency circuit'), heater('EL', 700, 130, 500, 120, 'egress lights'),
    run('EN', 520, 320, '12', 120, 'neutral'), jn('NB', 400, 320, 'neutral bar'),
  ],
  links: [W('UT.L', 'UB.line'), W('UB.load', 'NR.a'), W('NR.b', 'ATS.t1'), W('GEN.L', 'GB.line'), W('GB.load', 'GR.a'), W('GR.b', 'ATS.t2'), W('ATS.c', 'ER.a'), W('ER.b', 'EL.a'), W('EL.b', 'EN.b'), W('EN.a', 'NB.a'), W('UT.N', 'NB.a'), W('GEN.N', 'NB.a')],
});
const L38 = {
  id: '3.8', title: 'Emergency and standby power', hours: { class: 4, ojt: 2 },
  code: ['700.3', '700.5', '700.10(B)', '700.12', '701.12', 'Art. 702'],
  steps: [
    {
      title: 'The transfer switch',
      body: `<p>When the utility fails, a generator takes over the loads that matter. The <b>transfer switch</b> moves them from one source to the other, and it never connects the two together: a generator feeding back into the utility lines would energize them, through the pole transformer, at thousands of volts, where line workers think they’re dead.</p>
<p>The code sorts these systems by who depends on them:</p>
<ul><li><b>Emergency</b> (Article 700): egress lighting, exit signs, fire alarm: life safety. Power within <b>10 seconds</b>.</li>
<li><b>Legally required standby</b> (701): required by a code or authority but not life safety, like smoke control or sewage pumps. Within <b>60 seconds</b>.</li>
<li><b>Optional standby</b> (702): whatever the owner chooses to keep running, like a data room or a house.</li></ul>
<p>Open the utility main to simulate an outage, then transfer.</p>`,
      board: atsBoard(), meter: ['VAC'], toggles: ['UB', 'GB', 'ATS'],
      tasks: [
        { type: 'check', text: 'With the utility on, measure across the egress lights.', test: (L) => L.part('UB').on && vac(L, 'EL.a', 'EL.b', 110, 125) },
        { type: 'check', text: 'The utility fails: open the utility main.', test: (L) => !L.part('UB').on && L.I('EL') < 0.1, explain: 'Dark. In a real building the transfer switch senses the lost voltage, starts the generator, waits for it to reach speed and voltage, then transfers.' },
        { type: 'check', text: 'Measure the generator side of the transfer switch (t2 to the neutral bar).', test: (L) => vac(L, 'ATS.t2', 'NB.a', 110, 125) },
        { type: 'check', text: 'Transfer: click the transfer switch.', test: (L) => !L.part('UB').on && L.part('ATS').pos === 2 && L.I('EL') > 3, explain: 'The lights come back on the generator. The switch is break-before-make: it leaves one source before it touches the other.' },
        C('Exit-path lighting in an office building is which kind of system, and how fast must it get power?', ['Optional standby, no limit', 'Emergency, within 10 seconds', 'Legally required standby, within 60 seconds'], 1, 'Emergency (700.12). People are finding their way out in the dark.'),
        C('Why does emergency wiring run in its own raceways and boxes, apart from the normal wiring?', ['Appearance', 'So a fault or a fire in the normal wiring can’t take out the emergency circuits too (700.10(B))', 'It uses a different voltage'], 1, 'The point of the system is to survive whatever took out the normal power.'),
        C('How do you know an emergency system will work when it’s needed?', ['You don’t', 'It’s tested when installed, witnessed by the authority, and then periodically under load, with records kept (700.3)', 'Generators never fail'], 1, 'Generators that sit unused fail to start; batteries die; transfer switches stick. Testing finds it first.'),
      ],
    },
  ],
};

// ---------------------------------------------------------------- 3.9 fault current and coordination
const faultBoard = () => ({
  omega: W60, w: 820, h: 360,
  parts: [
    src3(277, '480Y/277 V'),
    { id: 'XF', kind: 'xfmr3', x: 200, y: 60, kva: 75, vp: 480, vs: 208, pctZ: 5, label: '75 kVA · 5%Z' },
    { id: 'CBS', kind: 'brk3', x: 400, y: 60, rating: 250, on: true, label: 'main 250 A' },
    ...['A', 'B', 'C'].map((ph, i) => ({ ...sw('F' + ph, 560, 60 + 40 * i, i === 0 ? 'bolted fault' : ''), r: 0.0002 })),
    jn('FJ', 700, 100, 'fault'),
  ],
  // bolted bus connections, not wire-nut splices
  links: [W('SRC.A', 'XF.H1'), W('SRC.B', 'XF.H2'), W('SRC.C', 'XF.H3'), W('XF.X1', 'CBS.A1'), W('XF.X2', 'CBS.B1'), W('XF.X3', 'CBS.C1'), W('CBS.A2', 'FA.a'), W('CBS.B2', 'FB.a'), W('CBS.C2', 'FC.a'), W('FA.b', 'FJ.a'), W('FB.b', 'FJ.a'), W('FC.b', 'FJ.a')].map((l) => ({ ...l, r: 0.0001 })),
});
const coordBoard = () => ({
  omega: W60, w: 860, h: 400,
  parts: [
    src3(120, '208Y/120 V'),
    { id: 'CBF', kind: 'brk3', x: 160, y: 60, rating: 100, on: true, label: 'feeder 100 A' },
    run('RF', 280, 60, '2', 50, 'feeder · 50 ft'), jn('BUS', 400, 60, 'panel bus A'),
    brk('CB', 430, 60, 20, 'branch 20 A'), run('RB', 550, 60, '12', 100, 'branch · 100 ft'), heater('LD', 700, 60, 1200, 120, 'load'),
    brk('CB2', 430, 160, 20, 'branch 2 · 20 A'), heater('L2', 580, 160, 600, 120, 'lights'),
    sw('FN', 520, 260, 'fault near the panel'), sw('FE', 760, 160, 'fault at the far end'),
    run('RNB', 550, 340, '12', 100, 'branch neutral'), jn('NBUS', 400, 340, 'neutral bar'), run('RNF', 280, 340, '2', 50, 'feeder neutral'),
  ],
  links: [W('SRC.A', 'CBF.A1'), W('CBF.A2', 'RF.a'), W('RF.b', 'BUS.a'), W('BUS.a', 'CB.line'), W('CB.load', 'RB.a'), W('RB.b', 'LD.a'), W('LD.b', 'RNB.b'), W('RNB.a', 'NBUS.a'),
    W('BUS.a', 'CB2.line'), W('CB2.load', 'L2.a'), W('L2.b', 'NBUS.a'), W('NBUS.a', 'RNF.b'), W('RNF.a', 'SRC.N'),
    W('CB.load', 'FN.a'), W('FN.b', 'NBUS.a'), W('RB.b', 'FE.a'), W('FE.b', 'LD.b')],
});
const ISC75 = 75000 / (S3 * 208) / 0.05;
const L39 = {
  id: '3.9', title: 'Fault current and coordination', hours: { class: 4, ojt: 1 },
  code: ['110.9', '110.10', '110.24(A)', '700.32'],
  steps: [
    {
      title: 'How much current can a fault draw?',
      body: `<p>A <b>bolted fault</b> (a dead short) is limited only by the impedance of everything back to the source, and most of that is the transformer. A transformer’s nameplate gives its impedance as a percent (%Z): the share of rated voltage it takes to push full-load current through a short circuit on its secondary. So the most current it can deliver into a fault is about</p>
<p><code>I<sub>fault</sub> = I<sub>full load</sub> ÷ (%Z ÷ 100)</code></p>
<p>Every breaker and fuse must be able to <b>interrupt</b> the fault current available where it’s installed (110.9). One that can’t may explode trying.</p>`,
      board: none,
      tasks: [
        Q('A 75 kVA, 208 V transformer: full-load current?', 'A', 75000 / (S3 * 208), '75,000 ÷ (1.732 × 208) = 208.2 A.'),
        Q('It’s 5% impedance. Available fault current at its terminals?', 'A', ISC75, '208.2 ÷ 0.05 = 4,164 A.'),
        Q('A building’s service transformer is 1,500 kVA at 480 V and 5.75% Z. Available fault current?', 'A', 1500000 / (S3 * 480) / 0.0575, '1,500,000 ÷ (1.732 × 480) = 1,804 A, ÷ 0.0575 = 31,380 A.', 0.03),
        C('So the service equipment needs an interrupting rating of at least…', ['10,000 A', '22,000 A', '35,000 A'], 2, 'The next common rating above 31.4 kA. Standard residential breakers are 10 kA; commercial gear runs 22, 35, 42, 65 kA and up. The available fault current has to be marked on commercial service equipment, with the date it was figured (110.24(A)).'),
      ],
    },
    {
      title: 'A bolted fault',
      body: `<p>Close the bolted fault on the transformer’s secondary and see what the main breaker sees.</p>`,
      board: faultBoard(), meter: [], toggles: ['CBS'],
      controls: [{ parts: ['FA', 'FB', 'FC'], param: 'closed', label: 'Fault', options: [[false, 'clear'], [true, 'bolted three-phase fault']] }],
      tasks: [
        { type: 'check', text: 'Put the fault on.', test: (L) => L.trips.some((t) => t.id === 'CBS' && t.amps > 3500 && t.amps < ISC75 * 1.01), explain: 'A little under the 4,164 A estimate: the utility’s own impedance and the connections add a bit. The estimate assumes the utility is infinitely strong, so it errs high, which is the safe side.' },
      ],
    },
    {
      title: 'Selective coordination',
      body: `<p>Two breakers in series: a 100 A feeder breaker and a 20 A branch breaker. Ideally a fault on a branch circuit trips only that branch, and the rest of the panel stays on. That’s <b>selective coordination</b>. It’s required for emergency systems (700.32), where one fault mustn’t black out every exit light.</p>
<p>Instantaneous trip elements don’t wait for each other. If a fault is big enough to pass both breakers’ instantaneous pickup, both open.</p>`,
      board: coordBoard(), meter: [], toggles: ['FN', 'FE', 'CB', 'CB2', 'CBF'],
      tasks: [
        { type: 'check', text: 'Put a fault at the far end of branch 1 (click it).', test: (L) => L.trips.some((t) => t.id === 'CB') && !L.trips.some((t) => t.id === 'CBF'), explain: 'Only the branch breaker trips. A hundred feet of 12 AWG out and back limits the fault to about 270 A: over 13 times the branch breaker’s rating (instantaneous), but under 3 times the feeder breaker’s (its thermal element would take half a minute). The lights on branch 2 stay on.' },
        { type: 'check', text: 'Clear that fault, reset the branch breaker, and put a fault right at the panel.', test: (L) => L.part('FN').closed && !L.part('FE').closed && L.trips.some((t) => t.id === 'CBF') && L.trips.some((t) => t.id === 'CB'), explain: 'Both trip, and the whole panel goes dark, branch 2 included. Near the panel nothing limits the fault but the source, the feeder and the connections: about 2,000 A, past both breakers’ instantaneous pickup (200 A and 1,000 A).' },
        C('How do engineers get selective coordination where it’s required?', ['Bigger wire', 'Upstream breakers with an adjustable short-time delay instead of instantaneous trip, or fuses chosen so the downstream one always clears first, checked with a coordination study', 'GFCI breakers'], 1, 'The study plots every device’s time-current curve and makes sure they never overlap for any fault current.'),
      ],
      leavesOut: 'Real breakers are bands, not lines, and current-limiting breakers and fuses can clear a big fault in under half a cycle. Coordination studies use the manufacturers’ curves.',
    },
  ],
};

// ---------------------------------------------------------------- 3.10 arc flash
const L310 = {
  id: '3.10', title: 'Arc flash', hours: { class: 3, ojt: 0 },
  code: ['110.16(A)', '110.16(B)', '240.87', 'NFPA 70E 130.5', 'NFPA 70E 120.6'],
  steps: [
    {
      title: 'Energy in an arc',
      body: `<p>When a fault arcs through air instead of bolting solid, the arc is a plasma hotter than the surface of the sun. It vaporizes copper (which expands about 67,000 times), throws molten metal, and makes a pressure wave. An <b>arc flash</b> injures people who are nowhere near touching anything.</p>
<p>The heat that reaches a worker is the <b>incident energy</b>, in calories per cm². About <b>1.2 cal/cm²</b> on bare skin causes a second-degree burn; the distance at which the energy falls to that is the <b>arc flash boundary</b>. The energy grows with the fault current and, most of all, with how long the arc lasts: roughly in proportion to the clearing time.</p>
<p>NFPA 70E is the standard for electrical safety at work. It requires an arc flash risk assessment before energized work (130.5), and above all, putting equipment in an electrically safe work condition (de-energized, locked out, tested) instead (120.6).</p>`,
      board: none,
      tasks: [
        Q('The same fault arcs for 0.5 s instead of 0.05 s. About how many times the incident energy?', '×', 10, 'Ten times. That’s why fast clearing matters: the breaker that trips in one cycle instead of thirty cuts the energy thirty-fold.', 0.01),
        C('In 3.9, the feeder breaker would take about half a minute to trip on a 270 A fault, but trips in a cycle on a 2,000 A fault. Which is likely the worse arc flash at that panel?', ['The 2,000 A fault, always', 'Possibly the smaller one: an arcing fault that’s too small to trip a breaker instantly can burn for seconds', 'Neither arcs'], 1, 'Arcing faults draw less than bolted ones, sometimes too little for the instantaneous trip. Lower current for much longer can mean more energy. Breakers of 1,200 A and up need a way to cut the clearing time for maintenance (240.87).'),
        C('What does the arc flash label on commercial equipment do (110.16)?', ['Lists the parts inside', 'Warns qualified people of the arc flash hazard before they open it; service equipment and feeder-supplied equipment of 1,000 A or more also gets a label that follows industry practice and shows the date it was applied', 'Certifies the installation'], 1, 'The label is a warning, not protection. Detailed incident-energy labels come from the facility’s arc flash study under NFPA 70E.'),
        C('What’s the best arc flash protection?', ['Arc-rated clothing', 'Don’t work it live: create an electrically safe work condition', 'A face shield'], 1, 'PPE is the last line of defense. Energized work is justified only when de-energizing creates a greater hazard or is infeasible, and then with a permit, a risk assessment and PPE.'),
        C('Where must the meter be tested when you verify absence of voltage?', ['Nowhere', 'On a known live source before and after the test, so a dead meter can’t tell you a live circuit is dead', 'Only once a year'], 1, 'Live-dead-live, from lesson 2.1. A meter that failed reads 0 V everywhere.'),
      ],
      leavesOut: 'Incident energy is calculated with IEEE 1584 models that depend on the equipment, gap, enclosure size and working distance. This lesson teaches the ideas, not the calculation.',
    },
  ],
};

// ---------------------------------------------------------------- 3.12 the tenant fit-out job
const FAN = { id: 'FAN', kind: 'motor3', x: 780, y: 60, hp: 2, vll: 208, eff: 0.85, pf: 0.82, lr: 6 };
const FANA = +motorFLA(FAN).toFixed(1), FANOL = +(FANA * 1.25).toFixed(1);
const fanBoard = () => ({
  omega: W60, w: 920, h: 340,
  parts: [
    src3(120, '208Y/120 V tenant panel'),
    { id: 'CB', kind: 'brk3', x: 170, y: 60, rating: 15, on: true, label: '15 A, 3-pole' },
    { id: 'M', kind: 'contactor', x: 300, y: 60, closed: false, label: 'contactor' },
    { id: 'OL', kind: 'brk3', x: 420, y: 60, rating: FANOL, olr: true, on: true, label: `overloads ${FANOL} A` },
    ...['A', 'B', 'C'].map((ph, i) => run('R' + ph, 620, 60 + 40 * i, '12', 40, `T${i + 1}`)),
    { ...FAN, label: `exhaust fan · 2 hp · ${FANA} A` },
  ],
  links: [...['A', 'B', 'C'].flatMap((ph) => [W('SRC.' + ph, `CB.${ph}1`), W(`CB.${ph}2`, `M.${ph}1`), W(`M.${ph}2`, `OL.${ph}1`), W(`OL.${ph}2`, `R${ph}.a`, { removable: true }), W(`R${ph}.b`, `FAN.${ph}`)])],
});
const L312 = {
  id: '3.12', title: 'The tenant fit-out job', job: true, hours: { class: 0, ojt: 16 },
  code: ['215.2(A)(1)', '110.14(C)(1)', '430.32(A)(1)', '110.26(A)(1)', '110.16(A)', '210.8(B)'],
  steps: [
    {
      title: 'The suite’s feeder',
      body: `<p>Your last job: fit out a 2,400 ft² office suite on a floor with a 208Y/120 V panel. The engineer’s load summary for the suite’s panel says <b>40 A continuous</b> (lighting, at 125% that’s the big one) and <b>30 A noncontinuous</b> (receptacles and a small kitchen). The panel and its breaker are marked for 75 °C terminations.</p>`,
      board: none,
      tasks: [
        Q('Minimum feeder ampacity?', 'A', 80, '40 × 1.25 + 30 = 50 + 30 = 80 A (215.2(A)(1)).', 0.005),
        C('Feeder breaker?', ['70 A', '80 A', '100 A'], 1, '80 A is a standard size and meets it exactly.'),
        C('Smallest copper feeder conductor, 75 °C column (8 AWG 50 A, 6 AWG 65 A, 4 AWG 85 A, 3 AWG 100 A)?', ['6 AWG', '4 AWG', '3 AWG'], 1, '4 AWG at 85 A. The 75 °C column is allowed because the equipment is marked for it (110.14(C)(1)); otherwise it would be the 60 °C column and 3 AWG.'),
      ],
    },
    {
      title: 'The rooftop exhaust fan',
      body: `<p>The kitchen exhaust fan on the roof is wired to its starter. The arrow on the fan housing says it must turn <b>counterclockwise</b>. Start it (click the contactor) and look.</p>
<p>A three-phase motor’s direction follows the phase sequence. If it’s backwards, swap <b>any two</b> of its three leads. Turn the breaker off before you touch anything: lift two leads at the overloads with the Wire tool and land them crossed. (Lift one with the power on and watch what happens.)</p>`,
      board: fanBoard(), meter: ['VAC', 'CLAMP'], toggles: ['CB', 'M', 'OL'],
      tasks: [
        Q(`Overload setting at 125% of the fan’s ${FANA} A nameplate?`, 'A', FANOL, `${FANA} × 1.25 = ${FANOL} A (430.32(A)(1)).`, 0.01),
        { type: 'check', text: 'Start the fan.', test: (L) => L.part('M').closed && L.I('FAN:A') > 2 && !L.part('FAN').stalled, explain: 'It turns clockwise: backwards for this fan, so it would blow kitchen air back down the duct.' },
        { type: 'check', text: 'Make it turn counterclockwise, then start it again.', test: (L) => L.part('M').closed && L.part('FAN').dir === 'ccw' && L.I('FAN:A') > 2 && L.I('FAN:A') < FANOL && !L.part('FAN').stalled, explain: 'Swapping two leads reverses the phase sequence the motor sees, so its magnetic field rotates the other way. Swapping all three in rotation (A→B→C→A) changes nothing.' },
        { type: 'check', text: 'Clamp a motor lead to check the running current is under the overload setting.', test: (L) => L.part('FAN').dir === 'ccw' && clamp(L, 'RA', 2, FANOL) },
      ],
    },
    {
      title: 'Inspection',
      body: `<p>The inspector walks the suite. Answer as you would on site.</p>`,
      board: none,
      tasks: [
        C('The suite’s panel is 208Y/120 V. How much clear working space must there be in front of it (depth)?', ['2 ft', '3 ft', '4 ft'], 1, 'For 0–150 V to ground, 3 ft in every condition (110.26(A)(1)). 120 V to ground is in that band. Keep it clear: no storage in front of the panel, ever.'),
        C('The break-room receptacles next to the sink: GFCI?', ['Not in an office', 'Yes: kitchens and areas with a sink in other than dwelling units need GFCI protection (210.8(B))', 'Only the one nearest the sink'], 1, 'Commercial GFCI rules cover break rooms, bathrooms, rooftops, outdoors and more.'),
        C('The new panel needs which field label?', ['An arc flash warning (110.16(A))', 'None', 'A UL label'], 0, 'Equipment in other than dwelling units that’s likely to be examined or serviced while energized gets an arc flash warning.'),
        C('The ceiling fixtures are on an occupancy sensor. The exit signs?', ['Also on the sensor', 'On the emergency system, never switched off by a sensor', 'On a timer'], 1, 'Egress lighting and exit signs must be lit whenever the building is occupied, and stay on through an outage.'),
      ],
    },
  ],
};

export const TIER3_B = [L36, L37, L38, L39, L310];
export const TIER3_JOB = L312;
