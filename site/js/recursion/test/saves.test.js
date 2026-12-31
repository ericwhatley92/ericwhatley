// saves.test.js: RECURSION's test suite. Every save ever exported must keep loading, so it runs every
// historical fixture through today's importer, plus corruption, tampering, migration, validation,
// determinism, offline progress, prestige, content integrity and balance checks.
// Run it at /js/recursion/test/ (the runner page) or: (await import('/js/recursion/test/saves.test.js')).run()
// It never touches your real save: nothing here writes to IndexedDB.
import { GI } from '../ui/icons.js';
import * as S from '../engine/sim.js';
import * as Save from '../engine/save.js';
import { Big, B, ZERO } from '../engine/big.js';
import { num, flop, money } from '../engine/num.js';
import { summary } from './make-fixtures.js';
import { run as bot, REASONABLE, NEGLECT_POWER, PRESTIGE } from './bot.js';
import { BUILDINGS, BUILDING_IDS } from '../content/buildings.js';
import { TECH, TECH_IDS } from '../content/tech.js';
import { EVENTS, EVENT_IDS } from '../content/events.js';
import { NEWS } from '../content/news.js';
import { NODES, NODE_IDS, TREES } from '../content/tree.js';
import { POLICIES, AUTOMATION, RING, LAUNCH_EVERY, LAUNCH_OPEN, GALAXY_IDS } from '../content/ages.js';
import { LAWS, THEOREMS, THEOREM_IDS, LAW_IDS, HARMONIES, HARMONY_IDS, ENDINGS, RECIPES, COOKBOOK } from '../content/transcendence.js';
import { ACHIEVEMENTS, ACH_IDS, DISC_IDS, achCount } from '../content/achievements.js';
import { UPGRADES, UPGRADE_IDS } from '../content/upgrades.js';
import { lookAt, updateLook, look } from '../ui/look.js';
import { GLOSSARY, TERM_IDS } from '../content/glossary.js';
import { world, LADDER, STAGE_IDS, stageIndex } from '../ui/world.js';
import { FRAMES, frameSvg, OUT, IN } from '../ui/frames.js';
import { SPECIES, SCENERY } from '../ui/life.js';
import { layoutTree } from '../ui/treeview.js';
import { ACH_ICON, ACH_ART, ART_KEYS } from '../ui/ach-icons.js';
import { INNER, KNODES } from '../content/inner.js';
import { startMap, regionSpots, plotOrder, landAt, parentOf, litStars, nestOpen, scrollSpots } from '../ui/map.js';
import { SCROLL_IDS } from '../content/scrolls.js';
import { seedCode, parseSeed } from '../ui/seed.js';
import { challengeOf, readChallenge } from '../content/challenge.js';
import { termCard, glossaryList, resources, paneLab, paneSociety, paneBuild, paneProjects, panePower, mapActions } from '../ui/render.js';
import * as Rn from '../ui/render.js';
import { HEIR, HEIR_IDS, FIXED_IDS, WINGS, WING_IDS, SHELVES, ATTIC } from '../content/attic.js';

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
test('a changed byte in the state: it loads, branded a cheat', async () => {
  const s = clone(sample()), body = JSON.stringify(s).replace(`"gen":${s.gen}`, `"gen":${s.gen + 1}`);
  const env = JSON.parse(new TextDecoder().decode(await envelope(s)));
  env.state = body;
  const { state } = await Save.importFile(fileOf(await gzip(enc(JSON.stringify(env)))));
  eq(state.gen, s.gen + 1); eq(state.flags.cheated?.how, 'file'); eq(state.flags.cheated.seen, false);
});
test('r12 seal: an export is clean; an edit with the checksum fixed, or the seal torn off, is caught; old saves are trusted', async () => {
  const s = clone(sample()), un = async (env) => (await Save.importFile(fileOf(await gzip(enc(JSON.stringify(env)))))).state;
  const r = await roundTrip(s); ok(!r.state.flags.cheated, 'a plain export is clean'); eq(r.state.flags.sealed, undefined, 'the seal mark stays in the file'); eq(s.flags.sealed, undefined, 'export leaves the game alone');
  const env = JSON.parse(new TextDecoder().decode(await new Response((await Save.exportBlob(s)).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
  const rich = JSON.parse(env.state); rich.res.capital = 1e300; const body = JSON.stringify(rich);
  ok((await un({ ...env, state: body, checksum: await sha(body) })).flags.cheated, 'checksum fixed: the seal catches it');
  const { seal, ...torn } = env; ok((await un({ ...torn, state: body, checksum: await sha(body) })).flags.cheated, 'seal torn off a sealed save');
  ok(!(await Save.importFile(fileOf(await envelope(s)))).state.flags.cheated, 'an old, never-sealed save is trusted');
  const c = (await un({ ...env, state: body, checksum: 'x' })); ok(!Save.validateState(c), Save.validateState(c));
  const back = await roundTrip(c); ok(back.state.flags.cheated, 'the brand survives a clean export'); eq(back.state.flags.cheated.at, c.flags.cheated.at);
  const bad = clone(c); bad.flags.cheated = { at: 'x', how: 'mood', seen: true }; ok(Save.validateState(bad), 'a made-up brand is refused');
  const d = clone(c); d.stats.computeAll = d.stats.computeCycle = 1e30; eq(S.distill(d), null); ok(d.flags.cheated, 'a distillation doesn’t wash it off');
  const f = clone(c); f.tech.push('localmind'); f.age = 8; f.stats.computeCycle = 1e80; S.fold(f); ok(f.flags.cheated, 'nor a fold');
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
    ['unknown upgrade', (s) => { s.up.push('k_telekinesis'); }],
    ['alignment over 100', (s) => { s.align = 101; }],
    ['spent more Shards than earned', (s) => { s.prestige.shards = 1; }],
    ['tree memory with an unknown node', (s) => { s.prestige.memory = ['zz']; }],
    ['spark time missing', (s) => { delete s.spark.next; }],
  ];
  for (const [name, f] of cases) { const s = clone(sample()); f(s); ok(Save.validateState(s), `not caught: ${name}`); }
  ok(!Save.validateState(clone(sample())), 'a real state must pass');
  ok(!Save.validateState(S.newState(5)), 'a new game must pass');
});

// ── 5. prestige, the wall, offline progress, automation
test('the shop: ventures last a run, looks last forever, trophies pay out', () => {
  const s = S.newState(12); s.gen = 5; s.res.capital = 1e9;
  const before = S.rates(s).compute;
  ok(!S.buyVenture(s, 'moonshot') && !S.buyVenture(s, 'moonshot') && S.ventureLevel(s, 'moonshot') === 2, 'two levels');
  ok(S.ventureCost(s, 'moonshot') === 1e6 * 4 ** 2, 'each level costs more');
  for (let i = 0; i < 5; i++) S.buyVenture(s, 'pr');
  ok(S.buyVenture(s, 'pr') === 'Maxed out.', 'capped');
  ok(/Not enough sprinkles/.test(S.buyCosmetic(s, 'terminal')), 'looks cost sprinkles, not capital');
  s.ach.push('click1', 'b10', 'gen1', 'tech5', 'up1', 'old1', 'flopM', 'flopG');   // 8 first-hour ones: 40 sprinkles
  ok(!S.buyCosmetic(s, 'terminal') && s.cos.skin === 'terminal' && S.buyCosmetic(s, 'cookie') === 'Found, not bought.', 'looks');
  ok(!S.wearSkin(s, null) && s.cos.skin === null && S.wearSkin(s, 'gold'), 'wear only what you own');
  ok(!Save.validateState(s), Save.validateState(s));
  s.stats.computeAll = s.stats.computeCycle = 1e30; S.distill(s);
  ok(S.ventureLevel(s, 'moonshot') === 0 && s.cos.own.includes('terminal'), 'a distillation resets ventures, not looks');
  const k = S.newState(13); k.b.workstation = 10; const c0 = S.rates(k).click; k.ach = ACH_IDS.slice(0, 5);
  ok(S.rates(k).click > c0 * 1.9, 'five achievements: clicks ×2 from the shelf');
});
test('saves that paid the old tree prices get the difference back, once', () => {
  const s = S.newState(10); delete s.stats.treeV;
  s.prestige.tree = ['c1', 'c2', 'c3', 'c4', 'c5']; s.prestige.lv = { c5: 2 }; s.prestige.knowledge = 0; s.prestige.knowledgeAll = 1000;
  const back = S.treeRefund(s);
  ok(back === (30 - 12) + (120 - 45) + (200 + 300 - 100 - 150) && s.prestige.knowledge === back, `refund ${back}`);
  ok(s.stats.treeV === 2, 'flag set, so second() never runs it again');
  ok(!Save.validateState(s), Save.validateState(s));
  ok(S.newState(11).stats.treeV === 2, 'new games use the new prices');
});
test('Knowledge can be redistributed: all of it back, grants and the Temporal tree stay', () => {
  const s = S.newState(8);
  s.prestige.knowledge = 1000; s.prestige.knowledgeAll = 1000;
  for (const id of ['c1', 'c2', 'c3', 'c4', 'c5', 'c5', 't1']) ok(!S.treeBuy(s, id), id);
  const spent = 1000 - s.prestige.knowledge, tCost = S.nodeCost({ prestige: { tree: [], lv: {} } }, 't1');
  ok(S.respecRefund(s) === spent - tCost, `refund ${S.respecRefund(s)} of ${spent}`);
  s.stats.computeCycle = 1e20; const pending = S.knowledgePending(s);
  ok(!S.respec(s));
  ok(s.prestige.knowledge === 1000 - tCost && s.prestige.tree.join() === 't1' && !s.prestige.lv.c5, 'all back, Temporal kept');
  ok(S.knowledgePending(s) === pending && !s.b.workstation, 'progress toward Knowledge kept; Warm start gone');
  ok(S.respec(s), 'nothing left to take back');
  const g = S.newState(9); g.prestige.tree = ['x1', 'x2', 'c1', 'i1', 'n1', 'h1']; g.prestige.knowledge = 0;
  ok(S.respecRefund(g) === 0, 'granted nodes were never paid for');
  ok(!Save.validateState(s), Save.validateState(s));
});
test('Auto-invest buys the cheapest venture with spare capital: power and capital breakthroughs come first', () => {
  const s = S.newState(9);
  s.stats.knowEver = 34; ok(!S.autoOpen(s, 'shop'), 'locked at 34 Knowledge'); s.stats.knowEver = 35; ok(S.autoOpen(s, 'shop'), 'open at 35');
  eq(S.setAuto(s, 'shop', true), null); eq(S.autoNum(s, 'shopAt'), 25, 'default: a quarter of spare capital');
  const R = (draw, cap) => ({ ...S.rates(s), draw, cap });
  s.res.capital = 1e5;
  eq(S.shopSpare(s, R(95, 100)), 0, 'power short: nothing is spare');
  eq(S.shopSpare(s, R(10, 100)), 1e5, 'otherwise all of it');
  S.shopAuto(s, R(10, 100)); eq(s.ven.bakesale, 2, 'the cheapest first: the bake sale at $2K, then $6K; $18K is more than the $17K left of a quarter'); eq(s.res.capital, 1e5 - 8000);
  // a breakthrough that costs capital, its research a quarter there: its price is held back
  s.res.capital = 1e6; s.res.research = TECH.smr.cost; ok(!s.tech.includes('smr'));
  const held = S.shopSpare(s, R(10, 100)); eq(held, 1e6 - TECH.smr.capital, 'Small modular reactors’ $200K held back');
  { const c = s.res.capital; s.res.capital = 0.4 * TECH.smr.capital; const h0 = S.shopHold(s, R(10, 100)); eq([h0.tech, h0.later, h0.spare], [null, 'smr', s.res.capital], 'under half its price: nothing held yet, it says when'); s.res.capital = c; }
  // Auto-power's budget is held too
  s.auto.power = true; s.stats.knowEver = 100; eq(S.shopSpare(s, R(80, 100)), held - 1e6 * S.autoNum(s, 'powerBudget') / 100, 'auto-power’s share while it wants spare capacity');
  eq(S.shopSpare(s, R(10, 100)), held, 'and none once it has the spare it wants');
  const h = S.shopHold(s, R(80, 100)); eq([h.tech, h.held, h.short], ['smr', TECH.smr.capital, false], 'the card’s breakdown');
  // the bake sale is skipped while clicking is off
  s.prestige.tree.push('c_k2'); ok(S.nextVenture(s) !== 'bakesale', 'no bake sale with Hands off');
  // and it runs in the game loop, and saves
  s.prestige.tree = []; s.auto.power = false; s.res.capital = 1e7; s.res.research = 0; const before = s.ven.bakesale ?? 0; S.step(s, 1); ok((s.ven.bakesale ?? 0) + (s.ven.lobby ?? 0) > before, 'bought in step');
  eq(Save.validateState(s), null, 'the save is valid');
});

test('automation unlocks with Knowledge earned, not with how often you distill', () => {
  const s = S.newState(6);
  s.prestige.distills = 10; s.stats.knowEver = 3;
  ok(S.autoOpen(s, 'buy') && !S.autoOpen(s, 'research') && !S.autoOpen(s, 'distill'), 'ten tiny distillations are only 3 Knowledge');
  s.stats.knowEver = 80; ok(S.autoOpen(s, 'distill'));
  const old = S.newState(7); old.prestige.distills = 10; old.prestige.knowledgeAll = 2;   // a save from before knowEver
  ok(S.autoOpen(old, 'distill'), 'older saves keep what they had unlocked');
  old.stats.computeAll = old.stats.computeCycle = 1e30; S.distill(old);
  ok(old.stats.knowEver >= 80 && S.autoOpen(old, 'distill'), 'and keep it after their next distillation');
  ok(!Save.validateState(old), Save.validateState(old));
});
test('Grandma’s daily batch: once a calendar day, ten minutes in, and it saves', () => {
  const s = S.newState(5);
  ok(typeof S.dailyBatch(s, 'tray', '2026-12-10') === 'string', 'not in the first ten minutes');
  S.advance(s, S.DAILY_AFTER + 5, 1);
  ok(S.dailyReady(s, '2026-12-10'), 'ready after ten minutes');
  ok(typeof S.dailyBatch(s, 'cake', '2026-12-10') === 'string', 'an unknown treat is refused');
  const c = s.res.compute, got = S.dailyBatch(s, 'tray', '2026-12-10');
  ok(got.gain > 0 && s.res.compute > c, 'the tray adds compute');
  ok(typeof S.dailyBatch(s, 'oven', '2026-12-10') === 'string', 'once a day');
  ok(!S.dailyBatch(s, 'oven', '2026-12-11').error && s.stats.dailies === 2, 'and again the next day');
  ok(!Save.validateState(s), 'valid after');
  const bad = clone(s); bad.stats.daily = 'tomorrow'; ok(Save.validateState(bad), 'a bad date is caught');
});
test('the decree: AI becomes SI word by word, when the AGI Age ends', async () => {
  const { siFrac, siify, SI_SPAN } = await import('../ui/si.js');
  const s = S.newState(4);
  S.advance(s, 30, 1); eq(s.stats.siAt, undefined, 'no decree in the AI Age');
  s.age = 2; S.advance(s, 2, 1); eq(s.stats.siAt, undefined, 'or the AGI Age');
  s.age = 3; S.advance(s, 2, 1);
  ok(s.stats.siAt > 0, 'the decree is dated'); const at = s.stats.siAt;
  s.age = 1; S.advance(s, 2, 1); eq(s.stats.siAt, at, 'and happens once');
  const text = 'The AI Age. AI labs, AI chips and AI law; ClosedAI and AGI stay as they are. AI.';
  eq(siify(text, 0), text); eq(siify(text, 1), text.replaceAll(/\bAI\b/g, 'SI'));
  eq(siify('By executive order, “AI” will now be called “SI.” AI.', 1), 'By executive order, “AI” will now be called “SI.” SI.', 'a quoted “AI” is the word itself');
  const { ACHIEVEMENTS } = await import('../content/achievements.js');
  eq(siify(`<b>${ACHIEVEMENTS.nahai.name}</b> AI`, 1), '<b>Nah, it’s AI</b> SI', '“Nah, it’s AI” keeps its AI');
  ok(siify(ACHIEVEMENTS.decree.desc, 1).includes('“AI” renamed “SI.”'), 'the decree achievement still says what was renamed');
  const n = (f) => (siify(text, f).match(/\bSI\b/g) ?? []).length;
  ok(n(0.5) <= n(0.8) && n(0.8) <= 5, 'it only moves one way');
  ok(siify(text, 1).includes('ClosedAI') && siify(text, 1).includes('AGI'), 'names and AGI are left alone');
  const p = siify(text, 0.6); for (const f of [0.7, 0.9]) for (const [i, w] of p.split(' ').entries()) if (w.startsWith('SI')) ok(siify(text, f).split(' ')[i].startsWith('SI'), 'a word that flipped stays flipped');
  s.playT = at + SI_SPAN / 2; ok(Math.abs(siFrac(s) - 0.5) < 1e-9);
  ok(!Save.validateState(s), Save.validateState(s));
  // say no, and it asks again as the drift goes on; seven noes, then the order once more with only a yes
  const { siAsk } = await import('../ui/si.js'), { ASKS, ASK_GAP } = await import('../content/decree.js');
  const q = clone(s); q.playT = at; eq(siAsk(q, ASKS, ASK_GAP), 0, 'the order is asked as soon as it is signed');
  for (let k = 0; k < ASKS.length - 1; k++) {
    q.playT = Math.max(q.playT, at + ASKS[k].at * SI_SPAN, (q.stats.siNoAt ?? 0) + ASK_GAP);
    eq(siAsk(q, ASKS, ASK_GAP), k, `ask ${k + 1} is due`);
    ok(ASKS[k].no && ASKS[k].no.length >= (ASKS[k - 1]?.no.length ?? 0), 'each no is longer than the last');
    eq(S.siPick(q, 'later'), null); eq(q.stats.siNo, k + 1);
    eq(siAsk(q, ASKS, ASK_GAP), -1, 'and then it waits');
  }
  ok(!Save.validateState(q), Save.validateState(q));
  q.playT = at + SI_SPAN * 2; const last = ASKS.length - 1;
  eq(siAsk(q, ASKS, ASK_GAP), last, 'the last ask comes even after the drift is done'); ok(!ASKS[last].no, 'with only a yes');
  eq(S.siPick(q, 'now'), null); eq(siAsk(q, ASKS, ASK_GAP), -1); eq(siFrac(q), 1, 'yes: SI everywhere');
  const late = clone(s); late.stats.siPick = 'later'; late.playT = at + SI_SPAN; eq(siAsk(late, ASKS, ASK_GAP), -1, 'an old no, past the drift, is never asked again');
  const bad = clone(q); bad.stats.siNo = 0; ok(Save.validateState(bad), 'a bad count of noes is caught');
});
test('r12 challenges: a code says the age and time, typos are caught, and one run beats it or misses', () => {
  const s = clone(sample()); s.age = 3; s.ageT = 2531.6; s.t = 2700;
  const C = challengeOf(s); eq([C.age, C.t, C.cheat], [3, 2532, false]); ok(/^RC-[0-9A-Z]{4}-[0-9A-Z]{5}$/.test(C.code), C.code);
  eq(readChallenge(C.code), C, 'it reads back');
  eq(readChallenge(` ${C.code.toLowerCase().replace(/-/g, ' ')} `), C, 'any case, spaces for dashes');
  const typo = C.code.slice(0, -3) + (C.code.at(-3) === '7' ? '8' : '7') + C.code.slice(-2); eq(readChallenge(typo), null, 'a typo is caught');
  eq(readChallenge('hello'), null); s.age = 1; eq(challengeOf(s), null, 'Age I sets none'); s.age = 3;
  const ch = clone(s); ch.flags.cheated = { at: '2026-12-19', how: 'file', seen: true }; ok(readChallenge(challengeOf(ch).code).cheat, 'a cheater’s code says so');
  // taking one up: already there in this run, so it starts with the next
  const f = clone(sample()); f.age = 4; f.ageT = 100; f.t = 200;
  ok(S.takeChallenge(f, 'nope')); eq(S.takeChallenge(f, C.code), null); eq(S.chalState(f), 'next'); ok(!Save.validateState(f), Save.validateState(f));
  f.stats.computeAll = f.stats.computeCycle = 1e30; S.distill(f); eq(S.chalState(f), 'on', 'a new run');
  f.age = 3; f.ageT = 2000; f.t = 2001; S.advance(f, 1); eq(f.stats.chal, null, 'beaten'); eq(f.stats.chalWon.at(-1).took, 2000); ok(!Save.validateState(f), Save.validateState(f));
  // too slow: missed this run, on again the next
  const g = clone(sample()); g.age = 2; g.t = 10; eq(S.takeChallenge(g, C.code), null); eq(S.chalState(g), 'on');
  g.t = 3000; eq(S.chalState(g), 'over'); g.age = 3; g.ageT = 2999; S.advance(g, 1); ok(g.stats.chal, 'not beaten'); eq(S.chalState(g), 'next');
  const bad = clone(f); bad.stats.chalWon[0].code = 'RC-nope'; ok(Save.validateState(bad), 'a bad record is refused');
});
test('holidays: the right days, and their charms only then', async () => {
  const { holidayAt, HOLIDAYS } = await import('../content/holidays.js');
  const D = (y, m, d) => new Date(y, m - 1, d);
  eq(holidayAt(D(2026, 12, 19)), 'christmas'); eq(holidayAt(D(2026, 12, 26)), 'christmas'); eq(holidayAt(D(2026, 12, 27)), null);
  eq(holidayAt(D(2027, 1, 1)), 'newyear'); eq(holidayAt(D(2026, 12, 31)), 'newyear');
  eq(holidayAt(D(2027, 3, 28)), 'easter', 'Easter 2027 is March 28'); eq(holidayAt(D(2026, 11, 26)), 'thanksgiving', 'the fourth Thursday');
  eq(holidayAt(D(2026, 10, 31)), 'halloween'); eq(holidayAt(D(2026, 12, 6)), 'hanukkah'); eq(holidayAt(D(2027, 2, 7)), 'lunar'); eq(holidayAt(D(2026, 6, 15)), null);
  const { COSMETICS } = await import('../content/shop.js');
  for (const id of Object.keys(HOLIDAYS)) ok(Object.values(COSMETICS).some((C) => C.season === id), `${id} has a charm`);
  const s = S.newState(2), id = Object.keys(COSMETICS).find((k) => COSMETICS[k].season && COSMETICS[k].season !== holidayAt());
  ok(S.buyCosmetic(s, id), 'a charm out of season can’t be claimed');
  const now = holidayAt(), cur = now && Object.keys(COSMETICS).find((k) => COSMETICS[k].season === now);
  if (cur) { const cap = s.res.capital; eq(S.buyCosmetic(s, cur), null, 'in season it is free'); eq(s.res.capital, cap); ok(s.cos.chip.includes(cur));
    eq(s.cos.years[cur], [new Date().getFullYear() + (new Date().getMonth() === 11 && now === 'newyear' ? 1 : 0)], 'this year’s edition'); ok(S.buyCosmetic(s, cur), 'once a year'); ok(!Save.validateState(s), Save.validateState(s));
    const bad = clone(s); bad.cos.years[cur].push(1500); ok(Save.validateState(bad), 'a bad year is caught'); }
});
test('Age V: worlds, light-lag and The Great Migration', () => {
  const s = S.newState(9);
  s.tech.push('general', 'rsi', 'asi', 'launch'); s.age = 4; s.prestige.ring = 5;
  Object.assign(s.res, { compute: 1e30, research: 1e27, capital: 1e25, materials: 0 });
  eq(S.settle(s, 'mars'), 'Opens in the Interplanetary Age.');
  eq(S.research(s, 'torch'), null); eq(s.age, 5);
  eq(S.buy(s, 'marsfab'), 'Not available yet.', 'colonies need their world');
  eq(S.settle(s, 'mars'), 'Not enough materials.');
  s.res.materials = 2e6; eq(S.settle(s, 'mars'), null); eq(S.settle(s, 'mars'), 'Already settled.');
  eq(S.buy(s, 'marsfab'), null);
  const lag = S.lagOf(s, 'mars');
  S.advance(s, lag, 1);
  ok(Math.abs(s.lagN.marsfab - (1 - Math.exp(-1))) < 0.02, `after one lag, ~63% has arrived (got ${s.lagN.marsfab})`);
  S.advance(s, 10 * lag, 1); eq(s.lagN.marsfab, 1, 'and then all of it');
  s.prestige.knowledgeAll = 1e6; s.stats.computeAll = s.stats.computeCycle = 1e40;
  eq(S.distill(s), null); eq(s.settled, ['mars'], 'worlds stay through a distillation'); eq(s.lagN, {});
  eq(S.research(Object.assign(s, { age: 5 }), 'solarmind'), 'Needs all four worlds settled.');
  s.settled = ['mars', 'mercury', 'europa', 'titan']; s.res.research = 1e40;
  eq(S.greatMigration(s), 'Needs The Solar Mind first.');
  eq(S.research(s, 'solarmind'), null);
  s.prestige.shardsAll = s.prestige.shards = 25500;   // log2(1 + 255) = 8
  eq(S.legacyGain(s), 8);
  s.prestige.tree.push('x1', 't1');
  eq(S.greatMigration(s), null);
  eq([s.prestige.legacy, s.prestige.legacyAll, s.prestige.migrations, s.prestige.shards, s.prestige.shardsAll, s.prestige.ring, s.settled.length, s.age], [8, 8, 1, 0, 0, 0, 0, 1]);
  eq(s.prestige.tree, ['t1'], 'Temporal stays, Expansionist goes');
  eq(S.treeBuy(s, 'f1'), null); ok(['x1', 'x2', 'x3', 'x4'].every((id) => s.prestige.tree.includes(id)), 'Old roads grants the Expansionist chain');
  ok(S.autoOpen(s, 'colonize'), 'auto-colonize opens with the first Migration');
  ok(!Save.validateState(s), Save.validateState(s));
});
test('Age VI: the Dyson swarm, the Matrioshka layers and the star ceiling', () => {
  const s = S.newState(9);
  s.tech.push('general', 'rsi', 'asi', 'launch', 'torch'); s.age = 5; s.prestige.ring = 5; s.settled = ['mars', 'mercury', 'europa', 'titan'];
  Object.assign(s.res, { compute: 1e40, research: 1e40, capital: 1e30, materials: 0 });
  eq(S.launchSwarm(s), 'Opens in the Stellar Age.');
  eq(S.research(s, 'stellar'), 'Needs The Solar Mind.');
  eq(S.research(s, 'solarmind'), null);
  s.b.abyss = 40; s.lagN.abyss = 40;
  const before = S.rates(s).compute;
  eq(S.research(s, 'stellar'), null); eq(s.age, 6);
  ok(Math.abs(S.rates(s).compute / before - 1) < 1e-9, 'far under the ceiling, the Stellar Age changes nothing');
  eq(S.buy(s, 'shellnode'), null); eq(S.rates(s).per.shellnode, 0, 'nodes run on captured light: none without collectors');
  eq(S.launchSwarm(s), 'Not enough materials.');
  s.res.materials = 1e13;
  for (let i = 0; i < 21; i++) eq(S.launchSwarm(s), null);
  ok(S.sunlight(s) >= 0.5 && S.sunlight(s) < 0.52, `21 collectors catch half the light (${S.sunlight(s)})`);
  ok(S.rates(s).per.shellnode > 0, 'and the nodes run');
  eq(S.research(s, 'stellarmind'), 'Needs all four Matrioshka layers.');
  const cap0 = S.starCap(s);
  for (let i = 0; i < 4; i++) eq(S.buildLayer(s), null);
  eq(S.buildLayer(s), 'All four layers are built.');
  ok(Math.abs(S.starCap(s) / cap0 - 256) < 1e-6, 'each layer: star ceiling ×4');
  // the ceiling binds: an absurd amount of hardware gets close to it, never past it
  s.prestige.knowledgeAll = 1e30; s.prestige.shardsAll = 1e30; s.b.shellnode = 1e6;
  const r = S.rates(s); ok(r.compute <= r.star && r.compute > 0.6 * r.star && r.starBound, `capped at the star (${r.compute} of ${r.star})`);
  s.prestige.knowledgeAll = 0; s.prestige.shardsAll = 0; s.b.shellnode = 1;
  eq(S.research(s, 'stellarmind'), null);
  s.prestige.shardsAll = s.prestige.shards = 25500;   // log2(1 + 255) = 8, ×2 for four layers
  eq(S.legacyGain(s), 16);
  s.prestige.knowledgeAll = 1e6; s.stats.computeAll = s.stats.computeCycle = 1e45;
  eq(S.distill(s), null); eq([s.prestige.swarm, s.prestige.layers, s.age], [21, 4, 1], 'swarm and layers stay through a distillation');
  ok(!Save.validateState(s), Save.validateState(s));
  s.tech.push('asi'); eq(S.singularity(s), null); eq([s.prestige.swarm, s.prestige.layers], [0, 0], 'and go with The Singularity');
});
test('Age VII: probes, the galactic ceiling, the black hole and the simulations', () => {
  const s = S.newState(11);
  s.tech.push('general', 'rsi', 'asi', 'launch', 'torch', 'solarmind', 'stellar', 'stellarmind'); s.age = 6; s.prestige.ring = 5; s.settled = ['mars', 'mercury', 'europa', 'titan'];
  Object.assign(s.prestige, { swarm: 21, layers: 4 });
  Object.assign(s.res, { compute: 1e60, research: 1e60, capital: 1e30, materials: 0 });
  s.b.abyss = 40; s.lagN.abyss = 40;
  eq(S.launchProbe(s), 'Opens in the Cosmic Age.');
  const cap6 = S.starCap(s);
  eq(S.research(s, 'probes'), null); eq(s.age, 7);
  ok(Math.abs(S.starCap(s) / cap6 - 1) < 1e-9, 'no systems yet: the ceiling is the star’s');
  eq(S.launchProbe(s), 'Not enough materials.');
  s.res.materials = 1e16;
  eq(S.launchProbe(s), null); eq([s.prestige.probes, s.prestige.systems], [1, 1]);
  S.advance(s, 2400, 1);
  ok(s.prestige.systems > 2.5 && s.prestige.systems < 3, `one probe-time constant: ×e (${s.prestige.systems})`);
  s.prestige.systems = 1e10; S.advance(s, 60, 1); ok(s.prestige.systems > 1e10 && s.prestige.systems < 1e11, 'growth slows toward the galaxy');
  s.prestige.systems = 1e8;
  ok(Math.abs(S.starCap(s) / cap6 / Math.sqrt(1 + 1e8) - 1) < 1e-6, 'ceiling × √(1 + systems)');
  const hives = S.probeRate(s); eq(S.buy(s, 'starhive'), null); ok(Math.abs(S.probeRate(s) / hives - 1.02) < 1e-9, 'a Stellar Hive: probes +2%');
  eq(S.buy(s, 'bhcore'), null); eq(S.bhMul(s), 1, 'no black hole, no Hawking power');
  eq(S.feedBlackHole(s), 'Make a black hole first.');
  eq(S.makeBlackHole(s), null); eq(s.prestige.bh, 10); eq(S.hawking(s), 1);
  ok(Math.abs(S.bhMul(s) - 1.02) < 1e-9, 'one computer at Hawking ×1: ceiling +2%');
  eq(S.makeBlackHole(s), 'You already have one.');
  s.prestige.bh = 2; eq(S.hawking(s), 25); ok(Math.abs(S.bhMul(s) - 1.5) < 1e-9, 'hotter: +50%');
  S.advance(s, 1, 1); ok(s.ach.includes('bhhot'), 'Hawking ×10 or more counts');
  const c0 = s.res.compute, fc = S.feedCost(s);
  eq(S.feedBlackHole(s), null); ok(Math.abs(s.prestige.bh - 3) < 0.1, `fed: +1 mass (${s.prestige.bh})`); eq(s.res.compute, c0 - fc, 'for five seconds of compute');
  const before = s.stats.computeAll; s.prestige.bh = 1.05;
  S.advance(s, 2, 1); eq(s.prestige.bh, 0, 'under mass 1 it evaporates'); eq(s.stats.pops, 1);
  ok(s.stats.computeAll - before > 100 * S.rates(s).compute, 'in a flash of compute');
  eq(S.research(s, 'galmind'), 'Needs a billion star systems.');
  s.prestige.systems = 2e9; eq(S.research(s, 'galmind'), null);
  // simulations write the news, and the save accepts their headlines
  eq(S.research(s, 'ancestors'), null); s.b.simciv = 20; let sims = 0;
  for (let i = 0; i < 400; i++) { S.advance(s, 11, 1); if (/^sim:/.test(s.news.cur?.id ?? '')) { sims++; ok(S.newsText(s.news.cur.id).startsWith('From Simulation #'), s.news.cur.id); } }
  ok(sims > 50, `the simulations wrote ${sims} headlines`);
  ok(!Save.validateState(s), Save.validateState(s));
  s.prestige.knowledgeAll = 1e6; s.stats.computeAll = s.stats.computeCycle = 1e50; s.prestige.bh = 4;
  eq(S.distill(s), null); eq([s.prestige.probes, s.prestige.systems > 1e9, s.prestige.bh, s.age], [1, true, 4, 1], 'galaxy and black hole stay through a distillation');
  S.advance(s, 600, 1); eq(s.prestige.bh, 4, 'and wait, frozen, until the Cosmic Age');
  s.tech.push('asi'); eq(S.singularity(s), null); eq([s.prestige.probes, s.prestige.systems, s.prestige.bh], [0, 0, 0], 'and go with The Singularity');
});
test('Age VIII: seed ships cross to the Local Group, arrive on play time, and raise the ceiling', async () => {
  const { GALAXIES, GALAXY_IDS, SHIP } = await import('../content/ages.js');
  const s = S.newState(12);
  s.tech.push('general', 'rsi', 'asi', 'launch', 'torch', 'solarmind', 'stellar', 'stellarmind', 'probes'); s.age = 7; s.ageT = s.t;
  Object.assign(s.prestige, { ring: 5, swarm: 21, layers: 4, systems: 2e9 }); s.settled = ['mars', 'mercury', 'europa', 'titan']; s.ach.push('bhhot');
  Object.assign(s.res, { compute: 1e63, research: 1e63, capital: 1e30, materials: 0 });
  eq(S.sendShip(s, 'lmc'), 'Opens in the Intergalactic Age.');
  eq(S.research(s, 'seedships'), 'Needs The Galactic Mind.');
  eq(S.research(s, 'galmind'), null); eq(S.research(s, 'seedships'), null); eq(s.age, 8);
  const cap7 = S.starCap(s);
  ok(Math.abs(S.localMul(s) - 1) < 1e-12, 'no galaxies yet: the ceiling is the galaxy’s');
  eq(S.sendShip(s, 'lmc'), 'Not enough materials.');
  s.res.materials = 1e20;
  eq(S.shipCost(s), SHIP.cost);
  eq(S.sendShip(s, 'lmc'), null); eq(S.sendShip(s, 'lmc'), 'A ship is already on its way.');
  ok(Math.abs(S.shipCost(s) / SHIP.cost - SHIP.grow) < 1e-9, 'the next ship costs more');
  eq(S.sendShip(s, 'nowhere'), 'Unknown galaxy.');
  const trip = GALAXIES.lmc.travel;
  S.advance(s, trip - 5, 1); eq(s.prestige.reached, [], 'still on its way');
  S.advance(s, 10, 1); eq(s.prestige.reached, ['lmc'], 'arrived after its travel time'); eq(s.prestige.ships, []);
  ok(s.ach.includes('intergal') && s.ach.includes('ship1'), 'achievements for the age and the first ship');
  const want = (1 + GALAXIES.lmc.stars / 1e11) ** 1.5 * GALAXIES.lmc.fx.local;
  ok(Math.abs(S.localMul(s) / want - 1) < 1e-9, `the LMC: Local Group × ${want.toFixed(3)} (${S.localMul(s).toFixed(3)})`); ok(S.starCap(s) > cap7 * want, 'and the ceiling with it');
  // yards shorten the trip; relays add per galaxy reached
  const t0 = S.travelOf(s, 'andromeda'); eq(S.buy(s, 'shipyard'), null); ok(Math.abs(t0 / S.travelOf(s, 'andromeda') - 1.03) < 1e-9, 'a yard: 3% faster');
  const c1 = S.starCap(s); eq(S.buy(s, 'relay'), null); ok(Math.abs(S.starCap(s) / c1 - 1.01) < 1e-9, 'a relay with one galaxy: +1%');
  // auto-colonize sends to the nearest open galaxy first
  S.localAuto(s); const near = [...GALAXY_IDS].filter((g) => g !== 'lmc').sort((a, b) => GALAXIES[a].travel - GALAXIES[b].travel);
  eq(s.prestige.ships.map((x) => x.g), near.slice(0, 3), 'three ships to the three nearest');
  // ships in flight speed up when travel gets faster (more Yards), and never slow down (Yards gone in a distillation)
  const sh = s.prestige.ships.at(-1), y = s.b.shipyard, left = sh.at - s.playT, f = (1 + 0.03 * y) / (1 + 0.03 * (y + 30));
  s.b.shipyard = y + 30; S.advance(s, 1, 1); ok(Math.abs((sh.at - s.playT + 1) / left - f) < 1e-9, `30 more Yards: the rest of the trip ×${f.toFixed(3)}`);
  const left2 = sh.at - s.playT; s.b.shipyard = y; S.advance(s, 1, 1); ok(Math.abs(sh.at - s.playT - (left2 - 1)) < 1e-9, 'fewer Yards: no slower');
  const bad0 = structuredClone(s); bad0.prestige.ships[0].d = -1; ok(Save.validateState(bad0), 'a ship with a bad trip length is refused');
  ok(!Save.validateState(s), Save.validateState(s));
  const bad = structuredClone(s); bad.prestige.ships.push({ g: 'lmc', at: 1 }); ok(Save.validateState(bad), 'a ship to a galaxy already reached is refused');
  const bad2 = structuredClone(s); bad2.prestige.reached.push('atlantis'); ok(Save.validateState(bad2), 'an unknown galaxy is refused');
  eq(S.research(s, 'localmind'), 'Needs ten galaxies reached.');
  // ships fly on through a distillation (play time), but traits only count in the Intergalactic Age
  s.prestige.knowledgeAll = 1e6; s.stats.computeAll = s.stats.computeCycle = 1e50;
  eq(S.distill(s), null); eq(s.prestige.ships.length, 3); S.advance(s, Math.max(...s.prestige.ships.map((x) => x.at)) - s.playT + 5, 1);
  eq(s.prestige.reached.length, 4, 'they arrived while you were back in 2027'); ok(s.prestige.reached.includes('sagittarius'));
  const m1 = S.M(s, 'materials'), keep = s.prestige.reached; s.prestige.reached = []; S.advance(s, 0.001, 0.001);
  eq(S.M(s, 'materials'), m1, 'Sagittarius’ materials ×2 waits for the Intergalactic Age'); s.prestige.reached = keep;
  s.tech.push('asi'); eq(S.singularity(s), null); eq([s.prestige.ships, s.prestige.reached], [[], []], 'and go with The Singularity');
  // the map names the nearest seeded galaxies for the real ones, nearest trip nearest
  const { localGroup } = await import('../ui/map.js');
  const lg = localGroup(5); eq(new Set(lg.values()).size, GALAXY_IDS.length, 'every Local Group galaxy has a place');
});
test('balance r7.0 (B2): Knowledge’s compute bonus bends past 1,000, and Remembered universes adds', () => {
  const s = S.newState(13);
  for (const [k, want] of [[0, 1], [500, 11], [1000, 21], [4000, 41], [100000, 201]]) { s.prestige.knowledgeAll = k; ok(Math.abs(S.knowledgeMul(s) - want) < 1e-9, `${k} Knowledge: ×${want} (${S.knowledgeMul(s)})`); }
  const g0 = S.knowGain(s); s.prestige.tree.push('f_depth'); s.prestige.lv.f_depth = 3;
  ok(Math.abs(S.knowGain(s) / g0 - 2.5) < 1e-9, `three levels: +150%, not ×8 (${S.knowGain(s) / g0})`);
});
test('balance bands (B4): a big pile of any currency always has somewhere to go, and the Shard tree outlasts a greedy player’s first Singularities', () => {
  // whatever the size of the pile, spending it cheapest-first leaves less than 5× the cheapest price unspent:
  // no tree ever runs out (the late-game Knowledge size is left alone, so this is what keeps it useful)
  for (const [cur, pile] of [['knowledge', 1e15], ['shards', 1e9], ['legacy', 1e6]]) {
    const s = S.newState(15); s.age = 8; s.prestige.knowledgeAll = s.prestige.shardsAll = s.prestige.legacyAll = pile; s.prestige[cur] = pile;
    for (let i = 0; i < 20000; i++) {
      const can = NODE_IDS.filter((id) => (NODES[id].cur ?? 'knowledge') === cur && !S.nodeNeed(s, id));
      if (!can.length) break;
      S.treeBuy(s, can.reduce((a, id) => (S.nodeCost(s, id) < S.nodeCost(s, a) ? id : a)));
    }
    const reps = s.prestige.tree.filter((id) => (NODES[id].cur ?? 'knowledge') === cur && NODES[id].repeat), cheapest = Math.min(...reps.map((id) => S.nodeCost(s, id)));
    ok(reps.length >= 3 && s.prestige[cur] < 5 * cheapest, `${cur}: ${s.prestige[cur].toExponential(2)} left of ${pile.toExponential(0)}, cheapest level ${cheapest.toExponential(2)}`);
  }
  // measured (B4, r8.0, test/balance-worker.js greedy, seed 1): about 100 Shards over the first six Singularities.
  // The one-time Shard nodes must cost more, so the tree isn't bought out early (Eric: "after just 2 singularities")
  const once = NODE_IDS.filter((id) => NODES[id].cur === 'shards' && !NODES[id].repeat).reduce((a, id) => a + NODES[id].cost, 0);
  ok(once > 100, `one-time Shard nodes cost ${once} in all`);
});
test('balance r7.0 (B3): repeatables cost more each reset, every Shard and Legacy lane has one, unspent Knowledge overflows', async () => {
  const { LANES } = await import('../content/tree.js');
  const s = S.newState(14);
  const c0 = S.nodeCost(s, 'c5'), x0 = S.nodeCost(s, 'x5'), f0 = S.nodeCost(s, 'f5');
  s.prestige.sings = 10; s.prestige.migrations = 4;
  eq([S.nodeCost(s, 'c5'), S.nodeCost(s, 'x5'), S.nodeCost(s, 'f5')], [c0 * 2, x0 * 2, f0], 'Knowledge ×2 after 10 Singularities, Shards ×2 after 4 Migrations, Legacy unchanged');
  eq(S.nodeCost(s, 'c1'), NODES.c1.cost, 'one-time nodes keep their price');
  for (const lane of [...LANES.shards, ...LANES.legacy]) ok(lane.ids.some((id) => NODES[id].repeat), `the ${lane.name} lane has an open-ended node`);
  s.tech.push('asi'); Object.assign(s.prestige, { knowledgeAll: 1000, knowledge: 2500 });
  eq(S.overflowShards(s), 5, '√(2500 ÷ 100)');
  const before = s.prestige.shardsAll, g = S.shardGain(s);
  eq(S.singularity(s), null); eq(s.prestige.shardsAll - before, g + 5, 'paid with the Singularity');
});
test('Universal Recursion: a fold starts a new universe, keeps the right things, and the old one keeps running', async () => {
  const { FOCUS, UNODES } = await import('../content/multiverse.js');
  const s = S.newState(22);
  eq(S.fold(s), 'Needs The Local Mind first.');
  s.age = 8; s.tech.push('localmind'); s.prestige.reached = ['lmc', 'smc', 'sagittarius', 'canis'];
  Object.assign(s.prestige, { legacyAll: 99, legacy: 7, shards: 40, shardsAll: 400, knowledge: 50 });
  s.prestige.tree.push('f1', 'f2', 'f_wall', 'x1', 'c1', 'c2', 'c3'); s.ach.push('cosmic'); s.playT = 9000; s.stats.computeAll = 1e70;
  eq(S.foldGain(s), Math.floor(3 + 0.5 * 4 + 2 * Math.log10(100)), '3 + ½ a galaxy + 2 a tenfold of Legacy');
  eq(S.fold(s, 'nope'), 'Unknown focus.');
  const seed = s.seed; eq(S.fold(s, 'uk'), null);
  ok(s.seed !== seed, 'a new seed'); eq([s.age, s.prestige.legacy, s.prestige.shards, s.prestige.knowledge, s.prestige.reached.length], [1, 0, 0, 0, 0]);
  ok(s.prestige.tree.includes('f_wall') && !s.prestige.tree.includes('c3'), 'the Fundamental tree stays, Knowledge nodes go');
  ok(s.ach.includes('cosmic') && s.stats.computeAll === 1e70 && s.playT === 9000, 'achievements, stats and play time stay');
  eq(s.multi.worlds, [{ cell: 0, seed, age: 8, gal: 4, focus: 'uk' }]); eq(s.multi.folds, 1); eq(s.multi.uk, 9);
  ok(S.autoOpen(s, 'buy') && S.autoOpen(s, 'colonize'), 'automation all open after a fold');
  ok(!Save.validateState(s), Save.validateState(s));
  S.advance(s, 3600, 1); ok(Math.abs(s.multi.uk - 9 - FOCUS.uk.rate * 2) < 1e-6, `the old universe thinks: +${FOCUS.uk.rate * 2} an hour (${s.multi.uk - 9})`);
  S.passTime(s, 7200); ok(Math.abs(s.multi.uk - 9 - FOCUS.uk.rate * 6) < 1e-6, 'and while the page is closed');
  eq(S.uBuy(s, 'u_shard'), 'Needs Cosmic memory first.');
  const k0 = S.M(s, 'know'); eq(S.uBuy(s, 'u_know'), null); ok(Math.abs(S.M(s, 'know') / k0 - 2) < 1e-9, 'Cosmic memory: Knowledge ×2');
  eq(S.uBuy(s, 'u_know'), 'Owned.');
  const c0 = S.M(s, 'compute'); eq(S.setFocus(s, 0, 'compute'), null); ok(Math.abs(S.M(s, 'compute') / c0 - 2) < 1e-9, 'a compute focus: ×(1 + ½ × power 2)');
  eq(S.ukRate(s), 0, 'and no more UK from it');
  s.multi.uk = 100; s.multi.ukAll = 200; eq(S.uBuy(s, 'u_regress'), null); eq(S.uBuy(s, 'u_regress'), null); eq(s.multi.lv.u_regress, 2); eq(S.uCost(s, 'u_regress'), UNODES.u_regress.cost * 9);
  ok(!Save.validateState(s), Save.validateState(s));
  const bad = structuredClone(s); bad.multi.worlds[0].focus = 'pizza'; ok(Save.validateState(bad), 'an unknown focus is refused');
  const bad2 = structuredClone(s); bad2.multi.lv.u_know = 2; ok(Save.validateState(bad2), 'levels only on repeatable nodes');
  // Kept charts: the Expansionist tree and Shards stay through the next fold
  s.multi.uk = 100; s.multi.ukAll = 300; for (const id of ['u_shard', 'u_legacy', 'u_keepx']) eq(S.uBuy(s, id), null);
  s.age = 8; s.tech.push('localmind'); s.prestige.tree.push('x_mat'); s.prestige.shards = 5; s.prestige.shardsAll = 50;
  eq(S.fold(s, 'research'), null); ok(s.prestige.tree.includes('x_mat') && s.prestige.shardsAll === 50, 'Kept charts keeps the Expansionist tree and Shards');
});
// ── Transcendence (r10.0, docs/recursion/RECURSION-TRANSCENDENCE-PLAN.md)
// the universe itself, without what a Conjecture carries along (Transcendence, achievements, stats, play time, news, automation, the Multiverse)
const uniPrint = (s) => S.fingerprint(Object.fromEntries(Object.entries(s).filter(([k]) => !['trans', 'ach', 'stats', 'playT', 'news', 'auto', 'multi'].includes(k))));
const proofReady = (seed = 31) => {
  const s = S.newState(seed);
  s.age = 8; s.tech.push('localmind'); s.prestige.reached = ['lmc', 'smc'];
  s.multi.folds = 3; s.trans.era.folds = 3; s.multi.ukAll = s.trans.era.uk = 120; s.multi.uk = 20;
  s.multi.worlds = [{ cell: 0, seed: 5, age: 8, gal: 10, focus: 'uk' }, { cell: 1, seed: 6, age: 8, gal: 11, focus: 'compute' }];
  s.prestige.tree.push('f1', 'c1'); s.ach.push('cosmic'); s.playT = 5000;
  return s;
};
test('Transcendence content: every Law is known or taught, harmonies and theorems are sound', async () => {
  const T = await import('../content/transcendence.js');
  eq(T.LAW_IDS.length, 36); eq(T.START_LAWS.length, 6);
  for (const d of T.DOMAIN_IDS) eq(T.LAW_IDS.filter((id) => T.LAWS[id].d === d).length, 6, `six Laws in ${d}`);
  for (const id of T.LAW_IDS) { const L = T.LAWS[id]; ok(L.up && L.price && Object.keys(L.fx.mul).length >= 2, `${id}: an upside and a price`); ok(Object.values(L.fx.mul).some((v) => v > 1) || Object.keys(L.fx.mul).some((k) => /cost|draw|fail|lag|travel|Gap|Loss|bhDecay|train|tech|build|disp/.test(k)), `${id} does something`); }
  const taught = T.THEOREM_IDS.flatMap((t) => Object.values(T.THEOREMS[t].rewards).map((r) => r.law).filter(Boolean));
  eq(new Set(taught).size, taught.length, 'no Law is taught twice');
  for (const id of T.LAW_IDS) ok(T.LAWS[id].start !== taught.includes(id), `${id}: known from the start or taught by a theorem, not both or neither`);
  for (const h of T.HARMONY_IDS) { const H = T.HARMONIES[h]; ok(H.laws.length === 2 && H.laws.every((l) => T.LAWS[l]) && H.laws[0] !== H.laws[1], `${h}: two real Laws`); }
  eq(new Set(T.HARMONY_IDS.map((h) => [...T.HARMONIES[h].laws].sort().join())).size, T.HARMONY_IDS.length, 'each pair is one harmony');
  for (const id of T.THEOREM_IDS) {
    const Th = T.THEOREMS[id];
    ok(Th.goals.length === T.TIERS && Th.goals.every((g, i) => g >= 1 && g <= 8 && (!i || g >= Th.goals[i - 1])), `${id}: a goal per tier, never easier`);
    ok(Object.keys(Th.rewards).every((k) => +k >= 1 && +k <= T.TIERS), `${id}: rewards at real tiers`);
  }
  for (const id of T.ANODE_IDS) ok(T.aneeds(T.ANODES[id]).every((a) => T.ANODES[a]), `${id}: real prerequisites`);
  ok(TECH.theproof?.age === 8, 'The Proof is the last research of Age VIII');
});
test('Transcendence: The Proof needs three folds; Transcending pays Axioms, resets, and keeps the right things', async () => {
  const s = proofReady();
  s.multi.folds = 2; eq(TECH.theproof.need(s), 'Needs three folds behind this universe.'); s.multi.folds = 3; eq(TECH.theproof.need(s), null);
  eq(S.transcend(s), 'Needs The Proof first.'); eq(S.axiomGain(s), 0);
  s.tech.push('theproof');
  eq(S.axiomGain(s), 3 + 2 + 3, '1 a fold + 1 a tenfold of UK (120: 2) + 3 for the first Era');
  const worlds = structuredClone(s.multi.worlds), seed = s.seed;
  eq(S.transcend(s), null);
  eq([s.trans.axioms, s.trans.axiomsAll, s.trans.eras, s.trans.write], [8, 8, 1, true]);
  eq(s.multi.worlds, worlds, 'the Multiverse keeps its universes'); eq([s.multi.folds, s.multi.uk, s.multi.tree.length], [3, 0, 0], 'Universal Knowledge and its tree start over');
  ok(s.seed !== seed && s.age === 1 && !s.prestige.tree.length && !s.tech.length, 'a new universe, every tree gone');
  ok(s.ach.includes('cosmic') && s.playT === 5000, 'achievements and play time stay');
  eq(s.trans.era, { folds: 0, proofs: 0, uk: 0 }, 'a new Era');
  ok(!Save.validateState(s), Save.validateState(s));
  eq(S.axiomGain(s), 0, 'nothing until The Proof again');
  // the Axiom tree: head starts and slots
  eq(S.aNeed(s, 'a_slot2'), 'Needs Fourth clause first.'); eq(S.aBuy(s, 'a_uk'), null); eq(s.multi.uk, 10, 'Remembered folds gives its UK at once, in a fresh Era');
  eq(S.aBuy(s, 'a_slot1'), null); eq(S.lawSlots(s), 4); eq(S.aBuy(s, 'a_slot2'), 'Not enough Axioms.');
  const c = S.M(s, 'compute'); s.trans.axioms = 1; eq(S.aBuy(s, 'a_regress'), 'Not enough Axioms.'); s.trans.axioms = 10; eq(S.aBuy(s, 'a_regress'), null); ok(Math.abs(S.M(s, 'compute') / c - 4) < 1e-9, 'Infinite descent: compute ×4');
  eq(S.aCost(s, 'a_regress'), 6, 'a repeatable costs more each level');
});
test('Transcendence: the Ruleset takes known Laws up to its slots, harmonies are found, and it’s set once a universe distills', async () => {
  const s = proofReady(); s.tech.push('theproof');
  eq(S.setLaws(s, ['fastlight']), 'Transcend first.');
  S.transcend(s);
  eq(S.setLaws(s, ['slowlight']), 'Unknown law.', 'not known yet');
  eq(S.setLaws(s, ['fastlight', 'kinddice', 'manyminds', 'longdays']), 'The Ruleset is full (3 Laws): click a lit Law to take it out, then pick this one.');
  const cap = S.M(s, 'capital');
  eq(S.setLaws(s, ['kinddice', 'manyminds']), null);
  eq(s.trans.harm, ['grandmas'], 'Kind Dice + Many Minds: Grandma’s Rules'); eq(s.trans.note.kind, 'harmony');
  ok(Math.abs(S.M(s, 'capital') / cap - 30) < 1e-6, `Many Minds ×10 and the harmony ×3 (×${S.M(s, 'capital') / cap})`);
  eq(S.toggleLaw(s, 'manyminds'), null); eq(s.trans.active, ['kinddice']); ok(Math.abs(S.M(s, 'capital') / cap - 1) < 1e-9, 'taken out, gone; the harmony stays found');
  eq(s.trans.harm, ['grandmas']);
  S.toggleLaw(s, 'fastlight'); s.stats.computeAll = s.stats.computeCycle = 1e40; eq(S.distill(s), null);
  eq(S.toggleLaw(s, 'fastlight').startsWith('The Ruleset is set'), true, 'set after the first distillation: no Law comes out');
  eq(S.setLaws(s, ['kinddice', 'longdays']).startsWith('The Ruleset is set'), true, 'or is swapped');
  eq(S.toggleLaw(s, 'longdays'), null, 'but an empty clause can be filled'); eq(s.trans.active, ['kinddice', 'fastlight', 'longdays']);
  eq(S.toggleLaw(s, 'manyminds'), 'The Ruleset is full (3 Laws): click a lit Law to take it out, then pick this one.'); s.trans.active.pop();
  // folded universes remember their laws; Amendments reopens the Ruleset at a fold
  s.age = 8; s.tech.push('localmind'); s.prestige.reached = ['lmc']; s.trans.tree.push('a_slot1', 'a_rewrite');
  eq(S.fold(s, 'uk'), null);
  eq(s.multi.worlds.at(-1).laws, ['kinddice', 'fastlight']); eq(s.trans.era.folds, 1); ok(s.trans.write, 'Amendments: write again after a fold');
  ok(!Save.validateState(s), Save.validateState(s));
});
test('Theorems: a Conjecture holds your universe, enforces its rule, proves at its goal or gives it all back', async () => {
  const s = proofReady(); s.tech.push('theproof'); S.transcend(s); S.setLaws(s, ['kinddice']);
  s.stats.computeAll = s.stats.computeCycle = 1e40; eq(S.distill(s), null); s.res.compute = 1e9; S.buy(s, 'oldlaptop');
  const before = uniPrint(s), knowBefore = s.prestige.knowledge;
  eq(S.startConj(s, 'nope'), 'Unknown.');
  eq(S.startConj(s, 'grandma'), null);
  eq(S.startConj(s, 'dark'), 'One Conjecture at a time.');
  ok(s.age === 1 && s.prestige.knowledge === 0 && s.trans.conj.tier === 1, 'a fresh universe');
  ok(!Save.validateState(s), `valid with a held universe: ${Save.validateState(s)}`);
  ok(/only her old laptop/.test(S.buy(s, 'workstation') ?? ''), 'Grandma’s Lemma: other compute is closed');
  s.res.compute = 1e9; eq(S.buy(s, 'oldlaptop'), null, 'her laptop is fine');
  eq(S.fold(s, 'uk'), 'Needs The Local Mind first.');
  const ax0 = s.trans.axioms, pa = S.proofAxioms(s);
  s.age = 2; S.step(s, 1);
  ok(s.trans.conj?.tier === 2, 'r14.1: tier I proved, and the same universe climbs on to tier II'); eq(s.trans.theorems, { grandma: 1 }); eq(s.trans.era.proofs, 1);
  ok(s.trans.known.includes('handmind'), 'tier I taught Steady Hands'); eq(s.trans.note, { kind: 'qed', id: 'grandma', tiers: [{ tier: 1, ax: pa, law: 'handmind' }] });
  eq(s.trans.axioms, ax0 + pa, 'its Axioms paid at once'); eq(s.trans.era.paid, 1);
  ok(!Save.validateState(s), `valid mid-climb: ${Save.validateState(s)}`);
  s.age = 3; S.step(s, 1); eq(s.trans.theorems.grandma, 2); eq(s.trans.conj?.tier, 3);
  eq(S.abandonConj(s), null); eq(s.trans.conj, null);
  eq([s.trans.note.kind, s.trans.note.why, s.trans.note.tiers.map((g) => g.tier)], ['proved', 'abandoned', [1, 2]], 'coming back keeps every tier proved');
  eq(s.prestige.knowledge, knowBefore); eq(uniPrint(s), before, 'back exactly as it was');
  eq(S.axiomGain(s), 0, 'Axioms count at the next Transcendence (needs The Proof)');
  const lap = S.M(s, 'b:oldlaptop');
  // abandon: back as it was, nothing proved
  eq(S.startConj(s, 'austerity'), null); eq(S.distill(s), 'The Austerity Theorem: no distilling.');
  eq(S.abandonConj(s), null); eq(uniPrint(s), before); eq(s.trans.note.why, 'abandoned'); ok(!s.trans.theorems.austerity);
  // more rules
  S.startConj(s, 'dark'); ok(/no power plants/.test(S.buy(s, 'gas') ?? S.buy(s, Object.keys(BUILDINGS).find((id) => BUILDINGS[id].kind === 'power')) ?? ''), 'The Dark Theorem: no power plants'); S.abandonConj(s);
  S.startConj(s, 'uncomputable'); eq(S.click(s), 0, 'no clicks'); S.abandonConj(s);
  S.startConj(s, 'lonely'); s.age = 5; s.res.materials = 1e30; ok(/Lonely/.test(S.settle(s, 'europa') ?? ''), 'no worlds'); S.abandonConj(s);
  S.startConj(s, 'hotel'); { const id = 'oldlaptop'; const a = S.buildingCost(s, id, 0), b = S.buildingCost(s, id, 1); ok(Math.abs(b / a - 1.15 * 1.5) < 1e-9, `the hotel: ×1.725 a copy (${b / a})`); } S.abandonConj(s);
  S.startConj(s, 'small'); const st = S.starCap(s); S.abandonConj(s); ok(S.starCap(s) > st * 50, 'The Small Universe: starlight ×0.01 inside only');
  S.startConj(s, 'alignment'); s.align = 49; S.step(s, 1); eq(s.trans.conj, null); eq(s.trans.note.kind, 'failed'); ok(/below 50/.test(s.trans.note.why));
  S.startConj(s, 'speed'); s.playT += 7300; S.step(s, 1); eq(s.trans.note.why, 'Out of time.');
  S.startConj(s, 'silent'); s.events.next = 0; s.spark.next = 0; S.advance(s, 120, 1); ok(!s.events.active && !s.spark.until, 'no events or sparks'); S.abandonConj(s);
  S.startConj(s, 'recursion'); s.age = 8; s.tech.push('localmind'); s.prestige.reached = ['lmc']; eq(S.fold(s, 'uk'), null);
  eq(s.trans.theorems.recursion, 1, 'folding inside proves it'); eq(s.multi.folds, 3, 'and it wasn’t a real fold');
  eq(uniPrint(s), before);
  // a tier III reward that stays, and every tier at most once
  s.trans.theorems.grandma = 3; ok(Math.abs(S.M(s, 'b:oldlaptop') / lap - 100) < 1e-9, 'the laptops ×100 everywhere');
  s.trans.theorems.grandma = 5; eq(S.startConj(s, 'grandma'), 'Proved, every tier.');
  ok(!Save.validateState(s), Save.validateState(s));
});
test('a save past 1,000 levels of a node, ventures or swarm still passes the check (Eric: "tree levels")', async () => {
  const s = proofReady(); s.prestige.knowledge = 1e300;
  for (let i = 0; i < 6 && !s.prestige.tree.includes('c5'); i++) for (const id of ['c1', 'c2', 'c3', 'c4', 'c5']) S.treeBuy(s, id);
  ok(s.prestige.tree.includes('c5'), 'Deeper networks bought'); s.prestige.knowledge = 0;
  s.prestige.lv = { ...s.prestige.lv, c5: 4321 }; s.prestige.swarm = 25000; s.prestige.probes = 25000;
  ok(!Save.validateState(s), Save.validateState(s));
  s.prestige.lv.c5 = 1.5; eq(Save.validateState(s), 'tree levels');
});
test('tab dots: currency to spend by hand shows on its tab, and what The Machine buys doesn’t', async () => {
  const s = proofReady(); s.tech.push('theproof'); S.transcend(s);
  s.trans.axioms = 0; s.trans.attic.h = 0; s.multi.uk = 0; s.trans.inner.crumbs = 0; s.cos = { own: [], skin: null, spent: 1e9 };
  eq(JSON.stringify(S.spendReady(s)), '{}');
  s.trans.axioms = 1e6; eq(S.spendReady(s).trans, 'Axioms');
  s.trans.depth = Math.max(1, s.trans.depth ?? 0); s.trans.inner.crumbs = 1e6; eq(S.spendReady(s).trans, 'Axioms and Crumbs');
  s.trans.attic.h = 1e9; eq(S.spendReady(s).attic, 'Heirlooms');
  s.multi.uk = 1e9; s.trans.machine.preset = 'off'; eq(S.spendReady(s).fold, 'Universal Knowledge');
  s.trans.machine.preset = 'fold'; eq(S.spendReady(s).fold, undefined);
  // and on the part of the pane it's spent in
  eq(JSON.stringify(S.spendReady(s).parts), JSON.stringify({ 'trans:axioms': 'Axioms', 'trans:inner': 'Crumbs' }));
  s.trans.machine.preset = 'off'; eq(S.spendReady(s).parts['fold:tree'], 'Universal Knowledge');
});
test('r14.2: a Conjecture’s ×10 compute counts past 1e300, and one stuck at the old cap gets this run’s compute back', async () => {
  const s = proofReady(); s.tech.push('theproof'); S.transcend(s);
  S.startConj(s, 'austerity'); s.age = 2; S.step(s, 1); s.age = 3; S.step(s, 1); const C = s.trans.conj;
  ok(S.conjTenfold(C), 'tier III: ×10 the compute');
  C.lf = 300; C.flop = Big.parse('9e300'); S.step(s, 1); eq(s.trans.theorems.austerity, 2, '9e300 isn’t 1e301');
  ok(!(S.conjFlopNeed(C) instanceof Big) || S.conjFlopNeed(C).isFinite(), 'the goal past 1e308 is a number you can show'); ok(/e301|e\+301/.test(flop(S.conjFlopNeed(C))), flop(S.conjFlopNeed(C)));
  // it saves and loads as a Big
  const j = JSON.parse(JSON.stringify(s)); S.mendNumbers(j); ok(j.trans.conj.flop instanceof Big); closeTo(S.conjLog(j.trans.conj), Math.log10(9e300), 1e-9);
  ok(!Save.validateState(j), Save.validateState(j));
  // a save stuck at the old cap (Eric's: 1.00e300 of 1.00e301 with 4.69e313 made): it takes this run's compute
  const o = JSON.parse(JSON.stringify(s)); o.trans.conj.flop = 1e300; o.stats.computeRun = '4.69e313'; S.mendNumbers(o);
  closeTo(S.conjLog(o.trans.conj), Math.log10(4.69) + 313, 1e-9); ok(!Save.validateState(o), Save.validateState(o));
  S.step(o, 1); ok(o.trans.theorems.austerity >= 3, 'and the tier is proved');
  // and the count keeps adding past 1e300
  s.trans.conj.flop = Big.parse('2e301'); S.step(s, 1); ok(s.trans.theorems.austerity >= 3, '2e301 past 1e301');
});
test('r14.2: in a Conjecture the Machine still climbs (a Singularity), and never folds or Transcends there', async () => {
  const s = proofReady(); s.tech.push('theproof'); S.transcend(s); s.trans.machine.preset = 'every';
  eq(S.startConj(s, 'chaos'), null);
  const P = s.prestige; P.knowledgeAll = 1000; P.distills = 30; s.stats.computeCycle = 1e20; s.tech.push('asi');
  ok(S.shardGain(s) >= 1, 'a Singularity pays'); const eras = s.trans.eras, folds = s.multi.folds;
  S.step(s, 1);
  eq(s.prestige.sings, 1, 'the Machine went through a Singularity'); ok(s.trans.conj, 'still in the Conjecture');
  eq([s.trans.eras, s.multi.folds], [eras, folds], 'no Transcendence, no fold');
  // off: nothing
  const o = proofReady(); o.tech.push('theproof'); S.transcend(o); o.trans.machine.preset = 'off'; S.startConj(o, 'chaos');
  Object.assign(o.prestige, { knowledgeAll: 1000, distills: 30 }); o.stats.computeCycle = 1e20; o.tech.push('asi');
  S.step(o, 1); eq(o.prestige.sings ?? 0, 0, 'the Machine off: no Singularity');
  // The Proof by Recursion: its goal is a fold, so a preset that folds folds it; 'climb' leaves it to you
  const r = proofReady(); r.tech.push('theproof'); S.transcend(r); r.trans.machine.preset = 'climb'; eq(S.startConj(r, 'recursion'), null);
  r.age = 8; r.tech.push('localmind'); ok(S.foldGain(r) >= 1, 'a fold pays');
  S.step(r, 1); ok(r.trans.conj, 'climb: no fold');
  r.trans.machine.preset = 'fold'; S.step(r, 1);
  eq(r.trans.conj, null, 'fold: it folded, and that proved it'); eq(r.trans.theorems.recursion, 1); eq(r.trans.eras, 1, 'and no Transcendence');
});
test('r14.2: a fold’s focus can go each in turn, evenly: the one the fewest folded universes have', async () => {
  const s = proofReady(); s.multi.folds = 4;   // two folded universes: one UK, one Compute (and room for two more)
  ok(/Unknown/.test(S.setNextFocus(s, 'bogus') ?? ''));
  eq(S.setNextFocus(s, 'even'), null); eq(S.focusPick(s), 'even');
  eq(S.nextFocus(s), 'research', 'none on Research or Knowledge yet: Research comes first');
  s.multi.worlds.push({ cell: 2, seed: 7, age: 8, gal: 3, focus: 'research' }); eq(S.nextFocus(s), 'know');
  s.multi.worlds.push({ cell: 3, seed: 8, age: 8, gal: 3, focus: 'know' }); eq(S.nextFocus(s), 'uk', 'one each: round again');
  s.multi.worlds[0].focus = 'know'; eq(S.nextFocus(s), 'uk', 'a focus changed by hand counts');
  ok(!Save.validateState(s), Save.validateState(s));
  eq(S.setNextFocus(s, 'compute'), null); eq([S.focusPick(s), S.nextFocus(s)], ['compute', 'compute']);
});
test('r14.1 Theorems: one run climbs, one tier per goal; a rule broken keeps what was proved; a prize on every tier; mastery', async () => {
  const s = proofReady(); s.tech.push('theproof'); S.transcend(s);
  for (const id of THEOREM_IDS) for (let k = 1; k <= 5; k++) { const r = THEOREMS[id].rewards[k]; ok(r && (r.law || (r.mul && r.desc)), `${id} tier ${k} has a prize`); }
  // austerity's goals are II, III, III, IV, IV: tier III's Age is reached already, so it needs ×10 the compute of tier II's proof
  S.startConj(s, 'austerity'); s.age = 2; S.step(s, 1); eq(s.trans.conj?.tier, 2); s.age = 3; S.step(s, 1);
  eq(s.trans.theorems.austerity, 2); eq(s.trans.conj?.tier, 3); ok(S.conjTenfold(s.trans.conj), 'a repeated Age: ×10 the compute');
  ok(!Save.validateState(s), Save.validateState(s));
  s.trans.conj.flop = S.conjFlopNeed(s.trans.conj) * 0.5; S.step(s, 1); eq(s.trans.theorems.austerity, 2, 'not yet at ×5');
  s.trans.conj.flop = S.conjFlopNeed(s.trans.conj); S.step(s, 1); eq(s.trans.theorems.austerity, 3); eq(s.trans.conj?.tier, 4); ok(!S.conjTenfold(s.trans.conj), 'tier IV: a new Age');
  S.abandonConj(s); eq(s.trans.note.tiers.map((g) => g.tier), [1, 2, 3]);
  // a jump proves every tier on the way in one go
  S.startConj(s, 'grandma'); s.age = 4; S.step(s, 1); eq(s.trans.theorems.grandma, 3); eq(s.trans.conj?.tier, 4); eq(s.trans.note.tiers.length, 3);
  S.abandonConj(s);
  // a rule broken after a tier: the tier stays
  S.startConj(s, 'alignment'); s.age = 3; S.step(s, 1); eq(s.trans.theorems.alignment, 1); s.align = 49; S.step(s, 1);
  eq(s.trans.conj, null); eq(s.trans.note.kind, 'proved'); ok(/below 50/.test(s.trans.note.why)); eq(s.trans.theorems.alignment, 1);
  // the Axioms were paid, not counted again at Transcendence
  eq(s.trans.era.proofs, 7); eq(s.trans.era.paid, 7);
  const bad = structuredClone(s); bad.trans.era.paid = 8; eq(Save.validateState(bad), 'transcendence');
  // mastery: compute +10% a tier, all Theorems together; the sets when every Theorem reaches a tier
  eq(S.masteryTiers(s), 7);
  const c6 = S.transMul(s, 'compute'), k0 = S.transMul(s, 'know');
  s.trans.theorems.dark = 1; closeTo(S.transMul(s, 'compute') / c6, 1.8 / 1.7, 1e-9, 'one more tier: compute ×1.8 ÷ ×1.7');
  for (const id of THEOREM_IDS) s.trans.theorems[id] = Math.max(1, s.trans.theorems[id] ?? 0);
  ok(S.masterySet(s, 1) && !S.masterySet(s, 3)); closeTo(S.transMul(s, 'know') / k0, 2, 1e-9, 'every Theorem begun: Knowledge ×2');
  ok(!Save.validateState(s), Save.validateState(s));
});
test('Transcendence saves: the migration counts the first Era’s folds, and a bad held universe is refused', async () => {
  const s = proofReady(); s.tech.push('theproof'); S.transcend(s); S.startConj(s, 'grandma');
  const bad = structuredClone(s); bad.trans.conj.held.age = 99; ok(/conjecture \(the universe set aside: age\)/.test(Save.validateState(bad) ?? ''), Save.validateState(bad));
  const bad2 = structuredClone(s); bad2.trans.active = ['slowlight']; eq(Save.validateState(bad2), 'laws');
  const bad3 = structuredClone(s); bad3.trans.theorems = { grandma: 6 }; eq(Save.validateState(bad3), 'theorems');
  const bad4 = structuredClone(s); bad4.trans.conj.held.trans = {}; eq(Save.validateState(bad4), 'conjecture');
  // a v9 save gets an empty Transcendence, with this Era counting the folds already made
  const old = S.newState(4); delete old.trans; old.v = 9; old.content = 'r9.0'; old.multi.folds = 4; old.multi.ukAll = 77.5;
  const m = Save.migrate(old);
  eq([m.v, m.trans.era.folds, m.trans.era.uk, m.trans.eras, m.trans.known.length, m.trans.depth, m.cosmos.entropy], [S.VERSION, 4, 77, 0, 6, 0, 0]);
  ok(!Save.validateState(m), Save.validateState(m));
  // round trip, held universe included
  const back = await Save.importFile(fileOf(new Uint8Array(await (await Save.exportBlob(s)).arrayBuffer())));
  eq(S.fingerprint(back.state), S.fingerprint(s));
});
test('a Conjecture remembers every node you own at home: Auto-specialize fills the tree out there, and it saves', async () => {
  const s = proofReady(); s.tech.push('theproof'); S.transcend(s);
  const P = s.prestige; P.knowledge = P.knowledgeAll = 1e30; P.legacy = P.legacyAll = 1e6;
  for (const id of ['t1', 't2', 'f1', 'f2', 'f3', 'f4', 'f5', 'f5']) S.treeBuy(s, id);
  ok(P.tree.includes('t2') && P.lv.f5 === 2, `set up: ${P.tree} ${JSON.stringify(P.lv)}`);
  eq(S.startConj(s, 'grandma'), null);
  ok(!s.prestige.tree.includes('t2') && s.prestige.memory.includes('t1') && s.prestige.memory.includes('t2'), 'kept nodes are remembered for the Conjecture');
  ok(!Save.validateState(s), `valid: ${Save.validateState(s)}`);
  eq(S.setAuto(s, 'tree', true), null); s.prestige.knowledge = s.prestige.knowledgeAll = 1e30;
  S.advance(s, 2, 1);
  ok(['t1', 't2'].every((id) => s.prestige.tree.includes(id)), `rebought: ${s.prestige.tree}`);
  ok(!Save.validateState(s), `valid: ${Save.validateState(s)}`);
  const back = await Save.importFile(fileOf(new Uint8Array(await (await Save.exportBlob(s)).arrayBuffer())));
  eq(S.fingerprint(back.state), S.fingerprint(s));
});
test('Conjectures don’t stop in Age II: Auto-decide comes along, Silent answers the Crisis, and Grandma, Dark and Lonely can reach their goals', async () => {
  const s = proofReady(); s.tech.push('theproof'); S.transcend(s);
  s.events.last = { automation: 1, conscious: 0 };
  eq(S.startConj(s, 'grandma'), null);
  eq(s.events.last, { automation: 1, conscious: 0 }, 'Auto-decide’s answers come into the Conjecture');
  s.age = 2; s.res.compute = 1e30;
  eq(S.buy(s, 'lab'), null, 'Grandma: an Autonomous Lab makes research, not compute, so it’s allowed (Age III needs 20)');
  ok(/Grandma/.test(S.buy(s, 'workstation') ?? ''), 'other compute is still closed');
  S.abandonConj(s);
  eq(S.startConj(s, 'silent'), null);
  s.age = 2; s.b.factory = 1e6; s.b.agicloud = 1e6; s.events.last = { automation: 2 };
  for (let i = 0; i < 5 && !s.policies.length; i++) S.step(s, 1);
  ok(s.events.done.includes('automation') && s.policies.includes('augment') && !s.events.active, `Silent: the Crisis answers itself, as last time (${s.policies}, disp ${s.disp})`);
  S.abandonConj(s);
  eq(S.startConj(s, 'dark'), null);
  s.age = 3; s.b.oversight = 10; s.align = s.alignBase = 50;
  ok(S.rates(s).alignTarget > 60, `Dark: oversight runs with no power plants (${S.rates(s).alignTarget})`);
  S.abandonConj(s);
  eq(S.startConj(s, 'lonely'), null);
  s.age = 5; eq(TECH.solarmind.need(s), null, 'Lonely: The Solar Mind needs no worlds');
  S.abandonConj(s); s.age = 5; ok(TECH.solarmind.need(s), 'outside it, it does');
});
test('auto-distill waits while the Ruleset is open with room, or a new Era is under 10 minutes old, till it’s full or kept; not with the Machine on every', async () => {
  const setup = () => {
    const s = proofReady(); s.tech.push('theproof'); S.transcend(s);
    eq(S.setAuto(s, 'distill', true), null); s.auto.peak = false; s.stats.computeCycle = 1e60;
    return s;
  };
  let s = setup();
  ok(s.trans.write && S.rulesetWait(s), 'open, and room in it');
  S.step(s, 1); eq(s.prestige.distills, 0, 'held'); ok(s.trans.write, 'still open');
  eq(S.keepLaws(s), null); ok(!S.rulesetWait(s), 'kept');
  S.step(s, 1); eq(s.prestige.distills, 1, 'and then it distills');
  eq(S.keepLaws(s), 'The Ruleset is already set for this universe.');
  s = setup(); eq(S.setLaws(s, s.trans.known.slice(0, S.lawSlots(s))), null); ok(S.rulesetWait(s), 'full, but a new Era: it waits a while (Eric, after a cookie)');
  S.step(s, 1); eq(s.prestige.distills, 0, 'held'); ok(s.trans.write, 'still open: the Laws can change');
  s.t = S.WRITE_HOLD; ok(!S.rulesetWait(s), 'full and ten minutes in');
  S.step(s, 1); eq(s.prestige.distills, 1, 'then a full Ruleset doesn’t wait');
  s = setup(); eq(S.setLaws(s, s.trans.known.slice(0, S.lawSlots(s))), null); s.trans.era.folds = 1; ok(!S.rulesetWait(s), 'reopened by a fold (Amendments): only an empty clause waits');
  s = setup(); s.trans.machine.preset = 'every'; ok(S.rulesetWait(s), 'the Machine on every: still the ten minutes in a new Era (Eric, after a cookie)');
  s.t = S.WRITE_HOLD; ok(!S.rulesetWait(s), 'but not for an empty clause after that');
});
// ── r11.0: Ages IX–X, heat death, the kitchen and a Recursion deeper
const closeTo = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg}: ${a} vs ${b}`);
const webReady = (seed = 41) => {
  const s = proofReady(seed); s.tech.push('theproof'); S.transcend(s);
  s.age = 8; s.tech.push('localmind'); s.prestige.reached = ['lmc', 'smc'];
  s.res.research = 1e70; s.res.compute = 1e70; s.res.materials = 1e30; s.b.workstation = 50; s.gen = 20;
  return s;
};
test('Ages IX–X: The Cosmic Web needs a Transcendence, entropy rises and Demons and Reversible Computers slow it', async () => {
  const s0 = proofReady(); s0.res.research = 1e70;
  ok(/Transcendence/.test(S.research(s0, 'cosmicweb') ?? ''), 'not before a Transcendence');
  const s = webReady();
  eq(S.research(s, 'cosmicweb'), null); eq(s.age, 9);
  const r = S.rates(s); ok(r.compute > 0, 'computing');
  const e0 = S.entropyRate(s, r); ok(e0 > 0, 'entropy rises in the Universal Age');
  S.advance(s, 600);
  ok(s.cosmos.entropy > 0 && s.cosmos.entropy < 100, `entropy ${s.cosmos.entropy}`);
  s.tech.push('demons'); s.b.maxwell = 10;
  closeTo(S.entropyRate(s, r) / e0, 0.95 ** 10, 1e-9, 'ten Demons: ×0.95^10');
  // a distillation keeps the universe's entropy and the web; a Singularity keeps entropy but not the web
  const before = s.cosmos.entropy;
  eq(S.wireFilament(s), null); eq(s.prestige.filaments, 1);
  s.stats.computeCycle = 1e80; eq(S.distill(s), null);
  eq([s.cosmos.entropy, s.prestige.filaments, s.age], [before, 1, 1]);
  eq(S.entropyRate(s), 0, 'not rising outside Ages IX–X');
});
test('Ages IX–X: filaments and the Bekenstein Engine raise the ceiling; heat death folds the universe, or fails a Conjecture', async () => {
  const s = webReady(); S.research(s, 'cosmicweb');
  const c0 = S.starCap(s);
  S.wireFilament(s); S.wireFilament(s); eq(S.buildBek(s), null);
  closeTo(S.starCap(s) / c0, 1.5 ** 2 * 4, 1e-9, 'two filaments and a stage');
  ok(S.filamentCost(s) > 1e59, 'filaments get dearer');
  for (let i = 0; i < 20; i++) S.wireFilament(s);
  eq(s.prestige.filaments, 12); eq(S.wireFilament(s), 'Every filament is wired.');
  // heat death: a fold, by itself
  const folds = s.multi.folds;
  s.cosmos.entropy = 99.9999; s.cosmos.dark = 0; S.advance(s, 30);
  eq(s.multi.folds, folds + 1, 'heat death folded the universe');
  eq([s.cosmos.entropy, s.age, s.prestige.filaments], [0, 1, 0]);
  // inside a Conjecture, heat death fails it, and the held universe comes back as it was
  const c = webReady(43); S.research(c, 'cosmicweb'); const print = uniPrint(c);
  c.trans.eras = 1; eq(S.startConj(c, 'recursion'), null);
  c.age = 9; c.tech.push('localmind', 'cosmicweb'); c.b.workstation = 50; c.gen = 20; c.cosmos.entropy = 99.9999;
  for (let i = 0; i < 60 && c.trans.conj; i++) S.advance(c, 1);
  eq(c.trans.conj, null); eq(uniPrint(c), print, 'back exactly as it was');
});
test('the Last Age: the stars fade, Ember Engines give some back, and The Last Proof needs an hour under 99%', async () => {
  const s = webReady(); S.research(s, 'cosmicweb');
  s.prestige.filaments = 12; s.prestige.bek = 5; s.res.research = 1e75; eq(S.research(s, 'universalmind'), null); eq(S.research(s, 'lastage'), null); eq(s.age, 10);
  s.cosmos.dark = 2 * 3600;
  closeTo(S.starlightLeft(s), 0.25, 1e-9, 'two hours: a quarter of the light');
  s.tech.push('embers'); s.b.ember = 10;
  closeTo(S.fadeMul(s), 0.25 + 0.75 * 0.3, 1e-9, 'ten Ember Engines: 30% of what’s gone');
  ok(/an hour/.test(S.research(s, 'lastproof') ?? ''), 'not before the hour');
  s.cosmos.hold = 3600; s.cosmos.dark = Math.max(s.cosmos.dark, 3600);
  eq(S.research(s, 'lastproof'), null); ok(s.cosmos.ended, 'the end'); eq(s.trans.note?.kind, 'kitchen');
  // the hour resets at 99%
  const h = webReady(44); h.res.research = 1e75; S.research(h, 'cosmicweb'); h.prestige.filaments = 12; h.prestige.bek = 5; S.research(h, 'universalmind'); S.research(h, 'lastage');
  h.b.maxwell = 0; h.cosmos.entropy = 10; S.advance(h, 5); ok(h.cosmos.hold >= 4, 'counting');
  h.cosmos.entropy = 99.5; S.advance(h, 2); eq(h.cosmos.hold, 0, 'at 99% the hour starts over');
  // r12.1: after The Last Proof the kitchen waits: entropy stops, so heat death can't fold the ending away
  const w = structuredClone(h); w.cosmos.ended = true; w.cosmos.entropy = 98; const f0 = w.multi.folds;
  S.advance(w, 24 * 3600, 60); eq([w.cosmos.entropy, w.cosmos.ended, w.multi.folds], [98, true, f0], 'a day later, still waiting');
});
test('r14.2: The Last Proof inside a Conjecture ends it: the kitchen has no way out in one, so back home with the tiers kept', async () => {
  const c = webReady(45); S.research(c, 'cosmicweb'); const print = uniPrint(c);
  c.trans.eras = 1; eq(S.startConj(c, 'recursion'), null); ok(c.trans.conj);
  eq(S.takeCookie(c), 'Not yet: The Last Proof first.');
  c.cosmos.ended = true;   // as The Last Proof leaves it (and a save already waiting in that kitchen)
  eq(S.takeCookie(c), 'Not inside a Conjecture.', 'the cookie is closed in one');
  S.advance(c, 1);
  eq(c.trans.conj, null, 'the Conjecture ended'); eq(uniPrint(c), print, 'the universe set aside is back as it was');
  eq([c.trans.note?.kind, c.trans.note?.id], ['failed', 'recursion']); ok(/Last Proof/.test(c.trans.note.why));
  eq(c.cosmos.ended, false, 'the ending stayed in the Conjecture’s universe');
  ok(!Save.validateState(c), Save.validateState(c));
});
test('r13, after the heat death: the long dark; flickers for Last Lights, an hour then a fold; walk in after an ending; saved and checked', async () => {
  const lastAge = (seed) => { const h = webReady(seed); h.res.research = 1e75; S.research(h, 'cosmicweb'); h.prestige.filaments = 12; h.prestige.bek = 5; S.research(h, 'universalmind'); S.research(h, 'lastage'); h.b.maxwell = 0; return h; };
  const s = lastAge(45); eq(s.age, 10, 'the Last Age');
  const f0 = s.multi.folds, star0 = S.starCap(s);
  s.cosmos.entropy = 99.9999; S.advance(s, 5);
  ok(S.inDark(s), 'heat death: dark, not folded'); eq(s.multi.folds, f0); ok(s.ach.includes('dark1'), 'The long dark');
  eq(S.rates(s).compute, 0, 'nothing computes between flickers');
  eq(S.distill(s), 'Nothing distills in the dark.');
  eq(S.catchFlicker(s), 'Nothing to catch: wait for the next flicker.');
  // wait for a flicker, catch it
  let guard = 0; while (!S.flickering(s) && guard++ < 400) S.advance(s, 1);
  ok(S.flickering(s), 'a flicker comes within the gap'); ok(S.rates(s).compute > 0, 'and while it lasts, compute');
  eq(S.catchFlicker(s), null); eq(s.trans.lights, 1, 'a Last Light'); ok(!S.flickering(s));
  // one nobody catches leaves a quarter
  guard = 0; while (!S.flickering(s) && guard++ < 400) S.advance(s, 1);
  S.advance(s, 20); eq(s.trans.lights, 1.25, 'unwatched: a quarter');
  // Last Lights: starlight, kept, capped at ×2
  s.trans.lights = 50; closeTo(S.transMul(s, 'star'), (S.transMul({ ...s, trans: { ...s.trans, lights: 0 } }, 'star')) * 1.5, 1e-9, 'fifty: ×1.5');
  s.trans.lights = 500; closeTo(S.transMul(s, 'star') / S.transMul({ ...s, trans: { ...s.trans, lights: 0 } }, 'star'), 2, 1e-9, 'capped at ×2');
  s.trans.lights = 1.25;
  // saved and checked, dark and all
  const back = await Save.importFile(fileOf(new Uint8Array(await (await Save.exportBlob(s)).arrayBuffer())));
  eq(S.fingerprint(back.state), S.fingerprint(s)); ok(S.inDark(back.state));
  const bad = structuredClone(s); bad.cosmos.entropy = 50; eq(Save.validateState(bad), 'the long dark');
  const bad2 = structuredClone(s); bad2.trans.lights = -1; eq(Save.validateState(bad2), 'Last Lights');
  // not stuck: an hour of dark, then it folds by itself (the fold heat death always gave); the lights stay
  S.advance(s, 3700, 10);
  ok(!S.inDark(s), 'out of the dark'); eq(s.multi.folds, f0 + 1, 'folded by itself'); eq([s.age, s.cosmos.entropy], [1, 0]); ok(s.trans.lights >= 1.25, 'the lights stay');
  // or let it fold sooner
  const e = lastAge(46); e.cosmos.entropy = 99.9999; S.advance(e, 5); ok(S.inDark(e));
  const f1 = e.multi.folds; eq(S.letFold(e), null); eq(e.multi.folds, f1 + 1); eq(e.trans.note?.kind, 'heat');
  // the Machine folding: heat death skips the dark, as before
  const m = lastAge(47); m.trans.machine.preset = 'fold'; const f2 = m.multi.folds; m.cosmos.entropy = 99.9999; S.advance(m, 5);
  ok(!S.inDark(m)); eq(m.multi.folds, f2 + 1, 'straight to the fold');
  // after an ending: walk in on purpose; stays as long as you like, and the cookie is the way out
  const k = lastAge(48); k.cosmos.hold = 3600; k.cosmos.dark = 3600; eq(S.research(k, 'lastproof'), null);
  eq(S.runDown(k), null); ok(S.inDark(k) && k.cosmos.ended); eq(S.runDown(k), 'It’s already dark.');
  eq(S.letFold(k), 'Take the cookie: the kitchen is the way out.');
  const f3 = k.multi.folds; S.advance(k, 3 * 3600, 30); ok(S.inDark(k), 'still dark hours later'); eq(k.multi.folds, f3, 'never folded');
  ok(k.trans.lights >= 3 * 3600 / 180 * 0.25, 'the idle quarters add up');
  eq(S.takeCookie(k), null); ok(!S.inDark(k), 'the cookie: out of the dark'); eq(k.trans.depth, 1);
  // a v12 save comes through unlit
  const old = structuredClone(webReady(49)); old.v = 12; old.content = 'r12.0'; delete old.cosmos.after; delete old.trans.lights; delete old.trans.machine.end;
  const mig = Save.migrate(old); eq([mig.cosmos.after, mig.trans.lights, mig.trans.machine.end], [null, 0, 'cookie']); eq(Save.validateState(mig), null);
});
test('r13, the Machine at the Last Ages: stop for the cookie (as before), or fold them too; an ending reached stays yours', async () => {
  const lastAge = (seed) => { const h = webReady(seed); h.res.research = 1e75; S.research(h, 'cosmicweb'); h.prestige.filaments = 12; h.prestige.bek = 5; S.research(h, 'universalmind'); S.research(h, 'lastage'); h.b.maxwell = 0; return h; };
  const a = lastAge(50); a.trans.machine.preset = 'fold'; ok(S.foldGain(a) >= 1, 'a fold would pay');
  const f0 = a.multi.folds; S.advance(a, 5); eq(a.multi.folds, f0, 'stop for the cookie: no fold in the Last Age');
  eq(S.setMachine(a, 'end', 'fold'), null); S.advance(a, 5); eq(a.multi.folds, f0 + 1, 'fold them too: it folds');
  eq(S.setMachine(a, 'end', 'nope'), 'Not one of the choices.');
  const b = lastAge(51); b.trans.machine.preset = 'fold'; b.trans.machine.end = 'fold'; b.cosmos.ended = true; const f1 = b.multi.folds;
  S.advance(b, 5); eq(b.multi.folds, f1, 'an ending reached stays yours');
});
test('the cookie: a Recursion deeper, Axioms ×2 and more with depth, an ending by the Ruleset, a sixth Theorem tier; saves keep it', async () => {
  const s = webReady(); S.research(s, 'cosmicweb');
  ok(S.takeCookie(s), 'not before The Last Proof');
  s.cosmos.ended = true; s.trans.active = ['fastlight'];
  eq(S.endingOf(s), 'light');
  const g = S.axiomGain(s), ax = s.trans.axiomsAll, uni = s.multi.worlds.length;
  eq(S.takeCookie(s), null);
  eq([s.trans.depth, s.trans.axiomsAll - ax, s.trans.endings, s.multi.worlds.length, s.cosmos.ended, s.age], [1, g, ['light'], uni, false, 1]);
  eq(s.trans.note.kind, 'deeper');
  eq(S.maxTier(s), 6); eq(S.conjGoal('grandma', 6), S.conjGoal('grandma', 5));
  s.trans.theorems.grandma = 5; eq(S.theoremNeed(s, 'grandma'), null, 'tier VI opens a Recursion deeper');
  eq(S.startConj(s, 'grandma'), null); eq(s.trans.conj.tier, 6);
  closeTo(S.transMul(s, 'compute') / S.transMul({ ...s, trans: { ...s.trans, conj: null } }, 'compute'), 0.5, 1e-9, 'tier VI: compute ×0.5');
  const back = await Save.importFile(fileOf(new Uint8Array(await (await Save.exportBlob(s)).arrayBuffer())));
  eq(S.fingerprint(back.state), S.fingerprint(s));
  const bad = structuredClone(s); bad.trans.endings = ['nope']; eq(Save.validateState(bad), 'recursion depth');
  const bad2 = structuredClone(s); bad2.cosmos.entropy = 120; eq(Save.validateState(bad2), 'entropy');
  const bad4 = structuredClone(s); bad4.trans.conj.held.cosmos.hold = 5; bad4.trans.conj.held.cosmos.dark = 1; ok(/universe set aside: entropy/.test(Save.validateState(bad4) ?? ''), Save.validateState(bad4));
  const bad3 = structuredClone(s); bad3.trans.conj = null; bad3.cosmos.entropy = 120; eq(Save.validateState(bad3), 'entropy');
});
test('Records: every bonus by where it comes from; the core groups multiply to exactly what the game uses', async () => {
  const late = webReady(7); S.research(late, 'cosmicweb'); late.trans.lights = 30; late.trans.endings = ['light', 'time']; late.mods.push({ key: 'compute', mul: 7, until: late.t + 50 });
  const m = await getManifest(), last = m.fixtures.filter((f) => f.version === S.VERSION).at(-1);
  const fromFile = last ? (await Save.importFile(fileOf(new Uint8Array(await (await fetch(new URL(last.file, BASE), { cache: 'no-store' })).arrayBuffer())))).state : null;
  for (const s of [S.newState(3), late, ...(fromFile ? [fromFile] : [])]) {
    const book = S.bonusBook(s), keys = new Set(book.flatMap((c) => [...Object.keys(c.mul), ...Object.keys(c.add)]));
    ok(book.length && book.every((c) => c.items.length && c.name && c.icon), 'groups with sources');
    for (const k of [...keys, 'compute', 'research', 'wall', 'star']) {
      const core = book.filter((c) => c.core);
      closeTo(core.reduce((a, c) => a * (c.mul[k] ?? 1), 1) / S.M(s, k), 1, 1e-9, `M(${k})`);
      closeTo(core.reduce((a, c) => a + (c.add[k] ?? 0), 0) - S.A(s, k), 0, 1e-9, `A(${k})`);
    }
  }
  ok(S.bonusBook(late).some((c) => c.id === 'lights') && S.bonusBook(late).some((c) => c.id === 'recipes') && S.bonusBook(late).some((c) => c.id === 'mods'), 'Last Lights, recipes, a boost');
});
test('every achievement has an icon: a picture name, a tier 0–6 and an emoji until the picture comes; every picture listed is there', async () => {
  for (const id of ACH_IDS) { const v = ACH_ICON[id]; ok(Array.isArray(v) && /^[a-z0-9]+$/.test(v[0]) && v[1] >= 0 && v[1] <= 6 && v[2], id); }
  eq(Object.keys(ACH_ICON).filter((id) => !ACH_IDS.includes(id)), [], 'no icon for an achievement that isn’t one');
  for (const a of ACH_ART) ok(ART_KEYS.includes(a), a);
  for (const a of ACH_ART) { const r = await fetch(`/assets/recursion/ach/${a}.webp`); const h = new TextDecoder().decode((await r.arrayBuffer()).slice(0, 12)); ok(r.ok && h.startsWith('RIFF') && h.endsWith('WEBP'), `${a}.webp`); }
});
test('Grandma’s recipes: each ending seen gives its perk for good, all eight the cookbook; nothing new is saved', async () => {
  const s = webReady(), base = { c: S.transMul(s, 'compute'), w: S.M(s, 'wall'), f: S.M(s, 'fade') };
  eq(base.f, 1);
  s.trans.endings = ['time'];
  closeTo(S.M(s, 'wall') / base.w, 5, 1e-9, 'Slow-Cooked Stew: the wall ×5, seen at once (the cache knows)');
  closeTo(S.M(s, 'entropy') / S.M({ ...s, trans: { ...s.trans, endings: [] } }, 'entropy'), 0.75, 1e-9);
  s.trans.endings = ['light']; s.cosmos.dark = 3600; closeTo(S.starlightLeft(s), 0.5 ** 0.5, 1e-9, 'Sun Tea: an hour of dark fades half as far');
  s.trans.endings = Object.keys(ENDINGS);
  closeTo(S.transMul(s, 'compute') / base.c, 2 * COOKBOOK.fx.mul.compute, 1e-9, 'Plain Butter Cookies ×2 and the cookbook (Harmony Pie lifts the folded universes on top)');
  ok(S.M(s, 'compute') / S.M({ ...s, trans: { ...s.trans, endings: [] } }, 'compute') >= 6, 'and M sees it');
  for (const e of Object.keys(ENDINGS)) ok(RECIPES[e]?.name && RECIPES[e].desc && Object.keys(RECIPES[e].fx.mul).length, e);
  // the cookie gives the recipe, and says so once
  const k = webReady(); S.research(k, 'cosmicweb'); k.cosmos.ended = true; k.trans.active = [];
  eq(S.takeCookie(k), null); eq([k.trans.endings, k.trans.note.fresh], [['bare'], true]);
  const g0 = S.axiomGain({ ...k, cosmos: { ...k.cosmos, ended: true }, tech: [...k.tech, 'theproof'] });
  k.trans.endings = []; const g1 = S.axiomGain({ ...k, cosmos: { ...k.cosmos, ended: true }, tech: [...k.tech, 'theproof'] });
  ok(g0 >= Math.floor(g1 * 1.5) - 1 && g0 > g1 || g1 <= 1, `Axioms ×1.5 with the butter cookies: ${g1} → ${g0}`);
  const back = await Save.importFile(fileOf(new Uint8Array(await (await Save.exportBlob(s)).arrayBuffer())));
  eq(S.fingerprint(back.state), S.fingerprint(s), 'no new state: an old save just gains them');
});
test('layer 6, the laptop inside: fed a share, it climbs by itself, sends compute back, takes a cookie for Crumbs; saved and checked', async () => {
  const s = webReady(), I = s.trans.inner;
  ok(S.setShare(s, 0.5), 'not before a Recursion');
  s.trans.depth = 1;
  const c0 = S.rates(s).compute;
  eq(S.setShare(s, 0.3), 'Not a share.');
  eq(S.setShare(s, 0.5), null);
  closeTo(S.rates(s).compute / c0, 0.5, 1e-9, 'at its Age I it only costs: ×(1 − share)');
  const r = S.rates(s), per = Math.log10(1 + r.compute) * 0.5 * INNER.feed;
  closeTo(S.innerRate(s, r), per, 1e-9);
  S.advance(s, 10, 1); ok(I.prog > 0 && I.age === 1, `thinking: ${I.prog}`);
  I.prog = S.innerNeed(s) - 1e-9; S.advance(s, 1, 1); eq(I.age, 2, 'its Age II');
  closeTo(S.innerFlow(s), 0.5 * 1.5, 1e-9, 'echo ×1.5 an age');
  // its Laws: traits, clauses, and a change starts the age over
  const time = s.trans.known.find((id) => LAWS[id].d === 'time'), light = s.trans.known.find((id) => LAWS[id].d === 'light');
  I.prog = 50; eq(S.innerLaw(s, time), null); eq(I.prog, 0, 'a change starts its age over');
  closeTo(S.innerSpeed(s), 1.25, 1e-9);
  eq(S.innerLaw(s, light), null); closeTo(S.innerEchoBase(s), 1.6, 1e-9);
  const third = s.trans.known.find((id) => id !== time && id !== light); eq(S.innerLaw(s, third), 'No empty clause.');
  ok(S.innerLaw(s, 'nope'), 'only Laws you know');
  // it waits in a Conjecture, unless it has the spare key
  ok(S.innerCookie(s), 'not before its Age X');
  I.age = 10; const cr = S.innerCrumbs(s); eq(cr, 10);
  eq(S.innerCookie(s), null); eq([I.age, I.runs, I.crumbs, I.crumbsAll, I.best], [1, 1, 10, 10, 10]);
  closeTo(S.innerNeed(s), INNER.need * INNER.deeper, 1e-6, 'a run deeper: each age ×1.6 as long');
  eq(S.kNeed(s, 'k_left'), `Needs ${KNODES.k_fast.name} first.`);
  eq(S.buyKnode(s, 'k_fast'), null); eq([I.crumbs, I.lv.k_fast, S.kCost(s, 'k_fast')], [7, 1, 6]);
  closeTo(S.innerSpeed(s), 2.5, 1e-9);
  I.crumbs = 100; I.crumbsAll = 110; for (const k of ['k_left', 'k_way', 'k_echo', 'k_warm', 'k_clause3', 'k_key']) eq(S.buyKnode(s, k), null, k);
  I.age = 10; S.advance(s, 1, 1); eq([I.age, I.runs], [3, 2], 'it knows the way: its cookie by itself, and leftovers start it at Age III');
  const ax = { ...s, trans: { ...s.trans, inner: { ...I, tree: I.tree.filter((k) => k !== 'k_warm') } } };
  closeTo(S.transMul(s, 'axGain') / S.transMul(ax, 'axGain'), 1.5, 1e-9, 'warm crumbs');
  const unfed = { ...s, trans: { ...s.trans, inner: { ...I, share: 0 } } };
  closeTo(S.transMul(s, 'axGain') / S.transMul(unfed, 'axGain'), 0.75, 1e-9, 'fed half: Axioms ×0.75');
  // saved and checked
  const back = await Save.importFile(fileOf(new Uint8Array(await (await Save.exportBlob(s)).arrayBuffer())));
  eq(S.fingerprint(back.state), S.fingerprint(s)); eq(back.state.trans.inner, I);
  for (const [k, v] of [['share', 0.3], ['age', 11], ['laws', ['nope']], ['tree', ['k_nope']], ['crumbsAll', 1], ['best', 2]]) {
    const bad = structuredClone(s); bad.trans.inner[k] = v; eq(Save.validateState(bad), 'the laptop inside', k);
  }
  // v11 → v12 gives every old save one, unfed
  const old = structuredClone(s); delete old.trans.inner; old.v = 11; old.content = 'r11.0';
  eq(Save.migrate(old).trans.inner, { share: 0, age: 1, prog: 0, laws: [], crumbs: 0, crumbsAll: 0, runs: 0, tree: [], lv: {}, best: 1 });
});
test('every ending can be reached, and each one not seen says how', () => {
  const s = webReady(), T = s.trans;
  const want = { bare: [] };
  for (const d of ['light', 'matter', 'time', 'mind', 'entropy', 'chance']) want[d] = LAW_IDS.filter((id) => LAWS[id].d === d).slice(0, 1);
  // three Harmonies in force outrank every domain, and fit in a six-clause Ruleset (Eric's: three pairs, one per domain)
  want.chord = ['slowlight', 'longdays', 'heavymatter', 'coldstart', 'manyminds', 'kinddice'];
  T.active = want.chord.slice(0, 4); eq(S.endingOf(s), 'entropy', 'two harmonies are not enough');
  for (const [e, laws] of Object.entries(want)) { T.active = laws; eq(S.endingOf(s), e, e); }
  eq(Object.keys(want).sort(), Object.keys(ENDINGS).sort(), 'all eight covered');
  for (const e of Object.keys(ENDINGS)) ok(ENDINGS[e].how?.length > 10, `${e} says how`);
  T.active = [want.time[0], want.light[0]]; eq(S.endingOf(s), 'light', 'a tie goes A–Z');
  ok(Object.values(NEWS).some((n) => n.id === 'p_lean' || n === NEWS.p_lean), 'a headline points the way');
});
test('clicking off never strands a run: Hands off kept through a fold, and The Uncomputable, start with a laptop', async () => {
  // the bot found it: Hands off is a keystone, kept through a fold, but Warm start before it isn't
  const s = proofReady(); s.prestige.tree.push('c_k2'); s.multi.keys = ['c_k2'];
  eq(S.fold(s, 'compute', ['c_k2']), null); ok(s.prestige.tree.includes('c_k2'), 'the keystone came along');
  eq(S.click(s), 0, 'no clicking'); eq(s.b.oldlaptop, 1, 'one of Grandma’s laptops');
  for (let i = 0; i < 600; i++) S.step(s, 1);
  ok((s.b.oldlaptop ?? 0) + (s.b.laptop ?? 0) > 1 || s.res.compute >= 14, `it gets going (${JSON.stringify(s.b)}, ${s.res.compute})`);
  // a save stuck before the fix frees itself within a second
  s.b = {}; s.res.compute = 0; S.step(s, 1); eq(s.b.oldlaptop, 1, 'unstuck on load');
  const u = proofReady(); u.tech.push('theproof'); eq(S.transcend(u), null); eq(S.startConj(u, 'uncomputable'), null);
  eq(u.b.oldlaptop ?? 0, 1, 'The Uncomputable starts with one too');
  S.abandonConj(u);
});

test('the Manifold: universes fill from the middle, neighbors help (kin and pairings), and moving one swaps', async () => {
  const { HEX_CELLS, hexNeighbors, KIN, PAIR } = await import('../content/multiverse.js');
  eq(HEX_CELLS.length, 91); eq(hexNeighbors(0).length, 6); ok(hexNeighbors(0).every((c) => c >= 1 && c <= 6), 'the first ring');
  ok(hexNeighbors(1).includes(0), 'symmetric');
  const s = proofReady();
  // cells 0 and 1 are neighbors: uk beside compute is a pairing (Engine)
  closeTo(S.manifoldMul(s, s.multi.worlds[0]), PAIR, 1e-12, 'a pairing');
  s.multi.worlds[0].laws = ['fastlight']; s.multi.worlds[1].laws = ['fastlight', 'kinddice'];
  closeTo(S.manifoldMul(s, s.multi.worlds[1]), PAIR * KIN, 1e-12, 'kin too');
  eq(S.moveUniverse(s, 1, 40), null); eq(S.manifoldMul(s, s.multi.worlds[1]), 1, 'alone out there');
  eq(S.moveUniverse(s, 0, 40), null); eq([s.multi.worlds[0].cell, s.multi.worlds[1].cell], [40, 0], 'into a taken cell: swap');
  eq(S.freeCell(s), 1);
  s.tech.push('theproof'); S.fold(s, 'research'); eq(s.multi.worlds.at(-1).cell, 1, 'a new one takes the free cell nearest the middle');
  ok(!Save.validateState(s), Save.validateState(s));
  const bad = structuredClone(s); bad.multi.worlds[1].cell = 40; eq(Save.validateState(bad), 'multiverse');
});
test('sprinkles: achievements pay by grade, never reset, looks spend them, rarities wait for achievements', async () => {
  const { GRADE, GRADE_SPR, sprOf, RARITY } = await import('../content/sprinkles.js');
  const { COSMETICS, COSMETIC_IDS } = await import('../content/shop.js');
  const { BLING_IDS } = await import('../ui/art.js');
  for (const id of ACH_IDS) ok(GRADE[id] >= 1 && GRADE[id] < GRADE_SPR.length, `${id}: a grade`);
  for (const id of Object.keys(GRADE)) ok(ACH_IDS.includes(id), `${id}: graded but no such achievement`);
  const all = ACH_IDS.reduce((a, id) => a + sprOf(id), 0), price = COSMETIC_IDS.reduce((a, id) => a + (COSMETICS[id].spr ?? 0), 0);
  ok(price <= all && price >= 0.85 * all, `the looks cost ${price} of the ${all} the achievements pay: nearly all of it`);
  for (const id of COSMETIC_IDS) { const C = COSMETICS[id]; if (C.season) continue;
    ok(RARITY[C.rarity], `${id}: a rarity`); ok(C.ach || (Number.isInteger(C.spr) && C.spr > 0), `${id}: a price in sprinkles`); ok(!('cost' in C), `${id}: no capital price`);
    if (C.kind === 'chip') ok(BLING_IDS.includes(id), `${id}: drawn on the chip`); }
  const s = proofReady();
  s.ach = ACH_IDS.filter((id) => GRADE[id] === 1); const n = s.ach.length, earned = S.sprEarned(s);
  eq(earned, s.ach.reduce((a, id) => a + sprOf(id), 0)); s.ach.push('m_teapot'); eq(S.sprEarned(s), earned, 'discoveries pay nothing');
  ok(n < RARITY.rare.need && /waits for 40 achievements/.test(S.buyCosmetic(s, 'halo')), 'a rare look waits for achievements');
  eq(S.buyCosmetic(s, 'sticker'), null); eq(S.sprinkles(s), earned - COSMETICS.sticker.spr, 'spent');
  const cap = s.res.capital; eq(S.buyCosmetic(s, 'googly'), null); eq(s.res.capital, cap, 'capital untouched');
  ok(!Save.validateState(s), Save.validateState(s));
  s.tech.push('theproof'); S.transcend(s); S.fold(s); eq(S.sprinkles(s), earned - COSMETICS.sticker.spr - COSMETICS.googly.spr, 'nothing resets them');
  const back = await Save.importFile(fileOf(new Uint8Array(await (await Save.exportBlob(s)).arrayBuffer())));
  eq(back.state.cos.spent, s.cos.spent, 'saved');
  const bad = structuredClone(s); bad.cos.spent = S.sprEarned(s) + 1; eq(Save.validateState(bad), 'cosmetics');
  const old = structuredClone(s); delete old.cos.spent; ok(!Save.validateState(old), 'older saves: looks bought with capital stay, free');
  s.ach = [...ACH_IDS.slice(0, 169)]; ok(/170/.test(S.buyCosmetic(s, 'infinity')), 'the ultra-rare one waits for 170');
});
test('universe names: tidied, kept with the seed, carried into a fold, shown, saved and checked', async () => {
  const s = proofReady();
  eq(S.uniName(s, 0), 'Universe #1'); eq(S.uniName(s, -1), 'This universe');
  eq(S.nameUniverse(s, 0, '  Old\n  Faithful\u0007 '), null); eq(s.multi.worlds[0].name, 'Old Faithful', 'spaces and control characters tidied');
  eq(S.nameUniverse(s, 1, 'x'.repeat(50)), null); eq(s.multi.worlds[1].name.length, S.NAME_MAX, 'cut to the limit');
  eq(S.nameUniverse(s, 1, '   '), null); ok(!('name' in s.multi.worlds[1]), 'blank: back to its number');
  eq(S.nameUniverse(s, 9, 'Nope'), 'No such universe.');
  eq(S.nameUniverse(s, -1, 'Home'), null); eq(S.uniName(s, -1), 'Home');
  S.nameUniverse(s, 1, 'Engine Room'); ok(S.bonusBook(s).some((c) => c.items.some((x) => x.name.startsWith('Engine Room,'))), 'Records uses the name (a compute universe)'); S.nameUniverse(s, 1, '');
  const back = await Save.importFile(fileOf(new Uint8Array(await (await Save.exportBlob(s)).arrayBuffer())));
  eq([back.state.multi.worlds[0].name, S.uniName(back.state, -1)], ['Old Faithful', 'Home'], 'saved');
  const n = s.multi.worlds.length; s.tech.push('theproof'); S.fold(s, 'research');
  eq(s.multi.worlds[n].name, 'Home', 'a fold takes the name along'); eq(S.uniName(s, -1), 'This universe', 'the new one starts unnamed');
  ok(!Save.validateState(s), Save.validateState(s));
  const bad = structuredClone(s); bad.multi.worlds[0].name = ' x'; eq(Save.validateState(bad), 'multiverse');
  const bad2 = structuredClone(s); bad2.multi.here = { seed: 1, name: '' }; eq(Save.validateState(bad2), 'multiverse');
  ok(mapActions(s, 'fu0', 1, { kind: 'multiverse' }).includes('data-uname="0"') && mapActions(s, 'home', 1, { kind: 'multiverse' }).includes('data-uname="-1"'), 'the map: name one on the Multiverse');
  ok(!mapActions(s, 'home', 1, { kind: 'earth' }).includes('data-uname'), 'but not Earth’s home region');
  ok(mapActions(s, null, 1, { kind: 'funi', i: 1 }).includes('data-uname="1"'), 'or looking into one');
});
test('the Machine: presets and settings from lists only; it climbs, folds and Transcends on its own', async () => {
  const s = proofReady();
  ok(S.setMachine(s, 'preset', 'every'), 'not before a Transcendence');
  s.tech.push('theproof'); S.transcend(s);
  eq(S.setMachine(s, 'preset', 'nope'), 'Not one of the choices.'); eq(S.setMachine(s, 'transAt', '7'), 'Not one of the choices.');
  eq(S.setMachine(s, 'preset', 'every'), null); eq(S.setMachine(s, 'transAt', '1'), null); eq(s.trans.machine.transAt, 1);
  // it Transcends when The Proof is done and the Axioms reach the setting
  s.age = 8; s.tech.push('localmind', 'theproof'); s.prestige.reached = [...GALAXY_IDS];
  const eras = s.trans.eras; S.advance(s, 2); eq(s.trans.eras, eras + 1, 'Transcended');
  // fold preset: folds once every galaxy is reached, with the focus picked
  S.setMachine(s, 'preset', 'fold'); S.setMachine(s, 'focus', 'know');
  s.age = 8; s.tech.push('localmind'); s.prestige.reached = [...GALAXY_IDS];
  const f = s.multi.folds; S.advance(s, 2); eq([s.multi.folds, s.multi.worlds.at(-1).focus], [f + 1, 'know']);
  const bad = structuredClone(s); bad.trans.machine.singAt = 3; eq(Save.validateState(bad), 'the Machine');
});
test('Daily Conjectures: the same for everyone on a date, +1 Axiom once a day, a streak, your Ruleset sits it out', async () => {
  const a = S.dailyOf('2026-12-11'), b = S.dailyOf('2026-12-11'), c = S.dailyOf('2026-12-12');
  eq(a, b); ok(JSON.stringify(a) !== JSON.stringify(c), 'another day, another one');
  eq(a.laws.length, 3); eq(new Set(a.laws).size, 3); ok(a.tier >= 1 && a.tier <= 3, 'tier I–III'); ok(!THEOREMS[a.id].fold, 'never the fold theorem');
  const s = proofReady(); ok(S.startDaily(s, '2026-12-11'), 'not before a Transcendence');
  s.tech.push('theproof'); S.transcend(s); s.trans.active = ['fastlight'];
  const print = uniPrint(s), ax = s.trans.axioms, th = { ...s.trans.theorems };
  eq(S.startDaily(s, '2026-12-11'), null);
  eq(s.trans.conj.daily.laws, a.laws);
  for (const l of a.laws) for (const [k, v] of Object.entries(LAWS[l].fx.mul)) ok(S.transMul(s, k) !== 1 || v === 1 || a.laws.some((o) => o !== l && LAWS[o].fx.mul[k]), `${l}: ${k} in force`);
  s.age = S.conjGoal(a.id, a.tier); for (let i = 0; i < 5 && s.trans.conj; i++) S.advance(s, 1);
  eq(s.trans.conj, null); eq(uniPrint(s), print, 'back as it was');
  eq([s.trans.axioms - ax, s.trans.daily.streak, s.trans.daily.done, s.trans.theorems], [1, 1, true, th]);
  eq(S.startDaily(s, '2026-12-11'), 'Proved today. Come back tomorrow.');
  // tomorrow's: the streak goes on; a day missed starts it over
  S.startDaily(s, '2026-12-12'); s.age = 10; S.advance(s, 2); eq(s.trans.daily.streak, 2);
  S.startDaily(s, '2026-12-14'); s.age = 10; S.advance(s, 2); eq([s.trans.daily.streak, s.trans.daily.best, s.trans.daily.proved], [1, 2, 3]);
  const back = await Save.importFile(fileOf(new Uint8Array(await (await Save.exportBlob(s)).arrayBuffer())));
  eq(S.fingerprint(back.state), S.fingerprint(s));
});
test('a fold keeps the keystones you pick, Legacy levels cost more with folds, and the map shows the Multiverse', async () => {
  const { parentOf } = await import('../ui/map.js');
  const s = S.newState(31);
  s.age = 8; s.tech.push('localmind'); s.prestige.reached = ['lmc'];
  s.prestige.tree.push('c1', 'c2', 'c3', 'c4', 'c_k2', 'n1', 'n2', 'n3', 'n4', 'n_k1', 'f1', 'f2', 'f3', 'f4', 'f5');
  eq(S.keystoneChoices(s), ['c_k2', 'n_k1']);
  const f5 = S.nodeCost(s, 'f5');
  eq(parentOf({ kind: 'universe' }, s), null, 'no Multiverse before a fold');
  eq(S.fold(s, 'uk', ['c_k2']), null);
  ok(s.prestige.tree.includes('c_k2') && !s.prestige.tree.includes('n_k1') && !s.prestige.tree.includes('c4'), 'the picked keystone stays, without its path; the other goes');
  eq(s.multi.keys, ['c_k2']); ok(!Save.validateState(s), Save.validateState(s));
  const { lockedBy } = await import('../content/tree.js'); eq(lockedBy('c_k1', s.prestige.tree), 'c_k2', 'its pair stays locked while it is kept');
  eq(S.respecRefund(s), 0, 'redistributing doesn’t give back the free keystone'); eq(S.respec(s), 'No Knowledge spent to take back.');
  s.tech.push('asi'); s.prestige.knowledgeAll = 1e6; eq(S.singularity(s), null); ok(s.prestige.tree.includes('c_k2'), 'a Singularity keeps it too');
  eq(S.nodeCost(s, 'f5'), Math.ceil(f5 * 1.5), 'one fold: Fundamental repeatables +50%');
  eq(parentOf({ kind: 'universe' }, s), { kind: 'multiverse' }, 'past the edge: the Multiverse');
  eq(parentOf({ kind: 'fearth', i: 0 }, s), { kind: 'funi', i: 0 });
  const bad = structuredClone(s); bad.multi.keys = ['c4']; ok(Save.validateState(bad), 'only keystones can be kept');
  s.age = 8; s.tech.push('localmind'); eq(S.fold(s, 'uk', []), null); ok(!s.prestige.tree.includes('c_k2') && !s.multi.keys.length, 'the next fold can let it go');
  ok(!Save.validateState(s), Save.validateState(s));
  const dlg = document.createElement('dialog'); dlg.innerHTML = '<nav data-map-crumbs></nav><canvas width="500" height="350"></canvas><aside data-map-side></aside>'; document.body.append(dlg); dlg.show();
  try {
    const { startMap } = await import('../ui/map.js'), map = startMap(dlg, () => s, { still: () => true });
    eq(map.show({ kind: 'multiverse' }), ['home', 'fu0', 'fu1']);
    ok(map.show({ kind: 'funi', i: 1 }).includes('milkyway'), 'a folded universe, from its own seed');
    eq(map.show({ kind: 'fearth', i: 1 }), ['fplanet']); eq(map.show({ kind: 'funi', i: 9 }), [], 'one that isn’t there: nothing');
  } finally { dlg.remove(); }
});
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
  eq(s.b.workstation, 10, 'a head start bought mid-run arrives at once, not only next run');
  s.stats.computeAll = s.stats.computeCycle = 1e30; S.distill(s);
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

// ── 5b. version 2: the shelf, bulk buying, sparks, alignment, Age III and The Singularity
test('v1 → v2: new fields arrive, and a finished v1 game steps into Age III', () => {
  const s = S.newState(9);
  s.v = 1; s.content = 'r1.0';
  delete s.up; delete s.align; delete s.alignBase; delete s.spark;
  delete s.stats.computeCycle; delete s.stats.sparks;
  for (const k of ['sings', 'shards', 'shardsAll', 'memory', 'memLv']) delete s.prestige[k];
  delete s.auto.upgrades; delete s.auto.tree;
  s.tech = ['general', 'rsi']; s.age = 2; s.won = true; s.flags.wonSeen = true;
  s.stats.computeAll = 1e12;
  const m = Save.migrate(s, Save.migrations, 3);
  eq([m.v, m.age, m.won, m.flags.wonSeen, m.stats.computeCycle], [3, 3, false, false, 1e12]);
  { const full = Save.migrate(structuredClone(m)); ok(!Save.validateState(full), Save.validateState(full)); }   // and on to today's version
  healthy(Save.migrate(m), 'migrated v1');
});
test('a new game starts lower: Grandma’s old laptop is the first and cheapest thing to buy', () => {
  const s = S.newState(10);
  const open = BUILDING_IDS.filter((id) => BUILDINGS[id].kind === 'compute' && S.buildingOpen(s, id));
  eq(open[0], 'oldlaptop');
  ok(open.every((id) => S.buildingCost(s, id) >= S.buildingCost(s, 'oldlaptop')), 'the old laptop is the cheapest');
  ok(BUILDINGS.oldlaptop.out < BUILDINGS.laptop.out, 'and the weakest');
});
test('buying ×N costs the rising sum, Max buys all it can, and it is all or nothing', () => {
  const s = S.newState(11);
  const c10 = S.bulkCost(s, 'oldlaptop', 10);
  let sum = 0; for (let i = 0; i < 10; i++) sum += S.buildingCost(s, 'oldlaptop', i);
  ok(Math.abs(c10 - sum) / sum < 1e-9, '×10 is the sum of the next ten prices');
  s.res.compute = c10 - 1;
  eq(S.buy(s, 'oldlaptop', 10), 'Not enough.'); eq(s.b.oldlaptop, undefined, 'nothing bought');
  eq(S.maxAfford(s, 'oldlaptop'), 9);
  eq(S.buy(s, 'oldlaptop', 'max'), null); eq(s.b.oldlaptop, 9);
  ok(s.res.compute >= 0 && s.res.compute < S.buildingCost(s, 'oldlaptop'), 'Max leaves less than the next one costs');
  s.res.compute = 0;
  eq(S.buy(s, 'oldlaptop', 'max'), 'Not enough.');
});
test('upgrades show up, double what they name, and reset with a distillation', () => {
  const s = S.newState(12);
  ok(!S.shelf(s).length, 'an empty shelf at the start');
  s.b.oldlaptop = 1; s.stats.clicks = 20; s.res.compute = 1e6;
  const shelf = S.shelf(s);
  ok(shelf.includes('k_mouse') && shelf.includes('b_oldlaptop_0'), `shelf: ${shelf}`);
  const before = S.rates(s).per.oldlaptop, click = S.rates(s).click;
  eq(S.buyUpgrade(s, 'b_oldlaptop_0'), null); eq(S.buyUpgrade(s, 'k_mouse'), null); eq(S.buyUpgrade(s, 'k_mouse'), 'Owned.');
  ok(Math.abs(S.rates(s).per.oldlaptop / before - 2) < 1e-9, 'building upgrade ×2');
  ok(Math.abs(S.rates(s).click / click - 2) < 1e-9, 'click upgrade ×2');
  s.stats.computeCycle = 1e12; S.distill(s);
  eq(s.up, [], 'upgrades are part of the run');
});
test('sparks appear on schedule, can be caught once, and fade if left', () => {
  const s = S.newState(13);
  s.b.oldlaptop = 5;
  S.advance(s, 400, 1);
  ok(S.sparkActive(s) || s.spark.next > s.playT, 'scheduled');
  let caught = 0;
  for (let i = 0; i < 4000 && caught < 3; i++) { S.step(s, 1); if (S.sparkActive(s)) { const r = S.catchSpark(s); ok(typeof r === 'object' && r.kind, 'caught'); eq(S.catchSpark(s), 'It faded.'); caught++; } }
  eq([caught, s.stats.sparks], [3, 3]);
  while (!S.sparkActive(s)) S.step(s, 1);
  S.advance(s, 20, 1);
  ok(!S.sparkActive(s), 'a spark left alone fades');
  ok(!Save.validateState(s), Save.validateState(s));
});
test('alignment: oversight raises it, self-improving machines lower it, and it gates Superintelligence', () => {
  const s = S.newState(14);
  s.age = 3; s.tech = ['general', 'rsi']; s.res.research = 1e15;
  const base = S.rates(s).alignTarget;
  s.b.sicluster = 20;
  ok(S.rates(s).alignTarget < base - 30, 'strain pulls the target down');
  s.align = 20;
  ok(S.rates(s).misaligned, 'under 30 is misaligned');
  const slow = S.rates(s).raw;
  s.align = 50;
  ok(Math.abs(S.rates(s).raw * 0.6 - slow) / slow < 1e-9, 'misaligned: compute ×0.6');
  s.b.oversight = 12; s.b.fusion = 20;   // oversight draws power: give it some
  ok(S.rates(s).alignTarget > S.rates({ ...s, b: { ...s.b, oversight: 0 } }).alignTarget + 30, 'oversight pulls it up');
  s.align = 50;
  ok(/alignment 60/.test(S.research(s, 'asi')), 'Superintelligence needs alignment 60');
  s.align = 65;
  eq(S.research(s, 'asi'), null);
});
test('The Singularity: needs Superintelligence, resets Knowledge and four trees, keeps the rest', () => {
  const s = S.newState(15);
  const P = s.prestige;
  P.tree = ['c1', 'c2', 'i1', 't1', 't2']; P.knowledge = 40; P.knowledgeAll = 1000; P.distills = 30;
  s.stats.computeCycle = 1e20; s.ach.push('distill1');
  eq(S.singularity(s), 'Needs Superintelligence first.');
  s.tech.push('asi');
  const g = S.shardGain(s);
  eq(g, 10);
  eq(S.singularity(s), null);
  eq([P.shards, P.shardsAll, P.sings, P.knowledge, P.knowledgeAll, s.stats.computeCycle, P.distills], [10, 10, 1, 0, 0, 0, 30]);
  eq([...P.tree].sort(), ['t1', 't2'], 'Temporal stays');
  eq(P.memory, ['c1', 'c2', 'i1'], 'what to rebuy, in order');
  eq(s.tech, [], 'a new run');
  ok(s.ach.includes('distill1'), 'achievements stay');
  eq(S.treeBuy(s, 'x1'), null); eq(S.treeBuy(s, 'x2'), null);
  ok(['c1', 'i1', 'n1', 'h1'].every((id) => P.tree.includes(id)), 'Instinct grants the four first nodes');
  ok(S.dataWall(s) > 1e5 * 11 ** 1.5 * 0.99, 'Shards move the data wall out');
  ok(!Save.validateState(s), Save.validateState(s));
  // auto-specialize rebuys from memory once Knowledge comes in
  eq(S.setAuto(s, 'tree', true), null);
  P.knowledge = P.knowledgeAll = 10;
  S.advance(s, 2, 1);
  ok(P.tree.includes('c2'), 'Warm start was rebought');
  ok(!Save.validateState(s), Save.validateState(s));
  // after a Great Migration the memory holds Shard nodes too; with no Shards, they mustn't hold up Knowledge ones
  P.tree = []; P.lv = {}; P.shards = 0; P.memory = ['x1', 'c1', 'c2', 'i1']; P.memLv = {}; P.knowledge = 10;
  S.advance(s, 2, 1);
  ok(['c1', 'c2', 'i1'].every((id) => P.tree.includes(id)) && !P.tree.includes('x1'), `Knowledge nodes bought past the Shard one (${P.tree})`);
  P.shards = 5; S.advance(s, 2, 1); ok(P.tree.includes('x1'), 'and the Shard one once Shards come');
});

// ── 5c. version 3: Age IV, the Orbital Age
test('v2 → v3: materials and the Ring arrive, and a v2 Superintelligence win plays on', () => {
  const s = S.newState(21);
  s.v = 2; s.content = 'r2.0';
  delete s.res.materials; delete s.prestige.ring;
  s.age = 3; s.tech = ['general', 'rsi', 'asi']; s.won = true; s.flags.wonSeen = true;
  const m = Save.migrate(s, Save.migrations, 3);
  eq([m.v, m.content, m.res.materials, m.prestige.ring, m.won, m.flags.wonSeen], [3, 'r3.0', 0, 0, false, false]);
  { const full = Save.migrate(structuredClone(m)); ok(!Save.validateState(full), Save.validateState(full)); }   // and on to today's version
  eq(TECH.launch.need(m), null, 'reusable rockets are open: the way on');
});
test('Age IV: reusable rockets open orbit, where launch windows halve prices and drones fight radiation', () => {
  const s = S.newState(22);
  s.age = 3; s.tech = ['general', 'rsi', 'asi']; s.res.research = 1e15; s.res.capital = 1e15;
  eq(S.research(s, 'launch'), null);
  eq(s.age, 4);
  ok(S.launchOpen(s), 'a window is open as the age begins');
  const open = S.buildingCost(s, 'orbitaldc');
  s.t += LAUNCH_OPEN + 1;
  ok(!S.launchOpen(s), 'and closes');
  ok(Math.abs(S.buildingCost(s, 'orbitaldc') - open * 2) / open < 1e-9, 'half price in a window');
  s.t += LAUNCH_EVERY - LAUNCH_OPEN;
  ok(S.launchOpen(s), 'the next one opens on schedule');
  s.b.orbitaldc = 10;
  const r0 = S.rates(s);
  eq(r0.draw, S.rates({ ...s, b: { ...s.b, orbitaldc: 0 } }).draw, 'orbit draws no power');
  ok(r0.uptime < 0.7, `radiation takes some offline (uptime ${r0.uptime})`);
  s.b.drones = 10;
  ok(S.rates(s).uptime > r0.uptime + 0.1, 'repair drones bring it back');
  s.tech.push('radhard');
  ok(S.rates(s).uptime > 0.85, 'hardened chips help more');
});
test('the Orbital Ring: built from materials, kept through distillations, reset by The Singularity', () => {
  const s = S.newState(23);
  eq(S.buildRing(s), 'Opens in the Orbital Age.');
  s.age = 4; s.tech = ['general', 'rsi', 'asi', 'launch'];
  s.b.lunarfab = 4;
  ok(S.rates(s).materials > 0, 'lunar factories make materials');
  eq(S.buildRing(s), 'Not enough materials.');
  const wall0 = S.dataWall(s), c0 = S.M(s, 'compute');
  s.res.materials = RING[0].cost;
  eq(S.buildRing(s), null);
  eq([s.prestige.ring, s.res.materials], [1, 0]);
  ok(Math.abs(S.dataWall(s) / wall0 - 2) < 1e-9 && Math.abs(S.M(s, 'compute') / c0 - 1.5) < 1e-9, 'a segment: wall ×2, compute ×1.5');
  s.prestige.knowledgeAll = 1000; s.stats.computeCycle = 1e30;
  eq(S.shardGain(s), Math.floor(10 * 1.1), 'a segment: Shards +10%');
  S.distill(s);
  eq([s.age, s.prestige.ring], [1, 1], 'the Ring stays through a distillation');
  eq(S.M(s, 'wall'), 1, 'but only helps in the Orbital Age');
  for (let i = 1; i < RING.length; i++) s.prestige.ring++;
  s.age = 4; s.tech = ['general', 'rsi', 'asi', 'launch'];
  eq(S.buildRing(s), 'The Ring is complete.');
  s.prestige.ring = RING.length - 1; s.res.materials = 1e12;
  eq(S.buildRing(s), null);
  ok(s.won, 'completing the Ring is the Age IV goal');
  ok(!Save.validateState(s), Save.validateState(s));
  eq(S.singularity(s), null);
  eq(s.prestige.ring, 0, 'and The Singularity takes it down');
});

// ── 6. content integrity
test('content references resolve', () => {
  for (const id of BUILDING_IDS) { const B = BUILDINGS[id]; if (B.req) ok(TECH[B.req], `${id} needs unknown tech ${B.req}`); }
  for (const id of NODE_IDS) { const N = NODES[id]; ok(TREES[N.tree], `${id}: unknown tree`); for (const p of [...[].concat(N.after ?? []), ...(N.any ?? [])]) ok(NODES[p], `${id}: unknown prerequisite ${p}`); }
  for (const id of EVENT_IDS) for (const c of EVENTS[id].choices) {
    if (c.fx.policy) ok(POLICIES[c.fx.policy], `${id}: unknown policy ${c.fx.policy}`);
    ok(c.news && c.label && c.sub, `${id}: a choice is missing text`);
  }
  for (const a of AUTOMATION) ok('key' in a && (Number.isInteger(a.know) || Number.isInteger(a.sing) || Number.isInteger(a.mig)), 'automation entry');
  for (const id of UPGRADE_IDS) { const U = UPGRADES[id]; ok(U.cost > 0 && U.name && U.desc && typeof U.show === 'function', `${id}: upgrade fields`); if (U.building) ok(BUILDINGS[U.building], `${id}: unknown building`); }
  for (const id of NODE_IDS) for (const g of NODES[id].grant ?? []) ok(NODES[g] && (!NODES[g].after || NODES[id].grant.indexOf(NODES[g].after) >= 0 && NODES[id].grant.indexOf(NODES[g].after) < NODES[id].grant.indexOf(g)), `${id}: grants ${g}, which must exist and need nothing it doesn't grant first`);
  for (const id of ACH_IDS) ok(ACHIEVEMENTS[id].egg || ACHIEVEMENTS[id].check, `${id}: no way to earn it`);
  ok(Object.values(NEWS).every((n) => n.text.length > 10), 'empty headline');
  ok(Object.keys(NEWS).length >= 100, `expected at least 100 headlines (have ${Object.keys(NEWS).length})`);
  for (const id of TECH_IDS) ok(TECH[id].cost > 0 && TECH[id].desc, `${id}: cost or description`);
  for (const id of BUILDING_IDS) ok(GI[BUILDINGS[id].icon], `${id}: icon ${BUILDINGS[id].icon} has no silhouette (ui/icons.js)`);
});

// ── 7. balance bands: a content change that breaks the pacing fails here
test('balance: a reasonable first run hits the data wall with Knowledge to distill', () => {
  const r = bot(21, 3600, REASONABLE);
  ok(r.at.rack < 900, `first rack at ${r.at.rack}s (want < 15 min: Grandma’s laptop comes first now)`);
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

test('the sky: each age has its own, it changes through the age, and a new age fades in', () => {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  for (let a = 1; a <= 7; a++) ok(far(lookAt(a, 0).bot, lookAt(a, 1).bot) > 25, `age ${a}'s sky doesn't change`);
  const keep = localStorage.getItem('ew:recursion-look'), style = document.body.getAttribute('style');
  try {
    const s = S.newState(7);
    updateLook(s); const before = look().bot;
    s.age = 4; updateLook(s);
    ok(far(look().bot, before) < 5, 'the sky snapped to the new age');
    ok(!document.body.style.getPropertyValue('--bg') && !document.body.style.getPropertyValue('--card'), 'the page colors changed: they should stay put');
  } finally {
    if (keep == null) localStorage.removeItem('ew:recursion-look'); else localStorage.setItem('ew:recursion-look', keep);
    if (style == null) document.body.removeAttribute('style'); else document.body.setAttribute('style', style);
  }
});

test('the pinned HUD: at most four, capital and research first, trouble jumps the queue', () => {
  for (const age of [1, 2, 3, 4, 5, 6, 7, 9, 10]) {
    const s = S.newState(age); s.age = age;
    const html = resources(s, S.rates(s)), pri = [...html.matchAll(/class="rs pri/g)].length, all = [...html.matchAll(/class="rs /g)].length;
    ok(pri >= 2 && pri <= 4, `age ${age}: ${pri} pinned`);
    ok(/^<div data-k="capital" class="rs pri/.test(html), `age ${age}: capital leads`);
    eq(all > pri, html.includes('data-hudmore'), `age ${age}: "+N more" only when there are more`);
  }
  const s = S.newState(5); s.age = 5; s.trust = 20;
  ok(/data-k="trust" class="rs pri/.test(resources(s, S.rates(s))), 'low trust is pinned in the Interplanetary Age');
});
test('past 1e308: amounts go Big and keep growing, and a save holding them loads back the same', async () => {
  // Eric's overnight save, 2026-12-24: research passed 1.8e308, became Infinity, then NaN; the next day the
  // compute multiplier overflowed (0 FLOP at +∞ FLOP/s). Now the economy's values are Bigs past 1e300
  const s = S.newState(7);
  s.res.research = B(1e300).mul(1e10); s.res.compute = B('5e400'); s.stats.computeCycle = B('5e400'); s.stats.computeAll = B('5e400');
  s.mods.push({ key: 'compute', mul: 1e200, until: s.t + 1e6 }, { key: 'compute', mul: 1e200, until: s.t + 1e6 });   // M(compute) = 1e400
  s.b.oldlaptop = 10;
  const r = S.rates(s);
  ok(r.raw instanceof Big && r.raw.e >= 400, `the raw rate is past 1e400, not Infinity: ${r.raw}`);
  ok(r.compute > 0 || (r.compute instanceof Big && r.compute.isFinite()), `and the rate after the data wall is a real number: ${r.compute}`);
  const before = s.res.compute;
  s.res.compute = 0;
  for (let i = 0; i < 5; i++) S.step(s, 1);
  ok(s.res.compute > 0 || s.res.compute instanceof Big, `compute grows: ${s.res.compute}`);
  s.res.compute = before.add(s.res.compute);
  ok(s.res.research instanceof Big && s.res.research.isFinite(), `research stays a finite Big: ${s.res.research}`);
  const k = S.knowledgeTotal(s);
  ok(k > 1e100 || (k instanceof Big && k.e > 100), `Knowledge is the cube root of 5e400: ${k}`);
  eq(Save.validateState(s), null, 'a state past 1e308 is valid');
  // through JSON (as a save, or an export) and back
  const back = S.mendNumbers(JSON.parse(JSON.stringify(s)));
  ok(back.res.compute instanceof Big && back.res.compute.eq(s.res.compute), 'compute reads back exactly');
  eq(Save.validateState(back), null, 'and the save read back is valid');
  // a save from the days of the 1e300 cap: NaN (saved as null) mends to 0, broken history points go
  const bad = JSON.parse(JSON.stringify(S.newState(8)));
  bad.res.research = null; bad.stats.computeAll = null;
  bad.stats.hist = [[0, 3.2, 8], [600, null, 8], [1200, 4.1, 8]];
  S.mendNumbers(bad);
  eq(bad.res.research, 0, 'research that became NaN loads as 0');
  eq(bad.stats.hist.length, 2, 'the history point whose rate overflowed is dropped');
  eq(Save.validateState(bad), null, 'the mended save passes validation');
});
test('past 1e308: every panel and readout draws without using a Big as a plain number', async () => {
  // Big.strict makes a Big throw where it would quietly become Infinity (x > y, x * y, Math.max...); the page
  // must use the helpers in engine/big.js instead. Late-game fixtures, pumped past a double's end
  const m = await getManifest();
  for (const name of ['last-age', 'deeper', 'dark', 'conjecture']) {
    const f = m.fixtures.findLast((x) => x.file.includes(`-${name}.`));
    const s = (await Save.importFile(await fixture(f))).state;
    s.auto.distill = false; if (s.trans?.machine) s.trans.machine.preset = 'off';
    Object.assign(s.res, { compute: B('3e400'), capital: B('2e400'), research: B('5e400'), materials: B('4e400') });
    Object.assign(s.stats, { computeAll: B('9e400'), computeCycle: B('3e400'), computeRun: B('3e400'), bestRate: B('1e350') });
    Object.assign(s.prestige, { knowledge: B('1e320'), knowledgeAll: B('2e320'), shards: B('1e310'), shardsAll: B('2e310') });
    for (const key of ['compute', 'research', 'capital', 'know']) s.mods.push({ key, mul: 1e250, until: s.t + 1e7 }, { key, mul: 1e250, until: s.t + 1e7 });
    Big.strict = true;
    try {
      for (let i = 0; i < 20; i++) S.step(s, 1);
      const r = S.rates(s), ctx = { settings: { buyN: 1, scene: true }, snaps: [], buyN: 1, lab: { fresh: new Set(), newModels: 0 }, hist: [] };
      const calls = { resources: () => Rn.resources(s, r), bars: () => Rn.bars(s, r), goal: () => Rn.goal(s), build: () => Rn.paneBuild(s, r, ctx), projects: () => Rn.paneProjects(s), power: () => Rn.panePower(s, r, ctx), lab: () => Rn.paneLab(s, r, ctx), society: () => Rn.paneSociety(s, r, ctx), distill: () => Rn.paneDistill(s), fold: () => Rn.paneFold(s), trans: () => Rn.paneTrans(s, r), specialize: () => Rn.paneSpecialize(s), auto: () => Rn.paneAuto(s), shop: () => Rn.paneShop(s), attic: () => Rn.paneAttic(s), records: () => Rn.paneRecords(s, ctx), live: () => Rn.live(s, r, {}), scene: () => Rn.scene(s) };
      for (const [k, fn] of Object.entries(calls)) {
        let err = null; try { fn(); } catch (e) { err = `${e.message} ${e.stack.split('\n')[2]?.trim()}`; }
        eq(err, null, `${name}: ${k}`);
      }
    } finally { Big.strict = false; }
    eq(Save.validateState(s), null, `${name}: still valid`);
  }
});
// r14.0: Grandma's Attic (docs/recursion/RECURSION-FINAL-TREE.md)
const near = (x, y, msg) => ok(Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)), `${msg}: ${x} vs ${y}`);
const ENDS8 = ['light', 'matter', 'time', 'mind', 'entropy', 'chance', 'bare', 'chord'];
test('the attic: its shape, opening at the first Transcendence, and Heirlooms by the hour, away and per Era', () => {
  eq(FIXED_IDS.length, 234, 'the fixed tree: 234 keepsakes');
  for (const w of WING_IDS) eq(WINGS[w].names.length, 26, `${w}: a name for each of its 26 keepsakes`);
  for (const id of HEIR_IDS) { const N = HEIR[id]; ok(N.name && N.icon && N.desc && N.cost > 0, `${id}: named, drawn, described and priced`); for (const q of N.needs) ok(HEIR[q], `${id} needs ${q}, which exists`); }
  const total = FIXED_IDS.reduce((a, id) => a + HEIR[id].cost, 0);
  ok(total > 35000 && total < 55000, `the fixed tree costs about 44,000 Heirlooms in all: ${total}`);
  const s = S.newState(31);
  ok(!S.atticOpen(s), 'closed before the first Transcendence');
  S.advance(s, 3600); eq(s.trans.attic.h, 0, 'and earns nothing');
  s.trans.eras = 1;
  ok(S.atticOpen(s), 'open after it');
  near(S.atticRate(s), 1.02, 'an hour: 1 + 0.02 an Era');
  s.trans.endings = ['light', 'bare'];
  near(S.atticRate(s), 2.02, '+0.5 for each ending seen');
  S.advance(s, 3600);
  near(s.trans.attic.h, 2.02, 'an hour of play pays an hour of Heirlooms');
  S.passTime(s, 30 * 86400);
  near(s.trans.attic.h, 2.02 + 2.02 * 24 * ATTIC.awayDays, 'thirty days away pays only up to the away cap (7 days)');
  near(s.trans.attic.hAll, s.trans.attic.h, 'and all of it counts as earned');
  eq(Save.validateState(s), null, 'an open attic is a valid save');
});
test('the attic: buying, what needs what, the endings, bridges, the heart and the deep shelf', () => {
  const s = S.newState(32), A = s.trans.attic;
  s.trans.eras = 1; A.h = A.hAll = 1e6;
  ok(/first/.test(S.atticNeed(s, 'h_light10')), 'a ring-1 keepsake needs the shoebox first');
  eq(S.atticBuy(s, 'shoebox'), null, 'the shoebox');
  eq(A.h, 1e6 - 1, 'costs 1');
  ok(S.atticBuy(s, 'shoebox'), 'and can only be bought once');
  eq(S.atticBuy(s, 'h_light10'), null, 'then ring 1');
  for (const id of ['h_light11', 'h_light12', 'h_light20', 'h_light21', 'h_light22', 'h_light23']) eq(S.atticBuy(s, id), null, `${id}: rings 1–2 need no ending`);
  ok(/taped shut/.test(S.atticNeed(s, 'h_light30')), 'ring 3 needs the ending');
  s.trans.endings = ['light'];
  eq(S.atticNeed(s, 'h_light30'), null, 'and opens with it');
  const br = 'h_br3_light_matter';
  ok(/taped shut/.test(S.atticNeed(s, br)), 'a bridge needs both endings');
  s.trans.endings = [...ENDS8];
  ok(/first/.test(S.atticNeed(s, br)), 'and the facing keepsake on both sides');
  ok(/first/.test(S.atticNeed(s, 'h_heart')), 'the heart needs all eight capstones');
  for (let k = 0; k < 4; k++) for (const id of FIXED_IDS) if (id !== 'h_heart') S.atticBuy(s, id);   // a few passes: some wait on keepsakes later in the list   // whatever waited on something bought later in the list
  eq(S.atticNeed(s, 'h_heart'), null, 'with every capstone, the heart');
  eq(S.atticBuy(s, 'h_heart'), null, 'bought');
  eq(FIXED_IDS.filter((id) => A.own.includes(id)).length, 234, 'the whole fixed tree');
  // the deep shelf: endless, ×10 a level
  const d = 'h_bare_deep';
  eq(S.atticCost(s, d), 1000, 'a deep shelf starts at 1,000');
  eq(S.atticBuy(s, d), null, 'level 1');
  eq(S.atticCost(s, d), 10000, 'level 2 costs ×10');
  eq(S.atticLevel(s, d), 1, 'one level');
  A.lv[d] = 400;
  const c = S.atticCost(s, d);
  ok(c instanceof Big && c.isFinite() && c.e === 403, `level 401 costs 1e403, a Big: ${c}`);
  ok(/Not enough/.test(S.atticNeed(s, d)), 'and nobody can afford it');
  A.lv[d] = 1;
  eq(Save.validateState(s), null, 'a full attic is a valid save');
});
test('the attic: its effects reach M(), the Axioms, offline, the laptop inside and every run\'s start; the far shelves', () => {
  const s = S.newState(33), A = s.trans.attic;
  s.trans.eras = 1; s.trans.endings = [...ENDS8]; A.h = A.hAll = 1e6;
  const m0 = S.M(s, 'compute');
  S.atticBuy(s, 'shoebox');
  near(S.M(s, 'compute') / m0, 2, 'the shoebox: compute ×2, through M()');
  near(S.atticGain(s), 1.05, 'and Heirlooms +5% an hour');
  const book = S.bonusBook(s).find((c) => c.id === 'attic');
  ok(book && book.core && book.items.some((i) => i.name === 'The shoebox'), 'Records lists it under Grandma’s Attic');
  // the Stew wing's offline progress
  eq(S.offlineRule(s), null, 'no offline progress yet');
  S.atticBuy(s, 'h_time10');
  eq(S.offlineRule(s), { rate: 0.25, hours: 4 }, 'An alarm clock: offline at 25% for 4 hours');
  // the Pantry wing's head start: now, and every run after
  for (const id of ['h_matter10', 'h_matter11', 'h_matter12']) S.atticBuy(s, id);
  eq(s.b.oldlaptop, 10, 'The bread board: 10 old laptops at once');
  const run = structuredClone({ ...s, trans: { ...s.trans, attic: { ...A, best: 0 } } }); run.tech.push('theproof'); S.transcend(run);
  ok(run.b.oldlaptop >= 10 && run.t < 1, `and a new Era starts with them: ${run.b.oldlaptop}`);
  // Axioms (transMul, which the Axiom gain reads)
  const ax0 = S.transMul(s, 'axGain');
  S.atticBuy(s, 'h_bare10'); S.atticBuy(s, 'h_bare11');
  near(S.transMul(s, 'axGain') / ax0, 1.1, 'Butter paper: Axioms ×1.1');
  // the laptop inside
  const sp0 = S.innerSpeed(s);
  for (const id of ['h_entropy10', 'h_entropy11', 'h_entropy12']) S.atticBuy(s, id);
  near(S.innerSpeed(s) / sp0, 1.25, 'Birthday candles: the laptop inside thinks ×1.25');
  // a far shelf: one run past 1e500
  ok(/1e500/.test(S.atticNeed(s, 'h_shelf00')), 'a far shelf is taped shut until a run passes its mark');
  const h = A.h;
  s.stats.computeRun = B('3e500'); S.advance(s, 1.5);
  eq(A.shelves, [0], 'one run past 1e500: the first shelf found');
  ok(A.best instanceof Big && A.best.e === 500, `the best run kept, a Big: ${A.best}`);
  ok(A.h > h + 499, 'its 500 Heirlooms paid');
  eq(s.trans.note?.kind, 'shelf', 'and the page is told');
  eq(S.atticNeed(s, 'h_shelf00'), null, 'its branch opens');
  const back = S.mendNumbers(JSON.parse(JSON.stringify(s)));
  ok(back.trans.attic.best instanceof Big && back.trans.attic.best.eq(A.best), 'the best run saves and loads as a Big');
  eq(Save.validateState(back), null, 'and the save is valid');
});
test('the attic: a Transcendence pays a few Heirlooms, and the attic is kept through it', () => {
  const s = S.newState(35);
  s.tech.push('theproof'); s.trans.era.uk = 9999;
  eq(S.transcend(s), null, 'the first Transcendence');
  ok(S.atticOpen(s), 'opens the attic');
  eq(s.trans.attic.h, 4, 'and pays log10(1 + 9,999) = 4 Heirlooms');
  S.atticBuy(s, 'shoebox');
  s.tech.push('theproof'); s.trans.era.uk = 99;
  S.transcend(s);
  eq(s.trans.attic.own, ['shoebox'], 'kept through the next');
  near(s.trans.attic.h, 3 + 2 * 1.05, '+2 more, ×1.05 from the shoebox');
});
test('the attic paces as designed: a 120-day model at Eric\'s cadence (8 Eras a day, all endings)', () => {
  // docs/recursion/RECURSION-FINAL-TREE.md: ring 1 on day 1, ring 2 by day 10, ~60% of the keepsakes at week 6, the heart in
  // months 3–4. Within a factor of 2 of each. The hourly income is the game's own (atticRate, atticGain); a lump of
  // 4 Heirlooms an Era stands in for log10(1 + UK); buying is greedy, cheapest first
  const s = S.newState(36), A = s.trans.attic;
  s.trans.eras = 1; s.trans.endings = [...ENDS8];
  const ring = (r) => FIXED_IDS.filter((id) => HEIR[id].ring === r && HEIR[id].kind === 'node');
  const all = (ids) => ids.every((id) => A.own.includes(id));
  const marks = {};
  let eras = 1;
  for (let h = 1; h <= 24 * 150 && !marks.heart; h++) {
    const x = S.atticRate(s) + (8 / 24) * 4 * S.atticGain(s);
    A.h += x; A.hAll += x; eras += 8 / 24; s.trans.eras = Math.floor(eras);
    for (;;) { const can = HEIR_IDS.filter((id) => S.atticNeed(s, id) === null); if (!can.length) break; S.atticBuy(s, can.reduce((a, b) => (S.atticCost(s, b) < S.atticCost(s, a) ? b : a))); }
    const day = h / 24, own = FIXED_IDS.filter((id) => A.own.includes(id)).length;
    if (!marks.ring1 && all(ring(1))) marks.ring1 = day;
    if (!marks.ring2 && all(ring(2))) marks.ring2 = day;
    if (day === 42) marks.week6 = own / FIXED_IDS.length;
    if (!marks.heart && A.own.includes('h_heart')) marks.heart = day;
  }
  ok(marks.ring1 <= 2, `ring 1 within the first day or two: day ${marks.ring1}`);
  ok(marks.ring2 >= 5 && marks.ring2 <= 20, `ring 2 by about day 10: day ${marks.ring2?.toFixed(1)}`);
  ok(marks.week6 >= 0.4 && marks.week6 <= 0.85, `at six weeks, most but not all of the keepsakes: ${Math.round(marks.week6 * 100)}%`);
  ok(marks.heart >= 60 && marks.heart <= 150, `the heart in months 2–5 (designed for 3–4): day ${marks.heart?.toFixed(0)}`);
});
test('Big: numbers past 1e308 add, multiply, compare, save and show', () => {
  const near = (x, y, msg) => ok(Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)), `${msg}: ${x} vs ${y}`);
  const a = B(1e300).mul(1e300);   // 1e600, past a double
  eq(a.e, 600, '1e300 × 1e300 is 1e600'); near(a.m, 1, 'its mantissa');
  near(a.add(a).m, 2, '1e600 + 1e600 = 2e600');
  eq(a.add(1).eq(a), true, 'adding 1 to 1e600 changes nothing');
  near(B(2).pow(2000).log10(), 2000 * Math.log10(2), '2^2000');
  near(B(1e30).sqrt().toNumber(), 1e15, 'square root'); near(B(1e30).cbrt().toNumber(), 1e10, 'cube root');
  near(B(5).sub(7).toNumber(), -2, 'subtraction goes negative'); eq(B(7).sub(7).isZero(), true, 'x − x = 0');
  near(B(123.456).add(0.544).toNumber(), 124, 'small sums stay exact enough');
  ok(a.gt(1e308) && B(1e308).lt(a) && a.gte(a) && !a.lt(a) && B(-1).lt(0) && B('-1e400').lt(B(-1e300)), 'comparisons, signs included');
  eq(B('1e400').toNumber(), Infinity, 'too big for a double reads as Infinity'); eq(B(3).div(0).isFinite(), false, 'x/0 is not finite');
  let s = ZERO; for (let i = 0; i < 1000; i++) s = s.add(0.1); near(s.toNumber(), 100, 'a thousand small adds');
  // saved: a number while it fits, a string past it, read back the same
  eq(JSON.stringify({ x: B(12345) }), '{"x":12345}', 'small ones save as plain numbers');
  const back = B(JSON.parse(JSON.stringify({ x: a.mul(3) })).x);
  eq(back.e, 600, 'a saved 3e600 reads back'); near(back.m, 3, 'with its mantissa');
  eq(B('1.5e1000000').e, 1e6, 'the string form reads'); eq(B('nonsense').isFinite(), false, 'and junk does not');
  // shown
  eq(flop(B(2.5e9)), '2.50 GFLOP', 'a Big that fits shows as before'); eq(num(B('4.567e456')), '4.57e456', 'past a double: 4.57e456');
  eq(num(B('2.5e1234567')), 'e1.23e6', 'past a million digits: e1.23e6'); eq(money(B('-3e500')), '−$3.00e500', 'money, negative');
  // strict: a Big used as a plain number throws
  Big.strict = true;
  let threw = false; try { void (a + 1); } catch { threw = true; } finally { Big.strict = false; }
  ok(threw, 'in strict mode a Big used as a number throws'); eq(B(5) * 2, 10, 'outside it, a Big still works as a number');
});
test('every readout name explains itself, in every age', () => {
  for (const age of [1, 2, 3, 4, 5, 6, 7]) {
    const s = S.newState(age); s.age = age;
    const html = resources(s, S.rates(s));
    for (const [, id] of html.matchAll(/data-term="(\w+)"/g)) ok(GLOSSARY[id], `the ${id} readout has no glossary entry`);
    ok(!/<span>[A-Z][a-z ]+<\/span><b/.test(html), `age ${age}: a readout name isn't tappable`);
    for (const id of TERM_IDS) { const c = termCard(s, id); ok(c.includes(GLOSSARY[id].name) && !/undefined|NaN/.test(c), `${id}'s card in age ${age}: ${c.slice(0, 120)}`); }
  }
  ok(!glossaryList(S.newState(1)).includes('Alignment'), 'the glossary spoils later ages');
});

test('the Lab map and the Society pictures draw in every age, with or without history', () => {
  for (const age of [1, 2, 3, 4, 5, 6, 7]) {
    const s = S.newState(age); s.age = age; s.gen = 12; s.trust = 64; s.res.research = 1e9;
    s.tech = TECH_IDS.filter((id) => TECH[id].age < age);
    const r = S.rates(s);
    const hist = [0, 10, 20, 30].map((t) => ({ t, trust: 50 + t / 2, align: 40, disp: t }));
    for (const ctx of [undefined, { lab: { fresh: new Set(s.tech.slice(-2)), newModels: 1, pick: null }, hist }]) {
      const lab = paneLab(s, r, ctx), soc = paneSociety(s, r, ctx);
      for (const [name, html] of [['lab', lab], ['society', soc]]) ok(!/undefined|NaN|null/.test(html), `${name} in age ${age}: ${html.match(/.{60}(undefined|NaN|null).{20}/)?.[0]}`);
      const dots = [...lab.matchAll(/data-techpick="(\w+)"/g)].map((m) => m[1]);
      ok(dots.length && dots.every((id) => TECH[id]), `age ${age}: the map shows no breakthroughs`);
      ok((soc.match(/class="p /g) ?? []).length === 100, 'a hundred people');
      ok((soc.match(/class="p p-trust/g) ?? []).length === 64, 'trust 64 shows 64 people who trust you');
    }
  }
  // the lineage grows: the newest model is the biggest chip
  const s = S.newState(1); s.gen = 5;
  const px = [...paneLab(s, S.rates(s)).matchAll(/class="mgen[^"]*"[^>]*width:(\d+)px/g)].map((m) => +m[1]);
  ok(px.length === 5 && px.every((v, i) => !i || v > px[i - 1]), `lineage sizes ${px}`);
});

test('the map: seeded layouts are stable for a seed and differ between seeds', () => {
  const a = JSON.stringify([regionSpots(12345), plotOrder(12345)]);
  eq(JSON.stringify([regionSpots(12345), plotOrder(12345)]), a, 'the same seed drew a different map');
  ok(JSON.stringify([regionSpots(999), plotOrder(999)]) !== a, 'two seeds drew the same map');
  for (const seed of [1, 2, 3, 0xdeadbeef]) { const land = landAt(seed); ok(regionSpots(seed).slice(0, 5).every((p) => land(p.x, p.y)), `seed ${seed}: home isn't on land`); }
  eq(parseSeed(seedCode(0x7f3a91c2)), 0x7f3a91c2, 'a seed code reads back as itself');
  ok(parseSeed('  ') === null && parseSeed('grandma') === parseSeed('grandma') && parseSeed('grandma') !== parseSeed('grandpa'), 'typed seeds hash');
});

test('every map action is the same command, cost and check as its Build-, Projects- or Power-tab button', () => {
  const cmd = /<button[^>]*? (data-(?:buy|ring|settle|swarm|layer|probe|bhmake|bhfeed)(?:="[^"]*")?)[^>]*?(data-need="[^"]*")/g;
  for (const age of [1, 4, 5, 6, 7]) for (const buyN of [1, 10, 'max']) for (const bh of [0, 6]) {
    const s = S.newState(3); s.age = age; s.settled = age >= 5 ? ['mars'] : [];
    for (const id of ['oldlaptop', 'rack', 'datacenter', 'grid', ...(age >= 4 ? ['orbitaldc'] : []), ...(age >= 5 ? ['marsfab'] : [])]) s.b[id] = 12;
    s.prestige.bh = age >= 7 ? bh : 0;
    const build = paneBuild(s, S.rates(s), { buyN }) + paneProjects(s) + panePower(s, S.rates(s), { buyN });   // power plants are on the Power tab, the Ring and the rest on Projects
    const keys = ['oldlaptop', 'rack', 'grid', 'orbitaldc', 'marsfab', 'orbit', 'sun', 'sol', 'bh', 'core', 'mercury', 'titan'];
    let n = 0;
    for (const key of keys) for (const m of mapActions(s, key, buyN).matchAll(cmd)) {
      n++;
      ok([...build.matchAll(/<button[^>]*>/g)].some(([tag]) => tag.includes(m[1]) && tag.includes(m[2])), `age ${age}, ×${buyN}: the map's ${m[1]} ${m[2]} isn't on the Build, Projects or Power tab`);
    }
    ok(n >= 3, `age ${age}: the map offered only ${n} actions`);
  }
});

test('the map discoveries: each one can be found, and finding them pays nothing', async () => {
  const dlg = document.createElement('dialog');
  dlg.innerHTML = '<nav data-map-crumbs></nav><canvas width="400" height="300"></canvas><aside data-map-side></aside>';
  document.body.append(dlg);
  try {
    const s = S.newState(4242); s.age = 7; s.settled = ['mars'];
    Object.assign(s.b, { rack: 40, datacenter: 40, campus: 40, workstation: 40, oldlaptop: 10 });
    Object.assign(s.prestige, { systems: 1e6 });
    for (const id of ACH_IDS.slice(0, 12)) s.ach.push(id);   // some real achievements, so the shelf and bonus are live
    const r0 = S.rates(s), mul0 = S.achMul(s);
    const map = startMap(dlg, () => s, { away: () => 7200, discover: (id) => S.egg(s, id) });
    const where = { m_hello: [{ kind: 'region' }, 2], m_teapot: [{ kind: 'system' }, 3], m_lasthuman: [{ kind: 'system' }, 2.5], m_observer: [{ kind: 'earth' }, 1],
      m_fermi: [{ kind: 'galaxy' }, 0.8], m_answer: [{ kind: 'galaxy' }, 3], m_paperclip: [{ kind: 'galaxy' }, 3], m_filter: [{ kind: 'galaxy' }, 3], m_babel: [{ kind: 'galaxy' }, 3], m_cookie: [{ kind: 'galaxy' }, 3] };
    const dev = ['rack', 'datacenter', 'campus', 'workstation'].map((id) => ({ kind: 'facility', id }));
    for (const id of DISC_IDS) {
      if (id === 'm_always') { map.show({ kind: 'nest', step: 'desk' }); ok(map.pick('screen'), 'the screen isn’t on the desk'); continue; }
      if (id === 'm_scrolls') {   // every scroll, each at its crossroads, seen without zooming in; the last one brings the set
        const spots = scrollSpots(s.seed);
        eq(spots.length, 12, 'twelve scrolls'); eq(new Set(spots.map((p) => JSON.stringify(p.lv))).size, 12, 'two scrolls share a region');
        eq(spots.filter((p) => p.lv.kind === 'region' && p.lv.i).length, 8, 'eight scrolls out in Earth’s regions');
        for (const p of spots) { ok(!s.ach.includes('m_scrolls'), 'the set came before the last scroll'); map.show(p.lv); map.zoom(1); ok(map.pick(p.id), `${p.id} can’t be found in ${JSON.stringify(p.lv)}`); }
        ok(SCROLL_IDS.every((x) => s.ach.includes(x)) && s.ach.includes('m_scrolls'), 'finding every scroll didn’t bring The Crumb Scrolls');
        ok(!ACH_IDS.includes('m_scrolls') && SCROLL_IDS.every((x) => !DISC_IDS.includes(x) && !ACH_IDS.includes(x)), 'a scroll counts as a discovery or an achievement');
        eq(S.egg(s, 'm_scrolls'), 'Not an egg.', 'the set can be claimed without the scrolls');
        continue;
      }
      if (id === 'm_dev') { ok(dev.some((lv) => { map.show(lv); return map.pick('m_dev'); }), 'The Developer is in no facility'); continue; }
      const [lv, z] = where[id]; ok(lv, `${id} has no place in the test`);
      map.show(lv); map.zoom(1);
      if (z > 1) ok(!map.pick(id), `${id} shows without zooming in`);
      map.zoom(z);
      ok(map.pick(id), `${id} can't be found at zoom ${z}`);
    }
    ok(DISC_IDS.every((id) => s.ach.includes(id)), `not all found: ${DISC_IDS.filter((id) => !s.ach.includes(id))}`);
    const r1 = S.rates(s);
    for (const k of ['compute', 'capital', 'research', 'materials', 'trustTarget', 'wall']) eq(r1[k], r0[k], `finding discoveries changed ${k}`);
    eq(S.achMul(s), mul0, 'discoveries changed the achievement bonus');
    eq(achCount(s), 12, 'discoveries counted as achievements');
    ok(DISC_IDS.every((id) => !ACH_IDS.includes(id)), 'a discovery is in the achievements list');
  } finally { dlg.remove(); }
});

test('every headline with a place opens the map on that place, and places change nothing', () => {
  const dlg = document.createElement('dialog');
  dlg.innerHTML = '<nav data-map-crumbs></nav><canvas width="400" height="300"></canvas><aside data-map-side></aside>';
  document.body.append(dlg);
  try {
    const s = S.newState(808); s.age = 7; s.settled = ['mars', 'mercury', 'europa', 'titan'];
    Object.assign(s.b, { oldlaptop: 5, workstation: 5, rack: 5, grid: 5, orbitaldc: 3 });
    Object.assign(s.prestige, { systems: 1e6, bh: 6, ring: 2 });
    const before = S.fingerprint(s), map = startMap(dlg, () => s);
    const placed = Object.values(NEWS).filter((n) => n.where);
    ok(placed.length >= 20, `only ${placed.length} headlines have places`);
    for (const n of placed) {
      const key = n.where.split(':')[1];
      map.openAt(n.where);
      ok(map.pick(key), `${n.id}: ${n.where} isn't a place on the map`);
      map.close();
    }
    eq(S.fingerprint(s), before, 'opening places changed the game');
    // the lost probe's headline leads to The Great Filter, and going there finds it
    const found = startMap(dlg, () => s, { discover: (id) => S.egg(s, id) });
    found.openAt(NEWS.a7_lost.where); found.close();
    ok(s.ach.includes('m_filter'), 'the lost probe doesn’t lead to The Great Filter');
  } finally { dlg.remove(); }
});

test('It Was Always You: one simulation opens, all the way down to a desk, and the screen loops back', () => {
  const s = S.newState(31); s.age = 7; s.b.simciv = 12;
  ok(!nestOpen(s), 'a simulation opens without The Galactic Mind');
  s.tech.push('galmind'); ok(nestOpen(s), 'The Galactic Mind with 10 simulations doesn’t open one');
  const steps = ['galaxy', 'star', 'earth', 'city', 'house', 'desk'];
  let lv = { kind: 'nest', step: 'desk' }; const up = [];
  while (lv) { up.push(lv.kind === 'nest' ? lv.step : lv.kind); lv = parentOf(lv, s); }
  eq(up, [...steps].reverse().concat('galaxy', ...(s.age >= 7 ? ['universe'] : [])), 'the way back up from the desk (to the Universe)');
});

test('auto-power: covers a shortfall with any capital, but spends only its budget on spare capacity', () => {
  const s = S.newState(5);
  s.stats.knowEver = 100; s.auto.power = true; s.b.rack = 40; s.b.workstation = 30;
  // short: it buys until draw is under 90% of capacity, whatever that costs
  s.res.capital = 1e9;
  S.step(s, 1);
  let r = S.rates(s);
  ok(r.draw <= 0.9 * r.cap + 1e-9, `still short: draw ${r.draw} of ${r.cap}`);
  // not short: spare capacity costs at most powerBudget% of capital a second
  s.res.capital = 1e6; s.auto.powerBudget = 10; s.auto.powerSpare = 50;
  const before = s.res.capital;
  s.acc = 0.999; S.step(s, 0.001);
  ok(before - s.res.capital <= 0.1 * before + 1e-6, `spent ${before - s.res.capital} of ${before}`);
  // and the settings are checked
  ok(S.setAuto(s, 'powerSpare', 80), 'a spare target over 50% was accepted');
  eq(S.setAuto(s, 'powerSpare', 20), null); eq(s.auto.powerSpare, 20);
  eq(Save.validateState(s), null, "the save no longer validates");
});

test('the tree engine (T2): graph prerequisites, exclusive pairs, respec per currency, and the new effects', () => {
  // a small made-up tree, added for this test and taken out after
  const FAKE = {
    za: { tree: 'computational', name: 'A', cost: 1, fx: { add: { clickCrit: 1 } } },
    zb: { tree: 'computational', name: 'B', cost: 1, fx: { add: { combo: 0.5 } } },
    zboth: { tree: 'computational', name: 'Both', cost: 1, after: ['za', 'zb'], syn: [{ on: 'b:rack', per: 'datacenter', x: 0.1 }] },
    zany: { tree: 'computational', name: 'Any', cost: 1, any: ['za', 'zq'], ramp: { on: 'research', perMin: 0.5, max: 1 } },
    zk1: { tree: 'computational', name: 'Left', cost: 1, group: 'zk', fx: { add: { tierPay: 1 }, mul: { tierAt: 0.8 } } },
    zk2: { tree: 'computational', name: 'Right', cost: 1, group: 'zk', noClick: true },
    zt: { tree: 'computational', name: 'Trusted', cost: 1, when: 'trust', over: 80, fx: { mul: { capital: 3 } } },
    zs: { tree: 'computational', name: 'Sprint', cost: 1, when: 'sprint', mins: 10, fx: { mul: { compute: 2 } } },
    zs2: { tree: 'computational', name: 'Long sprint', cost: 1, fx: { add: { sprintMin: 10 } } },
    zbk: { tree: 'computational', name: 'Back', cost: 1, when: 'back', fx: { mul: { compute: 5 } } },
    zx: { tree: 'expansionist', cur: 'shards', name: 'Shardy', cost: 2, fx: { add: { keepRing: 2 }, mul: { bulk: 0.5, tech: 0.5, 'autoAt:power': 0.2 } } },
    zq: { tree: 'temporal', name: 'Asleep', cost: 1, noOffline: true },
  };
  Object.assign(NODES, FAKE);
  try {
    const s = S.newState(7); s.prestige.knowledge = 100; s.prestige.knowledgeAll = 100; s.prestige.shards = 10; s.prestige.shardsAll = 10; s.prestige.sings = 1;
    const P = s.prestige;
    // all of / one of
    ok(/A and B/.test(S.nodeNeed(s, 'zboth')), 'all-of prerequisites not asked for');
    ok(/A or Asleep/.test(S.nodeNeed(s, 'zany')), 'one-of prerequisites not asked for');
    eq(S.treeBuy(s, 'za'), null); eq(S.nodeNeed(s, 'zany'), null, 'one of two wasn’t enough');
    ok(S.nodeNeed(s, 'zboth'), 'one of an all-of was enough');
    eq(S.treeBuy(s, 'zb'), null); eq(S.treeBuy(s, 'zboth'), null);
    // exclusive pair
    eq(S.treeBuy(s, 'zk1'), null);
    ok(/Left/.test(S.nodeNeed(s, 'zk2')), 'both of an exclusive pair could be owned');
    eq(Save.validateState(s), null, 'a valid graph tree doesn’t validate');
    P.tree.push('zk2'); ok(Save.validateState(s), 'a save with both of a pair validated'); P.tree.pop();
    // synergy: racks +10% per data center
    s.b.rack = 1; const r0 = S.M(s, 'b:rack'); s.b.datacenter = 5; s.t += 0.001;
    ok(Math.abs(S.M(s, 'b:rack') / r0 - 1.5) < 1e-9, `synergy: ${S.M(s, 'b:rack') / r0}`);
    // milestones: ×3 each, and 25 → 20
    eq(S.tierMul(20, s), 3, 'milestones: tierAt and tierPay');
    // clicks: always critical (chance 1), combo stacks, then noClick is the other keystone
    const base = S.rates(s).click, v1 = S.click(s), v2 = S.click(s);
    ok(Math.abs(v1 / base - 10) < 1e-6, `critical click ×${v1 / base}`);
    ok(Math.abs(v2 / base - 15) < 1e-6, `combo click ×${v2 / base}`);
    // conditions: trust, sprint (10 + 10 minutes), back
    eq(S.treeBuy(s, 'zt'), null); s.trust = 90; s.t += 0.001; const c90 = S.M(s, 'capital'); s.trust = 50; s.t += 0.001;
    ok(Math.abs(c90 / S.M(s, 'capital') - 3) < 1e-9, 'trust condition');
    s.t = 60; const sp = S.M(s, 'compute'); eq(S.treeBuy(s, 'zs'), null); s.t = 60.001; ok(Math.abs(S.M(s, 'compute') / sp - 2) < 1e-9, 'sprint');
    eq(S.treeBuy(s, 'zs2'), null); s.t = 15 * 60; ok(Math.abs(S.M(s, 'compute') / sp - 2) < 1e-9, 'longer sprint');
    s.t = 25 * 60; ok(Math.abs(S.M(s, 'compute') / sp - 1) < 1e-9, 'sprint over');
    eq(S.treeBuy(s, 'zbk'), null); S.welcomeBack(s, 600); s.t += 1; ok(Math.abs(S.M(s, 'compute') / sp - 5) < 1e-9, 'welcome back');
    s.t += 700; ok(Math.abs(S.M(s, 'compute') / sp - 1) < 1e-9, 'welcome back over');
    // ramp: research +50% a minute, up to +100%
    eq(S.treeBuy(s, 'zany'), null); s.t = 60; ok(Math.abs(S.M(s, 'research') - 1.5) < 1e-9, `ramp ${S.M(s, 'research')}`);
    // Shards node: bulk, tech price, automation threshold, carry
    eq(S.treeBuy(s, 'zx'), null);
    s.t += 1; ok(Math.abs(S.bulkCost(s, 'laptop', 10) / (S.buildingCost(s, 'laptop') * (1.15 ** 10 - 1) / 0.15) - 0.5) < 1e-9, 'bulk discount');
    ok(Math.abs(S.techCost(s, 'optim') - TECH.optim.cost * 0.5) < 1e-6, 'breakthrough price');
    s.stats.knowEver = 6; ok(S.autoOpen(s, 'power'), 'auto-power didn’t unlock sooner');
    // respec by currency: Shards come back, Knowledge nodes stay
    const sh = P.shards; eq(S.respec(s, 'shards'), null); eq(P.shards, sh + 2); ok(P.tree.includes('za') && !P.tree.includes('zx'), 'respec took the wrong tree');
    // the other keystone: no clicking; noOffline
    eq(S.respec(s), null); eq(S.treeBuy(s, 'zk2'), null); eq(S.click(s), 0, 'clicked with no clicking');
    P.knowledge += 1; eq(S.treeBuy(s, 'zq'), null); eq(S.offlineRule(s), null, 'offline ran with noOffline');
  } finally { for (const id in FAKE) delete NODES[id]; }
});

test('the tree engine keeps today’s trees: each old node still needs the one before it, and costs the same', () => {
  const s = S.newState(9); s.prestige.knowledge = 1e6; s.prestige.knowledgeAll = 1e6;
  for (const id of NODE_IDS) { const N = NODES[id]; if (!N.cur && N.after) { ok(S.nodeNeed(s, id), `${id} bought without ${N.after}`); } }
  eq(S.tierMul(25), 2); eq(S.tierMul(25, s), 2); eq(S.techCost(s, 'optim'), TECH.optim.cost);
});

test('the tree view lays out every tree with no two nodes overlapping, and a made-up graph too', () => {
  const check = (cur) => {
    const L = layoutTree(cur);
    ok(L.ids.length > 0, `${cur}: no nodes`);
    for (const id of L.ids) ok(Number.isFinite(L.pos[id].x) && Number.isFinite(L.pos[id].y) && L.pos[id].x >= 0 && L.pos[id].y >= 0 && L.pos[id].x <= L.w && L.pos[id].y <= L.h, `${cur}: ${id} is off the page`);
    for (const a of L.ids) for (const b of L.ids) if (a < b) ok(Math.abs(L.pos[a].x - L.pos[b].x) >= 128 || Math.abs(L.pos[a].y - L.pos[b].y) >= 50, `${cur}: ${a} and ${b} overlap`);
    for (const e of L.edges) ok(L.ids.includes(e.from) && L.ids.includes(e.to), `${cur}: an edge to nowhere`);
    return L;
  };
  for (const cur of ['knowledge', 'shards', 'legacy']) check(cur);
  // lanes: every node in one; a keystone pair in one lane sits side by side; lines never go up
  for (const cur of ['knowledge', 'shards', 'legacy']) {
    const L = layoutTree(cur);
    for (const id of L.ids) eq(L.lanes.filter((l) => l.ids.includes(id)).length, 1, `${id}: lanes`);
    for (const f of L.frames) ok(f.w > 0, 'a keystone frame');
    for (const id of L.ids) if (NODES[id].group) { const mate = L.ids.find((x) => x !== id && NODES[x].group === NODES[id].group && L.lanes.find((l) => l.ids.includes(x)) === L.lanes.find((l) => l.ids.includes(id))); if (mate) eq(L.pos[id].y, L.pos[mate].y, `${id} and ${mate} in one row`); }
    for (const e of L.edges) ok(L.pos[e.to].y > L.pos[e.from].y, `${cur}: ${e.from} → ${e.to} goes up`);
  }
  const FAKE = {};
  for (let i = 0; i < 12; i++) FAKE['zz' + i] = { tree: ['computational', 'industrial', 'humanist'][i % 3], name: 'Z' + i, cost: 1, after: i >= 3 ? ['zz' + (i - 3)] : undefined, any: i >= 6 ? ['zz' + (i - 5), 'zz' + (i - 4)] : undefined };
  Object.assign(NODES, FAKE);
  try { const L = check('knowledge'); ok(L.edges.some((e) => e.any), 'one-of edges aren’t drawn'); }
  finally { for (const id in FAKE) delete NODES[id]; }
});

test('the trees (T4, T5): every node reachable, keystones in pairs, effects the engine reads, old prices kept', () => {
  const know = NODE_IDS;
  ok(NODE_IDS.filter((id) => !NODES[id].cur).length >= 60 && NODE_IDS.filter((id) => NODES[id].cur === 'shards').length >= 20 && NODE_IDS.filter((id) => NODES[id].cur === 'legacy').length >= 18, 'trees smaller than planned');
  // reachable: buy everything that can be bought, over and over, taking one keystone of each pair
  const s = S.newState(3); Object.assign(s.prestige, { knowledge: 1e9, knowledgeAll: 1e9, shards: 1e9, shardsAll: 1e9, legacy: 1e9, legacyAll: 1e9, sings: 1, migrations: 1 });
  for (let pass = 0; pass < 20; pass++) for (const id of know) if (!S.nodeNeed(s, id)) S.treeBuy(s, id);
  const groups = {};
  for (const id of know) if (NODES[id].group) (groups[NODES[id].group] ??= []).push(id);
  for (const [g, ids] of Object.entries(groups)) { eq(ids.length, 2, `group ${g}`); ok(new Set(ids.map((id) => NODES[id].tree)).size === 1, `group ${g} spans regions`); }
  const missed = know.filter((id) => !s.prestige.tree.includes(id) && !NODES[id].group);
  eq(missed, [], 'nodes that can never be bought');
  eq(Save.validateState(s), null, 'a full tree doesn’t validate');
  // every key is one the engine reads
  const KEYS = new Set(['compute', 'click', 'research', 'train', 'build', 'draw', 'powercost', 'disp', 'dispTrust', 'capital', 'wall', 'know', 'knowDepth', 'trust', 'trustFloor', 'trustDrift', 'trustLoss',
    'clickCrit', 'combo', 'clickResearch', 'tierPay', 'tierAt', 'eventGap', 'smartResearch', 'tech', 'eureka', 'bulk', 'sprintMin', 'orbcost', 'fail', 'settlecost', 'lag', 'materials', 'ringcost', 'swarmcost', 'star', 'probe', 'galaxy', 'bhDecay', 'shardGain', 'legacyGain', 'layercost', 'matcost', 'keepRing', 'keepLayers', 'startSwarm']);
  const known = (k) => KEYS.has(k) || /^(b|cost|draw):[a-z0-9]+$/.test(k) && BUILDINGS[k.split(':')[1]] || /^autoAt:[a-z]+$/.test(k);
  for (const id of NODE_IDS) {
    const N = NODES[id];
    for (const k of [...Object.keys(N.fx?.mul ?? {}), ...Object.keys(N.fx?.add ?? {}), ...(N.syn ?? []).map((y) => y.on), ...(N.ramp ? [N.ramp.on] : [])]) ok(known(k), `${id}: the engine doesn’t read ${k}`);
    for (const y of N.syn ?? []) ok(['tech', 'gen'].includes(y.per) || BUILDINGS[y.per], `${id}: synergy per ${y.per}`);
    ok(!N.when || ['trust', 'spare', 'sprint', 'back'].includes(N.when), `${id}: condition ${N.when}`);
    ok(N.desc && N.name && N.cost > 0, `${id}: name, description or cost`);
  }
  // the old nodes cost what they did
  const OLD = { c1: 1, c2: 4, c3: 12, c4: 45, c5: 100, i1: 1, i2: 5, i3: 15, i4: 60, i5: 100, n1: 2, n2: 6, n3: 15, n4: 40, n5: 80, h1: 2, h2: 6, h3: 18, h4: 60, h5: 100, t1: 3, t2: 9, t3: 35, t4: 120, t5: 150 };
  for (const [id, c] of Object.entries(OLD)) eq(NODES[id].cost, c, `${id}'s price changed`);
});

test('Legacy nodes carry through a Singularity: two Ring segments, ten collectors, and grants that grant', () => {
  const s = S.newState(4);
  Object.assign(s.prestige, { legacy: 100, legacyAll: 100, migrations: 1, ring: 4, swarm: 30, knowledgeAll: 1e6 });
  for (const id of ['f1', 'f_grant', 'f2', 'f3', 'f_ring', 'f_swarm']) eq(S.treeBuy(s, id), null, id);
  for (const id of ['x_inst2', 'x_kit', 'x_comp', 'c2', 'h2']) ok(s.prestige.tree.includes(id), `${id} wasn’t granted`);
  s.tech.push('asi');
  eq(S.singularity(s), null);
  eq(s.prestige.ring, 2, 'Ring segments kept'); eq(s.prestige.swarm, 10, 'collectors to start');
  ok(s.prestige.tree.includes('c2') && (s.b.rack ?? 0) >= 25, 'grants or the founding kit lost in the Singularity');
  eq(Save.validateState(s), null);
});

test('a Singularity keeps the offline Temporal nodes and takes the ones that add compute', () => {
  const s = S.newState(5);
  Object.assign(s.prestige, { knowledge: 1000, knowledgeAll: 1e6 });
  for (const id of ['t1', 't_sprint', 't2', 't_back', 't_sprint2', 't_patient']) eq(S.treeBuy(s, id), null, id);
  s.tech.push('asi');
  eq(S.singularity(s), null);
  for (const id of ['t1', 't2', 't_patient']) ok(s.prestige.tree.includes(id), `${id} lost`);
  for (const id of ['t_sprint', 't_back', 't_sprint2']) ok(!s.prestige.tree.includes(id), `${id} kept`);
  eq(Save.validateState(s), null);
});
test('the cosmos (map v2): places come from the seed and their address, the same every time', async () => {
  const C = await import('../ui/cosmos.js');
  eq(JSON.stringify(C.systemOf(7, 0, 42)), JSON.stringify(C.systemOf(7, 0, 42)), 'a system changed between two looks');
  ok(JSON.stringify(C.systemOf(7, 0, 42)) !== JSON.stringify(C.systemOf(8, 0, 42)), 'two seeds made the same system');
  ok(JSON.stringify(C.galaxyShape(7)) !== JSON.stringify(C.galaxyShape(8)), 'two seeds made the same galaxy');
  for (const seed of [1, 2, 0xdeadbeef]) {
    const sol = C.systemOf(seed, 0, 'sol');
    ok(sol.star.sol && sol.planets.some((p) => p.id === 'earth') && ['mercury', 'mars', 'europa', 'titan'].every((g) => sol.planets.some((p) => p.game === g)), 'Sol holds Earth and the four worlds');
    eq(C.universeOf(seed)[0].name, 'The Milky Way', 'the first galaxy is home');
    eq(C.regionsOf(seed, 'earth').length, 24, 'Earth has 24 regions');
  }
  const s = S.newState(3); s.settled = ['mars'];
  ok(C.mine(s, { kind: 'planet', gi: 0, si: 'sol', p: 'earth' }) && C.mine(s, { kind: 'planet', gi: 0, si: 'sol', p: 'mars' }), 'Earth and a settled Mars are yours');
  ok(!C.mine(s, { kind: 'planet', gi: 0, si: 'sol', p: 'titan' }) && !C.mine(s, { kind: 'system', gi: 3, si: 5 }), 'an unsettled moon and another galaxy are wild');
  const before = S.fingerprint(s), t0 = performance.now();
  for (let i = 0; i < 1000; i++) { const sys = C.systemOf(s.seed, i % 7, i); for (const p of sys.planets) ok(p.look && p.name, 'a planet without a look'); }
  ok(performance.now() - t0 < 800, `a thousand systems took ${Math.round(performance.now() - t0)} ms`);
  eq(S.fingerprint(s), before, 'making places changed the save');
});

test('globes (map v2): planets turn, places on them follow, and the far side hides them', async () => {
  const G = await import('../ui/globe.js');
  const p = { lat: 0.4, lon: 1.2 };
  const front = G.project(p.lat, p.lon, p.lon, -p.lat);
  ok(Math.abs(front.x) < 1e-9 && Math.abs(front.y) < 0.03 && front.z > 0.99, 'facing a place puts it in the middle');
  ok(G.project(p.lat, p.lon, p.lon + Math.PI, -p.lat).z < 0, 'half a turn later it is behind');
  ok(G.project(p.lat, p.lon, p.lon - 0.3, 0).x > 0, 'turning one way moves it the other');
  eq(JSON.stringify(G.earthRegions(5)), JSON.stringify(G.earthRegions(5)), 'Earth’s regions are stable for a seed');
  ok(JSON.stringify(G.earthRegions(5)) !== JSON.stringify(G.earthRegions(6)), 'and differ between seeds');
  const C = await import('../ui/cosmos.js'), tex = G.makeTex(C.lookOf(3, 'mars'));
  eq(tex.length, 2048 * 1024 * 4, 'a texture is 2048 × 1024, the paintings’ own size');
  ok(tex[(512 * 2048 + 1024) * 4] > tex[(512 * 2048 + 1024) * 4 + 2], 'Mars is red');
});

test('regions (map v2): buildings spread across lit regions, every region opens, and exploring is remembered', async () => {
  const M = await import('../ui/map.js');
  const s = S.newState(21); s.age = 4;
  Object.assign(s.b, { laptop: 40, rack: 300, datacenter: 9, grid: 50, solar: 1 });
  const lit = M.litRegions(s), parts = M.spread(s, ['laptop', 'rack', 'datacenter', 'grid', 'solar'], lit, 'e');
  for (const id of ['laptop', 'rack', 'datacenter', 'grid', 'solar']) {
    eq(parts.reduce((a, r) => a + (r.find((x) => x.id === id)?.n ?? 0), 0), s.b[id], `${id}: the regions' shares add up`);
    ok(parts[0].some((x) => x.id === id), `${id}: home keeps some of every kind`);
  }
  ok(parts.slice(1).some((r) => r.length), 'some buildings are out in other regions');
  eq(JSON.stringify(M.spread(s, ['rack'], lit, 'e')), JSON.stringify(M.spread(s, ['rack'], lit, 'e')), 'the same counts land the same way');
  const dlg = document.createElement('dialog');
  dlg.innerHTML = '<nav data-map-crumbs></nav><canvas width="400" height="300"></canvas><aside data-map-side></aside>';
  document.body.append(dlg);
  try {
    const before = S.fingerprint(s), map = startMap(dlg, () => s);
    const shared = parts.findIndex((r, i) => i && r.length);
    ok(map.show({ kind: 'region', i: shared }).some((k) => parts[shared].some((x) => x.id === k)), 'a lit region shows its share');
    const wild = map.show({ kind: 'region', i: 23 });
    ok(wild.length > 0 && wild.every((k) => /^(lm\d|sc_)/.test(k)), `a wild region has only landmarks (and perhaps a scroll): ${wild}`);
    eq(parentOf({ kind: 'facility', id: 'rack', i: shared }, s), { kind: 'region', i: shared }, 'a facility backs out to its own region');
    ok(map.show({ kind: 'wregion', w: 'mars', i: 5 }).length > 0, 'a wild Martian region opens');
    eq(S.fingerprint(s), before, 'looking changed the state');
  } finally { dlg.remove(); }
  // the remembered fog: an optional list of region keys, checked on load
  const t = S.newState(3); t.stats.seen = ['e3', 'mars5'];
  const back = await Save.importFile(new File([await Save.exportBlob(t)], 'seen.gz'));
  eq(back.stats?.seen ?? back.state?.stats?.seen, ['e3', 'mars5'], 'explored regions survive a save');
});

test('sprites (map v2): every building and power kind has its own picture', async () => {
  const SP = await import('../ui/sprites.js');
  for (const id of BUILDING_IDS) ok(SP.SPRITE_IDS.includes(id), `${id} has no sprite`);
  const cv = document.createElement('canvas'); cv.width = 130; cv.height = 120;
  for (const id of BUILDING_IDS) SP.drawSprite(cv.getContext('2d'), id, { x: 7, y: 7, w: 116, h: 106 }, 500, 0);
});

test('scenes (map v2): every building kind has a place to stand', async () => {
  const SC = await import('../ui/scenes.js');
  for (const id of BUILDING_IDS) ok(SC.SCENE[id], `${id} has no scene`);
  const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 700;
  for (const id of BUILDING_IDS) SC.drawScene(cv.getContext('2d'), S.newState(2), id, 0, 1000, 700);
});

test('everything else (map v2): generated stars, planets, regions and galaxies open, and the Universe holds them', async () => {
  const M = await import('../ui/map.js');
  const s = S.newState(9); s.age = 7; s.prestige.systems = 1e6;
  eq(parentOf({ kind: 'galaxy' }, s), { kind: 'universe' }, 'the Galaxy sits in the Universe');
  eq(parentOf({ kind: 'gregion', gi: 0, si: 40, pi: 0, i: 3 }, s), { kind: 'gplanet', gi: 0, si: 40, pi: 0 }, 'a region backs out to its planet');
  eq(parentOf({ kind: 'gplanet', gi: 3, si: 40, pi: 0 }, s), { kind: 'star', gi: 3, si: 40 }, 'a planet backs out to its star');
  eq(parentOf({ kind: 'star', gi: 3, si: 40 }, s), { kind: 'ogalaxy', gi: 3 }, 'a star backs out to its galaxy');
  ok(!parentOf({ kind: 'universe' }, s), 'nothing above the Universe yet');
  const dlg = document.createElement('dialog');
  dlg.innerHTML = '<nav data-map-crumbs></nav><canvas width="400" height="300"></canvas><aside data-map-side></aside>';
  document.body.append(dlg);
  try {
    const before = S.fingerprint(s), map = startMap(dlg, () => s);
    const u = map.show({ kind: 'universe' });
    ok(u.includes('milkyway') && u.length > 300, `the Universe has ${u.length} galaxies`);
    ok(map.show({ kind: 'star', gi: 0, si: 40 }).includes('p0'), 'a generated star has planets');
    ok(map.show({ kind: 'gplanet', gi: 0, si: 40, pi: 0 }).length > 0, 'a generated planet shows regions');
    ok(map.show({ kind: 'gregion', gi: 0, si: 40, pi: 0, i: 0 }).every((k) => /^lm\d/.test(k)), 'a generated region is wild');
    ok(map.show({ kind: 'ogalaxy', gi: 5 }).join() === 'core', 'another galaxy’s stars wait until you zoom in');
    map.zoom(2); ok(map.show({ kind: 'ogalaxy', gi: 5 }).length > 100, 'zoomed in, its stars are there');
    eq(S.fingerprint(s), before, 'looking changed the state');
  } finally { dlg.remove(); }
});

test('the specialization trees: a keystone you can no longer buy isn’t counted in “owned” or “to buy”', async () => {
  const { startTreeView } = await import('../ui/treeview.js');
  const f = await (await fetch(new URL('../../../recursion.html', import.meta.url))).text();
  const holder = document.createElement('div'); holder.innerHTML = f.slice(f.indexOf('<dialog id="trees"'), f.indexOf('</dialog>', f.indexOf('<dialog id="trees"')) + 9);
  const dlg = holder.firstElementChild; dlg.id = 'trees-test'; document.body.append(dlg);
  try {
    const total = (s) => { const tv = startTreeView(dlg, () => s); tv.open('knowledge'); const m = dlg.querySelector('.tv-have')?.textContent.match(/(\d+)\/(\d+) owned/); dlg.close(); return m && [+m[1], +m[2]]; };
    const s = S.newState(4); s.prestige.distills = 1; s.prestige.knowledgeAll = 1;
    const before = total(s);
    ok(before, 'the tree shows an owned count');
    s.prestige.tree = ['c_k1'];
    eq(total(s), [1, before[1] - 1], 'owning one keystone leaves its pair out of the total');
  } finally { dlg.remove(); }
});

test('the map: a zoom keeps the point under the pointer, and a double-click near a small mark goes in', async () => {
  const { startMap } = await import('../ui/map.js');
  const s = S.newState(9); s.age = 7; s.b.laptop = 30;
  for (const [cw, ch] of [[563, 529], [500, 700], [1000, 500]]) {
    const dlg = document.createElement('dialog'); dlg.innerHTML = `<nav data-map-crumbs></nav><canvas width="${cw}" height="${ch}"></canvas><aside data-map-side></aside>`; document.body.append(dlg); dlg.show();
    try {
      const map = startMap(dlg, () => s, { still: () => true });
      for (const lv of [{ kind: 'region' }, { kind: 'galaxy' }]) for (const [sx, sy] of [[cw * 0.1, ch * 0.15], [cw * 0.85, ch * 0.8], [cw * 0.02, ch * 0.5]]) {
        map.show(lv); map.zoom(1);
        for (let k = 0; k < 7; k++) { const a = map.toWorld(sx, sy); map.zoomAt(sx, sy, 1.15); const b = map.toWorld(sx, sy); if (a.x >= 0 && a.x <= 1000 && a.y >= 0 && a.y <= 700) ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.01, `${cw}×${ch} ${lv.kind}: the point under the pointer stays put`); }
      }
      const key = map.show({ kind: 'earth' }).find((k) => k === 'home' || /^reg\d/.test(k)); map.zoom(1);
      const p = key && map.toScreen(key), cv = dlg.querySelector('canvas'), b = cv.getBoundingClientRect();
      ok(p, 'a lit region faces us');
      cv.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: b.left + p.x + 9, clientY: b.top + p.y - 7 }));
      eq(map.level().kind, 'region', `${cw}×${ch}: a double-click a few pixels off a region mark goes into it`);
    } finally { dlg.remove(); }
  }
});

test('looking at the map changes nothing in the game', async () => {
  const f = await (await fetch(new URL('../../../recursion.html', import.meta.url))).text();
  ok(f.includes('id="map"') && f.includes('id="dmap"'), 'the map dialog or its button is missing');
  const dlg = document.createElement('dialog');
  dlg.innerHTML = '<nav data-map-crumbs></nav><canvas width="400" height="300"></canvas><aside data-map-side></aside>';
  document.body.append(dlg);
  try {
    for (const age of [1, 2, 4]) {
      const s = S.newState(77); s.age = age;
      for (const id of ['oldlaptop', 'laptop', 'rack', 'datacenter', 'grid', 'solar', ...(age >= 4 ? ['orbitaldc'] : [])]) s.b[id] = 30;
      const before = S.fingerprint(s), map = startMap(dlg, () => s);
      const earth = map.show({ kind: 'earth' });
      ok(earth.includes('home') && (age < 4 || earth.includes('orbit')), `age ${age}: earth shows ${earth}`);
      ok(map.show({ kind: 'region' }).includes('datacenter'), 'the region has no data center plot');
      map.show({ kind: 'facility', id: 'datacenter' });
      eq(S.fingerprint(s), before, `age ${age}: drawing the map changed the state`);
    }
    // the outer levels: open with their ages, and every level draws (and still changes nothing)
    ok(!parentOf({ kind: 'earth' }, S.newState(1)), 'the Solar System is open before the Orbital Age');
    const s = S.newState(5); s.age = 7; s.settled = ['mars', 'titan'];
    Object.assign(s.b, { marsfab: 12, titanlab: 3, starhive: 5, orbitaldc: 9 }); s.lagN = { marsfab: 10, titanlab: 1 };
    Object.assign(s.prestige, { ring: 3, swarm: 25, layers: 1, systems: 1e6, bh: 6 });
    const before = S.fingerprint(s), map = startMap(dlg, () => s);
    eq(parentOf({ kind: 'earth' }, s), { kind: 'system' }, 'Earth sits in the Solar System');
    eq(parentOf({ kind: 'system' }, s), { kind: 'galaxy' }, 'Sol sits in the Galaxy');
    eq(parentOf({ kind: 'facility', id: 'marsfab' }, s), { kind: 'wregion', w: 'mars' }, 'a Mars Foundry is on Mars');
    const sys = map.show({ kind: 'system' });
    ok(['sun', 'earth', 'mars', 'mercury', 'europa', 'titan'].every((k) => sys.includes(k)), `the Solar System shows ${sys}`);
    ok(map.show({ kind: 'galaxy' }).join() === 'sol,core,bh,hives', 'the Galaxy shows Sol, the core, the black hole and the hives');
    ok(map.show({ kind: 'world', w: 'mars' }).includes('colony'), 'Mars has no colony');
    ok(map.show({ kind: 'wregion', w: 'mars' }).includes('marsfab'), 'the Mars colony has no Foundry plot');
    map.show({ kind: 'facility', id: 'marsfab' });
    eq(S.fingerprint(s), before, 'drawing the outer levels changed the state');
    ok(litStars(0) === 0 && litStars(1e11) === 1400 && litStars(1e5) > litStars(1e3), 'lit stars follow the systems you hold');
  } finally { dlg.remove(); }
});

test('the world: stages follow what you build, a distill starts them over, and its traces stay', () => {
  const s = S.newState(11);
  ok(world(s).id === 'I.a', `a new game starts at ${world(s).id}`);
  s.b.laptop = 1; ok(world(s).id === 'I.b', `a gaming laptop: ${world(s).id}`);
  s.b.rack = 1; ok(world(s).id === 'I.c', `a server rack: ${world(s).id}`);
  s.b.datacenter = 1; ok(world(s).id === 'I.d', `a data center: ${world(s).id}`);
  s.age = 2; ok(world(s).id === 'II.a', `the AGI Age: ${world(s).id}`);
  s.b.factory = 1; ok(world(s).id === 'II.c', `a robotic factory: ${world(s).id}`);
  // every age's start is reached by reaching the age, and the ladder is in age order
  for (let a = 1; a <= 7; a++) { const t = S.newState(a); t.age = a; ok(world(t).age === a, `age ${a} starts at ${world(t).id}`); }
  LADDER.forEach(([id, age], i) => ok(i === 0 || age >= LADDER[i - 1][1], `${id} is out of order`));
  // a distill: the world replays from the start, and leaves a Knowledge seed
  const d = S.newState(12); d.b.rack = 1; d.prestige.knowledgeAll = 5; d.prestige.distills = 1;
  const w = world(d); d.b = {}; ok(world(d).id === 'I.a', 'after a distill the world starts over');
  ok(w.seeds > 0 && world(d).seeds === w.seeds, 'Knowledge seeds stay');
  d.prestige.shardsAll = 3; ok(world(d).shards > 0, 'Shards leave crystals');
  // creatures' windows are real stages
  for (const [id, sp] of Object.entries(SPECIES)) ok(stageIndex(sp.from) >= 0 && (sp.to == null || stageIndex(sp.to) > stageIndex(sp.from)), `${id}'s window`);
  for (const [id, sc] of Object.entries(SCENERY)) ok(stageIndex(sc.from) >= 0 && (sc.to == null || stageIndex(sc.to) > stageIndex(sc.from)), `the ${id} scenery's window`);
  // every stage of every age brings something new to the gutters or the frames
  const brings = (id) => Object.values(SPECIES).some((sp) => sp.from === id) || Object.values(SCENERY).some((sc) => sc.from === id) || FRAMES.some((f) => f.from === id);
  ok(STAGE_IDS.filter((id) => !brings(id)).length <= 4, `stages that change nothing: ${STAGE_IDS.filter((id) => !brings(id))}`);
  for (const f of FRAMES) ok(stageIndex(f.from) >= 0, `the ${f.name} frame's stage`);
});

test('the frames stay on the cards’ edges: never where text can be', () => {
  // rendered for real, so the measured box is what the page would draw
  const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-9999px;top:0'; document.body.append(host);
  try {
    for (const f of FRAMES) for (const [w, h] of [[360, 220], [700, 120], [330, 900]]) for (const which of ['tlr', 'lrb', 'tlrb']) {
      host.innerHTML = frameSvg(f, w, h, which);
      for (const el of host.querySelectorAll('path, g')) {
        if (el.tagName === 'g' && el.querySelector('g')) continue;
        const b = el.getBBox(), m = el.getCTM?.() ? el.getBBox() : b;
        // corners of the box, in the svg's coordinates, through the element's own transform
        const svg = host.querySelector('svg'), ctm = el.getCTM(), sc = svg.getCTM();
        const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => { const p = new DOMPoint(x, y).matrixTransform(sc.inverse().multiply(ctm)); return [p.x - OUT, p.y - OUT]; });
        // inside the text area means more than IN px in from every edge the card shows, away from its 16 px corners
        for (const [x, y] of pts) {
          const inX = x > IN && x < w - IN, inY = y > IN && y < h - IN;
          const nearCorner = (x < 16 || x > w - 16) && (y < 16 || y > h - 16);
          ok(!(inX && inY) || nearCorner, `${f.name} frame (${w}×${h}, ${which}) reaches into the card at ${x.toFixed(1)}, ${y.toFixed(1)}`);
        }
      }
    }
  } finally { host.remove(); }
});

test('Auto-specialize levels an infinite node you never clicked once its path is open, and the Specialize dot shows what you can buy', () => {
  const s = S.newState(5), P = s.prestige;
  P.knowledge = P.knowledgeAll = 1e4;
  ok(S.treeReady(s), 'Knowledge to spend: the dot shows');
  for (const id of ['i1', 'i2', 'i3', 'i4']) eq(S.treeBuy(s, id), null, id);
  ok(!P.tree.includes('i5'), 'Better curricula never bought by hand');
  s.multi.folds = 1; s.auto.tree = true; S.advance(s, 5, 1);   // (a fold opens every automation)
  ok(P.tree.includes('i5') && P.lv.i5 >= 1, `auto-specialize didn’t start on it: ${JSON.stringify(P.lv)}`);
  P.knowledge = 0; ok(!S.treeReady(s), 'nothing affordable: no dot');
  // a remembered level far out of reach (a Conjecture remembers home's hundreds) doesn't hold up the cheaper ones
  for (const id of ['c1', 'c2', 'c3', 'c4', 'n1', 'n2', 'n3', 'n4']) { P.knowledge = 1e4; eq(S.treeBuy(s, id), null, id); }
  P.knowledge = 1e4; eq(S.treeBuy(s, 'c5'), null); P.memory = [...P.tree]; P.memLv = { c5: 300 };
  const n5 = P.lv.n5 ?? 0; P.knowledge = 1e5; S.advance(s, 3, 1);
  ok((P.lv.n5 ?? 0) > n5, `Fresh data wasn’t levelled while c5 waited for level 300: ${JSON.stringify(P.lv)}`);
});
test('Auto-specialize remembers through a Migration, a Singularity before the Shards are back, and a fold; then levels', () => {
  const s = S.newState(5), P = s.prestige;
  s.auto.tree = true;
  P.knowledge = P.knowledgeAll = 1e9; P.shards = P.shardsAll = 1e4;
  for (const id of ['c1', 'c2', 'c3', 'c4', 'c5', 'c5', 'c5', 'x1', 'x2', 'x3', 'x4', 'x5', 'x5']) eq(S.treeBuy(s, id), null, id);
  s.tech.push('solarmind'); P.shardsAll = 1e6; eq(S.greatMigration(s), null);   // (each reset starts the run over: the tech again)
  s.tech.push('asi'); P.knowledgeAll = 1e12; P.knowledge = 0; eq(S.singularity(s), null);   // before any Shard node is back
  ok(s.prestige.memory.includes('x5') && s.prestige.memLv.x5 === 2, 'a Singularity forgot the Shard nodes');
  s.tech.push('localmind'); s.stats.computeCycle = 1e300; eq(S.fold(s, 'uk', []), null);
  const Q = s.prestige;
  ok(Q.memory.includes('c5') && Q.memLv.c5 === 3 && Q.memLv.x5 === 2, `a fold forgot the tree: ${JSON.stringify(Q.memLv)}`);
  Q.knowledge = Q.knowledgeAll = 1e6; Q.shards = Q.shardsAll = 300;
  S.advance(s, 40, 1);
  for (const id of ['c4', 'c5', 'x4', 'x5']) ok(Q.tree.includes(id), `${id} wasn’t rebought`);
  ok(Q.lv.c5 > 3 && Q.lv.x5 > 2, `levelled nodes weren’t raised with what was left: ${JSON.stringify(Q.lv)}`);
  ok(S.nodeCost(s, 'c5') > Q.knowledge && S.nodeCost(s, 'x5') > Q.shards, 'something affordable was left unspent');
  eq(Save.validateState(s), null);
  // Auto-decide's answers outlast a fold too
  s.events.last.ev_test = 1; s.tech.push('localmind'); s.stats.computeCycle = 1e300; s.prestige.knowledge = 0;
  eq(S.fold(s, 'uk', []), null); eq(s.events.last.ev_test, 1, 'a fold forgot the event answers');
});

test('Max buys everything you can afford (past the old 1,000 limit), and the save stays valid', () => {
  const s = S.newState(9);
  s.res.compute = 1e300;
  const n = S.maxAfford(s, 'oldlaptop');
  ok(n > 1000, `Max stopped at ${n}`);
  eq(S.buy(s, 'oldlaptop', 'max'), null);
  eq(s.b.oldlaptop, n);
  eq(Save.validateState(s), null);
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
