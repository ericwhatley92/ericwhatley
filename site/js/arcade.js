// arcade.js: the /games landing page. Shows your best score on each game (from this
// browser only) and shares the site's light/dark theme choice.
import { $, $$, store } from './utils.js';

for (const el of $$('[data-best]')) {
  const b = store.get(el.dataset.best, 0);
  if (b) el.textContent = `best ${b}`;
}

$('#theme').addEventListener('click', () => {
  const root = document.documentElement, next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  store.set('theme', next);
});
