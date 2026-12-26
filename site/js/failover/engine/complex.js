// complex.js: the small amount of complex arithmetic the solver needs. AC quantities are RMS phasors:
// a sine of RMS value |z| and phase arg(z). DC is the same arithmetic with every imaginary part zero.
export const C = (re = 0, im = 0) => ({ re, im });
export const cx = (v) => (typeof v === 'number' ? C(v, 0) : v);
export const add = (a, b) => C(a.re + b.re, a.im + b.im);
export const sub = (a, b) => C(a.re - b.re, a.im - b.im);
export const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const div = (a, b) => {
  const d = b.re * b.re + b.im * b.im;
  return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
export const scale = (a, k) => C(a.re * k, a.im * k);
export const neg = (a) => C(-a.re, -a.im);
export const conj = (a) => C(a.re, -a.im);
export const abs = (a) => Math.hypot(a.re, a.im);
export const argDeg = (a) => (Math.atan2(a.im, a.re) * 180) / Math.PI;
export const polar = (mag, deg) => C(mag * Math.cos((deg * Math.PI) / 180), mag * Math.sin((deg * Math.PI) / 180));
export const inv = (a) => div(C(1, 0), a);
export const ZERO = C(0, 0);
