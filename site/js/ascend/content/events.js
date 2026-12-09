// events.js: things that happen to a settlement, and the choices they bring. Data plus small
// functions. weight(s) says how likely an event is now (0 = can't happen); setup(s, r) picks the
// details using the simulation's random numbers r() and returns plain JSON that's saved with the
// game; options(s, ctx) lists the choices, each with ok (true, or the reason it can't be picked)
// and apply(s, ctx) that changes the state and returns what happened. `fallback` is what happens
// if nobody decides before the event passes.
// Timed effects go in s.mods as { key, mul?, add?, until, why }: see systems/events.js.
import { BUILDINGS } from './buildings.js';
import { season, housing, known } from '../engine/sim.js';
import { beginRaid, payTribute, hide } from '../systems/combat.js';
import { UNITS } from './units.js';
import { CHAPTERS } from './story.js';

const H = 24;
const need = (s, cost) => { for (const [r, n] of Object.entries(cost)) if ((s.res[r] ?? 0) < n) return `Needs ${n} ${r}.`; return true; };
const pay = (s, cost) => { for (const [r, n] of Object.entries(cost)) s.res[r] -= n; };
const gain = (s, r, n) => { s.res[r] = (s.res[r] ?? 0) + n; s.made[r] = (s.made[r] ?? 0) + n; };
const mod = (s, m, days) => s.mods.push({ ...m, until: s.t + days * H });
const has = (s, t) => s.b.some((b) => b.type === t);

export const EVENTS = {
  caravan: {
    title: 'Traders at the ford', icon: '🐪',
    weight: (s) => (s.pop.n >= 10 && season(s) !== 'winter' ? 3 : 0),
    setup: (s, r) => {
      // they want what you have plenty of, and offer what you lack
      const offers = [
        { give: { food: 30 + Math.floor(r() * 20) }, get: { tools: 4 + Math.floor(r() * 4) } },
        { give: { wood: 40 + Math.floor(r() * 20) }, get: { food: 45 + Math.floor(r() * 25) } },
        { give: { stone: 30 + Math.floor(r() * 15) }, get: { pottery: 6 + Math.floor(r() * 5) } },
        { give: { food: 50 }, get: { stone: 40 + Math.floor(r() * 20) } },
        { give: { pottery: 6 }, get: { food: 70 + Math.floor(r() * 30) } },
      ];
      const i = Math.floor(r() * offers.length);
      return { a: offers[i], b: offers[(i + 1 + Math.floor(r() * (offers.length - 1))) % offers.length] };
    },
    text: () => 'A string of pack animals splashes across the river. The traders will deal, but only once.',
    options: (s, c) => [
      ...[c.a, c.b].map((o) => ({
        label: `Trade ${fmt(o.give)} for ${fmt(o.get)}`, ok: need(s, o.give),
        apply: (s2) => { pay(s2, o.give); for (const [k, n] of Object.entries(o.get)) gain(s2, k, n); return `You traded ${fmt(o.give)} for ${fmt(o.get)}. The caravan moves on, singing.`; },
      })),
      { label: 'Wave them on', ok: true, apply: () => 'The caravan moves on downriver.' },
    ],
    fallback: 2,
  },

  fever: {
    title: 'Fever in the huts', icon: '🤒',
    weight: (s) => (s.pop.n >= 14 ? 1 + 3 * s.pop.homeless + (s.pop.thirsty > 0.05 ? 2 : 0) + (season(s) === 'winter' ? 1 : 0) - (known(s, 'herbalism') ? 1 : 0) : 0),
    text: (s) => `A fever is going around${s.pop.homeless > 0.05 ? ', worst among people sleeping crowded together' : ''}. ${known(s, 'herbalism') ? 'Your healers know what to do, if they get the time.' : 'Nobody is sure how to treat it.'}`,
    options: (s) => [
      { label: 'Isolate the sick (fewer workers for 6 days)', ok: true,
        apply: (s2) => { mod(s2, { key: 'work', mul: 0.8, why: 'sick people isolated' }, 6); mod(s2, { key: 'health', add: -6, why: 'fever' }, 6); return 'The sick are kept apart. Work slows, but the fever burns out quickly.'; } },
      { label: known(s, 'herbalism') ? 'Healers treat them (12 food)' : 'Healers treat them (needs Herbalism)', ok: known(s, 'herbalism') ? need(s, { food: 12 }) : 'Research Herbalism first.',
        apply: (s2) => { pay(s2, { food: 12 }); mod(s2, { key: 'health', add: -4, why: 'fever, treated' }, 4); return 'Willow bark and broth. Most are on their feet within days.'; } },
      { label: 'Carry on as usual', ok: true,
        apply: (s2) => { mod(s2, { key: 'health', add: -30, why: 'fever spreading' }, 10); return 'The fever spreads through the settlement.'; } },
    ],
    fallback: 2,
  },

  drought: {
    title: 'Drought', icon: '☀️',
    weight: (s) => (season(s) === 'summer' && has(s, 'farm') ? 2 : 0),
    text: (s) => `No rain for weeks. The fields are cracking.${known(s, 'irrigation') ? ' Your irrigation channels are still running.' : ''}`,
    options: (s) => [
      { label: 'Carry water by hand (stability −8)', ok: true,
        apply: (s2) => { mod(s2, { key: 'farm', mul: known(s2, 'irrigation') ? 0.95 : 0.8, why: 'drought, hand-watered' }, 15); s2.pop.stability -= 8; return 'Bucket chains run from the river all day. Backbreaking, but the crops live.'; } },
      { label: 'Let the fields take their chances', ok: true,
        apply: (s2) => { mod(s2, { key: 'farm', mul: known(s2, 'irrigation') ? 0.8 : 0.45, why: 'drought' }, 15); return known(s2, 'irrigation') ? 'The channels keep most of the crop alive.' : 'Half the crop withers.'; } },
    ],
    fallback: 1,
  },

  family: {
    title: 'A family at the gate', icon: '🧳',
    weight: (s) => (housing(s) - s.pop.n >= 3 && s.pop.stability > 55 ? 2 : 0),
    setup: (s, r) => ({ n: 3 + Math.floor(r() * 3) }),
    text: (s, c) => `${c.n} people, footsore and hungry, ask to settle here. They’ll work, but they’ll eat first.`,
    options: (s, c) => [
      { label: `Take them in (+${c.n} people, −${c.n * 5} food)`, ok: need(s, { food: c.n * 5 }),
        apply: (s2) => { pay(s2, { food: c.n * 5 }); s2.pop.n += c.n; s2.pop.stability += 2; return `${c.n} newcomers settle in. Someone shares a song from their old home.`; } },
      { label: 'Send them on with some food (−10 food)', ok: need(s, { food: 10 }), apply: (s2) => { pay(s2, { food: 10 }); return 'They thank you and walk on.'; } },
      { label: 'Turn them away (stability −4)', ok: true, apply: (s2) => { s2.pop.stability -= 4; return 'They leave. People talk about it for days.'; } },
    ],
    fallback: 2,
  },

  storm: {
    title: 'Storm', icon: '⛈️',
    weight: (s) => (season(s) === 'autumn' && s.b.some((b) => BUILDINGS[b.type].wooden && b.type !== 'hall') ? 2 : 0),
    setup: (s, r) => {
      const wooden = s.b.filter((b) => BUILDINGS[b.type].wooden && !b.fire);
      const b = wooden[Math.floor(r() * wooden.length)];
      return { id: b.id, name: BUILDINGS[b.type].name };
    },
    text: (s, c) => `A storm tears through the valley overnight. The ${c.name.toLowerCase()} lost its roof.`,
    options: (s, c) => [
      { label: 'Repair it now (15 wood)', ok: need(s, { wood: 15 }), apply: (s2) => { pay(s2, { wood: 15 }); return `The ${c.name.toLowerCase()} is patched up by evening.`; } },
      { label: 'Leave it for now (it closes for 8 days)', ok: true,
        apply: (s2) => { const b = s2.b.find((x) => x.id === c.id); if (b) b.closed = s2.t + 8 * H; return `The ${c.name.toLowerCase()} stands open to the rain.`; } },
    ],
    fallback: 1,
  },

  harvest: {
    title: 'A bumper harvest', icon: '🌾',
    weight: (s) => (season(s) === 'autumn' && s.b.filter((b) => b.type === 'farm').length >= 2 ? 2 : 0),
    text: () => 'The fields gave more than anyone hoped. The barns are overflowing.',
    options: () => [
      { label: 'Store every grain (+60 food)', ok: true, apply: (s2) => { gain(s2, 'food', 60); return 'Every basket is carried in.'; } },
      { label: 'Hold a harvest feast (+25 food, stability +12)', ok: true, apply: (s2) => { gain(s2, 'food', 25); s2.pop.stability += 12; return 'Music, dancing and far too much bread.'; } },
    ],
    fallback: 0,
  },

  scholar: {
    title: 'A wandering scholar', icon: '📜',
    weight: (s) => (has(s, 'scholar') && s.research.current ? 1.5 : 0),
    text: () => 'A traveler with ink-stained fingers offers to stay a while and teach, for room and board.',
    options: (s) => [
      { label: 'Host them (20 food, +12 research)', ok: need(s, { food: 20 }), apply: (s2) => { pay(s2, { food: 20 }); s2.research.progress += 12; return 'Long evenings of questions. Your scholars learn a great deal.'; } },
      { label: 'Politely decline', ok: true, apply: () => 'The scholar heads for the next valley.' },
    ],
    fallback: 1,
  },

  flint: {
    title: 'A lucky find', icon: '🪓',
    weight: (s) => (s.pop.n >= 8 ? 1 : 0),
    setup: (s, r) => ({ kind: r() < 0.5 ? 'stone' : 'wood', n: 25 + Math.floor(r() * 25) }),
    text: (s, c) => (c.kind === 'stone' ? 'Children playing by the river found a ledge of good, loose stone.' : 'A great old tree came down in the wind, right by the path.'),
    options: (s, c) => [{ label: `Gather it (+${c.n} ${c.kind})`, ok: true, apply: (s2) => { gain(s2, c.kind, c.n); return `Everyone pitches in: +${c.n} ${c.kind}.`; } }],
    fallback: 0,
  },

  rats: {
    title: 'Rats in the stores', icon: '🐀',
    weight: (s) => (s.res.food > 200 && !has(s, 'granary') ? 2 : 0),
    setup: (s, r) => ({ n: Math.round(s.res.food * (0.12 + r() * 0.1)) }),
    text: (s, c) => `Rats have got into the food. They could ruin about ${c.n} before they’re dealt with.${known(s, 'granaries') ? ' A granary would keep them out.' : ''}`,
    options: (s, c) => [
      { label: 'Everyone hunts rats for a day (work −40% for 1 day)', ok: true,
        apply: (s2) => { pay(s2, { food: Math.min(s2.res.food, Math.round(c.n * 0.3)) }); mod(s2, { key: 'work', mul: 0.6, why: 'rat hunt' }, 1); return 'Brooms, dogs and a lot of shouting. Most of the food is saved.'; } },
      { label: 'Let the cats handle it', ok: true, apply: (s2) => { pay(s2, { food: Math.min(s2.res.food, c.n) }); return `The cats do their best. ${c.n} food is lost.`; } },
    ],
    fallback: 1,
  },
};
// raids are scheduled by systems/combat.js, never drawn at random (no weight)
EVENTS.raid = {
  title: 'Raiders!', icon: '⚔️',
  text: (s, c) => {
    const kinds = {};
    for (const k of c.band) kinds[k] = (kinds[k] ?? 0) + 1;
    return `Scouts spotted a band coming from the ${c.side}: ${Object.entries(kinds).map(([k, n]) => `${n} ${UNITS[k].name.toLowerCase()}${n > 1 ? 's' : ''}`).join(', ')}. They want food and tools.`;
  },
  options: (s, c) => [
    { label: 'Sound the horn and fight', ok: true, apply: (s2) => { beginRaid(s2, c); return 'The horn sounds. Everyone takes their places.'; } },
    { label: `Pay them off (${c.tribute} food, stability −3)`, ok: need(s, { food: c.tribute }), apply: (s2) => { payTribute(s2, c); return 'They take the food and ride on. Some call it wisdom, some call it shame.'; } },
    { label: 'Hide in the hall and let them take what they want (stability −8)', ok: true, apply: (s2) => `Everyone huddles in the hall. The raiders take ${hide(s2, c)} and leave.` },
  ],
  fallback: 0,
};
// story chapters are events too: same card, same pause, same save and replay (never random)
for (const [id, c] of Object.entries(CHAPTERS)) EVENTS[`story:${id}`] = { title: c.title, icon: c.icon, story: true, text: c.text, options: c.options, fallback: c.fallback, fallbackFn: c.fallbackFn };
export const EVENT_IDS = Object.keys(EVENTS);
const fmt = (o) => Object.entries(o).map(([k, n]) => `${n} ${k}`).join(' and ');
