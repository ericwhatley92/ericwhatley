// system.js: the "kernel" around the filesystem. Users and groups are read from /etc/passwd,
// /etc/group and /etc/shadow on every lookup, so editing those files (as root) really changes
// the machine. Also: the process table, cron, and saving the machine to localStorage.
import { VFS, node } from './vfs.js';
import { buildImage, hashPassword, HOST } from './image.js';
import { store } from '../utils.js';

const SAVE_KEY = 'os:v1';
export const CRON_SECONDS = 10;          // one cron "minute" lasts this many real seconds

const KERNEL = Object.freeze({ ruid: 0, euid: 0, egid: 0, groups: [] });

function bootProcs() {
  const t = Date.now();
  return [
    { pid: 1, ppid: 0, uid: 0, cmd: '/sbin/init', cpu: 0.0, mem: 0.3, tty: '?', start: t },
    { pid: 211, ppid: 1, uid: 0, cmd: '/usr/sbin/cron -f', cpu: 0.0, mem: 0.1, tty: '?', start: t, svc: 'cron' },
    { pid: 240, ppid: 1, uid: 104, cmd: '/usr/sbin/rsyslogd -n', cpu: 0.1, mem: 0.4, tty: '?', start: t, svc: 'rsyslog' },
    { pid: 301, ppid: 1, uid: 0, cmd: 'nginx: master process /usr/sbin/nginx', cpu: 0.0, mem: 0.6, tty: '?', start: t, svc: 'nginx' },
    { pid: 302, ppid: 301, uid: 33, cmd: 'nginx: worker process', cpu: 0.1, mem: 0.9, tty: '?', start: t, svc: 'nginx' },
    { pid: 330, ppid: 1, uid: 0, cmd: 'sshd: /usr/sbin/sshd -D', cpu: 0.0, mem: 0.5, tty: '?', start: t, svc: 'sshd' },
  ];
}

export class System {
  constructor() {
    this.listeners = new Set();
    this.shell = null;                 // set by the page: runs cron jobs
  }

  async boot() {
    const saved = store.get(SAVE_KEY, null);
    if (saved?.fs) {
      this.vfs = new VFS(saved.fs);
      this.procs = saved.procs; this.nextPid = saved.nextPid; this.minute = saved.minute ?? 0;
      this.done = new Set(saved.done ?? []); this.history = saved.history ?? []; this.sudoUntil = 0;
      this.flags = saved.flags ?? {};
    } else await this.factoryReset(false);
    return this;
  }

  async factoryReset(save = true) {
    this.vfs = new VFS(await buildImage());
    this.procs = bootProcs();
    // A runaway job guest started earlier: one of the tasks is to find it and stop it.
    this.procs.push({ pid: 1337, ppid: 1, uid: 1000, cmd: 'python3 /home/guest/report-gen.py', cpu: 98.7, mem: 2.1, tty: 'pts/0', start: Date.now() - 3 * 3600e3 });
    this.nextPid = 1400; this.minute = 0; this.done = new Set(); this.history = []; this.sudoUntil = 0; this.flags = {};
    if (save) this.save();
  }

  save() {
    store.set(SAVE_KEY, { fs: this.vfs.root, procs: this.procs, nextPid: this.nextPid, minute: this.minute, done: [...this.done], history: this.history.slice(-200), flags: this.flags });
  }

  // ── events, for the task checker and the page
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(type, data = {}) { for (const fn of this.listeners) fn(type, data); }

  // ── users and groups, straight from /etc
  readEtc(name) { return this.vfs.raw(`/etc/${name}`)?.c ?? ''; }
  users() {
    return this.readEtc('passwd').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => {
      const [name, , uid, gid, gecos, home, shell] = l.split(':');
      return { name, uid: +uid, gid: +gid, gecos, home, shell };
    }).filter((u) => u.name && Number.isFinite(u.uid));
  }
  groups() {
    return this.readEtc('group').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => {
      const [name, , gid, members = ''] = l.split(':');
      return { name, gid: +gid, members: members.split(',').filter(Boolean) };
    }).filter((g) => g.name && Number.isFinite(g.gid));
  }
  user(key) { return this.users().find((u) => (typeof key === 'number' ? u.uid === key : u.name === key)) ?? null; }
  group(key) { return this.groups().find((g) => (typeof key === 'number' ? g.gid === key : g.name === key)) ?? null; }
  uname(uid) { return this.user(uid)?.name ?? String(uid); }
  gname(gid) { return this.group(gid)?.name ?? String(gid); }
  groupsOf(u) { return [u.gid, ...this.groups().filter((g) => g.members.includes(u.name) && g.gid !== u.gid).map((g) => g.gid)]; }

  // a fresh login context for a user: what the shell gets after su, sudo -i, or boot
  login(u) {
    const path = u.uid === 0 ? '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin' : '/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin';
    return {
      ruid: u.uid, euid: u.uid, egid: u.gid, groups: this.groupsOf(u), cwd: u.home,
      env: { HOME: u.home, USER: u.name, LOGNAME: u.name, SHELL: u.shell, PATH: path, HOSTNAME: HOST, EDITOR: 'nano', PWD: u.home },
    };
  }

  shadowEntry(name) { return this.readEtc('shadow').split('\n').find((l) => l.startsWith(name + ':'))?.split(':')[1] ?? null; }
  async checkPassword(name, pw) {
    const h = this.shadowEntry(name);
    if (!h || !h.startsWith('$5$')) return false;            // ! and * mean "no password login"
    const salt = h.split('$')[2];
    return (await hashPassword(pw, salt)) === h;
  }
  async setPassword(name, pw) {
    const salt = [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(36)).join('').slice(0, 8);
    const h = await hashPassword(pw, salt);
    const f = this.vfs.raw('/etc/shadow');
    f.c = f.c.split('\n').map((l) => (l.startsWith(name + ':') ? [name, h, ...l.split(':').slice(2)].join(':') : l)).join('\n');
    f.mtime = Date.now();
  }

  // ── processes
  spawn(p) { const pid = this.nextPid++; this.procs.push({ pid, ppid: 1, cpu: 0, mem: 0.1, tty: '?', start: Date.now(), ...p }); return pid; }
  exit(pid) { this.procs = this.procs.filter((p) => p.pid !== pid); }
  proc(pid) { return this.procs.find((p) => p.pid === pid); }
  service(name) { return this.procs.filter((p) => p.svc === name); }

  // kill(2): you may signal your own processes; root may signal anything
  kill(pid, sig, ctx) {
    const p = this.proc(pid);
    if (!p) return 'ESRCH';
    if (ctx.euid !== 0 && ctx.ruid !== p.uid && ctx.euid !== p.uid) return 'EPERM';
    if (sig === 0) return null;
    if (pid === 1) return 'EPERM';                            // init ignores signals it hasn't asked for
    if (sig === 19 /* STOP */) { p.stat = 'T'; p.cpu = 0; return null; }
    if (sig === 18 /* CONT */) { delete p.stat; return null; }
    if (sig === 1 /* HUP */ && p.svc) { p.start = Date.now(); return null; }   // daemons reload on HUP
    // a master process takes its workers with it
    const kids = this.procs.filter((c) => c.ppid === pid).map((c) => c.pid);
    this.procs = this.procs.filter((c) => c.pid !== pid && !kids.includes(c.pid));
    this.emit('kill', { pid, cmd: p.cmd });
    return null;
  }

  startService(name) {
    if (this.service(name).length) return false;
    const t = Date.now();
    if (name === 'nginx') {
      this.procs.push({ pid: this.nextPid, ppid: 1, uid: 0, cmd: 'nginx: master process /usr/sbin/nginx', cpu: 0, mem: 0.6, tty: '?', start: t, svc: 'nginx' });
      this.procs.push({ pid: this.nextPid + 1, ppid: this.nextPid, uid: 33, cmd: 'nginx: worker process', cpu: 0.1, mem: 0.9, tty: '?', start: t, svc: 'nginx' });
      this.nextPid += 2;
    } else if (name === 'cron') this.spawn({ uid: 0, cmd: '/usr/sbin/cron -f', svc: 'cron' });
    else if (name === 'rsyslog') this.spawn({ uid: 104, cmd: '/usr/sbin/rsyslogd -n', svc: 'rsyslog' });
    else if (name === 'sshd') this.spawn({ uid: 0, cmd: 'sshd: /usr/sbin/sshd -D', svc: 'sshd' });
    else return null;
    return true;
  }

  reboot() {
    const keep = this.procs.filter((p) => p.session);          // the shell you're typing in survives our pretend reboot
    this.procs = [...bootProcs(), ...keep];
    const tmp = this.vfs.raw('/tmp'); if (tmp) tmp.c = {};      // /tmp is cleared at boot
    this.log('syslog', 'ewnix kernel: reboot requested. Booting ewnix 1.0');
  }

  log(file, line) {
    const f = this.vfs.raw(`/var/log/${file}`);
    if (!f) return;
    const ts = new Date().toLocaleString('en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).replace(',', '');
    f.c += `${ts} ${HOST} ${line}\n`;
  }

  // ── cron: every CRON_SECONDS, run whatever is due in /etc/crontab and /var/spool/cron/crontabs/*
  static due(field, n, mod) {
    if (field === '*') return true;
    const step = field.match(/^\*\/(\d+)$/); if (step) return n % +step[1] === 0;
    return field.split(',').some((v) => +v === n % mod);
  }
  jobs() {
    const out = [];
    const parse = (text, owner) => {
      for (const raw of text.split('\n')) {
        const l = raw.trim(); if (!l || l.startsWith('#')) continue;
        const f = l.split(/\s+/);
        if (owner == null) { if (f.length >= 7) out.push({ when: f.slice(0, 5), user: f[5], cmd: f.slice(6).join(' ') }); }
        else if (f.length >= 6) out.push({ when: f.slice(0, 5), user: owner, cmd: f.slice(5).join(' ') });
      }
    };
    parse(this.readEtc('crontab'), null);
    const spool = this.vfs.raw('/var/spool/cron/crontabs');
    for (const [name, f] of Object.entries(spool?.c ?? {})) if (f.t === 'f' && this.user(name) && this.user(name).uid === f.uid) parse(f.c, name);
    return out;
  }
  async cronTick() {
    if (!this.service('cron').length) return;                 // stop cron and nothing runs: try it
    this.minute++;
    const m = this.minute, h = Math.floor(m / 60);
    for (const job of this.jobs()) {
      const [mi, hr] = job.when;
      // ewnix's cron only counts minutes and hours; day, month and weekday fields are ignored
      if (!System.due(mi, m, 60) || !System.due(hr, h, 24)) continue;
      const u = this.user(job.user); if (!u) continue;
      const pid = this.spawn({ uid: u.uid, cmd: `/bin/sh -c ${job.cmd}`, ppid: 211 });
      this.log('cron.log', `CRON[${pid}]: (${u.name}) CMD (${job.cmd})`);
      let output = '';
      try { output = (await this.shell?.runDetached(job.cmd, this.login(u))) ?? ''; }
      catch (e) { output = String(e.message ?? e); }
      this.exit(pid);
      if (output.trim()) {
        // cron mails a job's output to its owner. Read it with: mail
        const box = `/var/mail/${u.name}`;
        let f = this.vfs.raw(box);
        if (!f) { f = node.file(0o600, u.uid, u.gid, ''); this.vfs.raw('/var/mail').c[u.name] = f; }
        f.c += `From cron@${HOST}  ${new Date().toString().slice(0, 24)}\nSubject: Cron <${u.name}@${HOST}> ${job.cmd}\n\n${output.trimEnd()}\n\n`;
      }
      this.emit('cron', { user: u.name, uid: u.uid, cmd: job.cmd, output });
    }
    this.save();
  }
}

export { KERNEL };
