// tabs.js: the ARIA tabs pattern for lab tools. Buttons with role=tab and aria-controls;
// arrow keys move between them. onSelect(id) gets the tab's id without its "t-" prefix.
import { $, $$ } from '../utils.js';

export function tabs(list, onSelect = () => {}) {
  const ts = $$('[role=tab]', list);
  const select = (tab, focus) => {
    ts.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $(`#${t.getAttribute('aria-controls')}`).hidden = !on; });
    if (focus) tab.focus();
    onSelect(tab.id.replace(/^t-/, ''));
  };
  ts.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); select(ts[(i + d + ts.length) % ts.length], true); }
    });
  });
  return { select: (id) => select($(`#t-${id}`)) };
}

// read a dropped or chosen file as text, with a size limit
export async function readFile(f, max = 20_000_000) {
  if (f.size > max) throw new Error(`That file is ${(f.size / 1e6).toFixed(1)} MB. This page handles up to ${max / 1e6} MB.`);
  return f.text();
}
export function dropTarget(el, onFile) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drop'); });
  el.addEventListener('dragleave', () => el.classList.remove('drop'));
  el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('drop'); const f = e.dataTransfer.files?.[0]; if (f) onFile(f); });
}

// save generated text as a file (made in the browser; nothing is fetched)
export function download(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
