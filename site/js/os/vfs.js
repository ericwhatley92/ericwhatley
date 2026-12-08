// vfs.js: the filesystem for ewnix. An inode tree with real Unix permission semantics:
// owner/group/other rwx bits, search (x) permission on every directory in a path, setuid/setgid,
// the sticky bit on /tmp, symlinks, and setuid bits cleared when a non-root user writes a file.
//
// Nodes are plain objects so the whole tree serializes to JSON:
//   { t: 'd'|'f'|'l'|'c', mode, uid, gid, mtime, c }   c = children object | file text | link target

export class FsError extends Error {
  constructor(code, path = '') { super(`${path ? path + ': ' : ''}${FsError.MSG[code] ?? code}`); this.code = code; this.path = path; }
  static MSG = {
    ENOENT: 'No such file or directory', ENOTDIR: 'Not a directory', EACCES: 'Permission denied', EEXIST: 'File exists',
    EISDIR: 'Is a directory', ENOTEMPTY: 'Directory not empty', EPERM: 'Operation not permitted', ELOOP: 'Too many levels of symbolic links',
    EINVAL: 'Invalid argument', EBUSY: 'Device or resource busy',
  };
}

export const S_ISUID = 0o4000, S_ISGID = 0o2000, S_ISVTX = 0o1000;
const now = () => Date.now();

export const node = {
  dir: (mode, uid, gid, c = {}) => ({ t: 'd', mode, uid, gid, mtime: now(), c }),
  file: (mode, uid, gid, c = '') => ({ t: 'f', mode, uid, gid, mtime: now(), c }),
  link: (target, uid = 0, gid = 0) => ({ t: 'l', mode: 0o777, uid, gid, mtime: now(), c: target }),
  dev: (mode = 0o666) => ({ t: 'c', mode, uid: 0, gid: 0, mtime: now(), c: '' }),
};

// split + normalize lexically (used for display and for building absolute paths)
export function normalize(path, cwd = '/') {
  const abs = path.startsWith('/') ? path : `${cwd}/${path}`;
  const out = [];
  for (const part of abs.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop(); else out.push(part);
  }
  return '/' + out.join('/');
}
export const basename = (p) => normalize(p).split('/').pop() || '/';
export const dirname = (p) => { const n = normalize(p); return n.slice(0, n.lastIndexOf('/')) || '/'; };

export class VFS {
  constructor(root) { this.root = root; this.umask = 0o022; }

  // ── permission check for ctx = { euid, egid, groups }. bit: 4 read, 2 write, 1 execute/search.
  can(ctx, n, bit) {
    if (n.t === 'c') return true;
    if (ctx.euid === 0) return bit !== 1 || n.t === 'd' || (n.mode & 0o111) !== 0;   // root: x needs at least one x bit on files
    const shift = ctx.euid === n.uid ? 6 : (ctx.egid === n.gid || ctx.groups?.includes(n.gid)) ? 3 : 0;
    return ((n.mode >> shift) & bit) === bit;
  }

  // ── resolve a path to its node, checking search permission on every directory on the way.
  //    Returns { node, parent, name, path }; node is null when only the last component is missing.
  resolve(path, ctx, { cwd = '/', follow = true, depth = 0 } = {}) {
    if (depth > 8) throw new FsError('ELOOP', path);
    const abs = path.startsWith('/') ? path : `${cwd}/${path}`;
    const parts = abs.split('/').filter((p) => p && p !== '.');
    let cur = this.root, curPath = '', parent = null, name = '/';
    const stack = [];                                  // physical ancestors, for ..
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i], last = i === parts.length - 1;
      if (cur.t !== 'd') throw new FsError('ENOTDIR', curPath || '/');
      if (!this.can(ctx, cur, 1)) throw new FsError('EACCES', curPath || '/');
      if (part === '..') {
        if (stack.length) { const p = stack.pop(); cur = p.node; curPath = p.path; }
        parent = stack.at(-1)?.node ?? null; name = curPath.split('/').pop() || '/';
        continue;
      }
      const next = cur.c[part];
      if (!next) {
        if (last) return { node: null, parent: cur, name: part, path: `${curPath}/${part}` };
        throw new FsError('ENOENT', `${curPath}/${part}`);
      }
      if (next.t === 'l' && (!last || follow)) {
        // splice the link target in place of this component and keep walking
        const rest = parts.slice(i + 1).join('/');
        const target = next.c.startsWith('/') ? next.c : `${curPath}/${next.c}`;
        return this.resolve(rest ? `${target}/${rest}` : target, ctx, { cwd: '/', follow, depth: depth + 1 });
      }
      stack.push({ node: cur, path: curPath });
      parent = cur; name = part; cur = next; curPath = `${curPath}/${part}`;
    }
    return { node: cur, parent, name, path: curPath || '/' };
  }

  // like resolve, but the node must exist
  get(path, ctx, opts) {
    const r = this.resolve(path, ctx, opts);
    if (!r.node) throw new FsError('ENOENT', path);
    return r;
  }
  exists(path, ctx, opts) { try { return !!this.resolve(path, ctx, opts).node; } catch { return false; } }

  // kernel-level read with no permission checks (for /etc/passwd lookups, cron, and so on)
  raw(path) {
    try { return this.resolve(path, { euid: 0, egid: 0, groups: [] }).node; } catch { return null; }
  }

  readFile(path, ctx, opts) {
    const { node: n } = this.get(path, ctx, opts);
    if (n.t === 'd') throw new FsError('EISDIR', path);
    if (!this.can(ctx, n, 4)) throw new FsError('EACCES', path);
    return n.t === 'c' ? '' : n.c;
  }

  readdir(path, ctx, opts) {
    const { node: n } = this.get(path, ctx, opts);
    if (n.t !== 'd') throw new FsError('ENOTDIR', path);
    if (!this.can(ctx, n, 4)) throw new FsError('EACCES', path);
    return Object.keys(n.c).sort();
  }

  writeFile(path, ctx, data, { append = false, cwd = '/', mode = 0o666 } = {}) {
    const r = this.resolve(path, ctx, { cwd });
    if (r.node) {
      if (r.node.t === 'd') throw new FsError('EISDIR', path);
      if (r.node.t === 'c') return r.node;                      // /dev/null swallows everything
      if (!this.can(ctx, r.node, 2)) throw new FsError('EACCES', path);
      r.node.c = append ? r.node.c + data : data;
      r.node.mtime = now();
      if (ctx.euid !== 0) r.node.mode &= ~(S_ISUID | S_ISGID);   // the kernel drops setuid when someone else writes
      return r.node;
    }
    this.needDirWrite(r.parent, ctx, path);
    const n = node.file(mode & ~this.umask, ctx.euid, ctx.egid, data);
    r.parent.c[r.name] = n; r.parent.mtime = now();
    return n;
  }

  needDirWrite(dir, ctx, path) {
    if (!dir || dir.t !== 'd') throw new FsError('ENOTDIR', path);
    if (!this.can(ctx, dir, 2) || !this.can(ctx, dir, 1)) throw new FsError('EACCES', path);
  }

  mkdir(path, ctx, { cwd = '/', parents = false, mode = 0o777 } = {}) {
    if (parents) {
      let p = '';
      for (const part of normalize(path, cwd).split('/').filter(Boolean)) {
        p += '/' + part;
        const r = this.resolve(p, ctx);
        if (r.node) { if (r.node.t !== 'd') throw new FsError('ENOTDIR', p); continue; }
        this.needDirWrite(r.parent, ctx, p);
        r.parent.c[r.name] = node.dir(mode & ~this.umask, ctx.euid, ctx.egid);
      }
      return;
    }
    const r = this.resolve(path, ctx, { cwd });
    if (r.node) throw new FsError('EEXIST', path);
    this.needDirWrite(r.parent, ctx, path);
    r.parent.c[r.name] = node.dir(mode & ~this.umask, ctx.euid, ctx.egid);
    r.parent.mtime = now();
  }

  // the sticky bit: in a +t directory only the file's owner, the directory's owner or root may delete
  stickyOk(dir, n, ctx) {
    return !(dir.mode & S_ISVTX) || ctx.euid === 0 || ctx.euid === n.uid || ctx.euid === dir.uid;
  }

  unlink(path, ctx, { cwd = '/', dir = false } = {}) {
    const r = this.resolve(path, ctx, { cwd, follow: false });
    if (!r.node) throw new FsError('ENOENT', path);
    if (r.node === this.root) throw new FsError('EBUSY', path);
    if (r.node.t === 'd' && !dir) throw new FsError('EISDIR', path);
    if (dir && r.node.t !== 'd') throw new FsError('ENOTDIR', path);
    if (dir && Object.keys(r.node.c).length) throw new FsError('ENOTEMPTY', path);
    this.needDirWrite(r.parent, ctx, path);
    if (!this.stickyOk(r.parent, r.node, ctx)) throw new FsError('EPERM', path);
    delete r.parent.c[r.name]; r.parent.mtime = now();
  }

  rename(from, to, ctx, { cwd = '/' } = {}) {
    const a = this.resolve(from, ctx, { cwd, follow: false });
    if (!a.node) throw new FsError('ENOENT', from);
    let b = this.resolve(to, ctx, { cwd });
    if (b.node?.t === 'd') b = this.resolve(`${b.path}/${a.name}`, ctx);
    if (b.node === a.node) return;
    if (b.node?.t === 'd') throw new FsError('EISDIR', to);
    this.needDirWrite(a.parent, ctx, from);
    this.needDirWrite(b.parent, ctx, to);
    if (!this.stickyOk(a.parent, a.node, ctx)) throw new FsError('EPERM', from);
    if (a.node.t === 'd' && b.path.startsWith(normalize(a.path) + '/')) throw new FsError('EINVAL', to);
    delete a.parent.c[a.name];
    b.parent.c[b.name] = a.node;
  }

  symlink(target, path, ctx, { cwd = '/' } = {}) {
    const r = this.resolve(path, ctx, { cwd, follow: false });
    if (r.node) throw new FsError('EEXIST', path);
    this.needDirWrite(r.parent, ctx, path);
    r.parent.c[r.name] = node.link(target, ctx.euid, ctx.egid);
  }

  chmod(path, ctx, mode, { cwd = '/' } = {}) {
    const { node: n } = this.get(path, ctx, { cwd });
    if (ctx.euid !== 0 && ctx.euid !== n.uid) throw new FsError('EPERM', path);
    // a non-root owner can't set setgid for a group they're not in
    if (ctx.euid !== 0 && (mode & S_ISGID) && !(ctx.egid === n.gid || ctx.groups?.includes(n.gid))) mode &= ~S_ISGID;
    n.mode = mode & 0o7777;
  }

  chown(path, ctx, uid, gid, { cwd = '/' } = {}) {
    const { node: n } = this.get(path, ctx, { cwd });
    if (ctx.euid !== 0) {
      // non-root may only change the group of their own file, to a group they belong to
      if (uid != null && uid !== n.uid) throw new FsError('EPERM', path);
      if (n.uid !== ctx.euid || (gid != null && !(gid === ctx.egid || ctx.groups?.includes(gid)))) throw new FsError('EPERM', path);
    }
    if (uid != null) n.uid = uid;
    if (gid != null) n.gid = gid;
    if (n.t === 'f') n.mode &= ~(S_ISUID | S_ISGID);   // Linux clears setuid/setgid on chown
  }

  // deep copy of a subtree, owned by whoever copies it (like cp -r without -p)
  clone(n, ctx) {
    const c = { ...n, uid: ctx.euid, gid: ctx.egid, mtime: now(), mode: n.mode & 0o777 };   // setuid never survives a copy
    if (n.t === 'd') c.c = Object.fromEntries(Object.entries(n.c).map(([k, v]) => [k, this.clone(v, ctx)]));
    return c;
  }

  serialize() { return JSON.stringify(this.root); }
}

// ── mode helpers
export function modeString(n) {
  const m = n.mode, t = { d: 'd', f: '-', l: 'l', c: 'c' }[n.t];
  const tri = (shift, special, ch) => {
    const r = m >> shift & 4 ? 'r' : '-', w = m >> shift & 2 ? 'w' : '-', x = m >> shift & 1;
    const s = m & special ? (x ? ch : ch.toUpperCase()) : x ? 'x' : '-';
    return r + w + s;
  };
  return t + tri(6, S_ISUID, 's') + tri(3, S_ISGID, 's') + tri(0, S_ISVTX, 't');
}

// chmod argument: octal ("4755") or symbolic ("u+s", "+x", "go-w", "a=r", "u+rwx,g+rx")
export function parseMode(spec, cur, isDir) {
  if (/^[0-7]{1,4}$/.test(spec)) return parseInt(spec, 8);
  let m = cur;
  for (const clause of spec.split(',')) {
    const mm = clause.match(/^([ugoa]*)([+\-=])([rwxXst]*)$/);
    if (!mm) return null;
    const who = mm[1] || 'a', op = mm[2];
    let bits = 0;
    for (const p of mm[3]) {
      const per = { r: 4, w: 2, x: 1, X: isDir || (cur & 0o111) ? 1 : 0 }[p];
      if (per != null) {
        if (who.includes('u') || who.includes('a')) bits |= per << 6;
        if (who.includes('g') || who.includes('a')) bits |= per << 3;
        if (who.includes('o') || who.includes('a')) bits |= per;
      }
      if (p === 's') { if (who.includes('u') || who.includes('a')) bits |= S_ISUID; if (who.includes('g') || who.includes('a')) bits |= S_ISGID; }
      if (p === 't') bits |= S_ISVTX;
    }
    if (op === '+') m |= bits;
    else if (op === '-') m &= ~bits;
    else {
      let mask = 0;
      if (who.includes('u') || who.includes('a')) mask |= 0o4700;
      if (who.includes('g') || who.includes('a')) mask |= 0o2070;
      if (who.includes('o') || who.includes('a')) mask |= 0o1007;
      m = (m & ~mask) | bits;
    }
  }
  return m;
}
