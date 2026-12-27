// tier2b.js: Journeyman, part 2 (P2): receptacles, three-way and four-way switching, GFCI and AFCI, conductor
// sizing, voltage drop and box fill. NEC references are to the 2023 edition, paraphrased, never quoted.
import { ac, jn, W, W60, measured } from './kit.js';
import { CU_AMPACITY, CU_OHMS_PER_KFT } from './reference.js';

const F = { fixed: true };
const lit = (L, id) => L.V(`${id}.hot`, `${id}.neu`) > 100;
const util = (id, x, y) => ({ id, kind: 'utility', x, y, label: 'pole transformer' });
const brk = (id, x, y, rating, label) => ({ id, kind: 'breaker', x, y, rating, on: true, label: label ?? `${rating} A` });
const run = (id, x, y, gauge, len, label, extra = {}) => ({ id, kind: 'run', x, y, gauge, len, intact: true, label, ...extra });
const panelPart = (rating = 15) => ({ id: 'P', kind: 'panel', x: 20, y: 40, rating, label: `panel · ${rating} A breaker` });
const feed = (cable) => [{ a: 'P.L', b: `${cable}.A.blk`, fixed: true }, { a: 'P.N', b: `${cable}.A.wht`, fixed: true }, { a: 'P.G', b: `${cable}.A.gnd`, fixed: true }];
const empty = { parts: [], links: [] };
const CALC = 'The <b>🧮 Calc</b> button is there for the arithmetic.';

const ampTable = (sizes) => `<table class="units"><tr><th>Copper, AWG</th><th>60 °C</th><th>75 °C</th><th>90 °C</th></tr>${sizes.map((g) => `<tr><td>${g}</td>${CU_AMPACITY[g].map((a) => `<td>${a} A</td>`).join('')}</tr>`).join('')}</table>
<p class="small muted">Allowable ampacities from NEC Table 310.16 (2023), copper, 30 °C ambient, not more than three current-carrying conductors together.</p>`;

export const TIER2_P2 = [
  // ------------------------------------------------------------------ 2.6
  {
    id: '2.6', title: 'Receptacles', hours: { class: 2, ojt: 4 },
    code: ['406.4(A)', '406.12', '200.11', '250.148', '110.14(A)'],
    steps: [
      {
        title: 'Wire two receptacles in a row',
        body: `<p>A duplex <b>receptacle</b> (what most people call an outlet) has two brass screws for the hot, two silver screws for the neutral, and a green screw for the ground. The two brass screws are joined by a thin metal <b>tab</b>, and so are the two silver ones, so either screw of a pair feeds both outlets.</p>
<p>That gives you two ways to carry power on to the next box. <b>Through the device</b>: the incoming cable lands on one pair of screws and the outgoing cable on the other. Or <b>pigtail</b>: splice incoming, outgoing and a short jumper together in a wire nut, and land only the jumper on the receptacle. A pigtail means the downstream outlets don’t depend on this device’s screws and tabs, which is why many electricians always pigtail (and on a shared-neutral circuit the code requires it for the neutral, as you saw in 2.4).</p>
<p>Power comes from the panel into the first box. Carry it on to the second, where a lamp is plugged in. Either method passes, as long as it’s right: hot on brass, neutral on silver, every ground connected. New receptacles on 15 and 20 A circuits are the grounding type (406.4(A)), and in homes they’re <b>tamper-resistant</b>, with shutters that keep a child’s hairpin out of the slots (406.12).</p>`,
        view: 'box', board: recepBoard(), decor: [{ x: 260, y: 40, w: 220, h: 350, label: 'first box' }, { x: 500, y: 40, w: 240, h: 350, label: 'second box' }],
        grade: { panel: 'P', switches: [], lamps: [{ id: 'R1', recep: true }, { id: 'R2', recep: true }], grounds: ['R1.G', 'R2.G'], cables: ['C1', 'C2'] },
        meter: ['VAC', 'OHM', 'NCV'], tools: ['wire'],
        tasks: [
          { type: 'grade', text: 'Wire both boxes, then press Test it.', explain: 'Both receptacles live, polarity right, grounds continuous, and a fault on the first one trips the breaker at once.' },
          { type: 'check', text: 'Check the second receptacle with your meter: hot slot to neutral slot (H1 to N1).', test: (L) => measured(L, 'VAC', 'R2.H1', 'R2.N1', (e) => e.value > 110) },
        ],
      },
      {
        title: 'Reversed polarity: it works, and it’s wrong',
        body: `<p>Look closely at a receptacle: one slot is taller than the other. The <b>wide slot is the neutral</b>, the narrow one the hot, and the round hole the ground. A polarized plug only fits one way round, so a lamp’s screw shell (the part your fingers touch) lands on the neutral.</p>
<p>Someone wired this receptacle, and the lamp plugged into it lights. Test it the way a plug-in tester does, with three measurements: hot to neutral, neutral to ground, and hot to ground.</p>`,
        board: {
          omega: W60, w: 720, h: 330, removable: true,
          parts: [util('U', 40, 60), brk('CB', 200, 60, 15, '15 A breaker'), run('RH', 320, 60, '14', 40, 'black · 40 ft'), run('RN', 320, 160, '14', 40, 'white · 40 ft'),
            jn('GB', 220, 260, 'ground bar (bonded to neutral at the panel)'), run('RG', 320, 260, '14', 40, 'bare · 40 ft'),
            { id: 'R', kind: 'recep', x: 520, y: 90, load: 60, label: 'receptacle, 60 W lamp plugged in' }],
          links: [W('U.X1', 'CB.line', F), W('CB.load', 'RH.a', F), W('U.X0', 'RN.a', F), W('U.X0', 'GB.a', F), W('GB.a', 'RG.a', F), W('RG.b', 'R.G', F),
            W('RH.b', 'R.N1', { removable: true }), W('RN.b', 'R.H1', { removable: true })],
        },
        meter: ['VAC'], stateParams: [],
        tasks: [
          { type: 'check', text: 'Measure hot slot to neutral slot (red on H1, black on N1).', test: (L) => measured(L, 'VAC', 'R.H1', 'R.N1', (e) => e.value > 110), explain: '120 V. So far it looks fine, and the lamp is lit.' },
          { type: 'check', text: 'Now neutral slot to ground (N1 to G).', test: (L) => measured(L, 'VAC', 'R.N1', 'R.G', (e) => e.value > 100), explain: 'That should be close to 0 V: the neutral is bonded to ground back at the panel. 120 V means the wide slot is live.' },
          { type: 'choice', text: 'What’s wrong?', options: ['Reversed polarity: the black is on the silver screw and the white on the brass', 'An open ground', 'Nothing: it lights, so it’s fine'], correct: 0,
            why: { 1: 'An open ground would read about 0 V from either slot to ground, not 120 V from the neutral slot.', 2: 'It lights because a lamp doesn’t care which way round it’s fed. You would: the shell of every lamp plugged in here is now live.' },
            explain: 'The grounded conductor must land on the terminal identified for it (the silver screw) so polarity is right (200.11). A plug-in tester shows this as “hot/neutral reversed”.' },
          { type: 'check', text: 'Fix it: with the Wire tool, lift the two wires on the receptacle and land black on brass (H1) and white on silver (N1).', test: (L) => L.V('R.N1', 'R.G') < 3 && L.V('R.H1', 'R.N1') > 110,
            explain: 'Fixed: 120 V hot to neutral, about 0 V neutral to ground. In real life you would turn off the breaker and test before touching it.' },
        ],
        leavesOut: 'A real plug-in tester shows a pattern of lights rather than voltages, and it can’t detect every fault (a neutral and ground swapped at the receptacle, for one, looks normal to it).',
      },
    ],
  },

  // ------------------------------------------------------------------ 2.7
  {
    id: '2.7', title: 'Three-way and four-way switches', hours: { class: 2, ojt: 5 },
    code: ['404.2(A)', '404.2(C)'],
    steps: [
      {
        title: 'A light switched from two places',
        body: `<p>A stair light needs a switch at the top and the bottom. That takes two <b>three-way switches</b>. A three-way has no ON or OFF printed on it: it has a dark <b>common</b> screw and two brass <b>traveler</b> screws, and each flip moves the common from one traveler to the other.</p>
<p>Run two travelers between the switches (the black and red of a 14/3). At one switch the common takes the hot from the panel; at the other the common feeds the light. Then the light changes state whenever either switch flips. The switching must all be in the hot, never the neutral (404.2(A)).</p>
<p>Here the power comes into the first switch box in 14/2, a 14/3 runs to the second switch, and a 14/2 goes on to the light. The white in the 14/3 carries the neutral through. Press <b>Test it</b>: the game tries all four switch positions and checks that every flip changes the light.</p>`,
        view: 'box', board: threeWayBoard(), decor: [{ x: 260, y: 40, w: 220, h: 350, label: 'first switch' }, { x: 500, y: 40, w: 220, h: 350, label: 'second switch' }, { x: 740, y: 40, w: 220, h: 350, label: 'ceiling box' }],
        grade: { panel: 'P', switches: ['S1', 'S2'], lamps: [{ id: 'LH', flip: true }], grounds: ['S1.G', 'S2.G', 'LH.G'], cables: ['C1', 'C2', 'C3'], neutralAt: { label: 'second switch box', terms: ['C2.B.wht'] } },
        toggles: ['S1', 'S2'], meter: ['VAC', 'OHM', 'NCV'], tools: ['wire'],
        tasks: [
          { type: 'grade', text: 'Wire all three boxes, then press Test it.', explain: 'Every flip of either switch changes the light, the shell is on the neutral, and every box is grounded.' },
          { type: 'check', text: 'Turn the light on with either switch.', test: (L) => lit(L, 'LH') },
          { type: 'check', text: 'Now turn it off from the other switch.', test: (L) => !lit(L, 'LH'), explain: 'Either switch works whatever position the other is in. That’s all a three-way pair does.' },
        ],
      },
      {
        title: 'Three places: add a four-way',
        body: `<p>For a third switch location (a long hallway, a room with three doors), put a <b>four-way switch</b> in the middle of the travelers. It has two pairs of terminals: travelers in, travelers out. One position passes them straight through, the other crosses them over. Crossing the travelers has the same effect as flipping either three-way.</p>
<p>Any number of locations works the same way: a three-way at each end and a four-way at every location in between. This one is already wired. Work the switches.</p>`,
        board: {
          omega: W60, w: 800, h: 330,
          parts: [panelPart(), { id: 'S1', kind: 'sw3way', x: 220, y: 60, closed: true, label: 'three-way' }, { id: 'S4', kind: 'sw4way', x: 380, y: 60, closed: true, label: 'four-way' },
            { id: 'S2', kind: 'sw3way', x: 520, y: 60, closed: true, label: 'three-way' }, { id: 'LH', kind: 'lampholder', x: 640, y: 200, w: 60, vr: 120, label: '60 W lamp' }],
          links: [W('P.L', 'S1.C', F), W('S1.T1', 'S4.A1', F), W('S1.T2', 'S4.A2', F), W('S4.B1', 'S2.T1', F), W('S4.B2', 'S2.T2', F), W('S2.C', 'LH.hot', F), W('LH.neu', 'P.N', F),
            W('P.G', 'S1.G', F), W('S1.G', 'S4.G', F), W('S4.G', 'S2.G', F), W('S2.G', 'LH.G', F)],
        },
        toggles: ['S1', 'S4', 'S2'], meter: ['VAC'],
        tasks: [
          { type: 'check', text: 'Turn the light off with the three-way nearest the panel.', test: (L) => !L.part('S1').closed && !lit(L, 'LH') },
          { type: 'check', text: 'Turn it back on with the four-way in the middle.', test: (L) => !L.part('S4').closed && lit(L, 'LH') },
          { type: 'check', text: 'Turn it off from the far three-way.', test: (L) => !L.part('S2').closed && !lit(L, 'LH') },
          { type: 'choice', text: 'A room has four doors, with a switch at each. How many four-way switches?', options: ['Two', 'Four', 'One'], correct: 0, why: { 1: 'The two end locations are three-ways.', 2: 'One four-way gives three locations.' }, explain: 'Two three-ways (the ends) and two four-ways (the middle).' },
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ 2.8
  {
    id: '2.8', title: 'GFCI and AFCI protection', hours: { class: 3, ojt: 2 },
    code: ['210.8(A)', '210.12(B)'],
    steps: [
      {
        title: 'What a GFCI does that a breaker can’t',
        body: `<p>This old toaster has a two-prong plug (no ground) and a frayed cord: its hot is touching the metal case. You reach for it while your other hand is on the sink.</p>
<p>A breaker protects <b>wire</b>: it trips at many amps. A <b>GFCI</b> (ground-fault circuit interrupter) protects <b>people</b>. It compares the current going out on the hot with the current coming back on the neutral. In normal use they’re equal. If a few milliamps are missing, they’re going home some other way, possibly through someone, and it opens the circuit in a fraction of a second. A Class A GFCI must trip by 6 mA (UL 943).</p>
<p>First try it with an ordinary receptacle, then with a GFCI.</p>`,
        board: {
          omega: W60, w: 880, h: 300,
          parts: [util('U', 40, 60), brk('CB', 200, 60, 20, '20 A breaker'), { id: 'GF', kind: 'gfci', x: 320, y: 60, bypass: true, label: '' },
            run('RH', 480, 120, '14', 6, 'cord · hot'), run('RN', 480, 200, '14', 6, 'cord · neutral'),
            { id: 'TO', kind: 'toaster', x: 620, y: 120, w: 900, vr: 120, fault: true, label: 'toaster, hot touching its case' },
            { id: 'P', kind: 'person', x: 760, y: 140, touching: false, body: 1500, label: 'you (hand on the sink)' }],
          links: [W('U.X1', 'CB.line'), W('CB.load', 'GF.LH'), W('U.X0', 'GF.LN'), W('GF.H', 'RH.a'), W('RH.b', 'TO.h'), W('GF.N', 'RN.a'), W('RN.b', 'TO.n'), W('TO.g', 'P.hand')],
        },
        toggles: ['P', 'GF'], instruments: ['shock'], shock: 'P', stateParams: ['touching', 'tripped', 'bypass'],
        controls: [{ parts: 'GF', param: 'bypass', label: 'Receptacle', options: [[true, 'Ordinary receptacle'], [false, 'GFCI receptacle']] }],
        tasks: [
          { type: 'check', text: 'With the ordinary receptacle, click yourself to touch the toaster (it’s a simulation).', test: (L) => L.part('GF').bypass && L.part('P').touching && L.I('P') > 0.03,
            explain: 'About 80 mA through you, enough to stop a heart. Look at the breaker: nothing happened.' },
          { type: 'choice', text: 'Why didn’t the 20 A breaker trip?', options: ['80 mA is far below 20 A: to a breaker it looks like a small load', 'The breaker was faulty', 'Breakers only trip on short circuits'], correct: 0,
            why: { 1: 'It’s working exactly as designed. It protects the wire from overload, and 0.08 A is nothing to it.', 2: 'They also trip on overloads, but 0.08 A is neither.' } },
          { type: 'check', text: 'Let go, change to the GFCI receptacle, and touch the toaster again.', test: (L) => !L.part('GF').bypass && L.trips.some((t) => t.kind === 'gfci'),
            explain: 'The GFCI saw about 80 mA leaving on the hot that never came back on the neutral and opened in roughly 25 ms. You would feel a jolt, but it ends before it can disturb the heart’s rhythm.' },
          { type: 'check', text: 'Let go, then press RESET (click the GFCI).', test: (L) => !L.part('GF').tripped && !L.part('P').touching && !L.part('GF').bypass,
            explain: 'It resets, because with nobody touching it no current is leaking. The toaster is still dangerous: a GFCI doesn’t fix a fault, it limits how long you’re exposed to it. Throw the toaster out.' },
        ],
        leavesOut: 'Real GFCIs trip faster the larger the imbalance (an inverse-time curve). The game uses a single representative trip time, and the shock panel shows the current, not its duration.',
      },
      {
        title: 'Where GFCIs and AFCIs go',
        body: `<p><b>GFCI</b> protection is required for receptacles in a home wherever water and grounded surfaces are near: bathrooms, kitchens, garages, outdoors, basements, crawl spaces, laundry areas, within 6 ft of a sink or a tub or shower, and more. The list has grown in almost every edition, so check the edition your area has adopted (210.8(A)).</p>
<p>A GFCI receptacle also protects everything wired to its <b>LOAD</b> screws, so one device at the start of a run can cover the receptacles after it. Supply goes on the <b>LINE</b> screws. Swap them and the face may still have power but the protection doesn’t work as intended; most modern GFCIs refuse to reset if wired backwards. Press <b>TEST</b> monthly.</p>
<p>An <b>AFCI</b> (arc-fault circuit interrupter) protects against <b>fire</b>. It watches the current waveform for the signature of arcing: a loose terminal, a nail through a cable, a cord crushed under furniture. Those arcs can draw far too little current to trip a breaker and still start a fire. AFCI protection is required for most 120 V, 15 and 20 A branch circuits feeding living areas of a home: kitchens, bedrooms, living and family rooms, hallways, closets, laundry areas and similar rooms (210.12(B)).</p>`,
        board: empty,
        tasks: [
          { type: 'choice', text: 'Which device protects a person who touches a faulty appliance?', options: ['GFCI', 'AFCI', 'The breaker'], correct: 0, why: { 1: 'An AFCI looks for arcing, a fire hazard. A shock current through a person isn’t an arc.', 2: 'A breaker needs many amps to trip.' } },
          { type: 'choice', text: 'A GFCI receptacle in the kitchen has a second receptacle on its LOAD screws. What protects the second one?', options: ['The first GFCI does', 'Nothing: it needs its own GFCI', 'The breaker does'], correct: 0 },
          { type: 'choice', text: 'A loose, arcing connection inside a bedroom wall draws 3 A. What should trip?', options: ['The AFCI', 'The GFCI', 'The 15 A breaker'], correct: 0, why: { 1: 'All the current still returns on the neutral, so there’s no imbalance.', 2: '3 A is far below 15 A.' } },
          { type: 'choice', text: 'Where does the supply connect on a GFCI receptacle?', options: ['LINE', 'LOAD', 'Either'], correct: 0 },
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ 2.9
  {
    id: '2.9', title: 'Sizing conductors and breakers', hours: { class: 4, ojt: 1 },
    code: ['310.16', '110.14(C)', '240.4(D)', '210.19(A)(1)', '210.20(A)'],
    steps: [
      {
        title: 'Ampacity, and the hottest terminal wins',
        body: `<p><b>Ampacity</b> is the current a conductor can carry continuously without getting hotter than its insulation is rated for. The NEC lists it in Table 310.16, by size and by insulation temperature rating:</p>
${ampTable(['14', '12', '10', '8', '6'])}
<p>Two rules cut those numbers down in a house:</p>
<ul class="steps-list"><li><b>Terminals.</b> A conductor is only as good as the terminal it lands on. For circuits of 100 A or less, use the 60 °C column unless the equipment is marked for 75 °C (110.14(C)). NM cable (Romex) is also held to the 60 °C column.</li>
<li><b>Small conductors.</b> Whatever the table says, copper 14 AWG gets at most a 15 A breaker, 12 AWG 20 A and 10 AWG 30 A (240.4(D)).</li></ul>`,
        board: empty,
        tasks: [
          { type: 'predict', text: 'What is 12 AWG copper’s ampacity in the 60 °C column?', unit: 'A', answer: 20, tol: 0.001 },
          { type: 'choice', text: '14 AWG copper is listed at 20 A in the 75 °C column. What is the largest breaker it can have?', options: ['15 A', '20 A', '25 A'], correct: 0, why: { 1: 'The small-conductor rule caps 14 AWG at 15 A, whatever the table says.', 2: 'Far too big: 240.4(D) caps it at 15 A.' } },
          { type: 'choice', text: 'A 30 A water-heater circuit in NM cable. Smallest copper conductor?', options: ['10 AWG', '12 AWG', '8 AWG'], correct: 0, why: { 1: '12 AWG is 20 A at 60 °C and capped at a 20 A breaker.', 2: 'It works, but 10 AWG is enough: 30 A at 60 °C.' } },
        ],
      },
      {
        title: 'Continuous loads get 125%',
        body: `<p>A <b>continuous load</b> is one expected to run at full current for three hours or more: a water heater, baseboard heat, an EV charger. Running that long heats the breaker and the conductors, so both are sized at <b>125% of a continuous load</b> (210.19(A)(1) for conductors, 210.20(A) for the breaker). Put the other way round: a continuous load may use only 80% of a breaker’s rating.</p>
<ol class="steps-list"><li>Find the current: I = P ÷ V.</li><li>Multiply by 1.25.</li><li>Pick the next standard breaker at or above that (15, 20, 25, 30, 35, 40, 45, 50, 60…).</li><li>Pick a conductor whose ampacity (60 °C column, within the small-conductor limits) covers it.</li></ol>
<p>${CALC}</p>`,
        board: empty,
        tasks: [
          { type: 'predict', text: 'A 4,500 W water heater at 240 V. What current does it draw?', unit: 'A', answer: 18.75, tol: 0.005, hint: 'I = P ÷ V.' },
          { type: 'predict', text: 'It’s a continuous load. Multiply by 125%: what must the breaker and conductors be good for?', unit: 'A', answer: 23.44, tol: 0.005, hint: '18.75 × 1.25.' },
          { type: 'predict', text: 'Next standard breaker size at or above that?', unit: 'A', answer: 25, tol: 0.001, hint: 'The list goes 15, 20, 25, 30…' },
          { type: 'choice', text: 'Smallest copper NM conductor for that 25 A breaker?', options: ['10 AWG', '12 AWG', '14 AWG'], correct: 0, why: { 1: '12 AWG is limited to a 20 A breaker.', 2: '14 AWG is limited to 15 A.' }, explain: '10 AWG: 30 A in the 60 °C column, and allowed up to a 30 A breaker. In practice most water heaters go on a 30 A breaker with 10 AWG, which also covers it.' },
          { type: 'predict', text: 'A 48 A EV charger (continuous). Minimum breaker rating, before rounding to a standard size?', unit: 'A', answer: 60, tol: 0.001, hint: '48 × 1.25.' },
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ 2.10
  {
    id: '2.10', title: 'Voltage drop', hours: { class: 3, ojt: 1 },
    code: ['210.19'],
    steps: [
      {
        title: 'A long run to the shed',
        body: `<p>Wire has resistance (lesson 1.3), and current through it drops voltage along the way. On a long run that matters: motors run hot, lights dim, heaters lose output. The current goes out on the hot and back on the neutral, so the drop is across <b>twice</b> the length:</p>
<p><code>VD = 2 × I × R × L ÷ 1,000</code>, with R in ohms per 1,000 ft (NEC Chapter 9, Table 8) and L the one-way length in feet.</p>
<p>A 1,500 W heater in a shed 150 ft from the panel, on 12 AWG (1.93 Ω per 1,000 ft). The NEC doesn’t make voltage drop a rule for branch circuits, but an informational note under 210.19 recommends keeping it to about 3% on a branch circuit and 5% overall, and good practice follows it.</p>`,
        board: {
          omega: W60, w: 560, h: 260,
          parts: [ac('V', 60, 80, 120, 0.05, 'panel, 120 V'), run('RH', 140, 80, '12', 150, 'hot · 150 ft'), run('RN', 140, 160, '12', 150, 'neutral · 150 ft'),
            { id: 'HT', kind: 'heater', x: 340, y: 80, rot: 90, w: 1500, vr: 120, label: 'shed heater · 1500 W' }],
          links: [W('V.L', 'RH.a'), W('RH.b', 'HT.a'), W('HT.b', 'RN.b'), W('RN.a', 'V.N')],
        },
        meter: ['VAC', 'CLAMP'], stateParams: ['gauge'],
        controls: [{ parts: ['RH', 'RN'], param: 'gauge', label: 'Wire size', options: [['14', '14 AWG'], ['12', '12 AWG'], ['10', '10 AWG']] }],
        tasks: [
          { type: 'check', text: 'Clamp the hot run to measure the current.', test: (L) => L.find((e) => e.mode === 'CLAMP' && e.clamp === 'RH' && e.state['RH.gauge'] === '12'), explain: 'A little under 12.5 A, because the heater gets a little under 120 V.' },
          { type: 'predict', text: 'Use the current you measured: VD = 2 × I × 1.93 × 150 ÷ 1,000. How many volts are lost in the wire?', unit: 'V', answer: (L) => (2 * L.I('RH') * CU_OHMS_PER_KFT['12'] * 150) / 1000, tol: 0.03, hint: '2 × (your current) × 1.93 × 150, then ÷ 1,000.' },
          { type: 'check', text: 'Check it: measure the voltage at the heater.', test: (L) => measured(L, 'VAC', 'HT.a', 'HT.b', (e) => e.state['RH.gauge'] === '12' && e.value < 114) },
          { type: 'predict', text: 'What percentage of 120 V is lost? (drop ÷ 120 × 100)', unit: '%', answer: (L) => ((L.V('V.L', 'V.N') - L.V('HT.a', 'HT.b')) / 120) * 100, tol: 0.06, hint: 'Your voltage drop ÷ 120, times 100.' },
          { type: 'check', text: 'Too much. Change both conductors to 10 AWG and measure at the heater again.', test: (L) => measured(L, 'VAC', 'HT.a', 'HT.b', (e) => e.state['RH.gauge'] === '10' && e.value > 114),
            explain: '10 AWG has about 63% of the resistance of 12 AWG, so the drop falls from about 5.7% to about 3.7%. Upsizing for voltage drop is common on long runs. The breaker stays sized for the load, not the bigger wire.' },
        ],
      },
    ],
  },

  // ------------------------------------------------------------------ 2.11
  {
    id: '2.11', title: 'Box fill', hours: { class: 3, ojt: 2 },
    code: ['314.16(A)', '314.16(B)'],
    steps: [
      {
        title: 'Counting what’s in a box',
        body: `<p>A box packed too full overheats, and conductors get nicked forcing a device in. The NEC limits how much goes in a box by volume (314.16). Each thing in the box counts as some number of conductors, and each conductor needs a set volume depending on its size (Table 314.16(B)(1)):</p>
<table class="units"><tr><th>Conductor size</th><th>Volume each</th></tr><tr><td>14 AWG</td><td>2.00 in³</td></tr><tr><td>12 AWG</td><td>2.25 in³</td></tr><tr><td>10 AWG</td><td>2.50 in³</td></tr></table>
<p>How to count (314.16(B)):</p>
<ul class="steps-list"><li><b>Each insulated conductor</b> that enters the box: 1. A 14/2 cable brings two (black and white); a 14/3 brings three.</li>
<li><b>All the bare grounds together</b>: 1 (up to four of them; a quarter more for each one beyond four).</li>
<li><b>Each device</b> (a switch or receptacle on its strap): 2.</li>
<li><b>Internal cable clamps</b>, if the box has any: 1 for all of them.</li>
<li>A short pigtail that starts and ends inside the box doesn’t count.</li></ul>
<p>Multiply the count by the volume for the conductor size. The box’s volume (stamped inside it, or from Table 314.16(A)) must be at least that. A common single-gang plastic box is 18 in³. ${CALC}</p>`,
        board: empty,
        tasks: [
          { type: 'predict', text: 'A switch box with two 14/2 cables, one switch, and internal clamps. How many conductors does it count as?', unit: '', answer: 8, tol: 0.001, hint: '4 insulated + 1 for the grounds + 2 for the switch + 1 for the clamps.' },
          { type: 'predict', text: 'At 2.00 in³ each, what volume does that need?', unit: 'in³', answer: 16, tol: 0.001 },
          { type: 'choice', text: 'Is an 18 in³ box big enough?', options: ['Yes', 'No'], correct: 0 },
          { type: 'predict', text: 'Same box, but the cables are 12/2 and one more 12/2 is added (three cables). How many conductors now?', unit: '', answer: 10, tol: 0.001, hint: '6 insulated + 1 grounds + 2 device + 1 clamps.' },
          { type: 'predict', text: 'At 2.25 in³ each, what volume does that need?', unit: 'in³', answer: 22.5, tol: 0.001 },
          { type: 'choice', text: 'What do you do?', options: ['Use a bigger box (or a box extension)', 'Leave out the ground in the count', 'Fold the wires harder'], correct: 0,
            why: { 1: 'The grounds count. You can’t pick what to count.', 2: 'That’s how insulation gets damaged.' }, explain: 'A 4-inch square box with a single-device mud ring, or a deeper box. Plan the box when you plan the cables.' },
        ],
      },
    ],
  },
];

function recepBoard() {
  return {
    omega: W60, w: 760, h: 420,
    parts: [
      panelPart(),
      { id: 'C1', kind: 'cable', gauge: '14', len: 25, cond: ['blk', 'wht', 'gnd'], label: '14/2 NM · 25 ft', A: { x: 180, y: 80, dy: 50 }, B: { x: 290, y: 80, dy: 30 } },
      { id: 'R1', kind: 'recep', x: 340, y: 150, label: 'receptacle 1' },
      { id: 'C2', kind: 'cable', gauge: '14', len: 15, cond: ['blk', 'wht', 'gnd'], label: '14/2 NM · 15 ft', A: { x: 290, y: 290, dy: 30 }, B: { x: 530, y: 80, dy: 30 } },
      { id: 'R2', kind: 'recep', x: 610, y: 150, load: 100, label: 'receptacle 2 · lamp' },
    ],
    links: feed('C1'),
  };
}
function threeWayBoard() {
  return {
    omega: W60, w: 970, h: 420,
    parts: [
      panelPart(),
      { id: 'C1', kind: 'cable', gauge: '14', len: 25, cond: ['blk', 'wht', 'gnd'], label: '14/2 NM · 25 ft', A: { x: 180, y: 80, dy: 50 }, B: { x: 290, y: 80, dy: 30 } },
      { id: 'S1', kind: 'sw3way', x: 320, y: 200, closed: true, label: 'three-way 1' },
      { id: 'C2', kind: 'cable', gauge: '14', len: 20, cond: ['blk', 'red', 'wht', 'gnd'], label: '14/3 NM · 20 ft', A: { x: 440, y: 80, dy: 25 }, B: { x: 530, y: 80, dy: 25 } },
      { id: 'S2', kind: 'sw3way', x: 560, y: 200, closed: true, label: 'three-way 2' },
      { id: 'C3', kind: 'cable', gauge: '14', len: 15, cond: ['blk', 'wht', 'gnd'], label: '14/2 NM · 15 ft', A: { x: 690, y: 80, dy: 30 }, B: { x: 770, y: 80, dy: 30 } },
      { id: 'LH', kind: 'lampholder', x: 810, y: 250, w: 60, vr: 120, label: '60 W lamp' },
    ],
    links: feed('C1'),
  };
}
