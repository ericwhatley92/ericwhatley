// world.js: a small evolving ecosystem. Creatures carry three genes (speed, sense range, size).
// Moving fast, seeing far and being big all cost energy every tick; food gives energy; with enough
// energy a creature splits in two and the child's genes mutate a little. Predators eat creatures
// smaller than they can swallow. Nobody chooses the traits: whatever survives and reproduces wins.
// Seeded, so the same seed and settings replay the same history.
import { rng } from '../lab/kit.js';

export const W = 900, H = 560;
export const GENES = {
  speed: { min: 0.4, max: 3.2, start: 1.2, label: 'speed' },
  sense: { min: 15, max: 160, start: 50, label: 'sense range' },
  size: { min: 3, max: 15, start: 6, label: 'size' },
};
const SWALLOW = 10;                              // predators can't eat creatures this big or bigger

export class World {
  constructor(seed, opts = {}) {
    this.seed = seed; this.r = rng(seed);
    this.opts = { food: 1, predators: 0, mutation: 0.1, k0: 0.004, ks: 0.0014, ke: 0.00005, kz: 0.0005, pspeed: 3.4, ...opts };
    this.tick = 0; this.every = 20; this.food = []; this.creatures = []; this.predators = []; this.history = []; this.births = 0; this.nextId = 1;
    for (let i = 0; i < 40; i++) this.spawn({ speed: GENES.speed.start, sense: GENES.sense.start, size: GENES.size.start }, this.r() * W, this.r() * H, 1.2);
    for (let i = 0; i < 120; i++) this.addFood();
    this.setPredators(this.opts.predators);
  }
  gauss() { const u = 1 - this.r(), v = this.r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  addFood() { this.food.push({ x: this.r() * W, y: this.r() * H }); }
  spawn(genes, x, y, energy) {
    this.creatures.push({ id: this.nextId++, x, y, a: this.r() * Math.PI * 2, e: energy, age: 0, g: genes, gen: genes.gen ?? 0 });
  }
  setPredators(n) {
    this.opts.predators = n;
    while (this.predators.length < n) this.predators.push({ x: this.r() * W, y: this.r() * H, a: this.r() * 6.28, rest: 0 });
    this.predators.length = n;
  }
  mutate(g) {
    const out = { gen: (g.gen ?? 0) + 1 };
    for (const [k, def] of Object.entries(GENES)) {
      const span = def.max - def.min;
      out[k] = Math.min(def.max, Math.max(def.min, g[k] + this.gauss() * this.opts.mutation * span * 0.25));
    }
    return out;
  }
  // energy per tick: moving fast is expensive, and more so for big bodies; seeing far costs a little
  cost(g) { return this.opts.k0 + this.opts.ks * g.speed * g.speed + this.opts.ke * g.sense + this.opts.kz * g.size; }

  step() {
    this.tick++;
    // food grows back
    for (let k = this.opts.food * 1.6; k > 0; k--) if (this.r() < Math.min(1, k) && this.food.length < 400) this.addFood();
    const wrap = (o) => { o.x = (o.x + W) % W; o.y = (o.y + H) % H; };
    const d2 = (a, b) => { let dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y); dx = Math.min(dx, W - dx); dy = Math.min(dy, H - dy); return dx * dx + dy * dy; };
    const toward = (a, b) => { let dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > W / 2) dx -= Math.sign(dx) * W; if (Math.abs(dy) > H / 2) dy -= Math.sign(dy) * H; return Math.atan2(dy, dx); };

    // predators: rest after a meal, otherwise chase the nearest swallowable creature they can see
    for (const p of this.predators) {
      if (p.rest > 0) { p.rest--; continue; }
      let best = null, bd = 140 * 140;
      for (const c of this.creatures) { if (c.g.size >= SWALLOW) continue; const d = d2(p, c); if (d < bd) { bd = d; best = c; } }
      p.a = best ? toward(p, best) : p.a + (this.r() - 0.5) * 0.4;
      p.x += Math.cos(p.a) * this.opts.pspeed; p.y += Math.sin(p.a) * this.opts.pspeed; wrap(p);
      if (best && bd < 100) {
        // bigger prey is harder to take down: certain at size 3, impossible at SWALLOW
        const odds = Math.max(0, Math.min(1, (SWALLOW - best.g.size) / (SWALLOW - 3)));
        if (this.r() < odds) { best.dead = 'eaten'; p.rest = 30; } else { p.rest = 20; best.escaped = (best.escaped ?? 0) + 1; }
      }
    }

    const born = [];
    for (const c of this.creatures) {
      if (c.dead) continue;
      const g = c.g, s2 = g.sense * g.sense;
      // flee a predator that can eat you, else go for the nearest food you can sense, else wander
      let threat = null, td = s2;
      if (g.size < SWALLOW) for (const p of this.predators) { const d = d2(c, p); if (d < td) { td = d; threat = p; } }
      if (threat) c.a = toward(threat, c);
      else {
        let best = null, bd = s2;
        for (const f of this.food) { const d = d2(c, f); if (d < bd) { bd = d; best = f; } }
        c.a = best ? toward(c, best) : c.a + (this.r() - 0.5) * 0.5;
      }
      c.x += Math.cos(c.a) * g.speed; c.y += Math.sin(c.a) * g.speed; wrap(c);
      // eat what you touch
      const reach = (g.size + 3) ** 2;
      for (let i = this.food.length - 1; i >= 0; i--) if (d2(c, this.food[i]) < reach) { this.food.splice(i, 1); c.e += 0.55; }
      c.e -= this.cost(g); c.age++;
      if (c.e <= 0) c.dead = 'starved';
      else if (c.age > 4000) c.dead = 'old age';
      else if (c.e > 2.4) { c.e /= 2; born.push([this.mutate(g), c.x + 4, c.y + 4, c.e]); }
    }
    this.creatures = this.creatures.filter((c) => !c.dead);
    for (const b of born) { if (this.creatures.length < 420) { this.spawn(...b); this.births++; } }
    if (!this.creatures.length) this.extinct ??= this.tick;

    if (this.tick % this.every === 0) {
      const n = this.creatures.length || 1, avg = (k) => this.creatures.reduce((a, c) => a + c.g[k], 0) / n;
      this.history.push({ t: this.tick, pop: this.creatures.length, speed: avg('speed'), sense: avg('sense'), size: avg('size') });
      // keep the whole run: when the record gets long, drop every other sample and sample half as often
      if (this.history.length > 600) { this.history = this.history.filter((_, i) => i % 2 === 0); this.every *= 2; }
    }
  }
}
