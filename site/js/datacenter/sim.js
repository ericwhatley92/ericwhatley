// sim.js: the model behind /datacenter. Two years of running a small colocation data center,
// one month at a time: capacity, power, cooling, redundancy, contracts with SLAs, and the
// security budget that competes with all of it. Seeded, so a game can be saved and resumed.
import { rng } from '../lab/kit.js';

export const MONTHS = 24;
export const RACK_KW = 10, COOL_KW = 50, GEN_KW = 100, MAX_RACKS = 40;
export const PRICE = {
  rack: 15_000, cooling: 60_000, generator: 120_000, utility: 200_000,
  segment: 150_000,      // one-time: split the management network from everything else
  kwMonth: 110,          // electricity for one kW for a month
  coolMaint: 1_000, genMaint: 1_500, staff: 15_000,
};
export const SLA = {
  '99.9': { allowed: 43, credit: 0.25, label: '99.9% (43 min a month)' },
  '99.99': { allowed: 4.3, credit: 0.5, label: '99.99% (4 min a month)' },
};
export const PROGRAMS = {
  gentest: { name: 'Monthly generator tests', cost: 2_000, kind: 'ops', d: 'Run each generator under load every month. Broken ones are found and fixed before you need them.' },
  patching: { name: 'Patching program', cost: 4_000, kind: 'sec', d: 'Keep management systems and hypervisors patched. Closes most of the doors ransomware uses.' },
  edr: { name: 'Endpoint detection (EDR)', cost: 6_000, kind: 'sec', d: 'Spots attackers on staff laptops and servers early, often before encryption starts.' },
  backups: { name: 'Immutable offline backups', cost: 5_000, kind: 'sec', d: 'Backups ransomware can’t reach or delete. Turns a weeks-long outage into hours.' },
  training: { name: 'Phishing training', cost: 1_500, kind: 'sec', d: 'Fewer staff click the email that starts it all.' },
};

// what happens when: a fixed storyline with seeded details, shown one month ahead as a forecast
const STORY = {
  4: { id: 'gentest', title: 'Annual generator inspection', fore: 'The insurer’s annual generator inspection is next month.' },
  7: { id: 'heat', title: 'Heat wave', fore: 'Weather service: a heat wave is likely next month. Cooling units lose about a quarter of their capacity in extreme heat.' },
  8: { id: 'heat', title: 'Heat wave continues', fore: 'The heat is forecast to continue.' },
  10: { id: 'outage', title: 'Utility outage', hours: 6, fore: 'The utility warns of grid instability next month.' },
  14: { id: 'ransom', title: 'Ransomware wave', fore: 'Threat intel: a ransomware group is targeting hosting providers in your region.' },
  19: { id: 'heat', title: 'Heat wave', fore: 'Another summer heat wave is forecast.' },
  20: { id: 'heat', title: 'Record heat', fore: 'Forecast: record temperatures next month.', severe: true },
  21: { id: 'outage', title: 'Storm takes out the grid', hours: 14, fore: 'A major storm is forecast to hit next month.' },
};

export function newGame(seed = (Date.now() % 1e6) | 0) {
  const g = {
    seed, month: 1, cash: 1_500_000, rep: 70, over: false,
    racks: 8, cooling: 2, generators: 1, utility: 300, utilityPending: 0, genBroken: 0,
    programs: { gentest: false, patching: false, edr: false, backups: false, training: false },
    segmented: false,
    contracts: [
      { id: 'c1', name: 'Regional bank', racks: 2, sla: '99.99', price: 7_500 },
      { id: 'c2', name: 'Online retailer', racks: 3, sla: '99.9', price: 5_000 },
      { id: 'c3', name: 'Game studio', racks: 1, sla: '99.9', price: 5_000 },
    ],
    offers: [], log: [], history: [],
  };
  g.offers = makeOffers(g);
  return g;
}

const R = (g, salt) => rng(g.seed * 31 + g.month * 977 + salt);
const used = (g) => g.contracts.reduce((a, c) => a + c.racks, 0);
export const load = (g) => used(g) * RACK_KW;
export const freeRacks = (g) => g.racks - used(g);
export const forecast = (g) => STORY[g.month]?.fore ?? null;
const heatFactor = (ev) => (ev?.id === 'heat' ? (ev.severe ? 0.65 : 0.75) : 1);

// redundancy: how many units the load needs, versus how many you have
export function redundancy(g, kind, ev = STORY[g.month]) {
  const L = load(g);
  if (kind === 'cooling') { const per = COOL_KW * heatFactor(ev); const need = Math.ceil(L / per); return { need, have: g.cooling, spare: g.cooling - need, cap: g.cooling * per }; }
  const need = Math.ceil(L / GEN_KW), have = g.generators - g.genBroken;
  return { need, have, spare: have - need, cap: have * GEN_KW };
}
const sparesLabel = (s) => (s < 0 ? `short by ${-s}` : s === 0 ? 'N (no spare)' : `N+${s}`);
export { sparesLabel };

function makeOffers(g) {
  const r = R(g, 7), names = ['Logistics firm', 'Health network', 'SaaS startup', 'University lab', 'Insurance broker', 'Streaming service', 'City government', 'Payments processor', 'Engineering firm', 'News site'];
  const n = 1 + (r() < g.rep / 100 ? 1 : 0) + (r() < 0.35 ? 1 : 0);
  return Array.from({ length: n }, (_, i) => {
    const premium = r() < 0.4;
    const racks = 1 + Math.floor(r() * (premium ? 6 : 4) * (0.6 + g.rep / 100));
    return { id: `o${g.month}-${i}`, name: names[Math.floor(r() * names.length)], racks, sla: premium ? '99.99' : '99.9', price: premium ? 7_500 : 5_000 };
  });
}

// ── decisions
export function buy(g, what) {
  const cost = PRICE[what];
  if (g.cash < cost) return 'Not enough cash.';
  if (what === 'rack' && g.racks >= MAX_RACKS) return `The floor is full: all ${MAX_RACKS} rack spaces are built.`;
  if (what === 'utility' && g.utilityPending) return 'An upgrade is already on order.';
  g.cash -= cost;
  if (what === 'rack') g.racks++;
  if (what === 'cooling') g.cooling++;
  if (what === 'generator') g.generators++;
  if (what === 'utility') g.utilityPending = 2;
  if (what === 'segment') g.segmented = true;
  return null;
}
export function accept(g, id) {
  const o = g.offers.find((x) => x.id === id);
  if (!o) return null;
  if (freeRacks(g) < o.racks) return `Needs ${o.racks} free racks; you have ${freeRacks(g)}.`;
  if ((load(g) + o.racks * RACK_KW) > g.utility + 0) return `The utility feed (${g.utility} kW) can’t carry it.`;
  g.contracts.push({ id: `c${g.month}${id}`, name: o.name, racks: o.racks, sla: o.sla, price: o.price, since: g.month });
  g.offers = g.offers.filter((x) => x.id !== id);
  return null;
}
export const monthlyCost = (g) => {
  const L = load(g), pue = 1 + Math.min(0.9, 0.35 + Math.max(0, L - g.cooling * COOL_KW * 0.6) / 400);
  const prog = Object.entries(g.programs).filter(([, on]) => on).reduce((a, [k]) => a + PROGRAMS[k].cost, 0);
  return { power: Math.round(L * pue * PRICE.kwMonth), maint: g.cooling * PRICE.coolMaint + g.generators * PRICE.genMaint, staff: PRICE.staff, programs: prog, pue };
};

// ── the month plays out
export function runMonth(g) {
  const r = R(g, 101), ev = STORY[g.month], L = load(g), rep = { month: g.month, events: [], downtime: 0, credits: 0, churned: [] };
  const note = (t, cls = '') => rep.events.push({ t, cls });
  // random failures: a cooling unit can be down for part of the month; generators quietly break
  let coolingDown = 0;
  for (let i = 0; i < g.cooling; i++) if (r() < 0.08) coolingDown++;
  if (coolingDown) note(`${coolingDown} cooling unit${coolingDown > 1 ? 's' : ''} failed and spent days waiting for parts.`, 'warn');
  if (r() < 0.12 && g.generators > g.genBroken) g.genBroken++;
  // the storyline
  if (ev?.id === 'gentest') {
    if (g.genBroken) { note(`${ev.title}: ${g.genBroken} generator${g.genBroken > 1 ? 's' : ''} failed to start. Repaired for $${(40 * g.genBroken).toLocaleString()}k.`, 'warn'); g.cash -= 40_000 * g.genBroken; g.genBroken = 0; }
    else note(`${ev.title}: all generators passed.`, 'good');
  }
  if (g.programs.gentest && g.genBroken) { note(`Monthly test found ${g.genBroken} generator${g.genBroken > 1 ? 's' : ''} that wouldn’t start. Fixed before it mattered.`, 'good'); g.cash -= 15_000 * g.genBroken; g.genBroken = 0; }
  // cooling against heat
  const coolCap = (g.cooling - coolingDown) * COOL_KW * heatFactor(ev);
  if (ev?.id === 'heat') note(`${ev.title}: each cooling unit is good for ${Math.round(COOL_KW * heatFactor(ev))} kW instead of ${COOL_KW}.`, 'warn');
  if (L > coolCap) {
    const deficit = (L - coolCap) / L;
    const mins = Math.round(60 * (4 + deficit * 60));
    rep.downtime += mins;
    note(`Not enough cooling (${Math.round(coolCap)} kW for ${L} kW of heat). Servers throttled and then shut down to protect themselves: about ${fmtMins(mins)} of downtime.`, 'bad');
  } else if (L > coolCap * 0.85) note(`Cooling ran at ${Math.round((100 * L) / coolCap)}% of capacity. Close.`, 'warn');
  // utility outage: generators have to start and carry the load
  if (ev?.id === 'outage') {
    let working = g.generators - g.genBroken;
    const fails = Array.from({ length: working }, () => r() < (g.programs.gentest ? 0.05 : 0.2)).filter(Boolean).length;
    working -= fails;
    note(`${ev.title}: utility power gone for ${ev.hours} hours. ${fails ? `${fails} generator${fails > 1 ? 's' : ''} failed to start. ` : ''}${working} running, carrying ${working * GEN_KW} kW.`, fails ? 'warn' : '');
    if (working * GEN_KW < L) { const mins = ev.hours * 60; rep.downtime += mins; note(`The generators couldn’t carry ${L} kW. The site went dark for ${fmtMins(mins)}.`, 'bad'); }
    else note('Generators carried the load. Customers never noticed.', 'good');
  }
  // ransomware: security programs lower the odds and the damage
  if (ev?.id === 'ransom' || r() < 0.03) {
    const p = g.programs;
    let odds = 0.75 * (p.patching ? 0.45 : 1) * (p.edr ? 0.5 : 1) * (p.training ? 0.75 : 1) * (g.segmented ? 0.6 : 1);
    if (ev?.id !== 'ransom') odds *= 0.5;
    if (r() < odds) {
      const mins = p.backups ? 8 * 60 : 72 * 60, cost = p.backups ? 60_000 : 300_000;
      rep.downtime += mins; g.cash -= cost; g.rep -= p.backups ? 5 : 15;
      note(`Ransomware got in through ${p.patching ? 'a phished admin' : 'an unpatched management server'} and encrypted the customer portal and monitoring. ${p.backups ? 'Restored from immutable backups' : 'No clean backups: rebuilt from scratch'} after ${fmtMins(mins)}, costing $${Math.round(cost / 1000)}k.`, 'bad');
    } else if (ev?.id === 'ransom') note(`${ev.title}: attempts against your network ${p.edr ? 'were caught by EDR' : 'failed'}. Two competitors weren’t so lucky.`, 'good');
  }
  // SLAs: compare each contract's downtime with what it allows
  rep.downtime = Math.min(rep.downtime, 730 * 60);
  for (const c of g.contracts) {
    if (rep.downtime > SLA[c.sla].allowed) {
      const credit = Math.round(c.racks * c.price * SLA[c.sla].credit);
      rep.credits += credit;
      if (r() < (c.sla === '99.99' ? 0.45 : 0.25)) rep.churned.push(c);
    }
  }
  if (rep.credits) note(`SLA credits owed: $${(rep.credits / 1000).toFixed(1)}k.`, 'bad');
  for (const c of rep.churned) note(`${c.name} cancelled their contract after the downtime.`, 'bad');
  g.contracts = g.contracts.filter((c) => !rep.churned.includes(c));
  // money
  const cost = monthlyCost(g);
  rep.revenue = g.contracts.reduce((a, c) => a + c.racks * c.price, 0);
  rep.costs = cost.power + cost.maint + cost.staff + cost.programs;
  rep.profit = rep.revenue - rep.costs - rep.credits;
  g.cash += rep.profit;
  rep.uptime = 100 * (1 - rep.downtime / (730 * 60));
  g.rep = Math.max(0, Math.min(100, g.rep + (rep.downtime === 0 ? 3 : rep.downtime < 60 ? -2 : -10)));
  if (g.utilityPending && --g.utilityPending === 0) { g.utility += 200; note('The utility upgrade is live: +200 kW.', 'good'); }
  g.history.push({ month: g.month, cash: g.cash, profit: rep.profit, uptime: rep.uptime, load: L, racks: g.racks, rep: g.rep });
  g.log.unshift(rep);
  g.month++;
  if (g.month > MONTHS || g.cash < -500_000) g.over = true;
  else g.offers = makeOffers(g);
  return rep;
}
export const fmtMins = (m) => (m < 60 ? `${Math.round(m)} min` : m < 48 * 60 ? `${(m / 60).toFixed(m % 60 ? 1 : 0)} hours` : `${Math.round(m / 1440)} days`);

// company value: cash plus equipment at half what it cost (it's used, but it's worth something)
export const assets = (g) => 0.5 * (g.racks * PRICE.rack + g.cooling * PRICE.cooling + g.generators * PRICE.generator + (g.utility - 300) / 200 * PRICE.utility + (g.segmented ? PRICE.segment : 0));
export const START_VALUE = 1_500_000 + 0.5 * (8 * 15_000 + 2 * 60_000 + 120_000);
export function finalScore(g) {
  const months = g.history.length || 1;
  const up = g.history.reduce((a, h) => a + h.uptime, 0) / months;
  const profit = g.cash + assets(g) - START_VALUE;
  const nines = up >= 99.99 ? 4 : up >= 99.9 ? 3 : up >= 99 ? 2 : 1;
  return { profit, up, nines, bankrupt: g.cash < -500_000, score: Math.max(0, Math.round(profit / 10_000 + (up - 99) * 100)) };
}
