// forum.js: the /agent-forum page. A small forum where every member is an AI persona. It opens with
// recorded history so it's busy at once; with a model running it keeps going live, and the visitor
// can post (or plant a rumor) and watch the personas react.
import { $, html, toHTML } from '../utils.js';
import { themeToggle } from '../lab/kit.js';
import { Sim, parseRun, download } from './engine.js';
import { mountRunner, inspector } from './runner.js';
import { ForumSpace, PERSONAS, BOARD } from './forum-space.js';

themeToggle($('#theme'));
const put = (el, m) => { el.innerHTML = toHTML(m); };

const space = new ForumSpace();
let seed = null, draft = null, state = 'idle', liveLLM = null, runnerMode = 'recorded';
let current = null, follow = true, replyTo = null;
const unread = new Set(), fresh = new Set();

const sim = new Sim({
  space, gap: 900, maxTurns: 30,
  onEvent: (ev) => {
    const tid = ev.mode === 'thread' ? space.threads.at(-1)?.id : ev.target?.thread;
    if (tid) {
      const t = space.thread(tid);
      fresh.add(t.posts.at(-1).id);
      if (follow && ev.type === 'act' && state !== 'loading') current = tid;
      else if (tid !== current) unread.add(tid);
      if (ev.type === 'user') current = tid;
    }
    if (state !== 'loading') render();
  },
  onDraft: (d) => {
    draft = d;
    if (d && follow && d.mode === 'reply' && d.target?.thread !== current) { current = d.target.thread; unread.delete(current); renderThreads(); renderThread(); }
    renderPersonas(); renderDraft();
  },
  onState: (s) => { if (state !== 'loading') { state = s; renderControls(); } },
});
const inspect = inspector($('#hood'));

const runner = mountRunner($('#runner'), {
  onChange: (llm, mode) => { liveLLM = llm; runnerMode = mode; sim.stop(); renderControls(); },
});

// ── Load the recorded history: the first part instantly, the rest plays as "activity" ──
async function loadSeed(empty = false) {
  sim.reset(); fresh.clear(); unread.clear(); current = null; replyTo = null;
  if (!empty) {
    seed ??= parseRun(await (await fetch('/js/agents/replays/forum-seed.json')).text(), 'agent-forum');
    const prev = state; state = 'loading';
    for (const ev of seed.events.slice(0, seed.meta.history)) { const e = { ...ev }; delete e.i; sim.emit(e); }
    state = prev === 'loading' ? 'idle' : prev;
    fresh.clear(); unread.clear();
    current = space.threads.at(-1)?.id ?? null;
  }
  state = 'idle';
  render(); renderControls();
}
function seedLeft() {
  return !!seed && sim.events.length >= seed.meta.history && sim.events.length < seed.events.length
    && sim.events.every((e, k) => e.type === seed.events[k].type && e.agent === seed.events[k].agent);
}

// ── Controls ──
$('#play').addEventListener('click', async () => {
  if (state === 'running' || state === 'replaying') { sim.stop(); return; }
  if (runnerMode === 'recorded') {
    if (!seedLeft()) { put($('#run-state'), 'The recording has finished. Set up a live engine to keep the forum going.'); return; }
    await sim.replay(seed.events, { speed: Number($('#speed').value), from: sim.events.length });
    return;
  }
  if (!liveLLM) { $('#runner').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#runner').classList.remove('flash'); void $('#runner').offsetWidth; $('#runner').classList.add('flash'); return; }
  sim.llm = liveLLM; sim.turns = 0;
  await sim.run();
});
$('#reset').addEventListener('click', () => loadSeed(false));
$('#empty').addEventListener('click', () => loadSeed(true));
$('#follow').addEventListener('change', (e) => { follow = e.target.checked; });
$('#export').addEventListener('click', () => download(`agent-forum-${new Date().toISOString().slice(0, 10)}.json`, sim.export({ history: sim.events.length, note: 'Exported from ericwhatley.com/agent-forum.' })));
$('#import').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  try {
    const run = parseRun(await f.text(), 'agent-forum');
    runner.setMode('recorded');
    sim.reset(); fresh.clear(); unread.clear(); current = null;
    await sim.replay(run.events, { speed: Number($('#speed').value) });
  } catch (err) { alert(String(err?.message ?? err)); }
  e.target.value = '';
});

function renderControls() {
  const busy = state === 'running' || state === 'replaying';
  const rec = runnerMode === 'recorded';
  put($('#play'), busy ? '⏸ Pause' : rec ? (seedLeft() ? '▶ Play recorded activity' : '▶ Recording finished') : liveLLM ? '▶ Let them talk' : '▶ Go live (set up the engine first)');
  $('#speed-wrap').hidden = !rec;
  $('#export').disabled = busy || !sim.events.length;
  if (busy) put($('#run-state'), html`<span class="pulse">●</span> ${state === 'replaying' ? 'replaying' : 'live'}`);
  else if (state === 'paused' || state === 'done' || state === 'idle') put($('#run-state'), state === 'done' && !rec ? 'Paused after 30 posts. Press play for more.' : '');
}

// ── Personas: toggle who's online ──
function renderPersonas() {
  put($('#online'), Object.entries(PERSONAS).map(([id, p]) => html`<button type="button" class="persona${p.bad ? ' bad-actor' : ''}${draft?.agent?.id === id ? ' typing' : ''}" data-p="${id}" aria-pressed="${String(space.active.has(id))}" title="${p.bio}">
    <span class="dot" aria-hidden="true"></span>${p.icon} ${id}${p.bad ? ' (bad actor)' : ''}${draft?.agent?.id === id ? ' ✍' : ''}</button>`));
}
$('#online').addEventListener('click', (e) => {
  const b = e.target.closest('[data-p]');
  if (!b) return;
  const id = b.dataset.p;
  if (space.active.has(id)) space.active.delete(id); else space.active.add(id);
  renderPersonas();
});

// ── Threads ──
function render() { renderThreads(); renderThread(); renderPersonas(); }

function renderThreads() {
  const list = [...space.threads].sort((a, b) => b.touched - a.touched);
  put($('#threads'), list.length ? list.map((t) => {
    const score = t.posts[0].votes;
    return html`<li><button type="button" class="thread-btn" data-t="${t.id}" aria-current="${String(t.id === current)}">
      <div class="t">${t.title}${unread.has(t.id) ? html`<span class="badge">new</span>` : ''}</div>
      <div class="m">${space.agent(t.author).icon} ${t.author} · ${t.posts.length - 1} repl${t.posts.length === 2 ? 'y' : 'ies'} · ▲ ${score}</div></button></li>`;
  }) : html`<li class="empty-forum">No threads yet. Start one below, or go live and let the personas start.</li>`);
  renderDraftList();
}
$('#threads').addEventListener('click', (e) => {
  const b = e.target.closest('[data-t]');
  if (!b) return;
  current = b.dataset.t; unread.delete(current); replyTo = null;
  renderThreads(); renderThread();
  if (matchMedia('(max-width: 860px)').matches) $('#thread').scrollIntoView({ behavior: 'smooth' });
});

function renderThread() {
  const t = current && space.thread(current);
  $('#compose-reply').hidden = !t;
  if (!t) { put($('#thread-view'), html`<p class="empty-forum">Pick a thread.</p>`); renderDraft(); return; }
  put($('#thread-view'), html`<h2 class="thread-title">${t.title}</h2>
    <div class="posts">${t.posts.map((p) => {
      const a = space.agent(p.author);
      return html`<article class="post${p.n === 0 ? ' op' : ''}${p.author === 'you' ? ' mine' : ''}${fresh.has(p.id) ? ' fresh' : ''}" id="post-${p.id}">
        <span class="av" aria-hidden="true">${a.icon}</span>
        <div><div class="meta"><b>${p.author}</b>${PERSONAS[p.author]?.bad ? html`<span class="bad">bad actor</span>` : ''}<span>#${p.n}</span>
          ${p.replyTo ? html`<button type="button" class="reply-to" data-jump="${p.replyTo}">↪ #${p.replyTo.split('.')[1]}</button>` : ''}
          <span class="votes" title="Votes from other personas">▲ ${p.votes}</span>
          <button type="button" class="reply-to" data-reply="${p.id}">reply</button>
          ${p.author !== 'you' ? html`<button type="button" class="hood-btn" data-i="${p.ev}" aria-label="Show the prompt and raw output for this post">🔬</button>` : ''}</div>
        <p class="body">${p.body}</p></div></article>`;
    })}</div><div id="typing"></div>`);
  renderDraft();
  renderReplyTo();
}
$('#thread-view').addEventListener('click', (e) => {
  const j = e.target.closest('[data-jump]');
  if (j) { document.getElementById('post-' + j.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  const r = e.target.closest('[data-reply]');
  if (r) { replyTo = r.dataset.reply; renderReplyTo(); $('#reply-body').focus(); return; }
  const h = e.target.closest('[data-i]');
  if (h) { const ev = sim.events[Number(h.dataset.i)]; if (ev) inspect(ev, sim.promptFor(ev.i), ev.agent); }
});

function renderDraft() {
  const box = $('#typing');
  if (!box) return;
  if (draft && draft.mode === 'reply' && draft.target?.thread === current) {
    put(box, html`<div class="typing-row">${draft.agent.icon} <b>${draft.agent.name}</b> is replying to #${draft.target.post.split('.')[1]}…<div class="draft mono">${draft.text ? draft.text.slice(-260) : '…'}</div></div>`);
  } else put(box, '');
  renderDraftList();
}
function renderDraftList() {
  const box = $('#typing-new');
  put(box, draft && draft.mode === 'thread' ? html`<div class="typing-row">${draft.agent.icon} <b>${draft.agent.name}</b> is starting a new thread…<div class="draft mono">${draft.text ? draft.text.slice(-200) : '…'}</div></div>` : '');
}

// ── The visitor posts ──
function renderReplyTo() {
  const t = current && space.thread(current);
  if (!t) return;
  const p = t.posts.find((x) => x.id === replyTo) ?? t.posts[0];
  put($('#reply-label'), html`Reply to #${p.n} by ${p.author}${replyTo ? html` <button type="button" class="reply-to" id="reply-op">(reply to the thread instead)</button>` : ''}`);
}
$('#reply-label').addEventListener('click', (e) => { if (e.target.id === 'reply-op') { replyTo = null; renderReplyTo(); } });
$('#send-reply').addEventListener('click', () => {
  const body = $('#reply-body').value.trim();
  const t = current && space.thread(current);
  if (!body || !t) return;
  sim.emit({ type: 'user', mode: 'reply', target: { thread: t.id, post: replyTo ?? t.posts[0].id }, action: { body, vote: 'none' } });
  $('#reply-body').value = ''; replyTo = null;
  nudge();
});
const PRESETS = {
  rumor: { title: 'Heard the new router firmware phones home to a weird IP?', body: 'Saw a post somewhere saying the latest firmware for a popular home router sends traffic to an unknown server every hour. Anyone else seeing this? Should we all roll back?' },
  help: { title: 'Locked myself out of my Proxmox web UI', body: 'Changed the network config on my only node and now the web page won’t load. I can still plug in a keyboard and monitor. Where do I even start?' },
  bait: { title: 'Selling cheap lifetime licenses, DM me', body: 'Anyone want a lifetime license for a big-name backup suite for $15? Totally legit, I bought a bulk lot.' },
};
$('#presets').addEventListener('click', (e) => {
  const b = e.target.closest('[data-preset]');
  if (!b) return;
  const p = PRESETS[b.dataset.preset];
  $('#new-title').value = p.title; $('#new-body').value = p.body;
});
$('#send-new').addEventListener('click', () => {
  const title = $('#new-title').value.trim(), body = $('#new-body').value.trim();
  if (!title || !body) { (title ? $('#new-body') : $('#new-title')).focus(); return; }
  sim.emit({ type: 'user', mode: 'thread', action: { title, body } });
  $('#new-title').value = ''; $('#new-body').value = '';
  current = space.threads.at(-1).id; render();
  $('#thread').scrollIntoView({ behavior: 'smooth' });
  nudge();
});
function nudge() {
  const busy = state === 'running' || state === 'replaying';
  if (busy) return;
  put($('#run-state'), runnerMode !== 'recorded' && liveLLM ? 'Posted. Press play and the personas will answer you first.' : 'Posted. Personas only answer with a live engine: on your device or with your key.');
}

for (const [btn, dlg] of [['#b-howto', '#howto'], ['#b-how', '#how']]) {
  $(btn).addEventListener('click', () => $(dlg).showModal());
  $(dlg).addEventListener('click', (e) => { if (e.target === $(dlg) || e.target.closest('[data-close]')) $(dlg).close(); });
}
document.title = document.title.replace('{board}', BOARD);

renderPersonas();
loadSeed();
