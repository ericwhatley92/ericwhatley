// rules.js: player-designed automation. A rule is data:
//   { id, name, on, when: COND, and?: COND, then: [ACTION], else?: [ACTION] }
//   COND   = { kind: 'res', res, op: '<'|'>', value } | { kind: 'stat', stat: 'pop'|'stability'|'health'|'foodDays', op, value }
//          | { kind: 'season', is: 'spring'|'summer'|'autumn'|'winter' }
//   ACTION = { do: 'prio', type, p } | { do: 'power', type, on } | { do: 'research', id } | { do: 'notify', text }
// Rules run every game hour. Actions are idempotent, so a rule that stays true doesn't pile up;
// the log records only when a rule's outcome changes. Rules are plain JSON: they export and import
// as blueprints, and are validated before they run.
import { BUILDINGS } from '../content/buildings.js';
import { RESOURCES } from '../content/resources.js';
import { TECH } from '../content/tech.js';
import { effect, has, season, note, HOURS_PER_DAY } from './sim.js';

export const ruleSlots = (s) => effect(s, 'ruleSlots');
export const canElse = (s) => has(s, 'ruleElse');
export const STATS = { pop: 'Population', stability: 'Stability', health: 'Health', foodDays: 'Days of food' };

function stat(s, k) {
  if (k === 'foodDays') return s.res.food / Math.max(1, s.pop.n);
  return k === 'pop' ? s.pop.n : s.pop[k];
}
export function test(s, c) {
  if (!c) return true;
  if (c.kind === 'season') return season(s) === c.is;
  const v = c.kind === 'res' ? s.res[c.res] ?? 0 : stat(s, c.stat);
  return c.op === '<' ? v < c.value : v > c.value;
}
export function describeCond(c) {
  if (!c) return '';
  if (c.kind === 'season') return `it is ${c.is}`;
  const what = c.kind === 'res' ? RESOURCES[c.res].name.toLowerCase() : STATS[c.stat].toLowerCase();
  return `${what} ${c.op === '<' ? 'falls below' : 'rises above'} ${c.value}`;
}
export function describeAction(a) {
  if (a.do === 'prio') return `set ${BUILDINGS[a.type].name.toLowerCase()} priority to ${a.p}`;
  if (a.do === 'power') return `switch every ${BUILDINGS[a.type].name.toLowerCase()} ${a.on ? 'on' : 'off'}`;
  if (a.do === 'research') return `research ${TECH[a.id].name}`;
  if (a.do === 'notify') return `notify: “${a.text}”`;
  return '?';
}

export function runRules(s, command) {
  for (const r of s.rules) {
    if (!r.on) continue;
    const ok = test(s, r.when) && test(s, r.and);
    const acts = ok ? r.then : r.else ?? [];
    const was = s.ruleState[r.id];
    for (const a of acts) {
      if (a.do === 'notify') { if (was !== ok) note(s, `🤖 ${r.name}: ${a.text}`, 'auto'); continue; }
      if (a.do === 'prio') command(s, { do: 'prio', type: a.type, p: a.p });
      else if (a.do === 'power') command(s, { do: 'power', type: a.type, on: a.on });
      else if (a.do === 'research' && s.research.current !== a.id) command(s, { do: 'research', id: a.id });
    }
    if (was !== ok) {
      if (acts.some((a) => a.do !== 'notify')) note(s, `🤖 ${r.name}: ${ok ? describeCond(r.when) : 'no longer true'}, so ${acts.filter((a) => a.do !== 'notify').map(describeAction).join(', ')}.`, 'auto');
      s.ruleState[r.id] = ok;
      r.fired = (r.fired ?? 0) + 1;
    }
  }
}

// validation: anything that comes from an import or the editor goes through here
const OPS = ['<', '>'], SEAS = ['spring', 'summer', 'autumn', 'winter'];
function badCond(c) {
  if (!c || typeof c !== 'object') return 'Missing condition.';
  if (c.kind === 'season') return SEAS.includes(c.is) ? null : 'Unknown season.';
  if (c.kind === 'res') return RESOURCES[c.res] && OPS.includes(c.op) && Number.isFinite(c.value) ? null : 'Bad resource condition.';
  if (c.kind === 'stat') return STATS[c.stat] && OPS.includes(c.op) && Number.isFinite(c.value) ? null : 'Bad condition.';
  return 'Unknown condition.';
}
function badAction(a) {
  if (!a || typeof a !== 'object') return 'Bad action.';
  if (a.do === 'prio') return BUILDINGS[a.type] && a.p >= 1 && a.p <= 5 ? null : 'Bad priority action.';
  if (a.do === 'power') return BUILDINGS[a.type] && typeof a.on === 'boolean' ? null : 'Bad switch action.';
  if (a.do === 'research') return TECH[a.id] ? null : 'Unknown technology.';
  if (a.do === 'notify') return typeof a.text === 'string' && a.text.length <= 120 ? null : 'Notification text is too long.';
  return 'Unknown action.';
}
export function validateRule(r) {
  if (!r || typeof r !== 'object' || typeof r.id !== 'string' || typeof r.name !== 'string' || r.name.length > 60) return 'A rule needs an id and a short name.';
  const e = badCond(r.when) ?? (r.and ? badCond(r.and) : null);
  if (e) return e;
  if (!Array.isArray(r.then) || !r.then.length || r.then.length > 4) return 'A rule needs one to four actions.';
  for (const a of [...r.then, ...(r.else ?? [])]) { const x = badAction(a); if (x) return x; }
  if (r.else && (!Array.isArray(r.else) || r.else.length > 4)) return 'Too many “otherwise” actions.';
  return null;
}
export { HOURS_PER_DAY };
