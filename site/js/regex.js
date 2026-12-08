// regex.js: the /regex page. Live matching runs in a worker with a time limit; the explainer and
// backtracking checker come from our own parser in regex/parse.js.
import { $, $$, html, toHTML } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { parseRegex, explain, analyze } from './regex/parse.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };

// ── a worker we can kill: JavaScript can't interrupt a running regex, but it can terminate a thread
class Runner {
  constructor() { this.n = 0; this.spawn(); }
  spawn() { this.w = new Worker('/js/regex/worker.js'); }
  run(msg, timeout) {
    const id = ++this.n;
    return new Promise((resolve) => {
      const done = (r) => { clearTimeout(t); this.w.removeEventListener('message', on); resolve(r); };
      const on = (e) => { if (e.data.id === id) done(e.data); };
      const t = setTimeout(() => { this.w.terminate(); this.spawn(); done({ ok: false, timeout: true }); }, timeout);
      this.w.addEventListener('message', on);
      this.w.postMessage({ ...msg, id });
    });
  }
  kill() { this.w.terminate(); this.spawn(); }
}
const live = new Runner(), bench = new Runner();

const PRESETS = [
  { name: 'Dates', p: '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})', f: 'g', r: '$<month>/$<day>/$<year>',
    t: 'Deployed 2026-11-30, rolled back 2026-12-01.\nNext change window: 2026-12-09.\nNot a date: 2026-1-5' },
  { name: 'Log lines', p: '^(\\S+) \\[(\\w+)\\] (.*)$', f: 'gm', r: '',
    t: '09:14:02 [INFO] backup finished in 41s\n09:15:30 [WARN] disk /var at 81%\n09:15:31 [ERROR] payment-api: upstream timeout\n09:16:00 [INFO] retry succeeded' },
  { name: 'Email (naive)', p: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', f: 'g', r: '',
    t: 'Contact avery@example.com or ops+alerts@example.org.\nThese shouldn’t count: not-an-email@, @nobody.com, a@b' },
  { name: 'IPv4 (too loose)', p: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', f: 'g', r: '',
    t: 'gateway 10.0.4.17, printer 192.168.1.40\nbogus 999.999.999.999 and 1.2.3' },
  { name: 'Password rule', p: '^(?=.*\\d)(?=.*[a-z])(?=.*[A-Z]).{12,}$', f: 'gm', r: '',
    t: 'Summer2026\ncorrect horse battery staple\nCorrectHorse4Battery\nTr0ub4dor&3' },
  { name: '💣 nested loop', p: '^(a+)+$', f: '', r: '', t: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!' },
  { name: '💣 search box', p: '^(\\w+\\s?)*$', f: '', r: '', t: 'show me every open incident from last week please!' },
  { name: '✅ search box, fixed', p: '^\\w+(?:\\s\\w+)*$', f: '', r: '', t: 'show me every open incident from last week please!' },
];
const FLAGS = [['g', 'global: find every match, not just the first'], ['i', 'ignore case'], ['m', 'multiline: ^ and $ match at each line'], ['s', 'dotAll: . also matches line breaks'], ['u', 'unicode: full Unicode, enables \\p{…}']];
const S = { p: '', f: 'g', t: '', r: '', ast: null, valid: false };

put($('#flags'), html`${FLAGS.map(([k, d]) => html`<button type="button" class="flag" data-f="${k}" aria-pressed="false" title="${d}">${k}</button>`)}`);
put($('#presets'), html`<span class="small muted">Try:</span>${PRESETS.map((p, i) => html`<button type="button" class="btn btn-sm" data-preset="${i}">${p.name}</button>`)}`);

function load(i) {
  const p = PRESETS[i];
  Object.assign(S, { p: p.p, f: p.f, t: p.t, r: p.r });
  $('#pat').value = p.p; $('#txt').value = p.t; $('#rep').value = p.r;
  update();
}

// ── everything that depends on the pattern
function update() {
  $$('.flag').forEach((b) => b.setAttribute('aria-pressed', S.f.includes(b.dataset.f)));
  try { new RegExp(S.p, S.f); S.valid = true; } catch (e) {
    S.valid = false; S.ast = null;
    put($('#pat-err'), html`<p class="bad">✗ ${e.message.replace(/^Invalid regular expression: /, '')}</p>`);
    put($('#explain'), html`<p class="muted">Fix the pattern to see the breakdown.</p>`); put($('#redos'), '');
    put($('#hl'), ''); put($('#m-table'), ''); put($('#rep-out'), ''); $('#m-count').textContent = '';
    return;
  }
  put($('#pat-err'), '');
  try { S.ast = parseRegex(S.p).ast; } catch { S.ast = null; }
  renderExplain(); renderRedos(); match();
}

function renderExplain() {
  if (!S.p) { put($('#explain'), html`<p class="muted">An empty pattern matches the empty string everywhere.</p>`); return; }
  if (!S.ast) { put($('#explain'), html`<p class="muted">This pattern is valid, but it uses syntax this explainer doesn’t know yet.</p>`); return; }
  const tree = explain(S.ast, S.p, S.f);
  const li = (n) => html`<li><code class="frag">${n.src}</code> <span>${n.text}</span>${n.kids.length ? html`<ul>${n.kids.map(li)}</ul>` : ''}</li>`;
  put($('#explain'), html`<ul class="xtree">${li(tree)}</ul>`);
}

// ── live matching (in the worker, with a time limit)
let seq = 0, timer = 0;
const soon = () => { clearTimeout(timer); timer = setTimeout(match, 120); };
async function match() {
  if (!S.valid) return;
  const my = ++seq;
  const r = await live.run({ kind: 'match', pattern: S.p, flags: S.f, text: S.t, replace: S.r || null }, 400);
  if (my !== seq) return;
  if (r.timeout) {
    $('#m-count').textContent = '';
    put($('#hl'), html`<div class="err"><p class="bad"><b>⏱ Gave up after 0.4 seconds.</b></p><p>This pattern is backtracking catastrophically on this text. The worker running it was killed, so the page is fine. A server without a time limit would have one CPU core stuck on this request, and an attacker can send more. Step 05 explains why.</p></div>`);
    put($('#m-table'), ''); put($('#rep-out'), '');
    return;
  }
  if (!r.ok) { put($('#hl'), html`<p class="bad">${r.error}</p>`); return; }
  $('#m-count').textContent = `${r.matches.length}${r.capped ? '+' : ''} match${r.matches.length === 1 ? '' : 'es'} · ${r.ms < 1 ? '<1' : r.ms.toFixed(0)} ms`;
  paint(r.matches);
  table(r.matches);
  put($('#rep-out'), r.replaced != null ? html`<p class="small muted" style="margin:12px 0 4px">After replacing:</p><pre class="code-out">${r.replaced}</pre>` : '');
}

// paint the text: each character gets its match and its innermost group (nested groups always have
// higher numbers than their parents, so painting in number order leaves the innermost on top)
function paint(ms) {
  const text = S.t, n = text.length;
  if (!ms.length) { put($('#hl'), html`<span class="muted">${n ? text : '(no text)'}</span><p class="small muted" style="margin:8px 0 0">No matches.</p>`); return; }
  const mi = new Int32Array(n).fill(-1), gi = new Int32Array(n), zero = new Map();
  ms.forEach((m, k) => {
    if (m.end === m.index) { zero.set(m.index, k); return; }
    for (let p = m.index; p < m.end; p++) mi[p] = k;
    m.groups.forEach((g, j) => { if (g.span) for (let p = g.span[0]; p < g.span[1]; p++) gi[p] = j + 1; });
  });
  const out = [];
  let i = 0;
  while (i <= n) {
    if (zero.has(i)) out.push(html`<span class="zero" title="empty match at ${i}"></span>`);
    if (i === n) break;
    let j = i + 1;
    while (j < n && mi[j] === mi[i] && gi[j] === gi[i] && !zero.has(j)) j++;
    const seg = text.slice(i, j);
    out.push(mi[i] < 0 ? seg : html`<mark class="m${mi[i] % 2}${gi[i] ? ` g${((gi[i] - 1) % 6) + 1}` : ''}">${seg}</mark>`);
    i = j;
  }
  put($('#hl'), html`${out}`);
}

function groupNames() {
  const names = {};
  const walk = (n) => {
    if (!n) return;
    if (n.t === 'group' && n.idx) names[n.idx] = n.name;
    (n.alts ?? n.items ?? (n.body ? [n.body] : [])).forEach(walk);
  };
  walk(S.ast);
  return names;
}
function table(ms) {
  if (!ms.length) { put($('#m-table'), ''); return; }
  const names = groupNames(), ng = ms[0].groups.length;
  put($('#m-table'), html`<div class="mtab"><table>
    <thead><tr><th>#</th><th>match</th><th>at</th>${Array.from({ length: ng }, (_, j) => html`<th><span class="gk g${(j % 6) + 1}"></span>${names[j + 1] ?? `$${j + 1}`}</th>`)}</tr></thead>
    <tbody>${ms.slice(0, 50).map((m, k) => html`<tr><td>${k + 1}</td><td class="mono">${vis(m.text)}</td><td class="mono">${m.index}</td>${m.groups.map((g) => html`<td class="mono">${g.text == null ? html`<span class="muted">—</span>` : vis(g.text)}</td>`)}</tr>`)}</tbody>
  </table>${ms.length > 50 ? html`<p class="small muted">Showing 50 of ${ms.length}.</p>` : ''}</div>`);
}
const vis = (s) => s === '' ? '(empty)' : s.replace(/\n/g, '↵').replace(/\t/g, '⇥');

// ── the backtracking check
function renderRedos() {
  if (!S.ast) { put($('#redos'), html`<p class="muted">The checker needs the parsed pattern.</p>`); return; }
  const { findings, note } = analyze(S.ast, S.p, S.f);
  const exp = findings.filter((x) => x.level === 'exp'), poly = findings.filter((x) => x.level === 'poly');
  if (!findings.length) {
    put($('#redos'), html`<p class="good"><b>✓ No catastrophic backtracking found.</b></p>
      <p class="small">No loop here can split the same text more than one way, so a failed match gives up in time proportional to the input. ${note}</p>
      <p class="small muted">This is a heuristic check of the classic patterns, not a proof. Long inputs still deserve a length limit.</p>`);
    return;
  }
  const f = exp[0] ?? poly[0];
  put($('#redos'), html`
    ${exp.length ? html`<p class="bad"><b>💣 Catastrophic backtracking.</b></p>` : html`<p class="warn"><b>⚠ Slow on long input.</b></p>`}
    ${findings.map((x) => html`<div class="finding ${x.level}">
      <code class="frag">${x.frag}</code>
      ${x.level === 'exp'
        ? (x.why === 'alts'
          ? html`<p class="small">Two alternatives inside this loop can both match <code>${vis(x.sample)}</code>. Every character can go either way, so a string of n characters has about 2ⁿ ways to try before a failure is certain.</p>`
          : html`<p class="small">The loop can split <code>${vis(x.sample)}</code> into iterations more than one way (for example as one piece or as several). Each extra character doubles the number of splits to try when the match fails.</p>`)
        : html`<p class="small">Two loops in a row can both take <code>${vis(x.sample)}</code>, so a failing match tries every way to divide the text between them. That’s quadratic: fine for short input, painful at tens of thousands of characters.</p>`}
    </div>`)}
    <p class="small">Attack input: <code class="mono">${f.prefix ? vis(f.prefix) : ''}${vis(f.pump)}${vis(f.pump)}${vis(f.pump)}…</code> followed by a character that makes the match fail.</p>
    <div class="row"><button type="button" class="btn primary btn-sm" id="attack">Run the attack, safely</button><button type="button" class="btn btn-sm" id="stop" hidden>Stop</button></div>
    <div id="bench"></div>
    <p class="small muted">Fixes: rewrite so each character has exactly one way to match (compare the “fixed” preset), cap input length before matching, or use an engine that can’t backtrack, like ${T('re2', 'RE2')}.</p>`);
  $('#attack').addEventListener('click', () => attack(f));
  $('#stop').addEventListener('click', () => { stopped = true; bench.kill(); });
}

let stopped = false;
async function attack(f) {
  stopped = false;
  $('#attack').disabled = true; $('#stop').hidden = false;
  const re = new RegExp(S.p, S.f.replace(/[gy]/g, ''));
  const small = f.level === 'exp' ? 8 : 50;
  // find a last character that makes the whole match fail (that's what forces the full search)
  const suffix = ['!', '#', ' ', '\n', '0', 'a', '-', '@', '.', 'Z'].find((c) => !re.test(f.prefix + f.pump.repeat(small) + c) && !re.test(f.prefix + f.pump.repeat(small + 1) + c));
  if (suffix == null) {
    put($('#bench'), html`<p class="small">Couldn’t build an input that makes this pattern fail, so the slow path may never be reached in practice.</p>`);
    $('#attack').disabled = false; $('#stop').hidden = true; return;
  }
  const sizes = f.level === 'exp' ? [12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34] : [1000, 2000, 4000, 8000, 16000, 32000, 64000];
  const rows = [];
  const draw = (pending) => {
    const max = Math.max(1, ...rows.map((r) => r.ms ?? 1500));
    put($('#bench'), html`<table class="benchtab"><tbody>${rows.map((r) => html`<tr><td class="mono">${r.n.toLocaleString()} chars</td><td class="barcell"><span class="hbar ${r.ms == null ? 'dead' : ''}" style="width:${Math.max(1, ((r.ms ?? max) / max) * 100)}%"></span></td><td class="mono">${r.ms == null ? 'killed' : fmtMs(r.ms)}</td></tr>`)}</tbody></table>
      ${pending ? html`<p class="small muted">Running ${pending.toLocaleString()} characters…</p>` : ''}`);
  };
  for (const n of sizes) {
    if (stopped) break;
    draw(n);
    const r = await bench.run({ kind: 'time', pattern: S.p, flags: S.f, text: f.prefix + f.pump.repeat(n) + suffix }, 2500);
    if (stopped) break;
    rows.push({ n, ms: r.timeout ? null : r.ms });
    if (r.timeout || r.ms > 1200) break;
  }
  draw(0);
  const good = rows.filter((r) => r.ms != null && r.ms > 2);
  let verdict = '';
  if (good.length >= 2) {
    const a = good.at(-2), b = good.at(-1), per = (b.ms / a.ms) ** (1 / (b.n - a.n));
    if (f.level === 'exp' && per > 1.2) {
      const at = (n) => b.ms * per ** (n - b.n);
      verdict = html`<p class="small"><b>Each extra character multiplies the time by about ${per.toFixed(2)}.</b> At that rate, ${b.n + 10} characters would take ${fmtMs(at(b.n + 10))}, and a ${b.n + 30}-character search would take ${fmtMs(at(b.n + 30))}. One request, one stuck CPU.</p>`;
    } else if (f.level === 'poly') verdict = html`<p class="small">Doubling the input multiplies the time by about ${(b.ms / a.ms).toFixed(1)}×. Quadratic, not exponential: limit input size and it’s manageable.</p>`;
  }
  if (rows.at(-1)?.ms == null && !stopped) verdict = html`${verdict}<p class="small bad">The last run hit the 2.5-second limit and the worker was killed. Without that limit, it would still be running.</p>`;
  if (verdict) $('#bench').insertAdjacentHTML('beforeend', toHTML(verdict));
  if (stopped) $('#bench').insertAdjacentHTML('beforeend', toHTML(html`<p class="small muted">Stopped.</p>`));
  $('#attack').disabled = false; $('#stop').hidden = true;
}
function fmtMs(ms) {
  const s = ms / 1000;
  if (ms < 1) return '<1 ms';
  if (s < 1) return `${ms.toFixed(0)} ms`;
  if (s < 120) return `${s.toFixed(1)} s`;
  if (s < 7200) return `${(s / 60).toFixed(0)} minutes`;
  if (s < 172800) return `${(s / 3600).toFixed(0)} hours`;
  const y = s / 31_557_600;
  if (y < 2) return `${(s / 86400).toFixed(0)} days`;
  if (y > 1.4e10) return 'longer than the age of the universe';
  return `${y < 1000 ? y.toFixed(0) : y.toExponential(1)} years`;
}

// ── controls
$('#pat').addEventListener('input', (e) => { S.p = e.target.value; clearTimeout(timer); timer = setTimeout(update, 150); });
$('#txt').addEventListener('input', (e) => { S.t = e.target.value; soon(); });
$('#rep').addEventListener('input', (e) => { S.r = e.target.value; soon(); });
$('#flags').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  S.f = S.f.includes(b.dataset.f) ? S.f.replace(b.dataset.f, '') : S.f + b.dataset.f;
  update();
});
$('#presets').addEventListener('click', (e) => { const b = e.target.closest('[data-preset]'); if (b) load(+b.dataset.preset); });

put($('#lede'), html`Type a ${T('regex', 'regular expression')} and some text. You’ll see every match with its ${T('group', 'groups')} highlighted, the pattern read back in plain English, and whether it can be made to ${T('backtrack', 'backtrack')} so badly that one request freezes a server. That last one has a name: ${T('redos', 'ReDoS')}.`);
load(0);

function GLOSSARY() {
  return {
    regex: { g: 'Basics', t: 'Regular expression', d: 'A tiny language for describing text patterns: “four digits, a dash, two digits”. Built into almost every programming language, editor and log tool.' },
    group: { g: 'Basics', t: 'Capture group', d: 'Parentheses that remember what they matched, so you can pull out the year from a date or reuse it in a replacement. (?:…) groups without capturing; (?<name>…) gives the group a name.' },
    lookahead: { g: 'Basics', t: 'Lookahead', d: '(?=…) checks that something comes next without consuming it. Several lookaheads at the start can test “has a digit” and “has a capital” at the same position.' },
    lazy: { g: 'Basics', t: 'Greedy and lazy', d: 'By default * and + take as much as they can, then give back. Adding ? (*?, +?) makes them take as little as possible. ".*" on a line with two quoted words matches from the first quote to the last.' },
    flags: { g: 'Basics', t: 'Flags', d: 'Letters after the pattern that change how it runs: g finds all matches, i ignores case, m makes ^ and $ work per line, s lets . match line breaks, u turns on full Unicode.' },
    backtrack: { g: 'Performance', t: 'Backtracking', d: 'When part of a match fails, the engine goes back to the last choice it made (how many characters a loop took, which alternative it picked) and tries the next option. Usually cheap; sometimes it explodes.' },
    redos: { g: 'Security', t: 'ReDoS', d: 'Regular-expression denial of service: input crafted so a backtracking regex takes exponential time. One small request can pin a CPU core for minutes. It has taken down real production services.' },
    re2: { g: 'Security', t: 'RE2 and linear-time engines', d: 'Regex engines built so matching time grows only in proportion to the input, at the cost of a few features like backreferences. Go and Rust use this approach by default.' },
  };
}
