// parts.js: every kind of part on the bench or in the house: its terminals (and where they sit on the board)
// and the circuit elements it adds to the netlist. No DOM here; ui/board.js draws them.
//
// A part is plain data: { id, kind, x, y, rot, label, ...params }. Two-terminal parts run 80 px from terminal
// `a` at (x, y) to terminal `b` at (x+80, y), or straight down when rot is 90.
//
// defect (hidden from the drawing, for troubleshooting jobs): 'open' (a burned-out filament, a switch or breaker
// whose contacts have failed, a splice that has let go) or 'loose' (a connection with defectR ohms in it).
//
// build(p, ctx, add, T, N): T(name) is the node of one of the part's terminals, N(k) an internal node.
// ctx.omega is the angular frequency (0 for DC), ctx.ohm is true while an ohmmeter is measuring (sources are
// treated as their internal resistance and lamps are cold), and ctx.protect(...) registers a protective device.
import { polar, C, abs } from './complex.js';
import { CU_OHMS_PER_KFT, TUNGSTEN_HOT_COLD_RATIO } from '../content/reference.js';

export const CONTACT = 0.005; // a closed switch contact, a wire nut or a screw terminal: about 5 mΩ
export const SPAN = 80;

const two = (names) => (p) => {
  const [a, b] = names;
  return p.rot === 90
    ? [{ t: a, x: p.x, y: p.y }, { t: b, x: p.x, y: p.y + SPAN }]
    : [{ t: a, x: p.x, y: p.y }, { t: b, x: p.x + SPAN, y: p.y }];
};
const wireR = (gauge, feet) => (CU_OHMS_PER_KFT[gauge] * feet) / 1000;
const contact = (p) => (p.defect === 'loose' ? p.defectR : p.r ?? CONTACT);
// Full-load current of a three-phase motor from its nameplate horsepower, voltage, efficiency and power factor.
export const motorFLA = (p) => (p.hp * 746) / ((p.eff ?? 0.9) * Math.sqrt(3) * p.vll * (p.pf ?? 0.85));
export const lampHotR = (p) => (p.vr ?? 120) ** 2 / p.w;

export const KINDS = {
  battery: {
    terms: two(['+', '-']), name: 'Battery',
    build(p, ctx, add, T) { add(ctx.ohm ? { type: 'R', a: T('+'), b: T('-'), r: p.rs } : { type: 'V', a: T('+'), b: T('-'), v: p.v, z: p.rs, id: p.id }); },
  },
  acsource: {
    terms: two(['L', 'N']), name: 'AC source',
    build(p, ctx, add, T) { add(ctx.ohm ? { type: 'R', a: T('L'), b: T('N'), r: p.rs } : { type: 'V', a: T('L'), b: T('N'), v: polar(p.vrms, p.phase ?? 0), z: p.rs, id: p.id }); },
  },
  resistor: {
    terms: two(['a', 'b']), name: 'Resistor',
    build(p, ctx, add, T) { add({ type: 'R', a: T('a'), b: T('b'), r: p.r, id: p.id }); },
  },
  lamp: {
    terms: two(['a', 'b']), name: 'Lamp',
    build(p, ctx, add, T) { if (p.defect !== 'open') add({ type: 'R', a: T('a'), b: T('b'), r: ctx.ohm ? lampHotR(p) / TUNGSTEN_HOT_COLD_RATIO : lampHotR(p), id: p.id }); },
  },
  heater: {
    terms: two(['a', 'b']), name: 'Heater',
    build(p, ctx, add, T) { if (p.defect !== 'open') add({ type: 'R', a: T('a'), b: T('b'), r: lampHotR(p), id: p.id }); },
  },
  switch: {
    terms: two(['a', 'b']), name: 'Switch', toggle: 'closed',
    build(p, ctx, add, T) { if (p.closed && p.defect !== 'open') add({ type: 'R', a: T('a'), b: T('b'), r: contact(p), id: p.id }); },
  },
  breaker: {
    terms: two(['line', 'load']), name: 'Breaker', toggle: 'on',
    build(p, ctx, add, T) {
      if (p.on && !p.tripped && p.defect !== 'open') { add({ type: 'R', a: T('line'), b: T('load'), r: 0.003, id: p.id }); ctx.protect?.({ id: p.id, part: p, rating: p.rating }); }
    },
  },
  inductor: {
    terms: two(['a', 'b']), name: 'Inductor',
    build(p, ctx, add, T, N) {
      add({ type: 'R', a: T('a'), b: N('m'), r: p.r ?? 0.01, id: p.id + ':r' });
      if (ctx.ohm) add({ type: 'R', a: N('m'), b: T('b'), r: 1e-6, id: p.id });
      else add({ type: 'L', a: N('m'), b: T('b'), l: p.l, id: p.id });
    },
  },
  capacitor: {
    terms: two(['a', 'b']), name: 'Capacitor',
    build(p, ctx, add, T) { if (p.c > 0) add({ type: 'C', a: T('a'), b: T('b'), c: p.c, id: p.id }); },
  },
  // A running induction motor, modeled at its operating point as R + jX (R carries the real power, X the
  // magnetizing reactive power). An ohmmeter sees only the winding resistance rw.
  motor: {
    terms: two(['a', 'b']), name: 'Motor',
    build(p, ctx, add, T, N) {
      if (ctx.ohm) { add({ type: 'R', a: T('a'), b: T('b'), r: p.rw, id: p.id }); return; }
      add({ type: 'R', a: T('a'), b: N('m'), r: p.r, id: p.id + ':r' });
      add({ type: 'L', a: N('m'), b: T('b'), l: p.l, id: p.id });
    },
  },
  // One load whose type you choose: a resistor, inductor or capacitor with the same |Z| at 60 Hz.
  zload: {
    terms: two(['a', 'b']), name: 'Load',
    build(p, ctx, add, T) {
      const w = 2 * Math.PI * 60;
      if (p.which === 'R') add({ type: 'R', a: T('a'), b: T('b'), r: p.ohms, id: p.id });
      else if (p.which === 'L') add(ctx.ohm ? { type: 'R', a: T('a'), b: T('b'), r: 0.5, id: p.id } : { type: 'L', a: T('a'), b: T('b'), l: p.ohms / w, id: p.id });
      else add({ type: 'C', a: T('a'), b: T('b'), c: 1 / (w * p.ohms), id: p.id });
    },
  },
  // A length of copper conductor (one wire, not a round trip). broken: an open splice or a lifted wire.
  run: {
    terms: two(['a', 'b']), name: 'Wire run', toggle: 'intact',
    build(p, ctx, add, T) { if (p.intact !== false && p.defect !== 'open') add({ type: 'R', a: T('a'), b: T('b'), r: Math.max(wireR(p.gauge, p.len), CONTACT) + (p.defect === 'loose' ? p.defectR : 0), id: p.id }); },
  },
  junction: { terms: (p) => [{ t: 'a', x: p.x, y: p.y }], name: 'Junction', build() {} },
  // ---------------------------------------------------------------- three-phase (Tier 3)
  // A three-phase wye source: phases A, B and C at 0°, −120° and +120°, vph volts line to neutral each (120 for
  // 208Y/120, 277 for 480Y/277), each with z ohms of source impedance. The neutral is grounded at the service.
  src3: {
    terms: (p) => ['A', 'B', 'C', 'N'].map((t, i) => ({ t, x: p.x + SPAN, y: p.y + 40 * i })),
    name: 'Three-phase source',
    build(p, ctx, add, T) {
      const z = p.z ?? 0.01;
      ['A', 'B', 'C'].forEach((ph, i) => add(ctx.ohm ? { type: 'R', a: T(ph), b: T('N'), r: z } : { type: 'V', a: T(ph), b: T('N'), v: polar(p.vph ?? 120, [0, -120, 120][i]), z, id: `${p.id}:${ph}` }));
      if (p.grounded !== false) add({ type: 'R', a: T('N'), b: '0', r: 0.01, id: p.id + ':g' });
    },
  },
  // A three-phase induction motor at its operating point: each phase R + jX (wye inside), sized from its
  // horsepower, voltage, efficiency and power factor. starting: the rotor is still (locked rotor), drawing about
  // lr × full-load current at a poor power factor. A motor that loses one line (single-phasing) can't start, so
  // it sits at locked rotor too: adapt() notices the unbalanced terminal voltages and switches it.
  motor3: {
    terms: (p) => [{ t: 'A', x: p.x, y: p.y }, { t: 'B', x: p.x, y: p.y + 40 }, { t: 'C', x: p.x, y: p.y + 80 }, { t: 'G', x: p.x + 50, y: p.y + 115 }],
    name: 'Three-phase motor',
    build(p, ctx, add, T, N) {
      const vph = p.vll / Math.sqrt(3), fla = motorFLA(p), zr = vph / fla;
      const locked = p.starting || p._locked;
      if (p.starting && !ctx.ohm) ctx.window?.(p.startTime ?? 3); // a normal start is over in a few seconds
      const mag = locked ? zr / (p.lr ?? 6) : zr, pf = locked ? 0.3 : p.pf ?? 0.85;
      for (const ph of ['A', 'B', 'C']) {
        if (ctx.ohm || ctx.omega === 0) add({ type: 'R', a: T(ph), b: N('n'), r: p.rw ?? 0.5, id: `${p.id}:${ph}` });
        else add({ type: 'Z', a: T(ph), b: N('n'), z: C(mag * pf, mag * Math.sqrt(1 - pf * pf)), id: `${p.id}:${ph}` });
      }
    },
    adapt(p, sol) {
      const v = (a, b) => abs(sol.vab(`${p.id}.${a}`, `${p.id}.${b}`));
      const ll = [v('A', 'B'), v('B', 'C'), v('C', 'A')], hi = Math.max(...ll), lo = Math.min(...ll);
      const single = hi > 50 && lo / hi < 0.75;
      // direction from the phase sequence at its terminals: A-B-C turns it one way, any two swapped the other
      if (hi > 50 && !single) {
        const n = `${p.id}#n`, va = sol.vab(`${p.id}.A`, n), vb = sol.vab(`${p.id}.B`, n), vc = sol.vab(`${p.id}.C`, n);
        const rot = (z, d) => polar(abs(z), Math.atan2(z.im, z.re) * 180 / Math.PI + d);
        const pos = abs(C(va.re + rot(vb, 120).re + rot(vc, 240).re, va.im + rot(vb, 120).im + rot(vc, 240).im));
        const neg = abs(C(va.re + rot(vb, 240).re + rot(vc, 120).re, va.im + rot(vb, 240).im + rot(vc, 120).im));
        p.dir = pos >= neg ? 'cw' : 'ccw';
      }
      const locked = !!p.starting || single;
      p.stalled = single && !p.starting;
      if (locked !== !!p._locked) { p._locked = locked; return true; }
      return false;
    },
  },
  // A conduit-bending exercise, not a circuit: two bends of `angle` degrees with `marks` inches between them,
  // and an obstacle `need` inches high to clear. Drawn to scale; it has no electrical behavior.
  bend: { terms: () => [], name: 'Conduit', build() {} },
  // A three-pole breaker (one handle, common trip: a fault on any pole opens all three). olr: an overload relay
  // instead, which has only the thermal element (a motor's inrush mustn't trip it; short circuits are the
  // breaker's job).
  brk3: {
    terms: (p) => ['A', 'B', 'C'].flatMap((ph, i) => [{ t: ph + '1', x: p.x, y: p.y + 40 * i }, { t: ph + '2', x: p.x + SPAN, y: p.y + 40 * i }]),
    name: 'Three-pole breaker', toggle: 'on',
    build(p, ctx, add, T) {
      if (!p.on || p.tripped) return;
      for (const ph of ['A', 'B', 'C']) {
        if (p.defect === ph) continue;
        add({ type: 'R', a: T(ph + '1'), b: T(ph + '2'), r: 0.003, id: `${p.id}:${ph}` });
        ctx.protect?.({ id: `${p.id}:${ph}`, part: p, rating: p.rating, thermalOnly: !!p.olr });
      }
    },
  },
  // A motor starter's contactor: three contacts closed by one coil.
  contactor: {
    terms: (p) => ['A', 'B', 'C'].flatMap((ph, i) => [{ t: ph + '1', x: p.x, y: p.y + 40 * i }, { t: ph + '2', x: p.x + SPAN, y: p.y + 40 * i }]),
    name: 'Contactor', toggle: 'closed',
    build(p, ctx, add, T) { if (p.closed) for (const ph of ['A', 'B', 'C']) if (p.defect !== ph) add({ type: 'R', a: T(ph + '1'), b: T(ph + '2'), r: CONTACT, id: `${p.id}:${ph}` }); },
  },
  // A fuse: opens (tripped = blown) on the same representative curve as a breaker. A hidden defect is a fuse that
  // has blown but looks fine, the usual case.
  fuse: {
    terms: two(['a', 'b']), name: 'Fuse', toggle: 'tripped',
    build(p, ctx, add, T) {
      if (p.tripped || p.defect === 'open') return;
      add({ type: 'R', a: T('a'), b: T('b'), r: 0.002, id: p.id });
      ctx.protect?.({ id: p.id, part: p, rating: p.rating });
    },
  },
  // A building transformer, delta primary (H1, H2, H3) to wye secondary (X1, X2, X3, X0), like a 480 V to
  // 208Y/120 V dry-type. kva and pctZ set its impedance (X/R about 4). bonded: the system bonding jumper from X0
  // to the enclosure and grounding electrode (G), which makes it a grounded system (NEC 250.30(A)).
  xfmr3: {
    terms: (p) => [...['H1', 'H2', 'H3'].map((t, i) => ({ t, x: p.x, y: p.y + 40 * i })), ...['X1', 'X2', 'X3', 'X0'].map((t, i) => ({ t, x: p.x + 120, y: p.y + 40 * i })), { t: 'G', x: p.x + 60, y: p.y + 150 }],
    name: 'Three-phase transformer',
    build(p, ctx, add, T, N) {
      const prim = [['H1', 'H2'], ['H2', 'H3'], ['H3', 'H1']], sec = ['X1', 'X2', 'X3'];
      if (ctx.ohm || ctx.omega === 0) {
        prim.forEach(([a, b], i) => add({ type: 'R', a: T(a), b: T(b), r: 0.05, id: `${p.id}:p${i}` }));
        sec.forEach((x, i) => add({ type: 'R', a: T(x), b: T('X0'), r: 0.005, id: `${p.id}:s${i}` }));
      } else {
        const n = p.vp / (p.vs / Math.sqrt(3)), zb = (p.vs * p.vs) / (p.kva * 1000), z = (p.pctZ / 100) * zb, ang = Math.atan(4);
        prim.forEach(([a, b], i) => {
          add({ type: 'X', a: T(a), b: T(b), c: N('s' + i), d: T('X0'), n, id: `${p.id}:w${i}` });
          add({ type: 'Z', a: N('s' + i), b: T(sec[i]), z: C(z * Math.cos(ang), z * Math.sin(ang)), id: `${p.id}:${sec[i]}` });
        });
      }
      if (p.bonded !== false && p.defect !== 'nobond') add({ type: 'R', a: T('X0'), b: T('G'), r: 0.0005, id: p.id + ':sbj' });
      add({ type: 'R', a: T('G'), b: '0', r: 25, id: p.id + ':gec' });
    },
  },

  // A hidden fault path for troubleshooting jobs (water in a box, a nicked conductor touching the box): r ohms
  // between a and b while it has a defect. It isn't drawn; repairing it removes it.
  leak: {
    terms: two(['a', 'b']), name: 'Fault',
    build(p, ctx, add, T) { if (p.defect) add({ type: 'R', a: T('a'), b: T('b'), r: p.r, id: p.id }); },
  },
  // A connection to earth that's good enough to measure against (a metal water pipe in the ground).
  earth: {
    terms: (p) => [{ t: 'e', x: p.x, y: p.y }], name: 'Earth',
    build(p, ctx, add, T) { add({ type: 'R', a: T('e'), b: '0', r: p.r ?? 0.5, id: p.id }); },
  },
  // A ground rod: its resistance to the earth around it. 25 Ω is the NEC 250.53(A)(2) benchmark for one rod.
  rod: {
    terms: (p) => [{ t: 'a', x: p.x, y: p.y }], name: 'Ground rod',
    build(p, ctx, add, T) { add({ type: 'R', a: T('a'), b: '0', r: p.r ?? 25, id: p.id }); },
  },
  // A person touching a terminal with one hand and standing on the earth.
  person: {
    terms: (p) => [{ t: 'hand', x: p.x, y: p.y }], name: 'Person', toggle: 'touching',
    build(p, ctx, add, T) { if (p.touching) add({ type: 'R', a: T('hand'), b: '0', r: p.body, id: p.id }); },
  },
  // Ideal transformer plus winding resistance. At DC a transformer couples nothing: an ohmmeter sees two
  // separate low-resistance windings with no connection between them.
  xfmr: {
    terms: (p) => [{ t: 'p1', x: p.x, y: p.y }, { t: 'p2', x: p.x, y: p.y + SPAN }, { t: 's1', x: p.x + SPAN, y: p.y }, { t: 's2', x: p.x + SPAN, y: p.y + SPAN }],
    name: 'Transformer',
    build(p, ctx, add, T, N) {
      if (ctx.ohm || ctx.omega === 0) {
        add({ type: 'R', a: T('p1'), b: T('p2'), r: p.r1, id: p.id + ':p' });
        add({ type: 'R', a: T('s1'), b: T('s2'), r: p.r2, id: p.id + ':s' });
        return;
      }
      add({ type: 'R', a: T('p1'), b: N('p'), r: p.r1, id: p.id + ':p' });
      add({ type: 'X', a: N('p'), b: T('p2'), c: N('s'), d: T('s2'), n: p.n, id: p.id });
      add({ type: 'R', a: N('s'), b: T('s1'), r: p.r2, id: p.id + ':s' });
    },
  },
  // The utility's pole transformer: a 240 V secondary with a center tap (X0) that becomes the neutral.
  // Each half is modeled as a 120 V source with its share of the transformer's impedance; the two halves are
  // 180° apart because they are opposite ends of one winding. X0 is grounded at the pole (NEC 250.24 at the
  // service, the utility's own rules at the pole). Simplified: the halves' mutual coupling is ignored.
  utility: {
    terms: (p) => [{ t: 'X1', x: p.x + SPAN, y: p.y }, { t: 'X0', x: p.x + SPAN, y: p.y + 40 }, { t: 'X2', x: p.x + SPAN, y: p.y + SPAN }],
    name: 'Utility transformer',
    build(p, ctx, add, T) {
      const z = { re: p.zr ?? 0.02, im: p.zx ?? 0.03 }; // ohms per half winding, plus the service drop
      if (ctx.ohm) {
        add({ type: 'R', a: T('X1'), b: T('X0'), r: z.re, id: p.id + ':1' });
        add({ type: 'R', a: T('X2'), b: T('X0'), r: z.re, id: p.id + ':2' });
      } else {
        add({ type: 'V', a: T('X1'), b: T('X0'), v: polar(p.vleg ?? 120, 0), z, id: p.id + ':1' });
        add({ type: 'V', a: T('X2'), b: T('X0'), v: polar(p.vleg ?? 120, 180), z, id: p.id + ':2' });
      }
      if (p.poleGround !== false) add({ type: 'R', a: T('X0'), b: '0', r: p.rg ?? 25, id: p.id + ':g' });
    },
  },
  // A single-pole double-throw switch (a 3-way switch, or a choice of which leg a breaker lands on).
  spdt: {
    terms: (p) => (p.flip
      ? [{ t: 'c', x: p.x + SPAN, y: p.y }, { t: 't1', x: p.x, y: p.y - 20 }, { t: 't2', x: p.x, y: p.y + 20 }]
      : [{ t: 'c', x: p.x, y: p.y }, { t: 't1', x: p.x + SPAN, y: p.y - 20 }, { t: 't2', x: p.x + SPAN, y: p.y + 20 }]),
    name: 'Selector', toggle: 'pos',
    // defect 'stuck': the handle (or a transfer switch's indicator) says one thing, the contacts stay on t1
    build(p, ctx, add, T) { add({ type: 'R', a: T('c'), b: T(p.pos === 2 && p.defect !== 'stuck' ? 't2' : 't1'), r: CONTACT, id: p.id }); },
  },
  // A toaster: a heating element between hot and neutral, and a metal case. fault: the hot has rubbed
  // through its insulation and touches the case.
  toaster: {
    terms: (p) => [{ t: 'h', x: p.x, y: p.y }, { t: 'n', x: p.x, y: p.y + 40 }, { t: 'g', x: p.x + SPAN, y: p.y + 20 }],
    name: 'Toaster', toggle: 'fault',
    build(p, ctx, add, T) {
      add({ type: 'R', a: T('h'), b: T('n'), r: lampHotR(p), id: p.id });
      if (p.fault) add({ type: 'R', a: T('h'), b: T('g'), r: 0.05, id: p.id + ':fault' });
    },
  },
  // A bus bar: every terminal is the same piece of copper.
  bus: {
    terms: (p) => Array.from({ length: p.n }, (_, i) => (p.rot === 90 ? { t: 't' + (i + 1), x: p.x, y: p.y + 20 * i } : { t: 't' + (i + 1), x: p.x + 20 * i, y: p.y })),
    name: 'Bus bar',
    build(p, ctx, add, T) { for (let i = 2; i <= p.n; i++) add({ type: 'R', a: T('t1'), b: T('t' + i), r: 0.0002, id: `${p.id}:${i}` }); },
  },

  // ---- the box view (residential wiring) ----
  // The panel, reduced to one branch circuit: a breaker's load terminal, the neutral bar and the ground bar.
  // Inside: the utility's 120 V leg and its impedance, the service conductors, the main bonding jumper
  // (NEC 250.28) joining neutral bar to ground bar, and the grounding electrode conductor to a rod.
  panel: {
    terms: (p) => [{ t: 'L', x: p.x + 120, y: p.y + 40 }, { t: 'N', x: p.x + 120, y: p.y + 90 }, { t: 'G', x: p.x + 120, y: p.y + 140 }],
    name: 'Panel',
    build(p, ctx, add, T, N) {
      if (!ctx.ohm) add({ type: 'V', a: N('src'), b: N('x0'), v: polar(120, 0), z: { re: 0.02, im: 0.03 }, id: p.id + ':src' });
      else add({ type: 'R', a: N('src'), b: N('x0'), r: 0.02, id: p.id + ':src' });
      add({ type: 'R', a: N('x0'), b: '0', r: 25, id: p.id + ':pole' });
      add({ type: 'R', a: N('src'), b: N('line'), r: 0.02, id: p.id + ':svc' });
      add({ type: 'R', a: N('x0'), b: T('N'), r: 0.02, id: p.id + ':svcn' });
      if (p.on !== false && !p.tripped) { add({ type: 'R', a: N('line'), b: T('L'), r: 0.003, id: p.id }); ctx.protect?.({ id: p.id, part: p, rating: p.rating }); }
      if (p.bonded !== false) add({ type: 'R', a: T('N'), b: T('G'), r: 0.0005, id: p.id + ':mbj' });
      add({ type: 'R', a: T('G'), b: '0', r: 25, id: p.id + ':gec' });
    },
  },
  // A cable between two boxes: every conductor is a run of the same gauge and length.
  // A and B are { x, y, dx, dy }: where the first conductor's end sits in each box and the step to the next.
  cable: {
    terms: (p) => {
      const out = [];
      for (const end of ['A', 'B']) {
        const e = p[end];
        p.cond.forEach((c, i) => out.push({ t: `${end}.${c}`, x: e.x + i * (e.dx ?? 0), y: e.y + i * (e.dy ?? 22), color: c }));
      }
      return out;
    },
    name: 'Cable',
    build(p, ctx, add, T) { for (const c of p.cond) add({ type: 'R', a: T('A.' + c), b: T('B.' + c), r: wireR(p.gauge, p.len), id: `${p.id}:${c}` }); },
  },
  // A single-pole switch device: two brass screws and a green grounding screw on its yoke.
  sw1p: {
    terms: (p) => [{ t: 'T1', x: p.x + 50, y: p.y + 20, color: 'brass' }, { t: 'T2', x: p.x + 50, y: p.y + 80, color: 'brass' }, { t: 'G', x: p.x + 10, y: p.y + 100, color: 'green' }],
    name: 'Switch', toggle: 'closed',
    build(p, ctx, add, T) { if (p.closed) add({ type: 'R', a: T('T1'), b: T('T2'), r: CONTACT, id: p.id }); },
  },
  // A lamp holder: the center contact (brass screw / black lead), the screw shell (silver screw / white lead)
  // and the fixture's metal (green). The shell is the part a finger can touch while changing a bulb.
  lampholder: {
    terms: (p) => [{ t: 'hot', x: p.x, y: p.y + 70, color: 'brass' }, { t: 'neu', x: p.x + 40, y: p.y + 70, color: 'silver' }, { t: 'G', x: p.x + 80, y: p.y + 70, color: 'green' }],
    name: 'Lamp holder',
    build(p, ctx, add, T) { add({ type: 'R', a: T('hot'), b: T('neu'), r: ctx.ohm ? lampHotR(p) / TUNGSTEN_HOT_COLD_RATIO : lampHotR(p), id: p.id }); },
  },
  // A duplex receptacle: two brass screws (hot) joined by a break-off tab, two silver screws (neutral) joined by
  // another, and a green grounding screw. load (W) is something plugged into the top outlet. split: the hot tab
  // is broken off, so the two outlets can be fed separately (one switched, say).
  recep: {
    terms: (p) => [{ t: 'H1', x: p.x, y: p.y + 25, color: 'brass' }, { t: 'H2', x: p.x, y: p.y + 85, color: 'brass' }, { t: 'N1', x: p.x + 70, y: p.y + 25, color: 'silver' }, { t: 'N2', x: p.x + 70, y: p.y + 85, color: 'silver' }, { t: 'G', x: p.x + 35, y: p.y + 125, color: 'green' }],
    name: 'Receptacle',
    build(p, ctx, add, T) {
      if (!p.split) add({ type: 'R', a: T('H1'), b: T('H2'), r: CONTACT, id: p.id + ':htab' });
      add({ type: 'R', a: T('N1'), b: T('N2'), r: CONTACT, id: p.id + ':ntab' });
      if (p.load) add({ type: 'R', a: T('H1'), b: T('N1'), r: ctx.ohm ? lampHotR({ w: p.load }) / TUNGSTEN_HOT_COLD_RATIO : lampHotR({ w: p.load }), id: p.id });
    },
  },
  // A three-way switch: a dark common screw and two brass travelers. It has no ON or OFF: each flip moves the
  // common from one traveler to the other.
  sw3way: {
    terms: (p) => [{ t: 'C', x: p.x + 50, y: p.y + 50, color: 'dark' }, { t: 'T1', x: p.x + 50, y: p.y + 15, color: 'brass' }, { t: 'T2', x: p.x + 50, y: p.y + 85, color: 'brass' }, { t: 'G', x: p.x + 10, y: p.y + 105, color: 'green' }],
    name: 'Three-way switch', toggle: 'closed',
    build(p, ctx, add, T) { add({ type: 'R', a: T('C'), b: T(p.closed ? 'T1' : 'T2'), r: CONTACT, id: p.id }); },
  },
  // A four-way switch: one pair of travelers in (A1, A2), one pair out (B1, B2). Flipping it swaps between
  // straight through (A1–B1, A2–B2) and crossed (A1–B2, A2–B1).
  sw4way: {
    terms: (p) => [{ t: 'A1', x: p.x, y: p.y + 15, color: 'brass' }, { t: 'A2', x: p.x, y: p.y + 85, color: 'brass' }, { t: 'B1', x: p.x + 50, y: p.y + 15, color: 'dark' }, { t: 'B2', x: p.x + 50, y: p.y + 85, color: 'dark' }, { t: 'G', x: p.x + 25, y: p.y + 108, color: 'green' }],
    name: 'Four-way switch', toggle: 'closed',
    build(p, ctx, add, T) {
      add({ type: 'R', a: T('A1'), b: T(p.closed ? 'B1' : 'B2'), r: CONTACT, id: p.id + ':1' });
      add({ type: 'R', a: T('A2'), b: T(p.closed ? 'B2' : 'B1'), r: CONTACT, id: p.id + ':2' });
    },
  },
  // A GFCI receptacle. LINE screws take the supply; the face outlets and the LOAD screws are downstream of its
  // contacts. It compares the current going out on the hot with the current coming back on the neutral; when
  // they differ by about 6 mA or more, some current is going somewhere else (through a person, say) and it
  // opens both contacts. Click it to press TEST, or to RESET once tripped. bypass: an ordinary receptacle.
  // load (W) is plugged into the face.
  gfci: {
    terms: (p) => [{ t: 'LH', x: p.x, y: p.y + 25, color: 'brass' }, { t: 'LN', x: p.x + 80, y: p.y + 25, color: 'silver' }, { t: 'H', x: p.x, y: p.y + 95, color: 'brass' }, { t: 'N', x: p.x + 80, y: p.y + 95, color: 'silver' }, { t: 'G', x: p.x + 40, y: p.y + 130, color: 'green' }],
    name: 'GFCI receptacle', toggle: 'tripped',
    build(p, ctx, add, T) {
      if (p.tripped && !p.bypass) return add({ type: 'R', a: T('LH'), b: T('G'), r: 1e9, id: p.id + ':open' });
      add({ type: 'R', a: T('LH'), b: T('H'), r: CONTACT, id: p.id + ':h' });
      add({ type: 'R', a: T('N'), b: T('LN'), r: CONTACT, id: p.id + ':n' });
      if (p.load) add({ type: 'R', a: T('H'), b: T('N'), r: lampHotR({ w: p.load }), id: p.id });
      if (!p.bypass) ctx.protect?.({ id: p.id + ':h', part: p, gfci: p.id + ':n' });
    },
  },
};

export const termsOf = (p) => KINDS[p.kind].terms(p);
