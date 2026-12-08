// rules-editor.js: the Automate panel. A visual WHEN / AND / THEN / OTHERWISE editor that builds a
// rule as plain data, plus templates and blueprint export. Saving goes through the same command
// and validator as an imported rule, so the editor can't create anything the engine wouldn't accept.
import { html, toHTML, raw } from '../../utils.js';
import { BUILDINGS } from '../content/buildings.js';
import { RESOURCES, RESOURCE_IDS } from '../content/resources.js';
import { TECH } from '../content/tech.js';
import { ruleSlots, canElse, STATS, test, describeCond, describeAction } from '../engine/rules.js';
import * as S from '../engine/sim.js';

const WORKED = Object.keys(BUILDINGS).filter((t) => BUILDINGS[t].workers);
const SEAS = ['spring', 'summer', 'autumn', 'winter'];
const opt = (v, label, cur) => html`<option value="${v}" ${cur === v ? raw('selected') : ''}>${label}</option>`;

export const TEMPLATES = [
  { name: 'Feed people first', when: { kind: 'stat', stat: 'foodDays', op: '<', value: 10 }, then: [{ do: 'prio', type: 'farm', p: 5 }, { do: 'prio', type: 'forager', p: 5 }],
    else: [{ do: 'prio', type: 'farm', p: 4 }, { do: 'prio', type: 'forager', p: 4 }] },
  { name: 'Keep the fires going', when: { kind: 'res', res: 'wood', op: '<', value: 80 }, then: [{ do: 'prio', type: 'woodcutter', p: 5 }], else: [{ do: 'prio', type: 'woodcutter', p: 3 }] },
  { name: 'Don’t burn the firewood', when: { kind: 'res', res: 'wood', op: '<', value: 60 }, then: [{ do: 'power', type: 'charcoal', on: false }], else: [{ do: 'power', type: 'charcoal', on: true }] },
  { name: 'Harvest season', when: { kind: 'season', is: 'autumn' }, then: [{ do: 'prio', type: 'farm', p: 5 }, { do: 'notify', text: 'Harvest: farms get every spare hand.' }], else: [{ do: 'prio', type: 'farm', p: 4 }] },
];
const newId = () => `r${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
export function fromTemplate(s, t) {
  const r = structuredClone(t); r.id = newId(); r.on = true;
  if (!canElse(s)) delete r.else;
  return r;
}
export const blankRule = () => ({ id: newId(), name: 'My rule', on: true, when: { kind: 'res', res: 'food', op: '<', value: 100 }, then: [{ do: 'prio', type: 'farm', p: 5 }] });

export function autoPane(s, view) {
  const slots = ruleSlots(s);
  if (!slots) {
    return toHTML(html`<div class="locked"><p><b>🔒 Automation</b></p>
      <p class="small">Research <b>Record keeping</b> (after Pottery) to write rules that run every hour: “when wood falls below 80, put more people on woodcutting”.</p>
      <p class="small">Rules are how a small settlement stays alive while you plan the next big thing, and how a big one runs at all.</p>
      <button class="btn btn-sm" data-act="tab" data-tab="research" type="button">Open Research</button></div>
      <h3>What a rule looks like</h3>${ruleCard(s, fromTemplate(s, TEMPLATES[1]), true)}`);
  }
  return toHTML(html`
    <div class="row between"><span class="small">${s.rules.length}/${slots} rules${canElse(s) ? '' : ' · “otherwise” unlocks with Ledgers'}</span>
      <span class="row"><button class="btn btn-sm" data-act="rule-new" type="button" ${s.rules.length >= slots ? raw('disabled') : ''}>+ New rule</button></span></div>
    <div id="editor-slot"></div>
    ${s.rules.length ? s.rules.map((r) => ruleCard(s, r)) : html`<p class="small muted" style="margin-top:8px">No rules yet. Start from a template:</p>`}
    <h3>Templates</h3>
    <div class="templates">${TEMPLATES.map((t, i) => html`<div class="row between small"><span>${t.name}: when ${describeCond(t.when)}, ${t.then.filter((a) => a.do !== 'notify').map(describeAction).join(', ')}</span>
      <button class="btn btn-sm" data-act="rule-tpl" data-i="${i}" type="button" ${s.rules.length >= slots ? raw('disabled') : ''}>Use</button></div>`)}</div>
    <h3>Blueprints</h3>
    <p class="small muted">Rules are plain JSON. Export them to reuse in another civilization, or share them.</p>
    <div class="row"><button class="btn btn-sm" data-act="rules-export" type="button" ${s.rules.length ? '' : raw('disabled')}>⬇ Export rules</button>
      <button class="btn btn-sm" data-act="rules-import" type="button">📂 Import rules</button></div>
    ${view.ruleErr ? html`<p class="err">${view.ruleErr}</p>` : ''}`);
}

function ruleCard(s, r, preview = false) {
  const live = test(s, r.when) && test(s, r.and);
  return html`<div class="${`rule${r.on ? '' : ' off'}`}">
    <div class="row between"><b>${r.name}</b>${preview ? '' : html`<span class="${`live${live ? ' t' : ''}`}">${live ? 'true now' : 'false now'}</span>`}</div>
    <div>When ${describeCond(r.when)}${r.and ? html` and ${describeCond(r.and)}` : ''}: ${r.then.map(describeAction).join('; ')}.${r.else?.length ? html` Otherwise: ${r.else.map(describeAction).join('; ')}.` : ''}</div>
    ${preview ? '' : html`<div class="row" style="margin-top:5px"><button class="btn btn-sm" data-act="rule-toggle" data-id="${r.id}" type="button">${r.on ? 'Pause' : 'Resume'}</button>
      <button class="btn btn-sm" data-act="rule-edit" data-id="${r.id}" type="button">Edit</button>
      <button class="btn btn-sm danger" data-act="rule-del" data-id="${r.id}" type="button">Delete</button>
      <span class="small muted">fired ${r.fired ?? 0}×</span></div>`}
  </div>`;
}

// ── the editor: works on a draft copy; structural changes re-render, typing doesn't
export function editor(el, s, draft, { onSave, onCancel }) {
  const render = () => {
    el.innerHTML = toHTML(html`<div class="editor" role="group" aria-label="Rule editor">
      <label class="small">Name <input type="text" data-k="name" maxlength="60" value="${draft.name}"></label>
      <div class="clause"><span>When</span>${condFields('when', draft.when)}</div>
      ${draft.and ? html`<div class="clause"><span>And</span>${condFields('and', draft.and)}<button class="btn btn-sm" data-e="drop-and" type="button">Remove “and”</button></div>`
        : html`<button class="btn btn-sm" data-e="add-and" type="button">+ And another condition</button>`}
      <div class="clause"><span>Then</span>${draft.then.map((a, i) => actFields('then', i, a))}${draft.then.length < 4 ? html`<button class="btn btn-sm" data-e="add" data-b="then" type="button">+ Action</button>` : ''}</div>
      ${canElse(s) ? html`<div class="clause"><span>Otherwise</span>${(draft.else ?? []).map((a, i) => actFields('else', i, a))}${(draft.else?.length ?? 0) < 4 ? html`<button class="btn btn-sm" data-e="add" data-b="else" type="button">+ Action</button>` : ''}</div>`
        : html`<p class="small muted">Rules don’t undo themselves: a priority they raise stays raised. Ledgers adds an “otherwise” branch for that.</p>`}
      <p class="err" data-err></p>
      <div class="row"><button class="btn primary btn-sm" data-e="save" type="button">Save rule</button><button class="btn btn-sm" data-e="cancel" type="button">Cancel</button></div>
    </div>`);
  };
  function condFields(path, c) {
    return html`<div class="act"><select data-k="${`${path}.kind`}" aria-label="Condition type">${opt('res', 'a resource', c.kind)}${opt('stat', 'a statistic', c.kind)}${opt('season', 'the season', c.kind)}</select>
      ${c.kind === 'season' ? html`is <select data-k="${`${path}.is`}" aria-label="Season">${SEAS.map((x) => opt(x, x, c.is))}</select>`
      : html`${c.kind === 'res' ? html`<select data-k="${`${path}.res`}" aria-label="Resource">${RESOURCE_IDS.map((r) => opt(r, RESOURCES[r].name, c.res))}</select>`
        : html`<select data-k="${`${path}.stat`}" aria-label="Statistic">${Object.entries(STATS).map(([k, v]) => opt(k, v, c.stat))}</select>`}
        <select data-k="${`${path}.op`}" aria-label="Comparison">${opt('<', 'below', c.op)}${opt('>', 'above', c.op)}</select>
        <input type="number" data-k="${`${path}.value`}" data-num value="${c.value}" aria-label="Value">`}</div>`;
  }
  function actFields(b, i, a) {
    const p = `${b}.${i}`;
    return html`<div class="act"><select data-k="${`${p}.do`}" aria-label="Action">${opt('prio', 'set priority', a.do)}${opt('power', 'switch', a.do)}${opt('research', 'research', a.do)}${opt('notify', 'notify me', a.do)}</select>
      ${a.do === 'prio' ? html`of <select data-k="${`${p}.type`}" aria-label="Building">${WORKED.map((t) => opt(t, BUILDINGS[t].name, a.type))}</select> to <select data-k="${`${p}.p`}" data-num aria-label="Priority">${[1, 2, 3, 4, 5].map((n) => opt(String(n), String(n), String(a.p)))}</select>` : ''}
      ${a.do === 'power' ? html`every <select data-k="${`${p}.type`}" aria-label="Building">${WORKED.map((t) => opt(t, BUILDINGS[t].name, a.type))}</select> <select data-k="${`${p}.on`}" aria-label="On or off">${opt('true', 'on', String(a.on))}${opt('false', 'off', String(a.on))}</select>` : ''}
      ${a.do === 'research' ? html`<select data-k="${`${p}.id`}" aria-label="Technology">${Object.keys(TECH).map((t) => opt(t, TECH[t].name, a.id))}</select>` : ''}
      ${a.do === 'notify' ? html`<input type="text" data-k="${`${p}.text`}" maxlength="120" value="${a.text ?? ''}" aria-label="Message">` : ''}
      <button class="btn btn-sm" data-e="drop" data-b="${b}" data-i="${i}" type="button" aria-label="Remove action">✕</button></div>`;
  }
  const DEFAULTS = { prio: { type: 'farm', p: 5 }, power: { type: 'farm', on: true }, research: { id: 'agriculture' }, notify: { text: 'Check on this.' } };
  function set(path, v) {
    const keys = path.split('.'), last = keys.pop();
    let o = draft; for (const k of keys) o = o[k];
    if (last === 'kind') { Object.keys(o).forEach((k) => delete o[k]); Object.assign(o, v === 'season' ? { kind: v, is: 'winter' } : v === 'res' ? { kind: v, res: 'food', op: '<', value: 100 } : { kind: v, stat: 'foodDays', op: '<', value: 10 }); return true; }
    if (last === 'do') { Object.keys(o).forEach((k) => delete o[k]); Object.assign(o, { do: v }, DEFAULTS[v]); return true; }
    o[last] = last === 'on' ? v === 'true' : last === 'p' || last === 'value' ? Number(v) : v;
    return false;
  }
  el.oninput = (e) => { const k = e.target.dataset.k; if (k && e.target.tagName === 'INPUT') set(k, e.target.value); };
  el.onchange = (e) => { const k = e.target.dataset.k; if (k && e.target.tagName === 'SELECT' && set(k, e.target.value)) render(); else if (k && e.target.tagName === 'SELECT') set(k, e.target.value); };
  el.onclick = (e) => {
    const b = e.target.closest('[data-e]'); if (!b) return;
    const act = b.dataset.e;
    if (act === 'add-and') draft.and = { kind: 'season', is: 'winter' };
    else if (act === 'drop-and') delete draft.and;
    else if (act === 'add') (draft[b.dataset.b] ??= []).push({ do: 'prio', type: 'farm', p: 5 });
    else if (act === 'drop') { draft[b.dataset.b].splice(+b.dataset.i, 1); if (b.dataset.b === 'else' && !draft.else.length) delete draft.else; }
    else if (act === 'cancel') return onCancel();
    else if (act === 'save') {
      const err = onSave(structuredClone(draft));
      if (err) el.querySelector('[data-err]').textContent = err;
      return;
    }
    render();
  };
  render();
}
