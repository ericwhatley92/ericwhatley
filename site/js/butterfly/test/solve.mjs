// solve.mjs: brute-force every set of up to `budget` nudges for a level and report balance.
// Run: node site/js/butterfly/test/solve.mjs   (also imported by solver.html in the browser)
import { run, verbIndex } from '../engine.js';
import block from '../levels/block.js';

export function solve(level) {
  const keys = [...verbIndex(level).values()];
  const combos = [];
  const pick = (start, cur, groups) => {
    if (cur.length) combos.push(cur.map((v) => v.key));
    if (cur.length === level.budget) return;
    for (let i = start; i < keys.length; i++) {
      if (groups.has(keys[i].group)) continue;
      pick(i + 1, [...cur, keys[i]], new Set([...groups, keys[i].group]));
    }
  };
  pick(0, [], new Set());

  const goalSolutions = Object.fromEntries(level.goals.map((g) => [g.id, []]));
  const endingCount = {}, finalCount = {}, ruleFired = {};
  for (const c of combos) {
    const r = run(level, c);
    for (const g of r.goalsMet) goalSolutions[g].push(c);
    for (const e of new Set(r.endingIds)) endingCount[e] = (endingCount[e] || 0) + 1;
    finalCount[r.finalEnding] = (finalCount[r.finalEnding] || 0) + 1;
    r.events.forEach((ev, i) => { if (ev.rule && r.touched.has(i)) ruleFired[ev.rule.id] = (ruleFired[ev.rule.id] || 0) + 1; });
  }
  const minSize = (sols) => sols.length ? Math.min(...sols.map((s) => s.length)) : null;
  return {
    combos: combos.length,
    goals: level.goals.map((g) => ({ id: g.id, solutions: goalSolutions[g.id].length, fewest: minSize(goalSolutions[g.id]),
      example: goalSolutions[g.id].sort((a, b) => a.length - b.length)[0] })),
    unreachedEndings: Object.keys(level.endings).filter((e) => e !== level.quietEnding && !endingCount[e]),
    deadRules: level.rules.filter((r) => !r.silent && !r.world && !ruleFired[r.id]).map((r) => r.id),
    finals: Object.entries(finalCount).sort((a, b) => b[1] - a[1]),
    endingCount,
  };
}

if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('solve.mjs')) {
  const rep = solve(block);
  console.log(`combos: ${rep.combos}`);
  for (const g of rep.goals) console.log(`goal ${g.id.padEnd(9)} solutions ${String(g.solutions).padStart(5)}  fewest ${g.fewest}  e.g. ${g.example?.join(' + ')}`);
  console.log('unreached endings:', rep.unreachedEndings.join(', ') || 'none');
  console.log('dead rules:', rep.deadRules.join(', ') || 'none');
  console.log('final events:', rep.finals.map(([k, v]) => `${k} ${v}`).join(' · '));
}
