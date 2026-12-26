// run-page.js: runs every suite and shows the results on test/index.html.
import { run } from './suite.js';

const out = document.getElementById('out'), sum = document.getElementById('sum');
const esc = (t) => String(t).replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
let group = '';
const r = await run((x) => {
  if (x.group !== group) { group = x.group; out.insertAdjacentHTML('beforeend', `<h2>${esc(group)}</h2>`); }
  out.insertAdjacentHTML('beforeend', `<div class="${x.ok ? 'ok' : 'bad'}">${x.ok ? '✓' : '✗'} ${esc(x.name)}</div>${x.ok ? '' : `<pre>${esc(x.error)}</pre>`}`);
});
sum.className = r.failed ? 'bad' : 'ok';
sum.textContent = `${r.passed}/${r.total} passed${r.failed ? `, ${r.failed} failed` : ''}`;
window.failoverTests = r;
