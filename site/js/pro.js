// pro.js — the professional view. Same data.js as engineering mode, rendered
// as a clean executive portfolio: no animation loops, no pranks, no games.
import { $, html, toHTML, fmtMonth, since } from './utils.js';
import { CONFIG, EXPERIENCE, CERTS_FULL, EDUCATION, COMPETENCIES, RECOMMENDATION } from './data.js';

const set = (sel, markup) => { $(sel).innerHTML = toHTML(markup); };

export function renderPro() {
  $('#p-years').textContent = since(CONFIG.careerStart).y;
  $('#p-clear-note').textContent = CONFIG.clearanceNote.replace(/^Active security clearance\.\s*/, '');

  set('#p-timeline', EXPERIENCE.map((r) => html`
    <li class="p-role">
      <div class="p-when">${fmtMonth(r.start)} – ${fmtMonth(r.end)}</div>
      <div class="p-what">
        <h3>${r.proTitle ?? r.title}</h3>
        <p class="p-org">${r.company}</p>
        <ul>${r.highlights.map((h) => html`<li>${h}</li>`)}</ul>
      </div>
    </li>`));

  set('#p-certs', CERTS_FULL.map((c) => html`
    <li><b>${c.name}</b><span>${c.full}</span><span class="p-dim">${c.issuer}</span></li>`));

  set('#p-edu', EDUCATION.map((e) => html`
    <li><b>${e.degree}</b><span>${e.school}, ${e.year}</span><span class="p-dim">${e.note}</span></li>`));

  set('#p-comp', COMPETENCIES.map((c) => html`<div><dt>${c.area}</dt><dd>${c.items}</dd></div>`));

  const [main, ...more] = RECOMMENDATION.quotes;
  $('#p-quote-main').textContent = `“${main}”`;
  set('#p-quote-more', more.map((q) => html`<li>“${q}”</li>`));
}
