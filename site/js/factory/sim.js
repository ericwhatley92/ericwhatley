// sim.js: the model behind /pipeline-factory. Commits ride a belt through the stations you place.
// Each station takes time (from the shared stage model) and catches some kinds of defect; whatever
// it misses keeps going. Same seed, same commits, so changing the line is a fair comparison.
import { rng } from '../lab/kit.js';
import { STAGES } from '../pipeline/stages.js';
export { STAGES };

export const DEFECTS = {
  broken: { name: 'Doesn’t compile', icon: '🧱' },
  bug: { name: 'Bug', icon: '🐛' },
  secret: { name: 'Leaked secret', icon: '🔑' },
  vuln: { name: 'Vulnerable code', icon: '🕳' },
  dep: { name: 'Vulnerable dependency', icon: '📦' },
  image: { name: 'Vulnerable base image', icon: '🐳' },
};
// what each station catches (probability per defect), and how often it wrongly rejects a good commit
export const CATCH = {
  lint: { bug: 0.25, flaky: 0 },
  secrets: { secret: 1, flaky: 0 },          // every key that matches a known pattern
  build: { broken: 1, flaky: 0 },
  unit: { bug: 0.7, flaky: 0.04 },
  sast: { vuln: 0.65, flaky: 0.03 },
  sca: { dep: 0.95, flaky: 0 },
  imagescan: { image: 0.9, flaky: 0 },
  integration: { bug: 0.85, flaky: 0.02 },
  smoke: { bug: 0.3, flaky: 0 },
};
export const COST = { lint: 1, secrets: 1, build: 1, unit: 1, sast: 2, sca: 1, image: 1, imagescan: 1, sbom: 1, sign: 1, provenance: 1, staging: 1, integration: 2, approve: 0 };

export const LEVELS = [
  { id: 'bugs', name: '1 · Bugs in production', commits: 14, every: 6, budget: 4, line: ['build'], locked: ['build'],
    palette: ['lint', 'unit', 'sast'], rates: { broken: 0.1, bug: 0.35 },
    story: 'Every commit goes straight from build to production, and customers are finding the bugs. Add testing, without making everyone wait.',
    goals: [{ k: 'escaped', max: 1, t: 'At most 1 defect reaches production' }, { k: 'time', max: 110, t: 'Everything is finished within 110 minutes' }, { k: 'lead', max: 16, t: 'Average time from commit to production: 16 minutes or less' }] },
  { id: 'secrets', name: '2 · Keys in the repo', commits: 16, every: 4, budget: 7, line: ['build', 'unit'], locked: ['build'],
    palette: ['lint', 'secrets', 'sast', 'integration'], rates: { broken: 0.08, bug: 0.25, secret: 0.2, vuln: 0.2 },
    story: 'Someone pushed a cloud key last month. Catch secrets and insecure code before they ship, and keep the line moving.',
    goals: [{ k: 'escapedOf', of: 'secret', max: 0, t: 'No leaked secret reaches production' }, { k: 'escaped', max: 2, t: 'At most 2 defects reach production in total' }, { k: 'lead', max: 22, t: 'Average lead time of 22 minutes or less' }] },
  { id: 'bottleneck', name: '3 · The bottleneck', commits: 20, every: 3, budget: 13, line: ['build', 'unit', 'staging', 'integration'], locked: ['build', 'staging', 'integration'],
    palette: ['lint', 'secrets', 'sast'], rates: { broken: 0.08, bug: 0.3, secret: 0.1 },
    story: 'Integration tests take 10 minutes, the build takes 6, and a commit lands every 3. Work piles up all day. Find where it piles up first, and fix the flow without blowing the budget.',
    goals: [{ k: 'time', max: 100, t: 'Everything is finished within 100 minutes' }, { k: 'escaped', max: 1, t: 'At most 1 defect reaches production' }, { k: 'queue', max: 4, t: 'No queue longer than 4 commits' }] },
  { id: 'signed', name: '4 · Signed or it doesn’t ship', commits: 18, every: 4, budget: 12, line: ['build', 'unit', 'image'], locked: ['build', 'image'], signedOnly: true,
    palette: ['sca', 'imagescan', 'sign', 'sbom', 'lint', 'secrets'], rates: { broken: 0.05, bug: 0.2, dep: 0.25, image: 0.2, secret: 0.1 },
    story: 'Production now refuses anything without a valid signature, and a customer wants SBOMs. Ship signed, scanned containers without shipping known vulnerabilities.',
    goals: [{ k: 'escapedOf', of: ['dep', 'image'], max: 0, t: 'No vulnerable dependency or image reaches production' }, { k: 'shippedGood', min: 0.75, t: 'At least 75% of good commits ship' }, { k: 'has', stage: 'sbom', t: 'Every shipped build has an SBOM' }] },
];

// ordering rules: a station needs certain others before it on the line
const NEEDS = { unit: ['build'], integration: ['staging'], staging: ['build'], image: ['build'], imagescan: ['image'], sign: ['build'], sbom: ['build'], provenance: ['build'] };
export function lineProblems(line) {
  const out = [];
  line.forEach((s, i) => { for (const n of NEEDS[s.id] ?? []) if (!line.slice(0, i).some((x) => x.id === n)) out.push(`${STAGES[s.id].name} needs ${STAGES[n].name} before it.`); });
  return out;
}
export const costOf = (line) => line.reduce((a, s) => a + (COST[s.id] ?? 1) * s.workers, 0);

export function makeCommits(level, seed) {
  const r = rng(seed);
  return Array.from({ length: level.commits }, (_, i) => {
    const d = Object.entries(level.rates).filter(([, p]) => r() < p).map(([k]) => k);
    return { id: i, arrive: i * level.every, defects: new Set(d.includes('broken') ? ['broken'] : d), dice: Array.from({ length: 12 }, () => r()) };
  });
}

// run the line minute by minute; returns per-minute snapshots for the animation, and the results
export function simulate(level, line, seed = 42) {
  const commits = makeCommits(level, seed);
  const st = line.map((s) => ({ ...s, queue: [], busy: [], maxQ: 0, caught: 0, flaky: 0, worked: 0 }));
  const done = [], rejected = [], frames = [];
  let t = 0;
  const place = (c, idx) => { c.at = idx; if (idx >= st.length) arriveProd(c); else st[idx].queue.push(c); };
  const arriveProd = (c) => {
    if (level.signedOnly && !c.signed) { c.out = 'unsigned'; c.endT = t; rejected.push(c); return; }
    c.endT = t; done.push(c);
  };
  while (t < 600) {
    for (const c of commits) if (c.arrive === t) place(c, 0);
    // finish work, then start new work
    st.forEach((s, i) => {
      const fin = s.busy.filter((b) => b.until <= t);
      s.busy = s.busy.filter((b) => b.until > t);
      for (const { c } of fin) {
        const rule = CATCH[s.id] ?? {};
        let caught = null;
        for (const d of c.defects) if (rule[d] && c.dice[(i * 3 + Object.keys(DEFECTS).indexOf(d)) % 12] < rule[d]) { caught = d; break; }
        if (!caught && !c.defects.size && rule.flaky && c.dice[(i * 5 + 7) % 12] < rule.flaky) caught = 'flaky';
        if (s.id === 'sign') c.signed = true;
        if (s.id === 'sbom') c.sbom = true;
        if (caught) { c.out = caught; c.by = s.id; c.endT = t; rejected.push(c); caught === 'flaky' ? s.flaky++ : s.caught++; }
        else place(c, i + 1);
      }
      while (s.busy.length < s.workers && s.queue.length) { const c = s.queue.shift(); s.busy.push({ c, until: t + Math.max(1, STAGES[s.id].mins) }); s.worked++; }
      s.maxQ = Math.max(s.maxQ, s.queue.length);
    });
    frames.push({ t, st: st.map((s) => ({ q: s.queue.map((c) => c.id), b: s.busy.map((x) => x.c.id) })), done: done.map((c) => c.id), rej: rejected.map((c) => c.id) });
    if (done.length + rejected.length === commits.length) break;
    t++;
  }
  const good = commits.filter((c) => !c.defects.size);
  const escaped = done.filter((c) => c.defects.size);
  const byType = {};
  for (const c of escaped) for (const d of c.defects) byType[d] = (byType[d] ?? 0) + 1;
  const res = {
    t, shipped: done.length, escaped: escaped.length, byType, caught: rejected.filter((c) => c.out && c.out !== 'flaky' && c.out !== 'unsigned').length,
    flaky: rejected.filter((c) => c.out === 'flaky').length, unsigned: rejected.filter((c) => c.out === 'unsigned').length,
    lead: done.length ? Math.round(done.reduce((a, c) => a + (c.endT - c.arrive), 0) / done.length) : 0,
    maxQ: Math.max(0, ...st.map((s) => s.maxQ)), bottleneck: st.reduce((a, s) => (s.maxQ > (a?.maxQ ?? -1) ? s : a), null)?.id,
    shippedGood: good.length ? done.filter((c) => !c.defects.size).length / good.length : 1, sbomAll: done.every((c) => c.sbom),
    stations: st.map((s) => ({ id: s.id, maxQ: s.maxQ, caught: s.caught, flaky: s.flaky, worked: s.worked })),
  };
  res.goals = level.goals.map((g) => ({ ...g, ok: check(g, res) }));
  res.stars = res.goals.filter((g) => g.ok).length;
  return { res, frames, commits };
}
function check(g, r) {
  // shipping nothing would trivially ship no defects, so these goals need real output
  if (g.k === 'escaped') return r.shipped > 0 && r.escaped <= g.max;
  if (g.k === 'escapedOf') return r.shipped > 0 && [g.of].flat().reduce((a, d) => a + (r.byType[d] ?? 0), 0) <= g.max;
  if (g.k === 'time') return r.t <= g.max;
  if (g.k === 'lead') return r.shipped > 0 && r.lead <= g.max;
  if (g.k === 'queue') return r.maxQ <= g.max;
  if (g.k === 'shippedGood') return r.shippedGood >= g.min;
  if (g.k === 'has') return r.shipped > 0 && r.sbomAll;
  return false;
}
