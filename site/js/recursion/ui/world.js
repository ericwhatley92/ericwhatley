// world.js: what the player has done, as the facts the artwork reads. UI only, pure, nothing saved.
// The world follows the current run, as the scene does: distilling sends you back to 2027 and the world
// replays from Grandma's spare room as you rebuild. What persists are the traces of resets (Knowledge
// seeds, Intelligence Shard crystals; see ui/life.js), drawn from the prestige counters.
// Art never reads the age alone: each stage on the LADDER is reached by something you did in that age.
// Plan: docs/recursion/RECURSION-LOOK-PLAN.md.
import { ALIGNED, MISALIGNED } from '../engine/sim.js';

// [id, age, trigger]: a trigger is a fact (see facts()) or a list of facts (any of them); none = the age's start.
// Stages of an age you've passed are all reached. Order matters: art keys off the highest stage reached.
export const LADDER = [
  ['I.a', 1], ['I.b', 1, 'own:laptop'], ['I.c', 1, 'own:rack'], ['I.d', 1, ['own:datacenter', 'own:campus']],
  ['II.a', 2], ['II.b', 2, 'own:agents'], ['II.c', 2, 'own:factory'], ['II.d', 2, 'own:agicloud'],
  ['III.a', 3], ['III.b', 3, 'own:oversight'], ['III.c', 3, ['own:foundry', 'own:arcology']],
  ['IV.a', 4], ['IV.b', 4, 'own:lunarfab'], ['IV.c', 4, 'ring'],
  ['V.a', 5], ['V.b', 5, 'settled:2'],
  ['VI.a', 6], ['VI.b', 6, 'layers'],
  ['VII.a', 7], ['VII.b', 7, 'bh'], ['VII.c', 7, 'galaxy:half'],
];
export const STAGE_IDS = LADDER.map((l) => l[0]);
export const stageIndex = (id) => STAGE_IDS.indexOf(id);

// every fact true right now, as strings
export function facts(s) {
  const f = new Set([`age:${s.age}`]);
  for (const [id, n] of Object.entries(s.b ?? {})) if (n > 0) f.add(`own:${id}`);
  for (const id of s.tech ?? []) f.add(`tech:${id}`);
  for (const id of s.ach ?? []) f.add(`ach:${id}`);
  const p = s.prestige ?? {};
  if (p.distills) f.add('distill');
  if (p.sings) f.add('sing');
  if (p.migrations) f.add('migration');
  if (p.ring) f.add('ring');
  if (p.layers) f.add('layers');
  if (p.bh > 0) f.add('bh');
  if (p.systems >= 5e10) f.add('galaxy:half');
  if ((s.settled ?? []).length >= 2) f.add('settled:2');
  return f;
}

let forced = null, forcedMood = null;   // for checking the art: setWorld('II.c') or setWorld('III.b:misaligned') pins the stage (and mood); null follows the game
export const setWorld = (id) => { const [st, m] = String(id ?? '').split(':'); forced = id == null ? null : Math.max(0, stageIndex(st)); forcedMood = m || null; };

// the world: the highest stage reached, the mood, and the facts
export function world(s) {
  const f = facts(s);
  let stage = 0;
  LADDER.forEach(([, age, trig], i) => {
    const any = trig == null ? true : [].concat(trig).some((t) => f.has(t));
    if (s.age > age || (s.age === age && any)) stage = i;
  });
  if (forced != null) stage = forced;
  const [id, age] = LADDER[stage];
  const align = s.age >= 3 ? s.align : 50;
  const mood = forcedMood ?? (align < MISALIGNED ? 'misaligned' : align >= ALIGNED ? 'aligned' : (s.trust < 30 ? 'regulated' : 'calm'));
  const p = s.prestige ?? {};
  return {
    stage, id, age, mood, facts: f,
    // the traces of resets, which stay: how many seeds and crystals the gutters hold (log-scaled, capped)
    seeds: Math.min(24, Math.ceil(Math.log2(1 + (p.knowledgeAll ?? 0)) * 2)),
    shards: Math.min(36, Math.ceil(Math.log2(1 + (p.shardsAll ?? 0)) * 3)),
    distills: p.distills ?? 0, sings: p.sings ?? 0,
    worlds: [...(s.settled ?? [])], bh: (p.bh ?? 0) > 0,
  };
}
// a stage window: 0 before `from`, 1 from `from` until `to`, 0 after (stage ids or indexes)
export const within = (w, from, to = STAGE_IDS.length) => {
  const a = typeof from === 'string' ? stageIndex(from) : from, b = typeof to === 'string' ? stageIndex(to) : to;
  return w.stage >= a && w.stage < b;
};
