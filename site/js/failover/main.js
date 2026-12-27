// main.js: FAILOVER's page. Title screen, the course list, one lesson step at a time (board, meter,
// instruments, tasks), the code book, and saves. The physics lives in engine/; this file is glue.
import { Lab } from './engine/lab.js';
import { METER, fmt } from './engine/board.js';
import { describeTime } from './engine/protect.js';
import * as Save from './engine/save.js';
import { TIER1 } from './content/tier1.js';
import { TIER2 } from './content/tier2.js';
import { EXAM1, examQuestions, passMark } from './content/exam1.js';
import { newSeed } from './engine/rng.js';
import { TROUBLE, jobStars } from './content/trouble.js';
import { CARDS } from './content/review.js';
import * as Deck from './engine/review.js';
import { CHALLENGES, CHALLENGE_LEVELS } from './content/challenges.js';
import { TIER2C_A, TIER2C_B } from './content/tier2c.js';
import { EXAM2 } from './content/exam2.js';
import { TIER3_A } from './content/tier3.js';
import { TIER3_B, TIER3_JOB } from './content/tier3b.js';
import { EXAM3 } from './content/exam3.js';
import { CODEBOOK } from './content/codebook.js';
import { GLOSSARY, GLOSSARY_BY_ID } from './content/glossary.js';
import { EDITION } from './content/reference.js';
import { render } from './ui/board.js';
import * as Inst from './ui/instruments.js';
import { drawMeter } from './ui/meter.js';
import { evaluate, show } from './engine/calc.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const TIERS = [
  { n: 1, name: 'Apprentice · first principles', lessons: [...TIER1, EXAM1] },
  { n: 2, name: 'Journeyman · residential', lessons: [...TIER2, TROUBLE, ...TIER2C_A, EXAM2, ...TIER2C_B] },
  { n: 3, name: 'Master · commercial and industrial', lessons: [...TIER3_A, ...TIER3_B, EXAM3, TIER3_JOB], exam: EXAM3 },
];
const ALL = TIERS.flatMap((t) => t.lessons);
const EVERY = [...ALL, ...CHALLENGES];
const lessonById = (id) => EVERY.find((l) => l.id === id);

let { profile, broken, error: brokenWhy } = Save.load();
profile.terms ??= {};
let lesson = null, stepIdx = 0, lab = null, stats = { wrong: 0, nearMisses: 0 };
const ui = { tool: 'operate', selected: null, get clamp() { return lab?.board.meter.mode === 'CLAMP' ? lab.board.meter.clamp : null; }, clampable: (p) => lab?.board.meter.mode === 'CLAMP' && ['run', 'cable', 'heater', 'lamp', 'resistor'].includes(p.kind) };
window.failover = { get lab() { return lab; }, get profile() { return profile; } };

// ---------------------------------------------------------------- title screen
function title() {
  const any = Object.keys(profile.lessons).length > 0;
  $('#b-start').textContent = any ? 'Continue →' : 'Start the apprenticeship →';
  $('#title-err').textContent = broken ? `Your saved progress couldn’t be loaded (${brokenWhy}). It’s been set aside, not deleted: open Saves to download it.` : '';
}
let countedSession = false;
$('#b-start').addEventListener('click', () => {
  // A session is one visit you actually play: the review deck is spaced in these, never in clock time.
  if (!countedSession) { countedSession = true; profile.sessions = (profile.sessions ?? 0) + 1; persist(); }
  $('#title').hidden = true; $('#app').hidden = false;
  const cur = profile.current && lessonById(profile.current.lesson) ? profile.current : { lesson: firstUnfinished(), step: 0 };
  openLesson(cur.lesson, cur.step);
});
$('#b-chal').addEventListener('click', () => {
  if (!countedSession) { countedSession = true; profile.sessions = (profile.sessions ?? 0) + 1; persist(); }
  $('#title').hidden = true; $('#app').hidden = false;
  openLesson((CHALLENGES.find((c) => (profile.lessons[c.id]?.best ?? 0) < 3) ?? CHALLENGES[0]).id, 0);
  $('#course .challenges')?.scrollIntoView({ block: 'nearest' });
});
const firstUnfinished = () => (ALL.find((l) => !profile.lessons[l.id]?.done) ?? ALL[0]).id;

// ---------------------------------------------------------------- header and course
function rank() {
  const done = (l) => profile.lessons[l.id]?.done;
  const t1 = [...TIER1, EXAM1].every(done);
  if (TIERS[2].exam && done(TIERS[2].exam)) return 'Master electrician';
  if (done(EXAM2)) return TIERS[1].lessons.every(done) ? 'Journeyman electrician' : 'Journeyman (new)';
  if (t1 && TIERS[1].lessons.filter(done).length >= 8) return 'Third-year apprentice';
  if (t1) return 'Second-year apprentice';
  return 'First-year apprentice';
}
function header() {
  let cls = 0, ojt = 0;
  for (const l of ALL) if (profile.lessons[l.id]?.done) { cls += l.hours.class; ojt += l.hours.ojt; }
  $('#rank').textContent = rank();
  $('#hours').textContent = `${cls} classroom h · ${ojt} on-the-job h`;
  reviewCount();
}
function course() {
  const nav = $('#course');
  nav.innerHTML = TIERS.map((t) => `<div class="tier"><h3>Tier ${t.n} · ${esc(t.name)}</h3>${t.lessons.length ? `<ol>${t.lessons.map((l) => {
    const p = profile.lessons[l.id], on = lesson?.id === l.id;
    const prog = l.make ? (p?.best !== undefined ? `<span class="muted small">best ${p.best}${l.trouble ? '★' : ''}</span>` : '') : p ? `<span class="muted small">${p.step}/${l.steps.length}</span>` : '';
    return `<li><button type="button" class="lsn ${on ? 'on' : ''} ${p?.done ? 'done' : ''}" data-lesson="${l.id}"><span class="mono">${l.exam ? '★' : l.id}</span> ${esc(l.title)} ${p?.done ? '<span class="ok">✓</span> ' : ''}${p?.done && !l.make ? '' : prog}</button></li>`;
  }).join('')}</ol>` : `<p class="muted small">${esc(t.soon)}</p>`}</div>`).join('') + challengeNav();
}
// Challenges: practical jobs apart from the course, open from the start, getting harder down the list.
function challengeNav() {
  return `<div class="tier challenges"><h3>⚡ Challenges · practical jobs</h3><p class="muted small">Any time, in any order. Each try hides a new fault.</p>${CHALLENGE_LEVELS.map((lv) => {
    const list = CHALLENGES.filter((c) => c.level === lv.n);
    if (!list.length) return '';
    return `<h4 class="small">Level ${lv.n} · ${esc(lv.name)}</h4><ol>${list.map((c) => {
      const p = profile.lessons[c.id], on = lesson?.id === c.id;
      return `<li><button type="button" class="lsn ${on ? 'on' : ''} ${p?.done ? 'done' : ''}" data-lesson="${c.id}" title="${esc(c.blurb)}"><span class="mono">${c.id.toUpperCase().replace('.', '')}</span> ${esc(c.title)} ${p?.best !== undefined ? `<span class="muted small">${'★'.repeat(p.best)}${'☆'.repeat(3 - p.best)}</span>` : ''}</button></li>`;
    }).join('')}</ol>`;
  }).join('')}</div>`;
}
$('#course').addEventListener('click', (e) => { const b = e.target.closest('[data-lesson]'); if (b) openLesson(b.dataset.lesson, 0); });

// ---------------------------------------------------------------- lessons
function openLesson(id, step = 0) {
  lesson = lessonById(id);
  stats = { wrong: 0, nearMisses: 0 };
  if (lesson.make) {
    // An exam's questions (and a troubleshooting lesson's faults) come from its seed. You can't go back to an
    // earlier part (you've seen its answers), and a finished attempt leaves a fresh seed for the next one.
    const rec = (profile.lessons[id] ??= { step: 0, done: false });
    if (!Number.isInteger(rec.seed)) resetAttempt(rec);
    rec.marks ??= [];
    rec.reroll ??= [];
    // A part you'd already seen and left unfinished (a reload, or leaving and coming back) comes back with
    // new numbers, so looking the answers up in between doesn't help. The other parts keep theirs.
    if (rec.opened === rec.step) rec.reroll[rec.step] = newSeed();
    lesson.steps = lesson.make(rec.seed).map((s, k) => (Number.isInteger(rec.reroll[k]) ? lesson.make(rec.reroll[k])[k] : s));
    step = Math.min(rec.step, lesson.steps.length - 1);
  }
  openStep(Math.min(step, lesson.steps.length - 1));
}
function openStep(i) {
  if (lesson.make) i = Math.min(profile.lessons[lesson.id].step, lesson.steps.length - 1);
  stepIdx = i;
  const step = lesson.steps[i];
  lab = new Lab(step);
  seenTrips = 0; seenNotes = 0;
  ui.tool = 'operate'; ui.selected = null;
  halt(false);
  profile.current = { lesson: lesson.id, step: i };
  const rec = (profile.lessons[lesson.id] ??= { step: 0, done: false });
  rec.step = Math.max(rec.step, i);
  if (lesson.make) rec.opened = i;
  persist();
  $('#l-num').textContent = lesson.exam ? (lesson.examLabel ?? 'Tier 1 exam') : lesson.challenge ? `Challenge ${lesson.id.toUpperCase().replace('.', '')} · level ${lesson.level}` : `Lesson ${lesson.id}`;
  $('#l-title').textContent = lesson.title;
  $('#l-steps').innerHTML = lesson.steps.map((s, k) => `<button type="button" class="stp ${k === i ? 'on' : ''} ${k < (profile.lessons[lesson.id]?.step ?? 0) || profile.lessons[lesson.id]?.done ? 'seen' : ''}" data-step="${k}" title="${esc(s.title)}" ${lesson.make && k !== i ? 'disabled' : ''}>${k + 1}</button>`).join('');
  $('#s-title').textContent = step.title;
  $('#l-body').innerHTML = linkTerms(step.body, new Set());
  const lo = $('#leaves');
  lo.hidden = !step.leavesOut;
  lo.querySelector('p').innerHTML = linkTerms(esc(step.leavesOut ?? ''), new Set());
  $('#boardwrap').hidden = !step.board.parts.length;
  $('#app').classList.toggle('boxview', step.view === 'box');
  $('#done-card').hidden = true;
  course(); header(); tools(); controls(); meterPanel(true); refresh();
  saveTerms();
  $('#lesson').scrollTop = 0;
}
$('#l-steps').addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) openStep(+b.dataset.step); });

function persist() { try { Save.save(profile); } catch { /* storage full or blocked: progress just isn't kept */ } }

// After any action: draw, report trips, track safety notes, update tasks.
let seenTrips = 0, seenNotes = 0;
function refresh(note) {
  render($('#board'), lab, ui);
  meterPanel();
  instruments();
  tasks();
  const msgs = [];
  if (note) msgs.push(note);
  for (const t of lab.trips.slice(seenTrips)) {
    if (t.kind === 'breaker') msgs.push(`⚡ Breaker ${lab.part(t.id)?.label ?? t.id} tripped: ${fmt(t.amps, 'A')} on a ${t.rating} A breaker, cleared in ${describeTime(t.t)} (${t.why === 'magnetic' ? 'magnetic, instantaneous' : 'thermal, overload'}). Click it to reset.`);
    if (t.kind === 'gfci') msgs.push(`⚡ The GFCI tripped: ${fmt(t.amps, 'A')} was leaving on the hot and not coming back on the neutral. It opened in about ${describeTime(t.t)}. Click it to reset.`);
    if (t.kind === 'meterFuse') msgs.push(`💥 The meter’s 10 A fuse blew: ${fmt(t.amps, 'A')} through it.`);
  }
  seenTrips = lab.trips.length;
  const fresh = halted ? [] : lab.notes.slice(seenNotes);
  for (const n of fresh) { msgs.push('⚠ ' + n); stats.nearMisses++; }
  seenNotes = lab.notes.length;
  toast(msgs.join('<br>'));
  if (fresh.length) nearMiss(fresh[0]);
}

// A near miss ends the attempt, with what would have happened for real. A lesson step or an exam part starts
// over; a service call (a troubleshooting job or a challenge) is over, and the next try gets a new fault.
const WHY = [
  [/amps across a source/, 'In amps mode the meter is nearly a plain wire, so across a source it’s a dead short through the meter and your hands. On a panel with thousands of amps available, a meter with a cheap fuse can turn into an arc flash. Volts across, amps in series with the circuit opened up.'],
  [/resistance on a live/, 'An ohmmeter pushes its own small current and reads the result, so on a live circuit it reads nonsense, and on mains voltage the meter can be damaged or fail in your hand. Switch it off, lock it out, test that it’s dead, and then measure ohms.'],
];
let halted = false;
function halt(on) { halted = on; $('#app').classList.toggle('halted', on); }
function resetAttempt(rec) { rec.seed = newSeed(); rec.marks = []; rec.step = 0; rec.reroll = []; delete rec.opened; }
function nearMiss(note) {
  halt(true);
  const why = WHY.find(([re]) => re.test(note))?.[1] ?? '';
  const job = lesson.trouble;
  if (job) {
    const rec = profile.lessons[lesson.id];
    rec.nearMisses = (rec.nearMisses ?? 0) + 1;
    resetAttempt(rec); persist(); course();
  }
  $('#done-card').hidden = false;
  $('#done-card').innerHTML = `<h3>⚠ Near miss: ${job ? 'the call is over' : 'this step starts over'}</h3>
    <p>${esc(note)}</p>${why ? `<p class="small">${esc(why)}</p>` : ''}
    <p class="small muted">${job ? 'On a real job a near miss stops the work until you’ve worked out what went wrong. The next try has a new fault.' : 'Nothing was hurt here, but on a real job this is where it stops. Try the step again, the safe way.'}</p>
    <div class="row">${job ? `<button type="button" class="btn primary" data-lesson="${lesson.id}">Start again with a new fault</button>` : '<button type="button" class="btn primary" data-restep>Start the step over</button>'}</div>`;
  $('#done-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
let toastTimer = 0;
function toast(html) {
  const t = $('#toast');
  if (!html) return;
  t.innerHTML = html; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 7000);
}

// ---------------------------------------------------------------- toolbar and board clicks
function tools() {
  const step = lab.step, flips = (step.toggles ?? []).length > 0;
  const list = [['operate', '✋ Operate', flips ? 'Click a switch, breaker or other control on the board to operate it' : 'Nothing on this board to flip: pick a tool to work with it']];
  if (step.board.removable || step.view === 'box' || step.board.links?.some((l) => l.removable)) list.push(['wire', '〰 Wire', step.view === 'box' ? 'Click two ends to splice or land them; click a wire you added to remove it' : 'Click a wire to lift it; click two terminals to add one']);
  if (step.meter?.length) list.push(['red', '🔴 Red probe', 'Click a terminal for the red (+) probe'], ['black', '⚫ Black probe', 'Click a terminal for the black (COM) probe']);
  if (step.tools?.includes('tape')) list.push(['tape', '🏷 Tape', 'Click a white conductor’s end to re-identify it as a hot']);
  if (!list.some(([k]) => k === ui.tool)) ui.tool = 'operate';
  // A board with nothing to click (the bender, a drawing) gets no toolbar: its controls sit under it.
  $('#tools').hidden = list.length === 1 && !flips;
  $('#tools').innerHTML = list.map(([k, txt, tip]) => `<button type="button" class="btn tool ${ui.tool === k ? 'on' : ''}" data-tool="${k}" title="${esc(tip)}" aria-pressed="${ui.tool === k}">${txt}</button>`).join('') + `<span class="hint small muted" id="tool-hint">${esc(list.find(([k]) => k === ui.tool)?.[2] ?? '')}</span>`;
}
$('#tools').addEventListener('click', (e) => { const b = e.target.closest('[data-tool]'); if (!b) return; ui.tool = b.dataset.tool; ui.selected = null; tools(); render($('#board'), lab, ui); });

function boardClick(target) {
  if (halted) return;
  const term = target.closest('[data-term]')?.dataset.term, link = target.closest('[data-link]')?.dataset.link, partId = target.closest('[data-part]')?.dataset.part;
  const m = lab.board.meter;
  if (m.mode === 'CLAMP' && (link || partId) && !term) {
    const id = link ?? partId, p = lab.part(id);
    if (link || ui.clampable(p)) { lab.clamp(id); refresh(); return; }
  }
  if (term && (ui.tool === 'red' || ui.tool === 'black')) {
    if (m.mode === 'CLAMP') { toast('The clamp meter doesn’t use probes: click a wire run or cable.'); return; }
    lab.probe(ui.tool, term);
    if (ui.tool === 'red' && m.mode !== 'NCV' && !m.black) { ui.tool = 'black'; tools(); }
    refresh(); return;
  }
  if (term && ui.tool === 'wire') {
    if (!ui.selected) { ui.selected = term; render($('#board'), lab, ui); return; }
    const r = lab.addLink(ui.selected, term);
    ui.selected = null; refresh(r.note ?? (r.msg ? r.msg : '')); return;
  }
  if (term && ui.tool === 'tape') {
    if (!/\.wht$/.test(term)) { toast('Only a white conductor needs re-identifying.'); return; }
    lab.tape(term); refresh(); return;
  }
  if (link && ui.tool === 'wire') {
    if (!lab.removeLink(link)) toast('That connection is part of the setup and stays.');
    refresh(); return;
  }
  if (partId && (lab.step.toggles ?? []).includes(partId)) { lab.toggle(partId); refresh(); return; }
  if (term && ui.tool === 'operate') toast('Pick a tool first: a probe to measure, or Wire to connect.');
}
$('#board').addEventListener('click', (e) => boardClick(e.target));
$('#board').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); boardClick(e.target); } });

function controls() {
  const el = $('#controls'), list = lab.step.controls ?? [];
  el.innerHTML = list.map((c, i) => {
    const first = lab.part([].concat(c.parts)[0]);
    return `<label>${esc(c.label)} <select data-ctl="${i}">${c.options.map(([v, t]) => `<option value="${i}:${esc(JSON.stringify(v))}" ${first[c.param] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  }).join('');
  el.hidden = !list.length;
}
$('#controls').addEventListener('change', (e) => {
  const s = e.target.closest('[data-ctl]'); if (!s || halted) return;
  const c = lab.step.controls[+s.dataset.ctl], v = JSON.parse(s.value.slice(s.value.indexOf(':') + 1));
  lab.set(c.parts, c.param, v); refresh();
});

// ---------------------------------------------------------------- meter
function meterPanel(rebuild = false) {
  const el = $('#meter'), modes = lab.step.meter ?? [];
  el.hidden = !modes.length;
  if (!modes.length) return;
  if (rebuild || !el.querySelector('#m-body')) {
    el.innerHTML = `<h3>Meter</h3><div id="m-body" class="dmmwrap"></div><p class="small muted" id="m-note" aria-live="polite"></p>
      <div class="row"><button type="button" class="btn btn-sm" id="m-lift">Lift probes</button><button type="button" class="btn btn-sm" id="m-fuse" hidden>Replace fuse</button></div>`;
  }
  const m = lab.board.meter, r = lab.reading;
  const focused = document.activeElement?.closest?.('[data-mode]')?.dataset.mode;
  const prevAng = $('#m-body .mt-knob')?.dataset.ang;
  $('#m-body').innerHTML = drawMeter(lab, modes);
  // Turn the knob from where it was, so a dial change reads as a turn.
  const knob = $('#m-body .mt-knob');
  if (knob && prevAng !== undefined && prevAng !== knob.dataset.ang && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const to = knob.style.transform;
    knob.style.transition = 'none'; knob.style.transform = `rotate(${prevAng}deg)`;
    knob.getBoundingClientRect();
    knob.style.transition = ''; knob.style.transform = to;
  }
  if (focused) $(`#m-body [data-mode="${focused}"]`)?.focus();
  const lead = m.mode === 'A' ? ' The red lead is in the 10 A jack, as it has to be for amps.' : '';
  // where each probe is, in words, so a surprising reading (0 with both probes on one wire) explains itself
  const where = (k) => { const [id, t] = k.split('.'), p = lab.part(id); return `${p?.label ?? id} ${t}`; };
  const at = m.mode === 'CLAMP' ? '' : m.mode === 'NCV' ? (m.red ? ` Tester at ${where(m.red)}.` : '') : m.red || m.black ? ` Red on ${m.red ? where(m.red) : '(not placed)'}, black on ${m.black ? where(m.black) : '(not placed)'}.` : '';
  const zero = !r.note && m.red && m.black && ['VDC', 'VAC', 'LOZ'].includes(m.mode) && r.value !== null && Math.abs(r.value) < 0.05
    ? ' Reading 0 V means there’s no difference between these two points: they’re joined by wire, or no current is flowing through what’s between them (an open switch, say).'
    : !r.note && m.red && m.black && m.mode === 'A' && r.value !== null && Math.abs(r.value) < 1e-4 ? ' Reading 0 A means no current goes through the meter: is the circuit closed, and is the meter bridging a gap rather than a wire that’s still in place?' : '';
  $('#m-note').textContent = (r.note || `${METER[m.mode].name}.${m.mode !== 'CLAMP' && m.mode !== 'NCV' ? ' Red probe is +, black is COM.' : ''}`) + (r.note ? '' : lead) + at + zero;
  $('#m-fuse').hidden = m.fuseOk;
}
$('#meter').addEventListener('keydown', (e) => { const b = e.target.closest('[data-mode]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
$('#meter').addEventListener('click', (e) => {
  if (halted) return;
  const b = e.target.closest('[data-mode]');
  if (b) { lab.mode(b.dataset.mode); if (b.dataset.mode === 'CLAMP') toast('Clamp mode: click a wire run or cable to put the jaws around it.'); else if (ui.tool === 'operate') { ui.tool = 'red'; tools(); } refresh(); return; }
  if (e.target.id === 'm-lift') { lab.probe('red', null); lab.probe('black', null); refresh(); }
  if (e.target.id === 'm-fuse') { lab.replaceFuse(); refresh(); }
});

function instruments() {
  const el = $('#inst'), list = lab.step.instruments ?? [];
  el.hidden = !list.length;
  if (!list.length) return;
  // Predict first: the instruments would show the answer, so they wait until you've committed to a number.
  if (lab.tasks[lab.task]?.type === 'predict') {
    el.dataset.for = '';
    el.innerHTML = '<h3>Instruments</h3><p class="muted small">Hidden while you make a prediction, so they can’t give the answer away. They come back as soon as you answer.</p>';
    return;
  }
  if (el.dataset.for !== list.join() + stepIdx + lesson.id) {
    el.dataset.for = list.join() + stepIdx + lesson.id;
    el.innerHTML = list.map((k) => ({
      scope: '<h3>Oscilloscope</h3><canvas id="i-scope" class="scope" aria-label="Oscilloscope traces"></canvas><p class="small" id="i-scope-t"></p>',
      phasor: '<h3>Phasors</h3><canvas id="i-phasor" class="phasor" aria-label="Phasor diagram"></canvas><p class="small" id="i-phasor-t"></p>',
      power: '<h3>Power analyzer</h3><div id="i-power"></div>',
      shock: '<h3>Through your body</h3><div id="i-shock"></div>',
    })[k]).join('');
  }
  if (list.includes('scope')) Inst.scope($('#i-scope'), $('#i-scope-t'), lab);
  if (list.includes('phasor')) Inst.phasor($('#i-phasor'), $('#i-phasor-t'), lab);
  if (list.includes('power')) Inst.power($('#i-power'), lab);
  if (list.includes('shock')) Inst.shock($('#i-shock'), lab);
}

// ---------------------------------------------------------------- tasks
// Task text: the words that say what to touch and what state it's in stand out, so a quick read catches
// "across the switch" or "with it open". Text already inside <b> or a tag is left alone.
const KEYWORDS = /\b(open(?:ed)?|clos(?:e|ed)|switch(?:es)?|lamps?|battery|breakers?|fuse|resistors?|heaters?|motor|capacitor|inductor|transformer|primary|secondary|neutral|ground(?:ed)?|receptacle)\b/gi;
function emph(html) {
  let depth = 0;
  return html.split(/(<[^>]+>)/).map((part) => {
    if (part.startsWith('<')) { if (/^<b\b/i.test(part)) depth++; else if (/^<\/b>/i.test(part)) depth--; return part; }
    return depth > 0 ? part : part.replace(KEYWORDS, '<b class="kw">$1</b>');
  }).join('');
}
const shuffled = (n, seed) => { const a = [...Array(n).keys()]; let s = seed; for (let i = n - 1; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function tasks() {
  const el = $('#tasks'), list = lab.tasks, seen = new Set();
  const tx = (html, record = true) => linkTerms(emph(html), seen, record);
  const items = list.map((t, i) => {
    const res = lab.results[i];
    if (i < lab.task && res) return `<li class="done ${res.ok ? '' : 'missed'}"><span class="tick">${res.ok ? '✓' : '✗'}</span> ${tx(t.text)}<p class="small ${res.ok ? 'good' : 'bad'}">${res.ok ? 'Right.' : `You said ${esc(t.options ? t.options[res.got] : show(res.got))}; the answer is ${esc(t.options ? t.options[res.want] : show(+res.want.toPrecision(4)))}${t.unit ? ' ' + esc(t.unit) : ''}.`}</p>${t.explain ? `<div class="explain">${linkTerms(t.explain, seen)}</div>` : ''}</li>`;
    if (i < lab.task && t.type === 'diagnose') return `<li class="done"><span class="tick">✓</span> ${tx(t.text)}<p class="small good">${esc(t.options[t.correct].text)}: found in ${lab.measurements()} reading${lab.measurements() === 1 ? '' : 's'} (par ${lab.step.par})${lab.replaced.length ? `, after replacing ${lab.replaced.length} good part${lab.replaced.length > 1 ? 's' : ''}` : ', no good parts replaced'}.</p>${t.explain ? `<div class="explain">${linkTerms(t.explain, seen)}</div>` : ''}</li>`;
    if (i < lab.task) return `<li class="done"><span class="tick">✓</span> ${tx(t.text)}${t.type === 'grade' && lab.lastGrade ? gradeReport(lab.lastGrade) : ''}${t.explain ? `<div class="explain">${linkTerms(t.explain, seen)}</div>` : ''}</li>`;
    if (i > lab.task) return `<li class="todo">${tx(t.text, false)}</li>`;
    let body = '';
    if (t.type === 'predict') body = `<form class="ans" data-predict><input type="number" step="any" inputmode="decimal" required aria-label="Your answer"> <span class="unit">${esc(t.unit)}</span> <button class="btn primary btn-sm" type="submit">Check</button></form>${['V', 'A', 'Ω', 'W'].includes(t.unit) ? `<p class="small muted unithelp">A plain number in ${esc(t.unit)}. For smaller units use decimals: 5 m${esc(t.unit)} is 0.005.</p>` : ''}`;
    if (t.type === 'diagnose') body = `<p class="small muted method">Readings so far: <b>${lab.measurements()}</b> (par ${lab.step.par}) · good parts replaced: <b>${lab.replaced.length}</b></p><div class="choices">${t.options.map((o, k) => `<button type="button" class="btn choice ${lab.replaced.includes(k) ? 'struck' : ''}" data-diagnose="${k}" ${lab.replaced.includes(k) ? 'disabled' : ''}>${esc(o.text)}</button>`).join('')}</div>`;
    if (t.type === 'choice') body = `<div class="choices">${t.options.map((o, k) => `<button type="button" class="btn choice" data-choice="${k}">${esc(o)}</button>`).join('')}</div>`;
    if (t.type === 'order') {
      const order = shuffled(t.items.length, lesson.id.length * 31 + stepIdx * 7 + 3);
      body = `<ol class="ordered">${t.items.slice(0, lab.orderPos).map((it) => `<li>${esc(it.text)}</li>`).join('')}</ol><div class="choices">${order.filter((k) => k >= lab.orderPos).map((k) => `<button type="button" class="btn choice" data-order="${k}">${esc(t.items[k].text)}</button>`).join('')}</div>`;
    }
    if (t.type === 'grade') body = `<div class="row"><button type="button" class="btn primary" data-grade>✔ Test it</button></div>${lab.lastGrade ? gradeReport(lab.lastGrade) : ''}`;
    if (t.type === 'check' && t.hint) body = `<details class="hint"><summary>Hint</summary>${esc(t.hint)}</details>`;
    return `<li class="now"><span class="arrow">▶</span> ${tx(t.text)}${body}${lab.feedback ? `<p class="fb bad small">${esc(lab.feedback)}</p>` : ''}</li>`;
  });
  el.innerHTML = `<h3>Tasks</h3><ol class="tasklist">${items.join('')}</ol>${lab.done ? `<div class="stepdone"><b>Step complete.</b> <button type="button" class="btn primary" id="b-next">${stepIdx + 1 < lesson.steps.length ? (lesson.exam ? 'Next part →' : lesson.trouble ? 'Next job →' : 'Next step →') : lesson.exam ? 'See your result →' : lesson.challenge ? 'See your score →' : lesson.trouble ? 'See your score →' : 'Finish the lesson →'}</button></div>` : ''}`;
  el.querySelector('input')?.focus({ preventScroll: true });
  saveTerms();
}
function gradeReport(g) {
  return `<ul class="grade">${g.results.map((r) => `<li class="${r.ok ? 'good' : 'bad'}">${r.ok ? '✓' : '✗'} ${esc(r.label)}${r.ref ? ` <span class="ref mono">NEC ${esc(r.ref)}</span>` : ''}${r.detail ? `<div class="small muted">${esc(r.detail)}</div>` : ''}</li>`).join('')}</ul>`;
}
$('#tasks').addEventListener('submit', (e) => {
  if (!e.target.matches('[data-predict]') || halted) return;
  e.preventDefault();
  const v = parseFloat(e.target.querySelector('input').value.replace(',', '.'));
  if (!Number.isFinite(v)) return;
  const r = lab.answerValue(v);
  if (!r.ok) stats.wrong++;
  refresh();
});
$('#tasks').addEventListener('click', (e) => {
  if (halted) return;
  const c = e.target.closest('[data-choice]'), o = e.target.closest('[data-order]'), d = e.target.closest('[data-diagnose]');
  if (d) { if (!lab.answerDiagnose(+d.dataset.diagnose).ok) stats.wrong++; refresh(); }
  if (c) { if (!lab.answerChoice(+c.dataset.choice).ok) stats.wrong++; refresh(); }
  if (o) { if (!lab.answerOrder(+o.dataset.order).ok) stats.wrong++; refresh(); }
  if (e.target.closest('[data-grade]')) { lab.grade(); refresh(); }
  if (e.target.id === 'b-next') next();
});
function next() {
  if (lesson.exam) {
    const rec = profile.lessons[lesson.id];
    rec.marks[stepIdx] = lab.results.filter((r) => r?.ok).length;
    if (stepIdx + 1 < lesson.steps.length) { rec.step = stepIdx + 1; persist(); openStep(stepIdx + 1); return; }
    examResult(rec); return;
  }
  if (lesson.trouble) {
    const rec = profile.lessons[lesson.id];
    rec.marks[stepIdx] = jobStars(lab.measurements(), lab.replaced.length, lab.step.par);
    if (stepIdx + 1 < lesson.steps.length) { rec.step = stepIdx + 1; persist(); openStep(stepIdx + 1); return; }
    troubleResult(rec); return;
  }
  if (stepIdx + 1 < lesson.steps.length) { openStep(stepIdx + 1); return; }
  const rec = profile.lessons[lesson.id];
  const firstTime = !rec.done;
  rec.done = true; rec.step = lesson.steps.length; rec.wrong = stats.wrong; rec.nearMisses = stats.nearMisses;
  persist(); course(); header();
  const nxt = ALL[ALL.indexOf(lesson) + 1];
  const codes = (lesson.code ?? []).filter((c) => CODEBOOK[c]);
  $('#done-card').hidden = false;
  $('#done-card').innerHTML = `<h3>Lesson ${lesson.id} complete</h3>
    <p class="stars">★ finished · ${stats.wrong === 0 ? '★' : '☆'} every answer right the first time · ${stats.nearMisses === 0 ? '★' : '☆'} no near misses</p>
    <p class="small">Logged ${lesson.hours.class} classroom hours and ${lesson.hours.ojt} on-the-job hours${firstTime ? '' : ' (already counted)'}.</p>
    ${codes.length ? `<p class="small">Added to your code book: ${codes.map((c) => `<span class="ref mono">${esc(c)}</span>`).join(' ')}</p>` : ''}
    <div class="row">${nxt ? `<button type="button" class="btn primary" data-lesson="${nxt.id}">Next: ${esc(nxt.id)} ${esc(nxt.title)} →</button>` : '<p>That’s everything built so far. More is coming: troubleshooting, load calculations and a whole house.</p>'}</div>`;
  $('#done-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function examResult(rec) {
  const total = examQuestions(lesson.steps), right = rec.marks.reduce((a, b) => a + (b ?? 0), 0), need = passMark(lesson, total), passed = right >= need;
  const firstPass = passed && !rec.done;
  if (passed) rec.done = true;
  rec.best = Math.max(rec.best ?? 0, right);
  const parts = lesson.steps.map((s, k) => `<li>${esc(s.title.replace(/^Exam part \d of \d: /, ''))}: ${rec.marks[k] ?? 0} of ${s.tasks.length}</li>`).join('');
  resetAttempt(rec); // the next attempt gets new numbers
  persist(); course(); header();
  const nxt = ALL[ALL.indexOf(lesson) + 1];
  $('#done-card').hidden = false;
  $('#done-card').innerHTML = `<h3>${passed ? 'Passed' : 'Not yet'}: ${right} of ${total}</h3>
    <p>${passed ? (firstPass ? (lesson.promote ?? `That’s the pass mark (${need}) or better. You’re promoted to <b>second-year apprentice</b>, and Tier 2 is where you start working in real houses.`) : `A pass again (${need} needed). Your best is ${rec.best} of ${total}.`) : `The pass mark is ${need} of ${total}. The parts listed below show where the points went: review those lessons (and the math steps in them), then try again. A retake has all new numbers.`}</p>
    <ul class="small">${parts}</ul>
    <div class="row"><button type="button" class="btn ${passed ? '' : 'primary'}" data-retake="${lesson.id}">Take it again with new numbers</button>${passed && nxt ? `<button type="button" class="btn primary" data-lesson="${nxt.id}">Next: ${esc(nxt.id)} ${esc(nxt.title)} →</button>` : ''}</div>`;
  $('#done-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function challengeResult(rec) {
  const got = rec.marks[0] ?? 1, firstTime = !rec.done;
  rec.done = true; rec.best = Math.max(rec.best ?? 0, got);
  resetAttempt(rec);
  persist(); course(); header();
  const nxt = CHALLENGES[CHALLENGES.indexOf(lesson) + 1];
  const guessed = lab.measurements() === 0;
  $('#done-card').hidden = false;
  $('#done-card').innerHTML = `<h3>Challenge done: <span class="stars">${'★'.repeat(got)}${'☆'.repeat(3 - got)}</span></h3>
    <p class="small">One star for finding the fault, one for replacing no good parts, and one for finding it within par.${guessed ? ' You named it without taking a reading, so no method star: on a real job a guess costs a part and a callback.' : ''}${firstTime ? '' : ` Your best here is ${rec.best} of 3.`}</p>
    <div class="row"><button type="button" class="btn ${got === 3 && nxt ? '' : 'primary'}" data-lesson="${lesson.id}">Again, with a new fault</button>${nxt ? `<button type="button" class="btn ${got === 3 ? 'primary' : ''}" data-lesson="${nxt.id}">Next: ${esc(nxt.title)} →</button>` : ''}</div>`;
  $('#done-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function troubleResult(rec) {
  if (lesson.challenge) { challengeResult(rec); return; }
  const stars = lesson.steps.map((s, k) => rec.marks[k] ?? 1), total = stars.reduce((a, b) => a + b, 0), max = 3 * lesson.steps.length;
  const firstTime = !rec.done;
  rec.done = true; rec.best = Math.max(rec.best ?? 0, total);
  resetAttempt(rec); // the next attempt gets new faults
  persist(); course(); header();
  const st = (k) => '★'.repeat(k) + '☆'.repeat(3 - k);
  $('#done-card').hidden = false;
  $('#done-card').innerHTML = `<h3>Jobs done: ${total} of ${max} stars</h3>
    <ul class="small">${lesson.steps.map((s, k) => `<li>${esc(s.title)}: <span class="stars">${st(stars[k])}</span></li>`).join('')}</ul>
    <p class="small">One star for each fault found, one for replacing no good parts, and one for finding it within par. Your best is ${rec.best} of ${max}.</p>
    <p class="small">Logged ${lesson.hours.class} classroom hour and ${lesson.hours.ojt} on-the-job hours${firstTime ? '' : ' (already counted)'}.</p>
    <div class="row"><button type="button" class="btn" data-rejobs>New jobs, new faults</button></div>`;
  $('#done-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
$('#done-card').addEventListener('click', (e) => {
  if (e.target.closest('[data-restep]')) { openStep(stepIdx); return; }
  if (e.target.closest('[data-rejobs]')) { openLesson(TROUBLE.id, 0); return; }
  if (e.target.closest('[data-retake]')) { openLesson(e.target.closest('[data-retake]').dataset.retake || EXAM1.id, 0); return; }
  const b = e.target.closest('[data-lesson]'); if (b) openLesson(b.dataset.lesson, 0);
});

// ---------------------------------------------------------------- definitions
// The first time a glossary term appears in a step's text (or in a task), it becomes a dotted link that opens its
// definition. Every term the player has been shown goes into their definitions, with the lesson it first came up in.
// Text inside <code>, links, buttons and existing terms is left alone.
const SKIP_TAGS = /^(dfn|code|a|button|summary|select|option|svg)$/i;
let termsDirty = false;
function meet(id) { if (!profile.terms[id]) { profile.terms[id] = lesson?.id ?? '1.1'; termsDirty = true; } }
function saveTerms() { if (termsDirty) { termsDirty = false; persist(); defsCount(); } }
function linkTerms(html, seen, record = true) {
  for (const gl of GLOSSARY) {
    if (seen.has(gl.id)) continue;
    const parts = html.split(/(<[^>]+>)/), re = new RegExp(gl.re.source, gl.re.flags.replace('g', ''));
    let depth = 0, hit = false;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.startsWith('<')) { const m = /^<(\/?)([a-z0-9]+)/i.exec(p); if (m && SKIP_TAGS.test(m[2])) depth += m[1] ? -1 : 1; continue; }
      if (depth > 0 || !p) continue;
      const m = re.exec(p);
      if (!m || !m[0]) continue;
      parts[i] = `${p.slice(0, m.index)}<dfn class="gl" data-def="${gl.id}" tabindex="0" role="button" title="What’s this?">${m[0]}</dfn>${p.slice(m.index + m[0].length)}`;
      hit = true;
      break;
    }
    if (hit) { html = parts.join(''); seen.add(gl.id); if (record) meet(gl.id); }
  }
  return html;
}
const sortKey = (t) => t.replace(/^[^A-Za-z]+/, '').toLowerCase();
function defsCount() { const b = $('#b-defs'); if (b) b.textContent = `📖 Definitions (${Object.keys(profile.terms).filter((k) => GLOSSARY_BY_ID[k]).length})`; }
function showDef(id, anchor) {
  const gl = GLOSSARY_BY_ID[id], pop = $('#defpop');
  if (!gl) return;
  meet(id);
  const see = (gl.see ?? []).filter((k) => GLOSSARY_BY_ID[k]);
  pop.innerHTML = `<b>${esc(gl.term)}</b><p>${linkTerms(gl.def, new Set([id]))}</p>${see.length ? `<p class="small muted">See also: ${see.map((k) => `<dfn class="gl" data-def="${k}" tabindex="0" role="button">${esc(GLOSSARY_BY_ID[k].term)}</dfn>`).join(', ')}</p>` : ''}<div class="row"><button type="button" class="btn btn-sm" data-defs-open="${id}">All definitions</button><button type="button" class="btn btn-sm" data-defpop-close>Close</button></div>`;
  pop.hidden = false;
  const vw = document.documentElement.clientWidth, r = anchor.getBoundingClientRect(), w = Math.min(340, vw - 16);
  pop.style.width = w + 'px';
  pop.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px';
  const below = r.bottom + 6, h = pop.offsetHeight;
  pop.style.top = (below + h > window.innerHeight - 8 && r.top - h - 6 > 8 ? r.top - h - 6 : below) + 'px';
  saveTerms();
}
function defsDialog(focus) {
  const q = $('#df-q').value.trim().toLowerCase();
  const got = GLOSSARY.filter((gl) => profile.terms[gl.id]).sort((a, b) => sortKey(a.term).localeCompare(sortKey(b.term)));
  const shown = got.filter((gl) => !q || gl.term.toLowerCase().includes(q) || gl.def.toLowerCase().includes(q));
  $('#df-count').textContent = `${got.length} of ${GLOSSARY.length} terms so far. New ones are added as you meet them in the lessons.`;
  $('#df-list').innerHTML = shown.length ? shown.map((gl) => `<div class="def ${gl.id === focus ? 'flash' : ''}" id="def-${gl.id}"><dt>${esc(gl.term)} <span class="muted small">· lesson ${esc(profile.terms[gl.id])}</span></dt><dd>${linkTerms(gl.def, new Set([gl.id]), false)}</dd></div>`).join('') : `<p class="muted">${got.length ? 'Nothing matches that.' : 'Nothing yet. Words with a dotted underline in the lessons are defined; you’ll collect them here.'}</p>`;
  if (!$('#defs').open) $('#defs').showModal();
  if (focus) $(`#def-${focus}`)?.scrollIntoView({ block: 'center' });
}
document.addEventListener('click', (e) => {
  const d = e.target.closest('[data-def]'), pop = $('#defpop');
  if (d && d.closest('#defs')) { meet(d.dataset.def); saveTerms(); $('#df-q').value = ''; defsDialog(d.dataset.def); return; }
  if (d) { e.preventDefault(); showDef(d.dataset.def, d); return; }
  const open = e.target.closest('[data-defs-open]');
  if (open) { pop.hidden = true; $('#df-q').value = ''; defsDialog(open.dataset.defsOpen); return; }
  if (e.target.closest('[data-defpop-close]') || (!pop.hidden && !e.target.closest('#defpop'))) pop.hidden = true;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('#defpop').hidden = true;
  const d = e.target.closest?.('dfn[data-def]');
  if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); d.click(); }
});
$('#b-defs').addEventListener('click', () => { $('#df-q').value = ''; defsDialog(); });
$('#df-q').addEventListener('input', () => defsDialog());
$('#lesson').addEventListener('scroll', () => { $('#defpop').hidden = true; }, { passive: true });

// ---------------------------------------------------------------- calculator and notes
// A corner button opens a small panel: a calculator that understands the lessons' notation, and a notes pad.
// Notes and the last few calculations are kept in this browser, separately from lesson progress.
const NOTES_KEY = 'failover:notes', HIST_KEY = 'failover:calc';
let calcAns = 0, calcHist = [];
try { calcHist = JSON.parse(localStorage.getItem(HIST_KEY) ?? '[]').filter((h) => typeof h?.q === 'string' && typeof h?.a === 'number').slice(0, 12); calcAns = calcHist[0]?.a ?? 0; } catch { calcHist = []; }
// Its home spot is just under the top bar, which wraps to two rows on a narrow screen.
function underBar() { const bar = $('#app header.bar'); $('#toolbox').style.top = (bar && !$('#app').hidden ? Math.max(8, bar.getBoundingClientRect().bottom + 8) : 60) + 'px'; }
function toolbox(open) {
  const box = $('#toolbox'), fab = $('#tb-fab');
  const show_ = open ?? box.hidden;
  box.hidden = !show_; fab.setAttribute('aria-expanded', show_);
  if (show_ && !box.style.left) underBar();
  if (show_) (box.querySelector('.tb-tab.on')?.dataset.tb === 'notes' ? $('#tb-text') : $('#tb-in')).focus();
}
function tbTab(which) {
  for (const t of document.querySelectorAll('.tb-tab')) { const on = t.dataset.tb === which; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); }
  $('#tb-calc').hidden = which !== 'calc'; $('#tb-notes').hidden = which !== 'notes';
  (which === 'notes' ? $('#tb-text') : $('#tb-in')).focus();
}
function calcHistory() {
  $('#tb-hist').innerHTML = calcHist.map((h, i) => `<li data-h="${i}" title="Use this again"><span>${esc(h.q)}</span><b>= ${esc(show(h.a))}</b></li>`).join('');
}
function calcRun() {
  const q = $('#tb-in').value, out = $('#tb-out');
  try {
    const v = evaluate(q, calcAns);
    calcAns = v; out.textContent = show(v); out.classList.remove('err');
    calcHist = [{ q, a: v }, ...calcHist.filter((h) => h.q !== q)].slice(0, 12);
    try { localStorage.setItem(HIST_KEY, JSON.stringify(calcHist)); } catch { /* fine */ }
    calcHistory();
    $('#tb-in').select();
  } catch (err) { out.textContent = err.message; out.classList.add('err'); }
}
function calcInsert(t) {
  const i = $('#tb-in'), a = i.selectionStart ?? i.value.length, b = i.selectionEnd ?? a;
  i.value = i.value.slice(0, a) + t + i.value.slice(b);
  i.focus(); i.setSelectionRange(a + t.length, a + t.length);
}
$('#tb-fab').addEventListener('click', () => toolbox());
$('#tb-close').addEventListener('click', () => { toolbox(false); $('#tb-fab').focus(); });
for (const t of document.querySelectorAll('.tb-tab')) t.addEventListener('click', () => tbTab(t.dataset.tb));
$('#tb-form').addEventListener('submit', (e) => { e.preventDefault(); calcRun(); });
$('#tb-keys').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.k !== undefined) calcInsert(b.dataset.k);
  else if (b.dataset.act === 'eq') calcRun();
  else if (b.dataset.act === 'clear') { $('#tb-in').value = ''; $('#tb-out').textContent = '0'; $('#tb-out').classList.remove('err'); $('#tb-in').focus(); }
  else if (b.dataset.act === 'back') { const i = $('#tb-in'), a = i.selectionStart ?? i.value.length; if (a > 0) { i.value = i.value.slice(0, a - 1) + i.value.slice(i.selectionEnd ?? a); i.focus(); i.setSelectionRange(a - 1, a - 1); } }
});
$('#tb-hist').addEventListener('click', (e) => { const li = e.target.closest('[data-h]'); if (!li) return; $('#tb-in').value = calcHist[+li.dataset.h].q; $('#tb-in').focus(); });
$('#toolbox').addEventListener('keydown', (e) => { if (e.key === 'Escape') { toolbox(false); $('#tb-fab').focus(); } });
try { $('#tb-text').value = localStorage.getItem(NOTES_KEY) ?? ''; } catch { /* fine */ }
let notesTimer = 0;
$('#tb-text').addEventListener('input', () => {
  clearTimeout(notesTimer);
  notesTimer = setTimeout(() => { try { localStorage.setItem(NOTES_KEY, $('#tb-text').value); $('#tb-saved').textContent = 'Saved.'; } catch { $('#tb-saved').textContent = 'Couldn’t save: browser storage is full or blocked.'; } }, 400);
});
calcHistory();
// Drag the panel by its top bar to put it anywhere; it remembers the spot. Resize from the bottom-right corner.
const POS_KEY = 'failover:toolbox-pos';
function placeToolbox(x, y) {
  const box = $('#toolbox'), w = box.offsetWidth, h = box.offsetHeight;
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  x = Math.max(4, Math.min(x, vw - w - 4)); y = Math.max(4, Math.min(y, vh - Math.min(h, 60) - 4));
  Object.assign(box.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
  return { x, y };
}
const tbHead = $('#toolbox .tb-head');
tbHead.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button') || e.button !== 0) return;
  const box = $('#toolbox'), r = box.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  tbHead.setPointerCapture(e.pointerId); box.classList.add('dragging');
  let pos = { x: r.left, y: r.top };
  const move = (ev) => { pos = placeToolbox(ev.clientX - dx, ev.clientY - dy); };
  const up = () => {
    tbHead.removeEventListener('pointermove', move); box.classList.remove('dragging');
    try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch { /* fine */ }
  };
  tbHead.addEventListener('pointermove', move);
  tbHead.addEventListener('pointerup', up, { once: true });
  tbHead.addEventListener('pointercancel', up, { once: true });
});
tbHead.addEventListener('dblclick', (e) => {
  if (e.target.closest('button')) return;
  Object.assign($('#toolbox').style, { left: '', top: '', right: '', bottom: '' });
  underBar();
  try { localStorage.removeItem(POS_KEY); } catch { /* fine */ }
});
$('#tb-fab').addEventListener('click', () => {
  if ($('#toolbox').hidden) return;
  try { const p = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null'); if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) placeToolbox(p.x, p.y); } catch { /* fine */ }
});
window.addEventListener('resize', () => { const box = $('#toolbox'); if (!box.hidden && box.style.left) placeToolbox(parseFloat(box.style.left), parseFloat(box.style.top)); });

// ---------------------------------------------------------------- review deck
const doneSet = () => new Set(ALL.filter((l) => profile.lessons[l.id]?.done).map((l) => l.id));
const reviewDue = () => Deck.dueCards(CARDS, profile, doneSet());
function reviewCount() { const b = $('#b-review'); if (b) { const k = reviewDue().length; b.textContent = `🃏 Review${k ? ` (${k})` : ''}`; b.classList.toggle('due', k > 0); } }
const rv = { queue: [], i: 0, right: 0, card: null, answered: null };
function openReview() {
  rv.queue = reviewDue(); rv.i = 0; rv.right = 0; rv.answered = null;
  rvShow(); $('#review').showModal();
}
function rvShow() {
  const el = $('#rv-card'), s = profile.sessions ?? 0;
  if (rv.i >= rv.queue.length) {
    const none = rv.queue.length === 0;
    $('#rv-count').textContent = '';
    el.innerHTML = none
      ? `<p>${doneSet().size ? 'Nothing due this session. Cards come back after more sessions: one you know well waits longer each time.' : 'Finish a lesson and its formulas and facts start turning up here as review cards.'}</p>`
      : `<p><b>${rv.right} of ${rv.queue.length}</b> right. Cards you missed come back next session; the rest come back later, and later each time you get them right.</p>`;
    reviewCount(); return;
  }
  const card = (rv.card = Deck.instance(rv.queue[rv.i], s)), a = rv.answered;
  const lsn = lessonById(card.lesson);
  $('#rv-count').textContent = `Card ${rv.i + 1} of ${rv.queue.length} · from lesson ${card.lesson}${lsn ? `, ${lsn.title}` : ''}`;
  let body = `<p class="rv-q">${esc(card.q)}</p>`;
  if (!a) body += card.options
    ? `<div class="choices">${card.options.map((o, k) => `<button type="button" class="btn choice" data-rv-choice="${k}">${esc(o)}</button>`).join('')}</div>`
    : `<form class="ans" id="rv-form"><input type="number" step="any" inputmode="decimal" required aria-label="Your answer"> <span class="unit">${esc(card.unit)}</span> <button class="btn primary btn-sm" type="submit">Check</button></form>`;
  else body += `<p class="${a.ok ? 'good' : 'bad'}">${a.ok ? '✓ Right.' : `✗ The answer: ${esc(card.options ? card.options[card.correct] : `${show(r3(card.answer))} ${card.unit}`)}.`}</p><div class="explain">${esc(card.explain)}</div><div class="row"><button type="button" class="btn primary" id="rv-next">${rv.i + 1 < rv.queue.length ? 'Next card →' : 'Done'}</button></div>`;
  el.innerHTML = body;
  (el.querySelector('input') ?? el.querySelector('#rv-next'))?.focus();
}
const r3 = (x) => +x.toPrecision(4);
function rvAnswer(x) {
  const card = rv.card, ok = Deck.check(card, x);
  profile.review ??= {};
  profile.review[card.id] = Deck.mark(profile.review[card.id], ok, profile.sessions ?? 0);
  if (ok) rv.right++;
  rv.answered = { ok }; persist(); rvShow();
}
$('#rv-card').addEventListener('submit', (e) => { e.preventDefault(); const v = parseFloat(e.target.querySelector('input').value.replace(',', '.')); if (Number.isFinite(v)) rvAnswer(v); });
$('#rv-card').addEventListener('click', (e) => {
  const c = e.target.closest('[data-rv-choice]');
  if (c) rvAnswer(+c.dataset.rvChoice);
  if (e.target.id === 'rv-next') { rv.i++; rv.answered = null; rvShow(); }
});
$('#b-review').addEventListener('click', openReview);

// ---------------------------------------------------------------- the record (and, after the Master exam, the certificate)
function openRecord() {
  const L = profile.lessons, done = (l) => L[l.id]?.done;
  let cls = 0, ojt = 0;
  for (const l of ALL) if (done(l)) { cls += l.hours.class; ojt += l.hours.ojt; }
  const master = TIERS[2].exam && done(TIERS[2].exam);
  $('#ct-h').textContent = master ? 'Certificate of completion' : 'Record of study';
  const tiers = TIERS.map((t) => { const n = t.lessons.filter(done).length; return `<tr><td>Tier ${t.n} · ${esc(t.name)}</td><td>${n} of ${t.lessons.length}</td></tr>`; }).join('');
  const exams = ALL.filter((l) => l.exam).map((l) => { const r = L[l.id]; const total = examQuestions(l.make(1)); return `<tr><td>${esc(l.title)}</td><td>${r?.done ? `passed · best ${r.best} of ${total}` : r?.best ? `best ${r.best} of ${total}` : 'not taken'}</td></tr>`; }).join('');
  const stars = CHALLENGES.reduce((s, c) => s + (L[c.id]?.best ?? 0), 0);
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  $('#ct-body').innerHTML = `<p>${master ? 'has finished every tier of FAILOVER and passed the Master exam, reaching the in-game rank of' : 'Current in-game rank:'} <b>${esc(rank())}</b>.</p>
<table class="sched"><tr><th>Course</th><th>Lessons done</th></tr>${tiers}</table>
<table class="sched"><tr><th>Exam</th><th>Result</th></tr>${exams}</table>
<p class="small">${cls} classroom hours and ${ojt} on-the-job hours (game estimates) · ${stars} of ${CHALLENGES.length * 3} challenge stars · ${today}</p>`;
  $('#cert').showModal();
}
$('#b-cert').addEventListener('click', openRecord);
$('#ct-print').addEventListener('click', () => window.print());
$('#review').addEventListener('close', reviewCount);

// ---------------------------------------------------------------- dialogs
function codebook() {
  const got = new Set(ALL.filter((l) => profile.lessons[l.id]?.done).flatMap((l) => l.code ?? []));
  const rows = Object.entries(CODEBOOK).filter(([k]) => got.has(k));
  $('#cb-list').innerHTML = rows.length ? rows.map(([k, v]) => `<li><span class="ref mono">${esc(k)}</span> <b>${esc(v.title)}</b><div class="small">${esc(v.gist)}</div></li>`).join('') : '<li class="muted">Empty so far. Finish residential lessons to collect the sections they use.</li>';
  $('#codebook').showModal();
}
$('#b-codebook').addEventListener('click', codebook);
for (const b of document.querySelectorAll('[data-open-about]')) b.addEventListener('click', () => $('#about').showModal());
for (const b of document.querySelectorAll('[data-open-saves]')) b.addEventListener('click', () => { $('#sv-broken').hidden = !localStorage.getItem(Save.BROKEN_KEY); $('#saves').showModal(); });
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target.matches('[data-close]') || e.target === d) d.close(); });
$('#sv-export').addEventListener('click', async () => {
  const blob = await Save.exportBlob(profile);
  download(blob, `failover-${new Date().toISOString().slice(0, 10)}.failover.gz`);
});
$('#sv-import').addEventListener('click', () => $('#sv-file').click());
$('#sv-file').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { profile = await Save.importBlob(f); persist(); $('#sv-msg').textContent = 'Imported.'; if (lesson) openLesson(profile.current?.lesson ?? lesson.id, profile.current?.step ?? 0); else title(); }
  catch (err) { $('#sv-msg').textContent = err.message; }
});
$('#sv-broken').addEventListener('click', () => download(new Blob([localStorage.getItem(Save.BROKEN_KEY) ?? '']), 'failover-unloadable-save.json'));
$('#sv-reset').addEventListener('click', () => {
  if (!confirm('Erase all your FAILOVER progress in this browser? Export first if you want to keep it.')) return;
  profile = Save.fresh(); persist(); $('#sv-msg').textContent = 'Progress erased.'; if (lesson) openLesson(ALL[0].id, 0); else title();
});
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

for (const b of document.querySelectorAll('[data-theme-toggle]')) b.addEventListener('click', () => {
  const t = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
  try { localStorage.setItem('ew:theme', JSON.stringify(t)); } catch { /* fine */ }
  if (lab) refresh();
});
$('#edition').textContent = EDITION;
defsCount();
$('#b-home').addEventListener('click', (e) => { e.preventDefault(); $('#app').hidden = true; $('#title').hidden = false; title(); });
window.addEventListener('resize', () => { if (lab) instruments(); });
title();
