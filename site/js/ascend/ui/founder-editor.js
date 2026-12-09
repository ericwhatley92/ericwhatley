// founder-editor.js: name, gender and look, with a live portrait. Used before founding a town and
// from the Founder tab. Works on a draft; onSave gets a clean founder object.
import { GENDERS, LOOK, sanitizeFounder } from '../content/founder.js';
import { drawPortrait } from './portrait.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function openEditor(dlg, founder, path, { onSave, title = 'Your Founder' }) {
  let draft = structuredClone(founder);
  const render = () => {
    dlg.innerHTML = `<h2 id="fe-h">${esc(title)}</h2>
      <div class="fe">
        <canvas class="fe-portrait" width="192" height="192" aria-label="Portrait preview"></canvas>
        <div class="fe-fields">
          <label class="fe-row"><span>Name</span><input type="text" data-k="name" maxlength="24" value="${esc(draft.name)}" autocomplete="off"></label>
          <div class="fe-row"><span>Gender</span><div class="fe-opts" role="radiogroup" aria-label="Gender">${Object.entries(GENDERS).map(([k, g]) => `<button type="button" class="btn btn-sm${draft.gender === k ? ' on' : ''}" data-g="${k}" role="radio" aria-checked="${draft.gender === k}">${esc(g.label)}</button>`).join('')}</div></div>
          ${Object.entries(LOOK).map(([k, d]) => `<div class="fe-row"><span>${esc(d.label)}</span><div class="fe-opts" role="radiogroup" aria-label="${esc(d.label)}">${
            d.swatches ? d.swatches.map((c, i) => `<button type="button" class="fe-sw${draft.look[k] === i ? ' on' : ''}" data-l="${k}" data-i="${i}" style="background:${c}" role="radio" aria-checked="${draft.look[k] === i}" aria-label="${esc(d.label)} ${i + 1}"></button>`).join('')
            : d.options.map((o, i) => `<button type="button" class="btn btn-sm${draft.look[k] === i ? ' on' : ''}" data-l="${k}" data-i="${i}" role="radio" aria-checked="${draft.look[k] === i}">${esc(o)}</button>`).join('')}</div></div>`).join('')}
        </div>
      </div>
      <p class="small muted">${esc(GENDERS[draft.gender].label)}: the story says “${GENDERS[draft.gender].they}” and “${GENDERS[draft.gender].their}”. You can change any of this later from the Founder tab.</p>
      <div class="row"><button class="btn primary" type="button" data-fe="save">Done</button><button class="btn btn-sm" type="button" data-fe="random">🎲 Surprise me</button><button class="btn btn-sm" type="button" data-fe="cancel">Cancel</button></div>`;
    paint();
  };
  const paint = () => { const cv = dlg.querySelector('.fe-portrait'); if (cv) { const c = cv.getContext('2d'); c.clearRect(0, 0, 192, 192); drawPortrait(c, draft, path, 0, 0, 192); } };
  dlg.oninput = (e) => { if (e.target.dataset.k === 'name') { draft.name = e.target.value; } };
  dlg.onclick = (e) => {
    const g = e.target.closest('[data-g]'), l = e.target.closest('[data-l]'), a = e.target.closest('[data-fe]');
    if (g) { draft.gender = g.dataset.g; render(); }
    else if (l) { draft.look[l.dataset.l] = +l.dataset.i; render(); }
    else if (a?.dataset.fe === 'random') {
      for (const [k, d] of Object.entries(LOOK)) draft.look[k] = Math.floor(Math.random() * (d.options ?? d.swatches).length);
      if (draft.gender === 'woman' && Math.random() < 0.85) draft.look.beard = 0;
      render();
    } else if (a?.dataset.fe === 'save') { onSave(sanitizeFounder(draft)); dlg.close(); }
    else if (a?.dataset.fe === 'cancel') dlg.close();
  };
  render();
  dlg.showModal();
}
