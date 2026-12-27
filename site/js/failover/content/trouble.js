// trouble.js: troubleshooting jobs. Three service calls, each with one hidden fault picked from a seed, so every
// attempt is a new set of faults. You find it with the meter and name the bad part. The score is the method:
// how many readings it took (against a par) and whether you replaced any good parts on the way.
import { rng } from '../engine/rng.js';
import { ac, jn, W, W60 } from './kit.js';

export const brk = (id, x, y, rating) => ({ id, kind: 'breaker', x, y, rating, on: true, label: `${rating} A breaker` });
export const run = (id, x, y, gauge, len, label, extra = {}) => ({ id, kind: 'run', x, y, gauge, len, intact: true, label, ...extra });
export const src = () => ac('SRC', 30, 100, 120, 0.05, 'panel, 120 V');

export const METHOD = `<p><b>How to find an open.</b> With the circuit on and the load switched on, an open in series with the load has the <b>full voltage across it</b>, because no current flows and nothing else drops any voltage. Everything that’s still good reads close to 0 V across itself. So measure across parts, or measure from a known neutral (or ground) along the hot until the voltage disappears.</p>
<p><b>Split the circuit in half.</b> Take a reading in the middle: it tells you which half the fault is in. Then split that half. Six suspects take about three readings that way; checking them in order can take six.</p>
<p>Resistance readings need the power off (open the breaker first). Your score is the method: readings taken, against a par, and no good parts replaced. Only readings with both probes on count.</p>`;

export const step = (o) => ({ meter: ['VAC', 'OHM', 'NCV'], trouble: true, ...o });

// ---------------------------------------------------------------- job 1: a light that won't come on
export function deadLight(R) {
  const suspects = [
    { text: 'The breaker', part: 'CB', why: 'The breaker’s handle is on, but its contacts have failed. Its line side reads 120 V to neutral and its load side reads nothing: 120 V across a closed breaker means it isn’t closed inside. It happens, usually after a breaker has cleared a few faults.' },
    { text: 'The hot from the panel to the switch box', part: 'H1', why: 'The hot read 120 V at the panel end and nothing at the switch box: the full voltage was across that run. In a real house it’s usually a splice or a backstabbed connection that has let go, not a broken wire in the wall.' },
    { text: 'The switch', part: 'SW', why: 'Switched on, it still had the full 120 V across it: its contacts don’t close any more. A switch that has been flicked tens of thousands of times wears out.' },
    { text: 'The switch leg to the light', part: 'H2', why: 'There was 120 V on the switch’s output and none at the light: the open was in the switch leg between them.' },
    { text: 'The lamp', part: 'LP', why: 'Full voltage at the lamp’s terminals and no light: the filament is broken. The cheapest fault to fix, and worth checking early, but a meter proves it before you go up the ladder.' },
    { text: 'The neutral from the light back to the panel', part: 'N1', why: 'The hot was fine all the way to the lamp, measured to ground. Measured to the neutral it read nothing: with the neutral open, both sides of the lamp sit at 120 V. That’s why you measure to ground as well as to neutral.' },
    { text: 'The equipment ground', part: 'G1', why: '' },
  ];
  const k = R.int(0, 5), bad = suspects[k];
  const parts = [
    src(),
    brk('CB', 100, 40, 15),
    run('H1', 240, 40, '14', 30, 'hot · 30 ft'),
    { id: 'SW', kind: 'switch', x: 380, y: 40, closed: true, label: 'wall switch' },
    run('H2', 520, 40, '14', 15, 'switch leg · 15 ft'),
    { id: 'LP', kind: 'lamp', x: 680, y: 40, rot: 90, w: 100, vr: 120, label: '100 W light' },
    run('N1', 380, 220, '14', 45, 'neutral · 45 ft'),
    run('G1', 380, 300, '14', 45, 'ground · 45 ft'),
    jn('PG', 30, 300, 'panel ground bar'),
    jn('LG', 780, 80, 'fixture ground'),
  ];
  parts.find((p) => p.id === bad.part).defect = 'open';
  return step({
    title: 'Job 1: the hall light is out',
    body: `<p><b>The call:</b> “The hall light doesn’t come on. I changed the bulb and it still doesn’t work.” The breaker is on and the switch is on.</p>${METHOD}`,
    board: {
      omega: W60, w: 900, h: 360, parts,
      links: [W('SRC.L', 'CB.line'), W('CB.load', 'H1.a'), W('H1.b', 'SW.a'), W('SW.b', 'H2.a'), W('H2.b', 'LP.a'), W('LP.b', 'N1.b'), W('N1.a', 'SRC.N'), W('SRC.N', 'PG.a'), W('PG.a', 'G1.a'), W('G1.b', 'LG.a')],
    },
    toggles: ['CB', 'SW'], par: 5,
    tasks: [
      { type: 'diagnose', text: 'Find the fault with your meter, then say which part is bad.', options: suspects.map(({ text, part }) => ({ text, part })), correct: k, explain: bad.why },
      { type: 'check', text: 'It’s repaired. Turn the light on to prove it.', test: (L) => L.I('LP') > 0.5, explain: 'Always prove the repair with the circuit working, then put the covers back.' },
    ],
    leavesOut: 'A real failed part can be intermittent, or open only when it warms up. These faults are clean opens.',
  });
}

// ---------------------------------------------------------------- job 2: receptacles dead downstream
export function deadOutlets(R) {
  const seg = R.int(1, 3), hot = R.next() < 0.5;
  const from = ['the panel', 'R1', 'R2'], to = ['R1', 'R2', 'R3'];
  const suspects = [{ text: 'The breaker', part: 'CB' }];
  for (let s = 1; s <= 3; s++) {
    suspects.push({ text: `The hot from ${from[s - 1]} to ${to[s - 1]}`, part: 'HA' + s });
    suspects.push({ text: `The neutral from ${from[s - 1]} to ${to[s - 1]}`, part: 'NA' + s });
  }
  const k = suspects.findIndex((o) => o.part === (hot ? 'HA' : 'NA') + seg);
  const dead = to.slice(seg - 1), live = to.slice(0, seg - 1);
  const call = live.length ? `${dead.join(' and ')} ${dead.length > 1 ? 'are' : 'is'} dead. ${live.join(' and ')} ${live.length > 1 ? 'work' : 'works'}.` : 'None of the three receptacles work.';
  const where = seg === 1 ? 'between the panel and R1' : `between ${from[seg - 1]} and ${to[seg - 1]}`;
  const why = hot
    ? `The first dead receptacle had no voltage hot to neutral and none hot to ground: the hot is open ${where}. The last live point on a daisy chain is where to look: often the receptacle before the dead ones, where the hot leaves on its second screw or backstab.`
    : `The first dead receptacle read 0 V hot to neutral but 120 V hot to ground: the hot is there, so the neutral is open ${where}. With a lamp plugged in downstream, the floating neutral even reads close to 120 V to ground through the lamp. That’s an open neutral, and it’s why you measure to ground too.`;
  const parts = [src(), brk('CB', 60, 40, 20), jn('PG', 30, 290, 'panel ground bar')];
  const links = [W('SRC.L', 'CB.line'), W('SRC.N', 'PG.a')];
  const X = [260, 480, 700];
  for (let s = 1; s <= 3; s++) {
    const x = X[s - 1], rx = x - 110;
    parts.push({ id: 'R' + s, kind: 'recep', x, y: 40, load: 60, label: `R${s} · lamp plugged in` });
    parts.push(run('HA' + s, rx, 210, '12', 25, 'hot'), run('NA' + s, rx, 250, '12', 25, 'neutral'), run('GA' + s, rx, 290, '12', 25, 'ground'));
    const [ph, pn, pg] = s === 1 ? ['CB.load', 'SRC.N', 'PG.a'] : [`R${s - 1}.H2`, `R${s - 1}.N2`, `R${s - 1}.G`];
    links.push(W(ph, `HA${s}.a`), W(`HA${s}.b`, `R${s}.H1`), W(pn, `NA${s}.a`), W(`NA${s}.b`, `R${s}.N1`), W(pg, `GA${s}.a`), W(`GA${s}.b`, `R${s}.G`));
  }
  parts.find((p) => p.id === suspects[k].part).defect = 'open';
  return step({
    title: 'Job 2: dead receptacles',
    body: `<p><b>The call:</b> “${call}” They’re on one 20 A circuit, fed in a chain: the panel feeds R1, R1 feeds R2, R2 feeds R3. A lamp is plugged into each one.</p>
<p>Each receptacle has hot (brass, H), neutral (silver, N) and ground (green, G) screws. At a dead receptacle, measure <b>hot to neutral</b> and <b>hot to ground</b>: the pair of readings tells you which conductor is open. Then the chain tells you where.</p>`,
    board: { omega: W60, w: 820, h: 340, parts, links },
    toggles: ['CB'], par: 4,
    tasks: [
      { type: 'diagnose', text: 'Find the open conductor.', options: suspects, correct: k, explain: why },
      { type: 'check', text: 'Repaired. Check that R3 now has 120 V hot to neutral.', test: (L) => L.V('R3.H1', 'R3.N1') > 110 && L.V('R2.H1', 'R2.N1') > 110 && L.V('R1.H1', 'R1.N1') > 110, explain: 'All three lamps are on again. On a real job you’d also look at why it let go: a backstabbed connection is the usual one, and pigtailing with a wire nut is the better repair.' },
    ],
    leavesOut: 'A real open neutral on a shared (multiwire) circuit can push other loads to high voltage. This circuit has only one hot, so it can’t.',
  });
}

// ---------------------------------------------------------------- job 3: a loose splice
export function looseSplice(R) {
  const suspects = [
    { text: 'The hot splice in box A', part: 'WH1' },
    { text: 'The hot splice in box B', part: 'WH2' },
    { text: 'The neutral splice in box A', part: 'WN1' },
    { text: 'The neutral splice in box B', part: 'WN2' },
    { text: 'The heater', part: 'HT' },
  ];
  const k = R.int(0, 3), ohms = R.pick([0.8, 1, 1.2]);
  const amps = 120 / (9.6 + 0.05 + 0.232 + ohms), watts = Math.round((amps * amps * ohms) / 10) * 10;
  const nut = (id, x, y, label) => run(id, x, y, '12', 0.5, label);
  const parts = [
    src(), brk('CB', 60, 40, 20),
    run('HR1', 150, 40, '12', 40, 'hot · 40 ft'),
    nut('WH1', 270, 40, 'box A · hot splice'),
    run('HR2', 390, 40, '12', 20, 'hot · 20 ft'),
    nut('WH2', 510, 40, 'box B · hot splice'),
    { id: 'HT', kind: 'heater', x: 660, y: 40, rot: 90, w: 1500, vr: 120, label: '1,500 W heater' },
    nut('WN2', 510, 220, 'box B · neutral splice'),
    run('NR2', 390, 220, '12', 20, 'neutral · 20 ft'),
    nut('WN1', 270, 220, 'box A · neutral splice'),
    run('NR1', 150, 220, '12', 40, 'neutral · 40 ft'),
  ];
  Object.assign(parts.find((p) => p.id === suspects[k].part), { defect: 'loose', defectR: ohms });
  return step({
    title: 'Job 3: a weak heater and a warm cover plate',
    body: `<p><b>The call:</b> “The space heater in the back room hardly warms up, the lights on that circuit dim when it runs, and one of the cover plates feels warm.” That’s a <b>loose connection</b>: not open, but with a resistance in it. It carries current, drops voltage, and turns the lost power into heat right in the box. It’s one of the commonest causes of electrical fires.</p>
<p>The heater is running. A good splice drops almost nothing across itself (a few hundredths of a volt at this current). Measure <b>across</b> each splice, or along the hot and the neutral, and find the one with volts across it.</p>`,
    board: {
      omega: W60, w: 820, h: 300, parts,
      links: [W('SRC.L', 'CB.line'), W('CB.load', 'HR1.a'), W('HR1.b', 'WH1.a'), W('WH1.b', 'HR2.a'), W('HR2.b', 'WH2.a'), W('WH2.b', 'HT.a'), W('HT.b', 'WN2.b'), W('WN2.a', 'NR2.b'), W('NR2.a', 'WN1.b'), W('WN1.a', 'NR1.b'), W('NR1.a', 'SRC.N')],
    },
    toggles: ['CB'], par: 5,
    tasks: [
      { type: 'diagnose', text: 'Find the loose connection.', options: suspects, correct: k, explain: `It had about ${ohms} Ω in it. At about ${amps.toFixed(0)} A that’s ${(amps * ohms).toFixed(0)} V lost across the splice and about ${watts} W of heat (P = I²R) inside a closed box, as much as a bright incandescent bulb. The fix is to cut back to clean copper and make the splice again, not to tighten the old one.` },
      { type: 'check', text: 'Remade. Check the heater now gets more than 114 V.', test: (L) => L.V('HT.a', 'HT.b') > 114, explain: 'What’s left is the ordinary voltage drop in 60 ft of 12 AWG each way, about 2%.' },
    ],
    leavesOut: 'A real loose connection gets worse as it heats: oxide builds up and the resistance climbs. This one stays fixed.',
  });
}

export const TROUBLE = {
  id: '2.12', title: 'Troubleshooting jobs', trouble: true, hours: { class: 1, ojt: 8 },
  make(seed) {
    const R = rng(seed);
    return [deadLight(R), deadOutlets(R), looseSplice(R)];
  },
};

// Stars for one job: found it (always, to finish), no good parts replaced, and readings within par (a guess with
// no readings at all doesn't count as method).
export const jobStars = (measurements, replaced, par) => 1 + (replaced === 0 ? 1 : 0) + (measurements >= 1 && measurements <= par ? 1 : 0);
