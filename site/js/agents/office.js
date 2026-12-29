// office.js: the /agent-office page. Give a team of AI agents a goal and watch them plan, work,
// review and deliver. Words come from a recorded run, a model on the visitor's GPU, or their own key.
import { $, html, toHTML } from '../utils.js';
import { themeToggle } from '../lab/kit.js';
import { Sim, parseRun, download } from './engine.js';
import { mountRunner, inspector } from './runner.js';
import { OfficeSpace, ROLES } from './office-space.js';

themeToggle($('#theme'));
const put = (el, m) => { el.innerHTML = toHTML(m); };

const SCENARIOS = [
  { file: 'office-coffee', title: 'Launch a coffee subscription' },
  { file: 'office-postmortem', title: 'Postmortem: the expired certificate' },
];
const GOALS = [
  'Plan the launch of a neighborhood coffee subscription in 30 days on a $2,000 budget.',
  'Write a short postmortem for a two-hour login outage caused by an expired TLS certificate.',
  'Plan a one-day security awareness event for a 60-person company.',
  'Design a weekend homelab project for a beginner with a $300 budget.',
  'Pick a name and a launch plan for a free browser game about phishing.',
];
const PICKABLE = Object.keys(ROLES).filter((r) => r !== 'manager');

const space = new OfficeSpace();
let team = ['researcher', 'writer', 'analyst', 'critic'];
let recorded = null, draft = null, state = 'idle', liveLLM = null, runnerMode = 'recorded';

const sim = new Sim({
  space,
  onEvent: (ev) => { addTimeline(ev); renderBoard(); renderTeam(); renderDeliverable(); },
  onDraft: (d) => { draft = d; renderTeam(); renderBoard(); },
  onState: (s) => { state = s; renderControls(); },
});
const inspect = inspector($('#hood'));

// ── Engine panel ──
const runner = mountRunner($('#runner'), {
  onChange: (llm, mode) => { liveLLM = llm; runnerMode = mode; sim.stop(); renderSetup(); renderControls(); },
});

// ── Setup ──
put($('#goal-chips'), GOALS.map((g, k) => html`<button type="button" class="chip" data-g="${k}">${g.split(' ').slice(0, 5).join(' ')}…</button>`));
$('#goal-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b) $('#goal').value = GOALS[b.dataset.g]; });
$('#goal').value = GOALS[0];
put($('#scenario'), SCENARIOS.map((s) => html`<option value="${s.file}">${s.title}</option>`));
$('#scenario').addEventListener('change', () => loadRecorded());

function renderRoster() {
  put($('#roster'), html`<span class="role on locked" title="Every team has a manager">${ROLES.manager.icon} ${ROLES.manager.title}</span>${
    PICKABLE.map((r) => html`<button type="button" class="role" data-r="${r}" aria-pressed="${String(team.includes(r))}" title="${ROLES[r].persona}">${ROLES[r].icon} ${ROLES[r].title}</button>`)}`);
}
$('#roster').addEventListener('click', (e) => {
  const b = e.target.closest('[data-r]');
  if (!b || runnerMode === 'recorded') return;
  const r = b.dataset.r;
  if (team.includes(r)) team = team.filter((x) => x !== r);
  else if (team.filter((x) => x !== 'critic').length < 5 || r === 'critic') team.push(r);
  renderRoster(); renderSetup();
});

function renderSetup() {
  const rec = runnerMode === 'recorded';
  $('#live-setup').hidden = rec; $('#rec-setup').hidden = !rec;
  $('#roster').classList.toggle('locked-all', rec);
  $('#note-row').hidden = rec;
  if (rec && recorded) { team = recorded.meta.team; $('#goal').value = recorded.meta.goal; }
  renderRoster();
  const workers = team.filter((r) => r !== 'critic').length;
  put($('#team-hint'), rec ? 'The team and goal come from the recording.' : workers ? html`Manager plus ${workers} worker${workers > 1 ? 's' : ''}${team.includes('critic') ? ' and a critic who can send work back once' : ''}. Up to 5 workers.` : 'Add at least one worker, or the manager does everything alone.');
}

async function loadRecorded() {
  const f = $('#scenario').value;
  const res = await fetch(`/js/agents/replays/${f}.json`);
  recorded = parseRun(await res.text(), 'agent-office');
  sim.reset(); clearView();
  put($('#rec-meta'), html`<b>Goal:</b> ${recorded.meta.goal}<br><span class="muted">${recorded.meta.note}</span>`);
  renderSetup(); renderTeam(); renderControls();
}

// ── Controls ──
$('#play').addEventListener('click', async () => {
  if (state === 'running' || state === 'replaying') { sim.stop(); return; }
  if (runnerMode === 'recorded') {
    if (!recorded) await loadRecorded();
    if (state !== 'paused') { sim.reset(); clearView(); }
    await sim.replay(recorded.events, { speed: Number($('#speed').value), from: state === 'paused' ? sim.replayAt : 0 });
    return;
  }
  if (!liveLLM) { $('#runner').scrollIntoView({ behavior: 'smooth', block: 'center' }); flash($('#runner')); return; }
  sim.llm = liveLLM;
  if (state !== 'paused') {
    const goal = $('#goal').value.trim();
    if (!goal) { $('#goal').focus(); return; }
    sim.reset(); clearView();
    sim.emit({ type: 'start', goal, team: [...team] });
  }
  await sim.run();
});
$('#step').addEventListener('click', async () => {
  if (runnerMode === 'recorded' || !liveLLM || state === 'running') return;
  sim.llm = liveLLM;
  if (!space.started) { sim.reset(); clearView(); sim.emit({ type: 'start', goal: $('#goal').value.trim(), team: [...team] }); }
  state = 'running'; renderControls();
  try { await sim.step(); } catch (err) { sim.emit({ type: 'error', text: String(err?.message ?? err) }); }
  state = space.next() ? 'paused' : 'done'; renderControls();
});
$('#reset').addEventListener('click', () => { sim.reset(); clearView(); state = 'idle'; renderControls(); });
$('#export').addEventListener('click', () => {
  download(`agent-office-${new Date().toISOString().slice(0, 10)}.json`, sim.export({ goal: space.goal, team: space.team.filter((r) => r !== 'manager'), note: 'Exported from ericwhatley.com/agent-office.' }));
});
$('#import').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  try {
    const run = parseRun(await f.text(), 'agent-office');
    run.meta.note = `Imported from ${f.name}.`;
    recorded = run;
    runner.setMode('recorded');
    put($('#rec-meta'), html`<b>Goal:</b> ${run.meta.goal}<br><span class="muted">${run.meta.note}</span>`);
    sim.reset(); clearView(); renderSetup();
    await sim.replay(run.events, { speed: Number($('#speed').value) });
  } catch (err) { alert(String(err?.message ?? err)); }
  e.target.value = '';
});
$('#send-note').addEventListener('click', () => {
  const t = $('#note').value.trim();
  if (!t || !space.started) return;
  sim.emit({ type: 'user', text: t });
  $('#note').value = '';
});

function renderControls() {
  const busy = state === 'running' || state === 'replaying';
  const rec = runnerMode === 'recorded';
  put($('#play'), busy ? '⏸ Pause' : state === 'paused' ? '▶ Resume' : rec ? '▶ Play recording' : liveLLM ? '▶ Start the team' : '▶ Start (set up the engine first)');
  $('#step').hidden = rec;
  $('#step').disabled = busy || !liveLLM || state === 'done';
  $('#export').disabled = !sim.events.length || busy;
  $('#speed-wrap').hidden = !rec;
  put($('#run-state'), state === 'done' ? html`<span class="good">✓ Done</span>` : busy ? html`<span class="pulse">●</span> ${state === 'replaying' ? 'replaying' : 'running live'}` : state === 'paused' ? 'paused' : '');
}

function flash(el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

// ── Views ──
function clearView() { put($('#timeline'), ''); renderBoard(); renderTeam(); renderDeliverable(); }

function renderTeam() {
  const ids = space.started ? space.team : ['manager', ...team];
  put($('#team'), ids.map((id) => {
    const a = space.agent(id);
    const busy = draft?.agent?.id === id;
    const owned = space.tasks.filter((t) => t.owner === id);
    const doneN = owned.filter((t) => t.status === 'done').length;
    return html`<div class="agent${busy ? ' busy' : ''}">
      <div class="who"><span class="av" aria-hidden="true">${a.icon}</span><div><b>${a.name}</b><div class="small muted">${a.title}</div></div>
        <span class="small mono st">${busy ? (draft.text ? 'writing…' : 'thinking…') : owned.length ? `${doneN}/${owned.length} done` : ''}</span></div>
      ${busy ? html`<div class="draft mono" aria-hidden="true">${draft.text ? draft.text.slice(-220) : '…'}</div>` : ''}
    </div>`;
  }));
}

const COLS = [['todo', 'To do'], ['doing', 'Doing'], ['review', 'Review'], ['done', 'Done']];
function renderBoard() {
  const col = (t) => (draft && draft.target === t.id ? 'doing' : t.status);
  put($('#board'), COLS.map(([k, name]) => {
    const ts = space.tasks.filter((t) => col(t) === k);
    return html`<div class="col" data-c="${k}"><h3 class="mono small">${name} <span class="muted">${ts.length}</span></h3>
      ${ts.map((t) => html`<div class="card"><div>${t.title}</div><div class="small muted">${ROLES[t.owner]?.icon} ${ROLES[t.owner]?.name}${t.revisions ? html` · <span class="warn">revised</span>` : ''}</div></div>`)}
      ${!ts.length ? html`<div class="empty small muted">${k === 'todo' && !space.planned ? (draft?.mode === 'plan' ? 'The manager is planning…' : 'Tasks appear when the manager plans.') : '—'}</div>` : ''}</div>`;
  }));
}

function renderDeliverable() {
  const box = $('#deliverable');
  box.hidden = space.deliverable == null;
  if (space.deliverable != null) put($('#deliv-body'), space.deliverable);
}

function addTimeline(ev) {
  const tl = $('#timeline');
  const a = ev.agent ? space.agent(ev.agent) : null;
  const act = ev.action ?? {};
  let body;
  if (ev.type === 'start') body = html`<div class="sys">🎯 <b>Goal:</b> ${ev.goal}</div>`;
  else if (ev.type === 'user') body = html`<div class="msg you"><span class="av">🙋</span><div><b>You (the client)</b><p>${ev.text}</p></div></div>`;
  else if (ev.type === 'error') body = html`<div class="sys bad">⚠ ${ev.text}</div>`;
  else {
    const task = ev.target ? space.task(ev.target) : null;
    let head, detail = '';
    if (ev.mode === 'plan') { head = html`made a plan: ${space.tasks.length} tasks`; detail = html`<ol class="small">${space.tasks.map((t) => html`<li>${t.title} <span class="muted">→ ${ROLES[t.owner]?.name}</span></li>`)}</ol>`; }
    else if (ev.mode === 'work') { head = html`${task?.revisions ? 'revised' : 'finished'} “${task?.title}”`; detail = html`<details><summary class="small">Read the work</summary><div class="out">${act.output}</div></details>`; }
    else if (ev.mode === 'review') head = act.verdict === 'revise' && task?.status === 'todo' ? html`<span class="warn">sent back</span> “${task?.title}”: ${act.feedback}` : html`<span class="good">approved</span> “${task?.title}”${act.feedback ? html`: ${act.feedback}` : ''}`;
    else head = html`wrote the final deliverable`;
    body = html`<div class="msg"><span class="av">${a.icon}</span><div><b>${a.name}</b> <span class="small muted">${a.title}</span>
      <button type="button" class="hood-btn" data-i="${ev.i}" title="Show the prompt and raw output" aria-label="Show the prompt and raw output for this step">🔬</button>
      <p>${head}</p>${act.note ? html`<p class="small muted">“${act.note}”</p>` : ''}${detail}</div></div>`;
  }
  tl.insertAdjacentHTML('beforeend', `<li>${toHTML(body)}</li>`);
  tl.scrollTop = tl.scrollHeight;
}
$('#timeline').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]');
  if (!b) return;
  const ev = sim.events[Number(b.dataset.i)];
  inspect(ev, sim.promptFor(ev.i), space.agent(ev.agent).name);
});
$('#copy-deliv').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(space.deliverable ?? ''); put($('#copy-deliv'), '✓ Copied'); setTimeout(() => put($('#copy-deliv'), 'Copy'), 1500); } catch { /* clipboard blocked */ }
});

// ── Dialogs ──
for (const [btn, dlg] of [['#b-howto', '#howto'], ['#b-how', '#how']]) {
  $(btn).addEventListener('click', () => $(dlg).showModal());
  $(dlg).addEventListener('click', (e) => { if (e.target === $(dlg) || e.target.closest('[data-close]')) $(dlg).close(); });
}

renderRoster(); renderSetup(); renderControls(); renderBoard(); renderTeam();
loadRecorded();
