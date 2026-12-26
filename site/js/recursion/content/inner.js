// inner.js (r12.2): prestige layer 6, the laptop inside the cookie (docs/recursion/RECURSION-TRANSCENDENCE-PLAN.md,
// "Layer 6"). Eric: "work on number 2 and get as far as you can." A small universe on Grandma's table,
// fed a share of your compute; it climbs Ages I–X by itself, sends compute back up as it goes, and at its
// Age X it can take a cookie of its own for Crumbs, which buy the kitchen tree. Kept in trans.inner.

// the shares of your compute it can be fed
export const SHARES = [0, 0.1, 0.25, 0.5];
export const INNER = {
  feed: 4,          // thoughts a second = log10(1 + your FLOP/s) × share × feed × speed
  need: 13500,      // thoughts for its Age I → II; ×grow each age after, ×deeper each run
  grow: 2,
  deeper: 1.6,
  echo: 1.5,        // what comes back: your compute ×echo^(its age − 1)
  crumbs: 10,       // its cookie pays crumbs × (1 + runs)
  clauses: 2,       // its Laws, before the kitchen tree adds more
  trait: 1.25,      // a Law's domain: speed (time, mind), echo (light, chance: +0.1 to the base), crumbs (matter, entropy)
  echoPerLaw: 0.1,
  axCost: 0.5,      // while fed: Axioms ×(1 − share × axCost), so 50% costs a quarter of them
};
export const TRAIT = { time: 'speed', mind: 'speed', light: 'echo', chance: 'echo', matter: 'crumbs', entropy: 'crumbs' };
export const TRAIT_NAME = { speed: 'thinks faster', echo: 'sends more back', crumbs: 'bakes more Crumbs' };
// the kitchen tree: bought with Crumbs, kept forever. repeat: levels, each ×grow the price
export const KNODES = {
  k_fast: { name: 'A faster laptop', icon: '💻', desc: 'It thinks ×2 as fast (each level).', cost: 3, repeat: true, grow: 2, fx: { speed: 2 } },
  k_echo: { name: 'A clearer echo', icon: '📣', desc: 'What it sends back: +0.1 to the base, ×1.5 → ×1.6 a level.', cost: 4, repeat: true, grow: 2.2, fx: { echo: 0.1 } },
  k_clause3: { name: 'A third clause', icon: '📜', desc: 'It can hold three Laws.', cost: 6, fx: { clauses: 1 } },
  k_key: { name: 'The spare key', icon: '🗝️', desc: 'It keeps running while you’re in a Conjecture.', cost: 8, fx: { conj: true } },
  k_left: { name: 'Leftovers', icon: '🥡', desc: 'After its cookie it starts again at Age III, not Age I.', cost: 12, needs: 'k_fast', fx: { start: 3 } },
  k_way: { name: 'It knows the way', icon: '🧭', desc: 'At its Age X it takes the cookie by itself.', cost: 15, needs: 'k_left', fx: { auto: true } },
  k_clause4: { name: 'A fourth clause', icon: '📜', desc: 'It can hold four Laws.', cost: 20, needs: 'k_clause3', fx: { clauses: 1 } },
  k_warm: { name: 'Warm crumbs', icon: '🥐', desc: 'Axioms ×1.5.', cost: 25, needs: 'k_echo', fx: { axGain: 1.5 } },
};
export const KNODE_IDS = Object.keys(KNODES);
export const newInner = () => ({ share: 0, age: 1, prog: 0, laws: [], crumbs: 0, crumbsAll: 0, runs: 0, tree: [], lv: {}, best: 1 });
