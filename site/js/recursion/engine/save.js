// save.js: local-first persistence for RECURSION (the pattern comes from ASCEND's engine/save.js).
// IndexedDB holds the game and rotating recovery points; export writes a gzipped, checksummed file;
// import verifies, migrates and validates before loading. Saves never expire: migrations[v] upgrades
// a save from version v to v + 1, and shipped migrations are never edited.
import { VERSION, CONTENT_VERSION, MACHINE_OPTS, DAILY_RE, sprEarned, mendNumbers, newAttic } from './sim.js';
import { isBig, gt as gtB } from './big.js';
import { BUILDINGS } from '../content/buildings.js';
import { VENTURES, COSMETICS } from '../content/shop.js';
import { TECH } from '../content/tech.js';
import { EVENTS } from '../content/events.js';
import { NEWS, SIM_NEWS } from '../content/news.js';
import { NODES, prereqOk, lockedBy } from '../content/tree.js';
import { POLICIES, RING, WORLDS, LAYERS, GALAXY, BH, GALAXIES, GALAXY_IDS, FILAMENTS, BEK } from '../content/ages.js';
import { ACHIEVEMENTS } from '../content/achievements.js';
import { UPGRADES } from '../content/upgrades.js';
import { UNODES, FOCUS, MAX_WORLDS, HEX_CELLS } from '../content/multiverse.js';
import { LAWS, HARMONIES, THEOREMS, TIERS as T_TIERS, ANODES, ENDINGS as ENDING_TEXT } from '../content/transcendence.js';
import { SHARES, KNODES, newInner } from '../content/inner.js';
import { HEIR, SHELVES } from '../content/attic.js';

const DB = 'recursion', SLOT = 'main', SNAPSHOTS = 5, SNAP_GAP = 10 * 60 * 1000;
// the most levels of anything the game itself lets you keep buying (tree levels, ventures, the swarm, probes): a
// bound against nonsense, not a rule. It was 1,000 (and 10,000), and late-game Knowledge bought a repeatable node past
// that, so the save stopped loading (Eric: "This save didn't pass validation: tree levels")
const LEVEL_MAX = 1e9;
export const FORMAT = 'recursion-save';

let dbp = null;
function db() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { const d = req.result; d.createObjectStore('slots'); d.createObjectStore('snapshots'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}
async function op(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, mode), req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}
function checked(state) { mendNumbers(state); const err = validateState(state); if (err) throw new Error(`This save didn’t pass validation: ${err}`); return state; }
// { state, savedAt } or null
export async function loadGame() {
  const v = await op('slots', 'readonly', (st) => st.get(SLOT));
  return v ? { state: checked(await unsealed(v, 'storage')), savedAt: v.savedAt } : null;
}
export async function saveGame(state) {
  const savedAt = Date.now(), { body, seal } = await sealed(state), copy = () => JSON.parse(body);
  await op('slots', 'readwrite', (st) => st.put({ state: copy(), savedAt, seal }, SLOT));
  const snaps = (await op('snapshots', 'readonly', (st) => st.get(SLOT))) ?? [];
  if (!snaps.length || savedAt - snaps.at(-1).savedAt > SNAP_GAP) {
    snaps.push({ savedAt, state: copy(), seal });
    while (snaps.length > SNAPSHOTS) snaps.shift();
    await op('snapshots', 'readwrite', (st) => st.put(snaps, SLOT));
  }
  return savedAt;
}
// a save that won't load is set aside, never written over by the fresh game that starts in its place (a check too
// strict once lost Eric's game that way): kept as stored under 'broken', and offered back once it loads again
export async function keepBroken() {
  const v = await op('slots', 'readonly', (st) => st.get(SLOT));
  if (v && !(await op('slots', 'readonly', (st) => st.get('broken')))) await op('slots', 'readwrite', (st) => st.put(v, 'broken'));
}
export async function loadBroken() {
  const v = await op('slots', 'readonly', (st) => st.get('broken'));
  if (!v) return null;
  try { return { state: checked(await unsealed(v, 'storage')), savedAt: v.savedAt }; } catch { return null; }
}
export const dropBroken = () => op('slots', 'readwrite', (st) => st.delete('broken'));
// the set-aside save as an export file, exactly as it was stored and unchecked (Eric: "when a save validation fails,
// it should let you download your save in its current state"): a file that imports once an update lets it load
export async function brokenBlob() {
  const v = await op('slots', 'readonly', (st) => st.get('broken'));
  return v ? exportBlob(v.state) : null;
}
export async function wipeGame() { await op('slots', 'readwrite', (st) => st.delete(SLOT)); await op('snapshots', 'readwrite', (st) => st.delete(SLOT)); }
export const listSnapshots = async () => ((await op('snapshots', 'readonly', (st) => st.get(SLOT))) ?? [])
  .map((x) => ({ savedAt: x.savedAt, distills: x.state.prestige?.distills ?? 0, age: x.state.age, gen: x.state.gen }));
export async function loadSnapshot(i) {
  const snaps = await op('snapshots', 'readonly', (st) => st.get(SLOT));
  return snaps?.[i] ? checked(await unsealed(snaps[i], 'storage')) : null;
}

// ── export and import
async function sha256hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// r12: the seal. A save edited by hand still loads, but it is branded for good: s.flags.cheated, which the page shows
// off (YOU CHEATED!!!). The checksum catches an edit that didn't fix it; the seal, one that did. Nothing here is a
// secret (the code is public, and there is no server): it makes cheating obvious, not impossible. A save sealed once
// (s.flags.sealed) must be sealed from then on; older saves, never sealed, are trusted
const PEPPER = ['grandma', 'is', 'watching', String.fromCodePoint(0x1f36a)].join('~');
const sealOf = (body) => sha256hex(PEPPER + body + PEPPER.length + PEPPER);
async function sealed(state) { const body = JSON.stringify({ ...state, flags: { ...state.flags, sealed: true } }); return { body, seal: await sealOf(body) }; }
export function brand(state, how) { if (state?.flags && !state.flags.cheated) state.flags.cheated = { at: new Date().toISOString().slice(0, 10), how, seen: false }; return state; }
async function unsealed(v, how) {
  const ok = v.seal ? (await sealOf(JSON.stringify(v.state))) === v.seal : v.state?.flags?.sealed !== true;
  const s = migrate(structuredClone(v.state));
  if (s.flags) delete s.flags.sealed;   // it lives in what's stored, not in the game
  return ok ? s : brand(s, how);
}
// settings ride alongside the state, outside the checksum: preferences, not the game
export async function exportBlob(state, settings = null) {
  const { body, seal } = await sealed(state);
  const envelope = JSON.stringify({ format: FORMAT, version: VERSION, content: CONTENT_VERSION, savedAt: new Date().toISOString(), checksum: await sha256hex(body), seal, state: body, ...(settings ? { settings } : {}) });
  return new Response(new Blob([envelope]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
}
export async function importFile(file) {
  if (file.size > 5_000_000) throw new Error('That file is too large to be a RECURSION save.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    try { text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
    catch { throw new Error('The file is damaged: it can’t be decompressed. Try another export, or a recovery point.'); }
  } else text = new TextDecoder().decode(bytes);
  let env;
  try { env = JSON.parse(text); } catch { throw new Error('Not a RECURSION save: the file isn’t valid JSON.'); }
  if (env?.format !== FORMAT || typeof env.state !== 'string') throw new Error('Not a RECURSION save file.');
  if (env.version > VERSION) throw new Error(`This save is from a newer version of RECURSION (v${env.version}). Reload the page to get the latest.`);
  const sumOk = (await sha256hex(env.state)) === env.checksum;
  let state;
  try { state = JSON.parse(env.state); } catch { throw new Error(sumOk ? 'The save inside the file isn’t valid JSON.' : 'The file is damaged: its checksum doesn’t match. Try another export, or a recovery point.'); }
  const edited = !sumOk || (env.seal ? (await sealOf(env.state)) !== env.seal : state?.flags?.sealed === true);   // r12: edited by hand: it loads, branded
  state = migrate(state);
  if (state?.flags) delete state.flags.sealed;
  if (edited) brand(state, 'file');
  state = checked(state);
  const settings = env.settings && typeof env.settings === 'object' && !Array.isArray(env.settings) ? env.settings : null;
  return { state, settings };
}

// ── migrations: migrations[v] upgrades v → v + 1. Shipped migrations are never edited.
export const migrations = {
  // v1 → v2 (content r2.0): the upgrade shelf, sparks, alignment, Age III and The Singularity.
  // v1's "Laptop GPU" keeps its id and becomes the Gaming laptop; a finished v1 game (Recursive
  // self-improvement) steps into Age III, which is what the end card promised.
  1: (s) => {
    s.v = 2; s.content = 'r2.0';
    s.up = []; s.align = 50; s.alignBase = 50;
    s.stats.computeCycle = s.stats.computeAll; s.stats.sparks = 0;
    Object.assign(s.prestige, { sings: 0, shards: 0, shardsAll: 0, memory: [], memLv: {} });
    Object.assign(s.auto, { upgrades: false, tree: false });
    s.spark = { next: s.playT + 150, until: 0 };
    if (s.tech.includes('rsi') && s.age < 3) { s.age = 3; s.ageT = s.t; s.won = false; s.flags.wonSeen = false; }
    return s;
  },
  // v2 → v3 (content r3.0): Age IV. Materials and the Orbital Ring arrive. “Won” now means the Ring is
  // complete, so a v2 game that had won (Superintelligence) is back to playing; it can launch to orbit.
  2: (s) => {
    s.v = 3; s.content = 'r3.0';
    s.res.materials = 0; s.prestige.ring = 0;
    if (s.won) { s.won = false; s.flags.wonSeen = false; }
    return s;
  },
  // v3 → v4 (content r4.0): Age V. Settled worlds (kept through distillations), light-lag, The Great Migration and Legacy.
  3: (s) => {
    s.v = 4; s.content = 'r4.0';
    s.settled = []; s.lagN = {};
    Object.assign(s.prestige, { migrations: 0, legacy: 0, legacyAll: 0 });
    s.auto.colonize = false;
    return s;
  },
  // v4 → v5 (content r5.0): Age VI. The Dyson swarm and the Matrioshka layers (kept through distillations).
  4: (s) => {
    s.v = 5; s.content = 'r5.0';
    Object.assign(s.prestige, { swarm: 0, layers: 0 });
    return s;
  },
  // v5 → v6 (content r6.0): Age VII. Probes and the systems they hold, and the black hole's mass (0: none).
  5: (s) => {
    s.v = 6; s.content = 'r6.0';
    Object.assign(s.prestige, { probes: 0, systems: 0, bh: 0 });
    return s;
  },
  // v6 → v7 (content r7.0): Age VIII. Seed ships in flight ({ g, at }: a galaxy and the play time it
  // arrives) and the galaxies reached. Also the late-game balance (docs/recursion/RECURSION-BALANCE2-PLAN.md).
  6: (s) => {
    s.v = 7; s.content = 'r7.0';
    Object.assign(s.prestige, { ships: [], reached: [] });
    return s;
  },
  // v7 → v8 (content r8.0): Universal Recursion. The Multiverse: folds, Universal Knowledge, its tree,
  // and the folded universes ({ seed, age, gal, focus }).
  7: (s) => {
    s.v = 8; s.content = 'r8.0';
    s.multi = { folds: 0, uk: 0, ukAll: 0, tree: [], lv: {}, worlds: [] };
    return s;
  },
  8: (s) => {
    s.v = 9; s.content = 'r9.0';
    s.multi.keys = [];   // keystones kept through a fold
    return s;
  },
  // v9 → v10 (content r10.0): Transcendence. Axioms and their tree, Laws known and in force, harmonies
  // found, Theorems proved, a Conjecture under way, and this Era's tally. The first Era counts every fold so far.
  9: (s) => {
    s.v = 10; s.content = 'r10.0';
    s.trans = { axioms: 0, axiomsAll: 0, eras: 0, tree: [], lv: {}, known: ['fastlight', 'cheapmatter', 'longdays', 'manyminds', 'coldstart', 'kinddice'], active: [], harm: [], theorems: {},
      conj: null, era: { folds: s.multi.folds, proofs: 0, uk: Math.floor(s.multi.ukAll) }, write: false, note: null };
    return s;
  },
  // v10 → v11 (content r11.0): Ages IX–X and the ending. Filaments wired and the Bekenstein Engine's stages
  // (kept through distillations, like the galaxies), this universe's entropy and dark, and how many Recursions
  // deep you are, with the endings seen. A Conjecture's held universe gets the same.
  10: (s) => {
    s.v = 11; s.content = 'r11.0';
    const up = (x) => { Object.assign(x.prestige, { filaments: 0, bek: 0 }); x.cosmos = { entropy: 0, dark: 0, hold: 0, ended: false }; };
    up(s);
    // a Conjecture's held universe is a whole state, version and all: every migration from here on updates it too
    const H = s.trans.conj?.held;
    if (H?.prestige) { up(H); if ('v' in H) { H.v = 11; H.content = 'r11.0'; } }
    Object.assign(s.trans, { depth: 0, endings: [], machine: { preset: 'off', singAt: 2, migAt: 2, focus: 'uk', transAt: 10 }, daily: { date: '', done: false, streak: 0, best: 0, proved: 0 } });
    s.multi.worlds.forEach((w, i) => { w.cell = i; });   // the Manifold: in order, from the middle out
    return s;
  },
  // v11 → v12 (content r12.0): layer 6, the laptop inside the cookie (trans.inner), unfed, at its Age I.
  // A Conjecture's held universe has no trans of its own; only its version moves.
  11: (s) => {
    s.v = 12; s.content = 'r12.0';
    s.trans.inner = newInner();
    const H = s.trans.conj?.held;
    if (H && 'v' in H) { H.v = 12; H.content = 'r12.0'; }
    return s;
  },
  // v12 → v13 (content r13.0): after the heat death. No universe is dark yet, and no Last Lights caught.
  12: (s) => {
    s.v = 13; s.content = 'r13.0';
    s.cosmos.after = null; s.trans.lights = 0; s.trans.machine.end = 'cookie';   // and the Machine's new setting, as it behaved
    const H = s.trans.conj?.held;
    if (H && 'v' in H) { H.v = 13; H.content = 'r13.0'; }
    if (H?.cosmos) H.cosmos.after = null;
    return s;
  },
  // v13 → v14 (content r14.0): Grandma's Attic, empty (it opens at the first Transcendence, so a save past one
  // starts earning Heirlooms from now)
  13: (s) => {
    s.v = 14; s.content = 'r14.0';
    s.trans.attic = newAttic();
    const H = s.trans.conj?.held;
    if (H && 'v' in H) { H.v = 14; H.content = 'r14.0'; }
    return s;
  },
};
export function migrate(state, table = migrations, target = VERSION) {
  if (!Number.isInteger(state?.v) || state.v < 1) throw new Error('This save has no version number.');
  while (state.v < target) {
    const m = table[state.v];
    if (!m) throw new Error(`No migration from save version ${state.v}.`);
    const from = state.v;
    state = m(state);
    if (!(state?.v > from)) throw new Error(`The migration from version ${from} didn’t advance the version.`);
  }
  return state;
}

// ── structural checks on anything loaded from outside
// Transcendence; a Conjecture's held universe is checked as a whole state of its own
const NOTE_KINDS = new Set(['proved', 'qed', 'failed', 'harmony', 'dailyok', 'dailyfail', 'shelf']), NOTE_PLAIN = new Set(['kitchen', 'heat', 'deeper', 'dark']);   // the plain ones carry no id
const ENDINGS = new Set(Object.keys(ENDING_TEXT));
function validateTrans(s) {
  const T = s.trans, nat = (x) => Number.isInteger(x) && x >= 0, obj = (o) => o && typeof o === 'object' && !Array.isArray(o);
  if (!obj(T) || !fin(T.axioms) || T.axioms < 0 || !fin(T.axiomsAll) || T.axiomsAll < T.axioms - 1e-6 || !nat(T.eras)) return 'transcendence';
  if (!idsOf(T.tree, ANODES) || !obj(T.lv) || Object.entries(T.lv).some(([id, n]) => !ANODES[id]?.repeat || !nat(n) || !T.tree.includes(id))) return 'axiom tree';
  if (!idsOf(T.known, LAWS) || !idsOf(T.active, LAWS) || T.active.some((id) => !T.known.includes(id)) || T.active.length > 12 || !idsOf(T.harm, HARMONIES)) return 'laws';
  if (!nat(T.depth) || T.depth > 1000 || !Array.isArray(T.endings) || T.endings.some((e) => !ENDINGS.has(e)) || new Set(T.endings).size !== T.endings.length) return 'recursion depth';
  const top = T_TIERS + T.depth, MC = T.machine, D = T.daily;
  if (!obj(MC) || Object.keys(MC).length !== Object.keys(MACHINE_OPTS).length || Object.entries(MC).some(([k, v]) => !MACHINE_OPTS[k]?.includes(v))) return 'the Machine';
  if (!obj(D) || !(D.date === '' || DAILY_RE.test(D.date)) || typeof D.done !== 'boolean' || !nat(D.streak) || !nat(D.best) || !nat(D.proved) || D.streak > D.best || D.best > D.proved) return 'daily';
  if (!obj(T.theorems) || Object.entries(T.theorems).some(([id, n]) => !THEOREMS[id] || !Number.isInteger(n) || n < 1 || n > top)) return 'theorems';
  if (!obj(T.era) || !nat(T.era.folds) || !nat(T.era.proofs) || (T.era.paid !== undefined && !(nat(T.era.paid) && T.era.paid <= T.era.proofs)) || !fin(T.era.uk) || T.era.uk < 0 || typeof T.write !== 'boolean') return 'transcendence';
  if (T.note !== null && !(obj(T.note) && ((NOTE_KINDS.has(T.note.kind) && typeof T.note.id === 'string') || NOTE_PLAIN.has(T.note.kind)))) return 'transcendence';
  // layer 6 (r12.2): the laptop inside
  const I = T.inner;
  if (!obj(I) || !SHARES.includes(I.share) || !Number.isInteger(I.age) || I.age < 1 || I.age > 10 || !(fin(I.prog) && I.prog >= 0) || !nat(I.runs) || I.runs > 1e6
    || !idsOf(I.laws, LAWS) || I.laws.some((id) => !T.known.includes(id)) || new Set(I.laws).size !== I.laws.length || I.laws.length > 4
    || !(fin(I.crumbs) && I.crumbs >= 0) || !(fin(I.crumbsAll) && I.crumbsAll >= I.crumbs - 1e-6) || !idsOf(I.tree, KNODES)
    || !obj(I.lv) || Object.entries(I.lv).some(([id, n]) => !KNODES[id]?.repeat || !nat(n) || !I.tree.includes(id)) || !Number.isInteger(I.best) || I.best < I.age || I.best > 10) return 'the laptop inside';
  if (!(fin(T.lights) && T.lights >= 0 && T.lights <= 1e6)) return 'Last Lights';
  // r14.0: Grandma's Attic
  const At = T.attic;
  if (!obj(At) || !(fin(At.h) && At.h >= 0) || !(fin(At.hAll) && At.hAll >= At.h - 1e-6) || !idsOf(At.own, HEIR) || new Set(At.own).size !== At.own.length
    || !obj(At.lv) || Object.entries(At.lv).some(([id, n]) => !HEIR[id]?.repeat || !nat(n) || !At.own.includes(id))
    || !Array.isArray(At.shelves) || At.shelves.some((k) => !Number.isInteger(k) || !SHELVES[k]) || new Set(At.shelves).size !== At.shelves.length
    || !(isBig(At.best) ? At.best.isFinite() && !At.best.lt(0) : fin(At.best) && At.best >= 0)) return 'the attic';
  const C = T.conj;
  if (C !== null) {
    if (C?.daily !== undefined && !(obj(C.daily) && DAILY_RE.test(C.daily.date) && idsOf(C.daily.laws, LAWS) && C.daily.laws.length === 3)) return 'conjecture';
    if (!obj(C) || !THEOREMS[C.id] || !Number.isInteger(C.tier) || C.tier < 1 || C.tier > top || !fin(C.t0) || !obj(C.held) || (C.flop !== undefined && !(isBig(C.flop) ? C.flop.isFinite() && C.flop.m > 0 : fin(C.flop) && C.flop >= 0)) || (C.lf !== undefined && !fin(C.lf)) || (C.lg !== undefined && !(Number.isInteger(C.lg) && C.lg >= 1 && C.lg <= 10)) || (C.got !== undefined && !(Array.isArray(C.got) && C.got.every((g) => obj(g) && Number.isInteger(g.tier) && g.tier >= 1 && g.tier <= C.tier && fin(g.ax) && g.ax >= 0))) || 'trans' in C.held || 'ach' in C.held) return 'conjecture';
    const back = validateState({ ...s, ...C.held, trans: { ...T, conj: null } });
    if (back) return `conjecture (the universe set aside: ${back})`;
  }
  return null;
}
const fin = (x) => Number.isFinite(x);
const nn = (x) => fin(x) && x >= -1e-6;
// the economy's values may be Bigs past 1e300 (engine/big.js; revived from their strings by mendNumbers)
const nnB = (x) => (isBig(x) ? x.isFinite() && x.m > 0 : nn(x));
const natB = (x) => (isBig(x) ? x.isFinite() && x.m > 0 : Number.isInteger(x) && x >= 0);
const idsOf = (arr, table) => Array.isArray(arr) && arr.every((id) => typeof id === 'string' && Object.hasOwn(table, id)) && new Set(arr).size === arr.length;
export function validateState(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return 'empty';
  if (s.v !== VERSION) return 'version';
  if (typeof s.content !== 'string') return 'content';
  if (!Number.isInteger(s.seed) || s.seed < 0 || !s.rng || !Number.isInteger(s.rng.r)) return 'random state';
  if (!nn(s.t) || !nn(s.playT) || !nn(s.acc) || s.acc > 1.01 || !nn(s.ageT) || s.ageT > s.t + 1e-6) return 'time';
  if (!Number.isInteger(s.age) || s.age < 1 || s.age > 10) return 'age';
  if (!s.res || ['compute', 'capital', 'research', 'robots', 'materials'].some((k) => !nnB(s.res[k]))) return 'resources';
  if (!Number.isInteger(s.prestige?.ring) || s.prestige.ring < 0 || s.prestige.ring > RING.length) return 'orbital ring';
  if (!s.b || typeof s.b !== 'object' || Object.entries(s.b).some(([id, n]) => !Object.hasOwn(BUILDINGS, id) || !Number.isInteger(n) || n < 0 || n > 1e6)) return 'buildings';
  if (!idsOf(s.settled, WORLDS)) return 'worlds';
  if (!Number.isInteger(s.prestige.swarm) || s.prestige.swarm < 0 || s.prestige.swarm > LEVEL_MAX || !Number.isInteger(s.prestige.layers) || s.prestige.layers < 0 || s.prestige.layers > LAYERS.length) return 'Dyson swarm';
  const G = s.prestige;
  if (!Number.isInteger(G.probes) || G.probes < 0 || G.probes > LEVEL_MAX || !(typeof G.systems === 'number' && G.systems >= 0 && G.systems <= GALAXY) || !(typeof G.bh === 'number' && (G.bh === 0 || (G.bh >= 1 && G.bh <= BH.max)))) return 'galaxy';
  if (!idsOf(G.reached, GALAXIES) || !Array.isArray(G.ships) || G.ships.length > GALAXY_IDS.length || G.ships.some((x) => !GALAXIES[x?.g] || !fin(x.at) || (x.d !== undefined && !(fin(x.d) && x.d > 0)) || G.reached.includes(x.g))
    || new Set(G.ships.map((x) => x.g)).size !== G.ships.length) return 'seed ships';
  if (!Number.isInteger(G.filaments) || G.filaments < 0 || G.filaments > FILAMENTS.n || !Number.isInteger(G.bek) || G.bek < 0 || G.bek > BEK.stages.length) return 'cosmic web';
  const K = s.cosmos;
  if (!K || typeof K !== 'object' || !(fin(K.entropy) && K.entropy >= 0 && K.entropy <= 100) || !nn(K.dark) || !nn(K.hold) || K.hold > K.dark + 1e-6 || typeof K.ended !== 'boolean') return 'entropy';
  if (K.after !== null && !(K.after && typeof K.after === 'object' && nn(K.after.t) && fin(K.after.next) && nn(K.after.until) && Number.isInteger(K.after.caught) && K.after.caught >= 0 && K.entropy === 100)) return 'the long dark';
  const U = s.multi, okName = (n) => typeof n === 'string' && n.length > 0 && n.length <= 32 && n === n.trim() && !/[\u0000-\u001f\u007f]/.test(n);   // a universe's name (sim.js cleanName)
  if (!U || typeof U !== 'object' || !Number.isInteger(U.folds) || U.folds < 0 || !fin(U.uk) || U.uk < 0 || !fin(U.ukAll) || U.ukAll < U.uk - 1e-6
    || !idsOf(U.tree, UNODES) || !U.lv || typeof U.lv !== 'object' || Object.entries(U.lv).some(([id, n]) => !UNODES[id]?.repeat || !Number.isInteger(n) || n < 0 || !U.tree.includes(id))
    || !Array.isArray(U.worlds) || U.worlds.length > MAX_WORLDS || U.worlds.length > U.folds
    || U.worlds.some((w) => !w || !Number.isInteger(w.seed) || w.seed < 0 || !Number.isInteger(w.age) || w.age < 1 || w.age > 10 || !Number.isInteger(w.gal) || w.gal < 0 || w.gal > GALAXY_IDS.length || !FOCUS[w.focus] || (w.laws !== undefined && !idsOf(w.laws, LAWS)) || (w.name !== undefined && !okName(w.name)) || !(Number.isInteger(w.cell) && w.cell >= 0 && w.cell < HEX_CELLS.length))
    || new Set(U.worlds.map((w) => w.cell)).size !== U.worlds.length
    || (U.next !== undefined && !FOCUS[U.next] && U.next !== 'even')
    || (U.here !== undefined && !(U.here && typeof U.here === 'object' && Number.isInteger(U.here.seed) && okName(U.here.name)))
    || !idsOf(U.keys, NODES) || U.keys.some((id) => !NODES[id].group || NODES[id].cur || !s.prestige.tree.includes(id))) return 'multiverse';
  const why = validateTrans(s);
  if (why) return why;
  if (!s.lagN || typeof s.lagN !== 'object' || Array.isArray(s.lagN) || Object.entries(s.lagN).some(([id, n]) => !BUILDINGS[id]?.world || !nn(n) || n > 1e6)) return 'light-lag';
  if (!Number.isInteger(s.gen) || s.gen < 0 || s.gen > 1e6) return 'models';   // was 500: training costs 4.5^gen, and 4.5^500 was a double's end (engine/big.js)
  if (!idsOf(s.tech, TECH)) return 'breakthroughs';
  if (!idsOf(s.up, UPGRADES)) return 'upgrades';
  if (![s.align, s.alignBase].every((x) => fin(x) && x >= 0 && x <= 100)) return 'alignment';
  if (!s.spark || !fin(s.spark.next) || !nn(s.spark.until)) return 'sparks';
  if (!idsOf(s.policies, POLICIES)) return 'policies';
  if (!Array.isArray(s.mods) || s.mods.some((m) => typeof m?.key !== 'string' || !fin(m.mul) || m.mul < 0 || !fin(m.until))) return 'modifiers';
  if (![s.trust, s.trustBase].every((x) => fin(x) && x >= 0 && x <= 100) || !(fin(s.disp) && s.disp >= 0 && s.disp <= 100)) return 'trust';
  const CH = s.flags?.cheated;
  if (CH !== undefined && !(CH && typeof CH === 'object' && typeof CH.at === 'string' && CH.at.length <= 10 && ['file', 'storage'].includes(CH.how) && typeof CH.seen === 'boolean')) return 'flags';
  if (s.flags?.sealed !== undefined && s.flags.sealed !== true) return 'flags';
  if (typeof s.won !== 'boolean' || !s.flags || !Number.isInteger(s.flags.overdraw) || typeof s.flags.wonSeen !== 'boolean' || typeof s.flags.walled !== 'boolean') return 'flags';
  const st = s.stats;
  if (!st || ['computeAll', 'computeRun', 'computeCycle', 'bestRate'].some((k) => !nnB(st[k])) || ['clicks', 'clicksRun', 'streak', 'events', 'bought', 'sparks'].some((k) => !Number.isInteger(st[k]) || st[k] < 0)) return 'stats';
  if (st.siAt !== undefined && !nn(st.siAt)) return 'stats';
  if (st.siPick !== undefined && !(st.siPick === 'now' || st.siPick === 'later') || (st.siPick !== undefined && st.siAt == null)) return 'stats';
  if (st.siNo !== undefined && !(Number.isInteger(st.siNo) && st.siNo >= 1 && st.siNo <= 20 && st.siPick !== undefined)) return 'stats';
  if (st.siNoAt !== undefined && !nn(st.siNoAt)) return 'stats';
  if (st.hist !== undefined && !(Array.isArray(st.hist) && st.hist.length <= 400 && st.hist.every((h) => Array.isArray(h) && h.length === 3 && nn(h[0]) && fin(h[1]) && Number.isInteger(h[2])))) return 'history';
  if (st.marks !== undefined && !(Array.isArray(st.marks) && st.marks.length <= 200 && st.marks.every((m) => Array.isArray(m) && nn(m[0]) && 'SMFEC'.includes(m[1]) && m[1].length === 1))) return 'history';
  if (s.cos?.years !== undefined && !(s.cos.years && typeof s.cos.years === 'object' && Object.entries(s.cos.years).every(([id, Y]) => COSMETICS[id]?.season && s.cos.own.includes(id) && Array.isArray(Y) && Y.every((y) => Number.isInteger(y) && y >= 2000 && y <= 3000) && new Set(Y).size === Y.length))) return 'cosmetics';
  const chal = (c) => c && typeof c === 'object' && Number.isInteger(c.age) && c.age >= 2 && c.age <= 12 && Number.isInteger(c.t) && c.t >= 1 && typeof c.cheat === 'boolean' && typeof c.code === 'string' && /^RC-[0-9A-Z]{4}-[0-9A-Z]{5}$/.test(c.code);
  if (st.chal != null && !(chal(st.chal) && (st.chal.skip === null || typeof st.chal.skip === 'string'))) return 'challenge';
  if (st.chalWon !== undefined && !(Array.isArray(st.chalWon) && st.chalWon.length <= 10 && st.chalWon.every((w) => chal(w) && Number.isInteger(w.took) && w.took >= 0))) return 'challenge';
  if (st.histC !== undefined && !(Array.isArray(st.histC) && st.histC.length === 5 && st.histC.every(nn))) return 'history';
  if (st.pops !== undefined && !(Number.isInteger(st.pops) && st.pops >= 0)) return 'stats';
  if (st.maxAge !== undefined && !(Number.isInteger(st.maxAge) && st.maxAge >= 1 && st.maxAge <= 10)) return 'stats';
  if (s.ven !== undefined && (!s.ven || typeof s.ven !== 'object' || Array.isArray(s.ven) || Object.entries(s.ven).some(([id, n]) => !Object.hasOwn(VENTURES, id) || !Number.isInteger(n) || n < 0 || n > LEVEL_MAX))) return 'ventures';
  if (s.cos !== undefined && (!s.cos || !idsOf(s.cos.own, COSMETICS) || (s.cos.skin !== null && !Object.hasOwn(COSMETICS, s.cos.skin)) || (s.cos.chip !== undefined && !(idsOf(s.cos.chip, COSMETICS) && s.cos.chip.every((id) => COSMETICS[id].kind === 'chip' && s.cos.own.includes(id))))
    || (s.cos.spent !== undefined && !(Number.isInteger(s.cos.spent) && s.cos.spent >= 0 && s.cos.spent <= sprEarned(s))))) return 'cosmetics';
  if (st.treeV !== undefined && st.treeV !== 2) return 'stats';
  if (st.knowEver !== undefined && !natB(st.knowEver)) return 'stats';
  if (st.daily !== undefined && !(typeof st.daily === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(st.daily))) return 'stats';
  if (st.dailies !== undefined && !(Number.isInteger(st.dailies) && st.dailies >= 0)) return 'stats';
  if (st.seen !== undefined && !(Array.isArray(st.seen) && st.seen.length <= 400 && st.seen.every((k) => typeof k === 'string' && /^[a-z]{1,10}\d{1,2}$/.test(k)) && new Set(st.seen).size === st.seen.length)) return 'stats';
  if (st.cookies !== undefined && !(Number.isInteger(st.cookies) && st.cookies >= 0)) return 'stats';
  if (!Array.isArray(st.runs) || st.runs.length > 20 || st.runs.some((r) => !nn(r?.t) || !natB(r.gain) || !Number.isInteger(r.gen) || !Number.isInteger(r.age))) return 'run history';
  const P = s.prestige;
  if (!P || !Number.isInteger(P.distills) || P.distills < 0 || !natB(P.knowledge) || !natB(P.knowledgeAll) || gtB(P.knowledge, P.knowledgeAll)) return 'prestige';
  // every node's prerequisites are owned, unless an owned node grants it; and one per exclusive group
  if (!idsOf(P.tree, NODES) || P.tree.some((id) => !prereqOk(NODES[id], P.tree) && !P.tree.some((o) => NODES[o].grant?.includes(id)) && !s.multi?.keys?.includes(id)) || P.tree.some((id) => lockedBy(id, P.tree))) return 'specialization tree';
  const levels = (lv, owned) => lv && typeof lv === 'object' && !Array.isArray(lv) && Object.entries(lv).every(([id, n]) => NODES[id]?.repeat && owned.includes(id) && Number.isInteger(n) && n >= 1 && n <= LEVEL_MAX);
  if (!levels(P.lv, P.tree)) return 'tree levels';
  if (![P.migrations, P.legacy, P.legacyAll].every((x) => Number.isInteger(x) && x >= 0) || P.legacy > P.legacyAll) return 'migration';
  if (!Number.isInteger(P.sings) || P.sings < 0 || !natB(P.shards) || !natB(P.shardsAll) || gtB(P.shards, P.shardsAll)) return 'singularity';
  if (!idsOf(P.memory, NODES) || !levels(P.memLv, P.memory)) return 'tree memory';
  const a = s.auto;
  if (!a || ['buy', 'train', 'research', 'power', 'event', 'distill', 'upgrades', 'tree', 'colonize'].some((k) => typeof a[k] !== 'boolean') || (a.shop !== undefined && typeof a.shop !== 'boolean') || (a.peak !== undefined && typeof a.peak !== 'boolean') || !fin(a.reserve) || a.reserve < 0 || a.reserve > 90 || !fin(a.distillAt) || a.distillAt <= 0
    || ['powerSpare', 'powerBudget', 'trainAt', 'upAt', 'researchAt', 'shopAt'].some((k) => a[k] !== undefined && !(fin(a[k]) && a[k] >= 0 && a[k] <= 100))) return 'automation';
  if (!idsOf(s.ach, ACHIEVEMENTS)) return 'achievements';
  const N = s.news;
  const simId = (id) => { const m = /^sim:(\d+):(\d+)$/.exec(id); return !!m && +m[1] < SIM_NEWS.length; };
  const newsId = (id) => typeof id === 'string' && (Object.hasOwn(NEWS, id) || /^ev:\w+:\d$/.test(id) || /^ach:\w+$/.test(id) || simId(id));
  if (!N || !fin(N.next) || !Array.isArray(N.queue) || !N.queue.every(newsId) || !idsOf(N.recent, NEWS) || !idsOf(N.seen, NEWS) || (N.cur !== null && (!newsId(N.cur?.id) || !fin(N.cur.t)))) return 'news';
  if (N.at !== undefined && !(N.at && typeof N.at === 'object' && !Array.isArray(N.at) && Object.entries(N.at).every(([id, a]) => Object.hasOwn(NEWS, id) && Number.isInteger(a) && a >= 1 && a <= 12))) return 'news';
  const E = s.events;
  if (!E || !fin(E.next) || (E.active !== null && !Object.hasOwn(EVENTS, E.active)) || !idsOf(E.done, EVENTS) || typeof E.last !== 'object' || E.last === null
    || Object.entries(E.last).some(([id, i]) => !Object.hasOwn(EVENTS, id) || !Number.isInteger(i) || i < 0 || i >= EVENTS[id].choices.length)) return 'events';
  return null;
}
