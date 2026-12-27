// exam2.js: the Journeyman exam. Generated from a seed like the Apprentice exam: sizing, voltage drop, boxes and
// load calculation, and code questions drawn from a pool. One try each, worked answers, pass at 70%.
import { rng } from '../engine/rng.js';

const r3 = (x) => +x.toPrecision(3);
const n = (x) => r3(x).toLocaleString('en-US', { maximumFractionDigits: 6 });
const Q = (text, unit, answer, explain, tol = 0.02) => ({ type: 'predict', text, unit, answer, tol, explain });
const CH = (text, options, correct, explain) => ({ type: 'choice', text, options, correct, explain });

// Code questions: each is [question, options, correct, explanation]. Four are drawn per attempt.
const POOL = [
  ['How many 20 A small-appliance circuits must a kitchen have, at least?', ['One', 'Two', 'Three'], 1, 'Two (210.11(C)(1)).'],
  ['Which of these locations needs GFCI protection for 125 V, 15 and 20 A receptacles in a dwelling?', ['Bedrooms', 'Bathrooms', 'Hallways'], 1, 'Bathrooms, along with kitchens, garages, outdoors, basements, laundry areas and more (210.8(A)). Bedrooms need AFCI protection (210.12(B)).'],
  ['Where are the neutral and equipment ground bonded together?', ['At every panel', 'Once, at the service', 'At every receptacle'], 1, 'Once, at the service, by the main bonding jumper. Downstream they stay separate.'],
  ['Along a bedroom wall, no point on the floor line may be more than how far from a receptacle?', ['4 ft', '6 ft', '12 ft'], 1, '6 ft (210.52(A)(1)).'],
  ['Along a kitchen counter, no point may be more than how far from a receptacle?', ['12 in', '24 in', '6 ft'], 1, '24 in (210.52(C)(1)).'],
  ['What generally must be available in a lighting switch box in new work?', ['A grounded (neutral) conductor', 'A second ground', 'A 20 A circuit'], 0, 'A neutral, for smart switches and sensors (404.2(C)), with exceptions.'],
  ['A switch must open which conductor?', ['The neutral', 'The ungrounded (hot) conductor', 'Either'], 1, 'The hot (404.2(B)). Switching the neutral leaves the fixture live when it’s off.'],
  ['What does a GFCI compare?', ['Voltage to ground', 'Current on the hot and on the neutral', 'Current to the breaker rating'], 1, 'Hot current against neutral current. A difference of about 5 mA means current is leaking another way, maybe through a person.'],
  ['What clears a hot-to-case fault on a metal appliance?', ['The ground rod', 'The equipment grounding conductor carrying enough current to trip the breaker', 'The neutral'], 1, 'The EGC is the low-impedance path back to the source. The earth is far too high a resistance to trip a breaker (250.4(A)(5)).'],
  ['A hallway is 12 ft long. Does it need a receptacle?', ['No', 'Yes, hallways 10 ft or longer do', 'Only with a light'], 1, '210.52(H).'],
  ['The multiwire branch circuit’s two hots share a neutral. What must the breakers be?', ['Any two single-pole breakers', 'A two-pole breaker or handle-tied singles on opposite legs', 'GFCI breakers'], 1, '210.4(B): they must disconnect together, and on opposite legs the neutral carries only the difference.'],
  ['The 3% and 5% voltage-drop figures in the NEC are…', ['Mandatory limits', 'An informational note: guidance, not a rule', 'Only for services'], 1, 'They’re in an informational note under 210.19. Some jurisdictions and energy codes make them mandatory.'],
];

export const EXAM2 = {
  id: '2.17', title: 'Journeyman exam', exam: true, examLabel: 'Tier 2 exam', pass: 0.7, hours: { class: 3, ojt: 0 },
  promote: 'That’s a pass. You’re a <b>journeyman electrician</b> (in the game): the whole-house job is next, and Tier 3 opens up commercial and industrial work.',
  make(seed) {
    const R = rng(seed);
    const steps = [];
    const step = (title, body, tasks) => steps.push({ title, body, board: { parts: [], links: [] }, tasks, exam: true });
    {
      const cont = R.pick([16, 24, 28, 32, 40]);
      const [g, amp] = R.pick([['14', 15], ['12', 20], ['10', 30]]);
      const w = R.pick([3000, 3600, 4500, 5000, 5500]);
      step('Exam part 1 of 4: sizing', `<p>Fourteen questions in four parts, with new numbers every attempt. One try each; worked answers follow. Pass mark 70%.</p><p>Continuous loads are sized at 125%. Small conductors: 14 AWG 15 A, 12 AWG 20 A, 10 AWG 30 A.</p>`, [
        Q(`A continuous load draws ${cont} A. What’s the minimum breaker rating before rounding up to a standard size?`, 'A', cont * 1.25, `${cont} × 1.25 = <b>${n(cont * 1.25)} A</b>.`),
        Q(`What’s the largest breaker allowed on ${g} AWG copper?`, 'A', amp, `The small-conductor rule (240.4(D)): <b>${amp} A</b>.`),
        Q(`A ${n(w)} W water heater at 240 V: what current?`, 'A', w / 240, `I = P ÷ V = ${n(w)} ÷ 240 = <b>${n(w / 240)} A</b>.`),
      ]);
    }
    {
      const ft = R.pick([60, 80, 100, 125, 150]), i = R.pick([10, 12, 15, 16]);
      const vd = (2 * ft * 1.93 * i) / 1000;
      const a = R.pick([8, 10, 12, 15]), b = R.pick([3, 4, 6, 7]);
      step('Exam part 2 of 4: voltage drop and neutrals', `<p>12 AWG copper is 1.93 Ω per 1,000 ft (Chapter 9 Table 8). Voltage drop counts the conductor out and back.</p>`, [
        Q(`${i} A flows to a load ${ft} ft away on 12 AWG copper. How many volts are lost in the wire?`, 'V', vd, `Round trip ${2 * ft} ft: ${2 * ft} × 1.93 ÷ 1,000 = ${n((2 * ft * 1.93) / 1000)} Ω. × ${i} A = <b>${n(vd)} V</b>.`),
        Q(`That drop on a 120 V circuit is what percentage?`, '%', (vd / 120) * 100, `${n(vd)} ÷ 120 × 100 = <b>${n((vd / 120) * 100)}%</b>.`),
        Q(`A multiwire circuit carries ${a} A on one hot and ${b} A on the other (opposite legs). What’s on the shared neutral?`, 'A', a - b, `The legs are 180° apart, so the neutral carries the difference: ${a} − ${b} = <b>${a - b} A</b>.`),
      ]);
    }
    {
      const c = R.int(4, 9), dev = R.next() < 0.6, g12 = R.next() < 0.5;
      const per = g12 ? 2.25 : 2, units = c + (dev ? 2 : 0) + 1;
      const ft2 = R.pick([1500, 1800, 2000, 2400, 2800]);
      const sub = ft2 * 3 + 4500, dem = 3000 + (sub - 3000) * 0.35;
      const total = R.pick([24000, 28000, 32000, 36000]);
      step('Exam part 3 of 4: boxes and load calculation', `<p>Box fill: each insulated conductor counts one, a device two, and all the grounds one together. 14 AWG is 2.00 in³ per count and 12 AWG 2.25 in³. Load calculation: 3 VA per ft², 1,500 VA per small-appliance circuit (two) and 1,500 VA for laundry, then the first 3,000 VA at 100% and the rest at 35%.</p>`, [
        Q(`A box has ${c} insulated ${g12 ? '12' : '14'} AWG conductors${dev ? ', a receptacle' : ''} and the grounds. How much volume does it need?`, 'in³', units * per, `${c}${dev ? ' + 2 (device)' : ''} + 1 (grounds) = ${units} counts × ${per} in³ = <b>${n(units * per)} in³</b>.`),
        Q(`A ${n(ft2)} ft² house: general lighting, two small-appliance circuits and laundry. What’s the demand load after Table 220.45?`, 'VA', dem, `${n(ft2)} × 3 = ${n(ft2 * 3)}, plus 4,500 = ${n(sub)} VA. 3,000 + (${n(sub)} − 3,000) × 0.35 = <b>${n(dem)} VA</b>.`, 0.01),
        Q(`A house’s calculated load is ${n(total)} VA. What service current is that at 240 V?`, 'A', total / 240, `${n(total)} ÷ 240 = <b>${n(total / 240)} A</b>. Then the next standard size up.`),
      ]);
    }
    {
      const idx = [...POOL.keys()];
      for (let i = idx.length - 1; i > 0; i--) { const j = R.int(0, i); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      step('Exam part 4 of 4: the code', '<p>Rules you’ve met in Tier 2.</p>', idx.slice(0, 5).map((k) => CH(...POOL[k])));
    }
    return steps;
  },
};
