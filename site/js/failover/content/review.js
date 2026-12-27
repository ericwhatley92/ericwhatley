// review.js (content): the review deck's cards, each tied to the lesson that teaches it. A number card has
// make(R) and gets new numbers every time it comes back; a choice card is fixed. Answers are checked within 2%.
const r3 = (x) => +x.toPrecision(3);
const n = (x) => r3(x).toLocaleString('en-US', { maximumFractionDigits: 6 });
const E12 = [100, 120, 150, 180, 220, 270, 330, 390, 470, 560, 680, 820];
const num = (q, unit, answer, explain, tol) => ({ q, unit, answer, explain, tol });
const pick = (id, lesson, q, options, correct, explain) => ({ id, lesson, q, options, correct, explain });

export const CARDS = [
  // 1.1
  { id: 'milli', lesson: '1.1', make: (R) => { const ma = R.pick([15, 40, 85, 120, 250, 450, 750]); return num(`How many amps is ${ma} mA?`, 'A', ma / 1000, `Milli means ÷ 1,000: ${ma} mA = ${n(ma / 1000)} A.`); } },
  pick('amp-def', '1.1', 'One amp is…', ['One coulomb of charge passing a point each second', 'One joule of energy for each coulomb', 'One watt for each second'], 0, 'A joule per coulomb is a volt. An amp is a rate of flow: a coulomb per second.'),
  // 1.2
  pick('amps-series', '1.2', 'To measure current with a multimeter, you connect it…', ['In series: open the circuit and let the current flow through the meter', 'Across the load, like a voltmeter', 'Across the source'], 0, 'In amps the meter is nearly a short. Across a source it would draw a fault current and blow its fuse.'),
  pick('ohms-dead', '1.2', 'Before you measure resistance, you…', ['Turn the power off: an ohmmeter sends its own small current through the part', 'Move the red lead to the 10 A jack', 'Nothing: it works on a live circuit'], 0, 'A live circuit adds its own voltage to the ohmmeter’s and the reading is wrong, or the meter is damaged.'),
  // 1.3
  { id: 'ohm-i', lesson: '1.3', make: (R) => { const v = R.pick([9, 12, 24, 48]), r = R.pick(E12); return num(`${v} V is across ${r} Ω. What current flows, in mA?`, 'mA', (v / r) * 1000, `I = V ÷ R = ${v} ÷ ${r} = ${n(v / r)} A = ${n((v / r) * 1000)} mA.`); } },
  { id: 'ohm-r', lesson: '1.3', make: (R) => { const i = R.pick([0.5, 1.25, 2, 4, 6, 10]); return num(`A 120 V appliance draws ${i} A. What is its resistance?`, 'Ω', 120 / i, `R = V ÷ I = 120 ÷ ${i} = ${n(120 / i)} Ω.`); } },
  // 1.4
  { id: 'p-vi', lesson: '1.4', make: (R) => { const i = R.pick([2.5, 4, 7.5, 9, 12.5, 15]); return num(`A 120 V load draws ${i} A. How many watts?`, 'W', 120 * i, `P = V × I = 120 × ${i} = ${n(120 * i)} W.`); } },
  { id: 'p-i2r', lesson: '1.4', make: (R) => { const i = R.pick([10, 12, 15, 16, 20]), r = R.pick([0.1, 0.15, 0.2, 0.3]); return num(`${i} A flows through a wire with ${r} Ω of resistance. How many watts does it turn into heat?`, 'W', i * i * r, `P = I²R = ${i}² × ${r} = ${n(i * i * r)} W.`); } },
  { id: 'kwh', lesson: '1.4', make: (R) => { const w = R.pick([60, 100, 750, 1500, 4500]), h = R.pick([2, 5, 8, 10]); return num(`A ${n(w)} W load runs for ${h} hours. How many kilowatt-hours?`, 'kWh', (w * h) / 1000, `Energy = power × time = ${n(w)} W × ${h} h = ${n(w * h)} Wh = ${n((w * h) / 1000)} kWh.`); } },
  // 1.5
  { id: 'series', lesson: '1.5', make: (R) => { const a = R.pick(E12), b = R.pick(E12), c = R.pick(E12); return num(`${a} Ω, ${b} Ω and ${c} Ω in series. Total resistance?`, 'Ω', a + b + c, `Series resistances add: ${a} + ${b} + ${c} = ${a + b + c} Ω.`); } },
  { id: 'parallel', lesson: '1.5', make: (R) => { const a = R.pick(E12), b = R.pick(E12); return num(`${a} Ω and ${b} Ω in parallel. Total resistance?`, 'Ω', (a * b) / (a + b), `Product over sum: (${a} × ${b}) ÷ (${a} + ${b}) = ${n((a * b) / (a + b))} Ω, less than the smaller one.`); } },
  // 1.6
  { id: 'kvl', lesson: '1.6', make: (R) => { const v = R.pick([24, 36, 48]), d1 = R.int(4, 10), d2 = R.int(3, 9); return num(`A ${v} V source drives three resistors in a loop. Two drop ${d1} V and ${d2} V. What’s across the third?`, 'V', v - d1 - d2, `Kirchhoff’s voltage law: the drops around a loop add up to the source. ${v} − ${d1} − ${d2} = ${v - d1 - d2} V.`); } },
  { id: 'kcl', lesson: '1.6', make: (R) => { const a = R.pick([2, 3, 4.5, 6]), b = R.pick([1.5, 2.5, 3]), c = R.pick([0.5, 1, 1.5]); return num(`${a} A and ${b} A flow into a junction. One wire carries ${c} A out. How much leaves on the other wire?`, 'A', a + b - c, `Kirchhoff’s current law: what flows in flows out. ${a} + ${b} − ${c} = ${n(a + b - c)} A.`); } },
  // 1.7
  { id: 'peak', lesson: '1.7', make: (R) => { const v = R.pick([120, 208, 240, 277, 480]); return num(`What’s the peak voltage of ${v} V RMS?`, 'V', v * Math.SQRT2, `Peak = RMS × √2 = ${v} × 1.414 = ${n(v * Math.SQRT2)} V.`); } },
  pick('period', '1.7', 'How long is one cycle at 60 Hz?', ['About 16.7 ms', 'About 60 ms', 'About 1.67 ms'], 0, 'Period = 1 ÷ frequency = 1 ÷ 60 = 0.0167 s.'),
  // 1.8
  { id: 'xl', lesson: '1.8', make: (R) => { const mh = R.pick([10, 25, 50, 100, 200]); const x = 2 * Math.PI * 60 * mh / 1000; return num(`What’s the reactance of a ${mh} mH inductor at 60 Hz?`, 'Ω', x, `X_L = 2πfL = 2π × 60 × ${mh / 1000} = ${n(x)} Ω.`); } },
  { id: 'zmag', lesson: '1.8', make: (R) => { const [a, b] = R.pick([[3, 4], [6, 8], [5, 12], [8, 15], [9, 12], [20, 21]]); const k = R.pick([1, 2, 10]); return num(`A load has ${a * k} Ω of resistance and ${b * k} Ω of reactance. What’s its impedance?`, 'Ω', Math.hypot(a, b) * k, `|Z| = √(R² + X²) = √(${a * k}² + ${b * k}²) = ${n(Math.hypot(a, b) * k)} Ω.`); } },
  // 1.9
  { id: 'xfmr-v', lesson: '1.9', make: (R) => { const vp = R.pick([480, 240, 120]), ratio = R.pick([2, 4, 10]); return num(`A transformer with a ${ratio}:1 turns ratio has ${vp} V on its primary. What’s on the secondary?`, 'V', vp / ratio, `Voltage goes with the turns: ${vp} ÷ ${ratio} = ${n(vp / ratio)} V.`); } },
  { id: 'xfmr-i', lesson: '1.9', make: (R) => { const is = R.pick([10, 20, 40, 50]); return num(`A 480 V to 120 V transformer supplies ${is} A on its secondary. What current flows in the primary (ignore losses)?`, 'A', is / 4, `Power in = power out, so current goes the other way to voltage: ${is} × 120 ÷ 480 = ${n(is / 4)} A.`); } },
  // 2.1
  { id: 'shock', lesson: '2.1', make: (R) => { const r = R.pick([500, 1000, 1500, 2000]); return num(`120 V across a body resistance of ${n(r)} Ω drives how much current, in mA?`, 'mA', 120000 / r, `I = 120 ÷ ${n(r)} = ${n(120 / r)} A = ${n(120000 / r)} mA. Tens of milliamps across the chest can stop a heart.`); } },
  pick('ldl', '2.1', 'After you lock out and tag a circuit, before you touch it you…', ['Test for absence of voltage, with a meter proven on a known live source before and after', 'Start work: the lock makes it safe', 'Flip the switch to see that the light stays off'], 0, 'Live-dead-live: a meter that has quietly failed reads 0 V on a live circuit too. Proving it before and after rules that out.'),
  // 2.2
  pick('service', '2.2', 'A house fed from a center-tapped transformer has…', ['120 V from either leg to neutral and 240 V leg to leg', '240 V from either leg to neutral', '120 V leg to leg'], 0, 'The two legs are 180° apart, so their voltages add leg to leg.'),
  { id: 'neutral-i', lesson: '2.2', make: (R) => { const a = R.pick([8, 10, 12, 15]), b = R.pick([3, 4, 5, 6]); return num(`On a 120/240 V panel, L1 carries ${a} A of 120 V load and L2 carries ${b} A. What flows on the neutral?`, 'A', a - b, `The legs are 180° apart, so the neutral carries the difference: ${a} − ${b} = ${a - b} A.`); } },
  // 2.3
  pick('bond-once', '2.3', 'Where are the neutral and the equipment ground joined?', ['Once, at the service, through the main bonding jumper', 'At every receptacle', 'Nowhere'], 0, 'Joined anywhere downstream, normal neutral current would flow on the grounds and on metal it shouldn’t.'),
  pick('egc', '2.3', 'What clears a hot-to-case fault on a metal appliance?', ['The equipment grounding conductor, a low-impedance path back to the source that lets enough current flow to trip the breaker', 'A ground rod at the appliance', 'The neutral'], 0, 'Earth is far too high a resistance to trip a breaker. The equipment ground is the fault current’s way home.'),
  // 2.4
  pick('open-n', '2.4', 'A dead receptacle reads 0 V hot to neutral. Hot to ground reads 120 V. What’s wrong?', ['The neutral is open', 'The hot is open', 'The breaker is off'], 0, 'The hot is there (it reads to ground), so the return path is what’s missing.'),
  // 2.5
  pick('switch-hot', '2.5', 'A switch goes in…', ['The hot (ungrounded) conductor', 'The neutral', 'Either: it makes no difference'], 0, 'Switch the neutral and the lamp is off but still live: whoever changes the bulb gets a shock.'),
  // 2.6
  pick('polarity', '2.6', 'The white neutral lands on a receptacle’s…', ['Silver screw (the wide slot)', 'Brass screw (the narrow slot)', 'Green screw'], 0, 'Reversed polarity leaves a lamp’s screw shell live.'),
  // 2.7
  pick('common', '2.7', 'On a three-way switch, the dark screw is…', ['The common: the feed at one switch, the switch leg to the light at the other', 'A traveler', 'The ground'], 0, 'The two brass screws are the travelers, which run between the two switches.'),
  // 2.8
  pick('gfci', '2.8', 'A GFCI trips when…', ['The current out on the hot and back on the neutral differ by a few milliamps', 'The current goes over 20 A', 'The voltage goes over 125 V'], 0, 'A difference means current is going home some other way: maybe through a person.'),
  // 2.9
  { id: 'cont', lesson: '2.9', make: (R) => { const a = R.pick([12, 16, 24, 32, 40]); return num(`A continuous load draws ${a} A. What’s the minimum breaker rating (before rounding up to a standard size)?`, 'A', a * 1.25, `Continuous loads (3 hours or more) are sized at 125%: ${a} × 1.25 = ${n(a * 1.25)} A.`); } },
  { id: 'small', lesson: '2.9', make: (R) => { const [g, a] = R.pick([['14', 15], ['12', 20], ['10', 30]]); return num(`What’s the largest breaker allowed on ${g} AWG copper (the small-conductor rule)?`, 'A', a, `14 AWG: 15 A, 12 AWG: 20 A, 10 AWG: 30 A (NEC 240.4(D)).`); } },
  // 2.10
  { id: 'vdrop', lesson: '2.10', make: (R) => { const ft = R.pick([50, 75, 100, 150]), i = R.pick([10, 12, 15, 16]); const vd = (2 * ft * 1.93 * i) / 1000; return num(`${i} A flows to a load ${ft} ft away on 12 AWG copper (1.93 Ω per 1,000 ft). How many volts are lost in the wire, both ways?`, 'V', vd, `Out and back is ${2 * ft} ft: ${2 * ft} × 1.93 ÷ 1,000 = ${n((2 * ft * 1.93) / 1000)} Ω. Times ${i} A = ${n(vd)} V.`, 0.03); } },
  // 2.11
  { id: 'boxfill', lesson: '2.11', make: (R) => { const c = R.int(4, 8), dev = R.next() < 0.5; const units = c + (dev ? 2 : 0) + 1; return num(`A box has ${c} insulated 12 AWG conductors${dev ? ', a switch' : ''} and two bare grounds. How much volume does it need? (12 AWG counts 2.25 in³.)`, 'in³', units * 2.25, `${c} conductors${dev ? ' + 2 for the device' : ''} + 1 for all the grounds (up to four) = ${units} × 2.25 = ${n(units * 2.25)} in³.`); } },
  // 2.12
  pick('open-v', '2.12', 'The load is switched on but dead. Across the part that has failed open you read…', ['The full supply voltage', 'Close to 0 V', 'Half the supply voltage'], 0, 'No current flows, so nothing else drops any voltage: all of it appears across the open.'),
  pick('loose', '2.12', 'Under load, across a loose splice you read…', ['A few volts, and that splice is making heat', 'Exactly 0 V', 'The full supply voltage'], 0, 'A good splice drops hundredths of a volt. Volts across one means watts of heat in the box.'),
  // 2.13
  pick('ghost', '2.13', 'A dead conductor in a cable with a live one reads 40 V on a high-impedance meter and almost nothing on LoZ. That’s…', ['Ghost voltage, coupled through the cable’s capacitance', 'A real backfeed', 'A bad meter'], 0, 'A tiny capacitive coupling can lift a floating wire to tens of volts at 10 MΩ; 3 kΩ of LoZ loads it to nearly zero. A real source holds up.'),
  // 2.14
  pick('sa-circuits', '2.14', 'At least how many 20 A small-appliance circuits does a dwelling kitchen need?', ['One', 'Two', 'Three'], 1, 'Two (210.11(C)(1)).'),
  pick('wall-6ft', '2.14', 'Along a dwelling wall, no point on the floor line may be more than how far from a receptacle?', ['4 ft', '6 ft', '12 ft'], 1, '6 ft (210.52(A)(1)), so a lamp cord reaches without an extension cord.'),
  // 2.15
  { id: 'demand', lesson: '2.15', make: (R) => { const ft2 = R.pick([1400, 1800, 2200, 2600]); const sub = ft2 * 3 + 4500, dem = 3000 + (sub - 3000) * 0.35; return num(`${n(ft2)} ft² at 3 VA/ft², plus 4,500 VA of small-appliance and laundry circuits. Demand load (first 3,000 VA at 100%, the rest to 120,000 at 35%)?`, 'VA', dem, `${n(sub)} VA total. 3,000 + (${n(sub)} − 3,000) × 0.35 = ${n(dem)} VA (Table 220.45).`); } },
  // 2.16
  pick('plan-s3', '2.16', 'On an electrical plan, “S₃” is…', ['A three-way switch', 'Three switches', 'A 30 A switch'], 0, 'S is a switch; the subscript is the type: S₃ three-way, S₄ four-way.'),
  // 2.18
  pick('gfci-load', '2.18', 'A GFCI receptacle protects the receptacles after it when they’re fed from its…', ['LINE terminals', 'LOAD terminals', 'Ground screw'], 1, 'LOAD. Fed from LINE they still work, unprotected.'),
  // 3.1
  { id: 'sqrt3', lesson: '3.1', make: (R) => { const v = R.pick([120, 277, 347]); return num(`A wye system is ${v} V line to neutral. Line to line?`, 'V', v * Math.sqrt(3), `× √3: ${v} × 1.732 = ${n(v * Math.sqrt(3))} V.`); } },
  pick('wye-neutral', '3.1', 'A perfectly balanced three-phase wye load of heaters puts how much current on the neutral?', ['The sum of the phases', 'About zero', 'One phase’s worth'], 1, 'Three equal currents 120° apart cancel.'),
  // 3.2
  { id: 'p3', lesson: '3.2', make: (R) => { const kw = R.pick([10, 18, 30, 45]), v = R.pick([208, 480]); return num(`A ${kw} kW three-phase heater (PF 1) at ${v} V. Line current?`, 'A', (kw * 1000) / (Math.sqrt(3) * v), `I = P ÷ (√3 × V) = ${n(kw * 1000)} ÷ (1.732 × ${v}) = ${n((kw * 1000) / (Math.sqrt(3) * v))} A.`); } },
  // 3.3
  { id: 'feeder', lesson: '3.3', make: (R) => { const c = R.pick([40, 80, 120, 160]), nc = R.pick([20, 30, 50, 60]); return num(`A feeder serves ${c} A continuous and ${nc} A noncontinuous. Minimum ampacity?`, 'A', c * 1.25 + nc, `${c} × 1.25 + ${nc} = ${n(c * 1.25 + nc)} A (215.2(A)(1)).`); } },
  // 3.4
  { id: 'xfla', lesson: '3.4', make: (R) => { const kva = R.pick([30, 45, 75, 112.5]), v = R.pick([208, 480]); return num(`A ${kva} kVA three-phase transformer at ${v} V. Full-load current?`, 'A', (kva * 1000) / (Math.sqrt(3) * v), `${n(kva * 1000)} ÷ (1.732 × ${v}) = ${n((kva * 1000) / (Math.sqrt(3) * v))} A.`); } },
  pick('sbj', '3.4', 'Without its system bonding jumper, a ground fault on a building transformer’s secondary…', ['Trips the breaker faster', 'Has no path back to X0, so nothing trips and metal stays live', 'Trips the primary breaker'], 1, '250.30(A).'),
  // 3.5
  { id: 'motor125', lesson: '3.5', make: (R) => { const flc = R.pick([7.6, 11, 14, 21, 27]); return num(`A motor’s table full-load current is ${flc} A. Minimum conductor ampacity?`, 'A', flc * 1.25, `${flc} × 1.25 = ${n(flc * 1.25)} A (430.22).`); } },
  pick('reverse', '3.5', 'To reverse a three-phase motor you…', ['Swap any two leads', 'Swap all three in rotation', 'Reverse the neutral'], 0, 'Two swapped reverses the phase sequence.'),
  // 3.6
  { id: 'offset', lesson: '3.6', make: (R) => { const o = R.pick([3, 4, 5, 6, 8]), [a, m] = R.pick([[30, 2], [45, 1.4], [22.5, 2.6]]); return num(`A ${o} in offset with ${a}° bends. Distance between marks?`, 'in', o * m, `${o} × ${m} = ${n(o * m)} in.`); } },
  pick('fill40', '3.6', 'Three or more conductors may fill what share of a conduit’s area?', ['31%', '40%', '53%'], 1, 'Chapter 9 Table 1.'),
  // 3.7
  pick('cont125', '3.7', 'Office lighting on for hours at a time is sized at…', ['100%', '125%', '80%'], 1, 'A continuous load: 125%.'),
  // 3.8
  pick('em10', '3.8', 'Emergency systems must have power within…', ['10 seconds', '60 seconds', '5 minutes'], 0, '700.12. Legally required standby: 60 s.'),
  // 3.9
  { id: 'isc', lesson: '3.9', make: (R) => { const kva = R.pick([75, 150, 300, 500]), z = R.pick([4, 5, 5.75]); const fla = (kva * 1000) / (Math.sqrt(3) * 208); return num(`A ${kva} kVA, 208 V transformer at ${z}% Z. About how much fault current at its terminals?`, 'A', fla / (z / 100), `${n(fla)} A full load ÷ ${z / 100} = ${n(fla / (z / 100))} A.`); } },
  // 3.10
  pick('afb', '3.10', 'The arc flash boundary is where the incident energy falls to…', ['1.2 cal/cm²', '40 cal/cm²', 'Zero'], 0, 'About the onset of a second-degree burn.'),
  // 3.12
  pick('workspace', '3.12', 'Working space depth in front of a 208Y/120 V panel?', ['2 ft', '3 ft', '4 ft'], 1, '110.26(A)(1): 3 ft for 0–150 V to ground.'),
];
