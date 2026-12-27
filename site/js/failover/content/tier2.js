// tier2.js: Journeyman. Residential. P1 covers 2.1–2.5: safety, the service, grounding versus bonding,
// the open neutral, and the first boxes you wire. NEC references are to the 2023 edition.
import { TIER2_P2 } from './tier2b.js';
import { ac, sw, jn, W, W60, measured, measuredNear, nearly, small, probes } from './kit.js';

const onPart = (key, id) => key?.startsWith(id + '.');
const across = (e, p, q) => (onPart(e.red, p) && onPart(e.black, q)) || (onPart(e.red, q) && onPart(e.black, p));
const util = (id, x, y, extra = {}) => ({ id, kind: 'utility', x, y, label: 'pole transformer', ...extra });
const brk = (id, x, y, rating, label, extra = {}) => ({ id, kind: 'breaker', x, y, rating, on: true, label: label ?? `${rating} A`, ...extra });
const run = (id, x, y, gauge, len, label, extra = {}) => ({ id, kind: 'run', x, y, gauge, len, intact: true, label, ...extra });

// Live-dead-live: prove the meter on a known source, test every conductor combination, prove it again.
function liveDeadLive(L) {
  const ev = L.events;
  const live = (e) => e.mode === 'VAC' && probes(e, 'PU.L', 'PU.N') && nearly(e.value, 120, 0.03);
  const deadHN = (e) => e.mode === 'VAC' && probes(e, 'KH.a', 'KN.a') && small(e.value, 1);
  const deadHG = (e) => e.mode === 'VAC' && probes(e, 'KH.a', 'KG.a') && small(e.value, 1);
  const i1 = ev.findIndex(live);
  if (i1 < 0) return false;
  const i2 = ev.findIndex((e, i) => i > i1 && deadHN(e)), i3 = ev.findIndex((e, i) => i > i1 && deadHG(e));
  if (i2 < 0 || i3 < 0) return false;
  return ev.some((e, i) => i > Math.max(i2, i3) && live(e));
}

const groundingBoard = (opts = {}) => ({
  omega: W60, w: 760, h: 400,
  parts: [
    util('U', 40, 60),
    brk('CB', 200, 60, 20, '20 A breaker'),
    run('BH', 320, 60, '12', 50, 'hot · 50 ft 12 AWG'),
    { id: 'TO', kind: 'toaster', x: 480, y: 60, w: 1200, vr: 120, fault: false, label: 'toaster (metal case)' },
    jn('NB', 200, 180, 'neutral bar'),
    run('BN', 320, 180, '12', 50, 'neutral · 50 ft 12 AWG'),
    sw('MBJ', 200, 200, true, 90, 'main bonding jumper'),
    jn('GB', 200, 300, 'ground bar'),
    run('BG', 320, 300, '12', 50, 'equipment ground · 50 ft 12 AWG', { intact: opts.egc !== false }),
    { id: 'R1', kind: 'rod', x: 120, y: 340, label: 'service ground rod, 25 Ω' },
    jn('CASE', 600, 80, 'case'),
    { id: 'P', kind: 'person', x: 680, y: 80, touching: false, body: 1500, label: 'you' },
    sw('LR', 600, 160, !!opts.localRod, 90, 'clamp to a rod'),
    { id: 'R2', kind: 'rod', x: 600, y: 280, label: 'rod at the toaster, 25 Ω' },
    { id: 'E', kind: 'earth', x: 700, y: 340, r: 10, label: 'earth, 10 m away' },
    ...(opts.bootleg ? [sw('BOOT', 460, 140, true, 90, 'bootleg jumper')] : []),
  ],
  links: [
    W('U.X1', 'CB.line'), W('CB.load', 'BH.a'), W('BH.b', 'TO.h'),
    W('U.X0', 'NB.a'), W('NB.a', 'BN.a'), W('TO.n', 'BN.b'),
    W('NB.a', 'MBJ.a'), W('MBJ.b', 'GB.a'), W('GB.a', 'BG.a'), W('BG.b', 'TO.g'), W('GB.a', 'R1.a'),
    W('TO.g', 'CASE.a'), W('CASE.a', 'P.hand'), W('CASE.a', 'LR.a'), W('LR.b', 'R2.a'),
    ...(opts.bootleg ? [W('TO.n', 'BOOT.a'), W('BOOT.b', 'BG.b')] : []),
  ],
});
const gStep = (o) => ({ meter: ['VAC', 'CLAMP'], instruments: ['shock'], shock: 'P', stateParams: ['intact', 'fault', 'touching'], ...o });

const TIER2_P1 = [
  {
    id: '2.1', title: 'Shock, lockout and testing', hours: { class: 4, ojt: 4 },
    code: ['OSHA 1910.147', 'OSHA 1910.333', 'NFPA 70E 120.6'],
    steps: [
      {
        title: 'Current is what hurts you',
        body: `<p>Your body obeys Ohm’s law. Touch a hot conductor while standing on the ground and current flows through you to earth, then back to the utility transformer’s grounded neutral. <code>I = V / R_body</code>.</p>
<p>Body resistance depends on skin moisture, contact area, the path, and the voltage itself (skin breaks down above roughly 50 V). The values here are representative, not guarantees (IEC 60479-1).</p>`,
        board: { omega: W60, parts: [ac('V', 100, 100, 120, 0.05, '120 V to earth'), { id: 'E', kind: 'earth', x: 100, y: 240, label: 'neutral grounded at the transformer' }, jn('HOT', 300, 100, 'bare hot conductor'), { id: 'P', kind: 'person', x: 400, y: 100, touching: false, body: 1500, label: 'you' }], links: [W('V.N', 'E.e'), W('V.L', 'HOT.a'), W('HOT.a', 'P.hand')] },
        toggles: ['P'], instruments: ['shock'], shock: 'P',
        controls: [{ parts: 'P', param: 'body', label: 'Conditions', options: [[1500, 'Damp hand, damp concrete floor (≈1,500 Ω)'], [500, 'Wet hands, standing in water (≈500 Ω)'], [100000, 'Dry hand, rubber-soled boots (≈100 kΩ)']] }],
        tasks: [
          { type: 'predict', text: 'Damp hand, damp concrete: about 1,500 Ω. How much current flows through you, in mA?', unit: 'mA', answer: 80, tol: 0.03, explain: '120 V / 1,500 Ω = 80 mA. Look at the shock panel to see what that does.' },
          { type: 'check', text: 'Click the person to touch the conductor (it’s a simulation).', test: (L) => L.part('P').touching && L.part('P').body === 1500 && L.I('P') > 0.07 },
          { type: 'check', text: 'Change to rubber-soled boots and touch it again.', test: (L) => L.part('P').touching && L.part('P').body === 100000, explain: 'About 1.2 mA: a tingle. Insulation between you and earth is protection. That’s the idea behind insulated tools, rubber mats and gloves rated for the voltage.' },
          { type: 'choice', text: 'What mostly decides how badly a shock hurts you?', options: ['The voltage', 'The current, its path through the body (across the heart is worst) and how long it lasts', 'Whether it’s AC or DC'], correct: 1,
            explain: 'Voltage matters because it drives current, but the harm comes from current, path and duration. 60 Hz AC is especially bad: it’s close to the frequency that disrupts the heart’s rhythm, and it makes muscles clamp so you can’t let go. A GFCI limits duration: it trips within a fraction of a second at around 6 mA.' },
        ],
        leavesOut: 'Body impedance is modeled as one fixed resistance. Real body impedance falls as voltage rises, and the skin can break down during a shock.',
      },
      {
        title: 'Lockout/tagout',
        body: `<p>Most electrical work is done <b>de-energized</b>, and the procedure for making equipment safe is lockout/tagout (OSHA 29 CFR 1910.147 for the procedure; 1910.333 and NFPA 70E for electrical work). Energized work is allowed only when de-energizing would create a greater hazard or is infeasible, and it needs its own justification and permit.</p>
<p>Your employer’s written procedure governs. The order below follows the OSHA sequence.</p>`,
        board: { parts: [], links: [] },
        tasks: [
          { type: 'order', text: 'Put the steps in order (click them in sequence).', items: [
            { text: 'Prepare: identify every energy source (breakers, generators, solar, stored energy), using drawings and labels', why: 'you can’t shut off what you haven’t found. Preparation comes first.' },
            { text: 'Notify everyone affected that the equipment is going down', why: 'people who use the equipment are told before it’s shut down, not after.' },
            { text: 'Shut the equipment down by its normal controls', why: 'stop the load normally before isolating it; opening a disconnect under load can arc.' },
            { text: 'Isolate: open the breaker or disconnect', why: 'isolation comes after a normal shutdown.' },
            { text: 'Apply your own lock and tag to the isolating device', why: 'the lock goes on the device once it’s open.' },
            { text: 'Release or block stored energy (discharge capacitors, block moving parts)', why: 'stored energy is dealt with after the source is locked out.' },
            { text: 'Verify: test for absence of voltage, live-dead-live', why: 'verification is the last step before you touch anything.' },
          ], explain: 'Each worker puts on their own lock; nobody removes another person’s lock. And the verify step is never skipped, because the next step shows why.' },
        ],
      },
      {
        title: 'Test before you touch: live-dead-live',
        body: `<p>You’re replacing the kitchen receptacle. The panel directory says breaker 12; it’s off and locked. Before touching anything, test for absence of voltage:</p>
<ol><li><b>Live:</b> prove your meter works on a known live source.</li><li><b>Dead:</b> test the conductors you’ll touch: hot to neutral and hot to ground.</li><li><b>Live:</b> prove the meter again, so you know it didn’t fail during step 2.</li></ol>`,
        board: {
          omega: W60, w: 720, h: 360,
          parts: [
            util('U', 60, 60), brk('CB12', 220, 40, 20, '12 · “Kitchen” (locked off)', { on: false }), brk('CB14', 220, 120, 20, '14 · “Dining”'),
            jn('DH', 420, 40, 'dining receptacle'),
            jn('KH', 520, 120, 'hot'), jn('KN', 560, 120, 'neutral'), jn('KG', 600, 120, 'ground'),
            { id: 'EG', kind: 'earth', x: 600, y: 200, r: 0.1, label: 'ground bar' },
            ac('PU', 100, 240, 120, 0.1, 'known live receptacle'),
          ],
          links: [W('U.X1', 'CB12.line'), W('U.X1', 'CB14.line'), W('CB12.load', 'DH.a'), W('CB14.load', 'KH.a'), W('U.X0', 'KN.a'), W('KG.a', 'EG.e')],
        },
        decor: [{ x: 500, y: 92, w: 120, h: 50, label: 'kitchen receptacle' }],
        toggles: ['CB14'], meter: ['VAC'],
        tasks: [
          { type: 'check', text: 'Live: prove your meter on the known live receptacle.', test: (L) => measuredNear(L, 'VAC', 'PU.L', 'PU.N', 120, 0.03) },
          { type: 'check', text: 'Dead? Test the kitchen receptacle, hot to neutral.', test: (L) => measured(L, 'VAC', 'KH.a', 'KN.a'),
            explain: 'Breaker 12 is off and locked, and the receptacle reads 120 V. The directory is wrong: someone swapped circuits years ago. Panel directories are wrong often enough that testing is the only thing you can trust.' },
          { type: 'check', text: 'Find the breaker that really feeds it and turn it off.', test: (L) => !L.part('CB14').on && L.V('KH.a', 'KN.a') < 1, explain: 'In real life you’d lock and tag this one too, and fix the directory.' },
          { type: 'check', text: 'Now do live-dead-live properly: known source, then hot–neutral and hot–ground at the receptacle, then the known source again.', test: liveDeadLive,
            explain: 'Absence of voltage verified. NFPA 70E (120.6 in the 2024 edition) calls for testing each phase conductor phase to phase and phase to ground, and for checking the tester on a known source before and after. A non-contact tester alone doesn’t count.' },
        ],
      },
    ],
  },

  {
    id: '2.2', title: 'The service', hours: { class: 3, ojt: 3 },
    code: ['230', '230.79', '230.85'],
    steps: [
      {
        title: 'From the pole to the panel',
        body: `<p>The utility’s transformer feeds the house with three conductors: L1, L2 and the grounded neutral from the center tap. They pass through the meter to the <b>service disconnect</b> (the main breaker), then onto the panel’s bus bars. A one-family dwelling needs a service of at least 100 A (NEC 230.79(C)), and since the 2020 edition an emergency disconnect outside the house (230.85).</p>
<p>120 V loads connect from either leg to neutral. 240 V loads (water heaters, ranges, dryers, A/C) connect leg to leg.</p>`,
        board: {
          omega: W60, w: 720, h: 360,
          parts: [
            util('U', 40, 80),
            run('SA', 160, 80, '2/0', 50, 'service L1'), run('SN', 160, 120, '2/0', 50, 'service neutral'), run('SB', 160, 160, '2/0', 50, 'service L2'),
            brk('M1', 280, 80, 200, 'main 200 A'), brk('M2', 280, 320, 200, 'main 200 A'),
            { id: 'L1B', kind: 'bus', x: 400, y: 80, n: 11, label: 'L1 bus' }, { id: 'NB', kind: 'bus', x: 400, y: 200, n: 8, label: 'neutral bar' }, { id: 'L2B', kind: 'bus', x: 400, y: 320, n: 11, label: 'L2 bus' },
            { id: 'H1', kind: 'heater', x: 440, y: 100, rot: 90, w: 1200, vr: 120, label: '1200 W (L1)' },
            { id: 'H2', kind: 'heater', x: 500, y: 220, rot: 90, w: 480, vr: 120, label: '480 W (L2)' },
            { id: 'WH', kind: 'heater', x: 580, y: 160, rot: 90, w: 4500, vr: 240, label: '4500 W 240 V water heater' },
          ],
          links: [W('U.X1', 'SA.a'), W('U.X0', 'SN.a'), W('U.X2', 'SB.a'), W('SA.b', 'M1.line'), W('SB.b', 'M2.line'), W('M1.load', 'L1B.t1'), W('SN.b', 'NB.t1'), W('M2.load', 'L2B.t1'),
            W('L1B.t3', 'H1.a'), W('H1.b', 'NB.t3'), W('NB.t6', 'H2.a'), W('H2.b', 'L2B.t6'), W('L1B.t10', 'WH.a'), W('WH.b', 'L2B.t10')],
        },
        meter: ['VAC', 'CLAMP'],
        tasks: [
          { type: 'check', text: 'Measure L1 to neutral and L2 to neutral (any point on the bus bars).', test: (L) => L.find((e) => e.mode === 'VAC' && across(e, 'L1B', 'NB') && nearly(e.value, 120, 0.03)) && L.find((e) => e.mode === 'VAC' && across(e, 'L2B', 'NB') && nearly(e.value, 120, 0.03)) },
          { type: 'check', text: 'Measure L1 to L2.', test: (L) => L.find((e) => e.mode === 'VAC' && across(e, 'L1B', 'L2B') && nearly(e.value, 240, 0.03)), explain: 'A little under 240 V: the service conductors and transformer drop a volt or two under this load.' },
          { type: 'predict', text: 'What current does the 4,500 W, 240 V water heater draw?', unit: 'A', answer: 18.75, tol: 0.03 },
          { type: 'choice', text: 'Why doesn’t the water heater need a neutral?', options: ['It’s grounded instead', 'Its current goes out on one leg and returns on the other', 'It does; it’s hidden'], correct: 1, explain: 'A pure 240 V load has no 120 V parts (no clock, no controls at 120 V), so it needs only the two legs and an equipment ground. A range or dryer with 120 V controls needs the neutral too.' },
          { type: 'predict', text: 'The 1,200 W heater on L1 draws 10 A; the 480 W heater on L2 draws 4 A. What current flows on the service neutral?', unit: 'A', answer: 6, tol: 0.05 },
          { type: 'check', text: 'Clamp the service neutral to check.', test: (L) => L.find((e) => e.mode === 'CLAMP' && e.clamp === 'SN' && nearly(e.value, 6, 0.05)),
            explain: 'The two legs are 180° apart, so their neutral currents cancel: the neutral carries only the difference, 10 − 4 = 6 A. A perfectly balanced panel puts nothing on the neutral. Keep that in mind for the next lesson but one.' },
        ],
      },
    ],
  },

  {
    id: '2.3', title: 'Grounding versus bonding', hours: { class: 5, ojt: 3 },
    code: ['250.4(A)(5)', '250.24(B)', '250.28', '250.53(A)(2)', '250.118', '250.142(B)', '250.6'],
    steps: [
      gStep({
        title: 'What the equipment ground is for',
        body: `<p>Two words that get mixed up:</p>
<ul><li><b>Grounding</b> connects the system to the earth (ground rods, the water pipe). It limits voltage from lightning and utility surges and stabilizes voltage to earth.</li>
<li><b>Bonding</b> connects metal parts together and back to the source, so a fault has a low-impedance path home and every metal surface stays at the same potential.</li></ul>
<p>The equipment grounding conductor (EGC, the bare or green wire) is a bond. Its job is to carry fault current back to the source so the breaker trips fast (NEC 250.4(A)(5)). The <b>main bonding jumper</b> in the service panel (250.28) connects the neutral bar to the ground bar: that’s the only place they meet.</p>`,
        board: groundingBoard(), toggles: ['TO', 'CB'],
        tasks: [
          { type: 'choice', text: 'If the toaster’s hot conductor shorts to its metal case, about how much current flows?', options: ['About 20 A', 'About 400 A', 'About 40,000 A'], correct: 1,
            explain: '120 V across roughly 0.3 Ω: the transformer, the 50 ft hot, the 50 ft equipment ground, and the connections. A few hundred amps.' },
          { type: 'check', text: 'Click the toaster to create the fault.', test: (L) => L.trips.some((t) => t.kind === 'breaker' && t.why === 'magnetic'),
            explain: 'The breaker’s magnetic element trips within about a cycle (1/60 s). The case was energized for a few milliseconds. That’s the whole purpose of the EGC.' },
        ],
      }),
      gStep({
        title: 'No equipment ground',
        body: `<p>Old two-wire wiring has no EGC. Here the equipment ground is missing and the fault is already there. The breaker is fine. Is the toaster?</p>`,
        board: groundingBoard({ egc: false }), toggles: ['TO', 'P', 'CB'],
        tasks: [
          { type: 'check', text: 'Create the fault, then measure the toaster case to earth.', test: (L) => L.find((e) => e.mode === 'VAC' && probes(e, 'CASE.a', 'E.e') && e.state.TO && nearly(e.value, 120, 0.03)) },
          { type: 'predict', text: 'You touch the case (1,500 Ω). The return path is through the earth to two 25 Ω rods in parallel. Current through you, in mA?', unit: 'mA', answer: (120 / 1512.5) * 1000, tol: 0.05, explain: '120 / (1,500 + 12.5) ≈ 79 mA.' },
          { type: 'check', text: 'Touch it (click the person).', test: (L) => L.part('P').touching && L.part('TO').fault && L.I('P') > 0.05,
            explain: 'The breaker never trips: 79 mA is nothing to a 20 A breaker. The case sits at 120 V until someone completes the circuit. Without an EGC, a fault is invisible until it hurts someone. (A GFCI would have tripped at about 6 mA, which is why the NEC allows a GFCI as the fix for ungrounded receptacles, 406.4(D)(2).)' },
        ],
      }),
      gStep({
        title: '“Just drive a ground rod”',
        body: `<p>A common belief: if there’s no ground wire, clamp the appliance to a ground rod. Here the case is bonded to its own 25 Ω rod instead of an EGC.</p>`,
        board: groundingBoard({ egc: false, localRod: true }), toggles: ['TO', 'CB'],
        tasks: [
          { type: 'predict', text: 'With the fault on, current flows case → rod → earth → the service and pole rods (12.5 Ω together) → neutral. About how many amps?', unit: 'A', answer: (L) => 120 / (25 + 12.5 + 0.35), tol: 0.08, explain: '120 / (25 + 12.5 + about 0.35) ≈ 3.2 A.' },
          { type: 'check', text: 'Create the fault. Does the breaker trip? Measure the case to earth.', test: (L) => L.part('TO').fault && !L.part('CB').tripped && L.find((e) => e.mode === 'VAC' && probes(e, 'CASE.a', 'E.e') && e.state.TO && e.value > 50),
            explain: 'About 3 A: the 20 A breaker will never trip, and the case sits near 80 V to the earth around it for as long as the fault lasts. <b>The earth is not an effective ground-fault current path</b> (NEC 250.4(A)(5)). A rod can supplement an EGC (250.54) but never replace it. And notice that one rod is “25 Ω”: that’s the benchmark that triggers a second rod (250.53(A)(2)), and it’s still hopeless for clearing faults.' },
        ],
      }),
      gStep({
        title: 'The missing main bonding jumper',
        body: `<p>Now the EGC is back, but the main bonding jumper between the neutral bar and the ground bar is missing. (It happens: someone swaps a panel and forgets the green screw.)</p>`,
        board: (() => { const b = groundingBoard(); b.parts.find((p) => p.id === 'MBJ').closed = false; return b; })(), toggles: ['TO', 'MBJ', 'CB'],
        tasks: [
          { type: 'check', text: 'Create the fault and measure the case to earth.', test: (L) => L.part('TO').fault && !L.part('MBJ').closed && !L.part('CB').tripped && L.find((e) => e.mode === 'VAC' && probes(e, 'CASE.a', 'E.e') && e.state.TO && e.value > 30),
            explain: 'The EGC brings the fault current to the ground bar, and then it has nowhere to go but the ground rod, through the earth to the pole. About 2.4 A, no trip, and every grounded metal surface in the house sits around 60 V.' },
          { type: 'check', text: 'Install the main bonding jumper (click it).', test: (L) => L.part('MBJ').closed && L.trips.some((t) => t.kind === 'breaker' && t.why === 'magnetic'),
            explain: 'Now the fault current goes EGC → ground bar → bonding jumper → neutral → transformer, a few hundred amps, and the breaker clears it. The main bonding jumper is what connects the equipment grounding system to the source (250.24(C), 250.28).' },
        ],
      }),
      gStep({
        title: 'Neutral and ground meet once',
        body: `<p>Someone has jumped neutral to ground at this receptacle (a “bootleg ground”). It makes a plug-in tester show “correct”. Is it?</p>`,
        board: groundingBoard({ bootleg: true }), toggles: ['BN', 'BG', 'CB'],
        tasks: [
          { type: 'check', text: 'Clamp the equipment ground run while the toaster works normally.', test: (L) => L.find((e) => e.mode === 'CLAMP' && e.clamp === 'BG' && e.value > 2),
            explain: 'About half the toaster’s current returns on the bare equipment ground, which is in parallel with the neutral. Current on the EGC in normal operation is objectionable current (250.6), and a neutral may not be connected to grounding conductors downstream of the service (250.24(B), 250.142(B)).' },
          { type: 'check', text: 'Now make it worse: break the EGC and the neutral (two-wire wiring with a loose neutral), then measure the toaster case to earth.', test: (L) => !L.part('BN').intact && !L.part('BG').intact && L.find((e) => e.mode === 'VAC' && probes(e, 'CASE.a', 'E.e') && e.value > 100),
            explain: 'With the neutral open, the toaster’s element connects its neutral side to the hot, and the bootleg jumper connects that to the case: 120 V on the case with no fault at all. This is why bootleg grounds are dangerous, and why the bond belongs at the service only.' },
        ],
      }),
    ],
  },

  {
    id: '2.4', title: 'The open neutral', hours: { class: 3, ojt: 2 },
    code: ['210.4(B)', '300.13(B)'],
    steps: [
      {
        title: 'Lose the neutral on a shared circuit',
        body: `<p>A <b>multiwire branch circuit</b> (MWBC) is two hots on opposite legs sharing one neutral, run in one 12/3 cable. It saves copper, because the neutral carries only the difference between the two currents.</p>
<p>Room A runs 600 W (24 Ω), room B runs 1,200 W (12 Ω). Now the shared neutral splice comes loose.</p>`,
        board: mwbc(), toggles: ['RN'],
        meter: ['VAC', 'CLAMP'], stateParams: ['intact'],
        tasks: [
          { type: 'predict', text: 'With the neutral open, the two rooms are in series across 240 V. What voltage does room A get?', unit: 'V', answer: 160, tol: 0.03, explain: 'I = 240 / (24 + 12) = 6.67 A; room A: 6.67 × 24 = 160 V; room B: 80 V.' },
          { type: 'check', text: 'Open the neutral (click it) and measure room A’s load.', test: (L) => !L.part('RN').intact && L.find((e) => e.mode === 'VAC' && probes(e, 'LA.a', 'LA.b') && e.value > 150) },
          { type: 'choice', text: 'Which room’s electronics get damaged?', options: ['Room A, the lighter load: it gets 160 V', 'Room B, the heavier load', 'Neither'], correct: 0,
            explain: 'The lighter load has the higher resistance and takes the bigger share of the 240 V. That’s why the NEC requires the two hots of an MWBC to be disconnected together (handle ties or a 2-pole breaker, 210.4(B)), and why the neutral of an MWBC must not depend on a device: splice it with a pigtail, don’t run it through a receptacle’s terminals (300.13(B)). A lost service neutral does the same thing to a whole house.' },
        ],
      },
      {
        title: 'Why opposite legs matter',
        body: `<p>The neutral is the same size as the hots and has no breaker of its own. Its current is the <b>difference</b> of the two hots only if they’re on opposite legs.</p>`,
        board: mwbc(), toggles: ['SEL'],
        meter: ['CLAMP'], stateParams: ['pos'],
        tasks: [
          { type: 'predict', text: 'Room A draws 5 A, room B 10 A, on opposite legs. Neutral current?', unit: 'A', answer: 5, tol: 0.05 },
          { type: 'check', text: 'Clamp the shared neutral.', test: (L) => L.find((e) => e.mode === 'CLAMP' && e.clamp === 'RN' && e.state.SEL === 2 && nearly(e.value, 5, 0.05)) },
          { type: 'check', text: 'Now move room B’s breaker to the same leg as room A (click the selector) and clamp the neutral again.', test: (L) => L.find((e) => e.mode === 'CLAMP' && e.clamp === 'RN' && e.state.SEL === 1 && nearly(e.value, 15, 0.05)),
            explain: 'On the same leg the currents are in phase and add: 15 A on a neutral sized for 20 A, with nothing to protect it if the loads grow. That’s why an MWBC must land on opposite legs (a 2-pole breaker guarantees it) and why the code ties the handles.' },
        ],
      },
    ],
  },

  {
    id: '2.5', title: 'Your first boxes: a light and a switch', hours: { class: 3, ojt: 6 },
    code: ['404.2(B)', '404.2(C)', '200.7(C)(1)', '200.10(C)', '410.90', '250.148', '240.4(D)', '110.14(A)'],
    steps: [
      boxStep('Power at the switch', `<p>Now you’re in the boxes. Power comes from the panel to the switch box in 14/2 NM cable (black, white, bare), then a second 14/2 goes on to the ceiling box. A 15 A breaker protects the 14 AWG conductors (NEC 240.4(D)).</p>
<p>Use the <b>Wire</b> tool: click two conductor ends to splice them (a wire nut), or a conductor and a screw to land it. Brass screws take hots, silver takes neutral, green takes ground. When you’re done, press <b>Test it</b>: the game tries every switch position, checks polarity and grounding, and puts a fault on the fixture to see whether the breaker clears it.</p>`, jobPowerAtSwitch()),
      boxStep('Power at the light, with a neutral at the switch', `<p>This time the power reaches the ceiling box first, and the switch hangs off it on a “switch loop”. Since the 2011 edition, the NEC generally wants a neutral in every lighting switch box (404.2(C)), for smart switches and occupancy sensors, so the loop is 14/3: black, red, white, bare.</p>
<p>The switch interrupts the hot; the white in the switch box stays capped, ready for the future.</p>`, jobSwitchLoop14_3()),
      boxStep('The old switch loop (re-identify the white)', `<p>You’ll see this in older houses: a switch loop in 14/2, with no neutral in the switch box. The white conductor carries the <b>always-hot supply</b> down to the switch, and the black brings the <b>switched hot</b> back. A white used as a hot must be re-identified at every place it’s visible: choose <b>Tape</b> and click both ends of that white (NEC 200.7(C)(1)).</p>
<p class="muted small">New work in most cases needs a neutral at the switch, as in the last job (404.2(C)). Learn this one so you recognize it.</p>`, jobSwitchLoop14_2()),
    ],
  },
];

function mwbc() {
  return {
    omega: W60, w: 720, h: 380,
    parts: [
      util('U', 40, 80),
      brk('CBA', 220, 80, 20, 'A · 20 A'),
      { id: 'SEL', kind: 'spdt', x: 200, y: 240, pos: 2, flip: true, label: 'B lands on' },
      brk('CBB', 320, 240, 20, 'B · 20 A'),
      run('RA', 340, 80, '12', 40, 'hot A · 40 ft'), run('RB', 440, 240, '12', 40, 'hot B · 40 ft'),
      run('RN', 340, 140, '12', 40, 'shared neutral · 40 ft'),
      { id: 'LA', kind: 'heater', x: 500, y: 100, rot: 90, w: 600, vr: 120, label: 'room A · 600 W' },
      { id: 'LB', kind: 'heater', x: 620, y: 260, rot: 90, w: 1200, vr: 120, label: 'room B · 1200 W' },
      jn('NJ', 560, 200, 'neutral splice'),
    ],
    links: [
      W('U.X1', 'CBA.line'), W('U.X1', 'SEL.t1'), W('U.X2', 'SEL.t2', { via: [[150, 160], [150, 260]] }), W('SEL.c', 'CBB.line'),
      W('CBA.load', 'RA.a'), W('CBB.load', 'RB.a'), W('RA.b', 'LA.a'), W('RB.b', 'LB.a'),
      W('LA.b', 'NJ.a'), W('NJ.a', 'LB.b'), W('RN.b', 'NJ.a'), W('U.X0', 'RN.a'),
    ],
  };
}

function boxStep(title, body, job) {
  return {
    title, body, view: 'box', board: job.board, grade: job.grade, decor: job.decor,
    toggles: ['S'], meter: ['VAC', 'OHM', 'NCV'], tools: ['wire', 'tape'],
    tasks: [
      { type: 'grade', text: 'Wire both boxes, then press Test it.', explain: 'It works, it’s safe, and it’s to code. The test you just passed is what an inspector checks at the trim inspection, done with a meter.' },
      { type: 'check', text: 'Flip the switch and watch the lamp.', test: (L) => L.part('S').closed && L.V('LH.hot', 'LH.neu') > 100 },
    ],
  };
}

function panelPart() { return { id: 'P', kind: 'panel', x: 20, y: 40, rating: 15, label: 'panel · 15 A breaker' }; }
function fixedLinks(cable) { return [{ a: 'P.L', b: `${cable}.A.blk`, fixed: true }, { a: 'P.N', b: `${cable}.A.wht`, fixed: true }, { a: 'P.G', b: `${cable}.A.gnd`, fixed: true }]; }
function lampHolder(x, y) { return { id: 'LH', kind: 'lampholder', x, y, w: 60, vr: 120, label: '60 W lamp' }; }
function swDev(x, y) { return { id: 'S', kind: 'sw1p', x, y, closed: false, label: 'switch' }; }

function jobPowerAtSwitch() {
  return {
    board: {
      omega: W60, w: 760, h: 420,
      parts: [
        panelPart(),
        { id: 'C1', kind: 'cable', gauge: '14', len: 25, cond: ['blk', 'wht', 'gnd'], label: '14/2 NM · 25 ft', A: { x: 180, y: 80, dy: 50 }, B: { x: 290, y: 90, dy: 30 } },
        swDev(340, 110),
        { id: 'C2', kind: 'cable', gauge: '14', len: 15, cond: ['blk', 'wht', 'gnd'], label: '14/2 NM · 15 ft', A: { x: 290, y: 280, dy: 30 }, B: { x: 530, y: 90, dy: 30 } },
        lampHolder(580, 250),
      ],
      links: fixedLinks('C1'),
    },
    decor: [{ x: 260, y: 40, w: 200, h: 350, label: 'switch box' }, { x: 500, y: 40, w: 240, h: 350, label: 'ceiling box' }],
    grade: { panel: 'P', switches: ['S'], lamps: [{ id: 'LH', on: (s) => s.S }], grounds: ['S.G', 'LH.G'], cables: ['C1', 'C2'], neutralAt: { label: 'switch box', terms: ['C1.B.wht', 'C2.A.wht'] } },
  };
}
function jobSwitchLoop14_3() {
  return {
    board: {
      omega: W60, w: 760, h: 420,
      parts: [
        panelPart(),
        { id: 'C1', kind: 'cable', gauge: '14', len: 25, cond: ['blk', 'wht', 'gnd'], label: '14/2 NM · 25 ft', A: { x: 180, y: 80, dy: 50 }, B: { x: 290, y: 80, dy: 30 } },
        lampHolder(320, 250),
        { id: 'C2', kind: 'cable', gauge: '14', len: 15, cond: ['blk', 'red', 'wht', 'gnd'], label: '14/3 NM · 15 ft', A: { x: 450, y: 80, dy: 30 }, B: { x: 570, y: 80, dy: 30 } },
        swDev(620, 140),
      ],
      links: fixedLinks('C1'),
    },
    decor: [{ x: 260, y: 40, w: 220, h: 350, label: 'ceiling box' }, { x: 540, y: 40, w: 200, h: 350, label: 'switch box' }],
    grade: { panel: 'P', switches: ['S'], lamps: [{ id: 'LH', on: (s) => s.S }], grounds: ['S.G', 'LH.G'], cables: ['C1', 'C2'], neutralAt: { label: 'switch box', terms: ['C2.B.wht'] } },
  };
}
function jobSwitchLoop14_2() {
  const j = jobSwitchLoop14_3();
  const c2 = j.board.parts.find((p) => p.id === 'C2');
  c2.cond = ['blk', 'wht', 'gnd']; c2.label = '14/2 NM · 15 ft';
  delete j.grade.neutralAt;
  return j;
}

export const TIER2 = [...TIER2_P1, ...TIER2_P2];
