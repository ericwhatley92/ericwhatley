// save.js: local-first persistence. IndexedDB holds save slots and rotating recovery snapshots;
// export writes a gzipped, checksummed file; import verifies, migrates and validates before loading.
// Saves never expire: migrations[v] upgrades a save from version v to v + 1.
import { VERSION, CONTENT_VERSION } from './sim.js';
import { BUILDINGS } from '../content/buildings.js';
import { RESOURCE_IDS } from '../content/resources.js';
import { TECH } from '../content/tech.js';
import { validateRule } from './rules.js';
import { EVENTS } from '../content/events.js';
import { UNITS, RAID_LEVELS } from '../content/units.js';
import { defaultFounder, validFounder } from '../content/founder.js';
import { CALLINGS, FAITHS } from '../content/callings.js';
import { CHAPTERS } from '../content/story.js';
import { newStory } from '../systems/story.js';
import { generate, LAND, idx } from './world.js';

const DB = 'ascend', SNAPSHOTS = 5;
export const FORMAT = 'ascend-civilization';

// ── a tiny promise wrapper around IndexedDB
let dbp = null;
function db() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { const d = req.result; d.createObjectStore('slots'); d.createObjectStore('snapshots'); d.createObjectStore('meta'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}
async function op(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, mode), st = tx.objectStore(store), req = fn(st);
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}
export const listSlots = async () => {
  const keys = await op('slots', 'readonly', (st) => st.getAllKeys());
  const vals = await op('slots', 'readonly', (st) => st.getAll());
  return keys.map((k, i) => ({ slot: k, name: vals[i].state.name, t: vals[i].state.t, age: vals[i].state.age, savedAt: vals[i].savedAt, playMs: vals[i].state.playMs, seed: vals[i].state.seed }));
};
export const loadSlot = async (slot) => { const v = await op('slots', 'readonly', (st) => st.get(slot)); return v ? checked(migrate(structuredClone(v.state))) : null; };
function checked(state) { const err = validateState(state); if (err) throw new Error(`This save didn’t pass validation: ${err}`); return state; }
export const deleteSlot = async (slot) => { await op('slots', 'readwrite', (st) => st.delete(slot)); await op('snapshots', 'readwrite', (st) => st.delete(slot)); };
export const getMeta = (k) => op('meta', 'readonly', (st) => st.get(k));
export const setMeta = (k, v) => op('meta', 'readwrite', (st) => st.put(v, k));

export async function saveSlot(slot, state) {
  const savedAt = Date.now();
  await op('slots', 'readwrite', (st) => st.put({ state, savedAt }, slot));
  // keep the last few saves, spaced at least ten minutes apart, as recovery points
  const snaps = (await op('snapshots', 'readonly', (st) => st.get(slot))) ?? [];
  if (!snaps.length || savedAt - snaps.at(-1).savedAt > 10 * 60 * 1000) {
    snaps.push({ savedAt, state: structuredClone(state) });
    while (snaps.length > SNAPSHOTS) snaps.shift();
    await op('snapshots', 'readwrite', (st) => st.put(snaps, slot));
  }
  return savedAt;
}
export const listSnapshots = async (slot) => ((await op('snapshots', 'readonly', (st) => st.get(slot))) ?? []).map((x) => ({ savedAt: x.savedAt, t: x.state.t, pop: x.state.pop.n }));
export const loadSnapshot = async (slot, i) => { const snaps = await op('snapshots', 'readonly', (st) => st.get(slot)); return snaps?.[i] ? checked(migrate(structuredClone(snaps[i].state))) : null; };

// ── export and import
async function sha256hex(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// settings (optional) ride alongside the state, outside the checksum: they're preferences, not the
// game, and a reader that doesn't know about them simply ignores the field.
export async function exportBlob(state, settings = null) {
  const body = JSON.stringify(state);
  const envelope = JSON.stringify({ format: FORMAT, version: VERSION, content: CONTENT_VERSION, savedAt: new Date().toISOString(), checksum: await sha256hex(body), state: body, ...(settings ? { settings } : {}) });
  const gz = new Blob([envelope]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(gz).blob();
}
export const importFile = async (file) => (await importFull(file)).state;
// the state plus any settings in the file (raw: the caller sanitizes them)
export async function importFull(file) {
  if (file.size > 20_000_000) throw new Error('That file is too large to be an ASCEND save.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    try { text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); }
    catch { throw new Error('The file is damaged: it can’t be decompressed. Try another export, or a recovery point.'); }
  }
  else text = new TextDecoder().decode(bytes);   // an uncompressed export also works
  let env;
  try { env = JSON.parse(text); } catch { throw new Error('Not an ASCEND save: the file isn’t valid JSON.'); }
  if (env.format !== FORMAT || typeof env.state !== 'string') throw new Error('Not an ASCEND save file.');
  if (env.version > VERSION) throw new Error(`This save is from a newer version of ASCEND (v${env.version}). Reload the page to get the latest.`);
  if ((await sha256hex(env.state)) !== env.checksum) throw new Error('The file is damaged: its checksum doesn’t match. Try another export, or a recovery snapshot.');
  const state = migrate(JSON.parse(env.state));
  const err = validateState(state);
  if (err) throw new Error(`The save didn’t pass validation: ${err}`);
  return { state, settings: env.settings && typeof env.settings === 'object' && !Array.isArray(env.settings) ? env.settings : null };
}

// ── migrations: each upgrades one version. Add one whenever the state shape changes.
// Never edit an existing migration once it has shipped: saves in the wild depend on it exactly.
export const migrations = {
  // v1 → v2: the valley grew from 34 × 22 to 64 × 40, with Age I in the middle. The old valley is
  // kept tile for tile in the middle of a newly generated one, and everything on it moves with it.
  1: (state) => {
    const old = state.map, L = LAND[0];
    if (old.w !== L.w || old.h !== L.h) throw new Error(`Unexpected v1 map size ${old.w}×${old.h}.`);
    const map = generate(state.seed);
    for (let y = 0; y < old.h; y++) for (let x = 0; x < old.w; x++) {
      const k = idx(L.x + x, L.y + y);
      map.t[k] = old.t[y * old.w + x]; map.forest[k] = old.forest[y * old.w + x];
    }
    map.start = { x: old.start.x + L.x, y: old.start.y + L.y };
    state.map = map;
    for (const b of state.b) { b.x += L.x; b.y += L.y; }
    state.v = 2;
    return state;
  },
  // v2 → v3: events and timed modifiers. The first event waits ten days after loading.
  2: (state) => {
    state.events = { next: state.t + 10 * 24, active: null, history: [] };
    state.mods = [];
    state.content = 'age1.1';
    state.v = 3;
    return state;
  },
  // v3 → v4: raids and wolves. Older saves keep raids on (normal) but get a long quiet spell first.
  3: (state) => {
    state.options = { raids: 'normal' };
    state.units = [];
    state.combat = { next: state.t + 20 * 24, rally: null, raid: null, history: [] };
    state.content = 'age1.2';
    state.v = 4;
    return state;
  },
  // v4 → v5: the Founder and the story. Older towns meet their Founder (a look from the seed) and
  // start Act I from the prologue, whatever year they're in.
  4: (state) => {
    state.founder = defaultFounder(state.seed);
    state.story = newStory(state);
    state.content = 'age1.3';
    state.v = 5;
    return state;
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

// structural checks on anything loaded from outside
export function validateState(s) {
  if (!s || typeof s !== 'object') return 'empty';
  if (s.v !== VERSION) return 'version';
  const m = s.map;
  if (!m || !Number.isInteger(m.w) || !Number.isInteger(m.h) || !Array.isArray(m.t) || m.t.length !== m.w * m.h || m.t.some((v) => !Number.isInteger(v) || v < 0 || v > 5)) return 'map';
  if (!Array.isArray(m.forest) || m.forest.length !== m.t.length || m.forest.some((v) => !Number.isFinite(v) || v < 0 || v > 1)) return 'forest';
  if (!Number.isFinite(s.t) || s.t < 0 || !Number.isInteger(s.age) || s.age < 1 || s.age > 7) return 'time';
  const ids = new Set(), spots = new Set();
  for (const b of Array.isArray(s.b) ? s.b : [null]) {
    if (!b || !BUILDINGS[b.type] || !Number.isInteger(b.id) || !Number.isInteger(b.x) || !Number.isInteger(b.y) || b.x < 0 || b.y < 0 || b.x >= m.w || b.y >= m.h) return 'buildings';
    if (ids.has(b.id) || spots.has(`${b.x},${b.y}`)) return 'buildings overlap';
    ids.add(b.id); spots.add(`${b.x},${b.y}`);
  }
  if (!s.b.some((b) => b.type === 'hall')) return 'town hall';
  if (!s.res || RESOURCE_IDS.some((r) => !Number.isFinite(s.res[r]) || s.res[r] < -1e-6)) return 'resources';
  if (!s.pop || !Number.isInteger(s.pop.n) || s.pop.n < 0 || !Number.isFinite(s.pop.health) || !Number.isFinite(s.pop.stability)) return 'population';
  if (!s.research || !Array.isArray(s.research.done) || s.research.done.some((t) => !TECH[t]) || (s.research.current && !TECH[s.research.current])) return 'research';
  if (!Array.isArray(s.rules) || s.rules.some((r) => validateRule(r))) return 'automation rules';
  if (!s.rng || !Number.isFinite(s.rng.r)) return 'random state';
  const E = s.events;
  if (!E || !Number.isFinite(E.next) || !Array.isArray(E.history) || (E.active && (!EVENTS[E.active.id] || !Number.isFinite(E.active.expires) || typeof E.active.ctx !== 'object'))) return 'events';
  if (!s.options || !RAID_LEVELS[s.options.raids]) return 'options';
  if (!validFounder(s.founder)) return 'founder';
  const st = s.story;
  if (!st || !CALLINGS[st.calling] || (st.faith !== null && !FAITHS[st.faith]) || !Array.isArray(st.path) || st.path.some((c) => !CALLINGS[c])) return 'story';
  if (!st.aff || ['hand', 'veil', 'ash'].some((k) => !Number.isFinite(st.aff[k]) || st.aff[k] < 0 || st.aff[k] > 100)) return 'affinity';
  if (!Array.isArray(st.done) || st.done.some((c) => !CHAPTERS[c]) || typeof st.flags !== 'object' || !Number.isFinite(st.deaths)) return 'chapters';
  if (!Array.isArray(st.sites) || st.sites.some((o) => !['stones', 'barrow', 'machine'].includes(o?.kind) || !Number.isInteger(o.x) || !Number.isInteger(o.y))) return 'sites';
  const C = s.combat;
  if (!C || !Number.isFinite(C.next) || !Array.isArray(C.history) || (C.rally && !(Number.isFinite(C.rally.x) && Number.isFinite(C.rally.y))) || (C.raid !== null && typeof C.raid !== 'object')) return 'combat';
  if (!Array.isArray(s.units) || s.units.some((u) => !UNITS[u?.kind] || !Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.hp) || !Array.isArray(u.path ?? []))) return 'units';
  if (s.units.length && !C.raid) return 'units without a fight';
  if (!Array.isArray(s.mods) || s.mods.some((m) => typeof m?.key !== 'string' || !Number.isFinite(m.until) || (m.mul != null && !Number.isFinite(m.mul)) || (m.add != null && !Number.isFinite(m.add)))) return 'modifiers';
  return null;
}

// automation blueprints: just the rules, as a small JSON file
export function exportRules(rules) { return new Blob([JSON.stringify({ format: 'ascend-rules', version: 1, rules }, null, 2)], { type: 'application/json' }); }
export async function importRules(file) {
  let o;
  try { o = JSON.parse(await file.text()); } catch { throw new Error('Not valid JSON.'); }
  if (o.format !== 'ascend-rules' || !Array.isArray(o.rules)) throw new Error('Not an ASCEND rules blueprint.');
  for (const r of o.rules) { const e = validateRule(r); if (e) throw new Error(`Rule “${r?.name ?? '?'}”: ${e}`); }
  return o.rules;
}
