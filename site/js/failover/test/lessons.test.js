// lessons.test.js: plays every step of every lesson through with a short script of actions, answering
// predictions with their worked answers, and checks the step finishes. This proves each task is reachable and
// that the numbers a task expects agree with what the circuit actually does. Then the wiring grader is
// checked against known-good and known-bad wiring.
import { Lab } from '../engine/lab.js';
import { TIER1 } from '../content/tier1.js';
import { TIER2 } from '../content/tier2.js';
import { gradeBox } from '../engine/grade.js';
import { TIER2C_A, TIER2C_B } from '../content/tier2c.js';
import { TIER3_A } from '../content/tier3.js';
import { TIER3_B, TIER3_JOB } from '../content/tier3b.js';

function links(list) { return list.map(([a, b]) => ({ link: [a, b] })); }
// Job 1, power at the switch.
const GOOD1 = [['C1.B.blk', 'S.T1'], ['C2.A.blk', 'S.T2'], ['C1.B.wht', 'C2.A.wht'], ['C1.B.gnd', 'C2.A.gnd'], ['C2.A.gnd', 'S.G'], ['C2.B.blk', 'LH.hot'], ['C2.B.wht', 'LH.neu'], ['C2.B.gnd', 'LH.G']];
// Job 2, power at the light with a 14/3 switch loop.
const GOOD2 = [['C1.B.blk', 'C2.A.blk'], ['C2.A.red', 'LH.hot'], ['C1.B.wht', 'C2.A.wht'], ['C1.B.wht', 'LH.neu'], ['C1.B.gnd', 'C2.A.gnd'], ['C1.B.gnd', 'LH.G'], ['C2.B.blk', 'S.T1'], ['C2.B.red', 'S.T2'], ['C2.B.gnd', 'S.G']];
// Job 3, the old 14/2 switch loop: white is the supply to the switch, black the switched return.
const GOOD3 = [['C1.B.blk', 'C2.A.wht'], ['C2.A.blk', 'LH.hot'], ['C1.B.wht', 'LH.neu'], ['C1.B.gnd', 'C2.A.gnd'], ['C1.B.gnd', 'LH.G'], ['C2.B.wht', 'S.T1'], ['C2.B.blk', 'S.T2'], ['C2.B.gnd', 'S.G']];

// 2.6: two receptacles, power carried through the first device's screws.
const GOOD_R = [['C1.B.blk', 'R1.H1'], ['C1.B.wht', 'R1.N1'], ['C2.A.blk', 'R1.H2'], ['C2.A.wht', 'R1.N2'], ['C1.B.gnd', 'C2.A.gnd'], ['C2.A.gnd', 'R1.G'], ['C2.B.blk', 'R2.H1'], ['C2.B.wht', 'R2.N1'], ['C2.B.gnd', 'R2.G']];
// 2.7: three-way pair, power at the first switch.
const GOOD_3W = [['C1.B.blk', 'S1.C'], ['C2.A.blk', 'S1.T1'], ['C2.A.red', 'S1.T2'], ['C1.B.wht', 'C2.A.wht'], ['C1.B.gnd', 'C2.A.gnd'], ['C2.A.gnd', 'S1.G'],
  ['C2.B.blk', 'S2.T1'], ['C2.B.red', 'S2.T2'], ['C3.A.blk', 'S2.C'], ['C2.B.wht', 'C3.A.wht'], ['C2.B.gnd', 'C3.A.gnd'], ['C3.A.gnd', 'S2.G'], ['C3.B.blk', 'LH.hot'], ['C3.B.wht', 'LH.neu'], ['C3.B.gnd', 'LH.G']];
// 2.18: the bedroom (switched light plus an always-live receptacle) and the kitchen GFCI pair.
const GOOD_BED = [['C1.B.blk', 'S.T1'], ['C3.A.blk', 'S.T1'], ['C2.A.blk', 'S.T2'], ['C1.B.wht', 'C2.A.wht'], ['C1.B.wht', 'C3.A.wht'], ['C1.B.gnd', 'C2.A.gnd'], ['C1.B.gnd', 'C3.A.gnd'], ['C1.B.gnd', 'S.G'],
  ['C2.B.blk', 'LH.hot'], ['C2.B.wht', 'LH.neu'], ['C2.B.gnd', 'LH.G'], ['C3.B.blk', 'R1.H1'], ['C3.B.wht', 'R1.N1'], ['C3.B.gnd', 'R1.G']];
const GOOD_K = [['C1.B.blk', 'GF.LH'], ['C1.B.wht', 'GF.LN'], ['C1.B.gnd', 'C2.A.gnd'], ['C2.A.gnd', 'GF.G'], ['C2.A.blk', 'GF.H'], ['C2.A.wht', 'GF.N'], ['C2.B.blk', 'R2.H1'], ['C2.B.wht', 'R2.N1'], ['C2.B.gnd', 'R2.G']];
const P = (r, b) => ({ probe: [r, b] });
const SCRIPTS = {
  '1.1#0': [],
  '1.1#1': [],
  '1.1#2': [{ toggle: 'S' }],
  '1.1#3': [{ mode: 'VDC' }, { toggle: 'S' }, P('LP.a', 'LP.b'), { toggle: 'S' }, P('S.a', 'S.b')],
  '1.1#4': [{ toggle: 'S' }, { mode: 'A' }, { rm: ['S.b', 'LP.a'] }, P('S.b', 'LP.a'), { link: ['S.b', 'LP.a'] }, { rm: ['LP.b', 'B.-'] }, P('LP.b', 'B.-')],
  '1.2#0': [{ mode: 'VDC' }, P('R2.a', 'R2.b'), { set: [['R1', 'R2'], 'r', 1000] }],
  '1.2#1': [{ toggle: 'S' }, { mode: 'OHM' }, P('R.a', 'R.b'), P('LP.a', 'LP.b')],
  '1.2#2': [P('B.+', 'B.-'), { fuse: true }],
  '1.3#0': [],
  '1.3#1': [{ mode: 'A' }, { rm: ['B.+', 'R.a'] }, P('B.+', 'R.a'), { set: ['R', 'r', 1000] }],
  '1.3#2': [],
  '1.3#3': [{ mode: 'OHM' }, P('WR.a', 'WR.b'), { set: ['WR', 'gauge', '12'] }],
  '1.4#0': [],
  '1.4#1': [{ mode: 'A' }, { rm: ['B.+', 'LP.a'] }, P('B.+', 'LP.a')],
  '1.4#2': [P('LA.a', 'LA.b')],
  '1.4#3': [P('HT.a', 'HT.b')],
  '1.5#0': [P('R1.a', 'R1.b'), P('R2.a', 'R2.b'), P('R3.a', 'R3.b')],
  '1.5#1': [],
  '1.5#2': [{ mode: 'A' }, { rm: ['B.+', 'T1.a'] }, P('B.+', 'T1.a')],
  '1.5#3': [{ toggle: 'SA' }],
  '1.6#0': [],
  '1.6#1': [{ mode: 'VDC' }, P('X.a', 'Y.a'), { mode: 'A' }, { rm: ['R2.b', 'B2.+'] }, P('R2.b', 'B2.+')],
  '1.7#0': [{ mode: 'VAC' }, P('V.L', 'V.N')],
  '1.7#1': [{ set: ['Z', 'which', 'L'] }, { set: ['Z', 'which', 'C'] }],
  '1.8#0': [],
  '1.8#1': [{ mode: 'VAC' }, P('R.a', 'R.b'), P('LX.a', 'LX.b')],
  '1.8#2': [{ set: ['CP', 'c', 150e-6] }],
  '1.9#0': [{ mode: 'VAC' }, P('T.s1', 'T.s2'), { mode: 'A' }, { rm: ['V.L', 'T.p1'] }, P('V.L', 'T.p1')],
  '1.9#1': [{ mode: 'OHM' }, P('T.p1', 'T.p2'), P('T.p1', 'T.s1')],
  '1.9#2': [{ mode: 'VAC' }, P('L1.a', 'N.a'), P('L2.a', 'N.a'), P('L1.a', 'L2.a')],
  '2.1#0': [{ toggle: 'P' }, { set: ['P', 'body', 100000] }],
  '2.1#1': [],
  '2.1#2': [{ mode: 'VAC' }, P('PU.L', 'PU.N'), P('KH.a', 'KN.a'), { toggle: 'CB14' }, P('PU.L', 'PU.N'), P('KH.a', 'KN.a'), P('KH.a', 'KG.a'), P('PU.L', 'PU.N')],
  '2.2#0': [{ mode: 'VAC' }, P('L1B.t2', 'NB.t2'), P('L2B.t2', 'NB.t2'), P('L1B.t2', 'L2B.t2'), { mode: 'CLAMP' }, { clamp: 'SN' }],
  '2.3#0': [{ toggle: 'TO' }],
  '2.3#1': [{ toggle: 'TO' }, { mode: 'VAC' }, P('CASE.a', 'E.e'), { toggle: 'P' }],
  '2.3#2': [{ toggle: 'TO' }, { mode: 'VAC' }, P('CASE.a', 'E.e')],
  '2.3#3': [{ toggle: 'TO' }, { mode: 'VAC' }, P('CASE.a', 'E.e'), { toggle: 'MBJ' }],
  '2.3#4': [{ mode: 'CLAMP' }, { clamp: 'BG' }, { toggle: 'BN' }, { toggle: 'BG' }, { mode: 'VAC' }, P('CASE.a', 'E.e')],
  '2.4#0': [{ toggle: 'RN' }, { mode: 'VAC' }, P('LA.a', 'LA.b')],
  '2.4#1': [{ mode: 'CLAMP' }, { clamp: 'RN' }, { toggle: 'SEL' }],
  '2.5#0': [...links(GOOD1), { grade: true }, { toggle: 'S' }],
  '2.5#1': [...links(GOOD2), { grade: true }, { toggle: 'S' }],
  '2.5#2': [...links(GOOD3), { tape: 'C2.A.wht' }, { tape: 'C2.B.wht' }, { grade: true }, { toggle: 'S' }],
  '2.6#0': [...links(GOOD_R), { grade: true }, { mode: 'VAC' }, P('R2.H1', 'R2.N1')],
  '2.6#1': [{ mode: 'VAC' }, P('R.H1', 'R.N1'), P('R.N1', 'R.G'), { rm: ['RH.b', 'R.N1'] }, { rm: ['RN.b', 'R.H1'] }, { link: ['RH.b', 'R.H1'] }, { link: ['RN.b', 'R.N1'] }],
  '2.7#0': [...links(GOOD_3W), { grade: true }, { toggle: 'S1' }, { toggle: 'S2' }, { toggle: 'S2' }],
  '2.7#1': [{ toggle: 'S1' }, { toggle: 'S4' }, { toggle: 'S2' }],
  '2.8#0': [{ toggle: 'P' }, { toggle: 'P' }, { set: ['GF', 'bypass', false] }, { toggle: 'P' }, { toggle: 'P' }, { toggle: 'GF' }],
  '2.8#1': [],
  '2.9#0': [],
  '2.9#1': [],
  '2.10#0': [{ mode: 'CLAMP' }, { clamp: 'RH' }, { mode: 'VAC' }, P('HT.a', 'HT.b'), { set: [['RH', 'RN'], 'gauge', '10'] }],
  '2.11#0': [],
  '2.13#0': [{ mode: 'VAC' }, P('RED.a', 'GND.a'), { mode: 'LOZ' }, P('RED.a', 'GND.a')],
  '2.13#1': [{ toggle: 'TIE' }, { mode: 'LOZ' }, P('RED.a', 'GND.a')],
  '2.14#0': [], '2.14#1': [], '2.14#2': [], '2.15#0': [], '2.15#1': [], '2.16#0': [], '2.16#1': [],
  '2.18#0': [...links(GOOD_BED), { grade: true }],
  '2.18#1': [...links(GOOD_K), { grade: true }],
  '2.18#2': [],
  '3.1#0': [{ mode: 'VAC' }, P('SRC.A', 'SRC.N'), P('SRC.A', 'SRC.B'), { mode: 'CLAMP' }, { clamp: 'RN' }, { set: ['HC', 'w', 1200] }],
  '3.2#0': [{ mode: 'VAC' }, P('SRC.A', 'SRC.B'), { mode: 'CLAMP' }, { clamp: 'RA' }, { clamp: 'HAB' }],
  '3.3#0': [], '3.3#1': [{ mode: 'CLAMP' }, { clamp: 'RA' }, { mode: 'VAC' }, P('HA.a', 'HB.a')],
  '3.4#0': [{ mode: 'VAC' }, P('XF.X1', 'XF.X0'), P('XF.X1', 'XF.X2')],
  '3.4#1': [{ toggle: 'TO' }, { set: ['XF', 'bonded', false] }, { toggle: 'CB' }],
  '3.5#0': [], '3.5#1': [{ toggle: 'M' }, { mode: 'CLAMP' }, { clamp: 'RA' }, { set: ['MOT', 'starting', true] }],
  '3.5#2': [{ mode: 'CLAMP' }, { clamp: 'RA' }, { toggle: 'FB' }],
  '3.6#0': [], '3.6#1': [{ set: ['BND', 'angle', 30] }, { set: ['BND', 'marks', 12] }, { set: ['BND', 'angle', 45] }, { set: ['BND', 'marks', 8.5] }],
  '3.7#0': [], '3.7#1': [{ toggle: 'OS' }, { mode: 'VAC' }, P('F1.a', 'F1.b'), { mode: 'CLAMP' }, { clamp: 'RH' }],
  '3.8#0': [{ mode: 'VAC' }, P('EL.a', 'EL.b'), { toggle: 'UB' }, P('ATS.t2', 'NB.a'), { toggle: 'ATS' }],
  '3.9#0': [], '3.9#1': [{ set: [['FA', 'FB', 'FC'], 'closed', true] }],
  '3.9#2': [{ toggle: 'FE' }, { toggle: 'FE' }, { toggle: 'CB' }, { toggle: 'FN' }],
  '3.10#0': [],
  '3.12#0': [], '3.12#1': [{ toggle: 'M' }, { toggle: 'CB' }, { rm: ['OL.A2', 'RA.a'] }, { rm: ['OL.B2', 'RB.a'] }, { link: ['OL.A2', 'RB.a'] }, { link: ['OL.B2', 'RA.a'] }, { toggle: 'CB' }, { mode: 'CLAMP' }, { clamp: 'RA' }],
  '3.12#2': [],
};
function autoAnswer(lab) {
  for (let guard = 0; guard < 50 && !lab.done; guard++) {
    const t = lab.tasks[lab.task];
    if (t.type === 'predict') lab.answerValue(typeof t.answer === 'function' ? t.answer(lab.ctx()) : t.answer);
    else if (t.type === 'choice') lab.answerChoice(t.correct);
    else if (t.type === 'order') t.items.forEach((_, i) => lab.answerOrder(i));
    else return;
  }
}
function act(lab, a) {
  if (a.toggle) lab.toggle(a.toggle);
  if (a.mode) lab.mode(a.mode);
  if (a.probe) { lab.probe('red', a.probe[0]); lab.probe('black', a.probe[1]); }
  if (a.set) lab.set(a.set[0], a.set[1], a.set[2]);
  if (a.rm) { const l = lab.board.links.find((x) => (x.a === a.rm[0] && x.b === a.rm[1]) || (x.a === a.rm[1] && x.b === a.rm[0])); if (!l) throw new Error('no link ' + a.rm); if (!lab.removeLink(l.id)) throw new Error('link is fixed ' + a.rm); }
  if (a.link) lab.addLink(a.link[0], a.link[1]);
  if (a.clamp) lab.clamp(a.clamp);
  if (a.fuse) lab.replaceFuse();
  if (a.tape) lab.tape(a.tape);
  if (a.grade) { const g = lab.grade(); if (!g.pass) throw new Error('grader failed: ' + g.results.filter((r) => !r.ok).map((r) => r.label + ': ' + r.detail).join(' | ')); }
}

export function register(T, { ok, setGroup }) {
  setGroup('Lessons played through');
  for (const lesson of [...TIER1, ...TIER2, ...TIER2C_A, ...TIER2C_B, ...TIER3_A, ...TIER3_B, TIER3_JOB]) {
    lesson.steps.forEach((step, i) => {
      const key = `${lesson.id}#${i}`;
      T(`${lesson.id} ${lesson.title} · step ${i + 1}: ${step.title}`, () => {
        const script = SCRIPTS[key];
        ok(script, 'no script for ' + key);
        const lab = new Lab(step);
        autoAnswer(lab);
        for (const a of script) { act(lab, a); autoAnswer(lab); }
        ok(lab.done, `stuck on task ${lab.task + 1}: “${lab.tasks[lab.task]?.text}” (reading ${lab.reading.text}; ${lab.feedback ?? ''})`);
        ok(lab.wrong === 0, 'a worked answer was marked wrong');
      });
    });
  }

  setGroup('Wiring grader');
  const job = (n) => TIER2.find((l) => l.id === '2.5').steps[n];
  const wire = (n, list, taped = []) => { const lab = new Lab(job(n)); for (const [a, b] of list) lab.addLink(a, b); lab.board.taped = taped; return gradeBox(lab.board, job(n).grade); };
  const fails = (g, label) => { ok(!g.pass, 'should fail'); ok(g.results.some((r) => !r.ok && r.label.includes(label)), `expected a failure mentioning “${label}”, got: ${g.results.filter((r) => !r.ok).map((r) => r.label).join(' | ')}`); };
  T('known-good wiring passes all three jobs', () => {
    ok(wire(0, GOOD1).pass, 'job 1'); ok(wire(1, GOOD2).pass, 'job 2'); ok(wire(2, GOOD3, ['C2.A.wht', 'C2.B.wht']).pass, 'job 3');
  });
  T('another correct arrangement passes too (grounds daisy-chained differently)', () => {
    const alt = GOOD1.filter(([a, b]) => !(a === 'C2.A.gnd' && b === 'S.G')).concat([['C1.B.gnd', 'S.G']]);
    ok(wire(0, alt).pass, 'alternate grounding');
  });
  T('switching the neutral fails', () => fails(wire(0, [['C1.B.wht', 'S.T1'], ['C2.A.wht', 'S.T2'], ['C1.B.blk', 'C2.A.blk'], ['C1.B.gnd', 'C2.A.gnd'], ['C2.A.gnd', 'S.G'], ['C2.B.blk', 'LH.hot'], ['C2.B.wht', 'LH.neu'], ['C2.B.gnd', 'LH.G']]), 'neutral'));
  T('reversed polarity at the lamp fails (live shell)', () => fails(wire(0, GOOD1.map(([a, b]) => (a === 'C2.B.blk' ? [a, 'LH.neu'] : a === 'C2.B.wht' ? [a, 'LH.hot'] : [a, b]))), 'shell'));
  T('an ungrounded switch fails', () => fails(wire(0, GOOD1.filter(([, b]) => b !== 'S.G')), 'S is grounded'));
  T('a hot-to-neutral short trips the breaker and fails', () => fails(wire(0, [...GOOD1, ['C1.B.blk', 'C1.B.wht']]), 'trips'));
  T('a neutral tied to ground downstream fails (current on the EGC)', () => fails(wire(0, [...GOOD1, ['C2.B.wht', 'C2.B.gnd']]), 'grounding conductor'));
  T('the old switch loop without tape fails 200.7(C)', () => fails(wire(2, GOOD3), 're-identified'));
  T('using the white as the switched return fails 200.7(C)(1)', () => {
    const bad = [['C1.B.blk', 'C2.A.blk'], ['C2.A.wht', 'LH.hot'], ['C1.B.wht', 'LH.neu'], ['C1.B.gnd', 'C2.A.gnd'], ['C1.B.gnd', 'LH.G'], ['C2.B.blk', 'S.T1'], ['C2.B.wht', 'S.T2'], ['C2.B.gnd', 'S.G']];
    fails(wire(2, bad, ['C2.A.wht', 'C2.B.wht']), 'switched return');
  });
  const house = (n, list) => { const st = TIER2C_B[0].steps[n], lab = new Lab(st); for (const [a, b] of list) lab.addLink(a, b); return gradeBox(lab.board, st.grade); };
  T('whole-house jobs: good wiring passes; a downstream neutral on LINE trips the GFCI; an ungrounded receptacle fails', () => {
    ok(house(0, GOOD_BED).pass, 'bedroom'); ok(house(1, GOOD_K).pass, 'kitchen');
    fails(house(1, GOOD_K.map(([a, b]) => (a === 'C2.A.wht' ? ['C2.A.wht', 'C1.B.wht'] : [a, b]))), 'GFCI trips');
    fails(house(0, GOOD_BED.filter(([, b]) => b !== 'R1.G')), 'R1 is grounded');
  });
  T('the 14/3 job without the neutral reaching the switch box fails 404.2(C)', () => fails(wire(1, GOOD2.filter(([a, b]) => !(a === 'C1.B.wht' && b === 'C2.A.wht'))), 'neutral is available'));
  const jobB = (id, n, list) => { const st = TIER2.find((l) => l.id === id).steps[n], lab = new Lab(st); for (const [a, b] of list) lab.addLink(a, b); return gradeBox(lab.board, st.grade); };
  T('receptacles: through the device or pigtailed both pass; reversed polarity fails 200.11', () => {
    ok(jobB('2.6', 0, GOOD_R).pass, 'through the device');
    const pig = GOOD_R.filter(([a, b]) => !['R1.H2', 'R1.N2'].includes(b) && !(a === 'C1.B.blk' || a === 'C1.B.wht')).concat([['C1.B.blk', 'C2.A.blk'], ['C2.A.blk', 'R1.H1'], ['C1.B.wht', 'C2.A.wht'], ['C2.A.wht', 'R1.N1']]);
    ok(jobB('2.6', 0, pig).pass, 'pigtailed: ' + jobB('2.6', 0, pig).results.filter((r) => !r.ok).map((r) => r.label).join(' | '));
    fails(jobB('2.6', 0, GOOD_R.map(([a, b]) => (b === 'R2.H1' ? [a, 'R2.N1'] : b === 'R2.N1' ? [a, 'R2.H1'] : [a, b]))), 'reversed polarity');
  });
  T('three-way: correct wiring passes; a traveler on the common fails 404.2(A)', () => {
    ok(jobB('2.7', 0, GOOD_3W).pass, 'good three-way: ' + jobB('2.7', 0, GOOD_3W).results.filter((r) => !r.ok).map((r) => r.label + ' ' + r.detail).join(' | '));
    const swapped = GOOD_3W.map(([a, b]) => (a === 'C1.B.blk' ? [a, 'S1.T1'] : a === 'C2.A.blk' ? [a, 'S1.C'] : [a, b]));
    fails(jobB('2.7', 0, swapped), 'doesn’t always change');
    const swappedTravelers = GOOD_3W.map(([a, b]) => (a === 'C2.B.blk' ? [a, 'S2.T2'] : a === 'C2.B.red' ? [a, 'S2.T1'] : [a, b]));
    ok(jobB('2.7', 0, swappedTravelers).pass, 'travelers swapped at one end still works');
  });
  T('a GFCI trips on 80 mA through a person and not on a normal load', () => {
    const st = TIER2.find((l) => l.id === '2.8').steps[0], lab = new Lab(st);
    lab.set('GF', 'bypass', false); lab.toggle('P');
    ok(lab.part('GF').tripped && lab.trips.some((t) => t.kind === 'gfci'), 'GFCI did not trip');
    const lab2 = new Lab(st); lab2.set('GF', 'bypass', false);
    ok(!lab2.part('GF').tripped && lab2.ctx().V('TO.h', 'TO.n') > 100, 'tripped with nobody touching');
  });
  T('a second conductor on a screw is spliced with a pigtail instead', () => {
    const lab = new Lab(job(0));
    lab.addLink('C1.B.blk', 'S.T1');
    const r = lab.addLink('C2.A.blk', 'S.T1');
    ok(r.note?.includes('pigtail'), 'pigtail note');
    ok(lab.board.links.filter((l) => l.a === 'S.T1' || l.b === 'S.T1').length === 1, 'still one conductor on the screw');
  });
}
