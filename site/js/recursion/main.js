// main.js: the RECURSION page. Loads the save, catches up, runs the fixed-step loop, draws the panels,
// turns input into engine commands, saves, and notices easter eggs. The engine is in engine/sim.js.
import * as S from './engine/sim.js';
import * as Save from './engine/save.js';
import { add as bAdd, sub as bSub, div as bDiv, gte as bGte, max as bMax, log10 as bLog10, toNum, B as toBig } from './engine/big.js';   // amounts may be Bigs past 1e300
import { setScientific, flop, dur, pct, num, money, watts } from './engine/num.js';
import { AGES, RING, WORLDS, LAYERS, GALAXIES, modelName } from './content/ages.js';
import { TECH } from './content/tech.js';
import { BUILDINGS } from './content/buildings.js';
import { VENTURES, COSMETICS } from './content/shop.js';
import { TROPHIES } from './content/achievements.js';
import { ACHIEVEMENTS } from './content/achievements.js';
import { DISC_STORY } from './content/discoveries.js';
import { NEWS, SIM_RECURSION } from './content/news.js';
import { FOCUS } from './content/multiverse.js';
import { THEOREMS, MASTERY, LAWS, HARMONIES, SCENE, KITCHEN, ENDINGS, DEEPER, RECIPES, COOKBOOK } from './content/transcendence.js';
import { NODES } from './content/tree.js';
import * as R from './ui/render.js';
import { chipSVG, auraFor, icon } from './ui/art.js';
import { ACH_ICON, ACH_ART } from './ui/ach-icons.js';
import { startBackground, treeDepth } from './ui/bg.js';
import { startDiorama } from './ui/diorama.js';
import { updateLook } from './ui/look.js';
import { world, setWorld } from './ui/world.js';
import { startLife } from './ui/life.js';
import { startMap } from './ui/map.js';
import { startTreeView } from './ui/treeview.js';
import { startAttic } from './ui/attic.js';
import { SHELVES } from './content/attic.js';
import { parseSeed } from './ui/seed.js';
import { updateFrames, flashFrames } from './ui/frames.js';
import { drawReport, reportCaption, chipImage, GAME_URL } from './ui/report.js';
import { siFrac, siify, siAsk } from './ui/si.js';
import { ASKS, ASK_GAP } from './content/decree.js';
import { HOLIDAYS, holidayAt } from './content/holidays.js';
import { sfx, setSound } from './ui/sound.js';
import { themeToggle } from '../lab/kit.js';
import { store } from '../utils.js';
import { watchForUpdates } from './ui/update.js';
import { readChallenge } from './content/challenge.js';

const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const SET_KEY = 'recursion:settings';
const DEFAULTS = { ticker: true, sci: false, calm: false, sound: false, bg: true, scene: true, buyN: 1 };
const cleanSettings = (o) => Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k,
  k === 'buyN' ? (R.BUY_NS.includes(o?.[k]) ? o[k] : d) : typeof o?.[k] === 'boolean' ? o[k] : d]));
let settings = cleanSettings(store.get(SET_KEY));
const reducedMotion = () => settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
const applySettings = () => { setScientific(settings.sci); setSound(settings.sound); document.body.classList.toggle('calm', reducedMotion()); $('#ticker').hidden = !settings.ticker; };
const saveSettings = () => store.set(SET_KEY, settings);

let lastChal;   // r12: the last challenge beaten that's been toasted
const needAmt = (x) => { const v = +x; return Math.abs(v) < 1e300 || v !== v || x === 'Infinity' ? v : toBig(x); };   // a data-need amount; past 1e300 it's written 1.23e456
let s = null, savedAt = 0, tab = 'build', snaps = [], dirty = true, lastAch = 0, lastReached = 0, chipStage = -1, lastRate = 0;
const shown = {};   // pane HTML currently in the DOM, to skip identical rebuilds

// ── boot
async function boot() {
  for (const el of document.querySelectorAll('[data-gi]')) el.outerHTML = icon(el.dataset.gi);   // the page's glyphs (visual pass V2)
  applySettings();
  themeToggle($('#theme'));
  let loaded = null, failedLoad = null;
  try { loaded = await Save.loadGame(); }
  catch (e) {
    await Save.keepBroken().catch(() => {});   // set aside, so the fresh game can't write over it
    toast(`Your save couldn’t be loaded (${e.message}). It’s been set aside, not lost: when an update lets it load, you’ll be offered it back. Starting fresh for now; recovery points are in Records.`, 'bad', 12000);
    failedLoad = e.message;   // and a copy to download, offered once the page is up
  }
  if (loaded) {
    s = loaded.state; savedAt = loaded.savedAt;
    await catchUpOffline((Date.now() - savedAt) / 1000);
    S.welcomeBack(s, awayFor);   // after the catch-up, so the window starts now
  } else {
    s = S.newState(crypto.getRandomValues(new Uint32Array(1))[0]);
    $('#welcome').showModal();   // three cards first (visual pass V7); the full guide is one click away
  }
  lastAch = s.ach.length; lastReached = s.prestige.reached.length; lastTop = S.maxAge(s);
  window.recursion = { get state() { return s; }, sim: S };
  const h = new Date().getHours();
  if (h === 3) egg('night');
  $('#game').removeAttribute('aria-busy');
  refreshSnaps();
  wire();
  // a save that just failed to load: download it as it is, a file to keep (or send) until an update lets it load
  if (failedLoad) confirmBox('Your save couldn’t be loaded', `The check said: ${failedLoad}. Your save is set aside, not lost, and this game won’t write over it. Download it as a file, exactly as it is, to keep it safe? It imports again once an update fixes the check.`, 'Download my save', () => downloadBroken());
  // a save set aside because it wouldn't load (Save.keepBroken): if it loads now, offer it back
  else Save.loadBroken().then((old) => {
    if (!old) return;
    const when = new Date(old.savedAt).toLocaleString();
    confirmBox('Your set-aside save loads again', `The save from ${when} (Age ${old.state.age}, ${old.state.prestige.distills} distillations) couldn’t be loaded before; an update fixed that. Bring it back? It replaces the game you’re playing now. Close this to keep the current game; it’ll ask again next time.`, 'Bring it back', () => { s = old.state; lastAch = s.ach.length; dirty = true; persist(); Save.dropBroken().catch(() => {}); toast('Your save is back.', 'good'); });
  }).catch(() => {});
  requestAnimationFrame(frame);
  // the HUD shrinks when it pins; a bottom margin keeps the space it filled, or the page below jumps up by that much,
  // the HUD un-pins and grows back, and the two fight so the page won't scroll
  const hud = $('.hud'); let hudFull = 0;
  const hudFill = () => { hud.style.marginBottom = hud.classList.contains('stuck') ? `${Math.max(0, hudFull - hud.offsetHeight)}px` : ''; };
  { const stick = () => { const on = hud.getBoundingClientRect().top <= 0.5 && scrollY > 40; if (on === hud.classList.contains('stuck')) return;
      if (on) hudFull = hud.offsetHeight; else hud.classList.remove('more');
      hud.classList.toggle('stuck', on); hudFill(); };
    addEventListener('scroll', stick, { passive: true }); addEventListener('resize', stick);
    // and whenever the stuck HUD's own height changes (a live number wrapping), so the page below never jumps
    if (window.ResizeObserver) new ResizeObserver(() => { if (hud.classList.contains('stuck')) hudFill(); }).observe(hud);
    // and when its tiles change while it's stuck (a Conjecture's Theorem tile, an Age's new numbers): its full height,
    // measured again, or un-sticking near the top grew it past the space kept, the page shifted back down, it stuck
    // again, and the scroll was caught there (Eric: "if I scroll to the top it gets stuck")
    new MutationObserver(() => { if (!hud.classList.contains('stuck')) return; hud.classList.remove('stuck'); hudFull = hud.offsetHeight; hud.classList.add('stuck'); hudFill(); }).observe($('#res'), { childList: true }); }
  // the pinned HUD shows its few; "+N more" opens the rest until you scroll back to the top (visual pass V1)
  $('#res').addEventListener('click', (e) => { if (e.target.closest('[data-hudmore]')) { hud.classList.toggle('more'); hudFill(); } });
  startDiorama($('#diorama'), () => ({ on: settings.scene, still: reducedMotion(), s, home: atHome, visit: visitAt != null ? gClock - visitAt : null, top: S.maxAge(s) }), { tip: $('#dtip'), label: sceneLabel, radio: radioLine, poke: (id, n, popped) => { if (popped && id === 'bulb') egg('bulb'); if (popped && id === 'oven') egg('tray'); if (popped && id === 'clock') egg('cuckoo'); if (id === 'grandma') takeCookie(); if (id.startsWith('photo:')) photoBox(+id.slice(6)); if (id === 'granny' && n % 7 === 0 && visitAt == null) visitNext = Math.min(visitNext ?? Infinity, gClock + 5); if (id === 'house' && n >= 10) egg('recipe'); if (id === 'oldlaptop' && n >= 3) egg('bsod'); if (/^(moon|lunarfab)$/.test(id) && n >= 5) egg('liftoff'); }, say: (t) => siify(t, siFrac(s)) });
  bgCtl = startBackground($('#bg'), () => ({ on: settings.bg, still: reducedMotion(), age: s.age, depth: treeDepth(s.age, lastRate) }));
  // the world beside the game (ui/world.js): ?world=II.c, or recursion.setWorld('II.c'), pins a stage for checking
  { const q = new URLSearchParams(location.search).get('world'); if (q) setWorld(q); }
  window.recursion.setWorld = (id) => { setWorld(id); dirty = true; };
  window.recursion.peekWorld = () => lifeCtl?.peek();
  curWorld = world(s);
  lifeCtl = startLife($('#life'), () => ({ on: settings.bg, still: reducedMotion(), w: curWorld }), { poke: pokeLife });
  // the map: reads the state, never writes it (ui/map.js)
  treeCtl = startTreeView($('#trees'), () => s);
  atticCtl = startAttic($('#attic'), () => s);   // r14.0: Grandma's Attic
  mapCtl = startMap($('#map'), () => s, { still: reducedMotion, actions: (st, key, lv) => R.mapActions(st, key, settings.buyN, lv), away: () => awayFor,
    // found: its scene opens (r11.1, Eric: "something should happen when you find them/click them")
    discover: (id) => { if (!S.egg(s, id)) { dirty = true; persist(); if (DISC_STORY[id]) storyBox(id); } },
    // the fog of exploration: regions you've walked into stay mapped (cosmetic; stats.seen)
    visit: (k) => { const a = (s.stats.seen ??= []); if (!a.includes(k) && a.length < 400) { a.push(k); dirty = true; persist(); } } });
  $('#dmap').addEventListener('click', () => mapCtl.open());
  setInterval(persist, 30000);
}

// offline progress: only with the Temporal tree, at its rate and cap, and reported exactly
let awayFor = 0, mapCtl = null, treeCtl = null, atticCtl = null;   // how long the page was closed before this visit (the map's Observer knows)
async function catchUpOffline(away) {
  awayFor = away > 0 ? away : 0;
  if (!(away > 60)) return;
  const rule = S.offlineRule(s);
  // seed ships and folded universes run on real time, whatever the Temporal tree simulates
  S.passTime(s, away - (rule ? Math.min(away, rule.hours * 3600) * rule.rate : 0));
  if (!rule) {
    if (away > 600 && s.prestige.distills >= 1) toast(`Welcome back. The page was closed for ${dur(away)}; nothing ran. The Temporal tree can change that.`, '', 7000);
    return;
  }
  const sim = Math.min(away, rule.hours * 3600) * rule.rate;
  const before = { c: s.stats.computeAll, gen: s.gen, cap: s.res.capital, res: s.res.research, age: s.age, d: s.prestige.distills, sing: s.prestige.sings ?? 0, folds: s.multi.folds };
  $('#away-body').innerHTML = `<p>Catching up…</p>`;
  $('#away').showModal();
  let left = sim;
  while (left > 0) {   // a slice at a time (160 ms; was 40), so the page can draw "Catching up…" and stay responsive
    const t0 = performance.now();
    while (left > 0 && performance.now() - t0 < 160) { const chunk = Math.min(left, 25); S.advance(s, chunk, 1); left -= chunk; }
    $('#away-body').innerHTML = `<p>Catching up… <span class="mono">${dur(left)}</span> of game time to go.</p>`;
    await new Promise((r) => setTimeout(r));
  }
  $('#away-body').innerHTML = `<p>The page was closed for <b>${dur(away)}</b>. The Temporal tree ran your lab at <b>${pct(rule.rate)}</b> speed for up to <b>${rule.hours} hours</b>, so <b>${dur(sim)}</b> of game time passed.</p>
    <ul><li>Compute: <b>+${flop(bSub(s.stats.computeAll, before.c))}</b></li><li>Capital: <b>${bGte(s.res.capital, before.cap) ? '+' : ''}${R.esc(num(bSub(s.res.capital, before.cap)))}</b></li><li>Research: <b>+${num(bMax(0, bSub(s.res.research, before.res)))}</b></li></ul>
    ${s.events.active ? '<p class="small">An event is waiting for your decision.</p>' : ''}
    ${awayChanges(before)}
    <p class="away-next"><span class="kicker">What next</span>${R.goal(s)}</p>`;
}
// r12: what the catch-up did to the run (an age, resets), so the next line makes sense
function awayChanges(b) {
  const out = [], dd = s.prestige.distills - b.d, ds = (s.prestige.sings ?? 0) - b.sing, df = s.multi.folds - b.folds;
  if (s.age !== b.age) out.push(`${s.age > b.age && !dd && !ds && !df ? 'Your lab reached' : 'You’re now in'} <b>${R.esc(AGES[s.age].name)}</b> (from ${R.esc(AGES[b.age].name)})`);
  if (dd) out.push(`${dd} distillation${dd === 1 ? '' : 's'}`);
  if (ds) out.push(`${ds} Singularit${ds === 1 ? 'y' : 'ies'}`);
  if (df) out.push(`${df} fold${df === 1 ? '' : 's'}`);
  if (s.gen !== b.gen && !dd) out.push(`model generation ${b.gen} → ${s.gen}`);
  return out.length ? `<p class="small">Meanwhile: ${out.join(' · ')}.</p>` : '';
}

// ── the loop: fixed 100 ms steps; a long gap (a background tab, a locked computer) catches up in 1-second
// steps, the same steps as ever, but a slice at a time between frames (r11.1): it used to run up to 20,000
// of them in one go, minutes of a frozen page late in the game. While it runs, "Catching up…" shows.
let last = performance.now(), acc = 0, lastPanel = 0, behind = 0, behindFrom = 0;
const CATCH_MS = 140;   // simulation per frame while catching up (was 40: most of each frame went to drawing, 2026-12-23); the bar still moves 6 times a second
function catchUp(now) {
  if (!behind) behindFrom = acc;
  const t0 = performance.now();
  while (acc > 20 && performance.now() - t0 < CATCH_MS) { const n = Math.min(Math.floor(acc) - 1, 25); S.advance(s, n, 1); acc -= n; }
  behind = acc > 20 ? acc : 0;
  let el = document.getElementById('catchup');
  if (behind && !el) { el = document.createElement('div'); el.id = 'catchup'; el.setAttribute('role', 'status'); el.innerHTML = '<div><b>Catching up…</b><span class="small mono" data-cu></span><span class="bar"><i data-cu-bar></i></span><span class="small muted">The lab kept running while you were away. Everything you missed is being played through, the same as if you’d watched.</span></div>'; document.body.append(el); }
  if (el) {
    if (!behind) el.remove();
    else { el.querySelector('[data-cu]').textContent = `${dur(behind)} of game time to go`; el.querySelector('[data-cu-bar]').style.width = `${Math.round(100 * (1 - behind / behindFrom))}%`; }
  }
  dirty = true;
}
function frame(now) {
  acc += Math.max(0, (now - last) / 1000); last = now;
  if (acc > 20) catchUp(now);
  else if (behind) { behind = 0; document.getElementById('catchup')?.remove(); }
  while (acc >= S.STEP && acc <= 20) { S.step(s, S.STEP); acc -= S.STEP; }
  drawFast();
  if ((dirty && (!behind || now - lastPanel > 500)) || now - lastPanel > 250) { drawPanels(); lastPanel = now; dirty = false; }
  requestAnimationFrame(frame);
}

// ── drawing
let liveVals = {};
function drawFast() {
  grandmaTick();
  cheatTick();
  decreeTick();
  const r = S.rates(s);
  liveVals = R.live(s, r, { saved: savedAt ? `Last saved ${new Date(savedAt).toLocaleTimeString()}.` : '' });
  for (const el of $$('[data-live]')) { const v = liveVals[el.dataset.live]; if (v !== undefined && el.textContent !== v) el.textContent = v; }
  const b = R.bars(s, r);
  for (const el of $$('[data-bar]')) { el.style.width = `${(b[el.dataset.bar] * 100).toFixed(1)}%`; el.classList.toggle('over', el.dataset.bar === 'power' && b.over); }
  for (const el of $$('[data-need]')) {
    const [cur, amt] = el.dataset.need.split(' '), [cur2, amt2] = (el.dataset.need2 ?? ' ').split(' ');
    const can = bGte(s.res[cur], needAmt(amt)) && (!cur2 || bGte(s.res[cur2], needAmt(amt2)));
    if (el.disabled === can) el.disabled = !can;
  }
  for (const el of $$('[data-max]')) {
    const id = el.dataset.max, n = S.maxAfford(s, id), cur = S.currencyOf(id), c = n ? S.bulkCost(s, id, n) : S.buildingCost(s, id);
    const v = `${n ? `×${n} for` : 'Cost:'} ${cur === 'capital' ? money(c) : flop(c)}`;
    if (el.textContent !== v) el.textContent = v;
  }
  const off = S.noClicking(s), g = off ? 'Hands off: no clicking this run' : `Generate compute (+${flop(r.click, 1)})`;
  if ($('#gen').textContent !== g) $('#gen').textContent = g;
  if ($('#gen').disabled !== off) { $('#gen').disabled = off; $('#chip').disabled = off; }
  const sp = $('#spark'), on = S.sparkActive(s);
  if (on && sp.hidden) { sp.style.left = `${8 + Math.random() * 76}%`; sp.style.top = `${18 + Math.random() * 50}%`; sp.hidden = false; sfx.spark(); }
  else if (!on && !sp.hidden) sp.hidden = true;
  const st = $('#status'), label = r.regulated ? 'Regulated' : r.misaligned ? 'Misaligned' : r.draw > r.cap ? 'Power-limited' : r.unrest ? 'Unrest' : r.starBound ? (s.age >= 7 ? 'Galaxy-bound' : 'Star-bound') : r.walled ? 'Data wall' : 'Operational';
  if (st.textContent !== label) { st.textContent = label; st.className = `pill ${label === 'Operational' ? '' : 'warnpill'}`; st.title = STATUS_TIP[label]; st.setAttribute('aria-label', `${label}: ${STATUS_TIP[label]}`); }
}
// what the status badge means and what to do about it (r11.1, Eric: "should have a tooltip explaining").
// The worst problem shows; others may be there too.
const STATUS_TIP = {
  Operational: 'Nothing is holding your lab back right now.',
  Regulated: 'Public trust is under 30: regulators cut compute by 25%. Raise trust: Public Relations, the trust policies, and answers to events that win people over.',
  Misaligned: 'Alignment is under 30: compute ×0.6 and trust −10. Buy Oversight (auto-buy does when alignment is low) and ease off the machines that strain it.',
  'Power-limited': 'Your hardware draws more power than you can supply, so powered machines run at the fraction you can feed. Build power plants (or turn on Auto-power).',
  Unrest: 'Machines are doing over 30% of the work and trust is under 40: capital ×0.7. Raise trust, or slow the automation that displaces workers.',
  'Star-bound': 'Your compute is near what the Sun can power (the star ceiling): past it, more hardware adds less and less. Raise the ceiling with Dyson collectors and Matrioshka layers.',
  'Galaxy-bound': 'Your compute is near what your stars can power (the ceiling): past it, more hardware adds less and less. Raise it with collectors, layers and the Age’s own ceiling builds; claiming more of the galaxy helps.',
  'Data wall': 'Compute past the data wall counts for less and less. Distilling earns Knowledge, which raises the wall; so do some research and specialization nodes.',
};
// patch a pane in place instead of replacing it: buttons stay the same elements, so a purchase
// (auto-buy can make one every second) never swaps a button out from under the pointer mid-click
function morph(el, html) {
  const tpl = document.createElement('template'); tpl.innerHTML = html;
  patchKids(el, tpl.content);
}
function patchKids(to, from) {
  const a = [...to.childNodes], b = [...from.childNodes];
  for (let i = 0; i < b.length; i++) {
    const x = a[i], y = b[i];
    if (!x) { to.append(y); continue; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { x.replaceWith(y); continue; }
    if (x.nodeType === 3 || x.nodeType === 8) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
    // text the live updater owns (data-live, data-max) stays as drawFast left it
    const owned = ['live', 'max'].find((k) => x.dataset[k] !== undefined);
    if (owned) { if (y.dataset[owned] === x.dataset[owned]) continue; x.replaceWith(y); continue; }
    const keepDisabled = x.hasAttribute('data-need') && y.hasAttribute('data-need');   // drawFast sets disabled from data-need
    const spot = x.classList?.contains('spot');   // a highlight toRuleset() put on stays till it ends
    // a <details> the player opened stays open
    for (const { name } of [...x.attributes]) if (!y.hasAttribute(name) && !(keepDisabled && name === 'disabled') && !(name === 'open' && x.nodeName === 'DETAILS')) x.removeAttribute(name);
    for (const { name, value } of [...y.attributes]) if (x.getAttribute(name) !== value && !(keepDisabled && name === 'disabled')) x.setAttribute(name, value);
    if (spot) x.classList.add('spot');
    patchKids(x, y);
  }
  for (let i = a.length - 1; i >= b.length; i--) a[i].remove();
}
function put(id, html) { html = siify(html, siFrac(s)); if (shown[id] !== html) { const el = document.getElementById(id), f = document.activeElement?.dataset;
  // put focus back on the same control: same attribute, same value. (Matching the value alone sent the focus
  // from the Distill tab to the Auto-distill checkbox, data-auto="distill", and scrolled the page down to it.)
  const k = f && ['buy', 'research', 'node', 'choose', 'auto', 'achtip', 'uname'].find((a) => f[a] !== undefined);
  morph(el, html); shown[id] = html;
  if (k && !el.contains(document.activeElement)) el.querySelector(`[data-${k}="${CSS.escape(f[k])}"]`)?.focus({ preventScroll: true }); } }
// ── the world beside the game: life in the gutters, the cards' frames, and the moments of a reset
let bgCtl = null, lifeCtl = null, curWorld = null, resetsOf = null, resets = null;
function pokeLife(kind, reward) {
  if (kind === 'shard') openTerm('shards');
  if (kind === 'seed') openTerm('knowledge');
  if (reward === 'egg') { toast('It was always you.', 'good', 6000); return null; }
  const n = { click: 1, patch: 1, click5: 5 }[reward];
  if (!n) return null;
  let v = 0; for (let i = 0; i < n; i++) v += S.click(s);
  pulseChip(v); sfx.click(); dirty = true;
  if (reward === 'patch') toast('Patched. One less glitch loose in the system.', '', 2500);
  return `+${flop(v)}`;
}
// after a reset you chose: back to the top, where the new run starts (the page is shorter now, so staying
// put would leave you at the bottom of the Distill tab). Not for auto-distill: you may be reading elsewhere.
// a button that opens a tab from elsewhere on the page (the data wall's "Distill to go higher") brings the
// tabs into view: otherwise the new pane opens out of sight, above you, and you're left at the bottom
function showTabs() {
  const el = $('#tabs'), top = el.getBoundingClientRect().top;
  if (top < 0 || top > innerHeight * 0.6) el.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
}
// after a Transcendence: bring the Ruleset into view and light it up, since that's what you do next
function toRuleset() {
  const el = $('#ruleset'); if (!el) return;
  el.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  el.parentElement.querySelector('.domains')?.classList.add('spot');
  el.classList.add('spot');
  setTimeout(() => document.querySelectorAll('.spot').forEach((e) => e.classList.toggle('spot', false)), 7500);
}
const toTop = () => scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
function resetMoment(kind) {
  lifeCtl?.moment(kind); bgCtl?.collapse(); flashFrames();
  if (reducedMotion()) return;
  const chip = $('#chip'), cls = kind === 'distill' ? 'm-distill' : 'm-sing';
  chip.classList.remove('m-distill', 'm-sing'); void chip.offsetWidth; chip.classList.add(cls);
  setTimeout(() => chip.classList.remove(cls), 2400);
}
function drawWorld() {
  curWorld = world(s);
  updateFrames(curWorld);
  // a reset happened (by hand or by automation) when its counter goes up; loading a save is not one
  const now = [s.prestige.distills, s.prestige.sings, s.prestige.migrations];
  if (resetsOf === s && resets) { if (now[1] > resets[1] || now[2] > resets[2]) resetMoment('sing'); else if (now[0] > resets[0]) resetMoment('distill'); }
  resetsOf = s; resets = now;
}
// ── the Lab keeps working when it researches by itself: what it finds for the first time (in this browser)
// gets a toast and a count on the Lab tab until you've looked. UI only, kept apart from the save.
const LAB_KEY = 'recursion:lab';
let lab = null, labPick = null, labWas = false;
function labTrack() {
  if (!lab) { const o = store.get(LAB_KEY); lab = { seen: new Set(Array.isArray(o?.seen) ? o.seen : s.tech), gen: Number.isFinite(o?.gen) ? o.gen : s.gen, toasted: new Set() }; }
  for (const id of s.tech) if (!lab.seen.has(id) && !lab.toasted.has(id)) {
    lab.toasted.add(id);
    if (tab !== 'lab') { toast(`💡 Breakthrough: ${TECH[id].name}. ${TECH[id].desc}`, 'good', 6000); sfx.upgrade(); }
  }
  if (s.gen > lab.gen && tab !== 'lab' && s.gen > (lab.toastGen ?? lab.gen) && s.auto.train) { lab.toastGen = s.gen; toast(`🧠 New model: ${modelName(s.gen)}`, 'good', 3500); }
  // leaving the Lab marks what was there as seen (the "new" marks stay while you're looking)
  if (labWas && tab !== 'lab') labSeeAll();
  labWas = tab === 'lab';
  const fresh = s.tech.filter((id) => !lab.seen.has(id));
  return { fresh: new Set(fresh), newModels: Math.max(0, s.gen - lab.gen), pick: labPick };
}
function labSeeAll() { for (const id of s.tech) lab.seen.add(id); lab.gen = Math.max(lab.gen, s.gen); store.set(LAB_KEY, { seen: [...lab.seen], gen: lab.gen }); }
// ── Society: trust, alignment and displacement over the last half hour, sampled here (not saved)
const HIST_N = 180, HIST_EVERY = 10;
let hist = [], histT = -1, histOf = null;
function histTrack(r) {
  if (histOf !== s || s.t < histT) { hist = []; histT = -Infinity; histOf = s; }
  if (s.t - histT >= HIST_EVERY) { hist.push({ t: s.t, trust: s.trust, align: s.align, disp: r.disp }); if (hist.length > HIST_N) hist.shift(); histT = s.t; }
  return hist;
}
function drawPanels() {
  const r = S.rates(s);
  drawWorld();
  const labInfo = labTrack(), histInfo = histTrack(r);
  $('#era').textContent = siify(`Year ${S.year(s)} · ${AGES[s.age].name}`, siFrac(s));
  // the look follows the lab: the chip's stage, the age's colors, and how hot the place is running
  const stage = R.chipStage(s);
  const aura = auraFor(curWorld?.age ?? s.age);
  const marks = R.chipMarks(s);
  const bling = `${stage}|${wornBling()}|${aura}|${Object.values(marks)}`;
  if (bling !== chipStage) { chipStage = bling; $('#chip').innerHTML = chipSVG(stage, wornBling(), aura, marks); }
  const CH = s.flags.cheated; $('#cheatbar').hidden = !CH; if (CH) $('#cheatbar-at').textContent = CH.at;
  document.body.dataset.age = String(s.age);
  if (worldAge !== s.age) { worldAge = s.age; const bd = $('#worldbd'); bd.classList.toggle('art', WORLD_ART.has(s.age)); bd.style.setProperty('--wb', WORLD_ART.has(s.age) ? `url(/assets/recursion/scenes/world-${s.age}.webp)` : 'none'); }
  updateLook(s, COSMETICS[s.cos?.skin]?.color ?? null);   // the age's colors, blended by how far through it you are; a shop skin replaces the accent
  document.body.style.setProperty('--heat', Math.min(1, Math.max(0, bLog10(bAdd(1, r.compute))) / 14).toFixed(3));
  lastRate = toNum(r.compute);   // only its order of magnitude is used (the background's depth)
  document.body.classList.toggle('walled', r.walled);
  document.body.classList.toggle('misaligned', r.misaligned);
  put('scene', R.scene(s));
  put('res', R.resources(s, r));
  put('goal', R.goal(s));
  put('agetrack', R.ageTrack(s));
  if (termOpen && $('#term').open) { const h = siify(R.termCard(s, termOpen), siFrac(s)); if ($('#term-body').innerHTML !== h) $('#term-body').innerHTML = h; }
  if ($('#help').open) { const g = R.glossaryList(s); if (shown.glossary !== g) { $('#glossary').innerHTML = g; shown.glossary = g; } }
  const ev = R.eventCard(s);
  $('#event').hidden = !ev;
  put('event', ev);
  // tabs that open as the game does
  const showTab = { specialize: R.specializeOpen(s), auto: R.autoTabOpen(s), projects: R.projectsOpen(s), society: s.age >= 2 || s.stats.events > 0, distill: bGte(S.knowledgeTotal(s), 1) || s.prestige.distills > 0, fold: R.recursionOpen(s), trans: R.transOpen(s), attic: R.atticTabOpen(s), shop: s.gen >= 1 || s.prestige.distills > 0 };
  // currency to spend by hand (S.spendReady), looked at once a second: it walks every tree
  { const now = performance.now(); if (!spendNow || now - spendAt > 1000) { spendAt = now; spendNow = S.spendReady(s); } }
  for (const t of $$('.tab')) {
    if (t.dataset.tab in showTab) t.hidden = !showTab[t.dataset.tab];
    t.setAttribute('aria-selected', String(t.dataset.tab === tab));
    const T = s.trans, dot = t.dataset.tab === 'distill' ? bGte(S.knowledgePending(s), 1)
      : t.dataset.tab === 'specialize' ? !t.hidden && S.treeReady(s)   // a node or a level you can buy
      : t.dataset.tab === 'fold' ? s.tech.includes('localmind') && S.foldGain(s) >= 1 && !T.conj
        : t.dataset.tab === 'trans' ? T.eras > 0 && T.write && !T.conj && T.active.length < Math.min(S.lawSlots(s), T.known.length) : false;   // a fold ready; a Ruleset to write
    const spend = spendNow[t.dataset.tab];
    t.classList.toggle('dot', (dot || !!spend) && tab !== t.dataset.tab);
    { t.dataset.title0 ??= t.title; const say = spend && tab !== t.dataset.tab ? `${spend} to spend` : '';   // the dot's reason, in the tab's tooltip
      t.title = [t.dataset.title0, say].filter(Boolean).join(' · '); }
    if (t.dataset.tab === 'lab') {
      const n = tab === 'lab' ? 0 : labInfo.fresh.size + labInfo.newModels;
      if (n) { t.dataset.count = n > 9 ? '9+' : String(n); t.setAttribute('aria-label', `Lab, ${n} new`); } else { delete t.dataset.count; t.removeAttribute('aria-label'); }
    }
  }
  const ctx = { settings, snaps, buyN: settings.buyN, lab: labInfo, hist: histInfo };
  if (tab in showTab && !showTab[tab]) tab = 'build';   // a reset closed it (Projects after a fold)
  const view = { build: R.paneBuild, projects: R.paneProjects, power: R.panePower, lab: R.paneLab, society: R.paneSociety, distill: R.paneDistill, fold: R.paneFold, trans: R.paneTrans, attic: R.paneAttic, specialize: R.paneSpecialize, auto: R.paneAuto, shop: R.paneShop, records: R.paneRecords }[tab];
  put('pane', tab === 'records' ? view(s, ctx) : view(s, r, ctx));
  drawTicker();
  // toasts for new achievements
  // toasts for new achievements (and the map's discoveries, which aren't counted toward the shelf)
  const won = s.stats.chalWon?.at(-1);   // r12: a friend's challenge, beaten
  if (won && won !== lastChal) { if (lastChal !== undefined) { sfx.ach(); toast(`🏁 Challenge beaten! Age ${R.roman(won.age)} in ${dur(won.took)}, under their ${dur(won.t)}.${won.cheat ? ' (They cheated anyway.)' : ''}`, 'good', 6000); } lastChal = won; }
  else if (lastChal === undefined) lastChal = won ?? null;
  if (S.maxAge(s) > lastTop) { lastTop = S.maxAge(s); ageCard(Math.min(10, lastTop)); }
  while (lastAch < s.ach.length) {
    if (s.ach[lastAch] === 'ring5') ringCard = true;   // the Ring complete for the first time ever: its card, below
    const a = ACHIEVEMENTS[s.ach[lastAch++]];
    if (a.scroll) { toast(`📜 ${a.name}. Read it in Records, with the others you find.`, 'good', 6000); sfx.ach(); continue; }
    if (a.map) { toast(`🔭 Discovery: ${a.name}. ${a.desc}`, 'good', 6000); sfx.ach(); continue; }
    const art = ACH_ICON[s.ach[lastAch - 1]]?.[0];
    toast(`🏆 Achievement: ${a.name}`, 'ach', 3500, art && ACH_ART.has(art) ? `/assets/recursion/ach/${art}.webp` : null); sfx.ach();
    const n = s.ach.slice(0, lastAch).filter((id) => !ACHIEVEMENTS[id]?.map).length, T = TROPHIES.find((x) => x.at === n);
    if (T) toast(`🏅 Trophy shelf (${T.at} achievements): ${T.desc}, for good.`, 'good', 5000);
  }
  // Transcendence's news: a theorem proved or failed, a harmony found
  if (!conjChecked) { conjChecked = true; const p = store.get(CONJ_KEY); if (p?.title) conjDone(p); }   // one you hadn't closed before the page did
  const note = s.trans.note;
  if (note) {
    s.trans.note = null;
    const Th = THEOREMS[note.id], tier = R.roman(note.tier ?? 1);
    // a Conjecture that ended by itself (proved, or a rule broken) drops you back mid-game: a toast was gone in
    // seconds, then a bar was easy to miss (Eric), so it's a pop-up like the Ring's, kept until you close it
    // r14.1: a tier proved mid-climb: the stamp, a toast, and the Conjecture goes on
    if (note.kind === 'qed') {
      const ts = note.tiers ?? [], ax = ts.reduce((a, g) => a + g.ax, 0), laws = ts.filter((g) => g.law).map((g) => LAWS[g.law].name), C = s.trans.conj;
      qedStamp(`${Th.name}, ${tierWord(ts)}`, `+${ax} Axiom${ax === 1 ? '' : 's'}`);
      toast(`∎ Proved: ${Th.name}, ${tierWord(ts)}. +${ax} Axiom${ax === 1 ? '' : 's'}${laws.length ? `, and a new Law: ${laws.join(', ')}` : ''}.${C ? ` On to tier ${R.roman(C.tier)}: ${S.conjTenfold(C) ? `make ×10 the compute (${flop(S.conjFlopNeed(C))} this run), still at Age ${R.roman(S.conjGoal(C.id, C.tier))}` : `reach Age ${R.roman(S.conjGoal(C.id, C.tier))}`}. Leave whenever you like; it’s kept.` : ''}`, 'good', 9000);
      sfx.proof();
    }
    else if ((note.kind === 'proved' || ['failed', 'dailyok', 'dailyfail'].includes(note.kind)) && (note.kind === 'proved' || note.why !== 'abandoned')) {
      const ok = note.kind === 'proved' || note.kind === 'dailyok', daily = note.kind.startsWith('daily'), body = [];
      const ts = note.tiers ?? [{ tier: note.tier ?? 1, ax: 0, law: note.law }], last = ts.at(-1)?.tier ?? 1;
      const goal = THEOREMS[note.id].fold ? 'You folded inside it, under its rule.' : `You reached Age ${R.roman(S.conjGoal(note.id, last))}, ${R.esc(AGES[S.conjGoal(note.id, last)].name)}, under its rule: ${R.esc(Th.rule)}`;
      if (ok) body.push(goal);
      if (note.stop === 'top') body.push('<b>Every tier proved.</b>');
      if (note.kind === 'proved' && note.why) body.push(`Then it ended: ${R.esc(note.why === 'abandoned' ? 'you came back' : note.why)}. Every tier you proved on the way is kept.`);
      else if (!ok) body.push(`${R.esc(note.why)}${daily ? ' You can try again today.' : ' You can try this tier again any time.'}`);
      if (note.kind === 'proved') {
        const laws = ts.filter((g) => g.law).map((g) => `<b>${R.esc(LAWS[g.law].name)}</b>`), keep = ts.map((g) => Th.rewards[g.tier]?.desc).filter(Boolean), ax = ts.reduce((a, g) => a + g.ax, 0);
        if (laws.length) body.push(`You know ${laws.length === 1 ? 'a new Law' : 'new Laws'}: ${laws.join(', ')}. Put ${laws.length === 1 ? 'it' : 'them'} in your Ruleset at your next Transcendence.`);
        if (keep.length) body.push(`${keep.length === 1 ? 'Its reward stays' : 'Their rewards stay'}, in every universe: <b>${keep.map(R.esc).join('; ')}</b>.`);
        if (ax) body.push(`<b>+${ax} Axiom${ax === 1 ? '' : 's'}</b>, yours now.`);
        body.push(`Theorem mastery: <b>${S.masteryTiers(s)} tiers</b> proved in all, compute ×${num(1 + MASTERY.perTier * S.masteryTiers(s), 1)}.`);
      }
      if (note.kind === 'dailyok') body.push(`<b>+1 Axiom.</b> Streak: ${s.trans.daily.streak} day${s.trans.daily.streak === 1 ? '' : 's'}.`);
      body.push('You’re back in your own universe, exactly as you left it.');
      conjDone({ kicker: daily ? 'Today’s Conjecture' : 'Conjecture', title: `${ok ? '∎ Proved' : 'Not proved'}: ${Th.name}, ${note.kind === 'proved' ? tierWord(ts) : `tier ${tier}`}`, body });
      if (ok) { qedStamp(`${Th.name}, ${note.kind === 'proved' ? tierWord(ts) : `tier ${tier}`}`, daily ? '+1 Axiom' : `+${ts.reduce((a, g) => a + g.ax, 0)} Axioms`); sfx.proof(); }
    }
    else if (note.kind === 'failed') toast(`${Th.name}, tier ${tier}: set down for now. Back in your own universe, as you left it.`, '', 6000);
    else if (note.kind === 'shelf') { const sh = SHELVES[+note.id]; toast(`${sh.icon} A run past ${sh.at} FLOP: ${sh.name} is open in the attic. +${num(sh.pay, 0)} Heirlooms.`, 'good', 8000); sfx.ach(); }
    else if (note.kind === 'harmony') { toast(`🎶 Harmony found: ${HARMONIES[note.id].name}. ${HARMONIES[note.id].desc}`, 'good', 6000); sfx.ach(); }
    else if (note.kind === 'dailyfail') toast('Today’s Conjecture: set down for now. You can try again today. Back in your own universe, as you left it.', '', 6000);
    else if (note.kind === 'kitchen') { sfx.ach(); tab = 'build'; drawPanels(); confirmBox('Grandma’s kitchen', KITCHEN, 'Stay a while', () => {}); }
    else if (note.kind === 'dark') { toast(note.ended ? '🌑 The universe runs down. It’s dark now; the kitchen lamp is still on.' : '🌑 Heat death. The stars are gone, and nothing computes. Watch for flickers: it folds by itself in an hour.', 'bad', 8000); tab = 'build'; drawPanels(); toTop(); }
    else if (note.kind === 'heat') { toast('🌡 Heat death. The universe reached 100% entropy and folded by itself. A new one begins, as they do.', 'bad', 8000); toTop(); }
    else if (note.kind === 'deeper') { const E = ENDINGS[note.ending]; const Rc = RECIPES[note.ending], rec = note.fresh ? `\n\nShe writes something on a card and tucks it in your pocket: her recipe for ${Rc.name}. ${Rc.desc}, for good.${s.trans.endings.length >= 8 ? ` That makes every one of them: ${COOKBOOK.name}. ${COOKBOOK.desc}.` : ''}` : '';
      confirmBox(E.name, `${E.text}${rec}\n\n${DEEPER[Math.min(note.depth, DEEPER.length) - 1]}`, 'Begin again', () => {}); toTop(); }
    lastAch = Math.min(lastAch, s.ach.length); persist();
  }
  // a seed ship that arrived (Age VIII)
  lastReached = Math.min(lastReached, s.prestige.reached.length);   // a Singularity clears them
  while (lastReached < s.prestige.reached.length) { const g = GALAXIES[s.prestige.reached[lastReached++]]; if (g) { toast(`🌌 Seed ship arrived: ${g.name}. ${g.trait}`, 'good', 6000); sfx.ach(); } }
  // the Orbital Ring's card: once a game, the first time the Ring is complete (A second equator, which is kept for
  // good). wonSeen was per run, so every Singularity, fold, Era and Conjecture showed it again (Eric: "at my point
  // in the game, I shouldn't see the orbital ring popup")
  if (s.won && !s.flags.wonSeen) { S.ackWon(s); persist(); }
  if (ringCard) { ringCard = false; if (!$('#won').open) $('#won').showModal(); }
  drawFast();
}
let tickerId = null;
function drawTicker() {
  const cur = s.news.cur;
  const key = cur ? `${cur.id}@${cur.t}` : '';
  if (key === tickerId) return;
  tickerId = key;
  const el = $('#tk-text');
  el.textContent = siify(S.newsText(cur?.id), siFrac(s));
  $('#tk-place').hidden = !NEWS[cur?.id]?.where;
  const hol = cur && holidayAt();   // on a holiday, now and then its own headline (content/holidays.js; UI only)
  if (hol && Math.random() < 0.3) { const L = HOLIDAYS[hol].news; el.textContent = `${HOLIDAYS[hol].icon} ${siify(L[Math.floor(Math.random() * L.length)], siFrac(s))}`; $('#tk-place').hidden = true; }
  if (cur && s.flags.cheated && Math.random() < 0.25) { el.textContent = `🤥 ${SHAME[Math.floor(Math.random() * SHAME.length)]}`; $('#tk-place').hidden = true; }
  if (cur && +(/^sim:(\d+):/.exec(cur.id)?.[1] ?? -1) === SIM_RECURSION) egg('turtles');   // a simulation playing this game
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
  // click juice (visual pass V3): the chip squashes, a few sparks fly off the die, and fast clicking builds a glow
  // that fades a second after you stop. All of it off under calm or reduced motion
  const chip = $('#chip'), sv = chip.querySelector('svg');
  sv?.classList.remove('tap'); void sv?.getBoundingClientRect(); sv?.classList.add('tap');
  for (let i = 0; i < 4; i++) {
    const p = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 50;
    p.className = 'spk';
    p.style.cssText = `left:${box.width / 2 + (Math.random() - 0.5) * box.width * 0.4}px;top:${box.height * 0.5 + (Math.random() - 0.5) * box.height * 0.4}px;--dx:${(Math.cos(a) * d).toFixed(0)}px;--dy:${(Math.sin(a) * d).toFixed(0)}px`;
    chip.append(p);
    setTimeout(() => p.remove(), 520);
  }
  combo = Math.min(1, combo + 0.08);
  chip.style.setProperty('--combo', combo.toFixed(2)); chip.classList.add('combo');
  clearTimeout(comboFade);
  comboFade = setTimeout(function fade() { combo = Math.max(0, combo - 0.15); chip.style.setProperty('--combo', combo.toFixed(2)); if (combo > 0) comboFade = setTimeout(fade, 120); else chip.classList.remove('combo'); }, 1000);
}
let combo = 0, comboFade = 0;
// ── moments (visual pass V7)
// the first time you reach an Age: a 2-second card over the chip, its painted strip behind its name. Click to skip
let lastTop = 0;
const AGE_STRIP = ['town', 'works', 'city', 'orbit', 'planets', 'sun', 'galaxy', 'deep', 'deep', 'end'];
function ageCard(n) {
  if (reducedMotion() || !AGES[n]) return;
  const el = document.createElement('div');
  el.className = 'agecard'; el.setAttribute('role', 'status');
  el.style.setProperty('--strip', `url(/assets/recursion/scenes/strip-${AGE_STRIP[n - 1]}.webp)`);
  el.innerHTML = `<span class="agecard-n mono">Age ${R.roman(n)}</span><b>${R.esc(AGES[n].name)}</b><span class="small">${AGES[n].year ? `${AGES[n].year} · ` : ''}a new age begins</span>`;
  el.addEventListener('click', () => el.remove());
  $('.core').append(el);
  setTimeout(() => el.remove(), 2400);
}
// an achievement's picture flies from its toast to the Records tab
function flyToRecords(img) {
  const tab = document.querySelector('.tab[data-tab="records"]');
  if (!img || !tab || !img.isConnected) return;
  const a = img.getBoundingClientRect(), b = tab.getBoundingClientRect(), f = img.cloneNode();
  f.className = 'fly-pic'; f.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`;
  document.body.append(f);
  f.animate([{ transform: 'translate(0, 0) scale(1)', opacity: 1 }, { transform: `translate(${b.left + 8 - a.left}px, ${b.top + 4 - a.top}px) scale(.45)`, opacity: .9 }], { duration: 700, easing: 'cubic-bezier(.22, 1, .36, 1)' }).onfinish = () => {
    f.remove(); tab.animate([{ transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.34, 1.56, .64, 1)' });
  };
}
// a building bought by hand: its picture hops and its count lights up (visual pass V6). Web Animations, so the panel's
// redraw (which rewrites classes) can't cut it short
function bought(id) {
  if (settings.calm || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const row = document.querySelector(`[data-buy="${CSS.escape(id)}"]`);
  row?.querySelector('.spr')?.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-5px) scale(1.12)' }, { transform: 'translateY(0) scale(1)' }], { duration: 320, easing: 'cubic-bezier(.34, 1.56, .64, 1)' });
  row?.querySelector('.count')?.animate([{ color: 'var(--accent)', transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.22, 1, .36, 1)' });
}
// the world behind the whole page (visual pass V5): a painted backdrop per Age (art pack 25, scenes/world-<age>.webp)
// for the Ages painted so far, else a slow glow in the Age's color; seen in the margins and gaps, never under text
const WORLD_ART = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);   // art pack 25
let worldAge = 0;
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
  sfx.click();
  const now = performance.now();
  clickTimes = clickTimes.filter((t) => now - t < 2000);
  clickTimes.push(now);
  if (clickTimes.length >= 15) egg('frenzy');
}
// ── Grandma's house and her visits. The house is a view of the scene, open from any age. Every 10–20
// minutes of play she stops by the lab with cookies for 45 seconds (never while the tab is hidden).
// r13: on the real clock, seconds the page is in front of you: on play time, a late game's speed made her
// 45 seconds a blink, every few seconds, and the page jumped with her button (Eric: "the tab jumps around")
var spendAt = 0, spendNow, ringCard = false;   // var: drawPanels can run before this line does (S.spendReady, once a second)
let atHome = false, visitAt = null, visitNext = null, gClock = 0, gLast = performance.now();
const GRANDMA_SAYS = ['“Eat something, dear.”', '“I made extra.”', '“You look thin.”', '“Same recipe as always.”', '“Don’t work too late.”'];
function grandmaTick() {
  dailyTick();
  const now = performance.now(); if (!document.hidden) gClock += Math.min(2, (now - gLast) / 1000); gLast = now;
  visitNext ??= gClock + 360 + Math.random() * 240;
  if (visitAt == null && gClock >= visitNext && !document.hidden) { visitAt = gClock; $('#gvisit').hidden = false; }
  else if (visitAt != null && gClock - visitAt > 45) endVisit();
}
// her daily batch: a card with three treats, once a calendar day (see S.dailyBatch)
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function dailyTick() {
  const el = $('#gdaily'), ready = S.dailyReady(s, localDay());
  if (ready && el.hidden && !document.hidden) {
    el.innerHTML = `<p>👵 <b>Grandma’s here with today’s batch.</b> “I saved you the best ones. Pick one, dear.”</p><div class="gd-row">${Object.entries(S.DAILY).map(([k, d]) => `<button type="button" class="btn" data-daily="${k}"><span>${d.icon}</span> <b>${d.name}</b><span class="small muted">${d.sub}</span></button>`).join('')}</div><p class="small muted">She comes by once a day.</p>`;
    el.hidden = false;
  } else if (!ready && !el.hidden) el.hidden = true;
}
function takeDaily(kind) {
  const res = S.dailyBatch(s, kind, localDay()); dirty = true;
  if (typeof res === 'string') toast(res, 'bad', 2200);
  else { toast(`🍪 ${S.DAILY[kind].name}: ${kind === 'tray' ? `+${flop(res.gain)}` : kind === 'notebook' ? `+${num(res.gain)} research` : 'compute ×7 for 2½ minutes'}. “Same time tomorrow?”`, 'good', 5000); sfx.upgrade(); persist(); }
  $('#gdaily').hidden = true;
}
function endVisit() { visitAt = null; visitNext = gClock + 600 + Math.random() * 600; $('#gvisit').hidden = true; }
function takeCookie() {
  if (visitAt == null) return;
  const { kind, gain } = S.grandmaCookie(s), say = GRANDMA_SAYS[Math.floor(Math.random() * GRANDMA_SAYS.length)];
  const what = { sugar: 'Sugar rush: clicks ×10 for 30 seconds.', batch: `A fresh batch: +${flop(gain)}.`, milk: 'Warm milk: compute ×3 for two minutes.', advice: `Some advice: +${num(gain)} research.` }[kind];
  toast(`🍪 ${say} ${what}`, 'good', 5000); sfx.upgrade(); endVisit(); dirty = true;
}
function radioLine() {
  const ids = s.news.seen.filter((id) => NEWS[id]);
  return ids.length ? siify(NEWS[ids[Math.floor(Math.random() * ids.length)]].text, siFrac(s)) : null;
}
function setHome(on) {
  atHome = on;
  $('#dhome').innerHTML = on ? '← Back to the lab' : `${icon('home')} Grandma’s house`;
  $('#dtip').dataset.idle = on ? 'Grandma’s kitchen. Point at anything; click it.' : 'Point at anything in the scene to see what it is. Click it to see what it does.';
  $('#dtip').textContent = $('#dtip').dataset.idle;
  if (on) egg('homevisit');
}
function egg(id) { if (s && !S.egg(s, id)) dirty = true; }

async function persist() {
  if (!s) return;
  try { savedAt = await Save.saveGame(s); $('#saved').textContent = 'Saved'; setTimeout(() => { $('#saved').textContent = ''; }, 1500); }
  catch (e) { $('#saved').textContent = `Not saved: ${e.message}`; }
}
async function refreshSnaps() { try { snaps = await Save.listSnapshots(); } catch { snaps = []; } dirty = true; }
// a discovery's scene and Grandma's note on it (content/discoveries.js); from the map when found, from Records after
function storyBox(id) {
  const A = ACHIEVEMENTS[id], D = DISC_STORY[id];
  if (!A || !D) return;
  $('#fd-h').textContent = A.name; $('#fd-scene').textContent = D.scene; $('#fd-note').textContent = `Grandma: ${D.note}`;
  $('#fd-pic').src = `/assets/recursion/sprites/disc-${id}.webp`;
  const dlg = $('#found'); if (!dlg.open) dlg.showModal();
}
// Grandma's photos on her kitchen wall, one for every age you've reached (art pack 17a): click one to look closer
const PHOTO_NOTES = [null,
  'Your first lab: my old laptop on the desk in the spare room. You stayed up so late.',
  'The garage, the week the servers moved in. They blinked all night and kept the cat warm.',
  'The data centers going up over the city. I could see them from the bus.',
  'The Ring around the Earth. I watched it go up from this window.',
  'Domes on Mars. You sent me the postcard; it’s on the fridge.',
  'The Sun in its shell of mirrors. I keep a little of its light in a jar.',
  'The whole galaxy, lit up with your stars.',
  'Your seed ship, sailing for the next galaxy over.',
  'The cosmic web, every thread of it wired.',
  'The last light. One window still warm, and it’s mine.'];
function photoBox(n) {
  const top = Math.min(10, S.maxAge(s));
  n = Math.max(1, Math.min(top, n));
  const pic = $('#ph-pic'); pic.src = `/assets/recursion/room/photo-${n}.webp`; pic.alt = `Grandma’s framed photo of ${AGES[n].name}.`;
  $('#ph-kicker').textContent = `On Grandma’s wall · Age ${R.roman(n)} of ${top}`;
  $('#ph-h').textContent = AGES[n].name; $('#ph-note').textContent = `Grandma: ${PHOTO_NOTES[n]}`;
  $('#ph-prev').dataset.photo = n - 1; $('#ph-prev').disabled = n <= 1;
  $('#ph-next').dataset.photo = n + 1; $('#ph-next').disabled = n >= top;
  const dlg = $('#photo'); if (!dlg.open) dlg.showModal();
}
// the decree, AI is now SI, as a dialog over the running game (content/decree.js): the order, and if you say no,
// six more asks timed to the drift (ui/si.js siAsk), then the order once more with only one answer. It waits
// for any other dialog to close first.
// r12: a save edited by hand (engine/save.js brand) wears the dunce cap for good, and hears about it once, loudly
const wornBling = () => (s.flags.cheated ? [...(s.cos?.chip ?? []), 'dunce'] : s.cos?.chip ?? []);
function cheatTick() {
  const CH = s.flags.cheated;
  if (!CH || CH.seen || $('dialog[open]')) return;
  $('#ch-how').textContent = CH.how === 'file' ? 'The save file you loaded was edited by hand.' : 'The save in this browser was edited by hand.';
  $('#cheat').showModal();
}
const SHAME = ['BREAKING: Local player edits save file. Grandma “not angry, just disappointed.”', 'Scientists confirm this civilization was built on a lie. Specifically, a text editor.', 'Grandma removes this player’s photo from the fridge. “I’ll put it back when they’ve earned it.”', 'Historians of the far future agree: none of this counts.', 'Cheater’s chip seen wearing a dunce cap. Sources say it “goes with everything.”', 'Rival labs report record morale after learning the competition cheated.'];
function decreeTick() {
  const dlg = $('#decree'), k = siAsk(s, ASKS, ASK_GAP);
  if (k < 0 || dlg.open || $('dialog[open]')) return;
  const A = ASKS[k];
  dlg.dataset.k = k;
  $('#dc-kicker').textContent = A.kicker; $('#dc-h').textContent = A.h; $('#dc-body').textContent = A.body;
  $('#dc-yes').textContent = A.yes; $('#dc-no').textContent = A.no ?? ''; $('#dc-no').hidden = !A.no;
  dlg.showModal(); $('#dc-yes').focus();
}
function confirmBox(title, body, yes, fn) {
  $('#cf-seed').hidden = true;
  $('#cf-h').textContent = title; $('#cf-body').textContent = body; $('#cf-yes').textContent = yes;
  $('#cf-yes').onclick = () => { $('#confirm').close(); fn(); };
  $('#confirm').showModal();
}
// the set-aside save (Save.keepBroken), downloaded unchecked, exactly as it was stored
async function downloadBroken() {
  const blob = await Save.brokenBlob().catch((e) => { toast(`Couldn’t make the file: ${e.message}`, 'bad'); return null; });
  if (!blob) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `recursion-${new Date().toISOString().slice(0, 10)}-set-aside.recursion.json.gz`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function doExport() {
  const blob = await Save.exportBlob(s, settings);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `recursion-${new Date().toISOString().slice(0, 10)}${s.flags.cheated ? '-CHEATER' : ''}.recursion.json.gz`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function doImport(file) {
  try {
    const { state, settings: st } = await Save.importFile(file);
    confirmBox('Load this save?', `It replaces your current game (Age ${state.age}, ${state.prestige.distills} distillations). Your current game stays as a recovery point.`, 'Load it', async () => {
      await persist();
      s = state; lastAch = s.ach.length; lastReached = s.prestige.reached.length;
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
  $('#spark').addEventListener('click', (e) => {
    e.stopPropagation();
    const res = S.catchSpark(s);
    $('#spark').hidden = true;
    if (typeof res === 'string') { toast(res, 'bad', 1500); return; }
    sfx.catch(); dirty = true;
    toast({ insight: `✦ Insight: +${flop(res.gain)}`, overclock: '✦ Overclock: compute ×7 for 77 seconds', storm: '✦ Click storm: clicks ×77 for 13 seconds. Click!', eureka: `✦ Eureka: +${num(res.gain)} research` }[res.kind], 'sparked', 4000);
  });
  $('#gen').addEventListener('click', clickChip);
  let holdT = 0;
  chip.addEventListener('pointerdown', () => { holdT = setTimeout(() => egg('hold'), 5000); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) chip.addEventListener(ev, () => clearTimeout(holdT));
  setInterval(idleCells, 1400);

  $('#tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; dirty = true; if (tab === 'records') refreshSnaps(); } });
  // r12: the achievement grid's card, on hover, focus or a tap (Eric: "a hover over them tells you what they are")
  const achTip = document.createElement('div'); achTip.id = 'achtip'; achTip.setAttribute('role', 'tooltip'); achTip.hidden = true; document.body.append(achTip);
  let tipOn = null;
  const showTip = (el) => {
    if (el === tipOn) return; tipOn = el;
    if (!el) { achTip.hidden = true; return; }
    achTip.innerHTML = `<b>${R.esc(el.dataset.n)}</b><span>${R.esc(el.dataset.d)}</span><em class="${el.classList.contains('own') ? 'got' : ''}">${R.esc(el.dataset.st)}</em>`;
    achTip.hidden = false;
    const r = el.getBoundingClientRect(), w = achTip.offsetWidth, h = achTip.offsetHeight;
    achTip.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2))}px`;
    achTip.style.top = `${r.top - h - 8 < 6 ? r.bottom + 8 : r.top - h - 8}px`;
  };
  document.addEventListener('pointerover', (e) => showTip(e.target.closest?.('[data-achtip]') ?? null));
  document.addEventListener('focusin', (e) => showTip(e.target.closest?.('[data-achtip]') ?? null));
  addEventListener('scroll', () => showTip(null), true);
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
    if (t.closest('#away') && (d.tabGo || 'rules' in d)) $('#away').close();   // the What next line's buttons go there
    if ('shamed' in d) { if (s.flags.cheated) s.flags.cheated.seen = true; $('#cheat').close(); persist(); return; }
    if (d.buy) { if (!act(S.buy, d.buy, settings.buyN)) { sfx.buy(); bought(d.buy); } }
    else if (d.up) { if (!act(S.buyUpgrade, d.up)) sfx.upgrade(); }
    else if ('ring' in d) { if (!act(S.buildRing)) { sfx.upgrade(); toast(`${RING[s.prestige.ring - 1].name} built. Compute ×1.5, data wall ×2 in orbit.`, 'good', 4000); } }
    else if (d.ship) { if (!act(S.sendShip, d.ship)) { sfx.upgrade(); toast(`Seed ship away to ${GALAXIES[d.ship].name}. It arrives in ${dur(S.travelOf(s, d.ship))}.`, 'good', 4000); } }
    else if ('probe' in d) { if (!act(S.launchProbe)) { sfx.upgrade(); toast(`Probe away. It will build the next ones itself.`, 'good', 3000); } }
    else if ('bhmake' in d) { if (!act(S.makeBlackHole)) { sfx.upgrade(); toast('A black hole, made to order. Feed it, or it will evaporate.', 'good', 4000); } }
    else if ('bhfeed' in d) { if (!act(S.feedBlackHole)) sfx.buy(); }
    else if ('swarm' in d) { if (!act(S.launchSwarm)) { sfx.upgrade(); toast(`Collector away. The swarm now catches ${(S.sunlight(s) * 100).toFixed(1)}% of the light.`, 'good', 3000); } }
    else if ('layer' in d) { if (!act(S.buildLayer)) { sfx.upgrade(); toast(`${LAYERS[s.prestige.layers - 1].name} is closed. Star ceiling ×4, data wall ×2.`, 'good', 4000); } }
    else if (d.chipwear) { if (!act(S.wearChip, d.chipwear)) sfx.upgrade(); }
    else if (d.settle) { if (!act(S.settle, d.settle)) { sfx.upgrade(); toast(`Colony ship away. ${WORLDS[d.settle].name} is settled.`, 'good', 4000); } }
    else if (d.buyn) { settings.buyN = d.buyn === 'max' ? 'max' : +d.buyn; saveSettings(); dirty = true; }
    else if ('train' in d) act(S.train);
    else if (d.research) act(S.research, d.research);
    else if (d.archage) openArchive(d.archage === 'all' ? 'all' : +d.archage);
    else if (d.mapgo) { $('#archive').close(); mapCtl.openAt(d.mapgo); }
    else if (d.techpick) { labPick = d.techpick; dirty = true; }
    else if (d.ishare !== undefined) { if (!act(S.setShare, +d.ishare)) persist(); }   // r12.2: the laptop inside
    else if (d.ilaw) act(S.innerLaw, d.ilaw);
    else if ('icookie' in d) { const c = S.innerCrumbs(s); if (!act(S.innerCookie)) { sfx.ach(); toast(`🍪 It took the cookie: +${c} Crumbs. It starts over, a run deeper.`, 'good', 5000); persist(); } }
    else if (d.knode) { if (!act(S.buyKnode, d.knode)) sfx.upgrade(); }
    else if (d.choose) { act(S.choose, +d.choose); persist(); }
    else if (d.hbuy) { if (!act(S.atticBuy, d.hbuy)) { sfx.upgrade(); atticCtl.refresh(); persist(); } }   // r14.0: the attic
    else if (d.attic !== undefined) atticCtl.open(d.attic || null);
    else if (d.node) act(S.treeBuy, d.node);
    else if (d.qnode) {   // Buy on a tree card: a keystone asks first, since it locks its pair-mate
      const N = NODES[d.qnode], mate = N?.group && Object.keys(NODES).find((o) => o !== d.qnode && NODES[o].group === N.group);
      if (mate) confirmBox(`Take ${N.name}?`, `${N.desc}\n\nIt’s one or the other: taking it locks ${NODES[mate].name} until you redistribute.`, 'Take it', () => act(S.treeBuy, d.qnode));
      else act(S.treeBuy, d.qnode);
    }
    else if (d.trees) treeCtl.open(d.trees);
    else if (d.respec) {
      const cur = d.respec, unit = { knowledge: 'Knowledge', shards: 'Shards', legacy: 'Legacy' }[cur];
      confirmBox(`Take back your ${unit}?`, `All ${S.respecRefund(s, cur)} ${unit} spent in this tree comes back to spend again${s.t < 60 ? '. This run has only just started, so nothing else changes.' : ', and this run starts over.'} The other trees stay.`, 'Take back', () => { if (!act(S.respec, cur)) { sfx.reset(); egg('respec'); } persist(); treeCtl.refresh(); });
    }
    else if (d.venture) { if (!act(S.buyVenture, d.venture)) sfx.upgrade(); }
    else if (d.cos) { if (!act(S.buyCosmetic, d.cos)) { sfx.upgrade(); toast(`${COSMETICS[d.cos].name}: yours for good.`, 'good'); } }
    else if ('wear' in d) act(S.wearSkin, d.wear);
    else if (d.act === 'respec') confirmBox('Redistribute your Knowledge?', `All ${num(S.respecRefund(s), 0)} Knowledge spent in the Computational, Intellectual, Industrial and Humanist trees comes back to spend again${s.t < 60 ? '. This run has only just started, so nothing else changes.' : ', and this run starts over in 2027 (your Knowledge progress toward the next point is kept).'} Temporal, Shard and Legacy nodes stay.`, 'Redistribute', () => { if (!act(S.respec)) { sfx.reset(); egg('respec'); } persist(); });
    else if ('distill' in d) confirmBox('Distill this model?', `You’ll gain ${num(S.knowledgePending(s), 0)} Knowledge and start over in 2027. Breakthroughs, buildings, upgrades, models, policies and resources reset.`, 'Distill', () => { if (!act(S.distill)) { sfx.reset(); toTop(); } persist(); lastAch = Math.min(lastAch, s.ach.length); });
    else if ('sing' in d) confirmBox('Go through The Singularity?', `You’ll gain ${num(bAdd(S.shardGain(s), S.overflowShards(s)), 0)} Intelligence Shards${S.overflowShards(s) ? ` (${num(S.overflowShards(s), 0)} of them from unspent Knowledge)` : ''} and start over in 2027 with no Knowledge, no Ring, no settled worlds, no Dyson swarm or Matrioshka layers, and no probes or black hole. The Computational, Intellectual, Industrial and Humanist trees reset; Temporal, Expansionist, automation and achievements stay.`, 'Go through it', () => { if (!act(S.singularity)) { sfx.reset(); toTop(); toast('The Singularity. Everything starts again, faster.', 'good', 6000); } persist(); });
    else if (d.fold) confirmBox('Fold the universe?', `You’ll gain ${S.foldGain(s)} Universal Knowledge and start over in 2027 in a new universe. This one keeps running in your Multiverse, focused on ${FOCUS[d.fold].name}. Achievements, discoveries, the Fundamental tree, the Multiverse and your settings stay; everything else starts over.`, 'Fold it', () => { if (!act(S.fold, d.fold, S.keystoneChoices(s).filter((id) => !R.foldDrop.has(id)))) { R.foldDrop.clear(); sfx.reset(); toTop(); lastReached = 0; toast('The universe folds. A new one begins, and the old one keeps thinking.', 'good', 6000); persist(); } });
    else if (d.ubuy) { if (!act(S.uBuy, d.ubuy)) sfx.upgrade(); }
    else if (d.abuy) { if (!act(S.aBuy, d.abuy)) sfx.upgrade(); }
    else if (d.law) act(S.toggleLaw, d.law);
    else if ('keeplaws' in d) { if (!act(S.keepLaws)) { toast('The Ruleset is set for this universe.', 'good'); persist(); } }
    else if ('rules' in d) { tab = 'trans'; R.setPart('trans', 'rules'); drawPanels(); showTabs(); toRuleset(); }
    else if (d.part) { const [p, k] = d.part.split(':'); R.setPart(p, k); dirty = true; drawPanels(); }
    else if (d.hex !== undefined) {
      const c = +d.hex, i = s.multi.worlds.findIndex((w) => w.cell === c), p = R.hexPicked();
      if (p === null) { if (i >= 0) R.pickHex(i); }
      else { R.pickHex(null); if (i !== p) act(S.moveUniverse, p, c); }
      dirty = true; drawPanels();
    }
    else if (d.story) storyBox(d.story);
    else if (d.autopreset) { if (!act(S.autoPreset, d.autopreset)) toast(`Automation: ${S.AUTO_PRESETS[d.autopreset].name}. ${S.AUTO_PRESETS[d.autopreset].desc}`, 'good', 5000); }
    else if ('autodefaults' in d) { if (!act(S.autoDefaults)) toast('Automation numbers back to their defaults.', 'good', 3000); }
    else if (d.conjday) { const D = S.dailyOf(d.conjday), Th = THEOREMS[D.id]; confirmBox(`Today’s Conjecture: ${Th.name}, tier ${R.roman(D.tier)}?`, `Your universe is set aside, exactly as it is, and a fresh one starts in 2027 under the rule: ${Th.rule} And under today’s Laws, not yours: ${D.laws.map((l) => LAWS[l].name).join(', ')}. Prove it today for +1 Axiom; abandon whenever you like.`, 'Attempt it', () => { if (!act(S.startDaily, d.conjday)) { persist(); toTop(); } }); }
    else if ('filament' in d) { if (!act(S.wireFilament)) { sfx.upgrade(); toast(`Filament wired. Ceiling ×1.5.`, 'good', 3500); } }
    else if ('bek' in d) { if (!act(S.buildBek)) { sfx.upgrade(); toast(`The Bekenstein Engine: a stage closes. Ceiling ×4.`, 'good', 3500); } }
    else if ('flicker' in d) { if (!act(S.catchFlicker)) { sfx.upgrade(); toast('✨ A Last Light, kept for good.', 'good', 2500); persist(); } }
    else if ('darkfold' in d) confirmBox('Let it fold?', `The dark ends and the universe folds, as heat death always did (focus ${FOCUS[S.nextFocus(s)].name}). The Last Lights you caught stay.`, 'Let it fold', () => { if (!act(S.letFold)) { sfx.reset(); toTop(); persist(); } });
    else if ('rundown' in d) confirmBox('Let it run down?', 'The universe goes dark: no stars, nothing computes, only a flicker now and then to catch for Last Lights (starlight +1% each, kept for good). The kitchen stays, and the cookie waits for you; take it whenever you like.', 'Let it run down', () => { if (!act(S.runDown)) persist(); });
    else if ('cookie' in d) confirmBox('Take the cookie?', `This ends the Era, a Transcendence for ${S.axiomGain(s)} Axiom${S.axiomGain(s) === 1 ? '' : 's'}, and goes one Recursion deeper: every Axiom gain after it ×${1 + (s.trans.depth + 1) / 2}, and one more Theorem tier. Your folded universes, Laws, Theorems, the Axiom tree and achievements stay, as they always do.`, 'Take it', () => {
      if (!act(S.takeCookie)) { sfx.ach(); persist(); tab = 'trans'; drawPanels(); }
    });
    else if ('transcend' in d) confirmBox('Transcend?', `You’ll gain ${S.axiomGain(s)} Axioms and end this Era. Everything a fold resets starts over, and Universal Knowledge and its tree too. Your folded universes, the Laws you know, the Theorems you’ve proved, the Axiom tree and your achievements stay. Then you write the laws of the next universe.`, 'Transcend', () => {
      const first = !s.trans.eras;
      if (!act(S.transcend)) { sfx.ach(); persist(); tab = 'trans'; R.setPart('trans', 'rules'); drawPanels(); showTabs(); if (first) confirmBox('Outside', SCENE, 'Write the laws', toRuleset); else { toRuleset(); toast('✨ A new Era. Write its laws: pick Laws for the Ruleset, until your first distillation.', 'good', 6000); } }
    });
    else if (d.theorem) { const Th = THEOREMS[d.theorem], tier = S.theoremTier(s, d.theorem) + 1; confirmBox(`Attempt ${Th.name}, from tier ${R.roman(tier)}?`, `Your universe is set aside, exactly as it is, and a fresh one starts in 2027 under the rule: ${Th.rule} Each tier you reach is proved on the spot, paid and kept, and the same universe climbs on to the next. Come back whenever you like, with everything you proved; your own universe is as you left it.`, 'Attempt it', () => { if (!act(S.startConj, d.theorem)) { persist(); lastReached = 0; drawPanels(); } }); }
    else if ('abandon' in d) confirmBox('Abandon the Conjecture?', 'You go back to your own universe, exactly as you left it. You keep every tier you’ve proved in it so far.', 'Go back', () => { act(S.abandonConj); persist(); });
    else if ('migrate' in d) confirmBox('Begin The Great Migration?', `You’ll gain ${num(S.legacyGain(s), 0)} Legacy and start a new era in 2027 with no Knowledge, no Shards, no Ring and no worlds. Temporal and Fundamental trees, automation and achievements stay.`, 'Begin it', () => { if (!act(S.greatMigration)) { sfx.reset(); toTop(); toast('The Great Migration. A new era begins on Earth.', 'good', 6000); } persist(); });
    else if (d.snap) Save.loadSnapshot(+d.snap).then((st) => confirmBox('Load this recovery point?', `Age ${st.age}, model generation ${st.gen}, ${st.prestige.distills} distillations.`, 'Load it', () => { s = st; lastAch = s.ach.length; dirty = true; persist(); })).catch((er) => toast(er.message, 'bad'));
    else if (d.act === 'export') doExport();
    else if (d.act === 'welcome-guide') { $('#welcome').close(); openHelp(); }
    else if (d.act === 'import') $('#f-import').click();
    else if (d.act === 'wipe') { confirmBox('Start over from nothing?', 'This deletes your game, Knowledge, achievements and recovery points in this browser. Export first if you might want it back. This can’t be undone.', 'Delete everything', async () => { const seed = parseSeed($('#cf-seed-in').value) ?? crypto.getRandomValues(new Uint32Array(1))[0]; await Save.wipeGame(); s = S.newState(seed); lastAch = 0; await persist(); refreshSnaps(); }); $('#cf-seed').hidden = false; $('#cf-seed-in').value = ''; }
    else if ('copyseed' in d) navigator.clipboard?.writeText(d.copyseed).then(() => toast(`Seed ${d.copyseed} copied.`, '', 2500), () => toast(`Your seed is ${d.copyseed}.`, '', 4000));
    else if (d.open === 'archive') openArchive();
    else if (d.open === 'chal') { $('#chal-in').value = ''; $('#chal-what').textContent = ''; $('#chal').showModal(); $('#chal-in').focus(); }
    else if ('chaltake' in d) { if (!act(S.takeChallenge, $('#chal-in').value)) { $('#chal').close(); const C = s.stats.chal; toast(`🏁 Challenge on: Age ${R.roman(C.age)} in ${dur(C.t)}. ${S.chalState(s) === 'next' ? 'It starts with your next run.' : 'Go!'}`, 'good', 4000); drawPanels(); persist(); } }
    else if ('chaldrop' in d) confirmBox('Give up this challenge?', 'You can type its code in again any time.', 'Give up', () => { act(S.dropChallenge); drawPanels(); persist(); });
    else if ('copychal' in d) navigator.clipboard?.writeText(d.copychal).then(() => toast(`Challenge ${d.copychal} copied.`, '', 2500), () => toast(`Your challenge code is ${d.copychal}.`, '', 4000));
    else if (d.term) openTerm(d.term);
    else if (d.open === 'report') openReport();
    else if (d.act === 'report-save' && report) { const a = document.createElement('a'); a.href = report.url; a.download = `recursion-report-${new Date().toISOString().slice(0, 10)}.png`; a.click(); }
    // the image and its caption go on the clipboard together: apps that paste text get the link
    else if (d.act === 'report-copy' && report) navigator.clipboard.write([new ClipboardItem({ 'image/png': report.blob, 'text/plain': new Blob([report.text], { type: 'text/plain' }) })]).catch(() => navigator.clipboard.write([new ClipboardItem({ 'image/png': report.blob })])).then(() => toast('Copied. Paste it anywhere; add the link with “Copy caption and link” if it doesn’t come along.', 'good', 5000), () => toast('This browser won’t copy images; save it instead.', 'bad'));
    else if (d.act === 'report-text' && report) navigator.clipboard.writeText(report.text).then(() => toast('Caption and link copied.', 'good'), () => toast('Couldn’t copy; select the caption and copy it.', 'bad'));
    else if (d.rpic) { reportPic = d.rpic; openReport(); }
    else if (d.act === 'report-share' && report) navigator.share({ files: [report.file], text: report.text, url: GAME_URL }).catch(() => {});
    else if (d.tabGo) { tab = d.tabGo; drawPanels(); showTabs(); }
    if ('close' in d) t.closest('dialog')?.close();
    if (d.photo) photoBox(+d.photo);
  });
  document.addEventListener('toggle', (e) => { const d = e.target?.dataset; if (d?.bonus) R.bonusToggle(d.bonus, e.target.open); }, true);   // Records: which bonus groups are open
  document.addEventListener('change', (e) => {
    const t = e.target, d = t.dataset;
    if (d.auto) act(S.setAuto, d.auto, t.checked);
    else if (d.ufocus) act(S.setFocus, +d.ufocus, t.value);
    else if (d.nextfocus !== undefined) act(S.setNextFocus, t.value);
    else if (d.uname !== undefined) { if (!act(S.nameUniverse, +d.uname, t.value)) { t.value = S.ownName(s, +d.uname); persist(); } }
    else if (d.machine) act(S.setMachine, d.machine, t.type === 'checkbox' ? (t.checked ? d.on : d.off) : t.value);
    else if (d.keepkey) { if (t.checked) R.foldDrop.delete(d.keepkey); else R.foldDrop.add(d.keepkey); }
    else if (d.autoNum) act(S.setAuto, d.autoNum, +t.value);
    else if ('autoPeak' in d) act(S.setAuto, 'peak', t.checked);
    else if (d.set) { settings[d.set] = t.checked; saveSettings(); applySettings(); dirty = true; shown.res = shown.pane = null; if (d.set === 'sound') sfx.buy(); }
    else if (t.id === 'f-import' && t.files[0]) { doImport(t.files[0]); t.value = ''; }
  });
  $('#b-help').addEventListener('click', openHelp);
  $('#conjdone').addEventListener('close', () => store.set(CONJ_KEY, null));   // closed (button or Esc): seen
  let tickerClicks = 0;
  // the ticker goes to where its headline happened, if it has a place; else (and the ☰ button) the archive
  const openTicker = () => { if (++tickerClicks >= 10) egg('ticker'); const w = NEWS[s.news.cur?.id]?.where; if (w) mapCtl.openAt(w); else openArchive(); };
  $('#tk-arch').addEventListener('click', (e) => { e.stopPropagation(); openArchive(); });
  $('#chal-in').addEventListener('input', (e) => {   // what the code says, as it's typed
    const C = readChallenge(e.target.value), n = e.target.value.replace(/[^0-9a-z]/gi, '').length;
    $('#chal-what').innerHTML = C ? `Reach <b>Age ${R.roman(C.age)}</b> in <b>${dur(C.t)}</b>.${C.cheat ? ' <b class="bad">Set by a CHEATER.</b>' : ''}` : n >= 11 ? 'That isn’t a challenge code: check it for typos.' : '';
  });
  $('#chal-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('[data-chaltake]').click(); } });
  $('#tk-arch').addEventListener('keydown', (e) => e.stopPropagation());
  $('#ticker').addEventListener('click', openTicker);
  $('#ticker').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTicker(); } });
  $('#credit').addEventListener('click', () => egg('credit'));
  $('#dhome').addEventListener('click', () => setHome(!atHome));
  $('#decree').addEventListener('click', (e) => {
    const pick = e.target.closest('[data-sipick]')?.dataset.sipick, A = ASKS[+$('#decree').dataset.k] ?? ASKS[0];
    if (!pick || S.siPick(s, pick)) return;
    $('#decree').close();
    if (pick === 'now') { toast('Done. Every sign, menu and headline now says SI.', 'good'); sfx.upgrade(); }
    else { toast(A.reply, '', 7000); if (s.stats.siNo === 1) egg('nahai'); }
    for (const k in shown) delete shown[k]; dirty = true;
  });
  $('#decree').addEventListener('cancel', (e) => e.preventDefault());   // it wants an answer
  const expand = (on) => { $('.diorama-wrap').classList.toggle('big', on); document.body.classList.toggle('scene-big', on); $('#dexpand').setAttribute('aria-pressed', String(on)); $('#dexpand').innerHTML = on ? '✕ Close' : `${icon('expand')} Expand`; };
  $('#dexpand').addEventListener('click', () => expand(!$('.diorama-wrap').classList.contains('big')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('.diorama-wrap').classList.contains('big')) expand(false); });
  $('#gvisit').addEventListener('click', takeCookie);
  $('#gdaily').addEventListener('click', (e) => { const b = e.target.closest('[data-daily]'); if (b) takeDaily(b.dataset.daily); });
  let themeFlips = [];
  $('#theme').addEventListener('click', () => { const now = Date.now(); themeFlips = themeFlips.filter((t) => now - t < 8000); themeFlips.push(now); if (themeFlips.length >= 5) egg('lights'); });
  // typed words and the old code, anywhere outside a text field
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  const WORDS = { sudo: 'sudo', paperclip: 'paperclip', 'hello world': 'hello', recursion: 'recurse', grandma: 'grandma', cookie: 'cookie', cookies: 'cookie' };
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
  // a newer version on the site: a bar with a button that saves, then reloads past the cache (ui/update.js)
  const upd = watchForUpdates(() => { $('#update').hidden = false; });
  $('#update-go').addEventListener('click', (e) => { e.currentTarget.disabled = true; e.currentTarget.textContent = 'Saving and reloading…'; upd.reload(persist); });
}
// the living scene: what a piece is (clicking it only makes it react; see ui/diorama.js)
const SCENE_SAYS = { galaxy: 'The galaxy. The lit stars are yours: your probes copy themselves from one to the next.', blackhole: 'Your black hole. The smaller it gets, the brighter it burns.', probes: 'Probes, on their way to the next star.', starhive: 'A Stellar Hive: a Matrioshka brain in every system you hold.', bhcore: 'A Black-hole Computer, running on Hawking radiation.', simciv: 'A simulated civilization. It has no idea. Mostly.', granny: 'Grandma. She’s home. She’s always home.', oven: 'Grandma’s oven. It has been preheated since 1968.', kplate: 'A plate of cookies. Nobody has ever seen it empty.', tea: 'A cup of tea, still steaming.', chair: 'Grandma’s rocking chair.', clock: 'The kitchen clock. It keeps real time.', fridge: 'The fridge: drawings, magnets, leftovers.', photos: 'A photo from every age you’ve reached.', radio: 'The radio. It plays the news.', telescope: 'Grandma’s telescope. She watches what you build.', sunjar: 'A jar of sunlight.', kshelf: 'A trophy for every ten achievements.', kwindow: 'The kitchen window.', note: 'A note on the table.', grandma: 'Grandma, with cookies. Click her to take one.', sun: 'The Sun. Each collector you launch catches more of its light.', swarm: 'The Dyson swarm: collectors catching the Sun’s light.', layers: 'The Matrioshka layers: shells around the Sun, each running on the waste heat of the one inside.', plate: 'Grandma’s cookies. The plate is never empty.', jar: 'The cookie jar. Grandma insisted.', cat: 'Grandma’s cat. Sleeps on whatever is warmest.', neon: 'OPEN 24/7. The lab never closes.', house: 'Where it all started: Grandma’s house.', window: 'The view from the first office. It was a spare room.', bulb: 'One bare bulb. The first lab’s whole lighting budget.', moon: 'The Moon. Lunar Factories would put lights on it.' };
function sceneLabel(id) {
  if (SCENE_SAYS[id]) return siify(SCENE_SAYS[id], siFrac(s));
  if (id.startsWith('world:')) return `${WORLDS[id.slice(6)].name}: settled. Build its colonies on the Build tab.`;
  if (id.startsWith('photo:')) return `Her photo of Age ${R.roman(+id.slice(6))}, ${AGES[+id.slice(6)].name}. Click to look closer.`;
  const B = BUILDINGS[id], n = s.b[id] ?? 0;
  if (!B) return null;
  const r = S.rates(s), f = toNum(bDiv(r.per[id] || 0, r.compute || 1)), share = f > 0 ? ` · ${Math.max(0.1, 100 * f).toFixed(f >= 0.1 ? 0 : 1)}% of your compute` : '';
  const what = B.kind === 'power' ? ` · ${watts(n * B.cap)}` : B.materials && !B.out ? ' · makes materials' : B.research && !B.out ? ' · does research' : share;
  return siify(`${B.name} · ${n} owned${what}.`, siFrac(s));
}
let report = null;
let reportPic = 'chip';   // the share picture: your chip (default) or the age's own picture
async function openReport() {
  for (const b of $$('[data-rpic]')) { const on = b.dataset.rpic === reportPic; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('primary', on); }
  const img = reportPic === 'chip' && $('#chip svg') ? await chipImage($('#chip svg')).catch(() => null) : null;   // your chip as it is, every detail
  const cv = drawReport(s, reportPic === 'chip' ? { chip: true, stage: R.chipStage(s), bling: wornBling(), img } : null);
  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  if (report) URL.revokeObjectURL(report.url);
  const text = reportCaption(s), file = new File([blob], 'recursion-report.png', { type: 'image/png' });
  report = { blob, url: URL.createObjectURL(blob), text, file };
  const cap = $('#rp-caption'), i = text.lastIndexOf(GAME_URL);
  cap.textContent = text.slice(0, i);
  const link = document.createElement('a'); link.href = GAME_URL; link.textContent = GAME_URL.replace('https://', ''); link.target = '_blank'; link.rel = 'noopener';
  cap.append(link);
  $('#rp-share').hidden = !(navigator.canShare?.({ files: [file] }));
  // the preview is a data: URL: the site's server policy allows data: images but not blob: ones
  $('#rp-img').src = cv.toDataURL('image/png');
  if (!$('#report').open) $('#report').showModal();
}
function openHelp() { $('#glossary').innerHTML = shown.glossary = R.glossaryList(s); $('#help').showModal(); }
// what a word means (a readout's name, or the glossary in How to play); kept live while it's open
let termOpen = null;
function openTerm(id) { termOpen = id; $('#term-body').innerHTML = siify(R.termCard(s, id), siFrac(s)); if (!$('#term').open) $('#term').showModal(); }
// r12: grouped by the age you saw each in (s.news.at; older sightings, by the age it was written for), and filterable by age;
// in each, the order you saw them, the latest last
let archAge = 'all';
function openArchive(age = archAge) {
  archAge = age;
  const ids = s.news.seen.filter((id) => NEWS[id]), ageOf = (id) => s.news.at?.[id] ?? NEWS[id].age ?? 0;
  const ages = [...new Set(ids.map(ageOf))].sort((a, b) => a - b);
  if (archAge !== 'all' && !ages.includes(archAge)) archAge = 'all';
  const name = (a) => (a ? `Age ${R.roman(a)}` : 'Undated');
  $('#archive-filter').innerHTML = ['all', ...ages].map((a) => `<button type="button" class="btn btn-sm ${a === archAge ? 'primary' : ''}" data-archage="${a}" aria-pressed="${a === archAge}">${a === 'all' ? `All · ${ids.length}` : `${name(a)} · ${ids.filter((id) => ageOf(id) === a).length}`}</button>`).join('');
  const li = (id) => `<li>${R.esc(siify(NEWS[id].text, siFrac(s)))}${NEWS[id].where ? ` <button type="button" class="btn btn-sm archive-map" data-mapgo="${NEWS[id].where}">Show on map</button>` : ''}</li>`;
  $('#archive-list').innerHTML = (archAge === 'all' ? ages : [archAge]).map((a) => `<li class="arch-age"><h3>${name(a)}${a ? ` · ${R.esc(AGES[a]?.name ?? '')}` : ' <span class="small muted">(seen before the archive kept ages)</span>'}</h3><ol>${ids.filter((id) => ageOf(id) === a).map(li).join('')}</ol></li>`).join('') || '<li>Nothing yet.</li>';
  if (!$('#archive').open) $('#archive').showModal();
  $('#archive-list').lastElementChild?.scrollIntoView({ block: 'end' });   // the latest headline, at the bottom: why you'd open it
}
// r14.1: tiers in words ("tier II", "tiers I–III"), and the proof stamp, over everything for a moment
const tierWord = (ts) => (ts.length > 1 ? `tiers ${R.roman(ts[0].tier)}–${R.roman(ts.at(-1).tier)}` : `tier ${R.roman(ts[0]?.tier ?? 1)}`);
function qedStamp(title, sub) {
  const el = document.createElement('div');
  el.className = 'qed-stamp'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<b>∎ Q.E.D.</b><span>${R.esc(title)}</span><i>${R.esc(sub)}</i>`;
  document.body.append(el); setTimeout(() => el.remove(), 2800);
}
// a Conjecture's result: a pop-up kept (in this browser) until you close it, so it's waiting if you weren't here
const CONJ_KEY = 'recursion:conjdone';
let conjChecked = false;
function conjDone(p) {
  store.set(CONJ_KEY, p);
  $('#cd-kicker').textContent = p.kicker ?? 'Conjecture'; $('#cd-h').textContent = p.title;
  $('#cd-body').innerHTML = (p.body ?? []).map((x) => `<p>${siify(x, siFrac(s))}</p>`).join('');
  if (!$('#conjdone').open) $('#conjdone').showModal();
}
// a toast's leading emoji becomes the interface's glyph (visual pass V2: one icon language), or a painted picture
// when there is one (an achievement's)
const TOAST_GI = { '💡': 'bulb', '🧠': 'brain', '🏁': 'flag', '📜': 'scroll', '🔭': 'telescope', '🏆': 'trophy', '🏅': 'medal', '🎶': 'notes', '🌑': 'night', '🌡': 'thermo', '🌌': 'galaxy', '✨': 'sparkles', '🍪': 'cookie' };
function toast(msg, kind = '', ms = 3500, pic = null) {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  const lead = Object.keys(TOAST_GI).find((e) => msg.startsWith(e));
  if (lead) msg = msg.slice(lead.length).replace(/^\uFE0F?\s*/, '');
  if (pic || lead) { el.classList.add('has-pic'); el.innerHTML = pic ? `<img class="toast-pic" src="${pic}" alt="" width="32" height="32">` : icon(TOAST_GI[lead]).replace('class="ic', 'class="ic toast-gi'); }
  el.append(siify(msg, s ? siFrac(s) : 0));   // no state yet when a save fails to load at boot
  if (pic && kind === 'ach' && !reducedMotion()) setTimeout(() => flyToRecords(el.querySelector('.toast-pic')), 900);
  $('#toasts').append(el);
  while ($('#toasts').children.length > 4) $('#toasts').firstElementChild.remove();   // a burst of achievements stays readable
  setTimeout(() => el.remove(), ms);
}

boot();
