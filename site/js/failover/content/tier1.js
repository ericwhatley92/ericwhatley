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
        title: 'What electricity is made of',
        body: `<p>Everything around you is made of <b>atoms</b>, far too small to see. Each atom has a center (the nucleus) holding <b>protons</b>, which carry a positive electric <b>charge</b>, and around it <b>electrons</b>, which carry a negative charge. Opposite charges pull on each other and like charges push apart. That push and pull is what electricity is.</p>
<p>In a metal like copper, each atom holds its outermost electron so loosely that it drifts from atom to atom. Those <b>free electrons</b> are why metals are <b>conductors</b>: push on them and they all move along together. In rubber, plastic and glass the electrons are held tightly and won’t move: those are <b>insulators</b>. A wire is a copper conductor inside a plastic insulator, so the current stays in the copper and off your hands.</p>
<p>Electricians describe what’s going on with three quantities. A garden hose is a fair picture of them, as long as you don’t push the comparison too far:</p>
<table class="units"><tr><th>Quantity</th><th>In the hose</th><th>Letter in formulas</th><th>Unit</th><th>Symbol</th></tr>
<tr><td><b>Voltage</b>: the push</td><td>water pressure</td><td>V</td><td>volt</td><td>V</td></tr>
<tr><td><b>Current</b>: how much charge flows</td><td>gallons per second</td><td>I</td><td>ampere (amp)</td><td>A</td></tr>
<tr><td><b>Resistance</b>: how hard it is to flow</td><td>a narrow or kinked hose</td><td>R</td><td>ohm</td><td>Ω</td></tr></table>
<p>Ω is the Greek capital letter <b>omega</b>. It stands for ohms because a letter O would look like a zero. In “I = 2 A”, the letter before the = says <i>which</i> quantity (current), and the symbol after the number says <i>which unit</i> (amps): “the current is two amps”.</p>
<p>More push gives more flow; more resistance gives less. Lesson 1.3 turns that into an exact rule. Any word with a dotted underline is defined: click it, and it’s saved in 📖 Definitions at the top.</p>`,
        board: { parts: [], links: [] },
        tasks: [
          { type: 'choice', text: 'Which of these is a good conductor?', options: ['Copper', 'Rubber', 'Glass'], correct: 0,
            why: { 1: 'Rubber holds its electrons tightly. That’s why tool handles and gloves are made of it.', 2: 'Glass holds its electrons tightly: it’s an insulator. Old power lines hung from glass insulators.' },
            explain: 'Copper’s free electrons make it one of the best conductors there is, which is why nearly all building wire is copper.' },
          { type: 'choice', text: 'What does the symbol Ω mean?', options: ['Ohms, the unit of resistance', 'Zero', 'Watts'], correct: 0,
            why: { 1: 'It looks a little like an O, which is exactly why it isn’t one. It’s the Greek letter omega.', 2: 'Watts are written W. You’ll meet them in lesson 1.4.' } },
          { type: 'choice', text: 'In the hose picture, what is voltage like?', options: ['The water pressure', 'How much water flows each second', 'How narrow the hose is'], correct: 0,
            why: { 1: 'That’s current: the amount flowing.', 2: 'That’s resistance: what holds the flow back.' },
            explain: 'Voltage is the push. Current is what flows because of it. Resistance is what holds it back.' },
        ],
      },
      {
        title: 'The math you need: units and prefixes',
        body: `<p>Electrical values run from millionths to millions, so units get a <b>prefix</b> in front that multiplies them. Four come up all the time:</p>
<table class="units"><tr><th>Prefix</th><th>Symbol</th><th>Means</th><th>Example</th></tr>
<tr><td>mega</td><td>M</td><td>× 1,000,000</td><td>10 MΩ = 10,000,000 Ω</td></tr>
<tr><td>kilo</td><td>k</td><td>× 1,000</td><td>2.2 kΩ = 2,200 Ω</td></tr>
<tr><td>milli</td><td>m</td><td>÷ 1,000</td><td>250 mA = 0.25 A</td></tr>
<tr><td>micro</td><td>µ</td><td>÷ 1,000,000</td><td>47 µA = 0.000047 A</td></tr></table>
<p>Capitals matter: a capital <b>M</b> is mega and a small <b>m</b> is milli, a billion times smaller. µ is the Greek letter mu, read “micro”. Say them as one word with the unit: mA is “milliamps”, kΩ is “kilohms”.</p>
<p><b>How to convert.</b> Dividing by 1,000 moves the decimal point three places to the left. Multiplying by 1,000 moves it three places to the right. Add zeros when you run out of digits. (A whole number like 250 has its decimal point at the end: 250.)</p>
<ul class="steps-list"><li><b>250 mA to amps:</b> milli means ÷ 1,000, so move the point 3 left: 250. → 25.0 → 2.50 → 0.250. That’s <b>0.25 A</b>.</li>
<li><b>5 mA to amps:</b> 5. → 0.5 → 0.05 → 0.005. That’s <b>0.005 A</b>.</li>
<li><b>0.5 A to milliamps:</b> going the other way, × 1,000: move the point 3 right: 0.5 → 5 → 50 → 500. That’s <b>500 mA</b>.</li>
<li><b>4.7 kΩ to ohms:</b> kilo means × 1,000: 4.7 → 47 → 470 → 4,700. That’s <b>4,700 Ω</b>.</li></ul>
<p>A check that catches most mistakes: changing to a <i>smaller</i> unit (A → mA), the number gets <i>bigger</i>, because it takes more small units to make the same amount. Changing to a <i>bigger</i> unit (mA → A), the number gets smaller. And when an answer box asks for a unit, type a plain number in exactly that unit.</p>
<p>You don’t have to do it in your head: the <b>🧮 Calc · Notes</b> button in the bottom corner opens a calculator that understands prefixes (type <code>250m</code> and it knows you mean 0.25) and a notepad for scratch work.</p>`,
        board: { parts: [], links: [] },
        tasks: [
          { type: 'predict', text: 'How many amps is 250 mA?', unit: 'A', answer: 0.25, tol: 0.001, hint: 'milli means ÷ 1,000: move the decimal point three places left.' },
          { type: 'predict', text: 'How many amps is 5 mA?', unit: 'A', answer: 0.005, tol: 0.001, hint: 'Write it as 5. and move the point three places left, adding zeros: 0.5, 0.05, …' },
          { type: 'predict', text: 'How many milliamps is 0.5 A?', unit: 'mA', answer: 500, tol: 0.001, hint: 'Going to the smaller unit, the number gets bigger: × 1,000, so move the point three places right.' },
          { type: 'predict', text: 'How many ohms is 4.7 kΩ?', unit: 'Ω', answer: 4700, tol: 0.001, hint: 'kilo means × 1,000.' },
          { type: 'predict', text: 'How many ohms is 10 MΩ?', unit: 'Ω', answer: 1e7, tol: 0.001, hint: 'mega means × 1,000,000: six places right. Type it without commas: 10000000.' },
          { type: 'choice', text: 'Which is the bigger current: 0.03 A or 25 mA?', options: ['0.03 A', '25 mA', 'They’re equal'], correct: 0,
            why: { 1: 'Put them in the same unit first: 0.03 A is 30 mA.', 2: 'Put them in the same unit first: 0.03 A × 1,000 = 30 mA.' },
            explain: '0.03 A = 30 mA, which is more than 25 mA. Always convert to the same unit before comparing.' },
        ],
      },
      {
        title: 'A circuit is a loop',
        body: `<p>A battery uses chemistry to push electrons out of its negative <b>terminal</b> (marked −) and pull them into its positive one (+). A terminal is just a metal connection point. Connect the two terminals through a lamp and charge flows around the loop: that flow is <b>current</b>, measured in amperes (A). One ampere is one coulomb of charge (about 6,240,000,000,000,000,000 electrons) passing a point each second.</p>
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
        body: `<p>Voltage is always a <b>difference between two points</b>, like the difference in height between two stairs. A single point has no voltage on its own. So to measure it you touch two points at once, one on each side of a part: that’s measuring <b>across</b> it.</p>
<p>The tool is a <b>multimeter</b>, usually just called a meter. It has a display, a dial to choose what to measure, and two insulated wires called <b>test leads</b>, one red and one black. Each lead ends in a metal point, the <b>probe</b>, that you press against the circuit. The meter shows the voltage at the red probe compared with the black one.</p>
<p>The meter panel is set to <b>V⎓</b>: DC volts. (The ⎓ sign means DC, the steady, one-direction kind a battery makes.) To touch the probes to the circuit here:</p>
<ol class="steps-list"><li>Click <b>🔴 Red probe</b> in the toolbar above the board.</li>
<li>Click one of the round dots on the board. The dots are the parts’ terminals. The red probe now touches that one.</li>
<li>The tool switches to <b>⚫ Black probe</b> by itself. Click a second dot.</li></ol>
<p>To move a probe, click its button again and pick a different dot. <b>Lift probes</b>, on the meter, takes both off.</p>`,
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
        body: `<p>Voltage was easy to measure: you touched two points and nothing about the circuit changed. Current is different. It’s the amount of charge flowing <b>through</b> the wire, and the only way to count it is to make all of it flow through the meter. Think of a water meter: a plumber cuts the pipe and puts the meter in the gap, so every drop passes through it.</p>
<p>You do the same with a wire:</p>
<ol class="steps-list"><li>With <b>✋ Operate</b> chosen, click the switch to close it, so the lamp is lit.</li>
<li>Click <b>〰 Wire</b> in the toolbar, then click one of the wires on the board. It’s removed, which leaves a gap. The loop is broken, so the lamp goes out.</li>
<li>On the meter, click <b>A</b> (amps).</li>
<li>Put the red probe on a dot on one side of the gap and the black probe on a dot on the other side. Now the meter fills the gap: current comes out of one wire end, goes through the meter, and into the other. The lamp lights again and the meter shows the current.</li></ol>
<p>Why the meter doesn’t change the current: in amps mode its inside is almost a plain piece of wire, about 0.1 Ω (a tenth of an ohm). So the circuit behaves almost exactly as if the wire were still there.</p>
<p>That also makes amps mode dangerous to misuse: a meter that’s nearly a plain wire, placed across a battery, is a short circuit. Lesson 1.2 shows what happens.</p>`,
        board: series(true), toggles: ['S'], meter: ['VDC', 'A'],
        tasks: [
          { type: 'predict', text: 'The lamp’s resistance while it’s lit is 24 Ω, and the battery is 12 V. Divide the volts by the ohms: what current flows, in amps?', unit: 'A', answer: 0.5, tol: 0.03,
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
<p>The meter’s 10 MΩ sits <b>in parallel</b> with whatever you measure: connected side by side with it, across the same two points, so some current goes through each. (Lesson 1.5 covers parallel properly.)</p>
<p>These two resistors are equal, so the point between them should be at half of 12 V. Use the control under the board to swap the resistor values.</p>`,
        board: { parts: [bat('B', 100, 100), res('R1', 300, 60, 1e6, 90), res('R2', 300, 160, 1e6, 90)], links: [W('B.+', 'R1.a'), W('R1.b', 'R2.a'), W('B.-', 'R2.b')] },
        meter: ['VDC', 'LOZ'],
        controls: [{ parts: ['R1', 'R2'], param: 'r', label: 'Both resistors', options: [[1e6, '1 MΩ each'], [1000, '1 kΩ each']] }],
        tasks: [
          { type: 'predict', text: 'In theory, what’s the voltage across R2?', unit: 'V', answer: 6, tol: 0.01 },
          { type: 'check', text: 'With 1 MΩ resistors, measure across R2 in V⎓ mode.', test: (L) => measured(L, 'VDC', 'R2.a', 'R2.b', (e) => e.state && Math.abs(Math.abs(e.value) - 5.714) < 0.02) },
          { type: 'choice', text: 'Why does it read about 5.71 V instead of 6 V?', options: ['The battery is weak', 'The meter’s 10 MΩ sits in parallel with R2, so the bottom half is really 0.91 MΩ', 'The resistors are out of tolerance'], correct: 1,
            why: { 0: 'The battery measures 12 V. Something about this measurement is pulling the midpoint down.', 2: 'They’re exactly 1 MΩ here. Look at what the meter adds.' },
            explain: '1 MΩ ∥ 10 MΩ (∥ means “in parallel with”) works out to 0.909 MΩ, and 12 V × 0.909 / 1.909 = 5.71 V. Rule of thumb: a meter’s resistance should be at least 100 times the resistance of what it’s across for a reading within about 1%.' },
          { type: 'check', text: 'Switch both resistors to 1 kΩ and measure R2 again.', test: (L) => measured(L, 'VDC', 'R2.a', 'R2.b', (e) => L.part('R2').r === 1000 && nearly(e.value, 6, 0.002)),
            explain: 'Now the meter is 10,000× the resistor and the reading is 6.00 V. Try LoZ mode too: a low-impedance (≈3 kΩ) input. On the 1 MΩ divider it collapses the reading to almost nothing. Electricians use LoZ on purpose, to drain the “ghost voltage” a long unused conductor picks up from its neighbors, so it can’t fool you into thinking the conductor is live.' },
        ],
      },
      {
        title: 'Ohms only on a dead circuit',
        body: `<p>An ohmmeter measures resistance by pushing its own small current (here 1 mA) through the part and reading the voltage that results: <code>R = V / I</code>. Any other voltage in the circuit spoils that, so <b>resistance is only measured on a de-energized circuit</b>: one disconnected from every power source. On a building’s mains voltage, a meter in ohms mode can be damaged, or worse.</p>`,
        board: { parts: [bat('B', 100, 100), sw('S', 180, 60, true), res('R', 360, 100, 100, 90, '100 Ω'), lamp('LP', 460, 240, 60, 120, 0, '60 W 120 V lamp, out of its socket')], links: [W('B.+', 'S.a'), W('S.b', 'R.a'), W('B.-', 'R.b')] },
        toggles: ['S'], meter: ['VDC', 'OHM'],
        tasks: [
          { type: 'check', text: 'Measure the resistor’s resistance correctly.', test: (L) => measured(L, 'OHM', 'R.a', 'R.b', (e) => !e.live && nearly(e.value, 100, 0.01)), hint: 'Open the switch first.',
            explain: 'With the switch open, the battery is disconnected from the resistor and the meter sees only the 100 Ω. If you tried it live first, the step stopped and started over: on a building’s wiring that mistake can wreck the meter in your hand. Dead first, then ohms: that’s the habit to build.' },
          { type: 'check', text: 'Now measure the loose 60 W lamp.', test: (L) => measured(L, 'OHM', 'LP.a', 'LP.b', (e) => nearly(e.value, 240 / 13, 0.02)) },
          { type: 'choice', text: 'Lit, a 60 W 120 V lamp is 240 Ω (R = V²/P). Why does your meter read about 18 Ω?', options: ['The meter is broken', 'Tungsten’s resistance rises about 13× as the filament heats to roughly 2,700 °C', 'Ohmmeters always read low'], correct: 1,
            explain: 'Cold tungsten is about one-thirteenth of its hot resistance, which is why an incandescent lamp draws a big inrush current for the first few cycles. Resistance depends on temperature for every conductor; for copper it’s about +0.39% per °C, which is why the NEC’s conductor tables state a temperature.' },
        ],
        leavesOut: 'Lamps here are a fixed resistance while lit (their hot value) and a fixed cold value under an ohmmeter. A real filament’s resistance varies continuously with how hot it is.',
      },
      {
        title: 'The mistake everyone makes once',
        body: `<p>In amps mode the meter is nearly a plain wire (0.1 Ω). Put it <b>across</b> a source, instead of in the loop, and you’ve made a <b>short circuit</b>: a path with almost no resistance. The only things limiting the current are the meter’s 0.1 Ω and the small resistance inside the battery itself. Do it here, on purpose, so you never do it for real.</p>`,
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
        title: 'The math you need: rearranging a formula',
        body: `<p>A formula is a balance: the two sides are equal. Do the same thing to both sides and they stay equal. That’s all you need to turn one formula into three.</p>
<p>Start with <code>V = I × R</code>. To get I by itself, divide both sides by R. On the right, R ÷ R cancels, leaving <code>V ÷ R = I</code>. To get R by itself, divide both sides by I instead: <code>V ÷ I = R</code>.</p>
<p>A memory trick: draw a triangle with V on top and I and R side by side underneath. Cover the one you want. What’s left tells you what to do: V over R means divide, I next to R means multiply.</p>
<table class="units"><tr><th>To find</th><th>Cover it and you see</th><th>So</th></tr>
<tr><td>Current I</td><td>V over R</td><td>I = V ÷ R</td></tr><tr><td>Resistance R</td><td>V over I</td><td>R = V ÷ I</td></tr><tr><td>Voltage V</td><td>I beside R</td><td>V = I × R</td></tr></table>
<ul class="steps-list"><li><b>12 V across 24 Ω:</b> I = 12 ÷ 24 = <b>0.5 A</b>.</li><li><b>A lamp draws 0.25 A at 120 V:</b> R = 120 ÷ 0.25 = <b>480 Ω</b>.</li><li><b>0.02 A through 470 Ω:</b> V = 0.02 × 470 = <b>9.4 V</b>.</li></ul>
<p>Check any answer by putting it back in: 0.5 A × 24 Ω = 12 V. ✓ Open the <b>🧮 Calc</b> button in the bottom corner any time: it has the √ and x² keys.</p>`,
        board: { parts: [], links: [] },
        tasks: [
          { type: 'choice', text: 'To find R from V = I × R, you…', options: ['divide V by I', 'multiply V by I', 'divide I by V'], correct: 0, why: { 1: 'Multiplying gives you something else entirely (that’s power, in fact: lesson 1.4).', 2: 'That’s upside down: R is V over I.' } },
          { type: 'predict', text: 'A 9 V battery is across 18 Ω. What current flows?', unit: 'A', answer: 0.5, tol: 0.01, hint: 'I = V ÷ R.' },
          { type: 'predict', text: 'A heater draws 2 A from 120 V. What is its resistance?', unit: 'Ω', answer: 60, tol: 0.01, hint: 'R = V ÷ I.' },
          { type: 'predict', text: '0.02 A flows through a 470 Ω resistor. What voltage is across it?', unit: 'V', answer: 9.4, tol: 0.01, hint: 'V = I × R.' },
        ],
      },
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
        body: `<p>A conductor’s resistance is <code>R = ρ L / A</code>. In words: twice as long, twice the resistance; twice as thick (twice the area of its cut end), half the resistance. ρ is the Greek letter rho, the material’s resistivity: how much the material itself resists. Copper’s is tiny, 0.0000000172 Ω·m (ohm-meters), written 1.72 × 10⁻⁸.</p>
<p>Wire sizes use American Wire Gauge (AWG), and it runs backwards: a smaller number is a thicker wire. Every 3 gauges smaller, the area doubles and the resistance halves.</p>
<p>Electricians don’t calculate this: they look it up. The National Electrical Code (NEC) is the rulebook for wiring, and its Chapter 9, Table 8 lists the DC resistance per 1,000 ft at 75 °C. For example 14 AWG solid copper is 3.07 Ω per 1,000 ft.</p>`,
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
        title: 'The math you need: squares and square roots',
        body: `<p><b>Squared</b> means a number times itself, written with a small 2: <code>3² = 3 × 3 = 9</code>, <code>12² = 144</code>. A number smaller than 1 gets <i>smaller</i> when squared: <code>0.5² = 0.25</code>.</p>
<p>A <b>square root</b>, written √, undoes a square: it asks “what number times itself makes this?” <code>√144 = 12</code>, <code>√9 = 3</code>.</p>
<p><b>Order matters.</b> In <code>P = I² R</code>, square I first, then multiply by R. With I = 2 A and R = 10 Ω: 2² = 4, then 4 × 10 = <b>40 W</b>. Multiplying first, (2 × 10)² = 400, is a different (wrong) answer.</p>
<p>Same with <code>P = V² ÷ R</code>: square the voltage, then divide. 120 V across 240 Ω: 120² = 14,400, then ÷ 240 = <b>60 W</b>. Open the <b>🧮 Calc</b> button in the bottom corner any time: it has the √ and x² keys.</p>`,
        board: { parts: [], links: [] },
        tasks: [
          { type: 'predict', text: 'What is 15²?', unit: '', answer: 225, tol: 0.001, hint: '15 × 15.' },
          { type: 'predict', text: 'What is √400?', unit: '', answer: 20, tol: 0.001, hint: 'Which number times itself makes 400?' },
          { type: 'predict', text: 'P = I² R. A 3 A current flows through 5 Ω. How many watts?', unit: 'W', answer: 45, tol: 0.01, hint: 'Square the current first (3² = 9), then multiply by 5.' },
          { type: 'predict', text: 'P = V² ÷ R. 120 V across 240 Ω. How many watts?', unit: 'W', answer: 60, tol: 0.01, hint: 'Square the voltage first (120² = 14,400), then divide by 240.' },
        ],
      },
      {
        title: 'Power is volts times amps',
        body: `<p>Power is the rate energy is delivered, in watts (one joule per second): <code>P = V × I</code>. Swap in Ohm’s law (V = I × R) and you get two more forms you’ll use daily: <code>P = I² R</code> and <code>P = V² / R</code>. The little ² means “squared”: a number times itself, so I² is I × I.</p>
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
        body: `<p>Parts in <b>series</b> are connected one after another in a single path, so the same current flows through every one of them, and their voltages add up to the source’s. Resistances simply add: <code>R = R₁ + R₂ + R₃</code>. (The small numbers just label them: R₁ is resistor 1.) The voltage divides in proportion to resistance: <code>V₃ = V × R₃ / R_total</code>.</p>`,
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
        title: 'The math you need: reciprocals',
        body: `<p>The <b>reciprocal</b> of a number is 1 divided by it. The reciprocal of 4 is 1 ÷ 4 = 0.25. Take the reciprocal again and you’re back where you started: 1 ÷ 0.25 = 4.</p>
<p>Parallel resistance uses reciprocals in three moves: flip each resistance, add the flipped values, then flip the total back.</p>
<ul class="steps-list"><li><b>100 Ω and 100 Ω:</b> 1 ÷ 100 = 0.01, twice: 0.01 + 0.01 = 0.02. Flip back: 1 ÷ 0.02 = <b>50 Ω</b>.</li>
<li><b>Two shortcuts.</b> For exactly two resistors: multiply them, then divide by their sum: <code>(R₁ × R₂) ÷ (R₁ + R₂)</code>. 60 and 30: 1,800 ÷ 90 = <b>20 Ω</b>. For equal resistors: divide one by how many there are. Three 300 Ω: <b>100 Ω</b>.</li></ul>
<p>The same move turns frequency into time: one cycle at 60 Hz lasts 1 ÷ 60 of a second.</p>`,
        board: { parts: [], links: [] },
        tasks: [
          { type: 'predict', text: 'What is the reciprocal of 8?', unit: '', answer: 0.125, tol: 0.001, hint: '1 ÷ 8.' },
          { type: 'predict', text: '60 Ω and 30 Ω in parallel: what’s the total?', unit: 'Ω', answer: 20, tol: 0.01, hint: 'Product over sum: (60 × 30) ÷ (60 + 30).' },
          { type: 'predict', text: 'Three 300 Ω resistors in parallel: what’s the total?', unit: 'Ω', answer: 100, tol: 0.01, hint: 'Equal resistors: divide one by how many.' },
        ],
      },
      {
        title: 'Parallel',
        body: `<p>Parts in <b>parallel</b> are connected side by side, across the same two points. Each path is a branch. Every branch gets the same voltage, and the battery’s current splits between them, so the branch currents add up to the total.</p>
<p>For resistance, flip each value over (1 divided by it), add those, then flip the answer back: <code>1/R = 1/R₁ + 1/R₂ + 1/R₃</code>. Adding a branch gives the current another way through, so the total resistance is always less than the smallest branch.</p>`,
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
        title: 'The math you need: solving for an unknown',
        body: `<p>Sometimes the number you want is tangled up inside an equation. The balance rule still works: do the same thing to both sides until the unknown, call it x, stands alone.</p>
<ol class="steps-list"><li><b>3x + 4 = 19.</b> Take 4 from both sides: 3x = 15. Divide both sides by 3: <b>x = 5</b>.</li>
<li><b>(12 − x) ÷ 100 = x ÷ 200.</b> Fractions are easier gone: multiply both sides by 200. The left becomes 2(12 − x), the right just x: 2(12 − x) = x. Multiply out the bracket: 24 − 2x = x. Add 2x to both sides: 24 = 3x. Divide by 3: <b>x = 8</b>.</li></ol>
<p>Check by putting it back: (12 − 8) ÷ 100 = 0.04, and 8 ÷ 200 = 0.04. ✓ The next step uses exactly this to find a voltage.</p>`,
        board: { parts: [], links: [] },
        tasks: [
          { type: 'predict', text: 'Solve 5x − 3 = 17.', unit: '', answer: 4, tol: 0.001, hint: 'Add 3 to both sides, then divide by 5.' },
          { type: 'predict', text: 'Solve (10 − x) ÷ 2 = x ÷ 3.', unit: '', answer: 6, tol: 0.001, hint: 'Multiply both sides by 6 to clear the fractions: 3(10 − x) = 2x.' },
        ],
      },
      {
        title: 'Two sources, one network',
        body: `<p>Series and parallel rules can’t solve every circuit. Kirchhoff’s two laws can:</p>
<p>A <b>node</b> is any point where two or more parts connect. Everything joined by plain wire counts as one node.</p>
<ul><li><b>Current law (KCL):</b> the currents into any node add up to the currents out. Charge doesn’t pile up.</li>
<li><b>Voltage law (KVL):</b> the voltages around any closed loop add up to zero. Energy is conserved.</li></ul>
<p>Write KCL at node X with each current in terms of the unknown V<sub>X</sub>:<br><code>(12 − Vx)/100 + (6 − Vx)/220 = Vx/330</code></p>
<p>Each term is one resistor’s current, from Ohm’s law: the voltage across it divided by its resistance. Solve for V<sub>X</sub> like any equation. That’s nodal analysis, and it’s exactly what this game’s simulator does for every circuit, just with a computer instead of a pencil.</p>`,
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
        body: `<p>A battery’s voltage is steady and always pushes the same way: <b>direct current</b>, DC. Utility power is <b>alternating current</b>, AC: the voltage rises, falls, reverses and comes back, following a smooth curve called a <b>sine wave</b>. One full round trip is a <b>cycle</b>, and there are 60 cycles every second in North America (50 in most of the world). Cycles per second are called <b>hertz</b> (Hz), so that’s 60 Hz. AC won because transformers (lesson 1.9) can step it up for transmission and back down for use.</p>
<p>“120 V” is the <b>RMS</b> (root-mean-square) value: the DC voltage that would heat a resistor equally. For a sine, the peak (the highest point) is √2 times the RMS. √2 means the square root of 2, the number that times itself makes 2: about 1.414. <code>V_peak = √2 × V_RMS</code>.</p>
<p>Meters read RMS. The <b>oscilloscope</b> (scope) panel draws the voltage as a line over time, so you can see the wave and its peaks.</p>`,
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
        body: `<p>Two new parts. An <b>inductor</b> is a coil of wire: current through it builds a magnetic field, which stores energy and resists any change in the current. A <b>capacitor</b> is two metal plates with a thin insulator between them: charge builds up on the plates, which stores energy and resists any change in the voltage.</p>
<p>In a resistor, current rises and falls exactly in step with the voltage. Inductors and capacitors store energy and hand it back every cycle, so their current is shifted by a quarter of a cycle. Timing within a cycle is measured in degrees, like a turn of a circle: a full cycle is 360°, so a quarter is 90°. That timing is called <b>phase</b>.</p>
<p>A <b>phasor</b> is an arrow whose length is the RMS value and whose angle is the phase. The game’s solver works entirely in phasors: that’s how it handles AC exactly.</p>`,
        board: { parts: [ac('V', 100, 100, 120, 0.05), { id: 'Z', kind: 'zload', x: 300, y: 100, rot: 90, which: 'R', ohms: 120, label: 'load' }], links: [W('V.L', 'Z.a'), W('V.N', 'Z.b')], omega: W60 },
        meter: ['VAC'], instruments: ['scope', 'phasor', 'power'], scope: { current: 'Z' }, phasor: { source: 'V' }, power: ['Z'], stateParams: ['which'],
        controls: [{ parts: 'Z', param: 'which', label: 'Load', options: [['R', 'Resistor, 120 Ω'], ['L', 'Inductor, X_L = 120 Ω (0.318 H)'], ['C', 'Capacitor, X_C = 120 Ω (22.1 µF)']] }],
        tasks: [
          { type: 'check', text: 'Choose the inductor and watch the current trace and the phasors.', test: (L) => L.part('Z').which === 'L' },
          { type: 'choice', text: 'In the inductor, the current…', options: ['leads the voltage by 90°', 'lags the voltage by 90°', 'is in phase with it'], correct: 1 },
          { type: 'check', text: 'Now choose the capacitor.', test: (L) => L.part('Z').which === 'C' },
          { type: 'choice', text: 'In the capacitor, the current…', options: ['leads the voltage by 90°', 'lags the voltage by 90°', 'is in phase with it'], correct: 0,
            explain: 'The memory trick is “ELI the ICE man”: in an inductor (L), voltage (E) comes before current (I); in a capacitor (C), I comes before E. How strongly each one opposes AC is its reactance, in ohms: X_L = 2πfL for an inductor and X_C = 1/(2πfC) for a capacitor, where π ≈ 3.1416, f is the frequency in Hz, L is in henries and C in farads.' },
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
        title: 'The math you need: right triangles and angles',
        body: `<p>A <b>right triangle</b> has one square corner (90°). The long side opposite that corner is the <b>hypotenuse</b>. If the two short sides are a and b, the hypotenuse c is <code>c = √(a² + b²)</code> (Pythagoras). The classic: sides 3 and 4 give √(9 + 16) = √25 = <b>5</b>.</p>
<p>Angles come from the ratios of the sides. Take the angle θ (theta) between side a and the hypotenuse:</p>
<ul class="steps-list"><li><code>cos θ = a ÷ c</code>. For 3-4-5: 3 ÷ 5 = 0.6.</li><li><code>θ = atan(b ÷ a)</code>. For 3-4-5: atan(4 ÷ 3) = 53.1°.</li></ul>
<p>cos and atan are keys on any scientific calculator; type them into the 🧮 calculator as <code>cos(53.1)</code> or <code>atan(4/3)</code>, in degrees.</p>
<p>Why this is in an electrical course: in AC, resistance and reactance act at right angles to each other, a quarter cycle apart. So they’re the two short sides, and the impedance is the hypotenuse.</p>`,
        board: { parts: [], links: [] },
        tasks: [
          { type: 'predict', text: 'The short sides are 6 and 8. How long is the hypotenuse?', unit: '', answer: 10, tol: 0.001, hint: '√(6² + 8²) = √(36 + 64).' },
          { type: 'predict', text: 'The short sides are 100 and 75.4. How long is the hypotenuse?', unit: '', answer: 125.24, tol: 0.002, hint: 'Type √(100² + 75.4²) into the calculator.' },
          { type: 'predict', text: 'Side a is 3 and the hypotenuse is 5. What is cos θ?', unit: '', answer: 0.6, tol: 0.001, hint: 'cos θ = a ÷ c.' },
          { type: 'predict', text: 'The two short sides are equal (b ÷ a = 1). What is θ, in degrees?', unit: '°', answer: 45, tol: 0.001, hint: 'atan(1).' },
        ],
      },
      {
        title: 'Impedance',
        body: `<p><b>Impedance</b>, written Z, is the total opposition to AC: resistance (R) and reactance (X) together, in ohms. They can’t just be added, because they’re a quarter cycle apart. Instead they combine like the two short sides of a right triangle, and the long side is the impedance:</p>
<p><code>|Z| = √(R² + X²)</code>. The bars around Z mean “the size of”.</p>
<p>The angle between R and |Z| is called θ (the Greek letter theta): <code>θ = arctan(X/R)</code>. arctan is a button on any scientific calculator that turns a ratio of sides back into an angle. Engineers also write impedance as <code>Z = R + jX</code>, where the j is a marker meaning “this part is at 90°”. Ohm’s law still works with the size: <code>I = V / |Z|</code>.</p>
<p>Here a 100 Ω resistor is in series with a 0.2 H inductor at 60 Hz: <code>X_L = 2π × 60 × 0.2 = 75.4 Ω</code>.</p>`,
        board: { parts: [ac('V', 100, 100, 120, 0.05), res('R', 180, 60, 100, 0, '100 Ω'), { id: 'LX', kind: 'inductor', x: 340, y: 100, rot: 90, l: 0.2, r: 0.01, label: '0.2 H' }], links: [W('V.L', 'R.a'), W('R.b', 'LX.a'), W('V.N', 'LX.b')], omega: W60 },
        meter: ['VAC'], instruments: ['phasor', 'power'], phasor: { source: 'V', extra: [['V_R', 'R.a', 'R.b'], ['V_L', 'LX.a', 'LX.b']] }, power: ['R', 'LX'],
        tasks: [
          { type: 'predict', text: 'What is |Z|?', unit: 'Ω', answer: 125.2, tol: 0.01, explain: '√(100² + 75.4²) = 125.2 Ω, at an angle of 37.0°.' },
          { type: 'predict', text: 'What current flows?', unit: 'A', answer: 0.958, tol: 0.015 },
          { type: 'check', text: 'Measure the voltage across the resistor and across the inductor.', test: (L) => measuredNear(L, 'VAC', 'R.a', 'R.b', 95.8, 0.01) && measuredNear(L, 'VAC', 'LX.a', 'LX.b', 72.3, 0.01) },
          { type: 'choice', text: '95.8 V + 72.3 V = 168 V, more than the 120 V source. How?', options: ['The meter is wrong', 'They’re 90° apart, so they add as phasors: √(95.8² + 72.3²) = 120 V', 'The inductor generates voltage'], correct: 1,
            explain: 'KVL still holds, but with phasors. At every instant the two voltages add to the source; their peaks just happen at different times.' },
          { type: 'predict', text: 'Power factor is R ÷ |Z| (in trigonometry, that’s cos θ). What is it here? Answer as a decimal.', unit: '', answer: 0.799, tol: 0.01, explain: '100 / 125.2 = 0.799 lagging (lagging because the current lags, which is inductive).' },
        ],
      },
      {
        title: 'Correcting a motor’s power factor',
        body: `<p>Induction motors are inductive: they need magnetizing current that does no work. This motor draws 10 A at 120 V (1,200 VA) but uses only 840 W: power factor 0.70.</p>
<p>AC has three kinds of power. <b>Real power</b> P, in watts (W), does actual work. <b>Reactive power</b> Q, in var (volt-amperes reactive), is energy sloshing back and forth into the motor’s magnetic field and out again. <b>Apparent power</b> S, in volt-amperes (VA), is simply volts × amps, what the wires have to carry. They form a right triangle: <code>S² = P² + Q²</code>, and <b>power factor</b> is <code>PF = P / S</code>. A capacitor supplies reactive power locally, so the wires don’t have to carry it.</p>`,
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
        body: `<p>Current through a wire makes a <b>magnetic field</b> around it, the same kind of force a magnet has. The reverse also works: a <b>changing</b> magnetic field passing through a coil of wire creates (induces) a voltage in the coil. The faster it changes and the more turns of wire, the more voltage: <code>v = N dΦ/dt</code>, where N is the number of turns, Φ (the Greek letter phi) is the magnetic flux, the amount of field through the coil, and dΦ/dt means how fast it’s changing.</p>
<p>A <b>transformer</b> is two coils, called windings, wrapped on one iron core. AC in the first winding (the <b>primary</b>) makes a constantly changing field, which induces AC in the second (the <b>secondary</b>).</p>
<p>The same field passes through both windings, so each turn of wire gets the same voltage: <code>V₁/V₂ = N₁/N₂</code> (1 is the primary, 2 the secondary). Power in equals power out (for an ideal transformer), so current goes the other way: <code>I₁/I₂ = N₂/N₁</code>.</p>`,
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
            explain: 'Measured from the center tap, the two ends are 180° apart (one end goes positive while the other goes negative), so L1 − L2 = 120∠0° − 120∠180° = 240 V. (120∠0° reads “120 volts at an angle of 0°”: a size and a timing.) Electricians call this single-phase three-wire, or split-phase. It isn’t two-phase.' },
          { type: 'choice', text: 'In a commercial building, two hot conductors from a 208Y/120 V three-phase system are each 120 V to neutral but 120° apart. What does a meter read between them?', options: ['240 V', '208 V', '120 V'], correct: 1,
            explain: '|120∠0° − 120∠−120°| = 120 × √3 = 207.8 V. That’s why equipment rated 240 V runs weak on 208 V, and why tier 3 starts with three-phase.' },
        ],
      },
    ],
  },
];
