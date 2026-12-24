// big.js: numbers past 1e308 (docs/RECURSION-BIG-NUMBERS.md). A Big is a mantissa m (1 <= |m| < 10, or 0) and an
// exponent e (a whole number held in a double), so it reaches 10^(1e308) at a double's precision (about 15
// figures). Immutable. Every operation takes a Big or a plain number; B() also reads the saved string form.
// valueOf gives the plain number (Infinity past range), so code that hasn't been converted keeps working below
// 1e308; with Big.strict on (the tests), using a Big as a number throws instead, so nothing is missed.

const P10 = new Float64Array(632);   // 10^-323 … 10^308
for (let i = 0; i < 632; i++) P10[i] = Number(`1e${i - 323}`);
const pow10 = (k) => (k >= -323 && k <= 308 ? P10[k + 323] : k > 0 ? Infinity : 0);
const DIGITS = 17;   // past this many orders apart, the smaller is lost in the larger

export class Big {
  constructor(m, e) { this.m = m; this.e = e; }
  static strict = false;

  static fromNumber(x) {
    if (x === 0) return ZERO;
    if (!Number.isFinite(x)) return new Big(x !== x ? NaN : Math.sign(x), x !== x ? NaN : Infinity);
    let e = Math.floor(Math.log10(Math.abs(x)));
    let m = e < -300 ? (x * 1e300) / pow10(e + 300) : x / pow10(e);
    if (Math.abs(m) >= 10) { m /= 10; e += 1; } else if (Math.abs(m) < 1) { m *= 10; e -= 1; }
    return new Big(m, e);
  }
  // from a log10: 10^L, positive
  static fromLog(L) {
    if (L === -Infinity) return ZERO;
    if (!Number.isFinite(L)) return L !== L ? NAN : new Big(1, Infinity);
    const e = Math.floor(L);
    return norm(10 ** (L - e), e);
  }
  static parse(str) {
    const t = String(str).trim(), i = t.search(/e/i);
    if (i < 0) return Big.fromNumber(Number(t));
    const m = Number(t.slice(0, i)), e = Number(t.slice(i + 1));
    if (!Number.isFinite(m) || !Number.isFinite(e)) return NAN;
    return norm(m, Math.round(e));
  }

  isZero() { return this.m === 0; }
  isFinite() { return Number.isFinite(this.m) && Number.isFinite(this.e); }
  sign() { return Math.sign(this.m); }

  add(b) {
    b = B(b);
    if (this.m === 0) return b;
    if (b.m === 0) return this;
    if (!this.isFinite() || !b.isFinite()) return Big.fromNumber(this.toNumber() + b.toNumber());
    const d = this.e - b.e;
    if (d > DIGITS) return this;
    if (d < -DIGITS) return b;
    return d >= 0 ? norm(this.m + b.m * pow10(-d), this.e) : norm(b.m + this.m * pow10(d), b.e);
  }
  sub(b) { b = B(b); return this.add(new Big(-b.m, b.e)); }
  mul(b) {
    b = B(b);
    if (this.m === 0 || b.m === 0) return ZERO;
    return norm(this.m * b.m, this.e + b.e);
  }
  div(b) {
    b = B(b);
    if (b.m === 0) return this.m === 0 ? NAN : new Big(Math.sign(this.m), Infinity);
    if (this.m === 0) return ZERO;
    return norm(this.m / b.m, this.e - b.e);
  }
  // positive bases only (the economy never raises a negative)
  pow(p) {
    if (this.m === 0) return p === 0 ? ONE : p > 0 ? ZERO : new Big(1, Infinity);
    if (p === 0) return ONE;
    if (p === 1) return this;
    if (this.m < 0) return Big.fromNumber(this.toNumber() ** p);
    return Big.fromLog(this.log10() * p);
  }
  sqrt() { return this.pow(0.5); }
  cbrt() { return this.pow(1 / 3); }
  log10() { return this.m === 0 ? -Infinity : this.m < 0 ? NaN : this.e + Math.log10(this.m); }
  neg() { return this.m === 0 ? this : new Big(-this.m, this.e); }
  abs() { return this.m < 0 ? new Big(-this.m, this.e) : this; }
  floor() { return this.e >= DIGITS ? this : Big.fromNumber(Math.floor(this.toNumber())); }

  cmp(b) {
    b = B(b);
    const sa = Math.sign(this.m), sb = Math.sign(b.m);
    if (sa !== sb) return sa < sb ? -1 : 1;
    if (sa === 0) return 0;
    const r = this.e !== b.e ? (this.e < b.e ? -1 : 1) : this.m === b.m ? 0 : this.m < b.m ? -1 : 1;
    return sa > 0 ? r : -r;
  }
  eq(b) { return this.cmp(b) === 0; }
  lt(b) { return this.cmp(b) < 0; }
  lte(b) { return this.cmp(b) <= 0; }
  gt(b) { return this.cmp(b) > 0; }
  gte(b) { return this.cmp(b) >= 0; }
  max(b) { b = B(b); return this.cmp(b) >= 0 ? this : b; }
  min(b) { b = B(b); return this.cmp(b) <= 0 ? this : b; }

  toNumber() {
    if (this.m === 0) return 0;
    if (this.e > 308) return this.m > 0 ? Infinity : -Infinity;
    if (this.e < -323) return 0;
    if (this.e === 308) return this.m * 1e308;
    return this.e < -300 ? (this.m * pow10(this.e + 300)) / 1e300 : this.m * pow10(this.e);
  }
  // fits in a plain number without losing its size
  fits() { return this.m === 0 || (this.e < 300 && this.e > -300); }
  toString() { return this.fits() ? String(this.toNumber()) : `${this.m}e${this.e}`; }
  // saved: a plain number while it fits (saves look as they always have), past that the string
  toJSON() { return this.fits() ? this.toNumber() : `${this.m}e${this.e}`; }
  valueOf() {
    if (Big.strict) throw new TypeError(`a Big (${this}) was used as a plain number`);
    return this.toNumber();
  }
}

function norm(m, e) {
  if (m === 0) return ZERO;
  if (!Number.isFinite(m)) return new Big(m, e);
  const k = Math.floor(Math.log10(Math.abs(m)));
  if (k !== 0) { m /= pow10(k); e += k; }
  if (Math.abs(m) >= 10) { m /= 10; e += 1; } else if (Math.abs(m) < 1) { m *= 10; e -= 1; }
  return new Big(m, e);
}

export const ZERO = new Big(0, 0), ONE = new Big(1, 0), NAN = new Big(NaN, NaN);
// anything to a Big: a Big as it is, a number, or the saved string
export function B(x) {
  if (x instanceof Big) return x;
  if (typeof x === 'number') return Big.fromNumber(x);
  if (typeof x === 'string') return Big.parse(x);
  return NAN;
}
// the same operations as plain functions, for when either side may still be a number
export const add = (a, b) => B(a).add(b);
export const sub = (a, b) => B(a).sub(b);
export const mul = (a, b) => B(a).mul(b);
export const div = (a, b) => B(a).div(b);
export const cmp = (a, b) => B(a).cmp(b);
export const gte = (a, b) => B(a).gte(b);
export const lt = (a, b) => B(a).lt(b);
export const log10 = (a) => (a instanceof Big ? a.log10() : Math.log10(a));
export const isBig = (x) => x instanceof Big;
// a saved value: a finite number, or a string that reads as a finite Big
export const bigOk = (x) => (typeof x === 'number' ? Number.isFinite(x) : typeof x === 'string' ? Big.parse(x).isFinite() : x instanceof Big && x.isFinite());
