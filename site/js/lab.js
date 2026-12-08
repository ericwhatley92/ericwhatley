// lab.js: the /lab hub. A wall of tiles from the registry, filterable by category, so everything
// in the lab is visible at a glance. The hub never goes stale: add to the registry and it appears.
import { $, $$, html, toHTML } from './utils.js';
import { LAB, CATS } from './lab/registry.js';
import { themeToggle } from './lab/kit.js';

themeToggle($('#theme'));
const live = LAB.filter((x) => x.live), soon = LAB.filter((x) => !x.live);
const n = (c) => live.filter((x) => x.cat === c).length;

$('#counts').innerHTML = toHTML(html`<b>${live.length}</b> things to try · ${n('security') + n('ai') + n('systems')} experiments · ${n('tools')} tools · ${n('games')} games`);
$('#filters').innerHTML = toHTML(html`<button type="button" data-cat="" aria-pressed="true">All <span>${live.length}</span></button>${Object.entries(CATS).map(([k, c]) => html`<button type="button" data-cat="${k}" aria-pressed="false" style="--c:var(${c.color})">${c.name} <span>${n(k)}</span></button>`)}`);
$('#tiles').innerHTML = toHTML(live.map((x) => html`
  <a class="tile" href="${x.href}" data-cat="${x.cat}" style="--c:var(${CATS[x.cat].color})" title="${x.desc}">
    <span class="t-icon" aria-hidden="true">${x.icon}</span>
    <span class="t-text"><b>${x.title}${x.fresh ? html` <i class="new">new</i>` : ''}</b><span class="t-hook">${x.hook}</span></span>
    <span class="t-cat mono">${CATS[x.cat].name}</span>
  </a>`));
$('#next').innerHTML = soon.length ? toHTML(html`<span class="dim">coming next:</span> ${soon.map((x, i) => html`${i ? ' · ' : ''}${x.title}`)}`) : '';

// each category is its own address (/lab?cat=tools), so breadcrumbs can link straight to it
function filter(cat, { push = true } = {}) {
  $$('#filters [data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
  $$('#tiles .tile').forEach((t) => { t.hidden = !!cat && t.dataset.cat !== cat; });
  const url = new URL(location.href);
  if (cat) url.searchParams.set('cat', cat); else url.searchParams.delete('cat');
  if (push && url.href !== location.href) history.pushState(null, '', url);
  document.title = cat ? `${CATS[cat].name} · Eric’s Lab` : 'Eric’s Lab · ericwhatley.com';
}
$('#filters').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) filter(b.dataset.cat); });
const fromUrl = () => { const c = new URL(location.href).searchParams.get('cat'); return CATS[c] ? c : ''; };
addEventListener('popstate', () => filter(fromUrl(), { push: false }));
filter(fromUrl(), { push: false });

// pick something at random from what's showing, and point at it before going
$('#surprise').addEventListener('click', () => {
  const shown = $$('#tiles .tile').filter((t) => !t.hidden);
  const pick = shown[Math.floor(Math.random() * shown.length)];
  if (!pick) return;
  pick.classList.add('picked');
  pick.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  setTimeout(() => { location.href = pick.getAttribute('href'); }, 650);
});
