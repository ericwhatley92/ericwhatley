// image.js: the factory-fresh ewnix disk. Builds the filesystem tree a new visitor starts with.
// Everything here is fictional. The machine has a few ordinary sysadmin problems baked in
// (a website that won't load, a runaway process), which the tasks on the page walk you through.
import { node } from './vfs.js';

export const HOST = 'ewnix';
export const GUEST_PASSWORD = 'guest';

// Binaries are files whose content starts with an ELF-looking marker naming the JS implementation.
export const ELF = '\x7fELF ewnix:';
export const bin = (impl, mode = 0o755, extra = '') => node.file(mode, 0, 0, `${ELF}${impl}\n${extra}`);

const BIN = ['sh', 'bash', 'ls', 'cat', 'cp', 'mv', 'rm', 'mkdir', 'rmdir', 'touch', 'ln', 'chmod', 'chown', 'chgrp', 'pwd', 'echo',
  'ps', 'kill', 'date', 'uname', 'hostname', 'grep', 'head', 'tail', 'wc', 'sort', 'uniq', 'sleep', 'true', 'false', 'env', 'id',
  'whoami', 'stat', 'df', 'more', 'less'];
const USR_BIN = ['find', 'which', 'groups', 'top', 'uptime', 'free', 'man', 'nano', 'vi', 'edit', 'pkg', 'curl', 'clear', 'sha256sum',
  'file', 'mail', 'help', 'pkill', 'du', 'cut', 'tee'];
const SBIN = ['init', 'cron', 'nginx', 'service', 'reboot', 'rsyslogd', 'sshd'];

// $5$salt$hex: a salted SHA-256. (Real sha256crypt runs 5,000 rounds; one round is fine for a toy.)
export async function hashPassword(pw, salt) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pw)));
  return `$5$${salt}$${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export const SITE_HTML = `<!doctype html>
<title>ewnix intranet</title>
<h1>It works!</h1>
<p>This page is served by nginx on ewnix. If you can read this, the web server can too.</p>
`;

const README = `Welcome to ewnix, a small fictional Linux-like server that runs in your browser.

You are logged in as guest. You're also this machine's administrator:
you're in the sudo group, so "sudo <command>" runs a command as root.
Your password is: ${GUEST_PASSWORD}

Nothing you do here leaves your browser, and the machine is saved between
visits. The "Reset machine" button puts everything back.

The panel next to the terminal has tasks. Some ideas to start:
  ls -l /          what's on this disk, and who owns it
  id               who you are, and which groups you're in
  cat /etc/passwd  every user on the machine
  ps aux           what's running
  man chmod        how permissions work
  help             every command
`;

export async function buildImage() {
  const D = node.dir, F = node.file;
  const guestShadow = await hashPassword(GUEST_PASSWORD, 'q8Zr2kTm');
  const samShadow = await hashPassword(crypto.getRandomValues(new Uint32Array(2)).join('-'), 'Lw0pR4ns');
  const dirOf = (list, extra = {}) => ({ ...Object.fromEntries(list.map((b) => [b, bin(b)])), ...extra });
  const usrbin = dirOf(USR_BIN, { sudo: bin('sudo', 0o4755), passwd: bin('passwd', 0o4755), crontab: bin('crontab', 0o2755) });
  usrbin.crontab.gid = 102;   // setgid crontab: it can write the spool directory, users can't

  const root = D(0o755, 0, 0, {
    bin: D(0o755, 0, 0, dirOf(BIN, { su: bin('su', 0o4755) })),
    sbin: D(0o755, 0, 0, dirOf(SBIN)),
    usr: D(0o755, 0, 0, {
      bin: D(0o755, 0, 0, usrbin),
      local: D(0o755, 0, 0, { bin: D(0o755, 0, 0) }),
      share: D(0o755, 0, 0, { doc: D(0o755, 0, 0, { 'ewnix': D(0o755, 0, 0, { 'permissions.txt': F(0o644, 0, 0, PERM_DOC) }) }) }),
    }),
    etc: D(0o755, 0, 0, {
      hostname: F(0o644, 0, 0, `${HOST}\n`),
      'os-release': F(0o644, 0, 0, 'NAME="ewnix"\nVERSION="1.0 (fictional)"\nPRETTY_NAME="ewnix 1.0, a Unix-like system in your browser"\n'),
      motd: F(0o644, 0, 0, 'ewnix 1.0 · a fictional server · nothing here leaves your browser\n'),
      passwd: F(0o644, 0, 0, [
        'root:x:0:0:root:/root:/bin/sh',
        'daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin',
        'www-data:x:33:33:web server:/var/www:/usr/sbin/nologin',
        'syslog:x:104:4:log daemon:/var/log:/usr/sbin/nologin',
        'guest:x:1000:1000:You:/home/guest:/bin/sh',
        'sam:x:1001:1001:Sam (a teammate):/home/sam:/bin/sh',
        'nobody:x:65534:65534:nobody:/nonexistent:/usr/sbin/nologin',
      ].join('\n') + '\n'),
      group: F(0o644, 0, 0, [
        'root:x:0:', 'daemon:x:1:', 'adm:x:4:syslog,guest', 'sudo:x:27:guest', 'www-data:x:33:', 'shadow:x:42:',
        'crontab:x:102:', 'team:x:1500:guest,sam', 'guest:x:1000:', 'sam:x:1001:', 'nogroup:x:65534:',
      ].join('\n') + '\n'),
      shadow: F(0o640, 0, 42, [
        'root:!:20430:0:99999:7:::', 'daemon:*:20430:0:99999:7:::', 'www-data:*:20430:0:99999:7:::', 'syslog:*:20430:0:99999:7:::',
        `guest:${guestShadow}:20430:0:99999:7:::`, `sam:${samShadow}:20430:0:99999:7:::`, 'nobody:*:20430:0:99999:7:::',
      ].join('\n') + '\n'),
      sudoers: F(0o440, 0, 0, '# Who may run what as whom.\nroot    ALL=(ALL:ALL) ALL\n%sudo   ALL=(ALL:ALL) ALL\n'),
      crontab: F(0o644, 0, 0, '# System jobs. Fields: minute hour day month weekday user command\n*/5 * * * * root /usr/sbin/rsyslogd --rotate\n'),
      nginx: D(0o755, 0, 0, { 'nginx.conf': F(0o644, 0, 0, 'user www-data;\nserver {\n    listen 80;\n    root /var/www/html;\n    index index.html;\n    error_log /var/log/nginx/error.log;\n}\n') }),
      pkg: D(0o755, 0, 0, {
        'sources.list': F(0o644, 0, 0, '# Package sources. Every package is checked against the repo key before install.\nmain  https://pkg.ewnix.example/main  signed-by=/etc/pkg/keys/ewnix-main.pub\n'),
        keys: D(0o755, 0, 0, { 'ewnix-main.pub': F(0o644, 0, 0, '-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE (fictional key, for show)\n-----END PUBLIC KEY-----\n') }),
      }),
      profile: F(0o644, 0, 0, 'export PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin\n'),
    }),
    home: D(0o755, 0, 0, {
      guest: D(0o750, 1000, 1000, {
        'README.txt': F(0o644, 1000, 1000, README),
        '.profile': F(0o644, 1000, 1000, '# runs when you log in\nexport EDITOR=nano\n'),
        'report-gen.py': F(0o644, 1000, 1000, '# Generates the monthly report. Has a bug: never stops looping.\nwhile True:\n    pass\n'),
      }),
      sam: D(0o750, 1001, 1001, { 'todo.txt': F(0o600, 1001, 1001, 'renew the TLS cert before it expires\n') }),
    }),
    root: D(0o700, 0, 0, { '.profile': F(0o644, 0, 0, 'export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin\n') }),
    srv: D(0o755, 0, 0),
    tmp: D(0o1777, 0, 0),
    dev: D(0o755, 0, 0, { null: node.dev() }),
    var: D(0o755, 0, 0, {
      www: D(0o755, 0, 0, { html: D(0o755, 0, 0, {
        // The bug for the "website is down" task: deployed with a private mode, owned by guest.
        'index.html': F(0o600, 1000, 1000, SITE_HTML),
      }) }),
      log: D(0o755, 0, 0, {
        syslog: F(0o640, 104, 4, 'ewnix kernel: booting ewnix 1.0\newnix systemd: Started nginx web server.\newnix cron[211]: (CRON) INFO (pidfile fd = 3)\n'),
        'cron.log': F(0o640, 0, 4, ''),
        nginx: D(0o755, 0, 0, { 'error.log': F(0o640, 33, 4, 'Dec 07 23:58:12 ewnix [error] 302#302: *1 open() "/var/www/html/index.html" failed (13: Permission denied), client: 10.0.0.7, server: localhost, request: "GET / HTTP/1.1"\n') }),
        'auth.log': F(0o640, 104, 4, ''),
      }),
      spool: D(0o755, 0, 0, { cron: D(0o755, 0, 0, { crontabs: D(0o1730, 0, 102) }) }),
      mail: D(0o2775, 0, 0),
      lib: D(0o755, 0, 0, { pkg: D(0o755, 0, 0, { installed: F(0o644, 0, 0, 'coreutils 9.4\nnginx 1.26\ncron 3.0\n') }) }),
    }),
  });
  return root;
}

const PERM_DOC = `How Unix permissions work, in one page

Every file has an owner, a group and nine permission bits:

  -rw-r-----  guest  team  notes.txt
   └┬┘└┬┘└┬┘
    │  │  └─ everyone else (other): nothing
    │  └──── members of the team group: read
    └─────── the owner, guest: read and write

  r = read (4)   w = write (2)   x = execute, or for a directory, enter it (1)

So rw-r----- is 6, 4, 0, written "chmod 640 notes.txt".

Directories: r lists the names, x lets you go in and reach files inside,
w lets you create, delete and rename entries.

The kernel checks exactly one class: if you're the owner, only the owner bits
count, even if the group or other bits would allow more.

Special bits:
  setuid (4000)  a program runs as its owner. passwd uses this to edit /etc/shadow.
  setgid (2000)  on a directory: new files inherit the directory's group.
  sticky (1000)  on a directory: only a file's owner can delete it. /tmp has it.

root skips these checks, which is why you use sudo only when you must.
`;
