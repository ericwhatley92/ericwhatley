// cascade.js: a retry storm, simulated in 100 ms ticks. Clients send requests to a service backed by
// a database. When the database slows down, requests wait in its queue; clients time out and retry.
// The database keeps working on requests nobody is waiting for any more, so retries pile up and the
// system can stay broken after the slowdown ends: a metastable failure.
// Backoff with jitter spreads retries out; a circuit breaker stops sending while things are failing.

export const TICK = 0.1;                 // seconds per step
const TIMEOUT = 2.0;                     // a client gives up after this long
const MAX_ATTEMPTS = 4;

export class Cascade {
  constructor({ rate = 80, capacity = 100 } = {}) {
    Object.assign(this, { rate, capacity, baseCapacity: capacity });
    this.t = 0; this.queue = []; this.pending = [];  // pending retries: { at, attempt }
    this.retry = 'immediate';                        // 'none' | 'immediate' | 'backoff'
    this.breaker = false; this.breakerOpenUntil = 0; this.recent = [];
    this.deadlines = false;                          // skip work whose client already gave up
    this.slowUntil = 0;
    this.history = [];                               // { t, offered, good, failed, queue, open }
    this.carry = 0;
  }

  slowDown(seconds = 10, factor = 0.35) { this.slowUntil = this.t + seconds; this.slowFactor = factor; }

  step() {
    this.t += TICK;
    const cap = (this.t < this.slowUntil ? this.baseCapacity * this.slowFactor : this.baseCapacity) * TICK;
    // new requests, plus retries that are due
    const arrivals = [];
    this.carry += this.rate * TICK;
    while (this.carry >= 1) { arrivals.push({ attempt: 1 }); this.carry -= 1; }
    const due = this.pending.filter((p) => p.at <= this.t);
    this.pending = this.pending.filter((p) => p.at > this.t);
    arrivals.push(...due);

    const open = this.breaker && this.t < this.breakerOpenUntil;
    let failed = 0, good = 0, shed = 0;
    const offered = arrivals.length;
    for (const r of arrivals) {
      if (open) { shed++; continue; }                   // fail fast: nothing reaches the database
      this.queue.push({ born: this.t, attempt: r.attempt });
    }
    // clients whose request has waited too long give up (the request stays queued: wasted work later)
    for (const r of this.queue) {
      if (!r.gaveUp && this.t - r.born > TIMEOUT) {
        r.gaveUp = true; failed++;
        if (this.retry !== 'none' && r.attempt < MAX_ATTEMPTS) {
          const wait = this.retry === 'immediate' ? 0 : Math.min(8, 0.5 * 2 ** (r.attempt - 1)) * (0.5 + Math.random());
          this.pending.push({ at: this.t + wait, attempt: r.attempt + 1 });
        }
      }
    }
    // the database works through its queue, first come first served, whether or not anyone still cares
    let budget = cap;
    while (budget >= 1 && this.queue.length) {
      const r = this.queue.shift();
      if (this.deadlines && r.gaveUp) continue;               // nobody is waiting: drop it for free
      budget--;
      if (!r.gaveUp) good++;
    }
    // a circuit breaker watches real calls over the last second: if more than half failed, it opens
    // for 3 s. While open it judges nothing; when it closes it starts with a fresh window (half-open).
    if (open) this.recent = [];
    else {
      this.recent.push({ good, failed }); if (this.recent.length > 10) this.recent.shift();
      const g = this.recent.reduce((a, x) => a + x.good, 0), f = this.recent.reduce((a, x) => a + x.failed, 0);
      if (this.breaker && f > 10 && f / (f + g) > 0.5) this.breakerOpenUntil = this.t + 3;
    }
    // load shedding of last resort: drop requests a client has already abandoned for a long time
    if (this.queue.length > 4000) this.queue.splice(0, this.queue.length - 4000);

    this.history.push({ t: this.t, offered: offered / TICK, good: good / TICK, failed: (failed + shed) / TICK, queue: this.queue.length, open: this.breaker && this.t < this.breakerOpenUntil, slow: this.t < this.slowUntil });
    if (this.history.length > 600) this.history.shift();
  }
}
