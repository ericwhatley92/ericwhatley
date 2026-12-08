// sim.js: the society behind /civilization. One call to step() advances the world one day.
// Same seed, same code, same history in every browser. Changing this file changes history, so
// VERSION is part of every checkpoint key: a new version replays from the founding.
//
// The economy is deliberately sturdy: each village shares its stores (people eat if the village
// has food), prices follow how many days of supply are left, wages follow prices, and each month
// workers drift from trades in surplus to trades in shortage. Hunger comes from real shortages:
// droughts, hard winters, fevers, raids and bad planning.
import { next, pick, chance, makeMap, tile, regionOf, surroundings, placeName, firstName, surname, W, H } from './world.js';

export const VERSION = 1;
export const SEED = 20261208;
export const EPOCH = Date.UTC(2026, 9, 9);   // the founding: 60 days before the page launched
export const YEAR = 360;
// story time: the calendar runs at real speed, but people age a year every 30 days, so you can watch
// generations come and go. (Ages are stored in story-days: YEAR of them per year of life.)
export const AGE_STEP = 12;
export const GOODS = ['grain', 'flour', 'bread', 'wood', 'stone', 'tools'];
const BASE = { grain: 1, flour: 2.6, bread: 1.7, wood: 1.2, stone: 1.6, tools: 7 };
const TARGET_DAYS = { grain: 40, flour: 6, bread: 1.2, wood: 60, stone: 30, tools: 30 };
export const JOBS = ['farmer', 'miller', 'baker', 'woodcutter', 'mason', 'smith', 'trader', 'guard'];
const MAKES = { farmer: 'grain', miller: 'flour', baker: 'bread', woodcutter: 'wood', mason: 'stone', smith: 'tools' };
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const GROW = [0.7, 1.0, 1.5, 0.15];

export const dayToday = (now = Date.now()) => Math.max(0, Math.floor((now - EPOCH) / 86400000));
export const season = (d) => SEASONS[Math.floor((d % YEAR) / 90)];
export const yearOf = (d) => Math.floor(d / YEAR) + 1;
const r2 = (x) => Math.round(x * 100) / 100;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const maxHouses = (v) => 8 + Math.round(v.mods.farm * 9);

// ── the founding
export function genesis() {
  const s = { r: SEED, day: 0, map: null, villages: [], people: [], nextId: 1, weather: {}, chronicle: [], stats: [], winter: 1, version: VERSION };
  s.map = makeMap(SEED % 100000);
  for (const reg of ['north', 'south', 'east', 'west']) s.weather[reg] = { drought: 0, flood: 0, bumper: 0 };
  findSites(s, 3).forEach(([x, y]) => foundVillage(s, x, y, 0));
  for (const v of s.villages) for (let i = 0; i < 26; i++) birth(s, v.id, null, 14 + next(s) * 46);
  for (const v of s.villages) matchmake(s, v, 7);
  log(s, 3, `The first families settled ${s.villages.map((v) => v.name).join(', ')}.`);
  return s;
}
function findSites(s, n) {
  const out = [];
  for (let tries = 0; tries < 3000 && out.length < n; tries++) {
    const x = 3 + Math.floor(next(s) * (W - 6)), y = 3 + Math.floor(next(s) * (H - 6));
    if (tile(s.map, x, y) !== 1) continue;
    const sur = surroundings(s.map, x, y);
    if (sur.water < 1 || sur.farm < 0.9) continue;
    if ([...s.villages.map((v) => [v.x, v.y]), ...out].some(([a, b]) => (a - x) * (a - x) + (b - y) * (b - y) < 49)) continue;
    out.push([x, y]);
  }
  return out;
}
function foundVillage(s, x, y, day) {
  let name = placeName(s);
  while (s.villages.some((v) => v.name === name)) name = placeName(s);
  const v = {
    id: s.villages.length, name, x, y, region: regionOf(x, y), founded: day, mods: surroundings(s.map, x, y), houses: 7, treasury: 200, granary: 0,
    stock: { grain: 900, flour: 40, bread: 60, wood: 300, stone: 80, tools: 20 }, price: { ...BASE }, guilds: {}, leader: null, policy: null,
    hungry: 0, lastHunger: -99,
  };
  s.villages.push(v);
  return v;
}
function birth(s, vid, parents, ageYears = 0) {
  const fam = parents ? s.people.find((p) => p.id === parents[0]).fam : surname(s);
  const p = { id: s.nextId++, name: firstName(s), fam, v: vid, age: Math.floor(ageYears * YEAR), job: null, money: ageYears ? 20 + next(s) * 30 : 0,
    hp: 100, mood: 60, skill: 0.8 + next(s) * 0.4, partner: null, parents: parents ?? null, alive: true, born: s.day };
  s.people.push(p);
  if (ageYears >= 16) p.job = needJob(s, s.villages[vid], living(s, vid), true);
  return p;
}
const full = (p) => `${p.name} ${p.fam}`;
const ageY = (p) => Math.floor(p.age / YEAR);
export const living = (s, vid) => s.people.filter((p) => p.alive && (vid == null || p.v === vid));
const worker = (p) => p.age >= 16 * YEAR && p.hp >= 30;
function log(s, imp, text, v = null) { s.chronicle.push({ d: s.day, imp, text, v }); }

// ── how much each worker makes in a day, and how much a village uses
function output(v, job, sea, wx, toolBoost) {
  if (job === 'farmer') return 6 * GROW[SEASONS.indexOf(sea)] * v.mods.farm * (wx.drought ? 0.3 : 1) * (wx.flood ? 0.5 : 1) * (wx.bumper ? 1.4 : 1) * toolBoost;
  if (job === 'miller') return 14 * toolBoost;      // flour, from twice that in grain
  if (job === 'baker') return 18 * toolBoost;       // bread, from half that in flour
  if (job === 'woodcutter') return 4 * v.mods.wood * toolBoost;
  if (job === 'mason') return 3 * v.mods.stone * toolBoost;
  if (job === 'smith') return 1.2;
  return 0;
}
// what a village of this size uses in a day (grain counts what millers turn into flour)
function usage(v, pop, sea, winter) {
  return { bread: pop, flour: pop / 2, grain: pop, wood: pop * (sea === 'winter' ? 0.35 * winter : 0.08) + 0.4, stone: 0.5, tools: pop * 0.02 };
}

// how many workers each trade needs, for job choice and the monthly drift
function needs(v, pop, sea) {
  const avgGrow = 0.84, u = usage(v, pop, 'spring', 1);
  return {
    farmer: (u.grain * 1.15) / (6 * avgGrow * v.mods.farm), miller: u.flour / 14, baker: u.bread / 18,
    woodcutter: (pop * 0.22 + 0.8) / (4 * v.mods.wood), mason: 1 + pop / 40, smith: Math.max(1, (u.tools * 1.2) / 1.2), trader: 1 + pop / 30, guard: 1 + pop / 20,
  };
}
function needJob(s, v, people, initial = false) {
  const pop = people.length || 20, need = needs(v, pop, 'spring');
  const have = Object.fromEntries(JOBS.map((j) => [j, people.filter((p) => p.alive && p.job === j).length]));
  let best = 'farmer', gap = -1e9;
  for (const j of JOBS) { const g = (need[j] - have[j]) / need[j] + (initial ? next(s) * 0.2 : next(s) * 0.4) + (v.price[MAKES[j]] ?? BASE.grain) / (BASE[MAKES[j]] ?? 1) * 0.15; if (g > gap) { gap = g; best = j; } }
  return best;
}

// ── one day
export function step(s) {
  const d = s.day, sea = season(d), dos = d % 90;
  if (d % YEAR === 270) { s.winter = chance(s, 0.3) ? 1.8 : 1; if (s.winter > 1) log(s, 2, 'A hard winter set in across the land. Firewood will be precious.'); }
  weather(s, sea, dos);
  const byV = new Map(s.villages.map((v) => [v.id, living(s, v.id)]));
  for (const v of s.villages) dayIn(s, v, byV.get(v.id), sea);
  trade(s, byV);
  life(s, byV);
  institutions(s, byV);
  events(s, byV);
  if (d % 30 === 29) for (const v of s.villages) drift(s, v, byV.get(v.id), sea);
  if (!s.chronicle.length || s.chronicle.at(-1).d !== d) quietDay(s, byV);
  const all = s.villages.map((v) => byV.get(v.id).filter((p) => p.alive));
  s.stats.push({ d, pop: all.map((x) => x.length), bread: s.villages.map((v) => v.price.bread), mood: Math.round(all.flat().reduce((a, p) => a + p.mood, 0) / (all.flat().length || 1)) });
  if (s.people.length > 900) s.people = s.people.filter((p) => p.alive || p.dead > d - 400 || p.notable || s.people.some((q) => q.alive && q.parents?.includes(p.id)));
  s.day++;
}

function dayIn(s, v, people, sea) {
  const wx = s.weather[v.region], pop = people.length;
  if (!pop) return;
  const toolBoost = v.stock.tools >= pop * 0.05 ? 1.25 : 1;
  const u = usage(v, pop, sea, s.winter);
  // work: produce into the village stores and earn a wage from today's price
  for (const p of people) {
    if (!worker(p)) continue;
    const g = MAKES[p.job], pace = p.skill * (p.age > 62 * YEAR ? 0.5 : 1);
    let q = output(v, p.job, sea, wx, toolBoost) * pace;
    if (p.job === 'miller') q = Math.min(q, v.stock.grain / 2, Math.max(0, pop * 0.5 * TARGET_DAYS.flour - v.stock.flour));
    if (p.job === 'baker') q = Math.min(q, v.stock.flour * 2, Math.max(0, pop * 1.2 - v.stock.bread));
    if (p.job === 'woodcutter' || p.job === 'mason') q = Math.min(q, Math.max(0, pop * (p.job === 'mason' ? 4 : 34) + 80 - v.stock[g]));
    if (p.job === 'smith') q = Math.min(q, Math.max(0, pop * 0.6 - v.stock.tools));
    if (p.job === 'smith') q = Math.min(q, v.stock.wood, v.stock.stone);
    if (g && q > 0) {
      if (p.job === 'miller') v.stock.grain -= q * 2;
      if (p.job === 'baker') v.stock.flour -= q / 2;
      if (p.job === 'smith') { v.stock.wood -= q; v.stock.stone -= q; }
      v.stock[g] += q;
      p.money += q * v.price[g] * (p.job === 'miller' ? 0.3 : p.job === 'baker' ? 0.25 : 0.6);
      p.skill = Math.min(1.5, p.skill + 0.0005);
    }
    if (p.job === 'guard' || p.job === 'trader') p.money += 1.5;
  }
  v.stock.tools = Math.max(0, v.stock.tools - u.tools);
  // eat: bread, else flour, else grain. The village shares; money only decides who pays.
  let hungry = 0;
  for (const p of people) {
    let fed = false, cost = 0;
    if (v.stock.bread >= 1) { v.stock.bread -= 1; fed = true; cost = v.price.bread; }
    else if (v.stock.flour >= 0.7) { v.stock.flour -= 0.7; fed = true; cost = v.price.flour * 0.7; p.mood -= 0.5; }
    else if (v.stock.grain >= 1.5) { v.stock.grain -= 1.5; fed = true; cost = v.price.grain * 1.5; p.mood -= 1; }
    else if (v.granary >= 1.5) { v.granary -= 1.5; fed = true; v.relief = (v.relief ?? 0) + 1; }
    if (fed) { p.hp = Math.min(100, p.hp + 3); const paid = Math.min(cost, Math.max(0, p.money)); p.money -= paid; v.treasury += paid; if (paid < cost) p.mood -= 1; }
    else { p.hp -= 8; p.mood -= 4; hungry++; }
    p.mood += (60 - p.mood) * 0.04;
  }
  // keep warm
  if (v.stock.wood >= u.wood) v.stock.wood -= u.wood;
  else { v.stock.wood = 0; if (sea === 'winter') { for (const p of people) p.hp -= 2.5; if (s.day - (v.lastCold ?? -99) > 30) { v.lastCold = s.day; log(s, 2, `${v.name} ran out of firewood. People are burning furniture to stay warm.`, v.id); } } }
  for (const g of GOODS) v.stock[g] = r2(Math.max(0, v.stock[g]));
  if (v.relief && s.day - (v.lastRelief ?? -99) > 30) { v.lastRelief = s.day; log(s, 2, `${v.name} opened its granary to feed the hungry.`, v.id); }
  v.relief = 0;
  if (hungry > pop * 0.1 && s.day - v.lastHunger > 30) { v.lastHunger = s.day; log(s, 3, `Famine in ${v.name}: the stores are empty and ${hungry} people went without food.`, v.id); }
  v.hungry = hungry;
  // prices follow days of supply left
  for (const g of GOODS) {
    const daysLeft = v.stock[g] / Math.max(0.1, u[g]);
    const target = BASE[g] * clamp(1.9 - daysLeft / TARGET_DAYS[g], 0.35, 4);
    v.price[g] = r2(v.price[g] + (target - v.price[g]) * 0.08);
    const guild = v.guilds[Object.keys(MAKES).find((j) => MAKES[j] === g)];
    if (guild?.floor && v.price[g] < guild.floor) v.price[g] = guild.floor;
  }
  // storage spoils: grain keeps, bread doesn't
  v.stock.bread = r2(v.stock.bread * 0.9);
  v.stock.flour = r2(v.stock.flour * 0.99);
  v.stock.grain = r2(Math.min(v.stock.grain, pop * 120));
  for (const g of ['wood', 'stone', 'tools']) v.stock[g] = r2(Math.min(v.stock[g], pop * 60 + 400));
}

function weather(s, sea, dos) {
  for (const [reg, w] of Object.entries(s.weather)) {
    for (const k of ['drought', 'flood', 'bumper']) if (w[k] > 0) { w[k]--; if (!w[k] && k === 'drought') log(s, 2, `The drought in the ${reg} broke. Rain at last.`); }
    if (sea === 'summer' && !w.drought && chance(s, 1 / 150)) { w.drought = 20 + Math.floor(next(s) * 35); log(s, 3, `A drought began in the ${reg}. The wheat is wilting.`); }
    if (sea === 'spring' && !w.flood && chance(s, 1 / 300)) {
      w.flood = 6; log(s, 2, `The rivers of the ${reg} flooded the low fields.`);
      for (const v of s.villages) if (v.region === reg) v.stock.grain = r2(v.stock.grain * 0.75);
    }
    if (sea === 'autumn' && dos === 0 && chance(s, 0.3)) { w.bumper = 45; log(s, 2, `A bumper harvest in the ${reg}: the barns are full.`); }
  }
}

// traders move surplus to where it's scarce, and get rich doing it
function trade(s, byV) {
  if (s.villages.length < 2) return;
  for (const v of s.villages) for (const p of byV.get(v.id)) {
    if (p.job !== 'trader' || !worker(p)) continue;
    let best = null;
    for (const o of s.villages) if (o !== v && byV.get(o.id).length) for (const g of ['grain', 'flour', 'wood', 'stone', 'tools']) {
      const gain = o.price[g] - v.price[g] * 1.3;
      if (v.stock[g] > 20 && gain > 0 && (!best || gain > best.gain)) best = { o, g, gain };
    }
    if (!best) continue;
    const q = r2(Math.min(15, v.stock[best.g] * 0.1));
    v.stock[best.g] = r2(v.stock[best.g] - q); best.o.stock[best.g] = r2(best.o.stock[best.g] + q); p.money += q * best.gain * 0.5;
    if (q * best.gain > 15 && chance(s, 0.05)) log(s, 1, `${full(p)} carted ${best.g} from ${v.name} to ${best.o.name} and made a tidy profit.`, v.id);
  }
}

function matchmake(s, v, max = 2) {
  const singles = living(s, v.id).filter((p) => !p.partner && p.age >= 18 * YEAR && p.age <= 50 * YEAR);
  for (let i = 0; i + 1 < singles.length && max > 0; i += 2) {
    const a = singles[i], b = singles[i + 1];
    a.partner = b.id; b.partner = a.id; b.fam = a.fam; max--;
    if (s.day > 0 && chance(s, 0.35)) log(s, 1, `${a.name} and ${b.name} were married in ${v.name}.`, v.id);
  }
}

function life(s, byV) {
  for (const v of s.villages) {
    const people = byV.get(v.id), cap = v.houses * 5;
    for (const p of people) {
      if (!p.alive) continue;
      p.age += AGE_STEP;
      if (p.age >= 16 * YEAR && p.age - AGE_STEP < 16 * YEAR) { p.job = needJob(s, v, people); if (chance(s, 0.08)) log(s, 0, `${full(p)} of ${v.name} came of age and took up work as a ${p.job}.`, v.id); }
      const old = Math.max(0, p.age / YEAR - 58);
      if (p.hp <= 0 || chance(s, (old * old) / 9000)) die(s, p, v, p.hp <= 0 ? (v.hungry ? 'hunger' : s.day - (v.lastFever ?? -99) < 40 ? 'fever' : 'cold') : 'old age');
    }
    if (s.day % 20 === 0) matchmake(s, v);
    const alive = people.filter((p) => p.alive).length;
    const fedWell = v.stock.grain > alive * 20 && !v.hungry;
    for (const p of people) {
      if (!p.alive || !p.partner || p.id > p.partner) continue;
      const q = s.people.find((x) => x.id === p.partner);
      if (!q?.alive || Math.min(p.age, q.age) > 42 * YEAR || alive >= cap || !fedWell || p.mood < 40) continue;
      if (chance(s, 1 / 110)) { const c = birth(s, v.id, [p.id, q.id]); if (chance(s, 0.2)) log(s, 1, `A child, ${c.name}, was born to the ${p.fam} family of ${v.name}.`, v.id); }
    }
  }
}
function die(s, p, v, why) {
  p.alive = false; p.dead = s.day; p.cause = why;
  const heir = s.people.find((q) => q.id === p.partner && q.alive) ?? s.people.find((q) => q.alive && q.parents?.includes(p.id));
  if (heir) heir.money += p.money; else v.treasury += p.money;
  p.money = 0;
  if (p.partner) { const q = s.people.find((x) => x.id === p.partner); if (q) q.partner = null; }
  const notable = v.leader === p.id || ageY(p) >= 78;
  if (notable) p.notable = true;
  if (notable || why === 'hunger' || why === 'cold') log(s, notable ? 2 : 1, `${full(p)} of ${v.name} died of ${why}, aged ${ageY(p)}.${v.leader === p.id ? ' The village is without a leader.' : ''}`, v.id);
  if (v.leader === p.id) v.leader = null;
}

// each month, a few workers move from trades with too many hands to trades with too few
function drift(s, v, people, sea) {
  const adults = people.filter((p) => p.alive && worker(p) && p.age < 60 * YEAR);
  const need = needs(v, people.length, sea), have = Object.fromEntries(JOBS.map((j) => [j, adults.filter((p) => p.job === j).length]));
  const short = JOBS.filter((j) => have[j] < need[j] * 0.8).sort((a, b) => have[a] / need[a] - have[b] / need[b]);
  const over = JOBS.filter((j) => have[j] > need[j] * 1.3 + 1).sort((a, b) => have[b] / need[b] - have[a] / need[a]);
  let moved = 0;
  const moves = {};
  while (short.length && over.length && moved < Math.max(2, adults.length / 10)) {
    const to = short[0], from = over[0];
    const p = adults.find((x) => x.job === from && !(v.guilds[from] && chance(s, 0.6)));
    if (!p) { over.shift(); continue; }
    p.job = to; p.skill = Math.max(0.6, p.skill - 0.25); moved++; have[from]--; have[to]++;
    moves[to] = (moves[to] ?? 0) + 1;
    if (have[to] >= need[to] * 0.8) short.shift();
    if (have[from] <= need[from] * 1.3 + 1) over.shift();
  }
  const top = Object.entries(moves).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 2) log(s, 1, `In ${v.name}, ${top[1]} people took up work as ${top[0]}s, where hands were short.`, v.id);
}

function institutions(s, byV) {
  for (const v of s.villages) {
    const people = byV.get(v.id).filter((p) => p.alive);
    if (!people.length) { if (!v.abandoned) { v.abandoned = s.day; log(s, 3, `${v.name} stands empty. The last of its people are gone.`, v.id); } continue; }
    if (v.abandoned) { log(s, 2, `${v.name} has people again.`, v.id); v.abandoned = null; }
    // a leader every 90 days, chosen by standing
    if ((s.day - v.founded) % 90 === 0 || v.leader == null) {
      const adults = people.filter((p) => p.age >= 25 * YEAR);
      const score = (p) => p.money / 10 + ageY(p) + p.skill * 20;
      const best = adults.sort((a, b) => score(b) - score(a) || a.id - b.id)[0];
      if (best && best.id !== v.leader) {
        v.leader = best.id;
        v.policy = pick(s, ['frugal', 'generous', 'builder']);
        log(s, 2, `${full(best)}, ${best.job ?? 'elder'}, was chosen to lead ${v.name}. ${({ frugal: 'Expect a tight purse and a full granary.', generous: 'There will be feasts.', builder: 'There will be building.' })[v.policy]}`, v.id);
      }
    }
    // granary: a frugal leader puts away grain when it's plentiful
    const gTarget = people.length * (v.policy === 'frugal' ? 60 : v.policy === 'builder' ? 15 : 30);
    if (v.granary < gTarget && v.stock.grain > people.length * 50) { v.stock.grain -= 10; v.granary += 10; }
    // houses for a growing village
    if (people.length >= v.houses * 5 - 3 && v.houses < maxHouses(v) && v.stock.stone >= 15 && v.stock.wood >= 25) {
      v.stock.stone -= 15; v.stock.wood -= 25; v.houses++;
      if (v.policy === 'builder' || chance(s, 0.25)) log(s, 1, `${v.name} raised a new house. It now has ${v.houses}.`, v.id);
    }
    if (v.policy === 'generous' && (s.day - v.founded) % 90 === 45 && v.stock.bread > people.length) { for (const p of people) p.mood += 8; log(s, 1, `${v.name} held a feast at its leader’s expense.`, v.id); }
    // guilds: a trade with many members organizes, and from time to time pushes its price up
    for (const job of Object.keys(MAKES)) {
      const members = people.filter((p) => p.job === job), g = v.guilds[job];
      if (!g && members.length >= 5 && chance(s, 1 / 60)) { v.guilds[job] = { since: s.day, floor: null }; log(s, 2, `The ${job}s of ${v.name} formed a guild.`, v.id); }
      else if (g && members.length < 3) { delete v.guilds[job]; log(s, 2, `The ${job}s’ guild of ${v.name} dissolved: too few members left.`, v.id); }
      else if (g && (s.day - g.since) % 180 === 179 && v.price[MAKES[job]] < BASE[MAKES[job]] * 1.4 && chance(s, 0.5)) {
        const good = MAKES[job];
        g.floor = r2(Math.max(v.price[good], BASE[good]) * 1.15);
        for (const p of people) { if (p.job === job) p.money += 5; else p.mood -= 3; }
        log(s, 2, `The ${job}s’ guild of ${v.name} raised ${good} prices to ${g.floor} coins. There is grumbling in the market.`, v.id);
      } else if (g?.floor && (s.day - g.since) % 180 === 89 && v.leader != null && people.find((p) => p.id === v.leader)?.job !== job && chance(s, 0.35)) {
        g.floor = null;
        log(s, 2, `${full(people.find((p) => p.id === v.leader))} of ${v.name} forced the ${job}s’ guild to drop its price floor.`, v.id);
      }
    }
    // full and nowhere left to settle: a family leaves for the lands beyond the hills
    if (v.houses >= maxHouses(v) && people.length >= v.houses * 5 - 1 && chance(s, 1 / 25)) {
      const fam = people.find((p) => p.partner && p.age < 40 * YEAR && p.id !== v.leader);
      if (fam) {
        const leaving = people.filter((p) => p.id === fam.id || p.id === fam.partner || (p.parents?.includes(fam.id) && p.age < 16 * YEAR));
        // a village with room nearby comes first; the lands beyond the hills if there's none
        const room = s.villages.filter((o) => o !== v && byV.get(o.id)?.length && byV.get(o.id).filter((p) => p.alive).length + leaving.length <= o.houses * 5 - 2)
          .sort((a, b) => (a.x - v.x) * (a.x - v.x) + (a.y - v.y) * (a.y - v.y) - ((b.x - v.x) * (b.x - v.x) + (b.y - v.y) * (b.y - v.y)))[0];
        if (room) {
          for (const p of leaving) p.v = room.id;
          byV.set(room.id, [...byV.get(room.id), ...leaving]);
          if (chance(s, 0.5)) log(s, 1, `The ${fam.fam} family moved from crowded ${v.name} to ${room.name}, where there was room.`, v.id);
        } else {
          for (const p of leaving) { p.alive = false; p.dead = s.day; p.cause = 'emigrated'; }
          if (chance(s, 0.4)) log(s, 1, `The ${fam.fam} family left ${v.name} for the lands beyond the hills. There was no room to stay.`, v.id);
        }
        byV.set(v.id, byV.get(v.id).filter((p) => p.alive && p.v === v.id));
      }
    }
    // a crowded village sends settlers out
    if (people.length > maxHouses(v) * 4 && s.villages.length < 7 && s.day - v.founded > 150 && chance(s, 1 / 45)) {
      const [site] = findSites(s, 1);
      if (site) {
        const nv = foundVillage(s, site[0], site[1], s.day);
        nv.stock = { grain: 400, flour: 20, bread: 30, wood: 150, stone: 40, tools: 8 };
        for (const g of ['grain', 'wood']) v.stock[g] = r2(Math.max(0, v.stock[g] - nv.stock[g] / 2));
        const movers = people.filter((p) => p.age >= 18 * YEAR && p.age < 40 * YEAR && p.id !== v.leader).slice(0, 10);
        const ids = new Set(movers.map((p) => p.id));
        for (const p of movers) { const q = s.people.find((x) => x.id === p.partner); if (q?.alive && ids.size < people.length * 0.3) ids.add(q.id); }
        let n = 0;
        for (const p of people) if ((ids.has(p.id) || (p.parents?.some((x) => ids.has(x)) && p.age < 16 * YEAR)) && n < people.length * 0.38) { p.v = nv.id; n++; }
        // the rest of today's code works from byV: move the settlers there too
        byV.set(nv.id, people.filter((p) => p.v === nv.id));
        byV.set(v.id, byV.get(v.id).filter((p) => p.v === v.id));
        log(s, 3, `Settlers from ${v.name} set out to the ${nv.region} and founded ${nv.name}.`, nv.id);
      }
    }
  }
}

function events(s, byV) {
  for (const v of s.villages) {
    const people = byV.get(v.id).filter((p) => p.alive);
    if (!people.length) continue;
    const guards = people.filter((p) => p.job === 'guard').length;
    if (chance(s, 1 / 240) && guards < people.length / 20) { v.stock.grain = r2(v.stock.grain * 0.6); v.stock.tools = r2(v.stock.tools * 0.5); log(s, 3, `Bandits raided ${v.name} and carried off much of the grain.${guards ? '' : ' There were no guards.'}`, v.id); }
    if (chance(s, 1 / 450)) { v.stock.wood = r2(v.stock.wood * 0.5); if (v.houses > 4) v.houses--; log(s, 2, `Fire in ${v.name}: a house and half the woodpile burned.`, v.id); }
    if (chance(s, 1 / 600)) { v.lastFever = s.day; for (const p of people) if (chance(s, 0.35)) p.hp -= 35; log(s, 3, `A fever spread through ${v.name}.`, v.id); }
    if (chance(s, 1 / 220)) { v.stock.tools += 10; log(s, 1, `A caravan from beyond the hills sold tools in ${v.name}.`, v.id); }
    if (chance(s, 1 / 900)) { v.mods.stone = r2(v.mods.stone + 0.2); log(s, 2, `Masons near ${v.name} opened a new quarry.`, v.id); }
    if (s.day % YEAR === 265 && !v.hungry) { for (const p of people) p.mood += 12; log(s, 1, `${v.name} held its harvest festival.`, v.id); }
  }
}

function quietDay(s, byV) {
  const live = s.villages.filter((v) => byV.get(v.id).some((p) => p.alive));
  if (!live.length) { log(s, 0, 'The land is empty and quiet.'); return; }
  const v = live[s.day % live.length], people = byV.get(v.id).filter((p) => p.alive);
  const p = people[Math.floor(next(s) * people.length)];
  const lines = [
    () => `A quiet day. Bread in ${v.name} sold for ${v.price.bread} coins.`,
    () => `${full(p)}, ${p.job ? `a ${p.job}` : 'a child'} of ${v.name}, had an ordinary day.${p.mood > 66 ? ' A good one.' : p.mood < 45 ? ' Times are hard.' : ''}`,
    () => `${v.name} has ${people.length} people and ${v.houses} houses.`,
    () => `Grain in ${v.name}: ${v.price.grain} coins.${v.stock.grain > people.length * 60 ? ' The barns are full.' : v.stock.grain < people.length * 8 ? ' The barns are nearly empty.' : ''}`,
  ];
  log(s, 0, lines[Math.floor(next(s) * lines.length)](), v.id);
}

// ── fingerprint: compare it with a friend's browser to check you're seeing the same world
export function fingerprint(s) {
  const str = `${s.day}|${living(s).length}|${s.villages.map((v) => `${v.name}:${v.price.bread}:${v.houses}`).join(',')}|${s.r}`;
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
export function advanceTo(s, day) { while (s.day <= day) step(s); return s; }
