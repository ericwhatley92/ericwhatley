// arcade.js: the /games landing page. Shows your best score on each game (from this
// browser only) and shares the site's light/dark theme choice.
import { $, $$, html, toHTML, store } from './utils.js';
import { EXPERIENCE } from './data.js';

// One card per job that has a career game.
$('#career-games').innerHTML = toHTML(EXPERIENCE.filter((j) => j.game).map((j) => html`
  <a class="game" href="/career?game=${j.game.id}">
    <span class="g-top"><span class="g-icon" aria-hidden="true">${j.game.icon}</span><span class="best mono" data-best="job:${j.game.id}"></span></span>
    <b>${j.game.title}</b>
    <span class="job mono">${j.start.slice(0, 4)} · ${j.title} · ${j.company}</span>
    <span class="play mono">play →</span>
  </a>`));

for (const el of $$('[data-best]')) {
  const b = store.get(el.dataset.best, 0);
  if (b) el.textContent = `best ${b}`;
}

$('#theme').addEventListener('click', () => {
  const root = document.documentElement, next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  store.set('theme', next);
});
