// insights.js: read-only analysis for the player. Flows per day, days of stock left, forecasts
// (including the winter food gap), and root-cause chains that follow dependencies back from a
// shortage to whatever is actually wrong.
import { BUILDINGS } from '../content/buildings.js';
import { RESOURCES, RESOURCE_IDS } from '../content/resources.js';
import { WORK_SHARE } from './economy.js';
import { season, dayOf, DAYS_PER_SEASON, DAYS_PER_YEAR, storageCap, housing } from '../engine/sim.js';

export function flows(s) {
  // the last full day, or the day so far scaled up if there isn't one yet
  const full = Object.keys(s.flowDay.prod).length || Object.keys(s.flowDay.use).length;
  const src = full ? s.flowDay : s.flow, k = full ? 1 : 24 / Math.max(1, s.t % 24);
  return Object.fromEntries(RESOURCE_IDS.map((r) => {
    const prod = (src.prod[r] ?? 0) * k, use = ((src.use[r] ?? 0) + (r === 'food' ? src.use.spoiled ?? 0 : 0)) * k;
    return [r, { prod, use, net: prod - use, stock: s.res[r], days: use > prod ? s.res[r] / (use - prod) : Infinity }];
  }));
}

// food until the end of winter, assuming today's eating and no harvest from winter on
export function winterForecast(s) {
  const day = dayOf(s) % DAYS_PER_YEAR, si = Math.floor(day / DAYS_PER_SEASON);
  const toWinterEnd = (4 * DAYS_PER_SEASON) - day;
  const winterDays = si === 3 ? toWinterEnd : DAYS_PER_SEASON;
  const daysToWinter = si === 3 ? 0 : (3 * DAYS_PER_SEASON) - day;
  const f = flows(s).food, eat = s.pop.n;
  const atWinter = s.res.food + Math.max(0, f.net) * daysToWinter;
  const need = eat * winterDays;
  return { daysToWinter, winterDays, atWinter: Math.round(atWinter), need: Math.round(need), short: Math.max(0, Math.round(need - atWinter)), cap: storageCap(s).food };
}

// why is a resource short? walk from the resource to its producers, and from them to their blockers
export function whyChain(s, res, depth = 0, seen = new Set()) {
  if (depth > 4 || seen.has(res)) return [];
  seen.add(res);
  const out = [];
  const makers = s.b.filter((b) => BUILDINGS[b.type].makes?.[res]);
  const types = Object.keys(BUILDINGS).filter((t) => BUILDINGS[t].makes?.[res]);
  if (!makers.length) {
    out.push({ depth, text: `Nothing produces ${RESOURCES[res]?.name.toLowerCase() ?? res}. Build: ${types.map((t) => BUILDINGS[t].name).join(' or ')}${types.some((t) => BUILDINGS[t].tech && !s.research.done.includes(BUILDINGS[t].tech)) ? ' (may need research)' : ''}.` });
    return out;
  }
  const byStatus = {};
  for (const b of makers) (byStatus[b.status] ??= []).push(b);
  for (const [st, list] of Object.entries(byStatus)) {
    if (st === 'working') { out.push({ depth, text: `${list.length} ${BUILDINGS[list[0].type].name.toLowerCase()}${list.length > 1 ? 's are' : ' is'} working, but production is below use. Build more, staff them, or give them tools.`, ok: true }); continue; }
    out.push({ depth, text: `${list.length} ${BUILDINGS[list[0].type].name.toLowerCase()}${list.length > 1 ? 's' : ''}: ${st}.`, ids: list.map((b) => b.id) });
    const short = list.find((b) => b.short)?.short;
    if (short) out.push(...whyChain(s, short, depth + 1, seen));
    if (st === 'no workers') {
      const homes = housing(s);
      out.push({ depth: depth + 1, text: s.pop.idle > 0 ? 'There are idle people, but higher-priority buildings get them first. Raise this building’s priority.' : `Every worker is busy (${s.pop.jobs} jobs for ${Math.round(s.pop.n * WORK_SHARE)} workers). ${s.pop.n >= homes ? 'Population is capped by housing: build homes.' : 'Population grows when food, water and stability allow.'}` });
    }
  }
  return out;
}

// the top problems right now, most urgent first
export function problems(s) {
  const out = [], f = flows(s), P = s.pop;
  if (P.hungry > 0.05) out.push({ sev: 3, text: 'People are going hungry.', res: 'food' });
  if (P.thirsty > 0.05) out.push({ sev: 3, text: `${Math.round(P.thirsty * 100)}% of people have no well near their home.` });
  if (P.cold > 0.05) out.push({ sev: 3, text: 'Houses are cold: not enough firewood.', res: 'wood' });
  if (P.homeless > 0.05) out.push({ sev: 2, text: `${Math.round(P.homeless * P.n)} people have no home.` });
  const wf = winterForecast(s);
  if (season(s) !== 'winter' && wf.short > 0 && wf.daysToWinter < 60) out.push({ sev: 2, text: `Winter forecast: about ${wf.short} food short at today’s rates.`, res: 'food' });
  if (wf.need > wf.cap) out.push({ sev: 1, text: `You can only store ${wf.cap} food, but winter needs about ${wf.need}. More storage, or a granary.` });
  for (const r of RESOURCE_IDS) if (f[r].days < 6 && f[r].use > 0.5 && r !== 'food') out.push({ sev: 1, text: `${RESOURCES[r].name} runs out in about ${Math.max(1, Math.round(f[r].days))} day${f[r].days >= 1.5 ? 's' : ''}.`, res: r });
  if (s.combat?.raid) out.push({ sev: 3, text: `${s.combat.raid.wolves ? 'Wolves are' : 'Raiders are'} in the valley.` });
  const burning = s.b.filter((b) => b.fire);
  if (burning.length) out.push({ sev: 3, text: `${burning.length} building${burning.length > 1 ? 's are' : ' is'} on fire.` });
  const far = s.b.filter((b) => b.status === 'out of reach (half speed)');
  if (far.length) out.push({ sev: 1, text: `${far.length} building${far.length > 1 ? 's are' : ' is'} out of reach of storage and work at half speed. A storehouse nearby fixes it.` });
  return out.sort((a, b) => b.sev - a.sev);
}
