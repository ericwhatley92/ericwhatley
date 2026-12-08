// run-page.js: shows the save test results on test/index.html.
import { run } from './saves.test.js';

const out = document.getElementById('out'), sum = document.getElementById('sum');
const esc = (t) => String(t).replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);
const r = await run((x) => {
  out.insertAdjacentHTML('beforeend', `<div class="${x.ok ? 'ok' : 'bad'}">${x.ok ? '✓' : '✗'} ${esc(x.name)} <span style="opacity:.5">${x.ms} ms</span></div>${x.ok ? '' : `<pre>${esc(x.error)}</pre>`}`);
});
sum.className = r.failed.length ? 'bad' : 'ok';
sum.textContent = `${r.passed}/${r.total} passed${r.failed.length ? `, ${r.failed.length} failed` : ''}`;
