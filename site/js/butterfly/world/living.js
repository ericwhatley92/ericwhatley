// world/living.js: plays a level's day in its living world. main.js hands it the engine's events one at
// a time; each event runs its beat (levels/<level>-beats.js) through a director, `b`, that gives beats
// the cast, the camera, effects, sound and a look at the rest of the day.
import { W, el, resetWorld, startLoop, wait, all, tween, camTo, shake, every, onTick, kill, rnd, pick, still } from './core.js';
import { Vehicle } from './rigs.js';
import { say, yell, emote, ring, burst, drop, flash, pow, cutaway, stamp } from './fx.js';
import { sfx, loop, stopAll, setRate, panOf, unlock } from './audio.js';

export function createLiving({ scene, level }) {
  const L = level.living;
  const svg = el('svg', { viewBox: `0 0 ${W.w} ${W.h}`, class: 'world', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid slice' });
  scene.prepend(svg);
  startLoop();
  let b = null, abortRes = null, aborted = false;

  function director() {
    const d = {
      A: null, state: { loops: [] }, mode: 'idle', R: null, cur: -1, ev: null, touched: false, quiet: true, facts: new Set(),
      W, wait, all, tween, still, every, onTick, rnd, pick, burst, drop, ring, flash, pow, shake,
      say: (t, s, o) => say(t, s, o), yell: (t, s, o) => yell(t, s, o), emote: (t, s, o) => emote(t, s, o),
      sfx: (name, x = 800, o = {}) => sfx(name, { pan: panOf(x), ...o }),
      loop: (name, x = 800) => { const stop = loop(name, x); d.state.loops.push(stop); return stop; },
      cut: (title, icons, o) => (d.quiet && !o?.force ? cutaway(title, icons, { hold: 0.2, ...o }) : cutaway(title, icons, o)),
      /** Zoom in on (x, y), only for events your nudges touched. */
      look: (x, y, z = 1.6, dur = 1) => (d.quiet ? Promise.resolve() : camTo(x, y, z, dur)),
      wide: (dur = 1) => camTo(W.w / 2, W.h / 2, 1, dur),
      /** Walk with footsteps. */
      walk: async (p, x, speed = 120, run = false) => {
        const steps = every(run ? 0.17 : 0.3, () => { if (!p.walking) return false; sfx('step', { pan: panOf(p.x) }); });
        await p.walkTo(x, speed, run); steps();
      },
      run: (p, x, speed = 260) => d.walk(p, x, speed, true),
      /** Did / will this happen today? */
      happens: (id) => !!d.R && d.R.events.some((e, j) => j > d.cur && e.id === id),
      happened: (id) => !!d.R && d.R.events.some((e, j) => j < d.cur && e.id === id),
      has: (f) => d.facts.has(f),
      vehicle: (kind, o = {}, lane = 'a') => {
        const v = new Vehicle(W.L[{ a: 'laneA', b: 'laneB', park: 'park' }[lane]], kind, o);
        v.y = L.LANE?.[lane] ?? 800; v.x = o.from ?? -320; v.face = v.x < 800 ? -1 : 1;
        return v;
      },
      kill,
    };
    L.director?.(d);
    return d;
  }

  function reset(nudges = []) {
    for (const stop of b?.state.loops || []) stop();
    stopAll();
    resetWorld(svg, L.LAYERS, ['screen']);
    b = director();
    b.A = L.build(b);
    L.ambient(b);
    L.setTime(b, level.start, true);
    preview(nudges);
    aborted = false;
  }
  function preview(nudges) { if (b && b.mode === 'idle' && L.preview) L.preview(b, nudges); }

  /** Start a day: index facts before each event so beats can check the state of the street. */
  function begin(R) {
    reset([]);
    b.mode = 'watch'; b.R = R; b.lastT = level.start;
    const facts = new Set(level.initial || []);
    b.factsAt = R.events.map((ev) => {
      const snap = new Set(facts);
      const r = ev.rule || {};
      if (ev.nudge) { const [o, v] = ev.key.split('@')[0].split('.'); const verb = level.objects.find((x) => x.id === o).verbs.find((x) => x.id === v); for (const f of verb.removes || []) facts.delete(f); if (!ev.fizzle) for (const f of verb.adds || []) facts.add(f); }
      else { for (const f of r.removes || []) facts.delete(f); for (const f of r.adds || []) facts.add(f); }
      return snap;
    });
    aborted = false;
    new Promise((res) => { abortRes = res; });
  }

  async function play(i, meta = {}) {
    const ev = b.R.events[i];
    b.cur = i; b.ev = ev; b.touched = !!meta.touched; b.quiet = !meta.touched; b.facts = b.factsAt[i];
    const t0 = W.T;
    const run = (async () => {
      const done = L.setTime(b, ev.time);
      if (L.between && ev.time > b.lastT) L.between(b, b.lastT, ev.time);
      b.lastT = Math.max(b.lastT, ev.time);
      if (b.quiet && W.cam.z > 1.01) camTo(W.w / 2, W.h / 2, 1, 0.8);
      const key = ev.nudge ? ev.key.split('@')[0] : ev.rule?.id;
      const beat = L.beats[key];
      if (ev.nudge) {
        sfx('nudge');
        const obj = key.split('.')[0];
        if (!beat?.noWalk && L.SPOT[obj] != null) { b.look(L.SPOT[obj], L.SPOTY?.[obj] ?? L.LOOK_Y ?? 560, 1.45, 1); await b.walk(b.A.you, L.SPOT[obj], 170); b.A.you.face = 1; }
      }
      if (ev.fizzle) { await say(b.A.you, 'Huh. Nothing happened.'); }
      else if (beat) await beat(b, ev);
      else if (!ev.silent) await cutaway(ev.text.length > 40 ? 'Meanwhile…' : ev.text, [ev.icon || 'question']);
      if (ev.nudge && !ev.fizzle) burst('spark', b.A.you.x, b.A.you.y - 140, { n: 6, vy: [-160, -60], g: 200, life: 0.8 });
      await done;
      const need = ev.silent ? 0 : b.touched ? 0.9 + ev.text.length * 0.026 : 0.45 + ev.text.length * 0.012;
      const rem = need - (W.T - t0);
      if (rem > 0) await wait(rem);
      if (meta.ending) await stamp(meta.ending.title, meta.ending.scale, meta.ending.color);
    })();
    await Promise.race([run, new Promise((res) => { abortRes = res; })]);
  }

  return {
    reset, preview, begin, play,
    get aborted() { return aborted; },
    abort() { aborted = true; abortRes && abortRes(); },
    setSpeed(s) { W.speed = s; setRate(s); },
    setZoom(ok) { W.zoomOK = ok; },
    end() { if (b) { b.mode = 'done'; camTo(W.w / 2, W.h / 2, 1, 1); } },
    unlock,
  };
}
