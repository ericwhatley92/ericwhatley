// tier1.js: Apprentice. First principles on the bench. Every number a task expects is either computed from
// the live circuit or worked by hand in a comment, and test/lessons.test.js plays each step through.
import { bat, ac, res, lamp, sw, jn, W, W60, measured, measuredNear, anyNear, nearly, small, probes } from './kit.js';

const series = (removable = false) => ({
  removable,
  parts: [bat('B', 100, 120), sw('S', 200, 60), lamp('LP', 400, 120, 6, 12, 90, '12 V 6 W lamp')],
  links: [W('B.+', 'S.a'), W('S.b', 'LP.a'), W('LP.b', 'B.-')],
});

export const TIER1 = [
  {
    id: '1.1', title: 'Charge, current and voltage', hours: { class: 3, ojt: 1 },
    steps: [
      {
        title: 'A circuit is a loop',
        body: `<p>Everything electrical is charge moving, or wanting to move. A battery uses chemistry to push electrons out of its negative terminal and pull them into its positive one. Connect the two through a lamp and charge flows around the loop: that flow is <b>current</b>, measured in amperes (A). One ampere is one coulomb of charge (about 6.24 × 10¹⁸ electrons) passing a point each second.</p>
<p>The push is <b>voltage</b>, measured in volts (V): the energy each coulomb gains going through the battery and gives up going through the lamp. One volt is one joule per coulomb.</p>
<p>Break the loop anywhere and the flow stops everywhere. That’s all a switch does.</p>`,
        board: series(), toggles: ['S'],
        tasks: [
          { type: 'check', text: 'Click the switch to close it and light the lamp.', test: (L) => L.part('S').closed && L.I('LP') > 0.4,
            explain: 'Electrons actually drift from the battery’s − terminal to its +, at a fraction of a millimeter per second. By a convention older than the electron, current is drawn the other way, + to −. Every diagram, meter and textbook uses that conventional current, and so does this game. The lamp lights at once because the electric field travels at nearly the speed of light, even though each electron barely moves.' },
        ],
      },
      {
        title: 'Voltage is between two points',
        body: `<p>Voltage is always a <b>difference between two points</b>. That’s why a voltmeter has two probes, and why you measure <b>across</b> a part: one probe on each side of it.</p>
<p>Pick the red probe from the meter panel, click a terminal, then do the same with the black probe. The meter reads the voltage of red relative to black.</p>`,
        board: series(), toggles: ['S'], meter: ['VDC'],
        tasks: [
          { type: 'predict', text: 'With the switch closed, what voltage do you expect across the lamp?', unit: 'V', answer: 12, tol: 0.03,
            explain: 'The lamp is the only thing in the loop that uses energy, so nearly all of the battery’s 12 V appears across it (the wires and switch take a few millivolts).' },
          { type: 'check', text: 'Close the switch and measure across the lamp (red on its top terminal, black on its bottom).', test: (L) => measuredNear(L, 'VDC', 'LP.a', 'LP.b', 12, 0.03, (e) => e.state.S),
            explain: 'If you got −12 V, your probes were reversed: a DC voltmeter tells you which side is more positive.' },
          { type: 'predict', text: 'If you open the switch, what will the voltage across the lamp be?', unit: 'V', answer: 0, tolAbs: 0.2,
            explain: 'With no current, the lamp drops no voltage (V = IR with I = 0), so both its ends sit at the same potential.' },
          { type: 'check', text: 'Open the switch and measure across the lamp again.', test: (L) => measured(L, 'VDC', 'LP.a', 'LP.b', (e) => !e.state.S && small(e.value, 0.05)) },
          { type: 'predict', text: 'Still with the switch open: what will the meter read if you move the probes <b>across the switch</b> (red on its left terminal, black on its right)?', unit: 'V', answer: 12, tol: 0.03,
            hint: 'Ignore what the meter shows now: that’s across the lamp. Follow each switch terminal back through the wires (and the lamp, which drops nothing with no current) to a battery terminal. Which battery terminal does each side reach?',
            explain: 'The lamp connects one side of the switch to the battery’s −, and the wire connects the other to its +. With no current there’s no drop anywhere else, so all 12 V appears across the gap.' },
          { type: 'check', text: 'Now check it: with the switch still open, measure across the switch.', test: (L) => measuredNear(L, 'VDC', 'S.a', 'S.b', 12, 0.03, (e) => !e.state.S),
            explain: 'This is one of the most useful facts in troubleshooting: <b>the full voltage appears across an open</b>. An open switch, a blown fuse, a broken splice: in a live circuit, the break is where your meter finds the source voltage, and everywhere else reads near zero.' },
        ],
      },
      {
        title: 'Current is the same all the way around',
        body: `<p>Current is measured <b>through</b> a part, so the meter has to become part of the loop. Choose <b>Wire</b> in the toolbar and click a wire to lift it, which opens a gap. Then switch the meter to <b>A</b> and bridge the gap with the probes. In amps mode the meter is a tiny resistance (about 0.1 Ω here), so the current flows through it.</p>`,
        board: series(true), toggles: ['S'], meter: ['VDC', 'A'],
        tasks: [
          { type: 'predict', text: 'The lamp is rated 12 V, 6 W, so its hot resistance is 24 Ω. What current flows?', unit: 'A', answer: 0.5, tol: 0.03,
            explain: 'I = V / R = 12 V / 24 Ω = 0.5 A. (The 24 Ω comes from P = V²/R, which lesson 1.4 covers.)' },
          { type: 'check', text: 'Close the switch, lift one wire, and measure the current in the gap.', test: (L) => anyNear(L, 'A', 0.5, 0.03, (e) => e.state.S),
            hint: 'Wire tool: click a wire to remove it. Then red probe on one side of the gap, black on the other.' },
          { type: 'check', text: 'Put that wire back (Wire tool: click one terminal, then the other), lift a different one, and measure again.', test: (L) => {
            const firsts = L.allEvents.filter((e) => e.mode === 'A' && nearly(e.value, 0.5) && e.state.S).map((e) => [e.red, e.black].sort().join('|'));
            return new Set(firsts).size >= 2;
          }, explain: 'Same current. In a series loop, charge has nowhere else to go, so the current is identical at every point. That’s Kirchhoff’s current law in its simplest form; lesson 1.6 does the general case.' },
        ],
        leavesOut: 'Real meters have a burden voltage in amps mode (a few hundred millivolts at full scale) and two current jacks: a fused milliamp jack and a 10 A jack. Here there is one 10 A range.',
      },
    ],
  },

  {
    id: '1.2', title: 'Your meter', hours: { class: 2, ojt: 2 },
    steps: [
      {
        title: 'A voltmeter is part of the circuit',
        body: `<p>A digital voltmeter isn’t a perfect observer: it connects a resistance between its probes, usually <b>10 MΩ</b>. Across a low-resistance part that’s like nothing at all. Across a high-resistance part it steals some current and reads low.</p>
<p>These two resistors are equal, so the midpoint should be at half of 12 V. Use the control under the board to swap the resistor values.</p>`,
        board: { parts: [bat('B', 100, 100), res('R1', 300, 60, 1e6, 90), res('R2', 300, 160, 1e6, 90)], links: [W('B.+', 'R1.a'), W('R1.b', 'R2.a'), W('B.-', 'R2.b')] },
        meter: ['VDC', 'LOZ'],
        controls: [{ parts: ['R1', 'R2'], param: 'r', label: 'Both resistors', options: [[1e6, '1 MΩ each'], [1000, '1 kΩ each']] }],
        tasks: [
          { type: 'predict', text: 'In theory, what’s the voltage across R2?', unit: 'V', answer: 6, tol: 0.01 },
          { type: 'check', text: 'With 1 MΩ resistors, measure across R2 in V⎓ mode.', test: (L) => measured(L, 'VDC', 'R2.a', 'R2.b', (e) => e.state && Math.abs(Math.abs(e.value) - 5.714) < 0.02) },
          { type: 'choice', text: 'Why does it read about 5.71 V instead of 6 V?', options: ['The battery is weak', 'The meter’s 10 MΩ sits in parallel with R2, so the bottom half is really 0.91 MΩ', 'The resistors are out of tolerance'], correct: 1,
            why: { 0: 'The battery measures 12 V. Something about this measurement is pulling the midpoint down.', 2: 'They’re exactly 1 MΩ here. Look at what the meter adds.' },
            explain: '1 MΩ ∥ 10 MΩ = 0.909 MΩ, and 12 V × 0.909 / 1.909 = 5.71 V. Rule of thumb: a meter’s impedance should be at least 100× the impedance of what it’s across for a reading within about 1%.' },
          { type: 'check', text: 'Switch both resistors to 1 kΩ and measure R2 again.', test: (L) => measured(L, 'VDC', 'R2.a', 'R2.b', (e) => L.part('R2').r === 1000 && nearly(e.value, 6, 0.002)),
            explain: 'Now the meter is 10,000× the resistor and the reading is 6.00 V. Try LoZ mode too: a low-impedance (≈3 kΩ) input. On the 1 MΩ divider it collapses the reading to almost nothing. Electricians use LoZ on purpose, to drain the “ghost voltage” a long unused conductor picks up from its neighbors, so it can’t fool you into thinking the conductor is live.' },
        ],
      },
      {
        title: 'Ohms only on a dead circuit',
        body: `<p>An ohmmeter measures resistance by pushing its own small current (here 1 mA) through the part and reading the voltage that results: <code>R = V / I</code>. Any other voltage in the circuit corrupts that, so <b>resistance is only measured on a de-energized circuit</b>. On mains voltage, a meter in ohms mode can be damaged, or worse.</p>`,
        board: { parts: [bat('B', 100, 100), sw('S', 180, 60, true), res('R', 360, 100, 100, 90, '100 Ω'), lamp('LP', 460, 240, 60, 120, 0, '60 W 120 V lamp, out of its socket')], links: [W('B.+', 'S.a'), W('S.b', 'R.a'), W('B.-', 'R.b')] },
        toggles: ['S'], meter: ['VDC', 'OHM'],
        tasks: [
          { type: 'check', text: 'Measure the resistor’s resistance correctly.', test: (L) => measured(L, 'OHM', 'R.a', 'R.b', (e) => !e.live && nearly(e.value, 100, 0.01)), hint: 'Open the switch first.',
            explain: 'With the switch open, the battery is disconnected from the resistor and the meter sees only the 100 Ω. If you tried it live first, you saw the meter refuse: that’s the habit to build.' },
          { type: 'check', text: 'Now measure the loose 60 W lamp.', test: (L) => measured(L, 'OHM', 'LP.a', 'LP.b', (e) => nearly(e.value, 240 / 13, 0.02)) },
          { type: 'choice', text: 'Lit, a 60 W 120 V lamp is 240 Ω (R = V²/P). Why does your meter read about 18 Ω?', options: ['The meter is broken', 'Tungsten’s resistance rises about 13× as the filament heats to roughly 2,700 °C', 'Ohmmeters always read low'], correct: 1,
            explain: 'Cold tungsten is about one-thirteenth of its hot resistance, which is why an incandescent lamp draws a big inrush current for the first few cycles. Resistance depends on temperature for every conductor; for copper it’s about +0.39% per °C, which is why the NEC’s conductor tables state a temperature.' },
        ],
        leavesOut: 'Lamps here are a fixed resistance while lit (their hot value) and a fixed cold value under an ohmmeter. A real filament’s resistance varies continuously with how hot it is.',
      },
      {
        title: 'The mistake everyone makes once',
        body: `<p>In amps mode the meter is a near short (0.1 Ω). Put it <b>across</b> a source instead of in series and the only limit on the current is the source’s own internal resistance. Do it here, on purpose, so you never do it for real.</p>`,
        board: { parts: [bat('B', 260, 100, 12, 0.02, '12 V sealed lead-acid')], links: [] },
        meter: ['VDC', 'A'], meterStart: { mode: 'A' }, expectFuse: true,
        tasks: [
          { type: 'check', text: 'Leave the meter in amps and touch the probes across the battery.', test: (L) => L.trips.some((t) => t.kind === 'meterFuse'),
            explain: 'About 100 A: 12 V ÷ (0.02 Ω battery + 0.1 Ω meter). The meter’s fuse blew, which is its job. A good meter uses a high-rupturing-capacity (HRC) fuse that can interrupt thousands of amps without exploding. On a 480 V switchboard with tens of thousands of amps available, a cheap meter with a glass fuse can turn into an arc flash in your hands.' },
          { type: 'check', text: 'Replace the fuse (button on the meter).', test: (L) => L.board.meter.fuseOk },
          { type: 'choice', text: 'Meters carry a measurement category (CAT) rating for where they can be used safely. Which do you need at a service entrance or utility meter base?', options: ['CAT II', 'CAT III', 'CAT IV'], correct: 2,
            why: { 0: 'CAT II is for things plugged into receptacles: the far end of branch circuits.', 1: 'CAT III covers the building’s distribution (panels, feeders, hard-wired equipment), but not the service where the utility connects.' },
            explain: 'CAT IV is the origin of the installation: the utility side, where the available fault current and transient energy are highest. The category matters more than the voltage: a CAT III 1000 V meter is not rated for a CAT IV location. Check your meter and its leads (IEC 61010).' },
        ],
      },
    ],
  },

  {
    id: '1.3', title: 'Resistance and Ohm’s law', hours: { class: 3, ojt: 1 },
    steps: [
      {
        title: 'Ohm’s law',
        body: `<p>For most conductors at a steady temperature, current is proportional to voltage. The constant is resistance: <code>V = I × R</code>. Rearranged: <code>I = V / R</code> and <code>R = V / I</code>. One ohm passes one ampere with one volt across it.</p>`,
        board: { removable: true, parts: [bat('B', 100, 100), res('R', 300, 100, 470, 90)], links: [W('B.+', 'R.a'), W('B.-', 'R.b')] },
        meter: ['VDC', 'A'],
        controls: [{ parts: 'R', param: 'r', label: 'Resistor', options: [[100, '100 Ω'], [220, '220 Ω'], [470, '470 Ω'], [1000, '1 kΩ'], [2200, '2.2 kΩ']] }],
        tasks: [
          { type: 'predict', text: 'With the 470 Ω resistor, what current flows? (in mA)', unit: 'mA', answer: 25.53, tol: 0.02, explain: '12 V / 470 Ω = 0.02553 A = 25.5 mA.' },
          { type: 'check', text: 'Measure it: lift a wire and put the meter in the gap.', test: (L) => anyNear(L, 'A', 0.02553, 0.02, () => L.part('R').r === 470) },
          { type: 'predict', text: 'If you switch to 1 kΩ, what current will flow? (in mA)', unit: 'mA', answer: 12, tol: 0.02 },
          { type: 'check', text: 'Measure it.', test: (L) => anyNear(L, 'A', 0.012, 0.02, () => L.part('R').r === 1000), explain: 'Double the resistance (roughly), half the current, at the same voltage.' },
        ],
      },
      {
        title: 'Find the unknown',
        body: `<p>This resistor’s label is gone, and the meter’s ohms range is broken. Find its value from a voltage and a current.</p>`,
        board: { removable: true, parts: [bat('B', 100, 100), res('R', 300, 100, 330, 90, '?')], links: [W('B.+', 'R.a'), W('B.-', 'R.b')] },
        meter: ['VDC', 'A'],
        tasks: [
          { type: 'predict', text: 'What is its resistance?', unit: 'Ω', answer: 330, tol: 0.03, hint: 'Measure the voltage across it, then the current through it, and divide.', explain: 'R = V / I ≈ 12.0 V / 36.4 mA = 330 Ω. This is how a four-wire (Kelvin) measurement works too: force a known current, measure the voltage separately.' },
        ],
      },
      {
        title: 'Wire has resistance',
        body: `<p>A conductor’s resistance is <code>R = ρ L / A</code>: proportional to length, inversely proportional to cross-sectional area, times the material’s resistivity ρ (copper: 1.72 × 10⁻⁸ Ω·m at 20 °C). American Wire Gauge runs backwards: a smaller number is a thicker wire, and every 3 gauges halves the resistance (the area doubles).</p>
<p>Electricians use NEC Chapter 9, Table 8, which lists the DC resistance per 1,000 ft at 75 °C. For example 14 AWG solid copper is 3.07 Ω per 1,000 ft.</p>`,
        board: { parts: [{ id: 'WR', kind: 'run', x: 240, y: 140, gauge: '14', len: 100 }], links: [] },
        meter: ['OHM'],
        controls: [
          { parts: 'WR', param: 'gauge', label: 'Gauge', options: [['14', '14 AWG'], ['12', '12 AWG'], ['10', '10 AWG']] },
          { parts: 'WR', param: 'len', label: 'Length', options: [[50, '50 ft'], [100, '100 ft'], [200, '200 ft']] },
        ],
        tasks: [
          { type: 'predict', text: 'Resistance of 100 ft of 14 AWG copper?', unit: 'Ω', answer: 0.307, tol: 0.03, explain: '3.07 Ω per 1,000 ft × 100 ft / 1,000 = 0.307 Ω.' },
          { type: 'check', text: 'Measure it end to end.', test: (L) => measured(L, 'OHM', 'WR.a', 'WR.b', (e) => L.part('WR').gauge === '14' && L.part('WR').len === 100 && nearly(e.value, 0.307, 0.02)) },
          { type: 'predict', text: 'Predict 100 ft of 12 AWG.', unit: 'Ω', answer: 0.193, tol: 0.03, explain: 'Table 8: 1.93 Ω per 1,000 ft, so 0.193 Ω.' },
          { type: 'check', text: 'Change the gauge and measure it.', test: (L) => measured(L, 'OHM', 'WR.a', 'WR.b', (e) => L.part('WR').gauge === '12' && L.part('WR').len === 100 && nearly(e.value, 0.193, 0.02)) },
          { type: 'choice', text: 'A 14 AWG branch circuit runs 75 ft from the panel to a heater. What’s the resistance of the circuit’s wiring?', options: ['0.23 Ω', '0.46 Ω', '3.07 Ω'], correct: 1,
            why: { 0: 'That’s one conductor. Current goes out on the hot and comes back on the neutral.', 2: 'That would be 1,000 ft of wire.' },
            explain: 'Round trip: 2 × 75 ft = 150 ft × 3.07 Ω / 1,000 ft = 0.46 Ω. Forgetting the return conductor is the most common voltage-drop mistake.' },
        ],
        leavesOut: 'Real meter leads add about 0.1 to 0.3 Ω; you zero them out with the meter’s REL (relative) button before measuring low resistances. Table 8 values are at 75 °C; at 20 °C copper is about 18% lower.',
      },
    ],
  },

  {
    id: '1.4', title: 'Power and energy', hours: { class: 3, ojt: 1 },
    steps: [
      {
        title: 'Power is volts times amps',
        body: `<p>Power is the rate energy is delivered, in watts (one joule per second): <code>P = V × I</code>. Substitute Ohm’s law and you get the two other forms you’ll use daily: <code>P = I² R</code> and <code>P = V² / R</code>.</p>
<p>A lamp’s rating means “this many watts <i>at this voltage</i>”. From the rating you can find its resistance: <code>R = V² / P</code>.</p>
<p class="muted small">This bench uses a 120 V DC supply so the arithmetic stays simple. For resistive loads on AC, using RMS values (lesson 1.7) gives the same answers.</p>`,
        board: { removable: true, parts: [bat('B', 100, 100, 120, 0.05, '120 V DC supply'), lamp('LP', 320, 100, 100)], links: [W('B.+', 'LP.a'), W('B.-', 'LP.b')] },
        meter: ['VDC', 'A'], instruments: ['power'], power: ['LP'],
        tasks: [
          { type: 'predict', text: 'What current does a 100 W, 120 V lamp draw?', unit: 'A', answer: 0.833, tol: 0.02, explain: 'I = P / V = 100 / 120 = 0.833 A.' },
          { type: 'check', text: 'Measure it.', test: (L) => anyNear(L, 'A', 0.833, 0.02) },
          { type: 'predict', text: 'What is its hot resistance?', unit: 'Ω', answer: 144, tol: 0.02, explain: 'R = V² / P = 14,400 / 100 = 144 Ω.' },
          { type: 'choice', text: 'A 1,500 W space heater runs for 8 hours. How much energy does it use?', options: ['187.5 kWh', '12 kWh', '1.5 kWh'], correct: 1,
            explain: 'Energy = power × time = 1.5 kW × 8 h = 12 kWh. Your utility bills in kilowatt-hours: 1 kWh = 3.6 million joules.' },
        ],
      },
      {
        title: 'Two lamps in series: which is brighter?',
        body: `<p>A 60 W lamp and a 100 W lamp are wired in series across 120 V.</p>`,
        board: { parts: [bat('B', 100, 100, 120, 0.05, '120 V DC supply'), lamp('LA', 320, 60, 60), lamp('LB', 320, 160, 100)], links: [W('B.+', 'LA.a'), W('LA.b', 'LB.a'), W('B.-', 'LB.b')] },
        meter: ['VDC'], instruments: ['power'], power: ['LA', 'LB'],
        tasks: [
          { type: 'choice', text: 'Which lamp glows brighter?', options: ['The 100 W lamp', 'The 60 W lamp', 'They’re equal'], correct: 1,
            why: { 0: 'The 100 W rating is at 120 V. In series, neither lamp gets 120 V. Think about which has more resistance.', 2: 'They have the same current, but different resistances.' },
            explain: 'Same current through both, so power goes as I²R. The 60 W lamp has more resistance (240 Ω versus 144 Ω), so it takes the bigger share.' },
          { type: 'predict', text: 'How many watts does the 60 W lamp actually dissipate here?', unit: 'W', answer: 23.44, tol: 0.04,
            explain: 'I = 120 / (240 + 144) = 0.3125 A; P = 0.3125² × 240 = 23.4 W. The 100 W lamp gets only 14.1 W.' },
          { type: 'check', text: 'Measure the voltage across the 60 W lamp.', test: (L) => measuredNear(L, 'VDC', 'LA.a', 'LA.b', 75, 0.02), explain: 'Voltage divides in proportion to resistance: 120 × 240 / 384 = 75 V across the 60 W lamp, 45 V across the 100 W.' },
        ],
        leavesOut: 'A real filament running cooler has lower resistance, so the true numbers differ by a few watts. The 60 W lamp is still the brighter one.',
      },
      {
        title: 'Wire turns power into heat',
        body: `<p>The wiring has resistance too, so it dissipates <code>I² R</code> as heat. That heat is why conductors have ampacity limits, and it’s energy the customer pays for and never uses. This heater sits at the end of a 100 ft run of 14 AWG: 100 ft out on the hot, 100 ft back on the neutral.</p>`,
        board: { parts: [bat('B', 100, 100, 120, 0.05, '120 V DC supply'), { id: 'H', kind: 'run', x: 160, y: 60, gauge: '14', len: 100, label: 'hot: 100 ft 14 AWG' }, { id: 'HT', kind: 'heater', x: 360, y: 100, rot: 90, w: 1800, vr: 120, label: '1800 W heater' }, { id: 'N', kind: 'run', x: 160, y: 220, gauge: '14', len: 100, label: 'neutral: 100 ft 14 AWG' }],
          links: [W('B.+', 'H.a'), W('H.b', 'HT.a'), W('HT.b', 'N.b'), W('B.-', 'N.a')] },
        meter: ['VDC'], instruments: ['power'], power: ['HT', 'H', 'N'],
        tasks: [
          { type: 'check', text: 'Measure the voltage at the heater.', test: (L) => measuredNear(L, 'VDC', 'HT.a', 'HT.b', 110.5, 0.01), explain: 'About 110.5 V, not 120. Almost 10 V are lost in the wire.' },
          { type: 'predict', text: 'How many watts are lost as heat in the two wires together?', unit: 'W', answer: (L) => L.P('H') + L.P('N'), tol: 0.05, hint: 'Find the current from the heater’s resistance (8 Ω) and voltage, then use I²R with the round-trip wire resistance (0.614 Ω).',
            explain: 'I ≈ 110.5 V / 8 Ω ≈ 13.8 A, and the wires are 0.614 Ω, so P = 13.8² × 0.614 ≈ 117 W: about 6.5% of the power, warming the walls. Lesson 2.10 turns this into the voltage-drop calculation.' },
        ],
      },
    ],
  },

  {
    id: '1.5', title: 'Series and parallel', hours: { class: 3, ojt: 1 },
    steps: [
      {
        title: 'Series',
        body: `<p>In series, parts share one current and the voltages add. Resistances add: <code>R = R₁ + R₂ + R₃</code>. The voltage divides in proportion to resistance: <code>V₃ = V × R₃ / R_total</code>.</p>`,
        board: { parts: [bat('B', 100, 100), res('R1', 160, 60, 100, 0, '100 Ω'), res('R2', 300, 60, 220, 0, '220 Ω'), res('R3', 440, 100, 330, 90, '330 Ω')], links: [W('B.+', 'R1.a'), W('R1.b', 'R2.a'), W('R2.b', 'R3.a'), W('B.-', 'R3.b')] },
        meter: ['VDC'],
        tasks: [
          { type: 'predict', text: 'Total resistance?', unit: 'Ω', answer: 650, tol: 0.005 },
          { type: 'predict', text: 'Voltage across R3 (330 Ω)?', unit: 'V', answer: 6.092, tol: 0.02, explain: '12 × 330 / 650 = 6.09 V.' },
          { type: 'check', text: 'Measure across each of the three resistors.', test: (L) => ['R1', 'R2', 'R3'].every((r) => measured(L, 'VDC', r + '.a', r + '.b', (e) => Math.abs(e.value) > 1)),
            explain: '1.85 + 4.06 + 6.09 = 12.0 V. The drops around the loop add up to the source: that’s Kirchhoff’s voltage law.' },
        ],
      },
      {
        title: 'Parallel',
        body: `<p>In parallel, every branch has the same voltage across it and the currents add. Conductances add: <code>1/R = 1/R₁ + 1/R₂ + 1/R₃</code>, so the total is always less than the smallest branch.</p>`,
        board: {
          removable: true,
          parts: [bat('B', 100, 120), jn('T1', 220, 60), jn('T2', 340, 60), jn('T3', 460, 60), res('R1', 220, 120, 100, 90, '100 Ω'), res('R2', 340, 120, 220, 90, '220 Ω'), res('R3', 460, 120, 330, 90, '330 Ω'), jn('U1', 220, 260), jn('U2', 340, 260), jn('U3', 460, 260)],
          links: [W('B.+', 'T1.a'), W('T1.a', 'T2.a'), W('T2.a', 'T3.a'), W('T1.a', 'R1.a'), W('T2.a', 'R2.a'), W('T3.a', 'R3.a'), W('R1.b', 'U1.a'), W('R2.b', 'U2.a'), W('R3.b', 'U3.a'), W('U1.a', 'U2.a'), W('U2.a', 'U3.a'), W('B.-', 'U1.a')],
        },
        meter: ['VDC', 'A'],
        tasks: [
          { type: 'predict', text: 'Total resistance of the three in parallel?', unit: 'Ω', answer: 56.9, tol: 0.01, explain: '1 / (1/100 + 1/220 + 1/330) = 1 / 0.017576 = 56.9 Ω.' },
          { type: 'predict', text: 'Total current from the battery?', unit: 'A', answer: 0.2109, tol: 0.02 },
          { type: 'check', text: 'Measure the total current: lift the wire from the battery’s + terminal and put the meter in the gap.', test: (L) => anyNear(L, 'A', 0.2109, 0.02),
            explain: '120 mA + 54.5 mA + 36.4 mA = 211 mA. Each branch draws what it would draw alone.' },
        ],
      },
      {
        title: 'Why houses are wired in parallel',
        body: `<p>Every receptacle and light in a house is in parallel across 120 V, each with its own switch. Each load gets full voltage, and turning one off doesn’t touch the others.</p>`,
        board: {
          h: 340,
          parts: [bat('B', 100, 100, 120, 0.05, '120 V DC supply'), jn('J1', 220, 60), jn('J2', 380, 60), sw('SA', 220, 100, true, 90), sw('SB', 380, 100, true, 90), lamp('LA', 220, 200, 60), lamp('LB', 380, 200, 60), jn('J3', 220, 320), jn('J4', 380, 320)],
          links: [W('B.+', 'J1.a'), W('J1.a', 'J2.a'), W('J1.a', 'SA.a'), W('SA.b', 'LA.a'), W('LA.b', 'J3.a'), W('J2.a', 'SB.a'), W('SB.b', 'LB.a'), W('LB.b', 'J4.a'), W('J3.a', 'J4.a'), W('B.-', 'J3.a')],
        },
        toggles: ['SA', 'SB'], instruments: ['power'], power: ['LA', 'LB'],
        tasks: [
          { type: 'check', text: 'Turn off lamp A. What happens to lamp B?', test: (L) => !L.part('SA').closed && L.part('SB').closed && L.P('LB') > 58, explain: 'Lamp B still gets its full 60 W.' },
          { type: 'choice', text: 'Old Christmas lights were wired in series. One bulb burns out. What happens?', options: ['Only that bulb goes dark', 'The whole string goes dark', 'The others get brighter'], correct: 1,
            explain: 'A burned-out filament is an open in a series loop, so the current stops everywhere. (Newer strings put a shunt in each socket that closes when the filament opens.)' },
        ],
      },
    ],
  },

  {
    id: '1.6', title: 'Kirchhoff’s laws', hours: { class: 4, ojt: 1 },
    steps: [
      {
        title: 'Two sources, one network',
        body: `<p>Series and parallel rules can’t solve every circuit. Kirchhoff’s two laws can:</p>
<ul><li><b>Current law (KCL):</b> the currents into any node add up to the currents out. Charge doesn’t pile up.</li>
<li><b>Voltage law (KVL):</b> the voltages around any closed loop add up to zero. Energy is conserved.</li></ul>
<p>Write KCL at node X with each current in terms of the unknown V<sub>X</sub>:<br><code>(12 − Vx)/100 + (6 − Vx)/220 = Vx/330</code></p>
<p>That’s nodal analysis, and it’s exactly what this game’s solver does for every circuit, with a matrix instead of a pencil.</p>`,
        board: {
          removable: true, h: 300,
          parts: [bat('B1', 100, 140, 12, 0.02, '12 V'), res('R1', 180, 80, 100, 0, '100 Ω'), jn('X', 340, 80, 'X'), res('R2', 420, 80, 220, 0, '220 Ω'), bat('B2', 580, 140, 6, 0.02, '6 V'), res('R3', 340, 140, 330, 90, '330 Ω'), jn('Y', 340, 260, 'Y')],
          links: [W('B1.+', 'R1.a'), W('R1.b', 'X.a'), W('X.a', 'R2.a'), W('R2.b', 'B2.+'), W('X.a', 'R3.a'), W('R3.b', 'Y.a'), W('B1.-', 'Y.a'), W('B2.-', 'Y.a')],
        },
        meter: ['VDC', 'A'],
        tasks: [
          { type: 'predict', text: 'Solve for the voltage at X (relative to Y).', unit: 'V', answer: 8.379, tol: 0.01, hint: 'Multiply through by 6,600: 66(12 − Vx) + 30(6 − Vx) = 20 Vx.',
            explain: '792 + 180 = 116 Vx, so Vx = 972 / 116 = 8.38 V.' },
          { type: 'check', text: 'Measure X to Y.', test: (L) => measuredNear(L, 'VDC', 'X.a', 'Y.a', 8.379, 0.01) },
          { type: 'predict', text: 'Current through R2, in mA?', unit: 'mA', answer: 10.81, tol: 0.03, explain: '(8.38 − 6) / 220 = 10.8 mA, flowing from X toward the 6 V battery.' },
          { type: 'check', text: 'Measure the current through R2 (lift one of its wires).', test: (L) => anyNear(L, 'A', 0.01081, 0.03) },
          { type: 'choice', text: 'Which way does current flow through the 6 V battery?', options: ['Out of its + terminal, like any source', 'Into its + terminal: the 12 V source is charging it'], correct: 1,
            explain: 'Node X sits at 8.38 V, above the 6 V battery’s terminal, so current is pushed into its + terminal. A source can absorb power. KCL at X: 36.2 mA in from R1 = 10.8 mA out through R2 + 25.4 mA down through R3. KVL around the left loop: 12 − 3.62 − 8.38 = 0.' },
        ],
      },
    ],
  },

  {
    id: '1.7', title: 'AC: sine waves, RMS and phase', hours: { class: 4, ojt: 1 },
    steps: [
      {
        title: 'The outlet is a sine wave',
        body: `<p>Utility power is <b>alternating current</b>: the voltage follows a sine wave, reversing 60 times a second in North America (50 in most of the world). AC won because transformers (lesson 1.9) can step it up for transmission and back down for use.</p>
<p>“120 V” is the <b>RMS</b> (root-mean-square) value: the DC voltage that would heat a resistor equally. For a sine, the peak is √2 times the RMS: <code>V_peak = √2 × V_RMS</code>. Meters read RMS; the scope shows the peaks.</p>`,
        board: { parts: [ac('V', 100, 100, 120, 0.05, '120 V 60 Hz'), res('R', 300, 100, 240, 90, '240 Ω load')], links: [W('V.L', 'R.a'), W('V.N', 'R.b')], omega: W60 },
        meter: ['VAC', 'VDC'], instruments: ['scope'], scope: { current: 'R' },
        tasks: [
          { type: 'predict', text: 'What is the peak voltage of a 120 V RMS sine?', unit: 'V', answer: 169.7, tol: 0.01 },
          { type: 'check', text: 'Measure the source with the meter in V~ and watch the scope (it shows whatever is between your probes).', test: (L) => measuredNear(L, 'VAC', 'V.L', 'V.N', 120, 0.01) },
          { type: 'predict', text: 'How long is one cycle at 60 Hz, in milliseconds?', unit: 'ms', answer: 16.67, tol: 0.01, explain: 'T = 1/f = 1/60 s = 16.7 ms.' },
          { type: 'choice', text: 'Switch the meter to V⎓ on this outlet. It reads 0. Why?', options: ['The outlet is off', 'A sine spends equal time positive and negative, so its average is zero', 'DC mode is broken'], correct: 1,
            explain: 'Average and RMS are different things. The average of a sine is zero; the RMS of a sine is its peak ÷ √2. Use the right mode.' },
          { type: 'choice', text: 'A 120 V RMS AC supply and a 120 V DC supply each power the same heater. Which heats more?', options: ['The AC one, because its peaks reach 170 V', 'The DC one', 'They heat equally'], correct: 2, explain: 'That’s the definition of RMS.' },
        ],
      },
      {
        title: 'Phase: when current doesn’t line up with voltage',
        body: `<p>In a resistor, current rises and falls exactly with voltage. Inductors and capacitors store energy and give it back each cycle, so their current is shifted by a quarter cycle (90°).</p>
<p>A <b>phasor</b> is an arrow whose length is the RMS value and whose angle is the phase. The game’s solver works entirely in phasors: that’s how it handles AC exactly.</p>`,
        board: { parts: [ac('V', 100, 100, 120, 0.05), { id: 'Z', kind: 'zload', x: 300, y: 100, rot: 90, which: 'R', ohms: 120, label: 'load' }], links: [W('V.L', 'Z.a'), W('V.N', 'Z.b')], omega: W60 },
        meter: ['VAC'], instruments: ['scope', 'phasor', 'power'], scope: { current: 'Z' }, phasor: { source: 'V' }, power: ['Z'], stateParams: ['which'],
        controls: [{ parts: 'Z', param: 'which', label: 'Load', options: [['R', 'Resistor, 120 Ω'], ['L', 'Inductor, X_L = 120 Ω (0.318 H)'], ['C', 'Capacitor, X_C = 120 Ω (22.1 µF)']] }],
        tasks: [
          { type: 'check', text: 'Choose the inductor and watch the current trace and the phasors.', test: (L) => L.part('Z').which === 'L' },
          { type: 'choice', text: 'In the inductor, the current…', options: ['leads the voltage by 90°', 'lags the voltage by 90°', 'is in phase with it'], correct: 1 },
          { type: 'check', text: 'Now choose the capacitor.', test: (L) => L.part('Z').which === 'C' },
          { type: 'choice', text: 'In the capacitor, the current…', options: ['leads the voltage by 90°', 'lags the voltage by 90°', 'is in phase with it'], correct: 0,
            explain: 'The mnemonic is “ELI the ICE man”: in an inductor (L), voltage E comes before current I; in a capacitor (C), I comes before E. Inductive reactance is X_L = 2πfL; capacitive reactance is X_C = 1/(2πfC).' },
          { type: 'choice', text: 'Look at the power panel. How much real power does the inductor or capacitor use?', options: ['120 W, like the resistor', 'Essentially zero: it stores energy and returns it every half cycle', '60 W'], correct: 1,
            explain: 'Real power (watts) is zero for a pure reactance; the energy sloshes back and forth. That back-and-forth is reactive power, in volt-amperes reactive (var). The current is real, though: the wires still carry 1 A and still heat up.' },
        ],
      },
    ],
  },

  {
    id: '1.8', title: 'Impedance and power factor', hours: { class: 4, ojt: 2 },
    steps: [
      {
        title: 'Impedance',
        body: `<p><b>Impedance</b> Z combines resistance and reactance: <code>Z = R + jX</code>, with magnitude <code>|Z| = √(R² + X²)</code> and angle <code>θ = arctan(X/R)</code>. Ohm’s law still works with magnitudes: <code>I = V / |Z|</code>.</p>
<p>Here a 100 Ω resistor is in series with a 0.2 H inductor at 60 Hz: <code>X_L = 2π × 60 × 0.2 = 75.4 Ω</code>.</p>`,
        board: { parts: [ac('V', 100, 100, 120, 0.05), res('R', 180, 60, 100, 0, '100 Ω'), { id: 'LX', kind: 'inductor', x: 340, y: 100, rot: 90, l: 0.2, r: 0.01, label: '0.2 H' }], links: [W('V.L', 'R.a'), W('R.b', 'LX.a'), W('V.N', 'LX.b')], omega: W60 },
        meter: ['VAC'], instruments: ['phasor', 'power'], phasor: { source: 'V', extra: [['V_R', 'R.a', 'R.b'], ['V_L', 'LX.a', 'LX.b']] }, power: ['R', 'LX'],
        tasks: [
          { type: 'predict', text: 'What is |Z|?', unit: 'Ω', answer: 125.2, tol: 0.01, explain: '√(100² + 75.4²) = 125.2 Ω, at an angle of 37.0°.' },
          { type: 'predict', text: 'What current flows?', unit: 'A', answer: 0.958, tol: 0.015 },
          { type: 'check', text: 'Measure the voltage across the resistor and across the inductor.', test: (L) => measuredNear(L, 'VAC', 'R.a', 'R.b', 95.8, 0.01) && measuredNear(L, 'VAC', 'LX.a', 'LX.b', 72.3, 0.01) },
          { type: 'choice', text: '95.8 V + 72.3 V = 168 V, more than the 120 V source. How?', options: ['The meter is wrong', 'They’re 90° apart, so they add as phasors: √(95.8² + 72.3²) = 120 V', 'The inductor generates voltage'], correct: 1,
            explain: 'KVL still holds, but with phasors. At every instant the two voltages add to the source; their peaks just happen at different times.' },
          { type: 'predict', text: 'Power factor is cos θ = R/|Z|. What is it here?', unit: '', answer: 0.799, tol: 0.01, explain: '100 / 125.2 = 0.799 lagging (lagging because the current lags, which is inductive).' },
        ],
      },
      {
        title: 'Correcting a motor’s power factor',
        body: `<p>Induction motors are inductive: they need magnetizing current that does no work. This motor draws 10 A at 120 V (1,200 VA) but uses only 840 W: power factor 0.70.</p>
<p>The three powers form a right triangle: real power P (W), reactive power Q (var), apparent power S (VA), with <code>S² = P² + Q²</code> and <code>PF = P / S</code>. A capacitor supplies reactive power locally, so the wires don’t have to carry it.</p>`,
        board: { parts: [ac('V', 100, 100, 120, 0.01), { id: 'M', kind: 'motor', x: 300, y: 100, rot: 90, r: 8.4, l: 8.569 / W60, rw: 1.5, label: 'motor' }, { id: 'CP', kind: 'capacitor', x: 440, y: 100, rot: 90, c: 0, label: 'capacitor' }], links: [W('V.L', 'M.a'), W('M.a', 'CP.a'), W('V.N', 'M.b'), W('M.b', 'CP.b')], omega: W60 },
        meter: ['VAC'], instruments: ['power', 'phasor'], power: ['M', 'CP'], phasor: { source: 'V' }, stateParams: ['c'],
        controls: [{ parts: 'CP', param: 'c', label: 'Capacitor', options: [[0, 'none'], [50e-6, '50 µF'], [100e-6, '100 µF'], [120e-6, '120 µF'], [150e-6, '150 µF'], [200e-6, '200 µF'], [250e-6, '250 µF']] }],
        tasks: [
          { type: 'predict', text: 'How much reactive power does the motor draw?', unit: 'var', answer: 857, tol: 0.03, explain: 'Q = √(S² − P²) = √(1200² − 840²) = 857 var.' },
          { type: 'check', text: 'Choose a capacitor that brings the source power factor to at least 0.95.', test: (L) => L.lab.sourcePF?.() >= 0.95,
            explain: 'A capacitor of C supplies Q = V² × 2πfC. At 150 µF that’s 14,400 × 377 × 0.00015 = 814 var, almost all of the motor’s 857. Bigger isn’t better: 250 µF overcorrects and the circuit turns leading.' },
          { type: 'predict', text: 'At unity power factor, what is the smallest current the source could supply to this motor?', unit: 'A', answer: 7, tol: 0.02, explain: 'I = P / V = 840 / 120 = 7.0 A, down from 10 A.' },
          { type: 'choice', text: 'Did adding the capacitor change the motor’s real power or its current?', options: ['Yes, the motor now draws less', 'No: the motor still draws 10 A and 840 W. Only the current in the supply wires fell'], correct: 1,
            explain: 'The capacitor and motor trade reactive current between themselves. Upstream, the conductors, transformer and utility see less current, which is why industrial customers are billed for poor power factor.' },
        ],
      },
    ],
  },

  {
    id: '1.9', title: 'Magnetism, induction and transformers', hours: { class: 4, ojt: 2 },
    steps: [
      {
        title: 'The transformer',
        body: `<p>Current makes a magnetic field. A <b>changing</b> magnetic field through a coil induces a voltage in it (Faraday’s law: <code>v = N dΦ/dt</code>). Wind two coils on one iron core and AC in the first induces AC in the second.</p>
<p>The same flux links both windings, so the volts per turn are equal: <code>V₁/V₂ = N₁/N₂</code>. Power in equals power out (for an ideal transformer), so current goes the other way: <code>I₁/I₂ = N₂/N₁</code>.</p>`,
        board: { removable: true, parts: [ac('V', 100, 100, 120, 0.02), { id: 'T', kind: 'xfmr', x: 260, y: 100, n: 10, r1: 0.5, r2: 0.005, label: 'transformer' }, res('RL', 460, 100, 12, 90, '12 Ω')], links: [W('V.L', 'T.p1'), W('V.N', 'T.p2'), W('T.s1', 'RL.a'), W('T.s2', 'RL.b')], omega: W60 },
        meter: ['VAC', 'A'], instruments: ['power'], power: ['RL'], stateParams: ['n'],
        controls: [{ parts: 'T', param: 'n', label: 'Turns ratio', options: [[10, '10 : 1 (step-down)'], [2, '2 : 1'], [1, '1 : 1 (isolation)'], [0.5, '1 : 2 (step-up)']] }],
        tasks: [
          { type: 'predict', text: 'With a 10 : 1 ratio, what is the secondary voltage?', unit: 'V', answer: 12, tol: 0.01 },
          { type: 'check', text: 'Measure across the secondary.', test: (L) => measured(L, 'VAC', 'T.s1', 'T.s2', (e) => e.state['T.n'] === 10 && nearly(e.value, 12, 0.01)) },
          { type: 'predict', text: 'The 12 Ω load draws 1 A. What current flows in the primary?', unit: 'A', answer: 0.1, tol: 0.03 },
          { type: 'check', text: 'Measure the primary current (lift a primary wire).', test: (L) => anyNear(L, 'A', 0.1, 0.03, (e) => e.state['T.n'] === 10),
            explain: '120 V × 0.1 A = 12 VA in, 12 V × 1 A = 12 VA out. Step the voltage down and the current steps up, which is why transmission lines run at hundreds of kilovolts: less current, far less I²R loss.' },
          { type: 'choice', text: 'What happens if you connect this transformer’s primary to 120 V DC?', options: ['The secondary puts out 12 V DC', 'Nothing flows', 'Steady flux induces nothing, and only the winding’s 0.5 Ω limits current: it overheats or the fuse blows'], correct: 2,
            explain: 'With AC, the primary’s inductive reactance limits its current. With DC there’s no change in flux, no back-voltage and no reactance: 120 V / 0.5 Ω = 240 A.' },
        ],
      },
      {
        title: 'Isolation',
        body: `<p>The two windings share a magnetic field, not a wire. With the primary switched off, check that with the ohmmeter.</p>`,
        board: { parts: [ac('V', 100, 100, 120, 0.02), sw('S', 160, 60, false), { id: 'T', kind: 'xfmr', x: 260, y: 100, n: 10, r1: 0.5, r2: 0.005, label: 'transformer' }, res('RL', 460, 100, 12, 90, '12 Ω')], links: [W('V.L', 'S.a'), W('S.b', 'T.p1'), W('V.N', 'T.p2'), W('T.s1', 'RL.a'), W('T.s2', 'RL.b')], omega: W60 },
        toggles: ['S'], meter: ['VAC', 'OHM'],
        tasks: [
          { type: 'check', text: 'Measure the resistance of the primary winding (p1 to p2).', test: (L) => measured(L, 'OHM', 'T.p1', 'T.p2', (e) => nearly(e.value, 0.5, 0.05)), explain: 'Half an ohm. The winding is just copper wire; its 120 V rating comes from its reactance at 60 Hz, not its resistance.' },
          { type: 'check', text: 'Measure from the primary (p1) to the secondary (s1).', test: (L) => measured(L, 'OHM', 'T.p1', 'T.s1', (e) => e.ol),
            explain: 'OL: no connection at all. That isolation is why a building’s transformer creates a new, separately derived system that needs its own grounding and bonding (NEC 250.30), which tier 3 covers.' },
        ],
      },
      {
        title: 'The center tap: 120/240 V',
        body: `<p>The utility transformer behind most North American houses has one 240 V secondary winding with a tap at its center. The tap becomes the <b>neutral</b>, and the two ends are <b>L1</b> and <b>L2</b> (the two “legs”).</p>`,
        board: { parts: [{ id: 'U', kind: 'utility', x: 100, y: 60, label: 'pole transformer' }, jn('L1', 320, 60, 'L1'), jn('N', 320, 100, 'N'), jn('L2', 320, 140, 'L2')], links: [W('U.X1', 'L1.a'), W('U.X0', 'N.a'), W('U.X2', 'L2.a')], omega: W60 },
        meter: ['VAC'],
        tasks: [
          { type: 'check', text: 'Measure L1 to N and L2 to N.', test: (L) => measuredNear(L, 'VAC', 'L1.a', 'N.a', 120, 0.01) && measuredNear(L, 'VAC', 'L2.a', 'N.a', 120, 0.01) },
          { type: 'predict', text: 'What will L1 to L2 read?', unit: 'V', answer: 240, tol: 0.01 },
          { type: 'check', text: 'Measure it.', test: (L) => measuredNear(L, 'VAC', 'L1.a', 'L2.a', 240, 0.01),
            explain: 'Measured from the center tap, the two ends are 180° apart (one end goes positive while the other goes negative), so L1 − L2 = 120∠0° − 120∠180° = 240 V. Electricians call this single-phase three-wire, or split-phase. It isn’t two-phase.' },
          { type: 'choice', text: 'In a commercial building, two hot conductors from a 208Y/120 V three-phase system are each 120 V to neutral but 120° apart. What does a meter read between them?', options: ['240 V', '208 V', '120 V'], correct: 1,
            explain: '|120∠0° − 120∠−120°| = 120 × √3 = 207.8 V. That’s why equipment rated 240 V runs weak on 208 V, and why tier 3 starts with three-phase.' },
        ],
      },
    ],
  },
];
