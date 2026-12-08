// pipeline-factory.js: the /pipeline-factory page. Arrange stations, run the belt, earn stars.
import { $, $$, html, toHTML, store, sleep, reducedMotion } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { STAGES, DEFECTS, CATCH, COST, LEVELS, lineProblems, costOf, simulate } from './factory/sim.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const stars = store.get('factory:stars', {});
let L = LEVELS[0], line = [], running = false;

function load(level) {
  L = level;
  line = L.line.map((id) => ({ id, workers: 1 }));
  $('#result').hidden = true;
  render();
}
const catchText = (id) => {
  const c = CATCH[id];
  if (!c) return { sign: 'signs the build', sbom: 'writes an SBOM', image: 'builds the container', staging: 'deploys to staging', provenance: 'records provenance' }[id] ?? 'no checks';
  const parts = Object.entries(c).filter(([k, v]) => k !== 'flaky' && v).map(([k, v]) => `${DEFECTS[k].icon} ${Math.round(v * 100)}%`);
  return parts.join(' ') + (c.flaky ? ` · flaky ${Math.round(c.flaky * 100)}%` : '');
};

function render() {
  put($('#levels'), html`${LEVELS.map((l) => html`<button type="button" class="btn btn-sm" data-level="${l.id}" aria-pressed="${l === L}">${l.name} <span class="mono">${'★'.repeat(stars[l.id] ?? 0)}${'☆'.repeat(3 - (stars[l.id] ?? 0))}</span></button>`)}`);
  put($('#goal'), html`<p>${L.story}</p><p class="small muted">${L.commits} commits, one every ${L.every} minutes.${L.signedOnly ? ' Production rejects unsigned builds.' : ''}</p><ul class="small">${L.goals.map((g) => html`<li>☆ ${g.t}</li>`)}</ul>`);
  const probs = lineProblems(line), cost = costOf(line);
  put($('#belt'), html`<div class="station src"><b>📥 Commits</b><span class="sub">every ${L.every}m</span></div>
    ${line.map((s, i) => html`<span class="conveyor" aria-hidden="true"></span><div class="station k-${STAGES[s.id].kind}" data-i="${i}">
      <b>${STAGES[s.id].icon} ${STAGES[s.id].name}</b>
      <span class="sub">${STAGES[s.id].mins} min · ${s.workers} worker${s.workers > 1 ? 's' : ''}</span>
      <span class="sub">${catchText(s.id)}</span>
      <span class="q" data-q="${i}"></span>
      <span class="ctrl">
        <button type="button" data-mv="-1" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move ${STAGES[s.id].name} left">◀</button>
        <button type="button" data-w="-1" data-i="${i}" ${s.workers <= 1 ? 'disabled' : ''} aria-label="One fewer worker">−</button>
        <button type="button" data-w="1" data-i="${i}" ${s.workers >= 4 ? 'disabled' : ''} aria-label="One more worker">+</button>
        <button type="button" data-rm="${i}" ${L.locked.includes(s.id) ? 'disabled' : ''} aria-label="Remove ${STAGES[s.id].name}">✕</button>
        <button type="button" data-mv="1" data-i="${i}" ${i === line.length - 1 ? 'disabled' : ''} aria-label="Move ${STAGES[s.id].name} right">▶</button>
      </span>
    </div>`)}
    <span class="conveyor" aria-hidden="true"></span><div class="station dst"><b>🚀 Production</b><span class="sub" id="shipped">0 shipped</span><span class="sub" id="rejected">0 sent back</span></div>`);
  const avail = L.palette.filter((id) => !line.some((s) => s.id === id));
  put($('#palette'), html`<span class="small muted">Add:</span>${avail.map((id) => html`<button type="button" class="btn btn-sm" data-add="${id}" title="${STAGES[id].desc}">${STAGES[id].icon} ${STAGES[id].name}<span class="mins">${STAGES[id].mins}m · ${COST[id]}¢</span></button>`)}${avail.length ? '' : html`<span class="small muted">everything available is on the line</span>`}`);
  put($('#budget'), html`Budget: <b class="mono ${cost > L.budget ? 'bad' : ''}">${cost} / ${L.budget}</b> <span class="muted">(each station costs per worker)</span>${probs.map((p) => html` <span class="bad">· ${p}</span>`)}`);
  $('#run').disabled = running || cost > L.budget || probs.length > 0;
}

// ── run: simulate the whole thing, then replay it on the belt
async function run() {
  running = true; render();
  $('#result').hidden = true;
  const { res, frames, commits } = simulate(L, line);
  const belt = $('#belt'), stations = $$('#belt .station:not(.src):not(.dst)'), src = $('#belt .src'), dst = $('#belt .dst');
  $$('.commit', belt).forEach((d) => d.remove());
  const dots = new Map(commits.map((c) => { const d = document.createElement('span'); d.className = `commit ${c.defects.size ? 'bad' : ''}`; d.hidden = true; belt.append(d); return [c.id, d]; }));
  const pos = (el, k, inside) => ({ x: el.offsetLeft + el.offsetWidth / 2 - 6 + (inside ? (k - 0.5) * 14 : 0), y: inside ? el.offsetTop + el.offsetHeight - 26 : el.offsetTop - 16 - k * 13 });
  belt.classList.add('running');
  const fast = $('#fast').checked || reducedMotion();
  const seen = new Set();
  for (const f of frames) {
    for (const c of commits) if (c.arrive <= f.t && !seen.has(c.id)) { seen.add(c.id); const d = dots.get(c.id); d.hidden = false; const p = pos(src, 0, true); d.style.left = `${p.x}px`; d.style.top = `${p.y}px`; }
    f.st.forEach((s, i) => {
      s.b.forEach((id, k) => { const p = pos(stations[i], k - (s.b.length - 1) / 2 + 0.5, true); Object.assign(dots.get(id).style, { left: `${p.x}px`, top: `${p.y}px` }); });
      s.q.forEach((id, k) => { const d = dots.get(id); if (k < 5) { const p = pos(stations[i], k, false); Object.assign(d.style, { left: `${p.x}px`, top: `${p.y}px` }); d.hidden = false; } else d.hidden = true; });
      const qe = $(`[data-q="${i}"]`);
      qe.textContent = s.q.length ? `queue ${s.q.length}` : '';
      qe.classList.toggle('hot', s.q.length > 4);
      stations[i].classList.toggle('busy', s.b.length > 0);
    });
    for (const id of f.done) { const d = dots.get(id); if (!d.dataset.end) { d.dataset.end = 1; const p = pos(dst, 0, true); Object.assign(d.style, { left: `${p.x}px`, top: `${p.y}px` }); setTimeout(() => { d.hidden = true; }, 300); } }
    for (const id of f.rej) { const d = dots.get(id); if (!d.dataset.end) { d.dataset.end = 1; d.classList.add('caught'); setTimeout(() => { d.hidden = true; }, 350); } }
    $('#shipped').textContent = `${f.done.length} shipped`;
    $('#rejected').textContent = `${f.rej.length} sent back`;
    await sleep(fast ? 12 : 90);
  }
  belt.classList.remove('running');
  running = false;
  showResult(res);
}

function showResult(r) {
  stars[L.id] = Math.max(stars[L.id] ?? 0, r.stars);
  store.set('factory:stars', stars);
  render();
  const tile = (n, l, cls = '') => html`<div class="stat"><b class="mono ${cls}">${n}</b><span>${l}</span></div>`;
  const next = LEVELS[LEVELS.indexOf(L) + 1];
  const tips = [];
  if (r.maxQ > 4) tips.push(html`The longest queue (${r.maxQ}) was at <b>${STAGES[r.bottleneck].name}</b>: that’s your bottleneck. Add a worker there, or reject bad commits before they reach it.`);
  if (r.flaky) tips.push(html`${r.flaky} good commit${r.flaky > 1 ? 's were' : ' was'} rejected by flaky checks. Real teams lose hours to these, and stop trusting the line.`);
  if (r.unsigned) tips.push(html`${r.unsigned} build${r.unsigned > 1 ? 's were' : ' was'} refused at production for having no signature.`);
  if (r.escaped) tips.push(html`Escaped to production: ${Object.entries(r.byType).map(([k, n]) => `${DEFECTS[k].icon} ${n} ${DEFECTS[k].name.toLowerCase()}`).join(', ')}.`);
  $('#result').hidden = false;
  put($('#result'), html`<h2><span class="num mono">02</span>Results <span class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</span></h2>
    <ul class="small goals">${r.goals.map((g) => html`<li class="${g.ok ? 'good' : 'bad'}">${g.ok ? '★' : '☆'} ${g.t}</li>`)}</ul>
    <div class="pf-stats">${tile(r.shipped, 'shipped')}${tile(r.escaped, 'defects escaped', r.escaped ? 'bad' : 'good')}${tile(r.caught, 'defects caught', 'good')}${tile(`${r.lead}m`, 'avg commit → production')}${tile(`${r.t}m`, 'until the last commit finished')}${tile(r.maxQ, `longest queue${r.bottleneck ? ` (${STAGES[r.bottleneck].name})` : ''}`, r.maxQ > 4 ? 'warn' : '')}</div>
    ${tips.length ? html`<ul class="small">${tips.map((t) => html`<li>${t}</li>`)}</ul>` : ''}
    <div class="row">${r.stars === 3 && next ? html`<button type="button" class="btn primary" data-level="${next.id}">Next: ${next.name} →</button>` : html`<button type="button" class="btn primary" id="again">Adjust the line and run again</button>`}</div>`);
  $('#again')?.addEventListener('click', () => $('#h-line').scrollIntoView({ behavior: 'smooth' }));
  $('#result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ── controls
document.addEventListener('click', (e) => {
  if (running) return;
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.level) { load(LEVELS.find((l) => l.id === d.level)); $('#h-line').scrollIntoView({ behavior: 'smooth' }); return; }
  if (d.add) { line.push({ id: d.add, workers: 1 }); render(); return; }
  if (d.rm != null) { line.splice(+d.rm, 1); render(); return; }
  if (d.mv) { const i = +d.i, j = i + +d.mv; [line[i], line[j]] = [line[j], line[i]]; render(); return; }
  if (d.w) { const s = line[+d.i]; s.workers = Math.max(1, Math.min(4, s.workers + +d.w)); render(); }
});
$('#run').addEventListener('click', run);

put($('#lede'), html`Commits ride a belt from the developer to production. Place the stations that check them, in the right order, with enough workers, and ship fast without shipping defects. It’s ${T('cicd', 'CI/CD')} as a factory floor: ${T('failfast', 'fail fast')}, find the ${T('bottleneck', 'bottleneck')}, and don’t trust one check to catch everything.`);
load(LEVELS[0]);

function GLOSSARY() {
  return {
    cicd: { g: 'Basics', t: 'CI/CD', d: 'Continuous integration and delivery: every change is built, checked and shipped by an automated line instead of by hand.' },
    failfast: { g: 'Flow', t: 'Fail fast', d: 'Run the quick, cheap checks first, so bad changes are rejected before they use up the slow, expensive stations.' },
    bottleneck: { g: 'Flow', t: 'Bottleneck', d: 'The slowest station. Work piles up in front of it, and the whole line can go no faster. Extra capacity anywhere else is wasted.' },
    flaky: { g: 'Quality', t: 'Flaky test', d: 'A check that sometimes fails on good code. Each false alarm wastes a developer’s time, and enough of them teach everyone to click “retry” without looking.' },
    escape: { g: 'Quality', t: 'Escaped defect', d: 'A problem that got past every check and reached production, where it’s found by customers or attackers instead of by the pipeline.' },
    lead: { g: 'Flow', t: 'Lead time', d: 'How long a change takes from commit to production. One of the four key DevOps metrics, along with deploy frequency, change failure rate and time to restore.' },
  };
}
