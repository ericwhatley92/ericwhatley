// story.js: runs the chapters, places the three ancient sites, lets deeds nudge affinity, and
// answers perk(s, key) for the economy, people, hazards and combat. Deterministic: sites come from
// a hash of the seed (not the random stream), and choices are commands like any other.
import { CHAPTERS, CHAPTER_IDS } from '../content/story.js';
import { CALLINGS, FAITHS } from '../content/callings.js';
import { T, idx, LAND } from '../engine/world.js';
import { startEvent } from './events.js';
import { hash2 } from '../engine/rng.js';

const H = 24;
const MULT = new Set(['toolWear', 'research', 'iron', 'woodcut', 'farm', 'spear', 'regrow', 'deathGuard', 'feverShield']);


export function newStory(s) {
  return { done: [], flags: {}, aff: { hand: 0, veil: 0, ash: 0 }, calling: 'founder', path: ['founder'], chosenAt: s.t, faith: null, deaths: 0, deathsSeen: 0, sites: placeSites(s) };
}

// three ancient sites in the Age I land, away from the hall and from each other
export function placeSites(s) {
  const L = LAND[0], hall = s.b.find((b) => b.type === 'hall') ?? s.map.start, out = [];
  const want = [['stones', [T.grass, T.rock]], ['barrow', [T.grass]], ['machine', [T.rock, T.ore, T.grass]]];
  for (const [kind, ok] of want) {
    let best = null, bs = -1;
    for (let y = L.y + 1; y < L.y + L.h - 1; y++) for (let x = L.x + 1; x < L.x + L.w - 1; x++) {
      if (!ok.includes(s.map.t[idx(x, y)])) continue;
      const d = Math.hypot(x - hall.x, y - hall.y);
      if (d < 7 || d > 16) continue;
      if (s.b.some((b) => b.x === x && b.y === y)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < 7)) continue;
      const score = hash2(x, y, s.seed + kind.length * 101);
      if (score > bs) { bs = score; best = { x, y }; }
    }
    if (best) out.push({ kind, x: best.x, y: best.y, seen: false, visited: false });
  }
  return out;
}

export function perk(s, key) {
  const st = s.story;
  if (!st) return MULT.has(key) ? 1 : 0;
  const lists = [CALLINGS[st.calling]?.perks, FAITHS[st.faith]?.perks];
  let v = MULT.has(key) ? 1 : 0;
  for (const p of lists) if (p && p[key] != null) v = MULT.has(key) ? v * p[key] : v + p[key];
  return v;
}

export const siteAt = (s, x, y) => s.story?.sites.find((o) => o.x === x && o.y === y);
export function visit(s, x, y) {
  const o = siteAt(s, x, y);
  if (!o) return 'Nothing old here.';
  if (!s.story.done.includes('prologue')) return 'Not yet.';
  if (o.visited) return null;
  o.visited = true; o.seen = true;
  tryChapter(s);
  return null;
}

// once a day: deeds shift affinity a little, and the next ready chapter opens
export function story(s) {
  const st = s.story;
  if (!st || s.t % H !== 9) return;
  const count = (types) => s.b.filter((b) => types.includes(b.type)).length;
  const drift = {
    hand: 0.02 * count(['workshop', 'smithy', 'smelter', 'mine', 'charcoal', 'kiln']),
    veil: 0.02 * count(['scholar', 'well']) + 0.01 * count(['farm']),
    ash: 0.6 * (st.deaths - st.deathsSeen),
  };
  st.deathsSeen = st.deaths;
  for (const [k, v] of Object.entries(drift)) st.aff[k] = Math.min(100, st.aff[k] + Math.min(1.5, v));
  tryChapter(s);
}
function tryChapter(s) {
  const st = s.story;
  if (s.events.active || s.combat?.raid) return;
  for (const id of CHAPTER_IDS) {
    const c = CHAPTERS[id];
    if (st.done.includes(id) || (c.after ?? []).some((a) => !st.done.includes(a)) || !c.when(s)) continue;
    if (startEvent(s, `story:${id}`, {})) {
      st.done.push(id);
      if (id === 'wayfarer') for (const o of st.sites) o.seen = true;
    }
    return;
  }
}
