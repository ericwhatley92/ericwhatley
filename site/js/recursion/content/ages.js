// ages.js: the seven ages, model names, training curve, policies and automation unlocks. Plain data.
import { mul, pow } from '../engine/big.js';
export const AGES = [
  null,
  { n: 1, name: 'The AI Age', year: 2027, goal: 'Train model generation 8 and research Generalization.' },
  { n: 2, name: 'The AGI Age', year: 2031, goal: 'Run 20 Autonomous Labs, answer the Automation Crisis, and research Recursive self-improvement.' },
  { n: 3, name: 'The Superintelligence Age', year: 2036, goal: 'Run 10 Oversight Labs, keep alignment at 60 or more, and research Superintelligence.' },
  { n: 4, name: 'The Orbital Age', year: 2045, goal: 'Complete all five segments of the Orbital Ring.' },
  { n: 5, name: 'The Interplanetary Age', year: 2070, goal: 'Settle Mercury, Mars, Europa and Titan, and research The Solar Mind.' },
  { n: 6, name: 'The Stellar Age', year: 2200, goal: 'Capture half the Sun’s light with the Dyson swarm, complete all four Matrioshka layers, and research The Stellar Mind.' },
  { n: 7, name: 'The Cosmic Age', year: 3000, goal: 'Spread to a billion star systems, run a black hole at Hawking ×10, and research The Galactic Mind.' },
  { n: 8, name: 'The Intergalactic Age', year: 100000, goal: 'Reach ten galaxies with seed ships, run 20 Galactic Relays, and research The Local Mind.' },
  // r11.0, after a Transcendence (docs/recursion/RECURSION-TRANSCENDENCE-PLAN.md, Build 2)
  { n: 9, name: 'The Universal Age', year: 1000000000, goal: 'Wire all twelve filaments of the cosmic web, complete the Bekenstein Engine, and research The Universal Mind.' },
  { n: 10, name: 'The Last Age', year: 100000000000000, goal: 'Hold entropy under 99% for an hour as the stars go out, and research The Last Proof.' },
];
export const MAX_AGE_V1 = 10;   // the last age that is built so far
// ── Ages IX–X. Filaments of the cosmic web: twelve to wire, priced in compute, each ×1.5 the ceiling (and
// Filament Taps +2% each per filament). The Bekenstein Engine: five stages, each ×4 the ceiling.
export const FILAMENTS = { n: 12, cost: 1e64, grow: 2.5, ceil: 1.5, tap: 0.02 };   // r11.1 prices from the bot (were 1e59 ×3: all twelve in an hour)
export const FILAMENT_NAMES = ['Sculptor Wall', 'Great Wall', 'Pisces–Cetus', 'Hercules', 'Laniakea', 'Perseus–Pisces', 'Shapley', 'Boötes rim', 'Sloan Wall', 'Horologium', 'Giant Arc', 'The far wall'];
export const BEK = { stages: ['The event shell', 'The bound', 'The hologram', 'The last bit', 'The whole sky'], cost: 1e9, grow: 60, ceil: 4 };   // materials; r11.1: each stage needs a deeper run (were 1e18 ×10: out of reach)
// Entropy (0–100%), from the Universal Age on: it rises with the log of compute a second (Maxwell's Demons
// ×0.95 each; Reversible Computers' share adds none; ×3 in the Last Age). At 100%: heat death, a fold.
export const ENT = { k: 1.6e-4, demon: 0.95, demonMin: 0.25, rev: 0.02, revMax: 0.75, last: 3, max: 100, hold: 99, holdFor: 3600 };
// the Last Age: starlight halves every hour of the age (floor 1%); each Ember Engine gives back 3% of what's gone
export const FADE = { half: 3600, floor: 0.01, ember: 0.03 };

// ── Age IV: the Orbital Ring megaproject, built in segments from materials. Each segment: compute ×1.5
// and data wall ×2. All five is the Age IV goal.
export const RING = [
  { name: 'Anchor station', cost: 1e3 }, { name: 'First arc', cost: 8e3 }, { name: 'Half ring', cost: 5e4 },
  { name: 'Three-quarter ring', cost: 3e5 }, { name: 'The Orbital Ring', cost: 1.5e6 },
];
export const RING_FX = { compute: 1.5, wall: 2 };
// The Ring is built across runs: segments stay through distillations and go with The Singularity.
export const RING_SHARDS = 0.1;   // each segment: Singularity Shards +10%
// launch windows (game time, Age IV): every LAUNCH_EVERY seconds a window opens for LAUNCH_OPEN; orbital
// buildings cost half inside one. A discount to time, never a gate.
export const LAUNCH_EVERY = 600, LAUNCH_OPEN = 120;
export const FAIL_BASE = 0.35;   // share of orbital hardware down to radiation, before drones and tech

// ── Age V: four worlds, one trait each. Settling costs materials (a colony ship); settled worlds stay
// through distillations, like the Ring, and are lost at a Singularity. Light-lag: a world's
// output doesn't change at once; after you add colonies, the new output arrives over `lag` game seconds
// (it eases in), so far worlds reward planning ahead.
export const WORLDS = {
  mars: { name: 'Mars', settle: 1.5e6, lag: 120, trait: 'Factories: makes materials.', icon: 'rock' },
  mercury: { name: 'Mercury', settle: 1e7, lag: 20, trait: 'Endless sunlight: compute.', icon: 'sun' },
  europa: { name: 'Europa', settle: 4e7, lag: 300, trait: 'An ocean under ice, the best cooling there is: compute.', icon: 'moon' },
  titan: { name: 'Titan', settle: 2e8, lag: 480, trait: 'Rich chemistry, strange labs: research.', icon: 'atom' },
};
export const WORLD_IDS = Object.keys(WORLDS);
// The Great Migration (prestige layer 3): Legacy = floor(log2(1 + Shards earned this era ÷ LEGACY_DIV)).
// The logarithm is the brake on the Shard snowball: a thousand times the Shards is only ten more Legacy.
export const LEGACY_DIV = 100, LEGACY_SHARDS = 0.25;   // each Legacy ever earned: Shards +25%

// ── training: generation n costs TRAIN_BASE × TRAIN_GROWTH^n compute; the newest model sets the rates
export const TRAIN_BASE = 250, TRAIN_GROWTH = 4.5;
export const MODEL_CAPITAL = (gen) => (gen ? mul(1.2, pow(3, gen - 1)) : 0);     // $/s (a Big past 1e300: engine/big.js)
export const MODEL_RESEARCH = (gen) => (gen ? mul(0.15, pow(2.6, gen - 1)) : 0); // research/s
export const MODEL_COMPUTE = (gen) => 1 + 0.3 * gen;   // smarter models schedule the hardware better: compute ×
const NAMES = ['Echo', 'Chatter', 'Scribe', 'Muse', 'Sage', 'Oracle', 'Polymath', 'Atlas', 'Meridian', 'Zenith',
  'Prometheus', 'Daedalus', 'Archimedes', 'Noether', 'Lovelace', 'Hopper', 'Ramanujan', 'Euclid', 'Gauss', 'Hypatia'];
export const modelName = (gen) => (gen < 1 ? 'none yet' : gen <= NAMES.length ? `${NAMES[gen - 1]}-${gen}` : `Model-${gen}`);

// ── policies: lasting answers to civilization events
export const POLICIES = {
  ubi: { name: 'Universal basic income', fx: { mul: { capital: 0.8, dispTrust: 0.15 } },
    desc: 'Capital ×0.8. Displacement barely hurts trust.' },
  accelerate: { name: 'Full acceleration', fx: { mul: { compute: 1.5, dispTrust: 1.4 } },
    desc: 'Compute ×1.5. Displacement hurts trust 40% more.' },
  augment: { name: 'Human augmentation', fx: { mul: { disp: 0.6 } },
    desc: 'Displacement ×0.6. Unlocks Neural interfaces.' },
  postscarcity: { name: 'Post-scarcity economy', fx: { mul: { capital: 1.5, dispTrust: 0 }, add: { trust: 10 } },
    desc: 'Capital ×1.5, +10 trust, and displacement no longer hurts trust.' },
  openweights: { name: 'Open weights', fx: { mul: { capital: 0.9 }, add: { trust: 6 } },
    desc: 'Older models are public. Capital ×0.9, +6 trust.' },
  closed: { name: 'Closed weights', fx: { mul: { capital: 1.1 }, add: { trust: -4 } },
    desc: 'Capital ×1.1, −4 trust.' },
  safety: { name: 'Published safety framework', fx: { add: { trust: 5 }, mul: { train: 1.05 } },
    desc: '+5 trust; training costs 5% more for the evaluations.' },
  watermark: { name: 'Watermarked outputs', fx: { add: { trust: 4 } }, desc: '+4 trust.' },
  rights: { name: 'Model welfare charter', fx: { add: { trust: 5 }, mul: { capital: 0.95 } },
    desc: '+5 trust, capital ×0.95.' },
  treaty: { name: 'Compute treaty', fx: { add: { trust: 10 }, mul: { compute: 0.9 } },
    desc: '+10 trust, compute ×0.9.' },
  unboard: { name: 'Global oversight board', fx: { add: { trust: 6, align: 10 }, mul: { compute: 0.9 } },
    desc: '+10 alignment, +6 trust, compute ×0.9.' },
  worlds: { name: 'Simulated worlds', fx: { mul: { wall: 2 }, add: { align: -5 } },
    desc: 'Data wall ×2, −5 alignment.' },
  sharegal: { name: 'A shared galaxy', fx: { add: { trust: 8 }, mul: { galaxy: 0.8 } }, desc: '+8 trust, galactic ceiling ×0.8.' },
  earthgap: { name: 'Earth’s share of the light', fx: { add: { trust: 8 }, mul: { star: 0.85 } }, desc: '+8 trust, star ceiling ×0.85.' },
  marsvote: { name: 'Martian self-rule', fx: { add: { trust: 6 }, mul: { 'b:marsfab': 0.8 } }, desc: '+6 trust, Mars Foundries ×0.8.' },
  lunartreaty: { name: 'Lunar treaty', fx: { add: { trust: 8 }, mul: { materials: 0.85 } },
    desc: '+8 trust, materials ×0.85.' },
  honesty: { name: 'Honesty training', fx: { mul: { train: 1.3 }, add: { align: 12 } },
    desc: 'Training costs 30% more; +12 alignment.' },
};

// ── automation: unlocked by the number of distillations (kept forever)
// Automation unlocks with Knowledge earned, all time (know), so it can't be rushed by distilling at every
// single point; `at` is the old distillation count, kept only so older saves keep what they had unlocked.
export const AUTOMATION = [
  { key: 'buy', at: 1, know: 1, name: 'Auto-buy infrastructure', desc: 'Buys the best-value infrastructure you can afford, keeping the reserve you set.' },
  { key: 'train', at: 2, know: 5, name: 'Auto-train', desc: 'Starts the next training run once it costs no more than the share of your compute you set.' },
  { key: 'research', at: 3, know: 10, name: 'Auto-research', desc: 'Researches the cheapest available breakthrough.' },
  { key: 'power', at: 5, know: 25, name: 'Auto-power', desc: 'Buys power whenever draw passes 90% of capacity. Beyond that it builds the spare capacity you set (spare capacity overclocks: 50% spare is the full +25%), spending at most the share of your capital you set each second. Always the cheapest megawatt. Gas turbines cost public trust, so it buys them only while trust would still settle above 60 (where its capital bonus starts) with the most gas can take off it: 15.' },
  { key: 'shop', at: 6, know: 35, name: 'Auto-invest', desc: 'Buys the cheapest venture in the shop with spare capital: what’s left after power when it runs short, the next breakthrough that costs capital (once you have half its price), and Auto-power’s share. It buys once a venture costs no more than the share of that spare capital you set.' },
  { key: 'upgrades', at: 4, know: 15, name: 'Auto-upgrade', desc: 'Buys the cheapest upgrade on the shelf once it costs no more than the share of your compute you set.' },
  { key: 'event', at: 8, know: 50, name: 'Auto-decide', desc: 'Answers an event the way you did last time, if that choice is still open.' },
  { key: 'distill', at: 10, know: 80, name: 'Auto-distill', desc: 'Distills once the Knowledge gain reaches the multiple you set of what you have, then (unless you switch it off) at the best moment after that: the most Knowledge per minute.' },
  { key: 'colonize', mig: 1, name: 'Auto-colonize', desc: 'Settles worlds, builds the Orbital Ring and the Matrioshka layers, and launches swarm collectors, as soon as you have the materials.' },
  { key: 'tree', sing: 1, name: 'Auto-specialize', desc: 'After any reset (a Singularity, a Migration, a fold, a Transcendence), rebuys the specialization nodes you’ve owned, in the order you first bought them, up to the most levels you’ve had. Then whatever’s left goes into your levelled nodes, the cheapest next level first, so they rise about evenly.' },
];

// ── Age VI: the Stellar Age. The star's output becomes the ceiling (the brake Age V lacked: in late
// cycles Shards pushed compute past anything a price could gate).
// The Dyson swarm: collectors launched with materials, each costing SWARM.grow× the last. They capture a
// share of the Sun's light, 1 − e^(−n/k): the Age VI computers run on it, and it sets the ceiling.
// Like the worlds, the swarm stays through distillations and goes with The Singularity.
export const SWARM = { cost: 1e9, grow: 1.12, k: 30 };
export const SWARM_HALF = 21;   // collectors for half the light: ⌈k·ln 2⌉
// The ceiling: in the Stellar Age, compute eases toward STAR_FLOP × (STAR_FLOOR + captured share) ×
// what the layers and breakthroughs add: out = cap × (1 − e^(−raw/cap)). Well under it, nothing changes;
// past it, more of anything else barely helps. Only collectors and layers move it.
// Scaled from the bot (hour 41, seed 1): it reached the Stellar Age with ~1e50 FLOP/s uncapped, so the floor
// sits just above that (arriving costs the strongest runs at most ~13%) and the fully built ceiling is ~1e55.
export const STAR_FLOP = 1e52, STAR_FLOOR = 0.1;
// Matrioshka layers: four nested shells around the Sun, a megaproject like the Ring, built with materials.
// Each: star ceiling ×4 and data wall ×2 in the Stellar Age, and +25% Legacy from the next Migration.
export const LAYERS = [
  { name: 'The inner shell', cost: 3e9 }, { name: 'The second shell', cost: 3e10 },
  { name: 'The third shell', cost: 3e11 }, { name: 'The cold outer shell', cost: 3e12 },
];
export const LAYER_FX = { star: 4, wall: 2 }, LAYER_LEGACY = 0.25;

// ── Age VII: the Cosmic Age. The galaxy becomes the ceiling, a black hole becomes the furnace.
// Probes: self-replicating, they spread on their own: systems grow as r·N·(1 − N/GALAXY) per second, in the
// Cosmic Age only. Launching probes (materials, each PROBE.grow× the last) seeds more systems; breakthroughs
// speed the replication. The ceiling: the star's, × (1 + systems)^GAL_EXP. Like the swarm, systems stay
// through distillations and go with The Singularity.
export const GALAXY = 1e11, GAL_EXP = 0.5, GAL_GOAL = 1e9;
export const PROBE = { cost: 1e10, grow: 1.6, r: 1 / 2400 };
// Stellar Hives (each: probes spread HIVE_PROBE faster) build probes in every system they reach.
export const HIVE_PROBE = 0.02;
// The black hole: made from materials at BH.seed mass. Hawking radiation runs hotter as it shrinks,
// (seed / mass)², and it evaporates faster too: mass falls by BH.evap / mass² a second. Feed it (+1 mass for
// BH.feedSec seconds of your compute: compute regrows in seconds each run, materials don't) to keep it small and
// alive. Under mass 1 it's gone in a flash: BH.flash seconds of compute at once. It freezes outside the Cosmic
// Age, stays through distillations and goes with The Singularity.
// Black-hole Computers turn its Hawking power into headroom: each, ceiling + BH.ceil × Hawking.
export const BH = { seed: 10, evap: 0.2, make: 2e10, feedSec: 5, flash: 600, hot: 10, max: 50, ceil: 0.02 };

// ── Age VIII: the Intergalactic Age. The Local Group becomes the ceiling. Seed ships (materials, each
// SHIP.grow× the last, one per galaxy) cross to the neighbors; a ship arrives after its galaxy's travel
// time (play time, so offline counts; research and Seed-ship Yards shorten it). Each galaxy reached adds its
// stars to the ceiling, × (1 + stars reached ÷ GALAXY)^LG_EXP, and its trait. Ships and galaxies stay through
// distillations and go with The Singularity, like the probes.
export const SHIP = { cost: 1e13, grow: 1.8 };
export const LG_EXP = 1.5, LG_GOAL = 10;
export const YARD_TRAVEL = 0.03;    // each Seed-ship Yard: travel 3% faster
export const RELAY_CEIL = 0.01;     // each Galactic Relay: ceiling +1% per galaxy reached
// travel in play seconds (Andromeda: 10 hours before research); fx are multipliers while reached (mul keys, like a breakthrough's)
export const GALAXIES = {
  sagittarius: { name: 'Sagittarius Dwarf', stars: 1e8, travel: 2400, trait: 'Closest of all, and already falling into ours: materials ×2.', fx: { materials: 2 } },
  canis: { name: 'Canis Major Dwarf', stars: 1e9, travel: 3600, trait: 'Old stars, easy to copy: probes spread ×1.5 faster.', fx: { probe: 1.5 } },
  lmc: { name: 'Large Magellanic Cloud', stars: 3e10, travel: 7200, trait: 'Big and close: ceiling ×2.', fx: { local: 2 } },
  smc: { name: 'Small Magellanic Cloud', stars: 7e9, travel: 8400, trait: 'Strange young stars to study: research ×2.', fx: { research: 2 } },
  draco: { name: 'Draco Dwarf', stars: 3e8, travel: 6000, trait: 'Mostly dark matter, and data nobody has seen: data wall ×2.', fx: { wall: 2 } },
  sculptor: { name: 'Sculptor Dwarf', stars: 2e8, travel: 7200, trait: 'A waypoint: seed ships travel ×0.8.', fx: { travel: 0.8 } },
  fornax: { name: 'Fornax Dwarf', stars: 4e8, travel: 9600, trait: 'Six globular clusters to mine: materials ×2.', fx: { materials: 2 } },
  leo1: { name: 'Leo I', stars: 3e8, travel: 12000, trait: 'Fast and far, an outside view: research ×1.5.', fx: { research: 1.5 } },
  barnard: { name: 'Barnard’s Galaxy', stars: 1e9, travel: 16800, trait: 'Quiet and stable: ceiling ×1.5.', fx: { local: 1.5 } },
  ic10: { name: 'IC 10', stars: 1e9, travel: 19200, trait: 'A starburst, stars forming everywhere: probes spread ×1.5 faster.', fx: { probe: 1.5 } },
  triangulum: { name: 'Triangulum', stars: 4e10, travel: 24000, trait: 'The third-largest in the group: ceiling ×3.', fx: { local: 3 } },
  andromeda: { name: 'Andromeda', stars: 1e12, travel: 36000, trait: 'A trillion stars, bigger than ours: ceiling ×5 and compute ×2.', fx: { local: 5, compute: 2 } },
};
export const GALAXY_IDS = Object.keys(GALAXIES);
