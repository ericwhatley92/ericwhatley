// mission.js: the /mission-control page. Fly EWSAT-1: watch telemetry, queue commands for the next
// ground pass, ship a flight-software update safely, and (in Failure Cascade) keep it alive as
// things break.
import { $, html, toHTML, store } from './utils.js';
import { loop, themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { uplink } from './uplink.js';
import { Sat, PERIOD, LIMITS, COMMANDS, FAILURES } from './mission/sim.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const fmt = (m) => { const h = Math.floor(m / 60), mm = Math.floor(m % 60); return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };

let sat, mode = 'free', speed = 5, nextFailure = Infinity, failureBag = [], build = null, buildNo = 0;

function reset(m = mode) {
  mode = m;
  sat = new Sat();
  sat.onInstall = (ok) => { if (ok) uplink($('#uplink'), { rel: 2, ok: true }); };
  failureBag = ['solarString', 'heaterDead', 'wheelFriction', 'txStuck', 'seu', 'cellDegraded', 'heaterStuckOn', 'hungTask'];
  nextFailure = mode === 'cascade' ? 50 : Infinity;
  build = null; buildNo = 0;
  $('#uplink').hidden = true;
  $('#over').hidden = true;
  document.querySelectorAll('[data-mode-btn]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.modeBtn === mode));
  $('#inject').hidden = mode !== 'free';
  newBuild();
  sat.say(mode === 'cascade' ? 'Failure Cascade: things will start breaking soon. Each failure alone is survivable. Together they aren’t.' : 'EWSAT-1 is healthy. Commands go up during ground passes. Try a software update, or inject a failure.', 'pass');
  renderStatic();
}

// ── failures in cascade mode: one every ~70–110 minutes, getting closer together
function maybeFail() {
  if (sat.t < nextFailure || sat.dead) return;
  const id = failureBag.length ? failureBag.shift() : ['seu', 'hungTask'][Math.floor(Math.random() * 2)];
  inject(id);
  nextFailure = sat.t + Math.max(45, 110 - sat.t / 15) + Math.random() * 30;
}
function inject(id) {
  const f = FAILURES[id];
  f.apply(sat);
  sat.say(`FAILURE: ${f.text}`, 'bad');
  sat.alarms = [...(sat.alarms ?? []), { id, t: sat.t, shownFix: false }];
  renderAlarms();
}

// ── flight software builds: half of them hide a bug that only shows up on flight hardware
function newBuild() {
  buildNo++;
  build = { version: `2.${buildNo}`, defect: Math.random() < 0.5, tested: false, testing: null };
  renderFsw();
}

// ── drawing
const orbit = $('#orbit'), og = orbit.getContext('2d');
function drawOrbit() {
  const W = orbit.width, H = orbit.height, cx = W / 2, cy = H / 2, RE = 78, RO = 150;
  og.clearRect(0, 0, W, H);
  og.fillStyle = '#050a14'; og.fillRect(0, 0, W, H);
  // sunlight from the right, shadow behind the Earth
  og.fillStyle = 'rgba(255,214,120,0.07)'; og.fillRect(cx, 0, W - cx, H);
  og.fillStyle = 'rgba(0,0,0,0.55)'; og.fillRect(0, cy - RE, cx, RE * 2);
  og.fillStyle = '#ffd678'; og.font = '600 12px "JetBrains Mono", monospace'; og.fillText('sun →', W - 60, 20);
  og.strokeStyle = 'rgba(255,255,255,0.15)'; og.setLineDash([4, 6]); og.beginPath(); og.arc(cx, cy, RO, 0, Math.PI * 2); og.stroke(); og.setLineDash([]);
  const grd = og.createRadialGradient(cx + 20, cy - 20, 10, cx, cy, RE);
  grd.addColorStop(0, '#3a8fd8'); grd.addColorStop(1, '#0d3a6b');
  og.fillStyle = grd; og.beginPath(); og.arc(cx, cy, RE, 0, Math.PI * 2); og.fill();
  // ground station
  const gx = cx + RE * Math.cos(sat.gs), gy = cy - RE * Math.sin(sat.gs);
  og.fillStyle = '#ffb454'; og.beginPath(); og.arc(gx, gy, 5, 0, Math.PI * 2); og.fill();
  // satellite (counter-clockwise; y flipped for screen)
  const sx = cx + RO * Math.cos(sat.theta), sy = cy - RO * Math.sin(sat.theta);
  if (sat.contact) { og.strokeStyle = '#4ef0a0'; og.lineWidth = 2; og.beginPath(); og.moveTo(gx, gy); og.lineTo(sx, sy); og.stroke(); og.lineWidth = 1; }
  og.save(); og.translate(sx, sy); og.rotate(-sat.theta + (sat.point * Math.PI) / 180);
  og.fillStyle = sat.sunlit ? '#7cc4ff' : '#2f4f70'; og.fillRect(-18, -3, 12, 6); og.fillRect(6, -3, 12, 6);
  og.fillStyle = sat.dead ? '#ff6b78' : sat.safe ? '#ffb454' : '#e6edf5'; og.fillRect(-6, -6, 12, 12);
  og.restore();
  og.fillStyle = '#cfd8e3'; og.font = '600 12px "Space Grotesk", sans-serif';
  og.fillText(sat.sunlit ? 'in sunlight' : 'in eclipse', 12, H - 34);
  og.fillText(sat.contact ? 'ground contact' : `next pass in ${Math.ceil(sat.nextPass() ?? 0)} min`, 12, H - 16);
}

const CHARTS = [
  { key: 'soc', id: 'c-soc', label: 'Battery', unit: '%', min: 0, max: 100, lines: [[LIMITS.soc.yellow, 'warn'], [LIMITS.soc.red, 'bad']], status: (v) => (v < LIMITS.soc.red ? 'bad' : v < LIMITS.soc.yellow ? 'warn' : 'good') },
  { key: 'temp', id: 'c-temp', label: 'Battery temperature', unit: '°C', min: -25, max: 65, lines: [[0, 'warn'], [LIMITS.temp.hi, 'warn'], [-20, 'bad'], [60, 'bad']], status: (v) => (v < -10 || v > 50 ? 'bad' : v < 0 || v > LIMITS.temp.hi ? 'warn' : 'good') },
  { key: 'wheel', id: 'c-wheel', label: 'Reaction wheel', unit: ' rpm', min: 0, max: 6200, lines: [[LIMITS.wheel.yellow, 'warn'], [6000, 'bad']], status: (v) => (v >= 6000 ? 'bad' : v > LIMITS.wheel.yellow ? 'warn' : 'good') },
  { key: 'solar', id: 'c-solar', label: 'Solar in vs. load', unit: ' W', min: 0, max: 140, lines: [], status: () => 'good', second: 'load' },
];
function drawCharts() {
  const h = sat.history.slice(-PERIOD * 4 * 2);   // two orbits
  for (const c of CHARTS) {
    const cv = $('#' + c.id), g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    const y = (v) => H - 4 - ((v - c.min) / (c.max - c.min)) * (H - 8);
    // eclipse and contact shading
    h.forEach((d, i) => {
      const x = (i / Math.max(1, h.length - 1)) * W;
      if (!d.sunlit) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x, 0, W / h.length + 1, H); }
      if (d.contact) { g.fillStyle = 'rgba(78,240,160,0.18)'; g.fillRect(x, 0, W / h.length + 1, H); }
    });
    for (const [v, k] of c.lines) { g.strokeStyle = css(`--${k}`); g.globalAlpha = 0.6; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, y(v)); g.lineTo(W, y(v)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    const line = (key, color) => { g.strokeStyle = color; g.lineWidth = 2; g.beginPath(); h.forEach((d, i) => { const x = (i / Math.max(1, h.length - 1)) * W; i ? g.lineTo(x, y(d[key])) : g.moveTo(x, y(d[key])); }); g.stroke(); };
    if (c.second) line(c.second, css('--bad'));
    const now = h.at(-1)?.[c.key] ?? 0;
    line(c.key, css(`--${c.status(now)}`) || css('--good'));
    const val = $(`#${c.id}-v`);
    val.textContent = c.second ? `${Math.round(now)} W in / ${Math.round(h.at(-1)?.load ?? 0)} W out` : `${c.key === 'wheel' ? Math.round(now).toLocaleString() : now.toFixed(c.key === 'soc' ? 0 : 1)}${c.unit}`;
    val.className = `mono tv ${c.second ? ((h.at(-1)?.solar ?? 0) >= (h.at(-1)?.load ?? 0) ? 'good' : 'warn') : c.status(now)}`;
  }
}

function renderStatus() {
  const orbitNo = Math.floor(sat.t / PERIOD) + 1;
  put($('#clock'), html`<span class="mono">T+${fmt(sat.t)}</span> · orbit ${orbitNo} · FSW ${sat.fsw.version}${sat.fsw.bad ? html` <span class="bad">(attitude task crashing)</span>` : ''}${sat.safe ? html` · <span class="warn">SAFE MODE</span>` : ''}${mode === 'cascade' ? html` · score <b>${score()}</b>` : ''}`);
  const loads = sat.loads();
  put($('#loads'), html`${Object.entries(loads).map(([k, w]) => html`<span class="chip">${k} ${w} W</span>`)}`);
  const np = sat.nextPass();
  put($('#queue'), html`${sat.queue.length ? sat.queue.map((c, i) => html`<li><span class="mono">${i + 1}.</span> ${c.label ?? COMMANDS[c].text} <button type="button" class="btn btn-sm" data-unq="${i}" aria-label="Remove command">✕</button></li>`) : html`<li class="muted">Empty.</li>`}`);
  $('#queue-note').textContent = sat.contact ? 'In contact now: queued commands go up immediately, one every half minute.' : `Not in contact. Queued commands go up at the next pass, in ${Math.ceil(np ?? 0)} min.`;
}
const score = () => Math.floor(sat.t / PERIOD * 10 + sat.science / 6);

let lastEvents = -1;
function renderEvents() {
  if (sat.events.length === lastEvents) return;
  lastEvents = sat.events.length;
  put($('#events'), html`${sat.events.slice(-10).reverse().map((e) => html`<li class="ev-${e.kind}"><span class="mono muted">${fmt(e.t)}</span> ${e.text}</li>`)}`);
}
function renderAlarms() {
  const a = sat.alarms ?? [];
  put($('#alarms'), a.length ? html`${a.map((x, i) => html`<li><b class="bad">${FAILURES[x.id].text}</b>
      ${x.shownFix ? html`<br><span class="small">Response: <span class="mono">${COMMANDS[FAILURES[x.id].fix].text}</span></span>` : html` <button type="button" class="btn btn-sm" data-fixhint="${i}">What should I do?</button>`}</li>`)}`
    : html`<li class="muted">No active faults.</li>`);
}
function renderFsw() {
  const b = build;
  put($('#fsw'), html`
    <p class="small" style="margin:0 0 8px">Build <b class="mono">FSW ${b.version}</b> is ready on the ground. Running now: <span class="mono">${sat?.fsw.version ?? '2.0'}</span>.</p>
    <label class="chk"><input type="checkbox" id="f-sign" checked> Sign the image (secure boot only runs signed code)</label>
    <label class="chk"><input type="checkbox" id="f-ab"> Install to the backup memory bank, with automatic fallback</label>
    <div class="row" style="margin-top:8px">
      <button type="button" class="btn btn-sm" id="f-test" ${b.tested || b.testing != null ? 'disabled' : ''}>${b.tested ? '✓ Tested on the hardware testbench' : b.testing != null ? `Testing… ${Math.max(0, Math.ceil(b.testing - (sat?.t ?? 0)))} min` : '🔬 Run on the hardware testbench (20 min)'}</button>
      <button type="button" class="btn btn-sm primary" id="f-up">⬆ Queue the upload</button>
    </div>
    <p class="small muted" style="margin:8px 0 0" id="f-note">${b.note ?? 'Unit tests passed on the build server. Flight hardware is a different story.'}</p>`);
}
function renderStatic() {
  put($('#cmds'), html`${Object.entries(COMMANDS).map(([k, c]) => html`<button type="button" class="btn btn-sm cmd" data-cmd="${k}" title="${c.text}">${k}</button>`)}`);
  put($('#inject'), html`<b class="small">Inject a failure</b><div class="row" style="margin-top:6px">${Object.entries(FAILURES).map(([k, f]) => html`<button type="button" class="btn btn-sm" data-inject="${k}" title="${f.text}">${k.replace(/([A-Z])/g, ' $1').toLowerCase()}</button>`)}</div>`);
  renderAlarms(); renderFsw(); lastEvents = -1;
}

function gameOver() {
  const best = store.get('mc:best', 0), s = score();
  if (mode === 'cascade' && s > best) store.set('mc:best', s);
  put($('#over'), html`<h2>Contact lost</h2><p>${sat.dead}</p>
    <p>EWSAT-1 flew <b>${(sat.t / PERIOD).toFixed(1)} orbits</b> and collected <b>${(sat.science / 60).toFixed(1)} hours</b> of science.${mode === 'cascade' ? html` Score <b>${s}</b>${s > best ? ' (new best on this browser)' : best ? `, best ${best}` : ''}.` : ''}</p>
    <button type="button" class="btn primary" id="again">Fly again</button>`);
  $('#over').hidden = false;
}

// ── the loop: 20 frames a second; at 1× one simulated minute passes per real second
let overShown = false;
const sim = loop({
  hz: 20,
  step: (dt) => {
    if (sat.dead) return;
    const minutes = dt * speed;
    for (let k = 0; k < Math.ceil(minutes / 0.25); k++) {
      sat.step(Math.min(0.25, minutes - k * 0.25));
      if (build.testing != null && sat.t >= build.testing) {
        build.testing = null; build.tested = true;
        build.note = build.defect ? `The testbench caught it: FSW ${build.version} crashes the attitude task under flight timing. A fixed build is ready.` : `FSW ${build.version} passed on the flight-like testbench.`;
        sat.say(build.defect ? `Testbench: FSW ${build.version} has a timing bug. Rejected; build 2.${buildNo + 1} fixes it.` : `Testbench: FSW ${build.version} is clean.`, build.defect ? 'warn' : 'ok');
        if (build.defect) { const note = build.note; newBuild(); build.defect = false; build.tested = true; build.note = note + ` (FSW ${build.version} is the fix, tested.)`; }
        renderFsw();
      }
      if (mode === 'cascade') maybeFail();
    }
  },
  draw: () => {
    drawOrbit(); drawCharts(); renderStatus(); renderEvents();
    if (build.testing != null) { const b = $('#f-test'); if (b) b.textContent = `Testing… ${Math.max(0, Math.ceil(build.testing - sat.t))} min`; }
    if (sat.dead && !overShown) { overShown = true; gameOver(); }
  },
});

// ── events
document.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.cmd) { sat.enqueue(t.dataset.cmd); renderStatus(); }
  else if (t.dataset.unq) { sat.queue.splice(+t.dataset.unq, 1); renderStatus(); }
  else if (t.dataset.inject) inject(t.dataset.inject);
  else if (t.dataset.fixhint) { sat.alarms[+t.dataset.fixhint].shownFix = true; renderAlarms(); }
  else if (t.dataset.modeBtn) { overShown = false; reset(t.dataset.modeBtn); }
  else if (t.dataset.speed) { speed = +t.dataset.speed; document.querySelectorAll('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', b === t)); }
  else if (t.id === 'f-test') { build.testing = sat.t + 20; sat.say(`FSW ${build.version} is on the hardware testbench for 20 minutes.`, ''); renderFsw(); }
  else if (t.id === 'f-up') {
    const checks = { sign: $('#f-sign').checked, ab: $('#f-ab').checked, tested: build.tested };
    sat.enqueue({ type: 'upload', version: build.version, defect: build.defect, checks, label: `Upload FSW ${build.version}${checks.sign ? ', signed' : ', UNSIGNED'}${checks.ab ? ', to the backup bank' : ''}${checks.tested ? ', tested' : ', untested'}` });
    newBuild();
    renderStatus();
  } else if (t.id === 'pause') { if (sim.running) { sim.pause(); t.textContent = '▶ Resume'; } else { sim.play(); t.textContent = '⏸ Pause'; } }
  else if (t.id === 'again' || t.id === 'restart') { overShown = false; reset(); }
});

reset('free');
sim.play();
// pause while the tab is hidden (not when you scroll: the panels below the orbit are where you work)
document.addEventListener('visibilitychange', () => { if (document.hidden) sim.pause(); else if ($('#pause').textContent.startsWith('⏸')) sim.play(); });
$('#lede').innerHTML = toHTML(html`EWSAT-1 is a fictional satellite in ${T('leo', 'low Earth orbit')}. It goes around every 90 minutes, spends 35 of them in ${T('eclipse', 'eclipse')}, and can only hear you during a short ${T('pass', 'ground pass')}. Keep its battery charged, warm and pointed. Then try ${T('cascade', 'Failure Cascade')}.`);

function GLOSSARY() {
  return {
    leo: { g: 'Orbit', t: 'Low Earth orbit', d: 'A few hundred kilometers up, circling every 90 minutes or so. Close enough for small antennas, fast enough that each ground station sees you for only a few minutes per orbit.' },
    eclipse: { g: 'Orbit', t: 'Eclipse', d: 'The part of the orbit in Earth’s shadow. No solar power, and things get cold fast. The battery has to carry the spacecraft through it every orbit.' },
    pass: { g: 'Operations', t: 'Ground pass', d: 'The minutes when the spacecraft is above a ground station’s horizon. Commands can only go up then, so operators queue them in advance.' },
    cascade: { g: 'Operations', t: 'Failure Cascade', d: 'The game mode: failures arrive one at a time and interact. A dead heater makes a cold battery that can’t charge, which makes a power crisis. Score is orbits survived plus science.' },
    safe: { g: 'Operations', t: 'Safe mode', d: 'What a spacecraft does when it’s confused or starving: turn off the payload, point the panels at the sun, and wait for the ground. It takes a command to leave it.' },
    wheel: { g: 'Attitude', t: 'Reaction wheel', d: 'A spinning flywheel used to turn the spacecraft. Small disturbances add up as wheel speed until it saturates; magnetorquers push against Earth’s magnetic field to bleed that momentum off.' },
    secureboot: { g: 'Software', t: 'Secure boot', d: 'The spacecraft checks a software image’s signature before running it. An unsigned or tampered image is refused, which protects against both mistakes and attacks on the uplink.' },
    ab: { g: 'Software', t: 'A/B banks with fallback', d: 'Install new software to the spare memory bank; if it fails to boot healthily, a watchdog switches back to the known-good bank. You can’t send a technician to orbit.' },
    hil: { g: 'Software', t: 'Hardware testbench', d: 'Running flight software on flight-like hardware before launch or upload. Catches timing and driver bugs that never appear on a developer’s laptop.' },
  };
}
