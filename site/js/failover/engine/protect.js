// protect.js: how protective devices respond to current over time.
//
// A thermal-magnetic breaker has two elements. The thermal element is a bimetal that heats with I²: a small
// overload takes minutes, a big one seconds. The magnetic element is a coil that trips instantly (within about
// a cycle) above a pickup current. This is a REPRESENTATIVE curve, not any manufacturer's: real curves are
// bands, and instantaneous pickup for residential breakers is commonly somewhere around 5 to 10 times the rating.
//   • at or below 100% of rating: carries the load indefinitely
//   • thermal: t = 180 s / (m² − 1) with m = I / rating, so 135% ≈ 3.7 min, 200% = 60 s, 500% = 7.5 s
//     (UL 489 requires a trip within 1 hour at 135% and within 2 minutes at 200% for breakers up to 30 A)
//   • magnetic: at 10 × rating or more, about one cycle (1/60 s)
export const MAGNETIC_MULTIPLE = 10;
export const ONE_CYCLE = 1 / 60;
export const HORIZON = 3 * 3600; // beyond 3 hours we report "carries it (running warm)" instead of a trip

export function breakerTrip(amps, rating, thermalOnly = false) {
  const m = amps / rating;
  if (m >= MAGNETIC_MULTIPLE && !thermalOnly) return { t: ONE_CYCLE, why: 'magnetic' };
  if (m <= 1) return null;
  const t = 180 / (m * m - 1);
  return t > HORIZON ? null : { t, why: 'thermal' };
}

// A meter's current fuse. Real meters use fast-acting high-rupturing-capacity fuses (e.g. 11 A, 1000 V,
// 20 kA interrupting). Model: blows at once above its rating.
export const METER_FUSE_AMPS = 10;

export function describeTime(t) {
  if (t < 0.1) return `${(t * 1000).toFixed(0)} ms (${Math.max(1, Math.round(t * 60))} cycle${Math.round(t * 60) > 1 ? 's' : ''})`;
  if (t < 90) return `${t.toFixed(1)} s`;
  if (t < 5400) return `${(t / 60).toFixed(1)} min`;
  return `${(t / 3600).toFixed(1)} h`;
}

// A Class A GFCI (UL 943): must trip at 6 mA of imbalance and must not trip below 4 mA, faster at higher
// currents. Model: trips at 5 mA or more, in a representative 25 ms (real devices trip in roughly 20–40 ms at
// lethal current levels; the standard's limit is an inverse-time curve).
export const GFCI_TRIP_AMPS = 0.005;
export const GFCI_TRIP_TIME = 0.025;
