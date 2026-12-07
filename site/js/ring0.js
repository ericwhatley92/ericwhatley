// ring0.js: the page behind the page. POST screen, a cracktro with a WebAudio
// chiptune, a six-flag CTF verified by SHA-256, an 8-bit VM with a live hex
// editor, and Conway's Life in the background. Still zero dependencies.
import { $, html, toHTML, store, sleep, since, reducedMotion } from './utils.js';
import { CONFIG } from './data.js';

const calm = reducedMotion();

// Leaving a breadcrumb for the main site's egg ledger.
const eggs = store.get('eggs', []);
if (!eggs.includes('ring0')) store.set('eggs', [...eggs, 'ring0']);

const sha256 = async (s) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');

// ═══════════════════════════ stage 1: POST ═══════════════════════════
const POST = [
  'EW-BIOS (C) 1992-2026 Whatley Megatrends, Inc.  v0.1337',
  '',
  'CPU: Human Brain @ 1 caffeine/hr, 1 core, hyperthreading disabled (meetings)',
  'Memory Test: 640K OK  (ought to be enough for anybody)',
  '',
  'Detecting IDE Primary Master ...  CISSP',
  'Detecting IDE Primary Slave  ...  CISM',
  'Detecting IDE Secondary      ...  Security+ CE, PSM I',
  '',
  'Enabling A20 gate ........................ [ OK ]',
  'Loading GDT .............................. [ OK ]',
  'Setting CR0.PE ........................... [ OK ]',
  'Far jump to protected mode ............... [ OK ]',
  'Dropping CPL 3 → 0 ....................... [ !! ]',
  '',
  'WARNING: you are not supposed to be here.',
  'continuing anyway ...',
];

let stage = 'post';
async function post() {
  const out = $('#post-out');
  let skip = false;
  const s = () => { skip = true; };
  addEventListener('keydown', s, { once: true });
  addEventListener('pointerdown', s, { once: true });
  for (const line of POST) {
    if (skip || calm) break;
    out.textContent += line + '\n';
    await sleep(line ? 90 + Math.random() * 120 : 60);
  }
  removeEventListener('keydown', s); removeEventListener('pointerdown', s);
  if (!skip && !calm) await sleep(500);
  $('#post').hidden = true;
  calm ? enterRoot() : intro();
}

// ═══════════════════════════ stage 2: cracktro ═══════════════════════════
const SCROLL = '    ***  ERICWHATLEY.COM PRESENTS  ***  RING 0  ***  CRACKED BY NOBODY, WRITTEN BY AN AI (CLAUDE, HONEST), NO FRAMEWORKS WERE HARMED  ***  ' +
  'SIX FLAGS INSIDE. SHA-256 GUARDS EACH ONE. VIEW-SOURCE IS ALLOWED. ENCOURAGED, EVEN  ***  ' +
  'GREETZ TO PHRACK, 2600, THE DEF CON GOONS, CRYPTOPALS, OVERTHEWIRE AND EVERY ISSO WHO EVER SAID NO FOR A GOOD REASON  ***  ' +
  'PRESS ENTER  ***  PRESS M FOR MUSIC  ***  STILL HERE? RESPECT          ';

let demoRAF = 0;
function intro() {
  stage = 'intro';
  $('#intro').hidden = false;
  const c = $('#demo'), g = c.getContext('2d');
  let W, H;
  const size = () => { W = c.width = innerWidth; H = c.height = innerHeight; };
  size(); addEventListener('resize', size);

  const stars = Array.from({ length: 220 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() }));
  const LOGO = ['R', 'I', 'N', 'G', ' ', '0'];
  let off = 0;

  const frame = (t) => {
    const s = t / 1000;
    g.fillStyle = '#020403'; g.fillRect(0, 0, W, H);

    // starfield, perspective-projected
    for (const p of stars) {
      p.z -= 0.006; if (p.z <= 0.01) { p.z = 1; p.x = Math.random() * 2 - 1; p.y = Math.random() * 2 - 1; }
      const x = W / 2 + (p.x / p.z) * W * 0.5, y = H / 2 + (p.y / p.z) * H * 0.5, r = (1 - p.z) * 2.2;
      g.fillStyle = `rgba(200,255,220,${1 - p.z})`; g.fillRect(x, y, r, r);
    }

    // copper bars: the raster-interrupt look, minus the raster interrupt
    for (let i = 0; i < 6; i++) {
      const y = H * 0.5 + Math.sin(s * 1.6 + i * 0.55) * H * 0.28;
      const hue = (i * 50 + s * 40) % 360;
      const grd = g.createLinearGradient(0, y - 14, 0, y + 14);
      grd.addColorStop(0, `hsla(${hue},90%,20%,0)`); grd.addColorStop(0.5, `hsla(${hue},95%,62%,0.85)`); grd.addColorStop(1, `hsla(${hue},90%,20%,0)`);
      g.fillStyle = grd; g.fillRect(0, y - 14, W, 28);
    }

    // bouncing logo
    const fs = Math.min(W / 5, 150);
    g.font = `${fs}px VT323, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lw = fs * 0.55;
    LOGO.forEach((ch, i) => {
      const x = W / 2 + (i - 2.5) * lw;
      const y = H * 0.3 + Math.sin(s * 3 + i * 0.7) * fs * 0.18;
      g.fillStyle = '#000'; g.fillText(ch, x + 5, y + 5);
      g.fillStyle = `hsl(${(140 + i * 18 + s * 60) % 360},100%,62%)`; g.fillText(ch, x, y);
    });

    // sine scroller
    const sf = Math.max(22, Math.min(W / 22, 46));
    g.font = `${sf}px VT323, monospace`; g.textAlign = 'left';
    const cw = sf * 0.5;
    off = (off + 2.6) % (SCROLL.length * cw);
    for (let i = 0; i < SCROLL.length; i++) {
      const x = i * cw - off; if (x < -cw || x > W) continue;
      const y = H * 0.82 + Math.sin(x / 90 + s * 4) * sf * 0.7;
      g.fillStyle = `hsl(${(x / 3 + s * 120) % 360},100%,70%)`; g.fillText(SCROLL[i], x, y);
    }
    demoRAF = requestAnimationFrame(frame);
  };
  demoRAF = requestAnimationFrame(frame);
  $('#enter').focus();
}

// ═══════════════════════════ chiptune ═══════════════════════════
// Original tune: Am–F–C–G, square lead, triangle bass, noise hats. ~60 lines of synth.
let audio = null;
function music(onOff) {
  if (!onOff) { audio?.ctx.close(); audio = null; return; }
  const ctx = new AudioContext(), master = ctx.createGain();
  master.gain.value = 0.08; master.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, a) => (a[i] = Math.random() * 2 - 1));
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const blip = (type, freq, t, len, vol) => {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(v).connect(master); o.start(t); o.stop(t + len);
  };
  const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const lead = [76, 74, 72, 74, 76, 76, 76, null, 74, 74, 74, null, 76, 79, 79, null,
                76, 74, 72, 74, 76, 76, 76, 76, 74, 74, 76, 74, 72, null, null, null];
  const step = 0.125;
  let t0 = ctx.currentTime + 0.05, i = 0;
  const pump = () => {
    if (!audio) return;
    while (t0 < ctx.currentTime + 0.4) {
      const bar = Math.floor(i / 16) % 4, ch = chords[bar];
      blip('square', hz(ch[i % 3] + 12), t0, step * 0.9, 0.35);                // arpeggio
      if (i % 4 === 0) blip('triangle', hz(ch[0] - 12), t0, step * 3.6, 0.9);  // bass
      const n = lead[i % 32]; if (n && i % 64 >= 32) blip('square', hz(n), t0, step * 1.8, 0.4);
      if (i % 2 === 1) { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = noise; v.gain.value = 0.25; s.connect(v).connect(master); s.start(t0); }
      t0 += step; i++;
    }
    setTimeout(pump, 100);
  };
  audio = { ctx }; pump();
}
const toggleMusic = () => { music(!audio); $('#music').textContent = `[ M ] music: ${audio ? 'on' : 'off'}`; };

// ═══════════════════════════ stage 3: root ═══════════════════════════
function enterRoot() {
  if (stage === 'root') return;
  stage = 'root';
  cancelAnimationFrame(demoRAF);
  $('#intro').hidden = true;
  $('#root').hidden = false;
  document.body.classList.add('rooted');
  $('#uname').textContent = `Linux ring0 6.6.6-ew #1337 SMP PREEMPT_DYNAMIC ${new Date().toUTCString()} x86_64 GNU/Linux`;
  renderGauntlet(); vmInit(); proc(); life(); selfHash(); certInit();
  if (location.hash) $(location.hash)?.scrollIntoView();
}

// ═══════════════════════════ gauntlet ═══════════════════════════
const CHALS = [
  { id: '0x00', cat: 'warmup', name: 'view-source', pts: 50,
    hint: 'The oldest trick there is. Ctrl+U.',
    h: '2fcb2b8eb17f25b811b7c8e70ac8fe49992d75f265d6a32d817b079354df9414' },
  { id: '0x01', cat: 'web', name: 'what the server didn’t render', pts: 100,
    hint: 'The page is only the body of the response. curl -I https://ericwhatley.com/ring0',
    h: '796034e1e010c69ec721be4e11392deaebce37f75db19916a73a072bee7eb77a' },
  { id: '0x02', cat: 'crypto', name: 'single-byte xor', pts: 150,
    hint: 'Ciphertext (hex): 190b27246c2e036d2f036d282f036c2b32036d322a6f2e2f6f21. There are only 256 keys, and you know the plaintext starts with “EW{”.',
    h: 'bf73d38ce105800ba8db8e841d3953ff48f487311d5c55525642dffd7a1ff4d3' },
  { id: '0x03', cat: 'stego', name: 'nothing to see here', pts: 200,
    hint: 'Read /etc/motd below very carefully. Some characters take up no space at all. U+200B means 0, U+200C means 1, MSB first.',
    h: '3b458e1a9aa7f37abb07d72ab6b99a3b4ec5362879a099ef50546e1877d1c291' },
  { id: '0x04', cat: 'rev', name: 'flagd.bin', pts: 300,
    hint: 'Patch the binary in ./ew8 below. Or skip the patch and decrypt it by hand from the disassembly. Both count.',
    h: '633d002faeed92d99efd8aaa3d005ef91fa3538026cf5039be26209f7c10114d' },
  { id: '0x05', cat: 'osint', name: 'rules of engagement', pts: 100,
    hint: 'Before you report anything, read the site’s disclosure policy. RFC 9116 says where it lives.',
    h: '503f7a194695105b120281a7504f70ffea55e296601292d7a14cd884ad109752' },
];
const solved = new Set(store.get('ring0', []));
const markSolved = (id) => { solved.add(id); store.set('ring0', [...solved]); renderGauntlet(); };

function renderGauntlet() {
  $('#chals').innerHTML = toHTML(CHALS.map((c) => html`
    <li class="chal ${solved.has(c.id) ? 'done' : ''}">
      <div class="chal-head mono"><b>${c.id}</b> <span class="tag">${c.cat}</span> ${c.name} <span class="dim">${c.pts}pts</span>${solved.has(c.id) ? html` <span class="ok">[captured]</span>` : ''}</div>
      <details><summary class="mono dim">hint</summary><p>${c.hint}</p></details>
      ${solved.has(c.id) ? '' : html`<form class="flag mono" data-id="${c.id}" autocomplete="off">
        <input aria-label="Flag for ${c.id}" placeholder="EW{...}" spellcheck="false">
        <button class="key" type="submit">submit</button><span class="verdict" aria-live="polite"></span></form>`}
    </li>`));
  const n = solved.size, pts = CHALS.filter((c) => solved.has(c.id)).reduce((a, c) => a + c.pts, 0);
  $('#score').textContent = `${n}/6 · ${pts}/900 pts`;
  $('#bar').style.width = `${(n / 6) * 100}%`;
  $('#cert').hidden = n < 6;
}

document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form.flag'); if (!f) return;
  e.preventDefault();
  const c = CHALS.find((x) => x.id === f.dataset.id), v = f.querySelector('input').value.trim();
  const ok = (await sha256(v)) === c.h;
  const out = f.querySelector('.verdict');
  if (ok) markSolved(c.id);
  else { out.textContent = pick(['nope.', 'hash mismatch.', 'close? no idea. that’s the point of a hash.', 'EACCES']); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); }
});
const pick = (a) => a[(Math.random() * a.length) | 0];

// ═══════════════════════════ EW-8 VM ═══════════════════════════
const ROM = [3, 66, 2, 0, 16, 32, 32, 144, 33, 7, 64, 80, 20, 96, 4, 255, 40, 99, 41, 69, 87, 45, 56, 32, 114, 49, 110, 103, 48, 33, 33, 0, 7, 30, 43, 57, 110, 21, 51, 0, 22, 178, 236, 208, 228, 174, 201, 155, 196, 138, 164, 186];
const OPS = { 0x01: ['LDA', 1, '#'], 0x02: ['LDX', 1, '#'], 0x03: ['LDK', 1, '#'], 0x10: ['LDA', 1, ',X'], 0x20: ['XOR', 0], 0x21: ['ADDK', 1, '#'],
  0x30: ['OUT', 0], 0x40: ['INX', 0], 0x50: ['CPX', 1, '#'], 0x60: ['JNZ', 1, '@'], 0x61: ['JMP', 1, '@'], 0x90: ['NOP', 0], 0xff: ['HLT', 0] };
let mem = [...ROM], cpu;
const hx = (n) => n.toString(16).padStart(2, '0');
const resetCpu = () => (cpu = { pc: 0, a: 0, x: 0, k: 0, z: false, out: [], halted: false, steps: 0 });

function stepCpu() {
  if (cpu.halted) return;
  const op = mem[cpu.pc], arg = mem[(cpu.pc + 1) & 0xff] ?? 0, len = OPS[op] ? 1 + OPS[op][1] : 1;
  let next = cpu.pc + len;
  switch (op) {
    case 0x01: cpu.a = arg; break;
    case 0x02: cpu.x = arg; break;
    case 0x03: cpu.k = arg; break;
    case 0x10: cpu.a = mem[(arg + cpu.x) & 0xff] ?? 0; break;
    case 0x20: cpu.a ^= cpu.k; break;
    case 0x21: cpu.k = (cpu.k + arg) & 0xff; break;
    case 0x30: cpu.out.push(cpu.a); break;
    case 0x40: cpu.x = (cpu.x + 1) & 0xff; break;
    case 0x50: cpu.z = cpu.x === arg; break;
    case 0x60: if (!cpu.z) next = arg; break;
    case 0x61: next = arg; break;
    case 0x90: break;
    case 0xff: cpu.halted = true; next = cpu.pc; break;
    default: cpu.halted = true; cpu.fault = `SIGILL: illegal opcode 0x${hx(op ?? 0)} at 0x${hx(cpu.pc)}`;
  }
  cpu.pc = next & 0xff; cpu.steps++;
  if (cpu.pc >= mem.length && !cpu.halted) { cpu.halted = true; cpu.fault = `SIGSEGV: PC 0x${hx(cpu.pc)} ran off the end`; }
  if (cpu.steps > 5000 && !cpu.halted) { cpu.halted = true; cpu.fault = 'watchdog: 5000 steps, probably an infinite loop'; }
}

function disasm() {
  const lines = [];
  for (let pc = 0; pc < 0x10;) {
    const op = mem[pc], d = OPS[op];
    if (!d) { lines.push(`${hx(pc)}:  ${hx(op)}        .byte 0x${hx(op)}`); pc++; continue; }
    const [m, n, mode] = d, arg = mem[pc + 1];
    const operand = !n ? '' : mode === '#' ? `#0x${hx(arg)}` : mode === ',X' ? `0x${hx(arg)},X` : `0x${hx(arg)}`;
    const bytes = n ? `${hx(op)} ${hx(arg)}` : hx(op);
    const note = op === 0x90 && pc === 7 ? '   ; ← hmm. why is this here?' : op === 0x30 ? '   ; putchar(A)' : '';
    lines.push(`${hx(pc)}:  ${bytes.padEnd(8)}  ${m.padEnd(5)}${operand}${note}`);
    pc += 1 + n;
  }
  lines.push('10:  .ascii "(c)EW-8 r1ng0!!\\0"', '20:  .data  ; 20 bytes, encrypted');
  $('#disasm').textContent = lines.join('\n');
}

function renderHex() {
  const rows = [];
  for (let r = 0; r < mem.length; r += 16) {
    const bytes = mem.slice(r, r + 16);
    rows.push(html`<div class="hrow"><span class="dim">${hx(r).padStart(8, '0')}</span>
      <span class="hbytes">${bytes.map((b, i) => html`<input class="hb ${b !== ROM[r + i] ? 'patched' : ''}" data-i="${r + i}" value="${hx(b)}" maxlength="2" spellcheck="false" aria-label="byte 0x${hx(r + i)}">`)}</span>
      <span class="hascii">|${bytes.map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('')}|</span></div>`);
  }
  $('#hex').innerHTML = toHTML(rows);
}

function showCpu(extra = '') {
  const o = String.fromCharCode(...cpu.out);
  const regs = `PC=${hx(cpu.pc)} A=${hx(cpu.a)} X=${hx(cpu.x)} K=${hx(cpu.k)} Z=${+cpu.z} steps=${cpu.steps}`;
  $('#vm-out').textContent = `${regs}\nstdout: ${o || '(nothing)'}${cpu.fault ? '\n' + cpu.fault : ''}${extra}`;
  return o;
}

async function checkVmFlag(o) {
  const c = CHALS.find((x) => x.id === '0x04');
  if (!solved.has('0x04') && (await sha256(o)) === c.h) { markSolved('0x04'); $('#vm-out').textContent += '\n\n>> flag 0x04 captured. patch tuesday came early.'; }
}

function vmInit() {
  resetCpu(); renderHex(); disasm(); showCpu();
  $('#hex').addEventListener('input', (e) => {
    const el = e.target.closest('.hb'); if (!el) return;
    el.value = el.value.replace(/[^0-9a-f]/gi, '').toLowerCase();
    if (el.value.length === 2) {
      const i = +el.dataset.i; mem[i] = parseInt(el.value, 16);
      el.classList.toggle('patched', mem[i] !== ROM[i]);
      disasm(); resetCpu(); showCpu();
      el.parentElement.querySelector(`[data-i="${i + 1}"]`)?.focus();
    }
  });
  $('#hex').addEventListener('focusin', (e) => e.target.select?.());
  $('#vm-run').addEventListener('click', () => { resetCpu(); while (!cpu.halted) stepCpu(); checkVmFlag(showCpu()); });
  $('#vm-step').addEventListener('click', () => { if (cpu.halted) resetCpu(); stepCpu(); checkVmFlag(showCpu()); });
  $('#vm-reset').addEventListener('click', () => { mem = [...ROM]; renderHex(); disasm(); resetCpu(); showCpu(); });
}

// ═══════════════════════════ /proc/eric ═══════════════════════════
function proc() {
  const start = new Date(CONFIG.careerStart).getTime();
  const draw = () => {
    const up = Math.floor((Date.now() - start) / 1000), u = since(CONFIG.careerStart);
    const la = [1.37, 0.42, 0.69].map((n) => (n + Math.sin(Date.now() / 4000 + n) * 0.2).toFixed(2));
    $('#proc-out').textContent = [
      `Name:      ${CONFIG.name.toLowerCase().replace(' ', '_')}`,
      'State:     R (running, caffeinated)',
      `Uptime:    ${up.toLocaleString()} s in industry (${u.y}y ${u.m}m ${u.d}d)`,
      `LoadAvg:   ${la.join(' ')}   (team lead: always > 0)`,
      'Cpus:      1 human, SMT via delegation',
      'Flags:     cissp cism secplus_ce psm1 rmf stig ansible terraform powershell lua opsec no_tracking',
      'CapEff:    0000003fffffffff   (all of them, used responsibly)',
      'Seccomp:   2 (filter: needs a ticket)',
      'NoNewPrivs: 1',
      `Cwd:       ${CONFIG.location}`,
      'Clearance: [REDACTED]  (cat: permission denied, as is tradition)',
    ].join('\n');
  };
  draw(); setInterval(draw, 1000);
}

// ═══════════════════════════ Conway's Life ═══════════════════════════
function life() {
  const c = $('#life'), g = c.getContext('2d'), S = 10;
  let cols, rows, grid;
  const glider = (x, y) => [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]].forEach(([dx, dy]) => (grid[((y + dy) % rows) * cols + ((x + dx) % cols)] = 1));
  const size = () => {
    c.width = innerWidth; c.height = innerHeight;
    cols = Math.ceil(innerWidth / S); rows = Math.ceil(innerHeight / S);
    grid = new Uint8Array(cols * rows);
    for (let i = 0; i < 14; i++) glider((Math.random() * cols) | 0, (Math.random() * rows) | 0);
  };
  size(); addEventListener('resize', size);
  const tick = () => {
    const n = new Uint8Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      let k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
        if (dx || dy) k += grid[((y + dy + rows) % rows) * cols + ((x + dx + cols) % cols)];
      const i = y * cols + x; n[i] = k === 3 || (k === 2 && grid[i]) ? 1 : 0;
    }
    grid = n;
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = getComputedStyle(document.body).getPropertyValue('--life');
    for (let i = 0; i < grid.length; i++) if (grid[i]) g.fillRect((i % cols) * S, ((i / cols) | 0) * S, S - 1, S - 1);
  };
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('main > *, a, button, input')) return;
    glider((e.clientX / S) | 0, (e.clientY / S) | 0);
  });
  tick();
  if (!calm) setInterval(tick, 140);
}

// ═══════════════════════════ integrity flex ═══════════════════════════
async function selfHash() {
  try { $('#selfhash').textContent = await sha256(await (await fetch(location.pathname, { cache: 'no-store' })).text()); }
  catch { $('#selfhash').textContent = 'unavailable (and that is suspicious)'; }
}

// ═══════════════════════════ the certificate ═══════════════════════════
function certInit() {
  $('#cert-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const handle = $('#handle').value.trim().replace(/[^\w.\-@$!]/g, '').slice(0, 24) || 'anonymous';
    const proof = (await sha256(`${handle}:${[...solved].sort().join(',')}:ring0`)).slice(0, 16);
    const date = new Date().toISOString().slice(0, 10);
    const w = 52, row = (s = '') => `║ ${s.padEnd(w - 4)} ║`;
    $('#certificate').textContent = [
      `╔${'═'.repeat(w - 2)}╗`, row(), row('        CERTIFICATE OF RING 0 ACCESS'), row(),
      row(`  issued to:  ${handle}`), row(`  date:       ${date}`), row('  flags:      6/6  (900 pts)'), row(`  proof:      ${proof}`), row(),
      row('  This entity read the source, flipped the bits,'), row('  and asked the server what it wasn’t saying.'), row(),
      row('  signed,  root@ericwhatley.com'), `╚${'═'.repeat(w - 2)}╝`,
    ].join('\n');
    $('#certificate').hidden = false;
    const email = [...CONFIG.emailReversed].reverse().join('');
    const subject = encodeURIComponent(`ring0 pwned: ${handle} / ${proof}`);
    const m = $('#cert-mail');
    m.innerHTML = toHTML(html`Brag about it: <a href="mailto:${email}?subject=${subject}">mail the proof to Eric</a>. He reads every one.`);
    m.hidden = false;
  });
}

// ═══════════════════════════ input ═══════════════════════════
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let kpos = 0;
addEventListener('keydown', (e) => {
  if (stage === 'intro' && e.key === 'Enter') { e.preventDefault(); enterRoot(); }
  if (e.target.matches?.('input')) return;
  if (stage !== 'post' && e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey) toggleMusic();
  kpos = e.key === KONAMI[kpos] ? kpos + 1 : e.key === KONAMI[0] ? 1 : 0;
  if (kpos === KONAMI.length) { kpos = 0; document.body.classList.toggle('amber'); }
});
$('#enter').addEventListener('click', enterRoot);
$('#music').addEventListener('click', toggleMusic);

console.log('%cring 0. you know what you are doing. flags are EW{...}. good luck.', 'color:#4ef0a0;font:700 13px monospace');
post();
