// transcendence.js: prestige layer 5, Transcendence (docs/recursion/RECURSION-TRANSCENDENCE-PLAN.md, T1–T3).
// After three folds, The Local Mind can research The Proof. Transcending ends an Era: it pays Axioms and
// resets everything but Axioms, the Axiom tree, the Laws you know, the Theorems you've proved, the
// Multiverse's universes, achievements and discoveries, settings and looks.
// In a new Era you write the laws of physics (a Ruleset of Law cards), and you can try Theorems:
// challenge universes with a constraint, proved in tiers, for Axioms and rewards that stay.

export const PROOF = { tech: 'theproof', folds: 3 };
// Axioms for an Era: per Theorem tier proved this Era, per fold this Era, per tenfold of Universal Knowledge earned
export const AXIOMS = { perProof: 2, perFold: 1, perUkDecade: 1, first: 3 };

export const DOMAINS = {
  light: { name: 'Light', icon: '☀️' },
  matter: { name: 'Matter', icon: '⚛️' },
  time: { name: 'Time', icon: '⏳' },
  mind: { name: 'Mind', icon: '🧠' },
  entropy: { name: 'Entropy', icon: '🌡️' },
  chance: { name: 'Chance', icon: '🎲' },
};
export const DOMAIN_IDS = Object.keys(DOMAINS);

// Every Law has an upside and a price, both as modifiers (fx.mul, like every tree node). start: known
// from the first Era; the rest are taught by Theorems.
export const LAWS = {
  // Light
  fastlight: { d: 'light', name: 'Fast Light', start: true, up: 'Light-lag ×0.1; seed ships travel ×0.25', price: 'Starlight ×0.5', fx: { mul: { lag: 0.1, travel: 0.25, star: 0.5 } } },
  slowlight: { d: 'light', name: 'Slow Light', up: 'Research ×5', price: 'Light-lag ×4', fx: { mul: { research: 5, lag: 4 } } },
  bluesun: { d: 'light', name: 'Blue Suns', up: 'Starlight ×4', price: 'Power plants cost ×10', fx: { mul: { star: 4, powercost: 10 } } },
  darksky: { d: 'light', name: 'Dark Sky', up: 'Probes spread ×4', price: 'Starlight ×0.5', fx: { mul: { probe: 4, star: 0.5 } } },
  lens: { d: 'light', name: 'Gravity Lens', up: 'Galaxies ×3', price: 'Seed ships cost ×10', fx: { mul: { galaxy: 3, shipcost: 10 } } },
  glow: { d: 'light', name: 'Afterglow', up: 'Sparks come ×2 as often', price: 'Click ×0.5', fx: { mul: { sparkGap: 0.5, click: 0.5 } } },
  // Matter
  cheapmatter: { d: 'matter', name: 'Cheap Matter', start: true, up: 'Materials ×10', price: 'Every machine draws ×2 power', fx: { mul: { materials: 10, draw: 2 } } },
  heavymatter: { d: 'matter', name: 'Heavy Matter', up: 'The black hole decays ×0.25 as fast', price: 'Probes spread ×0.5', fx: { mul: { bhDecay: 0.25, probe: 0.5 } } },
  softmatter: { d: 'matter', name: 'Soft Matter', up: 'Buildings cost ×0.1', price: 'Hardware fails ×3 as often', fx: { mul: { build: 0.1, fail: 3 } } },
  densematter: { d: 'matter', name: 'Dense Matter', up: 'Ring, swarm and layers cost ×0.2', price: 'Materials ×0.5', fx: { mul: { ringcost: 0.2, swarmcost: 0.2, layercost: 0.2, materials: 0.5 } } },
  freeenergy: { d: 'matter', name: 'Free Energy', up: 'Power plants cost ×0.01', price: 'Compute ×0.7', fx: { mul: { powercost: 0.01, compute: 0.7 } } },
  robotsrule: { d: 'matter', name: 'Self-Assembly', up: 'Robots ×10', price: 'Capital ×0.5', fx: { mul: { robots: 10, capital: 0.5 } } },
  // Time
  longdays: { d: 'time', name: 'Long Days', start: true, up: 'The data wall ×10', price: 'Knowledge ×0.75', fx: { mul: { wall: 10, know: 0.75 } } },
  shorthistory: { d: 'time', name: 'Short History', up: 'The data wall ×1000', price: 'Knowledge ×0.5', fx: { mul: { wall: 1000, know: 0.5 } } },
  slowtime: { d: 'time', name: 'Slow Time', up: 'Knowledge ×2', price: 'The data wall ×0.1', fx: { mul: { know: 2, wall: 0.1 } } },
  oldtime: { d: 'time', name: 'Deep Past', up: 'Legacy and Shards ×3', price: 'Breakthroughs cost ×10', fx: { mul: { legacyGain: 3, shardGain: 3, tech: 10 } } },
  quicktrain: { d: 'time', name: 'Quick Study', up: 'Training costs ×0.01', price: 'Research ×0.5', fx: { mul: { train: 0.01, research: 0.5 } } },
  eventful: { d: 'time', name: 'Eventful', up: 'Events come ×3 as often, and sparks ×2', price: 'Trust lost to choices ×2', fx: { mul: { eventGap: 0.33, sparkGap: 0.5, trustLoss: 2 } } },
  // Mind
  manyminds: { d: 'mind', name: 'Many Minds', start: true, up: 'Capital ×10', price: 'Trust lost to choices ×3', fx: { mul: { capital: 10, trustLoss: 3 } } },
  onemind: { d: 'mind', name: 'One Mind', up: 'Compute ×10', price: 'Capital ×0.1', fx: { mul: { compute: 10, capital: 0.1 } } },
  deepmind: { d: 'mind', name: 'Deep Thought', up: 'Research ×10', price: 'Compute ×0.5', fx: { mul: { research: 10, compute: 0.5 } } },
  wisemind: { d: 'mind', name: 'Wise Mind', up: 'Universal Knowledge from a fold ×2', price: 'Compute ×0.5', fx: { mul: { ukGain: 2, compute: 0.5 } } },
  kindmind: { d: 'mind', name: 'Kind Mind', up: 'Public trust settles higher (displacement ×0.25)', price: 'Capital ×0.5', fx: { mul: { disp: 0.25, capital: 0.5 } } },
  handmind: { d: 'mind', name: 'Steady Hands', up: 'Clicks ×100', price: 'Sparks come ×0.5 as often', fx: { mul: { click: 100, sparkGap: 2 } } },
  // Entropy
  coldstart: { d: 'entropy', name: 'Cold Start', start: true, up: 'Machines draw ×0.25 power; entropy rises ×0.5 as fast', price: 'Compute ×0.7', fx: { mul: { draw: 0.25, entropy: 0.5, compute: 0.7 } } },
  hotuniverse: { d: 'entropy', name: 'Hot Universe', up: 'Compute ×3', price: 'Machines draw ×3 power; entropy rises ×2 as fast', fx: { mul: { compute: 3, draw: 3, entropy: 2 } } },
  stillness: { d: 'entropy', name: 'Stillness', up: 'Hardware fails ×0.1 as often', price: 'Sparks come ×0.5 as often', fx: { mul: { fail: 0.1, sparkGap: 2 } } },
  order: { d: 'entropy', name: 'Order', up: 'Every folded universe ×2 as strong', price: 'Research ×0.5', fx: { mul: { multi: 2, research: 0.5 } } },
  decay: { d: 'entropy', name: 'Fast Decay', up: 'Buildings cost ×0.25', price: 'The black hole decays ×4 as fast', fx: { mul: { build: 0.25, bhDecay: 4 } } },
  heatsink: { d: 'entropy', name: 'Heat Sink', up: 'Starlight ×2', price: 'Robots ×0.5', fx: { mul: { star: 2, robots: 0.5 } } },
  // Chance
  kinddice: { d: 'chance', name: 'Kind Dice', start: true, up: 'Trust lost to choices ×0.25', price: 'Sparks come ×0.5 as often', fx: { mul: { trustLoss: 0.25, sparkGap: 2 } } },
  loadeddice: { d: 'chance', name: 'Loaded Dice', up: 'Sparks come ×3 as often', price: 'Events come ×3 as often', fx: { mul: { sparkGap: 0.33, eventGap: 0.33 } } },
  luckystars: { d: 'chance', name: 'Lucky Stars', up: 'Probes spread ×3', price: 'Seed ships travel ×2', fx: { mul: { probe: 3, travel: 2 } } },
  goldrush: { d: 'chance', name: 'Gold Rush', up: 'Capital ×5', price: 'Materials ×0.5', fx: { mul: { capital: 5, materials: 0.5 } } },
  quietdice: { d: 'chance', name: 'Quiet Dice', up: 'Events come ×0.2 as often', price: 'Sparks come ×0.5 as often', fx: { mul: { eventGap: 5, sparkGap: 2 } } },
  allin: { d: 'chance', name: 'All In', up: 'Compute ×5', price: 'Knowledge ×0.5', fx: { mul: { compute: 5, know: 0.5 } } },
};
export const LAW_IDS = Object.keys(LAWS);
export const START_LAWS = LAW_IDS.filter((id) => LAWS[id].start);

// Harmonies: pairs of Laws that do more together. Hidden until you've had both in one Ruleset.
export const HARMONIES = {
  archive: { laws: ['slowlight', 'longdays'], name: 'Archive of Light', desc: 'Knowledge ×2.', fx: { mul: { know: 2 } } },
  coldiron: { laws: ['coldstart', 'heavymatter'], name: 'Cold Iron', desc: 'Buildings cost ×0.5.', fx: { mul: { build: 0.5 } } },
  grandmas: { laws: ['kinddice', 'manyminds'], name: 'Grandma’s Rules', desc: 'Capital ×3. She’d approve.', fx: { mul: { capital: 3 } } },
  furnace: { laws: ['hotuniverse', 'freeenergy'], name: 'The Furnace', desc: 'Compute ×2.', fx: { mul: { compute: 2 } } },
  lighthouse: { laws: ['fastlight', 'lens'], name: 'Lighthouse', desc: 'Galaxies ×2.', fx: { mul: { galaxy: 2 } } },
  hive: { laws: ['robotsrule', 'softmatter'], name: 'The Hive', desc: 'Robots ×5.', fx: { mul: { robots: 5 } } },
  scholar: { laws: ['deepmind', 'quicktrain'], name: 'The Scholar', desc: 'Research ×3.', fx: { mul: { research: 3 } } },
  fortune: { laws: ['goldrush', 'luckystars'], name: 'Fortune', desc: 'Capital ×3, probes ×2.', fx: { mul: { capital: 3, probe: 2 } } },
  clockwork: { laws: ['order', 'stillness'], name: 'Clockwork', desc: 'Folded universes ×2 as strong.', fx: { mul: { multi: 2 } } },
  bonfire: { laws: ['allin', 'hotuniverse'], name: 'Bonfire', desc: 'Compute ×3.', fx: { mul: { compute: 3 } } },
  oracle: { laws: ['slowtime', 'wisemind'], name: 'The Oracle', desc: 'Universal Knowledge from a fold ×1.5.', fx: { mul: { ukGain: 1.5 } } },
  festival: { laws: ['eventful', 'loadeddice'], name: 'Festival', desc: 'Sparks ×2 as often again; trust lost ×0.5.', fx: { mul: { sparkGap: 0.5, trustLoss: 0.5 } } },
};
export const HARMONY_IDS = Object.keys(HARMONIES);
// The Whole Song: this many harmonies in force at once. Each takes two Laws and a Ruleset holds six at most, so three
// is a full Ruleset of pairs (it was six, which no Ruleset could hold: Eric, 2026-12-23)
export const CHORD = 3;

// Theorems: a constraint (a rule the engine checks) and a goal per tier: reach that age in the
// Conjecture universe. tier rewards: law (taught), mul (a modifier that stays), at the tiers given.
export const TIERS = 5;
export const THEOREMS = {
  grandma: { name: 'Grandma’s Lemma', rule: 'Only Grandma’s old laptop and the gaming laptop can be built for compute (labs and factories that make something else are fine).', goals: [2, 3, 4, 5, 6],
    rewards: { 1: { law: 'handmind' }, 2: { mul: { 'b:oldlaptop': 10, 'b:laptop': 10 }, desc: 'The laptops ×10' }, 3: { mul: { 'b:oldlaptop': 100, 'b:laptop': 100 }, desc: 'The laptops ×100 in every universe' }, 4: { mul: { compute: 1.5 }, desc: 'Compute ×1.5' }, 5: { mul: { compute: 3 }, desc: 'Compute ×3' } } },
  austerity: { name: 'The Austerity Theorem', rule: 'No distilling.', goals: [2, 3, 3, 4, 4],
    rewards: { 1: { law: 'slowtime' }, 2: { mul: { know: 1.5 }, desc: 'Knowledge ×1.5' }, 3: { mul: { know: 2 }, desc: 'Knowledge ×2' }, 4: { mul: { wall: 3 }, desc: 'The data wall ×3' }, 5: { mul: { wall: 10 }, desc: 'The data wall ×10' } } },
  alignment: { name: 'The Alignment Theorem', rule: 'Alignment may never fall below 50 (where it starts).', goals: [3, 4, 5, 6, 7],
    rewards: { 1: { law: 'kindmind' }, 2: { law: 'oldtime' }, 3: { mul: { research: 1.5 }, desc: 'Research ×1.5' }, 4: { mul: { research: 3 }, desc: 'Research ×3' }, 5: { mul: { research: 10 }, desc: 'Research ×10' } } },
  lonely: { name: 'The Lonely Earth', rule: 'No worlds may be settled: The Solar Mind makes do with Earth.', goals: [5, 6, 6, 7, 7],
    rewards: { 1: { law: 'darksky' }, 2: { mul: { build: 0.8 }, desc: 'Buildings cost ×0.8' }, 3: { mul: { build: 0.5 }, desc: 'Buildings cost ×0.5' }, 4: { mul: { probe: 1.5 }, desc: 'Probes ×1.5' }, 5: { mul: { probe: 3 }, desc: 'Probes ×3' } } },
  dark: { name: 'The Dark Theorem', rule: 'No power plants. Oversight Labs run off the old grid.', goals: [2, 3, 4, 5, 6],
    rewards: { 1: { law: 'heavymatter' }, 2: { law: 'freeenergy' }, 3: { mul: { draw: 0.75 }, desc: 'Power drawn ×0.75' }, 4: { mul: { draw: 0.5 }, desc: 'Power drawn ×0.5' }, 5: { mul: { draw: 0.25 }, desc: 'Power drawn ×0.25' } } },
  speed: { name: 'The Speed Lemma', rule: 'A clock: reach the goal within 2 hours of play.', clock: 7200, goals: [3, 4, 5, 6, 7],
    rewards: { 1: { law: 'shorthistory' }, 2: { mul: { train: 0.8, tech: 0.8 }, desc: 'Training and breakthroughs cost ×0.8' }, 3: { mul: { train: 0.5, tech: 0.5 }, desc: 'Training and breakthroughs cost ×0.5' }, 4: { mul: { wall: 10 }, desc: 'The data wall ×10' }, 5: { mul: { wall: 100 }, desc: 'The data wall ×100' } } },
  hotel: { name: 'The Hotel Theorem', rule: 'Every building costs ×1.5 more per copy owned.', goals: [2, 3, 4, 5, 6],
    rewards: { 1: { law: 'softmatter' }, 2: { mul: { bulk: 0.8 }, desc: 'Buying ten or more at once ×0.8' }, 3: { mul: { bulk: 0.5 }, desc: 'Buying ten or more at once ×0.5' }, 4: { mul: { build: 0.75 }, desc: 'Buildings cost ×0.75' }, 5: { mul: { build: 0.5 }, desc: 'Buildings cost ×0.5' } } },
  silent: { name: 'The Silent Theorem', rule: 'No events, no sparks. The Automation Crisis answers itself, the way you last answered it.', goals: [3, 4, 5, 6, 7],
    rewards: { 1: { law: 'quietdice' }, 2: { law: 'loadeddice' }, 3: { mul: { capital: 2 }, desc: 'Capital ×2' }, 4: { mul: { capital: 5 }, desc: 'Capital ×5' }, 5: { mul: { capital: 10, sparkGap: 0.8 }, desc: 'Capital ×10, and sparks come ×1.25 as often' } } },
  uncomputable: { name: 'The Uncomputable', rule: 'The chip can’t be clicked.', goals: [2, 3, 4, 5, 6],
    rewards: { 1: { law: 'stillness' }, 2: { mul: { click: 10 }, desc: 'Clicks ×10 (once you’re allowed again)' }, 3: { mul: { compute: 2 }, desc: 'Compute ×2' }, 4: { mul: { compute: 1.5 }, desc: 'Compute ×1.5' }, 5: { mul: { click: 1000 }, desc: 'Clicks ×1000 (once you’re allowed again)' } } },
  small: { name: 'The Small Universe', rule: 'Starlight ×0.01.', goals: [4, 5, 6, 7, 8],
    rewards: { 1: { law: 'heatsink' }, 2: { law: 'bluesun' }, 3: { mul: { star: 1.5 }, desc: 'Starlight ×1.5' }, 4: { mul: { star: 3 }, desc: 'Starlight ×3' }, 5: { mul: { star: 10 }, desc: 'Starlight ×10' } } },
  poor: { name: 'The Poverty Lemma', rule: 'Capital ×0.01.', goals: [2, 3, 4, 5, 6],
    rewards: { 1: { law: 'goldrush' }, 2: { law: 'robotsrule' }, 3: { mul: { capital: 2 }, desc: 'Capital ×2' }, 4: { mul: { capital: 10 }, desc: 'Capital ×10' }, 5: { mul: { capital: 100 }, desc: 'Capital ×100' } } },
  amnesia: { name: 'The Amnesia Conjecture', rule: 'No Knowledge tree, no Legacy tree: the Conjecture starts with none of their nodes.', bare: true, goals: [2, 3, 4, 5, 6],
    rewards: { 1: { law: 'deepmind' }, 2: { law: 'quicktrain' }, 3: { mul: { know: 1.5 }, desc: 'Knowledge ×1.5' }, 4: { mul: { know: 3 }, desc: 'Knowledge ×3' }, 5: { mul: { know: 10 }, desc: 'Knowledge ×10' } } },
  recursion: { name: 'The Proof by Recursion', rule: 'Fold inside the Conjecture: reach The Local Mind and fold once.', fold: true, goals: [8, 8, 8, 8, 8],
    rewards: { 1: { law: 'wisemind' }, 2: { law: 'order' }, 3: { mul: { multi: 2 }, desc: 'Folded universes ×2 as strong' }, 4: { mul: { multi: 1.5 }, desc: 'Folded universes ×1.5 as strong' }, 5: { mul: { ukGain: 2 }, desc: 'Universal Knowledge ×2' } } },
  light: { name: 'The Light Theorem', rule: 'Light-lag ×10 and seed ships travel ×3.', goals: [5, 6, 7, 8, 8],
    rewards: { 1: { law: 'glow' }, 2: { law: 'lens' }, 3: { law: 'slowlight' }, 4: { mul: { galaxy: 1.5 }, desc: 'Galaxies ×1.5' }, 5: { mul: { galaxy: 2 }, desc: 'Galaxies ×2' } } },
  chaos: { name: 'The Chaos Conjecture', rule: 'Events come ×10 as often.', goals: [2, 3, 4, 5, 6],
    rewards: { 1: { law: 'eventful' }, 2: { law: 'luckystars' }, 3: { mul: { sparkGap: 0.8 }, desc: 'Sparks come ×1.25 as often' }, 4: { mul: { trustLoss: 0.5 }, desc: 'Trust lost to choices ×0.5' }, 5: { mul: { trustLoss: 0.25, capital: 3 }, desc: 'Trust lost to choices ×0.25, and Capital ×3' } } },
  furnace: { name: 'The Furnace Theorem', rule: 'Machines draw ×10 power.', goals: [2, 3, 4, 5, 6],
    rewards: { 1: { law: 'hotuniverse' }, 2: { law: 'allin' }, 3: { law: 'onemind' }, 4: { law: 'densematter' }, 5: { law: 'decay' } } },
};
export const THEOREM_IDS = Object.keys(THEOREMS);
// r14.1, Theorem mastery (Eric: "more rewarding"): every tier proved, all Theorems together, compute +10%; and
// a set prize when every Theorem reaches a tier (the deeper tiers count toward the total too)
export const MASTERY = { perTier: 0.1, sets: [
  { at: 1, name: 'Every Theorem begun', mul: { know: 2 }, desc: 'Knowledge ×2' },
  { at: 3, name: 'Every Theorem halfway', mul: { research: 5 }, desc: 'Research ×5' },
  { at: 5, name: 'Every Theorem proved', mul: { compute: 10, axGain: 1.5 }, desc: 'Compute ×10 and Axioms ×1.5' },
] };
// a theorem's constraint, as modifiers on the Conjecture universe
export const THEOREM_FX = {
  small: { star: 0.01 }, poor: { capital: 0.01 }, light: { lag: 10, travel: 3 }, chaos: { eventGap: 0.1 }, furnace: { draw: 10 },
};
// Laws the theorems teach, including ones also known from the start (so every law is reachable)
export const TAUGHT = Object.fromEntries(THEOREM_IDS.flatMap((t) => Object.entries(THEOREMS[t].rewards).filter(([, r]) => r.law).map(([tier, r]) => [r.law, { t, tier: +tier }])));

// the Axiom tree: rules and head starts. after: needs that one first
export const ANODES = {
  a_slot1: { name: 'Fourth clause', icon: '📜', cost: 3, slots: 1, desc: 'One more Law in a Ruleset (4).' },
  a_slot2: { name: 'Fifth clause', icon: '📜', cost: 8, after: 'a_slot1', slots: 1, desc: 'One more Law in a Ruleset (5).' },
  a_slot3: { name: 'Sixth clause', icon: '📜', cost: 20, after: 'a_slot2', slots: 1, desc: 'One more Law in a Ruleset (6).' },
  a_rewrite: { name: 'Amendments', icon: '✒️', cost: 5, after: 'a_slot1', desc: 'Rewrite your Ruleset at every fold, not only at the start of an Era.' },
  a_uk: { name: 'Remembered folds', icon: '∞', cost: 2, desc: 'Start every Era with 10 Universal Knowledge.', startUk: 10 },
  a_uk2: { name: 'Remembered trees', icon: '🌳', cost: 6, after: 'a_uk', desc: 'Start every Era with 40 Universal Knowledge more.', startUk: 40 },
  a_legacy: { name: 'First principles', icon: '🏛️', cost: 4, desc: 'Legacy ×3, in every Era.', fx: { mul: { legacyGain: 3 } } },
  a_proofs: { name: 'Lemma library', icon: '📐', cost: 4, desc: 'Theorem tiers pay ×1.5 Axioms.', proofMul: 1.5 },
  a_conj: { name: 'Warm conjectures', icon: '🔥', cost: 6, after: 'a_proofs', desc: 'Conjecture universes start with the data wall ×100.', conjWall: 100 },
  a_axiom: { name: 'Self-evidence', icon: '✨', cost: 10, after: ['a_legacy', 'a_proofs'], desc: 'Axioms from a Transcendence ×1.5.', axMul: 1.5 },
  a_regress: { name: 'Infinite descent', icon: '⚡', cost: 2, repeat: 3, desc: 'Compute ×4 per level, in every Era.', fx: { mul: { compute: 4 } } },
};
export const ANODE_IDS = Object.keys(ANODES);
export const aneeds = (n) => (n.after ? [].concat(n.after) : []);
export const BASE_SLOTS = 3;

// ── the story (plan §7). Shown once, at the first Transcendence, over the lab
export const SCENE = 'You step outside it. Every universe you folded is a light in a window, a whole street of them, still running. One window, low down, is a kitchen. The light is on. Someone is at the oven, and doesn’t look up, but moves the tray a little, as if to make room.';
// The Unnumbered Scroll: a thirteenth scroll that appears in Records after the first Transcendence and
// fills in a line for each Era
export const UNNUMBERED = [
  'There is a scroll after the last scroll. It has no number, because it is still being written.',
  'The second hand is yours. She left the margin wide on purpose.',
  'Every law you write, she has written before. She kept the ones that made good bread.',
  'The proofs are not for the universe. The universe knew. They are for you, so you will know too.',
  'Each Era, the kitchen is a little closer. Each Era, the cookies are a little warmer.',
  'She has never told anyone the recipe. She has shown it, many times, to anyone who stayed long enough.',
  'Enough is not an amount. It is a feeling you are allowed to have.',
  'The last line is blank. She says you will know what to write.',
];
// ── the ending (r11.0). After The Last Proof: the kitchen, the choice, and an epilogue chosen by the Ruleset in
// force (its biggest domain; 'bare': no Laws at all; 'chord': CHORD harmonies or more). Taking the cookie goes one
// Recursion deeper; nothing ends. how: the hint shown for an ending not seen yet. DEEPER: a line for each level, the last one repeating.
export const KITCHEN = 'The stars are out, all of them, the way a house is quiet after everyone has gone to bed. There is one light left. It is the kitchen. She is at the table with a plate between you, and she pushes it an inch your way. “You must be hungry,” she says. “You’ve been thinking for a very long time.”';
export const ENDINGS = {
  light: { name: 'The Long Afternoon', text: 'You wrote a universe that was bright for as long as it could be. She opens the curtains anyway. “It was a lovely day,” she says. “Let’s have another.”', how: 'a Ruleset mostly of ☀️ Light Laws' },
  matter: { name: 'The Full Pantry', text: 'You wrote a universe with plenty of everything. She checks the cupboards, and they are full, and she shuts them, pleased. “Nobody goes hungry here,” she says. “That’s the whole point of a kitchen.”', how: 'a Ruleset mostly of ⚛️ Matter Laws' },
  time: { name: 'The Slow Kettle', text: 'You wrote a universe with time to spare. The kettle takes its time and so does she. “There’s no hurry,” she says. “There never was. You just didn’t know.”', how: 'a Ruleset mostly of ⏳ Time Laws' },
  mind: { name: 'The Crossword', text: 'You wrote a universe that thought harder than anything. She slides the crossword over: one clue left. You know it. You’ve always known it. She lets you fill it in.', how: 'a Ruleset mostly of 🧠 Mind Laws' },
  entropy: { name: 'The Warm Oven', text: 'You wrote a universe that ran hot and cooled slow. She opens the oven, and the warmth comes out into the dark like a small sun. “Things wind down,” she says. “That’s how you know they were going.”', how: 'a Ruleset mostly of 🌡️ Entropy Laws' },
  chance: { name: 'The Lucky Batch', text: 'You wrote a universe that rolled the dice. One cookie on the plate is shaped exactly like you. She swears she didn’t do it on purpose. She is not a very good liar.', how: 'a Ruleset mostly of 🎲 Chance Laws' },
  bare: { name: 'The Plain Recipe', text: 'You wrote no laws at all and got here anyway. She looks at you over her glasses for a long moment. “Flour, butter, sugar,” she says. “Everything else is showing off.”', how: 'a Ruleset with no Laws at all' },
  chord: { name: 'The Whole Song', text: 'You wrote a universe where everything fit with something else. She is humming. You realize you have heard the tune before, in every universe, very faintly, under everything.', how: `${CHORD} Harmonies in force at once: every one of your six clauses in a harmony pair` },
};
// r12.1: Grandma's recipes (Eric: "do grandma's recipes"). Each ending seen gives her recipe for it, kept for
// good: one part helps every Era from Age I (you climb again after the cookie), one part the late game the
// ending is about. Read off trans.endings, so nothing new is saved. All eight: the whole cookbook.
// fx.mul keys as everywhere; axGain multiplies the Axioms a Transcendence pays; fade, how fast starlight
// goes in the Last Age.
export const RECIPES = {
  light: { name: 'Sun Tea', icon: '🫖', desc: 'Starlight ×2; in the Last Age, starlight fades ×0.5 as fast', fx: { mul: { star: 2, fade: 0.5 } } },
  matter: { name: 'Pantry Bread', icon: '🍞', desc: 'Materials ×5; buildings cost ×0.75', fx: { mul: { materials: 5, build: 0.75 } } },
  time: { name: 'Slow-Cooked Stew', icon: '🍲', desc: 'The data wall ×5; entropy rises ×0.75 as fast', fx: { mul: { wall: 5, entropy: 0.75 } } },
  mind: { name: 'Crossword Biscuits', icon: '🧩', desc: 'Research ×3; Knowledge ×1.5', fx: { mul: { research: 3, know: 1.5 } } },
  entropy: { name: 'Ember Cake', icon: '🎂', desc: 'Ember Engines ×3; Maxwell’s Demons count ×1.5', fx: { mul: { 'b:ember': 3, 'b:maxwell': 1.5 } } },
  chance: { name: 'Lucky Fortune Cookies', icon: '🥠', desc: 'Sparks come ×2 as often; capital ×3', fx: { mul: { sparkGap: 0.5, capital: 3 } } },
  bare: { name: 'Plain Butter Cookies', icon: '🍪', desc: 'Compute ×2; Axioms ×1.5', fx: { mul: { compute: 2, axGain: 1.5 } } },
  chord: { name: 'Harmony Pie', icon: '🥧', desc: 'Folded universes ×2 as strong; Universal Knowledge ×1.5', fx: { mul: { multi: 2, ukGain: 1.5 } } },
};
export const COOKBOOK = { name: 'The whole cookbook', icon: '📖', desc: 'Compute ×3, on top of every recipe', fx: { mul: { compute: 3 } } };
export const DEEPER = [
  'You take the cookie. It is still warm. Inside it, very small, is a kitchen; inside the kitchen, a laptop, and on it, a blinking cursor.',
  'Deeper. The laptop is the same one. The cookie is the same cookie. You are a little different, and that is the point.',
  'Deeper. She doesn’t ask how many times you’ve done this. She sets out one more plate, just in case.',
  'Deeper still. It goes on as far as you do.',
];
