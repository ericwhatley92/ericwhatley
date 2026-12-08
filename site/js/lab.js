// lab.js: the /lab hub. Cards come from the registry, so the hub never goes stale.
import { $, html, toHTML } from './utils.js';
import { LAB } from './lab/registry.js';
import { themeToggle } from './lab/kit.js';

const card = (x) => html`
  <a class="game" href="${x.href}">
    <span class="g-top"><span class="g-icon" aria-hidden="true">${x.icon}</span></span>
    <b>${x.title}</b>
    <span class="g-desc">${x.desc}</span>
    <span class="tags mono">${x.tags.map((t) => html`<i>${t}</i>`)}</span>
    <span class="play mono">open →</span>
  </a>`;
$('#experiments').innerHTML = toHTML(LAB.filter((x) => x.live && x.kind !== 'tool').map(card));
$('#tools').innerHTML = toHTML(LAB.filter((x) => x.live && x.kind === 'tool').map(card));
$('#bench').innerHTML = toHTML(LAB.filter((x) => !x.live).map((x) => html`<li>${x.title}</li>`));
themeToggle($('#theme'));
