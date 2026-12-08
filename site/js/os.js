// os.js: the /os page. Boots ewnix (from this browser's saved copy, or factory fresh), logs in as
// guest, and wires the terminal, cron's clock and the task panel together.
import { $, html, toHTML, markEgg } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { System, CRON_SECONDS } from './os/system.js';
import { Shell } from './os/shell.js';
import { Term } from './os/term.js';
import { TASKS, taskWatcher } from './os/tasks.js';
import { HOST } from './os/image.js';

themeToggle($('#theme'));

const sys = await new System().boot();
const shell = new Shell(sys);
sys.shell = shell;
sys.procs = sys.procs.filter((p) => !p.session);           // sessions from an earlier visit are gone

const term = new Term($('#term'), {
  history: sys.history,
  complete: (line) => shell.complete(line, shell.cur.ctx),
  onLine: runLine,
  onInterrupt: () => { shell.aborted = true; },
});

const io = {
  out: (t, cls) => term.write(t, cls),
  err: (t) => term.write(t, 'c-err'),
  prompt: (label, o) => term.prompt(label, o),
  edit: (o) => term.edit(o),
  clear: () => term.clear(),
  exitSession: () => { exiting = true; },
};
let exiting = false;

function login() {
  shell.pushSession(sys.login(sys.user('guest')), '-sh');
  term.write(sys.readEtc('motd'), 'c-dim');
  term.write(`Last login: ${new Date(Date.now() - 864e5).toString().slice(0, 24)} on pts/0\n`, 'c-dim');
  term.write('New here? Run ');
  term.write('cat README.txt', 'c-ok');
  term.write(', or pick a task from the panel.\n\n');
}

function prompt() {
  const { ctx } = shell.cur;
  const user = sys.uname(ctx.euid), home = ctx.env.HOME;
  const where = ctx.cwd === home ? '~' : ctx.cwd.startsWith(home + '/') ? '~' + ctx.cwd.slice(home.length) : ctx.cwd;
  term.setPrompt(`${user}@${HOST}:${where}${ctx.euid === 0 ? '#' : '$'} `, ctx.euid === 0);
  status();
}

async function runLine(line) {
  if (!line.trim()) return;
  term.busy = true;
  term.root.classList.add('busy');
  try { await shell.interactive(line, io); }
  catch (e) { term.write(`sh: internal error: ${e.message}\n`, 'c-err'); console.error(e); }
  if (exiting) {
    exiting = false;
    term.write('logout\n', 'c-dim');
    if (!shell.popSession()) { term.write(`\n${HOST} login: guest (logged back in automatically)\n`, 'c-dim'); login(); }
  }
  term.busy = false;
  term.root.classList.remove('busy');
  sys.save();
  prompt();
  watcher.evaluate(null);
}

// ── status bar: who you are, when cron runs next, mail
let nextTick = Date.now() + CRON_SECONDS * 1000;
function status() {
  const ctx = shell.cur?.ctx; if (!ctx) return;
  const left = Math.max(0, Math.ceil((nextTick - Date.now()) / 1000));
  const cron = sys.service('cron').length ? `cron in ${left}s` : 'cron stopped';
  const mail = sys.vfs.raw(`/var/mail/${sys.uname(ctx.euid)}`)?.c.trim() ? ' · 📬 you have mail' : '';
  $('#status').textContent = `${sys.uname(ctx.euid)} (uid ${ctx.euid}) · ${shell.sessions.length > 1 ? `${shell.sessions.length} nested shells · ` : ''}${cron}${mail}`;
}
setInterval(async () => {
  if (Date.now() >= nextTick) { nextTick = Date.now() + CRON_SECONDS * 1000; await sys.cronTick(); }
  status();
}, 1000);

// ── tasks panel
const revealed = new Map();
function renderTasks() {
  const done = TASKS.filter((t) => sys.done.has(t.id)).length;
  $('#task-count').textContent = `${done}/${TASKS.length}`;
  $('#tasks').innerHTML = toHTML(TASKS.map((t) => {
    const ok = sys.done.has(t.id), shown = revealed.get(t.id) ?? 0;
    return html`<li class="task ${ok ? 'done' : ''}">
      <div class="task-h"><span class="tick" aria-hidden="true">${ok ? '✓' : '○'}</span><b>${t.title}</b></div>
      <p class="small">${t.goal}</p>
      ${ok ? html`<p class="small learned"><b>What you learned:</b> ${t.learned}</p>`
        : html`${t.hints.slice(0, shown).map((h, i) => html`<p class="small hint"><b>Hint ${i + 1}:</b> <span class="mono">${h}</span></p>`)}
          ${shown < t.hints.length ? html`<button type="button" class="btn btn-sm" data-hint="${t.id}">${shown ? 'Another hint' : 'Hint'}</button>` : ''}`}
    </li>`;
  }));
  if (done === TASKS.length) {
    $('#all-done').hidden = false;
    if (markEgg('sysadmin')) $('#all-done').append(' 🥚 Easter egg found: Sysadmin.');
  }
}
$('#tasks').addEventListener('click', (e) => {
  const id = e.target.closest('[data-hint]')?.dataset.hint; if (!id) return;
  revealed.set(id, (revealed.get(id) ?? 0) + 1); renderTasks();
});
const watcher = taskWatcher(sys, (t) => { term.write(`✓ Task done: ${t.title}\n`, 'c-ok'); renderTasks(); });

$('#reset').addEventListener('click', async () => {
  if (!confirm('Reset ewnix to factory settings? Every file you changed on this machine is lost.')) return;
  await sys.factoryReset();
  watcher.reset();
  shell.sessions.length = 0;
  sys.procs = sys.procs.filter((p) => !p.session);
  term.clear(); revealed.clear();
  term.write('Machine reset to factory settings.\n\n', 'c-warn');
  login(); prompt(); renderTasks(); term.focus();
});

login();
prompt();
renderTasks();
watcher.evaluate(null);
term.focus();
$('#boot-note')?.remove();
