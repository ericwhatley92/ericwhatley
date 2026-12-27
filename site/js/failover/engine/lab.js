// lab.js: one step of a lesson, running. It owns the board, records every meter reading as an event, and
// checks the step's tasks in order. No DOM: the UI calls act() and reads state; the tests drive it directly.
//
// Task types:
//   { type:'predict', text, unit, answer: number | (L) => number, tol (relative, default 0.03) | tolAbs, explain }
//   { type:'choice', text, options: [..], correct: i, explain, why?: { i: 'why that one is wrong' } }
//   { type:'order', text, items: [{ text, why }] (in the correct order), explain }
//   { type:'check', text, test: (L) => bool, hint?, explain }   L is the lab context (see ctx())
//   { type:'grade', text, explain }                             passes when the wiring grader passes
//   { type:'diagnose', text, options: [{ text, part }], correct, explain }
//        name the bad part. A wrong pick is a good part replaced for nothing; the right one is repaired
//        (its hidden defect cleared). measurements() counts the distinct readings taken before that.
// A step with exam: true gives one try per predict/choice task: the answer is recorded in results and it moves on.
import { simulate, read, termPos } from './board.js';
import { abs } from './complex.js';
import { gradeBox } from './grade.js';
import { KINDS } from './parts.js';

const clone = (x) => (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)));

export class Lab {
  constructor(step) {
    this.step = step;
    const b = step.board;
    this.board = {
      omega: b.omega ?? 0,
      parts: clone(b.parts),
      links: (b.links ?? []).map((l, i) => ({ id: l.id ?? 'L' + i, a: l.a, b: l.b, fixed: l.fixed ?? !(b.removable === true || l.removable), via: l.via, hidden: l.hidden, ...(l.r !== undefined ? { r: l.r } : {}) })),
      meter: { mode: step.meter?.[0] ?? 'VDC', red: null, black: null, fuseOk: true, clamp: null, ...(step.meterStart ?? {}) },
      taped: [],
    };
    this.nextLink = 0;
    this.events = [];
    this.trips = [];
    this.notes = []; // safety notes: near misses
    this.task = 0;
    this.taskStart = [0];
    this.tripStart = [0];
    this.wrong = 0;
    this.orderPos = 0;
    this.lastGrade = null;
    this.results = []; // exam steps: { ok, got, want } per task, one try each
    this.replaced = []; // troubleshooting: indexes of good parts replaced for nothing
    this.diagEnd = null; // event count when the fault was found
    this.update();
  }
  get tasks() { return this.step.tasks ?? []; }
  get done() { return this.task >= this.tasks.length; }
  part(id) { return this.board.parts.find((p) => p.id === id); }

  update() {
    const { sol, trips } = simulate(this.board);
    this.sol = sol;
    this.lastTrips = trips;
    this.trips.push(...trips);
    this.reading = read(this.board, sol);
    for (const t of trips) if (t.kind === 'meterFuse' && !this.step.expectFuse) this.notes.push('You put the meter in amps across a source and blew its fuse.');
    this.log();
    this.advance();
    return this;
  }

  log(snapshot = false) {
    const r = this.reading, m = this.board.meter;
    if (r.value === null && !r.live) return;
    const state = {};
    for (const p of this.board.parts) {
      const k = KINDS[p.kind];
      if (k.toggle) state[p.id] = p[k.toggle];
      if (p.tripped) state[p.id + '.tripped'] = true;
      for (const key of this.step.stateParams ?? []) if (p[key] !== undefined) state[`${p.id}.${key}`] = p[key];
    }
    const ev = { mode: m.mode, red: m.red, black: m.black, clamp: m.clamp, value: r.value, live: !!r.live, ol: !!r.ol, text: r.text, state, links: this.board.links.length };
    const sig = JSON.stringify([ev.mode, ev.red, ev.black, ev.clamp, ev.value === null ? null : Number(ev.value).toPrecision(4), ev.live, state, ev.links]);
    if (sig === this.lastSig && !snapshot) return;
    this.lastSig = sig;
    if (r.live && m.mode === 'OHM' && !snapshot) this.notes.push('You measured resistance on a live circuit.');
    this.events.push(ev);
  }

  ctx() {
    const L = this, start = this.taskStart[this.task] ?? 0;
    return {
      board: L.board, sol: L.sol, reading: L.reading, lab: L,
      events: L.events.slice(start), allEvents: L.events,
      trips: L.trips.slice(L.tripStart[L.task] ?? 0),
      part: (id) => L.part(id),
      V: (a, b) => abs(L.sol.vab(a, b)),
      I: (id) => abs(L.sol.current(id)),
      P: (id) => L.sol.power(id).re,
      find: (pred) => L.events.slice(start).some(pred),
    };
  }

  advance() {
    while (!this.done) {
      const t = this.tasks[this.task];
      if (t.type === 'check' && t.test(this.ctx())) { this.next(); continue; }
      if (t.type === 'grade' && this.lastGrade?.pass) { this.next(); continue; }
      break;
    }
  }
  // A new task's window opens with a snapshot of the circuit as it stands now, so a task the player has
  // already set up (switch opened and probes placed while answering the prediction) completes at once
  // instead of asking them to undo it and do it again.
  next() {
    this.task++; this.taskStart[this.task] = this.events.length; this.tripStart[this.task] = this.trips.length;
    this.orderPos = 0; this.feedback = null; this.tries = 0;
    if (!this.done && this.reading) this.log(true);
  }

  answerValue(x) {
    const t = this.tasks[this.task];
    const want = typeof t.answer === 'function' ? t.answer(this.ctx()) : t.answer;
    const good = t.tolAbs !== undefined ? Math.abs(x - want) <= t.tolAbs : Math.abs(x - want) <= (t.tol ?? 0.03) * Math.abs(want);
    if (this.step.exam) { this.results[this.task] = { ok: good, got: x, want }; if (!good) this.wrong++; this.next(); this.advance(); return { ok: good, want }; }
    if (good) { this.feedback = null; this.next(); this.advance(); return { ok: true, want }; }
    this.wrong++; this.tries = (this.tries ?? 0) + 1;
    const hint = x !== 0 && Math.abs(x / want - 1000) < 30 ? ' Check your units: that looks 1000× too big.' : x !== 0 && Math.abs(want / x - 1000) < 30 ? ' Check your units: that looks 1000× too small.' : '';
    const help = this.tries >= 3 ? `The answer is ${+want.toPrecision(4)} ${t.unit}. Type it in to go on, then read why.` : this.tries >= 2 || !t.hint ? (t.hint ?? 'Work it through from the diagram rather than the meter: this asks what you expect, before you measure.') : t.hint;
    this.feedback = `Not quite.${hint} ${help}`.trim();
    return { ok: false };
  }
  answerChoice(i) {
    const t = this.tasks[this.task];
    if (this.step.exam) { const ok = i === t.correct; this.results[this.task] = { ok, got: i, want: t.correct }; if (!ok) this.wrong++; this.next(); this.advance(); return { ok }; }
    if (i === t.correct) { this.feedback = null; this.next(); this.advance(); return { ok: true }; }
    this.wrong++;
    this.feedback = t.why?.[i] ?? 'Not that one. Think it through again.';
    return { ok: false };
  }
  answerDiagnose(i) {
    const t = this.tasks[this.task], opt = t.options[i];
    if (i === t.correct) {
      this.diagEnd = this.events.length;
      if (t.repair) t.repair(this);
      else { const p = this.part(opt.part); if (p) delete p.defect; }
      this.feedback = null; this.next(); this.update();
      return { ok: true };
    }
    if (!this.replaced.includes(i)) { this.replaced.push(i); this.wrong++; }
    this.feedback = `You replaced ${opt.text.replace(/^./, (c) => c.toLowerCase())}. It was fine: the fault is still there. Take another reading.`;
    return { ok: false };
  }
  // Distinct readings: each new probe placement, dial position or circuit state with a value on the display.
  measurements() {
    const seen = new Set();
    for (const e of this.events.slice(0, this.diagEnd ?? this.events.length)) {
      if (e.value === null && !e.live) continue;
      if (e.mode === 'CLAMP' ? !e.clamp : !(e.red && (e.black || e.mode === 'NCV'))) continue;
      seen.add(JSON.stringify([e.mode, e.mode === 'CLAMP' ? e.clamp : [e.red, e.black].sort(), e.state]));
    }
    return seen.size;
  }
  answerOrder(i) {
    const t = this.tasks[this.task];
    if (i === this.orderPos) {
      this.orderPos++;
      this.feedback = null;
      if (this.orderPos >= t.items.length) { this.next(); this.advance(); return { ok: true, finished: true }; }
      return { ok: true };
    }
    this.wrong++;
    this.feedback = `Not yet: ${t.items[i].why ?? 'that step comes later.'}`;
    return { ok: false };
  }
  grade() {
    this.lastGrade = gradeBox(this.board, this.step.grade);
    this.advance();
    return this.lastGrade;
  }

  // The source's view of the circuit: delivered complex power, current and power factor.
  source() {
    const id = this.step.phasor?.source ?? this.board.parts.find((p) => p.kind === 'acsource' || p.kind === 'battery')?.id;
    if (!id) return null;
    const s = this.sol.power(id), P = -s.re, Q = -s.im, S = Math.hypot(P, Q);
    return { id, P, Q, S, I: abs(this.sol.current(id)), pf: S > 0 ? P / S : 1, lagging: Q > 1e-9 };
  }
  sourcePF() { return this.source()?.pf ?? 1; }

  // ---- actions from the UI ----
  toggle(id) {
    const p = this.part(id), k = KINDS[p.kind];
    if (!k.toggle) return;
    if (p.tripped) { p.tripped = false; p.on = true; }
    else if (k.toggle === 'pos') p.pos = p.pos === 2 ? 1 : 2;
    else p[k.toggle] = !(p[k.toggle] ?? (k.toggle === 'intact'));
    return this.update();
  }
  reset(id) { const p = this.part(id); p.tripped = false; return this.update(); }
  set(ids, param, value) { for (const id of [].concat(ids)) this.part(id)[param] = value; return this.update(); }
  addLink(a, b) {
    if (a === b) return { ok: false };
    const L = this.board.links;
    if (L.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) return { ok: false, msg: 'Already connected.' };
    let note = null;
    // One conductor per screw terminal (NEC 110.14(A) unless the terminal is listed for more). If a screw is
    // already taken, splice the new conductor to the one on the screw instead: the pigtail does the rest.
    for (const [s, other] of [[a, b], [b, a]]) {
      const pos = termPos(this.board, s);
      if (pos?.color && ['brass', 'silver', 'green'].includes(pos.color)) {
        const taken = L.find((l) => l.a === s || l.b === s);
        if (taken) {
          const onScrew = taken.a === s ? taken.b : taken.a;
          L.push({ id: 'u' + this.nextLink++, a: onScrew, b: other, fixed: false, pigtail: s });
          note = 'That screw already has a conductor. One conductor per screw, so it’s spliced with a pigtail instead.';
          this.update();
          return { ok: true, note };
        }
      }
    }
    L.push({ id: 'u' + this.nextLink++, a, b, fixed: false });
    this.update();
    return { ok: true, note };
  }
  removeLink(id) {
    const i = this.board.links.findIndex((l) => l.id === id);
    if (i < 0 || this.board.links[i].fixed) return false;
    this.board.links.splice(i, 1);
    this.update();
    return true;
  }
  probe(which, key) { this.board.meter[which] = key; return this.update(); }
  // Turning the dial: take the probes off first (turning it with the probes on a live circuit is how
  // people end up in amps mode across a source).
  mode(m) { const me = this.board.meter; if (me.mode !== m) { me.red = me.black = null; } me.mode = m; return this.update(); }
  clamp(id) { this.board.meter.clamp = id; return this.update(); }
  replaceFuse() { const me = this.board.meter; me.fuseOk = true; me.red = me.black = null; return this.update(); }
  tape(key) {
    const t = this.board.taped, i = t.indexOf(key);
    if (i >= 0) t.splice(i, 1); else t.push(key);
    this.lastGrade = null;
    return this.update();
  }
}

// helpers for task tests
export const probes = (e, a, b) => (e.red === a && e.black === b) || (e.red === b && e.black === a);
export const nearly = (x, want, rel = 0.03) => x !== null && Math.abs(Math.abs(x) - want) <= rel * Math.abs(want);
export const small = (x, lim = 0.1) => x !== null && Math.abs(x) <= lim;
