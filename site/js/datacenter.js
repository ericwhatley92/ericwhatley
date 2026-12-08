// datacenter.js: the /datacenter page. Build, sign, spend, run the month; saved in this browser.
import { $, html, toHTML, store } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { MONTHS, RACK_KW, COOL_KW, GEN_KW, MAX_RACKS, PRICE, SLA, PROGRAMS, newGame, buy, accept, runMonth, load, freeRacks, forecast, monthlyCost, finalScore, assets, START_VALUE, fmtMins } from './datacenter/sim.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const KEY = 'dc:v1';
let G = store.get(KEY) ?? newGame();
let flash = '';
const save = () => store.set(KEY, G);
const $k = (n) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1000).toLocaleString()}k`);
const spareTxt = (s) => (s < 0 ? html`<b class="bad">short by ${-s}</b>` : s === 0 ? html`<b class="warn">N (no spare)</b>` : html`<b class="good">N+${s}</b>`);

function render() {
  const L = load(G), value = G.cash + assets(G) - START_VALUE, last = G.history.at(-1);
  put($('#status'), html`<span class="mono big">Month ${Math.min(G.month, MONTHS)} / ${MONTHS}</span>
    <span>Cash <b class="mono ${G.cash < 0 ? 'bad' : ''}">${$k(G.cash)}</b></span>
    <span>Value gained <b class="mono ${value < 0 ? 'bad' : 'good'}">${value >= 0 ? '+' : ''}${$k(value)}</b></span>
    <span>Reputation <b class="mono">${G.rep}</b></span>
    ${last ? html`<span>Last month <b class="mono ${last.uptime < 99.9 ? 'bad' : last.uptime < 100 ? 'warn' : 'good'}">${last.uptime.toFixed(3)}%</b> up</span>` : ''}`);
  const fc = !G.over && forecast(G);
  put($('#forecast'), fc ? html`<div class="pf-goal"><p><b>📡 Forecast for this month:</b> ${fc}</p></div>` : '');
  // the floor: 40 rack positions
  const cells = [];
  for (const c of G.contracts) for (let i = 0; i < c.racks; i++) cells.push(html`<i class="rk ${c.sla === '99.99' ? 'gold' : 'used'}" title="${c.name} · ${SLA[c.sla].label}"></i>`);
  for (let i = cells.length; i < G.racks; i++) cells.push(html`<i class="rk free" title="Built, empty"></i>`);
  for (let i = G.racks; i < MAX_RACKS; i++) cells.push(html`<i class="rk none" title="Empty floor space"></i>`);
  put($('#floor'), html`<div class="racks" aria-label="${G.racks} racks built, ${G.racks - freeRacks(G)} in use, ${MAX_RACKS} spaces">${cells}</div>
    <p class="small"><span class="lgd used"></span> in use (99.9%) <span class="lgd gold"></span> in use (99.99%) <span class="lgd free"></span> built, empty <span class="lgd none"></span> floor space</p>
    <p class="small">${G.racks} built · ${G.racks - freeRacks(G)} rented · ${freeRacks(G)} ready for customers</p>
    <div class="row">${G.racks >= MAX_RACKS
      ? html`<button type="button" class="btn btn-sm" data-buy="rack" aria-disabled="true" title="The floor is full: all ${MAX_RACKS} rack spaces are built. To grow from here, fill empty racks with 99.99% customers, who pay half again as much per rack, and stay up so they renew.">Floor full (${MAX_RACKS}/${MAX_RACKS})</button><span class="small muted">No space for more racks. Grow by earning more per rack instead.</span>`
      : html`<button type="button" class="btn btn-sm" data-buy="rack" ${G.over ? 'disabled' : ''}>Build a rack <span class="mins">${$k(PRICE.rack)}</span></button>`}</div>`);
  // power and cooling: the redundancy the player can see (broken generators are hidden until tested)
  const genNeed = Math.ceil(L / GEN_KW), coolNeed = Math.ceil(L / COOL_KW), coolHeat = Math.ceil(L / (COOL_KW * 0.75));
  put($('#power'), html`<p>IT load: <b class="mono">${L} kW</b> <span class="muted small">(${RACK_KW} kW per rented rack)</span></p>
    <div class="pc-row"><span>⚡ Utility feed</span><span class="mono">${G.utility} kW</span><span class="small ${L > G.utility * 0.85 ? 'warn' : 'muted'}">${Math.round((100 * L) / G.utility)}% used${G.utilityPending ? ` · +200 kW arriving in ${G.utilityPending} month${G.utilityPending > 1 ? 's' : ''}` : ''}</span>
      ${G.utilityPending
        ? html`<button type="button" class="btn btn-sm" data-buy="utility" aria-disabled="true" title="An upgrade is already on order. The utility can only do one at a time; it arrives in ${G.utilityPending} month${G.utilityPending > 1 ? 's' : ''}.">Upgrade on order <span class="mins">arrives in ${G.utilityPending} month${G.utilityPending > 1 ? 's' : ''}</span></button>`
        : html`<button type="button" class="btn btn-sm" data-buy="utility" ${G.over ? 'disabled' : ''}>Upgrade +200 kW <span class="mins">${$k(PRICE.utility)} · 2 months</span></button>`}</div>
    <div class="pc-row"><span>🔋 Generators</span><span class="mono">${G.generators} × ${GEN_KW} kW</span><span class="small">need ${genNeed} for an outage: ${spareTxt(G.generators - genNeed)}</span>
      <button type="button" class="btn btn-sm" data-buy="generator" ${G.over ? 'disabled' : ''}>Add a generator <span class="mins">${$k(PRICE.generator)}</span></button></div>
    <div class="pc-row"><span>❄️ Cooling units</span><span class="mono">${G.cooling} × ${COOL_KW} kW</span><span class="small">normal: ${spareTxt(G.cooling - coolNeed)} · heat wave: ${spareTxt(G.cooling - coolHeat)}</span>
      <button type="button" class="btn btn-sm" data-buy="cooling" ${G.over ? 'disabled' : ''}>Add a cooling unit <span class="mins">${$k(PRICE.cooling)}</span></button></div>
    <p class="small muted">${T('nplus1', 'N+1')}: one more unit than the load needs, so one can fail. Generators that haven’t been tested may not start.</p>`);
  // offers
  put($('#offers'), G.over ? '' : G.offers.length ? html`${G.offers.map((o) => html`<div class="offer">
      <div><b>${o.name}</b> <span class="muted small">wants ${o.racks} rack${o.racks > 1 ? 's' : ''} at ${T('sla', SLA[o.sla].label)}</span><br><span class="small">${$k(o.racks * o.price)} a month · ${o.racks * RACK_KW} kW</span></div>
      <button type="button" class="btn btn-sm ${o.sla === '99.99' ? 'primary' : ''}" data-accept="${o.id}">Sign</button></div>`)}
      <p class="small muted">Offers you don’t sign this month go elsewhere. Signing needs empty racks and spare utility power.</p>` : html`<p class="muted small">No new customers this month.</p>`);
  // operations and security
  put($('#ops'), html`${Object.entries(PROGRAMS).map(([k, p]) => html`<label class="prog ${G.programs[k] ? 'on' : ''}"><input type="checkbox" data-prog="${k}" ${G.programs[k] ? 'checked' : ''} ${G.over ? 'disabled' : ''}>
      <span><b>${p.name}</b> <span class="mono small">${$k(p.cost)}/month</span><br><span class="small muted">${p.d}</span></span></label>`)}
    <div class="row" style="margin-top:8px"><button type="button" class="btn btn-sm" data-buy="segment" ${G.segmented || G.over ? 'disabled' : ''}>${G.segmented ? '✓ Management network segmented' : html`Segment the management network <span class="mins">${$k(PRICE.segment)} once</span>`}</button></div>`);
  const c = monthlyCost(G), rev = G.contracts.reduce((a, x) => a + x.racks * x.price, 0);
  put($('#budget'), html`This month, if nothing goes wrong: revenue <b class="mono">${$k(rev)}</b> − power <span class="mono">${$k(c.power)}</span> (${T('pue', 'PUE')} ${c.pue.toFixed(2)}) − maintenance <span class="mono">${$k(c.maint)}</span> − staff <span class="mono">${$k(c.staff)}</span> − programs <span class="mono">${$k(c.programs)}</span> = <b class="mono ${rev - c.power - c.maint - c.staff - c.programs < 0 ? 'bad' : 'good'}">${$k(rev - c.power - c.maint - c.staff - c.programs)}</b>${flash ? html` <span class="bad">· ${flash}</span>` : ''}`);
  $('#run').disabled = G.over;
  $('#run').textContent = G.over ? 'Game over' : `Run month ${G.month} →`;
  renderReport();
  save();
}

function renderReport() {
  const r = G.log[0];
  if (G.over) return renderEnd();
  if (!r) { put($('#report'), html`<h2><span class="num mono">05</span>Last month</h2><p class="muted">Nothing yet. Make your choices above, then run the month.</p>`); return; }
  put($('#report'), html`<h2><span class="num mono">05</span>Month ${r.month}</h2>
    <ul class="events">${r.events.length ? r.events.map((e) => html`<li class="${e.cls}">${e.t}</li>`) : html`<li class="good">A quiet month. Nothing broke.</li>`}</ul>
    <p class="small">Downtime <b class="mono ${r.downtime ? 'bad' : 'good'}">${r.downtime ? fmtMins(r.downtime) : 'none'}</b> · uptime ${r.uptime.toFixed(3)}% · revenue ${$k(r.revenue)} · costs ${$k(r.costs)}${r.credits ? html` · <span class="bad">SLA credits ${$k(r.credits)}</span>` : ''} · <b>profit ${$k(r.profit)}</b></p>
    ${spark()}`);
}
function spark() {
  const h = G.history; if (h.length < 2) return '';
  const vals = h.map((x) => x.cash), min = Math.min(...vals, 0), max = Math.max(...vals), W = 300, H = 50;
  const pts = h.map((x, i) => `${(i / (MONTHS - 1)) * W},${H - ((x.cash - min) / (max - min || 1)) * H}`).join(' ');
  return html`<p class="small muted">Cash by month</p><svg class="spark" viewBox="0 0 ${W} ${H + 4}" role="img" aria-label="Cash over time"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2"></polyline></svg>`;
}
function renderEnd() {
  const s = finalScore(G), best = Math.max(store.get('dc:best', 0), s.score);
  store.set('dc:best', best);
  const verdict = s.bankrupt ? ['💸 Bankrupt.', 'The money ran out before the two years did. Capacity you can’t pay for is a risk too.']
    : s.up >= 99.95 && s.profit > 1_000_000 ? ['🏆 A data center people trust.', 'Profitable, and up when it mattered. Redundancy and the boring security programs paid for themselves.']
    : s.profit > 500_000 ? ['✅ A going concern.', 'You made money. The outages show where the next dollar should have gone.']
    : ['⚠ It survived.', 'Two years done, not much to show for it. Customers stay for reliability, and reliability costs up front.'];
  put($('#report'), html`<h2><span class="num mono">05</span>Two years in</h2>
    <p class="verdict2"><b>${verdict[0]}</b> ${verdict[1]}</p>
    <div class="pf-stats">
      <div class="stat"><b class="mono ${s.profit < 0 ? 'bad' : 'good'}">${s.profit >= 0 ? '+' : ''}${$k(s.profit)}</b><span>company value gained</span></div>
      <div class="stat"><b class="mono">${s.up.toFixed(3)}%</b><span>average uptime (${s.nines} nines)</span></div>
      <div class="stat"><b class="mono">${G.contracts.length}</b><span>customers at the end</span></div>
      <div class="stat"><b class="mono">${s.score}</b><span>score · best ${best}</span></div>
    </div>
    ${spark()}
    <details class="small"><summary>Every month</summary><ul class="events">${[...G.log].reverse().map((r) => html`<li><b>Month ${r.month}</b>: ${r.events.map((e) => e.t).join(' ') || 'quiet'} <span class="muted">(${r.downtime ? fmtMins(r.downtime) + ' down' : 'no downtime'}, profit ${$k(r.profit)})</span></li>`)}</ul></details>
    <div class="row"><button type="button" class="btn primary" id="again">Play again</button></div>`);
  $('#again').addEventListener('click', () => { G = newGame(); flash = ''; render(); scrollTo({ top: 0, behavior: 'smooth' }); });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.buy) { flash = buy(G, b.dataset.buy) ?? ''; render(); } // a refused purchase says why in the budget line
  if (b.dataset.accept) { flash = accept(G, b.dataset.accept) ?? ''; render(); }
});
$('#ops').addEventListener('change', (e) => { const k = e.target.dataset.prog; if (k) { G.programs[k] = e.target.checked; render(); } });
$('#run').addEventListener('click', () => {
  flash = '';
  runMonth(G); render();
  $('#report').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
$('#newgame').addEventListener('click', () => { if (G.month === 1 || confirm('Start over? This game is lost.')) { G = newGame(); flash = ''; render(); } });

put($('#lede'), html`You run a small colocation data center for two years. Build racks, sign customers, keep the power on and the servers cool, and decide how much of the budget goes to security. Plan for ${T('nplus1', 'N+1')}, read the forecast, and watch your ${T('sla', 'SLAs')}.`);
render();

function GLOSSARY() {
  return {
    nplus1: { g: 'Reliability', t: 'N+1 redundancy', d: 'N is how many units the load needs; N+1 is one spare, so any single unit can fail without an outage. Bigger sites use 2N: a complete second copy.' },
    sla: { g: 'Business', t: 'SLA', d: 'A service level agreement: a promise of uptime, with credits (money back) when you miss it. 99.9% allows about 43 minutes of downtime a month; 99.99% about 4.' },
    pue: { g: 'Efficiency', t: 'PUE', d: 'Power usage effectiveness: total facility power divided by IT power. 1.0 would be perfect; cooling and losses push real sites to 1.2–1.6. Overloaded cooling works harder and pushes it up.' },
    ups: { g: 'Reliability', t: 'Generators and UPS', d: 'When the grid fails, batteries (UPS) carry the load for minutes while generators start. A generator that doesn’t start turns a grid blip into an outage.' },
    ransom: { g: 'Security', t: 'Ransomware', d: 'Attackers encrypt systems and demand payment. For a hosting provider, the management network is the crown jewels. Immutable backups decide whether recovery takes hours or weeks.' },
  };
}
