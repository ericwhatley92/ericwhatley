// tier2c.js: the rest of Tier 2 (P3): ghost voltage, required circuits and placement, the load calculation,
// reading plans, and the whole-house job. NEC references are to the 2023 edition; Article 220 became Article
// 120 in the 2026 edition.
import { ac, jn, W, W60, small } from './kit.js';

const none = { parts: [], links: [] };
const Q = (text, unit, answer, explain, tol = 0.01) => ({ type: 'predict', text, unit, answer, tol, explain });
const C = (text, options, correct, explain, why) => ({ type: 'choice', text, options, correct, explain, why });

// ---------------------------------------------------------------- 2.13 ghost voltage
const ghostBoard = (tied = false) => ({
  omega: W60, w: 760, h: 340,
  parts: [
    ac('SRC', 40, 80, 120, 0.05, 'panel, 120 V'),
    jn('GND', 40, 300, 'ground bar'),
    { id: 'BLK', kind: 'run', x: 160, y: 60, gauge: '14', len: 100, intact: true, label: 'black (live) · 100 ft of 14/3' },
    { id: 'LP', kind: 'lamp', x: 640, y: 60, rot: 90, w: 60, vr: 120, label: '60 W light' },
    jn('RED', 420, 180, 'red: abandoned, capped at both ends'),
    { id: 'C1', kind: 'capacitor', x: 420, y: 60, rot: 90, c: 3e-9, label: 'red to black, along the cable' },
    { id: 'C2', kind: 'capacitor', x: 420, y: 200, rot: 90, c: 3e-9, label: 'red to bare' },
    { id: 'TIE', kind: 'switch', x: 260, y: 180, closed: tied, label: 'red landed on the hot by mistake' },
  ],
  links: [W('SRC.L', 'BLK.a'), W('BLK.b', 'LP.a'), W('LP.b', 'GND.a'), W('SRC.N', 'GND.a'), W('BLK.b', 'C1.a'), W('C1.b', 'RED.a'), W('RED.a', 'C2.a'), W('C2.b', 'GND.a'), W('BLK.a', 'TIE.a'), W('TIE.b', 'RED.a')],
});

const L213 = {
  id: '2.13', title: 'Ghost voltage and the low-impedance meter', hours: { class: 1, ojt: 2 },
  steps: [
    {
      title: 'A dead wire that reads 60 V',
      body: `<p>You open a box and find a red conductor capped off at both ends: abandoned, connected to nothing. Your meter says it’s at about <b>60 V</b> to ground. Is it live?</p>
<p>Two conductors side by side in a cable form a small <b>capacitor</b>: about 30 pF per foot, so a few nanofarads over 100 ft. At 60 Hz that’s an impedance of roughly 900 kΩ. It can’t deliver any real current, but your meter’s input is 10 MΩ, so the meter is the light load that lets the coupled voltage show. That’s a <b>ghost</b> (or phantom, or induced) voltage.</p>
<p>A <b>low-impedance</b> setting (LoZ, about 3 kΩ) puts a real load on the conductor. A ghost collapses to almost nothing; a real voltage stays put.</p>`,
      board: ghostBoard(false), meter: ['VAC', 'LOZ'],
      tasks: [
        { type: 'check', text: 'On VAC, measure the red to ground.', test: (L) => L.find((e) => e.mode === 'VAC' && [e.red, e.black].includes('RED.a') && [e.red, e.black].some((k) => k?.startsWith('GND')) && e.value > 40 && e.value < 80), explain: 'About 60 V, from two capacitances of about 3 nF in series between the hot and ground: the red sits halfway between them.' },
        { type: 'check', text: 'Switch to LoZ and measure the same two points.', test: (L) => L.find((e) => e.mode === 'LOZ' && [e.red, e.black].includes('RED.a') && small(e.value, 3)), explain: 'Under a 3 kΩ load the ghost falls to about half a volt. Nothing is connected to the red: it’s dead (but treat it as live until you’ve proven it, and cap it again).' },
      ],
      leavesOut: 'Real cable capacitance is spread along the whole length; here it’s two lumped capacitors.',
    },
    {
      title: 'A real voltage doesn’t collapse',
      body: `<p>Now somebody has landed the red on the hot (close the switch marked “landed on the hot”). Measure again on LoZ.</p>`,
      board: ghostBoard(false), meter: ['VAC', 'LOZ'], toggles: ['TIE'],
      tasks: [
        { type: 'check', text: 'Close the tie, then measure the red to ground on LoZ.', test: (L) => L.part('TIE').closed && L.find((e) => e.mode === 'LOZ' && [e.red, e.black].includes('RED.a') && e.value > 110), explain: 'A real source holds its voltage under a 3 kΩ load: 40 mA is nothing to it.' },
        C('Which reading proves a conductor is safe to touch?', ['60 V on a 10 MΩ meter is a ghost, so it’s safe', 'Near zero on LoZ, with the meter proven on a known live source before and after', 'The non-contact tester stays quiet'], 1, 'LoZ tells a ghost from a real voltage, but proof of dead is always live-dead-live with a meter you trust. A non-contact tester can miss a live conductor (shielded cable, a dead battery) and can beep at a ghost.'),
        C('Why not leave the meter on LoZ all the time?', ['It reads too high', 'Its 3 kΩ load can trip a GFCI or AFCI, upset sensitive electronics, and gets hot if left across a high voltage', 'It can’t read 240 V'], 1, 'LoZ is for telling ghosts from real voltage. Most meters limit how long LoZ can be connected for that reason.'),
      ],
    },
  ],
};

// ---------------------------------------------------------------- 2.14 required circuits and placement
const L214 = {
  id: '2.14', title: 'Required circuits and receptacle placement', hours: { class: 3, ojt: 2 },
  code: ['210.11(C)', '210.52(A)', '210.52(C)', '210.52(D)', '210.52(E)', '210.52(H)', '210.70(A)'],
  steps: [
    {
      title: 'Circuits every house must have',
      body: `<p>Beyond what the loads need, the NEC requires some branch circuits by name in a dwelling (210.11(C)):</p>
<ul><li><b>Small-appliance circuits:</b> at least two 20 A circuits for the kitchen, pantry, dining and breakfast-room receptacles.</li>
<li><b>Laundry:</b> at least one 20 A circuit for the laundry receptacles.</li>
<li><b>Bathrooms:</b> at least one 20 A circuit for the bathroom receptacles.</li>
<li><b>Garage:</b> at least one 20 A circuit for an attached garage (or a detached one with power).</li></ul>
<p>Each has rules about what else may share it. A bathroom circuit, for example, can feed several bathrooms’ receptacles, or everything in one bathroom, but not other rooms.</p>`,
      board: none,
      tasks: [
        C('How many small-appliance circuits does a kitchen need at a minimum?', ['One 15 A', 'Two 20 A', 'One 20 A per receptacle'], 1, 'Two 20 A circuits at least (210.11(C)(1)). Toasters, kettles and coffee makers draw 10–15 A each, and two on one circuit is common.'),
        C('Which wire for a 20 A small-appliance circuit?', ['14 AWG copper', '12 AWG copper', 'Either'], 1, '20 A needs 12 AWG copper: 14 AWG is limited to a 15 A breaker (240.4(D)).'),
        C('Can the bathroom receptacle circuit also feed the hallway receptacles?', ['Yes, if the load is small', 'No: a bathroom receptacle circuit feeds only bathroom outlets', 'Only with a GFCI'], 1, 'It can serve the receptacles of more than one bathroom, or all the outlets in a single bathroom (with conditions), but nothing outside bathrooms (210.11(C)(3)).'),
      ],
    },
    {
      title: 'The 6 ft rule along the walls',
      body: `<p>In living rooms, bedrooms, dens and similar rooms, receptacles go along the walls so that <b>no point along the floor line is more than 6 ft from a receptacle</b> (210.52(A)(1)). The idea: a lamp or appliance with a 6 ft cord reaches an outlet from anywhere without an extension cord. Any wall space 2 ft wide or more counts (210.52(A)(2)), measured around corners but broken by doorways and fireplaces.</p>
<p>So a receptacle covers 6 ft either side of itself: one every 12 ft, starting no more than 6 ft from each end of the wall.</p>`,
      board: none,
      tasks: [
        Q('A wall runs 11 ft between two doorways. How many receptacles does it need, at least?', 'receptacles', 1, 'One in the middle is 5½ ft from each end, inside 6 ft.', 0),
        Q('A wall runs 20 ft between two doorways. How many receptacles?', 'receptacles', 2, 'One can cover 12 ft at most. Two, at about 5 ft and 15 ft, leave no point more than 6 ft away.', 0),
        Q('A wall runs 30 ft from a doorway to a corner, and the next wall continues 4 ft to another doorway. The wall space is 34 ft. How many receptacles?', 'receptacles', 3, '34 ÷ 12 = 2.8, so 3. Wall space carries around corners, so the corner doesn’t reset the count.', 0),
        C('A hallway is 12 ft long. Does it need a receptacle?', ['No, hallways are exempt', 'Yes: hallways 10 ft or longer need at least one', 'Only if it has a light'], 1, 'Hallways of 10 ft or more need at least one receptacle (210.52(H)).'),
      ],
    },
    {
      title: 'Counters, bathrooms, outdoors and lights',
      body: `<p>Some spaces have their own rules:</p>
<ul><li><b>Kitchen counters:</b> receptacles so that no point along the wall line of the counter is more than <b>24 in</b> from one (210.52(C)(1)): appliance cords are short. Every counter space 12 in or wider counts.</li>
<li><b>Bathrooms:</b> at least one receptacle within <b>3 ft</b> of the outside edge of each basin (210.52(D)).</li>
<li><b>Outdoors:</b> at least one at the front and one at the back of a one-family house, reachable from grade (210.52(E)).</li>
<li><b>Lighting:</b> a lighting outlet controlled from the wall in every habitable room, kitchen, laundry area and bathroom (210.70(A)(1)), and in hallways, stairways, garages and at outdoor entrances (210.70(A)(2)). In some rooms (not kitchens, laundries or bathrooms) a switched receptacle can stand in for the light.</li></ul>
<p>All of these also need GFCI protection where 210.8 says so, and AFCI where 210.12 does (lesson 2.8).</p>`,
      board: none,
      tasks: [
        C('A counter runs 8 ft along a wall. Is one receptacle in the middle enough?', ['Yes', 'No: the ends are 4 ft away, and no point may be more than 24 in from one', 'Only if it’s a GFCI'], 1, 'One in the middle covers 2 ft either side, so 4 ft of counter. 8 ft needs two at least, placed so neither end is more than 2 ft away (at about 2 ft and 6 ft).'),
        C('Where must the bathroom receptacle be?', ['Anywhere in the bathroom', 'Within 3 ft of the outside edge of each basin', 'Above the tub'], 1, 'Within 3 ft of each basin (210.52(D)), on a wall or partition next to it, or on the side of the vanity close to the top.'),
        C('Which room needs a wall switch for a lighting outlet?', ['Every habitable room, bathroom, hallway, stairway and attached garage', 'Only bedrooms', 'None: plug-in lamps are fine'], 0, 'A switch at the entrance controls a light (or in some rooms a switched receptacle), so nobody walks into a dark room (210.70(A)).'),
      ],
    },
  ],
};

// ---------------------------------------------------------------- 2.15 load calculation
const L215 = {
  id: '2.15', title: 'The load calculation', hours: { class: 4, ojt: 0 },
  code: ['220.41', '220.45', '220.52', '220.53', '220.54', '220.55', '220.60', '230.79', '240.6(A)'],
  steps: [
    {
      title: 'General lighting, small appliances and laundry',
      body: `<p>How big a service does a house need? Not the sum of every nameplate: nothing runs all at once. The <b>standard method</b> in Article 220 adds the loads, then applies <b>demand factors</b> where the code allows for diversity.</p>
<p>The house: <b>2,200 ft²</b>, a 12 kW range, a 5.5 kW dryer, a 4,500 W water heater, a 1,200 W dishwasher, a 900 W disposal, a 1,500 W built-in microwave, 5,000 VA of air conditioning and a gas furnace whose blower is 700 VA.</p>
<ol><li><b>General lighting</b>: 3 VA per ft² of the house (220.41). This covers the general-use receptacles too.</li>
<li><b>Small-appliance circuits</b>: 1,500 VA for each, at least two (220.52(A)).</li>
<li><b>Laundry</b>: 1,500 VA (220.52(B)).</li>
<li>Add those three, then apply Table 220.45: the <b>first 3,000 VA at 100%</b>, the next 3,001–120,000 VA at <b>35%</b>.</li></ol>`,
      board: none,
      tasks: [
        Q('General lighting load for 2,200 ft²?', 'VA', 6600, '2,200 × 3 = 6,600 VA.'),
        Q('Add two small-appliance circuits and the laundry. Subtotal?', 'VA', 11100, '6,600 + 3,000 + 1,500 = 11,100 VA.'),
        Q('Apply Table 220.45: first 3,000 VA at 100%, the rest at 35%. What’s the demand load?', 'VA', 5835, '3,000 + (11,100 − 3,000) × 0.35 = 3,000 + 2,835 = 5,835 VA.'),
      ],
    },
    {
      title: 'Appliances, heating and cooling, and the service',
      body: `<ul><li><b>Fixed appliances</b> (not cooking equipment, the dryer, heating, A/C or an EV charger): if there are <b>four or more</b>, take <b>75%</b> of their total (220.53).</li>
<li><b>Dryer</b>: 5,000 W or the nameplate, whichever is larger (220.54).</li>
<li><b>Range</b>: Table 220.55. For one range of 12 kW or less, Column C gives <b>8 kW</b>.</li>
<li><b>Heating and A/C</b>: they don’t run together, so count only the larger (220.60).</li></ul>
<p>Total the lot and divide by 240 V for the service current, then pick the next standard size up (240.6(A)), never less than 100 A for a one-family house (230.79(C)).</p>`,
      board: none,
      tasks: [
        Q('Fixed appliances: water heater 4,500, dishwasher 1,200, disposal 900, microwave 1,500. Four of them, so 75% of the total is?', 'VA', 6075, '(4,500 + 1,200 + 900 + 1,500) × 0.75 = 8,100 × 0.75 = 6,075 VA.'),
        Q('Dryer (5.5 kW nameplate)?', 'VA', 5500, 'The nameplate is larger than 5,000 W, so 5,500 VA.'),
        Q('A/C 5,000 VA or the furnace blower 700 VA: which counts, in VA?', 'VA', 5000, 'The larger of the two: 5,000 VA.'),
        Q('Total: lighting demand 5,835 + range 8,000 + dryer 5,500 + fixed 6,075 + A/C 5,000?', 'VA', 30410, '30,410 VA.'),
        Q('Service current at 240 V?', 'A', 30410 / 240, '30,410 ÷ 240 = 126.7 A.', 0.01),
        C('What service rating do you install?', ['125 A', '150 A', '100 A'], 1, '126.7 A is over 125 A, so the next standard size up: 150 A. (Many electricians would put in 200 A for room to grow: an EV charger alone can add 40–50 A.)'),
      ],
      leavesOut: 'The optional method (220.82) usually gives a smaller answer for a house, and is common in practice. The standard method is shown here because it’s on every exam.',
    },
  ],
};

// ---------------------------------------------------------------- 2.16 reading plans
const PLAN = `<svg viewBox="0 0 520 300" class="plan" role="img" aria-label="A floor plan of a bedroom, hallway and bathroom with electrical symbols">
<rect x="10" y="10" width="300" height="200" class="wall"/><rect x="310" y="10" width="200" height="120" class="wall"/><rect x="10" y="210" width="500" height="70" class="wall"/>
<path d="M150 210 v-6 M190 210 v-6" class="wall"/><path d="M380 130 v-6 M420 130 v-6" class="wall"/>
<g class="sym"><circle cx="160" cy="110" r="12"/><path d="M152 102 l16 16 M168 102 l-16 16"/><text x="178" y="104">A</text></g>
<g class="sym"><circle cx="10" cy="80" r="7"/><path d="M3 77 h14 M3 83 h14"/><circle cx="310" cy="160" r="7"/><path d="M303 157 h14 M303 163 h14"/><circle cx="120" cy="10" r="7"/><path d="M117 3 v14 M123 3 v14"/></g>
<g class="sym"><text x="198" y="200">S</text><path d="M200 190 Q 190 150 168 118" class="sw"/></g>
<g class="sym"><circle cx="460" cy="70" r="10"/><text x="452" y="74">B</text><circle cx="340" cy="10" r="7"/><path d="M333 7 h14 M333 13 h14"/><text x="350" y="30">GFCI</text><text x="395" y="122">S</text><path d="M398 112 Q 430 90 452 76" class="sw"/></g>
<g class="sym"><circle cx="100" cy="245" r="9"/><circle cx="420" cy="245" r="9"/><text x="80" y="275">S3</text><text x="440" y="275">S3</text><path d="M90 268 Q 95 255 98 254 M445 266 Q 430 255 425 253" class="sw"/></g>
<g class="sym"><path d="M260 245 h40" class="hr"/><path d="M300 245 l-8 -5 v10 z"/><text x="262" y="236">A-3,5</text></g>
</svg>`;
const L216 = {
  id: '2.16', title: 'Reading plans', hours: { class: 2, ojt: 1 },
  steps: [
    {
      title: 'Symbols on a floor plan',
      body: `<p>An electrical plan is the architect’s floor plan with symbols on it. Conventions vary a little between drawing sets: every set has a <b>legend</b>, and the legend wins. These are the common ones:</p>
${PLAN}
<ul class="small"><li>A circle with <b>two short parallel lines</b>: a duplex receptacle. With <b>GFCI</b> (or GFI) beside it: GFCI protected. <b>WP</b>: weatherproof.</li>
<li>A circle with an <b>X</b> or a letter: a ceiling light. The letter refers to the fixture schedule.</li>
<li><b>S</b>: a single-pole switch. <b>S3</b>, <b>S4</b>: three-way and four-way. A <b>dashed curve</b> from a switch shows what it controls.</li>
<li>An <b>arrow</b> with a label: a <b>home run</b> to the panel. “A-3,5” means circuits 3 and 5 in panel A.</li></ul>`,
      board: none,
      tasks: [
        C('In the bedroom, what does the dashed curve from the S by the door mean?', ['A cable route the installer must follow exactly', 'That switch controls ceiling light A', 'A ground wire'], 1, 'Dashed curves show control, not the cable route. The installer picks the route.'),
        C('What are the two S3 symbols in the hallway?', ['Two switches on the same light, one at each end of the hall', 'Three switches', 'Two separate lights'], 0, 'Three-way switches always come in pairs (with four-ways between for more locations).'),
        C('What does the home run arrow labeled A-3,5 tell you?', ['The hall circuits are 3 and 5 in panel A', 'Use 3 or 5 cables', 'There are 35 outlets'], 0, 'Circuits 3 and 5 in panel A. Two circuits in one home run could be two cables, or one multiwire circuit (then the breakers must be handle-tied).'),
        C('The bathroom receptacle is marked GFCI. Is that enough to know it’s on a 20 A circuit?', ['Yes', 'No: the circuit size comes from the panel schedule (and the code requires 20 A for bathroom receptacles)', 'GFCIs are always 15 A'], 1, 'Symbols say what and where. The panel schedule lists each circuit’s breaker, wire size and load.'),
      ],
    },
    {
      title: 'The panel schedule',
      body: `<p>A panel schedule lists every circuit in a panel: number, description, breaker, wire and load. Odd numbers down the left, even down the right, because breakers alternate between the two legs.</p>
<table class="sched small"><thead><tr><th>Ckt</th><th>Description</th><th>Breaker</th><th>Wire</th><th>VA</th><th></th><th>Ckt</th><th>Description</th><th>Breaker</th><th>Wire</th><th>VA</th></tr></thead>
<tbody><tr><td>1</td><td>Kitchen counter (SA 1)</td><td>20 A GFCI</td><td>12</td><td>1500</td><td></td><td>2</td><td>Kitchen counter (SA 2)</td><td>20 A GFCI</td><td>12</td><td>1500</td></tr>
<tr><td>3</td><td>Hall + bedroom 2 lights</td><td>15 A AFCI</td><td>14</td><td>600</td><td></td><td>4</td><td>Bathroom receptacles</td><td>20 A GFCI</td><td>12</td><td>1500</td></tr>
<tr><td>5</td><td>Bedroom receptacles</td><td>15 A AFCI</td><td>14</td><td>900</td><td></td><td>6</td><td>Laundry</td><td>20 A</td><td>12</td><td>1500</td></tr>
<tr><td>7, 9</td><td>Range</td><td>2P 40 A</td><td>8</td><td>8000</td><td></td><td>8, 10</td><td>Water heater</td><td>2P 30 A</td><td>10</td><td>4500</td></tr></tbody></table>`,
      board: none,
      tasks: [
        C('Which circuits are 240 V?', ['7/9 and 8/10: they take two-pole breakers', 'Every even circuit', '1 and 2'], 0, 'A two-pole breaker spans both legs: 240 V.'),
        Q('What current does the water heater circuit carry (4,500 W at 240 V)?', 'A', 18.75, '4,500 ÷ 240 = 18.75 A. A water heater counts as a continuous load, so it’s sized at 125%: 23.4 A, a 30 A breaker and 10 AWG, as listed.'),
        C('Something’s wrong on this schedule. What?', ['Circuit 6 needs a GFCI or the laundry is too big', 'Nothing: it all follows the rules taught so far', 'Circuit 3 needs 12 AWG'], 1, 'It follows what you’ve learned: two 20 A small-appliance circuits, a 20 A bathroom circuit, a 20 A laundry circuit, 14 AWG only on 15 A, and 240 V loads on two-pole breakers. (Many laundries also need GFCI protection under 210.8(A); the schedule would show it as a GFCI breaker or note a GFCI receptacle.)'),
      ],
    },
  ],
};

// ---------------------------------------------------------------- 2.18 the whole-house job
const panel = (rating) => ({ id: 'P', kind: 'panel', x: 20, y: 40, rating, label: `panel · ${rating} A breaker` });
const fixed = (cable) => [{ a: 'P.L', b: `${cable}.A.blk`, fixed: true }, { a: 'P.N', b: `${cable}.A.wht`, fixed: true }, { a: 'P.G', b: `${cable}.A.gnd`, fixed: true }];
const NM = (id, gauge, len, A, B) => ({ id, kind: 'cable', gauge, len, cond: ['blk', 'wht', 'gnd'], label: `${gauge}/2 NM · ${len} ft`, A, B });

function bedroomJob() {
  return {
    board: {
      omega: W60, w: 1000, h: 430,
      parts: [
        panel(15),
        NM('C1', '14', 30, { x: 180, y: 80, dy: 50 }, { x: 290, y: 95, dy: 28 }),
        { id: 'S', kind: 'sw1p', x: 330, y: 170, closed: false, label: 'switch' },
        NM('C2', '14', 12, { x: 290, y: 310, dy: 28 }, { x: 520, y: 95, dy: 28 }),
        { id: 'LH', kind: 'lampholder', x: 540, y: 250, w: 60, vr: 120, label: 'ceiling light' },
        NM('C3', '14', 10, { x: 420, y: 95, dy: 28 }, { x: 770, y: 95, dy: 28 }),
        { id: 'R1', kind: 'recep', x: 800, y: 190, load: 60, label: 'receptacle' },
      ],
      links: fixed('C1'),
    },
    decor: [{ x: 260, y: 40, w: 210, h: 370, label: 'switch box' }, { x: 490, y: 40, w: 220, h: 370, label: 'ceiling box' }, { x: 740, y: 40, w: 230, h: 370, label: 'receptacle box' }],
    grade: { panel: 'P', switches: ['S'], lamps: [{ id: 'LH', on: (s) => s.S }, { id: 'R1', recep: true }], grounds: ['S.G', 'LH.G', 'R1.G'], cables: ['C1', 'C2', 'C3'], neutralAt: { label: 'switch box', terms: ['C1.B.wht', 'C2.A.wht', 'C3.A.wht'] } },
  };
}
function kitchenJob() {
  return {
    board: {
      omega: W60, w: 780, h: 430,
      parts: [
        panel(20),
        NM('C1', '12', 35, { x: 180, y: 80, dy: 50 }, { x: 290, y: 95, dy: 28 }),
        { id: 'GF', kind: 'gfci', x: 320, y: 190, tripped: false, label: 'GFCI receptacle' },
        NM('C2', '12', 8, { x: 450, y: 95, dy: 28 }, { x: 560, y: 95, dy: 28 }),
        { id: 'R2', kind: 'recep', x: 600, y: 190, load: 1000, label: 'receptacle (kettle on)' },
      ],
      links: fixed('C1'),
    },
    decor: [{ x: 260, y: 40, w: 240, h: 370, label: 'counter box 1' }, { x: 530, y: 40, w: 220, h: 370, label: 'counter box 2' }],
    grade: { panel: 'P', switches: [], lamps: [{ id: 'GF', gfci: true }, { id: 'R2', recep: true }], grounds: ['GF.G', 'R2.G'], cables: ['C1', 'C2'] },
  };
}
const jobStep = (title, body, job, extra = []) => ({
  title, body, view: 'box', board: job.board, grade: job.grade, decor: job.decor,
  toggles: job.grade.switches, meter: ['VAC', 'OHM', 'NCV'], tools: ['wire', 'tape'],
  tasks: [...extra, { type: 'grade', text: 'Wire it, then press Test it.', explain: 'Passed: it works in every position, polarity and grounding are right, and a fault clears at once.' }],
});
function inspectBoard() {
  const parts = [ac('SRC', 30, 100, 120, 0.05, 'panel, 120 V'), { id: 'CB', kind: 'breaker', x: 60, y: 40, rating: 20, on: true, label: '20 A breaker' }, jn('HB', 180, 40, 'hot'), jn('NB', 180, 300, 'neutral bar'), jn('GB', 180, 340, 'ground bar')];
  const links = [W('SRC.L', 'CB.line'), W('CB.load', 'HB.a'), W('SRC.N', 'NB.a'), W('NB.a', 'GB.a')];
  [260, 480, 700].forEach((x, i) => {
    const s = i + 1, rx = x - 70;
    parts.push({ id: 'R' + s, kind: 'recep', x, y: 60, label: `R${s}` });
    parts.push({ id: 'H' + s, kind: 'run', x: rx, y: 220, gauge: '14', len: 20, intact: true, label: '14 AWG' }, { id: 'N' + s, kind: 'run', x: rx, y: 260, gauge: '14', len: 20, intact: true, label: '14 AWG' }, { id: 'G' + s, kind: 'run', x: rx, y: 300, gauge: '14', len: 20, intact: true, label: 'bare' });
    links.push(W('HB.a', `H${s}.a`), W('NB.a', `N${s}.a`), W('GB.a', `G${s}.a`));
    links.push(W(`H${s}.b`, s === 1 ? 'R1.N1' : `R${s}.H1`), W(`N${s}.b`, s === 1 ? 'R1.H1' : `R${s}.N1`));
    if (s !== 2) links.push(W(`G${s}.b`, `R${s}.G`));
  });
  return { omega: W60, w: 820, h: 380, parts, links };
}

const L218 = {
  id: '2.18', title: 'The whole-house job', hours: { class: 0, ojt: 16 },
  code: ['210.8(A)', '210.11(C)', '240.4(D)', '404.2(C)', '200.11', '250.4(A)(5)'],
  steps: [
    jobStep('Rough-in and trim: a bedroom', `<p>Your first job on your own: a bedroom on a 15 A circuit. Power comes from the panel to the switch box. From there one cable goes up to the ceiling light, which the switch controls, and another goes across to a receptacle that’s always live.</p>
<p>In the switch box, the incoming hot feeds both the switch and the receptacle, so you’ll need a <b>pigtail</b> (landing a second wire on a taken screw makes one automatically). All the neutrals and all the grounds in a box get spliced together.</p>`, bedroomJob()),
    jobStep('A kitchen counter circuit with a GFCI', `<p>A 20 A small-appliance circuit in 12/2. The first box gets a <b>GFCI receptacle</b>; the second receptacle is fed from the GFCI’s <b>LOAD</b> terminals, so one GFCI protects both (in 2023 every kitchen receptacle needs GFCI protection, 210.8(A)(6)).</p>
<p><b>LINE</b> is the incoming power (top screws, LH and LN). <b>LOAD</b> is the protected output (H and N). Land the downstream receptacle’s hot <i>and</i> neutral on LOAD: a neutral landed anywhere else makes the GFCI see unequal currents and trip.</p>`, kitchenJob(), [
      C('Why 12/2 for this circuit?', ['It’s cheaper', 'Small-appliance circuits are 20 A, and 20 A needs 12 AWG copper', 'GFCIs need 12 AWG'], 1, '210.11(C)(1) calls for 20 A small-appliance circuits, and 240.4(D) limits 14 AWG to 15 A.'),
    ]),
    {
      title: 'The inspection',
      body: `<p>Before you call for the final inspection, check another crew’s work: three receptacles on a 20 A circuit, each fed from the panel. Use the meter. On a correct receptacle, brass (H) to silver (N) is 120 V, brass to ground is 120 V, and silver to ground is about 0 V.</p>`,
      board: inspectBoard(), meter: ['VAC', 'OHM'], toggles: ['CB'],
      tasks: [
        C('What’s wrong at R1?', ['Nothing', 'Reversed polarity: the hot is on the silver screw', 'An open ground', 'An open neutral'], 1, 'Its brass screw read 0 V to ground and its silver 120 V. Everything plugged in still works, which is why it gets missed; a plug-in tester or a meter catches it (200.11).', { 0: 'Measure brass to ground and silver to ground.', 2: 'Brass to ground does read 0 V, but silver to ground reads 120 V: that’s a reversal, not a missing ground.', 3: 'Brass to silver reads 120 V, so the neutral path is complete.' }),
        C('What’s wrong at R2?', ['Nothing', 'Reversed polarity', 'The ground isn’t connected', 'An open neutral'], 2, 'Brass to silver 120 V, but brass to ground about 0 V: the grounding screw goes nowhere. A fault to anything plugged in would leave its case live (250.4(A)(5)).', { 0: 'Measure brass to the green screw.', 1: 'Brass to ground is low but silver to ground is low too: it isn’t reversed.', 3: 'Brass to silver reads 120 V: the neutral is fine.' }),
        C('And R3?', ['Nothing: it reads right', 'Reversed polarity', 'Open ground'], 0, 'R3 is correct: 120, 120 and 0.'),
        C('One more problem, on the labels. What is it?', ['14 AWG conductors on a 20 A breaker', 'The neutral bar is bonded', 'Nothing'], 0, '14 AWG copper is limited to 15 A (240.4(D)). Either change the breaker to 15 A (if the circuit isn’t required to be 20 A) or pull 12 AWG.'),
      ],
    },
  ],
};

export const TIER2C_A = [L213, L214, L215, L216];
export const TIER2C_B = [L218];
