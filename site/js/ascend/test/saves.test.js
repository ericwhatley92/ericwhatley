// saves.test.js: the save/export/import compatibility suite. Every save ever exported must keep
// loading, so this runs every historical fixture in test/fixtures through today's importer, plus
// unit tests for corruption, tampering, migrations, validation and determinism.
// Run it at /js/ascend/test/ (the runner page) or: (await import('/js/ascend/test/saves.test.js')).run()
import * as S from '../engine/sim.js';
import * as Save from '../engine/save.js';
import { summary } from './make-fixtures.js';
import { run as bot, REASONABLE } from './bot.js';
import { LAND } from '../engine/world.js';
import { RESOURCE_IDS } from '../content/resources.js';
import * as SET from '../ui/settings.js';

const BASE = new URL('./fixtures/', import.meta.url);
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
function eq(a, b, msg) { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${msg ?? 'not equal'}\n  got:      ${x.slice(0, 300)}\n  expected: ${y.slice(0, 300)}`); }
function ok(v, msg) { if (!v) throw new Error(msg ?? 'expected true'); }
async function rejects(p, re, msg) {
  try { await p; } catch (e) { if (re && !re.test(e.message)) throw new Error(`${msg ?? 'wrong error'}: “${e.message}” doesn’t match ${re}`); return e; }
  throw new Error(msg ?? 'expected an error, but it succeeded');
}
const fileOf = (bytes, name = 'x.ascend.json.gz') => new File([bytes], name);
const gunzip = async (blob) => new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const gzip = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
const enc = (t) => new TextEncoder().encode(t), dec = (b) => new TextDecoder().decode(b);
async function sha(text) { const d = await crypto.subtle.digest('SHA-256', enc(text)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
// a hand-made export around any state, for crafting bad saves
async function envelope(state, over = {}) {
  const body = typeof state === 'string' ? state : JSON.stringify(state);
  return enc(JSON.stringify({ format: Save.FORMAT, version: state.v ?? S.VERSION, content: S.CONTENT_VERSION, savedAt: '2026-01-01T00:00:00Z', checksum: await sha(body), state: body, ...over }));
}
function healthy(s, label) {
  ok(!Save.validateState(s), `${label}: invalid after load (${Save.validateState(s)})`);
  S.tick(s, 24 * 10);
  ok(!Save.validateState(s), `${label}: invalid after ten more days (${Save.validateState(s)})`);
  ok(RESOURCE_IDS.every((r) => Number.isFinite(s.res[r])) && Number.isFinite(s.pop.health), `${label}: NaN after ten more days`);
}

// ── 1. every historical fixture still imports
let manifest = null;
async function getManifest() { manifest ??= await (await fetch(new URL('manifest.json', BASE), { cache: 'no-store' })).json(); return manifest; }
async function fixture(f) { return fileOf(new Uint8Array(await (await fetch(new URL(f.file, BASE), { cache: 'no-store' })).arrayBuffer()), f.file); }

test('the manifest lists fixtures and every file exists', async () => {
  const m = await getManifest();
  ok(m.fixtures.length >= 6, 'expected at least the six v1 fixtures');
  for (const f of m.fixtures) ok((await fetch(new URL(f.file, BASE), { method: 'HEAD', cache: 'no-store' })).ok, `missing ${f.file}`);
});
test('there is a fixture for the current save version and content version', async () => {
  const m = await getManifest();
  ok(m.fixtures.some((f) => f.version === S.VERSION), `No fixture for save version ${S.VERSION}. Generate one with test/make-fixtures.js and add it; never replace older ones.`);
  ok(m.fixtures.some((f) => f.content === S.CONTENT_VERSION), `No fixture for content ${S.CONTENT_VERSION}. Generate one with test/make-fixtures.js.`);
});
test('fixture versions only go up, and none is from the future', async () => {
  const m = await getManifest();
  ok(m.fixtures.every((f) => f.version <= S.VERSION), 'a fixture claims a newer version than this code');
  for (let v = 1; v <= S.VERSION; v++) ok(m.fixtures.some((f) => f.version === v), `no fixture for version ${v}: its history is missing`);
});
export async function fixtureTests() {
  const m = await getManifest();
  for (const f of m.fixtures) {
    test(`fixture ${f.file} imports, keeps its contents, and runs`, async () => {
      const s = await Save.importFile(await fixture(f));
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
  const a = bot(4242, 60, REASONABLE, 999).s;
  const b = await Save.importFile(fileOf(await (await Save.exportBlob(a)).arrayBuffer()));
  eq(S.fingerprint(b), S.fingerprint(a));
  S.tick(a, 24 * 30); S.tick(b, 24 * 30);
  eq(S.fingerprint(b), S.fingerprint(a), 'diverged after import');
});
test('exports are gzip and carry format, version and checksum', async () => {
  const s = S.newGame({ seed: 5, name: 'x' });
  const blob = await Save.exportBlob(s), bytes = new Uint8Array(await blob.arrayBuffer());
  eq([bytes[0], bytes[1]], [0x1f, 0x8b], 'not gzip');
  const env = JSON.parse(dec(await gunzip(blob)));
  eq([env.format, env.version, env.content], [Save.FORMAT, S.VERSION, S.CONTENT_VERSION]);
  eq(env.checksum, await sha(env.state));
});
test('an uncompressed export imports too', async () => {
  const s = S.newGame({ seed: 6, name: 'plain' });
  eq(S.fingerprint(await Save.importFile(fileOf(await envelope(s), 'x.json'))), S.fingerprint(s));
});
test('unicode and markup in names survive', async () => {
  const s = S.newGame({ seed: 7, name: 'Ñandú 🏔️ <img src=x onerror=alert(1)> "q" \\ ’' });
  eq((await Save.importFile(fileOf(await (await Save.exportBlob(s)).arrayBuffer()))).name, s.name);
});
test('a large late-game save round-trips', async () => {
  const s = bot(77, 400, REASONABLE, 999).s;
  const blob = await Save.exportBlob(s);
  ok(blob.size < 200_000, `export is ${blob.size} bytes`);
  eq(S.fingerprint(await Save.importFile(fileOf(await blob.arrayBuffer()))), S.fingerprint(s));
});

// ── 3. damage and tampering are caught with a useful message
test('a changed state fails the checksum', async () => {
  const s = S.newGame({ seed: 8 });
  const env = JSON.parse(dec(await gunzip(await Save.exportBlob(s))));
  env.state = env.state.replace('"n":8', '"n":9');
  await rejects(Save.importFile(fileOf(enc(JSON.stringify(env)))), /checksum/);
});
test('a truncated gzip file is rejected', async () => {
  const bytes = new Uint8Array(await (await Save.exportBlob(S.newGame({ seed: 9 }))).arrayBuffer());
  await rejects(Save.importFile(fileOf(bytes.slice(0, bytes.length >> 1))));
});
test('random corruption never loads a broken state', async () => {
  const good = new Uint8Array(await (await Save.exportBlob(bot(4242, 30, REASONABLE, 999).s)).arrayBuffer());
  let seed = 12345; const r = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 60; i++) {
    const bad = good.slice(); const flips = 1 + Math.floor(r() * 4);
    for (let k = 0; k < flips; k++) bad[10 + Math.floor(r() * (bad.length - 10))] ^= 1 << Math.floor(r() * 8);
    try { const s = await Save.importFile(fileOf(bad)); ok(!Save.validateState(s), 'corrupt file loaded an invalid state'); }
    catch (e) { ok(e instanceof Error && e.message.length > 5, `unhelpful error: ${e}`); }
  }
});
test('not-a-save files are rejected clearly', async () => {
  await rejects(Save.importFile(fileOf(enc('hello'))), /valid JSON/);
  await rejects(Save.importFile(fileOf(enc('{"format":"something-else","state":"{}"}'))), /Not an ASCEND save/);
  await rejects(Save.importFile(fileOf(enc('[]'))), /Not an ASCEND save/);
  await rejects(Save.importFile(fileOf(await gzip(enc('not json inside')))), /valid JSON/);
  await rejects(Save.importFile(fileOf(new Uint8Array(0))), /valid JSON/);
  await rejects(Save.importFile(fileOf(new Uint8Array(20_000_001))), /too large/);
});
test('a save from a newer version asks for a reload instead of guessing', async () => {
  const s = S.newGame({ seed: 10 }); s.v = S.VERSION + 1;
  await rejects(Save.importFile(fileOf(await envelope(s, { version: S.VERSION + 1 }))), /newer version/);
});

// ── 4. validation catches states that would break the game
const broken = {
  'unknown building': (s) => { s.b.push({ id: 999, type: 'spaceport', x: 20, y: 15, on: true }); },
  'building off the map': (s) => { s.b[0].x = 500; },
  'two buildings on one tile': (s) => { s.b.push({ ...s.b[0], id: 998 }); },
  'duplicate ids': (s) => { s.b.push({ ...s.b[0], x: s.b[0].x + 1 }); },
  'no town hall': (s) => { s.b = []; },
  'NaN resource': (s) => { s.res.food = NaN; },
  'missing resource': (s) => { delete s.res.stone; },
  'negative resource': (s) => { s.res.wood = -50; },
  'fractional population': (s) => { s.pop.n = 8.5; },
  'unknown technology': (s) => { s.research.done.push('warp'); },
  'unknown current research': (s) => { s.research.current = 'warp'; },
  'bad rule': (s) => { s.rules.push({ id: 'x', name: 'x', on: true, when: { kind: 'res', res: 'gold', op: '<', value: 1 }, then: [{ do: 'notify', text: 'x' }] }); },
  'rule with a script action': (s) => { s.rules.push({ id: 'x', name: 'x', on: true, when: { kind: 'season', is: 'winter' }, then: [{ do: 'eval', code: 'alert(1)' }] }); },
  'map size mismatch': (s) => { s.map.t.pop(); },
  'bad terrain': (s) => { s.map.t[3] = 42; },
  'forest out of range': (s) => { s.map.forest[3] = 7; },
  'bad age': (s) => { s.age = 99; },
  'missing random state': (s) => { delete s.rng; },
  'unknown active event': (s) => { s.events.active = { id: 'dragons', at: 0, expires: 99, ctx: {} }; },
  'missing events': (s) => { delete s.events; },
  'bad modifier': (s) => { s.mods.push({ key: 'farm', mul: 'lots', until: 9 }); },
  'unknown raid level': (s) => { s.options.raids = 'apocalypse'; },
  'unknown unit': (s) => { s.combat.raid = { id: 1, loot: {} }; s.units.push({ id: 1, kind: 'dragon', x: 3, y: 3, hp: 5, path: [] }); },
  'units with no fight going on': (s) => { s.units.push({ id: 1, kind: 'raider', x: 3, y: 3, hp: 5, path: [] }); },
  'unknown calling': (s) => { s.story.calling = 'astronaut'; },
  'unknown faith': (s) => { s.story.faith = 'cult'; },
  'affinity over 100': (s) => { s.story.aff.ash = 140; },
  'unknown chapter in the story': (s) => { s.story.done.push('epilogue-from-the-future'); },
  'founder with markup in the name': (s) => { s.founder.name = '<script>x</script>'; },
  'founder look out of range': (s) => { s.founder.look.hair = 99; },
  'founder gender unknown': (s) => { s.founder.gender = 'dragon'; },
  'site of an unknown kind': (s) => { s.story.sites.push({ kind: 'portal', x: 3, y: 3 }); },
  'NaN unit position': (s) => { s.combat.raid = { id: 1, loot: {} }; s.units.push({ id: 1, kind: 'raider', x: NaN, y: 3, hp: 5, path: [] }); },
};
for (const [name, breakIt] of Object.entries(broken)) {
  test(`validation rejects: ${name}`, async () => {
    const s = S.newGame({ seed: 11 }); breakIt(s);
    await rejects(Save.importFile(fileOf(await envelope(s))), /validation/);
  });
}

// ── 5. migrations
test('migrate walks a chain of versions in order', () => {
  const table = { 1: (s) => ({ ...s, v: 2, a: 1 }), 2: (s) => ({ ...s, v: 3, b: s.a + 1 }) };
  eq(Save.migrate({ v: 1 }, table, 3), { v: 3, a: 1, b: 2 });
});
test('a missing migration is an error, not a silent skip', () => {
  let err; try { Save.migrate({ v: 1 }, {}, 2); } catch (e) { err = e; }
  ok(/No migration from save version 1/.test(err?.message), 'expected a missing-migration error');
});
test('a migration that doesn’t advance the version is caught', () => {
  let err; try { Save.migrate({ v: 1 }, { 1: (s) => s }, 2); } catch (e) { err = e; }
  ok(/didn’t advance/.test(err?.message), 'expected a no-progress error');
});
test('a save without a version number is rejected', () => {
  let err; try { Save.migrate({}); } catch (e) { err = e; }
  ok(/no version/.test(err?.message), 'expected a no-version error');
});
test('every version below the current one has a migration', () => {
  for (let v = 1; v < S.VERSION; v++) ok(typeof Save.migrations[v] === 'function', `no migration from v${v}`);
});
test('v1 → v2 keeps the Age I valley tile for tile and moves buildings with it', async () => {
  const f = (await getManifest()).fixtures.find((x) => x.file === 'v1-age1.0-midgame.ascend.json.gz');
  const raw = JSON.parse(JSON.parse(dec(await gunzip(await fixture(f)))).state);
  const s = await Save.importFile(await fixture(f)), L = LAND[0];
  eq([s.map.w, s.map.h], [64, 40]);
  for (let y = 0; y < raw.map.h; y++) for (let x = 0; x < raw.map.w; x++) {
    const k = (L.y + y) * s.map.w + L.x + x;
    if (s.map.t[k] !== raw.map.t[y * raw.map.w + x] || s.map.forest[k] !== raw.map.forest[y * raw.map.w + x]) throw new Error(`tile ${x},${y} changed`);
  }
  raw.b.forEach((b, i) => eq([s.b[i].x, s.b[i].y], [b.x + L.x, b.y + L.y], `building ${b.type} moved wrongly`));
  for (const b of s.b) ok(!S.siteProblem({ ...s, b: [] }, 'hut', b.x, b.y)?.includes('opens in Age'), `${b.type} ended up outside the Age I land`);
});

test('v2 → v3 adds events and modifiers, and waits before the first event', async () => {
  const f = (await getManifest()).fixtures.find((x) => x.version === 2 && x.scenario === 'midgame');
  const s = await Save.importFile(await fixture(f));
  eq([s.events.active, s.events.history, s.mods], [null, [], []]);
  eq(s.events.next, f.expect.t + 240, 'first event should be ten days out');
});
test('an event decision is a command, so a game with events replays exactly', async () => {
  const play = (s) => { for (let d = 0; d < 200; d++) { S.tick(s, 24); if (s.events.active) S.command(s, { do: 'choose', i: d % 2 }); } return s; };
  const a = bot(77, 40, REASONABLE, 999).s;
  const b = await Save.importFile(fileOf(await (await Save.exportBlob(a)).arrayBuffer()));
  play(a); play(b);
  ok(a.events.history.length > 5, 'expected several events in 200 days');
  eq(S.fingerprint(b), S.fingerprint(a), 'diverged');
});
test('a save made mid-decision keeps the open event', async () => {
  const s = bot(31337, 40, REASONABLE, 999).s;
  for (let i = 0; i < 2000 && !s.events.active; i++) S.tick(s, 1);
  ok(s.events.active, 'no event came up');
  const back = await Save.importFile(fileOf(await (await Save.exportBlob(s)).arrayBuffer()));
  eq(back.events.active, s.events.active);
  eq(S.command(back, { do: 'choose', i: 99 }), 'That choice isn’t available.');
});

test('v3 → v4 adds raids (normal) with a quiet spell, and no units', async () => {
  const f = (await getManifest()).fixtures.find((x) => x.version === 3 && x.scenario === 'midgame');
  const s = await Save.importFile(await fixture(f));
  eq([s.options.raids, s.units, s.combat.raid, s.combat.rally], ['normal', [], null, null]);
  eq(s.combat.next, f.expect.t + 20 * 24);
});
test('a peaceful valley never sees a raid or a wolf', () => {
  const s = bot(31337, 400, REASONABLE, 999, true, 'off').s;
  eq([s.combat.history.length, s.units.length, s.combat.raid], [0, [].length, null]);
});
test('peaceful mode can be switched on mid-raid, and the raiders leave', () => {
  const s = bot(77, 150, REASONABLE, 999).s;
  for (let i = 0; i < 24 * 200 && !s.units.length; i++) { S.tick(s, 1); if (s.events.active) S.command(s, { do: 'choose', i: 0 }); }
  ok(s.units.length, 'no fight started');
  eq(S.command(s, { do: 'option', key: 'raids', value: 'off' }), null);
  S.tick(s, 1);
  eq([s.units.length, s.combat.raid], [0, null]);
  eq(S.command(s, { do: 'option', key: 'raids', value: 'zombies' }), 'Unknown option.');
});
test('a save made mid-battle replays the battle exactly', async () => {
  const f = (await getManifest()).fixtures.find((x) => x.scenario === 'battle');
  ok(f, 'no battle fixture');
  const a = await Save.importFile(await fixture(f)), b = await Save.importFile(await fixture(f));
  ok(a.units.length > 0, 'the battle fixture has no units');
  S.tick(a, 48); S.tick(b, 48);
  eq(S.fingerprint(a), S.fingerprint(b));
  eq(JSON.stringify(a.combat), JSON.stringify(b.combat));
});
test('the rally point must be on your own dry land', () => {
  const s = S.newGame({ seed: 14 });
  const h = s.b[0];
  eq(S.command(s, { do: 'rally', x: h.x + 1, y: h.y }), null);
  ok(s.combat.rally, 'rally not set');
  ok(S.command(s, { do: 'rally', x: 0, y: 0 }), 'rally outside the land should fail');
  eq(S.command(s, { do: 'rally' }), null); eq(s.combat.rally, null);
});

test('v4 → v5 gives older towns a Founder and starts Act I', async () => {
  const f = (await getManifest()).fixtures.find((x) => x.version === 4 && x.scenario === 'midgame');
  const s = await Save.importFile(await fixture(f));
  ok(s.founder && s.founder.name === 'Aren', 'no default Founder');
  eq([s.story.calling, s.story.faith, s.story.done], ['founder', null, []]);
  eq(s.story.sites.length, 3, 'expected three ancient sites');
  for (let i = 0; i < 24 * 3 && !s.events.active; i++) S.tick(s, 1);
  eq(s.events.active?.id, 'story:prologue', 'the prologue should open within a few days');
});
test('the story replays exactly, choices and all', async () => {
  const f = (await getManifest()).fixtures.find((x) => x.scenario === 'story');
  ok(f, 'no story fixture');
  const a = await Save.importFile(await fixture(f)), b = await Save.importFile(await fixture(f));
  ok(a.events.active?.id.startsWith('story:'), 'the story fixture should be saved mid-chapter');
  const play = (s) => { for (let d = 0; d < 150; d++) { S.tick(s, 24); if (s.events.active) S.command(s, { do: 'choose', i: d % 3 }); } };
  play(a); play(b);
  eq(S.fingerprint(a), S.fingerprint(b));
  eq(JSON.stringify(a.story), JSON.stringify(b.story));
});
test('visiting a site opens its chapter, and choices move affinity', () => {
  const s = S.newGame({ seed: 4242 });
  S.tick(s, 24); if (s.events.active) S.command(s, { do: 'choose', i: 2 });   // prologue: the Ash
  eq(s.story.aff.ash, 8);
  const o = s.story.sites.find((x) => x.kind === 'barrow');
  eq(S.command(s, { do: 'visit', x: o.x, y: o.y }), null);
  eq(s.events.active?.id, 'story:barrow');
  S.command(s, { do: 'choose', i: 0 });
  eq(s.story.aff.ash, 23);
  ok(S.command(s, { do: 'build', type: 'hut', x: o.x, y: o.y }), 'should not build on an ancient site');
});
test('a Calling changes how the town works (Tinker: tools wear slower)', () => {
  const run1 = (calling) => { const s = S.newGame({ seed: 3 }); s.res.tools = 50; s.story.calling = calling; s.b.push({ id: 99, type: 'forager', x: s.b[0].x + 2, y: s.b[0].y, on: true }); S.tick(s, 24 * 5); return s.res.tools; };
  ok(run1('tinker') > run1('founder'), 'tinker tools should last longer');
});
test('the Founder command cleans what it is given', () => {
  const s = S.newGame({ seed: 5 });
  S.command(s, { do: 'founder', founder: { name: '  <b>Bo</b>\u0007  ', gender: 'woman', look: { hair: 6, skin: 99 } } });
  eq([s.founder.name, s.founder.gender, s.founder.look.hair], ['bBo/b', 'woman', 6]);
  ok(s.founder.look.skin >= 0 && s.founder.look.skin < 8, 'skin should fall back to a valid value');
});
test('the Calling tree is whole: parents exist, every node is reachable', async () => {
  const { CALLINGS } = await import('../content/callings.js');
  for (const [id, c] of Object.entries(CALLINGS)) for (const p of c.parents) ok(CALLINGS[p], `${id} has a missing parent ${p}`);
  const seen = new Set(['founder']);
  for (let k = 0; k < 6; k++) for (const [id, c] of Object.entries(CALLINGS)) if (c.parents.some((p) => seen.has(p))) seen.add(id);
  eq(seen.size, Object.keys(CALLINGS).length, 'some Callings can never be reached');
});

// ── settings travel inside exports, outside the checksummed state
test('settings round-trip through an export', async () => {
  const st = SET.defaults(); st.graphics.people = false; st.audio.music = 0.2; st.game.autosave = 300;
  const s = S.newGame({ seed: 12 });
  const back = await Save.importFull(fileOf(await (await Save.exportBlob(s, st)).arrayBuffer()));
  eq(SET.sanitize(back.settings), st);
  eq(S.fingerprint(back.state), S.fingerprint(s), 'settings changed the game state');
});
test('saves without settings (every older export) import with none', async () => {
  for (const f of (await getManifest()).fixtures) eq((await Save.importFull(await fixture(f))).settings, null, f.file);
});
test('settings never need to match the checksum, and junk in them is cleaned', async () => {
  const s = S.newGame({ seed: 13 });
  const env = JSON.parse(dec(await gunzip(await Save.exportBlob(s, SET.defaults()))));
  env.settings = { graphics: { people: 'yes', smoke: false, evil: '<script>' }, audio: { master: 7, music: -1, sfx: NaN }, game: { autosave: 1 }, extra: { x: 1 } };
  const back = await Save.importFull(fileOf(enc(JSON.stringify(env))));
  const clean = SET.sanitize(back.settings), want = SET.defaults();
  want.graphics.smoke = false; want.audio.master = 1; want.audio.music = 0;
  eq(clean, want);
  env.settings = ['not', 'an', 'object'];
  eq((await Save.importFull(fileOf(enc(JSON.stringify(env))))).settings, null);
});
test('every setting in the schema has a valid default', () => {
  const d = SET.defaults();
  eq(SET.sanitize(d), d);
  eq(SET.sanitize(null), d); eq(SET.sanitize('x'), d);
});

// ── 6. browser storage
test('a slot saves, lists, loads and deletes', async () => {
  const s = bot(4242, 20, REASONABLE, 999).s, slot = `test-${Date.now()}`;
  await Save.saveSlot(slot, s);
  ok((await Save.listSlots()).some((x) => x.slot === slot), 'not listed');
  eq(S.fingerprint(await Save.loadSlot(slot)), S.fingerprint(s));
  eq((await Save.listSnapshots(slot)).length, 1, 'expected one recovery point');
  await Save.deleteSlot(slot);
  eq(await Save.loadSlot(slot), null, 'not deleted');
});
test('an old-version save in browser storage migrates on load', async () => {
  const f = (await getManifest()).fixtures.find((x) => x.version === 1 && x.scenario === 'edge');
  const v1 = JSON.parse(JSON.parse(dec(await gunzip(await fixture(f)))).state), slot = `test-old-${Date.now()}`;
  await Save.saveSlot(slot, v1);
  const s = await Save.loadSlot(slot);
  await Save.deleteSlot(slot);
  eq(s.v, S.VERSION); const got = summary(s); eq(Object.fromEntries(Object.keys(f.expect).map((k) => [k, got[k]])), f.expect);
});

// ── 7. rule blueprints
test('rule blueprints round-trip and reject anything invalid', async () => {
  const rules = [{ id: 'a', name: 'Warm', on: true, when: { kind: 'res', res: 'wood', op: '<', value: 50 }, then: [{ do: 'prio', type: 'woodcutter', p: 5 }] }];
  eq(await Save.importRules(new File([await Save.exportRules(rules).text()], 'r.json')), rules);
  await rejects(Save.importRules(new File(['{"format":"ascend-rules","rules":[{"id":"x","name":"x","when":{"kind":"stat","stat":"gold","op":"<","value":1},"then":[]}]}'], 'r.json')));
  await rejects(Save.importRules(new File(['{"rules":[]}'], 'r.json')), /blueprint/);
  await rejects(Save.importRules(new File(['nope'], 'r.json')), /JSON/);
});

export async function run(onResult = () => {}) {
  await fixtureTests();
  const results = [];
  for (const t of tests) {
    const t0 = performance.now();
    try { await t.fn(); results.push({ name: t.name, ok: true, ms: Math.round(performance.now() - t0) }); }
    catch (e) { results.push({ name: t.name, ok: false, error: e.message, ms: Math.round(performance.now() - t0) }); }
    onResult(results.at(-1));
  }
  return { passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok), total: results.length, results };
}
