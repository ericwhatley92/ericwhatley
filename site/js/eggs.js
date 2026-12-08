// eggs.js — the easter-egg ledger, plus visual effects (confetti, matrix, bugs).
import { $, store, toast, emit, rand, pick, reducedMotion } from './utils.js';

export const EGGS = [
  { id: 'konami',   name: 'God mode',          hint: '↑↑↓↓ … you know the rest' },
  { id: 'console',  name: 'Console cowboy',    hint: 'Developers open a certain panel first' },
  { id: 'sudo',     name: 'Incident reported', hint: 'Ask the terminal nicely, with privileges' },
  { id: 'rmrf',     name: 'Disaster recovery', hint: 'The most dangerous command there is' },
  { id: 'vim',      name: 'Escaped vim',       hint: 'Open the editor. Now leave.' },
  { id: 'cookie',   name: 'Cookie catcher',    hint: 'Some buttons don’t want to be clicked' },
  { id: 'bugs',     name: 'Bug bounty',        hint: 'Light attracts them' },
  { id: 'devmode',  name: 'Inspector',         hint: 'Persistent clicking on the logo' },
  { id: 'redact',   name: 'Need to know',      hint: 'Declassify everything in the dossier' },
  { id: 'hire',     name: 'Strong signal',     hint: 'Type the magic word anywhere' },
  { id: 'patch',    name: 'Patch Tuesday hero', hint: 'Score 400+ in Patch Tuesday' },
  { id: 'phish',    name: 'Unphishable',       hint: 'Go 8 for 8 in Phish or Legit' },
  { id: 'firewall', name: 'Default deny',      hint: 'Score 300+ in Firewall' },
  { id: 'ring0',    name: 'Ring 0',            hint: 'Some directories don’t show up in a plain ls' },
  { id: 'bottom',   name: 'The bottom',        hint: 'Ring 0 isn’t the floor' },
  { id: 'snake',    name: 'Snake charmer',     hint: 'One game only runs in the terminal' },
  { id: 'honeypot', name: 'Script kiddie',     hint: 'Every bot on the internet tries the same few URLs' },
  { id: 'passwd',   name: 'World-readable',    hint: 'Every Unix box has a file anyone can read' },
  { id: 'offbooks', name: 'Off the books',     hint: 'Run five commands that help doesn’t list' },
  { id: 'trust',    name: 'Trust anchor',      hint: 'Break a certificate chain three different ways' },
  { id: 'sysadmin', name: 'Sysadmin',          hint: 'The lab has a whole computer. Keep it running.' },
  // Bonus eggs depend on when you visit. They don't count toward the certificate.
  { id: 'patchday', name: 'Patch Tuesday',     hint: 'Visit on the second Tuesday of a month', bonus: true },
  { id: 'friday',   name: 'Read-only Friday',  hint: 'Open Release Gate on a Friday', bonus: true },
  { id: 'oncall',   name: 'On call',           hint: 'Open the terminal between 2 and 5 a.m.', bonus: true },
];
export const CORE = EGGS.filter((e) => !e.bonus);
export const BONUS = EGGS.filter((e) => e.bonus);

// A Set that persists itself. Subclassing builtins: still underrated.
class PersistentSet extends Set {
  constructor(key) { super(store.get(key, [])); this.key = key; }
  add(v) { const had = this.has(v); super.add(v); if (!had && this.key) store.set(this.key, [...this]); return !had; }
}
export const found = new PersistentSet('eggs');
export const coreFound = () => CORE.filter((e) => found.has(e.id)).length;

export function egg(id) {
  const meta = EGGS.find((e) => e.id === id);
  if (!meta || !found.add(id)) return false;
  const n = coreFound();
  toast(meta.bonus ? `Bonus egg: ${meta.name}` : `Easter egg: ${meta.name}  (${n}/${CORE.length})`, { icon: '🥚', ms: 4200, kind: 'egg' });
  emit('egg', { id, total: n });
  if (!meta.bonus && n === CORE.length) setTimeout(() => { confetti(400); toast('All eggs found. You are hereby a Certified Easter Egg Professional (CEEP). Your certificate is at /certificate.', { icon: '🏆', ms: 8000, kind: 'egg' }); }, 900);
  return true;
}

// ── FX canvas shared by confetti + matrix
let fxCanvas, fx;
function ensureFx() {
  if (fxCanvas) return;
  fxCanvas = document.createElement('canvas');
  fxCanvas.id = 'fx';
  document.body.append(fxCanvas);
  fx = fxCanvas.getContext('2d');
  const size = () => { fxCanvas.width = innerWidth * devicePixelRatio; fxCanvas.height = innerHeight * devicePixelRatio; fx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); };
  size(); addEventListener('resize', size);
}

export function confetti(n = 180) {
  if (reducedMotion()) return toast('🎉🎉🎉', { icon: '✨' });
  ensureFx();
  const colors = ['#4ef0a0', '#ffb454', '#6cb8ff', '#ff5d6c', '#e6e1cf'];
  const glyphs = ['{', '}', ';', '0', '1', '<', '/>', '#', '$'];
  const parts = Array.from({ length: n }, () => ({
    x: innerWidth / 2 + rand(-80, 80), y: innerHeight * 0.55,
    vx: rand(-9, 9), vy: rand(-17, -6), r: rand(0, 6.28), vr: rand(-0.2, 0.2),
    c: pick(colors), g: Math.random() < 0.35 ? pick(glyphs) : null, s: rand(5, 10), life: rand(90, 160),
  }));
  const tick = () => {
    fx.clearRect(0, 0, innerWidth, innerHeight);
    let alive = 0;
    for (const p of parts) {
      if (p.life-- <= 0) continue;
      alive++;
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      fx.save(); fx.translate(p.x, p.y); fx.rotate(p.r); fx.globalAlpha = Math.min(1, p.life / 40);
      fx.fillStyle = p.c;
      if (p.g) { fx.font = 'bold 14px JetBrains Mono, monospace'; fx.fillText(p.g, 0, 0); }
      else fx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      fx.restore();
    }
    alive ? requestAnimationFrame(tick) : fx.clearRect(0, 0, innerWidth, innerHeight);
  };
  tick();
}

export function matrix(ms = 5000) {
  if (reducedMotion()) return;
  ensureFx();
  const size = 16, cols = Math.ceil(innerWidth / size);
  const drops = Array.from({ length: cols }, () => rand(-40, 0));
  const chars = 'ｱｲｳｴｵｶｷｸｹｺ0123456789STIGRMFSCAPCVE$#@';
  const end = performance.now() + ms;
  fxCanvas.classList.add('matrix');
  const tick = (t) => {
    fx.fillStyle = 'rgba(5,10,8,0.12)';
    fx.fillRect(0, 0, innerWidth, innerHeight);
    fx.font = `${size}px JetBrains Mono, monospace`;
    drops.forEach((y, i) => {
      fx.fillStyle = Math.random() < 0.03 ? '#e6fff2' : '#4ef0a0';
      fx.fillText(pick(chars), i * size, y * size);
      drops[i] = y * size > innerHeight && Math.random() > 0.97 ? 0 : y + 1;
    });
    if (t < end) requestAnimationFrame(tick);
    else { fxCanvas.classList.remove('matrix'); fx.clearRect(0, 0, innerWidth, innerHeight); }
  };
  requestAnimationFrame(tick);
}

// ── Light mode attracts bugs. Squash them.
let bugsActive = false, current = [];
export function releaseBugs(count = 7) {
  if (bugsActive) return;
  bugsActive = true;
  const layer = $('#bug-layer');
  const bugs = Array.from({ length: reducedMotion() ? 3 : count }, () => {
    const el = document.createElement('button');
    el.className = 'bug';
    el.type = 'button';
    el.setAttribute('aria-label', 'Squash bug');
    el.textContent = pick(['🐛', '🪲', '🐞', '🦗']);
    layer.append(el);
    const b = { el, x: rand(0, innerWidth - 40), y: rand(innerHeight * 0.2, innerHeight - 60), a: rand(0, 6.28), alive: true };
    el.addEventListener('click', () => {
      if (!b.alive) return;
      b.alive = false; el.classList.add('squashed'); el.textContent = '💥';
      setTimeout(() => el.remove(), 600);
      if (bugs.every((x) => !x.alive)) { bugsActive = false; egg('bugs'); toast('All bugs squashed. Ship it.', { icon: '✅' }); }
    });
    return b;
  });
  current = bugs;
  const step = () => {
    for (const b of bugs) {
      if (!b.alive) continue;
      b.a += rand(-0.3, 0.3);
      b.x += Math.cos(b.a) * 1.4; b.y += Math.sin(b.a) * 1.4;
      if (b.x < 0 || b.x > innerWidth - 36) b.a = Math.PI - b.a;
      if (b.y < 60 || b.y > innerHeight - 40) b.a = -b.a;
      b.x = Math.max(0, Math.min(innerWidth - 36, b.x)); b.y = Math.max(60, Math.min(innerHeight - 40, b.y));
      b.el.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${b.a + Math.PI / 2}rad)`;
    }
    if (bugs.some((b) => b.alive)) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
export function clearBugs() { current.forEach((b) => (b.alive = false)); current = []; $('#bug-layer').replaceChildren(); bugsActive = false; }
