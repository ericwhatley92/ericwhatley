// civilization.js: the /civilization page. Recompute the world up to today (from a checkpoint in this
// browser if there is one), then show the land, today's chronicle, the villages and the history.
import { $, html, toHTML, store } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { W, H, tile, regionOf } from './civ/world.js';
import { VERSION, SEED, EPOCH, YEAR, GOODS, genesis, advanceTo, dayToday, season, yearOf, living, fingerprint, maxHouses } from './civ/sim.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const KEY = `civ:v${VERSION}`;
const TODAY = dayToday();
let S, computeMs = 0, fromCheckpoint = 0;

put($('#lede'), html`A small world that started on ${new Date(EPOCH).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}. One real day is one day there; a new day begins at midnight UTC. Everyone who visits sees the same villages, the same people and the same history, worked out by their own browser from a single ${T('seed', 'seed')}. Nothing runs on a server. Come back tomorrow and see what happened.`);

// ── catch up to today in small slices, so the page stays responsive
async function load() {
  const saved = store.get(KEY);
  S = saved && saved.version === VERSION && saved.day <= TODAY + 1 ? saved : genesis();
  fromCheckpoint = S.day;
  const start = S.day, t0 = performance.now();
  while (S.day <= TODAY) {
    advanceTo(S, Math.min(TODAY, S.day + 90));
    $('#progress').style.width = `${Math.round((100 * (S.day - start)) / Math.max(1, TODAY + 1 - start))}%`;
    await new Promise((r) => setTimeout(r));
  }
  computeMs = performance.now() - t0;
  store.set(KEY, S);
  $('#loading').hidden = true;
  $('#world').hidden = false;
  render();
}

function render() {
  const pop = living(S), live = S.villages.filter((v) => pop.some((p) => p.v === v.id));
  const nextDay = EPOCH + (TODAY + 1) * 86400000, left = Math.max(0, nextDay - Date.now());
  put($('#status'), html`<span class="mono big">Day ${TODAY}</span>
    <span>Year ${yearOf(TODAY)}, ${season(TODAY)}</span>
    <span><b class="mono">${pop.length}</b> people</span>
    <span><b class="mono">${live.length}</b> village${live.length === 1 ? '' : 's'}</span>
    <span class="muted">next day in ${Math.floor(left / 3600000)}h ${Math.floor((left % 3600000) / 60000)}m</span>`);
  drawMap(pop);
  renderToday();
  renderLife(pop);
  renderVillages(pop);
  drawPop();
  renderHistory();
  renderHow();
}

// ── the map
const TERRAIN_COLORS = () => ({ 0: css('--map-water'), 1: css('--map-plains'), 2: css('--map-forest'), 3: css('--map-hills') });
function drawMap(pop) {
  const cv = $('#map'), g = cv.getContext('2d'), cs = cv.width / W, col = TERRAIN_COLORS();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    g.fillStyle = col[tile(S.map, x, y)];
    g.fillRect(x * cs, y * cs, cs + 1, cs + 1);
    if (S.weather[regionOf(x, y)]?.drought && tile(S.map, x, y) !== 0) { g.fillStyle = 'rgba(214, 140, 40, 0.32)'; g.fillRect(x * cs, y * cs, cs + 1, cs + 1); }
  }
  g.font = '600 13px "Space Grotesk", system-ui, sans-serif'; g.textAlign = 'center';
  for (const v of S.villages) {
    const n = pop.filter((p) => p.v === v.id).length, cx = (v.x + 0.5) * cs, cy = (v.y + 0.5) * cs;
    const r = n ? 5 + Math.sqrt(n) * 1.3 : 4;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = n ? css('--map-village') : 'rgba(120,120,120,0.6)'; g.fill();
    g.lineWidth = 2; g.strokeStyle = css('--bg'); g.stroke();
    const label = `${v.name}${n ? ` · ${n}` : ' (empty)'}`;
    g.lineWidth = 4; g.strokeStyle = css('--bg'); g.strokeText(label, cx, cy - r - 6);
    g.fillStyle = css('--fg'); g.fillText(label, cx, cy - r - 6);
  }
}

// ── the chronicle
const vname = (id) => S.villages[id]?.name;
const entry = (c) => html`<li class="imp${c.imp}">${c.imp >= 3 ? '❗ ' : ''}${c.text}</li>`;
function renderToday() {
  const t = S.chronicle.filter((c) => c.d === TODAY);
  const week = S.chronicle.filter((c) => c.d < TODAY && c.d >= TODAY - 7 && c.imp >= 1);
  put($('#today'), html`${t.length ? t.map(entry) : html`<li class="muted">Nothing worth writing down.</li>`}
    ${week.length ? html`<li class="weekh small muted">Earlier this week</li>${week.slice(-6).reverse().map((c) => html`<li class="imp${c.imp} wk"><span class="mono when">Day ${c.d}</span> ${c.text}</li>`)}` : ''}`);
}
let histDays = 20;
function renderHistory() {
  const imp = $('#imp').checked ? 2 : 0;
  const byDay = new Map();
  for (let i = S.chronicle.length - 1; i >= 0; i--) {
    const c = S.chronicle[i];
    if (c.d >= TODAY || c.imp < imp) continue;
    if (!byDay.has(c.d)) { if (byDay.size >= histDays) break; byDay.set(c.d, []); }
    byDay.get(c.d).unshift(c);
  }
  put($('#history'), html`${[...byDay].map(([d, cs]) => html`<li><span class="mono when">Day ${d}</span><span class="small muted"> · year ${yearOf(d)}, ${season(d)}</span><ul>${cs.map(entry)}</ul></li>`)}`);
  $('#more').hidden = byDay.size < histDays;
}
$('#imp').addEventListener('change', () => { histDays = 20; renderHistory(); });
$('#more').addEventListener('click', () => { histDays += 30; renderHistory(); });

// ── one person, a different one each day
function renderLife(pop) {
  if (!pop.length) { put($('#life'), html`<p class="muted">No one is left to tell about.</p>`); return; }
  const sorted = [...pop].sort((a, b) => a.id - b.id);
  const p = sorted[(TODAY * 7919) % sorted.length];
  const v = S.villages[p.v], age = Math.floor(p.age / YEAR);
  const partner = S.people.find((q) => q.id === p.partner && q.alive);
  const kids = S.people.filter((q) => q.alive && q.parents?.includes(p.id));
  const mood = p.mood > 66 ? 'content' : p.mood > 50 ? 'getting by' : p.mood > 38 ? 'worried' : 'miserable';
  const lead = v.leader === p.id;
  put($('#life'), html`<p><b>${p.name} ${p.fam}</b>, ${age}, ${p.job ? html`${p.job} in ${v.name}` : html`a child in ${v.name}`}${lead ? html`, <b>and its leader</b>` : ''}.</p>
    <p>${partner ? `Married to ${partner.name}` : 'Unmarried'}${kids.length ? `, with ${kids.length} child${kids.length > 1 ? 'ren' : ''}` : ''}. Has ${Math.round(p.money)} coins and is ${mood}.${p.hp < 60 ? ' Not in good health.' : ''}</p>
    ${p.job && v.guilds[p.job] ? html`<p class="muted">A member of the ${p.job}s’ guild.</p>` : ''}`);
}

// ── villages
function renderVillages(pop) {
  const week = S.stats[Math.max(0, S.stats.length - 8)];
  put($('#villages'), html`${S.villages.map((v) => {
    const n = pop.filter((p) => p.v === v.id).length, leader = S.people.find((p) => p.id === v.leader && p.alive);
    const was = week?.bread?.[v.id];
    const spark = sparkline(S.stats.slice(-120).map((x) => x.bread?.[v.id]).filter((x) => x != null));
    return html`<article class="vcard ${n ? '' : 'empty'}">
      <div class="row" style="justify-content:space-between"><h3>${v.name}</h3><span class="small muted">the ${v.region} · since day ${v.founded}</span></div>
      <p class="small"><b class="mono">${n}</b> people in <b class="mono">${v.houses}</b> houses <span class="muted">(room for ${maxHouses(v)} houses)</span></p>
      ${leader ? html`<p class="small">Led by <b>${leader.name} ${leader.fam}</b>, ${leader.job ?? 'elder'} · <span class="muted">${({ frugal: 'frugal: keeps a full granary', generous: 'generous: feasts', builder: 'a builder' })[v.policy] ?? ''}</span></p>` : html`<p class="small muted">No leader.</p>`}
      ${Object.keys(v.guilds).length ? html`<p class="small">Guilds: ${Object.keys(v.guilds).map((g, i) => html`${i ? ', ' : ''}${g}s${v.guilds[g].floor ? html` <span class="warn">(price floor ${v.guilds[g].floor})</span>` : ''}`)}</p>` : ''}
      <table class="prices small"><tr>${GOODS.map((g) => html`<th>${g}</th>`)}</tr><tr>${GOODS.map((g) => html`<td class="mono">${v.price[g].toFixed(2)}</td>`)}</tr></table>
      <p class="small muted">Bread ${was != null ? (v.price.bread > was * 1.03 ? '↑ up' : v.price.bread < was * 0.97 ? '↓ down' : '→ steady') : ''} this week · granary ${Math.round(v.granary)} · grain store ${Math.round(v.stock.grain)}</p>
      ${spark}
    </article>`;
  })}`);
}
function sparkline(vals) {
  if (vals.length < 3) return '';
  const Wd = 220, Ht = 30, min = Math.min(...vals), max = Math.max(...vals);
  const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * Wd).toFixed(1)},${(Ht - ((v - min) / (max - min || 1)) * Ht).toFixed(1)}`).join(' ');
  return html`<svg class="vspark" viewBox="0 0 ${Wd} ${Ht + 2}" aria-label="Bread price, last ${vals.length} days"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.5"></polyline></svg>`;
}

// ── population chart
const VCOL = ['--accent', '--hl', '--warn', '--purple', '--bad', '--good', '--fg'];
function drawPop() {
  const g = $('#popchart'); g.replaceChildren();
  const Wd = 760, Ht = 220, M = { l: 36, r: 120, t: 10, b: 22 }, st = S.stats, n = st.length;
  if (n < 2) return;
  const max = Math.max(10, ...st.map((x) => Math.max(...x.pop)));
  const X = (i) => M.l + (i / (n - 1)) * (Wd - M.l - M.r), Y = (v) => Ht - M.b - (v / max) * (Ht - M.t - M.b);
  const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); g.append(e); return e; };
  for (const v of [0, Math.round(max / 2), max]) { el('line', { x1: M.l, x2: Wd - M.r, y1: Y(v), y2: Y(v), stroke: css('--line') }); el('text', { x: M.l - 6, y: Y(v) + 4, 'text-anchor': 'end', fill: css('--dim'), 'font-size': 11 }).textContent = v; }
  el('text', { x: M.l, y: Ht - 4, fill: css('--dim'), 'font-size': 11 }).textContent = 'day 0';
  el('text', { x: Wd - M.r, y: Ht - 4, fill: css('--dim'), 'font-size': 11, 'text-anchor': 'end' }).textContent = `day ${TODAY}`;
  const step = Math.max(1, Math.floor(n / 400));
  S.villages.forEach((v, k) => {
    const pts = [];
    for (let i = 0; i < n; i += step) if (st[i].pop[k] != null) pts.push(`${X(i).toFixed(1)},${Y(st[i].pop[k]).toFixed(1)}`);
    if (pts.length < 2) return;
    el('polyline', { points: pts.join(' '), fill: 'none', stroke: css(VCOL[k % VCOL.length]), 'stroke-width': 2 });
    const last = st[n - 1].pop[k] ?? 0;
    el('text', { x: Wd - M.r + 6, y: Y(last) + 4, fill: css(VCOL[k % VCOL.length]), 'font-size': 12, 'font-weight': 600 }).textContent = `${v.name} ${last}`;
  });
}

function renderHow() {
  const kb = Math.round(JSON.stringify(S).length / 1024);
  put($('#how'), html`<ul>
    <li><b>One seed, one history.</b> The world is an ${T('abm', 'agent-based model')}: about a hundred people at the start, each with a job, a family, money, health and a mood. Every random choice comes from one ${T('prng', 'seeded generator')} (seed ${SEED}), so the same code produces the same world in every browser.</li>
    <li><b>Your browser did the work.</b> ${TODAY + 1 - fromCheckpoint > 0
      ? html`It worked out ${TODAY + 1 - fromCheckpoint} day${TODAY + 1 - fromCheckpoint === 1 ? '' : 's'} of history just now, in ${Math.round(computeMs)} ms${fromCheckpoint ? ` (it remembered the first ${fromCheckpoint} from your last visit)` : ''}.`
      : html`Nothing new to work out: it remembered all ${fromCheckpoint} days from your last visit.`} It keeps a ${T('checkpoint', 'checkpoint')} of about ${kb} KB in this browser for next time.</li>
    <li><b>Check it with a friend.</b> Today’s world fingerprint is <span class="mono">${fingerprint(S)}</span>. Anyone, anywhere, should see the same one today.</li>
    <li><b>Why it can’t use Math.sin.</b> Some JavaScript math functions are allowed to differ slightly between browsers. Over hundreds of days a tiny difference grows into a different history, so the simulation uses only arithmetic that every engine computes identically.</li>
    <li><b>${T('story', 'Story time')}.</b> The calendar runs at real speed, but people age a year every month, so generations come and go while you watch.</li>
    <li><b>Nobody wrote the story.</b> Guilds, famines, migrations and new villages ${T('emergence', 'emerge')} from simple rules: people work where hands are short, prices follow scarcity, and villages fill up and spill over. The chronicle is written from templates; nothing is scripted.</li>
  </ul>`);
}

load();

function GLOSSARY() {
  return {
    abm: { g: 'Simulation', t: 'Agent-based model', d: 'A simulation built from individuals (agents) following simple rules, rather than equations for the whole. Used for epidemics, traffic, markets and ecosystems.' },
    emergence: { g: 'Simulation', t: 'Emergence', d: 'Patterns no single rule describes: no rule says “form a guild and raise prices”, yet it happens when enough people share a trade and do well at it.' },
    seed: { g: 'Determinism', t: 'Seed', d: 'The starting number for a pseudo-random generator. Same seed, same sequence of “random” numbers, so the same history.' },
    prng: { g: 'Determinism', t: 'Pseudo-random generator', d: 'An algorithm that produces numbers that look random but are completely determined by its state. This world’s whole random state is one 32-bit number, saved in every checkpoint.' },
    checkpoint: { g: 'Determinism', t: 'Checkpoint', d: 'A saved copy of the world on some day. Next visit, the browser starts from there instead of replaying from day 0.' },
    story: { g: 'Simulation', t: 'Story time', d: 'The world’s days match real days, but lifetimes are compressed: a person ages a year every 30 days, so a long life lasts about six real years.' },
  };
}
