// look.js: the age's colors, shifting as you go. UI only; nothing here is saved in the game state.
// Each age has a look at its start and a different one at its end. The page blends between them by how
// far through the age's goal you are, and every change (a check ticking, a new age) eases in over about
// half a minute instead of snapping. Blending is done in OKLab, so hues pass through each other instead of
// through grey. How far you've come is remembered as the furthest point this age reached (distilling knocks
// the goal's counters back, but the look never goes backwards).
import { ageProgress } from './render.js';
import { store } from '../../utils.js';
import { applyStages } from './stages.js';

// [start, end] per age. accent: the highlight; la: the light theme's, where the dark one's can't be darkened
// into something distinct; tint: the hue of the page; top/bot: the scene's sky.
const AGE_LOOK = {
  1: [{ accent: '#7aa7d6', tint: '#1b2330', top: '#04060b', bot: '#101a2c' },   // a spare room at night
    { accent: '#38bdf8', tint: '#0d2236', top: '#050a16', bot: '#173257' }],    // the first data center's glow
  2: [{ accent: '#2fd0b5', tint: '#0e2624', top: '#05100f', bot: '#12302c' },   // pre-dawn
    { accent: '#7ee787', tint: '#13281a', top: '#0b1a1c', bot: '#5a4a32' }],    // dawn over the automated city
  3: [{ accent: '#b48cff', tint: '#1d1733', top: '#0a0716', bot: '#271a46' },   // twilight
    { accent: '#f472d0', tint: '#2a1029', top: '#12061a', bot: '#4a1844' }],    // the superintelligence's aurora
  4: [{ accent: '#ffb547', tint: '#2a1f10', top: '#0d0904', bot: '#3d2610' },   // launch flame
    { accent: '#ffd98a', tint: '#0f1730', top: '#01030a', bot: '#1c2c55' }],    // the night side from orbit
  5: [{ accent: '#ff7a59', tint: '#2d1410', top: '#1a0d0a', bot: '#5a2a1a' },   // Martian dusk
    { accent: '#ff4d6d', tint: '#2a0f1a', top: '#140810', bot: '#4a1424' }],    // the four worlds lit
  6: [{ accent: '#fff06a', tint: '#26280a', top: '#1a1805', bot: '#5c5212' },   // full sunlight
    { accent: '#fff4d6', la: '#7c2d12', tint: '#211a0c', top: '#050402', bot: '#2a1c06' }],    // the swarm closes: white-hot shells, a dark sky
  7: [{ accent: '#67e8f9', tint: '#0a2530', top: '#03121a', bot: '#0d3440' },   // the first probes leave
    { accent: '#e0e7ff', tint: '#0b0b1a', top: '#000000', bot: '#0b0b1c' }],    // the galaxy: starlight on black
};
const TAU = 10;   // seconds: a change is about 95% done in 30 s

// ── color math (sRGB hex <-> OKLab)
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function lab(hex) {
  const n = parseInt(hex.slice(1), 16), r = lin((n >> 16) / 255), g = lin(((n >> 8) & 255) / 255), b = lin((n & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function hex([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return '#' + rgb.map((c) => Math.round(Math.min(1, Math.max(0, gam(Math.max(0, c)))) * 255).toString(16).padStart(2, '0')).join('');
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// set lightness, keep the hue, cap the colorfulness
const tone = ([, A, B], L, cmax, cmin = 0) => { const C = Math.hypot(A, B), k = C > cmax ? cmax / C : C && C < cmin ? cmin / C : 1; return [L, A * k, B * k]; };

// the full set of page colors for one point in one age
function target(age, p, light, skin) {
  const [a, b] = AGE_LOOK[Math.min(7, Math.max(1, age))], t = p * p * (3 - 2 * p);
  const L = (k) => mix(lab(a[k]), lab(b[k]), t);
  const tint = L('tint'), accent = skin ? lab(skin) : L('accent');
  const out = { top: L('top'), bot: L('bot'), glow: accent };
  if (light) {
    const la = (e) => (e.la ? lab(e.la) : tone(lab(e.accent), 0.5, 0.16, 0.1));
    const acc = skin ? accent : mix(la(a), la(b), t);
    Object.assign(out, { bg: tone(tint, 0.955, 0.03, 0.02), card: tone(tint, 0.993, 0.008), card2: tone(tint, 0.93, 0.03, 0.02), line: tone(tint, 0.86, 0.045, 0.03), accent: acc, ink: lab(skin ? '#14110d' : '#ffffff'), cell: mix(lab('#ffffff'), acc, 0.28) });
  } else {
    const bgL = Math.min(0.21, Math.max(0.12, tint[0]));
    Object.assign(out, { bg: tone(tint, bgL, 0.045), card: tone(tint, bgL + 0.04, 0.035), card2: tone(tint, bgL + 0.07, 0.035), line: tone(tint, bgL + 0.14, 0.03), accent, ink: mix(accent, lab('#000000'), 0.85), cell: mix(tone(tint, bgL, 0.04), accent, 0.3) });
  }
  return out;
}

const VARS = { bg: '--bg', card: '--card', card2: '--card2', line: '--line', accent: '--accent', ink: '--accent-ink', cell: '--cell' };
let era = null, eraOverride = null, cur = null, mode = '', last = 0, shown = {}, high = store.get('recursion-look', { age: 0, p: 0 }), saved = '';
const out = { top: '#04060b', bot: '#101a2c', glow: '#58a6ff', p: 0 };
// what the scene paints with, already blended
export const look = () => out;
// for checking the look: pin the era (0 … 7) from the console, or null to follow the game again
export const setEra = (e) => { eraOverride = e; };

// call often (every redraw); `skin` is a shop color that replaces the accent, or null
export function updateLook(s, skin = null) {
  const now = performance.now() / 1000, light = document.documentElement.dataset.theme === 'light';
  const p = Math.min(1, Math.max(0, ageProgress(s)));
  if (high.age !== s.age) high = { age: s.age, p };
  else if (p > high.p) high.p = p;
  const keep = `${high.age}|${high.p.toFixed(2)}`;
  if (keep !== saved) { store.set('recursion-look', high); saved = keep; }
  const ov = eraOverride == null ? null : [Math.min(7, Math.floor(eraOverride) + 1), Math.min(1, eraOverride - Math.min(6, Math.floor(eraOverride)))];
  const want = ov ? target(ov[0], ov[1], light, skin) : target(s.age, high.p, light, skin);
  const m = `${light}|${skin}`;
  if (!cur || m !== mode || ov) cur = want;   // first paint, a theme switch or a new skin: no slow fade from the wrong colors
  else { const k = 1 - Math.exp(-Math.min(1, now - last) / TAU); for (const key in cur) cur[key] = mix(cur[key], want[key], k); }
  // the era: how far the story has got, eased the same way, driving everything that isn't a color
  const eWant = eraOverride ?? s.age - 1 + high.p;
  if (era == null || eraOverride != null) era = eWant;
  else era += (eWant - era) * (1 - Math.exp(-Math.min(1, now - last) / TAU));
  applyStages(era);
  mode = m; last = now;
  const st = document.body.style;
  for (const [key, v] of Object.entries(VARS)) { const h = hex(cur[key]); if (shown[key] !== h) { st.setProperty(v, h); shown[key] = h; } }
  out.top = hex(cur.top); out.bot = hex(cur.bot); out.glow = hex(cur.glow); out.p = high.p;
}
// the colors at any point in any age, as hex (for tests and for checking the look)
export const lookAt = (age, p, light = false) => Object.fromEntries(Object.entries(target(age, p, light, null)).map(([k, v]) => [k, hex(v)]));
