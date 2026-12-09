// combat.js: raids and wolves. Raiders announce themselves with an event card (fight, pay, or
// hide), then walk in from outside your land along the cheapest path, loot the nearest store and
// leave. Watchtower archers shoot from range, barracks spearmen form up at the rally point, walls
// cost raiders time to hack through, and terrain matters (rock: archer range, forest: cover,
// water and walls: slow going). Runs on the simulation's random numbers, in four steps per hour,
// so a save replays exactly. s.options.raids = 'off' is a peaceful valley.
import { BUILDINGS } from '../content/buildings.js';
import { UNITS, RAID_LEVELS } from '../content/units.js';
import { T, idx, inLand, landFor } from '../engine/world.js';
import { findPath, builtIndex, STEP } from '../engine/path.js';
import { note, season } from '../engine/sim.js';
import { rand, randInt, chance } from '../engine/rng.js';
import { startEvent } from './events.js';
import { perk } from './story.js';

const H = 24, SUB = 4, DT = 1 / SUB, GRACE = 30 * H, WOLF_GAP = 25 * H;
const LOOTABLE = ['food', 'tools', 'irontools', 'iron', 'pottery', 'stone', 'wood'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const center = (b) => ({ x: b.x + 0.5, y: b.y + 0.5 });

// visual-only record of what happened (arrows, hits, deaths), drained by the map. Never saved.
export const fx = [];
const emit = (e) => { fx.push(e); if (fx.length > 300) fx.splice(0, fx.length - 300); };

export const level = (s) => RAID_LEVELS[s.options?.raids] ?? RAID_LEVELS.normal;
export const raidActive = (s) => !!s.combat?.raid;
export const enemies = (s) => s.units.filter((u) => UNITS[u.kind].side === 'them');

export function combat(s) {
  const C = s.combat, L = level(s);
  if (!L.raids) { if (C.raid || s.units.length) endRaid(s, 'withdrew'); return; }
  // a new raid, announced with a card (waits if another decision is open)
  if (!C.raid && s.t >= C.next && s.t >= GRACE && s.pop.n >= 10 && !s.events.active) announce(s, L);
  // wolves: winter nights
  const hour = s.t % H;
  if (!C.raid && season(s) === 'winter' && hour === 21 && s.t >= GRACE && s.t - (C.lastWolves ?? -1e9) > WOLF_GAP && !s.units.length && !s.events.active && chance(s.rng, 0.06 * L.wolves)) { C.lastWolves = s.t; wolves(s); }
  if (s.units.length) for (let i = 0; i < SUB; i++) step(s);
}

// ── a raid: plan it, announce it, then (if the player fights) start it
function announce(s, L) {
  const C = s.combat, day = Math.floor(s.t / H);
  const entry = entryPoint(s);
  if (!entry) { C.next = s.t + 10 * H; return; }
  const n = Math.max(2, Math.min(14, Math.round((1.5 + s.pop.n / 10 + day / 160) * L.size)));
  const band = [];
  for (let i = 0; i < n; i++) band.push(day > 260 && i % 4 === 0 ? 'marauder' : day > 120 && i % 3 === 1 ? 'slinger' : 'raider');
  const side = entry.y < landFor(s.age).y ? 'north' : entry.y >= landFor(s.age).y + landFor(s.age).h ? 'south' : entry.x < landFor(s.age).x ? 'west' : 'east';
  const tribute = n * 9;
  startEvent(s, 'raid', { entry, band, side, tribute });
}

// called by the raid event's choices
export function beginRaid(s, ctx) {
  const C = s.combat;
  if (C.raid) { s.units = []; C.raid = null; }   // anything else (wolves) scatters at the horn
  C.raid = { id: (C.count = (C.count ?? 0) + 1), entry: ctx.entry, size: ctx.band.length, loot: {}, at: s.t, fled: 0, fell: 0, lost: 0 };
  for (const kind of ctx.band) spawn(s, kind, ctx.entry.x + rand(s.rng) * 0.8, ctx.entry.y + rand(s.rng) * 0.8);
  deployDefenders(s);
  for (const u of enemies(s)) route(s, u);
  note(s, `⚔️ Raiders are coming from the ${ctx.side}: ${ctx.band.length} of them. ${defenseSummary(s)}`, 'bad');
}
export function payTribute(s, ctx) { s.res.food -= ctx.tribute; s.pop.stability -= 3; schedule(s); }
export function hide(s, ctx) {
  // everyone shelters in the hall; the band takes what it can carry and burns nothing
  let take = ctx.band.length * 10;
  const taken = {};
  for (const r of LOOTABLE) { if (take <= 0) break; const q = Math.min(take, Math.floor(s.res[r] * 0.5)); if (q > 0) { s.res[r] -= q; taken[r] = q; take -= q; } }
  s.pop.stability -= 8;
  schedule(s);
  return Object.entries(taken).map(([r, n]) => `${n} ${r}`).join(', ') || 'nothing much';
}
const schedule = (s) => { const L = level(s); s.combat.next = s.t + randInt(s.rng, L.gap?.[0] ?? 30, L.gap?.[1] ?? 45) * H; };

function wolves(s) {
  const prey = s.b.filter((b) => ['forager', 'woodcutter', 'farm', 'hut'].includes(b.type));
  if (!prey.length) return;
  const target = prey[Math.floor(rand(s.rng) * prey.length)];
  // a forest tile within a few tiles of the target, else the land edge
  let spot = null;
  for (let r = 3; r <= 8 && !spot; r++) for (let k = 0; k < 12 && !spot; k++) {
    const a = rand(s.rng) * Math.PI * 2, x = Math.round(target.x + Math.cos(a) * r), y = Math.round(target.y + Math.sin(a) * r);
    if (x >= 0 && y >= 0 && x < s.map.w && y < s.map.h && s.map.t[idx(x, y)] === T.forest) spot = { x, y };
  }
  if (!spot) return;
  const n = 2 + Math.floor(rand(s.rng) * 3);
  for (let i = 0; i < n; i++) { const u = spawn(s, 'wolf', spot.x + rand(s.rng), spot.y + rand(s.rng)); u.goal = center(target); u.prey = target.id; }
  s.combat.raid = { id: (s.combat.count = (s.combat.count ?? 0) + 1), wolves: true, size: n, loot: {}, at: s.t, fled: 0, fell: 0, lost: 0, entry: spot };
  deployDefenders(s);
  note(s, `🐺 Wolves are howling near the ${BUILDINGS[target.type].name.toLowerCase()}. ${defenseSummary(s)}`, 'bad');
}

function spawn(s, kind, x, y, extra = {}) {
  const C = s.combat;
  // ox, oy: each one keeps a little to the side, so a band looks like a band
  const u = { id: (C.uid = (C.uid ?? 0) + 1), kind, x, y, px: x, py: y, hp: UNITS[kind].hp, cd: 0, path: [], state: 'advance', ox: (rand(s.rng) - 0.5) * 0.8, oy: (rand(s.rng) - 0.5) * 0.8, ...extra };
  s.units.push(u);
  return u;
}
function deployDefenders(s) {
  for (const b of s.b) {
    const d = BUILDINGS[b.type];
    if (!d.guard || !b.workers || b.fire || !b.on) continue;
    for (let i = 0; i < b.workers; i++) spawn(s, d.guard, b.x + 0.25 + (i % 2) * 0.5, b.y + 0.25 + Math.floor(i / 2) * 0.5, { home: b.id, state: 'guard' });
  }
}
function defenseSummary(s) {
  const sp = s.units.filter((u) => u.kind === 'spearman').length, ar = s.units.filter((u) => u.kind === 'archer').length;
  return sp || ar ? `${sp ? `${sp} spearmen` : ''}${sp && ar ? ' and ' : ''}${ar ? `${ar} archers` : ''} stand ready.` : 'Nobody is trained to fight: build a barracks or watchtowers (Warfare).';
}

// where a band enters: just outside your land, on a random side, not in water
function entryPoint(s) {
  const L = landFor(s.age), W = s.map.w, Hh = s.map.h;
  for (let tries = 0; tries < 40; tries++) {
    const side = Math.floor(rand(s.rng) * 4);
    let x, y;
    if (side === 0) { x = L.x + Math.floor(rand(s.rng) * L.w); y = L.y - 2; }
    else if (side === 1) { x = L.x + Math.floor(rand(s.rng) * L.w); y = L.y + L.h + 1; }
    else if (side === 2) { x = L.x - 2; y = L.y + Math.floor(rand(s.rng) * L.h); }
    else { x = L.x + L.w + 1; y = L.y + Math.floor(rand(s.rng) * L.h); }
    if (x < 0 || y < 0 || x >= W || y >= Hh) continue;
    if (s.map.t[idx(x, y)] !== T.water) return { x, y };
  }
  return null;
}
function lootTarget(s, from) {
  const stores = s.b.filter((b) => ['hall', 'store', 'granary'].includes(b.type));
  return stores.sort((a, b) => dist(from, a) - dist(from, b))[0] ?? s.b[0];
}
function route(s, u) {
  const raid = s.combat.raid;
  const goalB = u.state === 'retreat' ? null : lootTarget(s, u);
  const goal = u.state === 'retreat' ? raid.entry : { x: goalB.x, y: goalB.y };
  u.target = goalB?.id ?? null;
  const fx0 = Math.max(0, Math.min(s.map.w - 1, Math.floor(u.x))), fy0 = Math.max(0, Math.min(s.map.h - 1, Math.floor(u.y)));
  // no route found: head straight for it (walls still stop them)
  u.path = findPath(s, { x: fx0, y: fy0 }, goal) ?? [{ x: goal.x, y: goal.y }];
  u.routed = s.t;
}

// ── one quarter-hour of fighting
function step(s) {
  const C = s.combat, built = builtIndex(s);
  const us = s.units.filter((u) => UNITS[u.kind].side === 'us'), them = enemies(s);
  for (const u of s.units) { u.px = u.x; u.py = u.y; u.cd = Math.max(0, u.cd - DT); }
  const rally = C.rally;
  // defenders
  for (const u of us) {
    const def = UNITS[u.kind], home = s.b.find((b) => b.id === u.home);
    if (u.kind === 'archer') {
      const rock = home && s.map.t[idx(home.x, home.y)] === T.rock ? 1 : 0;
      const t = nearest(them, u, def.range + rock);
      if (t) strike(s, u, t, built);
      continue;
    }
    const anchor = rally ?? (home ? center(home) : center(s.b[0]));
    const t = nearest(them.filter((e) => dist(e, anchor) < 7), u, 99) ?? nearest(them, u, 2.5);
    if (t && dist(u, t) <= def.range) strike(s, u, t, built);
    else move(s, u, t ?? { x: anchor.x + u.ox, y: anchor.y + u.oy }, def.speed, t ? def.range * 0.9 : 0.2);
  }
  // attackers
  for (const u of them) {
    const def = UNITS[u.kind];
    const foe = nearest(us.filter((d) => d.kind !== 'archer' || def.ranged), u, def.ranged ? def.range : 1.6);
    if (foe) { if (dist(u, foe) <= def.range) { strike(s, u, foe, built); continue; } }
    if (def.beast) { beast(s, u, us); continue; }
    if (u.state === 'loot') { loot(s, u); continue; }
    if (!u.path?.length || s.t - (u.routed ?? 0) > 3) route(s, u);
    const next = u.path[0];
    if (!next) {
      if (u.state === 'retreat') { u.state = 'gone'; continue; }
      const tb = s.b.find((b) => b.id === u.target);
      if (tb && dist(u, center(tb)) < 1.6) u.state = 'loot'; else u.routed = -99;   // not there yet: find a new way
      continue;
    }
    // a wall or tower in the way: hack at it
    const blocker = built.get(next.y * s.map.w + next.x);
    if (blocker && (BUILDINGS[blocker.type].wall || blocker.type === 'watchtower') && dist(u, { x: next.x + 0.5, y: next.y + 0.5 }) < 1.3) {
      if (u.cd <= 0) {
        u.cd = def.cd;
        blocker.hp = (blocker.hp ?? BUILDINGS[blocker.type].hp) - def.dmg;
        emit({ k: 'hit', x: next.x + 0.5, y: next.y + 0.5, wall: true });
        if (blocker.hp <= 0) { s.b = s.b.filter((b) => b !== blocker); built.delete(next.y * s.map.w + next.x); note(s, `The raiders broke through the ${BUILDINGS[blocker.type].name.toLowerCase()}.`, 'bad'); for (const e of them) e.routed = -99; }
      }
      continue;
    }
    if (move(s, u, { x: next.x + 0.5 + u.ox * 0.6, y: next.y + 0.5 + u.oy * 0.6 }, def.speed, 0.25)) u.path.shift();
    if (u.state === 'advance' && u.target != null) { const tb = s.b.find((b) => b.id === u.target); if (tb && dist(u, center(tb)) < 1.4) u.state = 'loot'; }
  }
  // the dead and the departed
  for (const u of s.units.filter((x) => x.hp <= 0)) {
    emit({ k: 'death', x: u.x, y: u.y, side: UNITS[u.kind].side, kind: u.kind });
    if (UNITS[u.kind].side === 'us') { s.pop.n = Math.max(0, s.pop.n - 1); if (s.story) s.story.deaths++; C.raid && C.raid.lost++; C.losses = (C.losses ?? 0) + 1; }
    else { C.raid && C.raid.fell++; C.kills = (C.kills ?? 0) + 1; }
  }
  s.units = s.units.filter((u) => u.hp > 0);
  for (const u of s.units.filter((x) => x.state === 'gone')) { C.raid.fled++; for (const [r, n] of Object.entries(u.loot ?? {})) C.raid.loot[r] = (C.raid.loot[r] ?? 0) + n; }
  s.units = s.units.filter((u) => u.state !== 'gone');
  // morale: a broken band runs; wolves slink off at dawn
  const left = enemies(s);
  if (C.raid && !C.raid.wolves && left.length && left.length <= C.raid.size * 0.4) for (const u of left) if (u.state !== 'retreat') { u.state = 'retreat'; route(s, u); }
  if (s.t % H === 6) for (const u of left) if (UNITS[u.kind].beast) u.state = 'gone';
  if (C.raid && !enemies(s).length) endRaid(s, 'over');
}

function nearest(list, u, range) {
  let best = null, bd = range;
  for (const o of list) { const d = dist(o, u); if (d <= bd) { bd = d; best = o; } }
  return best;
}
// move toward a point; terrain slows. Returns true when within `near`
function move(s, u, to, speed, near) {
  const dx = to.x - u.x, dy = to.y - u.y, d = Math.hypot(dx, dy);
  if (d <= near) return true;
  const tile = s.map.t[idx(Math.max(0, Math.min(s.map.w - 1, Math.floor(u.x))), Math.max(0, Math.min(s.map.h - 1, Math.floor(u.y))))];
  const v = (speed * DT) / Math.sqrt(STEP[tile] ?? 1);
  const k = Math.min(1, v / d);
  u.x += dx * k; u.y += dy * k;
  return d - v <= near;
}
function strike(s, u, t, built) {
  const def = UNITS[u.kind];
  if (u.cd > 0) return;
  u.cd = def.cd;
  if (def.ranged) emit({ k: 'arrow', x0: u.x, y0: u.y, x1: t.x, y1: t.y });
  if (!chance(s.rng, def.ranged ? 0.7 : 0.8)) return;
  let dmg = def.dmg;
  if (u.kind === 'spearman') dmg *= (s.res.irontools >= 1 ? 1.5 : s.res.tools >= 1 ? 1.2 : 1) * perk(s, 'spear');
  const tt = s.map.t[idx(Math.max(0, Math.min(s.map.w - 1, Math.floor(t.x))), Math.max(0, Math.min(s.map.h - 1, Math.floor(t.y))))];
  if (def.ranged && tt === T.forest) dmg *= 0.6;
  t.hp -= dmg;
  emit({ k: 'hit', x: t.x, y: t.y, side: UNITS[t.kind].side });
}
function loot(s, u) {
  const def = UNITS[u.kind], raid = s.combat.raid;
  const tb = s.b.find((b) => b.id === u.target);
  if (!tb || dist(u, center(tb)) > 2) { u.state = 'advance'; u.routed = -99; return; }   // the store is gone or out of reach
  u.loot ??= {}; u.dwell = (u.dwell ?? 0) + DT;
  const carried = Object.values(u.loot).reduce((a, b) => a + b, 0);
  if (carried < def.loot && u.cd <= 0) {
    u.cd = 1;
    const r = LOOTABLE.filter((k) => s.res[k] >= 1).sort((a, b) => s.res[b] - s.res[a])[0];
    // they grab what they can carry, but never strip a store bare in one go
    if (r) { const q = Math.min(3, Math.floor(s.res[r] * 0.08), def.loot - carried); if (q > 0) { s.res[r] -= q; u.loot[r] = (u.loot[r] ?? 0) + q; } }
    // torches
    if (chance(s.rng, 0.05)) {
      const near = s.b.filter((b) => BUILDINGS[b.type].wooden && !b.fire && dist(center(b), u) < 2.5);
      if (near.length) { const b = near[Math.floor(rand(s.rng) * near.length)]; b.fire = 10; note(s, `🔥 Raiders set the ${BUILDINGS[b.type].name.toLowerCase()} on fire!`, 'bad'); }
    }
  }
  if (carried >= def.loot || u.dwell > 8) { u.state = 'retreat'; route(s, u); }
  if (!raid) u.state = 'retreat';
}
function beast(s, u, us) {
  const def = UNITS[u.kind];
  const prey = s.b.find((b) => b.id === u.prey);
  if (!prey) { u.hp = 0; return; }
  if (move(s, u, center(prey), def.speed, 1)) {
    if (u.cd <= 0) {
      u.cd = 3;
      if (s.combat.raid && s.combat.raid.lost < 2 && chance(s.rng, 0.08)) { s.pop.n = Math.max(0, s.pop.n - 1); if (s.story) s.story.deaths++; s.combat.raid.lost++; note(s, `🐺 The wolves killed someone near the ${BUILDINGS[prey.type].name.toLowerCase()}.`, 'bad'); }
    }
  }
}

function endRaid(s, how) {
  const C = s.combat, r = C.raid;
  s.units = [];
  if (r && how === 'over') {
    const took = Object.entries(r.loot).map(([k, n]) => `${n} ${k}`).join(', ');
    if (r.wolves) note(s, `🐺 The wolves are gone. ${r.fell ? `${r.fell} killed. ` : ''}${r.lost ? `${r.lost} of your people died.` : 'Nobody was hurt.'}`, r.lost ? 'bad' : 'good');
    else {
      const won = r.fell >= r.fled;
      note(s, `⚔️ The raid is over. ${r.fell} raider${r.fell === 1 ? '' : 's'} fell${r.fled ? `, ${r.fled} got away${took ? ` with ${took}` : ''}` : ''}. ${r.lost ? `You lost ${r.lost} ${r.lost === 1 ? 'person' : 'people'}.` : 'None of yours were lost.'}`, won && !r.lost ? 'good' : 'bad');
      s.pop.stability += won ? 6 : -6;
      s.pop.stability = Math.max(0, Math.min(100, s.pop.stability));
    }
    (C.history ??= []).push({ id: r.id, at: r.at, wolves: !!r.wolves, size: r.size, fell: r.fell, fled: r.fled, lost: r.lost });
    if (C.history.length > 40) C.history.shift();
  } else if (r && how === 'withdrew') note(s, 'The valley is at peace: no more raids.', 'good');
  C.raid = null;
  if (!r?.wolves) schedule(s);
  // walls and towers mend between fights
  for (const b of s.b) if (b.hp != null) delete b.hp;
}

// rally point: where spearmen form up. Must be open, reachable land.
export function setRally(s, x, y) {
  if (x == null) { s.combat.rally = null; return null; }
  if (!inLand(landFor(s.age), x, y)) return 'Rally inside your own land.';
  if (s.map.t[idx(x, y)] === T.water) return 'Not in the river.';
  s.combat.rally = { x: x + 0.5, y: y + 0.5 };
  return null;
}
