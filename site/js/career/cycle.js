// Cycle Count: 24 bins, 10 days, 3 counts a day. Errors creep in where nobody is looking.
// Count where the money is (ABC analysis), fix the records, and find out why they were wrong.
import { html, toHTML } from '../utils.js';

const NAMES = {
  A: ['Servo drive', 'Gearbox', 'PLC module', 'Hydraulic pump', 'Spindle motor', 'Encoder kit'],
  B: ['Bearing 6204', 'Shaft coupling', 'V-belt', 'Control relay', 'Prox sensor', 'Air filter', 'Seal kit', 'Hose assembly'],
  C: ['Hex bolt M8', 'Flat washer', 'Cotter pin', 'Zip tie', 'Pop rivet', 'Hex nut M6', 'O-ring', 'Spring pin', 'Wire nut',
    'Grease fitting', 'Set screw', 'Cable clip', 'Spacer', 'Lock washer', 'Shim', 'Label roll'],
};
const MIX = { A: 4, B: 6, C: 14 };
// v: unit value, q: starting quantity, p: daily chance of a new error (A moves most), e: error size in units
const SPEC = {
  A: { v: [180, 950], q: [8, 30], p: 0.3, e: [1, 2] },
  B: { v: [8, 40], q: [40, 150], p: 0.2, e: [1, 5] },
  C: { v: [0.05, 0.8], q: [300, 2000], p: 0.15, e: [2, 15] },
};
const CAUSES = ['mis-pick: shipped from the bin next door', 'scrap never reported', 'receiving keyed the wrong quantity',
  'unit of measure mix-up (each vs. box)', 'issued to a job but never scanned', 'returned to stock without a transaction', 'put away in the wrong bin'];
const DAYS = 10, PER_DAY = 3;
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);
const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
const each = (v) => (v >= 10 ? '$' + Math.round(v) : '$' + v.toFixed(2));
const sgn = (n) => (n > 0 ? `+${n}` : `${n}`);

function drift(b) {
  const n = ri(...SPEC[b.cls].e);
  b.tru = Math.max(0, b.tru + (Math.random() < 0.25 ? n : -n));
  b.cause = CAUSES[(Math.random() * CAUSES.length) | 0];
}
function makeBins() {
  const list = [];
  for (const cls of ['A', 'B', 'C']) {
    shuffle(NAMES[cls]).slice(0, MIX[cls]).forEach((name) => {
      const s = SPEC[cls], v = cls === 'C' ? Math.round(rnd(...s.v) * 100) / 100 : Math.round(rnd(...s.v)), q = ri(...s.q);
      list.push({ name, cls, v, sys: q, tru: q, start: q, counts: 0, last: 0, cause: '' });
    });
  }
  const bins = shuffle(list).map((b, k) => ({ ...b, no: String(k + 1).padStart(2, '0') }));
  bins.forEach((b) => { if (Math.random() < 0.3) drift(b); }); // errors that were there before you started
  return bins;
}

export default {
  id: 'cycle', title: 'Cycle Count', icon: '📦',
  tagline: 'The plant won’t shut down for a full inventory count. So you count a few bins every day, and you’d better pick the right ones.',
  howto: [
    'The warehouse has 24 bins. Each shows the item, its unit value, its ABC class, and what the system thinks is on the shelf.',
    'You get 10 days and 3 counts a day. Select up to 3 bins, then click Count. Counting shows the real quantity and fixes the record.',
    'Between days, errors creep in: mis-picks, unreported scrap, typos at receiving. You can’t see them until you count.',
    'At the end, every bin gets counted and you see how close the records were.',
  ],
  learned: [
    'Cycle counting checks a few locations every day instead of shutting everything down once a year to count it all. Errors get caught in days, not months.',
    'ABC analysis is the Pareto rule for inventory: a few A items hold most of the value, so they get counted often. Many cheap C items get counted rarely.',
    'Inventory record accuracy is the share of locations where the system matches the shelf. It’s the number that tells you whether anyone can trust the system.',
    'Correcting a count fixes one number. Finding the cause (a mis-pick, a missed scrap ticket, a unit mix-up) stops the next hundred.',
  ],
  start(root, finish) {
    const bins = makeBins(), hist = [], sel = new Set();
    let day = 1, used = 0, log = [], over = false, msg = '';
    const totalVal = bins.reduce((a, b) => a + b.tru * b.v, 0);
    const shareA = Math.round((100 * bins.filter((b) => b.cls === 'A').reduce((a, b) => a + b.tru * b.v, 0)) / totalVal);

    function results() {
      const err = bins.reduce((a, b) => a + Math.abs(b.tru - b.sys) * b.v, 0);
      const base = bins.reduce((a, b) => a + Math.abs(b.tru - b.start) * b.v, 0);
      const dollarPts = Math.round(60 * (base > 0 ? Math.max(0, 1 - err / base) : 1));
      const aCounts = hist.filter((c) => c.cls === 'A').length, cCounts = hist.filter((c) => c.cls === 'C').length;
      const bBins = bins.filter((b) => b.cls === 'B' && b.counts > 0).length;
      const pol = 0.5 * Math.min(1, aCounts / 12) + 0.3 * Math.min(1, bBins / MIX.B) 
        + 0.2 * Math.min(1, hist.length / 15) * (cCounts <= 4 ? 1 : Math.max(0, 1 - (cCounts - 4) / 8)); // no credit for “rarely” if you never count
      const ira = Math.round((100 * bins.filter((b) => b.sys === b.tru).length) / bins.length);
      return { err, base, dollarPts, polPts: Math.round(40 * pol), aCounts, cCounts, bBins, ira };
    }

    function tile(b, k) {
      const on = sel.has(k);
      return html`<button type="button" data-bin="${k}" aria-pressed="${on}" style="font:inherit;color:inherit;text-align:left;cursor:pointer;background:${on ? 'var(--card)' : 'var(--card-2)'};border:2px solid ${on ? 'var(--accent)' : 'var(--line)'};border-radius:8px;padding:6px 7px;display:flex;flex-direction:column;gap:2px;min-width:0">
        <span class="row" style="justify-content:space-between;gap:4px"><span class="mono small muted">#${b.no}</span><span class="tag ${b.cls === 'A' ? 'warn' : b.cls === 'B' ? 'good' : ''}">${b.cls}</span></span>
        <b class="small" style="overflow-wrap:anywhere">${b.name}</b>
        <span class="mono" style="font-size:11px">${each(b.v)}/ea · sys ${b.sys}</span>
        <span class="muted" style="font-size:11px">${b.last ? `counted day ${b.last}` : 'never counted'}</span>
      </button>`;
    }

    function render() {
      if (over) return renderEnd();
      const matched = hist.filter((c) => c.diff === 0).length, found = hist.reduce((a, c) => a + Math.abs(c.diff) * c.v, 0);
      const left = PER_DAY - used;
      root.innerHTML = toHTML(html`
        <div class="meter"><span>day <b>${day}/${DAYS}</b></span><span>counts left <b>${left}</b></span>
          <span>record accuracy <b>${hist.length ? Math.round((100 * matched) / hist.length) + '%' : '—'}</b></span><span>$ error corrected <b>${money(found)}</b></span></div>
        ${day === 1 ? html`<p class="small box" style="margin:0 0 10px">Hint: the ${MIX.A} A bins hold about ${shareA}% of the dollars. Count them often. C bins are cheap, so their errors barely move the dollar total.</p>` : ''}
        <div class="row" style="margin-bottom:12px">
          <button type="button" class="btn primary" data-count ${sel.size && left ? '' : 'disabled'}>Count ${sel.size || ''} selected</button>
          <button type="button" class="btn" data-next>${day < DAYS ? 'Next day →' : 'Finish: full wall-to-wall count →'}</button>
          ${msg ? html`<span class="small warn" data-msg>${msg}</span>` : ''}
        </div>
        ${log.length ? html`<div class="box feedback stack" style="margin-bottom:12px;gap:6px">${log.map((r) => html`<div class="small">
          <b>#${r.no} ${r.name}</b> <span class="tag">${r.cls}</span> system ${r.sys}, counted ${r.tru}:
          ${r.diff === 0 ? html`<span class="good">match.</span>` : html`<span class="bad">${sgn(r.diff)} (${money(Math.abs(r.diff) * r.v)})</span> <span class="muted">Root cause: ${r.cause}.</span>`}
        </div>`)}</div>` : ''}
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:6px">${bins.map(tile)}</div>`);
    }

    function renderEnd() {
      const r = results();
      const rows = [...bins].sort((a, b) => a.cls.localeCompare(b.cls) || Math.abs(b.tru - b.sys) * b.v - Math.abs(a.tru - a.sys) * a.v);
      root.innerHTML = toHTML(html`
        <div class="meter"><span>final record accuracy <b>${r.ira}%</b></span><span>$ error left <b>${money(r.err)}</b></span><span>if never counted <b>${money(r.base)}</b></span></div>
        <p class="small muted" style="margin:0 0 10px">The wall-to-wall count. System vs. what was really on the shelf.</p>
        <div style="overflow-x:auto"><table class="small mono" style="border-collapse:collapse;width:100%;min-width:420px">
          <tr class="muted"><th align="left">bin</th><th align="left">item</th><th>class</th><th>system</th><th>true</th><th>diff</th><th>$ error</th><th>counts</th></tr>
          ${rows.map((b) => { const d = b.tru - b.sys; return html`<tr style="border-top:1px solid var(--line)">
            <td>#${b.no}</td><td>${b.name}</td><td align="center">${b.cls}</td><td align="right">${b.sys}</td><td align="right">${b.tru}</td>
            <td align="right" class="${d ? 'bad' : 'good'}">${d ? sgn(d) : '0'}</td><td align="right">${d ? money(Math.abs(d) * b.v) : '—'}</td><td align="center">${b.counts}</td></tr>`; })}
        </table></div>
        <p class="small" style="margin:10px 0 0">Dollar accuracy ${r.dollarPts}/60 · counting policy ${r.polPts}/40 (A counts ${r.aCounts}, B bins covered ${r.bBins}/${MIX.B}, C counts ${r.cCounts})</p>
        <div class="row" style="margin-top:12px"><button type="button" class="btn primary" data-done>See results →</button></div>`);
    }

    function count() {
      if (!sel.size || used >= PER_DAY) return;
      log = [...sel].map((k) => {
        const b = bins[k], rec = { no: b.no, name: b.name, cls: b.cls, v: b.v, sys: b.sys, tru: b.tru, diff: b.tru - b.sys, cause: b.cause };
        hist.push(rec); b.sys = b.tru; b.counts++; b.last = day; b.cause = '';
        return rec;
      }).concat(log);
      used += sel.size; sel.clear(); msg = '';
      render();
    }
    function nextDay() {
      sel.clear(); msg = '';
      if (day >= DAYS) { over = true; render(); root.scrollIntoView?.({ block: 'start' }); return; }
      bins.forEach((b) => { if (Math.random() < SPEC[b.cls].p) drift(b); });
      day++; used = 0; log = [];
      render();
    }

    root.addEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.bin !== undefined) {
        const k = +b.dataset.bin; msg = '';
        if (sel.has(k)) sel.delete(k);
        else if (sel.size < PER_DAY - used) sel.add(k);
        else msg = used >= PER_DAY ? 'No counts left today. Click Next day.' : `Only ${PER_DAY - used} more today.`;
        render();
      } else if (b.dataset.count !== undefined) count();
      else if (b.dataset.next !== undefined) nextDay();
      else if (b.dataset.done !== undefined) {
        const r = results(), score = Math.max(0, r.dollarPts + r.polPts);
        finish({
          score, max: 100,
          verdict: r.ira >= 85 && r.polPts >= 30 ? 'The records match the shelves. Nobody has to shut down for a count.'
            : r.dollarPts >= 40 ? 'The expensive stuff is right. Mostly.' : 'The system says you have it. The shelf disagrees.',
          notes: [
            `Final record accuracy ${r.ira}%. Dollar error ${money(r.err)}, down from ${money(r.base)} if nobody had counted.`,
            `You counted A bins ${r.aCounts} times and C bins ${r.cCounts} times. ${r.aCounts >= 12 && r.cCounts <= 4 ? 'That’s ABC policy doing its job.' : 'ABC policy wants the first number much bigger than the second.'}`,
          ],
        });
      }
    }
    render();
    return () => root.removeEventListener('click', onClick);
  },
};
