// events.js: schedules events, resolves choices, and keeps timed modifiers (s.mods).
// Everything here uses the simulation's own random numbers, and a player's choice is a command,
// so a save plus its commands still replays exactly.
import { EVENTS } from '../content/events.js';
import { note } from '../engine/sim.js';
import { rand, randInt } from '../engine/rng.js';

const HOURS_PER_DAY = 24, GRACE_DAYS = 20, GAP = [8, 16], LASTS = 2 * HOURS_PER_DAY;   // local: sim.js imports this module

// timed modifiers: multiply (mul) or add (add) to a key until a time
export const modMul = (s, key) => s.mods.reduce((a, m) => (m.key === key && m.mul != null ? a * m.mul : a), 1);
export const modAdd = (s, key) => s.mods.reduce((a, m) => (m.key === key && m.add != null ? a + m.add : a), 0);

// open a particular event now (used by raids); returns false if another decision is open
export function startEvent(s, id, ctx = {}) {
  const E = s.events;
  if (E.active) return false;
  const def = EVENTS[id];
  E.active = { id, at: s.t, expires: s.t + LASTS, ctx };
  note(s, `${def.icon} ${def.title}. ${def.text(s, ctx)}`, 'event');
  return true;
}

export function events(s) {
  const E = s.events;
  if (s.mods.length && s.mods.some((m) => m.until <= s.t)) s.mods = s.mods.filter((m) => m.until > s.t);
  if (E.active && s.t >= E.active.expires) resolve(s, null);
  if (E.active || s.combat?.raid || s.t < E.next || s.t < GRACE_DAYS * HOURS_PER_DAY || s.pop.n <= 0) return;
  // pick one, weighted by how likely each is right now; recent ones are less likely
  const recent = E.history.slice(-3).map((h) => h.id);
  const pool = Object.entries(EVENTS).filter(([, e]) => e.weight).map(([id, e]) => [id, Math.max(0, e.weight(s)) * (recent.includes(id) ? 0.25 : 1)]).filter(([, w]) => w > 0);
  E.next = s.t + randInt(s.rng, GAP[0], GAP[1]) * HOURS_PER_DAY;
  if (!pool.length) return;
  let x = rand(s.rng) * pool.reduce((a, [, w]) => a + w, 0), id = pool[0][0];
  for (const [k, w] of pool) { x -= w; if (x <= 0) { id = k; break; } }
  const def = EVENTS[id];
  const ctx = def.setup ? def.setup(s, () => rand(s.rng)) : {};
  E.active = { id, at: s.t, expires: s.t + LASTS, ctx };
  note(s, `${def.icon} ${def.title}. ${def.text(s, ctx)}`, 'event');
}

// i: the chosen option, or null when time runs out
export function resolve(s, i) {
  const E = s.events, a = E.active;
  if (!a) return 'Nothing to decide.';
  const def = EVENTS[a.id], opts = def.options(s, a.ctx);
  let pick = i, auto = i == null;
  if (pick != null && opts[pick]?.ok !== true) return typeof opts[pick]?.ok === 'string' ? opts[pick].ok : 'That choice isn’t available.';
  if (pick == null) { pick = def.fallbackFn ? def.fallbackFn(s) : def.fallback; if (opts[pick]?.ok !== true) pick = opts.findIndex((o) => o.ok === true); }
  const text = pick >= 0 ? opts[pick].apply(s, a.ctx) : '';
  s.pop.stability = Math.max(0, Math.min(100, s.pop.stability));
  note(s, `${def.icon} ${auto ? 'No decision was made. ' : ''}${text}`, auto ? 'warn' : 'event');
  E.history.push({ id: a.id, at: a.at, choice: pick, auto });
  if (E.history.length > 60) E.history.shift();
  E.active = null;
  return null;
}

export const optionsOf = (s) => (s.events.active ? EVENTS[s.events.active.id].options(s, s.events.active.ctx) : []);
