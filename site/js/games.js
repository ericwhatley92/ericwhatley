// games.js — three mini-games. Each exports a factory: mount(root) -> { start, stop }.
import { $, $$, html, toHTML, rand, pick, store, clamp, toast, isPatchTuesday } from './utils.js';
import { egg, confetti } from './eggs.js';

const best = (k) => store.get('best:' + k, 0);
const saveBest = (k, v) => { const b = best(k); if (v > b) { store.set('best:' + k, v); return true; } return false; };

function overlay(root, { title, body, button, onStart }) {
  let ov = $('.g-overlay', root);
  if (!ov) { ov = document.createElement('div'); ov.className = 'g-overlay'; root.append(ov); }
  ov.innerHTML = toHTML(html`<div class="g-card"><h3>${title}</h3><p>${body}</p><button class="btn btn-primary" type="button">${button}</button></div>`);
  ov.hidden = false;
  const btn = $('button', ov);
  btn.addEventListener('click', () => { ov.hidden = true; onStart(); }, { once: true });
  return btn;
}

// ═══════════════════════════════════════════════════════════
//  1. PATCH TUESDAY — whack-a-mole, but with CVEs.
// ═══════════════════════════════════════════════════════════
const HOSTS = ['web-01', 'web-02', 'db-01', 'jenkins', 'graylog', 'k8s-node1', 'k8s-node2', 'bastion', 'sonarqube', 'nexus', 'dc-01', 'ollama'];
const SEV = [
  { k: 'low', pts: 10, ttl: 4200, w: 3 },
  { k: 'med', pts: 20, ttl: 3400, w: 3 },
  { k: 'high', pts: 35, ttl: 2600, w: 2 },
  { k: 'crit', pts: 60, ttl: 1900, w: 1 },
  { k: 'fp', pts: -15, ttl: 2600, w: 1.4 },  // false positive: should've been VEX'd, not patched
];
const weighted = () => { const tot = SEV.reduce((s, x) => s + x.w, 0); let r = Math.random() * tot; return SEV.find((s) => (r -= s.w) < 0); };
const cve = () => `CVE-2026-${String((Math.random() * 49999 + 10000) | 0)}`;

export function patchTuesday(root) {
  root.innerHTML = toHTML(html`
    <div class="g-hud"><span>Score <b data-score>0</b></span><span>Time <b data-time>30</b>s</span><span>POA&amp;Ms <b data-poam>0</b></span><span class="g-best">Best <b data-best>${best('patch')}</b></span></div>
    <div class="pt-grid">${HOSTS.map((h) => html`<button class="pt-host" type="button" data-host="${h}"><span class="pt-name">${h}</span><span class="pt-vuln"></span><span class="pt-ring"></span></button>`)}</div>
    <p class="g-legend"><span class="sev low">low</span><span class="sev med">med</span><span class="sev high">high</span><span class="sev crit">crit</span><span class="sev fp">false positive — don't patch, annotate!</span></p>`);
  const tiles = $$('.pt-host', root);
  const state = new WeakMap();  // tile -> active vuln. WeakMap: GC-friendly metadata without polluting the DOM.
  let score, poam, timeLeft, running = false, spawnT, clockT, raf;

  const setHud = () => { $('[data-score]', root).textContent = score; $('[data-poam]', root).textContent = poam; $('[data-time]', root).textContent = timeLeft; };
  const clear = (t) => { state.delete(t); t.className = 'pt-host'; $('.pt-vuln', t).textContent = ''; };

  function spawn() {
    if (!running) return;
    const free = tiles.filter((t) => !state.has(t));
    if (free.length) {
      const t = pick(free), s = weighted();
      const speed = 1 - (30 - timeLeft) / 60; // things get faster
      const ttl = s.ttl * Math.max(0.55, speed);
      state.set(t, { s, born: performance.now(), ttl });
      t.className = `pt-host on ${s.k}`;
      $('.pt-vuln', t).textContent = s.k === 'fp' ? 'FP?' : cve();
    }
    spawnT = setTimeout(spawn, rand(380, 820) * Math.max(0.5, 1 - (30 - timeLeft) / 50));
  }

  function loop(now) {
    for (const t of tiles) {
      const v = state.get(t); if (!v) continue;
      const p = (now - v.born) / v.ttl;
      t.style.setProperty('--p', Math.min(1, p));
      if (p >= 1) {
        clear(t);
        if (v.s.k !== 'fp') { poam++; t.classList.add('exploited'); setTimeout(() => t.classList.remove('exploited'), 450); }
        setHud();
      }
    }
    if (running) raf = requestAnimationFrame(loop);
  }

  root.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('.pt-host'); if (!t || !running) return;
    const v = state.get(t); if (!v) return;
    const pts = v.s.pts > 0 && isPatchTuesday() ? Math.round(v.s.pts * 1.5) : v.s.pts;   // patch day bonus
    score = Math.max(0, score + pts);
    const pop = document.createElement('span');
    pop.className = 'pt-pop' + (pts < 0 ? ' neg' : '');
    pop.textContent = pts < 0 ? `${pts} (should've VEX'd it)` : `+${pts}`;
    t.append(pop); setTimeout(() => pop.remove(), 700);
    clear(t); t.classList.add('patched'); setTimeout(() => t.classList.remove('patched'), 250);
    setHud();
  });

  function end() {
    running = false; clearTimeout(spawnT); clearInterval(clockT); cancelAnimationFrame(raf);
    tiles.forEach(clear);
    const rec = saveBest('patch', score);
    $('[data-best]', root).textContent = best('patch');
    const rank = score >= 600 ? 'CISO material' : score >= 400 ? 'Patch Tuesday legend' : score >= 250 ? 'Senior sysadmin' : score >= 120 ? 'Junior patch intern' : 'Auditor is on the way';
    if (score >= 400) egg('patch');
    if (rec && score > 0) confetti(120);
    overlay(root, { title: `${score} pts — ${rank}`, body: `${poam} findings became POA&M items.${rec ? ' New personal best!' : ''}`, button: 'Patch again', onStart: start });
  }

  function start() {
    score = 0; poam = 0; timeLeft = 30; running = true; setHud();
    spawn(); raf = requestAnimationFrame(loop);
    clockT = setInterval(() => { timeLeft--; setHud(); if (timeLeft <= 0) end(); }, 1000);
  }
  function stop() { if (running) { running = false; clearTimeout(spawnT); clearInterval(clockT); cancelAnimationFrame(raf); tiles.forEach(clear); intro(); } }
  const intro = () => overlay(root, { title: 'Patch Tuesday', body: 'Vulnerabilities pop up across the fleet. Click to patch before they expire into POA&M items. Criticals are worth more and move faster. Leave false positives alone.', button: 'Start the maintenance window', onStart: start });
  intro();
  return { stop };
}

// ═══════════════════════════════════════════════════════════
//  2. PHISH OR LEGIT
// ═══════════════════════════════════════════════════════════
const EMAILS = [
  { from: 'IT Helpdesk <helpdesk@rnicrosoft-support.com>', subj: 'Your password expires in 2 hours', body: 'Click here to keep your current password. Failure to act will lock your account.', phish: true, why: 'rn ≠ m. Lookalike domain plus fake urgency.' },
  { from: 'Jira <jira@yourcompany.atlassian.net>', subj: '[SEC-4182] Assigned to you: Update STIG checklist for RHEL 8', body: 'Eric Whatley assigned this issue to you. Priority: Medium.', phish: false, why: 'Expected sender, no link pressure, matches real work.' },
  { from: 'CEO <ceo.office.private@gmail.com>', subj: 'Quick favor — are you at your desk?', body: 'I need you to buy 6 gift cards for a client meeting. Keep this between us.', phish: true, why: 'Classic CEO fraud: personal address, secrecy, gift cards.' },
  { from: 'AWS Notifications <no-reply@sns.amazonaws.com>', subj: 'AWS Config: 3 resources NON_COMPLIANT', body: 'Rule s3-bucket-public-read-prohibited evaluated 3 resources as NON_COMPLIANT.', phish: false, why: 'Real AWS sender, specific technical detail, no request for credentials.' },
  { from: 'DocuSign <dse@docusign-secure-review.net>', subj: 'Completed: Salary_Adjustment_2027.pdf', body: 'Please review your salary adjustment. Sign in with your corporate email to view.', phish: true, why: 'Not docusign.net, and it wants your corporate login. The salary bait is a nice touch.' },
  { from: 'GitHub <noreply@github.com>', subj: '[GitHub] A new SSH key was added to your account', body: 'If you did not add this key, remove it at Settings → SSH keys.', phish: false, why: 'Legit sender; it tells you to go to settings yourself rather than clicking a login link.' },
  { from: 'Security Team <security@yourcompany.co>', subj: 'URGENT: Mandatory MFA re-enrollment', body: 'Scan the attached QR code within 24h to re-enroll MFA or lose access.', phish: true, why: 'QR-code phishing ("quishing") from a .co lookalike. Real MFA changes don\'t come as QR attachments.' },
  { from: 'SonarQube <sonar@ci.yourcompany.com>', subj: 'Quality Gate failed on main: 2 new Security Hotspots', body: 'Project api-gateway failed the quality gate. 2 hotspots need review.', phish: false, why: 'Internal CI notification, actionable inside your own tooling.' },
  { from: 'FedEx <tracking@fedex-delivery-hold.info>', subj: 'Package held — customs fee $1.99', body: 'Pay a small fee to release your package: bit.ly/fdx-hold', phish: true, why: 'Weird domain, link shortener, small payment hook.' },
  { from: 'Graylog <alerts@graylog.internal>', subj: 'Alert: 14 failed SSH logins on bastion in 5 min', body: 'Event definition "SSH brute force" triggered. Source: 203.0.113.42', phish: false, why: 'Your own SIEM doing its job. Go look at the bastion.' },
  { from: 'HR Benefits <benefits@yourcompany.com>', subj: 'Open enrollment closes Friday', body: 'Log in to the benefits portal from the intranet to review your elections.', phish: false, why: 'Expected seasonal mail; it points you to navigate there yourself.' },
  { from: 'Microsoft 365 <no-reply@m365-voicemail.app>', subj: '🔊 You have (1) new voicemail — 0:43', body: 'Listen now: open the attached Voicemail_0043.htm', phish: true, why: 'HTML attachment pretending to be a voicemail. Credential harvester.' },
  { from: 'Dependabot <notifications@github.com>', subj: 'Bump lodash from 4.17.20 to 4.17.21', body: 'Bumps lodash to fix prototype pollution (CVE-2021-23337).', phish: false, why: 'Routine dependency PR. Review it, merge it, move on.' },
  { from: 'Prince Regent <regent@royal-treasury.ng>', subj: 'Confidential business proposal', body: 'I have selected you to receive $18.5M USD. Kindly send bank details.', phish: true, why: 'If you got this wrong, please call Eric immediately.' },
];

export function phishOrLegit(root) {
  root.innerHTML = toHTML(html`
    <div class="g-hud"><span>Round <b data-round>0</b>/8</span><span>Score <b data-score>0</b></span><span class="g-best">Best <b data-best>${best('phish')}</b>/8</span></div>
    <div class="ph-stage"><div class="ph-card" aria-live="polite"></div></div>
    <div class="ph-actions">
      <button class="btn btn-danger" type="button" data-guess="phish">🎣 Phish <kbd>←</kbd></button>
      <button class="btn btn-ok" type="button" data-guess="legit">✅ Legit <kbd>→</kbd></button>
    </div>
    <p class="ph-why" aria-live="polite"></p>`);
  const card = $('.ph-card', root), why = $('.ph-why', root);
  let deck = [], i = 0, score = 0, locked = true, active = false;

  const show = () => {
    const m = deck[i];
    card.className = 'ph-card in';
    card.innerHTML = toHTML(html`<div class="ph-from">From: <span>${m.from}</span></div><div class="ph-subj">${m.subj}</div><div class="ph-body">${m.body}</div>`);
    $('[data-round]', root).textContent = i + 1;
    why.textContent = ''; locked = false;
  };
  function guess(g) {
    if (locked || !active) return;
    locked = true;
    const m = deck[i], ok = (g === 'phish') === m.phish;
    if (ok) score++;
    $('[data-score]', root).textContent = score;
    card.classList.add(g === 'phish' ? 'out-left' : 'out-right', ok ? 'right' : 'wrong');
    why.innerHTML = toHTML(html`<b class="${ok ? 'ok' : 'bad'}">${ok ? 'Correct' : 'Nope'}</b> — ${m.phish ? 'Phish' : 'Legit'}. ${m.why}`);
    setTimeout(() => { i++; i < deck.length ? show() : end(); }, 1900);
  }
  function end() {
    active = false;
    const rec = saveBest('phish', score);
    $('[data-best]', root).textContent = best('phish');
    if (score === 8) { egg('phish'); confetti(150); }
    const verdict = score === 8 ? 'Unphishable. The red team weeps.' : score >= 6 ? 'Solid. Mandatory training: skipped.' : score >= 4 ? 'Mandatory training: assigned.' : 'Your credentials are for sale on a forum somewhere.';
    overlay(root, { title: `${score}/8`, body: verdict + (rec ? ' New best!' : ''), button: 'Check the inbox again', onStart: start });
  }
  function start() {
    deck = [...EMAILS].sort(() => Math.random() - 0.5).slice(0, 8);
    i = 0; score = 0; active = true;
    $('[data-score]', root).textContent = 0;
    show();
  }
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-guess]'); if (b) guess(b.dataset.guess); });
  document.addEventListener('keydown', (e) => {
    if (!active || !root.offsetParent || e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); guess('phish'); }
    if (e.key === 'ArrowRight') { e.preventDefault(); guess('legit'); }
  });
  // swipe support
  let sx = null;
  card.addEventListener('pointerdown', (e) => (sx = e.clientX));
  card.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 60) guess(dx < 0 ? 'phish' : 'legit'); });

  const intro = () => overlay(root, { title: 'Phish or Legit', body: 'Eight emails. Decide fast. Swipe or use ← / →. The tells are real ones.', button: 'Open inbox', onStart: start });
  intro();
  return { stop() { if (active) { active = false; intro(); } }, keyTarget: root };
}

// ═══════════════════════════════════════════════════════════
//  3. FIREWALL — canvas game with a fixed-timestep loop.
// ═══════════════════════════════════════════════════════════
const BAD = ['SQLi', 'XSS', 'RCE', '0day', 'C2', 'SSRF', 'Log4Shell', 'brute'];
const GOOD = ['GET /', 'ACK', 'DNS', 'NTP', 'TLS', 'CEO', 'patch.deb'];

export function firewall(root) {
  root.innerHTML = toHTML(html`
    <div class="g-hud"><span>Score <b data-score>0</b></span><span>Integrity <b data-lives>❤❤❤</b></span><span>Tickets <b data-tickets>0</b></span><span class="g-best">Best <b data-best>${best('firewall')}</b></span></div>
    <canvas class="fw-canvas" width="720" height="360" aria-label="Firewall game. Move the firewall with the mouse, touch, or arrow keys."></canvas>
    <p class="g-legend"><span class="sev crit">red = block it</span><span class="sev low">green = let it through</span><span class="sev med">gold = patch power-up (grab it)</span></p>`);
  const cvs = $('canvas', root), ctx = cvs.getContext('2d');
  const W = 720, H = 360, WALL_X = W - 110;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  let pkts, wall, score, lives, tickets, t, running = false, raf, last, acc, spawnIn, keys = {}, combo, flash;

  // DPR-aware sizing; logic always runs in 720×360 "world" units.
  const fit = () => {
    const r = cvs.getBoundingClientRect(), d = devicePixelRatio || 1;
    cvs.width = r.width * d; cvs.height = r.width * (H / W) * d;
    ctx.setTransform(cvs.width / W, 0, 0, cvs.height / H, 0, 0);
  };
  new ResizeObserver(fit).observe(cvs);

  const toWorldY = (clientY) => { const r = cvs.getBoundingClientRect(); return ((clientY - r.top) / r.height) * H; };
  cvs.addEventListener('pointermove', (e) => { if (running) wall.target = toWorldY(e.clientY); });
  cvs.addEventListener('pointerdown', (e) => { if (running) { wall.target = toWorldY(e.clientY); cvs.setPointerCapture(e.pointerId); } });
  document.addEventListener('keydown', (e) => {
    if (!running || e.target.closest('input, textarea')) return;
    if (['ArrowUp', 'ArrowDown', 'w', 's'].includes(e.key)) { keys[e.key] = true; e.preventDefault(); }
  });
  document.addEventListener('keyup', (e) => (keys[e.key] = false));

  const hud = () => {
    $('[data-score]', root).textContent = score;
    $('[data-lives]', root).textContent = '❤'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
    $('[data-tickets]', root).textContent = tickets;
  };

  function spawn() {
    const r = Math.random();
    const kind = r < 0.06 ? 'gold' : r < 0.58 ? 'bad' : 'good';
    const label = kind === 'bad' ? pick(BAD) : kind === 'good' ? pick(GOOD) : 'PATCH';
    pkts.push({ x: -60, y: rand(30, H - 30), vx: rand(110, 170) + t * 4, label, kind, w: 14 + label.length * 7.5, dead: false, wob: rand(0, 6) });
  }

  // Fixed timestep: physics at 120Hz no matter the monitor refresh rate.
  const STEP = 1 / 120;
  function update(dt) {
    t += dt;
    if (keys.ArrowUp || keys.w) wall.target -= 420 * dt;
    if (keys.ArrowDown || keys.s) wall.target += 420 * dt;
    wall.target = clamp(wall.target, wall.h / 2, H - wall.h / 2);
    wall.y += (wall.target - wall.y) * Math.min(1, dt * 18);
    if (wall.boost > 0) { wall.boost -= dt; wall.h = 130; } else wall.h = 80;

    spawnIn -= dt;
    if (spawnIn <= 0) { spawn(); spawnIn = Math.max(0.28, 1.1 - t * 0.018) * rand(0.6, 1.3); }

    for (const p of pkts) {
      if (p.dead) continue;
      const prevRight = p.x + p.w;
      p.x += p.vx * dt; p.wob += dt * 3;
      const hitsWall = prevRight < WALL_X && p.x + p.w >= WALL_X && Math.abs(p.y - wall.y) < wall.h / 2 + 10;
      if (hitsWall) {
        p.dead = true;
        if (p.kind === 'bad') { combo++; score += 10 * Math.min(combo, 5); burst(p, css('--accent')); }
        else if (p.kind === 'gold') { wall.boost = 6; score += 25; burst(p, css('--accent-2')); }
        else { tickets++; combo = 0; score = Math.max(0, score - 15); burst(p, css('--danger')); flash = 0.15; }
        hud();
      } else if (p.x > W) {
        p.dead = true;
        if (p.kind === 'bad') { lives--; combo = 0; flash = 0.35; hud(); if (lives <= 0) return end(); }
        else if (p.kind === 'good') { score += 2; hud(); }
      }
    }
    pkts = pkts.filter((p) => !p.dead || p.particles);
    sparks = sparks.filter((s) => (s.life -= dt) > 0);
    sparks.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; });
    if (flash > 0) flash -= dt;
  }
  let sparks = [];
  const burst = (p, c) => { for (let i = 0; i < 14; i++) sparks.push({ x: WALL_X, y: p.y, vx: rand(-260, -40), vy: rand(-160, 160), life: rand(0.25, 0.6), c }); };

  function draw() {
    const fg = css('--fg'), accent = css('--accent'), danger = css('--danger'), muted = css('--muted'), line = css('--line'), gold = css('--accent-2'), ok = css('--ok');
    ctx.clearRect(0, 0, W, H);
    // grid
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // server rack
    ctx.fillStyle = muted; ctx.font = '600 11px JetBrains Mono, monospace';
    for (let i = 0; i < 6; i++) { ctx.globalAlpha = 0.35; ctx.fillRect(W - 46, 40 + i * 48, 34, 34); ctx.globalAlpha = 1; ctx.fillStyle = (Math.sin(t * 6 + i) > 0) ? accent : muted; ctx.fillRect(W - 40, 48 + i * 48, 5, 5); ctx.fillStyle = muted; }
    ctx.save(); ctx.translate(W - 8, H / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('PROD', 0, 0); ctx.restore();
    // packets
    ctx.font = '600 12px JetBrains Mono, monospace'; ctx.textBaseline = 'middle';
    for (const p of pkts) {
      if (p.dead) continue;
      const c = p.kind === 'bad' ? danger : p.kind === 'gold' ? gold : ok;
      const y = p.y + Math.sin(p.wob) * 3;
      ctx.fillStyle = c; ctx.globalAlpha = 0.16; roundRect(p.x, y - 12, p.w, 24, 6); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 1.5; roundRect(p.x, y - 12, p.w, 24, 6); ctx.stroke();
      ctx.fillStyle = c; ctx.fillText(p.label, p.x + 7, y + 1);
    }
    // the firewall
    ctx.fillStyle = wall.boost > 0 ? gold : accent;
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16;
    roundRect(WALL_X, wall.y - wall.h / 2, 10, wall.h, 4); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = fg; ctx.font = '600 10px JetBrains Mono, monospace'; ctx.fillText(combo > 1 ? `x${Math.min(combo, 5)}` : '', WALL_X - 4, wall.y - wall.h / 2 - 10);
    for (const s of sparks) { ctx.fillStyle = s.c; ctx.globalAlpha = Math.min(1, s.life * 3); ctx.fillRect(s.x, s.y, 3, 3); }
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = danger; ctx.globalAlpha = flash; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
  const roundRect = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };

  function frame(now) {
    if (!running) return;
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    while (acc >= STEP && running) { update(STEP); acc -= STEP; }
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }
  function end() {
    running = false; cancelAnimationFrame(raf); draw();
    const rec = saveBest('firewall', score);
    $('[data-best]', root).textContent = best('firewall');
    if (score >= 300) egg('firewall');
    if (rec && score > 0) confetti(120);
    overlay(root, { title: `Breached at ${score} pts`, body: `${tickets} angry helpdesk tickets from blocked legit traffic.${rec ? ' New best!' : ''} Default deny is a lifestyle.`, button: 'Rebuild the firewall', onStart: start });
  }
  function start() {
    pkts = []; sparks = []; wall = { y: H / 2, target: H / 2, h: 80, boost: 0 };
    score = 0; lives = 3; tickets = 0; t = 0; acc = 0; spawnIn = 0.4; combo = 0; flash = 0;
    hud(); fit(); running = true; last = performance.now(); keys = {};
    raf = requestAnimationFrame(frame);
  }
  const intro = () => overlay(root, { title: 'Firewall', body: 'You are the firewall. Move with mouse, touch or ↑/↓. Block red attack traffic, let green business traffic through, and grab gold patches to widen your rule set.', button: 'Deploy', onStart: start });
  // draw an idle frame behind the intro
  pkts = []; sparks = []; wall = { y: H / 2, target: H / 2, h: 80, boost: 0 }; t = 0; combo = 0; flash = 0;
  requestAnimationFrame(() => { fit(); draw(); });
  intro();
  return { stop() { if (running) { running = false; cancelAnimationFrame(raf); intro(); } } };
}
