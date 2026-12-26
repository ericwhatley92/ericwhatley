// balance-worker.js: long bot runs for the late-game balance (docs/recursion/RECURSION-BALANCE2-PLAN.md, B1), in a
// module worker so a 150-hour run doesn't freeze the page. Post { build, seed, hours }; it answers with a
// snapshot every played hour ({ type: 'hour', ... }) and the bot's milestone text at the end ({ type: 'done' }).
//   const w = new Worker('/js/recursion/test/balance-worker.js', { type: 'module' });
//   w.onmessage = (e) => console.log(e.data); w.postMessage({ build: 'greedy', seed: 1, hours: 150 });
import * as S from '../engine/sim.js';
import { run, treePlan } from './bot.js';
import { FILAMENTS, BEK, ENT, FADE } from '../content/ages.js';
import { BUILDINGS } from '../content/buildings.js';
import { TECH } from '../content/tech.js';
// tune: price trials without editing content, e.g. { 'FILAMENTS.cost': 3e65, 'BUILDINGS.filtap.cost': 1e64 }
const ROOTS = { FILAMENTS, BEK, ENT, FADE, BUILDINGS, TECH };
function applyTune(tune) {
  for (const [path, v] of Object.entries(tune ?? {})) { const k = path.split('.'); let o = ROOTS[k[0]]; for (const x of k.slice(1, -1)) o = o[x]; o[k.at(-1)] = v; }
}

// the builds: 'greedy' (every tree, best value first, resets eagerly) and 'leftopen', closer to how Eric
// played: the page left open (clicks for the first 10 minutes of each run, then acts every 30 s), and a Singularity only when it would
// triple the Shards; it never Migrates
export const PLANS = {
  greedy: () => treePlan('greedy'),
  baseline: () => treePlan('old'),
  leftopen: () => ({ ...treePlan('greedy'), cps: (t, s) => (s.t < 600 ? 3 : 0), every: 30, sparks: false, mig: false,
    singWhen: (s, g) => s.age < 7 && g >= Math.max(1, s.prestige.shardsAll * 3) }),
  // steady: greedy, distilling and Singularities as usual (they move the data wall), but no Migration, so
  // it keeps climbing the ages (Eric, 2026-12-11: distill and Singularity are how you push the wall)
  steady: () => ({ ...treePlan('greedy'), mig: false }),
  // V4's first try: no Migration, no Singularity once in Age V, no distill from Age VI on. It stalls walled
  // in Age VI (without a reset the wall doesn't move); kept to show that
  push: () => ({ ...treePlan('greedy'), mig: false,
    distillWhen: (s, k) => s.age < 6 && k >= Math.max(3, s.prestige.knowledgeAll * 0.5),
    singWhen: (s, g) => s.age < 5 && s.prestige.ring < 5 && g >= Math.max(1, s.prestige.shardsAll * 0.5) }),
};

export function snapshot(s, hour, log = []) {
  const P = s.prestige;
  return { hour, age: s.age, distills: P.distills, sings: P.sings, migrations: P.migrations,
    know: P.knowledge, knowAll: P.knowledgeAll, knowPending: S.knowledgePending(s),
    shards: P.shards, shardsAll: P.shardsAll, shardPending: S.shardGain(s),
    legacy: P.legacy, legacyAll: P.legacyAll, nodes: P.tree.length,
    compute: S.rates(s).compute, wall: S.dataWall(s), systems: P.systems ?? 0,
    reached: P.reached?.length ?? 0, ships: P.ships?.length ?? 0, relays: s.b.relay ?? 0, localmind: s.tech.includes('localmind'), materials: s.res.materials,
    // the Age VII goal's other two parts, and what pays for its research
    hawking: S.hawking(s), bhhot: s.ach.includes('bhhot'), galmind: s.tech.includes('galmind'), bhcore: s.b.bhcore ?? 0, research: s.res.research, researchRate: S.rates(s).research,
    // r11.0: the layers above, and Ages IX–X
    folds: s.multi.folds, uk: s.multi.ukAll, eras: s.trans.eras, axioms: s.trans.axiomsAll, depth: s.trans.depth, proof: s.tech.includes('theproof'),
    log: log.slice(-12).join(' / '),
    mrate: S.rates(s).materials, runT: s.t, bekSaving: S.bekSaving(s),
    demons: s.b.maxwell ?? 0, revc: s.b.revcomp ?? 0, taps: s.b.filtap ?? 0, embers: s.b.ember ?? 0, archives: s.b.archive ?? 0, revShare: S.revShare(s), filCost: S.filamentCost(s), bekCost: S.bekCost(s), star: S.starlightLeft?.(s),
    filaments: P.filaments, bek: P.bek, entropy: s.cosmos.entropy, entRate: S.entropyRate(s), dark: s.cosmos.dark, hold: s.cosmos.hold, ended: s.cosmos.ended,
    keys: (s.multi.keys ?? []).join(' '), nb: Object.values(s.b).reduce((a, n) => a + n, 0), draw: S.rates(s).draw, cap: S.rates(s).cap, flop: s.res.compute, trust: s.trust, ev: s.event?.id ?? null, conj: s.trans.conj?.id ?? null,
    techs: s.tech.filter((t) => ['cosmicweb', 'demons', 'reversible', 'universalmind', 'lastage', 'embers', 'archives', 'lastproof'].includes(t)).join(' ') };
}

self.onmessage = ({ data }) => {
  // state: start from a given state (e.g. a fixture's, to time one age) instead of a new game;
  // states: send the whole state with each hour too, to replay from any of them
  const { build = 'greedy', seed = 1, hours = 150, state = null, states = false, tune = null } = data;
  applyTune(tune);
  const plan = PLANS[build](), at = {}, log = [];
  const s = state ?? S.newState(seed), t0 = s.playT, started = Date.now();
  for (let h = 1; h <= hours; h++) {
    run(seed, 3600, { ...plan, state: s, at, log, t0 });
    self.postMessage({ type: 'hour', build, seed, ms: Date.now() - started, ...snapshot(s, h, log), ...(states ? { state: s } : {}) });
  }
  const last = run(seed, 0, { ...plan, state: s, at, log, t0 });
  self.postMessage({ type: 'done', build, seed, at, text: last.text.slice(0, 20000) });
};
