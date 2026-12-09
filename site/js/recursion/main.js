// main.js: the RECURSION page. Loads the save, catches up, runs the fixed-step loop, draws the panels,
// turns input into engine commands, saves, and notices easter eggs. The engine is in engine/sim.js.
import * as S from './engine/sim.js';
import * as Save from './engine/save.js';
import { setScientific, flop, dur, pct, num } from './engine/num.js';
import { AGES } from './content/ages.js';
import { ACHIEVEMENTS } from './content/achievements.js';
import { NEWS } from './content/news.js';
import * as R from './ui/render.js';
import { chipSVG } from './ui/art.js';
import { themeToggle } from '../lab/kit.js';
import { store } from '../utils.js';

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const SET_KEY = 'recursion:settings';
const DEFAULTS = { ticker: true, sci: false, calm: false };
const cleanSettings = (o) => Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, typeof o?.[k] === 'boolean' ? o[k] : d]));
let settings = cleanSettings(store.get(SET_KEY));
const applySettings = () => { setScientific(settings.sci); document.body.classList.toggle('calm', settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches); $('#ticker').hidden = !settings.ticker; };

let s = null, savedAt = 0, tab = 'build', snaps = [], dirty = true, lastAch = 0;
const shown = {};   // pane HTML currently in the DOM, to skip identical rebuilds

// ── boot
async function boot() {
  applySettings();
  themeToggle($('#theme'));
  $('#chip').innerHTML = chipSVG();
  let loaded = null;
  try { loaded = await Save.loadGame(); }
  catch (e) { toast(`Your save couldn’t be loaded (${e.message}). Starting fresh; recovery points are in Records.`, 'bad', 9000); }
  if (loaded) {
    s = loaded.state; savedAt = loaded.savedAt;
    await catchUpOffline((Date.now() - savedAt) / 1000);
  } else {
    s = S.newState(crypto.getRandomValues(new Uint32Array(1))[0]);
    $('#help').showModal();
  }
  lastAch = s.ach.length;
  window.recursion = { get state() { return s; }, sim: S };
  const h = new Date().getHours();
  if (h === 3) egg('night');
  $('#game').removeAttribute('aria-busy');
  refreshSnaps();
  wire();
  requestAnimationFrame(frame);
  setInterval(persist, 30000);
}

// offline progress: only with the Temporal tree, at its rate and cap, and reported exactly
async function catchUpOffline(away) {
  if (!(away > 60)) return;
  const rule = S.offlineRule(s);
  if (!rule) {
    if (away > 600 && s.prestige.distills >= 1) toast(`Welcome back. The page was closed for ${dur(away)}; nothing ran. The Temporal tree can change that.`, '', 7000);
    return;
  }
  const sim = Math.min(away, rule.hours * 3600) * rule.rate;
  const before = { c: s.stats.computeAll, gen: s.gen, cap: s.res.capital, res: s.res.research };
  $('#away-body').innerHTML = `<p>Catching up…</p>`;
  $('#away').showModal();
  let left = sim;
  while (left > 0) {
    const chunk = Math.min(left, 4000);
    S.advance(s, chunk, 1);
    left -= chunk;
    await new Promise((r) => setTimeout(r));
  }
  $('#away-body').innerHTML = `<p>The page was closed for <b>${dur(away)}</b>. The Temporal tree ran your lab at <b>${pct(rule.rate)}</b> speed for up to <b>${rule.hours} hours</b>, so <b>${dur(sim)}</b> of game time passed.</p>
    <ul><li>Compute: <b>+${flop(s.stats.computeAll - before.c)}</b></li><li>Capital: <b>${s.res.capital >= before.cap ? '+' : ''}${R.esc(num(s.res.capital - before.cap))}</b></li><li>Research: <b>+${num(Math.max(0, s.res.research - before.res))}</b></li></ul>
    ${s.events.active ? '<p class="small">An event is waiting for your decision.</p>' : ''}`;
}

// ── the loop: fixed 100 ms steps; a long gap (a background tab) catches up in 1-second steps
let last = performance.now(), acc = 0, lastPanel = 0;
function frame(now) {
  acc += Math.max(0, (now - last) / 1000); last = now;
  if (acc > 20) { const n = Math.min(Math.floor(acc), 20000); S.advance(s, n, 1); acc -= n; dirty = true; }
  while (acc >= S.STEP) { S.step(s, S.STEP); acc -= S.STEP; }
  drawFast();
  if (dirty || now - lastPanel > 250) { drawPanels(); lastPanel = now; dirty = false; }
  requestAnimationFrame(frame);
}

// ── drawing
let liveVals = {};
function drawFast() {
  const r = S.rates(s);
  liveVals = R.live(s, r, { saved: savedAt ? `Last saved ${new Date(savedAt).toLocaleTimeString()}.` : '' });
  for (const el of $$('[data-live]')) { const v = liveVals[el.dataset.live]; if (v !== undefined && el.textContent !== v) el.textContent = v; }
  const b = R.bars(s, r);
  for (const el of $$('[data-bar]')) { el.style.width = `${(b[el.dataset.bar] * 100).toFixed(1)}%`; el.classList.toggle('over', el.dataset.bar === 'power' && b.over); }
  for (const el of $$('[data-need]')) {
    const [cur, amt] = el.dataset.need.split(' '), [cur2, amt2] = (el.dataset.need2 ?? ' ').split(' ');
    const can = s.res[cur] >= +amt && (!cur2 || s.res[cur2] >= +amt2);
    if (el.disabled === can) el.disabled = !can;
  }
  const g = `Generate compute (+${num(r.click, 1)})`;
  if ($('#gen').textContent !== g) $('#gen').textContent = g;
  const st = $('#status'), label = r.regulated ? 'Regulated' : r.draw > r.cap ? 'Power-limited' : r.unrest ? 'Unrest' : r.walled ? 'Data wall' : 'Operational';
  if (st.textContent !== label) { st.textContent = label; st.className = `pill ${label === 'Operational' ? '' : 'warnpill'}`; }
}
function put(id, html) { if (shown[id] !== html) { const el = document.getElementById(id), f = document.activeElement?.dataset; const key = f && (f.buy ?? f.research ?? f.node ?? f.choose ?? f.auto ?? f.tab); el.innerHTML = html; shown[id] = html; if (key) el.querySelector(`[data-buy="${key}"],[data-research="${key}"],[data-node="${key}"],[data-choose="${key}"],[data-auto="${key}"]`)?.focus(); } }
function drawPanels() {
  const r = S.rates(s);
  $('#era').textContent = `Year ${S.year(s)} · ${AGES[s.age].name}`;
  put('res', R.resources(s, r));
  put('goal', R.goal(s));
  const ev = R.eventCard(s);
  $('#event').hidden = !ev;
  put('event', ev);
  // tabs that open as the game does
  const showTab = { society: s.age >= 2 || s.stats.events > 0, distill: S.knowledgeTotal(s) >= 1 || s.prestige.distills > 0 };
  for (const t of $$('.tab')) {
    if (t.dataset.tab in showTab) t.hidden = !showTab[t.dataset.tab];
    t.setAttribute('aria-selected', String(t.dataset.tab === tab));
    t.classList.toggle('dot', t.dataset.tab === 'distill' && S.knowledgePending(s) >= 1 && tab !== 'distill');
  }
  const view = { build: R.paneBuild, power: R.panePower, lab: R.paneLab, society: R.paneSociety, distill: R.paneDistill, records: (x) => R.paneRecords(x, { settings, snaps }) }[tab];
  put('pane', view(s, r));
  drawTicker();
  // toasts for new achievements
  while (lastAch < s.ach.length) { const a = ACHIEVEMENTS[s.ach[lastAch++]]; toast(`🏆 Achievement: ${a.name}`, 'ach'); }
  if (s.won && !s.flags.wonSeen) { S.ackWon(s); $('#won').showModal(); persist(); }
  drawFast();
}
let tickerId = null;
function drawTicker() {
  const cur = s.news.cur;
  const key = cur ? `${cur.id}@${cur.t}` : '';
  if (key === tickerId) return;
  tickerId = key;
  const el = $('#tk-text');
  el.textContent = S.newsText(cur?.id);
  el.classList.remove('roll'); void el.offsetWidth; el.classList.add('roll');
}

// ── chip effects (UI only, so Math.random is fine here)
function pulseChip(v) {
  const cells = $$('#chip .cell');
  for (let i = 0; i < 3; i++) { const c = cells[(Math.random() * cells.length) | 0]; c.classList.remove('hot'); void c.getBoundingClientRect(); c.classList.add('hot'); }
  if (settings.calm) return;
  const f = document.createElement('span');
  f.className = 'float mono';
  f.textContent = `+${flop(v, 1)}`;
  const box = $('#chip').getBoundingClientRect();
  f.style.left = `${20 + Math.random() * (box.width - 120)}px`;
  f.style.top = `${box.height * 0.35 + Math.random() * 40}px`;
  $('#chip').append(f);
  setTimeout(() => f.remove(), 900);
}
function idleCells() {
  if (!settings.calm) for (const c of $$('#chip .cell')) c.style.opacity = (0.35 + Math.random() * 0.65).toFixed(2);
}

// ── commands
function act(fn, ...args) {
  const err = fn(s, ...args);
  if (err) toast(err, 'bad', 2200);
  dirty = true;
  return err;
}
let clickTimes = [];
function clickChip() {
  const v = S.click(s);
  pulseChip(v);
  const now = performance.now();
  clickTimes = clickTimes.filter((t) => now - t < 2000);
  clickTimes.push(now);
  if (clickTimes.length >= 15) egg('frenzy');
}
function egg(id) { if (s && !S.egg(s, id)) dirty = true; }

async function persist() {
  if (!s) return;
  try { savedAt = await Save.saveGame(s); $('#saved').textContent = 'Saved'; setTimeout(() => { $('#saved').textContent = ''; }, 1500); }
  catch (e) { $('#saved').textContent = `Not saved: ${e.message}`; }
}
async function refreshSnaps() { try { snaps = await Save.listSnapshots(); } catch { snaps = []; } dirty = true; }
function confirmBox(title, body, yes, fn) {
  $('#cf-h').textContent = title; $('#cf-body').textContent = body; $('#cf-yes').textContent = yes;
  $('#cf-yes').onclick = () => { $('#confirm').close(); fn(); };
  $('#confirm').showModal();
}
async function doExport() {
  const blob = await Save.exportBlob(s, settings);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `recursion-${new Date().toISOString().slice(0, 10)}.recursion.json.gz`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function doImport(file) {
  try {
    const { state, settings: st } = await Save.importFile(file);
    confirmBox('Load this save?', `It replaces your current game (Age ${state.age}, ${state.prestige.distills} distillations). Your current game stays as a recovery point.`, 'Load it', async () => {
      await persist();
      s = state; lastAch = s.ach.length;
      if (st) { settings = cleanSettings(st); store.set(SET_KEY, settings); applySettings(); }
      await persist(); refreshSnaps();
      toast('Save loaded.', 'good');
    });
  } catch (e) { toast(e.message, 'bad', 7000); }
}

// ── input
function wire() {
  const chip = $('#chip');
  chip.addEventListener('click', clickChip);
  $('#gen').addEventListener('click', clickChip);
  let holdT = 0;
  chip.addEventListener('pointerdown', () => { holdT = setTimeout(() => egg('hold'), 5000); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) chip.addEventListener(ev, () => clearTimeout(holdT));
  setInterval(idleCells, 1400);

  $('#tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; dirty = true; if (tab === 'records') refreshSnaps(); } });
  $('#tabs').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const tabs = $$('.tab').filter((t) => !t.hidden), i = tabs.findIndex((t) => t.dataset.tab === tab);
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    tab = n.dataset.tab; drawPanels(); n.focus();
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, [data-close]');
    if (!t) return;
    const d = t.dataset;
    if (d.buy) act(S.buy, d.buy);
    else if ('train' in d) act(S.train);
    else if (d.research) act(S.research, d.research);
    else if (d.choose) { act(S.choose, +d.choose); persist(); }
    else if (d.node) act(S.treeBuy, d.node);
    else if ('distill' in d) confirmBox('Distill this model?', `You’ll gain ${S.knowledgePending(s)} Knowledge and start over in 2027. Breakthroughs, buildings, models, policies and resources reset.`, 'Distill', () => { act(S.distill); persist(); lastAch = Math.min(lastAch, s.ach.length); });
    else if (d.snap) Save.loadSnapshot(+d.snap).then((st) => confirmBox('Load this recovery point?', `Age ${st.age}, model generation ${st.gen}, ${st.prestige.distills} distillations.`, 'Load it', () => { s = st; lastAch = s.ach.length; dirty = true; persist(); })).catch((er) => toast(er.message, 'bad'));
    else if (d.act === 'export') doExport();
    else if (d.act === 'import') $('#f-import').click();
    else if (d.act === 'wipe') confirmBox('Start over from nothing?', 'This deletes your game, Knowledge, achievements and recovery points in this browser. Export first if you might want it back. This can’t be undone.', 'Delete everything', async () => { await Save.wipeGame(); s = S.newState(crypto.getRandomValues(new Uint32Array(1))[0]); lastAch = 0; await persist(); refreshSnaps(); });
    else if (d.open === 'archive') openArchive();
    else if (d.tabGo) { tab = d.tabGo; dirty = true; }
    if ('close' in d) t.closest('dialog')?.close();
  });
  document.addEventListener('change', (e) => {
    const t = e.target, d = t.dataset;
    if (d.auto) act(S.setAuto, d.auto, t.checked);
    else if (d.autoNum) act(S.setAuto, d.autoNum, +t.value);
    else if (d.set) { settings[d.set] = t.checked; store.set(SET_KEY, settings); applySettings(); dirty = true; shown.res = shown.pane = null; }
    else if (t.id === 'f-import' && t.files[0]) { doImport(t.files[0]); t.value = ''; }
  });
  $('#b-help').addEventListener('click', () => $('#help').showModal());
  let tickerClicks = 0;
  const openTicker = () => { if (++tickerClicks >= 10) egg('ticker'); openArchive(); };
  $('#ticker').addEventListener('click', openTicker);
  $('#ticker').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTicker(); } });
  $('#credit').addEventListener('click', () => egg('credit'));
  let themeFlips = [];
  $('#theme').addEventListener('click', () => { const now = Date.now(); themeFlips = themeFlips.filter((t) => now - t < 8000); themeFlips.push(now); if (themeFlips.length >= 5) egg('lights'); });
  // typed words and the old code, anywhere outside a text field
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  const WORDS = { sudo: 'sudo', paperclip: 'paperclip', 'hello world': 'hello', recursion: 'recurse' };
  let keys = [], typed = '';
  document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    keys = [...keys, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-KONAMI.length);
    if (keys.join() === KONAMI.join()) egg('konami');
    if (e.key.length === 1) {
      typed = (typed + e.key.toLowerCase()).slice(-20);
      for (const [w, id] of Object.entries(WORDS)) if (typed.endsWith(w)) egg(id);
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });
  addEventListener('pagehide', persist);
}
function openArchive() {
  const ids = s.news.seen.filter((id) => NEWS[id]);
  $('#archive-list').innerHTML = ids.map((id) => `<li>${R.esc(NEWS[id].text)}</li>`).join('') || '<li>Nothing yet.</li>';
  $('#archive').showModal();
}
function toast(msg, kind = '', ms = 3500) {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), ms);
}

boot();
