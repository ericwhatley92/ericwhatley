// settings.js: the player's preferences. They belong to the player, not to one civilization, so
// they live in this browser (localStorage) and are also written into every export, so a file
// carries your setup to another browser. Anything read from storage or a file is sanitized
// against the schema below: unknown keys are dropped, bad values fall back to defaults.
import { store } from '../../utils.js';

export const SCHEMA = {
  graphics: {
    people: { label: 'People walking', type: 'bool', def: true },
    animals: { label: 'Birds and animals', type: 'bool', def: true },
    smoke: { label: 'Smoke, sparks and fire effects', type: 'bool', def: true },
    weather: { label: 'Snow and weather', type: 'bool', def: true },
    daynight: { label: 'Day and night', type: 'bool', def: true },
    water: { label: 'Moving water', type: 'bool', def: true },
    stories: { label: 'Stories when you click the map', type: 'bool', def: true },
    grid: { label: 'Tile grid', type: 'bool', def: true },
    sharp: { label: 'Sharp rendering on high-DPI screens (uses more power)', type: 'bool', def: true },
  },
  audio: {
    muted: { label: 'Mute everything', type: 'bool', def: false },
    master: { label: 'Master volume', type: 'range', def: 0.8 },
    music: { label: 'Music', type: 'range', def: 0.45 },
    sfx: { label: 'Sound effects', type: 'range', def: 0.7 },
    ambience: { label: 'Ambience (wind, water, fire)', type: 'range', def: 0.4 },
  },
  game: {
    pauseOnEvents: { label: 'Pause when an event needs a decision', type: 'bool', def: true },
    tutorial: { label: 'Show “Next step” hints', type: 'bool', def: true },
    autosave: { label: 'Autosave every', type: 'select', def: 60, options: [[30, '30 seconds'], [60, '1 minute'], [300, '5 minutes']] },
    exportNudge: { label: 'Remind me to export a backup', type: 'bool', def: true },
  },
};

export const defaults = () => Object.fromEntries(Object.entries(SCHEMA).map(([g, f]) => [g, Object.fromEntries(Object.entries(f).map(([k, d]) => [k, d.def]))]));

export function sanitize(raw) {
  const out = defaults();
  if (!raw || typeof raw !== 'object') return out;
  for (const [g, fields] of Object.entries(SCHEMA)) {
    const src = raw[g];
    if (!src || typeof src !== 'object') continue;
    for (const [k, d] of Object.entries(fields)) {
      const v = src[k];
      if (d.type === 'bool' && typeof v === 'boolean') out[g][k] = v;
      else if (d.type === 'range' && Number.isFinite(v)) out[g][k] = Math.max(0, Math.min(1, v));
      else if (d.type === 'select' && d.options.some(([o]) => o === v)) out[g][k] = v;
    }
  }
  return out;
}

let current = sanitize(store.get('ascend:settings'));
const listeners = new Set();
export const settings = () => current;
export function setSettings(next) {
  current = sanitize(next);
  store.set('ascend:settings', current);
  for (const fn of listeners) fn(current);
}
export const onSettings = (fn) => { listeners.add(fn); fn(current); };

// the dialog: built from the schema, so a new setting needs only a new schema line
const TITLES = { graphics: 'Graphics', audio: 'Sound', game: 'Game' };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export function renderDialog(el) {
  const s = current;
  el.innerHTML = `<h2 id="set-h">⚙ Settings</h2>${Object.entries(SCHEMA).map(([g, fields]) => `<fieldset><legend>${TITLES[g]}</legend>${Object.entries(fields).map(([k, d]) => {
    const id = `set-${g}-${k}`, v = s[g][k];
    if (d.type === 'bool') return `<label class="set-row" for="${id}"><input type="checkbox" id="${id}" data-g="${g}" data-k="${k}" ${v ? 'checked' : ''}> ${esc(d.label)}</label>`;
    if (d.type === 'range') return `<label class="set-row" for="${id}"><span>${esc(d.label)}</span><input type="range" id="${id}" data-g="${g}" data-k="${k}" min="0" max="1" step="0.05" value="${v}"><span class="mono small">${Math.round(v * 100)}%</span></label>`;
    return `<label class="set-row" for="${id}"><span>${esc(d.label)}</span><select id="${id}" data-g="${g}" data-k="${k}">${d.options.map(([o, l]) => `<option value="${o}" ${o === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  }).join('')}</fieldset>`).join('')}
  <p class="small muted">Settings stay in this browser and are saved inside every export file. Music and sounds are generated live in your browser: no recordings are downloaded.</p>
  <div class="row"><button class="btn primary" type="button" data-set="close">Done</button><button class="btn btn-sm" type="button" data-set="reset">Reset to defaults</button></div>`;
}
export function bindDialog(el, onClose) {
  el.addEventListener('input', (e) => {
    const t = e.target, g = t.dataset.g, k = t.dataset.k;
    if (!g) return;
    const next = structuredClone(current);
    const d = SCHEMA[g][k];
    next[g][k] = d.type === 'bool' ? t.checked : d.type === 'range' ? Number(t.value) : Number(t.value);
    setSettings(next);
    if (d.type === 'range') t.nextElementSibling.textContent = `${Math.round(Number(t.value) * 100)}%`;
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-set]'); if (!b) return;
    if (b.dataset.set === 'reset') { setSettings(defaults()); renderDialog(el); }
    else onClose();
  });
}
