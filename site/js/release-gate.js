// release-gate.js: a DevSecOps pipeline strategy game.
// You build the CI/CD pipeline; merge requests carrying hidden defects flow through it.
// Catch the defects, produce the release evidence, and keep the pipeline fast enough
// that nobody reaches for [skip ci].
import { $, html, toHTML, store, clamp } from './utils.js';
import { CONFIG } from './data.js';
import { GLOSSARY, TIPS, LESSONS } from './rg-glossary.js';

// ═══════════════════════════ content ═══════════════════════════
const STAGES = {
  build:   { label: 'Build',            t: 2.0, cap: 2, needs: [],        catches: ['compile'],  desc: 'Cross-compile the flight software in a pinned toolchain image.' },
  secrets: { label: 'Secret scan',      t: 0.8, cap: 2, needs: [],        catches: ['secret'],   desc: 'Find credentials before they reach the repo history.' },
  sast:    { label: 'Static analysis',  t: 2.2, cap: 2, needs: [],        catches: ['memory'],   desc: 'SAST for C/C++: out-of-bounds writes, use-after-free, MISRA-style rules.' },
  unit:    { label: 'Unit tests',       t: 2.0, cap: 2, needs: ['build'], catches: ['logic'],    desc: 'Fast tests against the build artifact.' },
  sil:     { label: 'SIL sim',          t: 4.0, cap: 2, needs: ['build'], catches: ['timing'],   desc: 'Software-in-the-loop: run the flight code against a simulated vehicle.' },
  hil:     { label: 'HIL bench',        t: 6.5, cap: 3, needs: ['build'], catches: ['hardware', 'timing'], desc: 'Hardware-in-the-loop on a real avionics bench. Slow, scarce, and the only thing that catches driver bugs.', hil: true },
  repro:   { label: 'Repro build',      t: 3.0, cap: 2, needs: ['build'], catches: ['unpinned'], desc: 'Rebuild from scratch and compare digests. Different hash = unpinned input.' },
  sbom:    { label: 'SBOM',             t: 0.8, cap: 2, needs: ['build'], catches: [],           desc: 'Generate the software bill of materials. Evidence, and input to the scanners.', evidence: 'SBOM' },
  vuln:    { label: 'Vuln scan',        t: 1.5, cap: 2, needs: ['sbom'],  catches: ['cve'],      desc: 'Match the SBOM against known CVEs. Drive findings to closure.' },
  license: { label: 'License scan',     t: 1.0, cap: 2, needs: ['sbom'],  catches: ['license'],  desc: 'Flag copyleft or unapproved licenses in the dependency tree.' },
  sign:    { label: 'Sign + attest',    t: 0.8, cap: 2, needs: ['build'], catches: [],           desc: 'Sign the artifact and record SLSA-style build provenance.', evidence: 'Signed artifacts' },
  verify:  { label: 'Verify + promote', t: 0.8, cap: 2, needs: ['sign'],  catches: ['tamper'],   desc: 'Verify signature and digest before promoting to the release registry.', evidence: 'Provenance verified' },
};

const DEFECTS = {
  compile:  { rel: 1, p: 0.16, sev: 20, label: 'Broken build',        msg: 'error: implicit declaration of function ‘gnc_update’',            boom: 'main is red. Every developer on the team is blocked.' },
  logic:    { rel: 1, p: 0.15, sev: 30, label: 'Logic regression',    msg: 'expected attitude quaternion to be normalized, got |q| = 1.0004', boom: 'A regression reached the release build. Test campaign slips a week.' },
  memory:   { rel: 1, p: 0.12, sev: 40, label: 'Memory-safety bug',   msg: 'CWE-787 out-of-bounds write in tlm/packet.c:212',                boom: 'An out-of-bounds write shipped. Telemetry corrupts under a rare packet size.' },
  secret:   { rel: 2, p: 0.07, sev: 50, label: 'Leaked secret',       msg: 'high-entropy token committed in tools/upload.sh',               boom: 'A credential sat in git history. Rotate everything it touched.' },
  cve:      { rel: 2, p: 0.13, sev: 40, label: 'Vulnerable dependency', msg: 'CVE-2026-31337 (CVSS 8.1) in a transitive XML parser',          boom: 'A known-critical CVE shipped in the release. Accreditor opens a finding.' },
  license:  { rel: 3, p: 0.07, sev: 30, label: 'License violation',   msg: 'GPL-3.0 component statically linked into a proprietary binary', boom: 'Legal found copyleft code in the deliverable. Release on hold.' },
  unpinned: { rel: 3, p: 0.10, sev: 25, label: 'Non-reproducible build', msg: 'dependency resolved to "latest"; rebuild digest differs',     boom: 'Nobody can rebuild the shipped binary bit-for-bit. Provenance is now a guess.' },
  timing:   { rel: 4, p: 0.09, sev: 60, label: 'Timing fault',        msg: '10 ms control frame overran by 2.3 ms under bus load',          boom: 'A control-loop overrun reached the vehicle. Anomaly review incoming.' },
  hardware: { rel: 4, p: 0.08, sev: 60, label: 'Hardware interface bug', msg: 'IMU SPI read returns stale data at flight clock rate',      boom: 'A driver bug that only exists on real hardware made it to flight.' },
  tamper:   { rel: 5, p: 0.06, sev: 90, label: 'Tampered artifact',   msg: 'artifact digest changed between build and promote',             boom: 'A modified binary was promoted. That is a supply-chain attack, and it worked.' },
};

const UPGRADES = {
  runners:  { label: 'Autoscaling runners',            cost: 4, max: 2, desc: '+1 concurrent job on every non-HIL stage.' },
  templates:{ label: 'Shared CI templates',            cost: 3, max: 2, desc: '+2 pipeline slots. Pipeline-as-code, reused across repos.' },
  cache:    { label: 'Build cache',                    cost: 3, max: 1, desc: 'Build and unit-test stages run twice as fast.' },
  base:     { label: 'Minimal hardened base images',   cost: 4, max: 1, desc: 'Fewer packages, fewer CVEs: vulnerable dependencies show up 70% less.' },
  pinned:   { label: 'Pinned, hash-verified deps',     cost: 3, max: 1, desc: 'Lockfiles with digests: unpinned inputs drop 80%, tampering drops 50%.' },
  hooks:    { label: 'Pre-commit secret hooks',        cost: 2, max: 1, desc: 'Catch secrets on the laptop: leaked secrets drop 75%.' },
  bench:    { label: 'Second HIL bench',               cost: 5, max: 1, desc: 'Doubles HIL capacity. Negotiated with the test team.' },
  mentor:   { label: 'Mentor the L1/L2 engineers',     cost: 3, max: 1, desc: 'Failed MRs get fixed twice as fast; broken builds and regressions drop 30%.' },
};

const RELEASES = [
  { spawn: 2.8, evidence: [] },
  { spawn: 2.4, evidence: ['SBOM'] },
  { spawn: 2.1, evidence: ['SBOM', 'Signed artifacts'] },
  { spawn: 1.8, evidence: ['SBOM', 'Signed artifacts', 'Provenance verified', 'Scan results'] },
  { spawn: 1.55, evidence: ['SBOM', 'Signed artifacts', 'Provenance verified', 'Scan results'] },
];
const REL_LEN = 60;

const TITLES = ['gnc: retune attitude controller gains', 'fsw: star tracker health telemetry', 'eps: battery state-of-charge rollover fix',
  'comms: CCSDS space-packet framing', 'fdir: new safe-mode entry condition', 'prop: thruster valve timing table', 'ci: bump cross-compiler',
  'deps: update XML parser', 'tlm: compress housekeeping frames', 'cmd: validate uplinked command CRC', 'time: GPS to onboard clock sync',
  'boot: kick watchdog in early init', 'nav: Kalman filter process noise', 'thermal: heater duty-cycle limits', 'log: event ring buffer',
  'drivers: IMU SPI read at 1 kHz', 'adcs: reaction-wheel desaturation', 'test: SIL scenario for eclipse entry', 'fsw: parameter table checksum',
  'power: solar array drive stepping', 'ops: new telemetry mnemonic set', 'build: split HAL into its own target'];

// Which field-guide entry explains each thing on screen.
const STAGE_TERM = { build: 'build', secrets: 'secrets', sast: 'sast', unit: 'unit', sil: 'sil', hil: 'hil', repro: 'repro', sbom: 'sbom', vuln: 'vulnscan', license: 'license', sign: 'signing', verify: 'promote' };
const UP_TERM = { runners: 'runner', templates: 'template', cache: 'cache', base: 'baseimage', pinned: 'pinning', hooks: 'precommit', bench: 'hil', mentor: 'mentor' };
const DEF_TERM = { compile: 'brokenbuild', logic: 'regression', memory: 'cwe', secret: 'secrets', cve: 'cve', license: 'license', unpinned: 'repro', timing: 'controlloop', hardware: 'spiimu', tamper: 'supplychain' };
const EV_TERM = { SBOM: 'sbom', 'Signed artifacts': 'signing', 'Provenance verified': 'provenance', 'Scan results': 'vulnscan' };

// T(): an inline term with a tooltip. I(): a "?" button for places where the text itself is a button.
const T = (key, text = GLOSSARY[key].t) => html`<span class="term" data-term="${key}" tabindex="0">${text}</span>`;
const I = (key) => html`<span class="info term" data-term="${key}" tabindex="0" role="button" aria-label="What is ${GLOSSARY[key].t}?">?</span>`;

// ═══════════════════════════ state ═══════════════════════════
const fresh = () => ({
  rel: 0, phase: 'brief', pipeline: ['build'], baseSlots: 5, budget: 3, score: 0, up: {}, cart: new Set(), earned: 0,
  mrs: [], nextId: 101, clock: REL_LEN, spawnT: 0, paused: false, speed: 1,
  recent: [], fric: 0, shipped: 0, clean: 0, escapes: [], history: [],
});
let S = fresh();
const lvl = (k) => S.up[k] ?? 0;
const slots = () => S.baseSlots + 2 * lvl('templates');
const pick = (a) => a[(Math.random() * a.length) | 0];
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function stageTime(id) {
  const st = STAGES[id];
  return st.t * (lvl('cache') && (id === 'build' || id === 'unit') ? 0.5 : 1);
}
function stageCap(id) { return STAGES[id].hil ? STAGES[id].cap * (1 + lvl('bench')) : STAGES[id].cap + lvl('runners'); }

// Upgrades that shrink a threat at the source, so a stage isn't the only answer.
const MITIGATIONS = { secret: ['hooks', 75], cve: ['base', 70], unpinned: ['pinned', 80], tamper: ['pinned', 50], compile: ['mentor', 30], logic: ['mentor', 30] };
const mitigation = (k) => MITIGATIONS[k] && { up: MITIGATIONS[k][0], pct: MITIGATIONS[k][1], owned: lvl(MITIGATIONS[k][0]) > 0, label: UPGRADES[MITIGATIONS[k][0]].label };
// Which stages produce each piece of release evidence.
const EV_STAGES = { SBOM: ['sbom'], 'Signed artifacts': ['sign'], 'Provenance verified': ['sign', 'verify'], 'Scan results': ['vuln', 'license'] };
const coveredBy = (k, except) => S.pipeline.filter((id) => id !== except && STAGES[id].catches.includes(k));
// A stage is redundant if everything it catches is already caught elsewhere, it produces no evidence, and nothing needs it.
function redundant(id, pipeline = S.pipeline) {
  const st = STAGES[id], live = st.catches.filter((k) => DEFECTS[k].rel <= S.rel);
  if (!live.length || st.evidence || pipeline.some((o) => STAGES[o].needs.includes(id))) return null;
  const others = live.map((k) => coveredBy(k, id));
  return others.every((o) => o.length) ? [...new Set(others.flat())].map((o) => STAGES[o].label).join(', ') : null;
}

function defectRate(k) {
  let p = DEFECTS[k].p;
  if (k === 'cve' && lvl('base')) p *= 0.3;
  if (k === 'unpinned' && lvl('pinned')) p *= 0.2;
  if (k === 'tamper' && lvl('pinned')) p *= 0.5;
  if (k === 'secret' && lvl('hooks')) p *= 0.25;
  if ((k === 'compile' || k === 'logic') && lvl('mentor')) p *= 0.7;
  return p;
}
const activeDefects = () => Object.keys(DEFECTS).filter((k) => DEFECTS[k].rel <= S.rel);

// "needs:" lint, GitLab style
function lint() {
  const errs = [];
  S.pipeline.forEach((id, i) => STAGES[id].needs.forEach((n) => {
    if (!S.pipeline.slice(0, i).includes(n))
      errs.push(`jobs:${id} config contains unknown or later "needs": ${n}. Put ${STAGES[n].label} before ${STAGES[id].label}.`);
  }));
  return errs;
}
function evidence() {
  const have = new Set(S.pipeline.map((id) => STAGES[id].evidence).filter(Boolean));
  if (S.pipeline.includes('vuln') && S.pipeline.includes('license')) have.add('Scan results');
  return have;
}

// ═══════════════════════════ log ═══════════════════════════
const logLines = [];
function log(msg, cls = '') {
  logLines.push({ t: fmt(REL_LEN - S.clock), msg, cls });
  if (logLines.length > 60) logLines.shift();
  logDirty = true;
}
let logDirty = false;

// ═══════════════════════════ simulation ═══════════════════════════
function spawn() {
  const mr = { id: S.nextId++, title: pick(TITLES), defects: [], stage: 0, state: 'queued', prog: 0, born: 0, wait: 0 };
  for (const k of activeDefects()) if (Math.random() < defectRate(k)) mr.defects.push(k);
  const bypass = S.fric > 70 && Math.random() < (S.fric - 70) / 60;
  if (bypass) { log(`!${mr.id} pushed with [skip ci] (pipeline too slow)`, 'warn'); ship(mr, true); return; }
  S.mrs.push(mr);
}

function ship(mr, bypassed = false) {
  mr.state = 'shipped';
  S.shipped++; S.cur.shipped++;
  if (!bypassed) recordTime(mr.wait);
  if (mr.defects.length) {
    for (const k of mr.defects) { S.escapes.push(k); S.cur.escapes.push({ k, id: mr.id }); }
    log(`!${mr.id} merged to main with ${mr.defects.length} hidden defect${mr.defects.length > 1 ? 's' : ''}`, 'bad');
  } else { S.clean++; S.cur.clean++; log(`!${mr.id} ✓ merged  ${mr.title}`, 'ok'); }
}

function recordTime(t) {
  S.recent.push(t); if (S.recent.length > 8) S.recent.shift();
  const avg = S.recent.reduce((a, b) => a + b, 0) / S.recent.length;
  S.fric = clamp(Math.round(((avg - 10) / 20) * 100), 0, 100);
  S.cur.fricSum += S.fric; S.cur.fricN++;
}

function tick(dt) {
  S.clock -= dt;
  S.spawnT -= dt;
  if (S.spawnT <= 0) { spawn(); S.spawnT = RELEASES[S.rel - 1].spawn * (0.7 + Math.random() * 0.6); }

  const fixTime = lvl('mentor') ? 4 : 8;
  for (const mr of S.mrs) {
    if (mr.state === 'fixing') { mr.prog += dt; if (mr.prog >= fixTime) { mr.state = 'queued'; mr.stage = 0; mr.prog = 0; mr.wait = 0; } }
    else if (mr.state !== 'shipped') mr.wait += dt;
  }

  // walk stages from the end so an MR advances at most one stage per tick
  for (let i = S.pipeline.length - 1; i >= 0; i--) {
    const id = S.pipeline[i], st = STAGES[id];
    const here = S.mrs.filter((m) => m.stage === i && (m.state === 'queued' || m.state === 'running'));
    let running = here.filter((m) => m.state === 'running');
    for (const m of running) {
      m.prog += dt / stageTime(id);
      if (m.prog < 1) continue;
      const hit = m.defects.filter((k) => st.catches.includes(k));
      if (hit.length) {
        m.defects = m.defects.filter((k) => !hit.includes(k));
        m.state = 'fixing'; m.prog = 0;
        S.cur.caught += hit.length;
        recordTime(m.wait * 0.5);
        hit.forEach((k) => log(`!${m.id} ${id} ✗ FAILED  ${DEFECTS[k].msg}`, 'fail'));
      } else if (i === S.pipeline.length - 1) ship(m);
      else { m.stage = i + 1; m.state = 'queued'; m.prog = 0; }
    }
    running = here.filter((m) => m.state === 'running' && m.stage === i);
    const free = stageCap(id) - running.length;
    here.filter((m) => m.state === 'queued' && m.stage === i).slice(0, Math.max(0, free)).forEach((m) => { m.state = 'running'; m.prog = 0; });
  }
  // an empty pipeline ships straight to main
  if (!S.pipeline.length) S.mrs.filter((m) => m.state === 'queued').forEach((m) => ship(m));
  S.mrs = S.mrs.filter((m) => m.state !== 'shipped');

  if (S.clock <= 0) endRelease();
}

// ═══════════════════════════ phases ═══════════════════════════
function show(id) { ['s-brief', 's-board', 's-review', 's-final'].forEach((s) => ($('#' + s).hidden = s !== id)); scrollTo({ top: 0 }); }

function plan() {
  S.rel++; S.phase = 'plan'; S.clock = REL_LEN; S.mrs = []; S.recent = []; S.fric = 0;
  S.cur = { rel: S.rel, shipped: 0, clean: 0, caught: 0, escapes: [], fricSum: 0, fricN: 0 };
  logLines.length = 0;
  log(`release ${S.rel} planning. edit .gitlab-ci.yml, then start the release.`, 'dim');
  show('s-board'); render(true);
}

function startRun() {
  if (lint().length) return;
  S.phase = 'run'; S.paused = false; S.spawnT = 0.5;
  log(`release ${S.rel} branch open. merge requests incoming.`, 'dim');
  render(true);
}

function endRelease() {
  S.phase = 'review';
  const c = S.cur, have = evidence(), need = RELEASES[S.rel - 1].evidence;
  const avgFric = c.fricN ? Math.round(c.fricSum / c.fricN) : 0;
  const parts = [
    ['Clean merges', c.clean * 10],
    ['Escaped defects', -c.escapes.reduce((a, e) => a + DEFECTS[e.k].sev, 0)],
    ...need.map((e) => [`Evidence: ${e}`, have.has(e) ? 20 : -30]),
    ['Low friction bonus', Math.round((100 - avgFric) * 0.3)],
  ];
  const total = parts.reduce((a, [, v]) => a + v, 0);
  S.score += total;
  const earned = 3 + Math.floor(c.clean / 5);
  S.budget += earned; S.earned = earned; S.cart = new Set();
  S.history.push({ ...c, total, avgFric });

  const last = S.rel === RELEASES.length;
  $('#s-review').innerHTML = toHTML(html`
    <p class="kicker mono">release ${S.rel} of ${RELEASES.length} · release readiness review</p>
    <h1>${total >= 0 ? 'Release approved.' : 'Release approved, with findings.'} <span class="${total >= 0 ? 'good' : 'bad'}">${total >= 0 ? '+' : ''}${total}</span></h1>
    <div class="grid2">
      <div>
        <h2>Scorecard</h2>
        <table class="score">${parts.map(([k, v]) => html`<tr><td>${k}</td><td class="${v >= 0 ? 'good' : 'bad'}">${v >= 0 ? '+' : ''}${v}</td></tr>`)}
          <tr class="sum"><td>Release total</td><td>${total}</td></tr></table>
        <p class="muted small">${c.shipped} merged · ${c.caught} defects caught in CI · average friction ${avgFric}%</p>
      </div>
      <div>
        <h2>${c.escapes.length ? 'What escaped' : 'Nothing escaped'}</h2>
        ${c.escapes.length
          ? html`<ul class="escapes">${c.escapes.map((e) => html`<li><b>!${e.id} ${T(DEF_TERM[e.k], DEFECTS[e.k].label)}.</b> ${DEFECTS[e.k].boom} <span class="muted">Caught by: ${catchers(e.k)}.</span><span class="lesson">Lesson: ${LESSONS[e.k]}</span></li>`)}</ul>`
          : html`<p>Every defect that entered the pipeline was caught before main. That's the job.</p>`}
        ${need.filter((e) => !have.has(e)).length ? html`<p class="bad small">Accreditor: missing evidence (${need.filter((e) => !have.has(e)).join(', ')}). Evidence should fall out of the build, not get assembled by hand afterward.</p>` : ''}
      </div>
    </div>
    ${last ? '' : html`
      <div id="shop-wrap">${shopHTML()}</div>
      <h2 class="mt">Coming in release ${S.rel + 1}</h2>
      <ul class="threats">${Object.entries(DEFECTS).filter(([, d]) => d.rel === S.rel + 1).map(([k, d]) => html`<li><b>${T(DEF_TERM[k], d.label)}</b> <span class="muted">caught by ${catchers(k)}${mitigation(k) ? `, or reduced by ${mitigation(k).label}` : ''}</span></li>`)}
        ${RELEASES[S.rel].evidence.filter((e) => !need.includes(e)).map((e) => html`<li><b>Accreditor wants: ${e}</b></li>`)}</ul>`}
    <div class="row mt"><button class="btn primary" type="button" id="b-next">${last ? 'Final report →' : `Plan release ${S.rel + 1} →`}</button></div>`);
  show('s-review'); render();
}

const catchers = (k) => Object.entries(STAGES).filter(([, s]) => s.catches.includes(k)).map(([, s]) => s.label).join(' or ');

const cartCost = () => [...S.cart].reduce((a, k) => a + UPGRADES[k].cost, 0);
const hoursLeft = () => S.budget - cartCost();

// ── planning ahead: how many stages would it take to cover release `rel`, given a set of owned upgrades?
const owns = (u, extra) => lvl(u) > 0 || S.cart.has(u) || extra.has(u);
function stagesNeeded(rel, extra = new Set()) {
  const need = new Set(['build']);
  for (const [k, d] of Object.entries(DEFECTS)) {
    if (d.rel > rel) continue;
    const m = MITIGATIONS[k];
    if (m && m[1] >= 70 && owns(m[0], extra)) continue;                 // a strong upgrade stands in for the stage
    need.add(k === 'timing' || k === 'hardware' ? 'hil' : Object.keys(STAGES).find((id) => STAGES[id].catches.includes(k)));
  }
  const ev = { SBOM: ['sbom'], 'Signed artifacts': ['sign'], 'Provenance verified': ['sign', 'verify'], 'Scan results': ['sbom', 'vuln', 'license'] };
  RELEASES[rel - 1].evidence.forEach((e) => ev[e].forEach((id) => need.add(id)));
  for (const id of [...need]) STAGES[id].needs.forEach((n) => need.add(n));
  return need;
}
const plannedSlots = () => slots() + (S.cart.has('templates') ? 2 : 0);

// Why each upgrade is worth buying right now, if it is.
function recommend(k) {
  const final = RELEASES.length, now = stagesNeeded(final).size, slotsSoon = plannedSlots();
  if (owns(k, new Set()) && !(k === 'templates' && lvl(k) < UPGRADES[k].max && !S.cart.has(k))) return null;
  if (k === 'templates') return now > slotsSoon ? `Covering everything by release ${final} takes about ${now} stages. You'll have ${slotsSoon} slots.` : null;
  const saved = now - stagesNeeded(final, new Set([k])).size;
  if (saved > 0) {
    const threats = Object.entries(MITIGATIONS).filter(([, m]) => m[0] === k && m[1] >= 70).map(([t]) => DEFECTS[t].label).join(', ');
    return `Frees ${saved} slot${saved > 1 ? 's' : ''}: handles ${threats} without a dedicated stage.`;
  }
  const fric = S.history.at(-1)?.avgFric ?? 0;
  if ((k === 'runners' || k === 'cache') && fric >= 30) return `Friction was ${fric}% last release. This buys speed back.`;
  if (k === 'bench' && S.pipeline.includes('hil') && fric >= 40) return 'Your HIL bench is likely the bottleneck.';
  return null;
}

function forecastHTML() {
  const final = RELEASES.length, need = stagesNeeded(final).size, have = plannedSlots(), next = Math.min(S.rel + 1, final);
  const nextNeed = stagesNeeded(next).size;
  const ok = need <= have;
  return html`<div class="forecast ${ok ? 'ok' : 'gap'}">
    <b>Slot forecast</b>
    <span>Release ${next} needs about <b>${nextNeed}</b> stages to cover every threat and evidence item. By release ${final} it's about <b>${need}</b>. With these picks you'll have <b>${have}</b> slots.</span>
    <span>${ok ? 'That covers everything, as long as you choose the right stages.' : html`That's ${need - have} short. The upgrades marked <b>★</b> close the gap: more slots, or upgrades that handle a threat so it doesn't need its own stage.${S.cart.has('templates') && lvl('templates') + 1 < UPGRADES.templates.max ? ' Shared CI templates can be bought once per release, so plan to buy it again next time.' : ''}`}</span>
  </div>`;
}

// Upgrades are a cart: pick, change your mind, and nothing is spent until you start planning.
function shopHTML() {
  const left = hoursLeft();
  return html`
    <h2 class="mt">Invest your engineering hours</h2>
    <p class="small muted">This release earned you <b>+${S.earned}h</b> (3h base, plus 1h per 5 clean merges). Each upgrade costs the hours on its card.
      Click a card to select it, click it again to undo. Nothing is spent until you start the next release, and unspent hours carry over.</p>
    <div class="row wallet-row">
      <div class="wallet mono" aria-live="polite"><b>${left}h</b> available${S.cart.size ? html` <span class="muted">(${S.budget}h − ${cartCost()}h selected)</span>` : ''}</div>
      ${S.cart.size ? html`<button type="button" class="btn btn-sm" id="b-clear">Clear selections</button>` : ''}
    </div>
    ${forecastHTML()}
    <div class="shop">${Object.entries(UPGRADES).map(([k, u]) => {
      const have = lvl(k), picked = S.cart.has(k), maxed = have >= u.max, why = picked ? null : recommend(k);
      const short = !picked && !maxed && left < u.cost;
      const status = picked ? `Selected (${u.cost}h) · click to undo` : maxed ? 'Already owned' : short ? `Need ${u.cost - left}h more` : 'Click to select';
      return html`<div class="card-wrap"><button type="button" class="upg ${picked ? 'picked' : ''} ${maxed ? 'owned' : ''} ${why ? 'rec' : ''}" data-buy="${k}" aria-pressed="${picked}" ${picked || (!maxed && !short) ? '' : 'disabled'}>
        <span class="upg-h"><b>${why ? '★ ' : ''}${u.label}</b><span class="cost">${picked ? html`<span class="undo">✕ undo</span>` : `${u.cost}h`}</span></span>
        <span class="small muted">${u.desc}</span>
        ${why ? html`<span class="small why">Recommended: ${why}</span>` : ''}
        <span class="upg-f small"><span>${status}</span>${u.max > 1 ? html`<span class="muted">level ${have + (picked ? 1 : 0)}/${u.max}</span>` : ''}</span></button>${I(UP_TERM[k])}</div>`;
    })}</div>`;
}
function commitCart() {
  for (const k of S.cart) { S.budget -= UPGRADES[k].cost; S.up[k] = lvl(k) + 1; }
  S.cart = new Set();
}

function finalReport() {
  S.phase = 'final';
  const best = Math.max(store.get('rg:best', 0), S.score);
  store.set('rg:best', best);
  const conf = S.shipped ? Math.round((S.clean / S.shipped) * 100) : 0;
  const fric = Math.round(S.history.reduce((a, h) => a + h.avgFric, 0) / S.history.length);
  const grade = S.score >= 900 ? 'S' : S.score >= 650 ? 'A' : S.score >= 400 ? 'B' : S.score >= 150 ? 'C' : 'D';
  const email = [...CONFIG.emailReversed].reverse().join('');
  $('#s-final').innerHTML = toHTML(html`
    <p class="kicker mono">final release readiness review</p>
    <h1>Grade ${grade} · ${S.score} points</h1>
    <div class="stats">
      <div><b>${conf}%</b><span>of merges shipped clean</span></div>
      <div><b>${S.escapes.length}</b><span>defects escaped</span></div>
      <div><b>${fric}%</b><span>average developer friction</span></div>
      <div><b>${best}</b><span>best score on this browser</span></div>
    </div>
    <h2 class="mt">What you were actually doing</h2>
    <ul class="map">
      <li><b>Stage order and ${T('needs', html`<code>needs:</code>`)}</b> are pipeline-as-code design: ${T('failfast', 'fail fast')}, so the expensive stages (${T('sil', 'SIL')}, ${T('hil', 'HIL')}) only see changes that already passed the cheap ones.</li>
      <li><b>${T('sbom', 'SBOM')}, ${T('signing', 'signing')}, ${T('provenance', 'provenance')}, ${T('promote', 'verify-before-promote')}</b> are software supply-chain security: the ${T('slsa', 'SLSA')} and Sigstore ideas, with ${T('evidence', 'compliance evidence')} produced as a by-product of the build.</li>
      <li><b>${T('repro', 'Repro builds')}, ${T('pinning', 'pinned and hash-verified dependencies')}, ${T('baseimage', 'minimal hardened base images')}</b> make a build reproducible and its inputs trustworthy.</li>
      <li><b>${T('vulnscan', 'Vulnerability')} and ${T('license', 'license scanning')}</b> only matter if the findings get driven to closure, which is why escapes cost more than catches.</li>
      <li><b>SIL and HIL in CI</b> cover what flight software needs that most software doesn't: real timing and real hardware.</li>
      <li><b>${T('ssdf', 'Frameworks like NIST SSDF')}</b> describe most of this. A good pipeline turns the framework into something that runs on every merge.</li>
      <li><b>${T('friction', 'Friction')}</b> is the part people forget. A secure pipeline nobody wants to use gets bypassed. Runners, caching, shared templates and mentoring are how you buy security back without slowing the team down.</li>
    </ul>
    <div class="pitch">
      <p>Claude, Anthropic’s AI, built this game from a DevSecOps job description I gave it. I picked that description because it’s the work I like doing: CI/CD pipelines, secure builds, and the supply-chain evidence that comes out of them, for software that has to work the first time.</p>
      <p class="row wrap">
        <a class="btn primary" href="${CONFIG.resume}" download="Eric-Whatley-Resume.pdf">Download my résumé</a>
        <a class="btn" href="mailto:${email}?subject=${encodeURIComponent('Release Gate: ' + S.score + ' points')}">Email me</a>
        <a class="btn" href="/">ericwhatley.com</a>
        <button class="btn" type="button" id="b-again">Play again</button>
        <button class="btn" type="button" data-open-guide>Browse the field guide</button>
      </p>
    </div>`);
  show('s-final'); render();
}

// ═══════════════════════════ render ═══════════════════════════
function render(full = false) {
  $('#h-rel').textContent = S.rel ? `${S.rel}/${RELEASES.length}` : '–';
  $('#h-clock').textContent = S.rel ? fmt(Math.max(0, S.clock)) : '–';
  $('#h-score').textContent = S.score;
  $('#h-budget').textContent = `${S.phase === 'review' ? hoursLeft() : S.budget}h`;
  if (S.phase !== 'plan' && S.phase !== 'run') return;

  const conf = S.shipped ? Math.round((S.clean / S.shipped) * 100) : null;
  $('#m-conf').textContent = conf == null ? '–' : `${conf}%`;
  $('#m-conf-bar').style.width = `${conf ?? 0}%`;
  $('#m-fric').textContent = `${S.fric}%`;
  $('#m-fric-bar').style.width = `${S.fric}%`;
  $('#m-fric').parentElement.classList.toggle('hot', S.fric > 70);
  $('#m-ship').textContent = S.shipped;
  $('#m-esc').textContent = S.escapes.length ? `${S.escapes.length} escaped` : '';

  const running = S.phase === 'run';
  $('#b-run').hidden = running; $('#b-pause').hidden = !running; $('#b-speed').hidden = !running;
  $('#b-pause').textContent = S.paused ? '▶ resume' : '❚❚ pause';
  $('#b-speed').textContent = `${S.speed}×`;
  $('#slot-count').textContent = `${S.pipeline.length}/${slots()} slots`;
  $('#slot-help').textContent = slots() >= S.baseSlots + 2 * UPGRADES.templates.max
    ? 'All slots unlocked, and you still can’t run every stage. Lean on stages that catch more than one threat and upgrades that shrink the rest.'
    : `Each job is config to maintain and runner time to pay for, so slots are limited. Shared CI templates (bought between releases) add 2 more, up to ${S.baseSlots + 2 * UPGRADES.templates.max}.`;

  const errs = lint();
  $('#b-run').disabled = !!errs.length;
  $('#lint').innerHTML = toHTML(errs.length ? errs.map((e) => html`<div class="err">✗ ${e}</div>`) : html`<div class="okl">✓ syntax is correct${S.pipeline.length ? '' : '. (An empty pipeline merges everything. Bold.)'}</div>`);

  $('#lane').innerHTML = toHTML([
    ...S.pipeline.map((id, i) => {
      const st = STAGES[id], here = S.mrs.filter((m) => m.stage === i && (m.state === 'running' || m.state === 'queued'));
      const run = here.filter((m) => m.state === 'running'), q = here.length - run.length;
      return html`<li class="stage ${st.hil ? 'hil' : ''}">
        <div class="st-h"><span class="mono st-n">${i + 1}</span><b>${T(STAGE_TERM[id], st.label)}</b></div>
        <div class="st-meta mono">${stageTime(id).toFixed(1)}s · ×${stageCap(id)}${st.needs.length ? html` · needs ${st.needs.join(',')}` : ''}</div>
        ${redundant(id) ? html`<div class="redund small">Redundant: ${redundant(id)} already catches this</div>` : ''}
        <div class="tags">${st.catches.map((k) => html`<span class="tag term ${DEFECTS[k].rel <= S.rel ? '' : 'off'}" data-term="${DEF_TERM[k]}">${DEFECTS[k].label}</span>`)}${st.evidence ? html`<span class="tag ev term" data-term="${EV_TERM[st.evidence]}">${st.evidence}</span>` : ''}</div>
        ${running ? html`<div class="jobs">${run.map((m) => html`<div class="job mono"><span>!${m.id}</span><i><u style="width:${Math.min(100, m.prog * 100)}%"></u></i></div>`)}
          <div class="queue mono ${q > 4 ? 'hot' : ''}">${q ? `${q} queued` : 'idle'}</div></div>`
        : html`<div class="ctl"><button type="button" data-act="left" data-i="${i}" aria-label="Move ${st.label} earlier" ${i ? '' : 'disabled'}>◀</button><button type="button" data-act="right" data-i="${i}" aria-label="Move ${st.label} later" ${i < S.pipeline.length - 1 ? '' : 'disabled'}>▶</button><button type="button" data-act="remove" data-i="${i}" aria-label="Remove ${st.label}">✕</button></div>`}
      </li>`;
    }),
    ...Array.from({ length: Math.max(0, slots() - S.pipeline.length) }, () => html`<li class="stage empty"><span class="muted small">empty slot</span></li>`),
  ]);

  $('#plan-side').classList.toggle('locked', running);
  $('#tip-note').textContent = TIPS[S.rel - 1] ?? '';
  if (full || !running) {
    $('#palette').innerHTML = toHTML(Object.entries(STAGES).filter(([id]) => !S.pipeline.includes(id)).map(([id, st]) => html`<div class="card-wrap">
      <button type="button" class="pal" data-add="${id}" ${running || S.pipeline.length >= slots() ? 'disabled' : ''}>
        <b>${st.label}</b> <span class="muted mono small">${st.t}s${st.needs.length ? ` · needs ${st.needs.join(',')}` : ''}</span>
        <span class="small">${st.desc}</span>${(() => { const red = redundant(id, [...S.pipeline, id]); return red ? html`<span class="small redund">Already covered by ${red}. Probably not worth a slot.</span>` : ''; })()}</button>${I(STAGE_TERM[id])}</div>`));
    $('#threats').innerHTML = toHTML(activeDefects().map((k) => {
      const by = coveredBy(k), m = mitigation(k);
      const strong = m && m.pct >= 70;   // only a big reduction is a fair stand-in for a stage
      const cls = by.length ? 'covered' : m?.owned && strong ? 'mitigated' : 'open';
      const note = by.length ? `caught by ${by.map((id) => STAGES[id].label).join(' + ')}`
        : m?.owned && strong ? `no stage, but ${m.label} cuts it ${m.pct}%. Some risk left, often worth the slot.`
        : m?.owned ? `uncovered: ${m.label} only cuts it ${m.pct}%, not enough to skip the stage. Add ${catchers(k)}.`
        : `uncovered: add ${catchers(k)}${strong ? `, or buy ${m.label} (−${m.pct}%)` : ''}`;
      return html`<li class="${cls}"><span class="dot"></span><b>${T(DEF_TERM[k], DEFECTS[k].label)}</b>${DEFECTS[k].rel === S.rel && S.rel > 1 ? html` <span class="new">new</span>` : ''}
        <span class="muted small">${note}</span></li>`;
    }).concat(RELEASES[S.rel - 1].evidence.map((e) => {
      const want = EV_STAGES[e], missing = want.filter((id) => !S.pipeline.includes(id)).map((id) => STAGES[id].label);
      const note = missing.length ? `needs ${want.map((id) => STAGES[id].label).join(' + ')}. Missing: ${missing.join(', ')}` : `from ${want.map((id) => STAGES[id].label).join(' + ')}`;
      return html`<li class="${missing.length ? 'open' : 'covered'}"><span class="dot"></span><b>${T('evidence', 'Evidence')}: ${T(EV_TERM[e], e)}</b> <span class="muted small">${note}</span></li>`;
    })));
  }
  if (logDirty) {
    $('#log').innerHTML = toHTML(logLines.map((l) => html`<span class="${l.cls}">[${l.t}] ${l.msg}</span>\n`));
    $('#log').scrollTop = $('#log').scrollHeight; logDirty = false;
  }
}

// ═══════════════════════════ input ═══════════════════════════
document.addEventListener('click', (e) => {
  if (e.target.closest('.term')) return;   // tooltips handle their own clicks
  if (e.target.closest('[data-open-guide]')) return openGuide();
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.id === 'b-clear') { S.cart = new Set(); $('#shop-wrap').innerHTML = toHTML(shopHTML()); return render(); }
  if (b.id === 'b-start') return plan();
  if (b.id === 'b-run') return startRun();
  if (b.id === 'b-pause') { S.paused = !S.paused; return render(); }
  if (b.id === 'b-speed') { S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 4 : 1; return render(); }
  if (b.id === 'b-next') { commitCart(); return S.rel >= RELEASES.length ? finalReport() : plan(); }
  if (b.id === 'b-again') { S = fresh(); show('s-brief'); return render(); }
  if (b.dataset.add && S.phase === 'plan' && S.pipeline.length < slots()) { S.pipeline.push(b.dataset.add); return render(true); }
  if (b.dataset.act && S.phase === 'plan') {
    const i = +b.dataset.i, p = S.pipeline;
    if (b.dataset.act === 'remove') p.splice(i, 1);
    else { const j = b.dataset.act === 'left' ? i - 1 : i + 1; [p[i], p[j]] = [p[j], p[i]]; }
    return render(true);
  }
  if (b.dataset.buy) {
    const k = b.dataset.buy, u = UPGRADES[k];
    if (S.cart.has(k)) S.cart.delete(k);
    else if (hoursLeft() >= u.cost && lvl(k) < u.max) S.cart.add(k);
    $('#shop-wrap').innerHTML = toHTML(shopHTML());
    $(`[data-buy="${k}"]`)?.focus();
    render();
  }
});
addEventListener('keydown', (e) => {
  if (e.key === ' ' && S.phase === 'run' && !e.target.closest('button')) { e.preventDefault(); S.paused = !S.paused; render(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && S.phase === 'run') { S.paused = true; render(); } });

// ═══════════════════════════ tooltips ═══════════════════════════
// One shared tooltip, positioned next to whatever term is hovered, focused or tapped.
const tip = Object.assign(document.createElement('div'), { id: 'tip', role: 'tooltip', hidden: true });
document.body.append(tip);
let anchor = null;
function showTip(el) {
  const g = GLOSSARY[el.dataset.term]; if (!g) return;
  if (anchor && anchor !== el) anchor.removeAttribute('aria-describedby');
  anchor = el;
  tip.innerHTML = toHTML(html`<b>${g.t}</b><span>${g.d}</span><span class="tip-more">${g.g} · open the field guide for all terms</span>`);
  tip.hidden = false;
  el.setAttribute('aria-describedby', 'tip');
  const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = `${clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8)}px`;
  tip.style.top = `${r.top - h - 10 > 8 ? r.top - h - 10 : r.bottom + 10}px`;
}
function hideTip() { anchor?.removeAttribute('aria-describedby'); anchor = null; tip.hidden = true; }
document.addEventListener('mouseover', (e) => { const t = e.target.closest?.('.term'); if (t) showTip(t); });
document.addEventListener('mouseout', (e) => { if (e.target.closest?.('.term') && !e.relatedTarget?.closest?.('.term')) hideTip(); });
document.addEventListener('focusin', (e) => { const t = e.target.closest?.('.term'); t ? showTip(t) : hideTip(); });
document.addEventListener('click', (e) => {
  const t = e.target.closest('.term');
  if (t) { e.preventDefault(); anchor === t && !tip.hidden ? hideTip() : showTip(t); }
  else if (!e.target.closest('#tip')) hideTip();
}, true);
addEventListener('scroll', hideTip, { passive: true });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hideTip();
  const t = e.target.closest?.('.info.term');
  if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showTip(t); }
});

// ═══════════════════════════ field guide ═══════════════════════════
function renderGuide(q = '') {
  const needle = q.trim().toLowerCase();
  const hits = Object.values(GLOSSARY).filter((g) => !needle || `${g.t} ${g.d}`.toLowerCase().includes(needle));
  const groups = [...new Set(hits.map((g) => g.g))];
  $('#guide-list').innerHTML = toHTML(groups.length ? groups.map((grp) => html`<h3>${grp}</h3><dl>${hits.filter((g) => g.g === grp).map((g) => html`<dt>${g.t}</dt><dd>${g.d}</dd>`)}</dl>`) : html`<p class="muted">No terms match “${q}”.</p>`);
}
function openGuide() {
  hideTip();
  if (S.phase === 'run') { S.paused = true; render(); }
  renderGuide($('#guide-q').value);
  $('#guide').showModal();
  $('#guide-q').focus();
}
$('#guide-q').addEventListener('input', (e) => renderGuide(e.target.value));
$('#b-guide').addEventListener('click', openGuide);
$('#guide-close').addEventListener('click', () => $('#guide').close());
$('#guide').addEventListener('click', (e) => { if (e.target === $('#guide')) $('#guide').close(); });

// ═══════════════════════════ loop ═══════════════════════════
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (S.phase === 'run' && !S.paused) {
    const step = dt * S.speed;
    for (let left = step; left > 0 && S.phase === 'run'; left -= 0.05) tick(Math.min(0.05, left));
    acc += dt;
    if (acc > 0.1) { acc = 0; render(); }
  }
  requestAnimationFrame(frame);
}
// Local playtesting only: drive the clock by hand when the tab can't animate.
if (location.hostname === '127.0.0.1') window.__rg = { state: () => S, advance: (sec) => { for (let t = 0; t < sec && S.phase === 'run'; t += 0.05) tick(0.05); render(); } };

const best = store.get('rg:best', 0);
if (best) $('#best').textContent = `Best score on this browser: ${best}`;
render();
requestAnimationFrame(frame);
