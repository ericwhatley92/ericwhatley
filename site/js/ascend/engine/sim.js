// sim.js: the simulation core. Owns the state shape, validates player commands, and advances time
// one game hour at a time by running each system in order. No DOM, no Date, no Math.random:
// the same save plus the same commands always produces the same future.
import { generate, T, TNAME, idx, inMap, dist, landFor, inLand } from './world.js';
import { rand } from './rng.js';
import { BUILDINGS } from '../content/buildings.js';
import { TECH } from '../content/tech.js';
import { RESOURCE_IDS } from '../content/resources.js';
import { AGES } from '../content/ages.js';
import { economy } from '../systems/economy.js';
import { people } from '../systems/people.js';
import { hazards } from '../systems/hazards.js';
import { research } from '../systems/research.js';
import { events, resolve } from '../systems/events.js';
import { combat, setRally } from '../systems/combat.js';
import { story, newStory, visit, siteAt, perk } from '../systems/story.js';
import { defaultFounder, sanitizeFounder } from '../content/founder.js';
import { RAID_LEVELS } from '../content/units.js';
import { runRules, ruleSlots, validateRule } from './rules.js';

export const VERSION = 5;   // save format. Bump it with a migration in save.js and new fixtures in test/fixtures.
export const CONTENT_VERSION = 'age1.3';
export const HOURS_PER_DAY = 24, DAYS_PER_SEASON = 30, SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const DAYS_PER_YEAR = DAYS_PER_SEASON * 4;

export const dayOf = (s) => Math.floor(s.t / HOURS_PER_DAY);
export const seasonIdx = (s) => Math.floor((dayOf(s) % DAYS_PER_YEAR) / DAYS_PER_SEASON);
export const season = (s) => SEASONS[seasonIdx(s)];
export const yearOf = (s) => Math.floor(dayOf(s) / DAYS_PER_YEAR) + 1;
export const hourOf = (s) => s.t % HOURS_PER_DAY;

export function newGame({ seed = 1 + Math.floor(Math.random() * 999999), name = 'New Horizon', raids = 'normal', founder = null } = {}) {
  const map = generate(seed);
  const s = {
    v: VERSION, content: CONTENT_VERSION, name, seed, rng: { r: seed >>> 0 }, t: 6 * 24, // start on day 6 of spring
    map, b: [], nextId: 1, res: Object.fromEntries(RESOURCE_IDS.map((r) => [r, 0])), made: {},
    pop: { n: 8, health: 90, stability: 65, homeless: 0, hungry: 0, thirsty: 0, cold: 0 },
    prio: {}, research: { done: [], current: null, progress: 0 }, rules: [], ruleState: {},
    log: [], stats: [], flow: { prod: {}, use: {} }, flowDay: { prod: {}, use: {} }, age: 1, won: {},
    events: { next: 0, active: null, history: [] }, mods: [],
    options: { raids: RAID_LEVELS[raids] ? raids : 'normal' }, units: [], combat: { next: 60 * 24, rally: null, raid: null, history: [] },
    playMs: 0, lastExportPlay: 0, created: Date.now(),
  };
  Object.assign(s.res, { food: 80, wood: 60, stone: 16 });
  place(s, 'hall', map.start.x, map.start.y);
  s.founder = sanitizeFounder(founder ?? defaultFounder(seed), seed);
  s.story = newStory(s);
  note(s, `${name} is founded: eight settlers, a town hall, and a valley to tame.`, 'big');
  note(s, 'Start with food and water: a forager’s camp and a well. Then wood, and a hut or two before winter.');
  return s;
}

export function note(s, msg, cls = '') { s.log.push({ t: s.t, msg, cls }); if (s.log.length > 300) s.log.splice(0, s.log.length - 300); }
export const land = (s) => landFor(s.age);
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
export const known = (s, techId) => !techId || s.research.done.includes(techId);
export const effect = (s, key) => s.research.done.reduce((a, id) => a + (TECH[id].effects?.[key] ?? 0), 0);
export const has = (s, key) => s.research.done.some((id) => TECH[id].effects?.[key]);

// ── what's where
export const buildingAt = (s, x, y) => s.b.find((b) => b.x === x && b.y === y);
export function countNear(s, x, y, terrain, radius) {
  let n = 0;
  for (let j = -radius; j <= radius; j++) for (let i = -radius; i <= radius; i++) {
    if (!inMap(x + i, y + j) || Math.hypot(i, j) > radius + 0.01) continue;
    const k = idx(x + i, y + j);
    if (terrain === 'forest' ? s.map.forest[k] > 0.15 : s.map.t[k] === T[terrain]) n++;
  }
  return n;
}
export function siteProblem(s, type, x, y) {
  const def = BUILDINGS[type];
  if (!inMap(x, y)) return 'Off the map.';
  if (!inLand(land(s), x, y)) return `This land opens in Age ${ROMAN[Math.min(s.age + 1, 7)]}${AGES[s.age]?.name ? ` (${AGES[s.age].name})` : ''}.`;
  if (buildingAt(s, x, y)) return 'Something is already built here.';
  const tile = s.map.t[idx(x, y)];
  if (tile === T.water) return 'Can’t build on water.';
  if (siteAt(s, x, y)) return 'Something old stands here. Click it to look closer.';
  if (def.site?.on && !def.site.on.includes(TNAME[tile])) return `Needs ${def.site.on.join(' or ')}.`;
  if (tile === T.forest && s.map.forest[idx(x, y)] > 0.15 && !def.site?.on) return 'Clear the forest first (a woodcutter will), or pick open ground.';
  if (def.site?.near) for (const [ter, min] of Object.entries(def.site.near)) {
    if (ter === 'radius') continue;
    if (countNear(s, x, y, ter, def.site.near.radius) < min) return `Needs ${ter} within ${def.site.near.radius} tile${def.site.near.radius > 1 ? 's' : ''}.`;
  }
  return null;
}
export const reachers = (s) => s.b.filter((b) => BUILDINGS[b.type].reach && !b.fire);
export const inReach = (s, b) => { const extra = perk(s, 'reach'); return reachers(s).some((r) => dist(r, b) <= BUILDINGS[r.type].reach + extra + 0.01); };
export const wellsNear = (s, b, r) => s.b.some((w) => w.type === 'well' && dist(w, b) <= r + 0.01);
export function storageCap(s) {
  let cap = 0, food = 0;
  for (const b of s.b) { cap += BUILDINGS[b.type].storage ?? 0; food += BUILDINGS[b.type].foodStorage ?? 0; }
  return { cap, food: cap + food, granary: food };
}
export const housing = (s) => s.b.reduce((a, b) => a + (b.fire ? 0 : BUILDINGS[b.type].housing ?? 0), 0);

function place(s, type, x, y) {
  const b = { id: s.nextId++, type, x, y, on: true, workers: 0, status: '', built: s.t };
  s.b.push(b);
  return b;
}

// ── commands: everything the player (or a rule) can do. Returns null on success, or a reason.
export function command(s, c) {
  if (c.do === 'build') {
    const def = BUILDINGS[c.type];
    if (!def) return 'Unknown building.';
    if (def.unique && s.b.some((b) => b.type === c.type)) return 'You can only have one.';
    if (!known(s, def.tech)) return `Research ${TECH[def.tech].name} first.`;
    const p = siteProblem(s, c.type, c.x, c.y); if (p) return p;
    for (const [r, n] of Object.entries(def.cost)) if ((s.res[r] ?? 0) < n) return `Not enough ${r}: need ${n}, have ${Math.floor(s.res[r] ?? 0)}.`;
    for (const [r, n] of Object.entries(def.cost)) s.res[r] -= n;
    place(s, c.type, c.x, c.y);
    return null;
  }
  if (c.do === 'demolish') {
    const b = s.b.find((x) => x.id === c.id);
    if (!b) return 'Nothing there.';
    if (b.type === 'hall') return 'The town hall stays.';
    for (const [r, n] of Object.entries(BUILDINGS[b.type].cost)) s.res[r] += Math.floor(n / 2);
    s.b = s.b.filter((x) => x !== b);
    return null;
  }
  if (c.do === 'toggle') { const b = s.b.find((x) => x.id === c.id); if (!b) return 'Nothing there.'; b.on = c.on ?? !b.on; return null; }
  if (c.do === 'prio') { if (!BUILDINGS[c.type]) return 'Unknown building.'; s.prio[c.type] = Math.max(1, Math.min(5, c.p | 0)); return null; }
  if (c.do === 'power') { for (const b of s.b) if (b.type === c.type) b.on = !!c.on; return null; }
  if (c.do === 'research') {
    const t = TECH[c.id];
    if (!t) return 'Unknown technology.';
    if (s.research.done.includes(c.id)) return 'Already known.';
    if (!t.needs.every((n) => s.research.done.includes(n))) return `Needs ${t.needs.map((n) => TECH[n].name).join(' and ')} first.`;
    if (s.research.current !== c.id) { s.research.current = c.id; s.research.progress = s.research.progress && s.research.current === c.id ? s.research.progress : 0; }
    return null;
  }
  if (c.do === 'saveRule') {
    const err = validateRule(c.rule); if (err) return err;
    const i = s.rules.findIndex((r) => r.id === c.rule.id);
    if (i < 0 && s.rules.length >= ruleSlots(s)) return `All ${ruleSlots(s)} rule slots are in use. Research unlocks more.`;
    if (i < 0) s.rules.push(c.rule); else s.rules[i] = c.rule;
    return null;
  }
  if (c.do === 'visit') return visit(s, c.x, c.y);
  if (c.do === 'founder') { s.founder = sanitizeFounder({ ...s.founder, ...c.founder, look: { ...s.founder.look, ...(c.founder?.look ?? {}) } }, s.seed); return null; }
  if (c.do === 'rally') return setRally(s, c.x ?? null, c.y ?? null);
  if (c.do === 'option') {
    if (c.key !== 'raids' || !RAID_LEVELS[c.value]) return 'Unknown option.';
    s.options.raids = c.value; return null;
  }
  if (c.do === 'choose') return resolve(s, Number.isInteger(c.i) ? c.i : -1);
  if (c.do === 'deleteRule') { s.rules = s.rules.filter((r) => r.id !== c.id); delete s.ruleState[c.id]; return null; }
  return 'Unknown command.';
}

// ── time
export function tick(s, hours = 1) {
  for (let h = 0; h < hours; h++) {
    economy(s);
    people(s);
    hazards(s);
    combat(s);
    research(s);
    events(s);
    story(s);
    if (ruleSlots(s)) runRules(s, command);
    s.t++;
    if (s.t % HOURS_PER_DAY === 0) endOfDay(s);
  }
}
function endOfDay(s) {
  s.flowDay = s.flow; s.flow = { prod: {}, use: {} };
  s.stats.push({ d: dayOf(s), pop: s.pop.n, food: Math.round(s.res.food), wood: Math.round(s.res.wood), stab: Math.round(s.pop.stability), health: Math.round(s.pop.health) });
  if (s.stats.length > 720) s.stats.shift();
  if (dayOf(s) % DAYS_PER_SEASON === 0) note(s, `${season(s)[0].toUpperCase()}${season(s).slice(1)} begins, year ${yearOf(s)}.${season(s) === 'winter' ? ' Nothing grows until spring.' : season(s) === 'autumn' ? ' Harvest time: fill the stores.' : ''}`, season(s) === 'winter' ? 'warn' : '');
  if (season(s) === 'autumn' && dayOf(s) % DAYS_PER_SEASON === 20) note(s, 'Ten days until winter. Farms and foragers will stop producing. Check the food and firewood forecast in Insights.', 'warn');
  const goal = AGES[s.age - 1].goal;
  if (goal && !s.won[s.age] && known(s, goal.tech) && s.pop.n >= goal.pop && Object.entries(goal.made).every(([r, n]) => (s.made[r] ?? 0) >= n)) {
    s.won[s.age] = s.t;
    note(s, `🏆 Age ${s.age} complete. ${s.name} has iron, tools and people: the Industrial Age is next. (Age II is being built; keep playing, and your save will carry over.)`, 'big');
  }
}
// a cheap fingerprint of the state, for determinism checks
export function fingerprint(s) {
  const str = JSON.stringify([s.t, s.rng.r, s.pop, s.res, s.b.map((b) => [b.type, b.x, b.y, b.on]), s.research]);
  let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
export { rand };
