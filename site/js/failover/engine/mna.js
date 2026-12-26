// mna.js: Modified Nodal Analysis, the method SPICE uses, on complex phasors at one frequency.
//
// The unknowns are every node's voltage (relative to node '0', the earth) plus the current through each
// ideal voltage source and ideal transformer. Each element "stamps" its admittance into a matrix A and its
// source terms into a vector b; solving A·x = b gives every voltage, and every current follows from Ohm's law.
//
// Elements (node names are strings; '0' is the reference):
//   { type:'R', a, b, r }            resistance in ohms
//   { type:'Z', a, b, z }            any complex impedance
//   { type:'L', a, b, l }            inductance in henries: Z = jωL (at ω = 0 it is a near-short, 1 µΩ)
//   { type:'C', a, b, c }            capacitance in farads: Z = 1/(jωC) (at ω = 0 it is open)
//   { type:'V', a, b, v, z? }        source of v volts, a = + terminal. With z it is an ideal source in series
//                                    with z, stamped as its Norton equivalent; without z it is ideal.
//   { type:'I', a, b, i }            current source: i flows from a, through the source, to b
//   { type:'X', a, b, c, d, n }      ideal transformer, primary a(+) b, secondary c(+) d, turns ratio n = N1/N2:
//                                    v_ab = n·v_cd and i_secondary = n·i_primary
// Every element may carry an `id` so its current and power can be read back.
import { C, cx, add, sub, mul, div, scale, conj, abs, inv } from './complex.js';

export const GND = '0';
const GMIN = 1e-12; // a tiny conductance from every node to earth so a floating node can't make A singular
const TIE = 1; // conductance that pins an island with no path to earth (no current can flow through it)

export function solve(elements, { omega = 0 } = {}) {
  const index = new Map();
  const node = (n) => {
    if (n === GND) return -1;
    if (!index.has(n)) index.set(n, index.size);
    return index.get(n);
  };
  const active = [];
  for (const e of elements) {
    if (e.type === 'C' && omega === 0) { node(e.a); node(e.b); continue; } // open at DC; keep its nodes
    active.push(e);
    for (const k of ['a', 'b', 'c', 'd']) if (e[k] !== undefined) node(e[k]);
  }
  const nn = index.size;

  // Islands: groups of nodes joined by elements. A group with no path to earth floats; pin one of its nodes.
  const parent = new Int32Array(nn + 1).map((_, i) => i); // slot nn stands for earth
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const slot = (n) => (n === GND ? nn : index.get(n));
  const unite = (x, y) => { const a = find(slot(x)), b = find(slot(y)); if (a !== b) parent[a] = b; };
  for (const e of active) { unite(e.a, e.b); if (e.type === 'X') { unite(e.c, e.d); } }
  const ties = [];
  const seen = new Set([find(nn)]);
  for (const [name, i] of index) { const r = find(i); if (!seen.has(r)) { seen.add(r); ties.push(name); } }

  let nb = 0;
  for (const e of active) if ((e.type === 'V' && !e.z) || e.type === 'X') e._k = nn + nb++;
  const N = nn + nb;
  const Are = Array.from({ length: N }, () => new Float64Array(N)), Aim = Array.from({ length: N }, () => new Float64Array(N));
  const bre = new Float64Array(N), bim = new Float64Array(N);
  const put = (r, c, z) => { if (r < 0 || c < 0) return; Are[r][c] += z.re; Aim[r][c] += z.im; };
  const rhs = (r, z) => { if (r < 0) return; bre[r] += z.re; bim[r] += z.im; };
  const admit = (a, b, y) => { put(a, a, y); put(b, b, y); put(a, b, scale(y, -1)); put(b, a, scale(y, -1)); };

  const yOf = (e) => {
    if (e.type === 'R') return C(1 / e.r, 0);
    if (e.type === 'Z') return inv(e.z);
    if (e.type === 'L') return omega === 0 ? C(1e6, 0) : C(0, -1 / (omega * e.l));
    if (e.type === 'C') return C(0, omega * e.c);
    return null;
  };
  for (const e of active) {
    const a = node(e.a), b = node(e.b);
    if (e.type === 'V') {
      if (e.z) {
        const y = inv(cx(e.z)), i = mul(cx(e.v), y);
        admit(a, b, y); rhs(a, i); rhs(b, scale(i, -1));
      } else {
        const k = e._k;
        put(a, k, C(1)); put(b, k, C(-1)); put(k, a, C(1)); put(k, b, C(-1)); rhs(k, cx(e.v));
      }
    } else if (e.type === 'I') {
      const i = cx(e.i); rhs(a, scale(i, -1)); rhs(b, i);
    } else if (e.type === 'X') {
      const c = node(e.c), d = node(e.d), k = e._k, n = e.n;
      put(a, k, C(1)); put(b, k, C(-1)); put(c, k, C(-n)); put(d, k, C(n));
      put(k, a, C(1)); put(k, b, C(-1)); put(k, c, C(-n)); put(k, d, C(n));
    } else {
      admit(a, b, yOf(e));
    }
  }
  for (let i = 0; i < nn; i++) put(i, i, C(GMIN));
  for (const t of ties) put(index.get(t), index.get(t), C(TIE));

  const x = gauss(Are, Aim, bre, bim);
  const ok = x !== null;
  const volt = (n) => (n === GND || !ok || !index.has(n) ? C(0) : x[index.get(n)]);

  const byId = new Map();
  for (const e of active) if (e.id !== undefined) byId.set(e.id, e);
  for (const e of elements) if (e.id !== undefined && !byId.has(e.id)) byId.set(e.id, e); // open capacitors at DC

  // Current through an element from terminal a to terminal b (for 'X', the primary current into a).
  const currentOf = (e) => {
    if (!ok) return C(0);
    const vab = sub(volt(e.a), volt(e.b));
    if (e.type === 'C' && omega === 0) return C(0);
    if (e.type === 'V') return e.z ? scale(mul(sub(cx(e.v), vab), inv(cx(e.z))), -1) : x[e._k];
    if (e.type === 'I') return cx(e.i);
    if (e.type === 'X') return x[e._k];
    return mul(vab, yOf(e));
  };
  // Complex power absorbed (S = V · I*). Negative real part means the element delivers power.
  const powerOf = (e) => {
    if (e.type === 'X') {
      const ip = x[e._k], vp = sub(volt(e.a), volt(e.b)), vs = sub(volt(e.c), volt(e.d));
      return add(mul(vp, conj(ip)), mul(vs, conj(scale(ip, -e.n))));
    }
    return mul(sub(volt(e.a), volt(e.b)), conj(currentOf(e)));
  };
  return {
    ok, omega, nodes: [...index.keys()],
    v: volt,
    vab: (a, b) => sub(volt(a), volt(b)),
    current: (id) => (byId.has(id) ? currentOf(byId.get(id)) : C(0)),
    power: (id) => (byId.has(id) ? powerOf(byId.get(id)) : C(0)),
    has: (id) => byId.has(id),
    elements: active,
    currentOf, powerOf,
  };
}

// Gaussian elimination with partial pivoting on a complex system kept as separate real and imaginary rows.
function gauss(Are, Aim, bre, bim) {
  const n = bre.length;
  for (let col = 0; col < n; col++) {
    let p = col, best = 0;
    for (let r = col; r < n; r++) { const m = Are[r][col] ** 2 + Aim[r][col] ** 2; if (m > best) { best = m; p = r; } }
    if (best < 1e-300) return null;
    if (p !== col) {
      [Are[p], Are[col]] = [Are[col], Are[p]]; [Aim[p], Aim[col]] = [Aim[col], Aim[p]];
      [bre[p], bre[col]] = [bre[col], bre[p]]; [bim[p], bim[col]] = [bim[col], bim[p]];
    }
    const pr = Are[col][col], pi = Aim[col][col], d = pr * pr + pi * pi;
    for (let r = col + 1; r < n; r++) {
      const ar = Are[r][col], ai = Aim[r][col];
      if (ar === 0 && ai === 0) continue;
      const fr = (ar * pr + ai * pi) / d, fi = (ai * pr - ar * pi) / d; // f = A[r][col] / pivot
      const Rr = Are[r], Ri = Aim[r], Cr = Are[col], Ci = Aim[col];
      for (let c = col; c < n; c++) {
        const cr = Cr[c], ci = Ci[c];
        if (cr === 0 && ci === 0) continue;
        Rr[c] -= fr * cr - fi * ci; Ri[c] -= fr * ci + fi * cr;
      }
      bre[r] -= fr * bre[col] - fi * bim[col]; bim[r] -= fr * bim[col] + fi * bre[col];
    }
  }
  const x = new Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let sr = bre[r], si = bim[r];
    for (let c = r + 1; c < n; c++) { const ar = Are[r][c], ai = Aim[r][c]; sr -= ar * x[c].re - ai * x[c].im; si -= ar * x[c].im + ai * x[c].re; }
    const pr = Are[r][r], pi = Aim[r][r], d = pr * pr + pi * pi;
    x[r] = C((sr * pr + si * pi) / d, (si * pr - sr * pi) / d);
  }
  return x;
}

export { abs, div };
