// exam1.js: the Apprentice exam. Every attempt is generated from a seed, so the numbers are new each time and
// passing means you can do the work, not that you remember the answers. One try per question; each answer
// comes back with a worked solution. Pass mark 70%.
import { rng } from '../engine/rng.js';

const E12 = [100, 120, 150, 180, 220, 270, 330, 390, 470, 560, 680, 820];
const r3 = (x) => +x.toPrecision(3);
const n = (x) => r3(x).toLocaleString('en-US', { maximumFractionDigits: 6 });
const Q = (text, unit, answer, explain, tol = 0.02) => ({ type: 'predict', text, unit, answer, tol, explain });

const CALC = 'Use the <b>🧮 Calc</b> button for the arithmetic: it’s allowed, and real exams let you use a calculator too.';

export const EXAM1 = {
  id: '1.10', title: 'Apprentice exam', exam: true, pass: 0.7, hours: { class: 2, ojt: 0 },
  make(seed) {
    const R = rng(seed);
    const steps = [];
    const step = (title, body, tasks) => steps.push({ title, body, board: { parts: [], links: [] }, tasks, exam: true });

    // ---------------- units and Ohm's law
    {
      const ma = R.pick([15, 40, 85, 120, 250, 450, 750]);
      const v = R.pick([5, 9, 12, 24]), r = R.pick(E12) * R.pick([1, 10]);
      const iv = 120, ia = R.pick([0.5, 1.5, 2.5, 4, 6, 8, 12.5]);
      step('Exam part 1 of 4: units and Ohm’s law', `<p>Thirteen questions in four parts, with new numbers every attempt. <b>One try per question</b>: after you answer, you see whether you were right and how it’s worked. You need <b>70%</b> to pass, and passing promotes you to second-year apprentice.</p>
<p>Every answer box says its unit: type a plain number in that unit. ${CALC}</p>`, [
        Q(`A meter reads ${ma} mA. How many amps is that?`, 'A', ma / 1000, `Milli means ÷ 1,000: ${ma} ÷ 1,000 = <b>${n(ma / 1000)} A</b>.`),
        Q(`${v} V is across a ${n(r)} Ω resistor. What current flows, in milliamps?`, 'mA', (v / r) * 1000, `I = V ÷ R = ${v} ÷ ${n(r)} = ${n(v / r)} A. Times 1,000 for milliamps: <b>${n((v / r) * 1000)} mA</b>.`),
        Q(`A ${iv} V appliance draws ${ia} A. What is its resistance?`, 'Ω', iv / ia, `R = V ÷ I = ${iv} ÷ ${ia} = <b>${n(iv / ia)} Ω</b>.`),
      ]);
    }
    // ---------------- power
    {
      const i = R.pick([3, 6.5, 8, 11, 13.5]);
      const wi = R.pick([12, 15, 16, 20]), wr = R.pick([0.15, 0.2, 0.25, 0.3, 0.4]);
      const w = R.pick([40, 60, 75, 100, 150]);
      step('Exam part 2 of 4: power', `<p>P = V × I = I² × R = V² ÷ R. Square first, then multiply or divide.</p>`, [
        Q(`A 120 V heater draws ${i} A. How much power does it use?`, 'W', 120 * i, `P = V × I = 120 × ${i} = <b>${n(120 * i)} W</b>.`),
        Q(`${wi} A flows through a run of wire with ${wr} Ω of resistance. How much power turns into heat in the wire?`, 'W', wi * wi * wr, `P = I² × R = ${wi}² × ${wr} = ${wi * wi} × ${wr} = <b>${n(wi * wi * wr)} W</b>, all of it heating the wire.`),
        Q(`A lamp is rated ${w} W at 120 V. What is its resistance when lit?`, 'Ω', (120 * 120) / w, `R = V² ÷ P = 120² ÷ ${w} = 14,400 ÷ ${w} = <b>${n(14400 / w)} Ω</b>.`),
      ]);
    }
    // ---------------- series and parallel
    {
      const a = R.pick(E12), b = R.pick(E12) * 10, c = R.pick(E12);
      const p1 = R.pick([20, 30, 40, 60, 120]), p2 = R.pick([20, 30, 40, 60, 80]);
      const dv = R.pick([12, 24, 48]), d1 = R.pick(E12) * 10, d2 = R.pick(E12) * 10;
      step('Exam part 3 of 4: series and parallel', `<p>Series resistances add. Two in parallel: multiply them, then divide by their sum.</p>`, [
        Q(`${a} Ω, ${n(b)} Ω and ${c} Ω are in series. What is the total resistance?`, 'Ω', a + b + c, `Series resistances add: ${a} + ${n(b)} + ${c} = <b>${n(a + b + c)} Ω</b>.`),
        Q(`${p1} Ω and ${p2} Ω are in parallel. What is the total resistance?`, 'Ω', (p1 * p2) / (p1 + p2), `Product over sum: (${p1} × ${p2}) ÷ (${p1} + ${p2}) = ${p1 * p2} ÷ ${p1 + p2} = <b>${n((p1 * p2) / (p1 + p2))} Ω</b>. It’s less than the smaller one, as parallel always is.`),
        Q(`${n(d1)} Ω (top) and ${n(d2)} Ω (bottom) are in series across ${dv} V. What voltage is across the bottom resistor?`, 'V', (dv * d2) / (d1 + d2), `The current is ${dv} ÷ (${n(d1)} + ${n(d2)}) = ${n(dv / (d1 + d2))} A. Across the bottom one: ${n(dv / (d1 + d2))} × ${n(d2)} = <b>${n((dv * d2) / (d1 + d2))} V</b>. (Shortcut: ${dv} × ${n(d2)} ÷ ${n(d1 + d2)}.)`),
      ]);
    }
    // ---------------- AC
    {
      const vr = R.pick([120, 208, 240, 277]);
      const mh = R.pick([20, 50, 80, 100, 150, 200]), xl = 2 * Math.PI * 60 * (mh / 1000);
      const zr = R.pick([30, 40, 60, 80, 100]), zx = R.pick([20, 40, 45, 60, 75]);
      const vp = R.pick([240, 480]), ratio = R.pick([2, 4, 10, 20]);
      step('Exam part 4 of 4: AC', `<p>V<sub>peak</sub> = √2 × V<sub>RMS</sub>. X<sub>L</sub> = 2πfL. |Z| = √(R² + X²). A transformer’s voltage follows its turns ratio. Angles and frequencies here are at 60 Hz.</p>`, [
        Q(`A ${vr} V RMS sine wave: what is its peak voltage?`, 'V', vr * Math.SQRT2, `V<sub>peak</sub> = √2 × ${vr} = 1.414 × ${vr} = <b>${n(vr * Math.SQRT2)} V</b>.`),
        Q(`What is the reactance of a ${mh} mH inductor at 60 Hz?`, 'Ω', xl, `X<sub>L</sub> = 2π × f × L = 2 × 3.1416 × 60 × ${n(mh / 1000)} H = <b>${n(xl)} Ω</b>. (${mh} mH is ${n(mh / 1000)} H.)`),
        Q(`A load has ${zr} Ω of resistance and ${zx} Ω of reactance. What is the size of its impedance?`, 'Ω', Math.hypot(zr, zx), `|Z| = √(R² + X²) = √(${zr}² + ${zx}²) = √(${zr * zr} + ${zx * zx}) = <b>${n(Math.hypot(zr, zx))} Ω</b>.`),
        Q(`A transformer has ${ratio} times as many turns on its primary as its secondary. ${vp} V goes into the primary. What comes out of the secondary?`, 'V', vp / ratio, `Voltage follows the turns ratio: ${vp} ÷ ${ratio} = <b>${n(vp / ratio)} V</b>.`),
      ]);
    }
    return steps;
  },
};

export const examQuestions = (steps) => steps.reduce((k, s) => k + s.tasks.length, 0);
export const passMark = (exam, total) => Math.ceil(exam.pass * total - 1e-9);
