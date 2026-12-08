// tasks.js: the sysadmin tasks shown next to the terminal. Each check looks at the machine's actual
// state (file modes, owners, the process table, cron's log), so any correct fix counts, not one
// magic command.
import { S_ISGID } from './vfs.js';

const node = (sys, path) => sys.vfs.raw(path);

export const TASKS = [
  {
    id: 'whoami', title: 'Find out who you are',
    goal: 'Which user are you, and which groups are you in? Groups decide a lot of what you can touch.',
    hints: ['There’s a two-letter command for this.', 'Run: id'],
    check: (sys, ev) => ev?.type === 'cmd' && ['id', 'groups', 'whoami'].includes(ev.name),
    learned: 'You’re uid 1000 (guest). Being in adm lets you read logs; being in sudo lets you act as root when you need to; team is for shared work.',
  },
  {
    id: 'private', title: 'Keep a secret',
    goal: 'Create ~/notes.txt that you can read and write, and nobody else can read at all.',
    hints: ['Make the file (touch or nano), then change its mode.', 'chmod 600 ~/notes.txt  (rw for you, nothing for group or other). Check with ls -l ~/notes.txt'],
    check: (sys) => { const n = node(sys, '/home/guest/notes.txt'); return !!n && n.t === 'f' && n.uid === 1000 && (n.mode & 0o600) === 0o600 && (n.mode & 0o077) === 0; },
    learned: 'Mode 600 = rw------- : read and write for the owner, nothing for group or other. Your home is 750, which already keeps out everyone outside your group.',
  },
  {
    id: 'website', title: 'The website is down',
    goal: 'curl http://localhost/ returns 403 Forbidden. Find out why from the logs and fix it, without making the page writable by everyone.',
    hints: ['nginx writes its errors to /var/log/nginx/error.log. You can read it: you’re in the adm group.', 'nginx reads files as www-data. Look at ls -l /var/www/html/index.html: who can read it? Fix with something like sudo chmod 644 /var/www/html/index.html, then curl again.'],
    check: (sys, ev, st) => {
      const n = node(sys, '/var/www/html/index.html');
      if (!n || (n.mode & 0o002)) return false;
      if (ev?.type === 'curl' && ev.status === 200) st.ok200 = true;
      return !!st.ok200;
    },
    learned: 'A daemon only gets the permissions of the user it runs as. nginx’s worker is www-data, so it needs read access to the page (and x on every directory above it). 644 lets everyone read; 640 with group www-data is tighter.',
  },
  {
    id: 'runaway', title: 'Something is eating the CPU',
    goal: 'The machine feels slow. Find the process using almost all the CPU and stop it.',
    hints: ['top or ps aux shows CPU use per process.', 'It’s yours, so you don’t need sudo: kill 1337 (or kill -9 if it ignores you).'],
    check: (sys) => !sys.procs.some((p) => p.cmd.includes('report-gen')),
    learned: 'kill sends a signal. TERM (the default) asks a process to exit; KILL (-9) can’t be refused. You may signal your own processes; root may signal anyone’s.',
  },
  {
    id: 'install', title: 'Install a tool',
    goal: 'Install the tree package and use it to look at /etc.',
    hints: ['Installing software changes /usr/bin, which only root can write.', 'sudo pkg install tree, then: tree /etc'],
    check: (sys, ev, st) => {
      if (ev?.type === 'cmd' && ev.name === 'tree') st.ran = true;
      return !!st.ran && /^tree /m.test(node(sys, '/var/lib/pkg/installed')?.c ?? '');
    },
    learned: 'pkg checked the package’s signature against the repository’s public key before installing it. That’s what stops a tampered package from getting onto the machine.',
  },
  {
    id: 'cron', title: 'Schedule a job',
    goal: 'Use crontab to run a command every minute as yourself, then wait for it to run. (A cron minute here is 10 seconds.)',
    hints: ['crontab -e opens your crontab in the editor. One line per job: minute hour day month weekday command.', 'Add the line  * * * * * date >> ~/ticks.txt  then save, wait a few seconds, and cat ~/ticks.txt'],
    check: (sys, ev) => ev?.type === 'cron' && ev.uid === 1000,
    learned: 'cron runs your job with your permissions, not root’s, and mails its output to you (try mail). System jobs live in /etc/crontab, which has an extra column for the user.',
  },
  {
    id: 'shared', title: 'Set up a team folder',
    goal: 'Make /srv/team where the team group can create and edit files, nobody else can even look inside, and new files automatically belong to team.',
    hints: ['/srv belongs to root, so creating the folder needs sudo. Then set its group to team.', 'sudo mkdir /srv/team && sudo chgrp team /srv/team && sudo chmod 2770 /srv/team  (2 = setgid: new files inherit the folder’s group)'],
    check: (sys) => {
      const n = node(sys, '/srv/team'), team = sys.group('team');
      return !!n && n.t === 'd' && !!team && n.gid === team.gid && (n.mode & 0o070) === 0o070 && (n.mode & 0o007) === 0 && !!(n.mode & S_ISGID);
    },
    learned: '2770 is rwxrws---: the group can do everything, other gets nothing, and the setgid bit on a directory makes new files inside inherit its group, so teammates can always edit each other’s files.',
  },
];

// Watches events, keeps per-task scratch state, and records completions on the System.
export function taskWatcher(sys, onChange) {
  const scratch = Object.fromEntries(TASKS.map((t) => [t.id, {}]));
  const evaluate = (ev) => {
    if (sys.flags?.meltdown) return; // a wiped machine completes nothing
    let changed = false;
    for (const t of TASKS) {
      if (sys.done.has(t.id)) continue;
      let ok = false;
      try { ok = t.check(sys, ev, scratch[t.id]); } catch { ok = false; }
      if (ok) { sys.done.add(t.id); changed = true; onChange?.(t); }
    }
    if (changed) sys.save();
  };
  sys.on((type, data) => evaluate({ type, ...data }));
  return { evaluate, reset: () => Object.values(scratch).forEach((st) => { for (const k in st) delete st[k]; }) };
}
