// exam3.js: the Master exam. Generated from a seed like the others: three-phase and transformers, motors, conduit
// and fault current, and code questions drawn from a pool. One try each, worked answers, pass at 70%.
import { rng } from '../engine/rng.js';
import { EMT, THHN } from './tier3b.js';

const r3 = (x) => +x.toPrecision(3);
const n = (x) => r3(x).toLocaleString('en-US', { maximumFractionDigits: 6 });
const Q = (text, unit, answer, explain, tol = 0.02) => ({ type: 'predict', text, unit, answer, tol, explain });
const CH = (text, options, correct, explain) => ({ type: 'choice', text, options, correct, explain });
const S3 = Math.sqrt(3);

const POOL = [
  ['A balanced three-phase wye load. What does the neutral carry?', ['The sum of the phase currents', 'Nearly nothing', 'Three times a phase current'], 1, 'Three equal currents 120° apart cancel. The neutral carries the imbalance (and, with electronic loads, harmonics).'],
  ['Motor branch-circuit conductors are sized from…', ['The nameplate current', 'The NEC table full-load current, at 125%', 'The breaker rating'], 1, '430.6(A) and 430.22: table current for conductors and short-circuit protection; nameplate for overloads.'],
  ['A three-phase motor hums and won’t start. Most likely?', ['A bad bearing', 'It’s lost one line: single-phasing', 'Low frequency'], 1, 'Check all three line voltages at the starter: a blown fuse or a burned contact.'],
  ['How do you reverse a three-phase motor?', ['Swap all three leads in rotation', 'Swap any two leads', 'Reverse the neutral'], 1, 'Swapping two reverses the phase sequence.'],
  ['A building transformer’s secondary is a separately derived system. What must connect its X0 to the equipment grounds?', ['Nothing', 'A system bonding jumper (250.30(A))', 'The primary neutral'], 1, 'Without it, a ground fault on the secondary has no path back to its source and trips nothing.'],
  ['Between pull points, conduit bends may total at most…', ['180°', '270°', '360°'], 2, 'The equivalent of four quarter bends (358.26 for EMT, and the same in the other raceway articles).'],
  ['Three or more conductors in a conduit may fill at most what share of its area?', ['31%', '40%', '53%'], 1, 'Chapter 9 Table 1: 40% for over two conductors.'],
  ['Emergency systems (Article 700) must have power within…', ['10 seconds', '60 seconds', '5 minutes'], 0, '700.12. Legally required standby (701) allows 60 seconds.'],
  ['What must every breaker’s interrupting rating be at least?', ['Its trip rating', 'The fault current available where it’s installed', '10,000 A'], 1, '110.9.'],
  ['Selective coordination means…', ['Every breaker is the same brand', 'Only the device closest to a fault opens', 'Breakers trip together'], 1, 'Required for emergency systems (700.32) so one fault doesn’t black out everything.'],
  ['The arc flash boundary is the distance at which incident energy falls to…', ['0 cal/cm²', '1.2 cal/cm²', '8 cal/cm²'], 1, 'About the onset of a second-degree burn on bare skin.'],
  ['The best way to protect yourself from arc flash is…', ['Arc-rated clothing', 'An electrically safe work condition: de-energize, lock out, test', 'Working quickly'], 1, 'NFPA 70E puts eliminating the hazard first. PPE is the last line of defense.'],
  ['Office lighting that stays on for three hours or more is sized at…', ['100%', '125%', '150%'], 1, 'It’s a continuous load.'],
  ['A feeder tap of 10 ft or less needs conductors rated at least…', ['The feeder breaker', 'The rating of the device it supplies (and a tenth of the feeder breaker for field taps leaving the enclosure)', 'Any size'], 1, '240.21(B)(1).'],
];

export const EXAM3 = {
  id: '3.11', title: 'Master exam', exam: true, examLabel: 'Tier 3 exam', pass: 0.7, hours: { class: 4, ojt: 0 },
  promote: 'That’s a pass. You’re a <b>master electrician</b> (in the game). The tenant fit-out job is your last one, and the challenges are there whenever you want practice.',
  make(seed) {
    const R = rng(seed);
    const steps = [];
    const step = (title, body, tasks) => steps.push({ title, body, board: { parts: [], links: [] }, tasks, exam: true });
    {
      const kw = R.pick([15, 24, 30, 45, 60]), v = R.pick([208, 480]), pf = R.pick([0.8, 0.85, 0.9, 1]);
      const vph = R.pick([120, 277]);
      const kva = R.pick([30, 45, 75, 112.5, 150]);
      step('Exam part 1 of 4: three-phase and transformers', `<p>Fourteen questions in four parts, with new numbers every attempt. One try each; worked answers follow. Pass mark 70%.</p><p>Three-phase: P = √3 × V<sub>L</sub> × I × PF, and V<sub>L</sub> = √3 × V<sub>phase</sub>. Transformer current: I = kVA × 1,000 ÷ (√3 × V).</p>`, [
        Q(`A ${kw} kW three-phase load at ${v} V, power factor ${pf}. Line current?`, 'A', (kw * 1000) / (S3 * v * pf), `${n(kw * 1000)} ÷ (1.732 × ${v} × ${pf}) = <b>${n((kw * 1000) / (S3 * v * pf))} A</b>.`),
        Q(`A wye system is ${vph} V phase to neutral. Line to line?`, 'V', vph * S3, `${vph} × 1.732 = <b>${n(vph * S3)} V</b>.`),
        Q(`A ${n(kva)} kVA transformer, 208 V secondary: full-load secondary current?`, 'A', (kva * 1000) / (S3 * 208), `${n(kva * 1000)} ÷ (1.732 × 208) = <b>${n((kva * 1000) / (S3 * 208))} A</b>.`),
      ]);
    }
    {
      const [hp, flc] = R.pick([[5, 7.6], [7.5, 11], [10, 14], [15, 21], [20, 27]]);
      const np = r3(flc * R.pick([0.9, 0.92, 0.95]));
      step('Exam part 2 of 4: motors', `<p>A ${hp} hp, 460 V three-phase motor. The NEC table full-load current is ${flc} A; the nameplate says ${np} A. Conductors at 125% of table current; inverse-time breaker up to 250% of table current; overloads at 125% of nameplate.</p>`, [
        Q('Minimum conductor ampacity?', 'A', flc * 1.25, `${flc} × 1.25 = <b>${n(flc * 1.25)} A</b> (table current).`),
        Q('Largest inverse-time breaker before rounding up to a standard size?', 'A', flc * 2.5, `${flc} × 2.5 = <b>${n(flc * 2.5)} A</b>.`),
        Q('Overload setting?', 'A', np * 1.25, `${np} × 1.25 = <b>${n(np * 1.25)} A</b> (nameplate current).`),
      ]);
    }
    {
      const k12 = R.int(3, 9), k10 = R.int(0, 3);
      const area = k12 * THHN['12'] + k10 * THHN['10'];
      const off = R.pick([4, 5, 6, 8]), ang = R.pick([30, 45]), mult = ang === 30 ? 2 : 1.4;
      const kva = R.pick([500, 750, 1000, 1500]), z = R.pick([5, 5.5, 5.75]);
      const fla = (kva * 1000) / (S3 * 480);
      step('Exam part 3 of 4: conduit and fault current', `<p>THHN areas: 12 AWG 0.0133 in², 10 AWG 0.0211 in². EMT 40% areas: 1/2 in ${EMT['1/2'].fill}, 3/4 in ${EMT['3/4'].fill}, 1 in ${EMT['1'].fill} in². Offset multipliers: 30° × 2, 45° × 1.4. Fault current ≈ full-load current ÷ (%Z ÷ 100).</p>`, [
        Q(`Total area of ${k12} × 12 AWG${k10 ? ` and ${k10} × 10 AWG` : ''} THHN?`, 'in²', area, `${k12} × 0.0133${k10 ? ` + ${k10} × 0.0211` : ''} = <b>${n(area)} in²</b>. That needs ${area <= EMT['1/2'].fill ? '1/2' : area <= EMT['3/4'].fill ? '3/4' : '1'} in EMT.`),
        Q(`A ${off} in offset with ${ang}° bends: distance between marks?`, 'in', off * mult, `${off} × ${mult} = <b>${n(off * mult)} in</b>.`),
        Q(`A ${n(kva)} kVA, 480 V, ${z}% Z transformer: available fault current at its terminals?`, 'A', fla / (z / 100), `${n(kva * 1000)} ÷ (1.732 × 480) = ${n(fla)} A, ÷ ${z / 100} = <b>${n(fla / (z / 100))} A</b>.`, 0.03),
      ]);
    }
    {
      const idx = [...POOL.keys()];
      for (let i = idx.length - 1; i > 0; i--) { const j = R.int(0, i); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      step('Exam part 4 of 4: the code and safety', '<p>Rules you’ve met in Tier 3.</p>', idx.slice(0, 5).map((k) => CH(...POOL[k])));
    }
    return steps;
  },
};
