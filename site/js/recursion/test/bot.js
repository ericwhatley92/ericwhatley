// bot.js: a scripted player for balance checks. It uses only the engine's commands, like the page.
// run(seed, seconds, plan) plays from a new game (or plan.state) and records when milestones happen.
//   (await import('/js/recursion/test/bot.js')).run(1, 7200, { cps: 3 }).text
import * as S from '../engine/sim.js';
import { TECH, TECH_IDS, techNeed } from '../content/tech.js';
import { EVENTS } from '../content/events.js';
import { UPGRADES } from '../content/upgrades.js';
import { NODES } from '../content/tree.js';
import { UNODE_IDS } from '../content/multiverse.js';

export const REASONABLE = { cps: 3, power: true, gas: true, research: true, train: true, pickEvent: 'best', sparks: true, upgrades: true };
export const NEGLECT_POWER = { ...REASONABLE, power: false };
export const IDLE = { ...REASONABLE, cps: 0, sparks: false };
// closer to people than REASONABLE's nonstop 3 clicks a second and instant buying:
// ENGAGED clicks hard for 15 minutes, then now and then (one every 2 s), and acts every 5 s;
// CASUAL clicks for 5 minutes, then leaves it running and checks in once a minute, missing sparks
export const ENGAGED = { ...REASONABLE, cps: (t) => (t < 900 ? 3 : 0.5), every: 5 };
export const CASUAL = { ...REASONABLE, cps: (t) => (t < 300 ? 3 : 0), every: 60, sparks: false };
// a player who distills when the gain at least matches what they have, and fills the trees in order
export const TREE_ORDER = ['c1', 'i1', 'n1', 'h1', 't1', 'c2', 'i2', 'n2', 'h2', 'c3', 'i3', 't2', 'n3', 'h3', 'c4', 'i4', 'n4', 'h4', 't3', 't4'];
export const PRESTIGE = { ...REASONABLE, distillWhen: (s, k) => k >= Math.max(3, s.prestige.knowledgeAll * 0.5), tree: [...TREE_ORDER, 'c5', 'n5', 'i5', 'h5'],
  sing: true, xtree: ['x1', 'x2', 'x3', 'x4', 'x5'] };
// goes through The Singularity when it would at least half again the Shards earned; once in orbit, it
// holds out for the Ring (or for doubling its Shards)
// With the Ring complete it holds out for The Solar Mind and a Great Migration (a Singularity would cost
// the Ring and the worlds; in the bot's runs Shards grow ×5 a cycle, so "wait for 4×" never waited)
export const singWhen = (s, g) => (s.prestige.ring >= 5 ? false
  : s.age >= 4 || s.prestige.ring > 0 ? g >= Math.max(1, s.prestige.shardsAll) : g >= Math.max(1, s.prestige.shardsAll * 0.5));
export const FTREE = ['f1', 'f2', 'f3', 'f4', 'f5'];
// ── tree builds (T6 of docs/recursion/done/RECURSION-TREE-PLAN.md). Each is PRESTIGE with a different order; the rest of
// the old chains follow, so every build ends up owning the spine. 'greedy' tries every node it can buy and
// takes the most compute per Knowledge (the log of the gain ÷ the price), the cheapest if none adds compute.
const REST = [...TREE_ORDER, 'c5', 'n5', 'i5', 'h5'];
export const BUILDS = {
  clicker: ['c1', 'c_crit', 'i1', 'n1', 'h1', 't1', 'c2', 'c_combo', 'c_feed', 'c3', 'c_tier', 'c4', 'c_k1', 'c_rack', 'c_tier2'],
  industrialist: ['n1', 'n_bulk', 'c1', 'i1', 'h1', 't1', 'n2', 'n_solar', 'n_grid', 'c2', 'c3', 'b_cn', 'n3', 'n_spare', 'n_fab', 'n4', 'n_k1', 'b_nh'],
  researcher: ['i1', 'i_lit', 'c1', 'n1', 'h1', 't1', 'i2', 'i_assist', 'i_eureka', 'i3', 'i_scale', 'c2', 'c3', 'b_ic', 'i4', 'i_lab', 'i_k2'],
  idler: ['t1', 't_sprint', 'c1', 'i1', 'n1', 'h1', 't2', 't_back', 't_sprint2', 't_patient', 't_bloom', 'c2', 'c3', 't3', 'b_ti', 't4', 't_k2'],
};
export const XBUILD = ['x1', 'x2', 'x_inst2', 'x3', 'x_kit', 'x_comp', 'x4', 'x_k1', 'x_mat', 'x_fail', 'x_settle', 'x_ring', 'x_drone', 'x_lag', 'x_gen5', 'x5', 'x_swarm', 'x_star', 'x_probe', 'x_bh', 'x_gal', 'x_hive', 'x_sim'];
// the Legacy order: memory first (grants, Shards, the wall), then what carries the Ring and shells, then stars
export const FBUILD = ['f1', 'f_grant', 'f2', 'f_shard', 'f_wall', 'f3', 'f_ring', 'f_swarm', 'f4', 'f_k1', 'f_hive', 'f_layer', 'f_star', 'f_bh', 'f_yards', 'f_sim', 'f_gal', 'f_depth', 'f5'];
export const treePlan = (name) => (name === 'old' ? PRESTIGE
  : { ...PRESTIGE, tree: name === 'greedy' ? 'greedy' : [...BUILDS[name], ...REST], xtree: XBUILD, ftree: FBUILD });
export function greedyBuy(s, cur = 'knowledge', skip = []) {
  // rank everything buyable once, buy down the list, and look again (up to three passes: a bought node can open others)
  for (let pass = 0; pass < 3; pass++) {
    const can = Object.keys(NODES).filter((id) => (NODES[id].cur ?? 'knowledge') === cur && !skip.includes(id) && !S.nodeNeed(s, id));
    if (!can.length) return;
    const base = S.rates(s).compute + 1e-30, P = s.prestige, val = {};
    for (const id of can) {
      const had = P.tree.includes(id), lv = P.lv[id];
      if (!had) P.tree.push(id);
      if (NODES[id].repeat) P.lv[id] = (lv ?? 0) + 1;
      s.t += 1e-9;   // the modifier cache keys on time
      const v = Math.log(Math.max(1e-30, S.rates(s).compute) / base) / S.nodeCost(s, id);
      if (!had) P.tree.pop();
      if (NODES[id].repeat) { if (lv === undefined) delete P.lv[id]; else P.lv[id] = lv; }
      s.t += 1e-9;
      val[id] = v > 1e-6 ? v : -S.nodeCost(s, id);   // nothing adds compute now: the cheapest first
    }
    let bought = 0;
    for (const id of can.sort((a, b) => val[b] - val[a])) for (let k = 0; k < (NODES[id].repeat ? 20 : 1); k++) { if (S.treeBuy(s, id)) break; bought++; }
    if (!bought) return;
  }
}
const buyTree = (s, plan) => { if (plan.tree === 'greedy') greedyBuy(s, 'knowledge', plan.skip); else if (plan.tree) for (let pass = 0; pass < 20; pass++) for (const id of plan.tree) S.treeBuy(s, id); };

const MARKS = {
  rack: (s) => (s.b.rack ?? 0) >= 1, dc: (s) => (s.b.datacenter ?? 0) >= 1, campus: (s) => (s.b.campus ?? 0) >= 1,
  gen1: (s) => s.gen >= 1, gen4: (s) => s.gen >= 4, gen8: (s) => s.gen >= 8, age2: (s) => s.age >= 2,
  know1: (s) => S.knowledgeTotal(s) >= 1, know10: (s) => S.knowledgeTotal(s) >= 10, lab10: (s) => (s.b.lab ?? 0) >= 10,
  crisis: (s) => s.events.done.includes('automation'), age3: (s) => s.age >= 3, asi: (s) => s.tech.includes('asi'), won: (s) => s.won,
  sing1: (s) => s.prestige.sings >= 1, sing2: (s) => s.prestige.sings >= 2, age4: (s) => s.age >= 4,
  ring1: (s) => s.prestige.ring >= 1, ring5: (s) => s.prestige.ring >= 5, age5: (s) => s.age >= 5, mars: (s) => s.settled.includes('mars'),
  worlds4: (s) => s.settled.length >= 4, solar: (s) => s.tech.includes('solarmind'), age6: (s) => s.age >= 6, halfsun: (s) => s.prestige.swarm >= 21, layers4: (s) => s.prestige.layers >= 4, stellarmind: (s) => s.tech.includes('stellarmind'), age7: (s) => s.age >= 7, bhhot: (s) => s.ach.includes('bhhot'), sys1e6: (s) => s.prestige.systems >= 1e6, billion: (s) => s.prestige.systems >= 1e9, galmind: (s) => s.tech.includes('galmind'), age8: (s) => s.age >= 8, gal5: (s) => s.prestige.reached.length >= 5, gal10: (s) => s.prestige.reached.length >= 10, localmind: (s) => s.tech.includes('localmind'), mig1: (s) => s.prestige.migrations >= 1, mig2: (s) => s.prestige.migrations >= 2,
};
// a choice the bot likes: the first open one that doesn't cost more than 10 trust when trust is low
function pickChoice(s, plan) {
  const ev = EVENTS[s.events.active];
  const open = ev.choices.map((c, i) => i).filter((i) => !S.choiceNeed(s, s.events.active, i));
  if (plan.pickEvent === 'first') return open[0];
  const score = (i) => { const fx = ev.choices[i].fx; return (fx.trust ?? 0) * (s.trust < 45 ? 2 : 0.5) + (fx.mods ?? []).reduce((a, m) => a + (m.key === 'compute' ? (m.mul - 1) * 40 : 0), 0) - (fx.lose?.capital ?? 0) * 10; };
  return open.sort((a, b) => score(b) - score(a))[0];
}

export function run(seed = 1, seconds = 3600, plan = REASONABLE) {
  const s = plan.state ?? S.newState(seed);
  const at = plan.at ?? {}, log = plan.log ?? [];   // pass at, log and t0 to continue a run in chunks
  const t0 = plan.t0 ?? s.playT;
  for (let sec = 0; sec < seconds; sec++) {
    for (let i = 0; i < 10; i++) S.step(s, S.STEP);
    // clicks per second: a number, or a function of the seconds played (people click hard at first, then
    // mostly wait), or of the state too (the start of each run); a fraction is a chance per second
    const el = Math.round(s.playT - t0), cps = typeof plan.cps === 'function' ? plan.cps(el, s) : plan.cps ?? 0;
    for (let c = 0; c < Math.floor(cps) + (Math.random() < cps % 1 ? 1 : 0); c++) S.click(s);
    if (plan.sparks && S.sparkActive(s)) S.catchSpark(s);
    // a person checks in now and then: every N seconds they buy, research and decide (between, it all waits)
    if (plan.every > 1 && el % plan.every) { for (const [k, f] of Object.entries(MARKS)) if (!(k in at) && f(s)) at[k] = el; continue; }
    if (s.events.active && plan.decide !== false) { const i = pickChoice(s, plan); if (i !== undefined) { log.push(`${Math.round(s.t)}s event ${s.events.active} → ${i}`); S.choose(s, i); } }
    if (plan.research) {
      const open = TECH_IDS.filter((id) => !techNeed(s, id) && s.res.research >= TECH[id].cost && s.res.capital >= (TECH[id].capital ?? 0));
      for (const id of open) S.research(s, id);
    }
    const r = S.rates(s);
    if (plan.power && r.draw > 0) { const p = S.bestPower(s, plan.gas && s.trust > 45); if (p && (r.draw > 0.85 * r.cap || (r.cap < 1.5 * r.draw && S.buildingCost(s, p) <= 0.25 * s.res.capital))) S.buy(s, p); }
    const tc = S.trainCost(s);
    if (plan.train && s.res.compute >= tc) S.train(s);
    const reserve = Math.max(plan.train && tc <= 120 * r.compute ? tc : 0, S.webReserve(s, r));   // r11.1: and the next filament
    if (plan.upgrades) for (const id of S.shelf(s)) if (UPGRADES[id].cost <= s.res.compute - reserve) S.buyUpgrade(s, id);
    if (S.oversightNeeded(s) && S.buildingCost(s, 'oversight') <= s.res.compute) S.buy(s, 'oversight');
    if (S.dronesNeeded(s) && S.buildingCost(s, 'drones') <= s.res.compute) S.buy(s, 'drones');
    if (s.age >= 4 && s.res.materials >= S.ringCost(s)) { S.buildRing(s); log.push(`${Math.round(s.playT - t0)}s ring ${s.prestige.ring}`); }
    if (s.age >= 5) for (const w of ['mars', 'mercury', 'europa', 'titan']) if (!s.settled.includes(w) && s.res.materials >= S.settleCost(s, w)) { S.settle(s, w); log.push(`${Math.round(s.playT - t0)}s settle ${w}`); }
    if (s.age >= 8) S.localAuto(s);
    // r11.0: the layers above. Before a Transcendence: fold once every galaxy is reached, Transcend once The Proof
    // is done. After one: into Ages IX–X (the web, the Engine, Demons by price) and the cookie at the end.
    if (plan.layers !== false) {
      if (s.age >= 9) S.webAuto(s);
      if (s.cosmos.ended) { log.push(`${Math.round(s.playT - t0)}s COOKIE depth ${s.trans.depth + 1}`); S.takeCookie(s); }
      else if (s.tech.includes('theproof') && !s.trans.eras && !s.trans.conj) { log.push(`${Math.round(s.playT - t0)}s TRANSCEND +${S.axiomGain(s)} axioms`); S.transcend(s); }
      else if (!s.trans.eras && s.tech.includes('localmind') && S.foldGain(s) >= 1 && !S.nextGalaxy(s) && !s.prestige.ships.length) {
        log.push(`${Math.round(s.playT - t0)}s FOLD +${S.foldGain(s)} uk`); S.fold(s, ['compute', 'research', 'know', 'uk'][s.multi.folds % 4]);
        for (let more = true; more;) { more = false; for (const id of UNODE_IDS) if (!S.uBuy(s, id)) more = true; }
      }
    }
    const saving = S.bekSaving(s, r);   // r11.1: materials for the Bekenstein Engine come first once it's near
    if (s.age >= 7) { if (!saving) S.cosmicAuto(s); S.cosmicBuy(s); }
    if (s.age >= 6 && !saving) {
      if (s.res.materials >= S.layerCost(s)) { S.buildLayer(s); log.push(`${Math.round(s.playT - t0)}s layer ${s.prestige.layers}`); }
      while ((s.age < 7 || s.prestige.swarm < 60) && s.res.materials >= S.swarmCost(s)) S.launchSwarm(s);
    }
    if (plan.sing && plan.mig !== false && S.legacyGain(s) >= 1) {
      log.push(`${Math.round(s.playT - t0)}s MIGRATION +${S.legacyGain(s)} legacy (shards ${s.prestige.shardsAll})`); S.greatMigration(s);
      for (let pass = 0; pass < 10; pass++) for (const id of plan.ftree ?? FTREE) S.treeBuy(s, id);
      buyTree(s, plan);
    }
    const mat = S.materialsWanted(s) && S.bestMaterials(s);
    if (mat && S.buildingCost(s, mat) <= (s.res.compute - reserve) * 0.3) S.buy(s, mat);
    const lab = S.bestResearchB(s);   // like auto-buy's research track, at its default 30%
    if (lab && S.buildingCost(s, lab) <= (s.res.compute - reserve) * 0.3) S.buy(s, lab);
    for (let k = 0; k < 20; k++) {
      const id = S.bestBuy(s);
      if (!id || S.buildingCost(s, id) > s.res.compute - reserve) break;
      S.buy(s, id);
    }
    const k = S.knowledgePending(s);
    if (plan.sing && S.shardGain(s) >= 1 && (plan.singWhen ?? singWhen)(s, S.shardGain(s))) {
      log.push(`${Math.round(s.playT - t0)}s SINGULARITY +${S.shardGain(s)} shards`); S.singularity(s);
      for (let pass = 0; pass < 10; pass++) for (const id of plan.xtree ?? []) S.treeBuy(s, id);
      buyTree(s, plan);
    }
    if (k >= 1 && (plan.distillWhen ? plan.distillWhen(s, k) : plan.distillAt && k >= plan.distillAt)) { log.push(`${Math.round(s.playT - t0)}s (run ${Math.round(s.t)}s, age ${s.age}) distill +${S.knowledgePending(s)}`); S.distill(s); for (let pass = 0; pass < 10; pass++) for (const id of plan.xtree ?? []) S.treeBuy(s, id); buyTree(s, plan); }
    for (const [k, f] of Object.entries(MARKS)) if (!(k in at) && f(s)) at[k] = Math.round(s.playT - t0);
  }
  const m = (x) => (x == null ? '—' : `${Math.floor(x / 60)}m${String(x % 60).padStart(2, '0')}`);
  const text = `seed ${seed}, ${seconds}s, cps ${typeof plan.cps === 'function' ? 'varies' : plan.cps}${plan.every > 1 ? `, acts every ${plan.every}s` : ''}\n` + Object.keys(MARKS).map((k) => `${k.padEnd(7)} ${m(at[k])}`).join('\n')
    + `\nend: legacy ${s.prestige.legacyAll} age ${s.age} gen ${s.gen} trust ${s.trust.toFixed(0)} align ${s.align.toFixed(0)} disp ${s.disp.toFixed(0)}% knowledge ${S.knowledgeTotal(s)} shards ${s.prestige.shardsAll} up ${s.up.length} rate ${S.rates(s).compute.toExponential(2)} research ${S.rates(s).research.toExponential(2)}\n` + log.join('\n');
  return { s, at, text };
}
