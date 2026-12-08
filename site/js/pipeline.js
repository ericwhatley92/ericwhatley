// pipeline.js: the /pipeline page. Edit a stage graph, review it, export it.
import { $, html, toHTML } from './utils.js';
import { themeToggle, svg } from './lab/kit.js';
import { learning } from './learn.js';
import { tabs } from './lab/tabs.js';
import { STAGES, ORDER, TEMPLATES, fromTemplate, addStage, removeStage, ancestors, schedule, validate, checklist, githubYAML, gitlabYAML, encode, decode } from './pipeline/stages.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
tabs($('[role=tablist]'));

let P = (location.hash.startsWith('#p=') && decode(location.hash.slice(3))) || fromTemplate('typical');
let sel = null;
const W = 156, H = 58, GX = 52, GY = 12, PAD = 10;

function render() {
  const S = schedule(P), F = validate(P);
  drawPipe(S, F); renderPanel(); renderFindings(F); renderCheck(); renderTiming(S, F);
  $('#o-gh').textContent = githubYAML(P);
  $('#o-gl').textContent = gitlabYAML(P);
}

// ── the diagram: one column per level, edges drawn underneath
function drawPipe(S, F) {
  const ids = ORDER.filter((id) => P.stages[id]);
  const cols = [];
  for (const id of ids) (cols[S.at[id].level] ??= []).push(id);
  const pos = {};
  cols.forEach((c, x) => c?.forEach((id, y) => { pos[id] = { x: PAD + x * (W + GX), y: PAD + y * (H + GY) }; }));
  const width = PAD * 2 + cols.length * (W + GX) - GX, height = PAD * 2 + Math.max(...cols.map((c) => c?.length ?? 0)) * (H + GY) - GY;
  const flagged = new Map();
  for (const f of F) for (const s of f.stages) if (f.level !== 'info' && (!flagged.has(s) || f.level === 'error')) flagged.set(s, f.level);
  const pipe = $('#pipe');
  pipe.style.width = `${width}px`; pipe.style.height = `${height}px`;
  put(pipe, html`${ids.map((id) => {
    const s = STAGES[id], at = S.at[id], st = P.stages[id];
    return html`<button type="button" class="stage k-${s.kind} ${sel === id ? 'sel' : ''} ${S.critical.has(id) ? 'crit' : ''} ${flagged.get(id) ?? ''}" data-id="${id}"
      style="left:${pos[id].x}px;top:${pos[id].y}px;width:${W}px;height:${H}px" aria-pressed="${sel === id}">
      <span class="sname"><span aria-hidden="true">${s.icon}</span> ${s.name}</span>
      <span class="stime mono">${s.mins ? `${at.start}–${at.end} min` : 'waits for a person'}${s.kind === 'scan' && st.blocking === false ? ' · report-only' : ''}</span>
      ${flagged.get(id) ? html`<span class="sflag" aria-label="has problems">${flagged.get(id) === 'error' ? '✗' : '⚠'}</span>` : ''}
    </button>`;
  })}`);
  const g = svg('svg', { class: 'edges', width, height, 'aria-hidden': 'true' });
  for (const id of ids) for (const n of P.stages[id].needs) {
    if (!pos[n]) continue;
    const a = pos[n], b = pos[id], x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2;
    const back = x2 <= x1; // a need in the same or a later column only happens in a loop
    const d = back ? `M${x1},${y1} C${x1 + 40},${y1 - 60} ${x2 - 40},${y2 - 60} ${x2},${y2}` : `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
    const crit = S.critical.has(id) && S.critical.has(n) && S.at[n].end === S.at[id].start;
    svg('path', { d, class: `edge ${crit ? 'crit' : ''} ${back ? 'back' : ''} ${sel && (sel === id || sel === n) ? 'hot' : ''}` }, g);
  }
  pipe.prepend(g);
}

// ── side panel: edit the selected stage, or add one
function renderPanel() {
  const unused = ORDER.filter((id) => !P.stages[id]);
  const palette = html`<p class="small"><b>Add a stage</b></p>
    ${unused.length ? html`<div class="palette">${unused.map((id) => html`<button type="button" class="btn btn-sm" data-add="${id}" title="${STAGES[id].desc}">${STAGES[id].icon} ${STAGES[id].name}</button>`)}</div>` : html`<p class="small muted">Every stage is in use.</p>`}`;
  if (!sel || !P.stages[sel]) { put($('#panel'), html`<p class="small muted">Click a stage to change what it waits for.</p>${palette}`); return; }
  const s = STAGES[sel], st = P.stages[sel], anc = ancestors(P, sel);
  const others = ORDER.filter((id) => P.stages[id] && id !== sel);
  put($('#panel'), html`<div class="row" style="justify-content:space-between"><h3>${s.icon} ${s.name}</h3><button type="button" class="btn btn-sm" id="desel" aria-label="Close">✕</button></div>
    <p class="small muted">${s.desc} About ${s.mins} min.</p>
    <p class="small"><b>Waits for</b></p>
    <div class="needs">${others.map((id) => html`<label class="chk small"><input type="checkbox" data-need="${id}" ${st.needs.includes(id) ? 'checked' : ''}> ${STAGES[id].name}${!st.needs.includes(id) && anc.has(id) ? html` <span class="muted">(already, indirectly)</span>` : ''}</label>`)}</div>
    ${s.kind === 'scan' ? html`<label class="chk small" style="margin-top:8px"><input type="checkbox" id="blocking" ${st.blocking !== false ? 'checked' : ''}> Fail the pipeline on findings</label>` : ''}
    <div class="row" style="margin-top:12px"><button type="button" class="btn btn-sm" id="remove">Remove ${s.name}</button></div>
    <hr>${palette}`);
}

function renderFindings(F) {
  if (!F.length) { put($('#findings'), html`<p class="good"><b>✓ No problems found.</b> Every deploy waits for tests, signing and the scans.</p>`); return; }
  const ORD = { error: 0, warn: 1, info: 2 };
  put($('#findings'), html`${[...F].sort((a, b) => ORD[a.level] - ORD[b.level]).map((f) => html`<div class="sig ${f.level === 'error' ? 'bad' : f.level}">
    <b>${f.level === 'error' ? '✗' : f.level === 'warn' ? '⚠' : 'ℹ'} ${f.msg}</b>
    <p class="small muted">${f.why}</p>
    ${f.stages.length ? html`<p class="small">${f.stages.map((id, i) => html`${i ? ' · ' : ''}<button type="button" class="linkish" data-sel="${id}">${STAGES[id].name}</button>`)}</p>` : ''}
  </div>`)}`);
}
function renderCheck() {
  const c = checklist(P), n = c.filter(([, ok]) => ok).length;
  put($('#check'), html`<li class="score"><b class="mono ${n >= 9 ? 'good' : n >= 5 ? 'warn' : 'bad'}">${n}/${c.length}</b></li>${c.map(([k, ok]) => html`<li class="${ok ? 'good' : 'muted'}">${ok ? '✓' : '○'} ${k}</li>`)}`);
}
function renderTiming(S, F) {
  if (F.some((f) => f.msg.startsWith('Loop'))) { put($('#timing'), html`<span class="bad">There’s a loop, so this pipeline can never finish.</span>`); return; }
  put($('#timing'), html`Runs in <b class="mono">${S.wall} min</b> with stages in parallel, versus ${S.serial} min one at a time. The highlighted chain is the ${T('critical', 'critical path')}: speeding up anything else won’t make the pipeline faster.${P.stages.approve ? ' (Plus however long the approver takes.)' : ''}`);
}

// ── controls
$('#pipe').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) { sel = sel === b.dataset.id ? null : b.dataset.id; render(); } });
document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-sel]');
  if (s) { sel = s.dataset.sel; render(); $('#pipewrap').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
  const a = e.target.closest('[data-add]');
  if (a) { addStage(P, a.dataset.add); sel = a.dataset.add; render(); return; }
  const t = e.target.closest('[data-tpl]');
  if (t) { P = fromTemplate(t.dataset.tpl); sel = null; history.replaceState(null, '', location.pathname); render(); return; }
  const c = e.target.closest('[data-copy]');
  if (c) navigator.clipboard?.writeText($(`#${c.dataset.copy}`).textContent).then(() => { c.textContent = 'Copied'; setTimeout(() => { c.textContent = 'Copy'; }, 1200); }, () => { c.textContent = 'Copy failed'; });
});
$('#panel').addEventListener('change', (e) => {
  const n = e.target.dataset.need;
  if (n) { const st = P.stages[sel]; st.needs = e.target.checked ? [...st.needs, n] : st.needs.filter((x) => x !== n); render(); return; }
  if (e.target.id === 'blocking') { P.stages[sel].blocking = e.target.checked; render(); }
});
$('#panel').addEventListener('click', (e) => {
  if (e.target.id === 'remove') { removeStage(P, sel); sel = null; render(); }
  if (e.target.id === 'desel') { sel = null; render(); }
});
$('#share').addEventListener('click', () => {
  const url = `${location.origin}${location.pathname}#p=${encode(P)}`;
  history.replaceState(null, '', url);
  const done = (ok) => put($('#share-note'), ok ? html`<span class="good">Link copied.</span> The design is in the part after the #, which never reaches the server.` : html`Copy it from the address bar.`);
  navigator.clipboard?.writeText(url).then(() => done(true), () => done(false)) ?? done(false);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && sel && !document.querySelector('dialog[open]')) { sel = null; render(); } });
put($('#templates'), html`<span class="small muted">Start from:</span>${Object.entries(TEMPLATES).map(([k, t]) => html`<button type="button" class="btn btn-sm" data-tpl="${k}">${t.name}</button>`)}`);
put($('#lede'), html`A ${T('cicd', 'CI/CD')} pipeline is the assembly line between a commit and production. Arrange the stages, and this page checks the order against ${T('supply', 'supply-chain')} rules, shows how long it takes when stages run in parallel, and writes the YAML.`);
render();

function GLOSSARY() {
  return {
    cicd: { g: 'Basics', t: 'CI/CD', d: 'Continuous integration (build and test every change) and continuous delivery or deployment (ship it automatically). The pipeline is the automation that does it.' },
    critical: { g: 'Basics', t: 'Critical path', d: 'The longest chain of stages that must run one after another. It sets the pipeline’s total time; making a stage off this path faster changes nothing.' },
    supply: { g: 'Security', t: 'Software supply chain', d: 'Everything between a developer’s keyboard and production: source, dependencies, build system, artifacts, deploy. Attacks like SolarWinds compromised the build itself.' },
    sast: { g: 'Stages', t: 'SAST', d: 'Static application security testing: reads your source code looking for patterns like injection or hard-coded secrets, without running it.' },
    sca: { g: 'Stages', t: 'Dependency scan (SCA)', d: 'Software composition analysis: matches your third-party packages against known vulnerabilities.' },
    sign: { g: 'Stages', t: 'Artifact signing', d: 'A cryptographic signature on the build output. A cluster or customer can refuse anything not signed by your pipeline, so a stolen registry password isn’t enough to ship malware.' },
    provenance: { g: 'Stages', t: 'Provenance', d: 'A signed statement of how an artifact was built: which source commit, which pipeline, which inputs. SLSA levels are largely about how trustworthy this record is.' },
    gate: { g: 'Stages', t: 'Gate', d: 'A stage that can stop the pipeline: a failing test, a blocking scan, or a person who has to approve.' },
  };
}
