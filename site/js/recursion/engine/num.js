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
export const money = (n) => (n < 0 ? '−$' : '$') + scaled(Math.abs(n), SHORT, 0);
export const pct = (x, d = 0) => `${(x * 100).toFixed(d)}%`;
export function dur(sec) {
  sec = Math.max(0, Math.floor(sec));
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}
