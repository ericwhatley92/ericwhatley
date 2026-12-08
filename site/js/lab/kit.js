// kit.js: small shared pieces for lab pages. No dependencies.
import { store } from '../utils.js';

// ── a seeded random number generator (mulberry32), so a simulation can be replayed from its seed
export function rng(seed = Date.now()) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── a fixed-timestep simulation loop with pause, single step and speed.
//    step(dt) advances the model; draw() renders it. The model runs the same at any frame rate.
export function loop({ step, draw, hz = 60 }) {
  const dt = 1 / hz;
  let acc = 0, last = 0, raf = 0, running = false, speed = 1;
  const frame = (t) => {
    acc += Math.min(0.25, (t - last) / 1000) * speed; last = t;
    while (acc >= dt) { step(dt); acc -= dt; }
    draw();
    if (running) raf = requestAnimationFrame(frame);
  };
  return {
    play() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    pause() { running = false; cancelAnimationFrame(raf); },
    step() { step(dt); draw(); },
    set speed(v) { speed = v; },
    get running() { return running; },
  };
}

// ── SVG elements without a library
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, parent) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent?.append(el);
  return el;
}

// ── bytes and hex
export const enc = new TextEncoder();
export const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const fromHex = (hex) => Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16));
export const sha256 = async (data) => new Uint8Array(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data));
export const sha256hex = async (data) => toHex(await sha256(data));

// ── the light/dark toggle every lab page has (same stored choice as the rest of the site)
export function themeToggle(btn) {
  btn?.addEventListener('click', () => {
    const root = document.documentElement, next = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    store.set('theme', next);
  });
}
