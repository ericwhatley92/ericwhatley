// utils.js — tiny standard library. No dependencies, no build step.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── html`` : a tagged template that escapes every interpolation by default.
//    XSS-safe templating in 12 lines. Wrap trusted markup in raw() to opt out.
const RAW = Symbol('raw');
export const raw = (s) => ({ [RAW]: String(s) });
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (v) =>
  v == null || v === false ? ''
  : Array.isArray(v) ? v.map(fmt).join('')
  : typeof v === 'object' && RAW in v ? v[RAW]
  : esc(v);
export const html = (strings, ...vals) =>
  raw(strings.reduce((acc, s, i) => acc + fmt(vals[i - 1]) + s));
export const toHTML = fmt;

// ── cyrb53: a fast, decent 53-bit string hash. Used for fake-but-stable git SHAs.
export function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

// ── store: localStorage that never throws (private mode, blocked storage, etc.)
export const store = {
  get(k, fallback = null) {
    try { const v = localStorage.getItem('ew:' + k); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(k, v) { try { localStorage.setItem('ew:' + k, JSON.stringify(v)); } catch {} },
};

// ── bus: EventTarget is a perfectly good pub/sub. No library required.
export const bus = new EventTarget();
export const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));
export const on = (type, fn) => bus.addEventListener(type, (e) => fn(e.detail));

// ── toast
export function toast(msg, { icon = '›', ms = 3200, kind = '' } = {}) {
  let wrap = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = toHTML(html`<span class="toast-icon">${icon}</span><span>${msg}</span>`);
  el.setAttribute('role', 'status');
  wrap.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 400); }, ms);
}

// ── scramble: "decrypts" text into place. Returns a promise.
const GLYPHS = '!<>-_\\/[]{}—=+*^?#01ABCDEFabcdef';
export function scramble(el, finalText = el.textContent, { duration = 700 } = {}) {
  if (reducedMotion()) { el.textContent = finalText; return Promise.resolve(); }
  const start = performance.now();
  const chars = [...finalText];
  const lock = chars.map((_, i) => (i / chars.length) * duration * 0.7 + Math.random() * duration * 0.3);
  return new Promise((done) => {
    const frame = (t) => {
      const dt = t - start;
      el.textContent = chars.map((c, i) => (c === ' ' || dt >= lock[i] ? c : pick(GLYPHS))).join('');
      dt < duration ? requestAnimationFrame(frame) : ((el.textContent = finalText), done());
    };
    requestAnimationFrame(frame);
  });
}

// ── an infinite generator — iterate forever, never index out of bounds.
export function* cycle(arr) { for (let i = 0; ; i = (i + 1) % arr.length) yield arr[i]; }

// ── Levenshtein distance for "did you mean …?"
export function lev(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
  return dp[a.length][b.length];
}

// ── duration since a date as "Xy Ym Zd"
export function since(iso) {
  const a = new Date(iso), b = new Date();
  let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate();
  if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  return { y, m, d };
}

export const fmtMonth = (ym) =>
  ym ? new Date(ym + '-02').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'Present';

// ── eggs found on pages without the main site's toast UI (ring0, /crypto, the honeypot).
//    eggs.js reads the same list, so the tracker on the main page picks these up.
export function markEgg(id) {
  const eggs = store.get('eggs', []);
  if (eggs.includes(id)) return false;
  store.set('eggs', [...eggs, id]);
  return true;
}

// ── the second Tuesday of the month: Microsoft's patch day, and a holiday here.
export const isPatchTuesday = (d = new Date()) => d.getDay() === 2 && d.getDate() >= 8 && d.getDate() <= 14;
