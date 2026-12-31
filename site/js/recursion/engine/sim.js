// sim.js: RECURSION's engine. State, rates, commands and the fixed-step tick. Pure: it never touches
// Math.random, Date or the DOM, so the same save plus the same commands gives the same future.
// The page calls step(s, STEP) in fixed 100 ms steps, and the commands below for every player action.
import { rand, pick } from './rng.js';
import { add, sub, mul, div, pow, sqrt, cbrt, floor as bfloor, log10 as blog10, lt, lte, gt, gte, min as bmin, max as bmax, toNum, isBig, revive, cmp as cmpx, B as bigOf } from './big.js';
import { BUILDINGS, COMPUTE_IDS, POWER_IDS, GROWTH, BASE_CAPACITY, TIERS, OC_MAX, OC_FULL, POWER_EASE } from '../content/buildings.js';
import { TECH, TECH_IDS, techNeed } from '../content/tech.js';
import { EVENTS, EVENT_IDS } from '../content/events.js';
import { NEWS, MILESTONES, AMBIENT, SIM_NEWS } from '../content/news.js';
import { NODES, NODE_IDS, needsOf, lockedBy, OLD_COSTS, KNOW_DIV, KNOW_BONUS, KNOW_BEND, RESET_PRICE, OVERFLOW_DIV, DISTILL_MIN, WALL_BASE, WALL_K, WALL_EXP, SHARD_DIV, SHARD_COMPUTE } from '../content/tree.js';
import { UPGRADES, UPGRADE_IDS } from '../content/upgrades.js';
import { AGES, POLICIES, AUTOMATION, TRAIN_BASE, TRAIN_GROWTH, MODEL_CAPITAL, MODEL_RESEARCH, MODEL_COMPUTE, MAX_AGE_V1, RING, RING_FX, RING_SHARDS, LAUNCH_EVERY, LAUNCH_OPEN, FAIL_BASE, WORLDS, WORLD_IDS, LEGACY_DIV, LEGACY_SHARDS, SWARM, STAR_FLOP, STAR_FLOOR, LAYERS, LAYER_FX, LAYER_LEGACY, GALAXY, GAL_EXP, PROBE, BH, HIVE_PROBE, SHIP, LG_EXP, LG_GOAL, YARD_TRAVEL, RELAY_CEIL, GALAXIES, GALAXY_IDS, FILAMENTS, BEK, ENT, FADE } from '../content/ages.js';
import { ACHIEVEMENTS, ACH_IDS, ACH_BONUS, TROPHIES, achCount, SCROLL_IDS } from '../content/achievements.js';
import { VENTURES, VENTURE_IDS, COSMETICS, COSMETIC_IDS } from '../content/shop.js';
import { sprOf, RARITY } from '../content/sprinkles.js';
import { HOLIDAYS, holidayNow } from '../content/holidays.js';
import { readChallenge } from '../content/challenge.js';
import { DARK, darkStar } from '../content/dark.js';
import { INNER, SHARES, TRAIT, KNODES, KNODE_IDS, newInner } from '../content/inner.js';
import { FOLD, UNI_POWER, FOCUS, MAX_WORLDS, UNODES, UNODE_IDS as UNODE_IDS_, uneeds, HEX_CELLS, KIN, PAIR, pairOf, hexNeighbors } from '../content/multiverse.js';
import { HEIR, HEIR_IDS, ATTIC, SHELVES, WINGS as WINGS_, atticOpen } from '../content/attic.js';
export { atticOpen };
import { LAWS, LAW_IDS, START_LAWS, HARMONIES, HARMONY_IDS, CHORD, THEOREMS, THEOREM_IDS, THEOREM_FX, MASTERY, TIERS as T_TIERS, ANODES, ANODE_IDS, aneeds, BASE_SLOTS, AXIOMS, RECIPES, COOKBOOK } from '../content/transcendence.js';

export const VERSION = 14;              // save format
export const CONTENT_VERSION = 'r14.0'; // content set (buildings, tech, events, …)
export const STEP = 0.1;               // seconds per tick
const NEWS_EVERY = 11, EVENT_GAP = [240, 480], REGULATED = 30, GAS_TRUST_CAP = 15;
// the first minutes: a new player meets a spark at 1:15 and an event card at 3:00 of their first run
const FIRST_SPARK = 75, FIRST_EVENT = 180;
export const SPARK_GAP = [150, 330], SPARK_LIFE = 13;   // a spark of insight appears every 2.5–5.5 min, for 13 s
export const ALIGNED = 70, MISALIGNED = 30;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const has = (s, id) => s.tech.includes(id);

// ── state
export function newState(seed) {
  seed >>>= 0;
  const s = {
    v: VERSION, content: CONTENT_VERSION, seed, rng: { r: seed },
    t: 0, playT: 0, acc: 0,
    stats: { computeAll: 0, computeCycle: 0, clicks: 0, events: 0, bought: 0, bestRate: 0, sparks: 0, runs: [], treeV: 2 },
    prestige: { distills: 0, knowledge: 0, knowledgeAll: 0, tree: [], lv: {}, sings: 0, shards: 0, shardsAll: 0, memory: [], memLv: {}, ring: 0, migrations: 0, legacy: 0, legacyAll: 0, swarm: 0, layers: 0, probes: 0, systems: 0, bh: 0, ships: [], reached: [], filaments: 0, bek: 0 },
    auto: { buy: false, reserve: 0, train: false, research: false, power: false, event: false, distill: false, distillAt: 2, upgrades: false, tree: false, colonize: false, shop: false, ...AUTO_NUMS_DEFAULT },
    spark: { next: FIRST_SPARK, until: 0 },
    ach: [],
    news: { cur: null, next: 2, queue: [], recent: [], seen: [] },
    events: { next: 0, active: null, done: [], last: {} },
    settled: [],   // Age V: worlds settled; like the Ring, they stay through distillations
    multi: newMulti(),   // Universal Recursion: the folded universes and Universal Knowledge; kept through everything
    trans: newTrans(),   // Transcendence: Axioms, Laws, Theorems; kept through everything
    cosmos: newCosmos(),   // Ages IX–X: this universe's entropy and its dark; kept through distillations, not a fold
  };
  resetRun(s);
  return s;
}
// r14.1: which focus a fold gives the universe you leave, when nothing picks one (heat death, the long dark,
// the Machine, and the button marked first). Set any time, even before The Local Mind (Eric: "I'd have to
// time it right to change the focus"). multi.next; older saves fall back to the Machine's old setting.
// r14.2: or 'even' (EVEN_FOCUS), each focus in turn: the one the fewest folded universes have now, first in FOCUS's
// order on a tie (Eric: "an option ... to alternate between options evenly"). Counted from the list, so a focus you
// change by hand in the Multiverse counts too
export const EVEN_FOCUS = 'even';
export const focusPick = (s) => (s.multi.next === EVEN_FOCUS ? EVEN_FOCUS : nextFocus(s));
export function nextFocus(s) {
  if (s.multi.next === EVEN_FOCUS) {
    const n = Object.fromEntries(Object.keys(FOCUS).map((f) => [f, 0]));
    for (const w of s.multi.worlds) if (w.focus in n) n[w.focus]++;
    return Object.keys(FOCUS).reduce((a, f) => (n[f] < n[a] ? f : a));
  }
  return FOCUS[s.multi.next] ? s.multi.next : FOCUS[s.trans?.machine?.focus] ? s.trans.machine.focus : 'uk';
}
export function setNextFocus(s, focus) {
  if (!FOCUS[focus] && focus !== EVEN_FOCUS) return 'Unknown focus.';
  s.multi.next = focus;
  return null;
}
export const newMulti = () => ({ folds: 0, uk: 0, ukAll: 0, tree: [], lv: {}, worlds: [], keys: [] });
// Transcendence (r10.0). era: what this Era has done (folds, theorem tiers proved, UK earned) for its Axioms;
// write: the Ruleset can be rewritten (a new Era, or a fold with Amendments) until the first distillation;
// conj: a Conjecture under way ({ id, tier, t0, held: the universe set aside }); note: news for the UI
// r14.0: Grandma's Attic (content/attic.js). h: Heirlooms to spend; hAll: earned in all; own: nodes bought; lv: deep-shelf
// levels; shelves: far shelves found; best: the most compute one run has made (a Big past 1e300), for the shelves
export const newAttic = () => ({ h: 0, hAll: 0, own: [], lv: {}, shelves: [], best: 0 });
export const newTrans = () => ({ attic: newAttic(), axioms: 0, axiomsAll: 0, eras: 0, tree: [], lv: {}, known: [...START_LAWS], active: [], harm: [], theorems: {}, conj: null, era: { folds: 0, proofs: 0, uk: 0 }, write: false, note: null, depth: 0, endings: [], machine: { ...MACHINE_DEFAULT }, daily: { date: '', done: false, streak: 0, best: 0, proved: 0 } , inner: newInner(), lights: 0 });
// the Machine (r11.0): automation for the prestige layers, as presets with settings picked from lists (no rules to
// write: Eric). preset: off | climb (Singularities and Migrations) | fold (also folds, and buys Universal nodes) |
// every (also Transcends). singAt / migAt: when the gain is that many times what you've earned; transAt: Axioms
// end (r13): at the Last Ages, 'cookie' lets a run go on to The Last Proof (the Machine stops in Age X), 'fold' folds it
// in Ages IX and X as soon as a fold pays (Eric: "what if I want a run to fold some universes? that doesn't happen if
// it goes for a cookie ... maybe more preset options are needed")
export const MACHINE_DEFAULT = { preset: 'off', singAt: 2, migAt: 2, focus: 'uk', transAt: 10, end: 'cookie' };
export const MACHINE_OPTS = { preset: ['off', 'climb', 'fold', 'every'], singAt: [1, 2, 5, 10, 100], migAt: [1, 2, 5, 10], focus: ['uk', 'compute', 'research', 'know'], transAt: [1, 5, 10, 25, 100], end: ['cookie', 'fold'] };
// r11.0. entropy: 0–100 (%); dark: seconds of the Last Age so far (the stars fade with it); hold: seconds in a
// row of the Last Age with entropy under ENT.hold; ended: The Last Proof is done and the kitchen is waiting
export const newCosmos = () => ({ entropy: 0, dark: 0, hold: 0, ended: false, after: null });   // after: the long dark (r13)
// a keystone of a Knowledge tree (one of an exclusive pair): one per tree can be kept through a fold (r9.0)
export const isKeystone = (id) => !!NODES[id]?.group && !NODES[id].cur;
export const keystoneChoices = (s) => s.prestige.tree.filter(isKeystone);
// a fold, a Transcendence or a Conjecture: take the fresh state but what `keep` names; the cheat brand stays too (r12)
function adopt(s, fresh, keep) { const ch = s.flags?.cheated; for (const k in fresh) if (!keep.has(k)) s[k] = fresh[k]; if (ch) s.flags.cheated = ch; }
// everything a distillation wipes: the run
function resetRun(s) {
  s.age = 1; s.ageT = 0; s.t = 0; s.acc = 0;
  s.res = { compute: 0, capital: 0, research: 0, robots: 0, materials: 0 };
  s.b = {}; s.gen = 0; s.tech = []; s.policies = []; s.mods = []; s.up = [];
  s.ven = {};    // ventures bought with capital this run (content/shop.js)
  s.lagN = {};   // Age V: world buildings' output as it has arrived so far (light-lag)
  s.trust = 50; s.trustBase = 50; s.disp = 0; s.won = false; s.align = 50; s.alignBase = 50;
  s.flags = { overdraw: 0, walled: false, wonSeen: false, ...(s.flags?.cheated ? { cheated: s.flags.cheated } : {}) };   // r12: the cheat brand never washes off
  Object.assign(s.stats, { computeRun: 0, clicksRun: 0, streak: 0 });
  s.events.active = null; s.events.done = []; s.events.next = FIRST_EVENT;
  // what the specialization trees start every run with
  for (const id of s.prestige.tree) applyStart(s, id);
  for (const id of s.trans?.attic?.own ?? []) atticStart(s, id);
  unstick(s);
}
// a node's head start; also given at once when the node is bought mid-run, so it never waits for the next reset
function applyStart(s, id) {
  const st = NODES[id]?.start;
  if (!st) return;
  for (const [b, n] of Object.entries(st.b ?? {})) s.b[b] = Math.max(s.b[b] ?? 0, n);
  for (const t of st.tech ?? []) if (!s.tech.includes(t)) s.tech.push(t);
  s.res.capital = add(s.res.capital, st.capital ?? 0);
  s.gen = Math.max(s.gen, st.gen ?? 0);
}

// ── modifiers: every source of fx (breakthroughs, policies, upgrades, tree nodes, timed mods).
// Looked up thousands of times a second, so the values are cached per state until anything they
// depend on changes (the signature: time, and the size of every source). r11.1: the signature is checked
// field by field against a stored copy instead of rebuilt as a string on every lookup; that string was
// most of auto-buy's cost late on (0.8 µs a lookup, thousands a second; 3.4 ms a game second at Age IX).
const cache = new WeakMap();
const sumOf = (o) => { let a = 0; for (const k in o) a += o[k]; return a; };
const countOf = (o) => { let n = 0; for (const k in o) n++; return n; };
const sameObj = (copy, o, n) => { if (countOf(o) !== n) return false; for (const k in o) if (copy[k] !== o[k]) return false; return true; };
const sameArr = (copy, a) => { if (copy.length !== a.length) return false; for (let i = 0; i < a.length; i++) if (copy[i] !== a[i]) return false; return true; };
function fresh(c, s) {
  const P = s.prestige, U = s.multi, T = s.trans, W = U.worlds;
  if (c.age !== s.age || c.ach !== s.ach.length || c.ring !== P.ring || c.lay !== P.layers || c.tech !== s.tech.length || c.up !== s.up.length
    || c.pol !== s.policies.length || c.tree !== P.tree.length || c.mods !== s.mods.length || c.leg !== P.legacyAll || c.reached !== P.reached.length
    || c.utree !== U.tree.length || c.ttree !== T.tree.length || c.conj !== (T.conj?.id ?? '') || c.tier !== (T.conj?.tier ?? 0) || c.daily !== (T.conj?.daily?.laws ?? null) || c.ends !== (T.endings?.length ?? 0) || c.lights !== (T.lights ?? 0) || c.att !== (T.attic?.own.length ?? 0)) return false;
  if (c.lv !== sumOf(P.lv) || c.ven !== sumOf(s.ven ?? {}) || c.ulv !== sumOf(U.lv) || c.tlv !== sumOf(T.lv) || c.alv !== sumOf(T.attic?.lv ?? {})) return false;
  if (!sameArr(c.active, T.active) || !sameObj(c.thm, T.theorems, c.thmN) || c.worlds.length !== W.length * 2) return false;
  for (let i = 0; i < W.length; i++) if (c.worlds[2 * i] !== W[i].focus || c.worlds[2 * i + 1] !== W[i].cell) return false;
  return true;
}
// r11.1: two layers. The stable part (everything but the nodes below) lasts until a source changes; the
// per-step part is only the nodes that depend on time or counts (when, syn, ramp): rebuilt every step,
// as all of it used to be. The same numbers either way.
const isDyn = (id) => { const N = NODES[id]; return !!(N && (N.when || N.syn || N.ramp)); };
function dynOf(s, c) { if (!c.d || c.d.t !== s.t) c.d = { t: s.t, mul: new Map(), add: new Map(), when: new Map() }; return c.d; }
function memo(s) {
  let c = cache.get(s);
  if (!c || !fresh(c, s)) {
    const P = s.prestige, U = s.multi, T = s.trans;
    c = { age: s.age, ach: s.ach.length, ring: P.ring, lay: P.layers, tech: s.tech.length, up: s.up.length, pol: s.policies.length, tree: P.tree.length,
      mods: s.mods.length, leg: P.legacyAll, reached: P.reached.length, utree: U.tree.length, ttree: T.tree.length, conj: T.conj?.id ?? '', tier: T.conj?.tier ?? 0, ends: T.endings?.length ?? 0, lights: T.lights ?? 0, att: T.attic?.own.length ?? 0, alv: sumOf(T.attic?.lv ?? {}),
      daily: T.conj?.daily?.laws ?? null, lv: sumOf(P.lv), ven: sumOf(s.ven ?? {}), ulv: sumOf(U.lv), tlv: sumOf(T.lv), active: [...T.active],
      thm: { ...T.theorems }, thmN: countOf(T.theorems), worlds: U.worlds.flatMap((w) => [w.focus, w.cell]), mul: new Map(), add: new Map(), d: null,
      dyn: P.tree.filter(isDyn) };
    cache.set(s, c);
  }
  return c;
}
export function M(s, key) {
  if (inWhen) return mulOf(s, key);
  const c = memo(s), d = dynOf(s, c);
  let v = d.mul.get(key);
  if (v === undefined) {
    let st = c.mul.get(key);
    if (st === undefined) { st = mulStatic(s, key); c.mul.set(key, st); }
    v = mul(st, mulDyn(s, key, c.dyn)); d.mul.set(key, v);
  }
  return v;
}
export function A(s, key) {
  if (inWhen) return addOf(s, key);
  const c = memo(s), d = dynOf(s, c);
  let v = d.add.get(key);
  if (v === undefined) {
    let st = c.add.get(key);
    if (st === undefined) { st = addStatic(s, key); c.add.set(key, st); }
    v = st + addDyn(s, key, c.dyn); d.add.set(key, v);
  }
  return v;
}
// uncached, for the tree conditions (M and A while one is being checked)
const mulOf = (s, key) => mul(mulStatic(s, key), mulDyn(s, key, s.prestige.tree.filter(isDyn)));
const addOf = (s, key) => addStatic(s, key) + addDyn(s, key, s.prestige.tree.filter(isDyn));
// the nodes that depend on time or counts: a condition (when) that holds, and every syn and ramp
function mulDyn(s, key, ids) {
  let m = 1;
  for (const id of ids) {
    const N = NODES[id];
    if (N.when) { if (!nodeLive(s, N)) continue; const v = N.fx?.mul?.[key]; if (v !== undefined) m = mul(m, N.repeat ? pow(v, s.prestige.lv[id] ?? 0) : v); }
    for (const y of N.syn ?? []) if (y.on === key) m = mul(m, 1 + y.x * synCount(s, y.per));
    if (N.ramp?.on === key) m = mul(m, 1 + Math.min(N.ramp.max, (N.ramp.perMin * s.t) / 60));
  }
  return m;
}
function addDyn(s, key, ids) {
  let a = 0;
  for (const id of ids) { const N = NODES[id]; if (N.when && nodeLive(s, N)) a += (N.fx?.add?.[key] ?? 0) * (N.repeat ? s.prestige.lv[id] ?? 0 : 1); }
  return a;
}
function mulStatic(s, key) {
  // Orbital Ring segments, in the Orbital Age only: carried into Ages I–III they made every early run
  // stronger, compute outran the data wall, and Knowledge ran away (found by the bot at hour 45)
  let m = RING_FX[key] && s.age >= 4 ? pow(RING_FX[key], s.prestige.ring) : 1;
  if (LAYER_FX[key] && s.age >= 6) m = mul(m, pow(LAYER_FX[key], s.prestige.layers));   // Matrioshka layers, in the Stellar Age only, like the Ring
  if (s.age >= 8) for (const g of s.prestige.reached) { const v = GALAXIES[g]?.fx?.[key]; if (v !== undefined) m = mul(m, v); }   // galaxies reached, in the Intergalactic Age only
  for (const id of s.multi.tree) { const N = UNODES[id], v = N?.fx?.mul?.[key]; if (v !== undefined) m = mul(m, N.repeat ? pow(v, s.multi.lv[id] ?? 0) : v); }   // the Universal Knowledge tree
  if (key !== 'multi') for (const w of s.multi.worlds) { const F = FOCUS[w.focus]; if (F?.key === key) m = mul(m, 1 + F.per * uniPower(s, w)); }   // folded universes lending a hand
  m = mul(m, transMul(s, key));
  for (const id of s.tech) { const v = TECH[id]?.fx?.mul?.[key]; if (v !== undefined) m = mul(m, v); }
  for (const id of s.policies) { const v = POLICIES[id]?.fx?.mul?.[key]; if (v !== undefined) m = mul(m, v); }
  for (const id of s.up) { const v = UPGRADES[id]?.fx?.mul?.[key]; if (v !== undefined) m = mul(m, v); }
  for (const id of s.prestige.tree) {   // conditional nodes, syn and ramp: mulDyn
    const N = NODES[id];
    if (!N || N.when) continue;
    const v = N.fx?.mul?.[key];
    if (v !== undefined) m = mul(m, N.repeat ? pow(v, s.prestige.lv[id] ?? 0) : v);
  }
  for (const x of s.mods) if (x.key === key) m = mul(m, x.mul);
  for (const id in s.ven ?? {}) { const v = VENTURES[id]?.fx?.mul?.[key]; if (v !== undefined) m = mul(m, pow(v, s.ven[id])); }
  const nAch = achCount(s);
  for (const T of TROPHIES) if (nAch >= T.at) { const v = T.fx.mul?.[key]; if (v !== undefined) m = mul(m, v); }
  return m;
}
function addStatic(s, key) {
  let a = 0;
  for (const id of s.tech) a += TECH[id]?.fx?.add?.[key] ?? 0;
  for (const id of s.policies) a += POLICIES[id]?.fx?.add?.[key] ?? 0;
  for (const id of s.up) a += UPGRADES[id]?.fx?.add?.[key] ?? 0;
  for (const id of s.prestige.tree) { const N = NODES[id]; if (N && !N.when) a += (N.fx?.add?.[key] ?? 0) * (N.repeat ? s.prestige.lv[id] ?? 0 : 1); }   // conditional ones: addDyn
  for (const id in s.ven ?? {}) a += (VENTURES[id]?.fx?.add?.[key] ?? 0) * s.ven[id];
  const nAch = achCount(s);
  for (const T of TROPHIES) if (nAch >= T.at) a += T.fx.add?.[key] ?? 0;
  return a;
}
// a building's milestones: each one reached doubles it (×2, plus tierPay from the trees); tierAt brings them sooner
export const tierMul = (n, s = null) => {
  if (!s) return 2 ** TIERS.filter((x) => n >= x).length;
  const at = M(s, 'tierAt');
  return (2 + A(s, 'tierPay')) ** TIERS.filter((x) => n >= Math.max(1, Math.round(x * at))).length;
};
// ── tree conditions (content/tree.js: when). While one is being checked, M and A skip the cache and skip
// conditional nodes, so a condition can't depend on itself.
let inWhen = false;
const WHEN = {
  trust: (s, N) => s.trust > (N.over ?? 80),
  spare: (s, N) => { let draw = 0, cap = BASE_CAPACITY; const dm = M(s, 'draw'); for (const id of COMPUTE_IDS) if (s.b[id]) draw += s.b[id] * BUILDINGS[id].draw * dm * M(s, 'draw:' + id); for (const id of POWER_IDS) if (s.b[id]) cap += s.b[id] * BUILDINGS[id].cap; return draw > 0 && cap >= draw * (1 + (N.spare ?? 0.2)); },
  sprint: (s, N) => s.t < 60 * ((N.mins ?? 10) + A(s, 'sprintMin')),
  back: (s) => s.t < (s.flags.backUntil ?? -1),
};
function nodeLive(s, N) {
  if (!N.when) return true;
  if (inWhen) return false;
  const c = dynOf(s, memo(s));   // once per step per node (the spare-power check adds up every building)
  let v = c.when.get(N);
  if (v === undefined) {
    inWhen = true;
    try { v = !!WHEN[N.when]?.(s, N); } finally { inWhen = false; }
    c.when.set(N, v);
  }
  return v;
}
const synCount = (s, per) => (per === 'tech' ? s.tech.length : per === 'gen' ? s.gen : s.b[per] ?? 0);
const hasNode = (s, flag) => s.prestige.tree.some((id) => NODES[id]?.[flag]);
export const noClicking = (s) => hasNode(s, 'noClick');
// after time away (main.js calls this after an offline catch-up): the 'back' condition holds for as long
// as you were gone, up to 30 minutes
export function welcomeBack(s, away) { if (away > 0) s.flags.backUntil = s.t + Math.min(away, 1800); }
// linear for the first KNOW_BEND points (+2% each), then with the square root, so Knowledge can't
// feed compute that feeds Knowledge without end (the r7.0 balance)
export const knowledgeMul = (s) => { const k = s.prestige.knowledgeAll; return add(1, mul(KNOW_BONUS, lte(k, KNOW_BEND) ? k : mul(KNOW_BEND, sqrt(div(k, KNOW_BEND))))); };
export const shardMul = (s) => add(1, mul(SHARD_COMPUTE, s.prestige.shardsAll));
export const achMul = (s) => 1 + ACH_BONUS * achCount(s);   // discoveries (the map's) pay nothing
// Ages IX–X: the cosmic web and the Bekenstein Engine raise the wall too (all the universe's data, up to the
// bound on what a region can hold): late on, the wall binds and the star ceiling doesn't (r11.1)
export const dataWall = (s) => prod(WALL_BASE, pow(add(1, s.prestige.knowledgeAll), WALL_K), pow(add(1, s.prestige.shardsAll), WALL_K), M(s, 'wall'), s.age >= 9 ? webMul(s) : 1);
// log2 of a value that may be Big (Legacy is the log of Shards: past here the layers are small again)
const log2x = (x) => (isBig(x) ? x.log10() / Math.log10(2) : Math.log2(x));
// a deep copy that keeps Bigs as they are (they never change; structuredClone would strip them to plain objects)
const deepCopy = (x) => (x === null || typeof x !== 'object' || isBig(x) ? x : Array.isArray(x) ? x.map(deepCopy) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, deepCopy(v)])));
// a product of factors any of which may be Big
// left to right, as the old a * b * c did. Fixed arity (no rest array): it runs in every building's rate, every step; a × 1 is exact
function prod(a, b, c = 1, d = 1, e = 1, f = 1, g = 1, h = 1) { if (arguments.length > 8) throw new Error('prod: at most 8 factors'); return mul(mul(mul(mul(mul(mul(mul(a, b), c), d), e), f), g), h); }
const age3Tech = (s) => s.tech.filter((id) => TECH[id].age === 3).length;
// Age IV: launch windows (game time since the age began) and radiation in orbit
export const launchOpen = (s) => s.age >= 4 && (s.t - s.ageT) % LAUNCH_EVERY < LAUNCH_OPEN;
export const launchIn = (s) => (launchOpen(s) ? LAUNCH_OPEN - ((s.t - s.ageT) % LAUNCH_EVERY) : LAUNCH_EVERY - ((s.t - s.ageT) % LAUNCH_EVERY));
export const repairOf = (s) => (s.b.drones ?? 0) * toNum(M(s, 'b:drones'));
export const failShare = (s) => Math.min(0.9, (FAIL_BASE * M(s, 'fail')) / (1 + 0.15 * repairOf(s)));
// Age V: light-lag, in game seconds, for a world
const WORLD_B = COMPUTE_IDS.filter((id) => BUILDINGS[id].world);
export const lagOf = (s, w) => Math.max(1, WORLDS[w].lag * M(s, 'lag'));
export const settleCost = (s, w) => WORLDS[w].settle * M(s, 'settlecost') * M(s, 'matcost');
// Age VI: the swarm's share of the Sun's light, and the ceiling it sets
export const sunlight = (s) => 1 - Math.exp(-s.prestige.swarm / SWARM.k);
// in the Cosmic Age the ceiling is the galaxy's: the star's, × (1 + systems)^GAL_EXP × breakthroughs
export const starCap = (s) => prod(STAR_FLOP * (STAR_FLOOR + sunlight(s)), M(s, 'star'), s.age >= 7 ? prod(galMul(s), M(s, 'galaxy'), bhMul(s)) : 1, s.age >= 8 ? localMul(s) : 1, s.age >= 9 ? webMul(s) : 1);
// Ages IX–X: the cosmic web's filaments (and the taps on them), the Bekenstein Engine, and in the Last Age the stars going out
export const webMul = (s) => prod(pow(FILAMENTS.ceil, s.prestige.filaments), add(1, prod(FILAMENTS.tap * (s.b.filtap ?? 0), M(s, 'b:filtap'), s.prestige.filaments)), pow(BEK.ceil, s.prestige.bek), M(s, 'web'), s.age >= 10 ? fadeMul(s) : 1);
export const starlightLeft = (s) => Math.max(FADE.floor, 0.5 ** (s.cosmos.dark * M(s, 'fade') / FADE.half));   // fade: Sun Tea (r12.1)
export const fadeMul = (s) => { const f = starlightLeft(s); return f + (1 - f) * Math.min(1, FADE.ember * (s.b.ember ?? 0) * toNum(M(s, 'b:ember'))); };
export const filamentCost = (s) => (s.prestige.filaments < FILAMENTS.n ? prod(FILAMENTS.cost, pow(FILAMENTS.grow, s.prestige.filaments), M(s, 'filcost')) : Infinity);
export const bekCost = (s) => (s.prestige.bek < BEK.stages.length ? prod(BEK.cost, pow(BEK.grow, s.prestige.bek), M(s, 'matcost')) : Infinity);
// entropy, % a second: the log of the compute that makes heat (Reversible Computers' share makes none)
export const revShare = (s) => Math.min(ENT.revMax, ENT.rev * (s.b.revcomp ?? 0) * toNum(M(s, 'b:revcomp')));
export function entropyRate(s, r = rates(s)) {
  if (s.age < 9 || lte(r.compute, 0)) return 0;
  // r11.1: the Reversible share scales the rate itself (inside the log, 90% reversible cut it by 1/62); the
  // Demons stop at ×demonMin, so stacking them can't switch entropy off
  return ENT.k * blog10(add(1, r.compute)) * (1 - revShare(s)) * M(s, 'entropy') * Math.max(ENT.demonMin, ENT.demon ** ((s.b.maxwell ?? 0) * toNum(M(s, 'b:maxwell')))) * (s.age >= 10 ? ENT.last : 1);
}
// Age VIII: the Local Group. The stars of the galaxies reached, the galaxies' traits, and the relays
export const starsReached = (s) => s.prestige.reached.reduce((a, g) => a + GALAXIES[g].stars, 0);
export const localMul = (s) => prod((1 + starsReached(s) / GALAXY) ** LG_EXP, M(s, 'local'), add(1, prod(RELAY_CEIL * (s.b.relay ?? 0), M(s, 'b:relay'), s.prestige.reached.length)));
export const travelOf = (s, g) => GALAXIES[g].travel * M(s, 'travel') / (1 + YARD_TRAVEL * (s.b.shipyard ?? 0));
export const shipCost = (s) => prod(SHIP.cost, pow(SHIP.grow, s.prestige.ships.length + s.prestige.reached.length), M(s, 'shipcost'), M(s, 'matcost'));
// Age VII: the galaxy the probes hold, and the black hole's Hawking power
export const galMul = (s) => (1 + s.prestige.systems) ** GAL_EXP;
export const hawking = (s) => (s.prestige.bh > 0 ? Math.min(100, (BH.seed / s.prestige.bh) ** 2) : 0);
export const bhLife = (s) => (s.prestige.bh > 0 ? (s.prestige.bh ** 3 - 1) / (3 * BH.evap) : 0);   // seconds until it's under mass 1, unfed
export const probeRate = (s) => PROBE.r * M(s, 'probe') * (1 + HIVE_PROBE * (s.b.starhive ?? 0));
export const bhMul = (s) => add(1, mul(BH.ceil * (s.b.bhcore ?? 0) * hawking(s), M(s, 'b:bhcore')));   // Black-hole Computers' headroom
export const legacyMul = (s) => 1 + LEGACY_SHARDS * s.prestige.legacyAll;
export const robotDiscount = (s) => 1 / (1 + 0.1 * Math.log10(1 + s.res.robots));

// ── rates: everything per second, derived from the state
// the economy's amounts (compute, research, capital, materials) and the multipliers on them are plain numbers under
// 1e300 and Bigs past it (engine/big.js, docs/recursion/done/RECURSION-BIG-NUMBERS.md), so they go through add/mul/… here
export function rates(s) {
  const drawMul = M(s, 'draw');
  let draw = 0, cap = BASE_CAPACITY;
  for (const id of COMPUTE_IDS) { const n = s.b[id]; if (n) draw += n * BUILDINGS[id].draw * drawMul * M(s, 'draw:' + id); }
  for (const id of POWER_IDS) { const n = s.b[id]; if (n) cap += n * BUILDINGS[id].cap; }
  const eff = draw > cap ? cap / draw : 1;
  const oc = draw > 0 && cap > draw ? 1 + OC_MAX * Math.min(1, (cap - draw) / draw / OC_FULL) : 1;   // overclock
  const regulated = s.trust < REGULATED;
  const aligned = s.age >= 3 && s.align >= ALIGNED, misaligned = s.age >= 3 && s.align < MISALIGNED;
  const global = prod(M(s, 'compute'), MODEL_COMPUTE(s.gen), knowledgeMul(s), shardMul(s), achMul(s), regulated ? 0.75 : 1, misaligned ? 0.6 : 1);
  let compute = 0, research = 0, robots = 0, oversee = 0, strain = 0, materials = 0;
  const uptime = 1 - failShare(s);
  const per = {}, sun = sunlight(s);
  const grow = 1 + 7 * Math.min(1, Math.max(0, s.t - s.ageT) / 5400), foundry = 1.1 ** age3Tech(s);
  for (const id of COMPUTE_IDS) {
    let n = s.b[id];
    if (!n) continue;
    // small gear runs off the wall socket; orbit has sunlight and radiation; in The Dark Theorem oversight runs off the
    // old grid (no power plants meant no oversight, so Alignment never reached 60 and Age IV was out of reach)
    const B = BUILDINGS[id], k = B.orbital ? uptime : B.align && conjIs(s, 'dark') ? 1 : B.draw ? eff * oc : 1;
    const each = mul(M(s, 'b:' + id), tierMul(n, s));
    if (B.world) n = s.lagN[id] ?? 0;   // light-lag: only what has arrived counts
    // in the same order as ever, so a game under 1e300 rounds exactly as it always has
    per[id] = prod(n * B.out, each, k, global, B.grows && s.age >= 3 ? grow : 1, id === 'foundry' ? foundry : 1, B.sun ? sun : 1);
    compute = add(compute, per[id]);
    research = add(research, prod(n * (B.research ?? 0), each, k, global));
    robots += n * (B.robots ?? 0) * k;
    oversee += toNum(prod(n * (B.align ?? 0), M(s, 'b:' + id), k));   // feeds a log: a plain number is plenty
    strain += n * (B.strain ?? 0);
    materials = add(materials, prod(n * (B.materials ?? 0), each, k));
  }
  materials = mul(materials, M(s, 'materials'));
  // the data wall: past it, more hardware helps less and less. Knowledge (and a few choices) push it out,
  // which is what makes a reset worth it: the next run gets further before it hits.
  const raw = compute, wall = dataWall(s), walled = gt(raw, wall);
  if (walled) {
    compute = mul(wall, pow(div(raw, wall), WALL_EXP));
    const f = div(compute, raw);
    for (const id in per) per[id] = mul(per[id], f);
    research = mul(research, f);   // the wall slows the labs' science too
  }
  // the Stellar Age: the star is the ceiling. Compute eases toward what the captured light can run;
  // well under it nothing changes, past it only collectors and layers help
  let star = Infinity;
  if (s.age >= 6 && gt(compute, 0)) {
    star = starCap(s);
    const f = div(mul(star, -Math.expm1(-toNum(div(compute, star)))), compute);   // expm1: far under the ceiling, 1 − e^(−x) would round to 0
    compute = mul(compute, f); for (const id in per) per[id] = mul(per[id], f);
  }
  const starBound = s.age >= 6 && gte(compute, mul(star, 0.6));
  // r12.2, layer 6: the laptop inside takes its share and sends back its echo, past the wall and the stars
  // (what it computes isn't yours to cap)
  const io = innerFlow(s);
  if (io !== 1) { compute = mul(compute, io); for (const id in per) per[id] = mul(per[id], io); }
  // r13: the long dark: nothing computes but a flicker
  if (s.cosmos.after && !s.cosmos.after.until) { compute = 0; for (const id in per) per[id] = 0; }
  research = prod(add(research, MODEL_RESEARCH(s.gen)), M(s, 'research'), aligned ? 1.5 : 1);
  robots *= M(s, 'robots');
  // displacement (Age II on): how much of the workforce the machines now do
  const W = (s.b.lab ?? 0) + 3 * (s.b.factory ?? 0) + 2 * (s.b.agicloud ?? 0) + 2 * (s.b.fab ?? 0) + 0.25 * (s.b.agents ?? 0) + 0.002 * s.res.robots
    + 3 * (s.b.sicluster ?? 0) + 4 * (s.b.foundry ?? 0) + 6 * (s.b.arcology ?? 0) + (s.b.theorem ?? 0);
  const disp = s.age >= 2 ? 100 * (1 - Math.exp((-W * M(s, 'disp')) / 60)) : 0;
  const unrest = disp > 30 && s.trust < 40;
  const capital = prod(MODEL_CAPITAL(s.gen), M(s, 'capital'), (s.trust >= 60 ? 1 + (s.trust - 60) / 100 : 1) * (unrest ? 0.7 : 1));
  const gasPenalty = Math.min(GAS_TRUST_CAP, -BUILDINGS.gas.trust * (s.b.gas ?? 0));
  const trustTarget = clamp(s.trustBase + A(s, 'trust') - gasPenalty - disp * 0.5 * M(s, 'dispTrust') - (misaligned ? 10 : 0), Math.max(0, A(s, 'trustFloor')), 100);
  // alignment (Age III on): oversight pulls it up, the self-improving machines pull it down
  const alignTarget = s.age >= 3 ? clamp(s.alignBase + A(s, 'align') + 12 * Math.log2(1 + oversee) - 10 * Math.log2(1 + strain), 0, 100) : 50;
  const click = mul(add(prod(M(s, 'click'), knowledgeMul(s), shardMul(s)), mul(A(s, 'clickShare'), compute)), M(s, 'clickAll'));
  return { compute, raw, wall, walled, capital, research, robots, draw, cap, eff, oc, per, regulated, unrest, disp, trustTarget, click, gasPenalty, alignTarget, aligned, misaligned, oversee, strain, materials, uptime, star, starBound };
}

// ── the tick
export function step(s, dt = STEP) {
  const r = rates(s);
  s.disp = r.disp;
  addCompute(s, mul(r.compute, dt));
  s.res.capital = add(s.res.capital, mul(r.capital, dt));
  s.res.research = add(s.res.research, mul(r.research, dt));
  s.res.robots += r.robots * dt;
  s.res.materials = add(s.res.materials, mul(r.materials, dt));
  for (const id of WORLD_B) if (s.b[id] || s.lagN[id]) { const n = s.b[id] ?? 0, L = s.lagN[id] ?? 0; s.lagN[id] = Math.abs(n - L) < 1e-3 ? n : L + (n - L) * (1 - Math.exp(-dt / lagOf(s, BUILDINGS[id].world))); }
  s.trust = clamp(s.trust + (r.trustTarget - s.trust) * (1 - Math.exp(-dt / 30)), 0, 100);
  s.align = clamp(s.align + (r.alignTarget - s.align) * (1 - Math.exp(-dt / 30)), 0, 100);
  if (s.age >= 7) cosmic(s, r, dt);
  if (s.age >= 9) universe(s, r, dt);
  if (s.prestige.ships.length) { fly(s); arrive(s); }
  if (s.multi.worlds.length) trickle(s, dt);
  if (atticOpen(s)) atticEarn(s, dt);
  s.t += dt; s.playT += dt; s.acc += dt;
  while (s.acc >= 1) { s.acc -= 1; second(s, r); }
}
// run a stretch of game time (offline catch-up, tests); 1-second steps past the first few seconds
export function advance(s, seconds, dt = 1) {
  let left = seconds;
  while (left > 1e-9) { const d = Math.min(dt, left); step(s, d); left -= d; }
}
// Age VII, each tick: the probes copy themselves across the galaxy (logistic growth, exact for any dt), and
// the black hole evaporates; under mass 1 it's gone in a flash of compute
function cosmic(s, r, dt) {
  const P = s.prestige, N = P.systems;
  if (N > 0 && N < GALAXY) P.systems = Math.min(GALAXY, GALAXY / (1 + (GALAXY / N - 1) * Math.exp(-probeRate(s) * dt)));
  if (P.bh > 0) {
    P.bh -= (BH.evap * M(s, 'bhDecay') / P.bh ** 2) * dt;
    if (P.bh < 1) { P.bh = 0; addCompute(s, mul(r.compute, BH.flash)); s.stats.pops = (s.stats.pops ?? 0) + 1; }
  }
}
// Ages IX–X, each tick: entropy rises; in the Last Age the dark grows, and the hour under 99% is counted
function universe(s, r, dt) {
  const C = s.cosmos;
  // r12.1: once The Last Proof is done the universe waits with you: entropy stops. (The bot found it: ~11 hours
  // after the ending, heat death folded the universe and took the kitchen with it, though the card says it waits.)
  if (C.after) { darkTick(s, dt); return; }
  if (C.ended) return;
  C.entropy = Math.min(ENT.max, C.entropy + entropyRate(s, r) * dt);
  if (s.age >= 10) { C.dark += dt; C.hold = C.entropy < ENT.hold ? C.hold + dt : 0; }
}
// heat death: entropy at 100%. The universe folds by itself (focus UK); inside a Conjecture, the Conjecture fails
function heatDeath(s) {
  if (s.trans.conj) { endConj(s, false, 'Heat death.'); return; }
  // r13: in the Last Age it goes dark first (not with the Machine folding: it keeps the old way, straight to the fold)
  if (s.age >= 10 && MACHINE_OPTS.preset.indexOf(s.trans.machine.preset) < 2) { goDark(s); return; }
  const before = s.multi.folds;
  if (fold(s, nextFocus(s)) || s.multi.folds === before) { s.cosmos.entropy = ENT.hold; return; }   // can't fold (no gain): it lingers at the edge
  s.trans.note = { kind: 'heat' };
}
// ── r13: after the heat death, the long dark (content/dark.js)
const nextFlicker = (s, t) => t + DARK.gap[0] + rand(s.rng) * (DARK.gap[1] - DARK.gap[0]);
function goDark(s) {
  const C = s.cosmos;
  C.entropy = ENT.max; C.after = { t: 0, next: nextFlicker(s, 0), until: 0, caught: 0 };
  s.trans.note = { kind: 'dark', ended: C.ended };
}
function darkTick(s, dt) {
  const A = s.cosmos.after;
  A.t += dt;
  if (A.until && A.t > A.until) { s.trans.lights += DARK.idle; A.until = 0; A.next = nextFlicker(s, A.t); }   // it went by unwatched: a little light anyway
  if (!A.until && A.t >= A.next) A.until = A.t + DARK.life;
  if (!s.cosmos.ended && A.t >= DARK.len) letFold(s);   // the last flicker: it folds by itself, so nothing waits in the dark for good
}
export const flickering = (s) => !!s.cosmos.after?.until;
export function catchFlicker(s) {
  const A = s.cosmos.after;
  if (!A?.until) return 'Nothing to catch: wait for the next flicker.';
  s.trans.lights += 1; A.caught++; A.until = 0; A.next = nextFlicker(s, A.t);
  return null;
}
// after an ending, walk into the dark on purpose: the cookie waits
export function runDown(s) {
  if (!s.cosmos.ended) return 'Only after an ending.';
  if (s.cosmos.after) return 'It’s already dark.';
  if (s.trans.conj) return 'Not inside a Conjecture.';
  goDark(s); return null;
}
// out of the dark the way heat death always went: a fold (focus UK). Not after an ending: the cookie is the way out
export function letFold(s) {
  if (!s.cosmos.after) return 'It isn’t dark.';
  if (s.cosmos.ended) return 'Take the cookie: the kitchen is the way out.';
  const before = s.multi.folds;
  s.cosmos.after = null;
  if (fold(s, nextFocus(s)) || s.multi.folds === before) { s.cosmos.entropy = ENT.hold; return 'It can’t fold yet: no Universal Knowledge in it.'; }   // lingers at the edge, as before
  s.trans.note = { kind: 'heat' };
  return null;
}
export const inDark = (s) => !!s.cosmos.after;
// ── Transcendence: the Ruleset's Laws and their harmonies, the Axiom tree, the Theorems proved, and a Conjecture's constraint
export const harmoniesOn = (T) => HARMONY_IDS.filter((h) => HARMONIES[h].laws.every((l) => T.active.includes(l)));
export function transMul(s, key) {
  const T = s.trans, act = T.conj?.daily ? T.conj.daily.laws : T.active;   // a Daily Conjecture: today's three Laws, not your Ruleset
  let m = 1;
  for (const id of act) { const v = LAWS[id]?.fx.mul[key]; if (v !== undefined) m = mul(m, v); }
  for (const h of harmoniesOn({ active: act })) { const v = HARMONIES[h].fx.mul[key]; if (v !== undefined) m = mul(m, v); }
  if (key === 'axGain' && T.inner?.tree.includes('k_warm')) m = mul(m, KNODES.k_warm.fx.axGain);   // layer 6: warm crumbs
  if (key === 'star' && T.lights) m = mul(m, darkStar(T.lights));   // r13: the Last Lights
  // layer 6: feeding the laptop costs Axioms, ×(1 − share ÷ 2). (The balance run: late on your own loop waits on
  // the Last Age's hour, not on compute, so a compute price alone cost nothing and 50% always won.)
  if (key === 'axGain' && T.inner?.share > 0 && (T.depth ?? 0) >= 1) m = mul(m, 1 - T.inner.share * INNER.axCost);
  for (const id of T.tree) { const N = ANODES[id], v = N?.fx?.mul?.[key]; if (v !== undefined) m = mul(m, N.repeat ? pow(v, T.lv[id] ?? 0) : v); }
  for (const id in T.theorems) for (let k = 1; k <= T.theorems[id]; k++) { const v = THEOREMS[id]?.rewards[k]?.mul?.[key]; if (v !== undefined) m = mul(m, v); }
  if (key === 'compute') { const n = thmTiers(T); if (n) m = mul(m, 1 + MASTERY.perTier * n); }   // r14.1: Theorem mastery
  for (const X of MASTERY.sets) if (X.mul[key] !== undefined && thmSet(T, X.at)) m = mul(m, X.mul[key]);
  const ends = T.endings ?? [];   // r12.1: Grandma's recipes, one for each ending seen, and the cookbook for all eight
  for (const e of ends) { const v = RECIPES[e]?.fx.mul[key]; if (v !== undefined) m = mul(m, v); }
  if (ends.length >= 8 && COOKBOOK.fx.mul[key] !== undefined) m = mul(m, COOKBOOK.fx.mul[key]);
  if (T.attic) for (const id of T.attic.own) { const N = HEIR[id], v = N?.fx?.mul?.[key]; if (v !== undefined) m = mul(m, N.repeat ? pow(v, T.attic.lv[id] ?? 0) : v); }   // r14.0: the attic
  if (T.conj) { const v = THEOREM_FX[T.conj.id]?.[key]; if (v !== undefined) m = mul(m, v); if (key === 'wall' && T.tree.includes('a_conj')) m = mul(m, ANODES.a_conj.conjWall); if (key === 'compute' && T.conj.tier > T_TIERS) m = mul(m, pow(0.5, T.conj.tier - T_TIERS)); }   // past tier V (a Recursion deeper): harder each tier
  return m;
}
// ── every bonus you have, by where it comes from (Eric: "on the record page ... every single bonus you have grouped
// as needed ... and a total for each category"). The same walk as mulStatic, mulDyn, addStatic, addDyn and transMul,
// writing down each source as it goes; a category marked core: true is one M() and A() include, so the product of
// the core totals for a key is M(s, key) (a test holds it to that). The rest multiply on top, where the rates use them.
const powB = pow;   // bonusBook has its own pow, for a whole set of effects
const ROMAN_ = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export function bonusBook(s) {
  const P = s.prestige, U = s.multi, T = s.trans, out = [];
  const cat = (id, name, icon, core, note = '') => { const c = { id, name, icon, core, note, items: [] }; out.push(c); return c; };
  const item = (c, name, mul = {}, add = {}, note = '') => { if (Object.keys(mul).length || Object.keys(add).length) c.items.push({ name, mul, add, note }); };
  const pow = (o, n) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, powB(v, n)]));
  const times = (o, n) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, mul(v, n)]));
  const nAch = achCount(s);
  // outside M(): the rates multiply these in themselves
  const ach = cat('ach', 'Achievements', '🏆', false);
  item(ach, `${nAch} achievements, +${Math.round(ACH_BONUS * 100)}% compute each`, { compute: achMul(s) });
  const tro = cat('trophies', 'The trophy shelf', '🏅', true);
  for (const X of TROPHIES) if (nAch >= X.at) item(tro, `${X.at} achievements: ${X.desc}`, X.fx.mul, X.fx.add);
  const pre = cat('prestige', 'Knowledge and Shards', '📚', false, 'Earned for good by distilling and Singularities.');
  item(pre, 'Knowledge earned', { compute: knowledgeMul(s), click: knowledgeMul(s), wall: powB(add(1, P.knowledgeAll), WALL_K) });
  if (P.shardsAll) item(pre, 'Shards earned', { compute: shardMul(s), click: shardMul(s), wall: powB(add(1, P.shardsAll), WALL_K) });
  const run = cat('run', 'This run', '🧪', false, 'Your model and your lab’s standing right now.');
  item(run, `Model generation ${s.gen}`, { compute: MODEL_COMPUTE(s.gen) });
  const aligned = s.age >= 3 && s.align >= ALIGNED, misaligned = s.age >= 3 && s.align < MISALIGNED;
  if (aligned) item(run, `Aligned (${Math.round(s.align)})`, { research: 1.5 });
  if (misaligned) item(run, `Misaligned (${Math.round(s.align)})`, { compute: 0.6 });
  if (s.trust < REGULATED) item(run, `Regulated (trust ${Math.round(s.trust)})`, { compute: 0.75 });
  if (s.trust >= 60) item(run, `Public trust ${Math.round(s.trust)}`, { capital: 1 + (s.trust - 60) / 100 });
  // inside M()
  const tech = cat('tech', 'Breakthroughs', '💡', true, 'This run; they reset when you distill.');
  for (const id of s.tech) item(tech, TECH[id]?.name ?? id, TECH[id]?.fx?.mul, TECH[id]?.fx?.add);
  const pol = cat('policies', 'Policies', '📜', true, 'This run.');
  for (const id of s.policies) item(pol, POLICIES[id]?.name ?? id, POLICIES[id]?.fx?.mul, POLICIES[id]?.fx?.add);
  const up = cat('upgrades', 'Upgrades', '⬆️', true, 'This run.');
  for (const id of s.up) item(up, UPGRADES[id]?.name ?? id, UPGRADES[id]?.fx?.mul, UPGRADES[id]?.fx?.add);
  const ven = cat('ventures', 'Ventures', '💼', true, 'This run, bought with capital.');
  for (const id in s.ven ?? {}) if (s.ven[id]) item(ven, `${VENTURES[id]?.name ?? id}${s.ven[id] > 1 ? ` ×${s.ven[id]}` : ''}`, pow(VENTURES[id]?.fx?.mul, s.ven[id]), times(VENTURES[id]?.fx?.add, s.ven[id]));
  const mods = cat('mods', 'Boosts running now', '⏱️', true, 'Sparks and events, for a little while.');
  for (const x of s.mods) item(mods, `${x.key === 'compute' ? 'Overclock' : 'Click storm'} (${Math.max(0, Math.ceil(x.until - s.t))} s left)`, { [x.key]: x.mul });
  const tree = cat('tree', 'Specialization trees', '🌳', true, 'Bought with Knowledge, Shards and Legacy.');
  for (const id of P.tree) {
    const N = NODES[id]; if (!N) continue;
    const lv = N.repeat ? P.lv[id] ?? 0 : 1, live = !N.when || nodeLive(s, N), name = `${N.name}${N.repeat ? ` · level ${lv}` : ''}`;
    const mul = {}, add = {};
    if (live) { for (const [k, v] of Object.entries(N.fx?.mul ?? {})) mul[k] = N.repeat ? powB(v, lv) : v; for (const [k, v] of Object.entries(N.fx?.add ?? {})) add[k] = v * lv; }
    if (live) for (const y of N.syn ?? []) mul[y.on] = (mul[y.on] ?? 1) * (1 + y.x * synCount(s, y.per));
    if (live && N.ramp) mul[N.ramp.on] = (mul[N.ramp.on] ?? 1) * (1 + Math.min(N.ramp.max, (N.ramp.perMin * s.t) / 60));
    item(tree, name, mul, add, N.when ? (live ? 'its condition holds now' : '') : '');
  }
  const mega = cat('mega', 'The Ring, the Shell and the galaxies', '🪐', true, 'Each only in its own Ages and later.');
  if (s.age >= 4 && P.ring) item(mega, `Orbital Ring, ${P.ring} segment${P.ring === 1 ? '' : 's'}`, pow(RING_FX, P.ring));
  if (s.age >= 6 && P.layers) item(mega, `Matrioshka layers, ${P.layers}`, pow(LAYER_FX, P.layers));
  if (s.age >= 8) for (const g of P.reached) item(mega, GALAXIES[g]?.name ?? g, GALAXIES[g]?.fx);
  const ut = cat('utree', 'The Universal tree', '∞', true, 'Bought with Universal Knowledge; a Transcendence resets it.');
  for (const id of U.tree) { const N = UNODES[id]; if (N) item(ut, `${N.name}${N.repeat ? ` · level ${U.lv[id] ?? 0}` : ''}`, N.repeat ? pow(N.fx?.mul, U.lv[id] ?? 0) : N.fx?.mul); }
  const worlds = cat('worlds', 'Folded universes', '🌌', true, 'Universes you folded, lending a hand.');
  U.worlds.forEach((w, i) => { const F = FOCUS[w.focus]; if (F?.key && F.key !== 'multi') item(worlds, `${uniName(s, i)}, ${F.name}`, { [F.key]: 1 + F.per * uniPower(s, w) }); });
  const act = T.conj?.daily ? T.conj.daily.laws : T.active;
  const laws = cat('laws', T.conj?.daily ? 'Today’s Laws' : 'The Ruleset', '⚖️', true, 'The Laws in force, and the harmonies between them.');
  for (const id of act) item(laws, LAWS[id]?.name ?? id, LAWS[id]?.fx.mul);
  for (const h of harmoniesOn({ active: act })) item(laws, `Harmony: ${HARMONIES[h].name}`, HARMONIES[h].fx.mul);
  const ax = cat('axioms', 'The Axiom tree', '✨', true, 'Bought with Axioms; kept for good.');
  for (const id of T.tree) { const N = ANODES[id]; if (N?.fx?.mul) item(ax, `${N.name}${N.repeat ? ` · level ${T.lv[id] ?? 0}` : ''}`, N.repeat ? pow(N.fx.mul, T.lv[id] ?? 0) : N.fx.mul); }
  const th = cat('theorems', 'Theorems proved', '📐', true, 'Prizes kept in every universe.');
  for (const id in T.theorems) for (let k = 1; k <= T.theorems[id]; k++) { const r = THEOREMS[id]?.rewards[k]; if (r?.mul) item(th, `${THEOREMS[id].name}, tier ${ROMAN_[k]}`, r.mul); }
  { const n = thmTiers(T); if (n) item(th, `Mastery: ${n} tier${n === 1 ? '' : 's'} proved`, { compute: 1 + MASTERY.perTier * n }); }
  for (const X of MASTERY.sets) if (thmSet(T, X.at)) item(th, X.name, X.mul);
  const rec = cat('recipes', 'Grandma’s recipes', '🍪', true, 'One for each ending you’ve seen.');
  const ends = T.endings ?? [];
  for (const e of ends) if (RECIPES[e]) item(rec, RECIPES[e].name, RECIPES[e].fx.mul);
  const att = cat('attic', 'Grandma’s Attic', '🏠', true, 'Bought with Heirlooms; kept for good.');
  for (const id of T.attic?.own ?? []) { const N = HEIR[id]; if (!N?.fx?.mul) continue; const lv = N.repeat ? T.attic.lv[id] ?? 0 : 1; item(att, N.repeat ? `${N.name} (level ${lv})` : N.name, Object.fromEntries(Object.entries(N.fx.mul).map(([k, v]) => [k, N.repeat ? powB(v, lv) : v]))); }
  if (ends.length >= 8) item(rec, COOKBOOK.name, COOKBOOK.fx.mul);
  const inner = cat('inner', 'The laptop inside', '💻', true);
  if (T.inner?.tree.includes('k_warm')) item(inner, KNODES.k_warm.name, { axGain: KNODES.k_warm.fx.axGain });
  if (T.inner?.share > 0 && (T.depth ?? 0) >= 1) item(inner, `Feeding it ${Math.round(T.inner.share * 100)}% of your compute`, { axGain: 1 - T.inner.share * INNER.axCost });
  const dark = cat('lights', 'Last Lights', '🕯️', true);
  if (T.lights) item(dark, `${Math.floor(T.lights)} Last Lights`, { star: darkStar(T.lights) });
  if (T.conj) {
    const cj = cat('conj', 'The Conjecture you’re in', '🧩', true, 'Its rule, while you’re inside it.');
    const m = { ...(THEOREM_FX[T.conj.id] ?? {}) };
    if (T.tree.includes('a_conj') && m.wall === undefined) m.wall = ANODES.a_conj.conjWall; else if (T.tree.includes('a_conj')) m.wall *= ANODES.a_conj.conjWall;
    if (T.conj.tier > T_TIERS) m.compute = (m.compute ?? 1) * powB(0.5, T.conj.tier - T_TIERS);
    item(cj, `${THEOREMS[T.conj.id]?.name ?? 'Today’s Conjecture'}, tier ${ROMAN_[T.conj.tier] ?? T.conj.tier}`, m);
  }
  for (const c of out) {
    c.mul = {}; c.add = {};
    for (const it of c.items) { for (const [k, v] of Object.entries(it.mul)) c.mul[k] = mul(c.mul[k] ?? 1, v); for (const [k, v] of Object.entries(it.add)) c.add[k] = (c.add[k] ?? 0) + v; }
  }
  return out.filter((c) => c.items.length);
}
export const conjIs = (s, id) => s.trans?.conj?.id === id;
// Universal Recursion: folded universes with the UK focus keep thinking
export const uniPower = (s, w) => (1 + UNI_POWER * w.gal) * M(s, 'multi') * manifoldMul(s, w);
// the Manifold: kin (a shared Law) ×KIN and pairings (focuses that work together) ×PAIR, for each neighbor
export function manifoldMul(s, w) {
  if (w.cell === undefined) return 1;
  let m = 1;
  for (const c of hexNeighbors(w.cell)) {
    const o = s.multi.worlds.find((x) => x.cell === c);
    if (!o) continue;
    if (w.laws?.some((l) => o.laws?.includes(l))) m *= KIN;
    if (pairOf(w.focus, o.focus)) m *= PAIR;
  }
  return m;
}
export const freeCell = (s) => HEX_CELLS.findIndex((_, c) => !s.multi.worlds.some((w) => w.cell === c));
export function moveUniverse(s, i, cell) {
  const w = s.multi.worlds[i];
  if (!w) return 'No such universe.';
  if (!Number.isInteger(cell) || cell < 0 || cell >= HEX_CELLS.length) return 'No such cell.';
  const o = s.multi.worlds.find((x) => x.cell === cell);
  if (o === w) return null;
  if (o) o.cell = w.cell;
  w.cell = cell;
  return null;
}
export const ukRate = (s) => s.multi.worlds.reduce((a, w) => a + (w.focus === 'uk' ? FOCUS.uk.rate * uniPower(s, w) : 0), 0);   // an hour
function trickle(s, dt) { const x = (ukRate(s) * dt) / 3600; s.multi.uk += x; s.multi.ukAll += x; }
// time the page was closed that the lab didn't simulate (offline progress is the Temporal tree's, at its
// rate and cap): seed ships still fly it and folded universes still think, in real time
export function passTime(s, sec) {
  if (!(sec > 0)) return;
  for (const sh of s.prestige.ships) sh.at -= sec;
  if (s.prestige.ships.length) arrive(s);
  trickle(s, sec);
  if (atticOpen(s)) atticEarn(s, Math.min(sec, atticAway(s) * 86400));   // the attic keeps earning while you're away, up to its cap
}
// Age VIII: ships in flight speed up when travel gets faster (Yards, research, a waypoint reached), and never
// slow down: d is the whole trip at the best speed the ship has had, and what's left of it shrinks to match
function fly(s) {
  for (const sh of s.prestige.ships) {
    const d = travelOf(s, sh.g);
    if (!(sh.d > 0)) sh.d = d;
    else if (d < sh.d) { sh.at = s.playT + (sh.at - s.playT) * d / sh.d; sh.d = d; }
  }
}
// Age VIII: a seed ship that's arrived adds its galaxy (ships fly on whatever age the run is in: play time)
function arrive(s) {
  const P = s.prestige;
  for (const sh of P.ships.filter((x) => x.at <= s.playT)) { P.reached.push(sh.g); }
  P.ships = P.ships.filter((x) => x.at > s.playT);
}
// compute made: the amount and its three counters. Past 1e300 they're Bigs (engine/big.js); before that (2026-12-24)
// research overflowed to Infinity, then NaN, on Eric's overnight save
function addCompute(s, x) { s.res.compute = add(s.res.compute, x); s.stats.computeRun = add(s.stats.computeRun, x); s.stats.computeAll = add(s.stats.computeAll, x); s.stats.computeCycle = add(s.stats.computeCycle, x); if (s.trans.conj) s.trans.conj.flop = add(s.trans.conj.flop ?? 0, x); }   // r14.1: a Conjecture's compute, for a repeated goal (r14.2: a Big past 1e300, no longer capped there)
// a save written in the days of the 1e300 cap may hold Infinity or NaN (both stored as null by JSON). Loading mends
// it: a resource or counter that isn't a number becomes 0
// It also brings back the Bigs a save holds as strings (engine/big.js: a value past 1e300 is saved as "1.23e456"):
// the amounts, the counters, Knowledge and Shards, and each past run's gain
const RES_KEYS = ['compute', 'capital', 'research', 'robots', 'materials'], STAT_KEYS = ['computeAll', 'computeRun', 'computeCycle', 'bestRate'];
const PRE_KEYS = ['knowledge', 'knowledgeAll', 'shards', 'shardsAll'];
export function mendNumbers(s) {
  const fix = (o, keys) => { if (o && typeof o === 'object') for (const k of keys) if (k in o) { const x = revive(o[k]); o[k] = isBig(x) ? x : typeof x !== 'number' || !Number.isFinite(x) ? 0 : x; } };
  for (const u of [s, s?.trans?.conj?.held]) {
    if (!u || typeof u !== 'object') continue;
    fix(u.res, RES_KEYS); fix(u.stats, STAT_KEYS); fix(u.prestige, PRE_KEYS);
    if (u.stats && 'knowEver' in u.stats) u.stats.knowEver = revive(u.stats.knowEver);
    if (u.trans?.attic && typeof u.trans.attic === 'object') u.trans.attic.best = revive(u.trans.attic.best);
    if (Array.isArray(u.stats?.runs)) for (const r of u.stats.runs) if (r && typeof r === 'object') r.gain = revive(r.gain);
  }
  // a Conjecture's compute (r14.2: a Big now). One stopped at the old cap of 1e300 takes this run's compute, at least
  const C = s?.trans?.conj;
  if (C && typeof C === 'object' && C.flop !== undefined) {
    C.flop = revive(C.flop);
    if (C.flop === 1e300 && s.stats && (isBig(s.stats.computeRun) || s.stats.computeRun > 1e300)) C.flop = s.stats.computeRun;
  }
  // the Records chart's points: a point whose rate overflowed is dropped, and the reset counters it compares mend to 0
  for (const st of [s?.stats, s?.trans?.conj?.held?.stats]) {
    if (!st || typeof st !== 'object') continue;
    if (Array.isArray(st.hist)) st.hist = st.hist.filter((h) => !Array.isArray(h) || h.length !== 3 || Number.isFinite(h[1]));
    if (Array.isArray(st.histC)) st.histC = st.histC.map((x) => (typeof x === 'number' && x === x ? x : 0));
  }
  return s;
}

// r12: the run history for Records (ui/render.js historyChart): FLOP/s every 10 minutes of play (400 points at
// most, the older half thinned when full), and a mark at each reset above a distillation: S Singularity,
// M Great Migration, F fold, E Transcendence, C an ending (the cookie). Read off the counters, so no reset needs to know.
export const HIST_EVERY = 600;
// r12: a friend's challenge (content/challenge.js): reach their age in their time, in one run. It counts from a run
// that starts after you take it up (or this one, if you haven't got there yet); a run that runs over is marked
// missed and the next tries again. s.stats.chal: { age, t, cheat, code, skip }; s.stats.chalWon: the last ten beaten
export const runKey = (s) => `${s.prestige.distills}.${s.prestige.sings ?? 0}.${s.multi.folds}.${s.trans.eras}.${s.trans.depth}.${s.trans.conj ? 1 : 0}`;
export function takeChallenge(s, text) {
  const C = readChallenge(text);
  if (!C) return 'That isn’t a challenge code. Check it for typos: it looks like RC-1A2B-3C4D5.';
  s.stats.chal = { ...C, skip: s.age >= C.age || s.t > C.t ? runKey(s) : null };
  return null;
}
export const dropChallenge = (s) => { s.stats.chal = null; return null; };
export function chalState(s) {   // for the page: 'next' (this run doesn't count), 'on', 'over'
  const C = s.stats.chal;
  if (!C) return null;
  return C.skip === runKey(s) ? 'next' : s.t > C.t && s.age < C.age ? 'over' : 'on';
}
function checkChallenge(s) {
  const C = s.stats.chal;
  if (!C) return;
  if (C.skip && C.skip !== runKey(s)) C.skip = null;
  if (C.skip || s.age < C.age) return;
  if (Math.round(s.ageT) > C.t) { C.skip = runKey(s); return; }   // there, but too late: the next run tries again
  (s.stats.chalWon ??= []).push({ code: C.code, age: C.age, t: C.t, took: Math.round(s.ageT), cheat: C.cheat });
  if (s.stats.chalWon.length > 10) s.stats.chalWon.shift();
  s.stats.chal = null;
}
function history(s, r) {
  const st = s.stats, P = s.prestige, now = [P.sings, P.migrations, s.multi.folds, s.trans.eras, s.trans.depth];
  const was = st.histC ?? now, M = (st.marks ??= []), t = Math.round(s.playT);
  const k = now[4] > was[4] ? 'C' : now[3] > was[3] ? 'E' : now[2] > was[2] ? 'F' : now[1] > was[1] ? 'M' : now[0] > was[0] ? 'S' : null;
  if (k) { M.push([t, k]); if (M.length > 200) M.shift(); }
  st.histC = now;
  const H = (st.hist ??= []);
  if (!H.length || s.playT - H.at(-1)[0] >= HIST_EVERY) {
    const lg = blog10(bmax(1, r.compute));
    if (Number.isFinite(lg)) H.push([t, Math.round(lg * 100) / 100, s.age]);   // an overflowed rate leaves a gap, not a bad point
    if (H.length > 400) st.hist = H.filter((_, i) => i >= 200 || i % 2 === 0);
  }
}
function second(s, r) {
  if (atticOpen(s)) atticShelves(s);
  if (s.stats.treeV !== 2) treeRefund(s);
  unstick(s);
  if (!(s.stats.maxAge >= s.age)) s.stats.maxAge = Math.max(s.age, maxAge(s));
  // the decree, AI is now SI (ui/si.js): at the end of the AGI Age, as the Superintelligence Age begins (Eric;
  // it used to wait for Superintelligence itself, the end of Age III)
  if (s.stats.siAt == null && (s.age >= 3 || s.tech.includes('asi'))) s.stats.siAt = s.playT;
  history(s, r);
  checkChallenge(s);
  innerTick(s, r);
  if (r.draw > r.cap + 1e-9) s.flags.overdraw++;
  const drift = A(s, 'trustDrift');
  if (drift) s.trustBase = clamp(s.trustBase - drift / 60, 0, 100);
  if (r.walled) s.flags.walled = true;
  if (s.mods.some((m) => m.until >= 0 && m.until <= s.t)) s.mods = s.mods.filter((m) => m.until < 0 || m.until > s.t);
  s.stats.bestRate = bmax(s.stats.bestRate, r.compute);
  if (s.trans.conj && conjCheck(s)) return;   // a Conjecture ended: the universe set aside is back, untouched this second
  if (s.cosmos.entropy >= ENT.max && !s.cosmos.after) { heatDeath(s); return; }
  sparks(s);
  events(s);
  for (const id of ACH_IDS) { const a = ACHIEVEMENTS[id]; if (!a.egg && !s.ach.includes(id) && a.check(s)) award(s, id); }
  news(s);
  automate(s, r);
}

// ── sparks of insight: a bonus to catch, Cookie-Clicker style. Scheduled with the seeded random numbers,
// on play time, so the same save gives the same sparks; one left alone fades after SPARK_LIFE seconds.
const sparkOpen = (s) => s.prestige.distills > 0 || Object.values(s.b).reduce((a, n) => a + n, 0) >= 5;
function sparks(s) {
  if (conjIs(s, 'silent')) return;
  const K = s.spark;
  if (K.until && s.playT > K.until) K.until = 0;
  if (!K.until && s.playT >= K.next) {
    if (sparkOpen(s)) K.until = s.playT + SPARK_LIFE;
    K.next = s.playT + SPARK_GAP[0] + rand(s.rng) * (SPARK_GAP[1] - SPARK_GAP[0]) * M(s, 'sparkGap');
  }
}
export const sparkActive = (s) => s.spark.until > 0 && s.playT <= s.spark.until;
// returns { kind, gain } when caught, or an error string
export function catchSpark(s) {
  if (!sparkActive(s)) return 'It faded.';
  s.spark.until = 0;
  s.stats.sparks++;
  const r = rates(s), x = rand(s.rng);
  let kind, gain = 0;   // how much was gained (insight: compute, eureka: research)
  if (x < 0.45) {
    gain = add(bmin(mul(s.res.compute, 0.15), mul(r.compute, 900)), 13);
    addCompute(s, gain); kind = 'insight';
  } else if (x < 0.8) {
    s.mods.push({ key: 'compute', mul: 7, until: s.t + 77 }); kind = 'overclock';
  } else if (x < 0.93 || s.gen < 1) {
    s.mods.push({ key: 'clickAll', mul: 77, until: s.t + 13 }); kind = 'storm';
  } else {
    gain = add(mul(r.research, 600), 10);
    s.res.research = add(s.res.research, gain); kind = 'eureka';
  }
  return { kind, gain };
}
// ── Grandma's visits (the page schedules them; optional stat `cookies`). Taking a cookie gives one of
// four small treats, smaller than a spark's: she visits more often than sparks appear.
export function grandmaCookie(s) {
  s.stats.cookies = (s.stats.cookies ?? 0) + 1;
  const r = rates(s), x = rand(s.rng);
  let kind, gain = 0;
  if (x < 0.35) { s.mods.push({ key: 'clickAll', mul: 10, until: s.t + 30 }); kind = 'sugar'; }
  else if (x < 0.65) { gain = add(bmin(mul(s.res.compute, 0.1), mul(r.compute, 600)), 13); addCompute(s, gain); kind = 'batch'; }
  else if (x < 0.85) { s.mods.push({ key: 'compute', mul: 3, until: s.t + 120 }); kind = 'milk'; }
  else { gain = add(mul(r.research, 300), 10); s.res.research = add(s.res.research, gain); kind = 'advice'; }
  return { kind, gain };
}

// ── Grandma's daily batch (Eric: a reason to come back tomorrow, without paying for time away). Once a
// calendar day, ten minutes or more into the save, she brings a plate and you pick one treat: a spark's
// reward at twice the size. `today` is the player's local date, from the page (the engine stays
// deterministic). Optional stats: `daily` (the last day taken), `dailies` (how many days).
export const DAILY_AFTER = 600;
export const DAILY = {
  tray: { name: 'A whole tray', sub: '+30 min of compute', icon: '🍪' },
  oven: { name: 'Fresh from the oven', sub: 'compute ×7 for 2½ min', icon: '🔥' },
  notebook: { name: 'Her recipe notebook', sub: '+20 min of research', icon: '📖' },
};
export const dailyReady = (s, today) => s.playT >= DAILY_AFTER && typeof today === 'string' && s.stats.daily !== today;
export function dailyBatch(s, kind, today) {
  if (!dailyReady(s, today)) return 'She’ll be back tomorrow.';
  if (!Object.hasOwn(DAILY, kind)) return 'Unknown treat.';
  s.stats.daily = today; s.stats.dailies = (s.stats.dailies ?? 0) + 1;
  const r = rates(s);
  let gain = 0;
  if (kind === 'tray') { gain = add(bmin(mul(s.res.compute, 0.3), mul(r.compute, 1800)), 13); addCompute(s, gain); }
  else if (kind === 'oven') s.mods.push({ key: 'compute', mul: 7, until: s.t + 154 });
  else { gain = add(mul(r.research, 1200), 10); s.res.research = add(s.res.research, gain); }
  return { kind, gain };
}

// ── news
function queueNews(s, id) {
  const N = s.news;
  N.queue.push(id);
  if (N.queue.length > 8) N.queue.shift();
  N.next = Math.min(N.next, s.t + 3);
}
function news(s) {
  const N = s.news;
  const saw = (id) => { N.seen.push(id); (N.at ??= {})[id] = s.age; };   // r12: and the age you saw it in, for the archive
  for (const n of MILESTONES) if (!N.seen.includes(n.id) && n.when(s)) { saw(n.id); queueNews(s, n.id); }
  if (s.t < N.next) return;
  let id = N.queue.shift();
  if (!id) {
    const pool = AMBIENT.filter((n) => !N.recent.includes(n.id) && n.when(s));
    if (!pool.length) { N.next = s.t + NEWS_EVERY; return; }
    const sims = s.age >= 7 ? s.b.simciv ?? 0 : 0;
    if (sims && rand(s.rng) < Math.min(0.5, 0.1 + 0.02 * sims)) id = `sim:${Math.floor(rand(s.rng) * SIM_NEWS.length)}:${1 + Math.floor(rand(s.rng) * 9999)}`;   // the simulations write their own news
    else {
      id = pick(s.rng, pool).id;
      N.recent.push(id);
      if (N.recent.length > 12) N.recent.shift();
      if (!N.seen.includes(id)) saw(id);
    }
  }
  N.cur = { id, t: s.t };
  N.next = s.t + NEWS_EVERY;
}
// the words for anything that can be in the ticker
export function newsText(id) {
  if (!id) return '';
  if (NEWS[id]) return NEWS[id].text;
  let m = /^ev:(\w+):(\d)$/.exec(id);
  if (m) return EVENTS[m[1]]?.choices[+m[2]]?.news ?? '';
  m = /^sim:(\d+):(\d+)$/.exec(id);
  if (m) return SIM_NEWS[+m[1]]?.replace('{n}', Number(m[2]).toLocaleString('en-US')) ?? '';
  m = /^ach:(\w+)$/.exec(id);
  if (m) return ACHIEVEMENTS[m[1]]?.news ?? '';
  return '';
}

// ── achievements
function award(s, id) {
  if (s.ach.includes(id)) return false;
  s.ach.push(id);
  if (ACHIEVEMENTS[id].news) queueNews(s, 'ach:' + id);
  return true;
}
export function egg(s, id) {
  if (!ACHIEVEMENTS[id]?.egg) return 'Not an egg.';
  if (!award(s, id)) return 'Already found.';
  if (ACHIEVEMENTS[id].scroll && SCROLL_IDS.every((x) => s.ach.includes(x))) award(s, 'm_scrolls');   // the last scroll: all of them read
  return null;
}

// ── events
function events(s) {
  const E = s.events;
  // The Silent Theorem: no events. The few that history can't skip (the Automation Crisis: Age III needs its answer)
  // answer themselves, unseen, the way you last answered them, or with the first answer open
  if (conjIs(s, 'silent')) {
    for (const id of EVENT_IDS) {
      const ev = EVENTS[id];
      if (!ev.trigger || ev.age > s.age || E.done.includes(id) || !ev.trigger(s)) continue;
      const last = E.last[id], i = Number.isInteger(last) && !choiceNeed(s, id, last) ? last : ev.choices.findIndex((_, j) => !choiceNeed(s, id, j));
      E.active = id; if (i < 0 || choose(s, i)) E.active = null;
      s.news.queue = s.news.queue.filter((q) => !q.startsWith?.(`ev:${id}:`));
    }
    return;
  }
  if (!E.active) {
    for (const id of EVENT_IDS) {
      const ev = EVENTS[id];
      if (ev.trigger && ev.age <= s.age && !E.done.includes(id) && ev.trigger(s)) { E.active = id; break; }
    }
  }
  if (!E.active && s.t >= E.next) {
    const pool = EVENT_IDS.filter((id) => { const ev = EVENTS[id]; return ev.pool && ev.age <= s.age && !E.done.includes(id) && ev.when(s); });
    if (pool.length) E.active = pick(s.rng, pool);
    E.next = s.t + (EVENT_GAP[0] + rand(s.rng) * (EVENT_GAP[1] - EVENT_GAP[0])) * M(s, 'eventGap');
  }
  if (E.active && s.auto.event && autoOpen(s, 'event')) {
    const last = E.last[E.active];
    if (Number.isInteger(last) && !choiceNeed(s, E.active, last)) choose(s, last);
  }
}
export const choiceNeed = (s, id, i) => EVENTS[id]?.choices[i]?.need?.(s) ?? null;
export function choose(s, i) {
  const id = s.events.active, ev = EVENTS[id], c = ev?.choices[i];
  if (!c) return 'No such choice.';
  const why = choiceNeed(s, id, i);
  if (why) return why;
  const fx = c.fx, r = rates(s);
  const dt_ = fx.trust < 0 ? fx.trust * M(s, 'trustLoss') : fx.trust;   // Calm hands halves what an answer costs in trust
  if (dt_) { s.trustBase = clamp(s.trustBase + dt_, 0, 100); s.trust = clamp(s.trust + dt_, 0, 100); }
  if (fx.align) { s.alignBase = clamp(s.alignBase + fx.align, 0, 100); s.align = clamp(s.align + fx.align, 0, 100); }
  for (const [k, f] of Object.entries(fx.lose ?? {})) s.res[k] = mul(s.res[k], 1 - f);
  for (const [k, secs] of Object.entries(fx.gain ?? {})) { const x = mul(r[k], secs); if (k === 'compute') addCompute(s, x); else s.res[k] = add(s.res[k], x); }
  for (const m of fx.mods ?? []) s.mods.push({ key: m.key, mul: m.mul, until: m.dur ? s.t + m.dur : -1 });
  if (fx.policy && !s.policies.includes(fx.policy)) s.policies.push(fx.policy);
  s.events.done.push(id);
  s.events.last[id] = i;
  s.events.active = null;
  s.stats.events++;
  if (c.news) queueNews(s, `ev:${id}:${i}`);
  return null;
}

// ── buying
export const buildingOpen = (s, id) => { const B = BUILDINGS[id]; return !!B && B.age <= Math.min(s.age, MAX_AGE_V1) && (!B.req || has(s, B.req)) && (!B.world || s.settled.includes(B.world)); };
// a Conjecture's rule about buildings
export const conjForbids = (s, id) => (conjIs(s, 'grandma') && BUILDINGS[id].kind === 'compute' && BUILDINGS[id].out > 0 && id !== 'oldlaptop' && id !== 'laptop' ? 'Grandma’s Lemma: only her old laptop and the gaming laptop.'
  : conjIs(s, 'dark') && BUILDINGS[id].kind === 'power' ? 'The Dark Theorem: no power plants.' : null);
// power is cheaper the further you've ever been (content/buildings.js POWER_EASE): stats.maxAge outlives every reset
export const powerEase = (s) => Math.max(POWER_EASE.floor, POWER_EASE.perAge ** (Math.max(s.age, s.stats.maxAge ?? 1) - 1));
export function buildingCost(s, id, count = s.b[id] ?? 0) {
  const B = BUILDINGS[id];
  return prod(B.cost, pow(conjIs(s, 'hotel') ? (GROWTH * 1.5) : GROWTH, count), B.kind === 'power' ? mul(M(s, 'powercost'), powerEase(s)) : mul(M(s, 'build'), robotDiscount(s)),
    B.orbital ? mul(M(s, 'orbcost'), launchOpen(s) ? 0.5 : 1) : 1, M(s, 'cost:' + id));
}
export const currencyOf = (id) => (BUILDINGS[id].kind === 'power' ? 'capital' : 'compute');
// the cost of the next n of a building (prices rise GROWTH× each)
export const growthOf = (s) => (conjIs(s, 'hotel') ? GROWTH * 1.5 : GROWTH);
export const bulkCost = (s, id, n) => { const g = growthOf(s); return mul(div(mul(buildingCost(s, id), sub(pow(g, n), 1)), g - 1), n >= 10 ? M(s, 'bulk') : 1); };
// how many you can afford right now
// r11.1 (Eric: "shouldn't max buy... max?"): as many as you can afford. buy() used to refuse more than 1,000
// at once, an old guard, as "Not enough."; the price is one formula, so the only limit left is a save's own
// (a million of one building)
export const MAX_OWN = 1e6;
export function maxAfford(s, id) {
  const c = buildingCost(s, id), have = s.res[currencyOf(id)];
  if (!gte(have, c)) return 0;
  const g = growthOf(s), room = MAX_OWN - (s.b[id] ?? 0), x = div(mul(have, g - 1), c);
  let n = Math.min(room, Math.floor((isBig(x) ? blog10(x) * Math.LN10 : Math.log(1 + x)) / Math.log(g)));
  while (n > 1 && gt(bulkCost(s, id, n), have)) n--;
  return Math.max(1, n);
}
// buy n (a number, or 'max' for as many as you can afford). All or nothing.
export function buy(s, id, n = 1) {
  if (!buildingOpen(s, id)) return 'Not available yet.';
  const why = conjForbids(s, id);
  if (why) return why;
  if (n === 'max') n = maxAfford(s, id);
  if (!Number.isInteger(n) || n < 1) return 'Not enough.';
  if ((s.b[id] ?? 0) + n > MAX_OWN) return 'At most a million of one building.';
  const cost = bulkCost(s, id, n), cur = currencyOf(id);
  if (lt(s.res[cur], cost)) return 'Not enough.';
  s.res[cur] = bmax(0, sub(s.res[cur], cost));
  s.b[id] = (s.b[id] ?? 0) + n;
  s.stats.streak = 0; s.stats.bought += n;
  return null;
}
// ── the upgrade shelf
export const upgradeShown = (s, id) => !s.up.includes(id) && !!UPGRADES[id]?.show(s);
export const shelf = (s) => UPGRADE_IDS.filter((id) => upgradeShown(s, id)).sort((a, b) => UPGRADES[a].cost - UPGRADES[b].cost);
export function buyUpgrade(s, id) {
  if (!upgradeShown(s, id)) return s.up.includes(id) ? 'Owned.' : 'Not available yet.';
  const c = UPGRADES[id].cost;
  if (lt(s.res.compute, c)) return 'Not enough compute.';
  s.res.compute = sub(s.res.compute, c);
  s.up.push(id);
  s.stats.streak = 0;
  return null;
}
export const clicksOff = (s) => hasNode(s, 'noClick') || conjIs(s, 'uncomputable');
// clicking off and nothing that computes (Hands off kept through a fold without Warm start; The Uncomputable,
// whose universe starts bare): one of Grandma's laptops, or the run could never begin. Every second too, so a
// save stuck before r11.1 frees itself. And when the Machine reset the run (a Great Migration leaves nothing built
// and no compute): hands off, nobody comes to click it awake, so a run it started sat in Age I for good
const machineOn = (s) => s.trans.machine.preset !== 'off' && s.trans.eras > 0 && !s.trans.conj;
function unstick(s) { if ((clicksOff(s) || (machineOn(s) && lte(s.res.compute, 0))) && !Object.values(s.b).some((n) => n > 0)) s.b.oldlaptop = 1; }
export function click(s) {
  if (clicksOff(s)) return 0;
  const r = rates(s);
  let v = r.click;
  // the trees: critical clicks (×10), fast clicks stacking (combo), clicks that also do research
  const crit = A(s, 'clickCrit');
  if (crit > 0 && rand(s.rng) < crit) { v = mul(v, 10); s.stats.crits = (s.stats.crits ?? 0) + 1; }
  const combo = A(s, 'combo');
  if (combo > 0) {
    s.flags.combo = s.playT - (s.flags.comboT ?? -1) <= 0.5 ? (s.flags.combo ?? 0) + 1 : 0;
    s.flags.comboT = s.playT;
    v = mul(v, 1 + Math.min(2, combo * s.flags.combo));
  }
  s.res.research = add(s.res.research, mul(A(s, 'clickResearch'), r.research));
  addCompute(s, v);
  s.stats.clicks++; s.stats.clicksRun++; s.stats.streak++;
  return v;
}
// a breakthrough's research price (the trees' tech key; Eureka makes the next one free)
export const techCost = (s, id) => (s.flags.freeTech ? 0 : mul(TECH[id].cost, M(s, 'tech')));
export const trainCost = (s) => prod(TRAIN_BASE, pow(TRAIN_GROWTH, s.gen), M(s, 'train'));
export function train(s) {
  const c = trainCost(s);
  if (lt(s.res.compute, c)) return 'Not enough compute.';
  s.res.compute = sub(s.res.compute, c);
  s.gen++;
  s.stats.streak = 0;
  return null;
}
export function research(s, id) {
  const why = techNeed(s, id);
  if (why) return why;
  const T = TECH[id], c = techCost(s, id);
  if (lt(s.res.research, c) || lt(s.res.capital, T.capital ?? 0)) return 'Not enough.';
  s.res.research = sub(s.res.research, c); s.res.capital = sub(s.res.capital, T.capital ?? 0);
  s.flags.freeTech = c === 0 ? false : s.flags.freeTech;
  s.tech.push(id);
  if (A(s, 'eureka') > 0 && rand(s.rng) < A(s, 'eureka')) s.flags.freeTech = true;
  if (id === 'general' && s.age < 2) { s.age = 2; s.ageT = s.t; }
  if (id === 'rsi' && s.age < 3) { s.age = 3; s.ageT = s.t; }
  if (id === 'launch' && s.age < 4) { s.age = 4; s.ageT = s.t; }
  if (id === 'torch' && s.age < 5) { s.age = 5; s.ageT = s.t; }
  if (id === 'stellar' && s.age < 6) { s.age = 6; s.ageT = s.t; }
  if (id === 'probes' && s.age < 7) { s.age = 7; s.ageT = s.t; }
  if (id === 'seedships' && s.age < 8) { s.age = 8; s.ageT = s.t; }
  if (id === 'cosmicweb' && s.age < 9) { s.age = 9; s.ageT = s.t; }
  if (id === 'lastage' && s.age < 10) { s.age = 10; s.ageT = s.t; }
  if (id === 'lastproof' && !s.cosmos.ended) { s.cosmos.ended = true; if (!s.trans.conj) s.trans.note = { kind: 'kitchen' }; }   // in a Conjecture, conjCheck ends it instead
  return null;
}
// ── Age IV: the Orbital Ring, a megaproject built in segments from materials
export const ringCost = (s) => (s.prestige.ring < RING.length ? RING[s.prestige.ring].cost * M(s, 'ringcost') * M(s, 'matcost') : Infinity);
export function buildRing(s) {
  if (s.age < 4) return 'Opens in the Orbital Age.';
  if (s.prestige.ring >= RING.length) return 'The Ring is complete.';
  const c = ringCost(s);
  if (lt(s.res.materials, c)) return 'Not enough materials.';
  s.res.materials = sub(s.res.materials, c);
  s.prestige.ring++;
  if (s.prestige.ring >= RING.length) s.won = true;   // the Age IV goal
  return null;
}
// ── Age V: settle a world with a colony ship (materials)
export function settle(s, w) {
  if (!WORLDS[w]) return 'Unknown world.';
  if (s.age < 5) return 'Opens in the Interplanetary Age.';
  if (s.settled.includes(w)) return 'Already settled.';
  if (conjIs(s, 'lonely')) return 'The Lonely Earth: no worlds may be settled.';
  const c = settleCost(s, w);
  if (lt(s.res.materials, c)) return 'Not enough materials.';
  s.res.materials = sub(s.res.materials, c);
  s.settled.push(w);
  return null;
}
// ── Age VI: the Dyson swarm (collectors, endless) and the Matrioshka layers (four), built with materials.
// Both stay through distillations and go with The Singularity, like the Ring and the worlds.
export const swarmCost = (s) => prod(SWARM.cost, pow(SWARM.grow, s.prestige.swarm), M(s, 'swarmcost'), M(s, 'matcost'));
export function launchSwarm(s) {
  if (s.age < 6) return 'Opens in the Stellar Age.';
  const c = swarmCost(s);
  if (lt(s.res.materials, c)) return 'Not enough materials.';
  s.res.materials = sub(s.res.materials, c);
  s.prestige.swarm++;
  return null;
}
export const layerCost = (s) => (s.prestige.layers < LAYERS.length ? LAYERS[s.prestige.layers].cost * M(s, 'layercost') * M(s, 'matcost') : Infinity);
export function buildLayer(s) {
  if (s.age < 6) return 'Opens in the Stellar Age.';
  if (s.prestige.layers >= LAYERS.length) return 'All four layers are built.';
  const c = layerCost(s);
  if (lt(s.res.materials, c)) return 'Not enough materials.';
  s.res.materials = sub(s.res.materials, c);
  s.prestige.layers++;
  return null;
}
// ── Age VII: probes (seed systems; endless, each PROBE.grow× the last) and the black hole (make one, feed it)
// ── Age VIII: seed ships, one per galaxy, each SHIP.grow× the last; it arrives after the galaxy's travel time
export function sendShip(s, g) {
  if (!GALAXIES[g]) return 'Unknown galaxy.';
  if (s.age < 8) return 'Opens in the Intergalactic Age.';
  const P = s.prestige;
  if (P.reached.includes(g) || P.ships.some((x) => x.g === g)) return 'A ship is already on its way.';
  const c = shipCost(s);
  if (lt(s.res.materials, c)) return 'Not enough materials.';
  s.res.materials = sub(s.res.materials, c);
  const d = travelOf(s, g);
  P.ships.push({ g, at: s.playT + d, d });
  return null;
}
// ── Ages IX–X: wire a filament (compute; twelve) or build the next stage of the Bekenstein Engine (materials; five).
// Like the Age VII–VIII projects they stay through distillations and go with a Singularity.
export function wireFilament(s) {
  if (s.age < 9) return 'Opens in the Universal Age.';
  if (s.prestige.filaments >= FILAMENTS.n) return 'Every filament is wired.';
  const c = filamentCost(s);
  if (lt(s.res.compute, c)) return 'Not enough compute.';
  s.res.compute = sub(s.res.compute, c);
  s.prestige.filaments++;
  return null;
}
export function buildBek(s) {
  if (s.age < 9) return 'Opens in the Universal Age.';
  if (s.prestige.bek >= BEK.stages.length) return 'The Engine is complete.';
  const c = bekCost(s);
  if (lt(s.res.materials, c)) return 'Not enough materials.';
  s.res.materials = sub(s.res.materials, c);
  s.prestige.bek++;
  return null;
}
export const probeCost = (s) => prod(PROBE.cost, pow(PROBE.grow, s.prestige.probes), M(s, 'matcost'));
export function launchProbe(s) {
  if (s.age < 7) return 'Opens in the Cosmic Age.';
  const c = probeCost(s);
  if (lt(s.res.materials, c)) return 'Not enough materials.';
  s.res.materials = sub(s.res.materials, c);
  s.prestige.probes++;
  s.prestige.systems = Math.min(GALAXY, s.prestige.systems + 1);
  return null;
}
export function makeBlackHole(s) {
  if (s.age < 7) return 'Opens in the Cosmic Age.';
  if (s.prestige.bh > 0) return 'You already have one.';
  if (lt(s.res.materials, BH.make)) return 'Not enough materials.';
  s.res.materials = sub(s.res.materials, BH.make);
  s.prestige.bh = BH.seed;
  return null;
}
export const feedCost = (s, r = rates(s)) => mul(bmax(1, r.compute), BH.feedSec);
export function feedBlackHole(s, r) {
  if (!(s.prestige.bh > 0)) return 'Make a black hole first.';
  if (s.prestige.bh + 1 > BH.max) return 'It’s as big as it can usefully get.';
  const c = feedCost(s, r);
  if (lt(s.res.compute, c)) return 'Not enough compute.';
  s.res.compute = sub(s.res.compute, c);
  s.prestige.bh += 1;
  return null;
}
export const ackWon = (s) => { s.flags.wonSeen = true; return null; };

// ── prestige layer 1: Model Distillation
export const knowGain = (s) => prod(M(s, 'know'), 1 + A(s, 'knowDepth'), pow(1.1, s.b.archive ?? 0));
export const knowledgeTotal = (s) => bfloor(add(mul(cbrt(div(s.stats.computeCycle, KNOW_DIV)), knowGain(s)), 1e-9));
// progress toward the next Knowledge point (0–1, even in points), and points per second at this compute rate.
// behind: how far this cycle's total is under what's already been earned (the × can be lower than at the last
// distill: Compound interest grows with each breakthrough and starts over), which must be made up first
export function knowProgress(s, rate) {
  const cc = s.stats.computeCycle, x = mul(cbrt(div(cc, KNOW_DIV)), knowGain(s));
  const behind = bmax(0, sub(s.prestige.knowledgeAll, bfloor(add(x, 1e-9))));
  return { x, behind, frac: isBig(x) ? 0 : x - Math.floor(x + 1e-9), perSec: gt(cc, 0) ? prod(div(knowGain(s), 3), Math.cbrt(1 / KNOW_DIV), pow(cc, -2 / 3), rate) : 0 };
}
export const knowledgePending = (s) => bmax(0, sub(knowledgeTotal(s), s.prestige.knowledgeAll));
export function distill(s) {
  if (s.cosmos.after) return 'Nothing distills in the dark.';
  if (conjIs(s, 'austerity')) return 'The Austerity Theorem: no distilling.';
  const k = knowledgePending(s);
  if (lt(k, DISTILL_MIN)) return 'Nothing to distill yet.';
  const P = s.prestige;
  s.stats.knowEver = add(knowEver(s), k);
  P.knowledge = add(P.knowledge, k); P.knowledgeAll = add(P.knowledgeAll, k); P.distills++;
  s.trans.write = false;   // the Ruleset is set once the first run of a universe is distilled
  s.stats.runs.push({ t: Math.round(s.t), gain: k, gen: s.gen, age: s.age });
  if (s.stats.runs.length > 20) s.stats.runs.shift();
  resetRun(s);
  return null;
}
// ── prestige layer 2: The Singularity. Needs Superintelligence this run. Resets Knowledge and the
// layer-1 trees too (the Temporal and Expansionist trees stay), for Intelligence Shards.
// Orbital Ring segments built this run raise the Shards (a reason to reach orbit before the Singularity)
export const shardGain = (s) => (has(s, 'asi') ? bfloor(prod(sqrt(div(s.prestige.knowledgeAll, SHARD_DIV)), 1 + RING_SHARDS * s.prestige.ring, legacyMul(s), M(s, 'shardGain'))) : 0);
// Temporal nodes stay, except the ones marked resets (they add compute: kept, they'd boost every short run after a reset)
const kept = (id) => (NODES[id].tree === 'temporal' && !NODES[id].resets) || NODES[id].cur === 'shards' || NODES[id].cur === 'legacy';
// unspent Knowledge at a Singularity isn't lost: √ of it, as Shards (r7.0, B3)
export const overflowShards = (s) => (has(s, 'asi') ? bfloor(sqrt(div(s.prestige.knowledge, OVERFLOW_DIV))) : 0);
export function singularity(s) {
  if (s.cosmos.after) return 'Not in the dark.';
  const g = add(shardGain(s), overflowShards(s));
  if (!has(s, 'asi')) return 'Needs Superintelligence first.';
  if (lt(g, 1)) return 'Not enough Knowledge earned yet.';
  const P = s.prestige;
  P.shards = add(P.shards, g); P.shardsAll = add(P.shardsAll, g); P.sings++;
  const stay = (id) => kept(id) || s.multi.keys.includes(id);   // and keystones kept from a fold
  remember(P, stay);
  P.tree = P.tree.filter(stay);
  P.lv = Object.fromEntries(Object.entries(P.lv).filter(([id]) => stay(id)));
  grant(s);
  P.knowledge = 0; P.knowledgeAll = 0; P.probes = 0; P.systems = 0; P.bh = 0; P.ships = []; P.reached = []; P.filaments = 0; P.bek = 0; s.settled = [];
  keepThrough(s);
  s.stats.computeCycle = 0;
  resetRun(s);
  return null;
}
// what a Singularity or Migration keeps or starts with, from the trees (carry and start effects)
function keepThrough(s) {
  const P = s.prestige;
  P.ring = Math.min(P.ring, Math.floor(A(s, 'keepRing'))); P.layers = Math.min(P.layers, Math.floor(A(s, 'keepLayers')));
  P.swarm = Math.floor(A(s, 'startSwarm'));
}
// ── prestige layer 3: The Great Migration. Needs The Solar Mind this run. Resets what a Singularity
// does, and also Shards, the Expansionist tree and the Ring, for Legacy. Legacy grows with the log of
// the Shards earned, so the Shard snowball of one era is worth a steady few Legacy, not a runaway.
export const legacyGain = (s) => (has(s, 'solarmind') ? Math.floor(log2x(add(1, div(s.prestige.shardsAll, LEGACY_DIV))) * (1 + LAYER_LEGACY * s.prestige.layers) * toNum(M(s, 'legacyGain'))) : 0);
// what Auto-specialize rebuys: everything you've owned that a reset took away, in the order you first bought
// it, at the most levels you've had. Merged, not replaced (r11.1): a Singularity after a Migration used to
// overwrite the memory while the Shard nodes were still unbought, and they were never rebought (Eric); a fold
// and a Transcendence didn't keep it at all.
function remember(P, stay) {
  const mem = [...P.memory];
  for (const id of P.tree) if (!mem.includes(id)) mem.push(id);
  const lv = { ...P.memLv };
  for (const id in P.lv) lv[id] = Math.max(lv[id] ?? 0, P.lv[id]);
  const gone = (id) => !(stay(id) && P.tree.includes(id));   // kept nodes you still own needn't be remembered; unowned ones must
  P.memory = mem.filter(gone);
  P.memLv = Object.fromEntries(Object.entries(lv).filter(([id, n]) => n >= 1 && P.memory.includes(id)));
}
const keptMig = (id) => (NODES[id].tree === 'temporal' && !NODES[id].resets) || NODES[id].cur === 'legacy';
export function greatMigration(s) {
  if (s.cosmos.after) return 'Not in the dark.';
  if (!has(s, 'solarmind')) return 'Needs The Solar Mind first.';
  const g = legacyGain(s);
  if (g < 1) return 'Not enough Shards earned yet.';
  const P = s.prestige;
  P.legacy += g; P.legacyAll += g; P.migrations++;
  const stay = (id) => keptMig(id) || s.multi.keys.includes(id);
  remember(P, stay);
  P.tree = P.tree.filter(stay);
  P.lv = Object.fromEntries(Object.entries(P.lv).filter(([id]) => stay(id)));
  grant(s);
  P.knowledge = 0; P.knowledgeAll = 0; P.shards = 0; P.shardsAll = 0; P.probes = 0; P.systems = 0; P.bh = 0; P.ships = []; P.reached = []; P.filaments = 0; P.bek = 0; s.settled = [];
  keepThrough(s);
  s.stats.computeCycle = 0;
  resetRun(s);
  return null;
}
// ── prestige layer 4: Universal Recursion. Needs The Local Mind. Starts over in a new universe (a new
// seed); the old one becomes a card in the Multiverse with a focus. Keeps achievements, stats, settings,
// the Legacy tree (and the Expansionist tree with Kept charts) and the Multiverse; everything else resets.
export const foldGain = (s) => (has(s, 'localmind') ? Math.floor((FOLD.base + FOLD.perGalaxy * s.prestige.reached.length + FOLD.perLegacyDecade * Math.log10(1 + s.prestige.legacyAll)) * M(s, 'ukGain')) : 0);
const RESET_KEEP = new Set(['ach', 'stats', 'news', 'auto', 'multi', 'playT', 'trans']);
// keys: the keystones to keep (default: every one owned); at most one per tree, since a pair is exclusive
export function fold(s, focus = 'uk', keys = keystoneChoices(s)) {
  if (!has(s, 'localmind')) return 'Needs The Local Mind first.';
  if (!FOCUS[focus]) return 'Unknown focus.';
  const g = foldGain(s);
  if (g < 1) return 'Not enough yet.';
  if (s.trans.conj) { if (conjIs(s, 'recursion')) { endConj(s, true); return null; } return 'Not inside a Conjecture: prove it or abandon it first.'; }
  const U = s.multi, P = s.prestige, keepX = U.tree.includes('u_keepx');
  U.keys = keystoneChoices(s).filter((id) => keys.includes(id));
  const keep = (id) => NODES[id]?.cur === 'legacy' || (keepX && NODES[id]?.tree === 'expansionist') || U.keys.includes(id);
  if (U.worlds.length >= MAX_WORLDS) U.worlds.shift();
  U.worlds.push({ cell: freeCell(s), seed: s.seed, age: s.age, gal: P.reached.length, focus, ...(s.trans.active.length ? { laws: [...s.trans.active] } : {}), ...(ownName(s, -1) ? { name: ownName(s, -1) } : {}) });
  delete U.here;
  U.folds++; U.uk += g; U.ukAll += g;
  s.trans.era.folds++; s.trans.era.uk += g;
  if (s.trans.tree.includes('a_rewrite')) s.trans.write = true;
  s.stats.maxAge = Math.max(s.stats.maxAge ?? 0, maxAge(s));
  remember(P, keep);
  const tree = P.tree.filter(keep), lv = Object.fromEntries(Object.entries(P.lv).filter(([id]) => keep(id)));
  const shards = keepX ? { shards: P.shards, shardsAll: P.shardsAll } : {}, { memory, memLv } = P;
  const fresh = newState(((s.seed ^ Math.imul(U.folds, 0x9e3779b1)) >>> 0) || 1), evLast = s.events.last;
  adopt(s, fresh, RESET_KEEP);
  s.events.last = evLast;   // Auto-decide's answers outlast a fold (r11.1: they used to be forgotten; Eric)
  Object.assign(s.prestige, { tree, lv, memory, memLv }, shards);
  s.spark.next = s.playT + fresh.spark.next;
  Object.assign(s.stats, { computeCycle: 0, computeRun: 0, clicksRun: 0, streak: 0 });
  s.news.cur = null; s.news.queue = [];
  grant(s); resetRun(s); keepThrough(s);
  return null;
}
export const uLevel = (s, id) => (UNODES[id]?.repeat ? s.multi.lv[id] ?? 0 : s.multi.tree.includes(id) ? 1 : 0);
export const uCost = (s, id) => Math.ceil(UNODES[id].cost * (UNODES[id].repeat ? UNODES[id].repeat ** uLevel(s, id) : 1));
export function uNeed(s, id) {
  const N = UNODES[id];
  if (!N) return 'Unknown.';
  if (!N.repeat && s.multi.tree.includes(id)) return 'Owned.';
  const miss = uneeds(N).filter((a) => !s.multi.tree.includes(a));
  if (miss.length) return `Needs ${miss.map((a) => UNODES[a].name).join(' and ')} first.`;
  if (s.multi.uk < uCost(s, id)) return 'Not enough Universal Knowledge.';
  return null;
}
export function uBuy(s, id) {
  const why = uNeed(s, id);
  if (why) return why;
  s.multi.uk -= uCost(s, id);
  if (UNODES[id].repeat) s.multi.lv[id] = (s.multi.lv[id] ?? 0) + 1;
  if (!s.multi.tree.includes(id)) s.multi.tree.push(id);
  return null;
}
// ── prestige layer 5: Transcendence (docs/recursion/RECURSION-TRANSCENDENCE-PLAN.md). Needs The Proof. Ends an Era for
// Axioms; resets Universal Knowledge and its tree and everything a fold does; keeps the Multiverse's
// universes, achievements, the Laws known, the Theorems proved and the Axiom tree.
const aHas = (s, prop) => s.trans.tree.filter((id) => ANODES[id][prop]).map((id) => ANODES[id][prop]);
export function axiomGain(s) {
  if ((!has(s, 'theproof') && !s.cosmos?.ended) || s.trans.conj) return 0;
  const E = s.trans.era, proofMul = aHas(s, 'proofMul').reduce((a, v) => a * v, 1), axMul = aHas(s, 'axMul').reduce((a, v) => a * v, 1);
  const raw = AXIOMS.perProof * (E.proofs - (E.paid ?? 0)) * proofMul +   // r14.1: tiers pay at once (era.paid); older saves' unpaid ones here
    AXIOMS.perFold * E.folds + AXIOMS.perUkDecade * Math.floor(Math.log10(1 + E.uk)) + (s.trans.eras ? 0 : AXIOMS.first);
  return Math.max(1, Math.floor(raw * axMul * transMul(s, 'axGain') * (1 + (s.trans.depth ?? 0) / 2) * (s.cosmos?.ended ? 2 : 1)));   // axGain: Plain Butter Cookies (r12.1)
}
export function transcend(s) {
  if (s.trans.conj) return 'Not inside a Conjecture.';
  if (!has(s, 'theproof') && !s.cosmos.ended) return 'Needs The Proof first.';
  const g = axiomGain(s), T = s.trans, U = s.multi;
  const lump = Math.floor(Math.log10(1 + T.era.uk));   // the attic: a few Heirlooms an Era (opens at the first)
  T.axioms += g; T.axiomsAll += g; T.eras++;
  atticPay(s, lump * atticGain(s));
  T.era = { folds: 0, proofs: 0, uk: 0 }; T.write = true;
  s.stats.maxAge = Math.max(s.stats.maxAge ?? 0, maxAge(s));
  // the Multiverse keeps its universes; Universal Knowledge and its tree start over (with the Axiom tree's head start)
  const startUk = aHas(s, 'startUk').reduce((a, v) => a + v, 0);
  s.multi = { ...newMulti(), folds: U.folds, worlds: U.worlds, uk: startUk, ukAll: startUk, ...(U.next ? { next: U.next } : {}) };
  remember(s.prestige, () => false);
  const { memory, memLv } = s.prestige;
  const fresh = newState(((s.seed ^ Math.imul(U.folds + 7919 * T.eras, 0x9e3779b1)) >>> 0) || 1), evLast = s.events.last;
  adopt(s, fresh, RESET_KEEP);
  s.events.last = evLast;   // and Auto-decide's answers
  Object.assign(s.prestige, { memory, memLv });   // Auto-specialize remembers across Eras too
  s.spark.next = s.playT + fresh.spark.next;
  Object.assign(s.stats, { computeCycle: 0, computeRun: 0, clicksRun: 0, streak: 0 });
  s.news.cur = null; s.news.queue = [];
  resetRun(s);
  return null;
}
// ── Grandma's Attic (r14.0, content/attic.js): the final tree. Never reset; opens at the first Transcendence
const SHELF_AT = SHELVES.map((x) => bigOf(x.at));
const heirSum = (s, f) => { const A = s.trans.attic; let a = 0; for (const id of A.own) { const N = HEIR[id], v = f(N); if (v) a += v * (N.repeat ? A.lv[id] ?? 0 : 1); } return a; };
export const atticGain = (s) => 1 + heirSum(s, (N) => N?.fx?.add?.heir);   // Heirloom income: gains add, so they can't compound
export const atticRate = (s) => (ATTIC.perHour + ATTIC.perEnding * (s.trans.endings?.length ?? 0) + ATTIC.perEra * s.trans.eras) * atticGain(s);   // an hour
export const atticAway = (s) => Math.min(ATTIC.awayMax, ATTIC.awayDays + heirSum(s, (N) => N?.away));   // days away that still earn
function atticPay(s, x) { if (!(x > 0)) return; const A = s.trans.attic; A.h += x; A.hAll += x; }
function atticEarn(s, dt) { atticPay(s, (atticRate(s) * dt) / 3600); }
// the far shelves: the most compute one run has made; each shelf it passes is found, pays its lump, opens its branch
function atticShelves(s) {
  const A = s.trans.attic;
  A.best = bmax(A.best, s.stats.computeRun ?? 0);
  SHELVES.forEach((sh, k) => { if (!A.shelves.includes(k) && gte(A.best, SHELF_AT[k])) { A.shelves.push(k); atticPay(s, sh.pay); s.trans.note = { kind: 'shelf', id: String(k) }; } });
}
export const atticLevel = (s, id) => { const A = s.trans.attic; return HEIR[id]?.repeat ? A.lv[id] ?? 0 : A.own.includes(id) ? 1 : 0; };
export const atticCost = (s, id) => { const N = HEIR[id]; return N.repeat ? mul(N.cost, pow(N.repeat, atticLevel(s, id))) : N.cost; };
export function atticNeed(s, id) {
  const N = HEIR[id], A = s.trans.attic;
  if (!N) return 'No such keepsake.';
  if (!atticOpen(s)) return 'The attic opens at your first Transcendence.';
  if (!N.repeat && A.own.includes(id)) return 'Already yours.';
  if (N.kind === 'shelf' && !A.shelves.includes(N.shelf)) return `Still taped shut: one run past ${SHELVES[N.shelf].at} FLOP opens it.`;
  for (const e of [N.ending, N.ending2]) if (e && !(s.trans.endings ?? []).includes(e)) return `Still taped shut: needs the ending ${WINGS_[e].ending}.`;
  const miss = N.needs.filter((q) => !A.own.includes(q));
  if (miss.length) return `Needs ${miss.map((q) => HEIR[q].name).join(', ')} first.`;
  if (lt(A.h, atticCost(s, id))) return 'Not enough Heirlooms.';
  return null;
}
function atticStart(s, id) { const st = HEIR[id]?.start; if (st) for (const [b, n] of Object.entries(st.b)) s.b[b] = Math.max(s.b[b] ?? 0, n); }
export function atticBuy(s, id) {
  const why = atticNeed(s, id);
  if (why) return why;
  const N = HEIR[id], A = s.trans.attic;
  A.h = toNum(sub(A.h, atticCost(s, id)));
  if (N.repeat) A.lv[id] = (A.lv[id] ?? 0) + 1;
  if (!A.own.includes(id)) A.own.push(id);
  atticStart(s, id);   // a head start comes at once, not at the next reset
  return null;
}
// ── the ending (r11.0). After The Last Proof, Grandma's kitchen: take the cookie and go a Recursion deeper
// (a Transcendence with Axioms ×2; depth +1, which raises every Axiom gain after it and opens a Theorem tier),
// or not yet. Nothing is ever wiped that a Transcendence doesn't. The ending: the epilogue the Ruleset earned.
export function endingOf(s) {
  const T = s.trans, act = T.active;
  if (!act.length) return 'bare';
  if (harmoniesOn(T).length >= CHORD) return 'chord';
  const n = {};
  for (const id of act) { const d = LAWS[id]?.d; if (d) n[d] = (n[d] ?? 0) + 1; }
  return Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}
// ── prestige layer 6 (r12.2): the laptop inside the cookie (content/inner.js). Opens a Recursion deep. Fed a
// share of your compute, it thinks log10(1 + FLOP/s) × share × feed × speed thoughts a second and climbs
// Ages I–X by itself; while fed, your compute ×(1 − share) × echo^(its age − 1). At its Age X: its cookie,
// Crumbs for the kitchen tree, and it starts over a run deeper. It waits in a Conjecture (the spare key aside).
export const innerOpen = (s) => (s.trans.depth ?? 0) >= 1;
const kLv = (I, id) => (KNODES[id]?.repeat ? I.lv[id] ?? 0 : I.tree.includes(id) ? 1 : 0);
export function innerTraits(s) {
  const n = { speed: 0, echo: 0, crumbs: 0 };
  for (const id of s.trans.inner.laws) { const t = TRAIT[LAWS[id]?.d]; if (t) n[t]++; }
  return n;
}
export const innerSpeed = (s) => INNER.trait ** innerTraits(s).speed * KNODES.k_fast.fx.speed ** kLv(s.trans.inner, 'k_fast') * toNum(transMul(s, 'innerSpeed'));   // × the Ember Cake wing
export const innerEchoBase = (s) => INNER.echo + INNER.echoPerLaw * innerTraits(s).echo + KNODES.k_echo.fx.echo * kLv(s.trans.inner, 'k_echo');
export const innerEcho = (s) => innerEchoBase(s) ** (s.trans.inner.age - 1);
export const innerClauses = (s) => INNER.clauses + (s.trans.inner.tree.includes('k_clause3') ? 1 : 0) + (s.trans.inner.tree.includes('k_clause4') ? 1 : 0);
export const innerNeed = (s) => { const I = s.trans.inner; return INNER.need * INNER.grow ** (I.age - 1) * INNER.deeper ** I.runs; };
export const innerCrumbs = (s) => Math.floor(INNER.crumbs * (1 + s.trans.inner.runs) * INNER.trait ** innerTraits(s).crumbs * toNum(transMul(s, 'crumbs')));
// running: fed, open, and not waiting out a Conjecture
export const innerRuns = (s) => { const I = s.trans?.inner; return !!I && I.share > 0 && innerOpen(s) && (!s.trans.conj || I.tree.includes('k_key')); };
export function innerFlow(s) { return innerRuns(s) ? (1 - s.trans.inner.share) * innerEcho(s) : 1; }
export const innerRate = (s, r) => (innerRuns(s) && s.trans.inner.age < 10 ? blog10(add(1, bmax(0, r.compute))) * s.trans.inner.share * INNER.feed * innerSpeed(s) : 0);
function innerTick(s, r) {
  const I = s.trans.inner;
  if (!innerRuns(s)) return;
  if (I.age < 10) {
    I.prog += innerRate(s, r);
    while (I.age < 10 && I.prog >= innerNeed(s)) { I.prog -= innerNeed(s); I.age++; I.best = Math.max(I.best, I.age); }
    if (I.age >= 10) I.prog = 0;
  }
  if (I.age >= 10 && I.tree.includes('k_way')) innerCookie(s);
}
export function setShare(s, v) {
  if (!innerOpen(s)) return 'Not yet: a Recursion deeper first.';
  if (!SHARES.includes(v)) return 'Not a share.';
  s.trans.inner.share = v;
  return null;
}
// its Laws: from the ones you know; a change starts its current age over
export function innerLaw(s, id) {
  const I = s.trans.inner;
  if (!innerOpen(s)) return 'Not yet: a Recursion deeper first.';
  if (!s.trans.known.includes(id)) return 'You don’t know that Law yet.';
  if (I.laws.includes(id)) I.laws = I.laws.filter((x) => x !== id);
  else { if (I.laws.length >= innerClauses(s)) return 'No empty clause.'; I.laws.push(id); }
  I.prog = 0;
  return null;
}
export function innerCookie(s) {
  const I = s.trans.inner;
  if (I.age < 10) return 'Not yet: it has to reach its Age X.';
  const c = innerCrumbs(s);
  I.best = Math.max(I.best, I.age);
  I.crumbs += c; I.crumbsAll += c; I.runs++;
  I.age = I.tree.includes('k_left') ? KNODES.k_left.fx.start : 1; I.prog = 0;
  return null;
}
export const kCost = (s, id) => { const N = KNODES[id]; return Math.ceil(N.cost * (N.repeat ? N.grow ** kLv(s.trans.inner, id) : 1)); };
export function kNeed(s, id) {
  const N = KNODES[id], I = s.trans.inner;
  if (!N) return 'Unknown.';
  if (!N.repeat && I.tree.includes(id)) return 'Already yours.';
  if (N.needs && !I.tree.includes(N.needs)) return `Needs ${KNODES[N.needs].name} first.`;
  if (I.crumbs < kCost(s, id)) return `Needs ${kCost(s, id)} Crumbs.`;
  return null;
}
export function buyKnode(s, id) {
  const why = kNeed(s, id);
  if (why) return why;
  const I = s.trans.inner;
  I.crumbs -= kCost(s, id);
  if (!I.tree.includes(id)) I.tree.push(id);
  if (KNODES[id].repeat) I.lv[id] = (I.lv[id] ?? 0) + 1;
  return null;
}
export function takeCookie(s) {
  if (!s.cosmos.ended) return 'Not yet: The Last Proof first.';
  if (s.trans.conj) return 'Not inside a Conjecture.';
  const T = s.trans, e = endingOf(s);
  const why = transcend(s);
  if (why) return why;
  const fresh = !T.endings.includes(e);
  if (fresh) T.endings.push(e);
  T.depth++;
  T.note = { kind: 'deeper', depth: T.depth, ending: e, fresh };   // fresh: a new ending, so a new recipe (r12.1)
  return null;
}
export const lawSlots = (s) => BASE_SLOTS + aHas(s, 'slots').reduce((a, v) => a + v, 0);
// the Ruleset: which known Laws are in force. Rewritten only while it can be written (a new Era, or a fold with
// Amendments); once set, an empty clause can still be filled (Eric bought a fourth clause mid-Era and couldn't use
// it), but no Law comes out, and not inside a Conjecture
export const addOnly = (s) => s.trans.eras > 0 && !s.trans.write && !s.trans.conj;
export function setLaws(s, ids) {
  const T = s.trans;
  if (!T.eras) return 'Transcend first.';
  if (!T.write && !(addOnly(s) && Array.isArray(ids) && ids.length > T.active.length && T.active.every((id) => ids.includes(id))))
    return 'The Ruleset is set for this universe: an empty clause can be filled, but changing a Law waits for your next Transcendence (or a fold, with Amendments).';
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length || ids.some((id) => !T.known.includes(id))) return 'Unknown law.';
  if (ids.length > lawSlots(s)) return `The Ruleset is full (${lawSlots(s)} Laws): click a lit Law to take it out, then pick this one.`;
  T.active = [...ids];
  for (const h of harmoniesOn(T)) if (!T.harm.includes(h)) { T.harm.push(h); T.note = { kind: 'harmony', id: h }; }
  return null;
}
// the Ruleset is open (a new Era, or a fold with Amendments) with room for Laws you know: auto-distill doesn't
// take the first distillation, which would close it, till you fill it or keep it (Eric: it closed in seconds, and
// he'd never written one). Not with the Machine on "every": it Transcends by itself, and mustn't stall overnight
// r12: the Last Age: auto-distill and the Machine wait, through the hour The Last Proof needs and after it, until you
// take the cookie (Eric's save reached the Last Age in seconds and auto-distill threw it away inside half an hour;
// held, it proved The Last Proof in 45 min and the Machine folded the ending away the next second)
export const lastStand = (s) => s.age >= 10 && !s.trans.conj;
// r13: and a new Era's first WRITE_HOLD seconds, full or not (Eric: "trying to change them right after a cookie, which is a
// natural place, and it won't let me": his Ruleset came through full, so auto-distill closed it in seconds)
export const WRITE_HOLD = 600;
// r13.1: the Machine on "every" still gets the ten minutes (Eric's Ruleset closed 5 s after a cookie with it on "every");
// it only skips the open-ended wait for an empty clause, which could stall it overnight
export const rulesetWait = (s) => { const T = s.trans; return T.write && T.eras > 0 && !T.conj && ((T.machine.preset !== 'every' && T.active.length < Math.min(lawSlots(s), T.known.length)) || (T.era.folds === 0 && s.t < WRITE_HOLD)); };
export function keepLaws(s) {
  if (!s.trans.write) return 'The Ruleset is already set for this universe.';
  if (s.trans.conj) return 'Not inside a Conjecture.';
  s.trans.write = false;
  return null;
}
export function toggleLaw(s, id) {
  const a = s.trans.active;
  return setLaws(s, a.includes(id) ? a.filter((x) => x !== id) : [...a, id]);
}
export const aLevel = (s, id) => (ANODES[id]?.repeat ? s.trans.lv[id] ?? 0 : s.trans.tree.includes(id) ? 1 : 0);
export const aCost = (s, id) => Math.ceil(ANODES[id].cost * (ANODES[id].repeat ? ANODES[id].repeat ** aLevel(s, id) : 1));
export function aNeed(s, id) {
  const N = ANODES[id];
  if (!N) return 'Unknown.';
  if (!N.repeat && s.trans.tree.includes(id)) return 'Owned.';
  const miss = aneeds(N).filter((a) => !s.trans.tree.includes(a));
  if (miss.length) return `Needs ${miss.map((a) => ANODES[a].name).join(' and ')} first.`;
  if (s.trans.axioms < aCost(s, id)) return 'Not enough Axioms.';
  return null;
}
export function aBuy(s, id) {
  const why = aNeed(s, id);
  if (why) return why;
  const T = s.trans;
  T.axioms -= aCost(s, id);
  if (ANODES[id].repeat) T.lv[id] = (T.lv[id] ?? 0) + 1;
  if (!T.tree.includes(id)) T.tree.push(id);
  if (ANODES[id].startUk && T.eras && !T.era.folds) { s.multi.uk += ANODES[id].startUk; s.multi.ukAll += ANODES[id].startUk; }   // bought early in an Era: its head start at once
  return null;
}
// ── Theorems: a Conjecture sets your universe aside (held, untouched) and starts a fresh one under the
// Theorem's rule. Reach the tier's goal to prove it; abandon (or break the rule) to go back as you were.
const CONJ_KEEP = new Set(['ach', 'stats', 'news', 'auto', 'multi', 'playT', 'trans']);
export const theoremTier = (s, id) => s.trans.theorems[id] ?? 0;
// r14.1, mastery: tiers proved, all Theorems together; a set: every Theorem at tier `at` or past it
const thmTiers = (T) => Object.values(T.theorems).reduce((a, v) => a + v, 0);
const thmSet = (T, at) => THEOREM_IDS.every((id) => (T.theorems[id] ?? 0) >= at);
export const masteryTiers = (s) => thmTiers(s.trans);
export const masterySet = (s, at) => thmSet(s.trans, at);
// r14.1: a tier's Axioms, paid the moment it's proved (Eric: "more rewarding"), with the same multipliers a
// Transcendence gives them
export const proofAxioms = (s) => Math.max(1, Math.floor(AXIOMS.perProof * aHas(s, 'proofMul').reduce((a, v) => a * v, 1) * aHas(s, 'axMul').reduce((a, v) => a * v, 1) * transMul(s, 'axGain') * (1 + (s.trans.depth ?? 0) / 2)));
function proveTier(s, C) {
  const T = s.trans, ax = proofAxioms(s), law = THEOREMS[C.id].rewards[C.tier]?.law ?? null;
  T.theorems[C.id] = C.tier; T.era.proofs++; T.era.paid = (T.era.paid ?? 0) + 1;
  T.axioms += ax; T.axiomsAll += ax;
  if (law && !T.known.includes(law)) T.known.push(law);
  (C.got ??= []).push({ tier: C.tier, ax, ...(law ? { law } : {}) });
}
export const conjGoal = (id, tier) => THEOREMS[id].goals[Math.min(tier, T_TIERS) - 1];
// r14.1: a repeated goal (the Age a tier already proved this run reached) also needs ×10 that proof's compute
export const conjTenfold = (C) => C.lg !== undefined && conjGoal(C.id, C.tier) <= C.lg;
// r14.2: counted in powers of ten, so it holds past 1e300 (Eric: "age x again with x10 compute, and I clearly have
// passed that age with more compute": the count stopped at 1e300, and the goal past it, 1e301, could never come)
export const conjLog = (C) => toNum(blog10(bmax(1, C.flop ?? 0)));
export const conjFlopNeed = (C) => pow(10, (C.lf ?? 0) + 1);
const conjReached = (C, s) => s.age >= conjGoal(C.id, C.tier) && (!conjTenfold(C) || conjLog(C) >= (C.lf ?? 0) + 1 - 1e-9);
export const maxTier = (s) => T_TIERS + (s.trans.depth ?? 0);   // each Recursion deeper opens one more tier
export function theoremNeed(s, id) {
  const T = s.trans;
  if (!THEOREMS[id]) return 'Unknown.';
  if (!T.eras) return 'Transcend first.';
  if (T.conj) return 'One Conjecture at a time.';
  if (theoremTier(s, id) >= maxTier(s)) return 'Proved, every tier.';
  return null;
}
// ── Daily Conjectures (r11.0): today's Theorem and tier under today's three Laws, the same for everyone (the
// date is the seed; the page passes the date in, the engine never reads a clock). Prove it today: +1 Axiom, and
// a streak if you proved yesterday's too. Your own Ruleset sits it out; the tiers you've proved don't change.
const hashStr = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };
const dayNum = (d) => { const [y, m, dd] = d.split('-').map(Number); const a = Math.floor((14 - m) / 12), Y = y + 4800 - a, Mo = m + 12 * a - 3; return dd + Math.floor((153 * Mo + 2) / 5) + 365 * Y + Math.floor(Y / 4) - Math.floor(Y / 100) + Math.floor(Y / 400); };
export const DAILY_RE = /^\d{4}-\d{2}-\d{2}$/;
export function dailyOf(date) {
  const h = hashStr(`recursion:${date}`), ths = THEOREM_IDS.filter((id) => !THEOREMS[id].fold), laws = [];
  for (let k = 1; laws.length < 3; k++) { const l = LAW_IDS[hashStr(`${date}:${k}`) % LAW_IDS.length]; if (!laws.includes(l)) laws.push(l); }
  return { date, id: ths[h % ths.length], tier: 1 + (h >>> 8) % 3, laws };
}
export function dailyNeed(s, date) {
  const T = s.trans;
  if (!DAILY_RE.test(date ?? '')) return 'No date.';
  if (!T.eras) return 'Transcend first.';
  if (T.conj) return 'One Conjecture at a time.';
  if (T.daily.date === date && T.daily.done) return 'Proved today. Come back tomorrow.';
  return null;
}
export function startDaily(s, date) {
  const why = dailyNeed(s, date);
  if (why) return why;
  const D = dailyOf(date);
  return startConj(s, D.id, D);
}
export function startConj(s, id, daily = null) {
  const why = daily ? null : theoremNeed(s, id);
  if (why) return why;
  const T = s.trans, held = {};
  for (const k in s) if (!CONJ_KEEP.has(k)) held[k] = deepCopy(s[k]);
  const fresh = newState(((s.seed ^ Math.imul(0x51ed27, 1 + Object.keys(T.theorems).length + 31 * T.eras + id.length)) >>> 0) || 1);
  const legacy = s.prestige.tree.filter((n) => NODES[n]?.cur === 'legacy'), lv = Object.fromEntries(Object.entries(s.prestige.lv).filter(([n]) => legacy.includes(n)));
  adopt(s, fresh, CONJ_KEEP);
  // and Auto-decide's answers, as a Transcendence keeps them: without them the first event of a Conjecture waited
  // for you forever, the Automation Crisis never came, and every Conjecture stopped in Age II (Eric)
  s.events.last = { ...held.events.last };
  if (!THEOREMS[id].bare) Object.assign(s.prestige, { tree: legacy, lv });   // the Fundamental tree comes along (not into Amnesia)
  // and Auto-specialize's memory, as a Transcendence keeps it: without it the auto tree had nothing to rebuy in a
  // Conjecture (Eric). Into Amnesia too: it starts with no nodes, but buying them back as you earn is fair play
  // Plus every node you own at home, first, in the order you bought them: the ones a Singularity keeps (Night
  // shift, Background jobs…) were never in the memory, so nothing rebought them here, and the nodes that need them
  // never came (Eric: the tree didn't fill out in a Conjecture). Only for the Conjecture: the memory is held too
  const H = held.prestige, memory = [...H.tree.filter((n) => !s.prestige.tree.includes(n)), ...H.memory.filter((n) => !H.tree.includes(n))], memLv = {};
  for (const n of memory) { const l = Math.max(H.memLv[n] ?? 0, H.lv[n] ?? 0); if (l >= 1) memLv[n] = l; }   // only what's in the list: the save check refuses the rest
  Object.assign(s.prestige, { memory, memLv });
  T.conj = daily ? { id, tier: daily.tier, t0: s.playT, held, daily: { date: daily.date, laws: [...daily.laws] } } : { id, tier: theoremTier(s, id) + 1, t0: s.playT, held };
  s.spark.next = s.playT + fresh.spark.next;
  s.news.cur = null; s.news.queue = [];
  grant(s); resetRun(s);
  return null;
}
// back to the universe that was set aside; proved: the tier, its Axioms (counted at Transcendence) and its reward
export function endConj(s, proved, why = '') {
  const T = s.trans, C = T.conj;
  if (!C) return 'No Conjecture under way.';
  if (proved && !C.daily && !C.got?.some((g) => g.tier === C.tier)) proveTier(s, C);   // the fold inside The Proof by Recursion, or the last tier of a climb
  for (const k in C.held) s[k] = C.held[k];
  T.conj = null;
  if (C.daily) {
    const D = T.daily, date = C.daily.date;
    if (proved) {
      D.streak = D.date && D.done && dayNum(date) - dayNum(D.date) === 1 ? D.streak + 1 : D.date === date && D.done ? D.streak : 1;
      D.date = date; D.done = true; D.best = Math.max(D.best, D.streak); D.proved++;
      T.axioms++; T.axiomsAll++;
    }
    T.note = { kind: proved ? 'dailyok' : 'dailyfail', id: C.id, tier: C.tier, why };
    return null;
  }
  // every tier proved on the way stays, however it ends (a rule broken, abandoned, the last tier reached)
  const got = C.got ?? [];
  if (got.length) T.note = { kind: 'proved', id: C.id, tier: got.at(-1).tier, tiers: got, law: got.at(-1).law ?? null, ...(proved ? {} : { why }) };
  else T.note = { kind: 'failed', id: C.id, tier: C.tier, why };
  return null;
}
export const abandonConj = (s) => endConj(s, false, 'abandoned');
function conjCheck(s) {
  const C = s.trans.conj, Th = THEOREMS[C.id];
  if (C.id === 'alignment' && s.align < 50 - 1e-6) return !endConj(s, false, 'Alignment fell below 50.');
  if (Th.clock && s.playT - C.t0 > Th.clock) return !endConj(s, false, 'Out of time.');
  if (!Th.fold && conjReached(C, s)) {
    if (C.daily) return !endConj(s, true);
    // r14.1, climbing (Eric: "easier in terms of doing multiple"): the tier is proved, and the same universe goes on
    // toward the next one, every tier to the last. A tier whose goal is the Age already reached this run (equal
    // goals, and the deeper tiers: tier V's goal again) needs ×10 the compute this run had made at the last proof
    const from = C.got?.length ?? 0;
    for (;;) {
      proveTier(s, C); C.lf = conjLog(C); C.lg = conjGoal(C.id, C.tier);
      const nx = C.tier + 1;
      if (nx > maxTier(s)) { endConj(s, true); s.trans.note.stop = 'top'; return true; }
      C.tier = nx;
      if (!conjReached(C, s)) break;
    }
    s.trans.note = { kind: 'qed', id: C.id, tiers: C.got.slice(from) };
    return false;
  }
  // r14.2: The Last Proof inside a Conjecture: its universe is done, and the cookie and the fold are closed in one, so
  // it ends here, every tier proved on the way kept (Eric: "if I'm in a theorem and get to grandma's kitchen, I can't get out")
  if (s.cosmos.ended) return !endConj(s, false, 'The Last Proof ended its universe');
  return false;
}
// a universe's name: the one you gave it, or its number. i = -1 is the universe you're in now: its name is
// held in the Multiverse with its seed, so it goes with it into a fold (and a Conjecture's fresh universe has none)
export const NAME_MAX = 32;
export const cleanName = (t) => String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
export function ownName(s, i) {
  if (i < 0) { const h = s.multi.here; return h && h.seed === s.seed ? h.name : ''; }
  return s.multi.worlds[i]?.name ?? '';
}
export const uniName = (s, i) => ownName(s, i) || (i < 0 ? 'This universe' : `Universe #${i + 1}`);
export function nameUniverse(s, i, text) {
  const U = s.multi, n = cleanName(text);
  if (i < 0) { if (n) U.here = { seed: s.seed, name: n }; else delete U.here; return null; }
  const w = U.worlds[i];
  if (!w) return 'No such universe.';
  if (n) w.name = n; else delete w.name;
  return null;
}
export function setFocus(s, i, focus) {
  const w = s.multi.worlds[i];
  if (!w) return 'No such universe.';
  if (!FOCUS[focus]) return 'Unknown focus.';
  w.focus = focus;
  return null;
}
// nodes an owned node hands out for free (Instinct)
function grant(s) {
  // until nothing new: a granted node can grant more (Instinct of ages → Second nature → Warm start…)
  for (let more = true; more;) { more = false; for (const id of [...s.prestige.tree]) for (const g of NODES[id].grant ?? []) if (!s.prestige.tree.includes(g)) { s.prestige.tree.push(g); more = true; } }
}
export const nodeLevel = (s, id) => (NODES[id]?.repeat ? s.prestige.lv[id] ?? 0 : s.prestige.tree.includes(id) ? 1 : 0);
// a repeatable's price also grows with its layer's resets (r7.0, B3): Knowledge levels with each Singularity,
// Shard levels with each Migration, Legacy levels with each fold (r9.0), so a late pile still buys a few levels, not fifteen
export const resetPrice = (s, id) => { const N = NODES[id]; return !N.repeat ? 1 : N.cur === 'legacy' ? 1 + RESET_PRICE.legacy * s.multi.folds : N.cur === 'shards' ? 1 + RESET_PRICE.shards * s.prestige.migrations : 1 + RESET_PRICE.knowledge * s.prestige.sings; };
export const nodeCost = (s, id) => ceilx(mul(NODES[id].cost, NODES[id].repeat ? mul(pow(NODES[id].repeat, nodeLevel(s, id)), resetPrice(s, id)) : 1));
// Math.ceil, for a value that may be Big (a Big has no fraction worth rounding)
const ceilx = (x) => (isBig(x) ? x : Math.ceil(x));
export function nodeNeed(s, id) {
  const n = NODES[id];
  if (!n) return 'Unknown.';
  if (!n.repeat && s.prestige.tree.includes(id)) return 'Owned.';
  const own = s.prestige.tree, miss = needsOf(n).filter((a) => !own.includes(a));
  if (miss.length) return `Needs ${miss.map((a) => NODES[a].name).join(' and ')} first.`;
  if (n.any && !n.any.some((a) => own.includes(a))) return `Needs ${n.any.map((a) => NODES[a].name).join(' or ')} first.`;
  const lock = lockedBy(id, own);
  if (lock) return `You chose ${NODES[lock].name}; it’s one or the other (redistribute to switch).`;
  if (lt(s.prestige[n.cur ?? 'knowledge'], nodeCost(s, id))) return { shards: 'Not enough Shards.', legacy: 'Not enough Legacy.' }[n.cur] ?? 'Not enough Knowledge.';
  return null;
}
const REPEAT_IDS = NODE_IDS.filter((id) => NODES[id].repeat);
// something in the trees you can buy now, a node or a level (the Specialize tab's dot)
export const treeReady = (s) => NODE_IDS.some((id) => !nodeNeed(s, id));
// currency waiting to be spent by hand, per tab (Eric: "if there's currency to spend and it's not something automated,
// should prompt subtly for action"): what each tab's dot says. Trees The Machine buys for you don't count
export function spendReady(s) {
  // out.parts: the same, per part of a pane ('trans:inner'), so the part's own button carries the dot too
  const T = s.trans, out = {}, say = (tab, what, part) => { out[tab] = out[tab] ? `${out[tab]} and ${what}` : what; if (part) (out.parts ??= {})[`${tab}:${part}`] = what; };
  if (T) {
    if (ANODE_IDS.some((id) => !aNeed(s, id))) say('trans', 'Axioms', 'axioms');
    if (innerOpen(s) && KNODE_IDS.some((id) => !kNeed(s, id))) say('trans', 'Crumbs', 'inner');
    if (atticOpen(s) && HEIR_IDS.some((id) => !atticNeed(s, id))) say('attic', 'Heirlooms');
  }
  if (MACHINE_OPTS.preset.indexOf(T?.machine?.preset) < 2 && UNODE_IDS_.some((id) => !uNeed(s, id))) say('fold', 'Universal Knowledge', 'tree');
  const spr = sprinkles(s), n = achCount(s);
  if (COSMETIC_IDS.some((id) => { const C = COSMETICS[id]; return !C.season && !C.ach && !cosOwned(s, id) && n >= cosNeed(id) && spr >= (C.spr ?? 0); })) say('shop', 'sprinkles');
  return out;
}
export function treeBuy(s, id) {
  const why = nodeNeed(s, id);
  if (why) return why;
  { const cur = NODES[id].cur ?? 'knowledge'; s.prestige[cur] = sub(s.prestige[cur], nodeCost(s, id)); }
  const fresh = !s.prestige.tree.includes(id);
  if (fresh) { s.prestige.tree.push(id); applyStart(s, id); }
  if (NODES[id].repeat) s.prestige.lv[id] = (s.prestige.lv[id] ?? 0) + 1;
  grant(s);
  return null;
}
// Redistribute: every Knowledge point spent in the four Knowledge trees comes back, and the run starts
// over (so it's free right after a distillation, and costs a run's progress later). Nodes owned through
// a Shard or Legacy node's grant were never paid for and stay; the Temporal tree stays (kept through a
// Singularity, so its Knowledge may come from an earlier cycle).
const granted = (s, id) => s.multi.keys.includes(id) || s.prestige.tree.some((o) => NODES[o]?.grant?.includes(id));   // kept keystones were free too
const refundable = (s, id, cur = 'knowledge') => !granted(s, id) && (cur === 'knowledge' ? !kept(id) : NODES[id].cur === cur);
const paid = (id, lv) => { const N = NODES[id]; if (!N.repeat) return N.cost; let t = 0; for (let l = 0; l < lv; l++) t = add(t, ceilx(mul(N.cost, pow(N.repeat, l)))); return t; };
export const respecRefund = (s, cur = 'knowledge') => s.prestige.tree.filter((id) => refundable(s, id, cur)).reduce((a, id) => add(a, paid(id, s.prestige.lv[id] ?? 0)), 0);
// cur: which tree's currency comes back ('knowledge', 'shards' or 'legacy'); the others' nodes stay
export function respec(s, cur = 'knowledge') {
  if (!['knowledge', 'shards', 'legacy'].includes(cur)) return 'No such tree.';
  const k = respecRefund(s, cur);
  if (lt(k, 1)) return { shards: 'No Shards spent to take back.', legacy: 'No Legacy spent to take back.' }[cur] ?? 'No Knowledge spent to take back.';
  const P = s.prestige, back = new Set(P.tree.filter((id) => refundable(s, id, cur)));
  P[cur] = add(P[cur], k);
  P.tree = P.tree.filter((id) => !back.has(id));
  P.lv = Object.fromEntries(Object.entries(P.lv).filter(([id]) => !back.has(id)));
  resetRun(s);
  grant(s);
  return null;
}
// once per save from before the Dec 2026 tree prices: give back what the cheaper nodes now save
export function treeRefund(s) {
  const was = (id, lv) => { const N = NODES[id], c = +OLD_COSTS[id]; if (!N.repeat) return c; let t = 0; for (let l = 0; l < lv; l++) t += Math.ceil(c * N.repeat ** l); return t; };
  let back = 0;
  for (const id of s.prestige.tree) if (OLD_COSTS[id] !== undefined && !s.prestige.tree.some((o) => NODES[o]?.grant?.includes(id))) back += was(id, s.prestige.lv[id] ?? 0) - paid(id, s.prestige.lv[id] ?? 0);
  s.prestige.knowledge = add(s.prestige.knowledge, Math.max(0, back));
  s.stats.treeV = 2;
  return back;
}
// ── the shop: ventures (this run) and cosmetics (forever), bought with capital
export const ventureLevel = (s, id) => s.ven?.[id] ?? 0;
export const ventureCost = (s, id) => mul(VENTURES[id].cost, pow(VENTURES[id].grow, ventureLevel(s, id)));
// Auto-invest: the shop's ventures, with capital nothing more pressing needs. Power comes first (nothing at
// all while draw is over 90% of capacity), then the capital price of the next breakthrough that costs capital
// once its research is a quarter there and you have half its price, then auto-power's share this second (while it still wants spare capacity). What's left is spare; a venture
// is bought once it costs no more than shopAt% of it, the cheapest first (the bake sale not while clicking is off).
// shopHold: where the capital is going, for the card (short: power is short; tech: the breakthrough held for)
export function shopHold(s, r = rates(s)) {
  const short = r.draw > 0.9 * r.cap;
  // a breakthrough is saved for only once you have half its price: a far-off one (Fully reusable rockets'
  // $5T, with $788B in hand) would otherwise hold back every dollar for hours (Eric)
  const next = TECH_IDS.filter((id) => TECH[id].capital && !techNeed(s, id) && gte(s.res.research, mul(0.25, techCost(s, id)))).sort((a, b) => TECH[a].capital - TECH[b].capital)[0] ?? null;
  const tech = next && gte(s.res.capital, 0.5 * TECH[next].capital) ? next : null, later = tech ? null : next;
  const held = tech ? bmin(s.res.capital, TECH[tech].capital) : 0;
  // Auto-power's share, only while it still wants spare capacity
  const growing = s.auto.power && autoOpen(s, 'power') && r.draw > 0 && r.cap < r.draw * (1 + Math.min(OC_FULL, autoNum(s, 'powerSpare') / 100));
  const power = growing ? bmin(sub(s.res.capital, held), div(mul(s.res.capital, autoNum(s, 'powerBudget')), 100)) : 0;
  return { short, tech, later, held, power, spare: short ? 0 : bmax(0, sub(sub(s.res.capital, held), power)) };
}
export const shopSpare = (s, r = rates(s)) => shopHold(s, r).spare;
export const nextVenture = (s) => VENTURE_IDS.filter((id) => !(VENTURES[id].max && ventureLevel(s, id) >= VENTURES[id].max) && !(id === 'bakesale' && clicksOff(s)))
  .sort((a, b) => cmpx(ventureCost(s, a), ventureCost(s, b)))[0] ?? null;
export function shopAuto(s, r = rates(s)) {
  let budget = div(mul(shopSpare(s, r), autoNum(s, 'shopAt')), 100);
  for (let i = 0; i < 10; i++) {
    const id = nextVenture(s), c = id && ventureCost(s, id);
    if (!id || gt(c, budget) || buyVenture(s, id)) break;
    budget = sub(budget, c);
  }
}
export function buyVenture(s, id) {
  const V = VENTURES[id];
  if (!V) return 'Unknown.';
  if (V.max && ventureLevel(s, id) >= V.max) return 'Maxed out.';
  const c = ventureCost(s, id);
  if (lt(s.res.capital, c)) return 'Not enough capital.';
  s.res.capital = sub(s.res.capital, c);
  s.ven ??= {};
  s.ven[id] = ventureLevel(s, id) + 1;
  return null;
}
// sprinkles (content/sprinkles.js): every achievement pays its grade's worth once, kept forever; the looks spend
// them (s.cos.spent). Looks bought with capital before r13.2 stay yours and cost nothing here
export const sprEarned = (s) => s.ach.reduce((a, id) => a + (ACHIEVEMENTS[id]?.map ? 0 : sprOf(id)), 0);
export const sprinkles = (s) => sprEarned(s) - (s.cos?.spent ?? 0);
export const cosNeed = (id) => COSMETICS[id]?.need ?? RARITY[COSMETICS[id]?.rarity]?.need ?? 0;
export const cosOwned = (s, id) => (COSMETICS[id]?.ach ? s.ach.includes(COSMETICS[id].ach) : !!s.cos?.own.includes(id));
export function buyCosmetic(s, id) {
  const C = COSMETICS[id];
  if (!C) return 'Unknown.';
  if (C.season) {   // a holiday charm: free while its day is on, one edition a year (s.cos.years)
    const H = holidayNow();
    if (H?.id !== C.season) return `It comes back for ${HOLIDAYS[C.season].name}.`;
    s.cos ??= { own: [], skin: null };
    const Y = ((s.cos.years ??= {})[id] ??= []);
    if (Y.includes(H.year)) return `You have this year’s already. Next one: ${HOLIDAYS[C.season].name} ${H.year + 1}.`;
    Y.push(H.year);
    if (s.cos.own.includes(id)) return null;
  } else {
    if (cosOwned(s, id)) return 'Owned.';
    if (C.ach) return 'Found, not bought.';
    const need = cosNeed(id), n = achCount(s);
    if (n < need) return `${RARITY[C.rarity]?.name ?? 'This one'}: it waits for ${need} achievements (you have ${n}).`;
    if (sprinkles(s) < C.spr) return 'Not enough sprinkles: achievements pay them.';
    s.cos ??= { own: [], skin: null };
    s.cos.spent = (s.cos.spent ?? 0) + C.spr;
  }
  s.cos ??= { own: [], skin: null };
  s.cos.own.push(id);
  if (C.kind === 'skin') s.cos.skin = id;
  if (C.kind === 'chip') (s.cos.chip ??= []).push(id);   // bling goes straight on
  return null;
}
// chip bling: wear any mix of what you own; this toggles one piece
// the decree: accept it ('now': SI everywhere at once) or put it off ('later': it creeps in anyway). Say no
// and it asks again as the drift goes on (content/decree.js, ui/si.js siAsk): siNo counts your noes, siNoAt the last.
export function siPick(s, pick) {
  const st = s.stats;
  if (st.siAt == null || st.siPick === 'now') return 'Not now.';
  if (pick !== 'now' && pick !== 'later') return 'Unknown.';
  if (pick === 'later') { st.siNo = Math.min(20, (st.siNo ?? (st.siPick ? 1 : 0)) + 1); st.siNoAt = s.playT; }
  st.siPick = pick;
  return null;
}
export function wearChip(s, id) {
  if (COSMETICS[id]?.kind !== 'chip' || !cosOwned(s, id)) return 'Not yours yet.';
  const on = s.cos.chip ??= [];
  if (on.includes(id)) on.splice(on.indexOf(id), 1); else on.push(id);
  return null;
}
export function wearSkin(s, id) {
  if (id && (COSMETICS[id]?.kind !== 'skin' || !cosOwned(s, id))) return 'Not yours yet.';
  s.cos ??= { own: [], skin: null };
  s.cos.skin = id || null;
  return null;
}
export function offlineRule(s) {
  if (hasNode(s, 'noOffline')) return null;
  let best = null;
  for (const id of s.prestige.tree) { const o = NODES[id]?.offline; if (o && (!best || o.rate * o.hours > best.rate * best.hours)) best = o; }
  for (const id of s.trans.attic?.own ?? []) { const o = HEIR[id]?.offline; if (o && (!best || o.rate * o.hours > best.rate * best.hours)) best = o; }   // the Stew wing
  if (!best) return null;
  return { rate: best.rate, hours: best.hours + (NODES.t5.offlineHours ?? 0) * (s.prestige.lv.t5 ?? 0) };
}

// ── automation
// Knowledge earned across every cycle (a Singularity resets Knowledge, not this). Saves from before it
// existed start from what keeps their unlocked automation unlocked.
// the highest age reached in any run (saves from before it existed: what their records show)
export const maxAge = (s) => Math.max(s.age, s.stats.maxAge ?? 0, ...s.stats.runs.map((r) => r.age), s.prestige.sings ? 3 : 1, s.prestige.ring ? 4 : 1, s.prestige.migrations || s.settled.length ? 5 : 1, s.prestige.swarm || s.prestige.layers ? 6 : 1, s.prestige.probes || s.prestige.systems ? 7 : 1, s.prestige.ships.length || s.prestige.reached.length ? 8 : 1);
export const knowEver = (s) => s.stats.knowEver ?? AUTOMATION.filter((a) => a.know && s.prestige.distills >= a.at).reduce((m, a) => bmax(m, a.know), bmax(s.prestige.knowledgeAll, 0));
export const autoOpen = (s, key) => { const a = AUTOMATION.find((x) => x.key === key); return !!a && (s.multi.folds > 0 || (a.mig ? s.prestige.migrations >= a.mig : a.sing ? s.prestige.sings >= a.sing : gte(knowEver(s), mul(a.know, M(s, 'autoAt:' + key))))); };   // after a fold, all of it
// the automations' number settings: [min, max, default]. reserve and distillAt are in every save; the rest
// came later and are optional in a save (missing means the default), so no save version changed for them.
export const AUTO_NUMS = { reserve: [0, 90, 0], distillAt: [0.1, 100, 2], powerSpare: [0, 50, 50], powerBudget: [1, 100, 10], trainAt: [1, 100, 100], upAt: [1, 100, 10], researchAt: [0, 100, 30], shopAt: [1, 100, 25] };
const AUTO_NUMS_DEFAULT = { powerSpare: 50, powerBudget: 10, trainAt: 100, upAt: 10, researchAt: 30, shopAt: 25 };
export const autoNum = (s, key) => s.auto[key] ?? AUTO_NUMS[key][2];
// presets (r11.1, Eric: "figure out an optimal setup for auto buy and have it default to that. let user restore
// to default ... prebuilt options"). Measured with every automation on, from Age I after a Singularity, Ages III,
// V and VII, one to four game hours each: the settings barely matter (every value of every setting within ~1.5×
// on Knowledge an hour), except auto-distilling at 2× what you've earned instead of 1×, which is now the default.
// So the presets differ in what they leave to you, not in tuning. Each sets the numbers, and which automations
// are on (only ever ones you've unlocked).
const ALL_AUTO = ['buy', 'train', 'research', 'power', 'shop', 'upgrades', 'event', 'distill', 'colonize', 'tree'];
export const AUTO_PRESETS = {
  all: { name: 'Hands off', desc: 'Everything on, at the measured best settings. For idle and overnight play.', on: ALL_AUTO, nums: {} },
  chores: { name: 'Hands on', desc: 'The chores run themselves (power, research, training, events, the tree, colonies); you buy buildings, upgrades and ventures and choose when to distill.', on: ['train', 'research', 'power', 'event', 'colonize', 'tree'], nums: {} },
  saver: { name: 'Saver', desc: 'Everything on, but it keeps half your compute in reserve and only buys upgrades and ventures when they’re cheap: for saving up for something big yourself.', on: ALL_AUTO, nums: { reserve: 50, upAt: 5, shopAt: 10 } },
};
export const AUTO_DEFAULTS = { reserve: 0, distillAt: 2, ...AUTO_NUMS_DEFAULT };
export function autoPreset(s, id) {
  const P = AUTO_PRESETS[id];
  if (!P) return 'Unknown preset.';
  Object.assign(s.auto, AUTO_DEFAULTS, P.nums);
  for (const k of ALL_AUTO) if (autoOpen(s, k)) s.auto[k] = P.on.includes(k);
  return null;
}
// back to the default numbers; which automations are on stays as it is
export function autoDefaults(s) { Object.assign(s.auto, AUTO_DEFAULTS); return null; }
export function setAuto(s, key, val) {
  if (key === 'peak') { s.auto.peak = !!val; return null; }   // Auto-distill's "best moment": a setting of it, not an automation
  if (AUTO_NUMS[key]) {
    const [lo, hi] = AUTO_NUMS[key];
    if (!(Number.isFinite(val) && val >= lo && val <= hi)) return `Between ${lo} and ${hi}.`;
    s.auto[key] = key === 'distillAt' ? val : Math.round(val);
    return null;
  }
  if (!autoOpen(s, key)) return 'Not unlocked yet.';
  s.auto[key] = !!val;
  return null;
}
// Auto-distill's best moment (on unless switched off; Eric: "maybe the rate to distillation is a better
// measure"): Knowledge multiplies, so what counts is its growth per second of the run, ln(1 + gain / earned) / run
// time. That average peaks when the gain grows more slowly than it, and that's when to distill; the x setting
// stays the least gain to wait for. Hands off with the Machine on, 90 min from Eric's save: 2 Great Migrations
// and 30 Singularities, against none and 15 at a flat 2x and one and 23 at a flat 10x
export function pastPeak(s, k = knowledgePending(s), r = rates(s)) {
  const all = bmax(1, s.prestige.knowledgeAll), now = toNum(div(knowProgress(s, r.compute).perSec, add(all, k)));
  return now < Math.log1p(toNum(div(k, all))) / Math.max(1, s.t);
}
// the infrastructure that adds the most compute per unit of cost (what auto-buy and the bot pick)
// (catch-up speed, 2026-12-23: this ran up to 50 times a game-second and computed every rate each time without using
// them, and each building's multiplier three times: most of a late-game second, and why "Catching up…" crawled)
export function bestBuy(s) {
  let best = null, bestV = 0;
  for (const id of COMPUTE_IDS) {
    if (!buildingOpen(s, id)) continue;
    const B = BUILDINGS[id], n = s.b[id] ?? 0;
    // alignment: oversight is bought by need (oversightNeeded), and the machines that strain it wait while it's low
    if (B.align || B.repair || (B.strain && s.align < 55)) continue;
    const out = B.out * (B.grows ? 4 : 1) * (B.sun ? sunlight(s) : 1);
    const m = M(s, 'b:' + id), gain = add(sub(prod(out, m, tierMul(n + 1, s), n + 1), prod(out, m, tierMul(n, s), n)), mul((B.research ?? 0) * 50, m));   // the same sums as before, bit for bit
    const v = div(gain, buildingCost(s, id));
    if (gt(v, bestV)) { bestV = v; best = id; }
  }
  return best;
}
// Age III: buy oversight while alignment is under 60, and up to the ten the age's goal asks for (with Alignment
// already high it bought none, and Grandma's Lemma waited at Age III for ever) — what auto-buy and the bot do
export const oversightNeeded = (s) => s.age >= 3 && buildingOpen(s, 'oversight') && (s.align < 60 || (s.age === 3 && (s.b.oversight ?? 0) < 10));
// Age IV: the materials maker with the most materials per unit of cost
export function bestMaterials(s) {
  let best = null, bestV = 0;
  for (const id of COMPUTE_IDS) {
    const B = BUILDINGS[id];
    if (!B.materials || !buildingOpen(s, id)) continue;
    const v = div(mul(B.materials, M(s, 'b:' + id)), buildingCost(s, id));
    if (gt(v, bestV)) { bestV = v; best = id; }
  }
  return best;
}
// research buildings (Autonomous Lab, Theorem Engine, Titan Refinery) as their own track: bestBuy ranks by
// compute, and once compute buildings stack their tier doublings a lab never wins again (Eric: "if research
// is skipped over, it just skips it forever"). The most research per unit of cost; auto-buy spends up to
// researchAt% of your compute on it (prices rise 15% a purchase, so that paces itself). The Simulated
// Civilization is bought with the other Age VII buildings (cosmicBuy).
export function bestResearchB(s) {
  let best = null, bestV = 0;
  for (const id of COMPUTE_IDS) {
    const B = BUILDINGS[id];
    if (!B.research || B.out || id === 'simciv' || !buildingOpen(s, id)) continue;
    const v = div(mul(B.research, M(s, 'b:' + id)), buildingCost(s, id));
    if (gt(v, bestV)) { bestV = v; best = id; }
  }
  return best;
}
export const materialsWanted = (s) => (s.age >= 4 && s.prestige.ring < RING.length) || (s.age >= 5 && s.settled.length < WORLD_IDS.length) || s.age >= 6;
// Age IV: buy repair drones while more than 15% of orbital hardware is down
export const dronesNeeded = (s) => s.age >= 4 && buildingOpen(s, 'drones') && (s.b.orbitaldc ?? 0) > 0 && failShare(s) > 0.15;
// the power plant to buy next: among those you can afford, the best MW per dollar, but a plant within 2× of
// that value that adds more MW wins (a 2 MW grid contract at the best rate can't keep up with late-game draw)
export function bestPower(s, allowGas = false, budget = Infinity) {
  const ok = POWER_IDS.filter((id) => buildingOpen(s, id) && (id !== 'gas' || allowGas) && lte(buildingCost(s, id), budget));
  const val = (id) => div(BUILDINGS[id].cap, buildingCost(s, id)), top = ok.reduce((m, id) => bmax(m, val(id)), 0);
  let best = null;
  for (const id of ok) if (gte(val(id), div(top, 2)) && (!best || BUILDINGS[id].cap > BUILDINGS[best].cap)) best = id;
  return best;
}
// auto-power's pick: the plant you can afford with the fewest dollars per MW (prices rise 15% a purchase, so
// this spreads across kinds by itself). When that plant is small next to what's wanted (more than 25 of
// it), a bigger one within 1.5× of its price per MW wins instead.
export function cheapestPower(s, budget, wantMW = 0, allowGas = false) {
  const ok = POWER_IDS.filter((id) => buildingOpen(s, id) && (id !== 'gas' || allowGas) && lte(buildingCost(s, id), budget));
  if (!ok.length) return null;
  const per = (id) => div(buildingCost(s, id), BUILDINGS[id].cap);
  const best = ok.reduce((a, b) => (lt(per(b), per(a)) ? b : a));
  if (wantMW <= 25 * BUILDINGS[best].cap) return best;
  return ok.filter((id) => lte(per(id), mul(1.5, per(best)))).reduce((a, b) => (BUILDINGS[b].cap > BUILDINGS[a].cap ? b : a));
}
// auto-power buys gas turbines only while public trust would still settle above 60 (where the capital bonus
// starts) with the gas penalty at its full cap. Turbines can't be sold and displacement keeps climbing through
// a run, so the room has to be there for all of it: buying on a thinner margin pushed trust into regulation
// later on (Eric). At the cap, another turbine costs no trust at all.
export const GAS_TRUST_OK = 60;
export function gasOk(s, r) {
  const n = s.b.gas ?? 0, pen = (k) => Math.min(GAS_TRUST_CAP, -BUILDINGS.gas.trust * k);
  if (pen(n + 1) <= pen(n)) return true;
  // r is from the start of the tick; auto-power may have bought turbines since: the target without any gas
  return r.trustTarget + r.gasPenalty - GAS_TRUST_CAP > GAS_TRUST_OK;
}
// Age VII, for auto-colonize and the bot: make a black hole and hold it hot (feed under mass 2.5: Hawking ×16),
// then launch probes with what's left
export function cosmicAuto(s, r = rates(s)) {
  if (!(s.prestige.bh > 0)) makeBlackHole(s);
  for (let i = 0; i < 5 && s.prestige.bh > 0 && s.prestige.bh < 2.5; i++) if (feedBlackHole(s, r)) break;
  // the first three probes before the black hole (they're cheap and seeds count most early), then all you can
  for (let i = 0; i < 20 && (s.prestige.bh > 0 || s.prestige.probes < 3) && gte(s.res.materials, probeCost(s)); i++) launchProbe(s);
}
// Age VII buildings work on the ceiling and the galaxy, not output, so auto-buy (and the bot) buys them by
// price: up to five of each a second while one costs under 5% of your compute
// Age VIII auto (Auto-colonize, and the bot): a ship to the nearest galaxy not yet reached or on its way
export const nextGalaxy = (s) => GALAXY_IDS.filter((g) => !s.prestige.reached.includes(g) && !s.prestige.ships.some((x) => x.g === g)).sort((a, b) => GALAXIES[a].travel - GALAXIES[b].travel)[0];
export function localAuto(s) {
  for (let i = 0; i < 3; i++) { const g = nextGalaxy(s); if (!g || lt(s.res.materials, shipCost(s)) || sendShip(s, g)) break; }
}
// Ages IX–X auto (Auto-colonize, and the bot): the next filament while it costs under half your compute; the Engine when you can
// Auto-buy (and the bot) save up for the next filament once it's within ten minutes of compute: it costs far
// more than a second's compute, and auto-buy spends every second's, so it would never come (r11.1)
export const webReserve = (s, r = rates(s)) => { const c = s.age >= 9 ? filamentCost(s) : Infinity; return c !== Infinity && lte(c, mul(600, r.compute)) ? c : 0; };
// and save materials for the Bekenstein Engine's next stage once it's within ten minutes of materials: the
// swarm, the probes and the layers would spend every second's otherwise (r11.1)
export const bekSaving = (s, r = rates(s)) => s.age >= 9 && bekCost(s) !== Infinity && lte(bekCost(s), mul(600, r.materials));
export function webAuto(s) {
  if (filamentCost(s) !== Infinity && lte(filamentCost(s), s.res.compute)) wireFilament(s);
  if (bekCost(s) !== Infinity && gte(s.res.materials, bekCost(s))) buildBek(s);
}
export function cosmicBuy(s) {
  for (const id of ['starhive', 'bhcore', 'simciv', 'shipyard', 'relay', 'voidstation', 'filtap', 'maxwell', 'revcomp', 'ember', 'archive']) for (let i = 0; i < 5 && buildingOpen(s, id) && lte(buildingCost(s, id), mul(0.05, s.res.compute)); i++) buy(s, id);
}
const BUY_CHEAP_S = 0.25;   // auto-buy's extra buys past five a second: together at most this many seconds of compute
function automate(s, r) {
  const A_ = s.auto;
  if (A_.research && autoOpen(s, 'research')) {
    const open = TECH_IDS.filter((id) => !techNeed(s, id));
    // the cheapest; with Research assistant (smartResearch), the most output per research
    const val = (id) => div(A(s, 'smartResearch') ? ['compute', 'research', 'capital'].reduce((m, k) => m * Math.max(1, TECH[id].fx?.mul?.[k] ?? 1), 1) : 1, techCost(s, id));
    const pickT = open.sort((a, b) => cmpx(val(b), val(a)))[0];
    if (pickT) research(s, pickT);
  }
  if (A_.train && autoOpen(s, 'train') && lte(trainCost(s), div(mul(s.res.compute, autoNum(s, 'trainAt')), 100))) train(s);
  // power: always when close to running short; otherwise toward full overclock while it's cheap
  if (A_.power && autoOpen(s, 'power') && r.draw > 0) {
    // short (over 90% of capacity): buy with any capital until you're back under. Otherwise grow toward the spare
    // capacity you set (overclock), spending at most powerBudget% of your capital a second on it, so research
    // and ventures that cost capital aren't starved. The cheapest MW each time; up to 25 plants a second.
    const spare = Math.min(OC_FULL, autoNum(s, 'powerSpare') / 100);
    let cap = r.cap, budget = div(mul(s.res.capital, autoNum(s, 'powerBudget')), 100);
    for (let i = 0; i < 25; i++) {
      const short = r.draw > 0.9 * cap;
      if (!short && cap >= r.draw * (1 + spare)) break;
      const want = (short ? r.draw / 0.9 : r.draw * (1 + spare)) - cap;
      const p = cheapestPower(s, short ? s.res.capital : bmin(budget, s.res.capital), want, gasOk(s, r));
      if (!p) break;
      const c = buildingCost(s, p);
      if (buy(s, p)) break;
      if (!short) budget = sub(budget, c);
      cap += BUILDINGS[p].cap;
    }
  }
  if (A_.shop && autoOpen(s, 'shop')) shopAuto(s, r);   // after power, so a shortfall is covered first
  if (A_.upgrades && autoOpen(s, 'upgrades')) {
    const id = shelf(s)[0];
    if (id && lte(UPGRADES[id].cost, div(mul(s.res.compute, autoNum(s, 'upAt')), 100))) buyUpgrade(s, id);
  }
  if (A_.tree && autoOpen(s, 'tree')) {
    // in the order you first bought them, each currency waiting on its own next node it can't afford yet.
    // After a Great Migration the memory holds Shard nodes too, and Shards only come back with a Singularity:
    // one of those first in line used to hold up every Knowledge node behind it (Eric). A node that can't be
    // bought at all (the other half of a keystone pair) is skipped, not waited on, and so is one whose prerequisite
    // isn't back yet: it comes later in the list, and a wait on it used to stall the whole tree (Eric, in a
    // Conjecture). Two passes: every node first, then the levels you had (up to 100 a second, not one), so a
    // levelled node with 237 levels to go doesn't hold up the nodes after it.
    const P = s.prestige, wait = new Set();
    for (const pass of [1, 2]) for (const id of P.memory) {
      const cur = NODES[id].cur ?? 'knowledge';
      if (wait.has(cur)) continue;
      const want = !NODES[id].repeat ? 1 : pass === 1 ? Math.min(1, P.memLv[id] ?? 0) : P.memLv[id] ?? 0;
      for (let n = 0; n < 100 && nodeLevel(s, id) < want; n++) {
        const why = treeBuy(s, id);
        // a node not yet owned waits for its currency; a level past the first doesn't: in a Conjecture the
        // memory holds your home's levels (hundreds), and the first one out of reach held up every cheaper
        // level after it (Eric: 4.41 Sx to spend and Fresh data not levelled)
        if (why) { if (/^Not enough/.test(why) && pass === 1) wait.add(cur); break; }
      }
    }
    // then, with everything remembered back, the rest goes into the levelled nodes (r11.1, Eric: Knowledge was
    // left unspent): the cheapest next level each time, which spreads them about evenly. Every levelled node
    // whose path is open, not just the ones you'd bought by hand (Eric: "I shouldn't need to click the infinite
    // ones for it to be in memory"); the first level puts it in memory like any other
    for (let i = 0; i < 20; i++) {
      let best = null, bc = Infinity;
      for (const id of REPEAT_IDS) {
        const cur = NODES[id].cur ?? 'knowledge';
        if (wait.has(cur) || nodeNeed(s, id)) continue;
        const c = nodeCost(s, id);
        if (lt(c, bc)) { bc = c; best = id; }
      }
      if (!best || treeBuy(s, best)) break;
    }
  }
  if (A_.colonize && autoOpen(s, 'colonize')) {
    if (s.age >= 4 && ringCost(s) !== Infinity && gte(s.res.materials, ringCost(s))) buildRing(s);
    if (s.age >= 5) for (const w of WORLD_IDS) if (!s.settled.includes(w) && gte(s.res.materials, settleCost(s, w))) settle(s, w);
    if (s.age >= 8) localAuto(s);   // first of all: a seed ship is the one thing that can't wait
    if (s.age >= 9) webAuto(s);
    const saving = bekSaving(s, r);
    if (s.age >= 7 && !saving) cosmicAuto(s, r);   // first: the swarm is endless and would eat the materials
    if (s.age >= 6 && !saving) { if (layerCost(s) !== Infinity && gte(s.res.materials, layerCost(s))) buildLayer(s); for (let i = 0; i < 20 && (s.age < 7 || s.prestige.swarm < 60) && gte(s.res.materials, swarmCost(s)); i++) launchSwarm(s); }
  }
  if (A_.buy && autoOpen(s, 'buy')) {
    if (s.age >= 7) cosmicBuy(s);
    const free = mul(s.res.compute, 1 - A_.reserve / 100);   // compute auto-buy may spend
    if (oversightNeeded(s) && lte(buildingCost(s, 'oversight'), free)) buy(s, 'oversight');
    if (dronesNeeded(s) && lte(buildingCost(s, 'drones'), mul(s.res.compute, 1 - A_.reserve / 100))) buy(s, 'drones');
    if (s.age >= 4 && ringCost(s) !== Infinity && gte(s.res.materials, ringCost(s))) buildRing(s);
    const mat = materialsWanted(s) && bestMaterials(s);
    const web = webReserve(s, r);   // Ages IX–X: saving for the next filament
    if (mat && lte(buildingCost(s, mat), prod(sub(s.res.compute, web), 0.3, 1 - A_.reserve / 100))) buy(s, mat);
    const lab = bestResearchB(s);
    if (lab && lte(buildingCost(s, lab), mul(div(mul(sub(s.res.compute, web), autoNum(s, 'researchAt')), 100), 1 - A_.reserve / 100))) buy(s, lab);
    // five a second, and past that up to 50 more that together cost under a quarter of a second's compute: early
    // in a run after a Transcendence everything is that cheap, and at five a second auto-buy fell far behind
    // buying by hand (Eric's save: Age IV at 3.7 min, now 0.7; Age VII 3 min sooner). A bigger allowance (a
    // whole second's compute) held up training where buildings cost more: Age IV 2 min later in a pre-
    // Transcendence run, where this one is ~1 min sooner
    for (let i = 0, extra = mul(r.compute, BUY_CHEAP_S); i < 50; i++) {
      const id = bestBuy(s), c = id && buildingCost(s, id);
      if (!id || gt(c, sub(mul(s.res.compute, 1 - A_.reserve / 100), web)) || (i >= 5 && gt(c, extra))) break;
      if (i >= 5) extra = sub(extra, c);
      buy(s, id);
    }
  }
  if (s.trans.machine.preset !== 'off' && s.trans.eras > 0 && (s.trans.conj ? climb(s) : machine(s))) return;
  if (A_.distill && autoOpen(s, 'distill')) {
    const k = knowledgePending(s);
    if (gte(k, DISTILL_MIN) && gte(k, mul(A_.distillAt, bmax(1, s.prestige.knowledgeAll))) && (A_.peak === false || pastPeak(s, k, r)) && !rulesetWait(s) && !lastStand(s)) distill(s);
  }
}

// the Machine: true when it reset something (the rest of this second's automation waits for the next)
export function setMachine(s, key, val) {
  const opts = MACHINE_OPTS[key];
  if (!opts) return 'Unknown setting.';
  if (!s.trans.eras) return 'The Machine opens after your first Transcendence.';
  const v = opts.find((o) => String(o) === String(val));
  if (v === undefined) return 'Not one of the choices.';
  s.trans.machine[key] = v;
  return null;
}
// every preset climbs, but only below the Cosmic Age: past it the run is on its way to The Local Mind. r14.2: in a
// Conjecture too, and only this (Eric: "it hasn't hit a singularity once which I think has it stuck"): without
// Singularities its Shards never grew, and the Machine was off there altogether. A fold or a Transcendence stays yours
function climb(s) {
  const MC = s.trans.machine, P = s.prestige;
  if (s.age < 7 && has(s, 'solarmind') && legacyGain(s) >= Math.max(1, MC.migAt * P.legacyAll) && !greatMigration(s)) return true;
  if (s.age < 7 && has(s, 'asi') && gte(add(shardGain(s), overflowShards(s)), bmax(1, mul(MC.singAt, P.shardsAll))) && !singularity(s)) return true;
  // The Proof by Recursion's goal is a fold, so with a preset that folds it folds as soon as it can, as an Age goal
  // proves itself (Eric: "wouldn't you want that to fold?"). The other Theorems' rules only close things the Machine
  // doesn't do (distilling, worlds, power plants, the chip), and the actions refuse what a rule closes
  if (s.trans.conj && THEOREMS[s.trans.conj.id]?.fold && MACHINE_OPTS.preset.indexOf(MC.preset) >= 2 && has(s, 'localmind') && foldGain(s) >= 1 && !fold(s, nextFocus(s))) return true;
  return false;
}
function machine(s) {
  const MC = s.trans.machine, P = s.prestige, lvl = MACHINE_OPTS.preset.indexOf(MC.preset);
  const foldOut = lvl >= 2 && MC.end === 'fold' && s.age >= 9 && !s.trans.conj && !s.cosmos.ended && !s.cosmos.after;   // an ending reached stays yours
  if (lastStand(s) && !foldOut) return false;
  if (climb(s)) return true;
  if (lvl >= 3 && has(s, 'theproof') && axiomGain(s) >= MC.transAt && !transcend(s)) return true;
  if (lvl >= 2) {
    for (let more = true; more;) { more = false; const id = UNODE_IDS_.filter((u) => !uNeed(s, u)).sort((a, b) => uCost(s, a) - uCost(s, b))[0]; if (id && !uBuy(s, id)) more = true; }
    if (has(s, 'localmind') && foldGain(s) >= 1 && (foldOut || (!nextGalaxy(s) && !P.ships.length)) && !fold(s, nextFocus(s))) return true;
  }
  return false;
}
// ── for the page
export const year = (s) => { const a = AGES[s.age], next = AGES[s.age + 1]; return Math.min(a.year + Math.floor((s.t - s.ageT) / 600), next ? next.year - 1 : Infinity); };
// a short hash of the whole state: two saves with the same fingerprint are the same game
export function fingerprint(s) {
  const str = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
