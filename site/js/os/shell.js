// shell.js: a small POSIX-ish shell. Quotes, backslashes, $VAR / ${VAR} / $? / $(command),
// ~ and glob expansion, pipes, redirects (> >> < 2> 2>&1 &>), ; && ||, VAR=value prefixes,
// shell scripts with $1..$9, and $PATH lookup that honors execute permission and setuid.
import { FsError, normalize, S_ISUID, S_ISGID } from './vfs.js';
import { ELF } from './image.js';
import { BINS, PACKAGES } from './bins.js';

const isName = (s) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s);

// ── tokenizer: words are lists of parts that remember how they were quoted
function tokenize(line) {
  const toks = [];
  let word = null;
  const part = (s, q) => { word ??= { parts: [] }; const last = word.parts.at(-1); if (last && last.q === q && q !== '$(') last.s += s; else word.parts.push({ s, q }); };
  const end = () => { if (word) toks.push({ w: word }); word = null; };
  const op = (o) => { end(); toks.push({ op: o }); };
  for (let i = 0; i < line.length; i++) {
    const c = line[i], n = line[i + 1];
    if (c === ' ' || c === '\t') { end(); continue; }
    if (c === '#' && !word) break;
    if (c === "'") {
      const j = line.indexOf("'", i + 1);
      if (j < 0) throw new Error('unterminated quote');
      part(line.slice(i + 1, j), "'"); i = j; continue;
    }
    if (c === '"') {
      let s = '', j = i + 1;
      for (; j < line.length && line[j] !== '"'; j++) {
        if (line[j] === '\\' && '"\\$`'.includes(line[j + 1])) { s += line[j + 1] === '$' ? '\u0000' : line[j + 1]; j++; }
        else if (line[j] === '$' && line[j + 1] === '(') { const k = matchParen(line, j + 1); s += line.slice(j, k + 1); j = k; }
        else s += line[j];
      }
      if (j >= line.length) throw new Error('unterminated quote');
      part(s, '"'); i = j; continue;
    }
    if (c === '\\') { if (n != null) part(n, "'"); i++; continue; }
    if (c === '$' && n === '(') { const k = matchParen(line, i + 1); part(line.slice(i, k + 1), ''); i = k; continue; }
    if (c === '|') { if (n === '|') { op('||'); i++; } else op('|'); continue; }
    if (c === '&') {
      if (n === '&') { op('&&'); i++; }
      else if (n === '>') { op('&>'); i++; }
      else op('&');
      continue;
    }
    if (c === ';') { op(';'); continue; }
    if (c === '<') { op('<'); continue; }
    if (c === '>') {
      // "2>" and "2>&1": a lone unquoted 2 right before > is a file descriptor, not a word
      const fd2 = word && word.parts.length === 1 && word.parts[0].q === '' && word.parts[0].s === '2';
      if (fd2) word = null;
      if (n === '>') { op(fd2 ? '2>>' : '>>'); i++; }
      else if (n === '&' && line[i + 2] === '1' && fd2) { op('2>&1'); i += 2; }
      else if (n === '&' && line[i + 2] === '2' && !fd2) { op('>&2'); i += 2; }
      else op(fd2 ? '2>' : '>');
      continue;
    }
    part(c, '');
  }
  end();
  return toks;
}
function matchParen(s, open) {
  let depth = 0;
  for (let k = open; k < s.length; k++) {
    if (s[k] === '(') depth++;
    else if (s[k] === ')' && --depth === 0) return k;
    else if (s[k] === "'") { const j = s.indexOf("'", k + 1); if (j < 0) break; k = j; }
  }
  throw new Error('unterminated $(');
}

// ── parser: [{ pipeline: [{ words, redirs }], op }] where op joins it to the next entry
const REDIR = new Set(['>', '>>', '<', '2>', '2>>', '2>&1', '&>', '>&2']);
function parse(line) {
  const toks = tokenize(line), list = [];
  let pipe = [], cmd = { words: [], redirs: [] };
  const endCmd = () => {
    if (!cmd.words.length && !cmd.redirs.length) throw new Error('syntax error near unexpected token');
    pipe.push(cmd); cmd = { words: [], redirs: [] };
  };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.w) { cmd.words.push(t.w); continue; }
    if (REDIR.has(t.op)) {
      if (t.op === '2>&1' || t.op === '>&2') { cmd.redirs.push({ op: t.op }); continue; }
      const target = toks[++i];
      if (!target?.w) throw new Error(`syntax error near unexpected token \`${target?.op ?? 'newline'}'`);
      cmd.redirs.push({ op: t.op, target: target.w });
      continue;
    }
    if (t.op === '|') { endCmd(); continue; }
    endCmd(); list.push({ pipeline: pipe, op: t.op }); pipe = [];
  }
  if (cmd.words.length || cmd.redirs.length) endCmd();
  if (pipe.length) list.push({ pipeline: pipe, op: ';' });
  else if (list.length && list.at(-1).op !== ';' && list.at(-1).op !== '&') throw new Error('syntax error: unexpected end of line');
  return list;
}

// split unquoted text into literal runs and $-expansions ($NAME, ${NAME}, $?, $(command))
function segments(text) {
  const out = [];
  let lit = '';
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== '$') { lit += text[i]; continue; }
    const n = text[i + 1];
    let end = -1;
    if (n === '(') end = matchParen(text, i + 1);
    else if (n === '{') end = text.indexOf('}', i);
    else if (n && /[?$#@0-9]/.test(n)) end = i + 1;
    else { const m = text.slice(i + 1).match(/^[A-Za-z_][A-Za-z0-9_]*/); if (m) end = i + m[0].length; }
    if (end < 0) { lit += '$'; continue; }
    if (lit) { out.push({ lit }); lit = ''; }
    out.push({ exp: text.slice(i, end + 1) });
    i = end;
  }
  if (lit) out.push({ lit });
  return out;
}

// glob → RegExp for one path component
function globRe(pat) {
  let re = '';
  for (let i = 0; i < pat.length; i++) {
    const c = pat[i];
    if (c === '\u0001') { re += pat[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); continue; }   // quoted char
    if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else if (c === '[') { const j = pat.indexOf(']', i + 1); if (j > i) { re += '[' + pat.slice(i + 1, j).replace(/^!/, '^').replace(/\\/g, '\\\\') + ']'; i = j; } else re += '\\['; }
    else re += c.replace(/[.+^${}()|\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}
export { globRe };

export class Shell {
  constructor(sys) {
    this.sys = sys;
    this.sessions = [];
    this.aborted = false;
  }
  get cur() { return this.sessions.at(-1); }

  // ── interactive sessions: su, sudo -i, sh push one; exit pops one
  pushSession(ctx, label = '-sh') {
    const pid = this.sys.spawn({ uid: ctx.euid, cmd: label, tty: 'pts/0', session: true, ppid: this.cur?.pid ?? 1 });
    this.sessions.push({ ctx, pid });
    this.sys.emit('session', { ctx });
  }
  popSession() {
    const s = this.sessions.pop();
    if (s) this.sys.exit(s.pid);
    return this.sessions.length;
  }

  // ── run a line typed at the prompt
  async interactive(line, io) {
    this.aborted = false;
    const s = this.cur;
    s.ctx.status = await this.exec(line, s.ctx, { ...io, tty: true });
    this.sys.save();
  }

  // ── run without a terminal (cron jobs): returns everything the job printed
  async runDetached(line, ctx) {
    let buf = '';
    const io = { out: (t) => { buf += t; }, err: (t) => { buf += t; }, stdin: '', tty: false };
    await this.exec(line, ctx, io);
    return buf;
  }

  async exec(line, ctx, io, depth = 0) {
    if (depth > 16) { io.err('sh: maximum nesting depth exceeded\n'); return 2; }
    let list;
    try { list = parse(line); }
    catch (e) { io.err(`sh: ${e.message}\n`); return 2; }
    // a && b || c: each entry runs or not depending on the status so far and the operator before it
    let status = ctx.status ?? 0, run = true;
    for (const { pipeline, op } of list) {
      if (run) { status = await this.pipeline(pipeline, ctx, io, depth); ctx.status = status; }
      if (this.aborted) return 130;
      if (ctx.exited) break;
      run = op === '&&' ? status === 0 : op === '||' ? status !== 0 : true;
    }
    return status;
  }

  async pipeline(cmds, ctx, io, depth) {
    let stdin = io.stdin ?? '', status = 0;
    for (let i = 0; i < cmds.length; i++) {
      const last = i === cmds.length - 1;
      let captured = '';
      const sio = last ? { ...io, stdin } : { ...io, stdin, tty: io.tty, out: (t) => { captured += t; }, piped: true };
      status = await this.command(cmds[i], ctx, sio, depth, cmds.length > 1);
      if (this.aborted) return 130;
      stdin = captured;
    }
    return status;
  }

  // ── word expansion
  async expandText(s, ctx, depth, io) {
    // $VAR, ${VAR}, $?, $$, $#, $@, $0-$9, $(command)
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '\u0000') { out += '$'; continue; }
      if (c !== '$') { out += c; continue; }
      const n = s[i + 1];
      if (n === '(') {
        const k = matchParen(s, i + 1);
        let buf = '';
        const sub = { out: (t) => { buf += t; }, err: (t) => io?.err(t), stdin: '', tty: false };
        await this.exec(s.slice(i + 2, k), { ...ctx, env: { ...ctx.env } }, sub, depth + 1);
        out += buf.replace(/\n+$/, '');
        i = k; continue;
      }
      if (n === '{') { const k = s.indexOf('}', i); const name = s.slice(i + 2, k); out += this.var(name, ctx); i = k; continue; }
      if (n === '?' || n === '$' || n === '#' || n === '@' || /\d/.test(n ?? '')) { out += this.var(n, ctx); i++; continue; }
      const m = s.slice(i + 1).match(/^[A-Za-z_][A-Za-z0-9_]*/);
      if (m) { out += this.var(m[0], ctx); i += m[0].length; continue; }
      out += '$';
    }
    return out;
  }
  var(name, ctx) {
    if (name === '?') return String(ctx.status ?? 0);
    if (name === '$') return String(this.cur?.pid ?? 1);
    if (name === '#') return String(Math.max(0, (ctx.args?.length ?? 1) - 1));
    if (name === '@') return (ctx.args ?? []).slice(1).join(' ');
    if (/^\d$/.test(name)) return ctx.args?.[+name] ?? '';
    return ctx.env[name] ?? '';
  }

  async expandWord(word, ctx, depth, io) {
    const fields = [{ s: '', pat: '', glob: false, quoted: false }];
    const add = (text, quoted) => {
      const f = fields.at(-1);
      f.s += text;
      f.pat += quoted ? [...text].map((ch) => '\u0001' + ch).join('') : text;
      if (!quoted && /[*?[]/.test(text)) f.glob = true;
      if (quoted) f.quoted = true;
    };
    for (let pi = 0; pi < word.parts.length; pi++) {
      const p = word.parts[pi];
      if (p.q === "'") { add(p.s, true); continue; }
      if (p.q === '"') { add(await this.expandText(p.s, ctx, depth, io), true); continue; }
      let text = p.s;
      if (pi === 0 && (text === '~' || text.startsWith('~/'))) text = ctx.env.HOME + text.slice(1);
      // literal pieces stay together; expansion results are split on whitespace
      for (const seg of segments(text)) {
        if (seg.lit != null) { add(seg.lit, false); continue; }
        const val = await this.expandText(seg.exp, ctx, depth, io);
        const pieces = val.split(/[ \t\n]+/);
        pieces.forEach((piece, k) => {
          if (k > 0) fields.push({ s: '', pat: '', glob: false, quoted: false });
          add(piece, true);                                   // expansion results are never globbed again
          if (k === 0 && piece === '' && pieces.length > 1) fields.at(-1).quoted = false;
        });
      }
    }
    const out = [];
    for (const f of fields) {
      if (!f.s && !f.quoted) continue;
      if (f.glob) { const g = this.glob(f.pat, ctx); if (g.length) { out.push(...g); continue; } }
      out.push(f.s);
    }
    return out;
  }

  glob(pat, ctx) {
    const absolute = pat.startsWith('/');
    const parts = pat.split('/').filter(Boolean);
    let paths = [absolute ? '/' : ''];
    for (const part of parts) {
      const next = [];
      for (const base of paths) {
        if (!/[*?[]/.test(part.replace(/\u0001./g, ''))) { next.push(base + (base && !base.endsWith('/') ? '/' : '') + part.replace(/\u0001/g, '')); continue; }
        const dir = base || '.';
        let names;
        try { names = this.sys.vfs.readdir(dir, ctx, { cwd: ctx.cwd }); } catch { continue; }
        const re = globRe(part);
        for (const n of names) if (re.test(n) && (!n.startsWith('.') || part.startsWith('.'))) next.push(base + (base && !base.endsWith('/') ? '/' : '') + n);
      }
      paths = next;
    }
    return paths.filter((p) => this.sys.vfs.exists(p, ctx, { cwd: ctx.cwd, follow: false })).sort();
  }

  // ── find a command: builtins first, then $PATH
  lookup(name, ctx) {
    if (name.includes('/')) return { path: normalize(name, ctx.cwd) };
    for (const dir of (ctx.env.PATH ?? '').split(':')) {
      if (!dir) continue;
      const p = normalize(`${dir}/${name}`, ctx.cwd);
      try { const r = this.sys.vfs.resolve(p, ctx); if (r.node && r.node.t === 'f') return { path: p }; } catch { /* unreadable PATH entries are skipped */ }
    }
    return null;
  }

  async command(cmd, ctx, io, depth, inPipe) {
    // expand words; leading NAME=value words are variable assignments
    let argv = [];
    for (const w of cmd.words) argv.push(...await this.expandWord(w, ctx, depth, io));
    const assigns = [];
    while (argv.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(argv[0])) assigns.push(argv.shift());

    // redirects: opened before the command runs, like a real shell
    let stdin = io.stdin, outFile = null, errFile = null, errToOut = false, outToErr = false;
    const vfs = this.sys.vfs;
    for (const r of cmd.redirs) {
      if (r.op === '2>&1') { errToOut = true; continue; }
      if (r.op === '>&2') { outToErr = true; continue; }
      const [target] = await this.expandWord(r.target, ctx, depth, io);
      if (!target) { io.err('sh: ambiguous redirect\n'); return 1; }
      try {
        if (r.op === '<') stdin = vfs.readFile(target, ctx, { cwd: ctx.cwd });
        else {
          const append = r.op.endsWith('>>');
          vfs.writeFile(target, ctx, '', { append: true, cwd: ctx.cwd });     // create if needed, check write permission
          if (!append) vfs.writeFile(target, ctx, '', { cwd: ctx.cwd });     // > truncates first
          const f = { path: target, buf: '' };
          if (r.op === '>' || r.op === '>>') outFile = f;
          else if (r.op === '&>') { outFile = f; errToOut = true; }
          else errFile = f;
        }
      } catch (e) { io.err(`sh: ${e instanceof FsError ? e.message : e}\n`); return 1; }
    }
    const out = outFile ? (t) => { outFile.buf += t; } : io.out;
    const errSink = errFile ? (t) => { errFile.buf += t; } : io.err;
    const cio = { ...io, stdin, out: outToErr ? errSink : out, err: errToOut ? out : errSink };
    const flush = () => {
      for (const f of [outFile, errFile]) if (f?.buf) try { vfs.writeFile(f.path, ctx, f.buf, { append: true, cwd: ctx.cwd }); } catch (e) { io.err(`sh: ${e.message}\n`); }
    };

    if (!argv.length) {
      for (const a of assigns) { const k = a.indexOf('='); ctx.env[a.slice(0, k)] = a.slice(k + 1); }
      flush(); return 0;
    }
    const runCtx = assigns.length ? { ...ctx, env: { ...ctx.env } } : ctx;
    for (const a of assigns) { const k = a.indexOf('='); runCtx.env[a.slice(0, k)] = a.slice(k + 1); }

    const status = await this.run(argv, runCtx, cio, depth, inPipe);
    flush();
    return status;
  }

  // run argv: builtin or a file on disk
  async run(argv, ctx, io, depth, inPipe = false) {
    const [name] = argv;
    const builtin = BUILTINS[name];
    if (builtin) return (await builtin.call(this, argv, ctx, io, depth)) ?? 0;

    const found = this.lookup(name, ctx);
    if (!found) {
      io.err(`sh: ${name}: not found\n`);
      const pkg = Object.entries(PACKAGES).find(([, p]) => p.bins.includes(name));
      if (pkg) io.err(`Command '${name}' isn't installed. It's in a package: sudo pkg install ${pkg[0]}\n`);
      return 127;
    }
    let r;
    try { r = this.sys.vfs.get(found.path, ctx); }
    catch (e) { io.err(`sh: ${name}: ${FsError.MSG[e.code] ?? e.message}\n`); return e.code === 'EACCES' ? 126 : 127; }
    const n = r.node;
    if (n.t === 'd') { io.err(`sh: ${name}: Is a directory\n`); return 126; }
    if (!this.sys.vfs.can(ctx, n, 1)) { io.err(`sh: ${name}: Permission denied\n`); return 126; }

    // child process context: its own environment and argument list; setuid/setgid on binaries only
    const child = { ...ctx, env: { ...ctx.env }, groups: [...(ctx.groups ?? [])], args: argv };
    const isBin = n.c.startsWith(ELF);
    if (isBin && (n.mode & S_ISUID)) child.euid = n.uid;
    if (isBin && (n.mode & S_ISGID)) child.egid = n.gid;
    const pid = this.sys.spawn({ uid: child.euid, cmd: argv.join(' ').slice(0, 80), tty: io.tty ? 'pts/0' : '?', ppid: this.cur?.pid ?? 1 });
    try {
      if (isBin) {
        const impl = n.c.slice(ELF.length).split('\n')[0];
        const fn = BINS[impl];
        if (!fn) { io.err(`sh: ${name}: cannot execute binary file\n`); return 126; }
        const p = this.proc(child, argv, io, depth, pid, inPipe);
        const s = await fn(p);
        this.sys.emit('cmd', { name: impl, argv, ctx: child, status: s ?? 0 });
        return s ?? 0;
      }
      // a script: needs read permission as well (the shell has to read it). setuid is ignored on scripts.
      if (!this.sys.vfs.can(ctx, n, 4)) { io.err(`sh: ${name}: Permission denied\n`); return 126; }
      child.euid = ctx.euid;
      const body = n.c.split('\n').filter((l, i) => !(i === 0 && l.startsWith('#!'))).join('\n');
      return await this.script(body, child, io, depth + 1);
    } finally { this.sys.exit(pid); }
  }

  async script(body, ctx, io, depth) {
    let status = 0;
    for (const line of body.split('\n')) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      status = await this.exec(line, ctx, io, depth);
      if (this.aborted || ctx.exited) break;
    }
    return status;
  }

  // the handle every command implementation receives
  proc(ctx, argv, io, depth, pid, inPipe) {
    const sh = this, vfs = this.sys.vfs, name = argv[0].split('/').pop();
    return {
      sys: this.sys, vfs, ctx, argv, args: argv.slice(1), name, io, pid, inPipe, shell: sh,
      out: (t = '', cls) => io.out(t, cls),
      line: (t = '', cls) => io.out(t + '\n', cls),
      err: (t) => io.err(`${name}: ${t}\n`),
      abs: (p) => normalize(p, ctx.cwd),
      fail(e, path) { io.err(`${name}: ${e instanceof FsError ? (path ? `${path}: ${FsError.MSG[e.code]}` : e.message) : e}\n`); return 1; },
      aborted: () => sh.aborted,
      run: (line, c = ctx, o = io) => sh.exec(line, c, o, depth + 1),
      runArgv: (av, c = ctx, o = io) => sh.run(av, c, o, depth + 1),
    };
  }

  // ── tab completion: commands for the first word, paths after that
  complete(line, ctx) {
    const m = line.match(/(^|[\s|;&])([^\s|;&]*)$/);
    const word = m ? m[2] : '', first = !line.slice(0, line.length - word.length).trim() || /[|;&]\s*$/.test(line.slice(0, line.length - word.length));
    let options = [];
    if (first && !word.includes('/')) {
      const names = new Set(Object.keys(BUILTINS));
      for (const dir of (ctx.env.PATH ?? '').split(':')) { try { this.sys.vfs.readdir(dir, ctx).forEach((n) => names.add(n)); } catch { /* skip */ } }
      options = [...names].filter((n) => n.startsWith(word)).sort();
    } else {
      const expanded = word.startsWith('~') ? ctx.env.HOME + word.slice(1) : word;
      const slash = expanded.lastIndexOf('/'), dir = slash >= 0 ? expanded.slice(0, slash + 1) || '/' : '', stem = expanded.slice(slash + 1);
      try {
        options = this.sys.vfs.readdir(dir || '.', ctx, { cwd: ctx.cwd }).filter((n) => n.startsWith(stem) && (!n.startsWith('.') || stem.startsWith('.')))
          .map((n) => { const full = dir + n; let isDir = false; try { isDir = this.sys.vfs.get(full, ctx, { cwd: ctx.cwd }).node.t === 'd'; } catch { /* */ } return (word.startsWith('~') ? '~' + full.slice(ctx.env.HOME.length) : full) + (isDir ? '/' : ''); });
      } catch { options = []; }
      return { word, options };
    }
    return { word, options: options.map((o) => o) };
  }
}

// ── builtins run inside the shell itself, so cd and export change the current session
const BUILTINS = {
  async cd([, dir], ctx, io) {
    const target = dir == null || dir === '~' ? ctx.env.HOME : dir === '-' ? (ctx.env.OLDPWD ?? ctx.cwd) : dir;
    try {
      const r = this.sys.vfs.get(target, ctx, { cwd: ctx.cwd });
      if (r.node.t !== 'd') { io.err(`cd: ${dir}: Not a directory\n`); return 1; }
      if (!this.sys.vfs.can(ctx, r.node, 1)) { io.err(`cd: ${dir}: Permission denied\n`); return 1; }
      ctx.env.OLDPWD = ctx.cwd;
      ctx.cwd = normalize(target, ctx.cwd);
      ctx.env.PWD = ctx.cwd;
      return 0;
    } catch (e) { io.err(`cd: ${e instanceof FsError ? `${dir}: ${FsError.MSG[e.code]}` : e}\n`); return 1; }
  },
  pwd(_, ctx, io) { io.out(ctx.cwd + '\n'); },
  echo(argv, ctx, io) {
    let args = argv.slice(1), nl = true, esc = false;
    while (/^-[ne]+$/.test(args[0] ?? '')) { if (args[0].includes('n')) nl = false; if (args[0].includes('e')) esc = true; args.shift(); }
    let s = args.join(' ');
    if (esc) s = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\\\/g, '\\');
    io.out(s + (nl ? '\n' : ''));
  },
  export(argv, ctx, io) {
    if (argv.length === 1) { Object.entries(ctx.env).forEach(([k, v]) => io.out(`export ${k}="${v}"\n`)); return 0; }
    for (const a of argv.slice(1)) {
      const k = a.includes('=') ? a.slice(0, a.indexOf('=')) : a;
      if (!isName(k)) { io.err(`export: ${a}: bad variable name\n`); return 1; }
      if (a.includes('=')) ctx.env[k] = a.slice(a.indexOf('=') + 1);
    }
  },
  unset(argv, ctx) { for (const k of argv.slice(1)) delete ctx.env[k]; },
  exit(argv, ctx, io) {
    // only an interactive session can be exited from the prompt; in a script, exit ends the script
    if (ctx !== this.cur?.ctx) { ctx.exited = true; return +(argv[1] ?? ctx.status ?? 0); }
    io.exitSession?.();
    return 0;
  },
  logout(argv, ctx, io) { return BUILTINS.exit.call(this, argv, ctx, io); },
  history(argv, ctx, io) {
    if (argv[1] === '-c') { this.sys.history.length = 0; return; }
    this.sys.history.forEach((h, i) => io.out(`${String(i + 1).padStart(5)}  ${h}\n`));
  },
  type(argv, ctx, io) {
    let s = 0;
    for (const n of argv.slice(1)) {
      if (BUILTINS[n]) io.out(`${n} is a shell builtin\n`);
      else { const f = this.lookup(n, ctx); if (f) io.out(`${n} is ${f.path}\n`); else { io.err(`type: ${n}: not found\n`); s = 1; } }
    }
    return s;
  },
  async source(argv, ctx, io, depth) {
    if (!argv[1]) { io.err('source: filename argument required\n'); return 2; }
    try { return await this.script(this.sys.vfs.readFile(argv[1], ctx, { cwd: ctx.cwd }), ctx, io, depth + 1); }
    catch (e) { io.err(`source: ${e.message}\n`); return 1; }
  },
  umask(argv, ctx, io) {
    if (!argv[1]) { io.out(this.sys.vfs.umask.toString(8).padStart(4, '0') + '\n'); return; }
    if (!/^[0-7]{1,4}$/.test(argv[1])) { io.err('umask: invalid mode\n'); return 1; }
    this.sys.vfs.umask = parseInt(argv[1], 8);
  },
  ':'() { return 0; },
};
BUILTINS['.'] = BUILTINS.source;
export { BUILTINS };
