// meter.js: the multimeter, drawn like a real one. A yellow holster, a segment-style display with its little
// status flags, a rotary dial you click to turn, and three input jacks with the leads plugged in. The red lead
// moves to the 10 A jack in amps mode, as it must on a real meter. In clamp mode the meter grows jaws.
// Pure drawing: main.js handles clicks on [data-mode] (dial positions) exactly as before.
import { METER } from '../engine/board.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const CX = 120, CY = 290; // dial center
// Dial positions, clockwise from OFF. Angles in degrees from straight up.
const DIAL = [
  ['OFF', -120, 'OFF'],
  ['LOZ', -86, 'LoZ'],
  ['VAC', -52, 'V~'],
  ['VDC', -17, 'V⎓'],
  ['OHM', 17, 'Ω •)))'],
  ['A', 52, 'A'],
  ['CLAMP', 86, 'Clamp'],
  ['NCV', 120, 'NCV'],
];
const pol = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };

// What the display shows: big digits, a unit, and flags. Built from the reading, not its text where possible.
function display(lab) {
  const m = lab.board.meter, r = lab.reading, mode = m.mode;
  const d = { digits: '', unit: '', flags: [], warn: false, dim: false };
  if (mode === 'VDC') d.flags.push('DC'); else if (mode === 'VAC' || mode === 'LOZ' || mode === 'CLAMP') d.flags.push('AC');
  else if (mode === 'A') d.flags.push(lab.board.omega ? 'AC' : 'DC');
  if (mode !== 'NCV') d.flags.push('AUTO');
  if (mode === 'LOZ') d.flags.push('LoZ');
  if (mode === 'NCV') {
    d.flags.push('NCV');
    if (!m.red) { d.digits = '----'; d.dim = true; return d; }
    d.digits = r.value ? 'HI' : 'Lo'; d.warn = !!r.value; return d;
  }
  if (mode === 'A' && !m.fuseOk) { d.digits = 'FUSE'; d.warn = true; return d; }
  if (r.live) { d.digits = 'LIVE'; d.warn = true; d.flags.push('⚡'); return d; }
  if (r.ol) { d.digits = 'OL'; d.unit = 'MΩ'; return d; }
  if (r.value === null || r.text === '—') { d.digits = '----'; d.dim = true; d.unit = METER[mode].unit; return d; }
  const t = r.text.replace(/🔊/g, '').trim(), mm = /^(-?[\d.]+)\s*(\S*)$/.exec(t);
  if (mm) { d.digits = mm[1]; d.unit = mm[2]; } else d.digits = t;
  if (r.beep) d.flags.push('•)))');
  if ((mode === 'VDC' || mode === 'VAC' || mode === 'LOZ') && Math.abs(r.value) >= 30) d.flags.push('⚡');
  return d;
}

export function drawMeter(lab, allowed) {
  const m = lab.board.meter, mode = m.mode, d = display(lab);
  const clamp = mode === 'CLAMP', usesLeads = !clamp && mode !== 'NCV';
  const ang = DIAL.find(([k]) => k === mode)?.[1] ?? -120;
  const o = [];
  // clamp jaws above the body
  if (clamp) o.push(`<g class="jaws"><path d="M78 74 C 60 10, 180 10, 162 74" fill="none" stroke="#e8a317" stroke-width="18" stroke-linecap="round"/><path d="M78 74 C 60 10, 180 10, 162 74" fill="none" stroke="#2d3138" stroke-width="8" stroke-linecap="round"/>${m.clamp ? '<circle cx="120" cy="40" r="7" fill="#c8863f" stroke="#111"/>' : ''}<text x="120" y="20" class="mt-s" fill="#e8a317" text-anchor="middle">jaws</text></g>`);
  // holster and body
  o.push(`<rect x="2" y="62" width="236" height="436" rx="28" fill="#e8a317"/><rect x="2" y="62" width="236" height="436" rx="28" fill="url(#mtGrip)" opacity="0.25"/>`);
  o.push(`<rect x="16" y="76" width="208" height="408" rx="16" fill="#2d3138" stroke="#1b1e22" stroke-width="2"/>`);
  // NCV sensor light at the top
  const ncvOn = mode === 'NCV' && lab.reading.value;
  o.push(`<circle cx="120" cy="69" r="4.5" fill="${ncvOn ? '#ff3b3b' : '#5a2020'}" ${ncvOn ? 'filter="url(#mtGlow)"' : ''}/>`);
  o.push(`<text x="30" y="94" class="mt-s" fill="#e9edf2">FAILOVER 117</text><text x="210" y="94" class="mt-s" fill="#9aa4b2" text-anchor="end">TRUE RMS</text>`);
  // display
  const lcdFg = d.dim ? '#7d8a6c' : d.warn ? '#7a1010' : '#18200f';
  o.push(`<rect x="28" y="102" width="184" height="84" rx="8" fill="#15181c"/><rect x="34" y="108" width="172" height="72" rx="4" fill="url(#mtLcd)"/>`);
  o.push(`<text x="40" y="122" class="mt-flag" fill="#18200f">${d.flags.map(esc).join('  ')}</text>`);
  o.push(`<text x="166" y="166" class="mt-dig" fill="${lcdFg}" text-anchor="end">${esc(d.digits)}</text>`);
  o.push(`<text x="170" y="166" class="mt-unit" fill="${lcdFg}">${esc(d.unit)}</text>`);
  o.push(`<rect x="182" y="113" width="17" height="8" rx="1.5" fill="none" stroke="#18200f" stroke-width="1"/><rect x="184" y="115" width="10" height="4" fill="#18200f"/><rect x="199" y="115.5" width="2" height="3" fill="#18200f"/>`);
  // decorative buttons
  o.push(['RANGE', 'HOLD', 'MIN MAX'].map((t, i) => `<g aria-hidden="true"><rect x="${36 + i * 58}" y="194" width="52" height="18" rx="9" fill="#454b54" stroke="#1b1e22"/><text x="${62 + i * 58}" y="206.5" class="mt-s" fill="#cfd5dc" text-anchor="middle">${t}</text></g>`).join(''));
  // dial: positions
  for (const [k, a, lbl] of DIAL) {
    const side = Math.abs(a) > 45, anchor = a > 45 ? 'start' : a < -45 ? 'end' : 'middle';
    const [lx, ly] = pol(a, side ? 66 : 70), [tx, ty] = pol(a, 50), [ux, uy] = pol(a, 58);
    const [hx, hy] = side ? [lx + (a > 0 ? 18 : -18), ly] : [lx, ly];
    const ok = k !== 'OFF' && allowed.includes(k), on = k === mode;
    o.push(`<line x1="${tx.toFixed(1)}" y1="${ty.toFixed(1)}" x2="${ux.toFixed(1)}" y2="${uy.toFixed(1)}" stroke="${on ? '#e8a317' : '#8b939e'}" stroke-width="${on ? 3 : 1.5}"/>`);
    const fill = on ? '#ffd27a' : ok ? '#e9edf2' : '#5d646e';
    if (ok) o.push(`<g class="mt-pos" data-mode="${k}" role="button" tabindex="0" aria-pressed="${on}" aria-label="Turn the dial to ${esc(METER[k].name)}"><title>${esc(METER[k].name)}</title><circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="17" class="mt-hit"/><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" class="mt-lbl" fill="${fill}" text-anchor="${anchor}">${esc(lbl)}</text></g>`);
    else o.push(`<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" class="mt-lbl" fill="${fill}" text-anchor="${anchor}"><title>${k === 'OFF' ? 'Off' : `${esc(METER[k].name)}: not used in this step`}</title>${esc(lbl)}</text>`);
  }
  // dial: knob
  o.push(`<circle cx="${CX}" cy="${CY}" r="46" fill="#1d2025" stroke="#111" stroke-width="2"/>`);
  o.push(`<g class="mt-knob" data-ang="${ang}" style="transform: rotate(${ang}deg); transform-origin: ${CX}px ${CY}px;"><circle cx="${CX}" cy="${CY}" r="38" fill="url(#mtKnob)" stroke="#0e1013" stroke-width="1.5"/><rect x="${CX - 8}" y="${CY - 38}" width="16" height="76" rx="7" fill="#3a3f47" stroke="#0e1013"/><polygon points="${CX},${CY - 44} ${CX - 5},${CY - 32} ${CX + 5},${CY - 32}" fill="#e8a317"/></g>`);
  // jacks
  const redJack = mode === 'A' ? 'A' : 'V';
  const jack = (x, ring, label, sub) => `<text x="${x}" y="${sub ? 386 : 393}" class="mt-s" fill="#e9edf2" text-anchor="middle">${label}</text>${sub ? `<text x="${x}" y="395" class="mt-xs" fill="#9aa4b2" text-anchor="middle">${sub}</text>` : ''}<circle cx="${x}" cy="420" r="13" fill="#1b1e22" stroke="${ring}" stroke-width="3"/><circle cx="${x}" cy="420" r="5.5" fill="#050607"/>`;
  o.push(jack(62, '#d63031', 'A', '10A MAX FUSED'), jack(120, '#9aa4b2', 'COM', ''), jack(178, '#d63031', 'VΩ', ''));
  o.push(`<text x="120" y="372" class="mt-xs" fill="#e8a317" text-anchor="middle">CAT III 600V  ·  CAT IV 300V</text>`);
  // leads, plugged in and running off the bottom
  if (usesLeads) {
    const path = (x) => `M${x} 420 C ${x} 466, ${x + (x < 120 ? -30 : 30)} 476, ${x + (x < 120 ? -40 : 40)} 520`;
    const plug = (x, col, edge) => `<path d="${path(x)}" fill="none" stroke="${edge}" stroke-width="9" stroke-linecap="round"/><path d="${path(x)}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"/><rect x="${x - 8}" y="408" width="16" height="22" rx="4" fill="${col}" stroke="${edge}"/>`;
    o.push(plug(120, '#202226', '#6b7280'), plug(redJack === 'A' ? 62 : 178, '#d63031', '#7a1515'));
  }
  return `<svg class="dmm" viewBox="0 0 240 520" role="img" aria-label="Multimeter set to ${esc(METER[mode].name)}, showing ${esc(d.digits + ' ' + d.unit)}">
<defs><linearGradient id="mtLcd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d4b2"/><stop offset="1" stop-color="#aebb96"/></linearGradient>
<radialGradient id="mtKnob" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stop-color="#5b616b"/><stop offset="1" stop-color="#23272d"/></radialGradient>
<pattern id="mtGrip" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="#000"/></pattern>
<filter id="mtGlow" x="-2" y="-2" width="5" height="5"><feGaussianBlur stdDeviation="3"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
${o.join('\n')}</svg>`;
}
