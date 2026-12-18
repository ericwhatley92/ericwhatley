// num.js: how numbers are shown. FLOP use metric prefixes; everything else uses short-scale names.
// Past the named range, scientific notation. Pure functions, no DOM.
const METRIC = ['', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y', 'R', 'Q'];
const SHORT = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
let sci = false;
export const setScientific = (v) => { sci = !!v; };

function small(n, d) {
  if (n === 0) return '0';
  if (n < 10 && d > 0 && n % 1) return n.toFixed(n < 1 ? Math.max(d, 2) : d).replace(/\.?0+$/, '');
  return Math.floor(n).toLocaleString('en-US');
}
function scaled(n, names, d) {
  const neg = n < 0; n = Math.abs(n);
  if (!Number.isFinite(n)) return '∞';
  if (n < 1e6) return (neg ? '−' : '') + small(n, d);
  const e = Math.floor(Math.log10(n) / 3);
  if (sci || e >= names.length) return (neg ? '−' : '') + n.toExponential(2).replace('e+', 'e');
  return `${neg ? '−' : ''}${(n / 10 ** (3 * e)).toFixed(2)} ${names[e]}`;
}
export const num = (n, d = 1) => scaled(n, SHORT, d);
export const flop = (n, d = 0) => {
  const s = scaled(n, METRIC, d);
  return /[a-zA-Z]$/.test(s) ? `${s}FLOP` : `${s} FLOP`;
};
// power: the game counts megawatts; shown in watts with a metric prefix and three figures (2.5 MW, 361 GW, 1.2 ZW).
// Given a second value (the capacity), both use its prefix: "361 / 590 GW" fits where "360,862 / 589,520 MW" didn't.
const fig = (v) => (v >= 100 || v === 0 ? Math.round(v).toString() : v >= 10 ? v.toFixed(1).replace(/\.0$/, '') : v.toFixed(2).replace(/\.?0+$/, ''));
const wExp = (w) => Math.max(0, Math.floor(Math.log10(Math.max(w, 1)) / 3));
export function watts(mw, ofMw) {
  const w = Math.abs(mw) * 1e6, top = ofMw === undefined ? w : Math.max(w, Math.abs(ofMw) * 1e6);
  if (!Number.isFinite(top)) return '∞ W';
  const e = wExp(top);
  if (sci || e >= METRIC.length) {
    const ex = (x) => x.toExponential(2).replace('e+', 'e');
    return ofMw === undefined ? `${ex(w)} W` : `${ex(w)} / ${ex(Math.abs(ofMw) * 1e6)} W`;
  }
  const f = (x) => fig(x / 10 ** (3 * e)), unit = `${METRIC[e]}W`;
  return ofMw === undefined ? `${f(w)} ${unit}` : `${f(w)} / ${f(Math.abs(ofMw) * 1e6)} ${unit}`;
}
export const money =(n) => (n < 0 ? '−$' : '$') + scaled(Math.abs(n), SHORT, 0);
export const pct = (x, d = 0) => `${(x * 100).toFixed(d)}%`;
export function dur(sec) {
  if (!Number.isFinite(sec)) return sec < 0 ? '0s' : 'forever';
  sec = Math.max(0, Math.floor(sec));
  if (sec >= 3650 * 86400) return `${num(sec / (365.25 * 86400), 0)} years`;   // not "7.7e+34d 19h"
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}
