// json.js: the /json page. One input, four tools. Everything stays in this tab.
import { $, $$, html, toHTML } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { parse, stringify, inferSchema, diff, query, PathError } from './json/tools.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };

const SAMPLE = {
  team: 'platform',
  updated: '2026-11-30T14:05:00Z',
  owner: { name: 'Avery Example', email: 'avery@example.com' },
  services: [
    { id: 1, name: 'gateway', public: true, replicas: 3, ports: [{ port: 443, proto: 'tcp' }], tags: ['edge'] },
    { id: 2, name: 'orders', public: false, replicas: 2, ports: [{ port: 8080, proto: 'tcp' }], tags: [] },
    { id: 3, name: 'status-page', public: true, replicas: 1, ports: [{ port: 443, proto: 'tcp' }], tags: ['edge', 'static'] },
    { id: 4, name: 'metrics', public: false, replicas: 1, ports: [{ port: 9090, proto: 'tcp' }, { port: 9091, proto: 'udp' }], tags: ['internal'], notes: null },
  ],
};
const GOOD = JSON.stringify(SAMPLE, null, 2);
const BAD = `{
  // services owned by the platform team
  'team': "platform",
  "updated": "2026-11-30T14:05:00Z",
  owner: { "name": "Avery Example", "email": "avery@example.com" },
  "services": [
    { "id": 1, "name": "gateway", "public": True, "replicas": 03 },
    { "id": 2, "name": "orders" "public": false, "replicas": 2, },
  ],
}`;
const B_SAMPLE = (() => {
  const b = structuredClone(SAMPLE);
  b.services.reverse();
  b.services.find((s) => s.id === 1).replicas = '3';
  b.services.find((s) => s.id === 3).replicas = 2;
  b.services = b.services.filter((s) => s.id !== 4);
  b.services.push({ id: 5, name: 'search', public: false, replicas: 2, ports: [{ port: 9200, proto: 'tcp' }], tags: [] });
  b.updated = '2026-12-07T09:12:00Z';
  return JSON.stringify(b, null, 2);
})();

const S = { tab: 'fmt', indent: 2, sort: false, doc: null, err: null, b: null, bErr: null };
const ta = $('#a'), tb = $('#b');

// ── parsing + status
function readA() {
  try { const r = parse(ta.value); S.doc = r; S.err = null; } catch (e) { S.doc = null; S.err = e; }
}
function errView(e, which) {
  const caret = ' '.repeat(Math.max(0, e.col - 1)) + '^';
  return html`<div class="err">
    <p class="bad"><b>✗ Not valid JSON</b> <span class="mono">line ${e.line}, column ${e.col}</span></p>
    <p>${e.message}</p>
    <pre class="excerpt">${e.text.length > 160 ? e.text.slice(Math.max(0, e.col - 80), e.col + 80) : e.text}\n<span class="bad">${e.text.length > 160 ? caret.slice(Math.max(0, e.col - 80)) : caret}</span></pre>
    <button type="button" class="btn btn-sm" data-jump="${which}">Jump to it</button>
  </div>`;
}
function warnView(ws) {
  return ws.length ? html`<ul class="warns">${ws.map((w) => html`<li><span class="warn">⚠ line ${w.line}:${w.col}</span> ${w.msg}</li>`)}</ul>` : '';
}
function renderStatus() {
  if (S.err) { put($('#status'), errView(S.err, 'a')); return; }
  const v = S.doc.value, kind = Array.isArray(v) ? `an array of ${v.length}` : v && typeof v === 'object' ? `an object with ${Object.keys(v).length} key${Object.keys(v).length === 1 ? '' : 's'}` : `a ${v === null ? 'null' : typeof v}`;
  put($('#status'), html`<p class="good"><b>✓ Valid JSON</b> <span class="muted">· ${kind} · ${count(v)} values · ${depth(v)} levels deep</span></p>${warnView(S.doc.warnings)}`);
}
const count = (v) => Array.isArray(v) ? 1 + v.reduce((s, x) => s + count(x), 0) : v && typeof v === 'object' ? 1 + Object.values(v).reduce((s, x) => s + count(x), 0) : 1;
const depth = (v) => Array.isArray(v) ? 1 + Math.max(0, ...v.map(depth)) : v && typeof v === 'object' ? 1 + Math.max(0, ...Object.values(v).map(depth)) : 0;
const bytes = (s) => new TextEncoder().encode(s).length;
const kb = (n) => n < 1024 ? `${n} bytes` : `${(n / 1024).toFixed(1)} KB`;

// ── the four tools
function renderFmt() {
  if (!S.doc) { $('#o-fmt').textContent = '(fix the error first)'; $('#sizes').textContent = ''; return; }
  const out = stringify(S.doc.value, { indent: S.indent, sort: S.sort });
  $('#o-fmt').textContent = out;
  const a = bytes(ta.value), b = bytes(out), d = b - a;
  $('#sizes').textContent = `${kb(a)} in, ${kb(b)} out (${d <= 0 ? `${kb(-d)} smaller` : `${kb(d)} bigger`}).${S.indent === 0 ? ' Minified: no whitespace at all, which is what goes over the wire.' : ''}`;
}
function renderSchema() {
  if (!S.doc) { $('#o-schema').textContent = '(fix the error first)'; put($('#schema-note'), ''); return; }
  $('#o-schema').textContent = JSON.stringify(inferSchema(S.doc.value), null, 2);
  put($('#schema-note'), html`A ${T('schema', 'JSON Schema')} guessed from this one sample. Keys that appear in every item become <span class="mono">required</span>, mixed types become a list, and strings that look like dates, emails, URLs or UUIDs get a <span class="mono">format</span>. A sample can’t tell you everything: check the guesses before you enforce them.`);
}
function readB() {
  try { S.b = parse(tb.value); S.bErr = null; } catch (e) { S.b = null; S.bErr = e; }
}
function renderDiff() {
  readB();
  put($('#b-status'), S.bErr ? errView(S.bErr, 'b') : '');
  put($('#diff-note'), html`A ${T('sdiff', 'structural diff')}: it compares values, so key order and whitespace never count. Arrays whose items all have an <span class="mono">id</span> are matched by id.`);
  if (!S.doc || !S.b) { put($('#o-diff'), S.doc ? '' : html`<li class="muted">Fix document A first.</li>`); return; }
  const d = diff(S.doc.value, S.b.value);
  const short = (v) => { const s = JSON.stringify(v); return s.length > 70 ? `${s.slice(0, 67)}…` : s; };
  const ICON = { add: ['+', 'good', 'added'], remove: ['−', 'bad', 'removed'], change: ['~', 'warn', 'changed'], type: ['!', 'bad', 'type changed'], order: ['↕', 'muted', 'reordered'] };
  put($('#o-diff'), d.length ? html`<li class="muted small">${d.length} difference${d.length > 1 ? 's' : ''}</li>${d.map((x) => {
    const [ic, cls, word] = ICON[x.op];
    return html`<li class="d-${x.op}"><span class="mono ${cls} ic">${ic}</span><span><b class="mono">${x.path}</b> <span class="muted">${word}</span>
      ${x.op === 'add' ? html`<br><span class="mono small">${short(x.to)}</span>` : ''}
      ${x.op === 'remove' ? html`<br><span class="mono small">${short(x.from)}</span>` : ''}
      ${x.op === 'change' || x.op === 'type' ? html`<br><span class="mono small">${short(x.from)} → ${short(x.to)}</span>` : ''}
      ${x.op === 'type' ? html`<br><span class="small bad">${typeName(x.from)} became ${typeName(x.to)}. Code that did math on it will now do string things.</span>` : ''}
      ${x.op === 'order' ? html`<br><span class="small muted">Same items, different order. Only matters if order means something.</span>` : ''}</span></li>`;
  })}` : html`<li class="good"><b>No differences.</b> <span class="muted">Same meaning, even if the text looks different.</span></li>`);
}
const typeName = (v) => v === null ? 'null' : Array.isArray(v) ? 'an array' : typeof v === 'object' ? 'an object' : `a ${typeof v}`;

const QEX = ['$.services[*].name', '$..port', '$.services[?(@.public)].name', '$.services[?(@.replicas < 2)]', '$.services[-1].tags', '$.owner.email', "$.services[?(@.tags[0] == 'edge')].name"];
function renderQuery() {
  if (!S.doc) { put($('#q-status'), html`<span class="muted">Fix the error first.</span>`); put($('#o-query'), ''); return; }
  try {
    const r = query(S.doc.value, $('#q').value);
    put($('#q-status'), html`<span class="${r.length ? 'good' : 'muted'}">${r.length} match${r.length === 1 ? '' : 'es'}</span>`);
    put($('#o-query'), html`${r.slice(0, 200).map((m) => html`<li><span class="mono small muted">${m.path}</span><pre class="code-out mini">${JSON.stringify(m.value, null, 2)}</pre></li>`)}${r.length > 200 ? html`<li class="muted">…and ${r.length - 200} more</li>` : ''}`);
  } catch (e) {
    if (!(e instanceof PathError)) throw e;
    put($('#q-status'), html`<span class="bad">${e.message}</span>`); put($('#o-query'), '');
  }
}

const RENDER = { fmt: renderFmt, schema: renderSchema, diff: renderDiff, query: renderQuery };
function run() { readA(); renderStatus(); RENDER[S.tab](); }
let timer = 0;
const soon = () => { clearTimeout(timer); timer = setTimeout(run, ta.value.length > 200_000 ? 400 : 120); };

// ── tabs (arrow keys move between them, per the ARIA tabs pattern)
const tabs = $$('[role=tab]');
function select(tab, focus) {
  tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(`#${t.getAttribute('aria-controls')}`).hidden = !on; });
  S.tab = tab.id.slice(2);
  if (focus) tab.focus();
  RENDER[S.tab]();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t));
  t.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
  });
});

// ── controls
ta.addEventListener('input', soon);
tb.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(renderDiff, 120); });
$('#s-good').addEventListener('click', () => { ta.value = GOOD; run(); });
$('#s-bad').addEventListener('click', () => { ta.value = BAD; run(); });
$('#s-clear').addEventListener('click', () => { ta.value = ''; run(); ta.focus(); });
$$('[name=ind]').forEach((r) => r.addEventListener('change', () => { S.indent = +r.value; renderFmt(); }));
$('#sort').addEventListener('change', (e) => { S.sort = e.target.checked; renderFmt(); });
$('#use-fmt').addEventListener('click', () => { if (S.doc) { ta.value = $('#o-fmt').textContent; run(); } });
$('#q').addEventListener('input', renderQuery);
put($('#q-ex'), html`${QEX.map((q) => html`<button type="button" class="btn btn-sm mono" data-q="${q}">${q}</button>`)}`);
$('#q-ex').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) { $('#q').value = b.dataset.q; renderQuery(); } });
document.addEventListener('click', (e) => {
  const j = e.target.closest('[data-jump]');
  if (j) {
    const which = j.dataset.jump, el = which === 'a' ? ta : tb, err = which === 'a' ? S.err : S.bErr;
    if (!err) return;
    el.focus(); el.setSelectionRange(err.at, Math.min(el.value.length, err.at + 1));
    // scroll the textarea so the error line is visible
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.scrollTop = Math.max(0, (err.line - 3) * lh);
  }
  const c = e.target.closest('[data-copy]');
  if (c) {
    navigator.clipboard?.writeText($(`#${c.dataset.copy}`).textContent).then(() => { c.textContent = 'Copied'; setTimeout(() => { c.textContent = 'Copy'; }, 1200); }, () => { c.textContent = 'Copy failed'; });
  }
});
// drop a file: read locally with FileReader-style File.text()
for (const el of [ta, tb]) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drop'); });
  el.addEventListener('dragleave', () => el.classList.remove('drop'));
  el.addEventListener('drop', async (e) => {
    const f = e.dataTransfer.files?.[0];
    el.classList.remove('drop');
    if (!f) return;
    e.preventDefault();
    if (f.size > 5_000_000) { put($('#status'), html`<p class="bad">That file is ${kb(f.size)}. This page handles up to about 5 MB.</p>`); return; }
    el.value = await f.text();
    el === ta ? run() : renderDiff();
  });
}

put($('#lede'), html`Paste some JSON. You get errors that say what’s actually wrong, with ${T('linecol', 'line and column')}, plus a formatter, a ${T('schema', 'schema')} guessed from your sample, a diff that ignores key order, and ${T('jsonpath', 'JSONPath')} queries.`);
ta.value = GOOD;
tb.value = B_SAMPLE;
run();

function GLOSSARY() {
  return {
    json: { g: 'Basics', t: 'JSON', d: 'JavaScript Object Notation: objects in { }, arrays in [ ], double-quoted strings, numbers, true, false and null. Nothing else: no comments, no trailing commas, no single quotes.' },
    linecol: { g: 'Basics', t: 'Line and column', d: 'Where the parser gave up. The real mistake is often just before it: a missing comma is only noticed at the next item.' },
    schema: { g: 'Tools', t: 'JSON Schema', d: 'A JSON document that describes what other JSON documents must look like: types, required keys, formats. Used to validate API requests and config files before code trusts them.' },
    sdiff: { g: 'Tools', t: 'Structural diff', d: 'Compares two documents by meaning: the same keys and values, wherever they sit in the text. A text diff would flag reordered keys or reformatting as changes.' },
    jsonpath: { g: 'Tools', t: 'JSONPath', d: 'A query language for picking values out of JSON, like XPath for XML. Used in API gateways, Kubernetes (kubectl -o jsonpath), and test tools. Dialects differ slightly between tools.' },
    dupkey: { g: 'Pitfalls', t: 'Duplicate keys', d: 'The JSON spec says keys “should” be unique but doesn’t forbid repeats. Different parsers keep the first, the last, or fail, which attackers have used to make two systems disagree about the same request.' },
    bignum: { g: 'Pitfalls', t: 'Safe integers', d: 'JavaScript stores numbers as 64-bit floats, so integers above 9,007,199,254,740,991 lose precision. Twitter famously sends IDs as strings for this reason.' },
    proto: { g: 'Pitfalls', t: 'Prototype pollution', d: 'In JavaScript, a key named __proto__ can change the hidden prototype of an object if code merges untrusted JSON carelessly. Then every object in the app can gain properties an attacker chose.' },
  };
}
