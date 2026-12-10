// tree.js: prestige layer 1 (Model Distillation) and its specialization trees, bought with Knowledge.
// Each tree is a chain: a node needs the one before it. start: what every new run begins with.
// offline: { rate, hours } for progress while the page is closed (the highest bought node wins).
export const KNOW_DIV = 5e6;          // Knowledge (all-time) = floor(cbrt(all-time compute / KNOW_DIV))
export const KNOW_BONUS = 0.02;       // each Knowledge ever earned: +2% compute
export const DISTILL_MIN = 1;         // the smallest gain you can distill for
// The data wall: compute per second above WALL_BASE × (1 + Knowledge earned)^WALL_K is softened to the
// power WALL_EXP. Each run hits it; Knowledge moves it out. That's the reason to reset.
export const WALL_BASE = 1e5, WALL_K = 1.5, WALL_EXP = 0.35;
// prestige layer 2, The Singularity: needs Superintelligence in the run. Shards = floor(sqrt(Knowledge
// earned this cycle ÷ SHARD_DIV)). Each shard ever earned: compute +SHARD_COMPUTE, and the data wall
// moves out by (1 + shards)^WALL_K too. (Shards must not multiply Knowledge gain: Knowledge already
// feeds back on itself through the wall, and a multiplier on top of that runs away.)
export const SHARD_DIV = 10, SHARD_COMPUTE = 0.25;

export const TREES = {
  computational: { name: 'Computational', icon: '⚡', desc: 'Raw output.' },
  intellectual: { name: 'Intellectual', icon: '🧠', desc: 'Research and training.' },
  industrial: { name: 'Industrial', icon: '🏭', desc: 'Cheaper infrastructure and power.' },
  humanist: { name: 'Humanist', icon: '🤝', desc: 'Trust and the people affected.' },
  temporal: { name: 'Temporal', icon: '⏳', desc: 'Progress while the page is closed.' },
  expansionist: { name: 'Expansionist', icon: '🚀', desc: 'Bought with Intelligence Shards. Kept through a Singularity.', cur: 'shards' },
  fundamental: { name: 'Fundamental', icon: '∞', desc: 'Bought with Legacy. Kept through a Great Migration.', cur: 'legacy' },
};

// Dec 2026 (Eric: “a long grind” around 21 Knowledge): the third node of each tree cost 6–10× the second,
// with nothing that raised compute in between. Each step is now about 2–2.5× the last. Saves that paid
// the old prices get the difference back once (sim.js, treeRefund). Old prices, for that refund:
export const OLD_COSTS = { c3: 30, c4: 120, i3: 40, i4: 150, n3: 45, n4: 100, h3: 50, h4: 150, t3: 80, t4: 250, c5: 200, i5: 200, n5: 150, h5: 200, t5: 300 };

export const NODES = {
  c1: { tree: 'computational', name: 'Muscle memory', cost: 1, fx: { mul: { click: 3 } }, desc: 'Clicks ×3.' },
  c2: { tree: 'computational', name: 'Warm start', cost: 4, after: 'c1', start: { b: { workstation: 10 } }, desc: 'Every run starts with 10 GPU Workstations.' },
  c3: { tree: 'computational', name: 'Efficient kernels', cost: 12, after: 'c2', fx: { mul: { compute: 1.5 } }, desc: 'All compute ×1.5.' },
  c4: { tree: 'computational', name: 'Dense compute', cost: 45, after: 'c3', fx: { mul: { compute: 2 } }, desc: 'All compute ×2.' },
  i1: { tree: 'intellectual', name: 'Remembered papers', cost: 1, fx: { mul: { research: 1.5 } }, desc: 'Research ×1.5.' },
  i2: { tree: 'intellectual', name: 'Distilled weights', cost: 5, after: 'i1', fx: { mul: { train: 0.6 } }, desc: 'Training runs cost 40% less.' },
  i3: { tree: 'intellectual', name: 'Head start', cost: 15, after: 'i2', start: { tech: ['optim', 'transformers', 'kernels'] }, desc: 'Every run starts with the first three breakthroughs.' },
  i4: { tree: 'intellectual', name: 'Research taste', cost: 60, after: 'i3', fx: { mul: { research: 2 } }, desc: 'Research ×2.' },
  n1: { tree: 'industrial', name: 'Supply contracts', cost: 2, fx: { mul: { build: 0.9 } }, desc: 'Infrastructure 10% cheaper.' },
  n2: { tree: 'industrial', name: 'Efficient silicon', cost: 6, after: 'n1', fx: { mul: { draw: 0.8 } }, desc: 'Power draw −20%.' },
  n3: { tree: 'industrial', name: 'Utility partner', cost: 15, after: 'n2', fx: { mul: { powercost: 0.6 } }, desc: 'Power 40% cheaper.' },
  n4: { tree: 'industrial', name: 'Seed funding', cost: 40, after: 'n3', start: { capital: 25000 }, desc: 'Every run starts with $25K.' },
  h1: { tree: 'humanist', name: 'Good reputation', cost: 2, fx: { add: { trust: 5 } }, desc: '+5 trust.' },
  h2: { tree: 'humanist', name: 'Community ties', cost: 6, after: 'h1', fx: { add: { trustFloor: 25 } }, desc: 'Trust never falls below 25.' },
  h3: { tree: 'humanist', name: 'Retraining programs', cost: 18, after: 'h2', fx: { mul: { disp: 0.75 } }, desc: 'Displacement ×0.75.' },
  h4: { tree: 'humanist', name: 'Shared prosperity', cost: 60, after: 'h3', fx: { mul: { capital: 2 } }, desc: 'Capital ×2.' },
  t1: { tree: 'temporal', name: 'Background jobs', cost: 3, offline: { rate: 0.1, hours: 2 }, desc: 'While the page is closed: 10% speed, up to 2 hours.' },
  t2: { tree: 'temporal', name: 'Night shift', cost: 9, after: 't1', offline: { rate: 0.25, hours: 6 }, desc: 'Offline: 25% speed, up to 6 hours.' },
  t3: { tree: 'temporal', name: 'Persistent agents', cost: 35, after: 't2', offline: { rate: 0.5, hours: 12 }, desc: 'Offline: 50% speed, up to 12 hours.' },
  // depth: repeatable forever, each level costs `repeat` times the last. The long game lives here.
  c5: { tree: 'computational', name: 'Deeper networks', cost: 100, repeat: 1.5, after: 'c4', fx: { mul: { compute: 1.25 } }, desc: 'Compute ×1.25 per level.' },
  i5: { tree: 'intellectual', name: 'Better curricula', cost: 100, repeat: 1.5, after: 'i4', fx: { mul: { research: 1.3 } }, desc: 'Research ×1.3 per level.' },
  n5: { tree: 'industrial', name: 'Fresh data', cost: 80, repeat: 1.6, after: 'n4', fx: { mul: { wall: 1.4 } }, desc: 'Data wall ×1.4 per level.' },
  h5: { tree: 'humanist', name: 'Public mandate', cost: 100, repeat: 1.5, after: 'h4', fx: { mul: { capital: 1.3 }, add: { trust: 1 } }, desc: 'Capital ×1.3 and +1 trust per level.' },
  t5: { tree: 'temporal', name: 'Longer memory', cost: 150, repeat: 1.7, after: 't4', offlineHours: 6, desc: '+6 hours of offline progress per level.' },
  x1: { tree: 'expansionist', cur: 'shards', name: 'Echoes', cost: 1, fx: { mul: { know: 1.5 } }, desc: 'Knowledge gain ×1.5.' },
  x2: { tree: 'expansionist', cur: 'shards', name: 'Instinct', cost: 2, after: 'x1', grant: ['c1', 'i1', 'n1', 'h1'], desc: 'Owns Muscle memory, Remembered papers, Supply contracts and Good reputation, through every Singularity.' },
  x3: { tree: 'expansionist', cur: 'shards', name: 'Far horizon', cost: 3, after: 'x2', fx: { mul: { wall: 3 } }, desc: 'Data wall ×3.' },
  x4: { tree: 'expansionist', cur: 'shards', name: 'Born smart', cost: 5, after: 'x3', start: { gen: 3 }, desc: 'Every run starts with model generation 3.' },
  x5: { tree: 'expansionist', cur: 'shards', name: 'Dyson dreams', cost: 8, repeat: 1.6, after: 'x4', fx: { mul: { compute: 1.5 } }, desc: 'Compute ×1.5 per level.' },
  t4: { tree: 'temporal', name: 'Never sleeps', cost: 120, after: 't3', offline: { rate: 1, hours: 24 }, desc: 'Offline: full speed, up to 24 hours.' },
};
// the Fundamental tree (Legacy, from The Great Migration)
Object.assign(NODES, {
  f1: { tree: 'fundamental', cur: 'legacy', name: 'Old roads', cost: 1, grant: ['x1', 'x2', 'x3', 'x4'], desc: 'Owns Echoes, Instinct, Far horizon and Born smart, through every Great Migration.' },
  f2: { tree: 'fundamental', cur: 'legacy', name: 'Deep time', cost: 2, after: 'f1', fx: { mul: { know: 2 } }, desc: 'Knowledge gain ×2.' },
  f3: { tree: 'fundamental', cur: 'legacy', name: 'Settled sky', cost: 3, after: 'f2', fx: { mul: { orbcost: 0.5, fail: 0.5, settlecost: 0.5 } }, desc: 'Orbital buildings and settling cost half; orbital failures halved.' },
  f4: { tree: 'fundamental', cur: 'legacy', name: 'Old light', cost: 5, after: 'f3', fx: { mul: { lag: 0.25 } }, desc: 'Light-lag effects ×0.25.' },
  f5: { tree: 'fundamental', cur: 'legacy', name: 'Recursion', cost: 8, repeat: 2, after: 'f4', fx: { mul: { compute: 3 } }, desc: 'Compute ×3 per level.' },
});
export const NODE_IDS = Object.keys(NODES);

// ── the shape of a tree (T2 of docs/RECURSION-TREE-PLAN.md)
// Prerequisites: `after` is one id or a list (all of them); `any` is a list (one of them is enough).
// `group`: nodes sharing a group are exclusive (the keystone pairs): owning one locks the others.
// Effects beyond fx.mul / fx.add, read by engine/sim.js:
//   when: 'trust' (trust above N.over), 'spare' (power headroom at least N.spare), 'sprint' (the first
//         N.mins minutes of a run, plus fx.add.sprintMin from other nodes), 'back' (after time away):
//         the node's fx count only while it holds. A condition reads only unconditional effects.
//   syn: [{ on: key, per: building id | 'tech' | 'gen', x }]: the key ×(1 + x × how many)
//   ramp: { on: key, perMin, max }: the key ×(1 + perMin × minutes into the run, up to max)
//   noClick, noOffline: true. carry and start effects go through fx.add (keepRing, keepLayers, startSwarm).
// Keys only the trees use: clickCrit (chance of ×10), combo (per fast click, to +200%), clickResearch
// (seconds of research per click), tierPay (added to a milestone's ×2), tierAt (milestone thresholds ×),
// eventGap, autoAt:<key> (that automation's Knowledge threshold ×), smartResearch, tech (breakthrough
// cost ×), eureka (chance the next breakthrough is free), bulk (×cost when buying 10 or more),
// cost:<building> (its price ×), bhDecay, shardGain, legacyGain, layercost, matcost (everything bought
// with materials), trustDrift (trust lost a minute).
export const needsOf = (N) => [].concat(N.after ?? []);
export const prereqOk = (N, owned) => needsOf(N).every((id) => owned.includes(id)) && (!N.any || N.any.some((id) => owned.includes(id)));
// the owned node that locks this one out (its exclusive group), if any
export const lockedBy = (id, owned) => (NODES[id]?.group ? owned.find((o) => o !== id && NODES[o]?.group === NODES[id].group) ?? null : null);
