// main.js: BUTTERFLY EFFECT's UI. Scene and nudges → run the day (engine.js) → animate the chain →
// front page. Progress lives in localStorage under one key per level.
import { run, chainNodes, verbIndex, clock } from './engine.js';
import block from './levels/block.js';

const level = block;
const VERBS = verbIndex(level);
const KEY = `bfx:${level.id}:v1`;
const $ = (s) => document.querySelector(s);
const icon = (k) => `/assets/butterfly/icons/${k}.svg`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SC = ['', 'var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)'];
const scaleName = (n) => level.scales[n - 1];
const discoverable = level.rules.filter((r) => !r.silent && !r.world);
// Ending ids with a painted card in assets/butterfly/endings/<id>.webp (art pack 01). The rest show their icon.
const PAINTED = new Set([]);
// True once art pack 01's backdrop is in assets/butterfly/block-day.webp: it replaces the CSS buildings.
const BACKDROP = false;

// ── save ────────────────────────────────────────────────
const blank = () => ({ seen: {}, endings: {}, solved: {}, tries: {}, hints: {}, days: 0, goal: 0, nudges: [], hello: false });
let S;
try { S = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { S = blank(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
S.nudges = S.nudges.filter((k) => VERBS.has(k));

// A shared day: #day=rex.untie,hydrant.open
const shared = new URLSearchParams(location.hash.slice(1)).get('day');
if (shared) {
  const keys = shared.split(',').filter((k) => VERBS.has(k));
  const groups = new Set();
  S.nudges = keys.filter((k) => { const g = VERBS.get(k).group; if (groups.has(g)) return false; groups.add(g); return true; }).slice(0, level.budget);
  history.replaceState(null, '', location.pathname);
}

// ── scene ───────────────────────────────────────────────
$('#place').textContent = level.place;
if (BACKDROP) $('#scene').classList.add('painted');
$('#intro').textContent = level.intro;
const hsBox = $('#hotspots');
level.objects.forEach((o, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'hs'; b.dataset.id = o.id;
  b.style.left = `${o.x}%`; b.style.top = `${o.y}%`; b.style.setProperty('--d', `${(i % 5) * 0.4}s`);
  b.setAttribute('aria-label', `${o.name}: ${o.sub}`);
  b.innerHTML = `<img src="${icon(o.icon)}" alt=""><span class="tag">${esc(o.name)}</span>`;
  b.addEventListener('click', (e) => { e.stopPropagation(); openMenu(o, b); });
  hsBox.appendChild(b);
});

const menu = $('#menu');
let menuFor = null;
function openMenu(o, btn) {
  if (menuFor === o.id) return closeMenu();
  closeMenu();
  menuFor = o.id; btn.classList.add('open');
  const used = new Set(S.nudges.map((k) => VERBS.get(k).group));
  const full = S.nudges.length >= level.budget;
  let html = `<button type="button" class="close" aria-label="Close">✕</button><h3>${esc(o.name)}</h3><p class="sub">${esc(o.sub)}</p>`;
  for (const v of o.verbs) {
    const key = `${o.id}.${v.id}`, on = S.nudges.includes(key);
    const g = v.group || o.id;
    const dis = !on && (full || used.has(g));
    html += `<button type="button" class="verb${on ? ' on' : ''}" data-key="${key}" ${dis ? 'disabled' : ''}>${on ? '✓ ' : ''}${esc(v.label)}<small>${on ? 'Chosen: click to take it back' : esc(v.hint)}</small></button>`;
  }
  if (full && !o.verbs.some((v) => S.nudges.includes(`${o.id}.${v.id}`))) html += `<p class="full">You have time for only ${level.budget} things. Take one back first.</p>`;
  else if (o.verbs.some((v) => used.has(v.group || o.id) && !S.nudges.includes(`${o.id}.${v.id}`))) html += `<p class="full">You've already used this one.</p>`;
  menu.innerHTML = html;
  menu.hidden = false;
  // Place it beside the hotspot, inside the scene.
  const sc = $('#scene').getBoundingClientRect(), r = btn.getBoundingClientRect();
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  let x = r.right - sc.left + 8, y = r.top - sc.top - 10;
  if (x + mw > sc.width - 6) x = r.left - sc.left - mw - 8;
  if (x < 6) x = Math.max(6, Math.min(sc.width - mw - 6, r.left - sc.left));
  y = Math.max(6, Math.min(sc.height - mh - 6, y));
  menu.style.left = `${x}px`; menu.style.top = `${y}px`;
  menu.querySelector('.close').onclick = closeMenu;
  menu.querySelectorAll('.verb').forEach((el) => el.addEventListener('click', () => { toggleNudge(el.dataset.key); closeMenu(); }));
}
function closeMenu() {
  menu.hidden = true; menuFor = null;
  hsBox.querySelectorAll('.open').forEach((el) => el.classList.remove('open'));
}
document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!menu.hidden) return closeMenu();
  for (const m of document.querySelectorAll('.modal:not([hidden])')) { m.hidden = true; if (m.id === 'paper') backToStreet(); }
});

function toggleNudge(key) {
  const i = S.nudges.indexOf(key);
  if (i >= 0) S.nudges.splice(i, 1);
  else if (S.nudges.length < level.budget) S.nudges.push(key);
  save(); renderSide();
}

// ── side panel ──────────────────────────────────────────
function renderSide() {
  // hotspot badges
  hsBox.querySelectorAll('.hs').forEach((b) => {
    b.querySelector('.badge')?.remove();
    const n = S.nudges.findIndex((k) => k.startsWith(`${b.dataset.id}.`));
    b.classList.toggle('chosen', n >= 0);
    if (n >= 0) b.insertAdjacentHTML('beforeend', `<span class="badge">${n + 1}</span>`);
  });
  // A cut banner hangs in the scene, as a preview of what you did.
  $('#banner-deco').classList.toggle('hanging', S.nudges.includes('banner.cut'));

  const slots = $('#slots');
  slots.innerHTML = '';
  for (let i = 0; i < level.budget; i++) {
    const k = S.nudges[i];
    const li = document.createElement('li');
    if (k) {
      const { obj, verb } = VERBS.get(k);
      li.className = 'full';
      li.innerHTML = `<span class="n">${i + 1}</span><img src="${icon(obj.icon)}" alt=""><span class="t">${esc(verb.label)}<small>${esc(obj.name)}</small></span><button type="button" class="rm" aria-label="Take back">✕</button>`;
      li.querySelector('.rm').onclick = () => toggleNudge(k);
    } else li.innerHTML = `<span class="n">${i + 1}</span><span class="t">Click something on the street…</span>`;
    slots.appendChild(li);
  }
  $('#budget').textContent = `${S.nudges.length}/${level.budget}`;
  $('#go').disabled = S.nudges.length === 0;

  renderGoal();
  const found = Object.keys(S.endings).length, total = Object.keys(level.endings).length;
  const links = discoverable.filter((r) => S.seen[r.id]).length;
  $('#map-count').textContent = `${links}/${discoverable.length}`;
  $('#end-count').textContent = `${found}/${total}`;
  const solved = level.goals.filter((g) => S.solved[g.id]).length;
  $('#stats').innerHTML = `<span>Days played <b>${S.days}</b></span><span>Goals solved <b>${solved}/${level.goals.length}</b></span>
    <span>Endings found <b>${found}/${total}</b></span><span>Links discovered <b>${links}/${discoverable.length}</b></span>
    <span>Possible days <b>about ${level.objects.reduce((n, o) => n + o.verbs.length, 0) ** 3 / 6 | 0}</b></span>`;
}

function renderGoal() {
  const g = level.goals[S.goal];
  const tries = S.tries[g.id] || 0, shown = S.hints[g.id] || 0;
  const avail = Math.min(g.hints.length, tries);
  let h = `<div class="g-top"><span>Goal ${S.goal + 1} of ${level.goals.length}</span><span class="g-nav"><button type="button" data-d="-1" aria-label="Previous goal">‹</button> <button type="button" data-d="1" aria-label="Next goal">›</button></span></div>
    <h2>${esc(g.title)}</h2>`;
  h += `<div class="dots">${level.goals.map((x, i) => `<button type="button" title="${esc(x.title)}" data-i="${i}" class="${S.solved[x.id] ? 'solved' : ''} ${i === S.goal ? 'cur' : ''}"></button>`).join('')}</div>`;
  if (S.solved[g.id]) h += `<div class="done">✓ Solved. Can you find another way?</div>`;
  else h += `<div class="dim" style="font-size:13px">${tries ? `${tries} ${tries === 1 ? 'day' : 'days'} tried.` : 'Choose up to three nudges, then let the day play.'}</div>`;
  if (shown) h += `<ul class="hints">${g.hints.slice(0, shown).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  if (shown < g.hints.length) h += avail > shown ? `<button type="button" class="link" id="hint">Show a hint (${shown + 1}/${g.hints.length})</button>`
    : `<div class="dim" style="font-size:12px;margin-top:6px">${shown ? 'Next' : 'A'} hint unlocks after another try.</div>`;
  $('#goal').innerHTML = h;
  $('#goal').querySelectorAll('[data-d]').forEach((b) => b.onclick = () => { S.goal = (S.goal + Number(b.dataset.d) + level.goals.length) % level.goals.length; save(); renderGoal(); });
  $('#goal').querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { S.goal = Number(b.dataset.i); save(); renderGoal(); });
  const hb = $('#hint'); if (hb) hb.onclick = () => { S.hints[g.id] = shown + 1; save(); renderGoal(); };
}

$('#clear').onclick = () => { S.nudges = []; save(); renderSide(); };
$('#go').onclick = () => startDay();

// ── the day ─────────────────────────────────────────────
let R = null, timer = null, speed = 1, revealIdx = 0, order = [], layout = null, isContext = null, paperDone = false;
const SPEEDS = [1, 2, 4];

function startDay() {
  closeMenu();
  R = run(level, S.nudges);
  const goal = level.goals[S.goal];
  const before = { links: discoverable.filter((r) => S.seen[r.id]).length, ends: Object.keys(S.endings).length };
  // record discoveries
  R.events.forEach((ev, i) => { if (ev.rule && R.touched.has(i)) S.seen[ev.rule.id] = 1; });
  const ends = new Set([...R.endingIds, R.finalEnding]);
  for (const e of ends) S.endings[e] = (S.endings[e] || 0) + 1;
  for (const g of R.goalsMet) S.solved[g] = S.solved[g] || 1;
  if (!R.goalsMet.includes(goal.id)) S.tries[goal.id] = (S.tries[goal.id] || 0) + 1;
  S.days++;
  R.newLinks = discoverable.filter((r) => S.seen[r.id]).length - before.links;
  R.newEnds = Object.keys(S.endings).length - before.ends;
  R.goal = goal;
  save();

  const cn = chainNodes(R);
  order = cn.order.filter((i) => !R.events[i].rule?.silent);
  isContext = cn.context;
  layout = layoutGraph(order);
  buildGraph();
  revealIdx = 0; paperDone = false;
  $('#play').hidden = false;
  document.body.style.overflow = 'hidden';
  $('#clock').textContent = clock(level.start);
  $('#ladder').innerHTML = level.scales.map((s, i) => `<li class="s${i + 1}">${s}</li>`).join('');
  $('#caption').innerHTML = '<span class="dim">7:00. The day begins…</span>';
  $('#skip').textContent = 'Skip ▶▶';
  tick();
}

// Columns follow causality (an effect sits right of every cause); rows stay near the cause's row.
function layoutGraph(ord) {
  const ev = R.events, col = new Map(), row = new Map();
  const shown = new Set(ord);
  for (const i of ord) {
    if (isContext.has(i)) continue;
    const parents = ev[i].causes.filter((c) => shown.has(c) && !isContext.has(c));
    col.set(i, ev[i].nudge ? 0 : Math.max(1, ...parents.map((c) => col.get(c) + 1)));
  }
  for (const i of ord) {
    if (!isContext.has(i)) continue;
    const kids = ord.filter((k) => ev[k].causes.includes(i) && col.has(k));
    col.set(i, Math.max(0, Math.min(...kids.map((k) => col.get(k))) - 1));
  }
  const used = new Map(); // col → Set(rows)
  const sorted = [...ord].sort((a, b) => col.get(a) - col.get(b) || ev[a].time - ev[b].time || a - b);
  for (const i of sorted) {
    const c = col.get(i);
    const taken = used.get(c) || new Set();
    const parents = ev[i].causes.filter((p) => row.has(p));
    let want = parents.length ? Math.round(parents.reduce((s, p) => s + row.get(p), 0) / parents.length) : 0;
    if (isContext.has(i)) { // sit next to the first child
      const kid = ord.find((k) => ev[k].causes.includes(i) && row.has(k));
      want = kid != null ? row.get(kid) : want;
    }
    let r = want;
    for (let d = 0; taken.has(r); d++) r = want + (d % 2 ? -Math.ceil(d / 2) : Math.ceil(d / 2 + 0.5));
    if (r < 0) { r = 0; while (taken.has(r)) r++; }
    taken.add(r); used.set(c, taken); row.set(i, r);
  }
  return { col, row };
}

const CW = 220, RH = 150, PAD = 24;
function buildGraph() {
  const g = $('#graph');
  g.querySelectorAll('.node').forEach((n) => n.remove());
  const svg = $('#edges'); svg.innerHTML = '';
  let maxC = 0, maxR = 0;
  for (const i of order) { maxC = Math.max(maxC, layout.col.get(i)); maxR = Math.max(maxR, layout.row.get(i)); }
  const W = PAD * 2 + (maxC + 1) * CW, H = PAD * 2 + (maxR + 1) * RH;
  g.style.width = `${W}px`; g.style.height = `${H}px`;
  svg.setAttribute('width', W); svg.setAttribute('height', H);
}
const pos = (i) => ({ x: PAD + layout.col.get(i) * CW, y: PAD + layout.row.get(i) * RH });

function nodeEl(i) {
  const ev = R.events[i];
  const el = document.createElement('button');
  el.type = 'button';
  const end = ev.ending && R.touched.has(i) ? level.endings[ev.ending] : null;
  el.className = `node${ev.nudge ? ' nudge' : ''}${isContext.has(i) ? ' ctx' : ''}${end ? ' end' : ''}${i === R.final ? ' final' : ''}`;
  if (end) el.style.setProperty('--sc', SC[end.scale]);
  const p = pos(i); el.style.left = `${p.x}px`; el.style.top = `${p.y}px`;
  el.innerHTML = `<span class="nt"><img src="${icon(ev.icon || 'question')}" alt="">${clock(ev.time)}${meanwhile(i)}</span><p>${esc(ev.text)}</p>${end ? `<span class="et">★ ${esc(end.title)} · ${scaleName(end.scale)}</span>` : ''}`;
  el.onclick = () => explain(i, el);
  return el;
}
function meanwhile(i) { return isContext.has(i) ? ' · meanwhile' : ''; }

function explain(i, el) {
  document.querySelectorAll('.node.sel').forEach((n) => n.classList.remove('sel'));
  el?.classList.add('sel');
  const ev = R.events[i];
  const causes = ev.causes.filter((c) => order.includes(c)).map((c) => `${clock(R.events[c].time)} ${R.events[c].nudge ? 'you: ' : ''}${R.events[c].text}`);
  const why = ev.nudge ? 'Your nudge.' : causes.length ? `Because: ${causes.join(' · ')}` : 'Part of the normal day on Maple Street.';
  $('#caption').innerHTML = `<b>${clock(ev.time)}</b> ${esc(ev.text)}<span class="why">${esc(why)}</span>`;
}

function edge(from, to, fresh) {
  const a = pos(from), b = pos(to);
  const fromCtx = isContext.has(from);
  const x1 = a.x + (fromCtx ? 150 : 176), y1 = a.y + 34, x2 = b.x, y2 = b.y + 34;
  const dx = Math.max(40, (x2 - x1) / 2);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', x2 > x1 ? `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` : `M${a.x + 80},${a.y + 70} C${a.x + 80},${a.y + 110} ${b.x + 80},${b.y - 30} ${b.x + 80},${b.y}`);
  if (fromCtx) p.classList.add('ctx');
  $('#edges').appendChild(p);
  if (fresh && !fromCtx) { const len = p.getTotalLength(); p.style.setProperty('--len', len); p.classList.add('fresh'); }
}

let maxScale = 0;
function reveal(i, animate = true) {
  const ev = R.events[i];
  const el = nodeEl(i);
  if (!animate) el.style.animation = 'none';
  $('#graph').appendChild(el);
  for (const c of ev.causes) if (order.indexOf(c) > -1 && order.indexOf(c) < revealIdx) edge(c, i, animate);
  $('#clock').textContent = clock(ev.time);
  if (ev.ending && R.touched.has(i)) {
    const sc = level.endings[ev.ending].scale;
    maxScale = Math.max(maxScale, sc);
    document.querySelectorAll('#ladder li').forEach((li, k) => li.classList.toggle('lit', k < maxScale));
  }
  if (animate) {
    explain(i, null);
    const wrap = $('#graph-wrap'), p = pos(i);
    wrap.scrollTo({ left: Math.max(0, p.x - wrap.clientWidth * 0.55), top: Math.max(0, p.y - wrap.clientHeight * 0.4), behavior: 'smooth' });
  }
}

function tick() {
  clearTimeout(timer);
  if (revealIdx === 0) { maxScale = 0; }
  if (revealIdx >= order.length) return finish();
  const i = order[revealIdx];
  reveal(i);
  revealIdx++;
  const ev = R.events[i];
  const wait = (ev.ending ? 2200 : isContext.has(i) ? 700 : 1300) / speed;
  timer = setTimeout(tick, wait);
}

function finish() {
  clearTimeout(timer);
  while (revealIdx < order.length) { reveal(order[revealIdx], false); revealIdx++; }
  $('#skip').textContent = 'Front page ▶';
  if (R.final != null) explain(R.final, document.querySelector('.node.final'));
  if (!paperDone) { paperDone = true; setTimeout(showPaper, 900 / speed); }
}

$('#skip').onclick = () => { if (revealIdx >= order.length) showPaper(); else { finish(); } };
$('#speed').onclick = () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; $('#speed').textContent = `Speed: ${speed}×`; };

// ── front page ──────────────────────────────────────────
function showPaper() {
  const id = R.finalEnding, e = level.endings[id];
  const paper = $('#paper');
  paper.style.setProperty('--sc', SC[e.scale]);
  $('#pp-date').textContent = 'Tuesday · Election Day';
  $('#pp-scale').textContent = `Scale ${e.scale}: ${scaleName(e.scale)}`;
  $('#pp-scale').style.setProperty('--sc', SC[e.scale]);
  $('#pp-head').textContent = e.title;
  $('#pp-blurb').textContent = e.blurb;
  const fe = R.final != null ? R.events[R.final] : null;
  $('#pp-final').textContent = fe ? `${clock(fe.time)}: ${fe.text}` : 'Your nudges fizzled out before they could turn into anything.';
  // Painted art if it exists, the icon if not.
  const art = $('#pp-art');
  art.innerHTML = '';
  const img = new Image();
  img.alt = '';
  if (PAINTED.has(id)) { img.className = 'painted'; img.src = `/assets/butterfly/endings/${id}.webp`; } else img.src = icon(e.icon);
  art.appendChild(img);

  const g = R.goal, met = R.goalsMet.includes(g.id);
  const goal = $('#pp-goal');
  goal.className = `pp-goal ${met ? 'yes' : 'no'}`;
  const tries = S.tries[g.id] || 0, shown = S.hints[g.id] || 0;
  goal.innerHTML = met ? `✓ Goal complete: ${esc(g.title)}<small>${R.goalsMet.length > 1 ? `You also solved: ${R.goalsMet.filter((x) => x !== g.id).map((x) => esc(level.goals.find((y) => y.id === x).title)).join(', ')}.` : 'Try to find a different way, or take on the next goal.'}</small>`
    : `✗ Not yet: ${esc(g.title)}<small>${Math.min(tries, g.hints.length) > shown ? 'A new hint is ready on the goal card.' : 'Every day teaches you something. Check what each nudge did in the chain.'}${R.goalsMet.length ? ` (You did solve: ${R.goalsMet.map((x) => esc(level.goals.find((y) => y.id === x).title)).join(', ')}.)` : ''}</small>`;
  const others = [...new Set(R.endingIds)].filter((x) => x !== id);
  $('#pp-also').innerHTML = others.length ? `<b>Also in today's paper:</b> ${others.map((x) => esc(level.endings[x].title)).join(' · ')}` : '';
  const bits = [];
  if (R.newEnds) bits.push(`+${R.newEnds} new ending${R.newEnds > 1 ? 's' : ''}`);
  if (R.newLinks) bits.push(`+${R.newLinks} new link${R.newLinks > 1 ? 's' : ''} on the Chaos Map`);
  $('#pp-new').textContent = bits.join(' · ') || 'Nothing new on the Chaos Map this time.';
  const next = level.goals.findIndex((x, i) => i > S.goal && !S.solved[x.id]);
  $('#pp-next').hidden = !(met && next > -1);
  $('#pp-next').onclick = () => { S.goal = next; save(); backToStreet(); };
  paper.hidden = false;
  renderSide();
}
function backToStreet() {
  clearTimeout(timer);
  $('#paper').hidden = true; $('#play').hidden = true;
  document.body.style.overflow = '';
  renderSide();
}
$('#pp-tweak').onclick = backToStreet;
$('#pp-chain').onclick = () => { $('#paper').hidden = true; };
$('#pp-share').onclick = async () => {
  const url = `${location.origin}${location.pathname}#day=${S.nudges.join(',')}`;
  try { await navigator.clipboard.writeText(url); $('#pp-share').textContent = 'Link copied ✓'; } catch { prompt('Copy this link:', url); }
  setTimeout(() => { $('#pp-share').textContent = 'Copy a link to this day'; }, 2000);
};
$('#paper').addEventListener('click', (e) => { if (e.target.id === 'paper') $('#paper').hidden = true; });

// ── chaos map and endings ───────────────────────────────
$('#open-map').onclick = () => {
  const rows = discoverable.map((r) => {
    if (!S.seen[r.id]) return `<div class="map-row locked"><img src="${icon(r.icon || 'question')}" alt=""><span>??? <span class="because">${r.ending ? `leads to an ending (${scaleName(level.endings[r.ending].scale)})` : 'undiscovered'}</span></span></div>`;
    const needs = [...(r.all || []), ...(r.any || [])].map(prettyFact).filter(Boolean);
    return `<div class="map-row"><img src="${icon(r.icon || 'question')}" alt=""><span>${esc(r.text)}${needs.length ? `<span class="because">needs: ${esc(needs.join(r.any && !r.all ? ' or ' : ' + '))}</span>` : ''}</span></div>`;
  });
  $('#map-list').innerHTML = rows.join('');
  $('#mapm').hidden = false;
};
const prettyFact = (f) => f.replace(/_/g, ' ');
$('#open-endings').onclick = () => {
  const list = Object.entries(level.endings).sort((a, b) => a[1].scale - b[1].scale);
  $('#end-list').innerHTML = list.map(([id, e]) => {
    const n = S.endings[id];
    return n ? `<div class="end-card" style="--sc:${SC[e.scale]}"><span class="sc">${e.scale} · ${scaleName(e.scale)}</span><br><img src="${icon(e.icon)}" alt=""><b>${esc(e.title)}</b><small>${esc(e.blurb)}</small><small>Seen ${n}×</small></div>`
      : `<div class="end-card locked" style="--sc:${SC[e.scale]}"><span class="sc">${e.scale} · ${scaleName(e.scale)}</span><br><img src="${icon('lock')}" alt=""><b>???</b><small>Not found yet.</small></div>`;
  }).join('');
  $('#endm').hidden = false;
};
document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => {
  if (e.target === m && m.id !== 'paper') m.hidden = true;
  if (e.target.closest('[data-close]')) { m.hidden = true; if (m.id === 'hello') { S.hello = true; save(); } }
}));

// ── go ──────────────────────────────────────────────────
renderSide();
if (!S.hello) $('#hello').hidden = false;
