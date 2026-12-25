// engine.js: BUTTERFLY EFFECT's causal simulator. Pure: no DOM. A level is data (see levels/*.js);
// run(level, nudges) plays the whole day and returns every event with its causes, so the UI can draw
// the chain. Deterministic: the same nudges always give the same day.

/** "7:05" → minutes since midnight. */
export const t = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
/** minutes → "7:05". */
export const clock = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;

/** Every verb in a level, keyed "object.verb". */
export function verbIndex(level) {
  const out = new Map();
  for (const o of level.objects) for (const v of o.verbs) out.set(`${o.id}.${v.id}`, { obj: o, verb: v, key: `${o.id}.${v.id}`, group: v.group || o.id });
  return out;
}

/** A nudge key is "object.verb" or, for a verb with `times`, "object.verb@9:00". */
export function parseNudge(level, key, verbs = verbIndex(level)) {
  const [base, when] = key.split('@');
  const v = verbs.get(base);
  if (!v) return null;
  if (v.verb.times) { if (!when || !v.verb.times.includes(when)) return null; }
  else if (when) return null;
  return { ...v, key, base, time: when ? t(when) : level.start, when: when || null };
}

/** Every choosable nudge in a level (timed verbs once per time), for the solver and share links. */
export function nudgeOptions(level) {
  const out = [];
  for (const v of verbIndex(level).values()) {
    if (v.verb.times) for (const w of v.verb.times) out.push({ key: `${v.key}@${w}`, group: v.group });
    else out.push({ key: v.key, group: v.group });
  }
  return out;
}

const condHolds = (r, facts, counters) =>
  (!r.all || r.all.every((f) => facts.has(f))) &&
  (!r.any || r.any.some((f) => facts.has(f))) &&
  (!r.none || !r.none.some((f) => facts.has(f))) &&
  (!r.notAll || !r.notAll.every((f) => facts.has(f))) &&
  (!r.min || Object.entries(r.min).every(([k, v]) => (counters[k] || 0) >= v)) &&
  (!r.max || Object.entries(r.max).every(([k, v]) => (counters[k] || 0) <= v));

/** Turn the player's nudges into rules that fire at their chosen minute (and only then). */
function nudgeRules(level, nudges) {
  const verbs = verbIndex(level);
  const out = [];
  nudges.forEach((key, order) => {
    const n = parseNudge(level, key, verbs);
    if (!n) return;
    const { verb, obj, time } = n;
    const base = { nudge: true, key, order, at: time, before: time, icon: verb.icon || obj.icon };
    out.push({ ...base, id: `nudge:${key}`, all: verb.requires, adds: verb.adds, removes: verb.removes, text: verb.text,
      variants: verb.variants });
    if (verb.requires) out.push({ ...base, id: `fizzle:${key}`, notAll: verb.requires, fizzle: true, text: verb.fizzle || `You try, but there is nothing to ${verb.label.toLowerCase()} at that hour.` });
    // A pulse: the nudge's facts only last a few minutes (an announcement, a shove), so rules must catch them live.
    if (verb.pulse) out.push({ id: `pulse:${key}`, at: time + verb.pulse, before: time + verb.pulse, removes: verb.adds, silent: true });
  });
  return out;
}

/**
 * Play a day.
 * @param level  level data
 * @param nudges array of nudge keys (order = order you chose them)
 * @returns {{events, facts, counters, touched:Set, final, finalEnding, endingIds, goalsMet}}
 */
export function run(level, nudges) {
  const facts = new Map();           // fact → { time, ev } (ev = index into events, or -1 for initial)
  const counters = { ...(level.counters || {}) };
  const counterBy = {};              // counter → [event indexes that changed it]
  const events = [];
  const fired = new Set();
  const rules = [...nudgeRules(level, nudges), ...level.rules];
  let now = level.start;

  for (const f of level.initial || []) facts.set(f, { time: level.start, ev: -1 });

  const fireTime = (r) => {
    // Due time comes from the rule's own clock and its causes, never from "now", so unrelated events
    // in between don't keep pushing a delayed rule back. A rule that became true late fires at once.
    let tm = r.at ?? 0;
    for (const f of [...(r.all || []), ...(r.any || []).filter((x) => facts.has(x))]) {
      const rec = facts.get(f);
      if (rec) tm = Math.max(tm, rec.time);
    }
    return Math.max(now, tm + (r.delay || 0));
  };

  for (let guard = 0; guard < 3000; guard++) {
    let best = null, bestT = Infinity;
    for (const r of rules) {
      if (fired.has(r.id) || !condHolds(r, facts, counters)) continue;
      const tm = fireTime(r);
      if (r.before != null && tm > r.before) continue;
      if (tm < bestT) { best = r; bestT = tm; }
    }
    if (!best || bestT > level.end) break;
    now = bestT;
    fired.add(best.id);

    // Causes: the facts it needed (and the `any` ones present), plus whatever moved the counters it checks.
    const causeFacts = [...(best.all || []), ...(best.any || []).filter((f) => facts.has(f))];
    const causes = [];
    for (const f of causeFacts) { const rec = facts.get(f); if (rec && rec.ev >= 0) causes.push(rec.ev); }
    for (const k of Object.keys({ ...(best.min || {}), ...(best.max || {}) })) for (const e of counterBy[k] || []) causes.push(e);

    let text = best.text;
    for (const v of best.variants || []) {
      if ((!v.all || v.all.every((f) => facts.has(f))) && (!v.none || !v.none.some((f) => facts.has(f)))) { text = v.text; break; }
    }
    const ev = { id: best.id, rule: best.nudge ? null : best, time: now, text, icon: best.icon, causes: [...new Set(causes)],
      ending: best.ending || null, world: !!best.world, counters: best.counters || null,
      nudge: !!best.nudge, key: best.key, order: best.order, fizzle: !!best.fizzle, silent: !!best.silent };
    events.push(ev);
    const idx = events.length - 1;
    for (const f of best.removes || []) facts.delete(f);
    for (const f of best.adds || []) facts.set(f, { time: now, ev: idx });
    for (const [k, d] of Object.entries(best.counters || {})) {
      counters[k] = (counters[k] || 0) + d;
      (counterBy[k] ||= []).push(idx);
    }
  }

  // Touched = downstream of a nudge.
  const touched = new Set();
  events.forEach((ev, i) => { if (ev.nudge || ev.causes.some((c) => touched.has(c))) touched.add(i); });

  const endings = [];
  events.forEach((ev, i) => { if (ev.ending && touched.has(i)) endings.push(i); });
  let final = null;
  // Highest scale wins, later breaks ties; "minor" endings (a routine result) only win alone.
  const rank = (i) => { const e = level.endings[events[i].ending]; return e.scale + (e.minor ? -10 : 0); };
  for (const i of endings) if (final == null || rank(i) >= rank(final)) final = i;
  const endingIds = endings.map((i) => events[i].ending);
  const finalEnding = final != null ? events[final].ending : level.quietEnding;

  const goalsMet = level.goals.filter((g) => endingIds.includes(g.ending) || (g.anyEnding || []).some((e) => endingIds.includes(e))).map((g) => g.id);

  return { events, facts, counters, touched, final, finalEnding, endingIds, goalsMet };
}

/** Which of the chain's events to draw: touched ones plus the world events that directly caused them. */
export function chainNodes(result) {
  const { events, touched } = result;
  const show = new Set([...touched].filter((i) => !events[i].silent));
  const context = new Set();
  for (const i of [...show]) for (const c of events[i].causes) if (!touched.has(c) && !events[c].silent) { show.add(c); context.add(c); }
  return { order: [...show].sort((a, b) => events[a].time - events[b].time || a - b), context };
}
