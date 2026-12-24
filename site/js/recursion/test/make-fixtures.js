// make-fixtures.js: builds real exports from the CURRENT engine, for the save-compatibility tests.
// Run it in a browser console on the site when VERSION or CONTENT_VERSION changes:
//   const F = await import('/js/recursion/test/make-fixtures.js'); const out = await F.make('YYYY-MM-DD');
// then write each out[i].base64 to test/fixtures/<out[i].file> and add out[i].entry to manifest.json
// (tools/recursion-fixture-server.py accepts PUT /__fixture/<file> for exactly this).
// Never overwrite or delete an existing fixture: they're the history every future version must load.
import * as S from '../engine/sim.js';
import { exportBlob } from '../engine/save.js';
import { run, REASONABLE, PRESTIGE } from './bot.js';
import { B } from '../engine/big.js';
import { HEIR_IDS } from '../content/attic.js';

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
    // v2 on
    ...(s.v >= 2 ? { up: [...s.up].sort(), align: Math.round(s.align * 1000) / 1000, sparks: s.stats.sparks, sings: s.prestige.sings, shards: s.prestige.shards, shardsAll: s.prestige.shardsAll } : {}),
    // v3 on
    ...(s.v >= 3 ? { materials: Number(s.res.materials.toPrecision(9)), ring: s.prestige.ring } : {}),
    // v4 on
    ...(s.v >= 4 ? { settled: [...s.settled].sort(), lagN: Object.fromEntries(Object.entries(s.lagN).map(([k, n]) => [k, Number(n.toPrecision(9))])), migrations: s.prestige.migrations, legacy: s.prestige.legacy, legacyAll: s.prestige.legacyAll } : {}),
    ...(s.v >= 5 ? { swarm: s.prestige.swarm, layers: s.prestige.layers } : {}),
    ...(s.v >= 6 ? { probes: s.prestige.probes, systems: Number(s.prestige.systems.toPrecision(9)), bh: Number(s.prestige.bh.toPrecision(9)) } : {}),
    ...(s.v >= 7 ? { reached: [...s.prestige.reached].sort(), ships: s.prestige.ships.map((x) => x.g).sort() } : {}),
    ...(s.v >= 8 ? { folds: s.multi.folds, uk: Number(s.multi.uk.toPrecision(9)), utree: [...s.multi.tree].sort(), worlds: s.multi.worlds.map((w) => `${w.seed}:${w.age}:${w.gal}:${w.focus}`) } : {}),
    ...(s.v >= 9 ? { keys: [...s.multi.keys] } : {}),
    ...(s.v >= 10 ? { axioms: s.trans.axioms, eras: s.trans.eras, laws: [...s.trans.active], known: [...s.trans.known].sort(), theorems: { ...s.trans.theorems }, atree: [...s.trans.tree].sort(), conj: s.trans.conj?.id ?? null } : {}),
    ...(s.v >= 11 ? { filaments: s.prestige.filaments, bek: s.prestige.bek, entropy: Number(s.cosmos.entropy.toPrecision(9)), dark: Math.round(s.cosmos.dark), ended: s.cosmos.ended, depth: s.trans.depth, endings: [...s.trans.endings] } : {}),
    // v12 on: the laptop inside (layer 6)
    ...(s.v >= 12 ? { inner: { share: s.trans.inner.share, age: s.trans.inner.age, runs: s.trans.inner.runs, crumbs: s.trans.inner.crumbs, tree: [...s.trans.inner.tree].sort(), laws: [...s.trans.inner.laws] } } : {}),
    // v13 on: after the heat death, and the Machine's Last Ages
    ...(s.v >= 13 ? { after: s.cosmos.after ? Math.round(s.cosmos.after.t) : null, lights: s.trans.lights, end: s.trans.machine.end } : {}),
    // v14 on: Grandma's Attic
    ...(s.v >= 14 ? { attic: { h: Number(s.trans.attic.h.toPrecision(9)), own: [...s.trans.attic.own].sort(), lv: { ...s.trans.attic.lv }, shelves: [...s.trans.attic.shelves], best: String(s.trans.attic.best) } } : {}),
  };
}

// play until a condition holds (checked every 10 minutes of play), so a scenario is what its name says
function until(seed, plan, cond, maxHours) {
  const s = S.newState(seed);
  for (let h = 0; h < maxHours * 6 && !cond(s); h++) run(seed, 600, { ...plan, state: s });
  if (!cond(s)) throw new Error(`seed ${seed} never reached the scenario`);
  return s;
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
  const age2 = until(104, PRESTIGE, (s) => s.age === 2 && s.prestige.distills >= 4, 12);
  for (const e of ['konami', 'sudo', 'ticker']) S.egg(age2, e);
  for (const k of ['buy', 'train', 'research', 'power']) S.setAuto(age2, k, true);
  S.setAuto(age2, 'reserve', 20);
  for (let i = 0; i < 50; i++) S.step(age2);
  out.push(['age2-auto', age2]);
  // v2: the Superintelligence Age, mid-run, with sparks caught and upgrades on the shelf
  const age3 = until(2, PRESTIGE, (s) => s.age === 3 && (s.b.oversight ?? 0) >= 1, 16);
  out.push(['age3', structuredClone(age3)]);
  // v3: the Orbital Age, with orbital hardware, a launch window passed, and the Ring's first segment
  const age4 = structuredClone(age3);
  for (const t of ['asi', 'launch']) if (!age4.tech.includes(t)) age4.tech.push(t);
  age4.age = 4; age4.ageT = age4.t;
  Object.assign(age4.res, { compute: 1e16, research: 1e13, capital: 1e13 });
  for (const id of ['orbitaldc', 'orbitaldc', 'orbitaldc', 'drones', 'lunarfab', 'lunarfab']) S.buy(age4, id);
  age4.res.materials = 1200;
  S.buildRing(age4);
  S.advance(age4, 900, 1);
  out.push(['age4-orbit', age4]);
  // v4: the Interplanetary Age, two worlds settled, colonies whose output is still arriving (light-lag)
  const age5 = structuredClone(age4);
  age5.prestige.ring = 5;
  Object.assign(age5.res, { compute: 1e30, research: 1e27, capital: 1e25, materials: 1.2e7 });
  S.research(age5, 'torch');
  for (const w of ['mars', 'mercury']) S.settle(age5, w);
  for (const id of ['marsfab', 'marsfab', 'sunforge']) S.buy(age5, id);
  S.advance(age5, 60, 1);
  out.push(['age5-worlds', age5]);
  // v5: the Stellar Age: a swarm catching some of the Sun's light, one Matrioshka layer, nodes running on it
  const age6 = structuredClone(age5);
  for (const w of ['europa', 'titan']) { age6.res.materials = 1e9; S.settle(age6, w); }
  Object.assign(age6.res, { research: 1e36, compute: 1e33, materials: 5e10 });
  S.research(age6, 'solarmind'); S.research(age6, 'stellar');
  for (let i = 0; i < 12; i++) S.launchSwarm(age6);
  S.buildLayer(age6);
  for (const id of ['starlifter', 'starlifter', 'shellnode']) S.buy(age6, id);
  S.advance(age6, 60, 1);
  out.push(['age6-stellar', age6]);
  // v6: the Cosmic Age: probes spreading, a black hole being fed, the new buildings
  const age7 = structuredClone(age6);
  Object.assign(age7.res, { research: 1e60, compute: 1e60, materials: 1e15 });
  for (let i = 0; i < 9; i++) S.launchSwarm(age7);
  for (let i = 0; i < 3; i++) S.buildLayer(age7);
  S.research(age7, 'stellarmind'); S.research(age7, 'probes');
  for (let i = 0; i < 3; i++) S.launchProbe(age7);
  S.makeBlackHole(age7); S.research(age7, 'ancestors');
  for (const id of ['starhive', 'bhcore', 'simciv']) S.buy(age7, id);
  S.advance(age7, 60, 1); S.feedBlackHole(age7);
  out.push(['age7-cosmic', age7]);
  // v7: the Intergalactic Age: one galaxy reached, two ships still on their way, the new buildings
  const age8 = structuredClone(age7);
  Object.assign(age8.res, { research: 1e63, compute: 1e62, materials: 1e16 });
  age8.prestige.systems = 1e9; if (!age8.ach.includes('bhhot')) age8.ach.push('bhhot');
  S.research(age8, 'lensing'); S.research(age8, 'galmind'); S.research(age8, 'seedships');
  for (const g of ['sagittarius', 'canis', 'lmc']) S.sendShip(age8, g);
  for (const id of ['shipyard', 'dmcollector', 'relay', 'voidstation']) S.buy(age8, id);
  S.advance(age8, 2500, 1);
  out.push(['age8-local', age8]);
  // v8: after a fold: a new universe, the old one a card with a focus, Universal Knowledge spent
  const folded = structuredClone(age8);
  for (const id of ['sails', 'dilation', 'darkcompute', 'glink']) S.research(folded, id);
  folded.prestige.reached = ['sagittarius', 'canis', 'lmc', 'smc', 'draco', 'sculptor', 'fornax', 'leo1', 'barnard', 'ic10']; folded.prestige.ships = [];
  folded.b.relay = 20; S.research(folded, 'localmind');
  // v9: with a keystone owned, so the fold keeps it
  for (const id of ['c1', 'c2', 'c3', 'c4', 'c_k2']) if (!folded.prestige.tree.includes(id)) folded.prestige.tree.push(id);
  const preFold = structuredClone(folded);
  S.fold(folded, 'uk'); S.uBuy(folded, 'u_know');
  S.advance(folded, 600, 1);
  out.push(['after-fold', folded]);
  // v10: Transcended: an Era ended (three folds, abbreviated), a Ruleset written, an Axiom node, one theorem tier proved
  const tr = preFold;
  tr.multi.folds = 3; tr.trans.era.folds = 3; tr.res.research = 1e64;
  S.research(tr, 'theproof'); S.transcend(tr);
  S.aBuy(tr, 'a_slot1'); S.setLaws(tr, ['fastlight', 'kinddice', 'manyminds', 'longdays']);
  S.startConj(tr, 'dark'); S.endConj(tr, true); tr.trans.note = null;
  S.advance(tr, 300, 1);
  out.push(['transcended', tr]);
  // v10: a Conjecture under way, with the universe set aside held in the save
  const conj = structuredClone(tr);
  S.startConj(conj, 'austerity');
  S.advance(conj, 300, 1);
  out.push(['conjecture', conj]);
  // v11: the Universal Age: the web half wired, a stage of the Engine, entropy rising
  const uni = structuredClone(tr);
  uni.age = 8; uni.tech.push('localmind'); uni.res.research = 1e66; uni.res.compute = 1e62; uni.res.materials = 1e20;
  S.research(uni, 'cosmicweb'); for (let i = 0; i < 6; i++) S.wireFilament(uni); S.buildBek(uni);
  uni.b.maxwell = 4; uni.tech.push('demons'); uni.b.workstation = 60; uni.gen = 20; uni.cosmos.entropy = 12.5;
  S.advance(uni, 300, 1);
  out.push(['universal', uni]);
  // v11: the Last Age, the stars half gone; then a Recursion deeper (the cookie taken once)
  const last = structuredClone(uni);
  last.prestige.filaments = 12; last.prestige.bek = 5; last.res.research = 1e100;   // r12: The Universal Mind costs more since r11.1
  S.research(last, 'universalmind'); S.research(last, 'lastage'); last.cosmos.dark = 3600;
  S.advance(last, 300, 1);
  out.push(['last-age', last]);
  const deep = structuredClone(last);
  deep.cosmos.hold = 3600; deep.cosmos.dark = 4000; S.research(deep, 'lastproof'); S.takeCookie(deep); deep.trans.note = null;
  S.advance(deep, 120, 1);
  out.push(['deeper', deep]);
  // v12: the laptop inside, fed a quarter, with two Laws, one cookie of its own taken and a kitchen node
  const inner = structuredClone(deep), I = inner.trans.inner;
  S.setShare(inner, 0.25); for (const id of inner.trans.known.slice(0, 2)) S.innerLaw(inner, id);
  I.age = 10; S.innerCookie(inner); S.buyKnode(inner, 'k_fast'); I.age = 4; I.best = 10;
  S.advance(inner, 300, 1);
  out.push(['inner', inner]);
  // v13: after the heat death: a universe gone dark, a flicker caught, the Machine set to fold the Last Ages
  const dark = structuredClone(last); dark.b.maxwell = 0; dark.cosmos.entropy = 99.9999; S.advance(dark, 5);
  for (let i = 0; i < 400 && !S.flickering(dark); i++) S.advance(dark, 1);
  S.catchFlicker(dark); dark.trans.machine.end = 'fold'; S.advance(dark, 30);
  out.push(['dark', dark]);
  // v14: the attic, a few weeks in: Heirlooms spent across the wings, and a run past 1e500 (a Big, saved as a string)
  const att = structuredClone(deep), A = att.trans.attic;
  A.h = A.hAll = 6000;
  for (let pass = 0; pass < 8; pass++) for (const id of HEIR_IDS) if (A.h > 400) S.atticBuy(att, id);
  A.best = B('2.5e500'); S.advance(att, 2);   // the first far shelf: found, and its lump paid
  out.push(['attic', att]);
  // after a Great Migration: Legacy earned and the Fundamental tree started
  const mig = structuredClone(age5);
  for (const w of ['europa', 'titan']) { mig.res.materials = 1e9; S.settle(mig, w); }
  mig.res.research = 1e36; S.research(mig, 'solarmind');
  mig.prestige.shardsAll = mig.prestige.shards = 50000;
  S.greatMigration(mig);
  S.treeBuy(mig, 'f1'); S.setAuto(mig, 'colonize', true);
  S.advance(mig, 120, 1);
  out.push(['after-migration', mig]);
  // after a Singularity: Shards spent, Instinct's free nodes, auto-specialize on
  if (!age3.tech.includes('asi')) age3.tech.push('asi');
  S.singularity(age3);
  for (const id of ['x1', 'x2']) S.treeBuy(age3, id);
  S.setAuto(age3, 'tree', true); S.setAuto(age3, 'upgrades', true);
  S.egg(age3, 'grandma');
  S.advance(age3, 900, 1);
  out.push(['after-singularity', age3]);
  return out;
}

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
export async function make(made = '') {
  const res = [];
  for (const [name, s] of scenarios()) {
    const blob = await exportBlob(s, name === 'age2-auto' ? { ticker: false, sci: true, calm: true, sound: true, buyN: 'max' } : null);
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
