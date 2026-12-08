// main.js — wires everything together.
import { $, $$, html, toHTML, sleep, rand, store, on, emit, toast, scramble, cycle, cyrb53, since, fmtMonth, reducedMotion, isPatchTuesday } from './utils.js';
import { CONFIG, ROLES_ROTATOR, EXPERIENCE, SKILL_PORTS, RECOMMENDATION } from './data.js';
import { CORE, BONUS, found, coreFound, egg, confetti, matrix, releaseBugs, clearBugs } from './eggs.js';
import { initTerminal, runCommand, termOpened } from './terminal.js';
import { patchTuesday, phishOrLegit, firewall } from './games.js';
import { renderPro } from './pro.js';

const isEng = () => document.documentElement.dataset.mode === 'eng';

// ═══ <x-redact> — a custom element. Hover/focus/tap to declassify. ═══════════
const declassified = new Set();
customElements.define('x-redact', class extends HTMLElement {
  connectedCallback() {
    this.tabIndex = 0;
    this.setAttribute('role', 'button');
    this.setAttribute('aria-label', 'Redacted. Activate to reveal.');
    const reveal = () => {
      if (this.hasAttribute('open')) return;
      this.setAttribute('open', '');
      this.setAttribute('aria-label', this.textContent);
      declassified.add(this);
      if (declassified.size === $$('x-redact').length) egg('redact');
    };
    this.addEventListener('mouseenter', reveal);
    this.addEventListener('focus', reveal);
    this.addEventListener('click', reveal);
  }
});

// ═══ favicon drawn on a canvas — it changes when you leave the tab ═══════════
function favicon(state = 'on') {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = state === 'on' ? '#4ef0a0' : '#ffb454';
  x.beginPath(); x.moveTo(32, 4); x.lineTo(58, 14); x.quadraticCurveTo(58, 46, 32, 60); x.quadraticCurveTo(6, 46, 6, 14); x.closePath(); x.fill();
  x.fillStyle = '#0a0e0c'; x.font = 'bold 24px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(state === 'on' ? 'ew' : 'zz', 32, 33);
  $('#favicon').href = c.toDataURL();
}

// ═══ theme ═══════════════════════════════════════════════════════════════════
function setTheme(t, fromUser = false) {
  document.documentElement.dataset.theme = t;
  $('#theme-btn').textContent = t === 'dark' ? '☾' : '☀';
  syncThemeColor();
  store.set('theme', t);
  if (fromUser && t === 'light' && isEng()) {
    toast('Warning: light mode attracts bugs.', { icon: '💡', kind: 'warn' });
    setTimeout(() => releaseBugs(), 700);
  } else if (t === 'dark') clearBugs();
}
// the browser chrome color follows both the theme and the view
const syncThemeColor = () => {
  const r = document.documentElement.dataset;
  $('meta[name="theme-color"]').content = r.theme === 'light' ? (r.mode === 'eng' ? '#f4f1ea' : '#f7f7f5') : (r.mode === 'eng' ? '#0a0e0c' : '#0b1016');
};
// mode.js already applied the saved/system theme before paint; adopt it
const initialTheme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
on('theme:toggle', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', true));

// ═══ boot sequence — a generator yields lines; skip with any key ═════════════
function* bootLines(switching) {
  const u = since(CONFIG.careerStart);
  if (switching) yield '> professional view suspended. Entering engineering mode…', yield '';
  yield 'EW-BIOS v2.6.0  (c) Eric Whatley';
  yield 'Memory test: 640K ought to be enough for anybody ... OK';
  yield `Detecting experience ... ${u.y} years found`;
  yield 'Loading kernel module eric.ko ................ [ OK ]';
  yield 'Applying STIG baseline ...................... [ OK ]';
  yield 'Running SCAP scan ............. 100% compliant [ OK ]';
  yield 'Mounting /dev/coffee ......................... [ OK ]';
  yield 'Starting ollama.service on :11434 ............ [ OK ]';
  yield 'Dropping privileges to guest ................. [ OK ]';
  yield '';
  yield 'Welcome. Press ` at any time for a shell.';
}
async function boot({ force = false } = {}) {
  if (reducedMotion()) return;
  try { if (sessionStorage.getItem('ew:booted') && !force) return; sessionStorage.setItem('ew:booted', '1'); } catch { if (!force) return; }
  const el = $('#boot'), log = $('#boot-log');
  log.textContent = ''; el.classList.remove('out');
  el.hidden = false;
  let skip = false;
  const done = () => { skip = true; };
  addEventListener('keydown', done, { once: true });
  el.addEventListener('pointerdown', done, { once: true });
  for (const line of bootLines(force)) {
    if (skip) break;
    log.textContent += line + '\n';
    await sleep(line.includes('[ OK ]') ? rand(90, 200) : 160);
  }
  if (!skip) await sleep(450);
  removeEventListener('keydown', done);
  el.classList.add('out');
  await sleep(400);
  el.hidden = true;
}

// ═══ hero: role typewriter driven by an infinite generator ═══════════════════
async function typewriter(el, phrases) {
  if (reducedMotion()) { el.textContent = phrases[0]; return; }
  for (const phrase of cycle(phrases)) {
    for (let i = 1; i <= phrase.length; i++) { el.textContent = phrase.slice(0, i); await sleep(rand(28, 62)); }
    await sleep(1900);
    for (let i = phrase.length; i >= 0; i--) { el.textContent = phrase.slice(0, i); await sleep(16); }
    await sleep(250);
  }
}

// ═══ hero: network canvas. Nodes, links, and the occasional blocked threat. ══
function network() {
  const cvs = $('#net'), ctx = cvs.getContext('2d');
  let W, H, nodes = [], packets = [], mouse = { x: -999, y: -999 }, visible = true;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const resize = () => {
    const r = cvs.getBoundingClientRect(); W = r.width; H = r.height;
    cvs.width = W * devicePixelRatio; cvs.height = H * devicePixelRatio;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    const n = Math.round(Math.min(70, (W * H) / 16000));
    nodes = Array.from({ length: n }, () => ({ x: rand(0, W), y: rand(0, H), vx: rand(-0.15, 0.15), vy: rand(-0.15, 0.15) }));
  };
  resize(); addEventListener('resize', resize);
  cvs.parentElement.addEventListener('pointermove', (e) => { const r = cvs.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; });
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(cvs);
  const LINK = 130;
  const tick = () => {
    requestAnimationFrame(tick);
    if (!visible) return;
    const accent = css('--accent'), line = css('--net-line'), danger = css('--danger');
    ctx.clearRect(0, 0, W, H);
    for (const n of nodes) {
      if (!reducedMotion()) { n.x += n.vx; n.y += n.vy; }
      if (n.x < 0 || n.x > W) n.vx *= -1;
      if (n.y < 0 || n.y > H) n.vy *= -1;
      const dm = Math.hypot(n.x - mouse.x, n.y - mouse.y);
      if (dm < 120) { n.x += (n.x - mouse.x) / dm; n.y += (n.y - mouse.y) / dm; } // nodes shy away from the cursor
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < LINK) { ctx.strokeStyle = line; ctx.globalAlpha = 1 - d / LINK; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    for (const n of nodes) { ctx.fillStyle = accent; ctx.globalAlpha = 0.55; ctx.fillRect(n.x - 1.5, n.y - 1.5, 3, 3); }
    // packets hop between linked nodes; ~1 in 6 is hostile and gets "blocked"
    if (!reducedMotion() && packets.length < 6 && Math.random() < 0.04 && nodes.length > 1) {
      const a = nodes[(Math.random() * nodes.length) | 0];
      const near = nodes.filter((b) => b !== a && Math.hypot(a.x - b.x, a.y - b.y) < LINK);
      if (near.length) packets.push({ a, b: near[(Math.random() * near.length) | 0], t: 0, bad: Math.random() < 0.17 });
    }
    packets = packets.filter((p) => {
      p.t += 0.012;
      const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
      if (p.bad && p.t > 0.55) { ctx.strokeStyle = danger; ctx.globalAlpha = 1 - (p.t - 0.55) * 4; ctx.beginPath(); ctx.arc(x, y, 4 + (p.t - 0.55) * 40, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; return p.t < 0.8; }
      ctx.fillStyle = p.bad ? danger : accent; ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
      return p.t < 1;
    });
    ctx.globalAlpha = 1;
  };
  tick();
}

// ═══ experience as a git log ═════════════════════════════════════════════════
function renderLog() {
  const ol = $('#gitlog');
  const branchColor = { radiance: 'b1', forcepoint: 'b2', northrop: 'b3', saic: 'b4', palco: 'b5' };
  ol.innerHTML = toHTML(EXPERIENCE.map((r, i) => {
    const sha = cyrb53(r.title + r.company).toString(16).padStart(14, '0');
    const prev = EXPERIENCE[i + 1];
    const merge = prev && prev.branch !== r.branch && r.branch === 'radiance' && EXPERIENCE.slice(i + 1).some((x) => x.branch === 'radiance');
    return html`
    <li class="commit ${branchColor[r.branch]}" data-tags="${r.tags.join(' ')}">
      <div class="graph"><span class="node"></span></div>
      <button class="commit-head" type="button" aria-expanded="false">
        <span class="sha mono">${sha.slice(0, 7)}</span>
        <span class="refs mono">${i === 0 ? html`<span class="ref head">HEAD -&gt; main</span>` : ''}<span class="ref">${r.branch}</span>${merge ? html`<span class="ref merge">merge: welcome back</span>` : ''}</span>
        <span class="msg">${r.title}</span>
        <span class="meta mono">${r.company} · ${fmtMonth(r.start)} – ${fmtMonth(r.end)}</span>
        <span class="summary">${r.summary}</span>
        <span class="stat mono"><span class="add">+${r.projects.length * 37 + r.projects.reduce((n, p) => n + p.tech.length, 0) * 11}</span> <span class="del">−${(cyrb53(r.title) % 90) + 10}</span> · ${r.projects.length} files changed</span>
      </button>
      ${r.game ? html`<a class="job-game mono" href="/career?game=${r.game.id}">▶ play the game for this job: ${r.game.icon} ${r.game.title}</a>` : ''}
      <div class="diff mono" hidden>
        <div class="diff-file">diff --git a/career b/career</div>
        ${r.projects.map((p) => html`
          <div class="hunk">@@ ${p.name} @@</div>
          <div class="add-line">+ ${p.did}</div>
          <div class="tech">${p.tech.map((t) => html`<span class="tag">${t}</span>`)}</div>`)}
      </div>
    </li>`;
  }));
  ol.addEventListener('click', (e) => {
    const head = e.target.closest('.commit-head'); if (!head) return;
    const diff = head.parentElement.querySelector('.diff'), open = diff.hidden;
    diff.hidden = !open; head.setAttribute('aria-expanded', open);
    head.parentElement.classList.toggle('open', open);
  });
  $$('[data-filter]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-filter]').forEach((x) => x.classList.toggle('on', x === b));
    const f = b.dataset.filter;
    $$('.commit', ol).forEach((li) => li.classList.toggle('dim', f !== 'all' && !li.dataset.tags.split(' ').includes(f)));
  }));
  // open the first commit by default, or the one ?job=<n> asks for (career games link back here)
  const job = Number(new URLSearchParams(location.search).get('job'));
  const heads = $$('.commit-head', ol), pickHead = Number.isInteger(job) && heads[job] ? heads[job] : heads[0];
  pickHead.click();
  if (pickHead !== heads[0]) setTimeout(() => pickHead.scrollIntoView({ block: 'start' }), 300);
}

// ═══ skills as an nmap scan, typed out when it scrolls into view ═════════════
function renderNmap() {
  const box = $('#nmap');
  let ran = false;
  const run = async () => {
    if (ran) return; ran = true;
    const add = (h) => { const d = document.createElement('div'); d.innerHTML = toHTML(h); box.append(d); return d; };
    add(html`<span class="t-dim">Starting Nmap 7.95 ( https://nmap.org ) at ${new Date().toISOString().slice(0, 16).replace('T', ' ')}</span>`);
    add(html`Nmap scan report for <span class="t-accent">ericwhatley.com</span> (127.0.0.1)`);
    add(html`<span class="t-dim">Host is up (0.0012s latency). Not shown: 65525 filtered ports</span>`);
    add(html`<div class="nm-row nm-head"><span>PORT</span><span>STATE</span><span>SERVICE</span><span>VERSION</span></div>`);
    for (const p of SKILL_PORTS) {
      await sleep(reducedMotion() ? 0 : 110);
      const row = add(html`<button type="button" class="nm-row" aria-expanded="false"><span class="t-warn">${p.port}</span><span class="t-ok">open</span><span>${p.service}</span><span>${p.label}</span></button>
        <div class="nm-detail" hidden>${p.items.map((i) => html`<span class="tag">${i}</span>`)}</div>`);
      const btn = $('button', row), det = $('.nm-detail', row);
      btn.addEventListener('click', () => { det.hidden = !det.hidden; btn.setAttribute('aria-expanded', !det.hidden); });
    }
    await sleep(200);
    add(html`<span class="t-dim">Service detection performed. 1 human scanned in 0.42 seconds.</span>`);
    add(html`<span class="t-accent">Recommendation:</span> hire.`);
    $('.nm-row:not(.nm-head)', box)?.click();
  };
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { run(); o.disconnect(); } }, { threshold: 0.2 }).observe(box);
}

// ═══ recommendation excerpts ═════════════════════════════════════════════════
function renderRec() {
  let i = 0;
  const q = $('#rec-quote'), idx = $('#rec-idx');
  const show = () => { scramble(q, `“${RECOMMENDATION.quotes[i]}”`, { duration: 600 }); idx.textContent = `${i + 1}/${RECOMMENDATION.quotes.length}`; };
  $('#rec-next').addEventListener('click', () => { i = (i + 1) % RECOMMENDATION.quotes.length; show(); });
  q.textContent = `“${RECOMMENDATION.quotes[0]}”`; idx.textContent = `1/${RECOMMENDATION.quotes.length}`;
}

// ═══ arcade: lazy-mount games, pause when you leave ══════════════════════════
const GAMES = { patch: patchTuesday, phish: phishOrLegit, firewall };
const mounted = {};
function showGame(name, scroll = false) {
  $$('.tab').forEach((t) => t.setAttribute('aria-selected', t.dataset.game === name));
  for (const k of Object.keys(GAMES)) {
    const panel = $(`#game-${k}`);
    if (k !== name) { panel.hidden = true; mounted[k]?.stop?.(); }
  }
  const panel = $(`#game-${name}`);
  panel.hidden = false;
  mounted[name] ??= GAMES[name](panel);   // ??= : mount exactly once
  if (scroll) $('#arcade').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
}
function initArcade() {
  $$('.tab').forEach((t) => t.addEventListener('click', () => showGame(t.dataset.game)));
  // /games links here with ?game=phish#arcade: open that game instead of the first one
  const wanted = new URLSearchParams(location.search).get('game'), first = GAMES[wanted] ? wanted : 'patch';
  if (first !== 'patch') showGame(first);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { showGame(first); o.disconnect(); } }, { rootMargin: '200px' }).observe($('#arcade'));
  // stop games when the arcade scrolls out of view — nobody likes losing off-screen
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) Object.values(mounted).forEach((g) => g.stop?.()); }).observe($('#arcade'));
  on('play', (g) => { closeTerm(); showGame(g, true); });
}

// ═══ terminal ════════════════════════════════════════════════════════════════
const openTerm = () => { const t = $('#terminal'); t.hidden = false; requestAnimationFrame(() => t.classList.add('in')); $('#term-input').focus(); termOpened(); };
const closeTerm = () => { const t = $('#terminal'); t.classList.remove('in'); setTimeout(() => (t.hidden = true), 200); };
const termOpen = () => !$('#terminal').hidden;

// ═══ eggs UI ═════════════════════════════════════════════════════════════════
function renderEggs() {
  const n = coreFound(), item = (e) => found.has(e.id)
    ? html`<li class="got">🥚 <b>${e.name}</b></li>`
    : html`<li>·· <span class="t-dim">${e.hint}</span></li>`;
  $('#egg-count span').textContent = n;
  $('#egg-progress').textContent = `${n}/${CORE.length}`;
  $('#egg-total').textContent = CORE.length;
  $('#egg-list').innerHTML = toHTML(html`${CORE.map(item)}
    <li class="egg-sub">bonus · depends on when you visit · not needed for the certificate</li>${BONUS.map(item)}
    <li class="egg-sub">${n === CORE.length ? html`🏆 <a href="/certificate">Print your certificate</a>` : html`find all ${CORE.length} and a certificate unlocks`}</li>`);
}

// ═══ keyboard: konami, "hire", backtick ═════════════════════════════════════
function keyboard() {
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let seq = [], typed = '';
  addEventListener('keydown', (e) => {
    const inField = e.target.closest?.('input, textarea, [contenteditable]');
    if ((e.key === '`' || e.key === '~') && !inField) {
      e.preventDefault();
      // the shell is an engineering-mode thing; summoning it from the professional view switches modes
      if (!isEng()) { setMode('eng').then(openTerm); return; }
      termOpen() ? closeTerm() : openTerm(); return;
    }
    if (e.key === '`' && e.target.id === 'term-input') { e.preventDefault(); closeTerm(); return; }
    if (inField || !isEng()) return;
    seq = [...seq, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-KONAMI.length);
    if (seq.join() === KONAMI.join()) { egg('konami'); toast('God mode enabled. Infinite PTO granted (not really).', { icon: '🎮' }); matrix(5500); seq = []; }
    if (e.key.length === 1) {
      typed = (typed + e.key.toLowerCase()).slice(-4);
      if (typed === 'hire') { egg('hire'); emit('hire'); typed = ''; }
    }
  });
}

// ═══ cookie banner whose Accept button runs away ═════════════════════════════
function cookieBanner() {
  if (store.get('cookie')) return;
  const box = $('#cookie'), acc = $('#cookie-accept');
  let dodges = 0, justDodged = false;
  setTimeout(() => { box.hidden = false; requestAnimationFrame(() => box.classList.add('in')); }, 5000);
  const close = (v) => { store.set('cookie', v); box.classList.remove('in'); setTimeout(() => (box.hidden = true), 300); };
  const dodge = (limit) => {
    if (dodges >= limit) return;
    dodges++; justDodged = true;
    const r = box.getBoundingClientRect();
    acc.style.transform = `translate(${rand(-r.width * 0.3, r.width * 0.2)}px, ${rand(-60, -10)}px) rotate(${rand(-8, 8)}deg)`;
    if (dodges === limit) acc.textContent = 'ok fine, click me';
  };
  acc.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && dodge(5));
  acc.addEventListener('pointerdown', (e) => e.pointerType !== 'mouse' && dodge(3));
  acc.addEventListener('click', () => {
    if (justDodged && dodges < 5 && acc.textContent !== 'ok fine, click me') { justDodged = false; return; } // keyboard users never dodge, so they get straight through
    egg('cookie'); toast('Accepted. Your cookie has been stored nowhere. 🍪', { icon: '✔' }); close('accepted');
  });
  $('#cookie-decline').addEventListener('click', () => { toast('Respect.', { icon: '👍' }); close('declined'); });
}

// ═══ small pranks ════════════════════════════════════════════════════════════
function pranks() {
  // copy → DLP "alert"
  document.addEventListener('copy', (e) => {
    const sel = String(getSelection());
    if (!isEng() || sel.length < 40 || e.target.closest?.('#terminal')) return;
    e.clipboardData.setData('text/plain', `${sel}\n\n— via ericwhatley.com`);
    e.preventDefault();
    toast('DLP alert: data exfiltration detected… and approved. Attribution added.', { icon: '📋' });
  });
  // tab visibility → title + favicon
  const title = document.title;
  let locked = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && isEng()) { locked = true; document.title = '🔒 Session locked · come back'; favicon('off'); }
    else if (!document.hidden && locked) { locked = false; document.title = '🔓 Welcome back'; favicon('on'); setTimeout(() => (document.title = title), 1800); }
  });
  // logo ×7 → dev mode
  let clicks = 0, timer;
  $('#logo').addEventListener('click', () => {
    clearTimeout(timer); timer = setTimeout(() => (clicks = 0), 1500);
    if (!isEng()) { clicks = 0; scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); return; }
    if (++clicks === 7) {
      clicks = 0;
      const on = document.body.classList.toggle('devmode');
      if (on) { egg('devmode'); toast('Dev mode: every box outlined. Click the logo 7× again to exit.', { icon: '🧰' }); }
    } else if (clicks === 1) {
      scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
      // phones can't hover, so a tap shows the logo's tooltip for a moment
      $('#logo').classList.add('quip'); setTimeout(() => $('#logo').classList.remove('quip'), 2600);
    }
  });
}

// ═══ console: ASCII art and an `eric` object you can call ANY method on ══════
function consoleEasterEgg() {
  const art = String.raw`
   ___     _      __      ____         __  __
  / _ \___(_)___ | | /| / / /  ___ _ _/ /_/ /__ __ __
 /  __/ __/ / __/| |/ |/ / _ \/ _ \`/ __/ / -_) // /
 \___/_/ /_/\__/ |__/|__/_//_/\_,_/\__/_/\__/\_, /
                                            /___/`;
  console.log(`%c${art}`, 'color:#4ef0a0;font-family:monospace');
  console.log('%cHey, you opened the console. Respect.', 'font:600 14px system-ui;color:#ffb454');
  console.log('%cTry: eric.hire()  ·  eric.skills()  ·  eric.canYou("anything")  ·  or literally any method name.', 'color:#8aa096');
  console.log('%c// 0x2f72696e6730', 'color:#2b3a33;font-family:monospace');
  console.log('%cIf someone told you to paste code here, that is social engineering. Close this tab and tell your ISSO.', 'color:#ff5d6c');
  const real = {
    hire() { egg('console'); emit('hire'); return '✔ Excellent decision. Scrolling to contact…'; },
    skills() { egg('console'); console.table(SKILL_PORTS.map((p) => ({ port: p.port, area: p.label, top: p.items.slice(0, 4).join(', ') }))); return 'and more.'; },
    experience() { egg('console'); console.table(EXPERIENCE.map((r) => ({ title: r.title, company: r.company, from: r.start, to: r.end ?? 'now' }))); return 'git log for details'; },
    terminal() { openTerm(); return 'opened.'; },
  };
  const eric = new Proxy(real, {
    get(t, p) {
      if (typeof p === 'symbol' || p === 'then' || p === 'toJSON' || p === 'constructor') return undefined;
      if (Object.hasOwn(t, p)) return t[p];
      // Every other method exists. It just answers honestly.
      return (...args) => { egg('console'); return `eric.${p}(${args.map((a) => JSON.stringify(a)).join(', ')}) → probably yes. Ask him: run eric.hire()`; };
    },
    has: () => true,   // 'anything' in eric === true
  });
  Object.defineProperty(window, 'eric', { value: eric, configurable: false });
  Object.defineProperty(window, 'sudo', { get() { egg('console'); console.log('%cguest is not in the sudoers file. This incident will be reported.', 'color:#ff5d6c'); return '🚨'; } });
}

// ═══ footer: hash this page's own source with WebCrypto ══════════════════════
async function integrity() {
  const el = $('#integrity');
  try {
    const src = await (await fetch(location.pathname, { cache: 'no-store' })).arrayBuffer();
    const buf = await crypto.subtle.digest('SHA-256', src);
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    el.textContent = `sha256(index.html): ${hex.slice(0, 12)}…`;
    el.title = hex;
  } catch { el.textContent = 'sha256: unavailable (trust me)'; }
}

// ═══ scroll progress, styled as a scan ═══════════════════════════════════════
function scanBar() {
  const fill = $('.scan-fill'), label = $('.scan-label');
  const f = () => {
    const p = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    fill.style.transform = `scaleX(${p})`;
    label.textContent = p > 0.995 ? 'scan complete · 0 vulns' : `scan ${Math.round(p * 100)}%`;
    $('#nav').classList.toggle('scrolled', scrollY > 10);
  };
  addEventListener('scroll', f, { passive: true }); f();
}

// ═══ rm -rf / theatrics ══════════════════════════════════════════════════════
on('rmrf:start', () => document.body.classList.add('deleting'));
on('rmrf:restore', () => { document.body.classList.remove('deleting'); document.body.classList.add('restored'); setTimeout(() => document.body.classList.remove('restored'), 1200); });
on('hire', () => { confetti(); closeTerm(); setTimeout(() => $(isEng() ? '#contact' : '#p-contact').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' }), 300); });
on('terminal:close', closeTerm);
on('egg', renderEggs);

// ═══ contact ═════════════════════════════════════════════════════════════════
function contact() {
  const email = () => [...CONFIG.emailReversed].reverse().join('');
  $$('[data-reveal-email]').forEach((btn) => btn.addEventListener('click', async () => {
    const link = $(btn.dataset.revealEmail);
    btn.hidden = true; link.hidden = false;
    if ('scrambleEmail' in btn.dataset) await scramble(link, email(), { duration: 900 });
    else link.textContent = email();
    link.href = `mailto:${email()}`;
    link.focus();
  }));
  $$('[data-cfg-link]').forEach((a) => {
    const url = CONFIG[a.dataset.cfgLink];
    if (url) Object.assign(a, { href: url, hidden: false });
  });
}

// ═══ two views: professional (default) and engineering ═══════════════════════
// Engineering mode's code (canvas, games, observers, pranks) starts the first
// time you enter it, so the professional view never pays for it.
let engStarted = false, heroStarted = false;
function startEng() {
  if (engStarted) return; engStarted = true;
  if (isPatchTuesday()) { toast('It’s Patch Tuesday. Patch Tuesday scores are worth 1.5× today.', { icon: '🩹', ms: 5000 }); egg('patchday'); }
  renderLog(); renderNmap(); renderRec(); initArcade(); network(); cookieBanner(); integrity();
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { scramble(e.target); io.unobserve(e.target); } }), { threshold: 0.6 });
  $$('h2[data-scramble]').forEach((h) => io.observe(h));
}
function startEngHero() {
  if (heroStarted) return; heroStarted = true;
  heroWords.forEach((s, i) => setTimeout(() => scramble(s, s.dataset.text, { duration: 900 }), i * 150));
  typewriter($('#role'), ROLES_ROTATOR);
}
async function setMode(m) {
  const root = document.documentElement;
  if (root.dataset.mode === m) return;
  root.dataset.mode = m;
  store.set('mode', m);
  // keep the URL shareable: ?view=engineering links straight to this view
  const url = new URL(location.href);
  m === 'eng' ? url.searchParams.set('view', 'engineering') : url.searchParams.delete('view');
  history.replaceState(null, '', url);
  syncThemeColor();
  scrollTo({ top: 0, behavior: 'auto' });
  if (m === 'eng') {
    startEng();
    await boot({ force: true });
    startEngHero();
    toast('Engineering mode. Press ` for a shell, or "pro" in the nav to go back.', { icon: '>_', ms: 4200 });
  } else {
    closeTerm(); clearBugs(); document.body.classList.remove('devmode');
    toast('Professional view.', { icon: '✔', ms: 2000 });
  }
}
on('mode', setMode);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-set-mode]');
  if (b) setMode(b.dataset.setMode);
});

// ═══ go ══════════════════════════════════════════════════════════════════════
setTheme(initialTheme);
favicon('on');
$('#year').textContent = new Date().getFullYear();
const u = since(CONFIG.careerStart);
$('#uptime').textContent = `${u.y}y ${u.m}m`;
$('#uptime').title = `${u.y} years, ${u.m} months, ${u.d} days of uptime since Feb 2016`;

renderPro(); renderEggs();
const pageTitle = document.title;
document.addEventListener('visibilitychange', () => {
  if (document.hidden && isEng()) document.title = 'come back, the build is failing';
  else document.title = pageTitle;
});
initTerminal(); keyboard(); pranks(); consoleEasterEgg(); scanBar(); contact();

$('#term-btn').addEventListener('click', () => (termOpen() ? closeTerm() : openTerm()));
$$('[data-open-term]').forEach((b) => b.addEventListener('click', openTerm));
$('.term-close').addEventListener('click', closeTerm);
$('#theme-btn').addEventListener('click', () => emit('theme:toggle'));
$('#egg-count').addEventListener('click', () => { $('.eggs-panel').open = true; $('#hood').scrollIntoView({ behavior: 'smooth' }); });

const heroWords = $$('.hero-name [data-scramble]');
heroWords.forEach((s) => (s.dataset.text = s.textContent));
heroWords.forEach((s) => s.addEventListener('mouseenter', () => scramble(s, s.dataset.text, { duration: 400 })));

if (isEng()) {
  startEng();
  boot().then(() => {
    startEngHero();
    if (new URLSearchParams(location.search).get('run') === 'snake') { openTerm(); runCommand('snake'); }
  });
}
