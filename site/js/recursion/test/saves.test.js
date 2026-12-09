// saves.test.js: RECURSION's test suite. Every save ever exported must keep loading, so it runs every
// historical fixture through today's importer, plus corruption, tampering, migration, validation,
// determinism, offline progress, prestige, content integrity and balance checks.
// Run it at /js/recursion/test/ (the runner page) or: (await import('/js/recursion/test/saves.test.js')).run()
// It never touches your real save: nothing here writes to IndexedDB.
import * as S from '../engine/sim.js';
import * as Save from '../engine/save.js';
import { summary } from './make-fixtures.js';
import { run as bot, REASONABLE, NEGLECT_POWER, PRESTIGE } from './bot.js';
import { BUILDINGS, BUILDING_IDS } from '../content/buildings.js';
import { TECH, TECH_IDS } from '../content/tech.js';
import { EVENTS, EVENT_IDS } from '../content/events.js';
import { NEWS } from '../content/news.js';
import { NODES, NODE_IDS, TREES } from '../content/tree.js';
import { POLICIES, AUTOMATION } from '../content/ages.js';
import { ACHIEVEMENTS, ACH_IDS } from '../content/achievements.js';

const BASE = new URL('./fixtures/', import.meta.url);
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
function eq(a, b, msg) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${msg ?? 'not equal'}\n  got:      ${x.slice(0, 400)}\n  expected: ${y.slice(0, 400)}`); }
function ok(v, msg) { if (!v) throw new Error(msg ?? 'expected true'); }
async function rejects(p, re, msg) {
  try { await p; } catch (e) { if (re && !re.test(e.message)) throw new Error(`${msg ?? 'wrong error'}: “${e.message}” doesn’t match ${re}`); return e; }
  throw new Error(msg ?? 'expected an error, but it succeeded');
}
const enc = (t) => new TextEncoder().encode(t);
const fileOf = (bytes, name = 'x.recursion.json.gz') => new File([bytes], name);
const gzip = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
async function sha(text) { const d = await crypto.subtle.digest('SHA-256', enc(text)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
async function envelope(state, over = {}) {
  const body = typeof state === 'string' ? state : JSON.stringify(state);
  return enc(JSON.stringify({ format: Save.FORMAT, version: state.v ?? S.VERSION, content: S.CONTENT_VERSION, savedAt: '2026-01-01T00:00:00Z', checksum: await sha(body), state: body, ...over }));
}
const roundTrip = async (s, settings) => Save.importFile(fileOf(await (await Save.exportBlob(s, settings)).arrayBuffer()));
function healthy(s, label) {
  ok(!Save.validateState(s), `${label}: invalid after load (${Save.validateState(s)})`);
  S.advance(s, 600, 1);
  ok(!Save.validateState(s), `${label}: invalid after ten more minutes (${Save.validateState(s)})`);
  ok(Object.values(s.res).every(Number.isFinite) && Number.isFinite(s.trust), `${label}: NaN after ten more minutes`);
}
const clone = (x) => structuredClone(x);
let cache = null;
const sample = () => (cache ??= bot(7, 2400, REASONABLE).s);

// ── 1. every historical fixture still imports
let manifest = null;
async function getManifest() { manifest ??= await (await fetch(new URL('manifest.json', BASE), { cache: 'no-store' })).json(); return manifest; }
async function fixture(f) { return fileOf(new Uint8Array(await (await fetch(new URL(f.file, BASE), { cache: 'no-store' })).arrayBuffer()), f.file); }
test('the manifest lists fixtures and every file exists', async () => {
  const m = await getManifest();
  ok(m.fixtures.length >= 5, 'expected at least five fixtures');
  for (const f of m.fixtures) ok((await fetch(new URL(f.file, BASE), { method: 'HEAD', cache: 'no-store' })).ok, `missing ${f.file}`);
});
test('there is a fixture for the current save version and content version', async () => {
  const m = await getManifest();
  ok(m.fixtures.some((f) => f.version === S.VERSION), `No fixture for save version ${S.VERSION}. Make one with test/make-fixtures.js; never replace older ones.`);
  ok(m.fixtures.some((f) => f.content === S.CONTENT_VERSION), `No fixture for content ${S.CONTENT_VERSION}.`);
});
test('fixture versions only go up, and every version has one', async () => {
  const m = await getManifest();
  ok(m.fixtures.every((f) => f.version <= S.VERSION), 'a fixture claims a newer version than this code');
  for (let v = 1; v <= S.VERSION; v++) ok(m.fixtures.some((f) => f.version === v), `no fixture for version ${v}`);
});
async function fixtureTests() {
  const m = await getManifest();
  for (const f of m.fixtures) {
    test(`fixture ${f.file} imports, keeps its contents, and runs`, async () => {
      const s = (await Save.importFile(await fixture(f))).state;
      eq(s.v, S.VERSION, 'not migrated to the current version');
      const got = summary(s);
      eq(Object.fromEntries(Object.keys(f.expect).map((k) => [k, got[k]])), f.expect, 'contents changed on import');
      if (f.version === S.VERSION) eq(S.fingerprint(s), f.fingerprint, 'a same-version import must be exact');
      healthy(s, f.file);
    });
  }
}

// ── 2. round trips and determinism
test('export → import is exact, and the future is identical', async () => {
  const a = clone(sample());
  const b = (await roundTrip(a)).state;
  eq(S.fingerprint(b), S.fingerprint(a));
  S.advance(a, 1800, S.STEP); S.advance(b, 1800, S.STEP);
  eq(S.fingerprint(b), S.fingerprint(a), 'diverged after import');
});
test('the same seed and the same commands give the same game', () => {
  eq(S.fingerprint(bot(11, 900, REASONABLE).s), S.fingerprint(bot(11, 900, REASONABLE).s));
  ok(S.fingerprint(bot(11, 900, REASONABLE).s) !== S.fingerprint(bot(12, 900, REASONABLE).s), 'different seeds should differ');
});
test('settings ride along in an export, outside the checksum', async () => {
  const r = await roundTrip(clone(sample()), { ticker: false, sci: true });
  eq(r.settings, { ticker: false, sci: true });
  eq((await roundTrip(clone(sample()))).settings, null);
});
test('an uncompressed export also imports', async () => {
  const s = clone(sample());
  const r = await Save.importFile(fileOf(await envelope(s), 'x.json'));
  eq(S.fingerprint(r.state), S.fingerprint(s));
});

// ── 3. damaged, tampered and foreign files
test('a truncated gzip is refused', async () => {
  const bytes = new Uint8Array(await (await Save.exportBlob(clone(sample()))).arrayBuffer());
  await rejects(Save.importFile(fileOf(bytes.slice(0, bytes.length >> 1))), /damaged|valid JSON/);
});
test('a changed byte in the state fails the checksum', async () => {
  const s = clone(sample()), body = JSON.stringify(s).replace(`"gen":${s.gen}`, `"gen":${s.gen + 1}`);
  const env = JSON.parse(new TextDecoder().decode(await envelope(s)));
  env.state = body;
  await rejects(Save.importFile(fileOf(await gzip(enc(JSON.stringify(env))))), /checksum/);
});
test('a file that isn’t a save is refused', async () => {
  await rejects(Save.importFile(fileOf(enc('hello'))), /valid JSON/);
  await rejects(Save.importFile(fileOf(enc('{"format":"ascend-civilization","state":"{}"}'))), /Not a RECURSION save/);
  await rejects(Save.importFile(fileOf(new Uint8Array([0x1f, 0x8b, 1, 2, 3]))), /damaged/);
});
test('a save from a newer version asks for a reload', async () => {
  const s = clone(sample()); s.v = S.VERSION + 1;
  await rejects(Save.importFile(fileOf(await envelope(s))), /newer version/);
});
test('a well-formed file with an impossible state is refused', async () => {
  const s = clone(sample()); s.b.dyson = 3;
  await rejects(Save.importFile(fileOf(await envelope(s))), /validation: buildings/);
});

// ── 4. migrations and validation
test('migrations run in order and must advance the version', () => {
  const table = { 1: (s) => ({ ...s, v: 2, a: 1 }), 2: (s) => ({ ...s, v: 3, b: s.a + 1 }) };
  eq(Save.migrate({ v: 1 }, table, 3), { v: 3, a: 1, b: 2 });
  let err = null;
  try { Save.migrate({ v: 1 }, { 1: (s) => s }, 2); } catch (e) { err = e; }
  ok(err && /didn’t advance/.test(err.message), 'a stuck migration must throw');
  err = null;
  try { Save.migrate({ v: 1 }, {}, 2); } catch (e) { err = e; }
  ok(err && /No migration/.test(err.message), 'a missing migration must throw');
});
test('every migration up to the current version exists', () => { for (let v = 1; v < S.VERSION; v++) ok(Save.migrations[v], `missing migrations[${v}]`); });
test('the validator rejects broken states', () => {
  const cases = [
    ['negative compute', (s) => { s.res.compute = -5; }],
    ['NaN capital', (s) => { s.res.capital = NaN; }],
    ['unknown breakthrough', (s) => { s.tech.push('warp'); }],
    ['duplicate breakthrough', (s) => { s.tech.push(s.tech[0]); }],
    ['trust over 100', (s) => { s.trust = 140; }],
    ['tree node without its prerequisite', (s) => { s.prestige.tree = ['c2']; }],
    ['levels on a node that doesn’t repeat', (s) => { s.prestige.tree = ['c1']; s.prestige.lv = { c1: 2 }; }],
    ['spent more Knowledge than earned', (s) => { s.prestige.knowledge = s.prestige.knowledgeAll + 1; }],
    ['unknown achievement', (s) => { s.ach.push('cheater'); }],
    ['unknown event', (s) => { s.events.active = 'aliens'; }],
    ['choice out of range', (s) => { s.events.last.zoning = 9; }],
    ['reserve out of range', (s) => { s.auto.reserve = 400; }],
  ];
  for (const [name, f] of cases) { const s = clone(sample()); f(s); ok(Save.validateState(s), `not caught: ${name}`); }
  ok(!Save.validateState(clone(sample())), 'a real state must pass');
  ok(!Save.validateState(S.newState(5)), 'a new game must pass');
});

// ── 5. prestige, the wall, offline progress, automation
test('distilling resets the run, keeps the meta, and applies start bonuses', () => {
  const s = clone(sample());
  const k = S.knowledgePending(s), ach = s.ach.length;
  ok(k >= 1, `expected Knowledge to distill by 40 minutes (got ${k})`);
  eq(S.distill(s), null);
  eq([s.age, s.gen, s.tech.length, Object.keys(s.b).length, s.res.compute], [1, 0, 0, 0, 0]);
  eq([s.prestige.knowledge, s.prestige.knowledgeAll, s.prestige.distills], [k, k, 1]);
  ok(s.ach.length >= ach, 'achievements are kept');
  eq(S.distill(s), 'Nothing to distill yet.');
  s.prestige.knowledge = 100; s.prestige.knowledgeAll = 100;
  eq(S.treeBuy(s, 'c2'), 'Needs Muscle memory first.');
  eq(S.treeBuy(s, 'c1'), null); eq(S.treeBuy(s, 'c2'), null); eq(S.treeBuy(s, 'c1'), 'Owned.');
  s.stats.computeAll = 1e30; S.distill(s);
  eq(s.b.workstation, 10, 'Warm start gives 10 workstations');
  ok(!Save.validateState(s), Save.validateState(s));
});
test('depth nodes repeat with growing costs', () => {
  const s = S.newState(3);
  s.prestige.tree = ['c1', 'c2', 'c3', 'c4']; s.prestige.knowledge = s.prestige.knowledgeAll = 10000;
  const c0 = S.nodeCost(s, 'c5');
  eq(S.treeBuy(s, 'c5'), null);
  ok(S.nodeCost(s, 'c5') > c0, 'the second level costs more');
  eq(S.treeBuy(s, 'c5'), null);
  eq(s.prestige.lv.c5, 2);
  ok(Math.abs(S.M(s, 'compute') - 1.5 * 2 * 1.25 ** 2) < 1e-9, 'compute ×1.25 per level (on top of ×1.5 and ×2)');
  ok(!Save.validateState(s), Save.validateState(s));
});
test('the data wall softens compute past it, and Knowledge moves it out', () => {
  const s = S.newState(4);
  s.b.workstation = 2000;   // no power needed, so only the wall limits it
  const r = S.rates(s);
  ok(r.walled && r.compute < r.raw && r.compute > r.wall, 'past the wall, output is between the wall and the raw rate');
  const before = r.wall;
  s.prestige.knowledgeAll = 10;
  ok(S.rates(s).wall > before * 30, 'ten Knowledge moves the wall out a long way');
});
test('offline progress: none without the Temporal tree, then its rate and cap', () => {
  const s = S.newState(5);
  eq(S.offlineRule(s), null);
  s.prestige.tree = ['t1'];
  eq(S.offlineRule(s), { rate: 0.1, hours: 2 });
  s.prestige.tree = ['t1', 't2', 't3', 't4', 't5']; s.prestige.lv = { t5: 2 };
  eq(S.offlineRule(s), { rate: 1, hours: 36 });
});
test('catching up in 1-second steps matches playing in 100 ms steps (within 1%)', () => {
  const a = clone(sample()), b = clone(sample());
  S.advance(a, 1800, S.STEP); S.advance(b, 1800, 1);
  const x = a.stats.computeAll - sample().stats.computeAll, y = b.stats.computeAll - sample().stats.computeAll;
  ok(Math.abs(x - y) / x < 0.01, `diverged: ${x} vs ${y}`);
});
test('automation only switches on once unlocked, and then plays', () => {
  const s = S.newState(6);
  eq(S.setAuto(s, 'buy', true), 'Not unlocked yet.');
  s.prestige.distills = 3;
  for (const k of ['buy', 'train', 'research']) eq(S.setAuto(s, k, true), null);
  eq(S.setAuto(s, 'power', true), 'Not unlocked yet.');
  s.res.compute = 1e6;
  S.advance(s, 600, S.STEP);
  ok(Object.values(s.b).reduce((a, n) => a + n, 0) > 20 && s.gen >= 1, 'auto-buy and auto-train acted');
});
test('events: every choice applies cleanly, and a card waits rather than expiring', () => {
  for (const id of EVENT_IDS) {
    EVENTS[id].choices.forEach((c, i) => {
      const s = clone(sample());
      s.age = EVENTS[id].age; s.events.active = id; s.events.done = s.events.done.filter((x) => x !== id);
      if (S.choiceNeed(s, id, i)) return;
      eq(S.choose(s, i), null, `${id}[${i}]`);
      S.advance(s, 120, 1);
      ok(!Save.validateState(s), `${id}[${i}]: ${Save.validateState(s)}`);
    });
  }
  const s = clone(sample()); s.events.active = 'lawsuit';
  S.advance(s, 3600, 1);
  eq(s.events.active, 'lawsuit', 'an open event must still be waiting an hour later');
});
test('easter eggs only accept egg achievements, once', () => {
  const s = S.newState(8);
  eq(S.egg(s, 'konami'), null); eq(S.egg(s, 'konami'), 'Already found.'); eq(S.egg(s, 'gen8'), 'Not an egg.');
  ok(s.ach.includes('konami') && !s.ach.includes('gen8'));
});

// ── 6. content integrity
test('content references resolve', () => {
  for (const id of BUILDING_IDS) { const B = BUILDINGS[id]; if (B.req) ok(TECH[B.req], `${id} needs unknown tech ${B.req}`); }
  for (const id of NODE_IDS) { const N = NODES[id]; ok(TREES[N.tree], `${id}: unknown tree`); if (N.after) ok(NODES[N.after], `${id}: unknown prerequisite`); }
  for (const id of EVENT_IDS) for (const c of EVENTS[id].choices) {
    if (c.fx.policy) ok(POLICIES[c.fx.policy], `${id}: unknown policy ${c.fx.policy}`);
    ok(c.news && c.label && c.sub, `${id}: a choice is missing text`);
  }
  for (const a of AUTOMATION) ok('key' in a && Number.isInteger(a.at), 'automation entry');
  for (const id of ACH_IDS) ok(ACHIEVEMENTS[id].egg || ACHIEVEMENTS[id].check, `${id}: no way to earn it`);
  ok(Object.values(NEWS).every((n) => n.text.length > 10), 'empty headline');
  ok(Object.keys(NEWS).length >= 100, `expected at least 100 headlines (have ${Object.keys(NEWS).length})`);
  for (const id of TECH_IDS) ok(TECH[id].cost > 0 && TECH[id].desc, `${id}: cost or description`);
});

// ── 7. balance bands: a content change that breaks the pacing fails here
test('balance: a reasonable first run hits the data wall with Knowledge to distill', () => {
  const r = bot(21, 3600, REASONABLE);
  ok(r.at.rack < 600, `first rack at ${r.at.rack}s (want < 10 min)`);
  ok(r.at.gen1 < 300, `first model at ${r.at.gen1}s (want < 5 min)`);
  ok(r.s.flags.walled, 'should hit the data wall within an hour');
  const k = S.knowledgePending(r.s);
  ok(k >= 2 && k <= 12, `Knowledge after an hour: ${k} (want 2–12)`);
});
test('balance: ignoring power is slower than buying it', () => {
  ok(bot(22, 1800, NEGLECT_POWER).s.stats.computeAll < bot(22, 1800, REASONABLE).s.stats.computeAll * 0.8, 'power should matter');
});
test('balance: resetting regularly reaches the AGI Age within three hours', () => {
  const r = bot(23, 3 * 3600, PRESTIGE);
  ok(r.at.age2 && r.at.age2 < 3 * 3600, `AGI Age at ${r.at.age2}s`);
  ok(r.s.prestige.distills >= 2, `only ${r.s.prestige.distills} distillations`);
  ok(!r.s.won, 'the Age II goal should take longer than three hours');
});

export async function run(report = () => {}) {
  await fixtureTests();
  const res = { passed: 0, failed: [], total: tests.length };
  for (const t of tests) {
    const t0 = performance.now();
    try { await t.fn(); res.passed++; report({ name: t.name, ok: true, ms: Math.round(performance.now() - t0) }); }
    catch (e) { res.failed.push(t.name); report({ name: t.name, ok: false, error: e.stack ?? e.message, ms: Math.round(performance.now() - t0) }); }
    await new Promise((r) => setTimeout(r));
  }
  return res;
}
