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
// the Knowledge tree's branches (T4, Dec 2026; docs/RECURSION-TREE-NODES.md). The old chains above are the
// spines; these fork off them, cross between neighbors (bridges), and end in keystone pairs (group).
Object.assign(NODES, {
  // ⚡ Computational: hands (clicks) and scale (buildings, milestones)
  c_crit: { tree: 'computational', name: 'Lucky strike', cost: 3, after: 'c1', fx: { add: { clickCrit: 0.05 } }, desc: 'Each click has a 5% chance to count ×10.' },
  c_combo: { tree: 'computational', name: 'Flow state', cost: 10, after: 'c_crit', fx: { add: { combo: 0.1 } }, desc: 'Clicks less than half a second apart stack: +10% each, up to +200%. A pause starts over.' },
  c_feed: { tree: 'computational', name: 'Hands-on research', cost: 25, after: 'c_combo', fx: { add: { clickResearch: 1 } }, desc: 'Each click also gives one second’s worth of research.' },
  c_rack: { tree: 'computational', name: 'Rack density', cost: 20, after: 'c3', syn: [{ on: 'b:rack', per: 'datacenter', x: 0.02 }], desc: 'Server Racks +2% for every Data Center you own.' },
  c_tier: { tree: 'computational', name: 'Economies of scale', cost: 40, after: 'c3', fx: { add: { tierPay: 0.25 } }, desc: 'Building milestones (25, 50, 100…) multiply output ×2.25 instead of ×2.' },
  c_tier2: { tree: 'computational', name: 'Bulk discount', cost: 80, after: 'c_tier', fx: { mul: { tierAt: 0.85 } }, desc: 'Milestones come 15% sooner (21, 43, 85…).' },
  c_k1: { tree: 'computational', name: 'Hand-tuned', cost: 150, after: 'c_combo', group: 'comp', fx: { mul: { click: 25, compute: 0.7 }, add: { clickCrit: 0.05 } }, desc: 'Keystone. Clicks ×25 and critical clicks twice as likely; all other compute ×0.7.' },
  c_k2: { tree: 'computational', name: 'Hands off', cost: 150, after: 'c4', group: 'comp', noClick: true, fx: { mul: { compute: 3 } }, desc: 'Keystone. No clicking at all; compute ×3.' },
  // 🏭 Industrial: supply and power
  n_bulk: { tree: 'industrial', name: 'Bulk orders', cost: 5, after: 'n1', fx: { mul: { bulk: 0.85 } }, desc: 'Buying 10 or more at once costs 15% less.' },
  n_fab: { tree: 'industrial', name: 'Vertical integration', cost: 30, after: 'n1', fx: { mul: { 'b:fab': 2, 'b:foundry': 2 } }, desc: 'AI-designed Fabs and Self-designing Foundries ×2.' },
  n_solar: { tree: 'industrial', name: 'Panel subsidies', cost: 8, after: 'n2', fx: { mul: { 'cost:solar': 0.5, 'cost:robosolar': 0.5 } }, desc: 'Solar farms and Robot-built solar cost half.' },
  n_spare: { tree: 'industrial', name: 'Spare capacity', cost: 25, after: 'n3', when: 'spare', spare: 0.2, fx: { mul: { compute: 1.25 } }, desc: 'Compute ×1.25 while power has 20% headroom.' },
  n_grid: { tree: 'industrial', name: 'Grid operator', cost: 20, after: 'n2', fx: { mul: { 'autoAt:power': 0.4 } }, desc: 'Auto-power unlocks at 10 Knowledge earned instead of 25.' },
  n_k1: { tree: 'industrial', name: 'Brute force', cost: 120, after: 'n4', group: 'ind', fx: { mul: { build: 0.6, draw: 1.5 } }, desc: 'Keystone. Infrastructure 40% cheaper; power draw ×1.5.' },
  n_k2: { tree: 'industrial', name: 'Lean build', cost: 120, after: 'n_spare', group: 'ind', fx: { mul: { draw: 0.4, build: 1.2 } }, desc: 'Keystone. Power draw ×0.4; infrastructure 20% dearer.' },
  // 🤝 Humanist: goodwill and the news
  h_ubi: { tree: 'humanist', name: 'Basic income', cost: 30, after: 'h3', fx: { mul: { dispTrust: 0.5 } }, desc: 'Displacement costs half as much trust.' },
  h_good: { tree: 'humanist', name: 'Public goodwill', cost: 40, after: 'h2', when: 'trust', over: 80, fx: { mul: { capital: 1.5 } }, desc: 'Capital ×1.5 while trust is above 80.' },
  h_press: { tree: 'humanist', name: 'Good press', cost: 4, after: 'h1', fx: { mul: { eventGap: 0.8 } }, desc: 'Events come 20% more often.' },
  h_busy: { tree: 'humanist', name: 'Standing orders', cost: 12, after: 'h_press', fx: { mul: { 'autoAt:event': 0.5 } }, desc: 'Auto-decide unlocks at 25 Knowledge earned instead of 50.' },
  h_third: { tree: 'humanist', name: 'Calm hands', cost: 50, after: 'h_busy', fx: { mul: { trustLoss: 0.5 } }, desc: 'Trust lost to an event’s answer is halved.' },
  h_k1: { tree: 'humanist', name: 'Popular mandate', cost: 150, after: 'h_good', group: 'hum', fx: { add: { trustFloor: 35 }, mul: { capital: 0.7 } }, desc: 'Keystone. Trust never falls below 60; capital ×0.7.' },
  h_k2: { tree: 'humanist', name: 'Move fast', cost: 150, after: 'h4', group: 'hum', fx: { mul: { capital: 3 }, add: { trustDrift: 1 } }, desc: 'Keystone. Capital ×3; trust drifts down 1 a minute.' },
  // ⏳ Temporal: away (offline) and tempo (the shape of a run)
  t_sprint: { tree: 'temporal', resets: true, name: 'Fresh start', cost: 5, after: 't1', when: 'sprint', mins: 10, fx: { mul: { compute: 3 } }, desc: 'Compute ×3 for the first 10 minutes of a run. Resets with a Singularity.' },
  t_sprint2: { tree: 'temporal', resets: true, name: 'Long sprint', cost: 20, after: 't_sprint', fx: { add: { sprintMin: 10 } }, desc: 'Fresh start (and every other first-minutes bonus) lasts 10 minutes longer. Resets with a Singularity.' },
  t_back: { tree: 'temporal', resets: true, name: 'Welcome back', cost: 15, after: 't2', when: 'back', fx: { mul: { compute: 2 } }, desc: 'After time away, compute ×2 for as long as you were gone, up to 30 minutes. Resets with a Singularity.' },
  t_bloom: { tree: 'temporal', resets: true, name: 'Late bloomer', cost: 45, after: 't_sprint2', ramp: { on: 'compute', perMin: 0.01, max: 1 }, desc: 'Compute +1% for every minute of this run, up to +100%. Resets with a Singularity.' },
  t_patient: { tree: 'temporal', name: 'Patience', cost: 30, after: 't2', fx: { mul: { 'autoAt:distill': 0.5 } }, desc: 'Auto-distill unlocks at 40 Knowledge earned instead of 80.' },
  t_k1: { tree: 'temporal', name: 'Dreamer', cost: 150, after: 't4', group: 'tmp', offline: { rate: 1, hours: 8760 }, fx: { mul: { compute: 0.8 } }, desc: 'Keystone. Offline at full speed for up to a year; compute ×0.8.' },
  t_k2: { tree: 'temporal', resets: true, name: 'Present tense', cost: 150, after: 't_bloom', group: 'tmp', noOffline: true, fx: { mul: { compute: 1.5 } }, desc: 'Keystone. Compute ×1.5; nothing happens while the page is closed. Resets with a Singularity.' },
  // 🧠 Intellectual: study (research) and models (training)
  i_lit: { tree: 'intellectual', name: 'Literature review', cost: 3, after: 'i1', fx: { mul: { tech: 0.9 } }, desc: 'Breakthroughs cost 10% less research.' },
  i_eureka: { tree: 'intellectual', name: 'Eureka', cost: 25, after: 'i_lit', fx: { add: { eureka: 0.1 } }, desc: 'Each breakthrough has a 10% chance to make the next one free.' },
  i_assist: { tree: 'intellectual', name: 'Research assistant', cost: 12, after: 'i_lit', fx: { mul: { 'autoAt:research': 0.5 }, add: { smartResearch: 1 } }, desc: 'Auto-research unlocks at 5 Knowledge earned instead of 10, and picks the most output for the research, not the cheapest.' },
  i_scale: { tree: 'intellectual', name: 'Scaling laws', cost: 30, after: 'i2', syn: [{ on: 'compute', per: 'gen', x: 0.05 }], desc: 'Compute +5% for each model generation this run.' },
  i_lab: { tree: 'intellectual', name: 'Lab partnerships', cost: 40, after: 'i3', syn: [{ on: 'b:lab', per: 'theorem', x: 0.05 }], desc: 'Autonomous Labs +5% for every Theorem Engine you own.' },
  i_k1: { tree: 'intellectual', name: 'Theory first', cost: 150, after: 'i4', group: 'int', fx: { mul: { research: 4, compute: 0.75 } }, desc: 'Keystone. Research ×4; compute ×0.75.' },
  i_k2: { tree: 'intellectual', name: 'Applied research', cost: 150, after: 'i_scale', group: 'int', fx: { mul: { research: 0.5, compute: 2 } }, desc: 'Keystone. Research ×0.5; compute ×2.' },
  // bridges: each needs a node from both neighbors
  b_cn: { tree: 'computational', name: 'Overclocked racks', cost: 25, after: ['c3', 'n2'], fx: { mul: { 'b:datacenter': 1.5, 'b:campus': 1.5 } }, desc: 'Data Centers and Hyperscale Campuses ×1.5.' },
  b_nh: { tree: 'industrial', name: 'Fair automation', cost: 30, after: ['n3', 'h2'], fx: { mul: { 'b:factory': 1.5, disp: 0.85 } }, desc: 'Robotic Factories ×1.5; displacement ×0.85.' },
  b_ht: { tree: 'humanist', name: 'Local news', cost: 20, after: ['h2', 't2'], fx: { mul: { eventGap: 0.85 }, add: { trust: 5 } }, desc: 'Events come 15% more often; +5 trust.' },
  b_ti: { tree: 'intellectual', name: 'Morning reading', cost: 25, after: ['t2', 'i2'], when: 'sprint', mins: 20, fx: { mul: { research: 1.5 } }, desc: 'Research ×1.5 for the first 20 minutes of a run.' },
  b_ic: { tree: 'intellectual', name: 'Compiler research', cost: 30, after: ['i2', 'c3'], syn: [{ on: 'compute', per: 'tech', x: 0.02 }], desc: 'Compute +2% for every breakthrough researched this run.' },
});
// the Shards and Legacy trees' branches (T5, Dec 2026). Shards: momentum (carrying runs forward), reach
// (Ages IV–V) and ignition (Ages VI–VII). Legacy: memory (what a Migration keeps), stars and minds.
Object.assign(NODES, {
  x_inst2: { tree: 'expansionist', cur: 'shards', name: 'Second nature', cost: 4, after: 'x2', grant: ['c1', 'c2', 'i1', 'i2', 'n1', 'n2', 'h1', 'h2'], desc: 'Also owns Warm start, Distilled weights, Efficient silicon and Community ties, through every Singularity.' },
  x_kit: { tree: 'expansionist', cur: 'shards', name: 'Founding kit', cost: 6, after: 'x2', start: { b: { rack: 25, grid: 5 } }, desc: 'Every run starts with 25 Server Racks and 5 Grid contracts.' },
  x_comp: { tree: 'expansionist', cur: 'shards', name: 'Compound interest', cost: 8, after: 'x3', syn: [{ on: 'know', per: 'tech', x: 0.005 }], desc: 'Knowledge gain +0.5% for every breakthrough researched in the run you distill.' },
  x_gen5: { tree: 'expansionist', cur: 'shards', name: 'Born wiser', cost: 15, after: 'x4', start: { gen: 5 }, desc: 'Every run starts with model generation 5.' },
  x_mat: { tree: 'expansionist', cur: 'shards', name: 'Asteroid surveys', cost: 4, after: 'x3', fx: { mul: { materials: 1.5 } }, desc: 'Materials ×1.5.' },
  x_fail: { tree: 'expansionist', cur: 'shards', name: 'Hardened orbit', cost: 5, after: 'x_mat', fx: { mul: { fail: 0.5 } }, desc: 'Orbital failures halved.' },
  x_drone: { tree: 'expansionist', cur: 'shards', name: 'Drone swarms', cost: 6, after: 'x_fail', fx: { mul: { 'b:drones': 2 } }, desc: 'Repair Drones ×2.' },
  x_settle: { tree: 'expansionist', cur: 'shards', name: 'Cheap land', cost: 6, after: 'x_mat', fx: { mul: { settlecost: 0.6 } }, desc: 'Settling a world costs 40% less.' },
  x_lag: { tree: 'expansionist', cur: 'shards', name: 'Fast relays', cost: 8, after: 'x_settle', fx: { mul: { lag: 0.6 } }, desc: 'Light-lag effects ×0.6.' },
  x_ring: { tree: 'expansionist', cur: 'shards', name: 'Ring engineers', cost: 10, after: ['x_fail', 'x_settle'], fx: { mul: { ringcost: 0.5 } }, desc: 'Orbital Ring segments cost half.' },
  x_swarm: { tree: 'expansionist', cur: 'shards', name: 'Collector printing', cost: 10, any: ['x5', 'x_ring'], fx: { mul: { swarmcost: 0.5 } }, desc: 'Swarm collectors cost half.' },
  x_star: { tree: 'expansionist', cur: 'shards', name: 'Brighter star', cost: 14, after: 'x_swarm', fx: { mul: { star: 2 } }, desc: 'The star ceiling ×2.' },
  x_probe: { tree: 'expansionist', cur: 'shards', name: 'Fast probes', cost: 12, after: 'x_star', fx: { mul: { probe: 2 } }, desc: 'Probes spread twice as fast.' },
  x_bh: { tree: 'expansionist', cur: 'shards', name: 'Hawking accounts', cost: 14, after: 'x_star', fx: { mul: { bhDecay: 0.5 } }, desc: 'Black holes evaporate half as fast.' },
  x_gal: { tree: 'expansionist', cur: 'shards', name: 'Galactic charts', cost: 20, after: 'x_probe', fx: { mul: { galaxy: 2 } }, desc: 'In Age VII, what the galaxy adds to the ceiling ×2.' },
  x_hive: { tree: 'expansionist', cur: 'shards', name: 'Hive minds', cost: 16, after: 'x_gal', fx: { mul: { 'b:starhive': 2 } }, desc: 'Stellar Hives ×2.' },
  x_sim: { tree: 'expansionist', cur: 'shards', name: 'Sandbox', cost: 18, after: 'x_gal', fx: { mul: { 'cost:simciv': 0.7 } }, desc: 'Simulated Civilizations cost 30% less.' },
  x_k1: { tree: 'expansionist', cur: 'shards', name: 'Deep roots', cost: 25, after: 'x_comp', group: 'shard', fx: { mul: { know: 1.5, shardGain: 0.6 } }, desc: 'Keystone. Knowledge gain ×1.5; Shards from a Singularity ×0.6.' },
  x_k2: { tree: 'expansionist', cur: 'shards', name: 'Wide reach', cost: 25, after: 'x_ring', group: 'shard', fx: { mul: { matcost: 0.5, know: 0.7 } }, desc: 'Keystone. Everything bought with materials costs half; Knowledge gain ×0.7.' },
  f_grant: { tree: 'fundamental', cur: 'legacy', name: 'Instinct of ages', cost: 3, after: 'f1', grant: ['x1', 'x2', 'x3', 'x_inst2', 'x_kit', 'x_comp'], desc: 'Also owns Second nature, Founding kit and Compound interest, through every Great Migration.' },
  f_shard: { tree: 'fundamental', cur: 'legacy', name: 'Shard memory', cost: 3, after: 'f2', fx: { mul: { shardGain: 1.5 } }, desc: 'Shards from a Singularity ×1.5.' },
  f_wall: { tree: 'fundamental', cur: 'legacy', name: 'Endless data', cost: 6, after: 'f2', fx: { mul: { wall: 10 } }, desc: 'Data wall ×10.' },
  f_ring: { tree: 'fundamental', cur: 'legacy', name: 'Old ring', cost: 5, after: 'f3', fx: { add: { keepRing: 2 } }, desc: 'Two Orbital Ring segments survive each Singularity and Migration.' },
  f_layer: { tree: 'fundamental', cur: 'legacy', name: 'Heirloom shell', cost: 8, after: 'f_ring', fx: { add: { keepLayers: 1 } }, desc: 'The inner Matrioshka shell survives each Singularity and Migration.' },
  f_swarm: { tree: 'fundamental', cur: 'legacy', name: 'Inherited swarm', cost: 5, after: 'f3', fx: { add: { startSwarm: 10 } }, desc: 'Every cycle starts with 10 swarm collectors.' },
  f_star: { tree: 'fundamental', cur: 'legacy', name: 'Second sun', cost: 8, after: 'f_swarm', fx: { mul: { star: 3 } }, desc: 'The star ceiling ×3.' },
  f_yards: { tree: 'fundamental', cur: 'legacy', name: 'Shell yards', cost: 10, after: 'f_star', fx: { mul: { layercost: 0.5 } }, desc: 'Matrioshka shells cost half.' },
  f_hive: { tree: 'fundamental', cur: 'legacy', name: 'Hive song', cost: 8, after: 'f4', fx: { mul: { 'b:starhive': 3 } }, desc: 'Stellar Hives ×3.' },
  f_bh: { tree: 'fundamental', cur: 'legacy', name: 'Event horizon', cost: 10, after: 'f_hive', fx: { mul: { 'b:bhcore': 2, bhDecay: 0.5 } }, desc: 'Black-hole Computers ×2; black holes evaporate half as fast.' },
  f_sim: { tree: 'fundamental', cur: 'legacy', name: 'Nested worlds', cost: 12, after: 'f_bh', fx: { mul: { 'b:simciv': 2 } }, desc: 'Simulated Civilizations ×2.' },
  f_gal: { tree: 'fundamental', cur: 'legacy', name: 'Long charts', cost: 12, after: 'f_sim', fx: { mul: { galaxy: 2 } }, desc: 'In Age VII, what the galaxy adds to the ceiling ×2.' },
  f_depth: { tree: 'fundamental', cur: 'legacy', name: 'Remembered universes', cost: 15, repeat: 2.2, any: ['f_gal', 'f_yards'], fx: { mul: { know: 2 } }, desc: 'Knowledge gain ×2 per level.' },
  f_k1: { tree: 'fundamental', cur: 'legacy', name: 'Long memory', cost: 20, after: 'f_shard', group: 'legacy', fx: { mul: { legacyGain: 2, shardGain: 0.5 } }, desc: 'Keystone. Legacy from a Migration ×2; Shards ×0.5.' },
  f_k2: { tree: 'fundamental', cur: 'legacy', name: 'Short memory', cost: 20, after: 'f_shard', group: 'legacy', fx: { mul: { shardGain: 2, legacyGain: 0.6 } }, desc: 'Keystone. Shards from a Singularity ×2; Legacy ×0.6.' },
});
export const NODE_IDS = Object.keys(NODES);

// ── the shape of a tree (T2 of docs/RECURSION-TREE-PLAN.md)
// Prerequisites: `after` is one id or a list (all of them); `any` is a list (one of them is enough).
// `group`: nodes sharing a group are exclusive (the keystone pairs): owning one locks the others.
// `resets`: a Temporal node that goes with a Singularity like the other regions (Temporal nodes otherwise
//   stay). For the ones that add compute: kept, they'd boost every short run of the next cycle.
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
