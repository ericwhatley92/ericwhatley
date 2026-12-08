// tools.js: the logic behind /json. A strict JSON parser with human error messages, schema
// inference, a structural diff and a small JSONPath engine. No eval, no dependencies, and nothing
// leaves the browser.

// ── parsing. JSON.parse's errors differ by browser and rarely say what's wrong, so this is a
//    small recursive-descent parser that explains the usual mistakes and keeps line and column.
export class JsonError extends Error {
  constructor(msg, at, src) {
    super(msg);
    this.at = at;
    const before = src.slice(0, at), nl = before.lastIndexOf('\n');
    this.line = (before.match(/\n/g)?.length ?? 0) + 1;
    this.col = at - nl;
    const end = src.indexOf('\n', at);
    this.text = src.slice(nl + 1, end < 0 ? src.length : end);
  }
}

const WS = new Set([' ', '\t', '\n', '\r']);
const WORDS = { true: true, false: false, null: null };

export function parse(src) {
  let i = 0, depth = 0;
  const warnings = [];
  const fail = (msg, at = i) => { throw new JsonError(msg, at, src); };
  const warn = (msg, at) => { const e = new JsonError(msg, at, src); warnings.push({ msg, line: e.line, col: e.col }); };
  const ws = () => {
    while (i < src.length && WS.has(src[i])) i++;
    if (src[i] === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) fail('JSON doesn’t allow comments. (JSONC and JSON5 do; plain JSON doesn’t.)');
  };
  const peek = () => src[i];

  function value() {
    ws();
    const c = peek();
    if (c === undefined) fail(depth ? 'The document ends where a value should be.' : 'Nothing to parse yet.');
    if (c === '{') return object();
    if (c === '[') return array();
    if (c === '"') return string();
    if (c === '-' || (c >= '0' && c <= '9')) return number();
    if (c === "'") fail('Strings need double quotes ("like this"), not single quotes.');
    if (c === '/') fail('JSON doesn’t allow comments. (JSONC and JSON5 do; plain JSON doesn’t.)');
    if (c === '+') fail('Numbers can’t start with +. Just leave it off.');
    if (c === '.') fail('Numbers need a digit before the decimal point: 0.5, not .5.');
    if (c === ',' || c === ']' || c === '}') fail(`Expected a value here, found ${c}.`);
    const word = /^[A-Za-z_$][\w$]*/.exec(src.slice(i))?.[0];
    if (word) {
      if (word in WORDS) { i += word.length; return WORDS[word]; }
      if (word.toLowerCase() in WORDS) fail(`JSON is case-sensitive: write ${word.toLowerCase()}, not ${word}.`);
      if (word === 'undefined' || word === 'NaN' || word === 'Infinity') fail(`${word} isn’t valid JSON. The only bare words are true, false and null.`);
      fail(`Unexpected word “${word}”. If it’s text, it needs double quotes.`);
    }
    fail(`Unexpected character ${JSON.stringify(c)}.`);
  }

  function object() {
    const open = i++; depth++;
    const out = Object.create(null), seen = new Set();
    ws();
    if (peek() === '}') { i++; depth--; return out; }
    for (;;) {
      ws();
      const c = peek();
      if (c === undefined) fail(`The document ends before the { from line ${new JsonError('', open, src).line} is closed.`);
      if (c === '}') fail('Trailing comma: JSON doesn’t allow a comma after the last item.', i - 1 - (src.slice(0, i).length - src.slice(0, i).trimEnd().length));
      if (c === "'") fail('Keys need double quotes ("name"), not single quotes.');
      if (c !== '"') {
        if (/[A-Za-z_$]/.test(c)) fail('Keys need double quotes: "name", not name.');
        fail(`Expected a key in double quotes, found ${JSON.stringify(c)}.`);
      }
      const at = i, k = string();
      if (seen.has(k)) warn(`Duplicate key "${k}". Most parsers silently keep the last one, so the first value is lost.`, at);
      if (k === '__proto__') warn('A key named "__proto__". Harmless here, but careless code that merges objects can turn this into prototype pollution.', at);
      seen.add(k);
      ws();
      if (peek() !== ':') fail(peek() === '=' ? 'Use a colon between key and value, not =.' : `Expected : after the key "${k}".`);
      i++;
      out[k] = value();
      ws();
      const d = peek();
      if (d === ',') { i++; continue; }
      if (d === '}') { i++; depth--; return out; }
      if (d === undefined) fail(`The document ends before the { from line ${new JsonError('', open, src).line} is closed.`);
      if (d === '"' || /[\w[{\-]/.test(d)) fail('Missing comma between items.');
      if (d === ']') fail(`This ] doesn’t match: the { from line ${new JsonError('', open, src).line} is still open.`);
      fail(`Expected , or } here, found ${JSON.stringify(d)}.`);
    }
  }

  function array() {
    const open = i++; depth++;
    const out = [];
    ws();
    if (peek() === ']') { i++; depth--; return out; }
    for (;;) {
      ws();
      if (peek() === ']') fail('Trailing comma: JSON doesn’t allow a comma after the last item.', src.slice(0, i).trimEnd().length - 1);
      out.push(value());
      ws();
      const d = peek();
      if (d === ',') { i++; continue; }
      if (d === ']') { i++; depth--; return out; }
      if (d === undefined) fail(`The document ends before the [ from line ${new JsonError('', open, src).line} is closed.`);
      if (d === '}') fail(`This } doesn’t match: the [ from line ${new JsonError('', open, src).line} is still open.`);
      if (d === '"' || /[\w[{\-]/.test(d)) fail('Missing comma between items.');
      fail(`Expected , or ] here, found ${JSON.stringify(d)}.`);
    }
  }

  function string() {
    const start = i++;
    let out = '';
    for (;;) {
      const c = src[i];
      if (c === undefined) fail('This string is never closed: it’s missing its ending ".', start);
      if (c === '"') { i++; return out; }
      if (c === '\n') fail('Line breaks inside a string must be written as \\n.');
      if (c < ' ') fail('Control characters (like tabs) inside a string must be escaped, for example \\t.');
      if (c === '\\') {
        const e = src[i + 1];
        const map = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
        if (e in map) { out += map[e]; i += 2; continue; }
        if (e === 'u') {
          const h = src.slice(i + 2, i + 6);
          if (!/^[0-9a-fA-F]{4}$/.test(h)) fail('\\u must be followed by exactly four hex digits.');
          out += String.fromCharCode(parseInt(h, 16)); i += 6; continue;
        }
        if (e === "'") fail('No need to escape \' in JSON: only " and \\ need escaping.');
        fail(`\\${e ?? ''} isn’t a valid escape. JSON allows \\" \\\\ \\/ \\b \\f \\n \\r \\t and \\uXXXX.`);
      }
      out += c; i++;
    }
  }

  function number() {
    const start = i;
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(src.slice(i));
    const tail = src.slice(i);
    if (/^-?0\d/.test(tail)) fail('Numbers can’t have leading zeros (write 7, not 07). For IDs or ZIP codes, use a string.');
    if (/^-?\d+\.(?!\d)/.test(tail)) fail('A decimal point needs a digit after it: 1.0, not 1.');
    if (!m) fail('A minus sign needs a number after it.');
    i += m[0].length;
    if (/^[A-Za-z]/.test(src[i] ?? '')) fail('Numbers can’t have letters in them. Hex (0x1F) isn’t allowed either; use a string.');
    const v = Number(m[0]);
    if (!m[2] && !m[3] && !Number.isSafeInteger(v)) warn(`${m[0]} is too big to store exactly in JavaScript: it becomes ${String(v)}. Large IDs should be strings.`, start);
    if (!Number.isFinite(v)) warn(`${m[0]} is out of range and becomes null when written back out.`, start);
    return v;
  }

  const v = value();
  ws();
  if (i < src.length) fail(depth === 0 && /[{["\d]/.test(peek()) ? 'There’s more after the end of the document. Two JSON documents glued together? Wrap them in [ ] with a comma.' : `Unexpected ${JSON.stringify(peek())} after the end of the document.`);
  return { value: v, warnings };
}

// stable output: optionally sort keys so two documents line up
export function stringify(v, { indent = 2, sort = false } = {}) {
  // null-prototype objects, so a "__proto__" key stays an ordinary key
  const sorted = (x) => {
    if (Array.isArray(x)) return x.map(sorted);
    if (!x || typeof x !== 'object') return x;
    const o = Object.create(null);
    for (const k of Object.keys(x).sort()) o[k] = sorted(x[k]);
    return o;
  };
  return JSON.stringify(sort ? sorted(v) : v, null, indent || undefined);
}

// ── schema inference: describe the shape of a sample as a JSON Schema (draft 2020-12)
const FORMATS = [
  ['date-time', /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/],
  ['date', /^\d{4}-\d{2}-\d{2}$/],
  ['email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
  ['uri', /^https?:\/\/\S+$/],
  ['uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
  ['ipv4', /^(\d{1,3}\.){3}\d{1,3}$/],
];
const typeOf = (v) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'number') : typeof v;

// internal shape: { types: { string: {...}, object: {...}, ... } }
function shape(v) {
  const t = typeOf(v), s = {};
  if (t === 'object') { s.props = {}; s.req = new Set(Object.keys(v)); for (const k of Object.keys(v)) s.props[k] = shape(v[k]); }
  if (t === 'array') { s.items = v.length ? v.map(shape).reduce(merge) : null; }
  if (t === 'string') { s.format = FORMATS.find(([, re]) => re.test(v))?.[0] ?? null; }
  return { types: { [t]: s } };
}
function merge(a, b) {
  const out = { types: { ...a.types } };
  for (const [t, sb] of Object.entries(b.types)) {
    const sa = out.types[t];
    if (!sa) { out.types[t] = sb; continue; }
    if (t === 'object') {
      const props = { ...sa.props };
      for (const [k, v] of Object.entries(sb.props)) props[k] = props[k] ? merge(props[k], v) : v;
      out.types[t] = { props, req: new Set([...sa.req].filter((k) => sb.req.has(k))) };
    } else if (t === 'array') out.types[t] = { items: sa.items && sb.items ? merge(sa.items, sb.items) : sa.items ?? sb.items };
    else if (t === 'string') out.types[t] = { format: sa.format === sb.format ? sa.format : null };
  }
  if (out.types.integer && out.types.number) delete out.types.integer; // every integer is a number
  return out;
}
function emit(sh) {
  const parts = Object.entries(sh.types).map(([t, s]) => {
    if (t === 'object') {
      const o = { type: 'object', properties: Object.fromEntries(Object.entries(s.props).map(([k, v]) => [k, emit(v)])) };
      if (s.req.size) o.required = [...s.req];
      return o;
    }
    if (t === 'array') return s.items ? { type: 'array', items: emit(s.items) } : { type: 'array' };
    if (t === 'string' && s.format) return { type: 'string', format: s.format };
    return { type: t };
  });
  if (parts.length === 1) return parts[0];
  if (parts.every((p) => Object.keys(p).length === 1)) return { type: parts.map((p) => p.type) };
  return { anyOf: parts };
}
export function inferSchema(v) {
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', ...emit(shape(v)) };
}

// ── structural diff: compares meaning, not text. Key order and whitespace never count.
//    Arrays of objects that all carry a unique "id" are matched by id, so a reorder isn't a rewrite.
const keyPath = (p, k) => /^[A-Za-z_$][\w$]*$/.test(k) ? `${p}.${k}` : `${p}[${JSON.stringify(k)}]`;
function byId(arr) {
  if (!arr.length || !arr.every((x) => x && typeof x === 'object' && !Array.isArray(x) && 'id' in x)) return null;
  const m = new Map(arr.map((x) => [JSON.stringify(x.id), x]));
  return m.size === arr.length ? m : null;
}
export function diff(a, b, path = '$', out = []) {
  const ta = typeOf(a), tb = typeOf(b);
  const num = (t) => t === 'integer' || t === 'number';
  if (ta !== tb && !(num(ta) && num(tb))) { out.push({ op: 'type', path, from: a, to: b }); return out; }
  if (ta === 'object') {
    for (const k of Object.keys(a)) if (!(k in b)) out.push({ op: 'remove', path: keyPath(path, k), from: a[k] });
    for (const k of Object.keys(b)) if (!(k in a)) out.push({ op: 'add', path: keyPath(path, k), to: b[k] });
    for (const k of Object.keys(a)) if (k in b) diff(a[k], b[k], keyPath(path, k), out);
  } else if (ta === 'array') {
    const ma = byId(a), mb = byId(b);
    if (ma && mb) {
      for (const [id, x] of ma) if (!mb.has(id)) out.push({ op: 'remove', path: `${path}[id=${id}]`, from: x });
      for (const [id, x] of mb) if (!ma.has(id)) out.push({ op: 'add', path: `${path}[id=${id}]`, to: x });
      for (const [id, x] of ma) if (mb.has(id)) diff(x, mb.get(id), `${path}[id=${id}]`, out);
      const oa = [...ma.keys()].filter((k) => mb.has(k)), ob = [...mb.keys()].filter((k) => ma.has(k));
      if (oa.join() !== ob.join()) out.push({ op: 'order', path, from: oa.length, to: ob.length });
    } else {
      for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if (i >= b.length) out.push({ op: 'remove', path: `${path}[${i}]`, from: a[i] });
        else if (i >= a.length) out.push({ op: 'add', path: `${path}[${i}]`, to: b[i] });
        else diff(a[i], b[i], `${path}[${i}]`, out);
      }
    }
  } else if (a !== b) out.push({ op: 'change', path, from: a, to: b });
  return out;
}

// ── JSONPath: $, .name, ['name'], [n], [-n], [a:b], [*], .*, ..name, [?(@.x op value)], with && and ||
export class PathError extends Error {}
function lexPath(q) {
  q = q.trim();
  if (q[0] !== '$') throw new PathError('A JSONPath starts with $ (the whole document).');
  const steps = [];
  let i = 1;
  const name = () => { const m = /^[A-Za-z_$][\w$-]*/.exec(q.slice(i)); if (!m) return null; i += m[0].length; return m[0]; };
  while (i < q.length) {
    if (q.startsWith('..', i)) {
      i += 2;
      if (q[i] === '*') { i++; steps.push({ k: 'desc', any: true }); continue; }
      if (q[i] === '[') { steps.push({ k: 'desc', any: true }); continue; }
      const n = name(); if (!n) throw new PathError('Expected a name after ..');
      steps.push({ k: 'desc', name: n }); continue;
    }
    if (q[i] === '.') {
      i++;
      if (q[i] === '*') { i++; steps.push({ k: 'wild' }); continue; }
      const n = name(); if (!n) throw new PathError(`Expected a name after . at position ${i}.`);
      steps.push({ k: 'name', names: [n] }); continue;
    }
    if (q[i] === '[') {
      const close = findClose(q, i);
      const body = q.slice(i + 1, close).trim();
      i = close + 1;
      if (body === '*') { steps.push({ k: 'wild' }); continue; }
      if (body.startsWith('?')) { steps.push({ k: 'filter', expr: parseFilter(body.slice(1).trim().replace(/^\((.*)\)$/s, '$1')) }); continue; }
      if (/^-?\d*:-?\d*$/.test(body)) { const [s, e] = body.split(':'); steps.push({ k: 'slice', s: s === '' ? null : +s, e: e === '' ? null : +e }); continue; }
      const parts = splitTop(body, ',');
      if (parts.every((p) => /^-?\d+$/.test(p))) { steps.push({ k: 'index', idx: parts.map(Number) }); continue; }
      if (parts.every((p) => /^(['"]).*\1$/s.test(p))) { steps.push({ k: 'name', names: parts.map((p) => p.slice(1, -1)) }); continue; }
      throw new PathError(`Don’t understand [${body}]. Try [0], ['name'], [*], [1:3] or [?(@.price < 10)].`);
    }
    throw new PathError(`Unexpected ${JSON.stringify(q[i])} at position ${i}.`);
  }
  return steps;
}
function findClose(q, i) {
  let d = 0, quote = null;
  for (let j = i; j < q.length; j++) {
    const c = q[j];
    if (quote) { if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '[') d++;
    else if (c === ']' && --d === 0) return j;
  }
  throw new PathError('A [ is never closed.');
}
function splitTop(s, sep) {
  const out = []; let cur = '', quote = null;
  for (const c of s) {
    if (quote) { cur += c; if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") { quote = c; cur += c; continue; }
    if (c === sep) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  out.push(cur.trim());
  return out;
}
// filter grammar: or := and ('||' and)* ; and := cmp ('&&' cmp)* ; cmp := operand (op operand)?
function parseFilter(src) {
  const toks = [];
  const re = /\s*(@(?:\.[A-Za-z_$][\w$-]*|\[(?:'[^']*'|"[^"]*"|\d+)\])*|'[^']*'|"[^"]*"|-?\d+(?:\.\d+)?|true|false|null|==|!=|<=|>=|<|>|&&|\|\||!|\(|\))/y;
  let m, pos = 0;
  while (pos < src.length) {
    re.lastIndex = pos; m = re.exec(src);
    if (!m) { if (/^\s*$/.test(src.slice(pos))) break; throw new PathError(`Filter: don’t understand “${src.slice(pos).trim()}”. Example: ?(@.price < 10 && @.inStock)`); }
    toks.push(m[1]); pos = re.lastIndex;
  }
  let t = 0;
  const operand = () => {
    const tok = toks[t++];
    if (tok === undefined) throw new PathError('Filter ends too early.');
    if (tok === '(') { const e = or(); if (toks[t++] !== ')') throw new PathError('Filter: missing ).'); return e; }
    if (tok === '!') { const e = operand(); return (x) => !truthy(e(x)); }
    if (tok[0] === '@') {
      const segs = [...tok.slice(1).matchAll(/\.([A-Za-z_$][\w$-]*)|\[(?:'([^']*)'|"([^"]*)"|(\d+))\]/g)].map((s) => s[1] ?? s[2] ?? s[3] ?? +s[4]);
      return (x) => segs.reduce((v, s) => (v != null && typeof v === 'object' && Object.hasOwn(v, s) ? v[s] : undefined), x);
    }
    if (tok[0] === "'" || tok[0] === '"') { const v = tok.slice(1, -1); return () => v; }
    if (tok in WORDS) return () => WORDS[tok];
    if (/^-?\d/.test(tok)) { const v = +tok; return () => v; }
    throw new PathError(`Filter: unexpected ${tok}.`);
  };
  const OPS = { '==': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b };
  const truthy = (v) => v !== undefined && v !== null && v !== false;
  const cmp = () => {
    const l = operand();
    if (toks[t] in OPS) { const op = OPS[toks[t++]], r = operand(); return (x) => { const a = l(x), b = r(x); return a !== undefined && b !== undefined && op(a, b); }; }
    return l;
  };
  const and = () => { let e = cmp(); while (toks[t] === '&&') { t++; const l = e, r = cmp(); e = (x) => truthy(l(x)) && truthy(r(x)); } return e; };
  const or = () => { let e = and(); while (toks[t] === '||') { t++; const l = e, r = and(); e = (x) => truthy(l(x)) || truthy(r(x)); } return e; };
  const e = or();
  if (t < toks.length) throw new PathError(`Filter: unexpected ${toks[t]}.`);
  return (x) => truthy(e(x));
}

const children = (node) => Array.isArray(node.v) ? node.v.map((v, i) => ({ v, p: `${node.p}[${i}]` }))
  : node.v && typeof node.v === 'object' ? Object.keys(node.v).map((k) => ({ v: node.v[k], p: keyPath(node.p, k) })) : [];
function descendants(node, out = []) { for (const c of children(node)) { out.push(c); descendants(c, out); } return out; }

export function query(doc, q) {
  let nodes = [{ v: doc, p: '$' }];
  for (const s of lexPath(q)) {
    const next = [];
    for (const n of nodes) {
      const isObj = n.v && typeof n.v === 'object' && !Array.isArray(n.v);
      if (s.k === 'name') { for (const k of s.names) if (isObj && Object.hasOwn(n.v, k)) next.push({ v: n.v[k], p: keyPath(n.p, k) }); }
      else if (s.k === 'wild') next.push(...children(n));
      else if (s.k === 'index') { if (Array.isArray(n.v)) for (let i of s.idx) { if (i < 0) i += n.v.length; if (i >= 0 && i < n.v.length) next.push({ v: n.v[i], p: `${n.p}[${i}]` }); } }
      else if (s.k === 'slice') {
        if (!Array.isArray(n.v)) continue;
        const L = n.v.length, norm = (x, d) => x == null ? d : x < 0 ? Math.max(0, L + x) : Math.min(L, x);
        for (let i = norm(s.s, 0); i < norm(s.e, L); i++) next.push({ v: n.v[i], p: `${n.p}[${i}]` });
      } else if (s.k === 'filter') next.push(...children(n).filter((c) => s.expr(c.v)));
      else if (s.k === 'desc') {
        const all = [n, ...descendants(n)];
        if (s.any) next.push(...(all.length > 1 ? all.slice(1) : []));
        else for (const d of all) if (d.v && typeof d.v === 'object' && !Array.isArray(d.v) && Object.hasOwn(d.v, s.name)) next.push({ v: d.v[s.name], p: keyPath(d.p, s.name) });
      }
    }
    nodes = next;
  }
  return nodes.map((n) => ({ path: n.p, value: n.v }));
}
