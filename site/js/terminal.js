// terminal.js — a tiny shell. Commands live in a Proxy so unknown commands
// still resolve to *something* (a helpful "did you mean").
import { $, html, raw, toHTML, sleep, lev, emit, cyrb53, since, fmtMonth, toast } from './utils.js';
import { EXPERIENCE, CERTS, EDUCATION, SKILL_PORTS, CONFIG } from './data.js';
import { egg, matrix, confetti, EGGS, found } from './eggs.js';

const out = () => $('#term-out');
const input = () => $('#term-input');
const history = [];
let hIdx = 0;
let mode = 'shell';          // 'shell' | 'vim'
let vimAttempts = 0;

function print(content, cls = '') {
  const line = document.createElement('div');
  line.className = `tl ${cls}`;
  line.innerHTML = typeof content === 'string' ? toHTML(content) : toHTML(content);
  out().append(line);
  out().scrollTop = out().scrollHeight;
  return line;
}
const blank = () => print('');

// ── ~/games is a real directory: ls lists it, cd opens the games page
const isGamesDir = (p) => /^(\.\/|~\/)?games\/?$/.test(p);
function listGames() {
  print(html`<span class="t-accent">release-gate/</span>  <span class="t-accent">common-picture/</span>  <span class="t-accent">career/</span>  patch  phish  firewall`);
  print(html`<span class="t-dim">play patch|phish|firewall runs one here. </span><span class="t-cmd">cd games</span><span class="t-dim"> opens all of them.</span>`);
}

// ── the command table ──────────────────────────────────────────
const base = {
  help: {
    desc: 'list commands',
    run() {
      print(html`<span class="t-accent">Available commands</span>`);
      Object.entries(base).filter(([, c]) => !c.hidden).forEach(([k, c]) =>
        print(html`  <span class="t-cmd">${k.padEnd(11)}</span><span class="t-dim">${c.desc}</span>`));
      print(html`<span class="t-dim">Tip: Tab completes, ↑/↓ walks history. Some commands are not listed. Obviously.</span>`);
    },
  },
  whoami: {
    desc: 'who is this guy',
    run() {
      print(html`<span class="t-accent">${CONFIG.name}</span> — cybersecurity engineer, team lead, recovering software engineer.`);
      print(`Based in ${CONFIG.location}. Active security clearance (level withheld on a public site: OPSEC).`);
      print('Turns "we need to be compliant" into automation, process, and a team that ships.');
    },
  },
  ls: {
    desc: 'list files',
    run(args) {
      if (args.some((a) => isGamesDir(a))) return listGames();
      if (args.some((a) => /^-\w*l/.test(a))) {
        print('total 1337');
        [['drwxr-xr-x', 'guest', '.'], ['drwxr-xr-x', 'root ', '..'], ['drwx--x--x', 'root ', '<span class="t-warn">.ring0/</span>'], ['-rw-------', 'root ', '.secrets'],
          ['-rw-r--r--', 'guest', 'resume.txt'], ['-rw-r--r--', 'guest', 'resume.pdf'], ['-rw-r--r--', 'guest', 'certs.txt'], ['-rw-r--r--', 'guest', 'education.txt'], ['-r--------', 'root ', 'clearance.txt'], ['-rw-r--r--', 'guest', 'skills.nmap'], ['drwxr-xr-x', 'guest', 'games/']]
          .forEach(([m, o, n]) => print(html`<span class="t-dim">${m}  1 ${o} ${o}  4096 Dec  5 13:37</span> ${raw(n)}`));
      } else if (args.includes('-a')) print(html`<span class="t-dim">.  ..  </span><span class="t-warn">.ring0/</span>  .secrets  resume.txt  resume.pdf  certs.txt  education.txt  clearance.txt  skills.nmap  games/`);
      else print('resume.txt  resume.pdf  certs.txt  education.txt  clearance.txt  skills.nmap  games/');
    },
  },
  cat: {
    desc: 'read a file',
    run([f]) {
      const files = {
        'resume.txt': () => base.experience.run(),
        'certs.txt': () => base.certs.run(),
        'education.txt': () => base.education.run(),
        'skills.nmap': () => base.nmap.run(),
        '.secrets': () => { print('cat: .secrets: Permission denied'); print(html`<span class="t-dim">(least privilege — Eric would be proud. The directory next to it is only --x, though. You can't list it. You can enter it.)</span>`); },
        '.ring0': () => print('cat: .ring0: Is a directory. Try cd.'),
        'clearance.txt': () => {
          print(html`<span class="t-err">cat: clearance.txt: Permission denied (need-to-know)</span>`);
          print('Status: active. The level stays off a public website. That is the OPSEC part.');
          print(html`<span class="t-dim">Cleared to know? Run </span><span class="t-cmd">contact</span><span class="t-dim"> and ask.</span>`);
        },
        'resume.pdf': () => { print('cat: resume.pdf: binary file. Try: wget resume.pdf'); },
      };
      if (!f) return print('usage: cat <file>');
      if (isGamesDir(f)) return print(`cat: ${f}: Is a directory. Try ls ${f} or cd ${f}.`);
      (files[f] || (() => print(`cat: ${f}: No such file or directory`)))();
    },
  },
  experience: {
    desc: 'work history (git log style)',
    run() { base.git.run(['log']); },
  },
  git: {
    desc: 'git log, git blame…',
    run([sub]) {
      if (sub === 'log') {
        EXPERIENCE.forEach((r) => {
          const sha = cyrb53(r.title + r.company).toString(16).slice(0, 7);
          print(html`<span class="t-warn">${sha}</span> <span class="t-accent">(${r.branch})</span> ${r.title} <span class="t-dim">— ${r.company}, ${fmtMonth(r.start)}–${fmtMonth(r.end)}</span>`);
        });
      } else if (sub === 'blame') print('Every line: Eric Whatley. Every bug: also Eric Whatley. Accountability is a feature.');
      else if (sub === 'push') print(html`<span class="t-err">! [rejected] main -> main (protected branch — needs 1 approving review)</span>`);
      else print('usage: git log | git blame | git push');
    },
  },
  certs: {
    desc: 'certifications',
    run() { CERTS.forEach((c) => print(html`<span class="t-ok">✔</span> ${c}`)); },
  },
  education: {
    desc: 'degrees',
    run() { EDUCATION.forEach((e) => print(html`<span class="t-accent">${e.degree}</span> — ${e.school} (${e.year})<br><span class="t-dim">  ${e.note}</span>`)); },
  },
  nmap: {
    desc: 'scan for skills',
    async run() {
      print(`Starting Nmap 7.95 at ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`);
      print('Nmap scan report for ericwhatley.com');
      print(html`<span class="t-dim">PORT       STATE SERVICE     VERSION</span>`);
      for (const p of SKILL_PORTS) {
        await sleep(70);
        print(html`${p.port.padEnd(10)} <span class="t-ok">open</span>  ${p.service.padEnd(11)} ${p.items.slice(0, 4).join(', ')}…`);
      }
      print(html`<span class="t-dim">1 human up. 0 cookies found. Recommendation: </span><span class="t-accent">hire</span>`);
    },
  },
  neofetch: {
    desc: 'system info',
    run() {
      const u = since(CONFIG.careerStart);
      const art = [
        '   ______   __          __ ',
        '  |  ____|  \\ \\        / / ',
        '  | |__      \\ \\  /\\  / /  ',
        '  |  __|      \\ \\/  \\/ /   ',
        '  | |____      \\  /\\  /    ',
        '  |______|      \\/  \\/     ',
      ];
      const info = [
        html`<span class="t-accent">eric</span>@<span class="t-accent">ericwhatley.com</span>`,
        html`<span class="t-warn">OS:</span> Human 1.0 (Huntsville, AL)`,
        html`<span class="t-warn">Uptime:</span> ${u.y}y ${u.m}m ${u.d}d in industry`,
        html`<span class="t-warn">Shell:</span> PowerShell, bash, the occasional Lua`,
        html`<span class="t-warn">Certs:</span> CISSP, CISM, Sec+, PSM I`,
        html`<span class="t-warn">Packages:</span> ${SKILL_PORTS.reduce((n, p) => n + p.items.length, 0)} (ansible, terraform, ollama…)`,
      ];
      art.forEach((a, i) => print(html`<span class="t-ok">${a}</span>  ${info[i] || ''}`, 'pre'));
    },
  },
  contact: {
    desc: 'how to reach Eric',
    run() {
      const email = [...CONFIG.emailReversed].reverse().join('');
      print(html`email: <a href="mailto:${email}">${email}</a>`);
      if (CONFIG.linkedin) print(html`linkedin: <a href="${CONFIG.linkedin}" target="_blank" rel="noopener">${CONFIG.linkedin}</a>`);
    },
  },
  hire: {
    desc: 'the correct choice',
    run() {
      print(html`<span class="t-ok">✔ Offer letter template generated.</span>`);
      print(html`<span class="t-dim">Opening contact section…</span>`);
      emit('hire');
    },
  },
  games: {
    desc: 'list mini-games',
    run() {
      print('play patch     — Patch Tuesday: patch CVEs before they become POA&Ms');
      print('play phish     — Phish or Legit: trust nothing');
      print('play firewall  — Firewall: default deny, but don’t block the CEO');
      print(html`<span class="t-dim">Two bigger ones, and the full list:</span> <a href="/games">/games</a>`);
    },
  },
  play: {
    desc: 'play <game>',
    run([g]) {
      const map = { patch: 'patch', phish: 'phish', firewall: 'firewall' };
      if (!map[g]) return base.games.run();
      print(`Launching ${g}…`);
      emit('play', map[g]);
    },
  },
  wget: {
    desc: 'download the résumé (PDF)',
    async run([f = 'resume.pdf']) {
      if (!/^(resume\.pdf|resume|cv)$/i.test(f.replace(/^.*\//, ''))) return print(`wget: ${f}: 404 Not Found. Try: wget resume.pdf`);
      print(`--${new Date().toISOString().slice(0, 19).replace('T', ' ')}--  https://ericwhatley.com${CONFIG.resume}`);
      for (const p of [24, 61, 100]) { await sleep(180); print(html`<span class="t-dim">resume.pdf  ${String(p).padStart(3)}%[${'='.repeat(p / 10)}${p < 100 ? '>' : ''}${' '.repeat(10 - p / 10)}]</span>`); }
      const a = Object.assign(document.createElement('a'), { href: CONFIG.resume, download: 'Eric-Whatley-Resume.pdf' });
      document.body.append(a); a.click(); a.remove();
      print(html`<span class="t-ok">‘resume.pdf’ saved.</span> <span class="t-dim">(sha256 verified, obviously)</span>`);
    },
  },
  mode: {
    desc: 'mode professional | engineering',
    run([m]) {
      if (/^pro/.test(m ?? '')) { print('Switching to the professional view…'); emit('mode', 'pro'); }
      else if (/^eng/.test(m ?? '')) print("You're already in engineering mode.");
      else print('usage: mode professional | mode engineering');
    },
  },
  theme: { desc: 'toggle light/dark', run() { emit('theme:toggle'); print('Theme toggled.'); } },
  matrix: { desc: 'take the red pill', run() { print('Wake up, Neo…'); matrix(5000); } },
  eggs: {
    desc: 'easter egg progress',
    run() {
      print(`${found.size}/${EGGS.length} found`);
      EGGS.forEach((e) => print(found.has(e.id) ? html`<span class="t-ok">🥚 ${e.name}</span>` : html`<span class="t-dim">·  ${e.hint}</span>`));
    },
  },
  history: { desc: 'command history', run() { history.forEach((h, i) => print(`${String(i + 1).padStart(4)}  ${h}`)); } },
  clear: { desc: 'clear screen', run() { out().replaceChildren(); } },
  exit: { desc: 'close terminal', run() { emit('terminal:close'); } },
  date: { desc: 'what time is it', hidden: true, run() { print(new Date().toString()); } },
  pwd: { hidden: true, run() { print('/home/guest/ericwhatley.com'); } },
  echo: { hidden: true, run(args) { print(args.join(' ')); } },
  ping: {
    hidden: true,
    async run([host = 'eric']) {
      for (let i = 0; i < 4; i++) { await sleep(250); print(`64 bytes from ${host}: icmp_seq=${i} ttl=64 time=${(Math.random() * 0.4 + 0.1).toFixed(3)} ms  (responsive, as usual)`); }
    },
  },
  ssh: { hidden: true, run([h]) { print(`ssh: connect to host ${h || 'eric'} port 22: Connection refused`); print(html`<span class="t-dim">(key-based auth only. Try </span><span class="t-cmd">contact</span><span class="t-dim">.)</span>`); } },
  coffee: { hidden: true, run() { print('HTTP/1.1 418 I\'m a teapot'); } },
  hack: { hidden: true, run() { print('ACCESS GRANTED'); setTimeout(() => print(html`<span class="t-dim">…just kidding. This terminal is STIG-compliant.</span>`), 700); } },
  sudo: {
    hidden: true,
    run(args) {
      egg('sudo');
      if (args.join(' ').startsWith('rm')) return base.rm.run(args.slice(1));
      if (args[0] === 'hire') { print('[sudo] privilege escalation approved by HR.'); return base.hire.run(); }
      print(html`<span class="t-err">guest is not in the sudoers file. This incident will be reported.</span>`);
      setTimeout(() => print(html`<span class="t-dim">…to Eric. He thinks it's funny.</span>`), 900);
    },
  },
  rm: {
    hidden: true,
    async run(args) {
      const s = args.join(' ');
      if (!/-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r/.test(s) || !s.includes('/')) return print('rm: missing operand (and frankly, good)');
      emit('rmrf:start');
      for (const p of ['/experience', '/skills', '/games', '/recommendations', '/etc/passwd', '/home/eric/.bashrc', '/boot']) {
        await sleep(220); print(html`<span class="t-err">removed '${p}'</span>`);
      }
      await sleep(1400);
      print(html`<span class="t-warn">⚠ Production is gone.</span>`);
      await sleep(900);
      print('Restoring from Veeam backup… ████████████ 100%');
      emit('rmrf:restore');
      print(html`<span class="t-ok">✔ Restored. RPO: 0 seconds. This is why we test DR.</span>`);
      egg('rmrf');
    },
  },
  vim: {
    hidden: true,
    run() {
      mode = 'vim'; vimAttempts = 0;
      $('#terminal').classList.add('vim');
      print(html`<span class="t-dim">~<br>~<br>~      VIM - Vi IMproved<br>~      you are now inside vim.<br>~      good luck.<br>~</span>`);
      print(html`<span class="t-warn">-- INSERT --</span>`);
    },
  },
  cd: {
    hidden: true,
    async run([d = '~']) {
      if (/^(\.\/|\/)?\.?ring0\/?$/.test(d)) {
        egg('ring0');
        for (const l of ['[    0.000000] switching CPL 3 → 0', '[    0.001337] mapping kernel pages… ok', '[    0.031337] SMEP/SMAP: ignored (it’s my site)']) { await sleep(260); print(html`<span class="t-warn">${l}</span>`); }
        await sleep(500);
        location.href = '/ring0';
      } else if (isGamesDir(d)) {
        print(html`<span class="t-dim">opening ~/games…</span>`);
        await sleep(400);
        location.href = '/games';
      } else if (['~', '.', '/home/guest'].includes(d)) print(html`<span class="t-dim">(you're already home)</span>`);
      else print(`cd: ${d}: No such file or directory`);
    },
  },
  man: { hidden: true, run([x]) { x === 'eric' ? base.whoami.run() : print(`No manual entry for ${x || '(nothing)'}`); } },
  exploit: { hidden: true, run() { print('Nice try. Rules of engagement not signed.'); } },
};
base.pro = { hidden: true, run() { base.mode.run(['professional']); } };
const aliases = { '?': 'help', resume: 'wget', curl: 'wget', download: 'wget', professional: 'pro', skills: 'nmap', email: 'contact', cls: 'clear', vi: 'vim', nvim: 'vim', nano: 'vim', emacs: 'vim', quit: 'exit', logout: 'exit' };

const commands = new Proxy(base, {
  get(t, k) {
    // Object.hasOwn, not `in`: otherwise typing "constructor" runs Object.prototype.constructor. Ask me how I know.
    if (Object.hasOwn(t, k)) return t[k];
    if (Object.hasOwn(aliases, k)) return t[aliases[k]];
    return {
      run() {
        const best = Object.keys(t).map((c) => [c, lev(String(k), c)]).sort((a, b) => a[1] - b[1])[0];
        print(html`<span class="t-err">${String(k)}: command not found</span>` );
        if (best && best[1] <= 2) print(html`<span class="t-dim">did you mean </span><span class="t-cmd">${best[0]}</span><span class="t-dim">?</span>`);
        else print(html`<span class="t-dim">type </span><span class="t-cmd">help</span>`);
      },
    };
  },
});

async function execute(line) {
  print(html`<span class="t-prompt">guest@ew:~$</span> ${line}`);
  const trimmed = line.trim();
  if (!trimmed) return;
  history.push(trimmed); hIdx = history.length;
  const [cmd, ...args] = trimmed.split(/\s+/);
  await commands[cmd.toLowerCase()].run(args);
}

function vimInput(line) {
  print(html`<span class="t-dim">${line}</span>`);
  const l = line.trim();
  if ([':q', ':q!', ':wq', ':x', 'ZZ', ':qa!'].includes(l)) {
    mode = 'shell';
    $('#terminal').classList.remove('vim');
    print(html`<span class="t-ok">You escaped vim.</span> Put that on your resume.`);
    egg('vim');
    return;
  }
  vimAttempts++;
  const hints = ['E37: No write since last change', 'Have you tried turning it off and on again?', 'Hint: it starts with a colon.', 'Hint: the colon goes before the q.', 'Type  :q  and press Enter. We believe in you.'];
  print(html`<span class="t-err">${hints[Math.min(vimAttempts - 1, hints.length - 1)]}</span>`);
}

export function initTerminal() {
  const form = $('#term-form');
  const inp = input();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = inp.value; inp.value = '';
    if (mode === 'vim') return vimInput(v);
    await execute(v);
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); hIdx = Math.max(0, hIdx - 1); inp.value = history[hIdx] ?? ''; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); hIdx = Math.min(history.length, hIdx + 1); inp.value = history[hIdx] ?? ''; }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const v = inp.value.trim();
      const hits = Object.keys(base).filter((c) => !base[c].hidden && c.startsWith(v));
      if (hits.length === 1) inp.value = hits[0] + ' ';
      else if (hits.length > 1) print(hits.join('  '), 't-dim');
    } else if (e.key === 'Escape' && mode !== 'vim') emit('terminal:close');
    else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); base.clear.run(); }
  });
  $('#term-out').addEventListener('click', () => inp.focus());

  print(html`<span class="t-accent">ericwhatley.com</span> shell v2.6 — type <span class="t-cmd">help</span> to begin.`);
  print(html`<span class="t-dim">Last login: ${new Date(Date.now() - 864e5 * 3).toDateString()} from 127.0.0.1 (that was you)</span>`);
}

export const runCommand = (line) => execute(line);
