// hazards.js: problems the settlement makes for itself. Forests regrow slowly after cutting; wooden
// buildings packed together catch fire, more often in summer and less near wells.
import { BUILDINGS } from '../content/buildings.js';
import { season, wellsNear, note } from '../engine/sim.js';
import { chance } from '../engine/rng.js';
import { T } from '../engine/world.js';
import { perk } from './story.js';
import { dist } from '../engine/world.js';

export function hazards(s) {
  // regrowth: original forest tiles slowly come back
  const regrow = perk(s, 'regrow');
  if (s.t % 6 === 0) for (let k = 0; k < s.map.forest.length; k++) if (s.map.t[k] === T.forest && s.map.forest[k] < 1) s.map.forest[k] = Math.min(1, s.map.forest[k] + 0.0012 * regrow);
  const summer = season(s) === 'summer';
  for (const b of s.b) {
    const def = BUILDINGS[b.type];
    if (b.fire) {
      b.fire--;
      // spread to wooden neighbors
      for (const o of s.b) if (o !== b && !o.fire && BUILDINGS[o.type].wooden && dist(o, b) <= 1.5 && chance(s.rng, wellsNear(s, o, 3) ? 0.01 : 0.04)) { o.fire = 10; note(s, `Fire spread to the ${BUILDINGS[o.type].name.toLowerCase()} next door.`, 'bad'); }
      if (!b.fire) {
        if (wellsNear(s, b, 3) && chance(s.rng, 0.7)) note(s, `Bucket lines from the well saved the ${def.name.toLowerCase()}.`, 'good');
        else { s.b = s.b.filter((x) => x !== b); note(s, `The ${def.name.toLowerCase()} burned down.${wellsNear(s, b, 3) ? '' : ' No well was close enough to fight it.'}`, 'bad'); }
      }
      continue;
    }
    if (!def.wooden) continue;
    const crowd = s.b.filter((o) => o !== b && BUILDINGS[o.type].wooden && dist(o, b) <= 1.5).length;
    const p = 0.00004 * (1 + crowd) * (summer ? 1.8 : 1) * (wellsNear(s, b, 3) ? 0.35 : 1) * (b.type === 'charcoal' || b.type === 'kiln' ? 3 : 1);
    if (chance(s.rng, p)) { b.fire = 10; note(s, `🔥 Fire at the ${def.name.toLowerCase()}!${crowd ? ' Wooden buildings packed together let it spread.' : ''}`, 'bad'); }
  }
}
