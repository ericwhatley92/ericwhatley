// tech-debt.js: the /tech-debt page. Edit the debt, tune the team, compare five strategies.
import { $, $$, html, toHTML } from './utils.js';
import { themeToggle, svg } from './lab/kit.js';
import { learning } from './learn.js';
import { DEFAULTS, simulate, breakEven, encode, decode } from './debt/model.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

const STRATS = [
  { k: 'never', name: 'Never pay', color: '--bad', dash: '', desc: 'Live with all of it. No fix cost, interest forever.' },
  { k: 'now', name: 'Pay it all now', color: '--hl', dash: '6 4', desc: 'Fix everything this sprint, then nothing.' },
  { k: 'later', name: 'Pay it all later', color: '--warn', dash: '2 4', desc: 'Interest until the cleanup sprint, then fix everything at its grown cost.' },
  { k: 'steady', name: 'Steady budget', color: '--accent', dash: '', desc: 'A slice of every sprint, best return first.' },
  { k: 'smart', name: 'Only what pays back', color: '--purple', dash: '8 3 2 3', desc: 'Fix now what pays back within the look-ahead; carry the rest on purpose.' },
];

let S = (location.hash.startsWith('#d=') && decode(location.hash.slice(3))) || structuredClone(DEFAULTS);
const h = (n) => `${Math.round(n).toLocaleString()} h`;
const sprints = (n) => `${n} sprint${n === 1 ? '' : 's'}`;

// ── the debt table
function renderRows() {
  put($('#rows'), html`${S.items.map((it, i) => html`<tr data-i="${i}">
    <td><input class="t" data-k="name" value="${it.name}" aria-label="Shortcut name" maxlength="60"></td>
    <td><input class="t num" type="number" min="0" step="1" data-k="fix" value="${it.fix}" aria-labelledby="h-fix"></td>
    <td><input class="t num" type="number" min="0" step="0.5" data-k="interest" value="${it.interest}" aria-labelledby="h-int"></td>
    <td><input class="t num" type="number" min="0" max="20" step="1" data-k="growth" value="${it.growth}" aria-labelledby="h-gr"></td>
    <td class="be" data-be="${i}"></td>
    <td><button type="button" class="btn btn-sm" data-del="${i}" aria-label="Remove ${it.name || 'item'}">✕</button></td>
  </tr>`)}${S.items.length ? '' : html`<tr><td colspan="6" class="muted">No debt. Lucky you. Add an item to start.</td></tr>`}`);
}
function renderBreakEven() {
  S.items.forEach((it, i) => {
    const b = breakEven(it), cell = $(`[data-be="${i}"]`);
    if (!cell) return;
    if (!it.fix) put(cell, html`<span class="good">free to fix</span>`);
    else if (!it.interest) put(cell, html`<span class="muted">never: it costs nothing to keep</span>`);
    else if (b == null) put(cell, html`<span class="muted">10+ years</span>`);
    else put(cell, html`<span class="${b <= S.horizon ? 'good' : 'muted'}">${sprints(b)}</span> <span class="small ${b <= S.horizon ? 'good' : 'muted'}">${b <= S.horizon ? '· fix it' : '· carry it'}</span>`);
  });
}

// ── knobs
const KNOBS = [
  ['horizon', 'v-h', (v) => `${sprints(v)} (${(v * 2 / 52).toFixed(1)} years of 2-week sprints)`],
  ['capacity', 'v-c', (v) => `${v} hours/sprint (about ${Math.round(v / 60)} engineer${Math.round(v / 60) === 1 ? '' : 's'})`],
  ['later', 'v-l', (v) => `${v}`],
  ['pct', 'v-p', (v) => `${v}% of capacity (${Math.round((v / 100) * S.capacity)} h/sprint)`],
];
function syncKnobs() {
  $('#later').max = S.horizon - 1;
  if (S.later > S.horizon - 1) S.later = S.horizon - 1;
  for (const [k, out, fmt] of KNOBS) { $(`#${k}`).value = S[k]; $(`#${out}`).textContent = fmt(S[k]); }
}

// ── results
function renderResults() {
  const r = simulate(S);
  const best = Math.min(...STRATS.map((s) => r[s.k].total));
  put($('#cards'), html`${STRATS.map((s) => {
    const x = r[s.k], tail = x.interest.at(-1) ?? 0;
    return html`<div class="card ${x.total === best ? 'top-pick' : ''}" style="--c:var(${s.color})">
      <div class="row" style="justify-content:space-between"><b><span class="swatch"></span>${s.name}</b>${x.total === best ? html`<span class="badge mono">cheapest</span>` : ''}</div>
      <div class="big mono">${h(x.total)}</div>
      <div class="small muted">≈ ${(x.total / 40).toFixed(1)} engineer-weeks over ${sprints(S.horizon)}</div>
      <p class="small">${s.desc}</p>
      ${tail > 0.05 ? html`<p class="small warn">Still paying ${tail.toFixed(1)} h/sprint at the end.</p>` : html`<p class="small good">Debt-free by the end.</p>`}
    </div>`;
  })}`);
  drawChart(r);
  // the headline: what never paying does to the team
  const neverEnd = r.never.interest.at(-1) ?? 0, share = neverEnd / S.capacity;
  const paidSteady = r.steady.paidAt.filter((x) => x != null).length;
  const carried = r.smart.worth.map((w, i) => (w ? null : S.items[i].name)).filter(Boolean);
  put($('#insight'), html`<ul class="insights">
    <li>Never paying: by sprint ${S.horizon}, interest eats ${share >= 1 ? html`<b class="bad">more than the team’s entire capacity</b> (${neverEnd.toFixed(0)} h/sprint against ${S.capacity}). Long before this, the team would be doing nothing but keeping the lights on.` : html`<b class="${share > 0.2 ? 'bad' : share > 0.1 ? 'warn' : ''}">${(share * 100).toFixed(0)}%</b> of the team’s capacity (${neverEnd.toFixed(1)} h/sprint).`}</li>
    <li>The steady budget pays off ${paidSteady} of ${S.items.length} items within the look-ahead${paidSteady === S.items.length && S.items.length ? `, the last in sprint ${Math.max(...r.steady.paidAt) + 1}` : ''}.</li>
    ${carried.length ? html`<li>Worth carrying on purpose (won’t pay back within ${sprints(S.horizon)}): ${carried.join(', ')}.</li>` : ''}
  </ul>`);
}

// ── chart: cumulative hours spent on debt, labeled at the line ends
const W = 760, HH = 320, M = { l: 56, r: 196, t: 14, b: 34 };
let last = null;
function drawChart(r) {
  last = r;
  const g = $('#chart');
  g.querySelectorAll(':scope > :not(title)').forEach((n) => n.remove());
  const H = S.horizon, max = Math.max(10, ...STRATS.map((s) => r[s.k].total)) * 1.05;
  const X = (t) => M.l + (t / (H - 1 || 1)) * (W - M.l - M.r), Y = (v) => HH - M.b - (v / max) * (HH - M.t - M.b);
  const dim = css('--dim'), line = css('--line');
  const step = niceStep(max / 4);
  for (let v = 0; v <= max; v += step) {
    svg('line', { x1: M.l, x2: W - M.r, y1: Y(v), y2: Y(v), stroke: line, 'stroke-width': 1 }, g);
    svg('text', { x: M.l - 8, y: Y(v) + 4, 'text-anchor': 'end', fill: dim, 'font-size': 11, 'font-family': 'JetBrains Mono, monospace' }, g).textContent = `${v.toLocaleString()}`;
  }
  const xs = Math.max(1, Math.ceil(H / 8));
  for (let t = 0; t < H; t += xs) svg('text', { x: X(t), y: HH - M.b + 18, 'text-anchor': 'middle', fill: dim, 'font-size': 11, 'font-family': 'JetBrains Mono, monospace' }, g).textContent = t + 1;
  svg('text', { x: M.l, y: HH - 2, fill: dim, 'font-size': 11 }, g).textContent = 'sprint →';
  svg('text', { x: 4, y: M.t + 2, fill: dim, 'font-size': 11, 'dominant-baseline': 'hanging', transform: `rotate(-90 4 ${M.t + 2})`, 'text-anchor': 'end' }, g).textContent = 'hours spent on debt (total)';
  // lines
  const ends = [];
  for (const s of STRATS) {
    const c = css(s.color), cum = r[s.k].cum;
    svg('path', { d: cum.map((v, t) => `${t ? 'L' : 'M'}${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join(''), fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-dasharray': s.dash, 'stroke-linejoin': 'round' }, g);
    ends.push({ s, c, y: Y(cum.at(-1)), v: cum.at(-1) });
  }
  // keep end labels from overlapping
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  const over = ends.at(-1).y - (HH - M.b);
  if (over > 0) ends.forEach((e) => { e.y -= over; });
  for (const e of ends) svg('text', { x: W - M.r + 8, y: e.y + 4, fill: e.c, 'font-size': 12, 'font-weight': 600 }, g).textContent = `${e.s.name} · ${h(e.v)}`;
  // hover guide
  svg('line', { id: 'guide-x', x1: 0, x2: 0, y1: M.t, y2: HH - M.b, stroke: dim, 'stroke-dasharray': '3 3', visibility: 'hidden' }, g);
  readout(H - 1);
}
function niceStep(x) { const p = 10 ** Math.floor(Math.log10(x)); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= x) ?? x; }
function readout(t) {
  if (!last) return;
  put($('#readout'), html`<b>Sprint ${t + 1}:</b> ${STRATS.map((s, i) => html`${i ? ' · ' : ''}<span style="color:var(${s.color})">${s.name} ${h(last[s.k].cum[t])}</span>`)}`);
}
$('#chart').addEventListener('pointermove', (e) => {
  const g = $('#chart'), pt = g.getBoundingClientRect(), x = ((e.clientX - pt.left) / pt.width) * W;
  const t = Math.round(((x - M.l) / (W - M.l - M.r)) * (S.horizon - 1));
  if (t < 0 || t >= S.horizon) return;
  const gx = $('#guide-x'), X = M.l + (t / (S.horizon - 1 || 1)) * (W - M.l - M.r);
  gx.setAttribute('x1', X); gx.setAttribute('x2', X); gx.setAttribute('visibility', 'visible');
  readout(t);
});
$('#chart').addEventListener('pointerleave', () => { $('#guide-x')?.setAttribute('visibility', 'hidden'); readout(S.horizon - 1); });

function all() { syncKnobs(); renderBreakEven(); renderResults(); }

// ── controls
$('#rows').addEventListener('input', (e) => {
  const tr = e.target.closest('tr[data-i]'), k = e.target.dataset.k; if (!tr || !k) return;
  const it = S.items[+tr.dataset.i];
  it[k] = k === 'name' ? e.target.value : Math.max(0, Math.min(k === 'growth' ? 20 : 1e5, +e.target.value || 0));
  renderBreakEven(); renderResults();
});
$('#rows').addEventListener('click', (e) => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  S.items.splice(+b.dataset.del, 1); renderRows(); all();
});
$('#add').addEventListener('click', () => {
  S.items.push({ name: 'New shortcut', fix: 20, interest: 2, growth: 1 }); renderRows(); all();
  $$('#rows input[data-k=name]').at(-1)?.select();
});
$('#reset').addEventListener('click', () => { S = structuredClone(DEFAULTS); history.replaceState(null, '', location.pathname); renderRows(); all(); });
for (const [k] of KNOBS) $(`#${k}`).addEventListener('input', (e) => { S[k] = +e.target.value; all(); });
$('#share').addEventListener('click', () => {
  const url = `${location.origin}${location.pathname}#d=${encode(S)}`;
  history.replaceState(null, '', url);
  const done = (ok) => put($('#share-note'), ok
    ? html`<span class="good">Link copied.</span> Everything is in the part after the #, which your browser keeps to itself: the server only ever sees “/tech-debt”.`
    : html`Copy it from the address bar: the scenario is in the part after the #.`);
  navigator.clipboard?.writeText(url).then(() => done(true), () => done(false)) ?? done(false);
});
addEventListener('hashchange', () => { const d = location.hash.startsWith('#d=') && decode(location.hash.slice(3)); if (d) { S = d; renderRows(); all(); } });

put($('#lede'), html`Every shortcut in a codebase is a loan. The ${T('principal', 'principal')} is the time it would take to fix properly; the ${T('interest', 'interest')} is the time it costs the team every sprint it stays. Some of it ${T('compound', 'compounds')}. List yours, and compare five ways of dealing with it.`);
renderRows();
all();

function GLOSSARY() {
  return {
    debt: { g: 'Basics', t: 'Technical debt', d: 'Work you skipped or did quickly to ship sooner, which makes later work slower. Coined by Ward Cunningham, who compared it to a loan: useful when taken deliberately, dangerous when ignored.' },
    principal: { g: 'Basics', t: 'Principal', d: 'The cost to fix the shortcut properly, today. It tends to grow as more code comes to depend on the shortcut.' },
    interest: { g: 'Basics', t: 'Interest', d: 'The ongoing cost of not fixing it: slower changes, workarounds, flaky builds, incidents, onboarding confusion. Paying interest never reduces the principal.' },
    compound: { g: 'Basics', t: 'Compounding', d: 'When debt gets worse on its own: each sprint, new code copies the bad pattern or builds on it, so both the interest and the fix cost grow by a percentage.' },
    breakeven: { g: 'Decisions', t: 'Break-even (pays back in)', d: 'How many sprints until the interest you stop paying adds up to the fix cost. Shorter than your planning horizon: fix it. Longer: carrying it is reasonable.' },
    horizon: { g: 'Decisions', t: 'Look-ahead (horizon)', d: 'How far ahead you’re planning. A system being retired next quarter has a short horizon; most debt isn’t worth paying on it.' },
    steady: { g: 'Decisions', t: 'Steady budget', d: 'Reserving a fixed share of every sprint (often 10–20%) for paying down debt, instead of waiting for a cleanup sprint that never quite gets scheduled.' },
  };
}
