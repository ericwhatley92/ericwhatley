// kit.js: short constructors for lesson boards, and test helpers lessons share.
export { probes, nearly, small } from '../engine/lab.js';
import { probes, nearly } from '../engine/lab.js';

export const W60 = 2 * Math.PI * 60;
export const bat = (id, x, y, v = 12, rs = 0.02, label) => ({ id, kind: 'battery', x, y, rot: 90, v, rs, label: label ?? `${v} V` });
export const ac = (id, x, y, vrms = 120, rs = 0.05, label) => ({ id, kind: 'acsource', x, y, rot: 90, vrms, rs, label: label ?? `${vrms} V 60 Hz` });
export const res = (id, x, y, r, rot = 0, label) => ({ id, kind: 'resistor', x, y, rot, r, label });
export const lamp = (id, x, y, w, vr = 120, rot = 90, label) => ({ id, kind: 'lamp', x, y, rot, w, vr, label: label ?? `${w} W` });
export const sw = (id, x, y, closed = false, rot = 0, label) => ({ id, kind: 'switch', x, y, rot, closed, label });
export const jn = (id, x, y, label) => ({ id, kind: 'junction', x, y, label });
export const W = (a, b, extra = {}) => ({ a, b, ...extra });

// "Measured V (or A, Ω) between a and b, matching cond(event)".
export const measured = (L, mode, a, b, cond = () => true) => L.find((e) => (Array.isArray(mode) ? mode.includes(e.mode) : e.mode === mode) && probes(e, a, b) && cond(e));
export const measuredNear = (L, mode, a, b, want, rel = 0.03, cond = () => true) => measured(L, mode, a, b, (e) => nearly(e.value, want, rel) && cond(e));
// Any reading in this mode near a value, wherever the probes are (for current measured in a gap you choose).
export const anyNear = (L, mode, want, rel = 0.03, cond = () => true) => L.find((e) => e.mode === mode && nearly(e.value, want, rel) && cond(e));
