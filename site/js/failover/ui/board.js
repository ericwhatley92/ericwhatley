// board.js: draws a lab's board as SVG and turns clicks into lab actions. Re-renders from scratch on every
// change; boards are small. Everything drawn is either a number or text authored in content/.
import { termsOf, KINDS, lampHotR, SPAN } from '../engine/parts.js';
import { abs } from '../engine/complex.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const COND = { blk: '#111', wht: '#eee', red: '#d63031', gnd: '#c8863f' };
const SCREW = { brass: '#d9a73a', silver: '#c9ced4', green: '#2fa35a', dark: '#3b3f46' };
const fmtR = (r) => (r >= 1e6 ? `${r / 1e6} MΩ` : r >= 1000 ? `${r / 1000} kΩ` : `${r} Ω`);

function axisOf(p, t) {
  if (['battery', 'acsource', 'resistor', 'lamp', 'heater', 'switch', 'breaker', 'inductor', 'capacitor', 'motor', 'zload', 'run', 'fuse'].includes(p.kind)) return p.rot === 90 ? 'v' : 'h';
  if (['junction', 'earth', 'rod', 'person'].includes(p.kind)) return 'v';
  if (p.kind === 'bus') return p.rot === 90 ? 'h' : 'v';
  return 'h';
}

export function linkPath(lab, l) {
  const T = new Map();
  for (const p of lab.board.parts) for (const t of termsOf(p)) T.set(`${p.id}.${t.t}`, { ...t, axis: axisOf(p, t.t) });
  const a = T.get(l.a), b = T.get(l.b);
  if (!a || !b) return '';
  let pts;
  if (l.via) pts = [[a.x, a.y], ...l.via, [b.x, b.y]];
  else if (lab.step.view === 'box') pts = [[a.x, a.y], [b.x, b.y]];
  else pts = a.axis === 'v' ? [[a.x, a.y], [a.x, b.y], [b.x, b.y]] : [[a.x, a.y], [b.x, a.y], [b.x, b.y]];
  if (lab.step.view === 'box') {
    // a gentle curve, like a conductor bent into place
    const [x1, y1] = pts[0], [x2, y2] = pts[pts.length - 1], mx = (x1 + x2) / 2;
    return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
  }
  return 'M' + pts.map((q) => q.join(',')).join(' L');
}

function linkColor(lab, l) {
  if (lab.step.view !== 'box') return null;
  const m = /\.(blk|wht|red|gnd)$/;
  const c = (l.a.match(m) || l.b.match(m))?.[1];
  return c ? COND[c] : null;
}

// ---- part drawings: horizontal, in local coordinates from (0,0) to (80,0) ----
function glow(lab, p) {
  if (!lab.sol) return 0;
  const watts = Math.abs(lab.sol.power(p.id).re);
  return Math.max(0, Math.min(1, watts / p.w));
}
const glowW = (lab, p) => glow(lab, { id: p.id, w: p.load });
const label = (x, y, text, anchor = 'middle', cls = 'pl') => (text ? `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(text)}</text>` : '');

function twoTerminal(p, inner, lab, lbl) {
  const rot = p.rot === 90 ? 90 : 0;
  const g = `<g transform="translate(${p.x},${p.y}) rotate(${rot})"><rect x="10" y="-20" width="60" height="40" class="phit"/>${inner}</g>`;
  const mx = rot ? p.x + 16 : p.x + SPAN / 2, my = rot ? p.y + SPAN / 2 + 4 : p.y - 16;
  return g + label(mx, my, lbl ?? p.label, rot ? 'start' : 'middle');
}
const leads = (a, b) => `<line x1="0" y1="0" x2="${a}" y2="0" class="lead"/><line x1="${b}" y1="0" x2="80" y2="0" class="lead"/>`;

const DRAW = {
  battery: (p) => twoTerminal(p, `${leads(36, 44)}<line x1="36" y1="-14" x2="36" y2="14" class="plate"/><line x1="44" y1="-7" x2="44" y2="7" class="plate thick"/><text x="26" y="-8" class="sign" transform="rotate(${p.rot === 90 ? -90 : 0} 26 -8)">+</text>`, null, p.label),
  acsource: (p) => twoTerminal(p, `${leads(26, 54)}<circle cx="40" cy="0" r="14" class="body"/><path d="M30,0 C34,-10 38,-10 40,0 S46,10 50,0" class="sine"/>`, null, p.label),
  resistor: (p) => twoTerminal(p, `${leads(18, 62)}<path d="M18,0 l4,-7 l8,14 l8,-14 l8,14 l8,-14 l6,7" class="zig"/>`, null, p.label ?? fmtR(p.r)),
  heater: (p) => twoTerminal(p, `${leads(18, 62)}<rect x="18" y="-8" width="44" height="16" rx="3" class="body"/><path d="M22,0 l4,-5 l4,10 l4,-10 l4,10 l4,-10 l4,10 l4,-10 l4,5" class="zig"/>`, null, p.label),
  lamp: (p, lab) => { const g = glow(lab, p); return twoTerminal(p, `${leads(26, 54)}<circle cx="40" cy="0" r="18" fill="rgba(255,206,84,${(0.08 + 0.9 * g).toFixed(2)})" stroke="var(--line2)"/><circle cx="40" cy="0" r="14" class="body" fill="none"/><path d="M30,-10 L50,10 M30,10 L50,-10" class="x"/>${g > 0.02 ? `<circle cx="40" cy="0" r="${(18 + 14 * g).toFixed(1)}" fill="rgba(255,206,84,${(0.25 * g).toFixed(2)})"/>` : ''}`, lab, p.label); },
  switch: (p) => twoTerminal(p, `<line x1="0" y1="0" x2="20" y2="0" class="lead"/><line x1="60" y1="0" x2="80" y2="0" class="lead"/><circle cx="20" cy="0" r="3" class="dot"/><circle cx="60" cy="0" r="3" class="dot"/><line x1="20" y1="0" x2="${p.closed ? 60 : 56}" y2="${p.closed ? 0 : -18}" class="lever"/>`, null, p.label ?? (p.closed ? 'closed' : 'open')),
  breaker: (p) => twoTerminal(p, `${leads(20, 60)}<rect x="20" y="-11" width="40" height="22" rx="4" class="body ${p.tripped ? 'tripped' : p.on ? 'on' : 'off'}"/><text x="40" y="4" text-anchor="middle" class="tiny" transform="rotate(${p.rot === 90 ? -90 : 0} 40 0)">${p.tripped ? 'TRIP' : p.on ? 'ON' : 'OFF'}</text>`, null, p.label),
  inductor: (p) => twoTerminal(p, `${leads(16, 64)}<path d="M16,0 a6,6 0 0 1 12,0 a6,6 0 0 1 12,0 a6,6 0 0 1 12,0 a6,6 0 0 1 12,0" class="coil"/>`, null, p.label),
  capacitor: (p) => twoTerminal(p, `${leads(36, 44)}<line x1="36" y1="-14" x2="36" y2="14" class="plate"/><line x1="44" y1="-14" x2="44" y2="14" class="plate"/>`, null, `${p.label ?? ''}${p.c > 0 ? (p.c < 1e-6 ? ` ${+(p.c * 1e9).toPrecision(3)} nF` : ` ${Math.round(p.c * 1e6)} µF`) : ' (none)'}`),
  motor: (p) => twoTerminal(p, `${leads(24, 56)}<circle cx="40" cy="0" r="16" class="body"/><text x="40" y="5" text-anchor="middle" class="sym" transform="rotate(${p.rot === 90 ? -90 : 0} 40 0)">M</text>`, null, p.label),
  zload: (p) => {
    const inner = p.which === 'R' ? `<path d="M18,0 l4,-7 l8,14 l8,-14 l8,14 l8,-14 l6,7" class="zig"/>` : p.which === 'L' ? `<path d="M16,0 a6,6 0 0 1 12,0 a6,6 0 0 1 12,0 a6,6 0 0 1 12,0 a6,6 0 0 1 12,0" class="coil"/>` : `<line x1="36" y1="-14" x2="36" y2="14" class="plate"/><line x1="44" y1="-14" x2="44" y2="14" class="plate"/>`;
    const [a, b] = p.which === 'R' ? [18, 62] : p.which === 'L' ? [16, 64] : [36, 44];
    return twoTerminal(p, leads(a, b) + inner, null, { R: 'resistor', L: 'inductor', C: 'capacitor' }[p.which]);
  },
  run: (p) => twoTerminal(p, p.intact === false ? `<line x1="0" y1="0" x2="34" y2="0" class="cu"/><line x1="46" y1="0" x2="80" y2="0" class="cu"/><text x="40" y="5" text-anchor="middle" class="open-x">✕</text>` : `<line x1="0" y1="0" x2="80" y2="0" class="cu"/>`, null, `${p.label ?? `${p.len} ft ${p.gauge} AWG`}${p.intact === false ? ' (open)' : ''}`),
  junction: (p) => `<circle cx="${p.x}" cy="${p.y}" r="4" class="dot"/>${label(p.x + 8, p.y - 8, p.label, 'start')}`,
  earth: (p) => `<line x1="${p.x}" y1="${p.y}" x2="${p.x}" y2="${p.y + 12}" class="lead"/><path d="M${p.x - 12},${p.y + 12} h24 M${p.x - 8},${p.y + 17} h16 M${p.x - 4},${p.y + 22} h8" class="lead"/>${label(p.x + 16, p.y + 18, p.label, 'start')}`,
  rod: (p) => `<line x1="${p.x}" y1="${p.y}" x2="${p.x}" y2="${p.y + 30}" class="rodline"/><path d="M${p.x - 12},${p.y + 30} h24 M${p.x - 8},${p.y + 35} h16 M${p.x - 4},${p.y + 40} h8" class="lead"/>${label(p.x + 16, p.y + 26, p.label, 'start')}`,
  person: (p, lab) => {
    const amps = p.touching ? abs(lab.sol.current(p.id)) : 0, hurt = amps > 0.005 ? 'hurt' : amps > 0.0005 ? 'feel' : '';
    const x = p.x, y = p.y, hx = p.touching ? x : x + 18;
    return `<g class="person ${hurt}"><rect x="${x + 8}" y="${y - 4}" width="56" height="100" class="phit"/><circle cx="${x + 34}" cy="${y + 14}" r="9" class="body"/><line x1="${x + 34}" y1="${y + 23}" x2="${x + 34}" y2="${y + 62}" class="lead"/><line x1="${x + 34}" y1="${y + 32}" x2="${hx}" y2="${y}" class="lead"/><line x1="${x + 34}" y1="${y + 32}" x2="${x + 52}" y2="${y + 48}" class="lead"/><line x1="${x + 34}" y1="${y + 62}" x2="${x + 24}" y2="${y + 92}" class="lead"/><line x1="${x + 34}" y1="${y + 62}" x2="${x + 44}" y2="${y + 92}" class="lead"/><line x1="${x + 10}" y1="${y + 94}" x2="${x + 58}" y2="${y + 94}" class="ground"/></g>${label(x + 34, y + 110, `${p.label ?? 'person'}${p.touching ? ' (touching)' : ''}`)}`;
  },
  xfmr: (p) => {
    const x = p.x, y = p.y;
    const coil = (cx, dir) => `<path d="M${cx},${y} ${[0, 1, 2, 3].map(() => `a10,10 0 0 ${dir} 0,20`).join(' ')}" class="coil"/>`;
    return `${coil(x + 24, 1)}${coil(x + 56, 0)}<line x1="${x}" y1="${y}" x2="${x + 24}" y2="${y}" class="lead"/><line x1="${x}" y1="${y + 80}" x2="${x + 24}" y2="${y + 80}" class="lead"/><line x1="${x + 56}" y1="${y}" x2="${x + 80}" y2="${y}" class="lead"/><line x1="${x + 56}" y1="${y + 80}" x2="${x + 80}" y2="${y + 80}" class="lead"/><line x1="${x + 38}" y1="${y - 2}" x2="${x + 38}" y2="${y + 82}" class="core"/><line x1="${x + 42}" y1="${y - 2}" x2="${x + 42}" y2="${y + 82}" class="core"/>${label(x + 40, y - 12, `${p.label ?? ''} ${p.n >= 1 ? `${p.n} : 1` : `1 : ${1 / p.n}`}`)}${label(x - 6, y + 44, 'primary', 'end', 'tiny')}${label(x + 86, y + 44, 'secondary', 'start', 'tiny')}`;
  },
  utility: (p) => {
    const x = p.x, y = p.y;
    return `<path d="M${x + 56},${y} ${[0, 1, 2, 3].map(() => 'a10,10 0 0 0 0,20').join(' ')}" class="coil"/><line x1="${x + 56}" y1="${y}" x2="${x + 80}" y2="${y}" class="lead"/><line x1="${x + 56}" y1="${y + 40}" x2="${x + 80}" y2="${y + 40}" class="lead"/><line x1="${x + 56}" y1="${y + 80}" x2="${x + 80}" y2="${y + 80}" class="lead"/><line x1="${x + 40}" y1="${y - 2}" x2="${x + 40}" y2="${y + 82}" class="core"/><line x1="${x + 36}" y1="${y - 2}" x2="${x + 36}" y2="${y + 82}" class="core"/><path d="M${x + 22},${y} ${[0, 1, 2, 3].map(() => 'a10,10 0 0 1 0,20').join(' ')}" class="coil faint"/>${label(x + 86, y - 4, 'X1 · L1', 'start', 'tiny')}${label(x + 86, y + 36, 'X0 · N', 'start', 'tiny')}${label(x + 86, y + 76, 'X2 · L2', 'start', 'tiny')}${label(x + 40, y - 12, p.label)}${p.poleGround !== false ? `<line x1="${x + 80}" y1="${y + 40}" x2="${x + 80}" y2="${y + 40}"/>` : ''}`;
  },
  spdt: (p) => {
    const [c, t1, t2] = termsOf(p);
    const to = p.pos === 2 ? t2 : t1, dx = Math.sign(to.x - c.x) * 50;
    return `<rect x="${Math.min(c.x, t1.x) + 8}" y="${t1.y - 8}" width="64" height="56" class="phit"/><circle cx="${c.x}" cy="${c.y}" r="3" class="dot"/><circle cx="${t1.x}" cy="${t1.y}" r="3" class="dot"/><circle cx="${t2.x}" cy="${t2.y}" r="3" class="dot"/><line x1="${c.x}" y1="${c.y}" x2="${c.x + dx}" y2="${c.y + (to.y - c.y) * 0.8}" class="lever"/><line x1="${c.x + dx}" y1="${to.y}" x2="${to.x}" y2="${to.y}" class="lead"/>${label((c.x + t1.x) / 2, t1.y - 12, `${p.label ?? ''}: ${p.pos === 2 ? 'L2' : 'L1'}`)}`;
  },
  toaster: (p) => {
    const x = p.x, y = p.y;
    return `<rect x="${x + 8}" y="${y - 12}" width="64" height="64" rx="8" class="body case ${p.fault ? 'fault' : ''}"/><line x1="${x}" y1="${y}" x2="${x + 20}" y2="${y}" class="lead"/><line x1="${x}" y1="${y + 40}" x2="${x + 20}" y2="${y + 40}" class="lead"/><path d="M${x + 20},${y} v6 l6,3 l-12,6 l12,6 l-12,6 l6,3 v10" class="zig"/><line x1="${x + 72}" y1="${y + 20}" x2="${x + 80}" y2="${y + 20}" class="lead"/>${p.fault ? `<path d="M${x + 44},${y - 4} l-8,14 h8 l-6,14" class="bolt"/>` : ''}${label(x + 40, y - 18, p.label)}${label(x - 4, y - 4, 'hot', 'end', 'tiny')}${label(x - 4, y + 36, 'neutral', 'end', 'tiny')}${label(x + 84, y + 14, 'case', 'start', 'tiny')}`;
  },
  src3: (p) => {
    const x = p.x, y = p.y, coil = (cy) => `<path d="M${x + 40},${cy - 10} a6,5 0 0 1 0,10 a6,5 0 0 1 0,10" class="coil"/>`;
    return `<rect x="${x}" y="${y - 16}" width="56" height="152" rx="6" class="body"/>${[0, 1, 2].map((i) => `${coil(y + 40 * i - 10)}<line x1="${x + 46}" y1="${y + 40 * i}" x2="${x + 80}" y2="${y + 40 * i}" class="lead"/>`).join('')}<line x1="${x + 46}" y1="${y + 120}" x2="${x + 80}" y2="${y + 120}" class="lead"/>${['A', 'B', 'C', 'N'].map((t, i) => label(x + 86, y + 40 * i - 4, t, 'start', 'tiny')).join('')}${label(x + 28, y - 24, p.label)}<text x="${x + 12}" y="${y + 64}" class="tiny">3~</text>`;
  },
  motor3: (p, lab) => {
    const x = p.x, y = p.y, amps = lab?.sol ? abs(lab.sol.current(p.id + ':A')) : 0;
    const spin = amps > 0.1 && !p.starting && !p.stalled;
    const st = amps <= 0.1 ? 'stopped' : p.starting ? 'starting (locked rotor)' : p.stalled ? 'humming, stalled' : `running ${p.dir === 'ccw' ? '↺ counterclockwise' : '↻ clockwise'}`;
    return `${[0, 1, 2].map((i) => `<line x1="${x}" y1="${y + 40 * i}" x2="${x + 22}" y2="${y + 40 * i}" class="lead"/>`).join('')}<circle cx="${x + 50}" cy="${y + 40}" r="32" class="body ${p.stalled ? 'fault' : ''}"/><text x="${x + 50}" y="${y + 38}" text-anchor="middle" class="pl strong">M</text><text x="${x + 50}" y="${y + 54}" text-anchor="middle" class="tiny">3~</text>${spin ? (p.dir === 'ccw' ? `<path d="M${x + 50},${y + 2} a38,38 0 0 0 -36,26" class="spin"/>` : `<path d="M${x + 50},${y + 2} a38,38 0 0 1 36,26" class="spin"/>`) : ''}<line x1="${x + 50}" y1="${y + 72}" x2="${x + 50}" y2="${y + 115}" class="lead"/>${label(x + 50, y - 20, p.label)}${label(x + 50, y + 135, st, 'middle', 'tiny')}`;
  },
  bend: (p) => {
    const s = 16, x0 = p.x, y0 = p.y, th = (p.angle * Math.PI) / 180, d = p.marks;
    const dx = d * Math.cos(th), dy = d * Math.sin(th), x1 = x0 + 8 * s, x2 = x1 + dx * s, y2 = y0 - dy * s, x3 = x2 + 14 * s;
    const ox = x2 + 0.5 * s, ow = 6 * s, oh = p.need * s, rise = dy, ok = Math.abs(rise - p.need) <= 0.25;
    const status = ok ? 'sits flat on the box: a good offset' : rise < p.need ? `hits the box: ${(p.need - rise).toFixed(2)} in too low` : `${(rise - p.need).toFixed(2)} in too high: it won’t sit on the box`;
    const shrink = d - dx;
    return `<line x1="${x0 - 20}" y1="${y0 + 5}" x2="${x3 + 20}" y2="${y0 + 5}" class="wall"/><rect x="${ox}" y="${y0 + 5 - oh}" width="${ow}" height="${oh}" class="obst"/>${label(ox + ow / 2, y0 - 4, `box · ${p.need} in`, 'middle', 'tiny')}
<path d="M${x0},${y0} L${x1},${y0} L${x2},${y2} L${x3},${y2}" class="conduit ${ok ? 'good' : 'bad'}"/>
<line x1="${x1}" y1="${y0 - 14}" x2="${x1}" y2="${y0 + 14}" class="mark"/><line x1="${x2}" y1="${y2 - 14}" x2="${x2}" y2="${y2 + 14}" class="mark"/>
${label(x0, y0 - 9 * s, `${d} in between marks · ${p.angle}° bends`, 'start')}
${label(x0, y0 + 34, `rise ${rise.toFixed(2)} in · shrink ${shrink.toFixed(2)} in`, 'start', 'tiny')}${label(x3, y0 - 9 * s, status, 'end', ok ? 'pl strong' : 'pl')}`;
  },
  brk3: (p) => {
    const x = p.x, y = p.y, closed = p.on && !p.tripped;
    return `<rect x="${x + 18}" y="${y - 14}" width="44" height="108" rx="4" class="body ${p.tripped ? 'tripped' : closed ? 'on' : 'off'}"/>${[0, 1, 2].map((i) => `<line x1="${x}" y1="${y + 40 * i}" x2="${x + 18}" y2="${y + 40 * i}" class="lead"/><line x1="${x + 62}" y1="${y + 40 * i}" x2="${x + 80}" y2="${y + 40 * i}" class="lead"/>`).join('')}<text x="${x + 40}" y="${y + 44}" text-anchor="middle" class="tiny">${p.tripped ? 'TRIP' : closed ? 'ON' : 'OFF'}</text>${label(x + 40, y - 22, p.label)}`;
  },
  contactor: (p) => {
    const x = p.x, y = p.y;
    return `<rect x="${x + 18}" y="${y - 14}" width="44" height="108" rx="4" class="body"/>${[0, 1, 2].map((i) => `<line x1="${x}" y1="${y + 40 * i}" x2="${x + 28}" y2="${y + 40 * i}" class="lead"/><line x1="${x + 52}" y1="${y + 40 * i}" x2="${x + 80}" y2="${y + 40 * i}" class="lead"/>${p.closed ? `<line x1="${x + 28}" y1="${y + 40 * i}" x2="${x + 52}" y2="${y + 40 * i}" class="lead"/>` : `<line x1="${x + 28}" y1="${y + 40 * i}" x2="${x + 50}" y2="${y + 40 * i - 10}" class="lead"/>`}`).join('')}<text x="${x + 40}" y="${y + 104}" text-anchor="middle" class="tiny">${p.closed ? 'RUN' : 'STOP'}</text>${label(x + 40, y - 22, p.label)}`;
  },
  fuse: (p) => twoTerminal(p, `${leads(22, 58)}<rect x="22" y="-7" width="36" height="14" rx="3" class="body ${p.tripped ? 'tripped' : ''}"/><line x1="24" y1="0" x2="56" y2="0" class="${p.tripped ? 'open-x' : 'lead'}"/>`, null, `${p.label ?? `${p.rating} A fuse`}${p.tripped ? ' (blown)' : ''}`),
  xfmr3: (p) => {
    const x = p.x, y = p.y;
    return `<rect x="${x + 20}" y="${y - 14}" width="80" height="150" rx="6" class="body"/>${[0, 1, 2].map((i) => `<line x1="${x}" y1="${y + 40 * i}" x2="${x + 20}" y2="${y + 40 * i}" class="lead"/>`).join('')}${[0, 1, 2, 3].map((i) => `<line x1="${x + 100}" y1="${y + 40 * i}" x2="${x + 120}" y2="${y + 40 * i}" class="lead"/>`).join('')}<path d="M${x + 34},${y + 70} l10,-18 l10,18 z" class="coil"/><path d="M${x + 76},${y + 52} v10 l-8,8 M${x + 76},${y + 62} l8,8" class="coil"/><line x1="${x + 60}" y1="${y + 136}" x2="${x + 60}" y2="${y + 150}" class="lead"/>${label(x + 60, y - 22, p.label ?? `${p.kva} kVA`)}${label(x + 60, y + 100, `${p.vp} Δ → ${p.vs}Y`, 'middle', 'tiny')}${label(x + 60, y + 114, `${p.kva} kVA · ${p.pctZ}%Z`, 'middle', 'tiny')}${p.bonded === false ? label(x + 60, y + 128, 'no bond', 'middle', 'tiny') : ''}`;
  },
  bus: (p) => {
    const ts = termsOf(p), a = ts[0], b = ts[ts.length - 1];
    return `<line x1="${a.x - 6}" y1="${a.y}" x2="${b.x + 6}" y2="${b.y}" class="busbar"/>${label(p.rot === 90 ? a.x + 12 : b.x + 12, p.rot === 90 ? b.y + 20 : a.y + 4, p.label, 'start')}`;
  },
  panel: (p) => {
    const x = p.x, y = p.y;
    return `<rect x="${x}" y="${y}" width="120" height="180" rx="6" class="panelbox"/>${label(x + 60, y + 18, 'PANEL', 'middle', 'pl strong')}<rect x="${x + 50}" y="${y + 30}" width="44" height="20" rx="3" class="body ${p.tripped ? 'tripped' : p.on === false ? 'off' : 'on'}"/><text x="${x + 72}" y="${y + 44}" text-anchor="middle" class="tiny">${p.tripped ? 'TRIP' : p.on === false ? 'OFF' : `${p.rating} A`}</text><line x1="${x + 94}" y1="${y + 40}" x2="${x + 120}" y2="${y + 40}" class="lead"/><rect x="${x + 20}" y="${y + 84}" width="80" height="10" class="bar silverbar"/>${label(x + 60, y + 108, 'neutral bar', 'middle', 'tiny')}<rect x="${x + 20}" y="${y + 134}" width="80" height="10" class="bar greenbar"/>${label(x + 60, y + 160, 'ground bar', 'middle', 'tiny')}${p.bonded !== false ? `<line x1="${x + 24}" y1="${y + 94}" x2="${x + 24}" y2="${y + 134}" class="mbj"/>${label(x + 30, y + 126, 'main bonding jumper', 'start', 'tiny')}` : ''}<line x1="${x + 100}" y1="${y + 90}" x2="${x + 120}" y2="${y + 90}" class="lead"/><line x1="${x + 100}" y1="${y + 140}" x2="${x + 120}" y2="${y + 140}" class="lead"/>`;
  },
  cable: (p) => {
    const ts = termsOf(p), a = ts.filter((t) => t.t.startsWith('A.')), b = ts.filter((t) => t.t.startsWith('B.'));
    const ax = a[0].x - 18, ay = (a[0].y + a[a.length - 1].y) / 2, bx = b[0].x - 18, by = (b[0].y + b[b.length - 1].y) / 2;
    const stubs = [...a, ...b].map((t) => `<line x1="${t.x - 18}" y1="${(t.t.startsWith('A.') ? ay : by)}" x2="${t.x}" y2="${t.y}" stroke="${COND[t.color]}" class="stub"/>`).join('');
    return `<path d="M${ax},${ay} C${(ax + bx) / 2},${ay + 60} ${(ax + bx) / 2},${by + 60} ${bx},${by}" class="sheath"/>${stubs}${label(bx - 8, by - (b[b.length - 1].y - b[0].y) / 2 - 12, p.label, 'start', 'tiny')}`;
  },
  sw1p: (p) => {
    const x = p.x, y = p.y;
    return `<rect x="${x}" y="${y}" width="50" height="100" rx="6" class="device"/><rect x="${x + 15}" y="${y + 30}" width="20" height="40" rx="3" class="toggle"/><rect x="${x + 18}" y="${p.closed ? y + 33 : y + 49}" width="14" height="18" rx="2" class="toggle-k"/><text x="${x + 25}" y="${y + 22}" text-anchor="middle" class="tiny">${p.closed ? 'ON' : 'OFF'}</text>${label(x + 25, y - 8, p.label)}`;
  },
  recep: (p, lab) => {
    const x = p.x, y = p.y, on = lab && p.load ? glowW(lab, p) : 0;
    const face = (cy) => `<rect x="${x + 15}" y="${cy - 20}" width="40" height="40" rx="12" class="face"/><rect x="${x + 25}" y="${cy - 10}" width="4" height="12" class="slot"/><rect x="${x + 40}" y="${cy - 11}" width="5" height="14" class="slot"/><path d="M${x + 32},${cy + 14} v-4 a3,3 0 0 1 6,0 v4 z" class="slot"/>`;
    return `<rect x="${x + 5}" y="${y}" width="60" height="112" rx="6" class="device"/>${face(y + 28)}${face(y + 84)}${p.split ? '' : `<rect x="${x - 4}" y="${y + 45}" width="5" height="20" class="tab brass"/>`}<rect x="${x + 69}" y="${y + 45}" width="5" height="20" class="tab silver"/>${label(x + 35, y - 8, `${p.label ?? 'receptacle'}${on > 0.5 ? ' · lamp lit' : ''}`)}${label(x - 8, y + 18, 'hot', 'end', 'tiny')}${label(x + 78, y + 18, 'neutral', 'start', 'tiny')}`;
  },
  gfci: (p) => {
    const x = p.x, y = p.y, t = p.tripped && !p.bypass;
    return `<rect x="${x + 5}" y="${y}" width="70" height="122" rx="6" class="device"/>${p.bypass ? '' : `<rect x="${x + 22}" y="${y + 52}" width="36" height="12" rx="3" class="gbtn"/><text x="${x + 40}" y="${y + 61}" text-anchor="middle" class="tiny">${t ? 'RESET' : 'TEST'}</text><circle cx="${x + 64}" cy="${y + 58}" r="3" fill="${t ? '#d63031' : '#2fa35a'}"/>`}<rect x="${x + 28}" y="${y + 14}" width="4" height="12" class="slot"/><rect x="${x + 44}" y="${y + 13}" width="5" height="14" class="slot"/><rect x="${x + 28}" y="${y + 84}" width="4" height="12" class="slot"/><rect x="${x + 44}" y="${y + 83}" width="5" height="14" class="slot"/>${label(x + 40, y - 8, `${p.label ?? (p.bypass ? 'ordinary receptacle' : 'GFCI receptacle')}${t ? ' · TRIPPED' : ''}`)}${label(x - 8, y + 18, 'LINE', 'end', 'tiny')}${label(x - 8, y + 102, 'LOAD', 'end', 'tiny')}`;
  },
  sw3way: (p) => {
    const x = p.x, y = p.y;
    return `<rect x="${x}" y="${y}" width="50" height="100" rx="6" class="device"/><rect x="${x + 15}" y="${y + 30}" width="20" height="40" rx="3" class="toggle"/><rect x="${x + 18}" y="${p.closed ? y + 33 : y + 49}" width="14" height="18" rx="2" class="toggle-k"/>${label(x + 25, y - 8, p.label ?? 'three-way')}${label(x + 58, y + 54, 'common', 'start', 'tiny')}`;
  },
  sw4way: (p) => {
    const x = p.x, y = p.y;
    return `<rect x="${x}" y="${y}" width="50" height="100" rx="6" class="device"/><rect x="${x + 15}" y="${y + 30}" width="20" height="40" rx="3" class="toggle"/><rect x="${x + 18}" y="${p.closed ? y + 33 : y + 49}" width="14" height="18" rx="2" class="toggle-k"/><path d="M${x + 6},${y + 15} ${p.closed ? `H${x + 44} M${x + 6},${y + 85} H${x + 44}` : `L${x + 44},${y + 85} M${x + 6},${y + 85} L${x + 44},${y + 15}`}" class="inner"/>${label(x + 25, y - 8, `${p.label ?? 'four-way'} · ${p.closed ? 'straight' : 'crossed'}`)}`;
  },
  lampholder: (p, lab) => {
    const g = glow(lab, p), x = p.x, y = p.y;
    return `<circle cx="${x + 40}" cy="${y - 10}" r="${20 + 16 * g}" fill="rgba(255,206,84,${(0.25 * g).toFixed(2)})"/><circle cx="${x + 40}" cy="${y - 10}" r="20" fill="rgba(255,206,84,${(0.1 + 0.85 * g).toFixed(2)})" class="bulb"/><rect x="${x + 28}" y="${y + 10}" width="24" height="18" class="shell"/><rect x="${x - 10}" y="${y + 30}" width="100" height="26" rx="5" class="device"/>${label(x + 40, y - 40, `${p.label}${g > 0.5 ? ' · lit' : ''}`)}${label(x, y + 92, 'center', 'middle', 'tiny')}${label(x + 40, y + 92, 'shell', 'middle', 'tiny')}${label(x + 80, y + 92, 'fixture', 'middle', 'tiny')}`;
  },
};

export function render(svg, lab, ui) {
  const step = lab.step, b = lab.board;
  const w = step.board.w ?? 640, h = step.board.h ?? 300;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const out = [];
  for (const d of step.decor ?? []) out.push(`<rect x="${d.x}" y="${d.y}" width="${d.w}" height="${d.h}" rx="10" class="decor"/>${label(d.x + 10, d.y + 18, d.label, 'start', 'pl strong')}`);
  // cables first so boxes and conductors sit on top
  for (const p of b.parts) if (p.kind === 'cable') out.push(`<g data-part="${p.id}" class="part ${ui.clampable(p) ? 'clampable' : ''}">${DRAW.cable(p, lab)}</g>`);
  for (const p of b.parts) if (p.kind === 'panel') out.push(`<g data-part="${p.id}" class="part">${DRAW.panel(p, lab)}</g>`);
  for (const l of b.links) {
    if (l.hidden) continue;
    const d = linkPath(lab, l), col = linkColor(lab, l);
    const cls = `link ${l.fixed ? 'fixed' : 'free'} ${ui.clamp === l.id ? 'clamped' : ''}`;
    if (col) out.push(`<path d="${d}" class="${cls} cond-under"/><path d="${d}" class="${cls} cond" style="stroke:${col}" data-link="${l.id}"/>`);
    else out.push(`<path d="${d}" class="${cls}" data-link="${l.id}"/>`);
    out.push(`<path d="${d}" class="hit" data-link="${l.id}"/>`);
  }
  for (const p of b.parts) {
    if (p.kind === 'cable' || p.kind === 'panel' || p.hidden) continue;
    const k = KINDS[p.kind], toggle = (step.toggles ?? []).includes(p.id);
    out.push(`<g data-part="${p.id}" class="part ${toggle ? 'toggleable' : ''} ${ui.clampable(p) ? 'clampable' : ''} ${ui.clamp === p.id ? 'clamped' : ''}" ${toggle ? `tabindex="0" role="button" aria-label="${esc(`${k.name} ${p.label ?? p.id}: click to change`)}"` : ''}>${DRAW[p.kind](p, lab)}</g>`);
  }
  for (const p of b.parts) if (!p.hidden) for (const t of termsOf(p)) {
    const key = `${p.id}.${t.t}`;
    const fill = t.color ? (COND[t.color] ?? SCREW[t.color]) : 'var(--term)';
    const sel = ui.selected === key ? ' sel' : '';
    const taped = b.taped?.includes(key) ? `<rect x="${t.x - 9}" y="${t.y - 3}" width="7" height="6" fill="#111" stroke="#666" stroke-width="0.5"/>` : '';
    const tl = lab.step.view === 'box' && t.color && COND[t.color] ? label(t.x + 9, t.y + 4, { blk: 'black', wht: 'white', red: 'red', gnd: 'bare' }[t.color], 'start', 'tiny') : '';
    // a larger invisible target under each terminal, so a click doesn't have to land on a 10-pixel dot
    out.push(`<circle cx="${t.x}" cy="${t.y}" r="${lab.step.view === 'box' ? 9 : 14}" class="thit" data-term="${key}"/><circle cx="${t.x}" cy="${t.y}" r="${t.color ? 6 : 5}" fill="${fill}" class="term${sel}" data-term="${key}" tabindex="0" role="button" aria-label="${esc(`${p.label ?? p.id} ${t.t}`)}"/>${taped}${tl}`);
  }
  const m = b.meter;
  // Test probes, drawn as the real thing: a metal tip touching the terminal, a finger guard, a colored handle,
  // and the lead running off toward the meter. They ignore clicks, so the terminal under a tip stays clickable.
  const probeAt = (key) => key && termsOf(b.parts.find((p) => key.startsWith(p.id + '.'))).find((x) => key.endsWith('.' + x.t));
  const probe = (key, col, edge, tilt, label) => {
    const t = probeAt(key);
    if (!t) return;
    const a = (tilt - 90) * Math.PI / 180, ex = t.x + Math.cos(a) * 46, ey = t.y + Math.sin(a) * 46;
    const cx = ex + Math.cos(a) * 30, cy = ey + Math.sin(a) * 30;
    out.push(`<g class="probe" pointer-events="none">
      <path d="M${ex.toFixed(1)} ${ey.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${(cx + (tilt > 0 ? 40 : -40)).toFixed(1)} ${(cy - 10).toFixed(1)}" fill="none" stroke="${edge}" stroke-width="6" stroke-linecap="round" opacity="0.9"/>
      <path d="M${ex.toFixed(1)} ${ey.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${(cx + (tilt > 0 ? 40 : -40)).toFixed(1)} ${(cy - 10).toFixed(1)}" fill="none" stroke="${col}" stroke-width="3.5" stroke-linecap="round"/>
      <g transform="translate(${t.x} ${t.y}) rotate(${tilt})">
        <circle r="7.5" fill="none" stroke="${col}" stroke-width="1.5" opacity="0.55"/>
        <line x1="0" y1="0" x2="0" y2="-12" stroke="#d9dee5" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="-6" y="-17" width="12" height="5" rx="1.5" fill="${col}" stroke="${edge}"/>
        <rect x="-4" y="-46" width="8" height="30" rx="3.5" fill="${col}" stroke="${edge}"/>
        <line x1="-1.5" y1="-40" x2="-1.5" y2="-22" stroke="#fff" stroke-opacity="0.25" stroke-width="1"/>
      </g>
      <text x="${(t.x + (tilt > 0 ? 10 : -10)).toFixed(1)}" y="${(t.y + 16).toFixed(1)}" fill="${col === '#202226' ? '#c9ced6' : col}" text-anchor="${tilt > 0 ? 'start' : 'end'}" class="tiny strong">${label}</text>
    </g>`);
  };
  const ncv = (key) => {
    const t = probeAt(key);
    if (!t) return;
    const on = lab.reading?.value;
    out.push(`<g class="probe" pointer-events="none" transform="translate(${t.x} ${t.y}) rotate(-30)">
      ${on ? '<circle cy="-6" r="10" fill="#ff3b3b" opacity="0.35"/>' : ''}
      <path d="M-5 -4 L5 -4 L7 -60 L-7 -60 Z" fill="#e8a317" stroke="#6b4a06"/><path d="M-5 -4 L0 6 L5 -4 Z" fill="${on ? '#ff3b3b' : '#f5f1e6'}" stroke="#6b4a06"/>
      <rect x="-3" y="-52" width="6" height="10" rx="1" fill="#2d3138"/></g>`);
  };
  if (m.mode === 'NCV') ncv(m.red);
  else if (m.mode !== 'CLAMP') { probe(m.black, '#202226', '#8b939e', 32, 'COM'); probe(m.red, '#d63031', '#7a1515', -32, '+'); }
  svg.innerHTML = out.join('');
}

export { lampHotR };
