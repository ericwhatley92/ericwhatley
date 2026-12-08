// model.js: the math behind /tech-debt. Each debt item has a principal (hours to fix it today),
// interest (hours it costs the team every sprint it stays), and growth (how fast both get worse as
// more code is built on top of it). Strategies differ only in when the principal gets paid.

export const DEFAULTS = {
  horizon: 26, capacity: 200, later: 13, pct: 10,
  items: [
    { name: 'Manual deploy steps', fix: 40, interest: 6, growth: 2 },
    { name: 'Flaky test suite', fix: 24, interest: 5, growth: 3 },
    { name: 'Copy-pasted auth checks', fix: 60, interest: 3, growth: 5 },
    { name: 'Old logging library', fix: 16, interest: 1, growth: 0 },
    { name: 'Unowned cron job', fix: 8, interest: 0.5, growth: 0 },
    { name: 'Giant shared config file', fix: 120, interest: 2, growth: 1 },
  ],
};

const g = (it) => 1 + (it.growth || 0) / 100;
export const interestAt = (it, t) => it.interest * g(it) ** t;
export const fixAt = (it, t) => it.fix * g(it) ** t;

// sprint at which paying now has paid for itself (cumulative interest avoided ≥ the fix cost), or null
export function breakEven(it, max = 520) {
  let saved = 0;
  for (let t = 0; t < max; t++) { saved += interestAt(it, t); if (saved >= it.fix) return t + 1; }
  return null;
}

// each strategy returns the hours spent per sprint (interest + paydown), cumulative, and interest alone
export function simulate(state) {
  const { horizon: H, capacity: C, items } = state;
  const later = Math.min(state.later, H - 1), budget = (state.pct / 100) * C;
  const run = (perSprint) => {
    const spent = [], interest = [], cum = [];
    let total = 0;
    for (let t = 0; t < H; t++) { const r = perSprint(t); spent.push(r.spent); interest.push(r.interest); total += r.spent; cum.push(total); }
    return { spent, interest, cum, total };
  };
  const sum = (f) => items.reduce((s, it) => s + f(it), 0);

  const never = run((t) => { const i = sum((it) => interestAt(it, t)); return { spent: i, interest: i }; });
  const now = run((t) => ({ spent: t === 0 ? sum((it) => it.fix) : 0, interest: 0 }));
  const lateRun = run((t) => {
    if (t < later) { const i = sum((it) => interestAt(it, t)); return { spent: i, interest: i }; }
    return { spent: t === later ? sum((it) => fixAt(it, t)) : 0, interest: 0 };
  });

  // a steady budget: each sprint, put pct% of capacity into the item with the best return
  // (interest saved per hour of fixing), until everything is paid
  const left = items.map((it) => ({ it, frac: 1 })); // fraction of the (growing) fix still to do
  const paidAt = new Array(items.length).fill(null);
  const steady = run((t) => {
    let i = 0;
    for (const l of left) if (l.frac > 0) i += interestAt(l.it, t);
    let b = budget, used = 0;
    const order = left.map((l, k) => ({ l, k })).filter(({ l }) => l.frac > 0)
      .sort((a, z) => interestAt(z.l.it, t) / fixAt(z.l.it, t) - interestAt(a.l.it, t) / fixAt(a.l.it, t));
    for (const { l, k } of order) {
      if (b <= 0) break;
      const need = l.frac * fixAt(l.it, t), take = Math.min(b, need);
      l.frac -= take / fixAt(l.it, t); b -= take; used += take;
      if (l.frac <= 1e-9) { l.frac = 0; paidAt[k] = t; }
    }
    return { spent: i + used, interest: i };
  });
  steady.paidAt = paidAt;

  // pay now only what pays for itself within the horizon; carry the rest on purpose
  const worth = items.map((it) => { const b = breakEven(it); return b != null && b <= H; });
  const smart = run((t) => {
    const i = items.reduce((s, it, k) => s + (worth[k] ? 0 : interestAt(it, t)), 0);
    return { spent: i + (t === 0 ? items.reduce((s, it, k) => s + (worth[k] ? it.fix : 0), 0) : 0), interest: i };
  });
  smart.worth = worth;
  return { never, now, later: lateRun, steady, smart, H, C };
}

// share state in the URL fragment: it never leaves the browser (fragments aren't sent to servers)
export function encode(state) {
  const s = JSON.stringify({ h: state.horizon, c: state.capacity, l: state.later, p: state.pct, i: state.items.map((x) => [x.name, x.fix, x.interest, x.growth]) });
  return btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode(str) {
  try {
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
    if (!Array.isArray(o.i)) return null;
    return {
      horizon: num(o.h, 4, 104, 26), capacity: num(o.c, 1, 100000, 300), later: num(o.l, 1, 103, 13), pct: num(o.p, 0, 100, 15),
      items: o.i.slice(0, 30).map((r) => ({ name: String(r[0] ?? '').slice(0, 60), fix: num(r[1], 0, 1e5, 0), interest: num(r[2], 0, 1e4, 0), growth: num(r[3], 0, 20, 0) })),
    };
  } catch { return null; }
}
