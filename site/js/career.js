// career.js: the shell for the one-game-per-job page (/career?game=<id>).
// Each game is a module in js/career/ that exports a plain object:
//   { id, title, icon, tagline, howto: [string], learned: [string], start(root, finish) -> cleanup }
// start() builds the game inside `root`. When the game ends it calls
//   finish({ score, max, verdict, notes: [string] })
// and the shell shows the result. The cleanup function stops any timers or listeners.
import { $, html, toHTML, store, fmtMonth } from './utils.js';
import { EXPERIENCE } from './data.js';
import { GAMES } from './career/index.js';

const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));
const jobIndex = (g) => EXPERIENCE.findIndex((j) => j.game?.id === g.id);
const years = (j) => `${fmtMonth(j.start)} – ${fmtMonth(j.end)}`;
const best = (g) => store.get(`job:${g.id}`, 0);
let cur = null, cleanup = null;

function choose(id, { push = true } = {}) {
  stop();
  cur = byId[id] ?? GAMES[0];
  const url = new URL(location.href);
  url.searchParams.set('game', cur.id);
  push ? history.pushState(null, '', url) : history.replaceState(null, '', url);
  document.title = `${cur.title} · career games · ericwhatley.com`;
  renderPicker(); showIntro();
}
function renderPicker() {
  $('#picker').innerHTML = toHTML(GAMES.map((g) => {
    const j = EXPERIENCE[jobIndex(g)];
    return html`<a href="?game=${g.id}" data-game="${g.id}" ${g === cur ? html`aria-current="page"` : ''}><span>${g.icon} ${g.title}</span><small>${j.start.slice(0, 4)} · ${j.company}</small></a>`;
  }));
  $('#picker [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function show(id) { ['intro', 'play', 'result'].forEach((s) => ($('#' + s).hidden = s !== id)); }

function showIntro() {
  const i = jobIndex(cur), j = EXPERIENCE[i], b = best(cur);
  $('#intro').innerHTML = toHTML(html`
    <p class="job-line mono">${j.title} · ${j.company} · ${years(j)}</p>
    <h1>${cur.icon} ${cur.title}</h1>
    <p class="tagline">${cur.tagline}</p>
    <h2>How to play</h2>
    <ul class="howto">${cur.howto.map((h) => html`<li>${h}</li>`)}</ul>
    <div class="row">
      <button type="button" class="btn primary" id="go">Start →</button>
      <a class="btn" href="/?view=engineering&job=${i}#log">Read the job</a>
      ${b ? html`<span class="muted small mono">best on this browser: ${b}</span>` : ''}
    </div>`);
  show('intro');
}
function start() {
  stop();
  $('#play-title').textContent = `${cur.icon} ${cur.title}`;
  $('#stage').replaceChildren();
  show('play');
  const g = cur;
  cleanup = g.start($('#stage'), (r) => { if (cur === g) finish(r); });
}
function stop() { try { cleanup?.(); } catch { /* a game's cleanup must never break navigation */ } cleanup = null; }

function finish({ score, max, verdict, notes = [] }) {
  stop();
  const prev = best(cur), b = Math.max(prev, score);
  store.set(`job:${cur.id}`, b);
  const i = GAMES.indexOf(cur), next = GAMES[(i + 1) % GAMES.length];
  $('#result').innerHTML = toHTML(html`
    <p class="job-line mono">${cur.icon} ${cur.title} · result</p>
    <h1>${verdict}</h1>
    <p class="result-score">${score}<span class="muted small"> / ${max}</span></p>
    <p class="muted small mono">${score > prev && prev ? 'New best on this browser.' : `Best on this browser: ${b}`}</p>
    ${notes.length ? html`<ul class="learned">${notes.map((n) => html`<li>${n}</li>`)}</ul>` : ''}
    <h2>What this was really about</h2>
    <ul class="learned">${cur.learned.map((l) => html`<li>${l}</li>`)}</ul>
    <div class="row">
      <button type="button" class="btn primary" id="again">Play again</button>
      <a class="btn" href="?game=${next.id}" data-game="${next.id}">Next: ${next.icon} ${next.title} →</a>
      <a class="btn" href="/?view=engineering&job=${jobIndex(cur)}#log">Back to the job</a>
    </div>`);
  show('result');
  scrollTo({ top: 0 });
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-game]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); return choose(a.dataset.game); }
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'go' || b.id === 'again') start();
  if (b.id === 'quit') { stop(); showIntro(); }
});
addEventListener('popstate', () => choose(new URL(location.href).searchParams.get('game'), { push: false }));
$('#theme').addEventListener('click', () => {
  const root = document.documentElement, t = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = t; store.set('theme', t);
});

choose(new URL(location.href).searchParams.get('game'), { push: false });
