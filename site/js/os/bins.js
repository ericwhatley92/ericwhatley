// bins.js: every program on ewnix. Each one gets a process handle `p` (see Shell.proc) and does
// its filesystem work through the VFS with the caller's credentials, so permissions always apply.
import { FsError, modeString, parseMode, normalize, basename, S_ISUID, node } from './vfs.js';
import { ELF, HOST, bin } from './image.js';
import { CRON_SECONDS } from './system.js';

const KERNEL = { ruid: 0, euid: 0, egid: 0, groups: [] };
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

// ── option parsing: -la style flags, "--" ends options; `valued` flags take the next argument
function opts(args, valued = '') {
  const f = new Set(), v = {}, rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') { rest.push(...args.slice(i + 1)); break; }
    if (a.startsWith('--')) { f.add(a); continue; }              // long options (--color, --all...) are accepted and mostly ignored
    if (/^-\d+$/.test(a)) { v.n = a.slice(1); continue; }
    if (a.startsWith('-') && a.length > 1) {
      for (let k = 1; k < a.length; k++) {
        const c = a[k];
        if (valued.includes(c)) { v[c] = a.slice(k + 1) || args[++i]; break; }
        f.add(c);
      }
    } else rest.push(a);
  }
  return { f, v, rest };
}

const textSize = (s) => new TextEncoder().encode(s).length;
export function sizeOf(n) {
  if (n.t === 'd') return 4096;
  if (n.t === 'l') return n.c.length;
  if (n.t === 'c') return 0;
  if (n.c.startsWith(ELF)) { let h = 0; for (const ch of n.c) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 18000 + (h % 140000); }
  return textSize(n.c);
}
const human = (b) => (b < 1024 ? `${b}` : b < 1048576 ? `${(b / 1024).toFixed(b < 10240 ? 1 : 0)}K` : `${(b / 1048576).toFixed(1)}M`);
function fmtDate(ms) {
  const d = new Date(ms), mon = d.toLocaleString('en-US', { month: 'short' });
  return `${mon} ${String(d.getDate()).padStart(2)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function nameClass(n) {
  if (n.t === 'd') return (n.mode & 0o002) ? 'c-dirw' : 'c-dir';
  if (n.t === 'l') return 'c-link';
  if (n.t === 'c') return 'c-dev';
  if (n.mode & S_ISUID) return 'c-suid';
  if (n.mode & 0o111) return 'c-exe';
  return '';
}
const isBinary = (n) => n.t === 'f' && n.c.startsWith(ELF);

// read the input files of a filter command (or stdin when there are none)
function inputs(p, files) {
  if (!files.length) return [{ name: '-', text: p.io.stdin ?? '' }];
  return files.map((f) => {
    if (f === '-') return { name: '-', text: p.io.stdin ?? '' };
    try {
      const { node: n } = p.vfs.get(f, p.ctx, { cwd: p.ctx.cwd });
      if (n.t === 'd') { p.err(`${f}: Is a directory`); return null; }
      return { name: f, text: isBinary(n) ? '\u0000(binary)\u0000' : p.vfs.readFile(f, p.ctx, { cwd: p.ctx.cwd }) };
    } catch (e) { p.fail(e, f); return null; }
  });
}
const lines = (t) => { const l = t.split('\n'); if (l.at(-1) === '') l.pop(); return l; };

// ── the package repository. Every package is "signed"; pkg checks it against the repo key.
export const PACKAGES = {
  tree: { version: '2.1.1', size: '52 kB', desc: 'Show directories as a tree', bins: ['tree'] },
  cowsay: { version: '3.8.3', size: '21 kB', desc: 'A cow that says whatever you tell it', bins: ['cowsay'] },
  sl: { version: '5.05', size: '18 kB', desc: 'A steam locomotive, for when you type sl instead of ls', bins: ['sl'] },
  neofetch: { version: '7.1.0', size: '84 kB', desc: 'System information next to a logo', bins: ['neofetch'] },
  htop: { version: '3.3.0', size: '130 kB', desc: 'Process viewer, sorted by CPU', bins: ['htop'] },
};

export const BINS = {
  // ── files and directories ───────────────────────────────────────────────
  ls(p) {
    const { f, rest } = opts(p.args);
    const all = f.has('a'), almost = f.has('A'), long = f.has('l'), dirOnly = f.has('d'), hum = f.has('h'), one = f.has('1') || !p.io.tty || p.inPipe;
    const color = p.io.tty && !p.inPipe;
    const targets = rest.length ? rest : ['.'];
    const filesOut = [], dirs = [];
    let status = 0;
    for (const t of targets) {
      try {
        const r = p.vfs.get(t, p.ctx, { cwd: p.ctx.cwd, follow: !(long || dirOnly) || t.endsWith('/') });
        if (r.node.t === 'd' && !dirOnly) dirs.push({ t, r }); else filesOut.push({ name: t, n: r.node, dir: null });
      } catch (e) { p.err(`cannot access '${t}': ${FsError.MSG[e.code] ?? e.message}`); status = 2; }
    }
    const show = (entries, canStat = true) => {
      if (long) {
        const rows = entries.map(({ name, n }) => canStat
          ? [modeString(n), String(n.t === 'd' ? 2 + Object.values(n.c).filter((c) => c.t === 'd').length : 1), p.sys.uname(n.uid), p.sys.gname(n.gid), hum ? human(sizeOf(n)) : String(sizeOf(n)), fmtDate(n.mtime), name, n]
          : ['??????????', '?', '?', '?', '?', '?           ', name, null]);
        const w = [1, 2, 3, 4].map((k) => Math.max(...rows.map((r) => r[k].length)));
        for (const r of rows) {
          p.out(`${r[0]} ${r[1].padStart(w[0])} ${r[2].padEnd(w[1])} ${r[3].padEnd(w[2])} ${r[4].padStart(w[3])} ${r[5]} `);
          p.out(r[6], color && r[7] ? nameClass(r[7]) : undefined);
          p.out(r[7]?.t === 'l' ? ` -> ${r[7].c}\n` : '\n');
        }
      } else if (one) entries.forEach(({ name }) => p.out(name + '\n'));
      else if (entries.length) {
        entries.forEach(({ name, n }, i) => { p.out(name, color && n ? nameClass(n) : undefined); p.out(i < entries.length - 1 ? '  ' : '\n'); });
      }
    };
    show(filesOut);
    dirs.forEach(({ t, r }, i) => {
      if (targets.length > 1) p.out(`${filesOut.length || i ? '\n' : ''}${t}:\n`);
      let names;
      try { names = p.vfs.readdir(r.path, p.ctx); }
      catch (e) { p.err(`cannot open directory '${t}': ${FsError.MSG[e.code]}`); status = 2; return; }
      const canStat = p.vfs.can(p.ctx, r.node, 1);
      if (!all && !almost) names = names.filter((n) => !n.startsWith('.'));
      const entries = names.map((name) => ({ name, n: r.node.c[name] }));
      if (all) entries.unshift({ name: '.', n: r.node }, { name: '..', n: p.vfs.resolve(r.path + '/..', KERNEL).node ?? r.node });
      if (long) p.out(`total ${Math.ceil(entries.reduce((a, e) => a + (e.n ? sizeOf(e.n) : 0), 0) / 1024)}\n`);
      show(entries, canStat);
    });
    return status;
  },

  cat(p) {
    const { f, rest } = opts(p.args);
    let status = 0, n = 0;
    for (const inp of inputs(p, rest)) {
      if (!inp) { status = 1; continue; }
      if (inp.text === '\u0000(binary)\u0000') { p.out(`${ELF.slice(0, 4)}\u2591\u2591\u2591 (binary file; try: file ${inp.name})\n`); continue; }
      if (f.has('n')) lines(inp.text).forEach((l) => p.out(`${String(++n).padStart(6)}\t${l}\n`));
      else p.out(inp.text);
    }
    return status;
  },
  more(p) { return BINS.cat(p); },
  less(p) { return BINS.cat(p); },

  touch(p) {
    let s = 0;
    for (const f of opts(p.args).rest) {
      try {
        const r = p.vfs.resolve(f, p.ctx, { cwd: p.ctx.cwd });
        if (r.node) {
          if (p.ctx.euid !== 0 && p.ctx.euid !== r.node.uid && !p.vfs.can(p.ctx, r.node, 2)) throw new FsError('EACCES', f);
          r.node.mtime = Date.now();
        } else p.vfs.writeFile(f, p.ctx, '', { cwd: p.ctx.cwd });
      } catch (e) { p.err(`cannot touch '${f}': ${FsError.MSG[e.code] ?? e.message}`); s = 1; }
    }
    if (!p.args.length) { p.err('missing file operand'); return 1; }
    return s;
  },
  mkdir(p) {
    const { f, v, rest } = opts(p.args, 'm');
    if (!rest.length) { p.err('missing operand'); return 1; }
    let s = 0;
    for (const d of rest) {
      try {
        p.vfs.mkdir(d, p.ctx, { cwd: p.ctx.cwd, parents: f.has('p') });
        if (v.m) { const m = parseMode(v.m, 0o777 & ~p.vfs.umask, true); if (m == null) throw new Error(`invalid mode '${v.m}'`); p.vfs.chmod(d, p.ctx, m, { cwd: p.ctx.cwd }); }
      } catch (e) { p.err(`cannot create directory '${d}': ${e instanceof FsError ? FsError.MSG[e.code] : e.message}`); s = 1; }
    }
    return s;
  },
  rmdir(p) {
    let s = 0;
    for (const d of opts(p.args).rest) { try { p.vfs.unlink(d, p.ctx, { cwd: p.ctx.cwd, dir: true }); } catch (e) { p.err(`failed to remove '${d}': ${FsError.MSG[e.code]}`); s = 1; } }
    return s;
  },
  rm(p) {
    const { f, rest } = opts(p.args);
    const rec = f.has('r') || f.has('R'), force = f.has('f');
    if (!rest.length && !force) { p.err('missing operand'); return 1; }
    let s = 0;
    const remove = (path) => {
      const r = p.vfs.resolve(path, p.ctx, { cwd: p.ctx.cwd, follow: false });
      if (!r.node) throw new FsError('ENOENT', path);
      if (r.node.t === 'd') {
        if (!rec) throw new FsError('EISDIR', path);
        for (const name of p.vfs.readdir(r.path, p.ctx)) remove(`${r.path}/${name}`);
        p.vfs.unlink(r.path, p.ctx, { dir: true });
      } else p.vfs.unlink(r.path, p.ctx);
    };
    // rm -rf / (or /*): as root, ewnix lets you. The page plays out the consequences.
    const top = Object.keys(p.vfs.raw('/')?.c ?? {}), targets = rest.map((x) => normalize(x, p.ctx.cwd));
    if (rec && (targets.includes('/') || (top.length > 3 && top.every((t) => targets.includes(`/${t}`))))) {
      if (p.ctx.euid !== 0) { p.err("it is dangerous to operate recursively on '/'\n(and you aren’t root, so almost all of it would fail with Permission denied anyway)"); return 1; }
      const paths = [];
      const walk = (n, at) => { for (const [k, c] of Object.entries(n.c ?? {})) { if (paths.length > 400) return; const q = `${at}/${k}`; if (c.t === 'd') walk(c, q); paths.push(q); } };
      walk(p.vfs.raw('/'), '');
      p.sys.flags.meltdown = { at: Date.now(), paths, lost: [...p.sys.done], pending: true, guarded: targets.includes('/') && !p.args.includes('--no-preserve-root') };
      p.vfs.raw('/').c = {};
      p.sys.done = new Set();
      p.sys.emit('meltdown');
      return 0;
    }
    for (const path of rest) {
      try { remove(path); }
      catch (e) { if (!(force && e.code === 'ENOENT')) { p.err(`cannot remove '${path}': ${FsError.MSG[e.code] ?? e.message}`); s = 1; } }
    }
    return s;
  },
  cp(p) {
    const { f, rest } = opts(p.args);
    if (rest.length < 2) { p.err('missing destination file operand'); return 1; }
    const rec = f.has('r') || f.has('R') || f.has('a');
    const dst = rest.pop();
    let dstIsDir = false;
    try { dstIsDir = p.vfs.get(dst, p.ctx, { cwd: p.ctx.cwd }).node.t === 'd'; } catch { /* new file */ }
    if (rest.length > 1 && !dstIsDir) { p.err(`target '${dst}' is not a directory`); return 1; }
    let s = 0;
    const copy = (src, to) => {
      const { node: n, path } = p.vfs.get(src, p.ctx, { cwd: p.ctx.cwd });
      if (n.t === 'd') {
        if (!rec) throw new Error(`-r not specified; omitting directory '${src}'`);
        if (!p.vfs.exists(to, p.ctx, { cwd: p.ctx.cwd })) p.vfs.mkdir(to, p.ctx, { cwd: p.ctx.cwd, mode: n.mode & 0o777 });
        for (const name of p.vfs.readdir(path, p.ctx)) copy(`${path}/${name}`, `${normalize(to, p.ctx.cwd)}/${name}`);
        return;
      }
      const data = n.t === 'c' ? '' : p.vfs.readFile(path, p.ctx);
      p.vfs.writeFile(to, p.ctx, data, { cwd: p.ctx.cwd, mode: n.mode & 0o777 });
    };
    for (const src of rest) {
      try { copy(src, dstIsDir ? `${normalize(dst, p.ctx.cwd)}/${basename(src)}` : dst); }
      catch (e) { p.err(e instanceof FsError ? `cannot copy '${src}': ${e.message}` : e.message); s = 1; }
    }
    return s;
  },
  mv(p) {
    const { rest } = opts(p.args);
    if (rest.length < 2) { p.err('missing destination file operand'); return 1; }
    const dst = rest.pop();
    let s = 0;
    for (const src of rest) { try { p.vfs.rename(src, dst, p.ctx, { cwd: p.ctx.cwd }); } catch (e) { p.err(`cannot move '${src}': ${e.message}`); s = 1; } }
    return s;
  },
  ln(p) {
    const { f, rest } = opts(p.args);
    if (!f.has('s')) { p.err('hard links aren’t supported on ewnix. Use ln -s TARGET LINK'); return 1; }
    if (!rest.length) { p.err('missing file operand'); return 1; }
    const [target, link = basename(target)] = rest;
    try { p.vfs.symlink(target, link, p.ctx, { cwd: p.ctx.cwd }); return 0; }
    catch (e) { p.err(`failed to create symbolic link '${link}': ${FsError.MSG[e.code]}`); return 1; }
  },
  chmod(p) {
    // "-R" is the only flag; anything else starting with - is a symbolic mode like -w or -x
    const recursive = p.args.some((a) => a === '-R');
    const [spec, ...files] = p.args.filter((a) => a !== '-R');
    if (!spec || !files.length) { p.err('missing operand. Try: chmod 640 file, or chmod g+w file'); return 1; }
    let s = 0;
    const apply = (path) => {
      const { node: n, path: abs } = p.vfs.get(path, p.ctx, { cwd: p.ctx.cwd });
      const m = parseMode(spec, n.mode, n.t === 'd');
      if (m == null) throw new Error(`invalid mode: '${spec}'`);
      p.vfs.chmod(abs, p.ctx, m);
      if (recursive && n.t === 'd') for (const name of p.vfs.readdir(abs, p.ctx)) apply(`${abs}/${name}`);
    };
    for (const file of files) { try { apply(file); } catch (e) { p.err(e instanceof FsError ? `changing permissions of '${file}': ${FsError.MSG[e.code]}` : e.message); s = 1; } }
    return s;
  },
  chown(p) {
    const { f, rest } = opts(p.args);
    const [spec, ...files] = rest;
    if (!spec || !files.length) { p.err('missing operand. Try: chown user:group file'); return 1; }
    const [un, gn] = spec.split(/[:.]/);
    const u = un ? p.sys.user(/^\d+$/.test(un) ? +un : un) : null;
    if (un && !u) { p.err(`invalid user: '${un}'`); return 1; }
    const g = gn ? p.sys.group(/^\d+$/.test(gn) ? +gn : gn) : null;
    if (gn && !g) { p.err(`invalid group: '${gn}'`); return 1; }
    let s = 0;
    const apply = (path) => {
      const { node: n, path: abs } = p.vfs.get(path, p.ctx, { cwd: p.ctx.cwd });
      p.vfs.chown(abs, p.ctx, u?.uid ?? null, g?.gid ?? (spec.endsWith(':') && u ? u.gid : null));
      if (f.has('R') && n.t === 'd') for (const name of p.vfs.readdir(abs, p.ctx)) apply(`${abs}/${name}`);
    };
    for (const file of files) { try { apply(file); } catch (e) { p.err(`changing ownership of '${file}': ${FsError.MSG[e.code] ?? e.message}`); s = 1; } }
    return s;
  },
  chgrp(p) {
    const { f, rest } = opts(p.args);
    const [gn, ...files] = rest;
    if (!gn || !files.length) { p.err('missing operand. Try: chgrp team file'); return 1; }
    const g = p.sys.group(/^\d+$/.test(gn) ? +gn : gn);
    if (!g) { p.err(`invalid group: '${gn}'`); return 1; }
    let s = 0;
    const apply = (path) => {
      const { node: n, path: abs } = p.vfs.get(path, p.ctx, { cwd: p.ctx.cwd });
      p.vfs.chown(abs, p.ctx, null, g.gid);
      if (f.has('R') && n.t === 'd') for (const name of p.vfs.readdir(abs, p.ctx)) apply(`${abs}/${name}`);
    };
    for (const file of files) { try { apply(file); } catch (e) { p.err(`changing group of '${file}': ${FsError.MSG[e.code] ?? e.message}`); s = 1; } }
    return s;
  },
  stat(p) {
    let s = 0;
    for (const f of opts(p.args).rest) {
      try {
        const { node: n } = p.vfs.get(f, p.ctx, { cwd: p.ctx.cwd, follow: false });
        const kind = { d: 'directory', f: sizeOf(n) ? 'regular file' : 'regular empty file', l: 'symbolic link', c: 'character special file' }[n.t];
        p.out(`  File: ${f}${n.t === 'l' ? ` -> ${n.c}` : ''}\n  Size: ${sizeOf(n)}\t${kind}\n`);
        p.out(`Access: (${(n.mode & 0o7777).toString(8).padStart(4, '0')}/${modeString(n)})  Uid: (${String(n.uid).padStart(5)}/${p.sys.uname(n.uid).padStart(8)})   Gid: (${String(n.gid).padStart(5)}/${p.sys.gname(n.gid).padStart(8)})\n`);
        p.out(`Modify: ${new Date(n.mtime).toString().slice(0, 24)}\n`);
      } catch (e) { p.err(`cannot stat '${f}': ${FsError.MSG[e.code]}`); s = 1; }
    }
    return s;
  },
  file(p) {
    for (const f of opts(p.args).rest) {
      try {
        const { node: n } = p.vfs.get(f, p.ctx, { cwd: p.ctx.cwd, follow: false });
        let what = { d: 'directory', l: `symbolic link to ${n.c}`, c: 'character special' }[n.t];
        if (!what) {
          if (!p.vfs.can(p.ctx, n, 4)) what = `regular file, no read permission`;
          else if (isBinary(n)) what = `ELF 64-bit LSB executable, ewnix${n.mode & S_ISUID ? ', setuid' : ''}`;
          else if (!n.c) what = 'empty';
          else if (n.c.startsWith('#!')) what = `${n.c.split('\n')[0].slice(2).trim()} script, ASCII text executable`;
          else what = 'ASCII text';
        }
        p.out(`${f}: ${what}\n`);
      } catch (e) { p.out(`${f}: cannot open (${FsError.MSG[e.code]})\n`); }
    }
  },
  find(p) {
    const a = p.args, starts = [];
    let i = 0;
    while (i < a.length && !a[i].startsWith('-')) starts.push(a[i++]);
    if (!starts.length) starts.push('.');
    const tests = [], actions = [];
    let maxdepth = Infinity;
    for (; i < a.length; i++) {
      const t = a[i], v = a[i + 1];
      if (t === '-name' || t === '-iname') { const re = globToRe(v, t === '-iname'); tests.push((n, name) => re.test(name)); i++; }
      else if (t === '-type') { tests.push((n) => n.t === v); i++; }
      else if (t === '-user') { const u = p.sys.user(/^\d+$/.test(v) ? +v : v); tests.push((n) => u && n.uid === u.uid); i++; }
      else if (t === '-group') { const g = p.sys.group(/^\d+$/.test(v) ? +v : v); tests.push((n) => g && n.gid === g.gid); i++; }
      else if (t === '-perm') {
        const want = parseInt(v.replace(/^[-/]/, ''), 8);
        if (v.startsWith('-')) tests.push((n) => (n.mode & want) === want);
        else if (v.startsWith('/')) tests.push((n) => (n.mode & want) !== 0);
        else tests.push((n) => (n.mode & 0o7777) === want);
        i++;
      } else if (t === '-writable') tests.push((n) => p.vfs.can(p.ctx, n, 2));
      else if (t === '-readable') tests.push((n) => p.vfs.can(p.ctx, n, 4));
      else if (t === '-empty') tests.push((n) => (n.t === 'd' ? !Object.keys(n.c).length : n.t === 'f' && !n.c));
      else if (t === '-maxdepth') { maxdepth = +v; i++; }
      else if (t === '-print') actions.push({ print: true });
      else if (t === '-exec') {
        const end = a.indexOf(';', i);
        if (end < 0) { p.err("missing argument to '-exec'"); return 1; }
        actions.push({ exec: a.slice(i + 1, end) }); i = end;
      } else { p.err(`unknown predicate '${t}'`); return 1; }
    }
    if (!actions.length) actions.push({ print: true });
    let status = 0;
    const hits = [];
    const walk = (path, n, depth) => {
      if (tests.every((fn) => fn(n, basename(path)))) hits.push(path);
      if (n.t !== 'd' || depth >= maxdepth) return;
      let names;
      try { names = p.vfs.readdir(path, p.ctx, { cwd: p.ctx.cwd }); } catch (e) { p.err(`'${path}': ${FsError.MSG[e.code] ?? e.message}`); status = 1; return; }
      if (!p.vfs.can(p.ctx, n, 1)) { p.err(`'${path}': Permission denied`); status = 1; return; }
      for (const name of names) walk(path === '/' ? `/${name}` : `${path}/${name}`, n.c[name], depth + 1);
    };
    for (const s of starts) {
      try { const r = p.vfs.get(s, p.ctx, { cwd: p.ctx.cwd }); walk(s.replace(/(.)\/+$/, '$1'), r.node, 0); }
      catch (e) { p.err(`'${s}': ${FsError.MSG[e.code]}`); status = 1; }
    }
    return (async () => {
      for (const h of hits) for (const act of actions) {
        if (act.print) p.out(h + '\n');
        else await p.runArgv(act.exec.map((x) => x.replaceAll('{}', h)), p.ctx, { ...p.io, tty: false });
      }
      return status;
    })();
  },
  which(p) {
    let s = 0;
    for (const n of opts(p.args).rest) { const f = p.shell.lookup(n, p.ctx); if (f) p.out(f.path + '\n'); else s = 1; }
    return s;
  },
  du(p) {
    const { f, rest } = opts(p.args);
    const sum = (n) => (n.t === 'd' ? 4096 + Object.values(n.c).reduce((a, c) => a + sum(c), 0) : sizeOf(n));
    for (const path of rest.length ? rest : ['.']) {
      try { const { node: n } = p.vfs.get(path, p.ctx, { cwd: p.ctx.cwd }); p.out(`${f.has('h') ? human(sum(n)) : Math.ceil(sum(n) / 1024)}\t${path}\n`); }
      catch (e) { p.fail(e, path); }
    }
  },
  df(p) {
    const total = 1 << 30;
    const used = (function sum(n) { return n.t === 'd' ? 4096 + Object.values(n.c).reduce((a, c) => a + sum(c), 0) : sizeOf(n); })(p.vfs.root) + 412 * 1048576;
    const h = opts(p.args).f.has('h');
    p.out('Filesystem     Size  Used Avail Use% Mounted on\n');
    const fmt = (b) => (h ? human(b) : String(Math.ceil(b / 1024)));
    p.out(`ewnixfs        ${fmt(total).padStart(4)}  ${fmt(used).padStart(4)}  ${fmt(total - used).padStart(4)}  ${String(Math.round((used / total) * 100)).padStart(2)}% /\n`);
  },
  sha256sum: async (p) => {
    for (const inp of inputs(p, opts(p.args).rest)) {
      if (!inp) continue;
      const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(inp.text)));
      p.out(`${[...d].map((b) => b.toString(16).padStart(2, '0')).join('')}  ${inp.name}\n`);
    }
  },

  // ── text ────────────────────────────────────────────────────────────────
  echo(p) {
    let args = p.args, nl = true;
    if (args[0] === '-n') { nl = false; args = args.slice(1); }
    p.out(args.join(' ') + (nl ? '\n' : ''));
  },
  grep(p) {
    const { f, rest } = opts(p.args);
    const [pat, ...files] = rest;
    if (pat == null) { p.err('usage: grep [-invcrl] PATTERN [FILE...]'); return 2; }
    let re;
    try { re = new RegExp(pat, f.has('i') ? 'i' : ''); } catch { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), f.has('i') ? 'i' : ''); }
    let list = files;
    if (f.has('r') || f.has('R')) {
      list = [];
      const walk = (path) => {
        try {
          const { node: n } = p.vfs.get(path, p.ctx, { cwd: p.ctx.cwd });
          if (n.t === 'd') p.vfs.readdir(path, p.ctx, { cwd: p.ctx.cwd }).forEach((c) => walk(`${path.replace(/\/$/, '')}/${c}`));
          else if (!isBinary(n)) list.push(path);
        } catch (e) { p.fail(e, path); }
      };
      (files.length ? files : ['.']).forEach(walk);
    }
    let matched = false;
    const many = list.length > 1;
    for (const inp of inputs(p, list)) {
      if (!inp || inp.text === '\u0000(binary)\u0000') continue;
      let count = 0;
      lines(inp.text).forEach((l, i) => {
        if (re.test(l) === f.has('v')) return;
        count++; matched = true;
        if (f.has('c') || f.has('l')) return;
        p.out(`${many ? inp.name + ':' : ''}${f.has('n') ? i + 1 + ':' : ''}${l}\n`);
      });
      if (f.has('c')) p.out(`${many ? inp.name + ':' : ''}${count}\n`);
      if (f.has('l') && count) p.out(inp.name + '\n');
    }
    return matched ? 0 : 1;
  },
  head(p) { return headTail(p, true); },
  tail(p) { return headTail(p, false); },
  wc(p) {
    const { f, rest } = opts(p.args);
    const pick = f.size ? f : new Set(['l', 'w', 'c']);
    for (const inp of inputs(p, rest)) {
      if (!inp) continue;
      const cols = [];
      if (pick.has('l')) cols.push((inp.text.match(/\n/g) ?? []).length);
      if (pick.has('w')) cols.push(inp.text.split(/\s+/).filter(Boolean).length);
      if (pick.has('c')) cols.push(textSize(inp.text));
      p.out(cols.map((c) => String(c).padStart(cols.length > 1 ? 7 : 0)).join(' ') + (inp.name !== '-' ? ` ${inp.name}` : '') + '\n');
    }
  },
  sort(p) {
    const { f, rest } = opts(p.args);
    let all = inputs(p, rest).filter(Boolean).flatMap((i) => lines(i.text));
    all.sort(f.has('n') ? (a, b) => parseFloat(a) - parseFloat(b) : (a, b) => a.localeCompare(b));
    if (f.has('r')) all.reverse();
    if (f.has('u')) all = [...new Set(all)];
    all.forEach((l) => p.out(l + '\n'));
  },
  uniq(p) {
    const { f, rest } = opts(p.args);
    const out = [];
    for (const l of inputs(p, rest).filter(Boolean).flatMap((i) => lines(i.text))) {
      if (out.length && out.at(-1)[0] === l) out.at(-1)[1]++; else out.push([l, 1]);
    }
    out.forEach(([l, c]) => p.out(f.has('c') ? `${String(c).padStart(7)} ${l}\n` : `${l}\n`));
  },
  cut(p) {
    const { v, rest } = opts(p.args, 'df');
    if (!v.f) { p.err('you must specify a list of fields: cut -d: -f1'); return 1; }
    const d = v.d ?? '\t', fields = v.f.split(',').map(Number);
    for (const l of inputs(p, rest).filter(Boolean).flatMap((i) => lines(i.text))) p.out(fields.map((k) => l.split(d)[k - 1] ?? '').join(d) + '\n');
  },
  tee(p) {
    const { f, rest } = opts(p.args);
    const text = p.io.stdin ?? '';
    let s = 0;
    for (const file of rest) { try { p.vfs.writeFile(file, p.ctx, text, { append: f.has('a'), cwd: p.ctx.cwd }); } catch (e) { p.fail(e, file); s = 1; } }
    p.out(text);
    return s;
  },
  true: () => 0,
  false: () => 1,
  async sleep(p) {
    const secs = Math.min(30, parseFloat(p.args[0] ?? 'x'));
    if (!Number.isFinite(secs)) { p.err('missing operand'); return 1; }
    const end = Date.now() + secs * 1000;
    while (Date.now() < end) { if (p.aborted()) return 130; await sleepMs(Math.min(200, end - Date.now())); }
  },

  // ── users and identity ──────────────────────────────────────────────────
  whoami(p) { p.out(p.sys.uname(p.ctx.euid) + '\n'); },
  id(p) {
    const u = p.args[0] ? p.sys.user(p.args[0]) : null;
    if (p.args[0] && !u) { p.err(`'${p.args[0]}': no such user`); return 1; }
    const uid = u ? u.uid : p.ctx.ruid, euid = u ? u.uid : p.ctx.euid;
    const gid = u ? u.gid : p.ctx.egid, groups = u ? p.sys.groupsOf(u) : p.ctx.groups;
    const fmtG = (g) => `${g}(${p.sys.gname(g)})`;
    p.out(`uid=${uid}(${p.sys.uname(uid)}) gid=${fmtG(gid)}${euid !== uid ? ` euid=${euid}(${p.sys.uname(euid)})` : ''} groups=${[...new Set(groups)].map(fmtG).join(',')}\n`);
  },
  groups(p) {
    const u = p.args[0] ? p.sys.user(p.args[0]) : null;
    if (p.args[0] && !u) { p.err(`'${p.args[0]}': no such user`); return 1; }
    const gs = u ? p.sys.groupsOf(u) : p.ctx.groups;
    p.out(`${u ? u.name + ' : ' : ''}${[...new Set(gs)].map((g) => p.sys.gname(g)).join(' ')}\n`);
  },
  env(p) { Object.entries(p.ctx.env).forEach(([k, v]) => p.out(`${k}=${v}\n`)); },
  hostname(p) { p.out((p.sys.readEtc('hostname').trim() || HOST) + '\n'); },
  uname(p) {
    const { f } = opts(p.args);
    if (f.has('a')) return p.out(`ewnix ${HOST} 1.0.0-lab #1 SMP (fictional) x86_64 ewnix\n`);
    p.out(([f.has('s') && 'ewnix', f.has('n') && HOST, f.has('r') && '1.0.0-lab', f.has('m') && 'x86_64'].filter(Boolean).join(' ') || 'ewnix') + '\n');
  },
  date(p) { p.out(new Date().toString().replace(/ \(.*\)$/, '') + '\n'); },

  async su(p) {
    const { f, rest } = opts(p.args.filter((a) => a !== '-'));
    const login = p.args.includes('-') || f.has('l');
    const name = rest[0] ?? 'root', u = p.sys.user(name);
    if (!u) { p.err(`user ${name} does not exist`); return 1; }
    if (!p.io.tty || !p.io.prompt) { p.err('must be run from a terminal'); return 1; }
    if (p.ctx.ruid !== 0) {
      const pw = await p.io.prompt('Password: ', { secret: true });
      if (pw == null || !(await p.sys.checkPassword(u.name, pw))) {
        await sleepMs(600);
        p.err('Authentication failure');
        if (u.uid === 0 && p.sys.shadowEntry('root') === '!') p.out('(root has no password on ewnix, so it can’t log in directly. Admins use sudo.)\n', 'c-dim');
        p.sys.log('syslog', `su[${p.pid}]: FAILED SU (to ${u.name}) ${p.sys.uname(p.ctx.ruid)} on pts/0`);
        return 1;
      }
    }
    const ctx = p.sys.login(u);
    if (!login) { ctx.cwd = p.ctx.cwd; ctx.env.PWD = ctx.cwd; }
    p.sys.log('syslog', `su[${p.pid}]: (to ${u.name}) ${p.sys.uname(p.ctx.ruid)} on pts/0`);
    p.shell.pushSession(ctx, login ? '-sh' : 'sh');
  },

  async sudo(p) {
    // sudo is setuid root: euid is 0 here, ruid is whoever ran it
    const caller = p.sys.user(p.ctx.ruid);
    const a = p.args;
    let i = 0, asUser = 'root', mode = 'cmd';
    for (; i < a.length && a[i].startsWith('-'); i++) {
      if (a[i] === '-u') asUser = a[++i];
      else if (a[i] === '-i') mode = 'login';
      else if (a[i] === '-s') mode = 'shell';
      else if (a[i] === '-l') mode = 'list';
      else if (a[i] === '-k') { p.sys.sudoUntil = 0; if (a.length === 1) return 0; }
      else if (a[i] === '-v') mode = 'validate';
      else if (a[i] === '--') { i++; break; }
      else { p.err(`invalid option '${a[i]}'. Try: sudo -l`); return 1; }
    }
    const cmd = a.slice(i);
    if (mode === 'cmd' && !cmd.length) { p.out('usage: sudo [-u user] command | sudo -i | sudo -s | sudo -l | sudo -k\n'); return 1; }
    const target = p.sys.user(asUser);
    if (!target) { p.err(`unknown user ${asUser}`); return 1; }

    // /etc/sudoers: "user ALL=(ALL:ALL) ALL" or "%group ..."; NOPASSWD: skips the password
    const myGroups = p.sys.groupsOf(caller).map((g) => p.sys.gname(g));
    const rules = p.sys.readEtc('sudoers').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
      .map((l) => l.match(/^(%?[\w-]+)\s+(\S+)\s*=\s*(\([^)]*\))?\s*(NOPASSWD:\s*)?(.+)$/)).filter(Boolean)
      .filter((m) => (m[1].startsWith('%') ? myGroups.includes(m[1].slice(1)) : m[1] === caller.name));
    if (!rules.length) {
      p.err(`${caller.name} is not in the sudoers file.`);
      p.sys.log('syslog', `sudo: ${caller.name} : user NOT in sudoers ; TTY=pts/0 ; PWD=${p.ctx.cwd} ; USER=${asUser} ; COMMAND=${cmd.join(' ')}`);
      return 1;
    }
    if (mode === 'list') {
      p.out(`User ${caller.name} may run the following commands on ${HOST}:\n`);
      rules.forEach((m) => p.out(`    ${m[3] ?? '(root)'} ${m[4] ? 'NOPASSWD: ' : ''}${m[5]}\n`));
      return 0;
    }
    const nopass = rules.some((m) => m[4]);
    if (caller.uid !== 0 && !nopass && Date.now() > (p.sys.sudoUntil ?? 0)) {
      if (!p.io.prompt) { p.err('a terminal is required to read the password'); return 1; }
      let ok = false;
      for (let t = 0; t < 3 && !ok; t++) {
        const pw = await p.io.prompt(`[sudo] password for ${caller.name}: `, { secret: true });
        if (pw == null) return 1;
        ok = await p.sys.checkPassword(caller.name, pw);
        if (!ok) { await sleepMs(500); p.io.err(t < 2 ? 'Sorry, try again.\n' : 'sudo: 3 incorrect password attempts\n'); }   // to the terminal, never into a pipe
      }
      if (!ok) return 1;
      p.sys.sudoUntil = Date.now() + 5 * 60e3;               // like real sudo: no password again for 5 minutes
    }
    if (mode === 'validate') return 0;
    const ctx = p.sys.login(target);
    p.sys.log('syslog', `sudo: ${caller.name} : TTY=pts/0 ; PWD=${p.ctx.cwd} ; USER=${target.name} ; COMMAND=${mode === 'cmd' ? cmd.join(' ') : '/bin/sh'}`);
    if (mode === 'login' || mode === 'shell') {
      if (!p.io.tty) { p.err('a terminal is required for an interactive shell'); return 1; }
      if (mode === 'shell') { ctx.cwd = p.ctx.cwd; ctx.env.PWD = ctx.cwd; }
      p.shell.pushSession(ctx, mode === 'login' ? '-sh' : 'sh');
      return 0;
    }
    ctx.cwd = p.ctx.cwd; ctx.env.PWD = ctx.cwd;
    return p.runArgv(cmd, ctx);
  },

  async passwd(p) {
    const caller = p.sys.user(p.ctx.ruid);
    const name = p.args[0] ?? caller.name, u = p.sys.user(name);
    if (!u) { p.err(`user '${name}' does not exist`); return 1; }
    if (u.uid !== caller.uid && p.ctx.ruid !== 0) { p.err('You may not view or modify password information for ' + name + '.'); return 1; }
    if (!p.io.prompt) { p.err('a terminal is required'); return 1; }
    p.out(`Changing password for ${name}.\n`);
    if (p.ctx.ruid !== 0) {
      const cur = await p.io.prompt('Current password: ', { secret: true });
      if (cur == null || !(await p.sys.checkPassword(name, cur))) { p.err('Authentication token manipulation error'); return 1; }
    }
    const a = await p.io.prompt('New password: ', { secret: true });
    if (a == null) return 1;
    if (a.length < 6) { p.out('BAD PASSWORD: The password is shorter than 6 characters\n'); return 1; }
    const b = await p.io.prompt('Retype new password: ', { secret: true });
    if (a !== b) { p.out('Sorry, passwords do not match.\n'); return 1; }
    await p.sys.setPassword(name, a);
    p.out('passwd: password updated successfully\n');
  },

  // ── processes ───────────────────────────────────────────────────────────
  ps(p) {
    const all = p.args.some((a) => /a|e/.test(a.replace(/^-/, '')));
    const procs = all ? p.sys.procs : p.sys.procs.filter((x) => x.tty === 'pts/0');
    if (all) {
      p.out('USER         PID %CPU %MEM TTY      STAT START   COMMAND\n');
      for (const x of [...procs].sort((a, b) => a.pid - b.pid)) {
        const st = x.stat ?? (x.cpu > 50 ? 'R' : 'S'), start = new Date(x.start).toTimeString().slice(0, 5);
        p.out(`${p.sys.uname(x.uid).padEnd(10)} ${String(x.pid).padStart(5)} ${x.cpu.toFixed(1).padStart(4)} ${x.mem.toFixed(1).padStart(4)} ${x.tty.padEnd(8)} ${st.padEnd(4)} ${start}   ${x.cmd}\n`);
      }
    } else {
      p.out('    PID TTY          TIME CMD\n');
      for (const x of procs) p.out(`${String(x.pid).padStart(7)} pts/0    00:00:${String(Math.min(59, Math.round(x.cpu / 2))).padStart(2, '0')} ${x.cmd.split(' ')[0].split('/').pop()}\n`);
    }
  },
  top(p, title = 'top') {
    const procs = [...p.sys.procs].sort((a, b) => b.cpu - a.cpu);
    const load = Math.max(0.01, procs.reduce((a, x) => a + x.cpu, 0) / 100);
    const up = Math.floor((Date.now() - Math.min(...procs.map((x) => x.start))) / 60e3);
    const users = new Set(procs.filter((x) => x.session).map((x) => x.uid)).size || 1;
    p.out(`${title} - ${new Date().toTimeString().slice(0, 8)} up ${Math.floor(up / 60)}:${String(up % 60).padStart(2, '0')},  ${users} user${users > 1 ? 's' : ''},  load average: ${load.toFixed(2)}, ${(load * 0.97).toFixed(2)}, ${(load * 0.91).toFixed(2)}\n`);
    p.out(`Tasks: ${procs.length} total,  ${procs.filter((x) => x.cpu > 50).length} running\n%Cpu(s): ${Math.min(100, load * 100).toFixed(1)} us\n\n`);
    p.out('    PID USER      %CPU %MEM COMMAND\n', 'c-dim');
    for (const x of procs) p.out(`${String(x.pid).padStart(7)} ${p.sys.uname(x.uid).padEnd(9)} ${x.cpu.toFixed(1).padStart(4)} ${x.mem.toFixed(1).padStart(4)} ${x.cmd}\n`, x.cpu > 50 && p.io.tty ? 'c-hot' : undefined);
    p.out('(one snapshot: ewnix’s top doesn’t refresh. Run it again to update.)\n', 'c-dim');
  },
  htop(p) { return BINS.top(p, 'htop'); },
  kill(p) {
    const a = [...p.args];
    if (a[0] === '-l') { p.out('1) HUP  9) KILL  15) TERM  18) CONT  19) STOP\n'); return 0; }
    const SIG = { HUP: 1, INT: 2, KILL: 9, TERM: 15, CONT: 18, STOP: 19 };
    let sig = 15;
    if (a[0]?.startsWith('-')) {
      const s = a.shift().slice(1).toUpperCase().replace(/^SIG/, '');
      sig = /^\d+$/.test(s) ? +s : SIG[s];
      if (sig == null) { p.err(`${s}: invalid signal specification`); return 1; }
    }
    if (!a.length) { p.err('usage: kill [-SIGNAL] PID...'); return 1; }
    let s = 0;
    for (const pidS of a) {
      const r = p.sys.kill(+pidS, sig, p.ctx);
      if (r === 'ESRCH') { p.err(`(${pidS}) - No such process`); s = 1; }
      else if (r === 'EPERM') { p.err(`(${pidS}) - Operation not permitted`); s = 1; }
    }
    return s;
  },
  pkill(p) {
    const a = [...p.args];
    let sig = 15;
    if (a[0]?.startsWith('-')) sig = { KILL: 9, '9': 9, TERM: 15, '15': 15, HUP: 1, '1': 1 }[a.shift().slice(1).toUpperCase()] ?? 15;
    if (!a[0]) { p.err('usage: pkill [-SIGNAL] PATTERN'); return 2; }
    const matches = p.sys.procs.filter((x) => x.cmd.includes(a[0]) && x.pid !== p.pid && !x.session);
    let any = false;
    for (const x of matches) if (!p.sys.kill(x.pid, sig, p.ctx)) any = true;
    return any ? 0 : 1;
  },
  uptime(p) {
    const up = Math.floor((Date.now() - p.sys.procs.find((x) => x.pid === 1).start) / 60e3);
    const load = p.sys.procs.reduce((a, x) => a + x.cpu, 0) / 100;
    p.out(` ${new Date().toTimeString().slice(0, 8)} up ${Math.floor(up / 60)}:${String(up % 60).padStart(2, '0')},  1 user,  load average: ${load.toFixed(2)}, ${(load * 0.97).toFixed(2)}, ${(load * 0.91).toFixed(2)}\n`);
  },
  free(p) {
    const used = Math.round(p.sys.procs.reduce((a, x) => a + x.mem, 0) * 20) + 180;
    p.out(`${''.padEnd(8)}${'total'.padStart(12)}${'used'.padStart(12)}${'free'.padStart(12)}\n`);
    p.out(`${'Mem:'.padEnd(8)}${'2048Mi'.padStart(12)}${(used + 'Mi').padStart(12)}${(2048 - used + 'Mi').padStart(12)}\n`);
    p.out(`${'Swap:'.padEnd(8)}${'0'.padStart(12)}${'0'.padStart(12)}${'0'.padStart(12)}\n`);
  },

  // ── services and the machine ────────────────────────────────────────────
  service(p) {
    const [name, action = 'status'] = p.args;
    const known = ['nginx', 'cron', 'rsyslog', 'sshd'];
    if (!name) { p.out(`usage: service NAME start|stop|restart|status   (services: ${known.join(', ')})\n`); return 1; }
    if (!known.includes(name)) { p.err(`${name}: unrecognized service`); return 1; }
    const running = p.sys.service(name);
    if (action === 'status') {
      p.out(running.length ? `● ${name} is running (pid ${running.map((x) => x.pid).join(', ')})\n` : `○ ${name} is stopped\n`, running.length ? 'c-ok' : 'c-err');
      return running.length ? 0 : 3;
    }
    if (p.ctx.euid !== 0) { p.err(`${action} ${name}: permission denied (try sudo)`); return 1; }
    if (action === 'stop' || action === 'restart') running.forEach((x) => p.sys.kill(x.pid, 15, p.ctx));
    if (action === 'start' || action === 'restart' || action === 'reload') p.sys.startService(name);
    p.sys.log('syslog', `systemd[1]: ${action === 'stop' ? 'Stopped' : 'Started'} ${name}.`);
    p.out(`${name}: ${action} ok\n`);
  },
  async reboot(p) {
    if (p.ctx.euid !== 0) { p.err('must be superuser (try sudo reboot)'); return 1; }
    p.out('Broadcast message from root@' + HOST + ': The system is going down for reboot NOW!\n', 'c-warn');
    await sleepMs(900);
    p.sys.reboot();
    p.out('[  OK  ] Started cron, rsyslog, nginx, sshd.\newnix is back up. (/tmp was cleared, the way it is on boot.)\n', 'c-ok');
  },
  init(p) { p.err('init is already running as pid 1'); return 1; },
  cron(p) { p.err(p.sys.service('cron').length ? 'cron is already running. Try: service cron status' : 'start it with: sudo service cron start'); return 1; },
  nginx(p) { p.err(p.ctx.euid ? 'bind() to 0.0.0.0:80 failed (13: Permission denied). Ports below 1024 need root. Use: sudo service nginx start' : 'nginx is managed by: service nginx start|stop|restart'); return 1; },
  rsyslogd(p) { p.err('managed by: service rsyslog start|stop'); return 1; },
  sshd(p) { p.err('managed by: service sshd start|stop'); return 1; },

  curl(p) {
    const { f, rest } = opts(p.args);
    const url = rest[0];
    if (!url) { p.err('try: curl http://localhost/'); return 2; }
    const m = url.match(/^(?:https?:\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/);
    if (!m) { p.err(`(3) URL rejected: ${url}`); return 3; }
    const [, host, port = '80', path = '/'] = m;
    if (!['localhost', '127.0.0.1', HOST].includes(host)) { p.err(`(6) Could not resolve host: ${host}. ewnix has no internet connection, only itself.`); return 6; }
    if (port !== '80' || !p.sys.service('nginx').length) { p.err(`(7) Failed to connect to ${host} port ${port}: Connection refused`); p.sys.emit('curl', { status: 0 }); return 7; }
    // nginx's worker runs as www-data, so that's whose permissions decide what it can serve
    const www = p.sys.login(p.sys.user('www-data'));
    const file = `/var/www/html${path.endsWith('/') ? path + 'index.html' : path}`;
    let status = 200, body = '';
    try { body = p.vfs.readFile(file, www); }
    catch (e) {
      status = e.code === 'ENOENT' ? 404 : e.code === 'EISDIR' ? 403 : 403;
      const errno = e.code === 'ENOENT' ? '2: No such file or directory' : '13: Permission denied';
      p.sys.log('nginx/error.log', `[error] 302#302: *1 open() "${file}" failed (${errno}), client: 127.0.0.1, server: localhost, request: "GET ${path} HTTP/1.1"`);
      body = `<html>\n<head><title>${status} ${status === 404 ? 'Not Found' : 'Forbidden'}</title></head>\n<body>\n<center><h1>${status} ${status === 404 ? 'Not Found' : 'Forbidden'}</h1></center>\n<hr><center>nginx</center>\n</body>\n</html>\n`;
    }
    if (f.has('I') || f.has('i') || f.has('v')) p.out(`HTTP/1.1 ${status} ${{ 200: 'OK', 403: 'Forbidden', 404: 'Not Found' }[status]}\nServer: nginx\nContent-Type: text/html\nContent-Length: ${textSize(body)}\n\n`);
    if (!f.has('I')) p.out(body);
    p.sys.emit('curl', { status, path });
    return 0;
  },

  // ── cron ────────────────────────────────────────────────────────────────
  async crontab(p) {
    const { f, v, rest } = opts(p.args, 'u');
    const caller = p.sys.user(p.ctx.ruid);
    if (v.u && p.ctx.ruid !== 0) { p.err('must be privileged to use -u'); return 1; }
    const u = v.u ? p.sys.user(v.u) : caller;
    if (!u) { p.err(`user '${v.u}' unknown`); return 1; }
    const spool = p.vfs.raw('/var/spool/cron/crontabs');
    const mine = spool.c[u.name];
    const install = (text) => {
      const bad = text.split('\n').map((l, i) => [l.trim(), i + 1]).filter(([l]) => l && !l.startsWith('#') && !/^[^#\s]+\s+[^\s]+\s+[^\s]+\s+[^\s]+\s+[^\s]+\s+\S/.test(l) && !/^[A-Z_]+=/.test(l));
      if (bad.length) return `line ${bad[0][1]}: needs five time fields and a command, like:  * * * * * date >> ~/cron.log`;
      spool.c[u.name] = node.file(0o600, u.uid, 102, text.endsWith('\n') ? text : text + '\n');
      return null;
    };
    if (f.has('l')) { if (!mine) { p.out(`no crontab for ${u.name}\n`); return 1; } p.out(mine.c); return 0; }
    if (f.has('r')) { delete spool.c[u.name]; return 0; }
    if (f.has('e')) {
      if (!p.io.edit) { p.err('needs a terminal for the editor'); return 1; }
      const template = mine?.c ?? `# ${u.name}'s crontab. One job per line:\n# minute hour day month weekday  command\n# (On ewnix a cron minute lasts ${CRON_SECONDS} seconds, so "* * * * *" runs every ${CRON_SECONDS}s.)\n`;
      const saved = await p.io.edit({ path: `crontab for ${u.name}`, content: template, save: install });
      if (saved != null) p.out('crontab: installing new crontab\n');
      return 0;
    }
    if (rest[0]) {
      try { const err = install(p.vfs.readFile(rest[0], p.ctx, { cwd: p.ctx.cwd })); if (err) { p.err(err); return 1; } return 0; }
      catch (e) { return p.fail(e, rest[0]); }
    }
    p.out('usage: crontab -l (list) | crontab -e (edit) | crontab -r (remove) | crontab FILE\n');
    return 1;
  },
  mail(p) {
    const u = p.sys.uname(p.ctx.euid);
    const box = `/var/mail/${u}`;
    if (!p.vfs.exists(box, p.ctx)) { p.out(`No mail for ${u}\n`); return 1; }
    try {
      if (p.args[0] === '-d') { p.vfs.writeFile(box, p.ctx, ''); p.out('Mailbox emptied.\n'); return 0; }
      const text = p.vfs.readFile(box, p.ctx);
      if (!text.trim()) { p.out(`No mail for ${u}\n`); return 1; }
      p.out(text);
      p.out('(mail -d empties the mailbox)\n', 'c-dim');
    } catch (e) { return p.fail(e, box); }
  },

  // ── packages ────────────────────────────────────────────────────────────
  async pkg(p) {
    const [sub, ...names] = p.args;
    const dbPath = '/var/lib/pkg/installed';
    const db = () => p.vfs.raw(dbPath).c.split('\n').filter(Boolean).map((l) => l.split(' ')[0]);
    const root = () => { if (p.ctx.euid !== 0) { p.err(`${sub}: you need root for this. Try: sudo pkg ${p.args.join(' ')}`); return false; } return true; };
    if (sub === 'list') { p.out(p.vfs.raw(dbPath).c); return 0; }
    if (sub === 'search') {
      const q = (names[0] ?? '').toLowerCase();
      for (const [n, x] of Object.entries(PACKAGES)) if (n.includes(q) || x.desc.toLowerCase().includes(q)) p.out(`${n.padEnd(10)} ${x.version.padEnd(7)} ${x.desc}${db().includes(n) ? '  [installed]' : ''}\n`);
      return 0;
    }
    if (sub === 'info') {
      const x = PACKAGES[names[0]];
      if (!x) { p.err(`no package named '${names[0] ?? ''}'`); return 1; }
      p.out(`Package: ${names[0]}\nVersion: ${x.version}\nSize: ${x.size}\nProvides: ${x.bins.join(', ')}\nDescription: ${x.desc}\nSigned by: ewnix-main (ECDSA P-256)\n`);
      return 0;
    }
    if (sub === 'update') {
      if (!root()) return 1;
      p.out('Hit:1 https://pkg.ewnix.example/main  InRelease\n'); await sleepMs(250);
      p.out('Verifying InRelease signature with /etc/pkg/keys/ewnix-main.pub ... OK\nReading package lists... Done\n');
      return 0;
    }
    if (sub === 'upgrade') { if (!root()) return 1; p.out('Calculating upgrade... Done\n0 upgraded, 0 newly installed.\n'); return 0; }
    if (sub === 'install' || sub === 'remove') {
      if (!names.length) { p.err(`usage: pkg ${sub} NAME...`); return 1; }
      if (!root()) return 1;
      const dir = p.vfs.raw('/usr/bin'), dbFile = p.vfs.raw(dbPath);
      for (const n of names) {
        const x = PACKAGES[n];
        if (!x) { p.err(`Unable to locate package ${n}. Try: pkg search ${n}`); return 100; }
        if (sub === 'install') {
          if (db().includes(n)) { p.out(`${n} is already the newest version (${x.version}).\n`); continue; }
          p.out(`Get:1 https://pkg.ewnix.example/main ${n} ${x.version} [${x.size}]\n`); await sleepMs(300);
          p.out(`Verifying ${n}_${x.version}.pkg signature (ECDSA P-256, ewnix-main) ... `); await sleepMs(250); p.out('OK\n', 'c-ok');
          p.out(`Unpacking ${n} (${x.version}) ...\nSetting up ${n} (${x.version}) ...\n`);
          for (const b of x.bins) dir.c[b] = bin(b);
          dbFile.c += `${n} ${x.version}\n`;
          p.sys.emit('pkg', { action: 'install', name: n });
        } else {
          if (!db().includes(n)) { p.out(`Package '${n}' is not installed, so not removed\n`); continue; }
          for (const b of x.bins) delete dir.c[b];
          dbFile.c = dbFile.c.split('\n').filter((l) => !l.startsWith(n + ' ')).join('\n');
          p.out(`Removing ${n} (${x.version}) ...\n`);
        }
      }
      return 0;
    }
    p.out('usage: pkg update | search WORD | info NAME | install NAME | remove NAME | list\n');
    return sub ? 1 : 0;
  },

  // packaged programs
  tree(p) {
    const start = opts(p.args).rest[0] ?? '.';
    let dirs = 0, files = 0;
    const walk = (path, prefix) => {
      let names;
      try { names = p.vfs.readdir(path, p.ctx, { cwd: p.ctx.cwd }).filter((n) => !n.startsWith('.')); }
      catch { p.out(`${prefix}└── [error opening dir]\n`, 'c-err'); return; }
      const { node: dir } = p.vfs.get(path, p.ctx, { cwd: p.ctx.cwd });
      names.forEach((n, i) => {
        const last = i === names.length - 1, c = dir.c[n];
        p.out(prefix + (last ? '└── ' : '├── '));
        p.out(n, p.io.tty ? nameClass(c) : undefined);
        p.out(c.t === 'l' ? ` -> ${c.c}\n` : '\n');
        if (c.t === 'd') { dirs++; walk(`${path}/${n}`, prefix + (last ? '    ' : '│   ')); } else files++;
      });
    };
    p.out(start + '\n', 'c-dir');
    try { p.vfs.get(start, p.ctx, { cwd: p.ctx.cwd }); } catch (e) { return p.fail(e, start); }
    walk(start, '');
    p.out(`\n${dirs} director${dirs === 1 ? 'y' : 'ies'}, ${files} file${files === 1 ? '' : 's'}\n`);
  },
  cowsay(p) {
    const text = (p.args.join(' ') || (p.io.stdin ?? '').trim() || 'moo').slice(0, 200);
    const w = Math.min(40, text.length), rows = text.match(new RegExp(`.{1,${w}}(\\s|$)|\\S+?(\\s|$)`, 'g')).map((r) => r.trim());
    p.out(` ${'_'.repeat(w + 2)}\n`);
    rows.forEach((r, i) => p.out(`${rows.length === 1 ? '<' : i === 0 ? '/' : i === rows.length - 1 ? '\\' : '|'} ${r.padEnd(w)} ${rows.length === 1 ? '>' : i === 0 ? '\\' : i === rows.length - 1 ? '/' : '|'}\n`));
    p.out(` ${'-'.repeat(w + 2)}\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||\n`);
  },
  async sl(p) {
    const train = ['      ___________   _____', '  ___|  ewnix  |__|  _  |_', ' |___|_________|__|_|_|_|_|>', '   (o)   (o)     (o)  (o)'];
    p.out('choo choo\n', 'c-dim');
    if (p.io.tty) await sleepMs(300);
    train.forEach((l) => p.out(l + '\n', 'c-warn'));
    p.out('(you meant ls)\n', 'c-dim');
  },
  neofetch(p) {
    const u = p.sys.uname(p.ctx.euid);
    const logo = ['   ___  _    _ ', '  / _ \\| |  | |', ' |  __/| |/\\| |', '  \\___| \\_/\\_/ ', '               '];
    const info = [`${u}@${HOST}`, 'OS: ewnix 1.0 (fictional)', `Kernel: 1.0.0-lab`, `Uptime: ${Math.floor((Date.now() - p.sys.proc(1).start) / 60e3)} mins`, `Packages: ${p.vfs.raw('/var/lib/pkg/installed').c.split('\n').filter(Boolean).length} (pkg)`];
    logo.forEach((l, i) => { p.out(l, 'c-ok'); p.out(`  ${info[i] ?? ''}\n`); });
  },

  // ── shells ──────────────────────────────────────────────────────────────
  async sh(p) {
    const a = p.args;
    if (a[0] === '-c') { if (!a[1]) { p.err('-c: option requires an argument'); return 2; } return p.run(a[1], { ...p.ctx, args: ['sh', ...a.slice(2)] }); }
    if (a[0]) {
      try { return await p.shell.script(p.vfs.readFile(a[0], p.ctx, { cwd: p.ctx.cwd }).replace(/^#!.*\n/, ''), { ...p.ctx, args: a }, p.io, 1); }
      catch (e) { return p.fail(e, a[0]); }
    }
    if (p.io.stdin && !p.io.tty) return p.shell.script(p.io.stdin, { ...p.ctx }, p.io, 1);
    if (p.inPipe) return p.shell.script(p.io.stdin ?? '', { ...p.ctx }, p.io, 1);
    if (!p.io.tty) return 0;
    p.shell.pushSession({ ...p.ctx, env: { ...p.ctx.env }, args: undefined }, 'sh');
    p.out('(new shell. exit returns to the one before.)\n', 'c-dim');
  },
  bash(p) { return BINS.sh(p); },

  // ── editor ──────────────────────────────────────────────────────────────
  async nano(p) {
    const path = opts(p.args).rest[0];
    if (!path) { p.err('usage: nano FILE'); return 1; }
    if (!p.io.edit) { p.err('needs a terminal'); return 1; }
    let content = '', exists = false, readonly = false;
    try {
      const r = p.vfs.resolve(path, p.ctx, { cwd: p.ctx.cwd });
      if (r.node) {
        exists = true;
        if (r.node.t === 'd') { p.err(`${path} is a directory`); return 1; }
        if (isBinary(r.node)) { p.err(`${path} is a binary file`); return 1; }
        content = p.vfs.readFile(path, p.ctx, { cwd: p.ctx.cwd });
        readonly = !p.vfs.can(p.ctx, r.node, 2);
      } else readonly = !(p.vfs.can(p.ctx, r.parent, 2) && p.vfs.can(p.ctx, r.parent, 1));
    } catch (e) { return p.fail(e, path); }
    const abs = p.abs(path);
    const saved = await p.io.edit({
      path: abs, content, readonly, isNew: !exists,
      save: (text) => { try { p.vfs.writeFile(abs, p.ctx, text); return null; } catch (e) { return `${abs}: ${FsError.MSG[e.code] ?? e.message}`; } },
    });
    if (saved != null) { const n = lines(saved).length; p.out(`[ Wrote ${n} line${n === 1 ? '' : 's'} to ${path} ]\n`, 'c-dim'); }
  },
  vi(p) { return BINS.nano(p); },
  edit(p) { return BINS.nano(p); },

  clear(p) { p.io.clear?.(); },
  man(p) {
    const topic = p.args[0];
    if (!topic) { p.out('What manual page do you want? Try: man chmod, man permissions, man sudo, man crontab\n'); return 1; }
    const page = MAN[topic];
    if (!page) { p.out(`No manual entry for ${topic}. Pages exist for: ${Object.keys(MAN).sort().join(', ')}\n`); return 16; }
    p.out(`${topic.toUpperCase()}(1)\n\n`, 'c-dim');
    p.out(page.trim() + '\n');
  },
  help(p) {
    const groups = {
      'Files': 'ls cd pwd cat touch mkdir rm rmdir cp mv ln find tree file stat du df nano',
      'Permissions': 'chmod chown chgrp umask id groups whoami',
      'Admin': 'sudo su passwd service reboot pkg crontab mail',
      'Processes': 'ps top kill pkill sleep uptime free',
      'Text': 'echo grep head tail wc sort uniq cut tee sha256sum',
      'Network': 'curl hostname uname',
      'Shell': 'history export env type which source clear exit help man',
    };
    for (const [g, cmds] of Object.entries(groups)) { p.out(`${g.padEnd(12)}`, 'c-ok'); p.out(cmds + '\n'); }
    p.out('\nPipes (|), redirects (> >> < 2>&1), && and || work. Tab completes. ↑/↓ for history. Ctrl+C stops a command.\nman <command> explains one. The tasks panel has things to try.\n', 'c-dim');
  },
};

function headTail(p, head) {
  const { v, rest } = opts(p.args, 'n');
  const n = Math.max(0, parseInt(v.n ?? '10', 10) || 0);
  const ins = inputs(p, rest);
  ins.forEach((inp, i) => {
    if (!inp) return;
    if (ins.length > 1) p.out(`${i ? '\n' : ''}==> ${inp.name} <==\n`);
    const l = lines(inp.text);
    (head ? l.slice(0, n) : l.slice(Math.max(0, l.length - n))).forEach((x) => p.out(x + '\n'));
  });
}
function globToRe(g = '*', ci) {
  return new RegExp('^' + g.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', ci ? 'i' : '');
}

const MAN = {
  ls: 'ls [-l] [-a] [-h] [-d] [PATH...]\nList directory contents. -l shows type and permissions, owner, group, size and time. -a includes hidden dotfiles.\nThe first column, like drwxr-x---, is the type (d, -, l) then rwx for owner, group and other. Try: man permissions',
  chmod: 'chmod [-R] MODE FILE...\nChange permission bits. MODE is octal (640 = rw-r-----) or symbolic:\n  u g o a   who: user (owner), group, other, all\n  + - =     add, remove, set exactly\n  r w x     read, write, execute (or enter, for directories)\n  s t       setuid/setgid, sticky\nExamples: chmod 600 notes.txt   chmod g+w shared.txt   chmod o-rwx ~   chmod 2770 /srv/team\nOnly the file’s owner (or root) can chmod it.',
  chown: 'chown USER[:GROUP] FILE...\nChange a file’s owner (root only) and optionally its group. chown alice:team report.txt',
  chgrp: 'chgrp GROUP FILE...\nChange a file’s group. Owners can move their files to any group they belong to; root can use any group.',
  permissions: 'Every file has an owner, a group, and rwx bits for owner, group and other.\nFor a directory: r = list names, w = create/delete entries, x = enter it and reach files inside.\nThe kernel checks one class only: owner, else group, else other.\nSpecial bits: setuid 4000 (program runs as its owner), setgid 2000 (on a directory: new files inherit its group), sticky 1000 (only owners delete, like /tmp).\nThe long version: cat /usr/share/doc/ewnix/permissions.txt',
  sudo: 'sudo [-u USER] COMMAND | sudo -i | sudo -s | sudo -l | sudo -k\nRun a command as root (or USER). Allowed if /etc/sudoers lists you, or a group you’re in (%sudo).\nAsks for YOUR password, then remembers it for 5 minutes. -i opens a root login shell, -l lists what you may run, -k forgets the password now.\nEvery use is logged to /var/log/syslog.',
  su: 'su [-] [USER]\nStart a shell as another user. Asks for THAT user’s password. On ewnix, root has no password at all (it’s locked), so admins use sudo instead.',
  passwd: 'passwd [USER]\nChange a password. Stored as a salted hash in /etc/shadow, which only root can read. passwd is setuid root so it can update that file for you.',
  ps: 'ps | ps aux\nList processes. aux shows every process with its owner, CPU and memory use.',
  top: 'top\nProcesses sorted by CPU. On ewnix it prints one snapshot. Find the hog, then kill its PID.',
  kill: 'kill [-SIGNAL] PID...\nSend a signal. Default TERM asks politely; -9 (KILL) can’t be ignored; -STOP/-CONT pause and resume; -HUP makes daemons reload.\nYou can signal your own processes. root can signal anything.',
  crontab: `crontab -l | -e | -r | FILE\nSchedule commands. Each line: minute hour day month weekday command.\n  * * * * * date >> ~/ticks.txt      every minute\n  */5 * * * * ...                     every 5 minutes\nOn ewnix a cron minute lasts ${CRON_SECONDS} seconds, and only the minute and hour fields are used. Output is mailed to you: run mail.`,
  cron: 'cron reads /etc/crontab (system jobs, with a user column) and /var/spool/cron/crontabs/USER (one per user, edited with crontab -e). See man crontab.',
  pkg: 'pkg update | search WORD | info NAME | install NAME | remove NAME | list\nInstall software from the signed ewnix repository. Installing needs root. Every package’s signature is checked against /etc/pkg/keys/ewnix-main.pub, so a tampered package won’t install.',
  service: 'service NAME start|stop|restart|status\nManage daemons: nginx, cron, rsyslog, sshd. Starting and stopping needs root.',
  curl: 'curl [-I] URL\nFetch a URL. ewnix has no internet, but http://localhost/ is served by nginx from /var/www/html. -I shows only the headers.\nnginx’s worker runs as www-data, so www-data needs permission to read what it serves.',
  find: 'find [PATH...] [-name GLOB] [-type f|d|l] [-user U] [-group G] [-perm -MODE] [-writable] [-maxdepth N] [-exec CMD {} \\;]\nSearch a directory tree. Errors about directories you can’t read go to stderr: add 2>/dev/null to hide them.',
  grep: 'grep [-i] [-v] [-n] [-c] [-r] [-l] PATTERN [FILE...]\nPrint lines matching a regular expression. -r searches directories.',
  nano: 'nano FILE (also vi, edit)\nEdit a text file in a simple editor. Ctrl+S saves, Esc closes. Saving needs write permission, same as any other write.',
  umask: 'umask [MODE]\nBits removed from new files’ permissions. The default 022 makes new files 644 and directories 755.',
  hier: 'Where things live:\n  /bin /usr/bin   programs        /etc     configuration\n  /home           users’ files    /root    root’s home\n  /var/log        logs            /var/www the website\n  /tmp            scratch space anyone can write (sticky bit)\n  /srv            data served by this machine',
  mail: 'mail [-d]\nRead your mailbox in /var/mail. cron mails you the output of your jobs. -d empties it.',
};
