// globe.js: planets you can turn (docs/recursion/RECURSION-MAP2-PLAN.md, MV2). A planet is an equirectangular texture
// drawn onto a lit sphere: a table made once per size maps each pixel of the disc to a latitude and a
// longitude, so turning is a cheap offset. Earth is NASA's Blue Marble (public domain, self-hosted: day and
// night lights); every other planet's texture is made from its look (ui/cosmos.js), with noise sampled on
// the sphere itself so there's no seam. Clouds come from the seed. Draws only; never touches the game.
import { noise2, rng, hash } from './seed.js';

const TW = 2048, TH = 1024;                      // textures: the paintings' own size, so a close-up globe stays sharp
const CW = 512, CS = 2;                          // clouds and procedural noise: a quarter size (CS: shift), plenty for their soft shapes
const TILT = 0.32;                               // how far the north pole leans toward you, unless turned
const tq = (tilt) => Math.round(tilt * 20) / 20;   // tilts are drawn in steps, so the tables are reused
const SUN = norm([-0.55, 0.32, 0.77]);            // light from the upper left, a little in front
function norm(v) { const l = Math.hypot(...v); return v.map((x) => x / l); }

// ── Earth's images, loaded once when first asked for (null until they're in)
let earth = null, earthLoading = false;
export function earthTex() {
  if (earth || earthLoading || typeof Image === 'undefined') return earth;
  earthLoading = true;
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  Promise.all([load('/assets/recursion/earth-day.jpg'), load('/assets/recursion/earth-night.jpg')]).then(([d, n]) => {
    const px = (img) => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d'); g.drawImage(img, 0, 0, TW, TH); return g.getImageData(0, 0, TW, TH).data; };
    const day = px(d), nightRaw = px(n), night = new Uint8ClampedArray(TW * TH);
    for (let i = 0; i < TW * TH; i++) night[i] = Math.min(255, (nightRaw[i * 4] + nightRaw[i * 4 + 1] + nightRaw[i * 4 + 2]) / 3 * 1.6);
    earth = { day, night };
  }).catch(() => { earthLoading = false; });
  return null;
}

// ── painted texture maps (art pack 5: Sol's worlds; pack 6: one per kind of generated planet), loaded
// once when first asked for. Until one is in, the planet keeps its procedural texture.
const paints = new Map();
function paintPx(name) {
  if (typeof Image === 'undefined') return null;
  let p = paints.get(name);
  if (!p) {
    p = { px: null }; paints.set(name, p);
    const i = new Image();
    i.onload = () => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; const g = c.getContext('2d'); g.drawImage(i, 0, 0, TW, TH); p.px = g.getImageData(0, 0, TW, TH).data; };
    i.src = `/assets/recursion/tex/tex-${name}.webp`;
  }
  return p.px;
}
// a painted map, varied for generated planets so no two look alike: turned (shift), mirrored, tinted
function painted(base, look) {
  const out = new Uint8ClampedArray(TW * TH * 4), sh = look.shift ?? 0, mir = !!look.mirror, [tr, tg, tb] = look.tint ?? [1, 1, 1];
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const sx = ((mir ? TW - 1 - x : x) + sh) % TW, s = (y * TW + sx) * 4, d = (y * TW + x) * 4;
    out[d] = base[s] * tr; out[d + 1] = base[s + 1] * tg; out[d + 2] = base[s + 2] * tb; out[d + 3] = 255;
  }
  return out;
}

// ── a texture made from a planet's look: rgba, TW × TH (painted, when its painting has loaded)
const texCache = new Map();
export function makeTex(look) {
  const base = look.paint ? paintPx(look.paint) : null;
  const key = JSON.stringify(look) + (base ? '|p' : '');
  if (texCache.has(key)) return texCache.get(key);
  if (base) { const t = painted(base, look); keep(key, t); return t; }
  const n = noise2(look.noise ?? 1), m = noise2((look.noise ?? 1) ^ 0x5bd1e995), out = new Uint8ClampedArray(TW * TH * 4), sc = look.sc ?? 3;
  const W2 = TW >> CS, H2 = TH >> CS;   // made at a quarter size, then enlarged: plenty for noise
  const half = new Uint8ClampedArray(W2 * H2 * 4);
  for (let y = 0; y < H2; y++) {
    const lat = (0.5 - (y + 0.5) / H2) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W2; x++) {
      const lon = ((x + 0.5) / W2 - 0.5) * Math.PI * 2, px = cl * Math.sin(lon), pz = cl * Math.cos(lon);
      const v = 0.55 * n(px * sc + 7, sl * sc + pz * sc * 0.7 + 3) + 0.45 * m(pz * sc * 1.3 - 4, sl * sc * 1.3 + px * sc * 0.6 + 9);
      const c = shade(look, v, lat), k = (y * W2 + x) * 4;
      half[k] = c[0]; half[k + 1] = c[1]; half[k + 2] = c[2]; half[k + 3] = 255;
    }
  }
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const s = ((y >> CS) * W2 + (x >> CS)) * 4, d = (y * TW + x) * 4; out[d] = half[s]; out[d + 1] = half[s + 1]; out[d + 2] = half[s + 2]; out[d + 3] = 255; }
  keep(key, out);
  return out;
}
function keep(key, t) { if (texCache.size >= 16) texCache.delete(texCache.keys().next().value); texCache.set(key, t); }   // 8 MB each: the 16 latest
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
function shade(L, v, lat) {
  const a = L.a ?? [128, 128, 128], b = L.b ?? [90, 90, 90], polar = Math.abs(lat) / (Math.PI / 2);
  const cap = L.caps && polar > 1 - L.caps ? Math.min(1, (polar - (1 - L.caps)) * 14) : 0;
  if (cap >= 1) return [236, 240, 246];
  if (cap > 0) return mix(shade({ ...L, caps: 0 }, v, lat), [236, 240, 246], cap);
  switch (L.kind) {
    case 'ocean': return v > L.water ? mix(L.b, [196, 176, 120], Math.min(1, (v - L.water) * 6)) : mix([16, 46, 92], L.a, v / L.water);
    case 'ice': return Math.abs(v - 0.5) < 0.012 ? b : mix(a, [255, 255, 255], v * 0.4);
    case 'lava': return Math.abs(v - 0.5) < 0.03 ? mix(b, [255, 220, 120], 1 - Math.abs(v - 0.5) / 0.03) : mix(a, [30, 20, 20], v);
    case 'gas': case 'icegiant': case 'haze': { const band = 0.5 + 0.5 * Math.sin(lat * (L.kind === 'haze' ? 5 : 14) + v * (L.kind === 'haze' ? 1.5 : 4)); return mix(a, b, band * (L.kind === 'haze' ? 0.35 : 0.8)); }
    default: return mix(a, b, Math.min(1, Math.max(0, (v - 0.35) * 2.5)));
  }
}
// clouds: an alpha texture from the seed (Earth's change from seed to seed; nothing else about Earth does)
const cloudCache = new Map();
export function cloudTex(seed, amount) {
  const key = `${seed}|${amount}`;
  if (cloudCache.has(key)) return cloudCache.get(key);
  const n = noise2(hash(seed, 'clouds')), W2 = CW, H2 = CW / 2, out = new Uint8ClampedArray(W2 * H2);
  for (let y = 0; y < H2; y++) {
    const lat = (0.5 - (y + 0.5) / H2) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat), band = 0.75 + 0.25 * Math.cos(lat * 6);
    for (let x = 0; x < W2; x++) {
      const lon = ((x + 0.5) / W2 - 0.5) * Math.PI * 2, v = n(cl * Math.sin(lon) * 5 + 3, sl * 7 + cl * Math.cos(lon) * 3, 5) * band;
      out[y * W2 + x] = Math.max(0, Math.min(255, (v - (0.62 - amount * 0.2)) * 900));
    }
  }
  cloudCache.set(key, out);
  return out;
}

// ── the sphere: for each pixel of an N × N disc, where on the planet it lands and how lit it is
const tables = new Map();
function table(N, tilt = TILT) {
  const key = `${N}|${tq(tilt)}`;
  if (tables.has(key)) return tables.get(key);
  if (tables.size > 40) tables.clear();
  const idx = [], lonf = [], row = [], lit = [], ct = Math.cos(tq(tilt)), st = Math.sin(tq(tilt));
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const x = ((px + 0.5) / N) * 2 - 1, y = ((py + 0.5) / N) * 2 - 1, r2 = x * x + y * y;
    if (r2 >= 1) continue;
    const z = Math.sqrt(1 - r2), yd = y * ct + z * st, zz = -y * st + z * ct;   // undo the tilt
    const lat = Math.asin(Math.max(-1, Math.min(1, -yd))), lon = Math.atan2(x, zz);
    idx.push(py * N + px); lonf.push((lon / (Math.PI * 2) + 0.5) * TW); row.push(Math.min(TH - 1, Math.floor((0.5 - lat / Math.PI) * TH)));
    // the light, with a soft edge at the terminator; the rim darkens a little
    const d = x * SUN[0] - y * SUN[1] + z * SUN[2];
    lit.push(Math.max(0, Math.min(1, d * 1.6 + 0.12)) * (0.82 + 0.18 * z));
  }
  const t = { N, idx: Int32Array.from(idx), lonf: Float32Array.from(lonf), row: Int32Array.from(row), lit: Float32Array.from(lit) };
  tables.set(key, t);
  return t;
}

// draw a planet into an offscreen canvas N px across; rot is how far it has turned (radians); cloudRot turns
// the clouds on their own. lights: extra night lights { lat, lon, k } (your regions on worlds without a
// night image). Cached by what's drawn, so a planet standing still costs nothing.
const frames = new Map();
const texIds = new WeakMap(); let texN = 0;
const texId = (t) => { let i = texIds.get(t); if (i === undefined) texIds.set(t, (i = ++texN)); return i; };
export function globeImage(key, N, rot, { tex, night = null, clouds = null, cloudRot = 0, lights = [], tilt = TILT } = {}) {
  const W = TW, q = Math.round((((rot / (Math.PI * 2)) % 1 + 1) % 1) * W), cq = Math.round((((cloudRot / (Math.PI * 2)) % 1 + 1) % 1) * W);
  const fkey = `${key}|${N}|${q}|${cq}|${lights.length}|${tq(tilt)}|${texId(tex)}`;   // a new texture (a painting arriving) redraws
  let f = frames.get(key);
  if (f?.fkey === fkey) return f.cv;
  if (!f || f.cv.width !== N) { const cv = document.createElement('canvas'); cv.width = cv.height = N; f = { cv, g: cv.getContext('2d'), img: null }; f.img = f.g.createImageData(N, N); frames.set(key, f); }
  const T = table(N, tilt), D = f.img.data;
  D.fill(0);
  for (let i = 0; i < T.idx.length; i++) {
    const tx = (Math.floor(T.lonf[i]) + q) % W, ty = T.row[i], s = (ty * W + tx) * 4, d = T.idx[i] * 4, l = T.lit[i];
    let r = tex[s], gg = tex[s + 1], b = tex[s + 2];
    if (clouds) { const c = clouds[(ty >> CS) * CW + (((Math.floor(T.lonf[i]) + cq) % W) >> CS)] / 255; r += (235 - r) * c; gg += (240 - gg) * c; b += (245 - b) * c; }
    const day = 0.08 + 0.92 * l;
    r *= day; gg *= day; b *= day;
    if (night && l < 0.35) { const k = (night[ty * W + tx] / 255) * (1 - l / 0.35); r += 255 * k; gg += 196 * k; b += 120 * k; }
    D[d] = r; D[d + 1] = gg; D[d + 2] = b; D[d + 3] = 255;
  }
  f.g.putImageData(f.img, 0, 0);
  // night lights where you've built (other worlds): small warm dots on the dark side
  for (const p of lights) { const v = project(p.lat, p.lon, rot, tilt); if (v.z <= 0.05) continue; const d = v.x * SUN[0] - v.y * SUN[1] + v.z * SUN[2]; if (d > 0.1) continue; f.g.fillStyle = `rgba(255,214,140,${0.5 * (p.k ?? 1)})`; f.g.beginPath(); f.g.arc((v.x + 1) * N / 2, (v.y + 1) * N / 2, Math.max(1.5, N / 140), 0, 7); f.g.fill(); }
  f.fkey = fkey;
  return f.cv;
}
// where a point on the planet is on the disc (x, y in -1..1, y down; z > 0 faces you)
export function project(lat, lon, rot, tilt = TILT) {
  const L = lon - rot, gx = Math.cos(lat) * Math.sin(L), gy = Math.sin(lat), gz = Math.cos(lat) * Math.cos(L);
  const ct = Math.cos(tq(tilt)), st = Math.sin(tq(tilt)), yd = -gy;
  return { x: gx, y: yd * ct - gz * st, z: yd * st + gz * ct };
}
// the rotation that brings a longitude to the middle
export const faceRot = (lon) => lon;

// ── Earth's regions: real places on land, picked and ordered by the seed (the first one is home)
const LAND = [[45, -100], [40, -76], [34, -116], [53, -113], [64, -150], [20, -100], [31, -91], [-12, -52], [-23, -47], [-35, -64], [-11, -76], [5, -73],
  [50, 9], [47, 3], [53, -2], [40, -4], [60, 31], [55, 39], [43, 12], [30, 31], [7, 4], [-1, 37], [-26, 28], [14, 20], [-12, 18], [32, -6],
  [35, 104], [27, 78], [36, 139], [2, 103], [24, 46], [55, 83], [40, 116], [14, 101], [65, 100], [37, 127], [41, 69], [-25, 134], [-33, 150],
  [-38, 176], [72, -40], [48, 68], [62, 15], [-6, 107], [19, 79], [44, 133], [-18, 47], [9, 39]];
export function earthRegions(seed, n = 24) {
  const R = rng(hash(seed, 'earth-regions')), pts = LAND.map((p, i) => ({ p, k: R(), i }));
  pts.sort((a, b) => a.k - b.k);
  return pts.slice(0, n).map(({ p }, i) => ({ i, lat: (p[0] * Math.PI) / 180, lon: (p[1] * Math.PI) / 180 }));
}

// the color of a texture at a place, averaged over a small patch (what a region's ground looks like)
export function texAt(tex, lat, lon) {
  const c = [0, 0, 0];
  let n = 0;
  for (let dy = -12; dy <= 12; dy += 6) for (let dx = -12; dx <= 12; dx += 6) {
    const x = ((Math.floor((lon / (Math.PI * 2) + 0.5) * TW) + dx) % TW + TW) % TW, y = Math.max(0, Math.min(TH - 1, Math.floor((0.5 - lat / Math.PI) * TH) + dy)), k = (y * TW + x) * 4;
    c[0] += tex[k]; c[1] += tex[k + 1]; c[2] += tex[k + 2]; n++;
  }
  return c.map((v) => Math.round(v / n));
}
