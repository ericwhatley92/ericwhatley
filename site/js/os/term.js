// term.js: the terminal on the page. Renders output, reads lines (and passwords), keeps history,
// completes with Tab, and hosts a small nano-like editor. It knows nothing about the shell itself:
// the page wires onLine / onInterrupt / complete.
const MAX_LINES = 1500;

export class Term {
  constructor(root, { history = [], complete, onLine, onInterrupt }) {
    Object.assign(this, { root, history, complete, onLine, onInterrupt });
    this.out = root.querySelector('.t-out');
    this.form = root.querySelector('.t-in');
    this.ps1 = root.querySelector('.t-ps1');
    this.input = root.querySelector('.t-input');
    this.cur = null; this.busy = false; this.pending = null; this.hIdx = history.length;
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.enter(); });
    this.input.addEventListener('keydown', (e) => this.key(e));
    this.out.addEventListener('click', () => { if (!getSelection().toString()) this.focus(); });
  }

  // ── output: text may contain newlines; cls colors this chunk
  write(text, cls) {
    const parts = String(text).split('\n');
    parts.forEach((seg, i) => {
      if (!this.cur) { this.cur = document.createElement('div'); this.cur.className = 'tl'; this.out.append(this.cur); }
      if (seg) {
        if (cls) { const s = document.createElement('span'); s.className = cls; s.textContent = seg; this.cur.append(s); }
        else this.cur.append(seg);
      }
      if (i < parts.length - 1) this.cur = null;
    });
    while (this.out.childElementCount > MAX_LINES) this.out.firstElementChild.remove();
    this.out.scrollTop = this.out.scrollHeight;
  }
  clear() { this.out.replaceChildren(); this.cur = null; }
  setPrompt(text, isRoot) { this.ps1.textContent = text; this.root.classList.toggle('is-root', !!isRoot); }
  focus() { this.input.focus({ preventScroll: true }); }

  // ── reading input
  enter() {
    const v = this.input.value;
    this.input.value = '';
    if (this.pending) {
      const { resolve, secret, label } = this.pending;
      this.pending = null;
      this.write(label); this.write(secret ? '\n' : v + '\n');
      this.restoreInput();
      return resolve(v);
    }
    if (this.busy) return;
    this.write(this.ps1.textContent, this.root.classList.contains('is-root') ? 'c-ps1r' : 'c-ps1'); this.write(v + '\n');
    if (v.trim()) { this.history.push(v); if (this.history.length > 500) this.history.shift(); }
    this.hIdx = this.history.length;
    this.onLine?.(v);
  }
  // a question that takes over the input line: "[sudo] password for guest: "
  prompt(label, { secret = false } = {}) {
    return new Promise((resolve) => {
      this.pending = { resolve, secret, label };
      this.savedPs1 = this.ps1.textContent;
      this.ps1.textContent = label;
      this.input.type = secret ? 'password' : 'text';
      this.input.setAttribute('autocomplete', secret ? 'new-password' : 'off');
      this.focus();
    });
  }
  restoreInput() { this.ps1.textContent = this.savedPs1 ?? this.ps1.textContent; this.input.type = 'text'; this.input.setAttribute('autocomplete', 'off'); }

  key(e) {
    if (e.ctrlKey && (e.key === 'c' || e.key === 'C') && !getSelection().toString()) {
      e.preventDefault();
      if (this.pending) { const { resolve, label } = this.pending; this.pending = null; this.write(label + '^C\n'); this.restoreInput(); return resolve(null); }
      if (this.busy) { this.write('^C\n'); return this.onInterrupt?.(); }
      this.write(this.ps1.textContent + this.input.value + '^C\n'); this.input.value = '';
      return;
    }
    if (this.pending) return;
    if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); this.clear(); return; }
    if (e.ctrlKey && (e.key === 'd' || e.key === 'D') && !this.input.value) { e.preventDefault(); this.input.value = 'exit'; this.enter(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); if (this.hIdx > 0) this.input.value = this.history[--this.hIdx] ?? ''; this.caretEnd(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); this.hIdx = Math.min(this.history.length, this.hIdx + 1); this.input.value = this.history[this.hIdx] ?? ''; this.caretEnd(); return; }
    if (e.key === 'Tab') { e.preventDefault(); this.tab(); }
  }
  caretEnd() { requestAnimationFrame(() => { const n = this.input.value.length; this.input.setSelectionRange(n, n); }); }

  tab() {
    if (!this.complete || this.busy) return;
    const before = this.input.value.slice(0, this.input.selectionStart), after = this.input.value.slice(this.input.selectionStart);
    const { word, options } = this.complete(before);
    if (!options.length) return;
    const common = options.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); });
    if (options.length === 1) {
      const done = options[0] + (options[0].endsWith('/') ? '' : ' ');
      this.input.value = before.slice(0, before.length - word.length) + done + after;
    } else if (common.length > word.length) this.input.value = before.slice(0, before.length - word.length) + common + after;
    else { this.write(this.ps1.textContent + this.input.value + '\n'); this.write(options.map((o) => o.split('/').filter(Boolean).pop() + (o.endsWith('/') ? '/' : '')).join('  ') + '\n', 'c-dim'); }
    this.caretEnd();
  }

  // ── the editor: resolves with the saved text, or null if closed without saving
  edit({ path, content, readonly = false, isNew = false, save }) {
    return new Promise((resolve) => {
      const ov = document.createElement('div');
      ov.className = 'editor';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-label', `Editing ${path}`);
      const head = document.createElement('div'); head.className = 'ed-head';
      const title = document.createElement('span'); title.textContent = `nano · ${path}${isNew ? ' (new file)' : ''}${readonly ? ' · read-only for you' : ''}`;
      head.append(title);
      const ta = document.createElement('textarea'); ta.className = 'ed-text'; ta.value = content; ta.spellcheck = false;
      ta.setAttribute('aria-label', `Contents of ${path}`);
      const foot = document.createElement('div'); foot.className = 'ed-foot';
      const msg = document.createElement('span'); msg.className = 'ed-msg';
      msg.textContent = readonly ? 'You can look, but saving will fail: no write permission.' : 'Ctrl+S saves · Esc closes';
      const bSave = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-sm primary', textContent: 'Save (Ctrl+S)' });
      const bClose = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-sm', textContent: 'Close (Esc)' });
      foot.append(msg, bSave, bClose);
      ov.append(head, ta, foot);
      this.root.append(ov);
      ta.focus();
      let saved = null, warned = false;
      const doSave = () => {
        const err = save(ta.value);
        if (err) { msg.textContent = `Can’t save: ${err}`; msg.className = 'ed-msg c-err'; return; }
        saved = ta.value; content = ta.value; warned = false;
        const n = ta.value.replace(/\n$/, '').split('\n').length;
        msg.textContent = `Saved ${n} line${n === 1 ? '' : 's'}.`; msg.className = 'ed-msg c-ok';
      };
      const close = () => {
        if (ta.value !== content && !warned) { warned = true; msg.textContent = 'Unsaved changes. Esc again to discard, Ctrl+S to save.'; msg.className = 'ed-msg c-warn'; return; }
        ov.remove(); this.focus(); resolve(saved);
      };
      bSave.addEventListener('click', doSave);
      bClose.addEventListener('click', close);
      ta.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S' || e.key === 'o' || e.key === 'O')) { e.preventDefault(); doSave(); }
        else if (e.key === 'Escape' || ((e.ctrlKey) && (e.key === 'x' || e.key === 'X'))) { e.preventDefault(); close(); }
        else if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('    ', ta.selectionStart, ta.selectionEnd, 'end'); }
      });
    });
  }
}
