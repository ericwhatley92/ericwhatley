// economy.js: jobs, production chains, tools, storage and spoilage. Runs once per game hour.
// Each building records a status explaining what's limiting it, which Insights turns into a
// root-cause chain ("tools are short because the workshop has no stone because...").
import { BUILDINGS } from '../content/buildings.js';
import { RESOURCES } from '../content/resources.js';
import { seasonIdx, inReach, storageCap, effect, countNear } from '../engine/sim.js';
import { idx, inMap } from '../engine/world.js';
import { modMul } from './events.js';
import { perk } from './story.js';

const GROW = [0.8, 1.2, 1.6, 0];      // farms by season
const WILD = [1, 1.1, 1.15, 0.35];    // foragers by season
export const WORK_SHARE = 0.75, HALL_RESEARCH = 0.03;
// food comes first unless the player says otherwise; research waits for spare hands
export const prioOf = (s, type) => s.prio[type] ?? BUILDINGS[type].prio ?? 3;
const add = (m, k, v) => { m[k] = (m[k] ?? 0) + v; };

export function economy(s) {
  const si = seasonIdx(s), { cap, food: foodCap } = storageCap(s);
  // jobs: fill buildings by priority, then by age
  const able = Math.max(0, Math.round(s.pop.n * WORK_SHARE * (s.pop.health / 100)));
  const jobs = s.b.filter((b) => BUILDINGS[b.type].workers && b.on && !b.fire && !(b.closed > s.t))
    .sort((a, b) => prioOf(s, b.type) - prioOf(s, a.type) || a.id - b.id);
  let free = able;
  for (const b of s.b) b.workers = 0;
  for (const b of jobs) { const n = Math.min(BUILDINGS[b.type].workers, free); b.workers = n; free -= n; }
  s.pop.idle = free;
  s.pop.jobs = jobs.reduce((a, b) => a + BUILDINGS[b.type].workers, 0);
  // tools: iron first, then stone
  const toolKind = s.res.irontools >= 0.5 ? 'irontools' : s.res.tools >= 0.5 ? 'tools' : null;
  const toolBoost = toolKind === 'irontools' ? 1.5 : toolKind === 'tools' ? 1.25 : 1;
  const morale = 0.6 + 0.4 * (s.pop.stability / 100), work = modMul(s, 'work');
  let toolUse = 0;
  for (const b of s.b) {
    const def = BUILDINGS[b.type];
    if (b.fire) { b.status = 'on fire'; continue; }
    if (!def.workers) { b.status = ''; continue; }
    if (!b.on) { b.status = 'switched off'; continue; }
    if (b.closed > s.t) { b.status = 'storm damage (closed)'; continue; }
    if (!b.workers) { b.status = 'no workers'; continue; }
    let rate = b.workers * toolBoost * morale * work;
    const reach = inReach(s, b);
    if (!reach) rate *= 0.5;
    let why = reach ? '' : 'out of reach (half speed)';
    if (def.seasonal) { rate *= GROW[si] * (1 + effect(s, 'farmYield')) * modMul(s, 'farm') * perk(s, 'farm'); if (!GROW[si]) why = 'winter: nothing grows'; }
    if (def.wild) rate *= WILD[si];
    if (b.type === 'woodcutter') {
      const trees = forestAround(s, b, 2);
      rate *= Math.min(1, trees / 6) * perk(s, 'woodcut');
      if (trees < 0.5) why = 'no forest left nearby';
      else if (trees < 6) why = why || 'thin forest (slow)';
    }
    // inputs limit how much can be made
    let scale = 1, short = null;
    for (const [r, u] of Object.entries(def.uses ?? {})) {
      const need = u * rate;
      if (s.res[r] < need) { const f = s.res[r] / need; if (f < scale) { scale = f; short = r; } }
    }
    if (short && scale < 0.05) { b.status = `needs ${RESOURCES[short].name.toLowerCase()}`; b.short = short; continue; }
    b.short = short;
    for (const [r, u] of Object.entries(def.uses ?? {})) { const q = u * rate * scale; s.res[r] -= q; add(s.flow.use, r, q); }
    for (const [r, m] of Object.entries(def.makes ?? {})) {
      let q = m * rate * scale * (r === 'research' ? perk(s, 'research') : (b.type === 'smelter' || b.type === 'smithy') ? perk(s, 'iron') : b.type === 'quarry' ? perk(s, 'woodcut') : 1);
      if (r === 'research') { s.research.points = (s.research.points ?? 0) + q; add(s.flow.prod, r, q); continue; }
      const limit = (r === 'food' ? foodCap : cap) - s.res[r];
      if (q > limit) { q = Math.max(0, limit); why = 'storage full'; }
      s.res[r] += q; add(s.flow.prod, r, q); s.made[r] = (s.made[r] ?? 0) + q;
      if (b.type === 'woodcutter') cutForest(s, b, q);
    }
    toolUse += b.workers;
    b.status = short ? `short of ${RESOURCES[short].name.toLowerCase()}` : why || 'working';
  }
  // tools wear out; iron lasts longer with ironworking
  if (toolKind) {
    const wear = toolUse * perk(s, 'toolWear') * (toolKind === 'irontools' ? 0.0006 / Math.max(1, effect(s, 'toolLife')) : 0.0012);
    s.res[toolKind] = Math.max(0, s.res[toolKind] - wear); add(s.flow.use, toolKind, wear);
  }
  s.toolKind = toolKind;
  // the elders at the town hall always think a little, so research never stops entirely
  s.research.points = (s.research.points ?? 0) + HALL_RESEARCH; add(s.flow.prod, 'research', HALL_RESEARCH);
  // spoilage: food in granaries keeps; everything else slowly rots
  const { granary } = storageCap(s);
  const safe = Math.min(s.res.food, granary), loose = s.res.food - safe;
  const rot = (loose * RESOURCES.food.spoil + safe * 0.0015) / 24;
  s.res.food -= rot; add(s.flow.use, 'spoiled', rot);
}

function forestAround(s, b, r) {
  let sum = 0;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (inMap(b.x + i, b.y + j) && Math.hypot(i, j) <= r + 0.01) sum += s.map.forest[idx(b.x + i, b.y + j)];
  return sum;
}
// each unit of wood thins the trees around the cutter, densest first
function cutForest(s, b, q) {
  let best = -1, bv = 0;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    if (!inMap(b.x + i, b.y + j) || Math.hypot(i, j) > 2.01) continue;
    const k = idx(b.x + i, b.y + j);
    if (s.map.forest[k] > bv) { bv = s.map.forest[k]; best = k; }
  }
  if (best >= 0) s.map.forest[best] = Math.max(0, s.map.forest[best] - q * 0.006);
}
export { countNear };
