// sprinkles.js (r13.2): the looks currency. Eric: "there needs to be a different currency for cosmetics that
// doesn't reset throughout any transcendence. I'm thinking achievements as the primary mechanism".
// Every achievement pays sprinkles once, by how hard it is (its grade); nothing ever takes them away: not a
// distillation, a fold, a Transcendence or a cookie. Only the Shop's looks spend them (s.cos.spent).
// The map's discoveries and scrolls still pay nothing (the map rule). The math: docs/recursion/done/RECURSION-SPRINKLES.md.

// a grade's worth doubles each step. Grades follow how long an achievement takes a steady player
// (test/timeline-worker.js and Eric's own saves): 1 the first hour, 2 a few hours (Ages II–III),
// 3 the first day (the Superintelligence Age, the first Singularity), 4 the first week (Ages IV–VI, the
// Migration), 5 the first fold and Transcendence, 6 the deep Eras, 7 the very hardest
export const GRADE_SPR = [0, 5, 10, 20, 40, 80, 160, 320];
export const GRADE_NAME = ['', 'a first-hour one', 'early', 'a first-day one', 'a first-week one', 'late', 'deep', 'one of the hardest'];
const BY = {
  1: 'click1 click100 b10 dc1 gen1 tech5 flopM flopG old1 up1 spark1 auto1 homevisit cookie1 style konami sudo paperclip hello grandma recurse cookie credit lights ticker frenzy hold',
  2: 'click1k b100 gen5 flopT age2 tech12 distill1 tree5 keystone wall trust90 trust10 policy3 events10 up15 spark25 venture1 answer streak fifty gasonly nomodel oldonly offgrid night recipe bulb cuckoo tray bsod liftoff nahai respec bling5',
  3: 'click10k b500 gen8 flopP flopE distill5 distill25 age3 align80 asi arcology sing1 won decree depth10 bridge clickup spark100 know100 venture25 treeAll idle minimal speedrun misfit boxed sundays patience ach50',
  4: 'click50k gen12 gen15 b1000 flopZ sing5 sing10 age4 orbit25 lunar ring1 ring5 torch worlds4 solar mig1 mig2 habitat distill50 arborist know1000 hoard stellar swarm1 halfsun layers4 stellarmind regular kessler charms3',
  5: 'cosmic probe1 bhhot billion galmind intergal ship1 gal10 localmind fold1 fold3 ukfocus eclipse universal web lastage heat dark1 pop andromeda milkyway turtles t_first t_rules t_proof t_harmony machine uname manifold daily1 fullrules ach100',
  6: 'regress fold10 t_tierv t_era3 t_laws t_harmonies enough deeper3 endings4 inner10 crumbs1 light25 localgroup bek u_all t_axioms daily7 t_proofs',
  7: 'fold25 t_era10 endings inner3 light100 deeper5 t_allv deeper10 ach150 legendary',
};
export const GRADE = Object.fromEntries(Object.entries(BY).flatMap(([g, ids]) => ids.split(' ').map((id) => [id, +g])));
export const sprOf = (id) => GRADE_SPR[GRADE[id] ?? 0];

// the Shop's looks, by rarity: what each costs, and (rare and up) how many achievements you need before it's
// for sale at all, so the rarest ones mark a long road, not only a full purse
export const RARITY = {
  common: { name: 'Common', need: 0 },
  uncommon: { name: 'Uncommon', need: 0 },
  rare: { name: 'Rare', need: 40 },
  epic: { name: 'Epic', need: 100 },
  legendary: { name: 'Legendary', need: 140 },
};
export const RARITY_IDS = Object.keys(RARITY);
