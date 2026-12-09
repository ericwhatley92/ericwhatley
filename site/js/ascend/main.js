// main.js: ASCEND's shell. Title screen, the game loop, input, panels and saving.
// The simulation lives in engine/ and systems/ and knows nothing about the page.
import { $, $$, store } from '../utils.js';
import * as S from './engine/sim.js';
import * as Save from './engine/save.js';
import { BUILDINGS } from './content/buildings.js';
import { createMap } from './ui/map.js';
import * as P from './ui/panels.js';
import { autoPane, editor, blankRule, fromTemplate, TEMPLATES } from './ui/rules-editor.js';
import { EVENTS } from './content/events.js';
import { optionsOf } from './systems/events.js';
import { settings, setSettings, sanitize, onSettings, renderDialog, bindDialog } from './ui/settings.js';
import { createAudio } from './ui/audio.js';
import { openEditor as openFounderEditor } from './ui/founder-editor.js';
import { renderTree } from './ui/tree.js';
import { portraitURL } from './ui/portrait.js';
import { defaultFounder, sanitizeFounder } from './content/founder.js';
import { CALLINGS } from './content/callings.js';
import { siteAt } from './systems/story.js';

const audio = createAudio();
onSettings((st) => audio.setLevels(st.audio));
// browsers allow sound only after the player does something
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => audio.unlock(), { capture: true });

const HOURS_PER_SECOND = 2;            // at 1×: a day is 12 seconds, a season 6 minutes
const AUTOSAVE_MS = 60_000, EXPORT_NUDGE_MS = 90 * 60_000;

let s = null, slot = null, speed = 1, acc = 0, last = 0, dirty = true, lastPanel = 0, lastSave = 0, wonSeen = false;
const view = { tab: 'build', placing: null, sel: null, hover: null, overlay: null, trace: null, confirmDemolish: null, savedAt: null, snaps: [], editing: null, ruleErr: '' };
const map = createMap($('#map'), { sound: (n) => audio.play(n), onClick: clickTile, onHover: hover, onLeave: () => { view.hover = null; $('#tip').hidden = true; dirty = true; } });

// ── title screen
async function showTitle() {
  if (s) await saveNow();
  s = null; slot = null;
  $('#game').hidden = true; $('#title').hidden = false;
  document.title = 'ASCEND · a civilization engineering simulator';
  $('#ng-seed').value = String(1 + Math.floor(Math.random() * 999999));
  resetNewFounder();
  let list = [];
  try { list = (await Save.listSlots()).sort((a, b) => b.savedAt - a.savedAt); }
  catch { $('#title-err').textContent = 'This browser is blocking storage (private mode?). You can play, but export a file to keep your progress.'; }
  $('#slots').innerHTML = list.map((x) => `<div class="slot"><div><b>${esc(x.name)}</b><br><span class="small muted">Age ${x.age} · year ${Math.floor(x.t / 24 / S.DAYS_PER_YEAR) + 1} · played ${Math.round((x.playMs ?? 0) / 60000)} min · saved ${new Date(x.savedAt).toLocaleString()}</span></div>
    <div class="row"><button class="btn primary" data-load="${esc(x.slot)}" type="button">Continue →</button><button class="btn btn-sm danger" data-del="${esc(x.slot)}" type="button" title="Delete this save">🗑</button></div></div>`).join('');
  if (!list.length && !store.get('ascend:seen')) setTimeout(() => $('#howto').showModal(), 300);
}
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

$('#slots').addEventListener('click', async (e) => {
  const l = e.target.closest('[data-load]'), d = e.target.closest('[data-del]');
  if (l) { const st = await Save.loadSlot(l.dataset.load).catch((err) => { $('#title-err').textContent = err.message; }); if (st) start(st, l.dataset.load); }
  if (d) {
    if (d.dataset.confirm !== '1') { d.dataset.confirm = '1'; d.textContent = 'Delete forever?'; return; }
    await Save.deleteSlot(d.dataset.del); showTitle();
  }
});
$('#ng-go').addEventListener('click', () => {
  const name = $('#ng-name').value.trim().slice(0, 40) || 'New Horizon';
  const seed = Math.abs(parseInt($('#ng-seed').value, 10)) % 1e9 || 1 + Math.floor(Math.random() * 999999);
  const st = S.newGame({ seed, name, raids: $('#ng-raids').value, founder: newFounder() });
  start(st, `civ-${st.created}`);
});
$('#ng-reroll').addEventListener('click', () => { $('#ng-seed').value = String(1 + Math.floor(Math.random() * 999999)); });
// the Founder for a new game: a look from the seed until the player customizes it
let pendingFounder = null, customLook = false;
function resetNewFounder() { customLook = false; pendingFounder = null; paintNewFounder(); }
function newFounder() {
  const seed = Math.abs(parseInt($('#ng-seed').value, 10)) || 1;
  const base = customLook && pendingFounder ? pendingFounder : defaultFounder(seed, $('#ng-gender').value);
  return sanitizeFounder({ ...base, name: $('#ng-fname').value || 'Aren', gender: $('#ng-gender').value });
}
function paintNewFounder() { $('#ng-portrait').src = portraitURL(newFounder(), 'founder', 128); }
for (const id of ['#ng-fname', '#ng-gender', '#ng-seed']) $(id).addEventListener('input', () => { if (id === '#ng-gender' && !customLook) pendingFounder = null; paintNewFounder(); });
$('#ng-look').addEventListener('click', () => openFounderEditor($('#founder-dlg'), newFounder(), 'founder', {
  title: 'Your Founder',
  onSave: (f) => { pendingFounder = f; customLook = true; $('#ng-fname').value = f.name; $('#ng-gender').value = f.gender; paintNewFounder(); },
}));
$('#b-import').addEventListener('click', () => $('#f-import').click());
$('#f-import').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const { state: st, settings: imported } = await Save.importFull(f);
    if (imported) setSettings(sanitize(imported));
    start(st, `civ-${st.created ?? Date.now()}`);
    if (imported) flash('Loaded, along with the settings saved in the file.', null, true);
  }
  catch (err) { $('#title-err').textContent = err.message; }
});
$('#b-howto').addEventListener('click', () => $('#howto').showModal());
$('#tree-dlg').addEventListener('click', (e) => { if (e.target.closest('[data-tree="close"]')) $('#tree-dlg').close(); });
const setDlg = $('#settings');
bindDialog(setDlg, () => setDlg.close());
for (const b of $$('[data-open-settings]')) b.addEventListener('click', () => {
  renderDialog(setDlg);
  // options that belong to this civilization (saved in its state, not in your settings)
  if (s) setDlg.querySelector('h2').insertAdjacentHTML('afterend', `<fieldset><legend>This civilization</legend><label class="set-row"><span>Raids and wolves</span>${P.raidSelectHTML(s)}</label></fieldset>`);
  setDlg.showModal();
});
// any raid-level select, wherever it is
document.addEventListener('change', (e) => {
  const sel = e.target.closest('select[data-opt]'); if (!sel || !s) return;
  const err = S.command(s, { do: 'option', key: sel.dataset.opt, value: sel.value });
  if (err) flash(err); else { soonSave(); flash(sel.value === 'off' ? 'Peaceful valley: no raids or wolves.' : `Raids: ${sel.options[sel.selectedIndex].text}.`, null, true); }
  renderAll();
});
onSettings((st) => { view.tutorial = st.game.tutorial; lastPanel = 0; dirty = true; });
$('#b-help').addEventListener('click', () => { speed = 0; $('#howto').showModal(); });
$('#howto-close').addEventListener('click', () => { $('#howto').close(); store.set('ascend:seen', true); });
$('#won-close').addEventListener('click', () => $('#won').close());
$('#b-home').addEventListener('click', (e) => { e.preventDefault(); showTitle(); });
$('#theme').addEventListener('click', () => {
  const t = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t); store.set('theme', t); dirty = true;
});

// ── the game
function start(state, slotId) {
  heardLog = state.log.at(-1) ?? null;
  s = state; slot = slotId; speed = 1; acc = 0; wonSeen = !!s.won[1]; shownEvent = null; speedBefore = 1;
  Object.assign(view, { tab: 'build', placing: null, sel: null, trace: null, editing: null, ruleErr: '', savedAt: null, snaps: [] });
  $('#title').hidden = true; $('#game').hidden = false;
  $('#g-name').textContent = s.name;
  map.refit();
  document.title = `${s.name} · ASCEND`;
  selectTab('build');
  saveNow();
  dirty = true; renderAll();
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!s) { last = now; return; }
  const dt = Math.min(0.25, (now - last) / 1000 || 0); last = now;
  if (speed > 0 && s.pop.n > 0 && !document.hidden) {
    s.playMs += dt * 1000;
    acc += dt * speed * HOURS_PER_SECOND;
    let n = 0;
    while (acc >= 1 && n < 48) { S.tick(s, 1); acc -= 1; n++; dirty = true; }
    if (n === 48) acc = 0;
  }
  map.draw(s, view, document.hidden ? 0 : speed, settings().graphics);
  if (now - lastScene > 250) {
    lastScene = now;
    const P0 = s.pop, crisis = P0.hungry > 0.1 || P0.health < 50 || P0.cold > 0.2 || s.b.some((b) => b.fire);
    audio.setMood(crisis ? 'crisis' : S.season(s));
    audio.setScene({ season: S.season(s), fires: s.b.filter((b) => b.fire).length, paused: speed === 0 });
    sounds();
  }
  if (dirty) { $('#g-clock').textContent = P.clock(s); $('#resbar').innerHTML = P.resbar(s); dirty = false; }
  if (now - lastPanel > 400) { lastPanel = now; renderPanels(); }
  if (Date.now() - lastSave > settings().game.autosave * 1000) saveNow();
  // events: pause and ask
  const ev = s.events?.active, evKey = ev ? `${ev.id}@${ev.at}` : null;
  if (evKey !== shownEvent) {
    shownEvent = evKey; evSig = '';
    if (ev) audio.play('event');
    if (ev && speed > 0 && settings().game.pauseOnEvents) { speedBefore = speed; speed = 0; lastPanel = 0; }
  }
  if (ev || !$('#eventcard').hidden) renderEvent();
  if (s.won[1] && !wonSeen) {
    wonSeen = true; speed = 0;
    $('#won-body').textContent = `${s.name} has ${s.pop.n} people, knows ironworking, and has forged ${Math.floor(s.made.irontools)} iron tools, in ${Math.floor(s.won[1] / 24 / S.DAYS_PER_YEAR * 10) / 10} years. That’s the end of Age I as it exists today. Age II (Industrialization: power, machines, rail) is being built, and this save will carry over.`;
    $('#won').showModal(); audio.play('win');
  }
}
requestAnimationFrame(frame);

let shownEvent = null, evSig = '', speedBefore = 1;
function renderEvent() {
  const card = $('#eventcard'), ev = s.events?.active;
  if (!ev) { card.hidden = true; return; }
  const def = EVENTS[ev.id], opts = optionsOf(s);
  const sig = `${shownEvent}|${opts.map((o) => `${o.label}:${o.ok}`).join('|')}|${Math.ceil((ev.expires - s.t) / 24)}`;
  if (sig === evSig && !card.hidden) return;
  evSig = sig;
  const left = Math.max(1, Math.ceil((ev.expires - s.t) / 24)), fb = opts[def.fallback];
  card.classList.toggle('story', !!def.story);
  const face = def.story ? `<img class="ev-portrait" src="${portraitURL(s.founder, CALLINGS[s.story.calling].path, 144)}" alt="">` : '';
  card.innerHTML = `${face}<h2 id="ev-h"><span class="ic" aria-hidden="true">${def.icon}</span>${esc(def.title)}</h2><p>${esc(def.text(s, ev.ctx))}</p>
    <div class="opts">${opts.map((o, i) => `<button class="btn${i === 0 && o.ok === true ? ' primary' : ''}" data-act="choose" data-i="${i}" type="button" ${o.ok === true ? '' : 'disabled'}>${esc(o.label)}${o.ok === true ? '' : `<small>${esc(o.ok)}</small>`}</button>`).join('')}</div>
    <p class="foot">The game is paused. ${fb ? `If nobody decides within ${left} day${left > 1 ? 's' : ''} of game time: ${fb.label.startsWith("“") ? esc(fb.label) : `“${esc(fb.label)}”`}.` : ''}</p>`;
  card.hidden = false;
}
let renderedLog = null, lastScene = 0, heardLog = null;
// a sound for each new log line, by its kind
function sounds() {
  const L = s.log;
  let i = heardLog ? L.lastIndexOf(heardLog) + 1 : L.length;
  if (i === 0 && heardLog) i = L.length;   // the line we last heard scrolled out: skip ahead
  for (; i < L.length; i++) {
    const { msg, cls } = L[i];
    const name = msg.startsWith('⚔️ Raiders are coming') ? 'horn' : msg.startsWith('🐺 Wolves are howling') ? 'howl' : msg.startsWith('🔬') ? 'research' : /child was born|newcomer/.test(msg) ? 'birth' : /Fire at|Fire spread/.test(msg) ? 'fire' : { good: 'good', bad: 'bad', auto: 'auto' }[cls];
    if (name) audio.play(name);
  }
  heardLog = L.at(-1) ?? null;
}
function renderPanels() {
  if (!s) return;
  const pane = $(`#p-${view.tab}`);
  // don't rebuild a pane while someone is typing in it or holding a select open
  const busy = pane.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (!busy) {
    const y = pane.scrollTop;
    if (view.tab === 'build') pane.innerHTML = P.buildPane(s, view);
    else if (view.tab === 'research') pane.innerHTML = P.researchPane(s);
    else if (view.tab === 'insights') pane.innerHTML = P.insightsPane(s, view);
    else if (view.tab === 'civ') pane.innerHTML = P.civPane(s, view);
    else if (view.tab === 'founder') pane.innerHTML = P.founderPane(s);
    else if (view.tab === 'auto' && !view.editing) pane.innerHTML = autoPane(s, view);
    pane.scrollTop = y;
  }
  $('#goal').innerHTML = P.goalCard(s);
  if (s.log.at(-1) !== renderedLog) { $('#log').innerHTML = P.logView(s); renderedLog = s.log.at(-1); }
  const urgent = s.pop.hungry > 0.05 || s.pop.thirsty > 0.05 || s.pop.cold > 0.05 || s.b.some((b) => b.fire);
  $('#t-insights').innerHTML = `Insights${urgent ? '<span class="dot" aria-label="urgent"></span>' : ''}`;
  $$('.speed .btn').forEach((b) => b.classList.toggle('on', +b.dataset.speed === speed));
  const nudge = settings().game.exportNudge && s.playMs - (s.lastExportPlay ?? 0) > EXPORT_NUDGE_MS;
  $('#banner').hidden = !nudge;
  if (nudge) $('#banner').innerHTML = '💾 You’ve played a while since your last export. Browser storage can be cleared; a file can’t. <button class="btn btn-sm" data-act="export" type="button">Export now</button> <button class="btn btn-sm" data-act="nudge-later" type="button">Later</button>';
}
function renderAll() { dirty = true; lastPanel = 0; renderedLog = null; }

function selectTab(tab) {
  view.tab = tab; view.editing = null;
  $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.id === `t-${tab}`)));
  $$('.pane').forEach((p) => { p.hidden = p.id !== `p-${tab}`; });
  if (tab === 'civ' && slot) Save.listSnapshots(slot).then((x) => { view.snaps = x; lastPanel = 0; }).catch(() => {});
  lastPanel = 0;
}
$$('.tab').forEach((t) => t.addEventListener('click', () => selectTab(t.id.slice(2))));

// ── map input
function clickTile(x, y, e) {
  if (x < 0) { setPlacing(null); view.rallyMode = false; $('#placing').hidden = true; return; }
  if (view.rallyMode) {
    const err = S.command(s, { do: 'rally', x, y });
    if (err) { flash(err, e); audio.play('error'); } else { flash('Rally point set.', e, true); audio.play('choose'); soonSave(); }
    view.rallyMode = false; $('#placing').hidden = true; renderAll(); return;
  }
  if (view.placing) {
    const err = S.command(s, { do: 'build', type: view.placing, x, y });
    if (err) { flash(err, e); audio.play('error'); }
    else { audio.play('build'); flash(`${BUILDINGS[view.placing].name} built.`, e, true); if (!e.shiftKey) setPlacing(null); soonSave(); }
    renderAll(); return;
  }
  if (map.heroAt(x, y)) { audio.play('choose'); selectTab('founder'); renderAll(); return; }
  const old = siteAt(s, x, y);
  if (old) {
    const err = S.command(s, { do: 'visit', x, y });
    if (err) flash(err === 'Not yet.' ? 'Something old is here. The time isn’t right yet.' : err, e); else { audio.play('event'); soonSave(); }
    renderAll(); return;
  }
  map.poke(s, x, y);
  const b = S.buildingAt(s, x, y);
  view.sel = b ? b.id : null; view.confirmDemolish = null;
  if (b && view.tab !== 'build') selectTab('build');
  renderAll();
}
function hover(t, e) {
  view.hover = t; dirty = true;
  const tip = $('#tip');
  if (!t) { tip.hidden = true; return; }
  let text = '';
  if (view.placing) { const p = S.siteProblem(s, view.placing, t.x, t.y); text = p ? `<span class="bad">✗ ${esc(p)}</span>` : `<span class="good">✓ ${esc(BUILDINGS[view.placing].name)} can go here.</span> Click to build.`; }
  else {
    const b = S.buildingAt(s, t.x, t.y);
    const k = t.y * s.map.w + t.x, terr = ['Water', 'Grassland', 'Forest', 'Rock', 'Clay bank', 'Iron vein'][s.map.t[k]];
    text = b ? `<b>${esc(BUILDINGS[b.type].name)}</b>${b.status ? ` · ${esc(b.status)}` : ''}${BUILDINGS[b.type].workers ? ` · ${b.workers}/${BUILDINGS[b.type].workers} workers` : ''}`
      : `${terr}${s.map.t[k] === 2 ? ` (${Math.round(s.map.forest[k] * 100)}% trees)` : ''}`;
  }
  tip.innerHTML = text; tip.hidden = false;
  const r = $('#mapwrap').getBoundingClientRect();
  tip.style.left = `${Math.min(e.clientX - r.left + 14, r.width - 290)}px`; tip.style.top = `${e.clientY - r.top + 16}px`;
}
let flashTimer = 0;
function flash(msg, e, ok = false) {
  const tip = $('#tip'); tip.innerHTML = ok ? `<span class="good">${esc(msg)}</span>` : `<span class="bad">${esc(msg)}</span>`; tip.hidden = false;
  if (e?.clientX) { const r = $('#mapwrap').getBoundingClientRect(); tip.style.left = `${Math.min(e.clientX - r.left + 14, r.width - 290)}px`; tip.style.top = `${e.clientY - r.top + 16}px`; }
  clearTimeout(flashTimer); flashTimer = setTimeout(() => { if (!view.hover) tip.hidden = true; }, 2200);
}
function setPlacing(type) {
  view.placing = type; view.sel = null;
  $('#placing').hidden = !type;
  if (type) $('#placing').textContent = `Placing ${BUILDINGS[type].name}: click the map · Shift-click to place several · Esc to stop`;
  renderAll();
}

// ── panel actions (event delegation)
document.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-act]'); if (!a || !s) return;
  const act = a.dataset.act, d = a.dataset;
  const cmd = (c) => { const err = S.command(s, c); if (err) flash(err); else soonSave(); renderAll(); return err; };
  if (act === 'place') { if (view.tab !== 'build') selectTab('build'); setPlacing(view.placing === d.type ? null : d.type); }
  else if (act === 'tab') selectTab(d.tab);
  else if (act === 'founder-edit') openFounderEditor($('#founder-dlg'), s.founder, CALLINGS[s.story.calling].path, { title: 'Your Founder', onSave: (f) => { S.command(s, { do: 'founder', founder: f }); soonSave(); renderAll(); } });
  else if (act === 'tree') { renderTree($('#tree-dlg'), s); $('#tree-dlg').showModal(); }
  else if (act === 'goto') { map.centerOn(+d.x, +d.y); }
  else if (act === 'rally-set') { setPlacing(null); view.rallyMode = true; $('#placing').hidden = false; $('#placing').textContent = 'Click where your spearmen should form up · Esc to cancel'; }
  else if (act === 'rally-clear') cmd({ do: 'rally' });
  else if (act === 'choose') { const err = S.command(s, { do: 'choose', i: +d.i }); if (err) { flash(err); audio.play('error'); } else { if (settings().game.pauseOnEvents) speed = speedBefore || 1; soonSave(); audio.play('choose'); } renderAll(); }
  else if (act === 'unselect') { view.sel = null; renderAll(); }
  else if (act === 'select') { view.sel = +d.id; selectTab('build'); renderAll(); }
  else if (act === 'prio') cmd({ do: 'prio', type: d.type, p: +d.p });
  else if (act === 'toggle') cmd({ do: 'toggle', id: +d.id });
  else if (act === 'demolish') {
    if (view.confirmDemolish !== +d.id) { view.confirmDemolish = +d.id; renderAll(); return; }
    if (!cmd({ do: 'demolish', id: +d.id })) audio.play('demolish'); view.sel = null; view.confirmDemolish = null;
  }
  else if (act === 'research') cmd({ do: 'research', id: d.id });
  else if (act === 'trace') { view.trace = view.trace === d.res ? null : d.res; renderAll(); }
  else if (act === 'overlay') { view.overlay = view.overlay === d.o ? null : d.o; renderAll(); }
  else if (act === 'save') { await saveNow(); flash('Saved.', null, true); }
  else if (act === 'export') exportNow();
  else if (act === 'nudge-later') { s.lastExportPlay = s.playMs - EXPORT_NUDGE_MS + 30 * 60_000; renderAll(); }
  else if (act === 'home') showTitle();
  else if (act === 'restore') {
    const st = await Save.loadSnapshot(slot, +d.i);
    if (st) { start(st, slot); flash('Restored the recovery point.', null, true); }
  }
  // automation
  else if (act === 'rule-new' || act === 'rule-tpl' || act === 'rule-edit') {
    const draft = act === 'rule-new' ? blankRule() : act === 'rule-tpl' ? fromTemplate(s, TEMPLATES[+d.i]) : structuredClone(s.rules.find((r) => r.id === d.id));
    if (act === 'rule-tpl') { if (!cmd({ do: 'saveRule', rule: draft })) { view.tab = 'auto'; } return; }
    openEditor(draft);
  }
  else if (act === 'rule-toggle') { const r = s.rules.find((x) => x.id === d.id); if (r) { r.on = !r.on; delete s.ruleState[r.id]; renderAll(); } }
  else if (act === 'rule-del') cmd({ do: 'deleteRule', id: d.id });
  else if (act === 'rules-export') download(`${slug(s.name)}.rules.json`, Save.exportRules(s.rules));
  else if (act === 'rules-import') pickFile('.json,application/json', async (f) => {
    try {
      const rules = await Save.importRules(f);
      let added = 0;
      for (const r of rules) { r.id = `r${Date.now().toString(36)}${added}`; if (!S.command(s, { do: 'saveRule', rule: r })) added++; }
      view.ruleErr = added < rules.length ? `Imported ${added} of ${rules.length} rules (out of rule slots).` : '';
      flash(`Imported ${added} rule${added === 1 ? '' : 's'}.`, null, true);
    } catch (err) { view.ruleErr = err.message; }
    renderAll();
  });
});
function openEditor(draft) {
  view.editing = draft.id;
  const pane = $('#p-auto');
  pane.innerHTML = autoPane(s, view);
  editor(pane.querySelector('#editor-slot'), s, draft, {
    onSave: (rule) => { const err = S.command(s, { do: 'saveRule', rule }); if (err) return err; view.editing = null; renderAll(); return null; },
    onCancel: () => { view.editing = null; renderAll(); },
  });
}

// ── keyboard and the map's own buttons
const PAN = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
$('#mapctl').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cam]'); if (!b) return;
  ({ in: () => map.zoom(1.35), out: () => map.zoom(0.74), home: () => map.home(), all: () => map.whole() })[b.dataset.cam]();
});
document.addEventListener('keydown', (e) => {
  if (!s || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) || $('#howto').open || $('#won').open) return;
  if (e.key === ' ') { e.preventDefault(); speed = speed ? 0 : 1; renderAll(); }
  else if (['1', '2', '3', '4'].includes(e.key)) { speed = [1, 2, 4, 8][+e.key - 1]; renderAll(); }
  else if (e.key === 'Escape') { setPlacing(null); view.rallyMode = false; $('#placing').hidden = true; view.sel = null; renderAll(); }
  else if (e.key === '+' || e.key === '=') map.zoom(1.25);
  else if (e.key === '-' || e.key === '_') map.zoom(0.8);
  else if (e.key === 'Home' || e.key === 'h') map.home();
  else if (PAN[e.key]) { e.preventDefault(); map.pan(...PAN[e.key]); }
});
$$('.speed .btn').forEach((b) => b.addEventListener('click', () => { speed = +b.dataset.speed; lastPanel = 0; }));

// ── saving
// a save a few seconds after the player changes something, so a closed tab loses almost nothing
let soonTimer = 0;
const soonSave = () => { clearTimeout(soonTimer); soonTimer = setTimeout(saveNow, 3000); };
async function saveNow() {
  if (!s || !slot) return;
  lastSave = Date.now();
  try { view.savedAt = await Save.saveSlot(slot, s); $('#g-saved').textContent = `saved ${new Date(view.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`; }
  catch { $('#g-saved').textContent = 'not saved: storage blocked. Export a file.'; }
}
async function exportNow() {
  s.lastExportPlay = s.playMs;
  download(`${slug(s.name)}-y${S.yearOf(s)}.ascend.json.gz`, await Save.exportBlob(s, settings()));
  saveNow(); renderAll();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
window.addEventListener('pagehide', () => { saveNow(); });

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'civilization';
function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function pickFile(accept, fn) {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept });
  i.addEventListener('change', () => i.files[0] && fn(i.files[0]));
  i.click();
}

// for the curious (and for testing): the live state is one console line away
window.ascend = { get state() { return s; }, sim: S, audio, settings };

showTitle();
