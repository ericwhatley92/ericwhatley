// people.js: food, water, shelter and warmth; health, stability, births and newcomers.
// Population is simulated in aggregate (one number and a few shares), so it scales.
import { BUILDINGS } from '../content/buildings.js';
import { season, housing, wellsNear, note, effect, HOURS_PER_DAY } from '../engine/sim.js';
import { chance, randInt } from '../engine/rng.js';
import { winterForecast } from './insights.js';
import { modAdd } from './events.js';
import { perk } from './story.js';

export function people(s) {
  const P = s.pop, n = P.n;
  if (n <= 0) return;
  // food: one ration per person per day
  const need = n / HOURS_PER_DAY;
  const eaten = Math.min(need, s.res.food);
  s.res.food -= eaten; s.flow.use.food = (s.flow.use.food ?? 0) + eaten;
  P.hungry = need > 0 ? 1 - eaten / need : 0;
  // shelter and water: a house supplies water if a well is in range
  const cap = housing(s);
  let watered = 0;
  for (const b of s.b) { const h = BUILDINGS[b.type].housing; if (h && !b.fire && wellsNear(s, b, 5)) watered += h; }
  P.homeless = Math.max(0, n - cap) / n;
  P.thirsty = Math.max(0, n - Math.min(n, watered)) / n;
  // warmth: firewood per house in winter (stone houses need half)
  P.cold = 0;
  if (season(s) === 'winter') {
    let wood = 0;
    for (const b of s.b) if (BUILDINGS[b.type].housing && !b.fire) wood += (b.type === 'stonehouse' ? 0.2 : 0.45) / HOURS_PER_DAY;
    const burnt = Math.min(wood, s.res.wood);
    s.res.wood -= burnt; s.flow.use.wood = (s.flow.use.wood ?? 0) + burnt;
    P.cold = wood > 0 ? 1 - burnt / wood : 0;
  }
  // health drifts toward what conditions allow
  const sick = 1 - 0.5 * effect(s, 'sickness');
  const target = 100 - 70 * P.hungry - 45 * P.thirsty * sick - 30 * P.cold * sick - 15 * P.homeless * sick;
  const hurt = modAdd(s, 'health');
  P.health += (Math.max(0, Math.min(100, target + perk(s, 'health') + (hurt < 0 ? hurt * perk(s, 'feverShield') : hurt))) - P.health) * 0.02;
  // stability: needs met, crowding, idleness
  const idle = n ? (P.idle ?? 0) / Math.max(1, n * 0.75) : 0;
  const st = perk(s, 'stability') + 62 + 18 * (1 - P.hungry) - 40 * P.hungry - 22 * P.thirsty - 20 * P.cold - 25 * P.homeless - (idle > 0.35 ? 12 * idle : 0) + (s.res.pottery > 5 ? 4 : 0) + (s.toolKind ? 4 : 0);
  P.stability += (Math.max(0, Math.min(100, st)) - P.stability) * 0.01;
  if (s.t % HOURS_PER_DAY === 0) daily(s, cap);
}

function daily(s, cap) {
  const P = s.pop;
  // deaths when health collapses
  if (P.health < 40) {
    const deaths = Math.min(P.n, Math.max(1, Math.round(P.n * (40 - P.health) / 400 * perk(s, 'deathGuard'))));
    if (chance(s.rng, 0.5 + (40 - P.health) / 80)) {
      P.n -= deaths;
      if (s.story) s.story.deaths += deaths;
      note(s, `${deaths} ${deaths === 1 ? 'person' : 'people'} died. ${P.hungry > 0.2 ? 'There isn’t enough food.' : P.thirsty > 0.2 ? 'Too many homes have no well nearby.' : P.cold > 0.2 ? 'The houses are freezing.' : 'Sickness is spreading.'}`, 'bad');
      if (P.n <= 0) note(s, `${s.name} has fallen. Every civilization has a first attempt. Start again from the Civilization tab.`, 'big');
    }
  }
  const foodDays = s.res.food / Math.max(1, P.n);
  // births need room, food and calm
  if (P.n < cap && foodDays > 4 && P.health > 70 && P.stability > 50 && chance(s.rng, 0.06 + P.n * 0.004)) {
    P.n++;
    if (chance(s.rng, 0.2)) note(s, 'A child was born.');
  }
  // newcomers hear about a stable settlement with room, and stores that will last the winter
  if (cap - P.n >= 3 && P.stability > 68 && foodDays > 8 && season(s) !== 'winter' && !winterForecast(s).short && chance(s.rng, 0.12)) {
    const k = Math.min(cap - P.n, randInt(s.rng, 1, 4));
    P.n += k;
    note(s, `${k} newcomer${k > 1 ? 's' : ''} arrived, drawn by talk of a well-run settlement.`, 'good');
  }
  // people leave a miserable place
  if (P.stability < 30 && P.n > 3 && chance(s.rng, 0.3)) {
    const k = Math.min(P.n - 1, randInt(s.rng, 1, 3));
    P.n -= k;
    note(s, `${k} ${k > 1 ? 'people' : 'person'} left for somewhere better. Stability is very low.`, 'bad');
  }
}
