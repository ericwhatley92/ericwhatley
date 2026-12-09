// bot.js: a scripted player for balance testing. Not loaded by the game.
// In a console on the site: const B = await import('/js/ascend/test/bot.js'); B.run(4242, 240, B.REASONABLE)
import * as S from '../engine/sim.js';
import { BUILDINGS } from '../content/buildings.js';
import { problems, winterForecast, flows } from '../systems/insights.js';
import { optionsOf } from '../systems/events.js';

// a sensible opening, then steady growth. 'r:x' queues research.
export const REASONABLE = ['forager', 'well', 'woodcutter', 'forager', 'hut', 'scholar', 'r:agriculture', 'quarry', 'hut',
  'farm', 'farm', 'r:pottery', 'store', 'hut', 'r:toolmaking', 'hut', 'r:herbalism', 'well', 'farm', 'claypit', 'kiln', 'r:granaries',
  'workshop', 'hut', 'granary', 'r:warfare', 'watchtower', 'barracks', 'r:masonry', 'stonehouse', 'stonehouse', 'r:records', 'woodcutter', 'farm', 'stonehouse', 'r:mining',
  'stonehouse', 'mine', 'r:irrigation', 'store', 'stonehouse', 'r:smelting', 'charcoal', 'smelter', 'stonehouse', 'r:ironworking',
  'smithy', 'stonehouse', 'farm', 'stonehouse', 'woodcutter', 'stonehouse', 'stonehouse', 'farm', 'r:ledgers', 'stonehouse', 'stonehouse'];
export const NEGLECT = ['forager', 'hut', 'hut', 'woodcutter'];   // run it with adapt = false

export function nearest(s, type, from = s.b[0]) {
  let best = null, bd = 1e9;
  for (let y = 0; y < s.map.h; y++) for (let x = 0; x < s.map.w; x++) {
    if (S.siteProblem(s, type, x, y)) continue;
    const d = Math.hypot(x - from.x, y - from.y);
    if (d < bd && d >= 1) { bd = d; best = { x, y }; }
  }
  return best;
}

export function run(seed, days, plan = REASONABLE, every = 15, adapt = true, raids = 'normal') {
  const s = S.newGame({ seed, raids }), log = [], q = [...plan];
  for (let d = 0; d < days; d++) {
    while (q.length) {
      const it = q[0];
      if (it.startsWith('r:')) {
        if (s.research.current) break;
        const e = S.command(s, { do: 'research', id: it.slice(2) });
        if (e && e !== 'Already known.') break;
        q.shift(); continue;
      }
      const at = nearest(s, it);
      const err = at ? S.command(s, { do: 'build', type: it, ...at }) : 'no site';
      if (err) {
        // like a player would: put more hands on whatever is missing
        const m = /Not enough (\w+)/.exec(err);
        for (const [t, def] of Object.entries(BUILDINGS)) if (def.makes) s.prio[t] = def.prio ?? 3;
        if (m) for (const [t, def] of Object.entries(BUILDINGS)) if (def.makes?.[m[1]]) s.prio[t] = 5;
        break;
      }
      log.push(`${S.dayOf(s)}: ${it}`); q.shift();
    }
    // after the script: react to forecasts like an attentive player
    if (!q.length && adapt) {
      const wf = winterForecast(s), f = flows(s);
      const want = wf.need > wf.cap - 50 && s.research.done.includes('granaries') ? 'granary'
        : wf.short > 0 && S.season(s) !== 'winter' ? 'farm'
        : f.wood.net < 0 && s.res.wood < 120 ? 'woodcutter'
        : s.pop.homeless > 0 || S.housing(s) - s.pop.n < 3 ? (s.research.done.includes('masonry') ? 'stonehouse' : 'hut') : null;
      if (want) { const at = nearest(s, want); if (at && !S.command(s, { do: 'build', type: want, ...at })) log.push(`${S.dayOf(s)}: ${want}*`); }
    }
    // answer events like a basic attentive player: the first choice it can afford
    // (defaults stay for the NEGLECT plan, which never decides anything)
    if (adapt && s.events.active) { const opts = optionsOf(s); const i = opts.findIndex((o) => o.ok === true); if (i >= 0) S.command(s, { do: 'choose', i }); }
    // once farms carry the food, the foragers go
    if (s.b.filter((b) => b.type === 'farm').length >= 3) for (const b of s.b.filter((x) => x.type === 'forager')) S.command(s, { do: 'demolish', id: b.id });
    S.tick(s, 24);
    if (d % every === every - 1) log.push(`d${S.dayOf(s)} ${S.season(s)} y${S.yearOf(s)} pop ${s.pop.n} h${Math.round(s.pop.health)} st${Math.round(s.pop.stability)} food ${Math.round(s.res.food)} wood ${Math.round(s.res.wood)} stone ${Math.round(s.res.stone)} idle ${s.pop.idle} next:${q[0] ?? '-'} | ${problems(s).map((p) => p.text).join('; ')}`);
    if (s.pop.n <= 0) { log.push('fallen'); break; }
  }
  return { s, log, text: log.join('\n') };
}
