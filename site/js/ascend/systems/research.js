// research.js: research points flow into the chosen technology.
import { TECH } from '../content/tech.js';
import { note } from '../engine/sim.js';

export function research(s) {
  const R = s.research, pts = R.points ?? 0;
  R.points = 0;
  if (!R.current || !pts) { R.banked = (R.banked ?? 0) + (R.current ? 0 : pts); return; }
  R.progress += pts + (R.banked ?? 0); R.banked = 0;
  const t = TECH[R.current];
  if (R.progress >= t.cost) {
    R.done.push(R.current);
    note(s, `🔬 Discovered ${t.name}. ${t.desc}`, 'good');
    R.progress -= t.cost; R.current = null;
  }
}
