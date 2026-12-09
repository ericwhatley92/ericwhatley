// story.js: the chapters of Act I, "The First Fire". A chapter is a story card with the Founder's
// portrait. when(s) says when it's ready (checked once a day); choices change affinity (Hand, Veil,
// Ash), flags, faith and calling, and sometimes the settlement. Text uses the Founder's name and
// pronouns. Chapters are registered with the event system, so they pause, save and replay like
// events, and a chapter nobody answers falls back to a sensible choice.
import { CALLINGS, PATHS, FAITHS } from './callings.js';
import { pron } from './founder.js';
import { season, yearOf, dayOf } from '../engine/sim.js';

const H = 24;
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const N = (s) => s.founder.name;
export const aff = (s, d) => { for (const [k, v] of Object.entries(d)) s.story.aff[k] = Math.max(0, Math.min(100, (s.story.aff[k] ?? 0) + v)); };
const flag = (s, k, v = true) => { s.story.flags[k] = v; };
const done = (s, id) => s.story.done.includes(id);
const site = (s, kind) => s.story.sites.find((x) => x.kind === kind);
const need = (s, cost) => { for (const [r, n] of Object.entries(cost)) if ((s.res[r] ?? 0) < n) return `Needs ${n} ${r}.`; return true; };
const pay = (s, cost) => { for (const [r, n] of Object.entries(cost)) s.res[r] -= n; };
const affNote = (s, k) => `${PATHS[k].name} ${Math.round(s.story.aff[k])}`;

export function setCalling(s, id) {
  s.story.calling = id;
  s.story.path.push(id);
  s.story.chosenAt = s.t;
}
const tier1 = { hand: 'tinker', veil: 'hedgeseer', ash: 'gravewarden' };
const forks = { tinker: ['smith', 'surveyor'], hedgeseer: ['leywalker', 'druid'], gravewarden: ['bonespeaker', 'plaguedoctor'] };
const strongest = (s) => Object.entries(s.story.aff).sort((a, b) => b[1] - a[1])[0][0];

export const CHAPTERS = {
  prologue: {
    title: 'The Last Star', icon: '✦',
    when: (s) => s.t >= 6 * H + 3,
    text: (s) => { const p = pron(s); return `${N(s)} wakes before dawn from the same dream as always: one star, burning low. Outside, it’s still there above the ridge, a little dimmer than ${p.their} grandmother said it used to be. Eight people are watching ${p.them} now, waiting to hear what this place will be.`; },
    options: () => [
      { label: '“We build what we need, and we build it well.”', ok: true, apply: (s) => { aff(s, { hand: 8 }); return `${N(s)} sets the first post of the hall. (${affNote(s, 'hand')})`; } },
      { label: '“We listen to the land before we take from it.”', ok: true, apply: (s) => { aff(s, { veil: 8 }); return `${N(s)} walks the valley at dusk, listening. (${affNote(s, 'veil')})`; } },
      { label: '“We carry our dead with us. We don’t forget.”', ok: true, apply: (s) => { aff(s, { ash: 8 }); return `${N(s)} names everyone lost on the road, one by one. (${affNote(s, 'ash')})`; } },
    ],
    fallback: 0,
  },

  wayfarer: {
    title: 'The Wayfarer', icon: '🧭', after: ['prologue'],
    when: (s) => dayOf(s) >= 24,
    text: (s) => `A traveler in a wide-brimmed hat comes up the valley road, leaning on a staff. They look at ${N(s)} a long moment, as if they’ve met before. “Three old things sleep in this valley,” they say. “Stones that hum. A mound that remembers. A machine nobody here could have made. Find them, and you’ll learn what you are.” The places are marked on your map.`,
    options: (s) => [
      { label: 'Share a meal with them (−10 food)', ok: need(s, { food: 10 }), apply: (s2) => { pay(s2, { food: 10 }); flag(s2, 'kindWayfarer'); s2.pop.stability += 3; return 'They eat slowly and tell stories of valleys far away. Everyone stays up too late.'; } },
      { label: 'Ask about the dimming star', ok: true, apply: (s2) => { aff(s2, { veil: 4 }); s2.research.progress += 6; return '“It’s not dying,” they say. “It’s waiting.” Your scholars argue about it for a week.'; } },
      { label: 'Ask how they know this valley', ok: true, apply: (s2) => { aff(s2, { hand: 2, ash: 2 }); flag(s2, 'askedWayfarer'); return 'They only smile. “I’ve been here before. I’ll be here again.”'; } },
    ],
    fallback: 2,
    after_apply: (s) => { for (const x of s.story.sites) x.seen = true; },
  },

  stones: {
    title: 'The Standing Stones', icon: '🗿',
    when: (s) => site(s, 'stones')?.visited,
    text: (s) => `${N(s)} finds a ring of tall grey stones in the grass. Up close they hum, very faintly, like a held note. The air inside the ring is warmer than outside it.`,
    options: () => [
      { label: 'Sit inside the ring until dark, and listen', ok: true, apply: (s) => { aff(s, { veil: 15 }); s.pop.health = Math.min(100, s.pop.health + 5); return `${N(s)} comes back with a strange calm, and a new way of seeing the weather. (${affNote(s, 'veil')})`; } },
      { label: 'Measure them, and work out who raised them and how', ok: true, apply: (s) => { aff(s, { hand: 8, veil: 4 }); s.research.progress += 8; return `The stones were cut with tools better than yours. Someone knew a lot. (${affNote(s, 'hand')})`; } },
      { label: 'Break one up for building stone (+40 stone)', ok: true, apply: (s) => { aff(s, { hand: 6, veil: -6 }); s.res.stone += 40; s.pop.stability -= 3; return 'Good stone. Nobody sleeps well that night, and nobody says why.'; } },
    ],
    fallback: 0,
  },
  barrow: {
    title: 'The Barrow', icon: '⚱️',
    when: (s) => site(s, 'barrow')?.visited,
    text: (s) => `A long grassy mound with a stone door, half-buried. Someone was laid to rest here long ago, with care. When ${N(s)} puts a hand on the door, it’s cold, and for a moment ${pron(s).they} could swear something inside is listening.`,
    options: () => [
      { label: 'Go in alone, with a lamp, and speak to whoever is there', ok: true, apply: (s) => { aff(s, { ash: 15 }); flag(s, 'spokeToBarrow'); return `${N(s)} is gone until morning. ${cap(pron(s).they)} won’t say what was said, only that it was kind. (${affNote(s, 'ash')})`; } },
      { label: 'Seal it properly, and set a marker so it’s not disturbed', ok: true, apply: (s) => { aff(s, { ash: 5, hand: 3 }); s.pop.stability += 4; return 'The settlers feel better knowing it’s been done right.'; } },
      { label: 'Take the grave goods (+6 tools, +4 pottery)', ok: true, apply: (s) => { aff(s, { ash: 6 }); s.res.tools += 6; s.res.pottery += 4; s.pop.stability -= 5; flag(s, 'robbedBarrow'); return 'Fine old tools, and a lot of uneasy looks.'; } },
    ],
    fallback: 1,
  },
  machine: {
    title: 'The Broken Machine', icon: '⚙️',
    when: (s) => site(s, 'machine')?.visited,
    text: (s) => `Half-sunk in a hillside: a thing of dark metal, gears and glass, nothing like anything ${N(s)} has seen. Moss grows in its joints. One small light on its side still blinks, very slowly.`,
    options: () => [
      { label: 'Take it apart carefully and learn how it works', ok: true, apply: (s) => { aff(s, { hand: 15 }); s.research.progress += 12; return `Months of puzzling. Some of it makes sense; some of it shouldn’t be possible. (${affNote(s, 'hand')})`; } },
      { label: 'Leave it be, and watch the light', ok: true, apply: (s) => { aff(s, { veil: 6, ash: 4 }); flag(s, 'watchedLight'); return 'The light blinks in a pattern. On the longest night of winter, it blinks faster.'; } },
      { label: 'Salvage the metal (+8 iron)', ok: true, apply: (s) => { aff(s, { hand: 6 }); s.res.iron += 8; return 'The metal is strange, light and very strong. The light goes out.'; } },
    ],
    fallback: 0,
  },

  firstWinter: {
    title: 'The First Winter', icon: '❄️', after: ['prologue'],
    when: (s) => season(s) === 'winter' && yearOf(s) === 1,
    text: (s) => `Snow on the hall roof. The nights are long and everyone is frightened, though nobody says it. They look to ${N(s)}.`,
    options: (s) => [
      { label: 'Count every sack and ration it to the day', ok: true, apply: (s2) => { aff(s2, { hand: 6 }); s2.mods.push({ key: 'health', add: 2, until: s2.t + 30 * H, why: 'careful rations' }); return 'Nobody eats well, but nobody starves. The numbers on the wall become a comfort.'; } },
      { label: 'Light the old fires on the hill (−15 wood)', ok: need(s, { wood: 15 }), apply: (s2) => { pay(s2, { wood: 15 }); aff(s2, { veil: 6 }); s2.pop.stability += 6; return 'A bonfire on the hill every seventh night. Songs no one remembers learning.'; } },
      { label: 'Each night, speak the names of the dead', ok: true, apply: (s2) => { aff(s2, { ash: 6 }); s2.pop.stability += 3; return 'The dead keep them company through the dark.'; } },
    ],
    fallback: 0,
  },

  faith: {
    title: 'What We Believe', icon: '🕯️', after: ['wayfarer'],
    when: (s) => yearOf(s) >= 2 && !s.story.faith,
    text: (s) => `They made it through. Now, around the spring fire, the settlers want to know: what do we believe in, here? They want ${N(s)} to say it first.`,
    options: () => Object.entries(FAITHS).map(([id, f]) => ({ label: `${f.icon} ${f.name}: ${f.desc}`, ok: true, apply: (s) => { s.story.faith = id; return `${f.name} it is. The first ${id === 'reason' ? 'school' : 'shrine'} is just a circle of stones, but it’s a start.`; } })),
    fallback: 0,
  },

  calling: {
    title: 'The Founder’s Calling', icon: '✧', after: ['wayfarer'],
    when: (s) => s.story.calling === 'founder' && (s.story.sites.every((x) => x.visited) || dayOf(s) >= 150),
    text: (s) => `${N(s)} has seen the stones, the barrow and the machine, or heard enough about them. In a dream, the Last Star speaks: not in words, but ${N(s)} understands. There are three ways up. Which will ${pron(s).they} walk? (Hand ${Math.round(s.story.aff.hand)}, Veil ${Math.round(s.story.aff.veil)}, Ash ${Math.round(s.story.aff.ash)})`,
    options: (s) => Object.entries(tier1).map(([p, id]) => ({ label: `${CALLINGS[id].name}, ${PATHS[p].name}: ${CALLINGS[id].desc}${strongest(s) === p ? ' ★' : ''}`, ok: true, apply: (s2) => { setCalling(s2, id); aff(s2, { [p]: 10 }); return `${N(s2)} becomes a ${CALLINGS[id].name}. The Calling tree has a new branch.`; } })),
    fallback: 0, fallbackFn: (s) => ['hand', 'veil', 'ash'].indexOf(strongest(s)),
  },

  mastery: {
    title: 'Mastery', icon: '✪', after: ['calling'],
    when: (s) => forks[s.story.calling] && s.t - s.story.chosenAt >= 60 * H && s.pop.n >= 22,
    text: (s) => `Years of practice. Other people come to ${N(s)} now to learn. ${cap(pron(s).their)} craft could go one of two ways.`,
    options: (s) => (forks[s.story.calling] ?? []).map((id) => ({ label: `${CALLINGS[id].name}: ${CALLINGS[id].desc}`, ok: true, apply: (s2) => { setCalling(s2, id); aff(s2, { [CALLINGS[id].path]: 8 }); return `${N(s2)} is a ${CALLINGS[id].name} now.`; } })),
    fallback: 0,
  },

  crossroads: {
    title: 'Crossroads', icon: '⤭', after: ['calling'],
    when: (s) => s.story.calling !== 'founder' && !s.story.flags.crossroads1 && crossPath(s),
    text: (s) => `${N(s)} has been changing. The ${PATHS[crossPath(s)].name.replace('The ', '')} pulls harder now than the path ${pron(s).they} chose. ${cap(pron(s).they)} could follow it, and start again as a beginner, or hold the course.`,
    options: (s) => [
      { label: `Follow ${PATHS[crossPath(s)].name}: become a ${CALLINGS[tier1[crossPath(s)]].name}`, ok: true, apply: (s2) => { const p = crossPath(s2); flag(s2, 'crossroads1'); setCalling(s2, tier1[p]); return `${N(s2)} sets down the old ways and takes up ${PATHS[p].name}.`; } },
      { label: 'Hold the course', ok: true, apply: (s2) => { flag(s2, 'crossroads1'); aff(s2, { [CALLINGS[s2.story.calling].path.split('+')[0]]: 6 }); return `${N(s2)} stays the course. The pull fades, a little.`; } },
    ],
    fallback: 1,
  },

  hybrid: {
    title: 'Two Paths, One Person', icon: '☯', after: ['mastery'],
    when: (s) => !s.story.flags.hybridOffered && CALLINGS[s.story.calling]?.tier === 2 && hybridsFor(s).length > 0,
    text: (s) => `Something unusual is happening to ${N(s)}. Two paths are meeting in ${pron(s).them}, and the Wayfarer, passing through again, notices. “Not many get this far,” they say.`,
    options: (s) => [
      ...hybridsFor(s).map((id) => ({ label: `Become a ${CALLINGS[id].name}: ${CALLINGS[id].desc}`, ok: true, apply: (s2) => { flag(s2, 'hybridOffered'); setCalling(s2, id); return `${N(s2)} is a ${CALLINGS[id].name}: something this valley hasn’t seen before.`; } })),
      { label: 'Stay as you are', ok: true, apply: (s2) => { flag(s2, 'hybridOffered'); return 'Some doors are better left open than walked through.'; } },
    ],
    fallback: 0,
  },

  triune: {
    title: 'The Third Door', icon: '◬', after: ['hybrid'],
    when: (s) => CALLINGS[s.story.calling]?.tier === 3 && !s.story.flags.triuneOffered && ['hand', 'veil', 'ash'].every((p) => s.story.aff[p] >= 60),
    text: (s) => `The Wayfarer comes one last time this Age. They take off their hat, and for a heartbeat ${N(s)} sees ${pron(s).their} own face under it, older. Then it’s gone. “All three,” they say. “I wondered if you would.”`,
    options: () => [
      { label: 'Become Triune', ok: true, apply: (s) => { flag(s, 'triuneOffered'); setCalling(s, 'triune'); return `${N(s)} is Triune. The stones hum, the barrow sighs, and the machine’s light blinks once.`; } },
      { label: 'Not yet', ok: true, apply: (s) => { flag(s, 'triuneOffered'); return 'The Wayfarer nods, as if that was the answer they expected.'; } },
    ],
    fallback: 0,
  },

  ageEnd: {
    title: 'Between the Ages', icon: '⌛', after: ['calling'],
    when: (s) => !!s.won[1],
    text: (s) => {
      const p = pron(s), path = CALLINGS[s.story.calling].path.split('+')[0];
      const how = {
        hand: `${N(s)} has started writing everything down: every method, every mistake. “So whoever comes next can pick up where I left off,” ${p.they} says. It sounds like more than that.`,
        veil: `${N(s)} has a mark now, a pale star on ${p.their} wrist, and says ${p.they}’ll know it again when ${p.they} see it, whenever that is.`,
        ash: `${N(s)} hasn’t aged a day in years, and people have started to notice. ${cap(p.they)} only says: “Somebody has to keep watch.”`,
        founder: `${N(s)} looks up at the Last Star most nights now. It’s no brighter. But it’s no dimmer, either.`,
      }[path];
      return `Iron rings in the smithy. The valley is a town now. ${how} Age II, the Industrial Age, is being built. When it opens, ${N(s)} will be there.`;
    },
    options: () => [{ label: 'Look to the next Age', ok: true, apply: () => 'The story will continue.' }],
    fallback: 0,
  },
};

// the path pulling hardest against the current one, if it's pulling hard enough
export function crossPath(s) {
  const cur = CALLINGS[s.story.calling]?.path.split('+')[0];
  if (!PATHS[cur]) return null;
  const other = Object.keys(PATHS).filter((p) => p !== cur).sort((a, b) => s.story.aff[b] - s.story.aff[a])[0];
  return s.story.aff[other] >= s.story.aff[cur] + 25 ? other : null;
}
export function hybridsFor(s) {
  return ['runesmith', 'reanimator', 'spiritcaller'].filter((id) => {
    const c = CALLINGS[id];
    return c.parents.includes(s.story.calling) && Object.entries(c.need).every(([k, v]) => s.story.aff[k] >= v);
  });
}
export const CHAPTER_IDS = Object.keys(CHAPTERS);
