// cosmos.js: the universe the map draws, made from addresses (docs/recursion/RECURSION-MAP2-PLAN.md, MV1). Every place
// is a path from the top, and its look and contents come from hash(seed, path) alone: made when asked for,
// cached a little, never stored. So a galaxy can hold millions of systems at no cost: only the ones you open
// are ever made. A few places are yours (Sol, Earth, your settled worlds, the systems your probes hold); the
// rest are wild. Pure: reads the save, never writes it, and never touches the game's own random numbers.
import { rng, hash } from './seed.js';

// ── names: seeded syllables, a style per kind of place
const SYL = {
  star: [['Ka', 'Ve', 'Or', 'Tha', 'Ze', 'Mi', 'Al', 'Ro', 'Ny', 'Su', 'Pe', 'Xa', 'Ilo', 'Den', 'Gar'], ['ran', 'lis', 'ta', 'ven', 'mor', 'eth', 'ion', 'ara', 'us', 'ix', 'ope', 'ul', 'ane']],
  galaxy: [['An', 'Ser', 'Lyr', 'Cas', 'Del', 'Hel', 'Mar', 'Tor', 'Ves', 'Quin'], ['dromeda', 'pentis', 'ael', 'sion', 'phine', 'ix', 'ora', 'ulum', 'ara', 'enne']],
  region: [['North', 'South', 'East', 'West', 'High', 'Low', 'Old', 'Far', 'Red', 'Grey', 'Long', 'Still'], [' Reach', ' Basin', ' Plain', ' Ridge', ' Shelf', ' Flats', ' Hollow', ' Steppe', ' Coast', ' Mesa', ' Fen', ' Barrens']],
};
const GREEK = ['b', 'c', 'd', 'e', 'f', 'g', 'h'];
export function nameOf(seed, kind, ...path) {
  const R = rng(hash(seed, 'name', kind, ...path)), pick = (a) => a[Math.floor(R() * a.length)];
  const [a, b] = SYL[kind] ?? SYL.star;
  if (kind === 'region') return pick(a) + pick(b);
  const base = pick(a) + (R() < 0.35 ? pick(b).slice(0, 2) : '') + pick(b);
  return kind === 'galaxy' ? base : R() < 0.3 ? `${base} ${Math.floor(R() * 900) + 100}` : base;
}

// ── the galaxy's shape (the Milky Way is yours; its look still comes from your seed)
export function galaxyShape(seed, gi = 0) {
  const R = rng(hash(seed, 'galaxy', gi));
  const type = gi === 0 ? 'spiral' : R() < 0.6 ? 'spiral' : R() < 0.75 ? 'barred' : R() < 0.9 ? 'elliptical' : 'irregular';
  return { type, arms: 2 + Math.floor(R() * 3), twist: 2.6 + R() * 1.4, bar: type === 'barred' ? 0.25 + R() * 0.2 : 0, tilt: 0.45 + R() * 0.35,
    hue: Math.round(200 + R() * 60), core: Math.round(30 + R() * 25) };
}

// ── stars: a spectral type by how common it is (mostly small red ones), a color and a size
const TYPES = [['M', 0.55, '#ff9a6a', 0.5], ['K', 0.2, '#ffc58a', 0.75], ['G', 0.13, '#fff1c4', 1], ['F', 0.07, '#fdfbf2', 1.2], ['A', 0.035, '#dde8ff', 1.5], ['B', 0.015, '#a9c4ff', 2]];
export function starOf(seed, gi, si) {
  if (gi === 0 && si === 'sol') return { type: 'G', color: '#fff1c4', size: 1, name: 'Sol', sol: true };
  const R = rng(hash(seed, 'star', gi, si));
  let x = R(), t = TYPES[0];
  for (const ty of TYPES) { if (x < ty[1]) { t = ty; break; } x -= ty[1]; }
  return { type: t[0], color: t[2], size: t[3] * (0.85 + R() * 0.3), name: nameOf(seed, 'star', gi, si) };
}

// ── planets: a kind, a size, moons, rings and a palette; the planet renderer (MV2) draws from `look`
const KINDS = {
  rocky: { w: 3, base: [[128, 112, 96], [92, 80, 70]], sc: 4 },
  desert: { w: 2, base: [[196, 150, 96], [150, 104, 62]], sc: 3 },
  ocean: { w: 1.4, base: [[30, 84, 140], [52, 120, 80]], sc: 2.4, water: 0.62 },
  ice: { w: 2, base: [[214, 226, 238], [150, 170, 196]], sc: 5 },
  lava: { w: 1, base: [[60, 30, 26], [255, 110, 40]], sc: 6 },
  gas: { w: 2.4, base: [[210, 170, 120], [150, 110, 80]], sc: 1, bands: true },
  icegiant: { w: 1.2, base: [[120, 190, 220], [80, 140, 190]], sc: 1, bands: true },
};
const KIND_IDS = Object.keys(KINDS);
// Sol's planets, for everyone (Earth, and the four worlds the game settles, plus the rest for company)
export const SOL = [
  { id: 'mercury', kind: 'rocky', orbit: 0.39, size: 0.38, game: 'mercury' },
  { id: 'venus', kind: 'desert', orbit: 0.72, size: 0.95 },
  { id: 'earth', kind: 'earth', orbit: 1, size: 1, game: 'earth' },
  { id: 'mars', kind: 'desert', orbit: 1.52, size: 0.53, game: 'mars' },
  { id: 'jupiter', kind: 'gas', orbit: 5.2, size: 11, moons: ['europa'], game: 'europa' },
  { id: 'saturn', kind: 'gas', orbit: 9.5, size: 9.4, rings: true, moons: ['titan'], game: 'titan' },
  { id: 'uranus', kind: 'icegiant', orbit: 19, size: 4 },
  { id: 'neptune', kind: 'icegiant', orbit: 30, size: 3.9 },
];
export function systemOf(seed, gi, si) {
  const key = `${seed}|sys|${gi}|${si}`;
  if (cache.has(key)) return cache.get(key);
  const star = starOf(seed, gi, si);
  let planets;
  if (star.sol) planets = SOL.map((p) => ({ ...p, name: p.id[0].toUpperCase() + p.id.slice(1), look: lookOf(seed, p.id, p.kind) }));
  else {
    const R = rng(hash(seed, 'planets', gi, si)), n = 2 + Math.floor(R() * R() * 9);
    let orbit = 0.2 + R() * 0.4;
    planets = Array.from({ length: n }, (_, i) => {
      orbit *= 1.4 + R() * 0.7;
      const hot = orbit < 0.5 * star.size, cold = orbit > 4 * star.size;
      const kind = hot ? (R() < 0.6 ? 'lava' : 'rocky') : cold ? (R() < 0.6 ? (R() < 0.6 ? 'gas' : 'icegiant') : 'ice') : weighted(R, ['rocky', 'desert', 'ocean', 'gas', 'ice']);
      const big = kind === 'gas' || kind === 'icegiant', id = `p${i}`;
      return { id, kind, orbit, size: big ? 3 + R() * 9 : 0.3 + R() * 1.4, rings: big && R() < 0.3, moons: Array.from({ length: big ? Math.floor(R() * 5) : R() < 0.3 ? 1 : 0 }, (_, m) => `m${m}`),
        name: `${star.name} ${GREEK[i] ?? i}`, look: lookOf(seed, `${gi}|${si}|${id}`, kind) };
    });
  }
  const out = { star, planets };
  remember(key, out);
  return out;
}
function weighted(R, ids) { const ws = ids.map((k) => KINDS[k].w), tot = ws.reduce((a, b) => a + b, 0); let x = R() * tot; for (let i = 0; i < ids.length; i++) { if (x < ws[i]) return ids[i]; x -= ws[i]; } return ids[0]; }
// Sol's own worlds look like themselves for everyone (their noise still comes from the seed)
const SOL_LOOK = {
  mercury: { kind: 'rocky', a: [150, 146, 140], b: [96, 92, 88], sc: 5 }, venus: { kind: 'haze', a: [226, 196, 140], b: [196, 160, 110], sc: 2 },
  mars: { kind: 'desert', a: [188, 92, 52], b: [120, 52, 32], sc: 3, caps: 0.1 }, jupiter: { kind: 'gas', a: [216, 180, 140], b: [160, 110, 80], sc: 1 },
  saturn: { kind: 'gas', a: [226, 204, 150], b: [190, 160, 110], sc: 1 }, uranus: { kind: 'icegiant', a: [160, 215, 225], b: [140, 200, 215], sc: 1 },
  neptune: { kind: 'icegiant', a: [70, 110, 220], b: [50, 80, 190], sc: 1 }, europa: { kind: 'ice', a: [222, 228, 236], b: [160, 118, 92], sc: 6 },
  titan: { kind: 'haze', a: [214, 150, 70], b: [170, 108, 46], sc: 2 },
  moon: { kind: 'rocky', a: [170, 170, 168], b: [112, 112, 110], sc: 5 },
};
export function lookOf(seed, id, kind) {
  if (kind === 'earth') return { kind, earth: true, clouds: 0.5, spin: 0.6 };
  if (SOL_LOOK[id]) return { ...SOL_LOOK[id], water: 0, bands: false, caps: SOL_LOOK[id].caps ?? 0, clouds: 0, spin: 0.5, noise: hash(seed, 'tex', id), paint: id };
  const K = KINDS[kind] ?? KINDS.rocky, R = rng(hash(seed, 'look', id)), jit = (c) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * (0.85 + R() * 0.3)))));
  return { kind, a: jit(K.base[0]), b: jit(K.base[1]), sc: K.sc * (0.8 + R() * 0.4), water: K.water ?? 0, bands: !!K.bands, caps: kind !== 'lava' && kind !== 'gas' && R() < 0.5 ? 0.12 + R() * 0.15 : 0,
    clouds: kind === 'ocean' ? 0.4 + R() * 0.3 : kind === 'gas' || kind === 'icegiant' ? 0 : R() * 0.2, spin: 0.3 + R() * 0.9, noise: hash(seed, 'tex', id),
    // its painting (art pack 6), turned, mirrored and tinted by the seed; a quarter of rocky worlds are hazy instead
    paint: `g-${kind === 'rocky' && R() < 0.25 ? 'haze' : KINDS[kind] ? kind : 'rocky'}`, shift: Math.floor(R() * 1024), mirror: R() < 0.5, tint: [0, 0, 0].map(() => Math.round((0.86 + R() * 0.28) * 100) / 100) };
}

// ── regions on a planet: spread by latitude and longitude (a golden spiral, jittered per seed). Earth's are
// placed on land by the renderer (MV2); elsewhere every spot is ground.
export function regionsOf(seed, planetKey, n = 24) {
  const key = `${seed}|reg|${planetKey}|${n}`;
  if (cache.has(key)) return cache.get(key);
  const R = rng(hash(seed, 'regions', planetKey)), out = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, lat = Math.asin(y * 0.85) + (R() - 0.5) * 0.12, lon = ((i * 2.39996 + R() * 0.3) % (Math.PI * 2)) - Math.PI;
    out.push({ i, lat, lon, name: nameOf(seed, 'region', planetKey, i) });
  }
  remember(key, out);
  return out;
}

// ── the universe: the Milky Way (yours) and a few hundred galaxies around it, in clusters
export const UNIVERSE_N = 360;
export function universeOf(seed) {
  const key = `${seed}|uni`;
  if (cache.has(key)) return cache.get(key);
  const R = rng(hash(seed, 'universe')), clusters = Array.from({ length: 9 }, () => ({ x: R(), y: R(), r: 0.04 + R() * 0.1 })), out = [];
  for (let gi = 0; gi < UNIVERSE_N; gi++) {
    const c = gi === 0 ? { x: 0.5, y: 0.5, r: 0.03 } : clusters[Math.floor(R() * clusters.length)];
    const a = R() * Math.PI * 2, d = gi === 0 ? 0 : (R() ** 0.6) * c.r * 2.2;
    out.push({ gi, x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, size: gi === 0 ? 1 : 0.3 + R() * 1.2, name: gi === 0 ? 'The Milky Way' : nameOf(seed, 'galaxy', gi), shape: galaxyShape(seed, gi) });
  }
  remember(key, out);
  return out;
}

// ── which places are yours: they carry the save's real state
export function mine(s, place) {
  const P = s.prestige ?? {};
  switch (place.kind) {
    case 'universe': return true;
    case 'galaxy': return (place.gi ?? 0) === 0;
    case 'system': return (place.gi ?? 0) === 0 && (place.si === 'sol' || (typeof place.si === 'number' && place.si < heldSystems(P.systems ?? 0)));
    case 'planet': return (place.gi ?? 0) === 0 && place.si === 'sol' && (place.p === 'earth' || (s.settled ?? []).includes(SOL.find((x) => x.id === place.p || x.moons?.includes(place.p))?.game));
    default: return false;
  }
}
// how many of the galaxy's drawn stars count as held: a log scale, so the first probes show
export const heldSystems = (systems, drawn = 2000) => Math.round(drawn * Math.min(1, Math.log10(1 + systems) / 11));

// a small cache, so the places you're looking at aren't made again every frame
const cache = new Map(), CAP = 600;
function remember(key, v) { cache.set(key, v); if (cache.size > CAP) cache.delete(cache.keys().next().value); }
