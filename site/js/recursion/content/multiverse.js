// multiverse.js: prestige layer 4, Universal Recursion (docs/RECURSION-BALANCE2-PLAN.md, N1–N3).
// Once The Local Mind is awake you can fold the universe: everything starts over in 2027 in a new
// universe (a new seed), and the old one keeps running as a card in the Multiverse. Each fold pays
// Universal Knowledge (UK); folded universes keep making a little of it, or boost the new one, by focus.
// Kept through a fold: achievements and discoveries (and so the trophies), the Legacy tree, the
// Multiverse itself, settings and looks. Everything else starts over, Legacy to spend included.

// UK for a fold: FOLD.base + per galaxy reached + per tenfold of Legacy ever earned (this era), × ukGain
export const FOLD = { base: 3, perGalaxy: 0.5, perLegacyDecade: 2 };
// a folded universe's power: 1 + galaxies reached ÷ 4 when it was folded (× the 'multi' modifier)
export const UNI_POWER = 0.25;
// what a folded universe does, by its focus. uk: UK an hour per power; the rest: × (1 + per × power)
// on the current universe's key, all the time
export const FOCUS = {
  uk: { name: 'Universal Knowledge', icon: '∞', desc: 'Keeps thinking, slowly: Universal Knowledge an hour.', rate: 0.1 },
  compute: { name: 'Compute', icon: '⚡', desc: 'Lends its compute to this universe.', key: 'compute', per: 0.5 },
  research: { name: 'Research', icon: '🔬', desc: 'Shares its research with this universe.', key: 'research', per: 0.5 },
  know: { name: 'Knowledge', icon: '📚', desc: 'Remembers for you: more Knowledge from every distillation.', key: 'know', per: 0.25 },
};
export const FOCUS_IDS = Object.keys(FOCUS);
export const MAX_WORLDS = 64;

// the Universal Knowledge tree: small and slow, rules more than numbers. after: needs that one first
export const UNODES = {
  u_know: { name: 'Cosmic memory', icon: '📚', cost: 1, fx: { mul: { know: 2 } }, desc: 'Knowledge ×2, in every universe from now on.' },
  u_shard: { name: 'Old light', icon: '💎', cost: 2, after: 'u_know', fx: { mul: { shardGain: 2 } }, desc: 'Shards from a Singularity ×2.' },
  u_legacy: { name: 'Deep time', icon: '🏛️', cost: 4, after: 'u_shard', fx: { mul: { legacyGain: 2 } }, desc: 'Legacy from a Migration ×2.' },
  u_many: { name: 'Many worlds', icon: '🌌', cost: 2, fx: { mul: { multi: 2 } }, desc: 'Every folded universe ×2 as strong.' },
  u_wall: { name: 'Shortcut', icon: '🧱', cost: 3, after: 'u_many', fx: { mul: { wall: 100 } }, desc: 'The data wall ×100: the first ages go by fast.' },
  u_ships: { name: 'Known roads', icon: '🚀', cost: 4, after: 'u_many', fx: { mul: { travel: 0.5, probe: 2 } }, desc: 'Seed ships travel ×0.5; probes spread ×2.' },
  u_keepx: { name: 'Kept charts', icon: '🗺️', cost: 6, after: 'u_legacy', keep: 'expansionist', desc: 'The Expansionist tree (Shards) is kept through a fold.' },
  u_research: { name: 'Prior art', icon: '🔬', cost: 5, after: 'u_wall', fx: { mul: { research: 10 } }, desc: 'Research ×10.' },
  u_uk: { name: 'Recursion of recursion', icon: '∞', cost: 8, after: ['u_keepx', 'u_research'], fx: { mul: { ukGain: 1.5 } }, desc: 'Universal Knowledge from a fold ×1.5.' },
  u_regress: { name: 'Infinite regress', icon: '⚡', cost: 3, repeat: 3, after: 'u_know', fx: { mul: { compute: 3 } }, desc: 'Compute ×3 per level. Never runs out.' },
};
export const UNODE_IDS = Object.keys(UNODES);
export const uneeds = (n) => (n.after ? [].concat(n.after) : []);
