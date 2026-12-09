// sim.js: RECURSION's engine. State, rates, commands and the fixed-step tick. Pure: it never touches
// Math.random, Date or the DOM, so the same save plus the same commands gives the same future.
// The page calls step(s, STEP) in fixed 100 ms steps, and the commands below for every player action.
import { rand, pick } from './rng.js';
import { BUILDINGS, COMPUTE_IDS, POWER_IDS, GROWTH, BASE_CAPACITY, TIERS } from '../content/buildings.js';
import { TECH, TECH_IDS, techNeed } from '../content/tech.js';
import { EVENTS, EVENT_IDS } from '../content/events.js';
import { NEWS, MILESTONES, AMBIENT } from '../content/news.js';
import { NODES, KNOW_DIV, KNOW_BONUS, DISTILL_MIN, WALL_BASE, WALL_K, WALL_EXP } from '../content/tree.js';
import { AGES, POLICIES, AUTOMATION, TRAIN_BASE, TRAIN_GROWTH, MODEL_CAPITAL, MODEL_RESEARCH, MODEL_COMPUTE, MAX_AGE_V1 } from '../content/ages.js';
import { ACHIEVEMENTS, ACH_IDS, ACH_BONUS } from '../content/achievements.js';

export const VERSION = 1;              // save format
export const CONTENT_VERSION = 'r1.0'; // content set (buildings, tech, events, …)
export const STEP = 0.1;               // seconds per tick
const NEWS_EVERY = 11, EVENT_GAP = [240, 480], REGULATED = 30, GAS_TRUST_CAP = 15;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const has = (s, id) => s.tech.includes(id);

// ── state
export function newState(seed) {
  seed >>>= 0;
  const s = {
    v: VERSION, content: CONTENT_VERSION, seed, rng: { r: seed },
    t: 0, playT: 0, acc: 0,
    stats: { computeAll: 0, clicks: 0, events: 0, bought: 0, bestRate: 0, runs: [] },
    prestige: { distills: 0, knowledge: 0, knowledgeAll: 0, tree: [], lv: {} },
    auto: { buy: false, reserve: 0, train: false, research: false, power: false, event: false, distill: false, distillAt: 1 },
    ach: [],
    news: { cur: null, next: 2, queue: [], recent: [], seen: [] },
    events: { next: 0, active: null, done: [], last: {} },
  };
  resetRun(s);
  return s;
}
// everything a distillation wipes: the run
function resetRun(s) {
  s.age = 1; s.ageT = 0; s.t = 0; s.acc = 0;
  s.res = { compute: 0, capital: 0, research: 0, robots: 0 };
  s.b = {}; s.gen = 0; s.tech = []; s.policies = []; s.mods = [];
  s.trust = 50; s.trustBase = 50; s.disp = 0; s.won = false;
  s.flags = { overdraw: 0, walled: false, wonSeen: false };
  Object.assign(s.stats, { computeRun: 0, clicksRun: 0, streak: 0 });
  s.events.active = null; s.events.done = []; s.events.next = EVENT_GAP[0];
  // what the specialization trees start every run with
  for (const id of s.prestige.tree) {
    const st = NODES[id]?.start;
    if (!st) continue;
    for (const [b, n] of Object.entries(st.b ?? {})) s.b[b] = (s.b[b] ?? 0) + n;
    for (const t of st.tech ?? []) if (!s.tech.includes(t)) s.tech.push(t);
    s.res.capital += st.capital ?? 0;
  }
}

// ── modifiers: every source of fx (breakthroughs, policies, tree nodes, timed mods)
export function M(s, key) {
  let m = 1;
  for (const id of s.tech) { const v = TECH[id]?.fx?.mul?.[key]; if (v !== undefined) m *= v; }
  for (const id of s.policies) { const v = POLICIES[id]?.fx?.mul?.[key]; if (v !== undefined) m *= v; }
  for (const id of s.prestige.tree) { const v = NODES[id]?.fx?.mul?.[key]; if (v !== undefined) m *= NODES[id].repeat ? v ** (s.prestige.lv[id] ?? 0) : v; }
  for (const x of s.mods) if (x.key === key) m *= x.mul;
  return m;
}
export function A(s, key) {
  let a = 0;
  for (const id of s.tech) a += TECH[id]?.fx?.add?.[key] ?? 0;
  for (const id of s.policies) a += POLICIES[id]?.fx?.add?.[key] ?? 0;
  for (const id of s.prestige.tree) a += (NODES[id]?.fx?.add?.[key] ?? 0) * (NODES[id]?.repeat ? s.prestige.lv[id] ?? 0 : 1);
  return a;
}
export const tierMul = (n) => 2 ** TIERS.filter((x) => n >= x).length;
export const knowledgeMul = (s) => 1 + KNOW_BONUS * s.prestige.knowledgeAll;
export const achMul = (s) => 1 + ACH_BONUS * s.ach.length;
export const dataWall = (s) => WALL_BASE * (1 + s.prestige.knowledgeAll) ** WALL_K * M(s, 'wall');
export const robotDiscount = (s) => 1 / (1 + 0.1 * Math.log10(1 + s.res.robots));

// ── rates: everything per second, derived from the state
export function rates(s) {
  const drawMul = M(s, 'draw');
  let draw = 0, cap = BASE_CAPACITY;
  for (const id of COMPUTE_IDS) { const n = s.b[id]; if (n) draw += n * BUILDINGS[id].draw * drawMul * M(s, 'draw:' + id); }
  for (const id of POWER_IDS) { const n = s.b[id]; if (n) cap += n * BUILDINGS[id].cap; }
  const eff = draw > cap ? cap / draw : 1;
  const regulated = s.trust < REGULATED;
  const global = M(s, 'compute') * MODEL_COMPUTE(s.gen) * knowledgeMul(s) * achMul(s) * (regulated ? 0.75 : 1);
  let compute = 0, research = 0, robots = 0;
  const per = {};
  for (const id of COMPUTE_IDS) {
    const n = s.b[id];
    if (!n) continue;
    const B = BUILDINGS[id], k = id === 'laptop' || id === 'workstation' ? 1 : eff;   // small gear runs off the wall
    per[id] = n * B.out * M(s, 'b:' + id) * tierMul(n) * k * global;
    compute += per[id];
    research += n * (B.research ?? 0) * k * global;
    robots += n * (B.robots ?? 0) * k;
  }
  // the data wall: past it, more hardware helps less and less. Knowledge (and a few choices) push it out,
  // which is what makes a reset worth it: the next run gets further before it hits.
  const raw = compute, wall = dataWall(s);
  if (raw > wall) {
    compute = wall * (raw / wall) ** WALL_EXP;
    const f = compute / raw;
    for (const id in per) per[id] *= f;
    research *= f;   // the wall slows the labs' science too
  }
  research = (research + MODEL_RESEARCH(s.gen)) * M(s, 'research');
  robots *= M(s, 'robots');
  // displacement (Age II on): how much of the workforce the machines now do
  const W = (s.b.lab ?? 0) + 3 * (s.b.factory ?? 0) + 2 * (s.b.agicloud ?? 0) + 2 * (s.b.fab ?? 0) + 0.25 * (s.b.agents ?? 0) + 0.002 * s.res.robots;
  const disp = s.age >= 2 ? 100 * (1 - Math.exp((-W * M(s, 'disp')) / 60)) : 0;
  const unrest = disp > 30 && s.trust < 40;
  const capital = MODEL_CAPITAL(s.gen) * M(s, 'capital') * (s.trust >= 60 ? 1 + (s.trust - 60) / 100 : 1) * (unrest ? 0.7 : 1);
  const gasPenalty = Math.min(GAS_TRUST_CAP, -BUILDINGS.gas.trust * (s.b.gas ?? 0));
  const trustTarget = clamp(s.trustBase + A(s, 'trust') - gasPenalty - disp * 0.5 * M(s, 'dispTrust'), Math.max(0, A(s, 'trustFloor')), 100);
  const click = M(s, 'click') * knowledgeMul(s) + A(s, 'clickShare') * compute;
  return { compute, raw, wall, walled: raw > wall, capital, research, robots, draw, cap, eff, per, regulated, unrest, disp, trustTarget, click, gasPenalty };
}

// ── the tick
export function step(s, dt = STEP) {
  const r = rates(s);
  s.disp = r.disp;
  addCompute(s, r.compute * dt);
  s.res.capital += r.capital * dt;
  s.res.research += r.research * dt;
  s.res.robots += r.robots * dt;
  s.trust = clamp(s.trust + (r.trustTarget - s.trust) * (1 - Math.exp(-dt / 30)), 0, 100);
  s.t += dt; s.playT += dt; s.acc += dt;
  while (s.acc >= 1) { s.acc -= 1; second(s, r); }
}
// run a stretch of game time (offline catch-up, tests); 1-second steps past the first few seconds
export function advance(s, seconds, dt = 1) {
  let left = seconds;
  while (left > 1e-9) { const d = Math.min(dt, left); step(s, d); left -= d; }
}
function addCompute(s, x) { s.res.compute += x; s.stats.computeRun += x; s.stats.computeAll += x; }

function second(s, r) {
  if (r.draw > r.cap + 1e-9) s.flags.overdraw++;
  if (r.walled) s.flags.walled = true;
  if (s.mods.some((m) => m.until >= 0 && m.until <= s.t)) s.mods = s.mods.filter((m) => m.until < 0 || m.until > s.t);
  s.stats.bestRate = Math.max(s.stats.bestRate, r.compute);
  if (has(s, 'rsi') && !s.won) s.won = true;
  events(s);
  for (const id of ACH_IDS) { const a = ACHIEVEMENTS[id]; if (!a.egg && !s.ach.includes(id) && a.check(s)) award(s, id); }
  news(s);
  automate(s, r);
}

// ── news
function queueNews(s, id) {
  const N = s.news;
  N.queue.push(id);
  if (N.queue.length > 8) N.queue.shift();
  N.next = Math.min(N.next, s.t + 3);
}
function news(s) {
  const N = s.news;
  for (const n of MILESTONES) if (!N.seen.includes(n.id) && n.when(s)) { N.seen.push(n.id); queueNews(s, n.id); }
  if (s.t < N.next) return;
  let id = N.queue.shift();
  if (!id) {
    const pool = AMBIENT.filter((n) => !N.recent.includes(n.id) && n.when(s));
    if (!pool.length) { N.next = s.t + NEWS_EVERY; return; }
    id = pick(s.rng, pool).id;
    N.recent.push(id);
    if (N.recent.length > 12) N.recent.shift();
    if (!N.seen.includes(id)) N.seen.push(id);
  }
  N.cur = { id, t: s.t };
  N.next = s.t + NEWS_EVERY;
}
// the words for anything that can be in the ticker
export function newsText(id) {
  if (!id) return '';
  if (NEWS[id]) return NEWS[id].text;
  let m = /^ev:(\w+):(\d)$/.exec(id);
  if (m) return EVENTS[m[1]]?.choices[+m[2]]?.news ?? '';
  m = /^ach:(\w+)$/.exec(id);
  if (m) return ACHIEVEMENTS[m[1]]?.news ?? '';
  return '';
}

// ── achievements
function award(s, id) {
  if (s.ach.includes(id)) return false;
  s.ach.push(id);
  if (ACHIEVEMENTS[id].news) queueNews(s, 'ach:' + id);
  return true;
}
export function egg(s, id) { return ACHIEVEMENTS[id]?.egg ? (award(s, id) ? null : 'Already found.') : 'Not an egg.'; }

// ── events
function events(s) {
  const E = s.events;
  if (!E.active) {
    for (const id of EVENT_IDS) {
      const ev = EVENTS[id];
      if (ev.trigger && ev.age <= s.age && !E.done.includes(id) && ev.trigger(s)) { E.active = id; break; }
    }
  }
  if (!E.active && s.t >= E.next) {
    const pool = EVENT_IDS.filter((id) => { const ev = EVENTS[id]; return ev.pool && ev.age <= s.age && !E.done.includes(id) && ev.when(s); });
    if (pool.length) E.active = pick(s.rng, pool);
    E.next = s.t + EVENT_GAP[0] + rand(s.rng) * (EVENT_GAP[1] - EVENT_GAP[0]);
  }
  if (E.active && s.auto.event && autoOpen(s, 'event')) {
    const last = E.last[E.active];
    if (Number.isInteger(last) && !choiceNeed(s, E.active, last)) choose(s, last);
  }
}
export const choiceNeed = (s, id, i) => EVENTS[id]?.choices[i]?.need?.(s) ?? null;
export function choose(s, i) {
  const id = s.events.active, ev = EVENTS[id], c = ev?.choices[i];
  if (!c) return 'No such choice.';
  const why = choiceNeed(s, id, i);
  if (why) return why;
  const fx = c.fx, r = rates(s);
  if (fx.trust) { s.trustBase = clamp(s.trustBase + fx.trust, 0, 100); s.trust = clamp(s.trust + fx.trust, 0, 100); }
  for (const [k, f] of Object.entries(fx.lose ?? {})) s.res[k] *= 1 - f;
  for (const [k, secs] of Object.entries(fx.gain ?? {})) { const x = r[k] * secs; if (k === 'compute') addCompute(s, x); else s.res[k] += x; }
  for (const m of fx.mods ?? []) s.mods.push({ key: m.key, mul: m.mul, until: m.dur ? s.t + m.dur : -1 });
  if (fx.policy && !s.policies.includes(fx.policy)) s.policies.push(fx.policy);
  s.events.done.push(id);
  s.events.last[id] = i;
  s.events.active = null;
  s.stats.events++;
  if (c.news) queueNews(s, `ev:${id}:${i}`);
  return null;
}

// ── buying
export const buildingOpen = (s, id) => { const B = BUILDINGS[id]; return !!B && B.age <= Math.min(s.age, MAX_AGE_V1) && (!B.req || has(s, B.req)); };
export function buildingCost(s, id, count = s.b[id] ?? 0) {
  const B = BUILDINGS[id];
  return B.cost * GROWTH ** count * (B.kind === 'power' ? M(s, 'powercost') : M(s, 'build') * robotDiscount(s));
}
export const currencyOf = (id) => (BUILDINGS[id].kind === 'power' ? 'capital' : 'compute');
export function buy(s, id) {
  if (!buildingOpen(s, id)) return 'Not available yet.';
  const cost = buildingCost(s, id), cur = currencyOf(id);
  if (s.res[cur] < cost) return 'Not enough.';
  s.res[cur] -= cost;
  s.b[id] = (s.b[id] ?? 0) + 1;
  s.stats.streak = 0; s.stats.bought++;
  return null;
}
export function click(s) {
  const v = rates(s).click;
  addCompute(s, v);
  s.stats.clicks++; s.stats.clicksRun++; s.stats.streak++;
  return v;
}
export const trainCost = (s) => TRAIN_BASE * TRAIN_GROWTH ** s.gen * M(s, 'train');
export function train(s) {
  const c = trainCost(s);
  if (s.res.compute < c) return 'Not enough compute.';
  s.res.compute -= c;
  s.gen++;
  s.stats.streak = 0;
  return null;
}
export function research(s, id) {
  const why = techNeed(s, id);
  if (why) return why;
  const T = TECH[id];
  if (s.res.research < T.cost || s.res.capital < (T.capital ?? 0)) return 'Not enough.';
  s.res.research -= T.cost; s.res.capital -= T.capital ?? 0;
  s.tech.push(id);
  if (id === 'general' && s.age < 2) { s.age = 2; s.ageT = s.t; }
  return null;
}
export const ackWon = (s) => { s.flags.wonSeen = true; return null; };

// ── prestige layer 1: Model Distillation
export const knowledgeTotal = (s) => Math.floor(Math.cbrt(s.stats.computeAll / KNOW_DIV));
export const knowledgePending = (s) => Math.max(0, knowledgeTotal(s) - s.prestige.knowledgeAll);
export function distill(s) {
  const k = knowledgePending(s);
  if (k < DISTILL_MIN) return 'Nothing to distill yet.';
  const P = s.prestige;
  P.knowledge += k; P.knowledgeAll += k; P.distills++;
  s.stats.runs.push({ t: Math.round(s.t), gain: k, gen: s.gen, age: s.age });
  if (s.stats.runs.length > 20) s.stats.runs.shift();
  resetRun(s);
  return null;
}
export const nodeLevel = (s, id) => (NODES[id]?.repeat ? s.prestige.lv[id] ?? 0 : s.prestige.tree.includes(id) ? 1 : 0);
export const nodeCost = (s, id) => Math.ceil(NODES[id].cost * (NODES[id].repeat ? NODES[id].repeat ** nodeLevel(s, id) : 1));
export function nodeNeed(s, id) {
  const n = NODES[id];
  if (!n) return 'Unknown.';
  if (!n.repeat && s.prestige.tree.includes(id)) return 'Owned.';
  if (n.after && !s.prestige.tree.includes(n.after)) return `Needs ${NODES[n.after].name} first.`;
  if (s.prestige.knowledge < nodeCost(s, id)) return 'Not enough Knowledge.';
  return null;
}
export function treeBuy(s, id) {
  const why = nodeNeed(s, id);
  if (why) return why;
  s.prestige.knowledge -= nodeCost(s, id);
  if (!s.prestige.tree.includes(id)) s.prestige.tree.push(id);
  if (NODES[id].repeat) s.prestige.lv[id] = (s.prestige.lv[id] ?? 0) + 1;
  return null;
}
export function offlineRule(s) {
  let best = null;
  for (const id of s.prestige.tree) { const o = NODES[id]?.offline; if (o && (!best || o.rate * o.hours > best.rate * best.hours)) best = o; }
  if (!best) return null;
  return { rate: best.rate, hours: best.hours + (NODES.t5.offlineHours ?? 0) * (s.prestige.lv.t5 ?? 0) };
}

// ── automation
export const autoOpen = (s, key) => s.prestige.distills >= (AUTOMATION.find((a) => a.key === key)?.at ?? Infinity);
export function setAuto(s, key, val) {
  if (key === 'reserve') { if (!(Number.isFinite(val) && val >= 0 && val <= 90)) return 'Reserve is 0–90%.'; s.auto.reserve = Math.round(val); return null; }
  if (key === 'distillAt') { if (!(Number.isFinite(val) && val >= 0.1 && val <= 100)) return 'Between 0.1 and 100.'; s.auto.distillAt = val; return null; }
  if (!autoOpen(s, key)) return 'Not unlocked yet.';
  s.auto[key] = !!val;
  return null;
}
// the infrastructure that adds the most compute per unit of cost (what auto-buy and the bot pick)
export function bestBuy(s, r = rates(s)) {
  let best = null, bestV = 0;
  for (const id of COMPUTE_IDS) {
    if (!buildingOpen(s, id)) continue;
    const B = BUILDINGS[id], n = s.b[id] ?? 0;
    const gain = B.out * M(s, 'b:' + id) * tierMul(n + 1) * (n + 1) - B.out * M(s, 'b:' + id) * tierMul(n) * n + (B.research ?? 0) * 50;
    const v = gain / buildingCost(s, id);
    if (v > bestV) { bestV = v; best = id; }
  }
  return best;
}
export function bestPower(s, allowGas = false) {
  let best = null, bestV = 0;
  for (const id of POWER_IDS) {
    if (!buildingOpen(s, id) || (id === 'gas' && !allowGas)) continue;
    const v = BUILDINGS[id].cap / buildingCost(s, id);
    if (v > bestV) { bestV = v; best = id; }
  }
  return best;
}
function automate(s, r) {
  const A_ = s.auto;
  if (A_.research && autoOpen(s, 'research')) {
    const open = TECH_IDS.filter((id) => !techNeed(s, id)).sort((a, b) => TECH[a].cost - TECH[b].cost)[0];
    if (open) research(s, open);
  }
  if (A_.train && autoOpen(s, 'train') && s.res.compute >= trainCost(s)) train(s);
  if (A_.power && autoOpen(s, 'power') && r.draw > 0.9 * r.cap) { const p = bestPower(s); if (p) buy(s, p); }
  if (A_.buy && autoOpen(s, 'buy')) {
    for (let i = 0; i < 5; i++) {
      const id = bestBuy(s);
      if (!id || buildingCost(s, id) > s.res.compute * (1 - A_.reserve / 100)) break;
      buy(s, id);
    }
  }
  if (A_.distill && autoOpen(s, 'distill')) {
    const k = knowledgePending(s);
    if (k >= DISTILL_MIN && k >= A_.distillAt * Math.max(1, s.prestige.knowledgeAll)) distill(s);
  }
}

// ── for the page
export const year = (s) => { const a = AGES[s.age], next = AGES[s.age + 1]; return Math.min(a.year + Math.floor((s.t - s.ageT) / 600), next ? next.year - 1 : Infinity); };
// a short hash of the whole state: two saves with the same fingerprint are the same game
export function fingerprint(s) {
  const str = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
