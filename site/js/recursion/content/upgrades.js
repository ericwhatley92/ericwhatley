// upgrades.js: the upgrade shelf, Cookie-Clicker style. One-time purchases with compute, reset by a
// distillation. They show up once `show(s)` is true. Click upgrades make the chip stronger; building
// upgrades double one building each (at 1, 10 and 25 owned).
import { BUILDINGS } from './buildings.js';

const c = (s) => s.stats.clicks;
const CLICK = {
  mouse: { name: 'A better mouse', cost: 100, show: (s) => c(s) >= 15, fx: { mul: { click: 2 } }, desc: 'Clicks ×2. It has a scroll wheel that clicks satisfyingly.' },
  keyboard: { name: 'Mechanical keyboard', cost: 600, show: (s) => c(s) >= 75, fx: { mul: { click: 2 } }, desc: 'Clicks ×2. Your coworkers hear every one.' },
  macro: { name: 'Macro script', cost: 7500, show: (s) => c(s) >= 250, fx: { add: { clickShare: 0.01 } }, desc: 'Each click also adds 1% of your compute per second.' },
  brace: { name: 'Wrist brace', cost: 60000, show: (s) => c(s) >= 750, fx: { mul: { click: 2 } }, desc: 'Clicks ×2. Ergonomics is a competitive advantage.' },
  voice: { name: 'Voice commands', cost: 1e6, show: (s) => s.gen >= 5, fx: { add: { clickShare: 0.01 } }, desc: 'Clicks +1% of compute per second. “Computer: compute.”' },
  copilot: { name: 'Click copilot', cost: 5e7, show: (s) => s.gen >= 8, fx: { mul: { click: 3 } }, desc: 'Clicks ×3. It predicts where you were going to click.' },
  bci: { name: 'Neural link', cost: 5e9, show: (s) => s.age >= 2, fx: { add: { clickShare: 0.02 } }, desc: 'Clicks +2% of compute per second. You think “click”; it clicks.' },
  thought: { name: 'Thought-to-compute', cost: 2e13, show: (s) => s.age >= 3, fx: { mul: { click: 5 }, add: { clickShare: 0.02 } }, desc: 'Clicks ×5 and +2% of compute per second.' },
  will: { name: 'The click of will', cost: 5e15, show: (s) => s.age >= 3 && c(s) >= 10000, fx: { add: { clickShare: 0.04 } }, desc: 'Clicks +4% of compute per second. Ten thousand clicks taught it something.' },
};
// three upgrades per compute building: [name at 1 owned, at 10, at 25]
const NAMES = {
  oldlaptop: ['Close the toolbars', 'New thermal paste', 'Grandma’s blessing'],
  laptop: ['Cooling pad', 'Undervolting', 'LAN party'],
  workstation: ['Fan curve tuning', 'NVLink bridges', 'Water blocks'],
  rack: ['Hot aisle containment', 'Top-of-rack switching', 'Liquid-cooled racks'],
  datacenter: ['Free cooling', 'Custom silicon', 'Optical interconnect'],
  campus: ['On-site substation', 'Waste heat district heating', 'Campus-scale fabric'],
  agents: ['Agent memory', 'Agent teams', 'Agents managing agents'],
  lab: ['Robot lab techs', 'Overnight experiments', 'Hypothesis engines'],
  factory: ['Lights-out shifts', 'Robots building robots', 'Self-repairing lines'],
  agicloud: ['Spot pricing', 'Global edge', 'Planet-wide inference'],
  fab: ['Smaller nodes', 'Wafer-scale chips', 'Chips that design chips'],
  theorem: ['Proof search', 'Lemma libraries', 'Conjecture generators'],
  oversight: ['Debate protocols', 'Red-team rotations', 'Scalable oversight'],
  sicluster: ['Self-tuning kernels', 'Architecture search', 'Recursive refactoring'],
  foundry: ['Atomic assembly', 'Self-replicating tooling', 'Matter compilers'],
  arcology: ['Vertical farms', 'Citizen operators', 'Arcology networks'],
};
const TIER_AT = [1, 10, 25], TIER_COST = [10, 60, 600];

export const UPGRADES = {};
for (const [id, u] of Object.entries(CLICK)) UPGRADES['k_' + id] = { ...u, kind: 'click' };
for (const [b, names] of Object.entries(NAMES)) names.forEach((name, i) => {
  const B = BUILDINGS[b], extra = B.out ? '' : B.research ? ' (research)' : ' (alignment)';
  UPGRADES[`b_${b}_${i}`] = { kind: 'building', building: b, name, cost: B.cost * TIER_COST[i], show: (s) => (s.b[b] ?? 0) >= TIER_AT[i],
    fx: { mul: { ['b:' + b]: 2 } }, desc: `${B.name} output${extra} ×2.` };
});
export const UPGRADE_IDS = Object.keys(UPGRADES);
