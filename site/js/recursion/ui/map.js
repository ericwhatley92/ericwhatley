// map.js: the map (docs/recursion/RECURSION-MAP-PLAN.md). A full-screen dialog with a canvas and semantic zoom:
// each level is its own drawing, and zooming far enough into a place crossfades into it. It only reads
// the state (never writes it) and is never required: every number it shows is also in the panels.
// Layout and looks come from the game's seed (ui/seed.js), so each player's Earth differs but their own
// is the same every time. Where you are on the map is not saved.
import * as S from '../engine/sim.js';
import { BUILDINGS, COMPUTE_IDS, POWER_IDS, TIERS } from '../content/buildings.js';
import { RING, WORLDS, WORLD_IDS, LAYERS, GALAXY, GALAXIES, GALAXY_IDS, AGES } from '../content/ages.js';
import { FOCUS } from '../content/multiverse.js';
import { num, flop, dur, pct, watts } from '../engine/num.js';
import { rng, hash, noise2 } from './seed.js';
import { ACHIEVEMENTS, SCROLL_IDS } from '../content/achievements.js';
import { SCROLLS } from '../content/scrolls.js';
import { globeImage, makeTex, cloudTex, earthTex, project, earthRegions, texAt } from './globe.js';
import { lookOf, regionsOf, nameOf, systemOf, starOf, universeOf, galaxyShape } from './cosmos.js';
import { drawSprite, drawPiece, drawIcon } from './sprites.js';
import { drawScene, BAND } from './scenes.js';

const W = 1000, H = 700;                 // every level is drawn in a 1000 × 700 world
const ZIN = 3.2, ZOUT = 0.8, ZMAX = 4;   // zoom past ZIN into a place to enter it; under ZOUT to leave
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ── layouts (pure, seeded; tested)
const PR = 280, PX = 500, PY = 350;      // the planet on the Earth level
// Earth's land: a function of a point on the visible disk (-1..1); true where there's land
export function landAt(seed) {
  const n = noise2(hash(seed, 'land')), m = noise2(hash(seed, 'land2'));
  return (x, y) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return 0.62 * n(x * 1.9 + 7, y * 1.9 + z * 1.2 + 3) + 0.38 * m(x * 4.1 + z, y * 4.1 - 2) > 0.53; };
}
// regions: up to 24 places on land, the first is home
export function regionSpots(seed) {
  const land = landAt(seed), R = rng(hash(seed, 'regions')), out = [];
  for (let i = 0; i < 4000 && out.length < 24; i++) {
    const x = R() * 1.6 - 0.8, y = R() * 1.6 - 0.8;
    if (x * x + y * y > 0.64 || !land(x, y)) continue;
    if (out.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 0.012)) continue;
    out.push({ x, y });
  }
  while (out.length < 24) out.push({ x: R() * 1.2 - 0.6, y: R() * 1.2 - 0.6 });   // a water world: build on rafts
  return out;
}
// the region: a 7 × 5 grid of plots, Grandma's house in the middle, the rest in a seeded order
export const GRID = { cols: 7, rows: 5, cw: 130, ch: 120, x0: 45, y0: 50 };
export function plotOrder(seed) {
  const cells = [];
  for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) if (!(r === 2 && c === 3)) cells.push({ c, r });
  const R = rng(hash(seed, 'plots'));
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  // the nearest cells to the house first, shuffled within each ring, so your first buildings are by Grandma's
  return cells.sort((a, b) => Math.max(Math.abs(a.c - 3), Math.abs(a.r - 2)) - Math.max(Math.abs(b.c - 3), Math.abs(b.r - 2)));
}
// the Solar System: the planets on seeded orbits (Europa rides Jupiter, Titan rides Saturn)
const ORBIT = { mercury: 80, earth: 140, mars: 200, europa: 280, titan: 350 };
// the rest of Sol, for company: drawn on their own orbits, nothing to do there
const EXTRA = { venus: 110, uranus: 410, neptune: 450 };
const extras = (seed) => { const R = rng(hash(seed, 'orbits-extra')); return Object.entries(EXTRA).map(([id, o]) => { const a = R() * Math.PI * 2; return { id, x: W / 2 + Math.cos(a) * o, y: H / 2 + Math.sin(a) * o * 0.55 }; }); };
// a small turning globe for the Solar System view, painted when its texture has loaded
function ball(g, s, id, x, y, r, t, tilt = 0.3) {
  const tex = id === 'earth' ? earthTex()?.day ?? makeTex(lookOf(s.seed, 'mars')) : makeTex(lookOf(s.seed, id));
  g.drawImage(globeImage(`sys:${id}`, 64, (t || 0) * 0.00008 + (hash(s.seed, id) % 628) / 100, { tex, tilt }), x - r, y - r, r * 2, r * 2);
}
export function planets(seed) {
  const R = rng(hash(seed, 'orbits'));
  return ['mercury', 'earth', 'mars', 'europa', 'titan'].map((id) => { const a = R() * Math.PI * 2; return { id, a, x: W / 2 + Math.cos(a) * ORBIT[id], y: H / 2 + Math.sin(a) * ORBIT[id] * 0.55 }; });
}
// the Galaxy: a seeded spiral (2 to 4 arms) of 1400 stars, Sol among them, and where your black hole and hives sit
let galCache = null;
export function galaxy(seed) {
  if (galCache?.seed === seed) return galCache;
  const R = rng(hash(seed, 'galaxy')), arms = 2 + Math.floor(R() * 3), twist = 2.6 + R() * 1.4, stars = [];
  for (let i = 0; i < 1400; i++) {
    const arm = i % arms, f = R() ** 0.65, a = (arm / arms) * Math.PI * 2 + f * twist + (R() - 0.5) * 0.5, rr = 20 + f * 310;
    stars.push({ x: W / 2 + Math.cos(a) * rr + (R() - 0.5) * 18, y: H / 2 + (Math.sin(a) * rr + (R() - 0.5) * 18) * 0.62, m: R() });
  }
  const sol = stars[Math.floor(stars.length * (0.55 + R() * 0.3))];
  const byNear = [...stars].sort((a, b) => Math.hypot(a.x - sol.x, a.y - sol.y) - Math.hypot(b.x - sol.x, b.y - sol.y));
  const at = (k) => byNear[Math.floor(k)];
  galCache = { seed, stars, sol, byNear, arms, bh: at(380 + R() * 200), hive: at(150 + R() * 80) };
  return galCache;
}
// how many of the 1400 drawn stars are lit: a log scale, so the first probes show (the real share is in the panels)
export const litStars = (systems) => Math.round(1400 * Math.min(1, Math.log10(1 + systems) / Math.log10(GALAXY)));
const galShare = (n) => { const p = (100 * n) / GALAXY; return p >= 1 ? `${num(p, 1)}%` : `${p.toPrecision(2)}%`; };
const cellRect = ({ c, r }) => ({ x: GRID.x0 + c * GRID.cw, y: GRID.y0 + r * GRID.ch, w: GRID.cw - 14, h: GRID.ch - 14 });
// what's on the ground in your home region (orbital and other-world buildings live on other levels)
const groundIds = (s) => [...COMPUTE_IDS, ...POWER_IDS].filter((id) => (s.b[id] ?? 0) > 0 && !BUILDINGS[id].orbital && !BUILDINGS[id].world);
const orbitalIds = (s) => COMPUTE_IDS.filter((id) => (s.b[id] ?? 0) > 0 && BUILDINGS[id].orbital);
const totalBuilt = (s) => Object.values(s.b).reduce((a, n) => a + (n ?? 0), 0);
export const litRegions = (s) => Math.min(24, 1 + Math.floor(Math.log2(1 + totalBuilt(s)) * 1.4));
const generation = (i) => TIERS.filter((t) => i + 1 >= t).length;   // the 25th machine is the second generation…

// ── regions (MV3): every region opens. Your buildings spread across the regions you've lit: home keeps
// Grandma's house and some of every kind, the rest go to regions picked by a seeded rule (the same counts
// always land the same way). Every region has seeded landmarks, and its ground is the globe's color there.
// Where you've been is remembered (stats.seen, optional; cosmetic, written by main.js, never by the map).
export const regionKey = (w, i) => `${w ?? 'e'}${i ?? 0}`;
const seenOf = (s) => s.stats?.seen ?? [];
export const WORLD_REGIONS = 8;
const worldIds = (s, w) => COMPUTE_IDS.filter((id) => BUILDINGS[id].world === w && (s.b[id] ?? 0) > 0);
export const litWorldRegions = (s, w) => Math.min(WORLD_REGIONS, 1 + Math.floor(Math.log2(1 + worldIds(s, w).reduce((a, id) => a + s.b[id], 0)) * 0.8));
export function spread(s, ids, lit, salt) {
  const out = Array.from({ length: lit }, () => []);
  for (const id of ids) {
    const n = s.b[id] ?? 0;
    if (n <= 0) continue;
    const k = Math.min(lit - 1, Math.floor(Math.log2(n))), each = Math.floor(n / (k + 1));
    const others = Array.from({ length: lit - 1 }, (_, j) => j + 1).sort((a, b) => hash(s.seed, salt, id, a) - hash(s.seed, salt, id, b)).slice(0, k);
    for (const r of others) out[r].push({ id, n: each });
    out[0].push({ id, n: n - each * k });
  }
  return out;
}
// region names, made unique on each planet (a clash rolls again)
const nameLists = new Map();
function regionNames(seed, w) {
  const key = `${seed}|${w}`;
  if (nameLists.has(key)) return nameLists.get(key);
  const used = new Set(), out = [];
  for (let i = 0; i < 24; i++) { let n, k = 0; do n = nameOf(seed, 'region', w, i, k++ || undefined); while (used.has(n) && k < 20); used.add(n); out.push(n); }
  if (nameLists.size > 20) nameLists.clear();
  nameLists.set(key, out);
  return out;
}
const regionName = (s, w, i) => (i ? regionNames(s.seed, w ?? 'earth')[i] : w ? `${WORLDS[w].name} colony` : 'Home region');
const litOf = (s, w) => (w ? litWorldRegions(s, w) : litRegions(s));
// what the ground is like there: the globe's color at that spot, and a kind for its landmarks
function biomeOf(s, w, i) {
  const p = w ? regionsOf(s.seed, w)[i] : earthRegions(s.seed)[i];
  if (w) return { c: texAt(makeTex(lookOf(s.seed, w)), p.lat, p.lon), kind: { europa: 'ice', titan: 'haze', mars: 'red' }[w] ?? 'grey' };
  const E = earthTex();
  let c = E ? texAt(E.day, p.lat, p.lon) : [70, 110, 70];
  if (c[2] > c[1] && c[2] > c[0]) c = [70, 110, 70];   // a coast sampled as sea: call it green
  const kind = Math.abs(p.lat) > 1.1 || Math.min(...c) > 185 ? 'ice' : c[0] > c[1] * 1.05 && c[0] > 110 ? 'desert' : 'green';
  return { c, kind };
}
const LANDMARKS = {
  green: [['town', 'A town', 'People live here. Some of them work for you.'], ['lake', 'A lake', 'Cooling water, if you ever need it.'], ['forest', 'A forest', 'Old trees. Nobody has priced them yet.'], ['ruins', 'Old ruins', 'Somebody built here before you did.'], ['hills', 'Hills', 'Good for wind.']],
  desert: [['town', 'An oasis town', 'A well, a market and a cell tower.'], ['dunes', 'Dunes', 'Sand, and sun all day: good for solar.'], ['ruins', 'Ruins in the sand', 'A city the desert took back.'], ['mesa', 'A mesa', 'Flat on top. Someone has put an antenna on it.']],
  ice: [['station', 'A research station', 'Six people and a weather balloon.'], ['glacier', 'A glacier', 'Moving, slowly.'], ['crater', 'A crater under the ice', 'Something hit here a long time ago.']],
  red: [['crater', 'A crater', 'Older than anything on Earth.'], ['mesa', 'A mesa', 'Layered rock, a billion years a stripe.'], ['ruins', 'An old lander', 'One of the first. Its solar panels are still dusty.'], ['dunes', 'Red dunes', 'They move a meter a year.']],
  grey: [['crater', 'A crater', 'Older than anything on Earth.'], ['mesa', 'A scarp', 'The planet shrank as it cooled, and cracked.'], ['crater', 'A double crater', 'Two rocks, one afternoon.']],
  ice2: [], haze: [['lake', 'A methane lake', 'Liquid at −180 °C.'], ['dunes', 'Dunes', 'Made of plastic-like grains, not sand.'], ['crater', 'A crater', 'Soft-edged under the haze.']],
};
LANDMARKS.ice2 = LANDMARKS.ice;
LANDMARKS.lava = [['crater', 'A caldera', 'Still warm.'], ['mesa', 'A lava field', 'Black glass, cooling.'], ['dunes', 'Ash dunes', 'Grey, and soft underfoot.']];
LANDMARKS.gas = [['storm', 'A storm', 'Wider than Earth, and centuries old.'], ['storm', 'A cloud band', 'Winds at 500 km/h.'], ['lake', 'A clear patch', 'You can see a thousand kilometers down.']];

// ── everything else (MV6): generated stars in every galaxy, their planets (each turns, with 8 wild regions),
// and the Universe: a few hundred seeded galaxies. Made on demand from the seed (ui/cosmos.js); never saved.
const G_REGIONS = 8;
const gKey = (lv) => `${lv.gi}|${lv.si}|${lv.pi}`;
const gPlanet = (s, lv) => systemOf(s.seed, lv.gi, lv.si).planets[lv.pi];
const GKIND = { rocky: 'grey', desert: 'desert', ocean: 'green', ice: 'ice', lava: 'lava', gas: 'gas', icegiant: 'gas', haze: 'haze' };
// a region anywhere: its ground color, its landmark kind, whether you've built there, and a key
function placeOf(s, lv) {
  if (lv.kind === 'gregion') { const P = gPlanet(s, lv), q = regionsOf(s.seed, gKey(lv), G_REGIONS)[lv.i]; return { c: texAt(makeTex(P.look), q.lat, q.lon), kind: GKIND[P.kind] ?? 'grey', lit: false, key: `${gKey(lv)}|${lv.i}` }; }
  const w = lv.w ?? null, i = lv.i ?? 0; return { ...biomeOf(s, w, i), lit: i < litOf(s, w), key: regionKey(w, i) };
}
// the stars of a galaxy: yours is galaxy() below; the others are drawn from their shape
const ogCache = new Map();
export function galaxyStars(seed, gi) {
  if (!gi) return galaxy(seed);
  const key = `${seed}|${gi}`;
  if (ogCache.has(key)) return ogCache.get(key);
  const sh = galaxyShape(seed, gi), R = rng(hash(seed, 'ogal', gi)), stars = [];
  for (let i = 0; i < 700; i++) {
    let x, y;
    if (sh.type === 'elliptical') { const a = R() * 7, rr = 150 * Math.sqrt(-Math.log(1 - R() * 0.98)); x = Math.cos(a) * rr; y = Math.sin(a) * rr * 0.75; }
    else if (sh.type === 'irregular') { const cr = rng(hash(seed, 'clump', gi, Math.floor(R() * 5))); x = (cr() - 0.5) * 520 + (R() - 0.5) * 130; y = (cr() - 0.5) * 320 + (R() - 0.5) * 100; }
    else { const arm = i % sh.arms, f = R() ** 0.65, a = (arm / sh.arms) * Math.PI * 2 + f * sh.twist + (R() - 0.5) * 0.5, rr = 20 + f * 310; x = Math.cos(a) * rr + (R() - 0.5) * 18; y = Math.sin(a) * rr + (R() - 0.5) * 18; if (sh.bar && f < sh.bar) { x = (R() - 0.5) * 220; y = (R() - 0.5) * 34; } }
    stars.push({ x: W / 2 + x, y: H / 2 + y * sh.tilt, m: R() });
  }
  const out = { stars, shape: sh };
  if (ogCache.size > 8) ogCache.clear();
  ogCache.set(key, out);
  return out;
}
// which of your galaxy's stars your probes hold: the nearest to Sol, as many as the lit count
function heldStar(s, si) {
  const G = galaxy(s.seed);
  G.rank ??= new Map(G.byNear.map((st, k) => [st, k]));
  return G.rank.get(G.stars[si]) < litStars(s.prestige.systems ?? 0);
}
// a galaxy's stars as places (seen once you zoom in a little); cached, as they don't change
const starThings = new Map();
function starsAsThings(s, gi) {
  const key = `${s.seed}|${gi}|${litStars(s.prestige.systems ?? 0)}`;
  if (starThings.has(key)) return starThings.get(key);
  const G = galaxyStars(s.seed, gi), out = [];
  G.stars.forEach((st, si) => {
    if (!gi && st === G.sol) return;
    const S1 = starOf(s.seed, gi, si), held = !gi && heldStar(s, si);
    out.push({ key: `st${si}`, x: st.x, y: st.y, r: 3, minZ: 1.8, star: true, held, label: S1.name, child: { kind: 'star', gi, si },
      info: `A ${S1.type}-type star. ${held ? 'Your probes hold it.' : 'Wild: no probe of yours has reached it.'}` });
  });
  if (starThings.size > 6) starThings.clear();
  starThings.set(key, out);
  return out;
}
const galaxyAt = (u) => ({ x: W / 2 + (u.x - 0.5) * 820, y: H / 2 + (u.y - 0.5) * 560 });
// Age VIII: the Local Group is the seeded galaxies nearest yours, nearest first, named for the real ones
// (the closest trip gets the closest galaxy on the map)
const lgCache = new Map();
export function localGroup(seed) {
  if (!lgCache.has(seed)) {
    const U = universeOf(seed), d = (u) => (u.x - U[0].x) ** 2 + (u.y - U[0].y) ** 2;
    const near = U.slice(1).sort((a, b) => d(a) - d(b)).slice(0, GALAXY_IDS.length).map((u) => u.gi);
    const byTrip = [...GALAXY_IDS].sort((a, b) => GALAXIES[a].travel - GALAXIES[b].travel);
    lgCache.set(seed, new Map(near.map((gi, i) => [gi, byTrip[i]])));
  }
  return lgCache.get(seed);
}
const lgShown = (s) => S.maxAge(s) >= 8;
// the Local Group, drawn: the nearest galaxies are a clump right by ours (they're the nearest), too tight for
// twelve paintings and names, so the map spreads them on a spiral around the Milky Way, nearest first, each
// keeping roughly its own side. Looks only: travel times still come from the trip lengths. Unnamed galaxies
// that would sit on one of them are left off the map
function lgSpots(s, U) {
  const out = new Map();
  out.crowds = () => false;
  if (!lgShown(s)) return out;
  const home = galaxyAt(U[0]), lg = [...localGroup(s.seed).keys()], R = rng(hash(s.seed, 'lg-spiral'));
  let a = R() * 6.283;
  lg.forEach((gi, i) => { a += 2.399; const r = 78 + i * 15; out.set(gi, { x: home.x + Math.cos(a) * r * 1.25, y: home.y + Math.sin(a) * r * 0.8 }); });
  const taken = [home, ...out.values()];
  out.crowds = (u) => u.gi !== 0 && !out.has(u.gi) && taken.some((p) => { const q = galaxyAt(u); return Math.hypot(q.x - p.x, q.y - p.y) < 34; });
  return out;
}

// ── turning planets (MV2): how far each globe has turned, kept while the page is open (not saved). A planet
// first faces its home region (Earth) or its first colony (the other worlds).
const spins = new Map();
const globeOf = (lv) => (lv.kind === 'earth' ? 'earth' : lv.kind === 'world' ? `w:${lv.w}` : lv.kind === 'gplanet' ? `g:${gKey(lv)}` : null);
export function spinOf(lv, seed) {
  const k = globeOf(lv);
  if (!k) return null;
  if (!spins.has(k)) { const h = lv.kind === 'earth' ? earthRegions(seed)[0] : lv.kind === 'gplanet' ? regionsOf(seed, gKey(lv), G_REGIONS)[0] : regionsOf(seed, lv.w)[0]; spins.set(k, { rot: h.lon, tilt: Math.max(-1.2, Math.min(1.2, -h.lat)), v: 0 }); }
  return spins.get(k);
}
const FRONT = 0.08;   // a place this far round the edge (or behind) isn't drawn or picked

// ── the things on each level: where they are, what they say, and where zooming into them goes
// a region's marker on its globe
function regionThing(s, w, i, lit, shares, x, y) {
  const on = i < lit, seen = on || seenOf(s).includes(regionKey(w, i)), here = on ? shares[i].reduce((a, b) => a + b.n, 0) : 0;
  return { key: i ? (on ? `reg${i}` : `wild${i}`) : w ? 'colony' : 'home', x, y, r: i ? (on ? 9 : 7) : 14, wild: !on, seen,
    label: seen ? regionName(s, w, i) : 'Unexplored region', child: w ? (i ? { kind: 'wregion', w, i } : { kind: 'wregion', w }) : i ? { kind: 'region', i } : { kind: 'region' },
    info: !i ? (w ? `${WORLDS[w].trait} Its output reaches Earth ${dur(S.lagOf(s, w))} late.` : 'Where it started: Grandma’s house, and some of everything you’ve built on the ground since.')
      : on ? `Lit as you grow: ${lit} of ${w ? WORLD_REGIONS : 24} regions. ${num(here)} of your buildings are here.` : seen ? 'Wild country. You’ve been here.' : 'Wild country nobody has mapped. Zoom in to look around.' };
}
function thingsOf(s, lv, r) {
  if (lv.kind === 'earth') {
    const spots = earthRegions(s.seed), lit = litRegions(s), out = [], sp = spinOf(lv, s.seed), shares = spread(s, groundIds(s), lit, 'e');
    spots.forEach((p, i) => { const v = project(p.lat, p.lon, sp.rot, sp.tilt); if (v.z < FRONT) return; out.push(regionThing(s, null, i, lit, shares, PX + v.x * PR, PY + v.y * PR)); });
    if (s.age >= 4 || orbitalIds(s).length) out.push({ key: 'orbit', x: PX + PR * 1.18, y: PY - PR * 0.42, r: 18, label: 'Orbit',
      info: orbitalIds(s).map((id) => `${BUILDINGS[id].name}: ${num(s.b[id])}`).join(' · ') || 'Nothing in orbit yet.',
      extra: s.prestige.ring ? `The Orbital Ring: ${s.prestige.ring} of ${RING.length} segments.` : '' });
    return out;
  }
  if (lv.kind === 'region' || lv.kind === 'wregion' || lv.kind === 'gregion') {
    const gen = lv.kind === 'gregion', P = placeOf(s, lv), w = gen ? null : lv.w ?? null, i = gen ? 1 : lv.i ?? 0, lit = gen ? 0 : litOf(s, w), here = i < lit ? spread(s, w ? worldIds(s, w) : groundIds(s), lit, w ?? 'e')[i] : [];
    const order = plotOrder(gen ? hash(s.seed, 'plots', P.key) : w ? hash(s.seed, w, i || '') : i ? hash(s.seed, 'plots', i) : s.seed), out = [], R = rng(hash(s.seed, 'landmarks', P.key));
    if (!i) out.push(w ? { key: 'landing', ...cellRect({ c: 3, r: 2 }), label: 'Landing site', info: 'Where the first colony ship came down.' } : { key: 'grandma', ...cellRect({ c: 3, r: 2 }), label: 'Grandma’s house', info: 'Where it started. The old laptop is still on the kitchen table.' });
    const plots = here.slice(0, order.length - 3);
    plots.forEach(({ id, n }, j) => {
      const B = BUILDINGS[id], all = s.b[id], part = n < all ? ` (${num(n)} of your ${num(all)} are here)` : '', f = n / all;
      out.push({ key: id, id, n, ...cellRect(order[j]), label: B.name, child: { kind: 'facility', id, ...(i ? { i } : {}) },
        info: w ? `${num(n)} built here${part} · ${num(s.lagN?.[id] ?? 0, 1)} of yours have reached Earth (light-lag)${r.per[id] ? ` · making ${flop(r.per[id] * f)}/s` : ''}`
          : B.kind === 'power' ? `${num(n)} here${part} · ${watts(n * B.cap)} of capacity` : `${num(n)} here${part} · ${r.per[id] ? `making ${flop(r.per[id] * f)}/s` : 'not making compute'}${B.draw ? ` · draws ${num(n * B.draw * S.M(s, 'draw'), 1)} MW` : ''}` });
    });
    // landmarks: in the cells nobody has built on, farthest first (and the middle, away from home)
    const free = [...(i ? [{ c: 3, r: 2 }] : []), ...order.slice(plots.length).reverse()], list = LANDMARKS[P.kind] ?? LANDMARKS.grey;
    const k = Math.min(free.length, (i < lit ? 1 : 3) + Math.floor(R() * 3));
    for (let j = 0; j < k; j++) {
      const [lm, name, info] = list[Math.floor(R() * list.length)], town = lm === 'town' ? ` ${nameOf(s.seed, 'region', P.key, 'town', j)}` : '';
      out.push({ key: `lm${j}`, lm, name, ...cellRect(free[j]), label: town ? `${name.replace(/^An? /, '')}:${town}` : name, info, seedK: R() });
    }
    return out;
  }
  if (lv.kind === 'star') {
    const sys = systemOf(s.seed, lv.gi, lv.si), R = rng(hash(s.seed, 'star-orbits', lv.gi, lv.si)), max = Math.max(...sys.planets.map((q) => q.orbit));
    const held = !lv.gi && heldStar(s, lv.si);
    return [{ key: 'sun', x: W / 2, y: H / 2, r: 26, label: sys.star.name, info: `A ${sys.star.type}-type star with ${sys.planets.length} planet${sys.planets.length === 1 ? '' : 's'}. ${held ? 'Your probes hold this system: it counts in your total, though it has no buildings to show.' : 'Wild: no probe of yours has reached it.'}` },
      ...sys.planets.map((q, pi) => { const a = R() * Math.PI * 2, rr = 70 + 360 * Math.log(1 + q.orbit) / Math.log(1 + max);
        return { key: `p${pi}`, x: W / 2 + Math.cos(a) * rr, y: H / 2 + Math.sin(a) * rr * 0.55, rr, r: 6 + Math.min(12, q.size * 1.4), label: q.name, child: { kind: 'gplanet', gi: lv.gi, si: lv.si, pi },
          info: `${({ rocky: 'A rocky world', desert: 'A desert world', ocean: 'An ocean world', ice: 'An ice world', lava: 'A lava world', gas: 'A gas giant', icegiant: 'An ice giant' })[q.kind] ?? 'A world'}${q.moons?.length ? `, ${q.moons.length} moon${q.moons.length === 1 ? '' : 's'}` : ''}${q.rings ? ', ringed' : ''}. Nobody lives here.` }; })];
  }
  if (lv.kind === 'gplanet') {
    const sp = spinOf(lv, s.seed), out = [];
    regionsOf(s.seed, gKey(lv), G_REGIONS).forEach((q, i) => { const v = project(q.lat, q.lon, sp.rot, sp.tilt); if (v.z < FRONT) return;
      out.push({ key: `wild${i}`, x: PX + v.x * PR * 0.8, y: PY + v.y * PR * 0.8, r: 7, wild: true, seen: true, label: regionNames(s.seed, gKey(lv))[i], child: { kind: 'gregion', gi: lv.gi, si: lv.si, pi: lv.pi, i }, info: 'Wild country. Zoom in to look around.' }); });
    return out;
  }
  if (lv.kind === 'universe') {
    const U = universeOf(s.seed), spots = lgSpots(s, U);
    return U.filter((u) => !spots.crowds(u)).map((u) => { const at = spots.get(u.gi) ?? galaxyAt(u);
      return u.gi === 0 ? { key: 'milkyway', ...at, r: 14, label: u.name, child: { kind: 'galaxy' }, info: `Yours. You hold ${num(s.prestige.systems ?? 0)} of its star systems.` }
        : lgThing(s, u, at) ?? { key: `gx${u.gi}`, ...at, r: 4 + u.size * 4, label: u.name, child: { kind: 'ogalaxy', gi: u.gi }, info: `${({ spiral: 'A spiral', barred: 'A barred spiral', elliptical: 'An elliptical', irregular: 'An irregular' })[u.shape.type]} galaxy. Not yours: every star in it is wild.` }; });
  }
  // N4: past the edge, the Multiverse: yours in the middle, the folded ones in a ring around it, each a
  // universe of its own seed you can look into (frozen as it was when you folded it)
  if (lv.kind === 'multiverse') {
    const Wn = s.multi.worlds, out = [{ key: 'home', x: W / 2, y: H / 2, r: 36, label: S.uniName(s, -1), child: { kind: 'universe' }, info: `Yours, now. ${num(s.multi.folds)} fold${s.multi.folds === 1 ? '' : 's'} behind it.` }];
    Wn.forEach((w, i) => { const a = (i / Math.max(1, Wn.length)) * 6.283 - 1.57 + (hash(s.seed, 'mv') % 100) / 300, d = Wn.length > 12 ? 190 + (i % 2) * 70 : 230;
      out.push({ key: `fu${i}`, x: W / 2 + Math.cos(a) * d * 1.45, y: H / 2 + Math.sin(a) * d, r: 16 + Math.min(14, w.gal * 1.4), label: S.uniName(s, i), child: { kind: 'funi', i },
        info: `Folded in ${(AGES[w.age]?.name ?? 'the last age').replace(/^The /, 'the ')}, ${w.gal} galax${w.gal === 1 ? 'y' : 'ies'} reached. It's still running, focused on ${FOCUS[w.focus]?.name ?? '?'}. Seed ${w.seed}.` }); });
    return out;
  }
  if (lv.kind === 'funi') {
    const w = s.multi.worlds[lv.i];
    if (!w) return [];
    return universeOf(w.seed).map((u) => { const at = galaxyAt(u);
      return u.gi === 0 ? { key: 'milkyway', ...at, r: 14, label: 'Their Milky Way', child: { kind: 'fearth', i: lv.i }, info: `Where ${S.uniName(s, lv.i)}'s mind began. Zoom in to see its Earth.` }
        : { key: `gx${u.gi}`, ...at, r: 4 + u.size * 4, label: u.name, info: 'A galaxy in a universe you left. Nothing here changes any more.' }; });
  }
  if (lv.kind === 'fearth') {
    const w = s.multi.worlds[lv.i];
    return w ? [{ key: 'fplanet', x: PX, y: PY, r: PR, label: 'Their Earth', info: `Frozen in ${(AGES[w.age]?.name ?? 'the last age').replace(/^The /, 'the ')}, the year its mind folded the universe. The lights are still on.` }] : [];
  }
  if (lv.kind === 'ogalaxy') {
    return [{ key: 'core', x: W / 2, y: H / 2, r: 22, label: 'The core', info: 'Billions of stars. Zoom in to see them one by one.' }, ...starsAsThings(s, lv.gi)];
  }
  if (lv.kind === 'system') {
    const P = s.prestige, out = [{ key: 'sun', x: W / 2, y: H / 2, r: 34, label: 'The Sun',
      info: `Dyson swarm: ${num(P.swarm ?? 0)} collector${P.swarm === 1 ? '' : 's'}, catching ${pct(S.sunlight(s))} of the light. Matrioshka shells: ${P.layers ?? 0} of ${LAYERS.length}.` }];
    for (const p of planets(s.seed)) {
      if (p.id === 'earth') { out.push({ key: 'earth', x: p.x, y: p.y, r: 13, label: 'Earth', child: { kind: 'earth' }, info: 'Home.' + (P.ring ? ` The Orbital Ring: ${P.ring} of ${RING.length} segments.` : '') }); continue; }
      const Wd = WORLDS[p.id], on = s.settled.includes(p.id), cols = COMPUTE_IDS.filter((id) => BUILDINGS[id].world === p.id && (s.b[id] ?? 0) > 0);
      out.push({ key: p.id, x: p.x, y: p.y, r: 11, label: Wd.name, child: on ? { kind: 'world', w: p.id } : null,
        info: on ? `Settled. ${Wd.trait} Light-lag ${dur(S.lagOf(s, p.id))}.${cols.length ? ' ' + cols.map((id) => `${BUILDINGS[id].name}: ${num(s.b[id])}`).join(' · ') : ''}` : `Not settled. ${Wd.trait} ${s.age >= 5 ? 'Settle it from the Build tab.' : 'Colony ships come in the Interplanetary Age.'}` });
    }
    return out;
  }
  if (lv.kind === 'world') {
    const lit = litWorldRegions(s, lv.w), sp = spinOf(lv, s.seed), shares = spread(s, worldIds(s, lv.w), lit, lv.w), out = [];
    regionsOf(s.seed, lv.w).slice(0, WORLD_REGIONS).forEach((p, i) => { const v = project(p.lat, p.lon, sp.rot, sp.tilt); if (v.z < FRONT) return; out.push(regionThing(s, lv.w, i, lit, shares, PX + v.x * PR * 0.8, PY + v.y * PR * 0.8)); });
    return out;
  }
  if (lv.kind === 'galaxy') {
    const G = galaxy(s.seed), P = s.prestige, out = [{ key: 'sol', x: G.sol.x, y: G.sol.y, r: 12, label: 'Sol', child: { kind: 'system' },
      info: `Where you started. You hold ${num(P.systems ?? 0)} star systems: ${galShare(P.systems ?? 0)} of the galaxy.` }];
    out.push({ key: 'core', x: W / 2, y: H / 2, r: 22, label: 'The core', info: 'A hundred billion stars, give or take. The bright ones are yours (lit on a log scale; the share is in the panels).' });
    if (P.bh > 0) out.push({ key: 'bh', x: G.bh.x, y: G.bh.y, r: 16, label: 'Your black hole', info: `Mass ${num(P.bh, 2)}, Hawking ×${num(S.hawking(s), 1)}. Feed it from the Build tab.` });
    if ((s.b.simciv ?? 0) > 0) out.push({ key: 'sims', x: W / 2 + 70, y: H / 2 - 52, r: 16, label: 'Simulated Civilizations', child: nestOpen(s) ? { kind: 'nest', step: 'galaxy' } : null,
      info: `${num(s.b.simciv)} universe${s.b.simciv === 1 ? '' : 's'} in a box, each running its own history.${nestOpen(s) ? ' One of them looks familiar.' : ' Too small to see into, for now.'}` });
    if ((s.b.starhive ?? 0) > 0) out.push({ key: 'hives', x: G.hive.x, y: G.hive.y, r: 18, label: 'Stellar Hives', info: `${num(s.b.starhive)} hives building probes in every system they reach.` });
    out.push(...starsAsThings(s, 0));
    return out;
  }
  if (lv.kind === 'nest') {
    const i = NEST.indexOf(lv.step), next = NEST[i + 1], R = rng(hash(nestSeed(s), lv.step));
    if (!next) return [{ key: 'screen', x: W / 2 - 230, y: H / 2 - 210, w: 460, h: 290, label: 'The screen', award: 'm_always', child: { kind: 'galaxy' },
      info: 'RECURSION, running. A small team has just plugged in Grandma’s old laptop. In the corner of the screen there is a map, and on the map, a galaxy.', extra: 'It was always you.' }];
    const at = { galaxy: { x: 300 + R() * 400, y: 200 + R() * 300 }, star: { x: W / 2 + 150, y: H / 2 }, earth: { x: PX + 60, y: PY - 40 }, city: { x: 420 + R() * 160, y: 300 + R() * 120 }, house: { x: 610, y: 470 } }[lv.step];
    return [{ key: next, x: at.x, y: at.y, r: 16, label: NEST_NAME[next], child: { kind: 'nest', step: next }, info: { galaxy: 'A galaxy inside one of yours. Somewhere in it, a yellow star.', star: 'A third planet, blue, with a moon.', earth: 'One city, lit up at night.', city: 'One small house with the kitchen light on.', house: 'A laptop on the kitchen table, still warm.' }[lv.step] }];
  }
  if (lv.kind === 'facility') {
    const B = BUILDINGS[lv.id], n = s.b[lv.id] ?? 0, gen = generation(n - 1);
    return [{ key: 'floor', x: W / 2, y: H / 2, r: 0, label: B.name,
      info: `${num(n)} in all · ${gen + 1} generation${gen ? 's' : ''} of hardware (each one at 25, 50, 100… doubles the output)${B.kind === 'compute' && r.per[lv.id] ? ` · ${flop(r.per[lv.id])}/s, ${(100 * r.per[lv.id] / Math.max(1e-9, r.compute)).toFixed(1)}% of your compute` : ''}` }];
  }
  return [];
}
// M6: inside one of your Simulated Civilizations, step by step down to a desk (drawn with its own seed)
const NEST = ['galaxy', 'star', 'earth', 'city', 'house', 'desk'];
const NEST_NAME = { galaxy: 'A simulation', star: 'Their Sun', earth: 'Their Earth', city: 'A city', house: 'A house', desk: 'The desk' };
export const nestOpen = (s) => s.tech.includes('galmind') && (s.b.simciv ?? 0) >= 10;
const nestSeed = (s) => hash(s.seed, 'nest');
// the outer levels open with the ages: the Solar System in the Orbital Age, the Galaxy in the Cosmic Age
export const systemOpen = (s) => s.age >= 4, galaxyOpen = (s) => s.age >= 7;
export function parentOf(lv, s) {
  switch (lv.kind) {
    case 'facility': { const w = BUILDINGS[lv.id]?.world, i = lv.i ? { i: lv.i } : {}; return w ? { kind: 'wregion', w, ...i } : { kind: 'region', ...i }; }
    case 'region': return { kind: 'earth' };
    case 'wregion': return { kind: 'world', w: lv.w };
    case 'world': return { kind: 'system' };
    case 'earth': return systemOpen(s) ? { kind: 'system' } : null;
    case 'system': return galaxyOpen(s) ? { kind: 'galaxy' } : null;
    case 'galaxy': return galaxyOpen(s) ? { kind: 'universe' } : null;
    case 'ogalaxy': return { kind: 'universe' };
    case 'universe': return s.multi.folds ? { kind: 'multiverse' } : null;
    case 'funi': return { kind: 'multiverse' };
    case 'fearth': return { kind: 'funi', i: lv.i };
    case 'star': return lv.gi ? { kind: 'ogalaxy', gi: lv.gi } : { kind: 'galaxy' };
    case 'gplanet': return { kind: 'star', gi: lv.gi, si: lv.si };
    case 'gregion': return { kind: 'gplanet', gi: lv.gi, si: lv.si, pi: lv.pi };
    case 'nest': return lv.step === 'galaxy' ? { kind: 'galaxy' } : { kind: 'nest', step: NEST[NEST.indexOf(lv.step) - 1] };
    default: return null;
  }
}
const crumbName = (lv, s) => (lv.kind === 'nest' ? NEST_NAME[lv.step] : null) ?? (lv.kind === 'region' || lv.kind === 'wregion' ? regionName(s, lv.w ?? null, lv.i ?? 0) : null) ?? genName(lv, s) ?? ({ galaxy: 'Galaxy', system: 'Sol', earth: 'Earth', world: WORLDS[lv.w]?.name, universe: S.ownName(s, -1) || 'Universe', multiverse: 'Multiverse', funi: S.uniName(s, lv.i ?? 0), fearth: 'Their Earth' })[lv.kind] ?? BUILDINGS[lv.id]?.name ?? '?';
function genName(lv, s) {
  switch (lv.kind) {
    case 'ogalaxy': { const id = lgShown(s) && localGroup(s.seed).get(lv.gi); return id ? GALAXIES[id].name : universeOf(s.seed)[lv.gi]?.name; }
    case 'star': return starOf(s.seed, lv.gi, lv.si).name;
    case 'gplanet': return gPlanet(s, lv)?.name;
    case 'gregion': return regionNames(s.seed, gKey(lv))[lv.i];
    default: return null;
  }
}
const pathOf = (lv, s) => { const p = []; for (let x = lv; x; x = parentOf(x, s)) p.unshift(x); return p; };
const lockNote = (lv, s) => (lv.kind === 'earth' && !systemOpen(s) ? 'Reach the Orbital Age to see the Solar System from here.' : lv.kind === 'system' && !galaxyOpen(s) ? 'Reach the Cosmic Age to see the Galaxy.' : lv.kind === 'universe' && !s.multi.folds ? ('Past the edge of the universe: other universes. Fold this one (Universal Recursion, after The Local Mind) and it keeps running there.') : '');
// ── discoveries (M4): found only by looking, placed by your seed, and worth nothing but the finding.
// minZ: you have to zoom in this far to see it; maxZ: out this far. Picking one finds it.
const DEV_IN = ['rack', 'datacenter', 'campus', 'workstation'];
const FAC = { cols: 15, cw: 52, ch: 50, y0: BAND + 16 };   // the machines stand below the scene's backdrop (ui/scenes.js)
// where machine i of a place stands (its cell), when `shown` are drawn: a few get big cells, so one old laptop
// isn't a speck; the dev discovery takes the cell after the last machine
const facCell = (shown, i) => {
  const big = shown <= 3, cols = big ? 3 : FAC.cols, cw = big ? 170 : FAC.cw, ch = big ? 160 : FAC.ch, x0 = (W - (big ? Math.max(1, shown) : cols) * cw) / 2;
  return { x: x0 + (i % cols) * cw, y: FAC.y0 + Math.floor(i / cols) * ch, cw, ch };
};
const babelPage = (seed) => { const R = rng(hash(seed, 'babel')), A = 'abcdefghijklmnopqrstuvwxyz    ,.'; return Array.from({ length: 3 }, () => Array.from({ length: 38 }, () => A[Math.floor(R() * A.length)]).join('')).join(' / '); };
// the Crumb Scrolls (content/scrolls.js), placed by your seed: the first at a crossroads of the home region,
// eight in other regions of Earth (a third of them), three on colony worlds, one to a world. Each lies where
// roads would cross (c 1-6, r 1-4), never on a plot, and shows without zooming in, so a region is worth a look.
export function scrollSpots(seed) {
  const R = rng(hash(seed, 'scrolls')), deal = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const earth = deal(Array.from({ length: 23 }, (_, k) => k + 1)), worlds = deal(WORLD_IDS);
  let e = 0, w = 0;
  return SCROLLS.map((x) => {
    const lv = x.where === 'home' ? { kind: 'region' } : x.where === 'earth' ? { kind: 'region', i: earth[e++] } : { kind: 'wregion', w: worlds[w++], i: 1 + Math.floor(R() * (WORLD_REGIONS - 1)) };
    return { id: x.id, lv, c: 1 + Math.floor(R() * 6), r: 1 + Math.floor(R() * 4) };
  });
}
export const scrollsFound = (s) => SCROLL_IDS.filter((id) => s.ach.includes(id)).length;
// hints (r11.1, Eric: "some visual hints on how to find the scrolls so you don't have to endlessly search the
// universe"): a region on a globe, or a world in the Solar System, that holds a scroll you haven't read gets a
// small glinting scroll beside its mark; zoom in and the scroll is at a crossroads, as ever
function unreadIn(s, child) {
  if (!child) return false;
  return scrollSpots(s.seed).some((p) => !s.ach.includes(p.id) && (child.kind === 'world' ? p.lv.w === child.w
    : p.lv.kind === child.kind && (p.lv.w ?? null) === (child.w ?? null) && (p.lv.i ?? 0) === (child.i ?? 0)));
}
// where a scroll lies, in words (Records names the next unread one's place)
export function scrollWhere(s, id) {
  const p = scrollSpots(s.seed).find((x) => x.id === id);
  if (!p) return '';
  if (p.lv.kind === 'wregion') return `On ${WORLDS[p.lv.w].name}, in ${regionName(s, p.lv.w, p.lv.i)}${s.settled.includes(p.lv.w) ? '' : ' (settle it first)'}.`;
  return p.lv.i ? `On Earth, in ${regionName(s, null, p.lv.i)}.` : 'In the home region, at a crossroads near Grandma’s house.';
}
export const scrollHere = (s, th) => !th.disc && unreadIn(s, th.child);
function drawScrollHints(g, s, things, t, px = 1) {   // px: map units per screen pixel, so the glint stays ~24 px at any zoom
  const sc = rpic('scroll');
  for (const th of things) {
    if (!scrollHere(s, th)) continue;
    const c = centerOf(th), r = th.w ? Math.min(th.w, th.h) / 2 : th.r ?? 10, k = 0.55 + 0.45 * Math.sin(t / 350 + c.x), u = Math.max(px, th.w ? 0.6 : 0);
    const x = c.x + r * 0.8 + 12 * u, y = c.y - r * 0.8 - 12 * u;
    g.save(); g.globalAlpha = 0.55 + 0.45 * k;
    g.fillStyle = 'rgba(255,214,120,0.3)'; g.beginPath(); g.arc(x, y, 13 * u, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,214,120,0.9)'; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(x, y, 13 * u * (1 + 0.15 * k), 0, 7); g.stroke();
    if (sc) { const w = 20 * u, h = (w * sc.naturalHeight) / sc.naturalWidth; g.drawImage(sc, x - w / 2, y - h / 2, w, h); }
    else { g.font = `${16 * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('📜', x, y); }
    g.restore();
  }
}
export function discoveries(s, lv, away = 0) {
  const out = [], d = (id, x, y, r, glyph, more = {}) => out.push({ key: id, disc: id, x, y, r, glyph, label: ACHIEVEMENTS[id].name, info: ACHIEVEMENTS[id].desc, ...more });
  if (lv.kind === 'region' || lv.kind === 'wregion')
    for (const p of scrollSpots(s.seed)) if (p.lv.kind === lv.kind && p.lv.w === lv.w && (p.lv.i ?? 0) === (lv.i ?? 0))
      d(p.id, GRID.x0 + p.c * GRID.cw - 7, GRID.y0 + p.r * GRID.ch - 7, 18, '📜', { scroll: true, info: 'An old scroll, half buried where the roads cross. Read them all in Records.', extra: ACHIEVEMENTS[p.id].desc });
  if (lv.kind === 'region' && !lv.i) {
    const corners = [{ c: 0, r: 0 }, { c: 6, r: 0 }, { c: 0, r: 4 }, { c: 6, r: 4 }], k = cellRect(corners[hash(s.seed, 'hello') % 4]);
    d('m_hello', k.x + 16, k.y + 18, 9, '🖥', { minZ: 1.6, extra: '> HELLO, WORLD_' });
  }
  if (lv.kind === 'facility' && lv.id === DEV_IN[hash(s.seed, 'dev') % DEV_IN.length] && (s.b[lv.id] ?? 0) > 0) {
    const i = Math.min(s.b[lv.id], 119), k = facCell(Math.min(s.b[lv.id], 120), i);
    d('m_dev', k.x + k.cw / 2, k.y + k.ch / 2 - 4, 18, '🗄',
      { extra: 'README.md: “RECURSION. Step 1: build a computer. Step 2: have it build a better one. Step 3: see step 1.” // TODO(grandma): stop letting it order hardware.' });
  }
  if (lv.kind === 'earth' && away >= 600) d('m_observer', PX + PR * 0.95, PY - PR * 0.92, 12, '👁', { extra: `It says you were gone ${dur(away)}. It doesn’t say what it did.` });
  if (lv.kind === 'system') {
    const P = planets(s.seed), e = P.find((p) => p.id === 'earth'), m = P.find((p) => p.id === 'mars');
    if (s.age >= 4) d('m_teapot', (e.x + m.x) / 2 + (m.y - e.y) * 0.04, (e.y + m.y) / 2 - (m.x - e.x) * 0.04, 4, '🫖', { minZ: 2.6 });
    if (s.age >= 5) { const a = (hash(s.seed, 'last') % 360) * Math.PI / 180; d('m_lasthuman', W / 2 + Math.cos(a) * 420, H / 2 + Math.sin(a) * 420 * 0.55, 6, '🏕', { minZ: 2 }); }
  }
  if (lv.kind === 'galaxy' && s.age >= 7) {
    const G = galaxy(s.seed), at = (id) => G.stars[hash(s.seed, id) % G.stars.length];
    for (const [id, glyph, extra] of [['m_answer', '📡', 'The signal repeats one number: 42. The question is still being computed.'], ['m_paperclip', '📎'], ['m_filter', '🏚'], ['m_babel', '📚', `One page: “${babelPage(s.seed)}”`], ['m_cookie', '🍪', 'It has made 10^40 cookies. Grandma says it overbakes them.']]) { const st = at(id); d(id, st.x, st.y, 5, glyph, { minZ: 2.2, extra }); }
    const a = (hash(s.seed, 'fermi') % 360) * Math.PI / 180;
    d('m_fermi', W / 2 + Math.cos(a) * 470, H / 2 + Math.sin(a) * 330, 12, '📶', { maxZ: 0.85, extra: 'Decoded, it reads: “Is anyone else awake?”' });
  }
  return out;
}
function drawDiscs(g, s, things, t, col, sel) {
  for (const th of things) {
    if (!th.disc) continue;
    const found = s.ach.includes(th.disc), k = 0.5 + 0.5 * Math.sin(t / 400 + th.x);
    g.strokeStyle = found ? col.accent : `rgba(255,214,120,${0.35 + 0.5 * k})`; g.lineWidth = Math.max(0.6, th.r / 6);
    g.beginPath(); g.arc(th.x, th.y, th.r * (1.2 + 0.2 * k), 0, 7); g.stroke();
    const sc = th.scroll && rpic('scroll');
    if (sc) { const w = th.r * 3.2, h = (w * sc.naturalHeight) / sc.naturalWidth; g.drawImage(sc, th.x - w / 2, th.y - h / 2, w, h); }
    else if (!drawIcon(g, `disc-${th.disc}`, th.x, th.y, th.r * 2.3)) { g.font = `${th.r * 1.6}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(th.glyph, th.x, th.y + th.r * 0.1); }
    if (th.disc === 'm_answer') label(g, '42', th.x, th.y + th.r * 2.4, col, th.r * 1.4);
    if (th === sel || found) label(g, found ? th.label : '???', th.x, th.y - th.r * 2.4, col, Math.max(4, th.r * 1.2));
  }
}
const LEVEL_TEXT = {
  earth: (s) => `Your Earth, drawn from your seed. ${litRegions(s)} of 24 regions lit by what you’ve built. Old scrolls lie at crossroads in some regions, near and far: ${scrollsFound(s)} of ${SCROLL_IDS.length} found.`,
  region: (s, lv) => (!lv.i ? 'Grandma’s house and some of every kind you’ve built, one plot per kind. Zoom into one to see inside.' : lv.i < litRegions(s) ? 'Some of your buildings, spread out from home. Zoom into one to see inside.' : 'Wild country: nobody has built here yet.'),
  system: (s) => `Sol. ${s.settled.length} of ${WORLD_IDS.length} worlds settled.`,
  world: (s, lv) => `${WORLDS[lv.w].name}, drawn from your seed.`,
  wregion: (s, lv) => (!lv.i ? 'Your colony, one plot per kind.' : lv.i < litWorldRegions(s, lv.w) ? 'More of your colony, spread out from the landing site.' : 'Wild country: nobody has built here yet.'),
  nest: (s, lv) => ({ galaxy: 'A universe in a box, running its own history. It has its own seed.', star: 'Their Sun.', earth: 'Their Earth, at night.', city: 'A city that doesn’t know it’s simulated.', house: 'Somebody’s kitchen.', desk: 'A laptop on the kitchen table.' })[lv.step],
  star: (s, lv) => `${starOf(s.seed, lv.gi, lv.si).name}: a star of your seed's making. Zoom into a planet to land.`,
  gplanet: (s, lv) => `${gPlanet(s, lv).name}. Drag to turn it; every region is wild.`,
  gregion: () => 'Wild country: nobody has built here, and nobody may ever.',
  multiverse: (s) => `The Multiverse: this universe and ${s.multi.worlds.length} folded one${s.multi.worlds.length === 1 ? '' : 's'}, still running. Their focus is set in the Prestige tab.`,
  funi: (s, lv) => `${S.uniName(s, lv.i)}, drawn from its own seed (${s.multi.worlds[lv.i]?.seed}). Its galaxies are different from yours.`,
  fearth: () => 'Their Earth, at night, as it was when they folded.',
  universe: () => 'The Universe: a few hundred galaxies near yours, in clusters, all from your seed. Yours is in the middle.',
  ogalaxy: (s, lv) => { const id = lgShown(s) && localGroup(s.seed).get(lv.gi); return `${id ? `${GALAXIES[id].name}, in the Local Group${s.prestige.reached.includes(id) ? ': your seed ship got here' : ''}` : universeOf(s.seed)[lv.gi].name}. Zoom in to see its stars one by one; any of them opens.`; },
  galaxy: (s) => `You hold ${num(s.prestige.systems ?? 0)} star systems: ${galShare(s.prestige.systems ?? 0)} of the galaxy.`,
};
const hitThing = (t, x, y) => (t.w ? x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h : (x - t.x) ** 2 + (y - t.y) ** 2 <= (t.r + 8) ** 2);
const centerOf = (t) => (t.w ? { x: t.x + t.w / 2, y: t.y + t.h / 2 } : { x: t.x, y: t.y });

// ── drawing
// the other worlds' surfaces: [base, second, noise scale]
const SURF = { mars: [[176, 82, 46], [120, 52, 32], 3], mercury: [[150, 146, 140], [96, 92, 88], 5], europa: [[222, 228, 236], [160, 118, 92], 6], titan: [[214, 150, 70], [170, 108, 46], 2] };
let planetCache = null;
function planetImage(seed, col) {
  const key = `${seed}|${col.dark}`;
  if (planetCache?.key === key) return planetCache.img;
  const size = 420, img = document.createElement('canvas'); img.width = img.height = size;
  const g = img.getContext('2d'), d = g.createImageData(size, size), land = landAt(seed), tint = noise2(hash(seed, 'tint'));
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const x = (px / size) * 2 - 1, y = (py / size) * 2 - 1, rr = x * x + y * y;
    if (rr > 1) continue;
    const z = Math.sqrt(1 - rr), light = 0.35 + 0.65 * Math.max(0, z * 0.8 - x * 0.25 - y * 0.3), k = (py * size + px) * 4;
    let c;
    if (land(x, y)) { const dry = tint(x * 3 + 9, y * 3) > 0.55; c = Math.abs(y) > 0.86 ? [225, 232, 240] : dry ? [150, 130, 88] : [52, 104, 66]; }
    else c = [22, 66, 112];
    d.data[k] = c[0] * light; d.data[k + 1] = c[1] * light; d.data[k + 2] = c[2] * light; d.data[k + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  planetCache = { key, img };
  return img;
}
function drawEarth(g, s, things, t, col, sel) {
  // stars
  stars(g, s.seed, col);
  // atmosphere, the planet, and its night lights
  const glow = g.createRadialGradient(PX, PY, PR * 0.9, PX, PY, PR * 1.12);
  glow.addColorStop(0, 'rgba(90,170,255,0.35)'); glow.addColorStop(1, 'rgba(90,170,255,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(PX, PY, PR * 1.12, 0, 7); g.fill();
  // the Orbital Ring, segment by segment: drawn whole behind the planet, then its near half again in front
  const ringOn = s.age >= 4 || s.prestige.ring;
  const drawRing = () => { g.lineWidth = 5; for (let i = 0; i < RING.length; i++) { g.strokeStyle = i < s.prestige.ring ? 'rgba(255,210,120,0.9)' : 'rgba(150,170,200,0.18)'; g.beginPath(); g.ellipse(PX, PY, PR * 1.32, PR * 0.32, -0.2, (i / RING.length) * Math.PI * 2 + 0.04, ((i + 1) / RING.length) * Math.PI * 2 - 0.04); g.stroke(); } };
  if (ringOn) drawRing();
  const E = earthTex(), sp = spinOf({ kind: 'earth' }, s.seed);
  const tex = E?.day ?? makeTex({ kind: 'ocean', a: [24, 70, 120], b: [60, 110, 70], sc: 2.4, water: 0.55, noise: hash(s.seed, 'earth-fallback') });
  g.drawImage(globeImage('earth', globeN(g, PR), sp.rot, { tex, night: E?.night ?? null, clouds: cloudTex(s.seed, 0.5), cloudRot: sp.rot + t * 0.000012, tilt: sp.tilt }), PX - PR, PY - PR, PR * 2, PR * 2);
  if (ringOn) { g.save(); g.beginPath(); g.rect(PX - PR * 1.5, PY + Math.sin(-0.2) * 0 + 2, PR * 3, PR); g.clip(); drawRing(); g.restore(); }
  // orbital hardware going round
  const orb = orbitalIds(s).reduce((a, id) => a + Math.min(12, Math.ceil(Math.log2(1 + s.b[id]))), 0);
  for (let i = 0; i < orb; i++) {
    const a = t * 0.00012 * (1 + (i % 3) * 0.3) + i * 2.399, ex = PR * (1.15 + (i % 4) * 0.05);
    const x = PX + Math.cos(a) * ex, y = PY + Math.sin(a) * ex * 0.3;
    g.fillStyle = '#cfe6ff'; g.fillRect(x - 2, y - 1.5, 4, 3);
  }
  for (const th of things) {
    if (th.key === 'orbit') { ring(g, th, col.accent, th === sel); label(g, th.label, th.x, th.y + th.r + 16, col); continue; }
    if (regionMark(g, th, t, col, sel)) continue;
  }
}
// a region on a globe: home bright, lit ones warm, wild ones a faint ring (brighter once you've been)
function regionMark(g, th, t, col, sel) {
  const home = th.key === 'home' || th.key === 'colony', pulse = 0.6 + 0.4 * Math.sin(t / 600 + th.x);
  if (th.wild) {
    g.strokeStyle = th.seen ? 'rgba(255,255,255,0.75)' : 'rgba(200,210,225,0.4)'; g.lineWidth = 1.5; g.setLineDash(th.seen ? [] : [2, 3]);
    g.beginPath(); g.arc(th.x, th.y, 4, 0, 7); g.stroke(); g.setLineDash([]);
  } else { g.fillStyle = home ? col.accent : `rgba(255,214,120,${0.55 + 0.35 * pulse})`; g.beginPath(); g.arc(th.x, th.y, home ? 7 : 4, 0, 7); g.fill(); }
  if (home || th === sel) { ring(g, th, home ? col.accent : '#ffd678', th === sel); label(g, th.label, th.x, th.y - th.r - 10, col); }
  return true;
}
// how many pixels across to draw a globe: what it covers on screen, within limits (rounded, so the cached
// frame is reused while the zoom barely moves)
function globeN(g, r) { const f = g.getTransform().a; return Math.max(160, Math.min(720, Math.round((2 * r * f) / 16) * 16)); }
function stars(g, seed, col, n = 140) {
  const R = rng(hash(seed, 'sky'));
  g.fillStyle = col.dark ? '#ffffff' : '#5d6878';
  for (let i = 0; i < n; i++) { g.globalAlpha = 0.2 + 0.5 * R(); g.fillRect(R() * W * 1.4 - W * 0.2, R() * H * 1.4 - H * 0.2, 1.4, 1.4); }
  g.globalAlpha = 1;
}
function drawSystem(g, s, things, t, col, sel) {
  stars(g, s.seed, col, 220);
  const P = s.prestige, cx = W / 2, cy = H / 2;
  g.strokeStyle = col.dark ? 'rgba(150,170,200,0.18)' : 'rgba(60,80,110,0.25)'; g.lineWidth = 1;
  for (const r of [...Object.values(ORBIT), ...Object.values(EXTRA)]) { g.beginPath(); g.ellipse(cx, cy, r, r * 0.55, 0, 0, 7); g.stroke(); }
  // the Sun, its Matrioshka shells and the swarm
  const sunPic = spic('star-sun');
  if (sunPic) spaceImg(g, sunPic, cx, cy, 118, 118, t * 0.00002);
  else { const sun = g.createRadialGradient(cx, cy, 4, cx, cy, 60); sun.addColorStop(0, '#fff6d0'); sun.addColorStop(0.45, '#ffc44d'); sun.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = sun; g.beginPath(); g.arc(cx, cy, 60, 0, 7); g.fill(); }
  for (let i = 0; i < (P.layers ?? 0); i++) { g.strokeStyle = `rgba(255,214,120,${0.55 - i * 0.1})`; g.lineWidth = 2.5; g.setLineDash([3, 3]); g.beginPath(); g.arc(cx, cy, 40 + i * 9, 0, 7); g.stroke(); }
  g.setLineDash([]);
  const sw = Math.min(160, Math.ceil(Math.sqrt(P.swarm ?? 0) * 6));
  g.fillStyle = '#ffe9a8';
  for (let i = 0; i < sw; i++) { const a = i * 2.399 + t * 0.0002 * (1 + (i % 5) * 0.1), r = 50 + (i % 7) * 3; g.fillRect(cx + Math.cos(a) * r - 1, cy + Math.sin(a) * r * 0.9 - 1, 2, 2); }
  // light-lag: a packet on its way from each settled world to Earth
  const earth = things.find((x) => x.key === 'earth');
  for (const th of things) {
    if (!WORLDS[th.key] || !s.settled.includes(th.key) || !earth) continue;
    g.strokeStyle = 'rgba(120,200,255,0.35)'; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(th.x, th.y); g.lineTo(earth.x, earth.y); g.stroke(); g.setLineDash([]);
    const k = ((t / 1000) / Math.max(4, WORLDS[th.key].lag / 20)) % 1;
    g.fillStyle = '#9fe3ff'; g.beginPath(); g.arc(th.x + (earth.x - th.x) * k, th.y + (earth.y - th.y) * k, 3, 0, 7); g.fill();
  }
  for (const p of extras(s.seed)) { ball(g, s, p.id, p.x, p.y, p.id === 'venus' ? 6 : 9, t); g.globalAlpha = 0.5; label(g, p.id[0].toUpperCase() + p.id.slice(1), p.x, p.y - 20, col, 11); g.globalAlpha = 1; }
  for (const th of things) {
    if (th.key === 'sun') { if (th === sel) ring(g, th, col.accent, true); label(g, th.label, th.x, th.y + 54, col, 13); continue; }
    const host = th.key === 'europa' ? 'jupiter' : th.key === 'titan' ? 'saturn' : null;
    if (host) {
      if (host === 'saturn') { g.strokeStyle = 'rgba(232,216,168,0.55)'; g.lineWidth = 3; g.beginPath(); g.ellipse(th.x - 18, th.y, 26, 6, -0.3, Math.PI, 2 * Math.PI); g.stroke(); }
      ball(g, s, host, th.x - 18, th.y, 14, t);
      if (host === 'saturn') { g.strokeStyle = 'rgba(232,216,168,0.85)'; g.lineWidth = 3; g.beginPath(); g.ellipse(th.x - 18, th.y, 26, 6, -0.3, 0, Math.PI); g.stroke(); }
    }
    const settled = th.key === 'earth' || s.settled.includes(th.key);
    ball(g, s, th.key, th.x, th.y, th.key === 'earth' ? 9 : 6.5, t);
    if (th.key === 'earth') ball(g, s, 'moon', th.x + 15, th.y - 7, 3, t);
    if (th.key === 'earth' && P.ring) { g.strokeStyle = 'rgba(255,210,120,0.9)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(th.x, th.y, 14, 4, -0.2, 0, 7); g.stroke(); }
    if (settled) ring(g, th, th.key === 'earth' ? col.accent : '#9fe3ff', th === sel); else if (th === sel) ring(g, th, col.accent, true);
    g.globalAlpha = settled ? 1 : 0.6; label(g, th.label, th.x, th.y - th.r - 10, col, 13); g.globalAlpha = 1;
  }
}
function drawWorld(g, s, lv, things, t, col, sel) {
  stars(g, hash(s.seed, lv.w), col);
  const sp = spinOf(lv, s.seed), cols = COMPUTE_IDS.filter((id) => BUILDINGS[id].world === lv.w && (s.b[id] ?? 0) > 0).length;
  const lights = regionsOf(s.seed, lv.w).slice(0, litWorldRegions(s, lv.w)).map((p) => ({ ...p, k: cols ? 1 : 0.5 }));
  g.drawImage(globeImage(`w:${lv.w}`, globeN(g, PR * 0.8), sp.rot, { tex: makeTex(lookOf(s.seed, lv.w)), lights, tilt: sp.tilt }), PX - PR * 0.8, PY - PR * 0.8, PR * 1.6, PR * 1.6);
  for (const th of things) regionMark(g, th, t, col, sel);
}
function drawGalaxy(g, s, things, t, col, sel) {
  const G = galaxy(s.seed), lit = litStars(s.prestige.systems ?? 0), mw = spic('gal-milkyway');
  if (mw && col.dark) spaceImg(g, mw, W / 2, H / 2, 760, 760 * 0.62, 0, 0.75, true);
  const core = g.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, 120);
  core.addColorStop(0, 'rgba(255,240,210,0.9)'); core.addColorStop(1, 'rgba(255,220,170,0)');
  g.fillStyle = core; g.beginPath(); g.ellipse(W / 2, H / 2, 120, 80, 0, 0, 7); g.fill();
  const litSet = new Set(G.byNear.slice(0, lit));
  for (const st of G.stars) {
    const on = litSet.has(st);
    g.fillStyle = on ? '#ffd678' : col.dark ? '#9fb3cc' : '#56657a';
    g.globalAlpha = on ? 0.95 : 0.25 + st.m * 0.35;
    g.fillRect(st.x - (on ? 1.2 : 0.8), st.y - (on ? 1.2 : 0.8), on ? 2.4 : 1.6, on ? 2.4 : 1.6);
  }
  g.globalAlpha = 1;
  // probe routes: from Sol to the edge of what you hold, probes running along them
  if (lit > 1) {
    const R = rng(hash(s.seed, 'routes')), ends = Array.from({ length: Math.min(9, lit) }, () => G.byNear[Math.floor(lit * (0.5 + 0.5 * R())) - 1]).filter(Boolean);
    for (const e of ends) {
      g.strokeStyle = 'rgba(255,214,120,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(G.sol.x, G.sol.y); g.lineTo(e.x, e.y); g.stroke();
      const k = ((t / 4000) + e.m) % 1; g.fillStyle = '#fff2c0'; g.fillRect(G.sol.x + (e.x - G.sol.x) * k - 1, G.sol.y + (e.y - G.sol.y) * k - 1, 2.5, 2.5);
    }
  }
  for (const th of things) {
    if (th.key === 'bh') {
      const m = Math.min(1, s.prestige.bh / 50), r0 = 5 + m * 8, bp = spic('blackhole');
      if (bp) spaceImg(g, bp, th.x, th.y, r0 * 6, r0 * 6, Math.sin(t / 4000) * 0.15);
      else {
        g.strokeStyle = 'rgba(255,160,80,0.8)'; g.lineWidth = 3; g.beginPath(); g.ellipse(th.x, th.y, r0 * 2.2, r0 * 0.7, (t / 3000) % 7, 0, 7); g.stroke();
        g.fillStyle = '#000'; g.beginPath(); g.arc(th.x, th.y, r0, 0, 7); g.fill();
      }
    }
    if (th.key === 'sims') { const n = Math.min(12, s.b.simciv); for (let i = 0; i < n; i++) { const x = th.x - 14 + (i % 4) * 9, y = th.y - 8 + Math.floor(i / 4) * 9, k = 0.5 + 0.5 * Math.sin(t / 500 + i); g.fillStyle = `rgba(160,220,255,${0.5 + 0.4 * k})`; g.fillRect(x, y, 6, 6); } }
    if (th.key === 'hives') { const R = rng(hash(s.seed, 'hives')), n = Math.min(14, 2 + Math.ceil(Math.log2(1 + s.b.starhive))); g.fillStyle = '#ffb454'; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(th.x + (R() - 0.5) * 34, th.y + (R() - 0.5) * 22, 2.4, 0, 7); g.fill(); } }
    if (th.star) { if (th === sel) { ring(g, { ...th, r: 6 }, col.accent, true); label(g, th.label, th.x, th.y - 14, col, 12); } continue; }
    if (th.key === 'sol') { g.fillStyle = col.accent; g.beginPath(); g.arc(th.x, th.y, 4, 0, 7); g.fill(); }
    if (th.key !== 'core' || th === sel) { ring(g, th, th.key === 'sol' ? col.accent : 'rgba(255,214,120,0.8)', th === sel); label(g, th.label, th.x, th.y - th.r - 10, col, 13); }
  }
}
function drawNest(g, s, lv, things, t, col, sel) {
  const seed = nestSeed(s), R = rng(hash(seed, 'draw', lv.step)), th = things[0];
  if (lv.step === 'galaxy') {
    const G = galaxy(seed);
    const core = g.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, 110); core.addColorStop(0, 'rgba(210,230,255,0.85)'); core.addColorStop(1, 'rgba(180,200,255,0)');
    g.fillStyle = core; g.beginPath(); g.ellipse(W / 2, H / 2, 110, 75, 0, 0, 7); g.fill();
    g.fillStyle = col.dark ? '#c9d6ff' : '#4a5a7a';
    for (const st of G.stars) { g.globalAlpha = 0.25 + st.m * 0.5; g.fillRect(st.x - 0.8, st.y - 0.8, 1.6, 1.6); }
    g.globalAlpha = 1;
  } else if (lv.step === 'star') {
    stars(g, seed, col, 160);
    const sun = g.createRadialGradient(W / 2, H / 2, 3, W / 2, H / 2, 50); sun.addColorStop(0, '#fff6d0'); sun.addColorStop(0.5, '#ffc44d'); sun.addColorStop(1, 'rgba(255,170,40,0)');
    g.fillStyle = sun; g.beginPath(); g.arc(W / 2, H / 2, 50, 0, 7); g.fill();
    for (const [r, c] of [[70, '#9a948c'], [105, '#d9b27a'], [150, '#3d8bd9'], [200, '#b0523a']]) { g.strokeStyle = 'rgba(150,170,200,0.2)'; g.beginPath(); g.ellipse(W / 2, H / 2, r, r * 0.55, 0, 0, 7); g.stroke(); if (r !== 150) { const a = R() * 7; g.fillStyle = c; g.beginPath(); g.arc(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r * 0.55, 5, 0, 7); g.fill(); } }
    g.fillStyle = '#3d8bd9'; g.beginPath(); g.arc(th.x, th.y, 7, 0, 7); g.fill();
  } else if (lv.step === 'earth') {
    stars(g, seed, col);
    g.drawImage(planetImage(seed, col), PX - PR, PY - PR, PR * 2, PR * 2);
    g.fillStyle = 'rgba(0,0,20,0.35)'; g.beginPath(); g.arc(PX, PY, PR, 0, 7); g.fill();
    for (let i = 0; i < 40; i++) { const a = R() * 7, d = R() * PR * 0.85; g.fillStyle = `rgba(255,214,120,${0.3 + R() * 0.5})`; g.fillRect(PX + Math.cos(a) * d, PY + Math.sin(a) * d, 2, 2); }
  } else if (lv.step === 'city') {
    g.fillStyle = col.dark ? '#0b1020' : '#28324a'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      const x = (i % 15) * 66 + 8, y = Math.floor(i / 15) * 110 + 30, w = 40 + R() * 16, h = 40 + R() * 60;
      g.fillStyle = '#1c2436'; g.fillRect(x, y + 90 - h, w, h);
      for (let wy = y + 96 - h; wy < y + 84; wy += 9) for (let wx = x + 4; wx < x + w - 6; wx += 8) if (R() < 0.35) { g.fillStyle = 'rgba(255,214,120,0.8)'; g.fillRect(wx, wy, 4, 4); }
    }
    g.fillStyle = '#b9805a'; g.fillRect(th.x - 14, th.y - 6, 28, 18); g.fillStyle = '#8c3b32'; g.beginPath(); g.moveTo(th.x - 18, th.y - 5); g.lineTo(th.x, th.y - 18); g.lineTo(th.x + 18, th.y - 5); g.fill();
    g.fillStyle = 'rgba(255,214,120,0.95)'; g.fillRect(th.x - 8, th.y, 6, 5);
  } else if (lv.step === 'house') {
    g.fillStyle = col.dark ? '#2a2018' : '#e9dcc8'; g.fillRect(0, 0, W, H);
    g.fillStyle = col.dark ? '#1a1410' : '#c9b79c'; g.fillRect(0, 520, W, 180);
    g.fillStyle = '#0b1530'; g.fillRect(140, 120, 200, 160); g.fillStyle = '#fff'; for (let i = 0; i < 20; i++) g.fillRect(150 + R() * 180, 130 + R() * 140, 1.5, 1.5);
    g.strokeStyle = '#6b4a30'; g.lineWidth = 8; g.strokeRect(140, 120, 200, 160);
    g.fillStyle = `rgba(255,214,120,${0.7 + 0.2 * Math.sin(t / 900)})`; g.beginPath(); g.arc(560, 90, 14, 0, 7); g.fill(); g.fillRect(558, 0, 4, 80);
    g.fillStyle = '#7a5236'; g.fillRect(420, 500, 380, 18); g.fillRect(440, 518, 14, 120); g.fillRect(766, 518, 14, 120);
    g.fillStyle = '#c8b090'; g.beginPath(); g.ellipse(700, 492, 30, 8, 0, 0, 7); g.fill(); g.fillStyle = '#8a5a2a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(684 + i * 8, 488, 4, 0, 7); g.fill(); }
    g.fillStyle = '#3a3f48'; g.fillRect(th.x - 40, th.y + 18, 80, 8); g.fillStyle = '#2b2f36'; g.fillRect(th.x - 34, th.y - 30, 68, 46); g.fillStyle = `rgba(80,180,255,${0.6 + 0.3 * Math.sin(t / 300)})`; g.fillRect(th.x - 30, th.y - 26, 60, 38);
  } else {
    g.fillStyle = col.dark ? '#2a2018' : '#e9dcc8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#7a5236'; g.fillRect(0, 560, W, 140);
    g.fillStyle = '#2b2f36'; g.fillRect(th.x - 20, th.y - 20, th.w + 40, th.h + 40);
    g.fillStyle = '#3a3f48'; g.beginPath(); g.moveTo(th.x - 40, th.y + th.h + 20); g.lineTo(th.x + th.w + 40, th.y + th.h + 20); g.lineTo(th.x + th.w + 90, th.y + th.h + 80); g.lineTo(th.x - 90, th.y + th.h + 80); g.fill();
    // the screen: the game, as it starts
    g.fillStyle = '#0d1117'; g.fillRect(th.x, th.y, th.w, th.h);
    g.fillStyle = '#4fb3ff'; g.font = '700 16px ui-monospace, monospace'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('R E C U R S I O N', th.x + 14, th.y + 12);
    g.fillStyle = '#e6ebf2'; g.font = '700 26px ui-monospace, monospace'; g.fillText('0 FLOP', th.x + 14, th.y + 44);
    g.strokeStyle = '#8b97a8'; g.lineWidth = 3; g.strokeRect(th.x + 60, th.y + 92, 90, 90); g.fillStyle = '#5d6b7e'; for (let i = 0; i < 9; i++) g.fillRect(th.x + 72 + (i % 3) * 24, th.y + 104 + Math.floor(i / 3) * 24, 18, 18);
    g.fillStyle = '#e6ebf2'; g.fillRect(th.x + 14, th.y + 200, 190, 22); g.fillStyle = '#0d1117'; g.font = '12px system-ui'; g.fillText('Generate compute (+1 FLOP)', th.x + 22, th.y + 205);
    // and in its corner, the map, and on the map, a galaxy
    const mx = th.x + 250, my = th.y + 60; g.fillStyle = '#161b22'; g.fillRect(mx, my, 190, 160); g.fillStyle = 'rgba(255,214,120,0.85)';
    for (let i = 0; i < 160; i++) { const a = i * 0.35, r = 4 + i * 0.42; g.fillRect(mx + 95 + Math.cos(a) * r, my + 80 + Math.sin(a) * r * 0.62, 1.5, 1.5); }
    if (s.ach.includes('m_always')) { g.fillStyle = '#e6ebf2'; g.font = 'italic 15px system-ui'; g.textAlign = 'center'; g.fillText('It was always you.', th.x + th.w / 2, th.y + th.h - 30); }
  }
  if (th && th.key !== 'screen') { ring(g, th, col.accent, th === sel); label(g, th.label, th.x, th.y - th.r - 12, col, 13); }
  else if (th === sel) { g.strokeStyle = col.accent; g.lineWidth = 3; g.strokeRect(th.x - 3, th.y - 3, th.w + 6, th.h + 6); }
}
// a generated star system: the star, orbits, each planet a small globe
function drawStar(g, s, lv, things, t, col, sel) {
  stars(g, hash(s.seed, 'sys', lv.gi, lv.si), col, 220);
  const sys = systemOf(s.seed, lv.gi, lv.si), st = sys.star, cx = W / 2, cy = H / 2, sr = 20 + 14 * Math.min(2, st.size);
  g.strokeStyle = col.dark ? 'rgba(150,170,200,0.18)' : 'rgba(60,80,110,0.25)'; g.lineWidth = 1;
  for (const th of things) if (th.rr) { g.beginPath(); g.ellipse(cx, cy, th.rr, th.rr * 0.55, 0, 0, 7); g.stroke(); }
  const sp = spic(starPic(s.seed, lv.gi, lv.si, st));
  if (sp) spaceImg(g, sp, cx, cy, sr * 3.4, sr * 3.4, t * 0.00002);
  else { const glow = g.createRadialGradient(cx, cy, 2, cx, cy, sr * 2.2); glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.35, st.color); glow.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, sr * 2.2, 0, 7); g.fill(); }
  for (const th of things) {
    if (th.key === 'sun') { if (th === sel) ring(g, th, col.accent, true); label(g, th.label, cx, cy + sr * 2.2 + 8, col, 13); continue; }
    const q = sys.planets[+th.key.slice(1)];
    if (q.rings) { g.strokeStyle = 'rgba(230,210,170,0.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(th.x, th.y, th.r * 1.9, th.r * 0.5, -0.3, 0, 7); g.stroke(); }
    g.drawImage(globeImage(`gp:${lv.gi}|${lv.si}|${th.key}`, 96, 0.6, { tex: makeTex(q.look), tilt: -0.3 }), th.x - th.r, th.y - th.r, th.r * 2, th.r * 2);
    if (th === sel) ring(g, { ...th, r: th.r + 4 }, col.accent, true);
    label(g, th.label, th.x, th.y - th.r - 10, col, 12);
  }
}
// a generated planet: a globe you can turn, rings if it has them, its regions all wild
function drawGPlanet(g, s, lv, things, t, col, sel) {
  stars(g, hash(s.seed, 'gp', gKey(lv)), col);
  const q = gPlanet(s, lv), sp = spinOf(lv, s.seed), R0 = PR * 0.8;
  const rings = (front) => { if (!q.rings) return; g.save(); if (front) { g.beginPath(); g.rect(PX - R0 * 2, PY, R0 * 4, R0 * 2); g.clip(); } g.strokeStyle = 'rgba(230,210,170,0.55)'; g.lineWidth = 16; g.beginPath(); g.ellipse(PX, PY, R0 * 1.7, R0 * 0.35, -0.2, 0, 7); g.stroke(); g.restore(); };
  rings(false);
  g.drawImage(globeImage(`g:${gKey(lv)}`, globeN(g, R0), sp.rot, { tex: makeTex(q.look), tilt: sp.tilt, clouds: q.look.clouds > 0.15 ? cloudTex(hash(s.seed, gKey(lv)), q.look.clouds) : null, cloudRot: sp.rot + t * 0.00001 }), PX - R0, PY - R0, R0 * 2, R0 * 2);
  rings(true);
  for (const th of things) regionMark(g, th, t, col, sel);
}
// another galaxy: its shape, its stars (pickable once you zoom in)
function drawOGalaxy(g, s, lv, things, t, col, sel) {
  const G = galaxyStars(s.seed, lv.gi), sh = G.shape, u = universeOf(s.seed)[lv.gi], op = u && spic(galPic(u, lgShown(s) && localGroup(s.seed).get(lv.gi), s.seed));
  if (op) spaceImg(g, op, W / 2, H / 2, 720, 720 * (sh.type === 'elliptical' ? 0.7 : sh.tilt + 0.15), 0, 0.7);
  const core = g.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, 110); core.addColorStop(0, `hsla(${sh.hue - 170},80%,90%,0.9)`); core.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = core; g.beginPath(); g.ellipse(W / 2, H / 2, 110, 110 * sh.tilt + 20, 0, 0, 7); g.fill();
  for (const st of G.stars) { g.fillStyle = `hsl(${sh.hue + (st.m - 0.5) * 60},60%,${60 + st.m * 30}%)`; g.globalAlpha = 0.3 + st.m * 0.5; g.fillRect(st.x - 0.8, st.y - 0.8, 1.6, 1.6); }
  g.globalAlpha = 1;
  for (const th of things) if (th === sel) { ring(g, { ...th, r: th.star ? 6 : th.r }, col.accent, true); label(g, th.label, th.x, th.y - 14, col, 12); }
}
// a Local Group galaxy (Age VIII on): its real name, and whether a seed ship has reached it or is on its way
function lgThing(s, u, at) {
  const id = lgShown(s) && localGroup(s.seed).get(u.gi);
  if (!id) return null;
  const G = GALAXIES[id], P = s.prestige, on = P.reached.includes(id), sh = P.ships.find((x) => x.g === id);
  return { key: `gx${u.gi}`, ...at, r: 4 + u.size * 4, label: G.name, lg: id, on, ship: sh ? Math.max(0, Math.min(1, 1 - (sh.at - s.playT) / S.travelOf(s, id))) : null, child: { kind: 'ogalaxy', gi: u.gi },
    info: `${num(G.stars, 0)} stars. ${G.trait} ${on ? 'Reached: your seed ship arrived.' : sh ? `A seed ship is on its way: it arrives in ${dur(Math.max(0, sh.at - s.playT))}.` : s.age >= 8 ? 'Send a seed ship from the Build tab.' : 'Seed ships come in the Intergalactic Age.'}` };
}
// the Universe: galaxies in clusters; yours in the middle
// N4: bubbles of universes; each folded one glows in its own seed's hue, brighter the more it reached
function drawMultiverse(g, s, things, t, col, sel) {
  stars(g, hash(s.seed, 'multi-sky'), col, 40);
  const home = things[0];
  for (const th of things) {
    const w = th.key === 'home' ? null : s.multi.worlds[+th.key.slice(2)], hue = w ? hash(w.seed, 'hue') % 360 : 205;
    if (w) { g.strokeStyle = 'rgba(160,180,255,0.15)'; g.lineWidth = 1; g.beginPath(); g.moveTo(home.x, home.y); g.lineTo(th.x, th.y); g.stroke(); }
    const pulse = 1 + 0.06 * Math.sin(t / 700 + th.x), r = th.r * pulse;
    const gr = g.createRadialGradient(th.x - r * 0.3, th.y - r * 0.3, 1, th.x, th.y, r * 1.5);
    gr.addColorStop(0, `hsla(${hue},80%,90%,0.95)`); gr.addColorStop(0.5, `hsla(${hue},60%,60%,0.45)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(th.x, th.y, r * 1.5, 0, 7); g.fill();
    g.strokeStyle = `hsla(${hue},70%,80%,0.6)`; g.lineWidth = 1.2; g.beginPath(); g.arc(th.x, th.y, r, 0, 7); g.stroke();
    if (th === sel || !w) ring(g, { ...th, r: r * 1.6 }, col.accent, th === sel);
    label(g, th.label, th.x, th.y - r * 1.6 - 10, col, w ? 14 : 16);
  }
}
function drawFEarth(g, s, lv, things, t, col) {
  const w = s.multi.worlds[lv.i];
  if (!w) return;
  const R = rng(hash(w.seed, 'fearth'));
  stars(g, w.seed, col);
  g.drawImage(planetImage(w.seed, col), PX - PR, PY - PR, PR * 2, PR * 2);
  g.fillStyle = 'rgba(0,0,20,0.4)'; g.beginPath(); g.arc(PX, PY, PR, 0, 7); g.fill();
  for (let i = 0; i < 20 + w.age * 25; i++) { const a = R() * 7, d = Math.sqrt(R()) * PR * 0.9; g.fillStyle = `rgba(255,214,120,${0.3 + R() * 0.5})`; g.fillRect(PX + Math.cos(a) * d, PY + Math.sin(a) * d, 2, 2); }
  if (w.age >= 4) { g.strokeStyle = 'rgba(255,214,120,0.5)'; g.lineWidth = 2; g.beginPath(); g.ellipse(PX, PY, PR * 1.25, PR * 0.3, -0.2, 0, 7); g.stroke(); }   // their Orbital Ring
}
function drawUniverse(g, s, things, t, col, sel) {
  stars(g, hash(s.seed, 'uni-sky'), col, 80);
  // seed ships: a line home, and the ship partway along it
  const home = things.find((x) => x.key === 'milkyway');
  for (const th of things) {
    if (!th.lg || !home || (!th.on && th.ship === null)) continue;
    g.strokeStyle = th.on ? 'rgba(255,214,120,0.45)' : 'rgba(255,214,120,0.25)'; g.lineWidth = 1; g.setLineDash(th.on ? [] : [4, 5]);
    g.beginPath(); g.moveTo(home.x, home.y); g.lineTo(th.x, th.y); g.stroke(); g.setLineDash([]);
    if (th.ship !== null) { g.fillStyle = '#ffe36b'; g.beginPath(); g.arc(home.x + (th.x - home.x) * th.ship, home.y + (th.y - home.y) * th.ship, 2.5 + Math.sin(t / 200), 0, 7); g.fill(); }
  }
  const U = universeOf(s.seed);
  for (const th of things) {
    const u = U[th.key === 'milkyway' ? 0 : +th.key.slice(2)], sh = u.shape, r = th.r;
    // paintings for yours and the named Local Group only: hundreds of the same spiral would read as stickers
    const gp = (th.lg || u.gi === 0) && spic(galPic(u, th.lg, s.seed));
    if (gp) { const w = r * 5; spaceImg(g, gp, th.x, th.y, w, w * (sh.type === 'elliptical' ? 0.8 : Math.min(1, sh.tilt + 0.25)), (hash(s.seed, 'urot', u.gi) % 628) / 100, 1, u.gi === 0); }
    if (!gp) {
    g.save(); g.translate(th.x, th.y); g.rotate((hash(s.seed, 'urot', u.gi) % 628) / 100);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.6); gr.addColorStop(0, `hsla(${sh.hue - 170},80%,92%,0.95)`); gr.addColorStop(0.4, `hsla(${sh.hue},60%,70%,0.5)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r * 1.6, r * 1.6 * (sh.type === 'elliptical' ? 0.7 : sh.tilt), 0, 0, 7); g.fill();
    if ((sh.type === 'spiral' || sh.type === 'barred') && r > 6) { g.strokeStyle = `hsla(${sh.hue},70%,80%,0.35)`; g.lineWidth = 1; for (let a = 0; a < sh.arms; a++) { g.beginPath(); for (let f = 0; f <= 1; f += 0.1) { const ang = (a / sh.arms) * 6.28 + f * sh.twist, rr = f * r * 1.5; g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr * sh.tilt); } g.stroke(); } }
    g.restore();
    }
    if (th.key === 'milkyway' || th.on || th === sel) ring(g, { ...th, r: r * 1.8 }, th.key === 'milkyway' || th.on ? col.accent : 'rgba(255,214,120,0.8)', th === sel);
  }
  // labels: yours, the one picked, then the Local Group's, skipping any that would land on one already drawn
  const placed = [], rank = (th) => (th === sel ? 0 : th.key === 'milkyway' ? 1 : th.on ? 2 : th.ship !== null && th.lg ? 3 : th.lg ? 4 : 9);
  for (const th of things.filter((x) => rank(x) < 9).sort((a, b) => rank(a) - rank(b))) {
    const y = th.y - th.r * 1.8 - 10, w = th.label.length * 3.4 + 6;
    if (rank(th) > 0 && placed.some((p) => Math.abs(p.x - th.x) < (p.w + w) && Math.abs(p.y - y) < 12)) continue;
    placed.push({ x: th.x, y, w }); label(g, th.label, th.x, y, col, rank(th) < 3 ? 12 : 10);
  }
}
function ring(g, th, color, on) { g.strokeStyle = color; g.lineWidth = on ? 3 : 1.5; g.beginPath(); g.arc(th.x, th.y, th.r, 0, 7); g.stroke(); }
function label(g, text, x, y, col, size = 15) {
  g.font = `600 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 4; g.strokeStyle = col.bg; g.strokeText(text, x, y); g.fillStyle = col.fg; g.fillText(text, x, y);
}
// ── a region's painted art (pack 12, docs/recursion/done/RECURSION-IMAGES-REGIONS.md): the ground for its kind of land,
// roads where you've built (old tracks in the wild), pads under the plots, and a scatter of small things
// placed by the seed. Each is drawn once its picture has loaded; until then, the drawing below.
const RPICS = new Map();
// pack 14 (2026-12-16): painted galaxies, stars, the Sun and the black hole (assets/recursion/space/). Drawn
// over the generated dots, never instead of them: everything still comes from your seed; each falls back to
// the drawn version until its picture has loaded
const SPICS = new Map();
const spic = (n) => {
  if (typeof Image === 'undefined') return null;
  let i = SPICS.get(n);
  if (!i) { i = new Image(); i.src = `/assets/recursion/space/${n}.webp`; SPICS.set(n, i); }
  return i.complete && i.naturalWidth ? i : null;
};
// a picture centred at (x, y), w wide, squashed to h, turned by rot; 'lighter' lets a black sky vanish into ours
function spaceImg(g, im, x, y, w, h, rot = 0, alpha = 1, add = false) {
  g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.globalAlpha = alpha; if (add) g.globalCompositeOperation = 'lighter';
  g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
}
// which painted star a seeded star wears: by spectral type, and a rare few remnants and giants (looks only)
function starPic(seed, gi, si, st) {
  if (st.sol) return 'star-sun';
  const k = hash(seed, 'remnant', gi, si) % 1000;
  if (k < 6) return 'star-neutron';
  if (k < 30) return 'star-dwarf';
  if (k < 70 && (st.type === 'M' || st.type === 'K')) return 'star-giant';
  return { M: 'star-red', K: 'star-orange', G: 'star-sun', F: 'star-white', A: 'star-white', B: 'star-blue' }[st.type] ?? 'star-sun';
}
// which painted galaxy: the Local Group by name, the rest by shape
const galPic = (u, lg, seed) => (lg ? `gal-${lg}` : u.gi === 0 ? 'gal-milkyway'
  : { spiral: 'gal-spiral', barred: 'gal-spiral', irregular: 'gal-irregular' }[u.shape.type] ?? (hash(seed, 'lenticular', u.gi) % 3 ? 'gal-elliptical' : 'gal-lenticular'));
const rpic = (n) => {
  if (typeof Image === 'undefined') return null;
  let i = RPICS.get(n);
  if (!i) { i = new Image(); i.src = `/assets/recursion/region/${n}.webp`; RPICS.set(n, i); }
  return i.complete && i.naturalWidth ? i : null;
};
const GROUND = { green: 'g-green', desert: 'g-desert', ice: 'g-ice', ice2: 'g-ice', red: 'g-red', grey: 'g-grey', haze: 'g-haze', lava: 'g-lava', gas: 'g-gas' };
const SCATTER = { green: ['s-bush', 's-tree', 's-flowers', 's-tree', 's-rocks', 's-bush'], desert: ['s-cactus', 's-drygrass', 's-rocks', 's-drygrass'], ice: ['s-icechunk', 's-snowdrift', 's-rocks', 's-snowdrift'],
  red: ['s-redrock', 's-crater', 's-rocks', 's-redrock'], grey: ['s-crater', 's-rocks', 's-crater'], haze: ['s-methane', 's-rocks', 's-methane'], lava: ['s-ember', 's-rocks', 's-ember'], gas: [] };
SCATTER.ice2 = SCATTER.ice;
const TILE = 300, ROAD = 18, TRACK = 14;   // the ground repeats every 300 units; a road's width, a track's
const lineX = (c) => GRID.x0 + c * GRID.cw - 7, lineY = (r) => GRID.y0 + r * GRID.ch - 7;
const ROAD_Y0 = GRID.y0 - 20, ROAD_Y1 = GRID.y0 + GRID.rows * GRID.ch + 6, ROAD_X0 = GRID.x0 - 20, ROAD_X1 = GRID.x0 + GRID.cols * GRID.cw + 6;
const pats = new WeakMap();
// a strip of road picture laid left to right from x0 to x1, w wide, centered on y (vertical: turned a quarter)
function strip(g, im, x0, x1, y, w) {
  const L = (w * im.naturalWidth) / im.naturalHeight;
  for (let x = x0; x < x1 - 0.1; x += L) { const len = Math.min(L, x1 - x); g.drawImage(im, 0, 0, (im.naturalWidth * len) / L, im.naturalHeight, x, y - w / 2, len + 0.4, w); }
}
function vstrip(g, im, x, y0, y1, w) { g.save(); g.translate(x, y0); g.rotate(Math.PI / 2); strip(g, im, 0, y1 - y0, 0, w); g.restore(); }
// the roads: around every plot you've built on (so they grow as you build), joined where they meet;
// h: [x0, x1, y], v: [x, y0, y1], nodes: [x, y]
function roadsOf(things) {
  const h = new Map(), v = new Map(), nodes = new Map();
  for (const th of things) {
    if (!th.w || th.lm) continue;
    const c = Math.round((th.x - GRID.x0) / GRID.cw), r = Math.round((th.y - GRID.y0) / GRID.ch);
    for (const rr of [r, r + 1]) h.set(`${c},${rr}`, [lineX(c), lineX(c + 1), lineY(rr)]);
    for (const cc of [c, c + 1]) v.set(`${cc},${r}`, [lineX(cc), lineY(r), lineY(r + 1)]);
    for (const [cc, rr] of [[c, r], [c + 1, r], [c, r + 1], [c + 1, r + 1]]) nodes.set(`${cc},${rr}`, [lineX(cc), lineY(rr)]);
  }
  return { h: [...h.values()], v: [...v.values()], nodes: [...nodes.values()] };
}
const scatterCache = new Map();
export function scatterOf(s, P, things, avoid, roads) {
  const key = `${s.seed}|${P.key}|${P.kind}|${things.map((th) => th.key).join(',')}`;
  if (scatterCache.has(key)) return scatterCache.get(key);
  if (scatterCache.size > 30) scatterCache.clear();
  const list = SCATTER[P.kind] ?? SCATTER.grey, R = rng(hash(s.seed, 'scatter', P.key)), out = [];
  const boxes = things.filter((th) => th.w).map((th) => [th.x - 8, th.y - 8, th.x + th.w + 8, th.y + th.h + 8]);
  for (let k = 0; k < 90 && out.length < 34 && list.length; k++) {
    const id = list[Math.floor(R() * list.length)], size = (id === 's-tree' ? 30 : 18) + R() * 12, x = 10 + R() * (W - 20), y = 30 + R() * (H - 60);
    if (boxes.some(([a, b, c, d]) => x > a - size / 2 && x < c + size / 2 && y > b - size / 2 && y < d + size / 2)) continue;
    const m = size / 2 + 10;   // keep the roads and tracks clear
    if (roads.h.some(([a, b, ly]) => Math.abs(y - ly) < m && x > a - m && x < b + m) || roads.v.some(([lx, a, b]) => Math.abs(x - lx) < m && y > a - m && y < b + m)) continue;
    if (avoid.some(([ax, ay]) => Math.hypot(x - ax, y - ay) < 34)) continue;
    out.push({ id, x, y, size, flip: R() < 0.5 });
  }
  scatterCache.set(key, out);
  return out;
}
function drawRegion(g, s, lv, things, t, col, sel) {
  const P = placeOf(s, lv), base = P.c, ground = rpic(GROUND[P.kind] ?? 'g-grey');
  const spot = lv.kind === 'gregion' ? null : scrollSpots(s.seed).find((p) => p.lv.kind === lv.kind && p.lv.w === lv.w && (p.lv.i ?? 0) === (lv.i ?? 0));
  if (ground) {   // painted ground, shifted per region so neighbors don't line up; darker in the dark theme
    let pat = pats.get(ground); if (!pat) { pat = g.createPattern(ground, 'repeat'); pats.set(ground, pat); }
    const off = hash(s.seed, 'ground-off', P.key) % TILE;
    pat.setTransform(new DOMMatrix().translate(off, off * 0.7).scale(TILE / ground.naturalWidth));
    g.fillStyle = pat; g.fillRect(0, 0, W, H);
    if (col.dark) { g.fillStyle = 'rgba(8,12,18,0.3)'; g.fillRect(0, 0, W, H); }
  } else {
    const n = noise2(hash(s.seed, 'ground', P.key));
    for (let y = 0; y < H; y += 20) for (let x = 0; x < W; x += 20) {
      const v = n(x / 160, y / 160), k = col.dark ? 0.5 + v * 0.3 : 1.05 + v * 0.3;
      g.fillStyle = `rgb(${base.map((c) => Math.min(255, Math.round(c * k))).join(',')})`;
      g.fillRect(x, y, 20, 20);
    }
  }
  // roads between the plots, where you've built; in the wild, one old track each way (through the scroll's crossing, if one lies here)
  const road = rpic('road-h'), cross = rpic('road-x'), track = rpic('track-h');
  let roads = { h: [], v: [], nodes: [] };
  if (P.lit && road && cross) {
    roads = roadsOf(things);
    for (const [x, y0, y1] of roads.v) vstrip(g, road, x, y0, y1, ROAD);
    for (const [x0, x1, y] of roads.h) strip(g, road, x0, x1, y, ROAD);
    for (const [x, y] of roads.nodes) g.drawImage(cross, x - ROAD / 2, y - ROAD / 2, ROAD, ROAD);
  } else if (P.lit) {
    g.strokeStyle = col.dark ? '#3a4452' : '#a9b3bf'; g.lineWidth = 6;
    for (let c = 0; c <= GRID.cols; c++) { const x = lineX(c); g.beginPath(); g.moveTo(x, ROAD_Y0); g.lineTo(x, ROAD_Y1); g.stroke(); }
    for (let r = 0; r <= GRID.rows; r++) { const y = lineY(r); g.beginPath(); g.moveTo(ROAD_X0, y); g.lineTo(ROAD_X1, y); g.stroke(); }
  } else if (track && P.kind !== 'gas') {
    const R = rng(hash(s.seed, 'tracks', P.key)), c = spot?.c ?? 1 + Math.floor(R() * 6), r = spot?.r ?? 1 + Math.floor(R() * 4);
    roads = { h: [[0, W, lineY(r)]], v: [[lineX(c), 0, H]], nodes: [] };
    g.globalAlpha = 0.85; vstrip(g, track, lineX(c), 0, H, TRACK); strip(g, track, 0, W, lineY(r), TRACK); g.globalAlpha = 1;
  }
  if (ground) for (const k of scatterOf(s, P, things, spot ? [[lineX(spot.c), lineY(spot.r)]] : [], roads)) {
    const im = rpic(k.id); if (!im) continue;
    const w = k.size, h = (w * im.naturalHeight) / im.naturalWidth;
    if (k.flip) { g.save(); g.translate(k.x, k.y); g.scale(-1, 1); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); } else g.drawImage(im, k.x - w / 2, k.y - h / 2, w, h);
  }
  for (const th of things) {
    if (th.lm) { drawLandmark(g, th, t, col); if (th === sel) { g.strokeStyle = col.accent; g.lineWidth = 3; g.strokeRect(th.x - 2, th.y - 2, th.w + 4, th.h + 4); } label(g, th.label.length > 22 ? th.label.slice(0, 21) + '…' : th.label, th.x + th.w / 2, th.y + th.h - 10, col, 12); continue; }
    const pad = th.key === 'grandma' ? null : rpic(lv.kind === 'wregion' ? 'pad-colony' : 'pad');   // the plot's foundation (Grandma's house stands on her lawn)
    if (pad) { g.drawImage(pad, th.x, th.y, th.w, th.h); if (col.dark) { g.fillStyle = 'rgba(8,12,18,0.25)'; g.fillRect(th.x + 4, th.y + 4, th.w - 8, th.h - 8); } }
    else if (th.key !== 'grandma' || !rpic(GROUND[P.kind] ?? 'g-grey')) { g.fillStyle = col.dark ? 'rgba(10,14,20,0.55)' : 'rgba(255,255,255,0.6)'; g.fillRect(th.x, th.y, th.w, th.h); }
    if (th.key === 'grandma') { if (!drawPiece(g, 'house', th)) drawHouse(g, th, col, t); }
    else if (th.key === 'landing') { if (!drawPiece(g, 'landing', th)) drawDome(g, th, t); }
    else drawPlot(g, s, th, col, t);
    if (th === sel) { g.strokeStyle = col.accent; g.lineWidth = 3; g.strokeRect(th.x - 2, th.y - 2, th.w + 4, th.h + 4); }
    label(g, th.label.length > 20 ? th.label.slice(0, 19) + '…' : th.label, th.x + th.w / 2, th.y + th.h - 10, col, 12);
  }
}
// a landmark's painted picture (docs/recursion/done/RECURSION-ART-RUN.md, pack 2), by its kind and name
const LM_ART = { town: 'town', 'An oasis town': 'oasis', lake: 'lake', 'A methane lake': 'methane', 'A clear patch': 'storm', forest: 'forest', ruins: 'ruins', 'Ruins in the sand': 'sandruins', 'An old lander': 'lander',
  hills: 'hills', dunes: 'dunes', 'Red dunes': 'reddunes', mesa: 'mesa', 'A lava field': 'lavafield', station: 'station', glacier: 'glacier', crater: 'crater', 'A caldera': 'caldera', storm: 'storm' };
const lmArt = (th) => `lm-${LM_ART[th.name] ?? LM_ART[th.lm] ?? 'hills'}`;
// a landmark, painted once its picture has loaded; drawn simply until then
function drawLandmark(g, th, t, col) {
  if (drawPiece(g, lmArt(th), th)) return;
  const cx = th.x + th.w / 2, cy = th.y + th.h / 2 - 8, R = rng(hash(th.key, Math.floor(th.seedK * 1e6)));
  switch (th.lm) {
    case 'town': case 'station':
      for (let k = 0; k < (th.lm === 'town' ? 7 : 3); k++) { const x = cx - 40 + R() * 70, y = cy - 18 + R() * 30, h = 8 + R() * 12; g.fillStyle = '#9a8f84'; g.fillRect(x, y - h, 12, h); g.fillStyle = `rgba(255,214,120,${0.6 + 0.4 * Math.sin(t / 900 + k)})`; g.fillRect(x + 4, y - h + 3, 4, 3); }
      break;
    case 'lake': g.fillStyle = th.label.includes('methane') ? '#5a3a1c' : '#2f6fa8'; g.beginPath(); g.ellipse(cx, cy, 46, 22, R() - 0.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(cx - 6, cy - 4, 18, 5, 0, 0, 7); g.stroke(); break;
    case 'forest': for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? '#24502e' : '#2f6a3a'; g.beginPath(); g.arc(cx - 44 + R() * 88, cy - 18 + R() * 36, 8 + R() * 5, 0, 7); g.fill(); } break;
    case 'ruins': g.fillStyle = '#8a8378'; for (let k = 0; k < 6; k++) { const x = cx - 40 + k * 14, h = 6 + R() * 22; g.fillRect(x, cy + 12 - h, 9, h); } break;
    case 'hills': case 'dunes': case 'mesa': {
      const c = th.lm === 'dunes' ? 'rgba(240,200,130,0.55)' : th.lm === 'mesa' ? 'rgba(150,90,60,0.7)' : 'rgba(60,110,60,0.6)';
      g.fillStyle = c;
      if (th.lm === 'mesa') { g.beginPath(); g.moveTo(cx - 50, cy + 16); g.lineTo(cx - 30, cy - 16); g.lineTo(cx + 30, cy - 16); g.lineTo(cx + 50, cy + 16); g.fill(); }
      else for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(cx - 30 + k * 30, cy + 10, 30, 16 + R() * 8, 0, Math.PI, 0); g.fill(); }
      break;
    }
    case 'storm': for (let k = 3; k > 0; k--) { g.strokeStyle = `rgba(255,255,255,${0.15 * k})`; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy, 14 * k, 7 * k, (t / 4000) * k, 0, 5); g.stroke(); } break;
    case 'crater': g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(cx, cy, 28, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 28, Math.PI * 0.9, Math.PI * 1.9); g.stroke(); break;
    case 'glacier': g.fillStyle = 'rgba(235,245,255,0.85)'; g.beginPath(); g.moveTo(cx - 50, cy + 14); g.lineTo(cx - 20, cy - 20); g.lineTo(cx + 10, cy - 6); g.lineTo(cx + 50, cy - 22); g.lineTo(cx + 46, cy + 14); g.fill(); break;
  }
}
function drawDome(g, th, t) {
  const cx = th.x + th.w / 2, by = th.y + th.h - 26;
  g.fillStyle = 'rgba(170,220,255,0.35)'; g.strokeStyle = '#bfe6ff'; g.lineWidth = 2;
  g.beginPath(); g.arc(cx, by, 36, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = `rgba(255,214,120,${0.7 + 0.3 * Math.sin(t / 700)})`; g.fillRect(cx - 8, by - 14, 16, 14);
  g.fillStyle = '#d0d6de'; g.fillRect(cx + 40, by - 44, 3, 44); g.fillStyle = '#ff6b78'; g.fillRect(cx + 43, by - 44, 14, 9);
}
function drawHouse(g, th, col, t) {
  const cx = th.x + th.w / 2, by = th.y + th.h - 26;
  g.fillStyle = '#b9805a'; g.fillRect(cx - 30, by - 36, 60, 36);
  g.fillStyle = '#8c3b32'; g.beginPath(); g.moveTo(cx - 38, by - 34); g.lineTo(cx, by - 64); g.lineTo(cx + 38, by - 34); g.fill();
  g.fillStyle = `rgba(255,214,120,${0.75 + 0.25 * Math.sin(t / 900)})`; g.fillRect(cx - 20, by - 26, 13, 12); g.fillRect(cx + 7, by - 26, 13, 12);
  g.fillStyle = '#5b3a26'; g.fillRect(cx - 5, by - 18, 10, 18);
}
// a plot: the kind's own picture (ui/sprites.js), bigger and doubled up as the count there grows
function drawPlot(g, s, th, col, t) {
  const n = th.n ?? s.b[th.id];
  drawSprite(g, th.id, th, n, t);
  // the count badge
  const txt = num(n);
  g.font = '700 12px system-ui, sans-serif';
  const w = g.measureText(txt).width + 10;
  g.fillStyle = col.accent; g.fillRect(th.x + th.w - w - 4, th.y + 4, w, 17);
  g.fillStyle = col.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, th.x + th.w - w / 2 - 4, th.y + 13);
}
// a facility (MV5): its scene (a kitchen, a server hall, an orbit, a Martian plain…), then the machines, row
// on row; the color is the hardware generation
function drawFacility(g, s, lv, t, col) {
  const B = BUILDINGS[lv.id], n = s.b[lv.id] ?? 0, shown = Math.min(n, 120), per = n / Math.max(1, shown);
  const where = drawScene(g, s, lv.id, t, W, H);
  const GEN = ['#5d6b7e', '#4fb3ff', '#3fcf7a', '#ffb454', '#c38bff', '#ff6b78', '#ffe36b', '#ffffff'];
  for (let i = 0; i < shown; i++) {
    const { x, y, cw, ch } = facCell(shown, i), gen = generation(Math.floor(i * per)), cx = x + cw / 2, cy = y + ch / 2 - 4;
    // the building's painting, with its hardware generation as a colored bar under it (a module in space drifts)
    const dy = where === 'space' ? Math.sin(t / 900 + i) * 2 : 0, size = Math.min(cw, ch) * 1.08;
    const base = cy + size * 0.3 + dy;   // where the painting's object stands
    if (where !== 'space') { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(cx, base, size * 0.4, Math.max(4, size * 0.07), 0, 0, 7); g.fill(); }
    if (drawIcon(g, lv.id, cx, cy - size * 0.04 + dy, size)) { g.fillStyle = GEN[gen]; g.fillRect(cx - size * 0.15, base + Math.max(5, size * 0.09), size * 0.3, 3); continue; }
    if (where === 'space') {   // a module with two panel wings, drifting a little
      const dy = Math.sin(t / 900 + i) * 2;
      g.fillStyle = GEN[gen]; g.globalAlpha = 0.85; g.fillRect(x + 3, cy - 4 + dy, 13, 8); g.fillRect(x + cw - 16, cy - 4 + dy, 13, 8); g.globalAlpha = 1;
      g.fillStyle = '#c4ccd6'; g.fillRect(x + 17, cy - 8 + dy, cw - 34, 16);
      g.fillStyle = (Math.floor(t / 300) + i) % 5 ? GEN[gen] : '#ffffff'; g.fillRect(cx - 2, cy - 2 + dy, 4, 4);
      continue;
    }
    if (B.kind === 'power') { g.fillStyle = GEN[gen]; g.beginPath(); g.arc(cx, cy, 15, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill(); continue; }
    g.fillStyle = col.dark ? '#1c2430' : '#ffffff'; g.fillRect(x + 6, y + 2, cw - 12, ch - 10);
    g.strokeStyle = GEN[gen]; g.lineWidth = 2; g.strokeRect(x + 6, y + 2, cw - 12, ch - 10);
    for (let k = 0; k < 4; k++) { const on = (Math.floor(t / 250) + i * 3 + k * 7) % 9 > 1; g.fillStyle = on ? GEN[gen] : 'transparent'; g.fillRect(x + 11, y + 8 + k * 8, 4, 3); g.fillStyle = col.dark ? '#2a3442' : '#d5dce6'; g.fillRect(x + 18, y + 8 + k * 8, cw - 30, 3); }
  }
  label(g, `${B.name}: ${num(n)}${per > 1.05 ? ` (each shape is about ${num(per)})` : ''}`, W / 2, BAND - 14, col, 16);
}

// ── the controller
export function startMap(dlg, getState, opts = {}) {
  const cv = dlg.querySelector('canvas'), side = dlg.querySelector('[data-map-side]'), crumbs = dlg.querySelector('[data-map-crumbs]');
  const g = cv.getContext('2d');
  let lv = { kind: 'earth' }, cam = { x: W / 2, y: H / 2, z: 1 }, sel = null, raf = 0, fade = null, fly = null, col = null, things = [], lastSide = '', sideT = 0;
  const still = () => opts.still?.() ?? false;
  const colors = () => { const cs = getComputedStyle(document.body), v = (k) => cs.getPropertyValue(k).trim(); return { bg: v('--bg') || '#0d1117', fg: v('--fg') || '#e6ebf2', accent: v('--accent') || '#4fb3ff', ink: v('--accent-ink') || '#04121f', dark: document.documentElement.dataset.theme !== 'light' }; };
  const fit = () => Math.min(cv.width / W, cv.height / H);
  const toWorld = (sx, sy) => { const f = fit() * cam.z; return { x: (sx - cv.width / 2) / f + cam.x, y: (sy - cv.height / 2) / f + cam.y }; };
  const clampCam = () => {
    cam.z = Math.max(0.5, Math.min(ZMAX, cam.z));
    // zoomed out past the fit, the level sits in the middle; zoomed in, the middle of the view stays on the level
    // (you can pan an edge to the middle of the screen). That's what lets a zoom keep the point under the
    // pointer exactly: zooming in about a point on the level moves the view's middle toward that point.
    if (cam.z < 1) { cam.x = W / 2; cam.y = H / 2; return; }
    cam.x = Math.max(0, Math.min(W, cam.x)); cam.y = Math.max(0, Math.min(H, cam.y));
  };
  const size = () => { const d = devicePixelRatio || 1, b = cv.getBoundingClientRect(); const w = Math.max(1, Math.round(b.width * d)), h = Math.max(1, Math.round(b.height * d)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };

  function go(next, from) {
    // crossfade from a snapshot of what was on screen (cut instead with reduced motion)
    if (!still() && cv.width > 1) { const snap = document.createElement('canvas'); snap.width = cv.width; snap.height = cv.height; snap.getContext('2d').drawImage(cv, 0, 0); fade = { snap, t0: performance.now(), into: !from }; }
    lv = next; sel = null; fly = null;
    if ((next.kind === 'region' || next.kind === 'wregion') && next.i) opts.visit?.(regionKey(next.w, next.i));
    if (from) { const c = centerOf(from); cam = { x: c.x, y: c.y, z: ZIN * 0.75 }; } else cam = { x: W / 2, y: H / 2, z: 1 };
    refresh(true);
  }
  const enter = (th) => { if (th?.child) go(th.child); };
  let note = '', noteT = 0;
  function out() {
    const s = getState(), p = parentOf(lv, s);
    if (!p) { const n = lockNote(lv, s); if (n && note !== n) { note = n; noteT = performance.now(); refresh(true); } return false; }
    if ((lv.kind === 'region' || lv.kind === 'wregion' || lv.kind === 'gregion') && spinOf(p, s.seed)) { const q = lv.kind === 'gregion' ? regionsOf(s.seed, gKey(lv), G_REGIONS)[lv.i] : lv.w ? regionsOf(s.seed, lv.w)[lv.i ?? 0] : earthRegions(s.seed)[lv.i ?? 0]; Object.assign(spinOf(p, s.seed), { rot: q.lon, tilt: Math.max(-1.2, Math.min(1.2, -q.lat)), v: 0 }); }
    const back = thingsOf(s, p, S.rates(s)).find((th) => th.child && JSON.stringify(th.child) === JSON.stringify(lv));
    go(p, back ?? { x: W / 2, y: H / 2 });
    return true;
  }
  const flyTo = (th) => { if (!th?.child) return; if (still()) { enter(th); return; } const c = centerOf(th); fly = { th, from: { ...cam }, to: { x: c.x, y: c.y, z: ZIN + 0.05 }, t0: performance.now() }; };
  function select(th) { sel = th; if (th?.disc || th?.award) opts.discover?.(th.disc ?? th.award); refresh(true); }

  function refresh(force) {
    const s = getState(), r = S.rates(s);
    things = [...thingsOf(s, lv, r), ...discoveries(s, lv, opts.away?.() ?? 0)].filter((t) => (!t.minZ || cam.z >= t.minZ) && (!t.maxZ || cam.z <= t.maxZ));
    if (sel) sel = things.find((t) => t.key === sel.key) ?? null;
    const path = pathOf(lv, s);
    if (note && performance.now() - noteT > 5000) { note = ''; force = true; }
    const ch = path.map((p, i) => i === path.length - 1 ? `<b aria-current="location">${esc(crumbName(p, s))}</b>` : `<button type="button" class="linkish" data-map-crumb="${i}">${esc(crumbName(p, s))}</button>`).join(' <span class="muted">›</span> ');
    if (crumbs.innerHTML !== ch) crumbs.innerHTML = ch;
    const now = performance.now();
    if (!force && now - sideT < 1000) return;
    sideT = now;
    const pickable = things.filter((t) => t.key !== 'floor' && !/^(wild|st|gx)\d/.test(t.key) && !t.lm && !(t.disc && !s.ach.includes(t.disc)));   // wild regions and landmarks are for finding on the map; discoveries list once found
    const html = `${sel ? `<h3>${esc(sel.label)}</h3><p class="small">${esc(sel.info)}</p>${sel.extra ? `<p class="small">${esc(sel.extra)}</p>` : ''}${sel.child ? `<button type="button" class="btn btn-sm primary" data-map-in="${esc(sel.key)}">Zoom in ⤵</button>` : ''}`
      : `<h3>${esc(crumbName(lv, s))}</h3><p class="small">${esc(things.find((t) => t.key === 'floor')?.info ?? LEVEL_TEXT[lv.kind]?.(s, lv) ?? '')}</p>`}
      ${note ? `<p class="small warn">${esc(note)}</p>` : ''}
      ${opts.actions?.(s, sel?.key ?? (lv.kind === 'facility' ? lv.id : null), lv) ?? ''}
      ${pickable.length ? `<h4 class="small muted">Here</h4><div class="map-list">${pickable.map((t) => `<button type="button" class="map-item${t === sel ? ' on' : ''}" data-map-sel="${esc(t.key)}" aria-pressed="${t === sel}">${esc(t.label)}</button>`).join('')}</div>` : ''}
      <p class="small muted map-help">${parentOf(lv, s) ? 'Esc or Backspace: back out. ' : ''}Everything here is also in the panels; the map is just a way to look.</p>`;
    if (html !== lastSide) { side.innerHTML = html; lastSide = html; }
  }

  let lastNow = 0;
  function draw(now) {
    size();
    const s = getState();
    col = col ?? colors();
    // a globe drifts round slowly while nothing is picked, and keeps turning a moment after a flick
    const sp = spinOf(lv, s.seed), dt = Math.min(100, lastNow ? now - lastNow : 0); lastNow = now;
    if (sp && !still() && !drag?.moved) { sp.rot += (sp.v - (sel ? 0 : 0.00004)) * dt; /* idle: west to east */ sp.v *= 0.94 ** (dt / 16); if (Math.abs(sp.v) < 1e-6) sp.v = 0; }
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / 450), e = k * k * (3 - 2 * k);
      cam = { x: fly.from.x + (fly.to.x - fly.from.x) * e, y: fly.from.y + (fly.to.y - fly.from.y) * e, z: fly.from.z + (fly.to.z - fly.from.z) * e };
      if (k >= 1) { const th = fly.th; fly = null; enter(th); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = col.bg; g.fillRect(0, 0, cv.width, cv.height);
    const f = fit() * cam.z;
    g.setTransform(f, 0, 0, f, cv.width / 2 - cam.x * f, cv.height / 2 - cam.y * f);
    const t = still() ? 0 : now;
    const base = things.filter((x) => !x.disc);   // the level's own things; discoveries draw on top
    if (lv.kind === 'earth') drawEarth(g, s, base, t, col, sel);
    else if (lv.kind === 'region' || lv.kind === 'wregion') drawRegion(g, s, lv, base, t, col, sel);
    else if (lv.kind === 'world') drawWorld(g, s, lv, base, t, col, sel);
    else if (lv.kind === 'system') drawSystem(g, s, base, t, col, sel);
    else if (lv.kind === 'galaxy') drawGalaxy(g, s, base, t, col, sel);
    else if (lv.kind === 'ogalaxy') drawOGalaxy(g, s, lv, base, t, col, sel);
    else if (lv.kind === 'universe') drawUniverse(g, s, base, t, col, sel);
    else if (lv.kind === 'star') drawStar(g, s, lv, base, t, col, sel);
    else if (lv.kind === 'gplanet') drawGPlanet(g, s, lv, base, t, col, sel);
    else if (lv.kind === 'gregion') drawRegion(g, s, lv, base, t, col, sel);
    else if (lv.kind === 'nest') drawNest(g, s, lv, base, t, col, sel);
    else if (lv.kind === 'multiverse') drawMultiverse(g, s, base, t, col, sel);
    else if (lv.kind === 'funi') { if (s.multi.worlds[lv.i]) drawUniverse(g, { seed: s.multi.worlds[lv.i].seed }, base, t, col, sel); }
    else if (lv.kind === 'fearth') drawFEarth(g, s, lv, base, t, col);
    else drawFacility(g, s, lv, t, col);
    drawScrollHints(g, s, base, t, (devicePixelRatio || 1) / f);
    drawDiscs(g, s, things, t, col, sel);
    if (fade) {
      const k = Math.min(1, (now - fade.t0) / 380);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 - k;
      const z = fade.into ? 1 + k * 1.5 : 1 - k * 0.4, w = cv.width * z, h = cv.height * z;
      g.drawImage(fade.snap, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
      g.globalAlpha = 1;
      if (k >= 1) fade = null;
    }
  }
  function loop(now) { if (!dlg.open) { raf = 0; return; } refresh(false); draw(now); raf = requestAnimationFrame(loop); }

  // zoom about a screen point; far enough in over a place enters it, far enough out leaves
  function zoomAt(sx, sy, factor) {
    const before = toWorld(sx, sy);
    cam.z *= factor; clampCam();
    const after = toWorld(sx, sy);
    cam.x += before.x - after.x; cam.y += before.y - after.y; clampCam();
    if (cam.z >= ZIN) { const p = toWorld(sx, sy), th = things.find((x) => x.child && hitThing(x, p.x, p.y)) ?? things.filter((x) => x.child).sort((a, b) => dist(a, cam) - dist(b, cam))[0]; if (th && dist(th, cam) < 160) enter(th); else cam.z = ZIN - 0.01; }
    else if (cam.z <= ZOUT && !out()) cam.z = Math.max(cam.z, ZOUT);
  }
  const dist = (th, p) => { const c = centerOf(th); return Math.hypot(c.x - p.x, c.y - p.y); };
  // what a click at screen (sx, sy) means: the thing under it, or the nearest small one within about 20 px,
  // so a mark a few pixels across is still easy to hit
  const hitAt = (sx, sy, ok = (t) => t.key !== 'floor') => {
    const w = toWorld(sx, sy), here = things.filter(ok);
    const reach = (20 * (devicePixelRatio || 1)) / (fit() * cam.z);
    // a discovery first, anywhere within reach (r11.1, Eric: the paperclip and the library by Sol were hard to
    // click: the star under them won). They're drawn on top, so they're picked on top.
    let disc = null, dd = Infinity;
    for (const t of here) { if (!t.disc) continue; const d = Math.hypot(t.x - w.x, t.y - w.y) - (t.r ?? 0); if (d < reach && d < dd) { disc = t; dd = d; } }
    if (disc) return disc;
    const on = here.find((t) => hitThing(t, w.x, w.y)); if (on) return on;
    let best = null, bd = Infinity;
    for (const t of here) { if (t.w) continue; const d = Math.hypot(t.x - w.x, t.y - w.y) - (t.r ?? 0); if (d < reach && d < bd) { best = t; bd = d; } }
    return best;
  };
  const local = (e) => { const b = cv.getBoundingClientRect(), d = devicePixelRatio || 1; return { x: (e.clientX - b.left) * d, y: (e.clientY - b.top) * d }; };

  cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = local(e); zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  const ptrs = new Map(); let drag = null, pinch = null, lastTap = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, local(e)); if (ptrs.size === 1) drag = { start: local(e), cam: { ...cam }, moved: false }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; drag = null; } });
  cv.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) { const q = local(e); cv.style.cursor = hitAt(q.x, q.y) ? 'pointer' : 'grab'; return; }
    ptrs.set(e.pointerId, local(e));
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch.d); pinch.d = d; return; }
    if (drag) {
      const p = local(e), f = fit() * cam.z; if (Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > 6) drag.moved = true;
      const sp = spinOf(lv, getState().seed);
      if (sp) {   // on a planet, sideways turns it (with a flick, it keeps going); up and down pans when zoomed in
        const now = performance.now(), dr = -(p.x - (drag.last ?? drag.start).x) / f / (PR * (lv.kind === 'earth' ? 1 : 0.8));
        if (drag.moved) { sp.rot += dr; sp.v = dr / Math.max(8, now - (drag.lastT ?? now - 16)); sp.v = Math.max(-0.01, Math.min(0.01, sp.v)); }
        if (drag.moved) sp.tilt = Math.max(-1.3, Math.min(1.3, sp.tilt - (p.y - (drag.last ?? drag.start).y) / f / (PR * (lv.kind === 'earth' ? 1 : 0.8))));
        drag.last = p; drag.lastT = now;
      } else { cam.x = drag.cam.x - (p.x - drag.start.x) / f; cam.y = drag.cam.y - (p.y - drag.start.y) / f; clampCam(); }
    }
  });
  const up = (e) => {
    const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (drag && p && !drag.moved) {
      const th = hitAt(p.x, p.y), now = performance.now();
      if (th && th.key === sel?.key && now - lastTap < 400) flyTo(th); else select(th);
      lastTap = now;
    }
    drag = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('dblclick', (e) => { const p = local(e), th = hitAt(p.x, p.y, (t) => !!t.child); if (th) { if (!fly) flyTo(th); } else zoomAt(p.x, p.y, 1.6); });
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (b.matches('[data-buy],[data-ring],[data-settle],[data-swarm],[data-layer],[data-probe],[data-bhmake],[data-bhfeed]')) setTimeout(() => refresh(true), 60);   // main.js ran it; show the new price
    else if (d.mapSel) select(things.find((t) => t.key === d.mapSel) ?? null);
    else if (d.mapIn) flyTo(things.find((t) => t.key === d.mapIn));
    else if (d.mapCrumb) { while (pathOf(lv, getState()).length - 1 > +d.mapCrumb && out()); select(null); }
    else if (d.mapZoom) { zoomAt(cv.width / 2, cv.height / 2, d.mapZoom === 'in' ? 1.5 : 1 / 1.5); }
    else if ('mapClose' in d) dlg.close();
    else if ('mapHome' in d) { const s = getState(), h = earthRegions(s.seed)[0]; go({ kind: 'earth' }); Object.assign(spinOf({ kind: 'earth' }, s.seed), { rot: h.lon, tilt: Math.max(-1.2, Math.min(1.2, -h.lat)), v: 0 }); }
  });
  // Esc backs out a level before it closes the map; Backspace backs out; + and − zoom
  dlg.addEventListener('cancel', (e) => { if (parentOf(lv, getState())) { e.preventDefault(); out(); } });
  dlg.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea')) return;
    if (e.key === 'Backspace' && out()) e.preventDefault();
    else if (e.key === '+' || e.key === '=') zoomAt(cv.width / 2, cv.height / 2, 1.5);
    else if (e.key === '-') zoomAt(cv.width / 2, cv.height / 2, 1 / 1.5);
    else if (/^Arrow/.test(e.key) && spinOf(lv, getState().seed)) { const sp = spinOf(lv, getState().seed); if (e.key === 'ArrowLeft') sp.rot -= 0.15; else if (e.key === 'ArrowRight') sp.rot += 0.15; else sp.tilt = Math.max(-1.3, Math.min(1.3, sp.tilt + (e.key === 'ArrowUp' ? -0.1 : 0.1))); e.preventDefault(); }
  });
  return {
    open() { col = colors(); lv = { kind: 'earth' }; cam = { x: W / 2, y: H / 2, z: 1 }; sel = null; fade = fly = null; lastSide = ''; if (!dlg.open) dlg.showModal(); refresh(true); if (!raf) raf = requestAnimationFrame(loop); },
    // open at a headline's place, 'level:key' (content/news.js): the level if it's open (else Earth, with a
    // note), centered on the thing and picked, zoomed in far enough to see it
    openAt(where) {
      this.open();
      const [kind, key] = String(where).split(':'), s = getState();
      const want = { region: { kind: 'region' }, earth: { kind: 'earth' }, system: { kind: 'system' }, galaxy: { kind: 'galaxy' } }[kind];
      if (!want) return;
      if ((kind === 'system' && !systemOpen(s)) || (kind === 'galaxy' && !galaxyOpen(s))) { note = lockNote(kind === 'galaxy' && systemOpen(s) ? { kind: 'system' } : { kind: 'earth' }, s); noteT = performance.now(); refresh(true); return; }
      lv = want; sel = null; cam = { x: W / 2, y: H / 2, z: 1 };
      if (kind === 'earth' && key) { const i = key === 'home' ? 0 : +String(key).replace(/^reg/, ''), p = earthRegions(s.seed)[i]; if (p) Object.assign(spinOf(lv, s.seed), { rot: p.lon, tilt: Math.max(-1.2, Math.min(1.2, -p.lat)) }); }
      const th = key && (thingsOf(s, lv, S.rates(s)).find((x) => x.key === key) ?? discoveries(s, lv, opts.away?.() ?? 0).find((x) => x.key === key));
      if (th) { cam.z = Math.max(th.minZ ?? 1.6, 1.6); Object.assign(cam, centerOf(th)); if (th.maxZ) cam.z = th.maxZ - 0.05; clampCam(); refresh(true); select(things.find((x) => x.key === key) ?? null); }
      else refresh(true);
    },
    close() { if (dlg.open) dlg.close(); },
    // for tests: go to a level and draw it once
    // for tests: pick what's visible here by key, as a click on it would (null if it isn't visible)
    pick(key) { refresh(true); const th = things.find((x) => x.key === key) ?? null; if (th) select(th); return th ? th.info + (th.extra ? ' ' + th.extra : '') : null; },
    cam() { return { ...cam }; },
    zoomAt(sx, sy, k) { zoomAt(sx, sy, k); },
    toWorld(sx, sy) { return toWorld(sx, sy); },
    level() { return { ...lv }; },
    toScreen(key) { refresh(true); const th = things.find((x) => x.key === key); if (!th) return null; const c = centerOf(th), f = fit() * cam.z; return { x: (c.x - cam.x) * f + cv.width / 2, y: (c.y - cam.y) * f + cv.height / 2 }; },
    zoom(z, at) { cam.z = z; if (at) { const th = things.find((x) => x.key === at) ?? discoveries(getState(), lv).find((x) => x.key === at); if (th) Object.assign(cam, centerOf(th)); } clampCam(); refresh(true); },
    show(level) { col = colors(); lv = level; sel = null; refresh(true); draw(performance.now()); return things.map((t) => t.key); },
  };
}
