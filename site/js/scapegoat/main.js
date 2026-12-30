// main.js: SCAPEGOAT. The engine and the screens: title, make your CISO, twelve weeks of decisions,
// and the ending (a front page and your LinkedIn post about it). All the words live in story.js.
import { CO, WEEKS, STATS, money, LOOKS, MOODS, BACKGROUNDS, START, NAMES, CAST, EVENTS, POOL, FINALE, ENDINGS, ACHIEVEMENTS, PINGS } from './story.js';
import { avatar } from './avatar.js';

// ── art switches ─────────────────────────────────────────────────────────────────────────────────
// Everything has a drawn or emoji stand-in for when its painting is missing. Art packs 01 and 02
// (docs/scapegoat/done/SCAPEGOAT-ART-PACK01.md, -02.md for the full-size scenes and endings) are fully
// painted, so every id is on. A new event, ending or
// achievement without a painting yet: leave it out of its set here until the image is in site/assets/scapegoat/.
const ART = '/assets/scapegoat';
const PAINTED = {
  title: true,                                                                     // title.webp
  ciso: new Set(LOOKS.flatMap((l) => MOODS.map((m) => `${l.id}-${m}`))),            // ciso/<look>-<mood>.webp
  cast: new Set(Object.keys(CAST)),                                                // cast/<who>.webp
  scenes: new Set(Object.keys(EVENTS)),                                            // scenes/<event>.webp
  endings: new Set(Object.keys(ENDINGS)),                                          // endings/<ending>.webp
  badges: new Set(ACHIEVEMENTS.map((a) => a.id)),                                  // badges/<achievement>.webp
};

// ── helpers ──────────────────────────────────────────────────────────────────────────────────────
const $ = (q) => document.querySelector(q);
const app = $('#app');
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const val = (v, s) => (typeof v === 'function' ? v(s) : v);
const clamp = (n) => Math.max(0, Math.min(100, n));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const say = (txt, s) => esc(val(txt, s) ?? '').replaceAll('{name}', esc(s?.name ?? 'You')).replaceAll('{co}', CO).replace(/\n/g, '<br>');

const KEY = 'scapegoat:v1';
const meta = Object.assign({ ach: [], endings: [], looks: [], bgs: [], runs: 0, last: null }, (() => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
})());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(meta)); } catch { /* private mode: fine */ } };

const lookOf = (id) => LOOKS.find((l) => l.id === id) || LOOKS[0];
const bgOf = (id) => BACKGROUNDS.find((b) => b.id === id) || BACKGROUNDS[0];

function portrait(lookId, mood, cls = '') {
  const id = `${lookId}-${mood}`;
  if (PAINTED.ciso.has(id)) return `<img class="portrait ${cls}" src="${ART}/ciso/${id}.webp" alt="">`;
  return `<span class="portrait ${cls}">${avatar(lookOf(lookId), mood)}</span>`;
}
function castPic(who) {
  const c = CAST[who];
  if (PAINTED.cast.has(who)) return `<img class="cast-pic" src="${ART}/cast/${who}.webp" alt="">`;
  return `<span class="cast-pic emo" aria-hidden="true">${c.emoji}</span>`;
}
function scenePic(id, ev) {
  if (PAINTED.scenes.has(id)) return `<img src="${ART}/scenes/${id}.webp" alt="">`;
  return `<div class="stand-in tone-${(id.length % 5)}"><span aria-hidden="true">${ev.emoji}</span></div>`;
}
function endPic(id) {
  if (PAINTED.endings.has(id)) return `<img src="${ART}/endings/${id}.webp" alt="">`;
  return `<div class="stand-in tone-${ENDINGS[id].tone}"><span aria-hidden="true">${ENDINGS[id].emoji}</span></div>`;
}
function badge(a) {
  if (PAINTED.badges.has(a.id)) return `<img class="badge" src="${ART}/badges/${a.id}.webp" alt="">`;
  return `<span class="badge emo" aria-hidden="true">${a.emoji}</span>`;
}

// ── achievements ─────────────────────────────────────────────────────────────────────────────────
let S = null;
function award(id) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) return;
  if (S && !S.ach.includes(id)) S.ach.push(id);
  if (meta.ach.includes(id)) return;
  meta.ach.push(id); save();
  toast(`${badge(a)}<span><small class="mono">Achievement unlocked</small><b>${esc(a.name)}</b></span>`);
  counts();
}
function toast(htmlStr) {
  const t = document.createElement('div');
  t.className = 'toast'; t.innerHTML = htmlStr; t.setAttribute('role', 'status');
  $('#toasts').append(t);
  setTimeout(() => t.classList.add('out'), 3600);
  setTimeout(() => t.remove(), 4200);
}
function counts() {
  $('#ach-count').textContent = `${meta.ach.length}/${ACHIEVEMENTS.length}`;
  $('#end-count').textContent = `${meta.endings.length}/${Object.keys(ENDINGS).length}`;
}

// A story screen is exactly one window tall: the page itself never scrolls while you play.
function playing(on) {
  document.body.classList.toggle('playing', on);
  if (on) document.documentElement.style.setProperty('--barh', `${document.querySelector('.bar').offsetHeight}px`);
}
// Scenes are painted 1664px wide (art pack 02): sharp up to about 820px on a 2x screen, so never shown bigger.
// Side by side (wide windows) the art gives up width until the question and choices beside it fit; stacked
// (phones) it gives up height until the story under it fits. Past the floor the story column scrolls; the page never does.
const ART_MAX = 820;
// fresh=false (after a choice) only ever shrinks further, so the art doesn't jump back and forth.
function fitArt(fresh = true) {
  const art = app.querySelector('.art'), body = $('#body'), main = app.querySelector('.scene-main');
  if (!art || !body || !main) return;
  const over = () => body.scrollHeight > body.clientHeight + 1;
  if (fresh) art.style.height = '';
  if (matchMedia('(max-width: 860px)').matches) {
    main.style.removeProperty('--artw');
    let h = art.getBoundingClientRect().height;
    const min = innerHeight * 0.08;
    while (over() && h > min) { h = Math.max(min, h - 6); art.style.height = `${h}px`; }
    art.classList.toggle('tiny', h < 110); // small art: the speaker tag shrinks to just their face
    return;
  }
  art.classList.remove('tiny');
  let w = fresh ? ART_MAX : parseFloat(main.style.getPropertyValue('--artw')) || ART_MAX;
  main.style.setProperty('--artw', `${w}px`);
  while (over() && w > 300) { w -= 20; main.style.setProperty('--artw', `${w}px`); }
}
addEventListener('resize', () => { if (document.body.classList.contains('playing')) { playing(true); fitArt(); } });

// ── title ────────────────────────────────────────────────────────────────────────────────────────
function titleScreen() {
  S = null;
  playing(false);
  const art = PAINTED.title ? `<img src="${ART}/title.webp" alt="">` : `<div class="title-stand-in" aria-hidden="true">
      ${LOOKS.map((l, i) => `<span style="--i:${i}">${avatar(l, MOODS[(i + 1) % 4])}</span>`).join('')}<b>🐐</b></div>`;
  app.innerHTML = `<section class="title-screen">
    <div class="title-art">${art}</div>
    <div class="title-copy">
      <p class="kicker mono">A CISO SIMULATOR</p>
      <h2 class="big-title">SCAPE<span>GOAT</span></h2>
      <p class="tag">You're the new Chief Information Security Officer at <b>${CO}</b>, "the AI-native, blockchain-adjacent platform for pet insurance." You have twelve weeks. They have a goat. Guess who.</p>
      <ul class="facts mono"><li>${Object.keys(EVENTS).length} events, about a third per run</li><li>${Object.keys(ENDINGS).length} endings</li><li>${ACHIEVEMENTS.length} achievements</li><li>6 looks · 4 backgrounds</li></ul>
      <div class="row">
        <button type="button" class="btn primary" id="start">Start a new quarter ▶</button>
        ${meta.last ? `<button type="button" class="btn" id="again">Play again as ${esc(meta.last.name)}</button>` : ''}
      </div>
      ${meta.runs ? `<p class="dim mono small">Quarters served: ${meta.runs} · endings found: ${meta.endings.length}/${Object.keys(ENDINGS).length}</p>` : ''}
      <p class="dim small">Fictional company, fictional people, very real problems. Progress saves in your browser.</p>
    </div></section>`;
  $('#start').onclick = () => createScreen();
  if (meta.last) $('#again').onclick = () => begin(meta.last);
}

// ── make your CISO ───────────────────────────────────────────────────────────────────────────────
function createScreen() {
  playing(false);
  const d = { ...(meta.last || { name: pick(NAMES), look: pick(LOOKS).id, bg: pick(BACKGROUNDS).id }) };
  app.innerHTML = `<section class="create">
    <h2>Your new CISO</h2>
    <div class="create-grid">
      <div class="preview card">
        <div id="pv-pic"></div>
        <div id="pv-moods" class="moods"></div>
        <label class="field"><span class="mono small">Name</span>
          <span class="row"><input id="nm" maxlength="24" autocomplete="off" spellcheck="false" value="${esc(d.name)}"><button type="button" class="btn icon" id="dice" title="Random name" aria-label="Random name">🎲</button></span></label>
        <p class="badge-line mono" id="pv-badge"></p>
      </div>
      <div>
        <h3 class="mono small dim">LOOK</h3>
        <div class="looks" id="looks" role="radiogroup" aria-label="Look">${LOOKS.map((l) => `<button type="button" role="radio" class="look" data-id="${l.id}">${portrait(l.id, 'calm')}<b>${esc(l.name)}</b><small>${esc(l.blurb)}</small></button>`).join('')}</div>
        <h3 class="mono small dim">BACKGROUND</h3>
        <div class="bgs" id="bgs" role="radiogroup" aria-label="Background">${BACKGROUNDS.map((b) => `<button type="button" role="radio" class="bgc" data-id="${b.id}"><b>${esc(b.name)}</b><small>${esc(b.blurb)}</small>
          <span class="mods mono">${Object.entries(b.mods).map(([k, v]) => { const st = STATS.find((x) => x.k === k); const good = st.bad ? v < 0 : v > 0; return `<i class="${good ? 'up' : 'down'}">${st.icon} ${v > 0 ? '+' : ''}${v}</i>`; }).join('')}</span>
          <span class="dim small">Unlocks its own choices.</span></button>`).join('')}</div>
        <button type="button" class="btn primary wide" id="go">Badge in ▶</button>
      </div>
    </div></section>`;
  const draw = () => {
    $('#pv-pic').innerHTML = portrait(d.look, 'calm', 'xl');
    $('#pv-moods').innerHTML = MOODS.map((m) => `<span title="${m}">${portrait(d.look, m, 'sm')}</span>`).join('');
    $('#pv-badge').innerHTML = `${esc(d.name || '???')} · CISO, ${CO} · ${esc(bgOf(d.bg).name)}`;
    document.querySelectorAll('.look').forEach((b) => b.setAttribute('aria-checked', b.dataset.id === d.look));
    document.querySelectorAll('.bgc').forEach((b) => b.setAttribute('aria-checked', b.dataset.id === d.bg));
  };
  $('#looks').onclick = (e) => { const b = e.target.closest('.look'); if (b) { d.look = b.dataset.id; draw(); } };
  $('#bgs').onclick = (e) => { const b = e.target.closest('.bgc'); if (b) { d.bg = b.dataset.id; draw(); } };
  $('#nm').oninput = (e) => { d.name = e.target.value; draw(); };
  $('#dice').onclick = () => { d.name = pick(NAMES.filter((n) => n !== d.name)); $('#nm').value = d.name; draw(); };
  $('#go').onclick = () => { d.name = d.name.trim() || pick(NAMES); begin(d); };
  draw();
}

// ── a run ────────────────────────────────────────────────────────────────────────────────────────
function begin(d) {
  meta.last = { name: d.name, look: d.look, bg: d.bg };
  meta.runs += 1;
  if (!meta.looks.includes(d.look)) meta.looks.push(d.look);
  if (!meta.bgs.includes(d.bg)) meta.bgs.push(d.bg);
  save();
  S = { name: d.name, look: d.look, bg: d.bg, week: 1, ...START, flags: {}, counters: {}, seen: [], log: [], ach: [], mood: 'calm', pings: [...PINGS].sort(() => Math.random() - 0.5) };
  for (const [k, v] of Object.entries(bgOf(d.bg).mods)) S[k] = clamp(S[k] + v);
  award('first');
  if (meta.looks.length >= LOOKS.length) award('faces');
  if (meta.bgs.length >= BACKGROUNDS.length) award('resume');
  week();
}

function chooseEvent() {
  if (S.week === 1) return 'day1';
  if (S.week === 6) return 'board';
  if (S.week === WEEKS) return FINALE(S);
  const ok = (id) => { const e = EVENTS[id]; return !S.seen.includes(id) && (!e.minWeek || S.week >= e.minWeek) && (!e.cond || e.cond(S)); };
  const urgent = POOL.filter((id) => EVENTS[id].urgent && ok(id));
  if (urgent.length) return pick(urgent);
  const open = POOL.filter((id) => !EVENTS[id].urgent && ok(id));
  let r = Math.random() * open.reduce((n, id) => n + (EVENTS[id].weight || 1), 0);
  for (const id of open) { r -= EVENTS[id].weight || 1; if (r <= 0) return id; }
  return open[0];
}

function hud() {
  const L = lookOf(S.look);
  return `<aside class="hud card">
    <div class="who">${portrait(S.look, S.mood, 'lg')}
      <div><b class="nm">${esc(S.name)}</b><span class="dim small">CISO, ${CO}</span><span class="mono small bgname">${esc(bgOf(S.bg).name)}</span></div></div>
    <ul class="stats">${STATS.map((st) => `<li class="stat ${st.bad ? 'bad' : ''}" data-k="${st.k}" title="${esc(st.tip)}">
      <span class="lbl"><span aria-hidden="true">${st.icon}</span> ${st.label}</span><span class="num mono">${st.k === 'bud' ? money(S.bud) : S[st.k]}</span>
      <span class="meter"><i style="width:${S[st.k]}%"></i></span></li>`).join('')}</ul>
    <p class="dim small look-note">${esc(L.name)}</p>
  </aside>`;
}
function weekBar() {
  return `<div class="weeks" aria-label="Week ${S.week} of ${WEEKS}">${Array.from({ length: WEEKS }, (_, i) => `<i class="${i + 1 < S.week ? 'done' : i + 1 === S.week ? 'now' : ''} ${[6, 12].includes(i + 1) ? 'big' : ''}"></i>`).join('')}</div>`;
}

function week() {
  const id = chooseEvent();
  S.seen.push(id);
  S.current = id;
  const ev = EVENTS[id];
  const c = CAST[ev.who];
  const ping = S.pings[(S.week - 1) % S.pings.length];
  app.innerHTML = `<section class="game">
    ${hud()}
    <article class="scene card ${ev.finale ? 'finale' : ''}">
      <div class="scene-top"><span class="mono wk">${ev.finale ? 'WEEK 12 · FINAL' : `WEEK ${S.week} / ${WEEKS}`}</span>${weekBar()}</div>
      <p class="ping mono"><span class="ch">${esc(ping[0])}</span> <b>${esc(ping[1])}:</b> ${say(ping[2], S)}</p>
      <div class="scene-main">
        <figure class="art">${scenePic(id, ev)}
          <figcaption class="speaker">${castPic(ev.who)}<span><b>${esc(c.name)}</b><small>${esc(c.role)}</small></span></figcaption></figure>
        <div class="body" id="body">
          <div class="story"><h2>${esc(ev.title)}</h2><p class="text">${say(ev.text, S)}</p></div>
          <div class="decide" id="decide">
            <div class="choices" id="choices">${ev.choices.map((ch, i) => choiceBtn(ch, i)).join('')}</div>
            <div class="result" id="result" hidden aria-live="polite"></div>
          </div>
        </div>
      </div>
    </article></section>`;
  playing(true);
  fitArt();
  $('#choices').onclick = (e) => { const b = e.target.closest('button.choice'); if (b && !b.disabled) choose(ev, ev.choices[+b.dataset.i], b); };
  app.querySelector('.scene').focus?.();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function choiceBtn(ch, i) {
  const lockedBg = ch.bg && ch.bg !== S.bg;
  const needFail = ch.need && !ch.need(S);
  const broke = ch.cost && S.bud < ch.cost;
  const tags = [];
  if (ch.bg) tags.push(`<i class="tag-bg">${lockedBg ? '🔒 ' : ''}${esc(bgOf(ch.bg).name)}</i>`);
  if (ch.cost) tags.push(`<i class="tag-cost">💰 ${money(ch.cost)}</i>`);
  if (needFail) tags.push(`<i class="tag-need">🔒 ${esc(ch.needText || 'Locked')}</i>`);
  if (ch.end && !ch.roll) tags.push('<i class="tag-end">ends the game</i>');
  const dis = lockedBg || needFail || broke;
  // anything you can't pick right now is one short line with the reason: a teaser, not a wall of grey buttons
  const why = lockedBg ? `<i class="tag-bg">🔒 ${esc(bgOf(ch.bg).name)}</i>` : needFail ? `<i class="tag-need">🔒 ${esc(ch.needText || 'Locked')}</i>` : broke ? `<i class="tag-cost">💰 ${money(ch.cost)}</i>` : '';
  if (why) return `<button type="button" class="choice other" data-i="${i}" disabled title="${esc(say(ch.t, S))}"><span class="t">${say(ch.t, S)}</span><span class="tags mono">${why}</span></button>`;
  return `<button type="button" class="choice ${dis ? 'locked' : ''}" data-i="${i}" ${dis ? 'disabled' : ''}><span class="k mono">${'ABCDEFG'[i]}</span><span class="t">${say(ch.t, S)}</span>${tags.length ? `<span class="tags mono">${tags.join('')}</span>` : ''}</button>`;
}

function choose(ev, base, btn) {
  let ch = base;
  if (base.roll) {
    const outs = base.roll(S);
    let r = Math.random() * outs.reduce((n, o) => n + o.w, 0);
    const o = outs.find((x) => (r -= x.w) <= 0) || outs[0];
    ch = { ...base, ...o };
  }
  const before = Object.fromEntries(STATS.map((st) => [st.k, S[st.k]]));
  if (ch.cost) S.bud = clamp(S.bud - ch.cost);
  if (S.week > 1) S.san = clamp(S.san - 3); // the job wears you down, a little, every week
  for (const [k, v] of Object.entries(val(ch.fx, S) || {})) S[k] = clamp(S[k] + v);
  (ch.set || []).forEach((f) => { S.flags[f] = true; });
  for (const [k, v] of Object.entries(ch.inc || {})) S.counters[k] = (S.counters[k] || 0) + v;
  const delta = Object.fromEntries(STATS.map((st) => [st.k, S[st.k] - before[st.k]]));

  // mood: what the choice says, else what happened to you
  const score = delta.sec + delta.bud * 0.5 + delta.trust + delta.san - delta.blame;
  S.mood = ch.mood || (score >= 10 ? 'triumph' : score <= -10 ? 'panic' : 'calm');
  if (!ch.mood && S.san < 30 && S.mood !== 'triumph') S.mood = 'tired';

  const resText = say(ch.res, S);
  let end = val(ch.end, S) || null;
  // you can't survive the stats
  if (!end && S.trust <= 0) end = 'fired';
  if (!end && S.san <= 0) end = 'burnout';
  if (!end && S.blame >= 100) end = 'scapegoat';
  if (!end && ev.finale) end = 'survived';
  if (end === 'survived') end = S.flags.acquired ? 'acquired' : (S.counters.influencer || 0) >= 2 ? 'linkedin' : 'survived';

  S.log.push({ week: S.week, title: ev.title, choice: say(base.t, S), res: resText });
  if (ch.ach) award(ch.ach);
  if (S.bud <= 0) award('broke');

  // lock the board, show what happened
  document.querySelectorAll('#choices .choice').forEach((b) => { b.disabled = true; b.classList.toggle('picked', b === btn); });
  $('#choices').classList.add('decided');
  const r = $('#result');
  const chips = STATS.filter((st) => delta[st.k]).map((st) => {
    const v = delta[st.k]; const good = st.bad ? v < 0 : v > 0;
    return `<i class="chip ${good ? 'up' : 'down'}">${st.icon} ${v > 0 ? '+' : ''}${st.k === 'bud' ? money(Math.abs(v)).replace('$', v < 0 ? '−$' : '$') : v}</i>`;
  }).join('');
  r.innerHTML = `<p class="chose">You chose: <b>${say(base.t, S)}</b></p><div class="res-row">${portrait(S.look, S.mood, 'md pop')}<div><p>${resText}</p><div class="chips mono">${chips || '<i class="chip">no change</i>'}</div></div></div>
    <button type="button" class="btn primary" id="next">${end ? 'See how it ends ▶' : S.week + 1 === WEEKS ? 'Week 12 ▶ (brace yourself)' : `Week ${S.week + 1} ▶`}</button>`;
  r.hidden = false;
  // refresh the HUD in place so the bars animate
  const old = app.querySelector('.hud');
  const tmp = document.createElement('div'); tmp.innerHTML = hud();
  const fresh = tmp.firstElementChild;
  fresh.querySelectorAll('.meter i').forEach((m, i) => { const o = old.querySelectorAll('.meter i')[i]; const w = m.style.width; m.style.width = o.style.width; requestAnimationFrame(() => requestAnimationFrame(() => { m.style.width = w; })); });
  STATS.forEach((st) => { if (delta[st.k]) fresh.querySelector(`[data-k="${st.k}"]`).classList.add((st.bad ? delta[st.k] < 0 : delta[st.k] > 0) ? 'flash-up' : 'flash-down'); });
  old.replaceWith(fresh);
  fitArt(false);
  $('#body').scrollTop = 0;
  $('#next').focus({ preventScroll: true });
  $('#next').onclick = () => { if (end) ending(end); else { S.week += 1; week(); } };
}

const JOBS = { vendor: 'Field CISO at CyberShieldX', ceo: `CEO at ${CO}`, villain: 'Red Team @ Tabby Cat Collective', burnout: 'Alpaca Farmer',
  linkedin: 'Top Voice · Keynote Speaker · Thought Leader', kyle: `Advisor to the CISO at ${CO}`, scapegoat: 'Open to Work', fired: 'Open to Work',
  replaced: 'Open to Work', bankrupt: 'Open to Work', acquired: 'Between Opportunities (Golden Parachute)', indicted: 'Former CISO', jailed: `CISO at ${CO} (on bail)` };
const jobTitle = (id) => JOBS[id] || `CISO at ${CO}`;

// ── the ending ───────────────────────────────────────────────────────────────────────────────────
function ending(id) {
  playing(false);
  const E = ENDINGS[id];
  const fresh = !meta.endings.includes(id);
  if (fresh) { meta.endings.push(id); save(); }
  S.mood = E.mood;
  if (S.sec >= 90) award('fortress');
  if (S.san >= 90) award('zen');
  if (S.blame <= 0) award('teflon');
  if (meta.endings.length >= 10) award('seen10');
  if (meta.endings.length >= Object.keys(ENDINGS).length) award('seen_all');
  counts();
  const date = new Date(); date.setDate(date.getDate() + 84);
  const runAch = S.ach.map((a) => ACHIEVEMENTS.find((x) => x.id === a)).filter(Boolean);
  app.innerHTML = `<section class="ending">
    <div class="paper">
      <div class="masthead"><span class="mono small">${date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
        <b>The Daily Breach</b><span class="mono small">"All the news that's fit to leak"</span></div>
      <h2 class="headline">${say(E.headline, S)}</h2>
      <div class="paper-body"><figure>${endPic(id)}</figure>
        <div><p class="ending-name"><span class="tone ${E.tone}">${E.tone}</span> ${fresh ? '<span class="new mono">NEW ENDING</span>' : ''}</p>
        <h3>${esc(E.title)}</h3>
        <p class="dim small">Ending ${Object.keys(ENDINGS).indexOf(id) + 1} of ${Object.keys(ENDINGS).length} · you've found ${meta.endings.length}</p></div></div>
    </div>
    <div class="post card">
      <div class="post-head">${portrait(S.look, E.mood, 'md')}<div><b>${esc(S.name)}</b><small>${esc(jobTitle(id))} · 1st · 🌐</small></div><span class="follow mono">+ Follow</span></div>
      <p class="post-body">${say(E.post, S)}</p>
      <div class="post-foot mono small dim"><span>👍❤️💡 ${(1200 + Math.floor(Math.random() * 40000)).toLocaleString()}</span><span>${50 + Math.floor(Math.random() * 900)} comments</span></div>
    </div>
    <div class="recap card">
      <h3>Your quarter</h3>
      <div class="final-stats mono">${STATS.map((st) => `<span>${st.icon} ${st.label}: <b>${st.k === 'bud' ? money(S.bud) : S[st.k]}</b></span>`).join('')}</div>
      <ol class="timeline">${S.log.map((l) => `<li><span class="mono wk">W${l.week}</span><div><b>${esc(l.title)}</b><span class="dim"> → ${l.choice}</span></div></li>`).join('')}</ol>
      ${runAch.length ? `<h3>Achievements this run</h3><div class="ach-row">${runAch.map((a) => `<span class="ach-mini" title="${esc(a.desc)}">${badge(a)} ${esc(a.name)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="row center">
      <button type="button" class="btn primary" id="again">Play again as ${esc(S.name)}</button>
      <button type="button" class="btn" id="new">New CISO</button>
      <button type="button" class="btn" id="see-end">All endings</button>
    </div></section>`;
  $('#again').onclick = () => begin(meta.last);
  $('#new').onclick = () => createScreen();
  $('#see-end').onclick = () => gallery('endings');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── galleries ────────────────────────────────────────────────────────────────────────────────────
function gallery(kind) {
  const dlg = $('#dlg');
  if (kind === 'ach') {
    const by = (t) => ACHIEVEMENTS.filter((a) => a.tone === t);
    dlg.innerHTML = `<div class="dlg-head"><h2>Achievements <span class="mono dim">${meta.ach.length}/${ACHIEVEMENTS.length}</span></h2><button type="button" class="btn icon" data-close aria-label="Close">✕</button></div>
      ${['serious', 'funny', 'absurd'].map((t) => `<h3 class="tone-h ${t}">${t}</h3><div class="ach-grid">${by(t).map((a) => {
        const got = meta.ach.includes(a.id);
        return `<div class="ach ${got ? 'got' : ''}">${got ? badge(a) : '<span class="badge emo">❔</span>'}<b>${got ? esc(a.name) : '???'}</b><small>${esc(a.desc)}</small></div>`;
      }).join('')}</div>`).join('')}`;
  } else {
    dlg.innerHTML = `<div class="dlg-head"><h2>Endings <span class="mono dim">${meta.endings.length}/${Object.keys(ENDINGS).length}</span></h2><button type="button" class="btn icon" data-close aria-label="Close">✕</button></div>
      <div class="end-grid">${Object.entries(ENDINGS).map(([id, e]) => {
        const got = meta.endings.includes(id);
        return `<div class="end ${got ? 'got' : ''}"><div class="end-art">${got ? endPic(id) : '<div class="stand-in locked"><span>?</span></div>'}</div><span class="tone ${e.tone}">${e.tone}</span><b>${got ? esc(e.title) : '???'}</b></div>`;
      }).join('')}</div>
      <p class="dim small">Every ending is reachable. Some need a particular background, a particular week-one decision, or an object you shouldn't have kept.</p>`;
  }
  dlg.showModal();
}
$('#dlg').addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target === e.currentTarget) e.currentTarget.close(); });
$('#open-ach').onclick = () => gallery('ach');
$('#open-end').onclick = () => gallery('endings');
$('#home').onclick = () => { if (!S || confirm('Abandon this quarter and go back to the title?')) titleScreen(); };
document.addEventListener('keydown', (e) => {
  if ($('#dlg').open || e.target.matches('input, textarea')) return;
  const n = $('#next');
  if (n && (e.key === 'Enter' || e.key === ' ') && document.activeElement !== n) { e.preventDefault(); n.click(); return; }
  const i = 'abcdefg'.indexOf(e.key.toLowerCase());
  if (i >= 0) { const b = document.querySelectorAll('#choices .choice')[i]; if (b && !b.disabled) b.click(); }
});

counts();
titleScreen();
