// calc.js: the pocket calculator's arithmetic. A small recursive-descent parser (the page's security policy
// forbids eval, and a parser is safer anyway). Understands what the lessons use:
//   + - × ÷ * / ^ ² √ ( ), π, ans, sqrt() sin() cos() tan() asin() acos() atan() (degrees), log() (base 10), ln()
//   metric prefixes written after a number: 4.7k, 250m, 47µ (or 47u), 10M, 2G, 5n, 3p, with or without a
//   unit (250mA, 4.7kΩ, 60Hz): the unit is just ignored
//   implicit multiplication: 2π, 3(4 + 1), 2√9
const PREFIX = { G: 1e9, M: 1e6, k: 1e3, m: 1e-3, µ: 1e-6, u: 1e-6, n: 1e-9, p: 1e-12 };
const D = Math.PI / 180;
const FN = {
  sqrt: Math.sqrt, sin: (x) => Math.sin(x * D), cos: (x) => Math.cos(x * D), tan: (x) => Math.tan(x * D),
  asin: (x) => Math.asin(x) / D, acos: (x) => Math.acos(x) / D, atan: (x) => Math.atan(x) / D,
  log: Math.log10, ln: Math.log, abs: Math.abs,
};

function tokenize(src) {
  const s = src.replace(/,/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (num) {
      let v = parseFloat(num[0]); i += num[0].length;
      // a prefix and/or unit right after a number (4.7k, 250mA, 4.7kΩ, 60Hz), as long as no word follows,
      // so "2pi" stays 2 × π and "3sin(30)" stays 3 × sin
      const u = /^([GMkmµunp])?(Hz|VA|var|A|V|W|Ω|F|H|s)?(?![a-zA-Z])/.exec(s.slice(i));
      if (u && u[0]) { if (u[1]) v *= PREFIX[u[1]]; i += u[0].length; }
      out.push({ t: 'num', v }); continue;
    }
    const word = /^[a-zA-Zπ]+/.exec(s.slice(i));
    if (word) {
      const w = word[0].toLowerCase();
      if (w === 'π' || w === 'pi') out.push({ t: 'num', v: Math.PI });
      else if (w === 'ans') out.push({ t: 'ans' });
      else if (FN[w]) out.push({ t: 'fn', v: w });
      else throw new Error(`I don’t know “${word[0]}”.`);
      i += word[0].length; continue;
    }
    if (c === '√') { out.push({ t: 'fn', v: 'sqrt' }); i++; continue; }
    if (c === '²') { out.push({ t: 'op', v: '^' }, { t: 'num', v: 2 }); i++; continue; }
    if (c === '³') { out.push({ t: 'op', v: '^' }, { t: 'num', v: 3 }); i++; continue; }
    if ('+-*/^()'.includes(c)) { out.push({ t: c === '(' || c === ')' ? c : 'op', v: c }); i++; continue; }
    throw new Error(`I can’t read “${c}”.`);
  }
  // implicit multiplication: a value followed directly by a value, a function or "("
  const res = [];
  const isEnd = (k) => k && (k.t === 'num' || k.t === 'ans' || k.t === ')');
  const isStart = (k) => k && (k.t === 'num' || k.t === 'ans' || k.t === 'fn' || k.t === '(');
  for (const k of out) { if (isEnd(res[res.length - 1]) && isStart(k)) res.push({ t: 'op', v: '*' }); res.push(k); }
  return res;
}

export function evaluate(src, ans = 0) {
  if (!src.trim()) throw new Error('Type a calculation.');
  const tk = tokenize(src);
  let i = 0;
  const peek = () => tk[i], take = () => tk[i++];
  // expr := term (('+'|'-') term)*   term := unary (('*'|'/') unary)*   unary := '-' unary | power
  // power := atom ('^' unary)?        atom := num | ans | fn atom | '(' expr ')'
  const expr = () => { let v = term(); while (peek()?.t === 'op' && '+-'.includes(peek().v)) v = take().v === '+' ? v + term() : v - term(); return v; };
  const term = () => { let v = unary(); while (peek()?.t === 'op' && '*/'.includes(peek().v)) v = take().v === '*' ? v * unary() : v / unary(); return v; };
  const unary = () => { if (peek()?.t === 'op' && peek().v === '-') { take(); return -unary(); } if (peek()?.t === 'op' && peek().v === '+') { take(); return unary(); } return power(); };
  const power = () => { const b = atom(); if (peek()?.t === 'op' && peek().v === '^') { take(); return b ** unary(); } return b; };
  const atom = () => {
    const k = take();
    if (!k) throw new Error('That ends too soon.');
    if (k.t === 'num') return k.v;
    if (k.t === 'ans') return ans;
    if (k.t === 'fn') return FN[k.v](peek()?.t === '(' ? atom() : power());
    if (k.t === '(') { const v = expr(); if (take()?.t !== ')') throw new Error('A bracket isn’t closed.'); return v; }
    throw new Error('Something’s missing around there.');
  };
  const v = expr();
  if (i < tk.length) throw new Error(tk[i].t === ')' ? 'There’s an extra closing bracket.' : 'Something’s missing around there.');
  if (!Number.isFinite(v)) throw new Error(Number.isNaN(v) ? 'That has no answer (a square root of a negative?).' : 'That’s infinite (dividing by zero?).');
  return v;
}

// Results the way a person would write them: up to 10 significant digits, no float noise, with commas.
export function show(v) {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e12 || a < 1e-6) return v.toExponential(6).replace(/\.?0+e/, 'e');
  const r = Number(v.toPrecision(10));
  return r.toLocaleString('en-US', { maximumFractionDigits: 10 });
}
