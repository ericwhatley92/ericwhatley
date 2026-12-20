// timeline-worker.js: from a new game, how long each Age takes and how long until each prestige layer opens
// (Eric, 2026-12-20: "a breakdown of time spent in each age and then after you start transcending different layers,
// how long you spend getting to the next layer"). Plays the bot (balance-worker's PLANS) minute by minute and writes
// down, in played time: the first time each Age is reached, every age-up inside a run (how long that run spent in
// the Age before it), and every reset of every layer (distill, Singularity, Migration, fold, Transcend, cookie).
// After the first Transcendence it turns on what a player has by then: every automation and the Machine on
// `preset` (stopping for the cookie), with the Ruleset filled from the Laws known.
// b64: start from a save (a base64 export) instead of a new game.
// Post { build, seed, hours, preset, b64 }; it answers { type: 'hour', ... } every played hour and { type: 'done', ... }.
//   const w = new Worker('/js/recursion/test/timeline-worker.js', { type: 'module' });
//   w.onmessage = (e) => console.log(e.data); w.postMessage({ build: 'leftopen', seed: 1, hours: 200 });
import * as S from '../engine/sim.js';
import { run } from './bot.js';
import { PLANS } from './balance-worker.js';
import * as Save from '../engine/save.js';

self.onmessage = async ({ data }) => {
  const { build = 'leftopen', seed = 1, hours = 200, preset = 'fold', b64 = null } = data;
  const plan = PLANS[build](), at = {}, log = [];
  const s = b64 ? (await Save.importFile(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'x.recursion'))).state : S.newState(seed), t0 = s.playT, started = Date.now();
  const played = () => Math.round(s.playT - t0);
  const firstAge = { 1: 0 }, ageRuns = [], resets = [], firstLayer = {};
  const count = () => ({ distill: s.prestige.distills, singularity: s.prestige.sings, migration: s.prestige.migrations, fold: s.multi.folds, transcend: s.trans.eras, cookie: s.trans.depth });
  let last = count(), age = s.age, ageT = s.t, runStart = 0, automated = false;
  for (let m = 1; m <= hours * 60; m++) {
    run(seed, 60, { ...plan, state: s, at, log, t0 });
    const now = count(), t = played();
    for (const k of Object.keys(now)) if (now[k] > last[k]) { resets.push({ t, layer: k, n: now[k], age: s.age }); firstLayer[k] ??= t; }
    const reset = Object.keys(now).some((k) => now[k] > last[k]);
    if (reset) { age = s.age; ageT = s.t; runStart = t; }
    else if (s.age > age) { ageRuns.push({ from: age, to: s.age, took: Math.round(s.t - ageT), t, conj: !!s.trans.conj }); age = s.age; ageT = s.t; }
    if (firstAge[s.age] === undefined) firstAge[s.age] = t;
    last = now;
    if (!automated && s.trans.eras >= 1) {
      automated = true;
      for (const k of Object.keys(s.auto)) if (typeof s.auto[k] === 'boolean') s.auto[k] = true;
      s.trans.machine.preset = preset; s.trans.machine.end = 'cookie';
    }
    if (automated && s.trans.write && !s.trans.conj) { S.setLaws(s, s.trans.known.slice(0, S.lawSlots(s))); S.keepLaws(s); }
    if (m % 60 === 0) self.postMessage({ type: 'hour', build, seed, h: m / 60, ms: Date.now() - started, age: s.age, ...now });
  }
  self.postMessage({ type: 'done', build, seed, hours, preset, firstAge, firstLayer, ageRuns, resets, ms: Date.now() - started });
};
