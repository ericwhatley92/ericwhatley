// life.js: everything on the map that moves but doesn't matter. People walking to work, birds,
// chimney smoke, sparks, ripples, snow, and little stories when you click on things.
// Purely visual: it reads the game state, never writes it, and uses Math.random (the simulation's
// own random numbers are untouched, so saves and replays stay deterministic).
import { BUILDINGS } from '../content/buildings.js';
import { T, idx } from '../engine/world.js';
import { season, hourOf } from '../engine/sim.js';

const TUNICS = ['#c84a3a', '#3a6ac8', '#d8a43a', '#5aa04a', '#8a4ac0', '#e07a3a', '#2a9a9a', '#e8e0c8'];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const HOMES = ['hut', 'stonehouse', 'hall'];
const SMOKY = { kiln: 1, charcoal: 1.6, smelter: 1.4, smithy: 0.8 };

export function createLife({ sound = () => {} } = {}) {
  let walkers = [], parts = [], flocks = [], perched = [], floaters = [], ripples = [], critters = [], flakes = [];
  let plan = 0, birdClock = rnd(4, 9), critterClock = rnd(6, 14), sig = '';
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  // people: commuters between homes and workplaces, rebuilt when the settlement changes
  function staff(s) {
    const homes = s.b.filter((b) => HOMES.includes(b.type) && !b.fire);
    const jobs = s.b.filter((b) => BUILDINGS[b.type].workers && b.workers > 0 && !b.fire);
    const key = `${homes.length}:${jobs.map((b) => `${b.id}.${b.workers}`).join(',')}`;
    if (key === sig) return;
    sig = key;
    const keep = walkers.filter((w) => jobs.some((j) => j.id === w.job.id));
    walkers = [];
    for (const j of jobs) {
      const n = Math.min(j.workers, j.type === 'farm' ? 3 : 2);
      for (let i = 0; i < n && walkers.length < 70; i++) {
        const old = keep.find((w) => w.job.id === j.id && !walkers.includes(w));
        if (old) { walkers.push(old); continue; }
        const home = nearest(homes, j) ?? s.b[0];
        walkers.push({ home, job: j, x: home.x + 0.5, y: home.y + 0.5, to: 'job', wait: rnd(0, 6), c: pick(TUNICS), ox: rnd(-0.3, 0.3), oy: rnd(-0.3, 0.3), sp: rnd(0.9, 1.4), bob: rnd(0, 6) });
      }
    }
  }
  const nearest = (list, b) => { let best = null, bd = 1e9; for (const h of list) { const d = Math.hypot(h.x - b.x, h.y - b.y) + Math.random() * 3; if (d < bd) { bd = d; best = h; } } return best; };

  function perch(s) {
    perched = [];
    for (let k = 0; k < s.map.t.length && perched.length < 90; k++) {
      if (s.map.t[k] !== T.forest || s.map.forest[k] < 0.5) continue;
      const h = (k * 2654435761) >>> 0;
      if (h % 9 === 0) perched.push({ x: (k % s.map.w) + 0.2 + (h % 7) / 10, y: Math.floor(k / s.map.w) + 0.2 + (h % 5) / 8, hop: rnd(0, 5), k });
    }
  }

  function smoke(x, y, dark, big = 1) {
    if (parts.length > 420) return;
    parts.push({ x: x + rnd(-0.08, 0.08), y, vx: rnd(0.05, 0.25), vy: rnd(-0.55, -0.35) * big, life: 0, max: rnd(2.5, 4.5) * big, r: rnd(0.08, 0.14) * big, dark });
  }
  function spark(x, y) { if (parts.length < 460) parts.push({ x, y, vx: rnd(-0.6, 0.6), vy: rnd(-1.6, -0.8), life: 0, max: rnd(0.4, 0.9), spark: true }); }
  function flock(x, y, n = Math.round(rnd(4, 8))) {
    const a = rnd(0, Math.PI * 2), sp = rnd(2.2, 3.4);
    flocks.push({ birds: Array.from({ length: n }, () => ({ x: x + rnd(-0.4, 0.4), y: y + rnd(-0.4, 0.4), ph: rnd(0, 6) })), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.6, life: 0 });
  }

  // dt: real seconds; gameRate: 0 when paused, else a multiple of normal speed
  let G = {};
  function update(s, dt, gameRate, gfx = {}) {
    G = gfx;
    if (!motion) { staff(s); return; }
    plan -= dt;
    if (plan <= 0) { plan = 1.5; staff(s); if (!perched.length || Math.random() < 0.05) perch(s); }
    const hour = hourOf(s), night = hour < 5 || hour >= 21, sea = season(s);
    const g = Math.min(gameRate, 4);
    // walkers
    for (const w of walkers) {
      if (!g) continue;
      const goHome = night || w.to === 'home';
      const tx = (goHome ? w.home.x : w.job.x) + 0.5 + w.ox, ty = (goHome ? w.home.y : w.job.y) + 0.5 + w.oy;
      const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
      if (d < 0.05) {
        w.wait -= dt * g;
        if (w.wait <= 0 && !night) { w.to = w.to === 'job' ? 'home' : 'job'; w.wait = w.to === 'home' ? rnd(1, 3) : rnd(6, 14); }
        w.here = true;
      } else {
        const step = Math.min(d, w.sp * dt * g * (sea === 'winter' ? 0.7 : 1));
        w.x += (dx / d) * step; w.y += (dy / d) * step; w.here = false; w.bob += dt * 10 * g;
      }
    }
    // emitters
    const chimney = sea === 'winter' || (hour >= 17 && hour < 23) || hour < 7;
    if (G.smoke !== false) for (const b of s.b) {
      if (b.fire) { if (Math.random() < dt * 14) smoke(b.x + 0.5, b.y + 0.3, true, 1.6); if (Math.random() < dt * 10) spark(b.x + rnd(0.2, 0.8), b.y + 0.6); continue; }
      if (HOMES.includes(b.type) && chimney && Math.random() < dt * (sea === 'winter' ? 1.4 : 0.6)) smoke(b.x + 0.7, b.y + 0.15, false, 0.8);
      if (SMOKY[b.type] && b.status === 'working' && Math.random() < dt * 2.2 * SMOKY[b.type] * Math.max(0.3, g / 2)) smoke(b.x + 0.5, b.y + 0.1, b.type === 'charcoal' || b.type === 'smelter');
      if (b.type === 'smithy' && b.status === 'working' && Math.random() < dt * 3) spark(b.x + 0.4, b.y + 0.7);
    }
    for (const p of parts) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.spark) p.vy += 3 * dt; else p.r += dt * 0.09; }
    parts = parts.filter((p) => p.life < p.max);
    // birds
    birdClock -= dt;
    if (birdClock <= 0) {
      birdClock = sea === 'winter' ? rnd(10, 20) : rnd(4, 10);
      if (perched.length && !night && G.animals !== false) { const p = pick(perched); flock(p.x, p.y); if (Math.random() < 0.35) sound('birds'); }
    }
    for (const f of flocks) { f.life += dt; for (const b of f.birds) { b.x += f.vx * dt + Math.sin(f.life * 2 + b.ph) * 0.01; b.y += f.vy * dt; b.ph += dt * 12; } f.vy += 0.15 * dt; }
    flocks = flocks.filter((f) => f.life < 14);
    for (const p of perched) p.hop -= dt;
    // little animals in the grass
    critterClock -= dt;
    if (critterClock <= 0 && !night && sea !== 'winter' && G.animals !== false) {
      critterClock = rnd(8, 18);
      for (let tries = 0; tries < 20; tries++) {
        const x = Math.floor(Math.random() * s.map.w), y = Math.floor(Math.random() * s.map.h);
        if (s.map.t[idx(x, y)] === T.grass && !s.b.some((b) => Math.abs(b.x - x) < 3 && Math.abs(b.y - y) < 3)) { critters.push({ x: x + 0.5, y: y + 0.5, vx: rnd(-1.8, 1.8), vy: rnd(-0.6, 0.6), life: 0, max: rnd(2, 4), hop: 0 }); break; }
      }
    }
    for (const c of critters) { c.life += dt; c.hop += dt * 9; if (Math.sin(c.hop) > 0) { c.x += c.vx * dt; c.y += c.vy * dt; } }
    critters = critters.filter((c) => c.life < c.max);
    for (const r of ripples) r.life += dt;
    ripples = ripples.filter((r) => r.life < 1.6);
    for (const f of floaters) f.life += dt;
    floaters = floaters.filter((f) => f.life < f.max);
    // snow, in screen space
    if (sea === 'winter' && G.weather !== false) { while (flakes.length < 140) flakes.push({ x: Math.random(), y: Math.random(), v: rnd(0.03, 0.08), w: rnd(0, 6), r: rnd(0.8, 2) }); }
    else if (flakes.length) flakes.length = 0;
    for (const f of flakes) { f.y += f.v * dt; f.w += dt; f.x += Math.sin(f.w) * 0.0006; if (f.y > 1) { f.y = 0; f.x = Math.random(); } }
  }

  // world-space drawing (the caller has set a transform where one tile is TS units)
  function draw(c, s, TS, t) {
    const night = (() => { const h = hourOf(s); return h < 5 || h >= 21; })();
    if (G.animals !== false) for (const p of perched) {
      const up = p.hop < 0 ? (p.hop = rnd(3, 9), 0) : p.hop < 0.25 ? 1.2 : 0;
      if (s.map.forest[p.k] < 0.5 || night) continue;
      c.fillStyle = '#1e2a16'; c.fillRect(p.x * TS, p.y * TS - up, 1.8, 1.4);
    }
    for (const cr of critters) { const a = Math.min(1, cr.life * 3, (cr.max - cr.life) * 3); c.globalAlpha = a; c.fillStyle = '#b8a48a'; c.beginPath(); c.ellipse(cr.x * TS, cr.y * TS - Math.max(0, Math.sin(cr.hop)) * 2, 1.8, 1.3, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff'; c.fillRect(cr.x * TS - (cr.vx > 0 ? 2.2 : -1.4), cr.y * TS - 1 - Math.max(0, Math.sin(cr.hop)) * 2, 0.9, 0.9); }
    c.globalAlpha = 1;
    if (G.people !== false) for (const w of walkers) {
      if (night && w.here) continue;
      const atWork = w.here && w.to === 'job';
      if (w.here && w.to === 'home') continue;   // indoors
      const x = w.x * TS, y = w.y * TS - (w.here ? 0 : Math.abs(Math.sin(w.bob)) * 0.8) - (atWork ? Math.abs(Math.sin(t / 220 + w.ox * 9)) * 0.9 : 0);
      c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(x, w.y * TS + 2.4, 2.2, 0.9, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3a2e24'; c.fillRect(x - 1.2, y + 1.2, 0.9, 1.4 + (w.here ? 0 : Math.sin(w.bob) * 0.5)); c.fillRect(x + 0.3, y + 1.2, 0.9, 1.4 - (w.here ? 0 : Math.sin(w.bob) * 0.5));
      c.fillStyle = w.c; c.beginPath(); c.roundRect(x - 1.6, y - 2.6, 3.2, 4, 1); c.fill();
      c.fillStyle = '#e8c4a0'; c.beginPath(); c.arc(x, y - 3.9, 1.45, 0, Math.PI * 2); c.fill();
    }
    for (const p of parts) {
      const k = p.life / p.max;
      if (p.spark) { c.fillStyle = `rgba(255,${180 - k * 100},60,${1 - k})`; c.fillRect(p.x * TS, p.y * TS, 1, 1); continue; }
      c.fillStyle = p.dark ? `rgba(50,46,44,${0.55 * (1 - k)})` : `rgba(225,225,230,${0.45 * (1 - k)})`;
      c.beginPath(); c.arc(p.x * TS, p.y * TS, p.r * TS, 0, Math.PI * 2); c.fill();
    }
    for (const f of flocks) for (const b of f.birds) {
      const x = b.x * TS, y = b.y * TS, w = Math.sin(b.ph) * 1.6;
      c.strokeStyle = '#1a1a1a'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(x - 2.2, y - w); c.lineTo(x, y); c.lineTo(x + 2.2, y - w); c.stroke();
    }
    for (const r of ripples) { const k = r.life / 1.6; c.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(r.x * TS, r.y * TS, 2 + k * 10, 1 + k * 5, 0, 0, Math.PI * 2); c.stroke(); }
  }
  // screen-space drawing: snow, and the story bubbles (kept readable at any zoom)
  function drawScreen(c, w, h, toScreen) {
    if (flakes.length) { c.fillStyle = 'rgba(255,255,255,0.85)'; for (const f of flakes) { c.beginPath(); c.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2); c.fill(); } }
    c.font = '600 12px "Space Grotesk", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const f of floaters) {
      const [sx, sy0] = toScreen(f.x, f.y), sy = sy0 - 18 - f.life * 6, a = Math.min(1, (f.max - f.life) * 1.5, f.life * 6);
      const lines = wrap(c, f.text, 230), lh = 15, bw = Math.max(...lines.map((l) => c.measureText(l).width)) + 16, bh = lines.length * lh + 10;
      const bx = Math.max(4, Math.min(w - bw - 4, sx - bw / 2)), by = Math.max(4, sy - bh);
      c.globalAlpha = a;
      c.fillStyle = 'rgba(20,24,32,0.92)'; c.beginPath(); c.roundRect(bx, by, bw, bh, 8); c.fill();
      c.strokeStyle = f.color ?? 'rgba(242,181,68,0.8)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#f2efe6'; lines.forEach((l, i) => c.fillText(l, bx + bw / 2, by + 5 + lh / 2 + i * lh));
      c.globalAlpha = 1;
    }
  }
  function wrap(c, text, max) {
    const words = text.split(' '), out = [];
    let line = '';
    for (const wd of words) { const t = line ? `${line} ${wd}` : wd; if (c.measureText(t).width > max && line) { out.push(line); line = wd; } else line = t; }
    out.push(line); return out;
  }

  // a click on the map: something small happens, and a line of story
  function poke(s, x, y) {
    const k = idx(x, y), t = s.map.t[k], b = s.b.find((o) => o.x === x && o.y === y);
    const say = (text, color) => { if (G.stories === false) return; floaters = floaters.filter((f) => f.life > 0.3 && Math.hypot(f.x - x, f.y - y) > 1); floaters.push({ x: x + 0.5, y: y + 0.2, text, life: 0, max: 4.2, color }); };
    if (b) {
      sound(b.fire ? 'fire' : 'click');
      if (motion) for (let i = 0; i < 6; i++) smoke(b.x + 0.5, b.y + 0.5, false, 0.5);
      return say(story(s, b), b.fire ? '#ff6b78' : undefined);
    }
    if (t === T.water) { sound('plop'); ripples.push({ x: x + 0.5, y: y + 0.5, life: 0 }); return say(pick(['A fish jumps, and is gone.', 'Cold, clear water. Wells draw on the same river.', 'A heron watches you from the reeds.', 'The current is quick here.'])); }
    if (t === T.forest && s.map.forest[k] > 0.15) {
      flock(x + 0.5, y + 0.5); sound('birds');
      perched = perched.filter((p) => Math.floor(p.x) !== x || Math.floor(p.y) !== y);
      return say(pick(['A flock bursts out of the trees.', 'Starlings scatter, complaining.', 'Old oaks. A woodcutter would love these.', 'Something rustles and runs deeper into the wood.']));
    }
    if (t === T.forest) return say('Stumps. The forest here was cut; it will grow back, slowly.');
    if (t === T.rock) return say(pick(['Grey stone. A quarry right next to it would cut it.', 'Lichen on granite. Good building stone.']));
    if (t === T.ore) return say('Rust-red streaks in the rock: iron ore. A mine next to it, once you know Mining.');
    if (t === T.clay) return say('Sticky riverbank clay. Pottery would make something of it.');
    sound('rustle');
    if (motion) critters.push({ x: x + 0.5, y: y + 0.5, vx: rnd(-2, 2), vy: rnd(-0.8, 0.8), life: 0, max: 1.6, hop: 0 });
    return say(pick(['A rabbit bolts for cover.', 'Open grass. Good ground for a farm, or homes.', 'Wildflowers, and bees working them.', 'The wind moves through the long grass.']));
  }

  function story(s, b) {
    const d = BUILDINGS[b.type], P = s.pop, sea = season(s);
    if (b.fire) return pick(['Fire! People are running with buckets.', 'Flames on the roof. A well nearby would help.']);
    if (!b.on && d.workers) return 'Switched off. The doors are shut and the tools are put away.';
    const lines = {
      hall: [`The elders argue about ${pick(['the harvest', 'the river', 'whose goat it is', 'next winter', 'the new hut'])}.`, `${P.n} people call this place home.`, P.stability > 70 ? 'There’s laughter in the hall tonight.' : 'Voices are raised in the hall. People are worried.'],
      hut: [P.cold > 0.05 ? 'It’s freezing inside. They’re burning the last of the wood.' : sea === 'winter' ? 'A fire crackles; everyone sits close.' : 'Someone is mending a fishing net in the doorway.', P.homeless > 0.05 ? 'Six people are sleeping in a hut for four.' : 'A child is drawing in the dirt with a stick.'],
      stonehouse: ['Thick walls, warm hearth. It barely needs firewood.', 'Someone has planted herbs by the door.'],
      forager: [sea === 'winter' ? 'Slim pickings: frozen roots and a few nuts.' : 'Baskets of berries, mushrooms and roots.', 'The foragers know every bush for a mile.'],
      well: ['A bucket comes up cold and clear.', 'People gossip while they wait their turn.'],
      woodcutter: [/thin|no forest/.test(b.status) ? 'They walk further every day to find a good tree.' : 'Thunk. Thunk. Timber!', 'Fresh logs, stacked to dry.'],
      quarry: ['Chisels ring on stone.', 'Dusty work. The blocks are good, though.'],
      store: ['Sacks, crates and barrels, counted twice.', 'Mice. There are always mice.'],
      scholar: ['Someone is scratching marks on a clay tablet.', s.research.current ? 'They’re working out how to make it work.' : 'No question to work on. Pick something in Research.'],
      farm: [sea === 'winter' ? 'Bare frozen furrows. Nothing grows until spring.' : sea === 'autumn' ? 'Harvest! Everyone who can is in the fields.' : sea === 'summer' ? 'Tall green rows, and someone singing.' : 'Fresh furrows and seed in the ground.'],
      claypit: ['Knee-deep in wet clay, and happy about it.'],
      kiln: ['The kiln roars. Pots ping as they cool.', 'Rows of jars wait to be fired.'],
      workshop: ['Flint knapping and handle carving.', 'A new set of stone tools, lashed and ready.'],
      granary: ['Sealed jars, dry floors, no rot.', 'Grain, stacked to the rafters.'],
      mine: ['Lamps bob in the dark of the shaft.', 'A cart of red ore rumbles out.'],
      charcoal: ['A smoking mound, tended day and night.', 'It eats wood. Lots of it.'],
      smelter: ['The bloomery glows white-hot.', 'A spongy lump of iron comes out of the fire.'],
      smithy: ['Clang. Clang. Sparks fly from the anvil.', 'An iron axe head, quenched with a hiss.'],
    }[b.type] ?? [d.desc];
    const problem = d.workers && b.status && b.status !== 'working' ? ` (${b.status})` : '';
    return pick(lines) + problem;
  }

  return { update, draw, drawScreen, poke, nightOf: (s) => { const h = hourOf(s); return h < 5 || h >= 21; } };
}
