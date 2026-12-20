// deeper-worker.js (r12.1): after the ending, how long the climb back takes, and whether it ever stalls.
// Post { b64, endings, hours, preset }: it imports the save (a base64 export), plays it with its own
// automation until The Last Proof, takes the cookie, sets the endings seen (so the recipes are the ones
// asked for), and plays on with the Machine on `preset`. Every hour: { type: 'hour', h, age, eras, folds,
// depth, stall } where stall is the hours since the age last went up or a reset happened (or the kitchen was
// reached). loop: take the cookie at every ending. setup: a function body run on the state first. Then { type: 'done' }.
import * as S from '../engine/sim.js';
import * as Save from '../engine/save.js';
onmessage = async (e) => {
  const { b64, endings, hours = 48, preset = 'every', loop = true, setup, share = 0, ilaws = [], kitchen = true } = e.data;
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const s = (await Save.importFile(new File([bytes], 'x.recursion'))).state;
  if (setup) new Function('s', setup)(s);
  let pre = 0;
  while (!s.cosmos.ended && pre < 24) { S.advance(s, 600); pre += 1 / 6; }
  const why = S.takeCookie(s);
  if (why) { postMessage({ type: 'done', error: `no cookie: ${why}`, pre }); return; }
  s.trans.endings = [...endings];
  s.trans.machine.preset = preset;
  // layer 6 (r12.2): feed the laptop inside, give it Laws, and (kitchen) take its cookie at its Age X and buy
  // the cheapest kitchen node it can, as a player checking in would
  const I = s.trans.inner;
  if (I) { S.setShare(s, share); for (const id of ilaws) S.innerLaw(s, id); }
  const KIDS = ['k_fast', 'k_echo', 'k_clause3', 'k_key', 'k_left', 'k_way', 'k_clause4', 'k_warm'];
  const firstsI = {};
  let last = { age: s.age, resets: 0, h: 0 }, maxAge = s.age, stallMax = 0;
  const resets = () => s.prestige.distills + s.prestige.sings + s.prestige.migrations + s.multi.folds + s.trans.eras;
  last.resets = resets();
  const firsts = {}, cookies = [];
  for (let h = 1; h <= hours; h++) {
    for (let k = 0; k < 6; k++) {
      S.advance(s, 600);
      const r = resets();
      if (s.age > last.age || r !== last.resets) { last = { age: s.age, resets: r, h: h - 1 + (k + 1) / 6 }; }
      if (s.age > maxAge) maxAge = s.age;
      for (const a of [4, 6, 8, 9, 10]) if (maxAge >= a && firsts['age' + a] === undefined) firsts['age' + a] = +(h - 1 + (k + 1) / 6).toFixed(2);
      if (s.tech.includes('theproof') && firsts.proof === undefined) firsts.proof = +(h - 1 + (k + 1) / 6).toFixed(2);
      if (s.trans.eras > 2 && firsts.era === undefined) firsts.era = +(h - 1 + (k + 1) / 6).toFixed(2);
      if (s.cosmos.ended && firsts.ended === undefined) firsts.ended = +(h - 1 + (k + 1) / 6).toFixed(2);
      // the kitchen: a player takes the cookie (with loop), so the wait isn't a stall
      if (s.cosmos.ended) { if (loop && !S.takeCookie(s)) cookies.push(+(h - 1 + (k + 1) / 6).toFixed(2)); last = { age: s.age, resets: resets(), h: h - 1 + (k + 1) / 6 }; }
      stallMax = Math.max(stallMax, h - 1 + (k + 1) / 6 - last.h);
    }
    if (I && kitchen) {
      if (I.age >= 10) S.innerCookie(s);
      for (let n = 0; n < 20; n++) { const ok = KIDS.filter((id) => !S.kNeed(s, id)).sort((a, b) => S.kCost(s, a) - S.kCost(s, b))[0]; if (!ok) break; S.buyKnode(s, ok); }
    }
    if (I) for (const a of [3, 5, 8, 10]) if (I.best >= a && firstsI['iage' + a] === undefined) firstsI['iage' + a] = h;
    postMessage({ type: 'hour', h, iage: I?.age, iruns: I?.runs, crumbs: I?.crumbsAll, flow: I ? +S.innerFlow(s).toPrecision(3) : 1, age: s.age, maxAge, eras: s.trans.eras, folds: s.multi.folds, distills: s.prestige.distills, sings: s.prestige.sings,
      depth: s.trans.depth, stall: +(h - last.h).toFixed(2), ent: Math.round(s.cosmos.entropy), conj: s.trans.conj?.id ?? null });
  }
  postMessage({ type: 'done', pre: +pre.toFixed(2), firsts, firstsI, inner: I ? { ...I } : null, cookies, stallMax: +stallMax.toFixed(2), maxAge, eras: s.trans.eras, depth: s.trans.depth });
};
