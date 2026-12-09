// make-fixtures.js: builds real exports from the CURRENT engine, for the save-compatibility tests.
// Run it in a browser console on the site when VERSION or CONTENT_VERSION changes:
//   const F = await import('/js/recursion/test/make-fixtures.js'); const out = await F.make('YYYY-MM-DD');
// then write each out[i].base64 to test/fixtures/<out[i].file> and add out[i].entry to manifest.json
// (tools/recursion-fixture-server.py accepts PUT /__fixture/<file> for exactly this).
// Never overwrite or delete an existing fixture: they're the history every future version must load.
import * as S from '../engine/sim.js';
import { exportBlob } from '../engine/save.js';
import { run, REASONABLE, PRESTIGE } from './bot.js';

// what a loader must preserve. Extend additively when the format changes; older fixtures only
// compare the keys they recorded.
export function summary(s) {
  return {
    seed: s.seed, age: s.age, gen: s.gen, t: Math.round(s.t), playT: Math.round(s.playT),
    buildings: Object.values(s.b).reduce((a, n) => a + n, 0), tech: [...s.tech].sort(), policies: [...s.policies].sort(),
    compute: Number(s.res.compute.toPrecision(9)), computeAll: Number(s.stats.computeAll.toPrecision(9)),
    trust: Math.round(s.trust * 1000) / 1000, event: s.events.active, decided: s.events.done.length,
    distills: s.prestige.distills, knowledge: s.prestige.knowledge, knowledgeAll: s.prestige.knowledgeAll,
    tree: [...s.prestige.tree].sort(), levels: { ...s.prestige.lv }, ach: [...s.ach].sort(), seen: s.news.seen.length,
    auto: Object.keys(s.auto).filter((k) => s.auto[k] === true).sort(), won: s.won,
  };
}

function scenarios() {
  const out = [];
  out.push(['fresh', S.newState(101)]);
  const mid = run(102, 1500, REASONABLE).s;
  out.push(['midgame', mid]);
  // a run that has hit the data wall
  const wall = run(103, 2700, REASONABLE).s;
  out.push(['wall', wall]);
  // a player who hasn't answered the first event card yet
  out.push(['event-open', run(105, 1200, { ...REASONABLE, decide: false }).s]);
  // several distillations in, Age II, with eggs found and automation switched on
  const age2 = run(104, 4 * 3600, PRESTIGE).s;
  for (const e of ['konami', 'sudo', 'ticker']) S.egg(age2, e);
  for (const k of ['buy', 'train', 'research', 'power']) S.setAuto(age2, k, true);
  S.setAuto(age2, 'reserve', 20);
  for (let i = 0; i < 50; i++) S.step(age2);
  out.push(['age2-auto', age2]);
  // past the end of what's built: Recursive self-improvement done, then distilled again
  const won = run(2, 13 * 3600, PRESTIGE).s;
  out.push(['after-won', won]);
  return out;
}

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
export async function make(made = '') {
  const res = [];
  for (const [name, s] of scenarios()) {
    const blob = await exportBlob(s, name === 'age2-auto' ? { ticker: false, sci: true, calm: true } : null);
    const file = `v${S.VERSION}-${S.CONTENT_VERSION}-${name}.recursion.json.gz`;
    res.push({ file, base64: b64(new Uint8Array(await blob.arrayBuffer())), entry: { file, version: S.VERSION, content: S.CONTENT_VERSION, made, scenario: name, fingerprint: S.fingerprint(s), expect: summary(s) } });
    if (name === 'fresh') {
      const plain = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const pf = `v${S.VERSION}-${S.CONTENT_VERSION}-fresh-plain.recursion.json`;
      res.push({ file: pf, base64: b64(new Uint8Array(plain)), entry: { file: pf, version: S.VERSION, content: S.CONTENT_VERSION, made, scenario: 'fresh, uncompressed', fingerprint: S.fingerprint(s), expect: summary(s) } });
    }
  }
  return res;
}
