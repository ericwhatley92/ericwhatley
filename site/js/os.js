// os.js: the /os page. Boots ewnix (from this browser's saved copy, or factory fresh), logs in as
// guest, and wires the terminal, cron's clock and the task panel together.
import { $, html, toHTML, markEgg, sleep, reducedMotion } from './utils.js';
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

let dead = !!sys.flags.meltdown && !sys.flags.meltdown.pending;
async function runLine(line) {
  if (!line.trim()) return;
  if (dead) { term.write(`-sh: ${line.trim().split(/\s+/)[0]}: No such file or directory\n`, 'c-err'); return; }
  term.busy = true;
  term.root.classList.add('busy');
  try { await shell.interactive(line, io); }
  catch (e) { term.write(`sh: internal error: ${e.message}\n`, 'c-err'); console.error(e); }
  if (exiting) {
    exiting = false;
    term.write('logout\n', 'c-dim');
    if (!shell.popSession()) { term.write(`\n${HOST} login: guest (logged back in automatically)\n`, 'c-dim'); login(); }
  }
  if (sys.flags.meltdown?.pending) { await meltdown(); return; }
  term.busy = false;
  term.root.classList.remove('busy');
  sys.save();
  prompt();
  watcher.evaluate(null);
}

// ── sudo rm -rf /: ewnix lets you, and then it's gone
async function meltdown() {
  const M = sys.flags.meltdown;
  M.pending = false; dead = true;
  sys.save();
  renderTasks();
  const fast = reducedMotion();
  for (let i = 0; i < M.paths.length; i++) { term.write(`removed '${M.paths[i]}'\n`, 'c-dim'); if (!fast && i % 5 === 0) await sleep(10); }
  if (M.paths.length > 400) term.write('removed …\n', 'c-dim');
  for (const [l, ms] of [['cron[214]: /bin/sh: No such file or directory', 300], ['sshd[88]: fatal: /etc/ssh/sshd_config: No such file or directory', 250], ['-sh: /etc/profile: No such file or directory', 250], ['systemd-journald[61]: Failed to write entry: No such file or directory', 500]]) { term.write(`${l}\n`, 'c-err'); if (!fast) await sleep(ms); }
  term.write('\n[ 4242.133701] Kernel panic - not syncing: Attempted to kill init! exitcode=0x00007f00\n[ 4242.133702] ---[ end Kernel panic - not syncing: Attempted to kill init! ]---\n', 'c-err');
  showDead(true);
}
function showDead(fresh) {
  const M = sys.flags.meltdown, lost = M.lost ?? [];
  term.root.classList.add('dead');
  term.input.disabled = true;
  term.busy = false; term.root.classList.remove('busy');
  term.setPrompt('', false);
  $('#status').textContent = 'ewnix is not running';
  const egg = fresh && markEgg('rmrf');
  const box = $('#dead');
  box.hidden = false;
  box.innerHTML = toHTML(html`<h2>💀 ewnix is gone.</h2>
    <p>You ran <span class="mono">rm -rf /</span> as root. Nothing stopped you: every program, every config file, every user’s home directory, and the logs that would have shown what happened. The machine panicked because the first program it ever runs no longer exists.</p>
    <p class="bad"><b>Your task progress is gone too.</b> ${lost.length ? html`You had finished ${lost.length} of ${TASKS.length} tasks (${lost.map((id) => TASKS.find((t) => t.id === id)?.title ?? id).join(', ')}). All of it went with the disk.` : 'You hadn’t finished any tasks yet, which is the only good news here.'}</p>
    <p><b>In the real world,</b> this is where you walk into your boss’s office and explain it. Then everyone finds out whether the backups actually restore, and how long the business is down while they do.</p>
    <p><b>What would have saved you:</b></p>
    <ul>
      <li>${M.guarded ? html`Real Linux would have refused this exact command: GNU <span class="mono">rm</span> won’t touch <span class="mono">/</span> without <span class="mono">--no-preserve-root</span>, a guard added after enough people did exactly this. ewnix took the guard out to show you why it’s there. <span class="mono">rm -rf /*</span> has no such guard anywhere.` : html`Nothing in real Linux stops <span class="mono">rm -rf /*</span>: the shell expands the * into a list of folders before rm ever sees a lone slash.`}</li>
      <li><span class="mono">sudo</span> isn’t a password for “do it anyway”. It’s you taking responsibility for the command. Read it twice, especially the spaces: <span class="mono">rm -rf / tmp/build</span> is one typo away from a normal cleanup.</li>
      <li>Least privilege: work as a normal user and borrow root only for the one command that needs it.</li>
      <li>Backups you’ve tested restoring, and snapshots before risky work. A backup you’ve never restored is a hope, not a backup.</li>
    </ul>
    ${egg ? html`<p>🥚 Easter egg found: Disaster recovery.</p>` : ''}
    <div class="row"><button type="button" class="btn primary" id="reinstall">Reinstall ewnix from scratch</button></div>`);
  $('#reinstall').addEventListener('click', () => reinstall());
  if (fresh) box.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
}
async function reinstall(msg = 'Reinstalled ewnix from the original image. Every task starts over.') {
  await sys.factoryReset();
  dead = false;
  watcher.reset();
  shell.sessions.length = 0;
  sys.procs = sys.procs.filter((p) => !p.session);
  term.root.classList.remove('dead');
  term.input.disabled = false;
  $('#dead').hidden = true;
  term.busy = false; term.root.classList.remove('busy');
  term.clear(); revealed.clear();
  term.write(`${msg}\n\n`, 'c-warn');
  login(); prompt(); renderTasks(); term.focus();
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
  if (dead) return;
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
  if (!dead && !confirm('Reset ewnix to factory settings? Every file you changed on this machine is lost.')) return;
  await reinstall('Machine reset to factory settings.');
});

if (dead) {
  // it stays dead across reloads, until it's reinstalled
  term.write('ewnix boot: /sbin/init: No such file or directory\n[    2.000017] Kernel panic - not syncing: No working init found.\n', 'c-err');
  renderTasks();
  showDead(false);
} else {
  login();
  prompt();
  renderTasks();
  watcher.evaluate(null);
  term.focus();
}
$('#boot-note')?.remove();
