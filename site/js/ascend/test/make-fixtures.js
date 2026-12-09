// make-fixtures.js: builds a set of real exports from the CURRENT engine, for the save-compatibility
// tests. Run it in a browser console on the site when VERSION or CONTENT_VERSION changes:
//   const F = await import('/js/ascend/test/make-fixtures.js'); const out = await F.make();
// then save each out[i].base64 as test/fixtures/<out[i].file> and add out[i].entry to manifest.json.
// Never overwrite or delete an existing fixture: they're the history every future version must load.
import * as S from '../engine/sim.js';
import { exportBlob } from '../engine/save.js';
import { run, REASONABLE, NEGLECT } from './bot.js';
import { TEMPLATES, fromTemplate } from '../ui/rules-editor.js';

// what a loader must preserve, whatever migrations do to coordinates or layout
export function summary(s) {
  const types = {};
  for (const b of s.b) types[b.type] = (types[b.type] ?? 0) + 1;
  return {
    name: s.name, seed: s.seed, t: s.t, age: s.age, pop: s.pop.n, won: Object.keys(s.won).length,
    buildings: types, off: s.b.filter((b) => !b.on).length, burning: s.b.filter((b) => b.fire).length,
    tech: [...s.research.done].sort(), current: s.research.current,
    res: Object.fromEntries(Object.entries(s.res).map(([k, v]) => [k, Math.round(v * 1000) / 1000])),
    rules: s.rules.map((r) => r.name), prio: { ...s.prio }, log: s.log.length,
    // added with save v3; older fixtures don't record these, and tests compare only what's recorded
    ...(s.events ? { event: s.events.active?.id ?? null, events: s.events.history.length, mods: (s.mods ?? []).length } : {}),
    // added with save v4
    ...(s.combat ? { raids: s.options.raids, units: s.units.length, fights: s.combat.history.length, fighting: !!s.combat.raid, rally: !!s.combat.rally } : {}),
    // added with save v5
    ...(s.story ? { founder: s.founder.name, gender: s.founder.gender, calling: s.story.calling, faith: s.story.faith, chapters: s.story.done.length, visited: s.story.sites.filter((o) => o.visited).length } : {}),
  };
}

function scenarios() {
  const out = [];
  out.push(['fresh', S.newGame({ seed: 101, name: 'Fresh Start' })]);

  const mid = run(4242, 150, REASONABLE, 999).s;
  mid.name = 'Midgame With Rules';
  for (const t of TEMPLATES.slice(0, 3)) { const r = fromTemplate(mid, t); r.id = `fx-${t.name.length}`; if (mid.rules.length < 3 + (mid.research.done.includes('ledgers') ? 3 : 0)) mid.rules.push(r); }
  S.tick(mid, 48);
  out.push(['midgame', mid]);

  const won = run(77, 200, REASONABLE, 999).s;
  won.name = 'Age One Complete';
  out.push(['won', won]);

  const crisis = run(9, 45, NEGLECT, 999).s;
  crisis.name = 'Hungry Summer';
  out.push(['crisis', crisis]);

  // awkward data: unicode and markup in the name, switched-off and burning buildings, overrides
  const edge = run(31337, 70, REASONABLE, 999).s;
  if (edge.events) for (let i = 0; i < 24 * 60 && !edge.events.active; i++) S.tick(edge, 1);   // saved mid-decision
  edge.name = 'Ñandú 🏔️ <b>&"quotes"</b>';
  edge.b.find((b) => b.type === 'forager' || b.type === 'farm').on = false;
  const wooden = edge.b.find((b) => b.type === 'hut'); if (wooden) wooden.fire = 6;
  edge.prio.quarry = 1; edge.prio.scholar = 5;
  edge.research.done.push('records');
  edge.rules.push({ id: 'fx-edge', name: 'Edge “rule” ✓', on: false, when: { kind: 'season', is: 'winter' }, and: { kind: 'stat', stat: 'foodDays', op: '>', value: 2.5 }, then: [{ do: 'notify', text: 'Snow & ice <again>' }, { do: 'power', type: 'woodcutter', on: true }] });
  if (edge.founder) {
    edge.founder.name = 'Ñoël “Bright” & Sons 🌟';   // awkward but legal: the game strips < > itself
    edge.founder.gender = 'person';
    edge.story.aff = { hand: 61, veil: 58, ash: 12 };
    edge.story.calling = 'runesmith'; edge.story.path = ['founder', 'tinker', 'smith', 'runesmith']; edge.story.faith = 'green';
    edge.story.flags = { hybridOffered: true, crossroads1: true, robbedBarrow: true };
    for (const o of edge.story.sites) { o.seen = true; o.visited = o.kind !== 'machine'; }
  }
  out.push(['edge', edge]);

  // save v4 and later: a town saved in the middle of a raid, with units on the map, and a peaceful one
  if (S.VERSION >= 4) {
    const battle = run(77, 150, REASONABLE, 999).s;
    battle.name = 'Battle at the Ford';
    for (let i = 0; i < 24 * 200 && !(battle.combat.raid && !battle.combat.raid.wolves && battle.units.some((u) => u.kind === 'raider')); i++) {
      S.tick(battle, 1);
      if (battle.events.active) S.command(battle, { do: 'choose', i: 0 });
    }
    S.tick(battle, 3);   // a few hours into the fight
    out.push(['battle', battle]);
    const calm = run(2024, 120, REASONABLE, 999, true, 'off').s;
    calm.name = 'Quiet Valley';
    calm.combat.rally = { x: calm.b[0].x + 2.5, y: calm.b[0].y + 0.5 };
    out.push(['peaceful', calm]);
  }

  // save v5 and later: a story in progress, saved with a chapter waiting for an answer
  if (S.VERSION >= 5) {
    const tale = run(9, 160, REASONABLE, 999).s;
    tale.name = 'Midway Through Act One';
    tale.founder = { name: 'Mira', gender: 'woman', look: { build: 0, skin: 3, face: 1, hair: 5, hairColor: 5, beard: 0, eyes: 3, cloth: 6, accent: 2 } };
    for (let i = 0; i < 24 * 120 && !(tale.events.active && tale.events.active.id.startsWith('story:')); i++) { S.tick(tale, 1); if (tale.events.active && !tale.events.active.id.startsWith('story:')) S.command(tale, { do: 'choose', i: 0 }); }
    out.push(['story', tale]);
  }
  return out;
}

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };

export async function make(today = new Date().toISOString().slice(0, 10)) {
  const res = [];
  for (const [id, s] of scenarios()) {
    const file = `v${S.VERSION}-${S.CONTENT_VERSION}-${id}.ascend.json.gz`;
    const bytes = new Uint8Array(await (await exportBlob(s)).arrayBuffer());
    res.push({ file, base64: b64(bytes), entry: { file, version: S.VERSION, content: S.CONTENT_VERSION, made: today, scenario: id, fingerprint: S.fingerprint(s), expect: summary(s) } });
  }
  // one uncompressed export too: the importer accepts plain JSON envelopes
  const plain = res[0];
  const json = new TextDecoder().decode(new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(plain.base64), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
  const pfile = plain.file.replace('.json.gz', '.json').replace('-fresh', '-fresh-plain');
  res.push({ file: pfile, base64: btoa(unescape(encodeURIComponent(json))), entry: { ...plain.entry, file: pfile, scenario: 'fresh-plain' } });
  return res;
}
