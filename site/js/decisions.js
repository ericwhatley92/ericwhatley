// decisions.js: the /decisions page. Weights, scores, the result, where it flips, and the ADR.
import { $, html, toHTML } from './utils.js';
import { themeToggle, svg } from './lab/kit.js';
import { learning } from './learn.js';
import { download } from './lab/tabs.js';
import { CRITERIA, CRIT, DECISIONS, PROFILES, totals, best, flips, robustness, adr } from './decisions/model.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const COLORS = ['--accent', '--hl', '--warn', '--purple', '--bad'];

let S;
function preset(key, profile = 'balanced') {
  const d = DECISIONS[key];
  S = { key, title: d.title, context: d.context, profile, w: { ...PROFILES[profile].w }, opts: structuredClone(d.options), crit: 'scalability' };
}
// share links: the whole state in the URL fragment
const enc = () => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ k: S.key, t: S.title, c: S.context, w: S.w, o: S.opts.map((o) => [o.name, o.sum, CRIT.map((c) => o.s[c][0])]) })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function dec(str) {
  try {
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    if (!DECISIONS[o.k] || !Array.isArray(o.o) || o.o.length < 2) return false;
    preset(o.k);
    const base = DECISIONS[o.k].options;
    S.title = String(o.t ?? S.title).slice(0, 140); S.context = String(o.c ?? S.context).slice(0, 2000); S.profile = null;
    for (const c of CRIT) S.w[c] = Math.max(0, Math.min(10, +o.w?.[c] || 0));
    S.opts = o.o.slice(0, 5).map((r, i) => ({ name: String(r[0] ?? `Option ${i + 1}`).slice(0, 60), sum: String(r[1] ?? '').slice(0, 200),
      s: Object.fromEntries(CRIT.map((c, j) => [c, [Math.max(1, Math.min(5, Math.round(+r[2]?.[j]) || 3)), base[i]?.name === r[0] ? base[i].s[c][1] : '']])) }));
    return true;
  } catch { return false; }
}
if (!(location.hash.startsWith('#d=') && dec(location.hash.slice(3)))) preset('arch');

// ── inputs
function renderInputs() {
  put($('#presets'), html`${Object.entries(DECISIONS).map(([k, d]) => html`<button type="button" class="btn btn-sm" data-preset="${k}" aria-pressed="${S.key === k}">${d.label}</button>`)}`);
  $('#title').value = S.title; $('#context').value = S.context;
  put($('#profiles'), html`<span class="muted">Start from:</span>${Object.entries(PROFILES).map(([k, p]) => html`<button type="button" class="btn btn-sm" data-profile="${k}" aria-pressed="${S.profile === k}">${p.name}</button>`)}`);
  put($('#weights'), html`${CRIT.map((c) => html`<label class="wrow"><span>${CRITERIA[c].name} <b class="mono" id="wv-${c}">${S.w[c]}</b></span><input type="range" min="0" max="10" step="1" value="${S.w[c]}" data-w="${c}" aria-label="${CRITERIA[c].name} weight"><span class="small muted">${CRITERIA[c].d}</span></label>`)}`);
  renderScores();
}
function renderScores() {
  const custom = S.key === 'custom';
  put($('#scores'), html`<thead><tr><th>Criterion</th>${S.opts.map((o, i) => html`<th>${custom ? html`<input class="t oname" data-oname="${i}" value="${o.name}" maxlength="60" aria-label="Option ${i + 1} name">` : html`<span class="swatch" style="--c:var(${COLORS[i]})"></span>${o.name}`}</th>`)}</tr></thead>
    <tbody>${CRIT.map((c) => html`<tr><th scope="row">${CRITERIA[c].name}</th>${S.opts.map((o, i) => html`<td><select class="t sc" data-o="${i}" data-c="${c}" title="${o.s[c][1] || 'Your score'}" aria-label="${o.name}, ${CRITERIA[c].name}">${[1, 2, 3, 4, 5].map((v) => html`<option ${v === o.s[c][0] ? 'selected' : ''}>${v}</option>`)}</select></td>`)}</tr>`)}</tbody>`);
  put($('#optbtns'), custom ? html`${S.opts.length < 5 ? html`<button type="button" class="btn btn-sm" id="addopt">+ Option</button>` : ''}${S.opts.length > 2 ? html`<button type="button" class="btn btn-sm" id="rmopt">− Last option</button>` : ''}` : '');
  put($('#why'), custom ? '' : html`<details class="small"><summary>Why these scores</summary>${S.opts.map((o) => html`<p><b>${o.name}</b>: ${o.sum}</p><ul>${CRIT.map((c) => html`<li><span class="mono">${o.s[c][0]}</span> ${CRITERIA[c].name}: ${o.s[c][1]}</li>`)}</ul>`)}</details>`);
}

// ── results
function renderResult() {
  const t = totals(S.opts, S.w), wi = best(t), order = t.map((v, i) => i).sort((a, b) => t[b] - t[a]);
  const margin = t[order[0]] - t[order[1]], tie = margin < 0.005, rob = robustness(S.opts, S.w);
  const allZero = CRIT.every((c) => !S.w[c]);
  put($('#result'), allZero ? html`<p class="muted">Every weight is zero, so nothing matters and nothing wins. Raise at least one.</p>` : html`
    <p class="verdict">${tie ? html`<b class="warn">A tie</b> between ${S.opts[order[0]].name} and ${S.opts[order[1]].name}.` : html`<b style="color:var(${COLORS[wi]})">${S.opts[wi].name}</b> <span class="muted">wins by ${margin.toFixed(2)}</span>`}</p>
    <div class="rbars">${S.opts.map((o, i) => html`<div class="rbar"><span class="small">${o.name}</span><span class="track"><span style="width:${((t[i] - 1) / 4) * 100}%;background:var(${COLORS[i]})"></span></span><b class="mono small">${t[i].toFixed(2)}</b></div>`)}</div>
    ${tie ? html`<p class="small">Tied options can’t be separated by changing weights, only by changing the scores. Which score are you least sure of?</p>` : html`<p class="small">${T('robust', 'Robustness')}: <b class="${rob > 0.9 ? 'good' : rob > 0.7 ? 'warn' : 'bad'}">${(rob * 100).toFixed(0)}%</b> of nearby weightings (each weight nudged up to ±50%) pick the same winner.
      ${rob > 0.9 ? 'A safe call.' : rob > 0.7 ? 'Fairly safe, but check the flips.' : 'A coin toss: the weights can’t settle this. Get better facts behind the scores.'}</p>`}`);
  renderFlips(); renderADR();
}

function renderFlips() {
  put($('#critbtns'), html`<span class="muted">Vary:</span>${CRIT.map((c) => html`<button type="button" class="btn btn-sm" data-crit="${c}" aria-pressed="${S.crit === c}">${CRITERIA[c].name}</button>`)}`);
  // chart: each option's weighted score as the chosen weight goes from 0 to 10
  const g = $('#sens'); g.querySelectorAll(':scope > :not(title)').forEach((n) => n.remove());
  const W = 760, H = 300, M = { l: 44, r: 170, t: 12, b: 34 };
  const dim = css('--dim'), line = css('--line'), c = S.crit;
  // zoom the y axis to the data so crossings are visible
  const all = Array.from({ length: 51 }, (_, k) => totals(S.opts, { ...S.w, [c]: k / 5 })).flat();
  const lo = Math.max(1, Math.floor((Math.min(...all) - 0.1) * 4) / 4), hi = Math.min(5, Math.ceil((Math.max(...all) + 0.1) * 4) / 4);
  const X = (x) => M.l + (x / 10) * (W - M.l - M.r), Y = (v) => H - M.b - ((v - lo) / (hi - lo || 1)) * (H - M.t - M.b);
  const step = hi - lo > 2 ? 0.5 : 0.25;
  for (let v = lo; v <= hi + 1e-9; v += step) { svg('line', { x1: M.l, x2: W - M.r, y1: Y(v), y2: Y(v), stroke: line }, g); svg('text', { x: M.l - 8, y: Y(v) + 4, 'text-anchor': 'end', fill: dim, 'font-size': 11 }, g).textContent = v.toFixed(2); }
  for (let x = 0; x <= 10; x += 2) svg('text', { x: X(x), y: H - M.b + 18, 'text-anchor': 'middle', fill: dim, 'font-size': 11 }, g).textContent = x;
  svg('text', { x: M.l, y: H - 2, fill: dim, 'font-size': 11 }, g).textContent = `${CRITERIA[c].name} weight →`;
  const segs = flips(S.opts, S.w, c);
  for (const s of segs) svg('rect', { x: X(s.from), y: M.t, width: X(s.to) - X(s.from), height: H - M.t - M.b, fill: css(COLORS[s.win]), opacity: 0.07 }, g);
  const ends = [];
  S.opts.forEach((o, i) => {
    // every option shares the same denominator, so compare with the true totals at each x
    const d = Array.from({ length: 51 }, (_, k) => { const x = k / 5, tt = totals(S.opts, { ...S.w, [c]: x }); return `${k ? 'L' : 'M'}${X(x).toFixed(1)},${Y(tt[i]).toFixed(1)}`; }).join('');
    svg('path', { d, fill: 'none', stroke: css(COLORS[i]), 'stroke-width': 2.5 }, g);
    ends.push({ i, y: Y(totals(S.opts, { ...S.w, [c]: 10 })[i]) });
  });
  ends.sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 15) ends[k].y = ends[k - 1].y + 15;
  for (const e of ends) svg('text', { x: W - M.r + 8, y: e.y + 4, fill: css(COLORS[e.i]), 'font-size': 12, 'font-weight': 600 }, g).textContent = S.opts[e.i].name;
  svg('line', { x1: X(S.w[c]), x2: X(S.w[c]), y1: M.t, y2: H - M.b, stroke: css('--fg'), 'stroke-dasharray': '4 3' }, g);
  svg('text', { x: X(S.w[c]) + 4, y: M.t + 12, fill: css('--fg'), 'font-size': 11 }, g).textContent = `now: ${S.w[c]}`;
  // every criterion, in words
  const lines = CRIT.map((k) => {
    const sg = flips(S.opts, S.w, k), here = sg.find((s) => S.w[k] >= s.from && S.w[k] <= s.to) ?? sg[0];
    if (sg.length === 1) return html`<li><b>${CRITERIA[k].name}</b>: <span class="muted">no weight from 0 to 10 changes the winner.</span></li>`;
    return html`<li><b>${CRITERIA[k].name}</b> (now ${S.w[k]}): ${sg.filter((s) => s !== here).map((s, j) => html`${j ? '; ' : ''}<span style="color:var(${COLORS[s.win]})">${S.opts[s.win].name}</span> wins ${s.from === 0 ? `below ${s.to.toFixed(1)}` : s.to === 10 ? `above ${s.from.toFixed(1)}` : `between ${s.from.toFixed(1)} and ${s.to.toFixed(1)}`}`)}.</li>`;
  });
  put($('#flips'), html`<ul class="fliplist">${lines}</ul>`);
}
function renderADR() { $('#adr').textContent = adr(S, S.opts, S.w); }

function all() { renderInputs(); renderResult(); }

// ── controls
document.addEventListener('click', (e) => {
  const p = e.target.closest('[data-preset]'); if (p) { preset(p.dataset.preset); history.replaceState(null, '', location.pathname); all(); return; }
  const f = e.target.closest('[data-profile]'); if (f) { S.profile = f.dataset.profile; S.w = { ...PROFILES[S.profile].w }; all(); return; }
  const c = e.target.closest('[data-crit]'); if (c) { S.crit = c.dataset.crit; renderFlips(); return; }
  if (e.target.id === 'addopt') { S.opts.push({ name: `Option ${String.fromCharCode(65 + S.opts.length)}`, sum: '', s: Object.fromEntries(CRIT.map((k) => [k, [3, '']])) }); renderScores(); renderResult(); }
  if (e.target.id === 'rmopt') { S.opts.pop(); renderScores(); renderResult(); }
});
$('#weights').addEventListener('input', (e) => {
  const c = e.target.dataset.w; if (!c) return;
  S.w[c] = +e.target.value; S.profile = null; $(`#wv-${c}`).textContent = S.w[c];
  document.querySelectorAll('[data-profile]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  renderResult();
});
$('#scores').addEventListener('change', (e) => { const t = e.target; if (t.dataset.c) { S.opts[+t.dataset.o].s[t.dataset.c][0] = +t.value; renderResult(); } });
$('#scores').addEventListener('input', (e) => { const t = e.target; if (t.dataset.oname != null) { S.opts[+t.dataset.oname].name = t.value; renderResult(); } });
$('#title').addEventListener('input', (e) => { S.title = e.target.value; renderADR(); });
$('#context').addEventListener('input', (e) => { S.context = e.target.value; renderADR(); });
const fname = () => `adr-${(S.title || 'decision').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}.md`;
const msg = (m, cls = 'good') => put($('#a-msg'), html`<span class="${cls}">${m}</span>`);
$('#dl').addEventListener('click', () => download(fname(), adr(S, S.opts, S.w), 'text/markdown'));
$('#cp').addEventListener('click', () => navigator.clipboard?.writeText(adr(S, S.opts, S.w)).then(() => msg('ADR copied.'), () => msg('Copy failed. Use Download.', 'bad')));
$('#share').addEventListener('click', () => {
  const url = `${location.origin}${location.pathname}#d=${enc()}`;
  history.replaceState(null, '', url);
  navigator.clipboard?.writeText(url).then(() => msg('Link copied. The decision is in the part after the #, which never reaches the server.'), () => msg('Copy the link from the address bar.'));
});

put($('#lede'), html`Architecture choices are trade-offs, so make the trade-offs explicit: say how much each quality matters, score the options, and see which wins, ${T('flip', 'where that flips')}, and how ${T('robust', 'robust')} it is. Then write it down as an ${T('adr', 'ADR')}.`);
all();

function GLOSSARY() {
  return {
    adr: { g: 'Practice', t: 'Architecture Decision Record (ADR)', d: 'A short document recording one decision: the context, the options, what was chosen and why, and the consequences. Kept in the repo, so future engineers know why things are the way they are.' },
    weighted: { g: 'Method', t: 'Weighted scoring', d: 'Score each option on each criterion, multiply by how much that criterion matters, and add up. Simple, transparent and easy to argue with, which is the point.' },
    flip: { g: 'Method', t: 'Sensitivity (where it flips)', d: 'How far an input has to move before the answer changes. If a small change in one weight flips the decision, that weight is where the real disagreement is.' },
    robust: { g: 'Method', t: 'Robustness', d: 'The share of reasonable alternative weightings that still pick the same winner. High means the decision doesn’t hinge on exact numbers; low means it does.' },
    tradeoff: { g: 'Practice', t: 'Trade-off', d: 'Gaining one quality by giving up another. Almost every architecture choice is one; pretending otherwise just hides which quality you gave up.' },
  };
}
