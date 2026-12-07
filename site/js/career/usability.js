// Usability Review: a deliberately bad “create a quiz question” screen. Find the problems,
// name the usability heuristic each one breaks, then ship it and see what a fixed version looks like.
import { html, toHTML } from '../utils.js';

const H = {
  status: 'Visibility of system status',
  match: 'Match between system and the real world',
  control: 'User control and freedom',
  consistency: 'Consistency and standards',
  prevent: 'Error prevention',
  recognize: 'Recognition rather than recall',
  minimal: 'Aesthetic and minimalist design',
  recover: 'Help users recognize and recover from errors',
};
const ISSUES = {
  toolbar: { h: 'control', name: 'No undo', before: 'Undo (unavailable)', after: 'Undo and redo for every edit, so trying things is safe.',
    why: 'There’s no way back. Remove an answer by accident and you type it again. People explore more when mistakes are cheap.' },
  course: { h: 'recognize', name: 'Course code from memory', before: 'Type the course code from the previous screen', after: 'A course picker, with the current course already filled in.',
    why: 'The app already knows the course. Making people remember and retype a code from another screen is pure recall.' },
  qtype: { h: 'match', name: 'Developer jargon', before: 'QTYPE_ENUM: 0', after: 'Question type: Multiple choice / True or false / Short answer',
    why: 'That’s a database column name. Instructors think in “multiple choice”, not enum values.' },
  verbs: { h: 'consistency', name: 'Four words for one action', before: 'OK / Submit / Apply / Go', after: '“Add answer”, “Add hint”, “Add tag”, “Add image”',
    why: 'All four buttons do the same thing: add an item. Four different words make people wonder if they behave differently.' },
  options: { h: 'minimal', name: 'Wall of options', before: '20 checkboxes, all at once', after: 'The three options people use, and the rest under “More options”.',
    why: 'Twenty equal-weight checkboxes bury the two that matter. Every extra item competes for attention.' },
  error: { h: 'recover', name: 'Error code', before: 'Error 0x80004005', after: '“Choose a course first.” shown next to the course field, with required fields marked up front.',
    why: 'An error code says something broke, not what or how to fix it. Good errors use plain words and point at the field.' },
  status: { h: 'status', name: 'Silent save', before: 'Status: Ready (after clicking Save)', after: '“Saved at 2:14 PM” next to the Save button.',
    why: 'The instructor clicked Save and the status still says Ready. Did it save? People click again, or worse, assume it did.' },
  delall: { h: 'prevent', name: 'Delete all next to Save', before: 'Delete all, right beside Save, no confirm', after: 'Moved into a menu, with “Delete all 40 questions?” and an undo.',
    why: 'One slip of the mouse erases the whole quiz bank. Dangerous actions shouldn’t sit next to common ones, and should ask first.' },
};
const FINE = {
  titlebar: 'The title bar says which app and which question you’re on. Nothing wrong there.',
  stem: 'A plain label and a big text box. This one works.',
  answers: 'Clear choices with the correct one marked. Fine.',
  points: 'A sensible default and a plain label. Fine.',
  save: 'Save is labeled clearly and sits where people expect it. What happens after you click it is another story.',
  preview: 'Letting instructors see what students will see is good design. Keep it.',
};
const OPTS = ['Shuffle', 'Timer', 'Show pts', 'Bold stem', 'Lock', 'Hint btn', 'Calc', 'Ruler', 'Glossary', 'Audio',
  'Large font', 'Show #', 'Partial cr', 'Feedback', 'Retry', 'Skip', 'Flag', 'Notes', 'Print', 'Export'];
const QS = [
  { q: 'Which planet is closest to the sun?', a: ['Mercury', 'Venus', 'Earth', 'Mars'] },
  { q: 'What is the capital of Australia?', a: ['Canberra', 'Sydney', 'Melbourne', 'Perth'] },
  { q: 'How many sides does a hexagon have?', a: ['Six', 'Five', 'Seven', 'Eight'] },
  { q: 'Which gas do plants take in from the air?', a: ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Helium'] },
];
const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

export default {
  id: 'usability', title: 'Usability Review', icon: '🧭',
  tagline: 'An education app’s question editor is shipping Friday. Instructors will use it Monday. Find what will hurt them.',
  howto: [
    'The screen below is a mock of a “create a quiz question” form. An instructor just typed a question and clicked Save.',
    'Click anything that looks like a usability problem, then pick which usability heuristic it breaks.',
    'Right heuristic: 10 points. Right problem, wrong heuristic: 4. Flagging something that’s fine costs 3, and you’ll hear why it’s fine.',
    'Click “Ship it” when you’re done. Anything you missed ships too.',
  ],
  learned: [
    'Nielsen’s ten usability heuristics are a checklist for reviewing a design: system status, real-world language, user control, consistency, error prevention, recognition over recall, flexibility, minimalist design, helpful errors, and help docs.',
    'If users need training to avoid a destructive mistake, the design is the mistake. Instructors have a class to teach, not a manual to read.',
    'Wireframes are cheap to change and code is not. Showing a rough screen to a few real users finds most of these problems before anyone writes the form.',
    'A good error message says what happened, in the user’s words, and what to do next, next to where they need to do it.',
  ],
  start(root, finish) {
    const found = {}, flagged = new Set();
    let score = 0, sel = null, choices = [], fb = null, phase = 'review';
    const total = Object.keys(ISSUES).length;
    const Q = QS[(Math.random() * QS.length) | 0], opts = shuffle(OPTS), qn = 5 + ((Math.random() * 30) | 0);

    function st(id, extra = '') {
      const f = found[id];
      const color = sel === id ? 'var(--accent)' : f != null ? (f === 10 ? 'var(--good)' : 'var(--warn)') : flagged.has(id) ? 'var(--dim)' : 'var(--line)';
      return `font:inherit;color:inherit;text-align:left;width:100%;display:block;background:var(--card);border:2px ${f != null || sel === id ? 'solid' : 'dashed'} ${color};border-radius:6px;padding:6px 8px;cursor:pointer;margin:0;${extra}`;
    }
    const el = (id, inner, extra) => html`<button type="button" data-el="${id}" style="${st(id, extra)}">${inner}</button>`;
    const inp = (t) => html`<span style="display:block;border:1px solid var(--line);border-radius:4px;padding:3px 6px;background:var(--card-2);min-height:1.4em;margin-top:3px">${t}</span>`;
    const fakeBtn = (t, color = '') => html`<span style="display:inline-block;border:1px solid var(--line);border-radius:4px;padding:2px 8px;background:var(--card-2);${color}">${t}</span>`;

    function mock() {
      return html`<div style="overflow-x:auto"><div class="box stack small" style="min-width:270px;gap:6px">
        ${el('titlebar', html`<b>QEdit 2.3</b> <span class="muted">· Question ${qn} of 40</span>`)}
        ${el('toolbar', html`File &nbsp; Edit &nbsp; View &nbsp; <span class="muted">↶ Undo (unavailable)</span>`)}
        ${el('error', html`<span class="bad">⚠ Error 0x80004005</span>`)}
        ${el('course', html`Course code (from previous screen):${inp('')}`)}
        ${el('qtype', html`<span class="mono">QTYPE_ENUM:</span>${inp('0 ▾')}`)}
        ${el('stem', html`Question text:${inp(Q.q)}`)}
        ${el('answers', html`Answers: (A) ${Q.a[0]} <span class="good">✓ correct</span> · (B) ${Q.a[1]} · (C) ${Q.a[2]} · (D) ${Q.a[3]}`)}
        ${el('points', html`Points:${inp('1')}`)}
        ${el('verbs', html`<span class="row" style="gap:6px">Add answer ${fakeBtn('OK')} Add hint ${fakeBtn('Submit')} Add tag ${fakeBtn('Apply')} Add image ${fakeBtn('Go')}</span>`)}
        ${el('options', html`Display options:<span class="row" style="gap:4px 10px;margin-top:4px">${opts.map((o) => html`<span class="mono" style="font-size:11px">☐ ${o}</span>`)}</span>`)}
        <div class="row" style="gap:6px">
          ${el('save', fakeBtn('💾 Save'), 'width:auto;display:inline-block')}
          ${el('delall', fakeBtn('Delete all', 'color:var(--bad)'), 'width:auto;display:inline-block')}
          ${el('preview', fakeBtn('Preview as student'), 'width:auto;display:inline-block')}
        </div>
        ${el('status', html`<span class="mono muted">Status: Ready</span>`)}
      </div></div>`;
    }

    function render() {
      if (phase === 'after') return renderAfter();
      const n = Object.keys(found).length;
      root.innerHTML = toHTML(html`
        <div class="meter"><span>found <b>${n}/${total}</b></span><span>score <b>${score}</b></span></div>
        <p class="small muted" style="margin:0 0 10px">An instructor typed a question, clicked Save, and got this screen. What’s wrong with it?</p>
        ${mock()}
        ${sel ? html`<div class="box stack" style="margin-top:12px">
          <span class="small">Which heuristic does this break?</span>
          <div class="row">${choices.map((k) => html`<button type="button" class="chip" data-h="${k}">${H[k]}</button>`)}<button type="button" class="btn btn-sm" data-cancel>never mind</button></div>
        </div>` : ''}
        ${fb ? html`<div class="box feedback ${fb.good ? '' : 'badfb'}" style="margin-top:12px"><b class="${fb.good ? 'good' : 'bad'}">${fb.head}</b> ${fb.pts > 0 ? '+' : ''}${fb.pts}<p class="small" style="margin:6px 0 0">${fb.why}</p></div>` : ''}
        <div class="row" style="margin-top:14px"><button type="button" class="btn primary" data-ship>🚀 Ship it</button><span class="small muted">${n === total ? 'You found them all.' : 'Ends the review.'}</span></div>`);
    }

    function renderAfter() {
      const ids = Object.keys(ISSUES);
      root.innerHTML = toHTML(html`
        <div class="meter"><span>found <b>${Object.keys(found).length}/${total}</b></span><span>score <b>${Math.max(0, score)}</b></span></div>
        <p class="small muted" style="margin:0 0 10px">Before and after. What a second pass on the wireframe would change.</p>
        <div class="stack">${ids.map((id) => { const it = ISSUES[id], f = found[id]; return html`<div class="box stack" style="gap:4px">
          <div class="row"><b>${it.name}</b><span class="tag ${f == null ? 'bad' : f === 10 ? 'good' : 'warn'}">${f == null ? 'missed' : f === 10 ? 'found' : 'found, wrong heuristic'}</span></div>
          <span class="small muted">${H[it.h]}</span>
          <span class="small"><span class="bad">before:</span> ${it.before}</span>
          <span class="small"><span class="good">after:</span> ${it.after}</span>
        </div>`; })}</div>
        <div class="row" style="margin-top:14px"><button type="button" class="btn primary" data-done>See results →</button></div>`);
    }

    function pickEl(id) {
      sel = null;
      if (ISSUES[id]) {
        if (found[id] != null) { fb = { good: true, head: `Already found: ${ISSUES[id].name}.`, pts: 0, why: ISSUES[id].why }; }
        else { sel = id; fb = null; choices = shuffle([ISSUES[id].h, ...shuffle(Object.keys(H).filter((k) => k !== ISSUES[id].h)).slice(0, 3)]); }
      } else {
        const first = !flagged.has(id); flagged.add(id);
        if (first) score -= 3;
        fb = { good: false, head: 'That one’s fine.', pts: first ? -3 : 0, why: FINE[id] };
      }
      render(); reveal();
    }
    // On a phone the chips and feedback sit below the mock, so bring them into view.
    const reveal = () => root.querySelector('[data-h], .feedback')?.closest('.box')?.scrollIntoView?.({ block: 'nearest' });
    function pickH(k) {
      const it = ISSUES[sel], ok = k === it.h, pts = ok ? 10 : 4;
      found[sel] = pts; score += pts; sel = null;
      fb = ok ? { good: true, head: `${it.name}: ${H[k]}.`, pts, why: it.why }
        : { good: false, head: `Real problem, but it’s mostly ${H[it.h]}.`, pts, why: it.why };
      render(); reveal();
    }

    root.addEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.el && phase === 'review') pickEl(b.dataset.el);
      else if (b.dataset.h && sel) pickH(b.dataset.h);
      else if (b.dataset.cancel !== undefined) { sel = null; render(); }
      else if (b.dataset.ship !== undefined) { phase = 'after'; sel = null; render(); root.scrollIntoView?.({ block: 'start' }); }
      else if (b.dataset.done !== undefined) {
        const missed = Object.keys(ISSUES).filter((id) => found[id] == null).map((id) => ISSUES[id].name);
        const n = total - missed.length;
        finish({
          score: Math.max(0, score), max: total * 10,
          verdict: n === total ? 'Nothing confusing shipped. Monday will be quiet.' : n >= total - 2 ? 'Mostly clean. Expect a few help desk tickets.' : 'It shipped. The help desk is hiring.',
          notes: [
            `You found ${n} of ${total} problems and flagged ${flagged.size} thing${flagged.size === 1 ? '' : 's'} that ${flagged.size === 1 ? 'was' : 'were'} fine.`,
            ...(missed.length ? [`Missed: ${missed.join(', ')}.`] : []),
          ],
        });
      }
    }
    render();
    return () => root.removeEventListener('click', onClick);
  },
};
