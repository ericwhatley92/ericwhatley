// parse.js: the logic behind /regex. A parser for JavaScript regex syntax, a plain-English explainer,
// and a heuristic detector for catastrophic backtracking (ReDoS).
// The browser's own RegExp validates the pattern first; this parser only has to understand valid ones.

export function parseRegex(src) {
  let i = 0, groups = 0;
  const node = (o, s) => ({ ...o, s, e: i });

  function alt() {
    const s = i, alts = [seq()];
    while (src[i] === '|') { i++; alts.push(seq()); }
    return alts.length === 1 ? alts[0] : node({ t: 'alt', alts }, s);
  }
  function seq() {
    const s = i, items = [];
    while (i < src.length && src[i] !== '|' && src[i] !== ')') items.push(quantified());
    return node({ t: 'seq', items }, s);
  }
  function quantified() {
    const s = i, a = atom(), c = src[i];
    let min, max;
    if (c === '*') { min = 0; max = Infinity; i++; }
    else if (c === '+') { min = 1; max = Infinity; i++; }
    else if (c === '?') { min = 0; max = 1; i++; }
    else if (c === '{') {
      const m = /^\{(\d+)(,(\d*))?\}/.exec(src.slice(i));
      if (!m) return a;
      min = +m[1]; max = m[2] ? (m[3] === '' ? Infinity : +m[3]) : min; i += m[0].length;
    } else return a;
    const lazy = src[i] === '?'; if (lazy) i++;
    return node({ t: 'quant', min, max, lazy, body: a }, s);
  }
  function atom() {
    const s = i, c = src[i];
    if (c === '(') {
      i++;
      let kind = 'cap', name = null;
      for (const [p, k] of [['?:', 'noncap'], ['?=', 'la'], ['?!', 'nla'], ['?<=', 'lb'], ['?<!', 'nlb']]) if (src.startsWith(p, i)) { kind = k; i += p.length; break; }
      if (kind === 'cap' && src.startsWith('?<', i)) { const e = src.indexOf('>', i); name = src.slice(i + 2, e); i = e + 1; kind = 'named'; }
      const idx = kind === 'cap' || kind === 'named' ? ++groups : null;
      const body = alt();
      i++; // the )
      return node({ t: 'group', kind, name, idx, body }, s);
    }
    if (c === '[') return cls();
    if (c === '.') { i++; return node({ t: 'any' }, s); }
    if (c === '^' || c === '$') { i++; return node({ t: 'anchor', k: c }, s); }
    if (c === '\\') return escape(false);
    const cp = String.fromCodePoint(src.codePointAt(i)); i += cp.length;
    return node({ t: 'char', c: cp }, s);
  }
  function escape(inClass) {
    const s = i, e = src[i + 1];
    i += 2;
    if ('dwsDWS'.includes(e)) return node({ t: 'esc', k: e }, s);
    if (!inClass && (e === 'b' || e === 'B')) return node({ t: 'anchor', k: e }, s);
    if (inClass && e === 'b') return node({ t: 'char', c: '\b' }, s);
    if (!inClass && /[1-9]/.test(e)) { while (/\d/.test(src[i] ?? '')) i++; return node({ t: 'backref', n: +src.slice(s + 1, i) }, s); }
    if (!inClass && e === 'k' && src[i] === '<') { const end = src.indexOf('>', i); const name = src.slice(i + 1, end); i = end + 1; return node({ t: 'backref', name }, s); }
    if (e === 'p' || e === 'P') { const end = src.indexOf('}', i); const prop = src.slice(i + 1, end); i = end + 1; return node({ t: 'prop', prop, neg: e === 'P' }, s); }
    const CTRL = { n: '\n', t: '\t', r: '\r', f: '\f', v: '\v', 0: '\0' };
    if (e in CTRL) return node({ t: 'char', c: CTRL[e] }, s);
    if (e === 'x') { const h = src.slice(i, i + 2); i += 2; return node({ t: 'char', c: String.fromCharCode(parseInt(h, 16)) }, s); }
    if (e === 'u') {
      if (src[i] === '{') { const end = src.indexOf('}', i); const h = src.slice(i + 1, end); i = end + 1; return node({ t: 'char', c: String.fromCodePoint(parseInt(h, 16)) }, s); }
      const h = src.slice(i, i + 4); i += 4; return node({ t: 'char', c: String.fromCharCode(parseInt(h, 16)) }, s);
    }
    if (e === 'c') { const l = src[i++]; return node({ t: 'char', c: String.fromCharCode(l.charCodeAt(0) % 32) }, s); }
    return node({ t: 'char', c: e }, s);
  }
  function cls() {
    const s = i; i++;
    const neg = src[i] === '^'; if (neg) i++;
    const items = [];
    while (i < src.length && src[i] !== ']') {
      const a = src[i] === '\\' ? escape(true) : (() => { const cs = i, cp = String.fromCodePoint(src.codePointAt(i)); i += cp.length; return node({ t: 'char', c: cp }, cs); })();
      if (a.t === 'char' && src[i] === '-' && src[i + 1] !== ']' && i + 1 < src.length) {
        i++;
        const b = src[i] === '\\' ? escape(true) : (() => { const cs = i, cp = String.fromCodePoint(src.codePointAt(i)); i += cp.length; return node({ t: 'char', c: cp }, cs); })();
        items.push(node({ t: 'range', from: a.c, to: b.c }, a.s));
      } else items.push(a);
    }
    i++; // the ]
    return node({ t: 'class', neg, items }, s);
  }

  const ast = alt();
  if (i < src.length) throw new Error(`Unexpected ${src[i]} at ${i}`);
  return { ast, groups };
}

// ── plain English
const show = (c) => ({ ' ': 'a space', '\n': 'a line break (\\n)', '\t': 'a tab', '\r': 'a carriage return', '\0': 'a NUL byte' })[c] ?? `“${c}”`;
const ESC = { d: 'a digit (0–9)', D: 'any character that isn’t a digit', w: 'a word character (letter, digit or _)', W: 'any character that isn’t a letter, digit or _', s: 'a whitespace character (space, tab, line break…)', S: 'any character that isn’t whitespace' };
const ESC_SHORT = { d: 'digits', D: 'non-digits', w: 'word characters', W: 'non-word characters', s: 'whitespace', S: 'non-whitespace' };
const PROPS = { L: 'letter', Letter: 'letter', Lu: 'uppercase letter', Ll: 'lowercase letter', N: 'number', Nd: 'decimal digit', P: 'punctuation mark', S: 'symbol', Emoji: 'emoji', 'Script=Latin': 'Latin-script character', 'Script=Greek': 'Greek character' };
function classPart(it) {
  if (it.t === 'range') {
    const r = `${it.from}-${it.to}`;
    return { 'a-z': 'a–z', 'A-Z': 'A–Z', '0-9': 'digits' }[r] ?? (/^[a-z0-9]$/i.test(it.from + it.to.slice(1)) && /^[a-z0-9]$/i.test(it.to) ? `${it.from}–${it.to}` : `${show(it.from)} to ${show(it.to)}`);
  }
  if (it.t === 'esc') return ESC_SHORT[it.k];
  if (it.t === 'prop') return `${it.neg ? 'non-' : ''}${PROPS[it.prop] ?? `\\p{${it.prop}}`}s`;
  return show(it.c);
}
const list = (xs) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs.at(-1)}`;
function times(q) {
  const lazy = q.lazy ? ' (as few as possible)' : q.max === Infinity || q.max > q.min ? ' (as many as possible)' : '';
  if (q.min === 0 && q.max === 1) return `optionally${q.lazy ? ' (prefer without)' : ''}`;
  if (q.min === 0 && q.max === Infinity) return `zero or more times${lazy}`;
  if (q.min === 1 && q.max === Infinity) return `one or more times${lazy}`;
  if (q.max === Infinity) return `at least ${q.min} times${lazy}`;
  if (q.min === q.max) return `exactly ${q.min} time${q.min === 1 ? '' : 's'}`;
  return `between ${q.min} and ${q.max} times${lazy}`;
}

// returns a tree: { src, text, kids }
export function explain(n, src, flags) {
  const frag = src.slice(n.s, n.e);
  const leaf = (text) => ({ src: frag, text, kids: [] });
  switch (n.t) {
    case 'char': return leaf(`the character ${show(n.c)}`);
    case 'any': return leaf(flags.includes('s') ? 'any character at all' : 'any character except a line break');
    case 'esc': return leaf(ESC[n.k]);
    case 'prop': return leaf(`${n.neg ? 'any character that isn’t a' : 'a'} ${PROPS[n.prop] ?? `character with Unicode property ${n.prop}`}`);
    case 'anchor': return leaf({
      '^': flags.includes('m') ? 'the start of a line' : 'the start of the text',
      $: flags.includes('m') ? 'the end of a line' : 'the end of the text',
      b: 'a word boundary (between a word character and anything else)',
      B: 'a position that isn’t a word boundary',
    }[n.k]);
    case 'backref': return leaf(`the exact text that group ${n.name ? `“${n.name}”` : `#${n.n}`} matched, again`);
    case 'class': {
      if (!n.items.length) return leaf(n.neg ? 'any character at all' : 'nothing (an empty class never matches)');
      const parts = list(n.items.map(classPart));
      return leaf(n.neg ? `one character that is NOT ${parts}` : n.items.length === 1 ? `one of: ${parts}` : `one character: ${parts}`);
    }
    case 'quant': {
      const inner = explain(n.body, src, flags);
      if (!inner.kids.length) return { src: frag, text: `${inner.text}, ${times(n)}`, kids: [] };
      return { src: frag, text: `${cap(times(n))}:`, kids: [inner] };
    }
    case 'group': {
      const head = {
        cap: `Group #${n.idx}, captured:`, named: `Group “${n.name}” (#${n.idx}), captured:`, noncap: 'A group (not captured):',
        la: 'Only if followed by this (checked, not consumed):', nla: 'Only if NOT followed by this:',
        lb: 'Only if preceded by this:', nlb: 'Only if NOT preceded by this:',
      }[n.kind];
      const body = explain(n.body, src, flags);
      return { src: frag, text: head, kids: body.t === 'seqlist' ? body.kids : [body] };
    }
    case 'alt': return { src: frag, text: `Either of ${n.alts.length} alternatives:`, kids: n.alts.map((a) => explain(a, src, flags)) };
    case 'seq': {
      // merge runs of plain characters into one literal
      const kids = [];
      let run = null;
      for (const it of n.items) {
        if (it.t === 'char') {
          if (run) { run.src += src.slice(it.s, it.e); run.lit += it.c; run.text = `the text “${run.lit}”`; }
          else { run = { src: src.slice(it.s, it.e), lit: it.c, text: `the character ${show(it.c)}`, kids: [] }; kids.push(run); }
        } else { run = null; kids.push(explain(it, src, flags)); }
      }
      if (kids.length === 1) return kids[0];
      if (!kids.length) return leaf('nothing (an empty pattern matches everywhere)');
      return { src: frag, text: 'In order:', kids, t: 'seqlist' };
    }
  }
  return leaf('?');
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ── catastrophic backtracking.
// A backtracking engine tries every way to match before giving up. If an unbounded repetition can
// split the same text into iterations in more than one way, the number of ways grows exponentially
// with the input, and a failing match takes forever. We look for that ambiguity directly: build tiny
// candidate strings and ask the real engine whether they can be matched in two different ways.
const CANDS = ['a', '0', '_', ' ', '.', '-', '@', 'A', '!', '/', 'x', '\t'];

function walk(n, fn, path = []) {
  fn(n, path);
  const next = [...path, n];
  if (n.t === 'alt') n.alts.forEach((a) => walk(a, fn, next));
  else if (n.t === 'seq') n.items.forEach((a) => walk(a, fn, next));
  else if (n.t === 'quant' || n.t === 'group') walk(n.body, fn, next);
}
const unwrap = (n) => {
  while ((n.t === 'group' && (n.kind === 'cap' || n.kind === 'named' || n.kind === 'noncap')) || (n.t === 'seq' && n.items.length === 1)) n = n.t === 'group' ? n.body : n.items[0];
  return n;
};
// a source fragment that can be embedded and repeated: named groups would clash, so make them plain
const portable = (s) => s.replace(/\(\?<(?![=!])[^>]+>/g, '(');

// a few short strings this node can match (verified later against the real engine)
function examples(n, src, flags, depth = 0) {
  const cap8 = (xs) => [...new Set(xs)].slice(0, 8);
  if (depth > 12) return [''];
  switch (n.t) {
    case 'char': return [n.c];
    case 'any': case 'esc': case 'class': case 'prop': {
      let re; try { re = new RegExp(`^(?:${src.slice(n.s, n.e)})$`, flags.replace(/[gy]/g, '')); } catch { return ['a']; }
      const ok = CANDS.filter((c) => re.test(c));
      return ok.length ? ok.slice(0, 2) : [''];
    }
    case 'anchor': case 'backref': return [''];
    case 'group': return n.kind.startsWith('l') || n.kind.startsWith('n') ? [''] : examples(n.body, src, flags, depth + 1);
    case 'alt': return cap8(n.alts.flatMap((a) => examples(a, src, flags, depth + 1)));
    case 'seq': {
      let acc = [''];
      for (const it of n.items) { const ex = examples(it, src, flags, depth + 1); acc = cap8(acc.flatMap((a) => ex.slice(0, 3).map((b) => a + b))); }
      return acc;
    }
    case 'quant': {
      const ex = examples(n.body, src, flags, depth + 1), out = [];
      if (n.min === 0) out.push('');
      for (const b of ex.slice(0, 3)) {
        out.push(b.repeat(Math.max(n.min, 1)));
        if (n.max >= 2) out.push(b.repeat(Math.min(Math.max(n.min, 2), 50)));
      }
      return cap8(out);
    }
  }
  return [''];
}

export function analyze(ast, src, flags) {
  const findings = [];
  if (/\\[1-9]|\\k</.test(src)) return { findings, note: 'This pattern uses backreferences, which this checker doesn’t analyze.' };
  const f = flags.replace(/[gyd]/g, '');
  const mk = (s) => { try { return new RegExp(s, f); } catch { return null; } };
  const quants = [];
  walk(ast, (n, path) => { if (n.t === 'quant' && n.max === Infinity) quants.push({ n, path }); });
  const flagged = new Set();

  for (const { n, path } of quants) {
    if (path.some((p) => flagged.has(p))) continue; // already inside a flagged loop
    const B = portable(src.slice(n.body.s, n.body.e));
    const one = mk(`^(?:${B})$`), many = mk(`^(?:${B}){2,}$`);
    if (!one || !many) continue;
    // candidate strings: uniform runs of each candidate char, plus examples of the body
    const cands = [...CANDS.flatMap((c) => [c, c + c, c.repeat(3), c.repeat(4)]), ...examples(n.body, src, flags)].filter(Boolean);
    let hit = null, why = '';
    for (const s of cands) if (s.length <= 12 && one.test(s) && many.test(s)) { hit = s; why = 'split'; break; }
    if (!hit) {
      const inner = unwrap(n.body);
      if (inner.t === 'alt') {
        const alts = inner.alts.map((a) => mk(`^(?:${portable(src.slice(a.s, a.e))})$`));
        for (const s of cands) if (s.length <= 12 && alts.filter((r) => r?.test(s)).length >= 2) { hit = s; why = 'alts'; break; }
      }
    }
    if (hit) {
      flagged.add(n);
      const pump = /^(.)\1*$/s.test(hit) ? hit[0] : hit;
      findings.push({ level: 'exp', node: n, why, sample: hit, pump, prefix: prefixFor(n, path, src, flags), frag: src.slice(n.s, n.e) });
    }
  }

  // quadratic: two unbounded loops in a row that can match the same characters
  walk(ast, (n, path) => {
    if (n.t !== 'seq' || path.some((p) => flagged.has(p))) return;
    for (let a = 0; a < n.items.length; a++) {
      const qa = n.items[a];
      if (qa.t !== 'quant' || qa.max !== Infinity || flagged.has(qa)) continue;
      for (let b = a + 1; b < n.items.length; b++) {
        const qb = n.items[b];
        if (qb.t === 'quant' && qb.max === Infinity && !flagged.has(qb)) {
          const ra = mk(`^(?:${portable(src.slice(qa.body.s, qa.body.e))})$`), rb = mk(`^(?:${portable(src.slice(qb.body.s, qb.body.e))})$`);
          const c = CANDS.find((x) => ra?.test(x) && rb?.test(x));
          if (c) findings.push({ level: 'poly', node: qa, frag: src.slice(qa.s, qb.e), pump: c, sample: c, prefix: prefixFor(qa, [...path, n], src, flags) });
          break;
        }
        if (!nullable(qb)) break; // something required in between separates them
      }
    }
  });
  return { findings, note: '' };
}

const nullable = (n) => n.t === 'quant' ? n.min === 0 || nullable(n.body)
  : n.t === 'anchor' || (n.t === 'group' && n.kind !== 'cap' && n.kind !== 'named' && n.kind !== 'noncap') ? true
  : n.t === 'group' ? nullable(n.body) : n.t === 'seq' ? n.items.every(nullable) : n.t === 'alt' ? n.alts.some(nullable) : false;

// text the regex needs to see before the risky loop: the first example of everything before it
function prefixFor(target, path, src, flags) {
  let pre = '';
  const chain = [...path, target];
  for (let k = 0; k < chain.length - 1; k++) {
    const p = chain[k], child = chain[k + 1];
    if (p.t === 'seq') for (const it of p.items) { if (it === child) break; pre += examples(it, src, flags)[0] ?? ''; }
  }
  return pre;
}
