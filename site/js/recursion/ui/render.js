// render.js: the panels, as HTML strings. Each view returns only what changes rarely (structure, counts,
// costs); numbers that tick every frame are filled in by live() through data-live / data-bar, and
// affordability through data-need, so a button is never replaced under the pointer.
import * as S from '../engine/sim.js';
import { add as bAdd, sub as bSub, mul as bMul, div as bDiv, pow as bPow, gt as bGt, gte as bGte, lt as bLt, max as bMax, min as bMin, toNum, isBig } from '../engine/big.js';   // the economy's values may be Bigs past 1e300
import { BUILDINGS, COMPUTE_IDS, POWER_IDS, TIERS } from '../content/buildings.js';
import { TECH, TECH_IDS, techNeed } from '../content/tech.js';
import { EVENTS } from '../content/events.js';
import { NEWS } from '../content/news.js';
import { CURS, buyable } from './treeview.js';
import { FOLD, FOCUS, FOCUS_IDS, UNI_POWER, UNODES, UNODE_IDS, HEX_CELLS, hexNeighbors, pairOf, KIN, PAIR } from '../content/multiverse.js';
import { TREES, NODES, NODE_IDS, KNOW_DIV, KNOW_BONUS, KNOW_BEND, OVERFLOW_DIV, SHARD_DIV, SHARD_COMPUTE, DISTILL_MIN } from '../content/tree.js';
import { UPGRADES } from '../content/upgrades.js';
import { HEIR, HEIR_IDS, FIXED_IDS, WINGS, WING_IDS, SHELVES } from '../content/attic.js';
import { heirIcon, wingIcon, shelfIcon } from './attic.js';
import { AGES, POLICIES, AUTOMATION, MODEL_CAPITAL, MODEL_RESEARCH, modelName, MAX_AGE_V1, RING, WORLDS, WORLD_IDS, LEGACY_DIV, LEGACY_SHARDS, LAYERS, SWARM_HALF, GALAXY, GAL_GOAL, BH, HIVE_PROBE, GALAXIES, GALAXY_IDS, LG_GOAL, FILAMENTS, FILAMENT_NAMES, BEK, ENT, FADE } from '../content/ages.js';
import { ACHIEVEMENTS, ACH_IDS, ACH_BONUS, TROPHIES, DISC_IDS, achCount } from '../content/achievements.js';
import { SCROLLS, ROMAN as SC_ROMAN } from '../content/scrolls.js';
import { PROOF, AXIOMS, DOMAINS, DOMAIN_IDS, LAWS, LAW_IDS, HARMONIES, HARMONY_IDS, CHORD, THEOREMS, THEOREM_IDS, MASTERY, TIERS as T_TIERS, TAUGHT, ANODES, ANODE_IDS, UNNUMBERED, KITCHEN, ENDINGS, DEEPER, RECIPES, COOKBOOK } from '../content/transcendence.js';
import { GLOSSARY, TERM_IDS } from '../content/glossary.js';
import { seedCode } from './seed.js';
import { challengeOf } from '../content/challenge.js';
import { VENTURES, VENTURE_IDS, COSMETICS, COSMETIC_IDS } from '../content/shop.js';
import { RARITY, sprOf } from '../content/sprinkles.js';
import { HOLIDAYS, holidayNow } from '../content/holidays.js';
import { num, flop, money, dur, pct, watts } from '../engine/num.js';
import { icon, sprite } from './art.js';
import { scrollWhere } from './map.js';
import { DISC_STORY, DISC_ALL_NOTE } from '../content/discoveries.js';
import { ACH_ICON, ACH_ART, TIER_NAME } from './ach-icons.js';
import { SHARES, KNODES, KNODE_IDS, TRAIT, TRAIT_NAME } from '../content/inner.js';
import { DARK, darkStar } from '../content/dark.js';

export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const need = (cur, amt) => `data-need="${cur} ${amt}"`;   // a Big writes itself as 1.23e456; main.js reads it back with B()
const ceilB = (x) => (isBig(x) ? x : Math.ceil(x));
const fmtCost = (cur, n) => (cur === 'capital' ? money(n) : cur === 'research' ? `${num(n)} research` : `${flop(n)}`);

// ── the left column
export function resources(s, r) {
  const rows = [];   // each tile: its data-term is its key; hudPick below sorts them into the pinned few and the rest
  rows.push(`<div class="rs"><button type="button" class="term" data-term="capital">Capital</button><b class="mono" data-live="capital"></b><span class="muted small mono" data-live="capitalRate"></span></div>`);
  rows.push(`<div class="rs"><button type="button" class="term" data-term="research">Research</button><b class="mono" data-live="research"></b><span class="muted small mono" data-live="researchRate"></span></div>`);
  rows.push(`<div class="rs"><button type="button" class="term" data-term="power">Power</button><b class="mono" data-live="power"></b><span class="bar" title="Draw against capacity. Spare capacity overclocks powered hardware: up to +25% compute with 50% headroom."><i data-bar="power"></i></span><span class="muted small mono" data-live="oc"></span></div>`);
  if (s.flags.walled || bGt(r.raw, bMul(0.3, r.wall))) rows.push(`<div class="rs wide" title="Compute per second past the data wall counts for less and less. Distilling earns Knowledge, which moves the wall out."><button type="button" class="term" data-term="wall">Data wall</button><b class="mono" data-live="wall"></b><span class="bar wallbar"><i data-bar="wall"></i></span></div>`);
  rows.push(`<div class="rs"><button type="button" class="term" data-term="trust">Public trust</button><b class="mono" data-live="trust"></b><span class="bar trust" title="Above 60: more capital. Below 30: regulation (compute −25%)."><i data-bar="trust"></i><em style="left:30%"></em><em style="left:60%"></em></span></div>`);
  // r14.1: the Theorem you're proving, as you go (Eric: "show your progress on your theorem too")
  if (s.trans.conj) rows.push(`<div class="rs wide"><button type="button" class="term" data-term="theorem">Theorem</button><b class="mono" data-live="thm"></b><span class="bar thm" title="How far to the next tier’s goal"><i data-bar="thm"></i></span><span class="muted small mono" data-live="thmSub"></span></div>`);
  if (s.age >= 9) rows.push(`<div class="rs"><button type="button" class="term" data-term="entropy">Entropy</button><b class="mono" data-live="entropy"></b><span class="bar entropy" title="At 100%, heat death: the universe folds by itself."><i data-bar="entropy"></i></span><span class="muted small mono" data-live="entRate"></span></div>`);
  if (s.age >= 3) rows.push(`<div class="rs"><button type="button" class="term" data-term="align">Alignment</button><b class="mono" data-live="align"></b><span class="bar align" title="Oversight Labs raise it; self-improving machines lower it. 70+: research ×1.5. Under 30: compute ×0.6 and trust falls."><i data-bar="align"></i><em style="left:30%"></em><em style="left:70%"></em></span></div>`);
  if (s.age >= 4) {
    rows.push(`<div class="rs"><button type="button" class="term" data-term="materials">Materials</button><b class="mono" data-live="materials"></b><span class="muted small mono" data-live="materialsRate"></span></div>`);
    rows.push(`<div class="rs wide" title="Radiation knocks some orbital hardware offline; repair drones bring it back. Launch windows halve orbital prices."><button type="button" class="term" data-term="orbit">In orbit</button><b class="mono" data-live="uptime"></b><span class="muted small mono" data-live="launch"></span></div>`);
  }
  if (s.age >= 7) rows.push(`<div class="rs wide" title="Star systems your probes hold. They copy themselves on their own; the galactic ceiling grows with the square root."><button type="button" class="term" data-term="galaxy">Galaxy</button><b class="mono" data-live="systems"></b><span class="muted small mono" data-live="galPct"></span></div>`, `<div class="rs wide" title="Your black hole: the smaller it is, the hotter it runs and the faster it evaporates. Feed it to keep it alive."><button type="button" class="term" data-term="bh">Black hole</button><b class="mono" data-live="hawk"></b><span class="muted small mono" data-live="bhLife"></span></div>`);
  if (s.age >= 6) rows.push(`<div class="rs wide" title="The Dyson swarm's share of the Sun's light. Matrioshka Nodes run on it, and it sets the star ceiling: past it, more of anything else barely helps."><button type="button" class="term" data-term="sun">Sunlight</button><b class="mono" data-live="sun"></b><span class="muted small mono" data-live="star"></span></div>`);
  if (s.age >= 2) {
    rows.push(`<div class="rs"><button type="button" class="term" data-term="disp">Displacement</button><b class="mono" data-live="disp"></b><span class="bar disp" title="Share of the global workforce the machines now do"><i data-bar="disp"></i></span></div>`);
    rows.push(`<div class="rs"><button type="button" class="term" data-term="robots">Robots</button><b class="mono" data-live="robots"></b><span class="muted small mono" data-live="robotsRate"></span></div>`);
  }
  // the pinned few (visual pass V1): capital and research, then what's in danger, then what this Age is about. Once
  // the HUD sticks to the top of the screen only these show (with a toggle for the rest), so it stays short and the
  // chip and the scene stay in sight
  const keys = rows.map((h) => h.match(/data-term="([a-z]+)"/)[1]), pri = hudPick(s, r, keys);
  const out = rows.map((h, i) => h.replace('<div class="rs', `<div data-k="${keys[i]}" class="rs ${pri.has(keys[i]) ? 'pri' : 'sec'}`));
  const more = keys.length - pri.size;
  return out.sort((x, y) => (x.includes(' pri') ? 0 : 1) - (y.includes(' pri') ? 0 : 1)).join('')
    + (more ? `<button type="button" class="rs-more small" data-hudmore aria-label="Show the other ${more} numbers"><span class="rs-more-open">+${more} more</span><span class="rs-more-close">fewer</span></button>` : '');
}
// up to four: capital and research always; then a number in trouble (the data wall reached, trust or alignment under
// 30, entropy past 70%); then the Age's own (power and trust early, alignment, materials and orbit, sunlight, galaxy
// and the black hole, entropy at the end)
export function hudPick(s, r, keys) {
  const has = (k) => keys.includes(k), pick = new Set(['capital', 'research'].filter(has));
  const add = (k) => { if (pick.size < 4 && has(k)) pick.add(k); };
  add('theorem');   // in a Conjecture, its progress is always pinned
  if (s.flags.walled) add('wall');
  if (s.trust < 30) add('trust');
  if (s.age >= 3 && s.align < 30) add('align');
  if ((s.cosmos?.entropy ?? 0) > 70) add('entropy');
  const byAge = s.age >= 9 ? ['entropy', 'bh', 'galaxy'] : s.age >= 7 ? ['galaxy', 'bh'] : s.age >= 6 ? ['sun', 'materials'] : s.age >= 4 ? ['materials', 'orbit']
    : s.age >= 3 ? ['align', 'power'] : ['power', 'trust'];
  for (const k of byAge) add(k);
  return pick;
}
// the current age's goal: [label, done, how far (0–1)]
export function goalChecks(s) {
  const part = (n, of) => Math.min(1, n / of);
  return s.age === 1
    ? [[`Model generation 8 (${s.gen}/8)`, s.gen >= 8, part(s.gen, 8)], ['Generalization', s.tech.includes('general')]]
    : s.age === 2
      ? [[`20 Autonomous Labs (${s.b.lab ?? 0}/20)`, (s.b.lab ?? 0) >= 20, part(s.b.lab ?? 0, 20)], ['Answer the Automation Crisis', s.policies.some((p) => ['ubi', 'accelerate', 'augment', 'postscarcity'].includes(p))], ['Recursive self-improvement', s.tech.includes('rsi')]]
      : s.age === 3
        ? [[`10 Oversight Labs (${s.b.oversight ?? 0}/10)`, (s.b.oversight ?? 0) >= 10, part(s.b.oversight ?? 0, 10)], [`Alignment 60+ (${Math.floor(s.align)})`, s.align >= 60, part(s.align, 60)], ['Superintelligence', s.tech.includes('asi')], ['Fully reusable rockets', s.tech.includes('launch')]]
        : s.age === 4
          ? [[`A Lunar Factory (${s.b.lunarfab ?? 0})`, (s.b.lunarfab ?? 0) >= 1], [`Orbital Ring (${s.prestige.ring}/${RING.length} segments)`, s.prestige.ring >= RING.length, part(s.prestige.ring, RING.length)], ['Fusion torch drives', s.tech.includes('torch')]]
          : s.age === 5
            ? [s.trans.conj?.id === 'lonely' ? ['The Lonely Earth: no worlds', true] : [`Settle the four worlds (${s.settled.length}/4)`, s.settled.length >= 4, part(s.settled.length, 4)], ['The Solar Mind', s.tech.includes('solarmind')], ['Stellar engineering', s.tech.includes('stellar')]]
            : s.age === 7
              ? [[`A billion star systems (${num(s.prestige.systems, 0)})`, s.prestige.systems >= GAL_GOAL, s.prestige.systems > 0 ? Math.min(1, Math.log(1 + s.prestige.systems) / Math.log(1 + GAL_GOAL)) : 0], ['A black hole at Hawking ×10', s.ach.includes('bhhot')], ['The Galactic Mind', s.tech.includes('galmind')], ['Intergalactic seed ships', s.tech.includes('seedships')]]
            : s.age === 9
              ? [[`Wire the cosmic web (${s.prestige.filaments}/${FILAMENTS.n} filaments)`, s.prestige.filaments >= FILAMENTS.n, part(s.prestige.filaments, FILAMENTS.n)], [`The Bekenstein Engine (${s.prestige.bek}/${BEK.stages.length})`, s.prestige.bek >= BEK.stages.length, part(s.prestige.bek, BEK.stages.length)], ['The Universal Mind', s.tech.includes('universalmind')], ['The Long Dark', s.tech.includes('lastage')]]
            : s.age === 10
              ? [[`An hour under ${ENT.hold}% entropy (${dur(Math.min(ENT.holdFor, s.cosmos.hold))})`, s.cosmos.hold >= ENT.holdFor, part(s.cosmos.hold, ENT.holdFor)], ['The Last Proof', s.tech.includes('lastproof')]]
            : s.age === 8
              ? [[`Reach ten galaxies (${s.prestige.reached.length}/${LG_GOAL})`, s.prestige.reached.length >= LG_GOAL, part(s.prestige.reached.length, LG_GOAL)], [`20 Galactic Relays (${s.b.relay ?? 0}/20)`, (s.b.relay ?? 0) >= 20, part(s.b.relay ?? 0, 20)], ['The Local Mind', s.tech.includes('localmind')]]
            : [[`Half the Sun’s light (${Math.round(S.sunlight(s) * 100)}%)`, s.prestige.swarm >= SWARM_HALF, part(s.prestige.swarm, SWARM_HALF)], [`Matrioshka layers (${s.prestige.layers}/${LAYERS.length})`, s.prestige.layers >= LAYERS.length, part(s.prestige.layers, LAYERS.length)], ['The Stellar Mind', s.tech.includes('stellarmind')], ['Interstellar probes', s.tech.includes('probes')]];
}
// r14.1: the Conjecture's next tier, as a fraction and in words: ×10 the compute (a repeated Age, on a log scale),
// or the Ages from the last proof (or 2027) to the goal, this Age's goal counted in
export function thmProgress(s) {
  const C = s.trans.conj;
  if (!C) return null;
  const Th = THEOREMS[C.id], G = S.conjGoal(C.id, C.tier), head = `${Th.name}, tier ${roman(C.tier)}`;
  // sub: the goal, said first, for the numbers bar's narrow tile (Eric: "should show what the current goal is as it
  // progresses"); full: the goal and the numbers, for the Conjecture banner on the panes
  if (S.conjTenfold(C)) { const f = C.flop ?? 0, need = S.conjFlopNeed(C), lf = C.lf ?? 0, frac = Math.max(0, Math.min(1, S.conjLog(C) - lf));
    return { head, frac, sub: `Goal: ×10 compute at ${ROMAN[G]} · ${Math.floor(frac * 100)}%`, full: `${flop(f)} of ${flop(need)} this run, ${Math.floor(frac * 100)}% of the way (counted in powers of ten)` }; }
  if (Th.fold) { const sub = s.tech.includes('localmind') ? 'Goal: fold once (ready now)' : 'Goal: fold once (The Local Mind, Age VIII)';
    return { head, frac: Math.min(1, (s.age - 1 + (s.age < 8 ? ageProgress(s) : 0)) / 7), sub, full: `Now ${AGE_NAME(s.age)}${s.tech.includes('localmind') ? ': fold whenever you like' : ''}` }; }
  const base = Math.min(C.lg ?? 1, G - 1), done = s.age >= G ? 1 : Math.max(0, Math.min(1, (s.age - base + ageProgress(s)) / (G - base)));
  return { head, frac: done, sub: `Goal: Age ${ROMAN[G]} · ${Math.floor(done * 100)}%`, full: s.age >= G ? `${AGE_NAME(G)} reached` : `Now ${AGE_NAME(s.age)}, ${Math.floor(done * 100)}% of the way to ${AGE_NAME(G)}` };
}
export const ageProgress = (s) => { const c = goalChecks(s); return c.reduce((a, [, ok, f]) => a + (ok ? 1 : f ?? 0), 0) / c.length; };
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
// the age track: every age you've reached (in any run), a line that fills with this age's goal, and one
// unnamed dot for what comes next. Ages further on stay hidden.
export function ageTrack(s) {
  const top = S.maxAge(s), pct2 = (ageProgress(s) * 100).toFixed(0);
  let html = '';
  for (let n = 1; n <= top; n++) {
    const here = n === s.age, fill = n < s.age ? 100 : here ? pct2 : 0;
    html += `<span class="at-age ${here ? 'here' : n < s.age ? 'past' : 'later'}" title="${esc(`Age ${ROMAN[n]}: ${AGES[n].name}${here ? ` (you are here: goal ${pct2}% done)` : ''}`)}"><i class="at-dot"></i><span class="at-name"><b>${ROMAN[n]}</b> ${esc(AGES[n].name.replace(/^The /, ''))}</span></span>`;
    html += `<span class="at-line"><i style="width:${fill}%"></i></span>`;
  }
  const last = top >= AGES.length - 1;   // past the last age: Universal Recursion, not another age
  html += `<span class="at-age next" title="${last ? 'After the last age: The Last Proof, a kitchen, and a Recursion deeper.' : top >= MAX_AGE_V1 ? 'More ages are coming; your save will carry over.' : 'The next age. Reach it to find out.'}"><i class="at-dot"></i><span class="at-name"><b>${last ? '∞' : ROMAN[top + 1]}</b> ?</span></span>`;
  return html;
}
// inside a Conjecture: what it asks, then the usual way to the next age (Eric: the checklist was gone, and the
// banner above already says the rest)
// r12: a friend's challenge (content/challenge.js), ahead of the goal line
function chalLine(s) {
  const C = s.stats.chal, st = S.chalState(s);
  if (!C) return '';
  const what = `Age ${roman(C.age)} in ${dur(C.t)}${C.cheat ? ' <b class="bad">(set by a CHEATER)</b>' : ''}`;
  const now = st === 'next' ? 'starts with your next run' : st === 'over' ? 'over time this run: distill and try again' : `this run: ${dur(s.t)}`;
  return `<span class="chal small ${st}">${icon('flag')} <b>Challenge</b> · ${what} · ${now}</span> `;
}
export function goal(s) {
  const C = s.trans.conj;
  if (!C) return chalLine(s) + ageGoal(s);
  const Th = THEOREMS[C.id];
  return `<span class="small"><b>Conjecture</b>: ${Th.fold ? 'fold once' : `reach Age ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][S.conjGoal(C.id, C.tier) - 1]}`}.</span> ${ageGoal(s)}`;
}
function ageGoal(s) {
  const a = AGES[s.age];
  if (s.auto.distill && S.rulesetWait(s)) return `<b>Write the laws.</b> · <span>Auto-distill is waiting: the first distillation sets this universe’s Ruleset${s.trans.active.length < Math.min(S.lawSlots(s), s.trans.known.length) ? ', and it has room for more Laws' : `, so it waits ${dur(Math.max(0, S.WRITE_HOLD - s.t))} more for a change (or Keep)`}.</span> <button type="button" class="btn btn-sm primary" data-rules>The Ruleset →</button>`;
  if (S.lastStand(s)) { const h = s.cosmos.hold ?? 0; return `<b>The Last Age.</b> · <span>${s.cosmos.ended ? 'The Last Proof is done: there is a kitchen. Take the cookie (the Projects tab) when you’re ready. <button type="button" class="btn btn-sm primary" data-tab-go="projects">Projects →</button>' : h >= 3600 ? 'An hour held: research The Last Proof.' : `Keep entropy under 99% for an hour (${dur(h)} so far), then research The Last Proof.`}${s.auto.distill || s.trans.machine.preset !== 'off' ? ' Auto-distill and the Machine wait for you.' : ''}</span>`; }
  if (s.tech.includes('theproof') && !s.trans.conj) return `<b>The Proof is written.</b> · <span>Transcend (the Prestige tab): end the Era for Axioms, and write the laws of physics for the next one.</span>`;
  if (s.tech.includes('localmind')) return `<b>The Local Mind is awake.</b> · <span>Every galaxy you’ve reached, one thought. Fold the universe for Universal Knowledge, and keep this one running in your Multiverse.</span> <button type="button" class="btn btn-sm primary" data-tab-go="fold">Universal Recursion →</button>`;
  if (s.age === 7 && s.tech.includes('galmind') && !s.tech.includes('seedships')) return `<b>The Galactic Mind is awake.</b> · <span>A hundred billion suns, one thought. Research Intergalactic seed ships to reach the Intergalactic Age, or begin The Great Migration for Legacy now.</span> <button type="button" class="btn btn-sm primary" data-tab-go="lab">Breakthroughs →</button>`;
  if (s.age === 6 && s.tech.includes('stellarmind')) return `<b>The Stellar Mind is awake.</b> · <span>The whole Sun is thinking. Research Interstellar probes to reach the Cosmic Age, or begin The Great Migration for Legacy (+${LAYERS.length * 25}% from the layers).</span> <button type="button" class="btn btn-sm primary" data-tab-go="lab">Breakthroughs →</button> <button type="button" class="btn btn-sm primary" data-tab-go="distill">The Great Migration →</button>`;
  if (s.age === 5 && s.tech.includes('solarmind') && !s.tech.includes('stellar')) return `<b>The Solar Mind is awake.</b> · <span>Research Stellar engineering to reach the Stellar Age, or begin The Great Migration for Legacy now.</span> <button type="button" class="btn btn-sm primary" data-tab-go="lab">Breakthroughs →</button> <button type="button" class="btn btn-sm" data-tab-go="distill">The Great Migration →</button>`;
  const checks = goalChecks(s);
  const wall = s.flags.walled && bGte(S.knowledgePending(s), 1)
    ? `<span class="wallhint">You’ve hit the data wall: more hardware barely helps now. <button type="button" class="btn btn-sm primary" data-tab-go="distill">Distill to go higher →</button></span>` : '';
  return `<b>Goal · ${esc(a.name)}</b> ${checks.map(([t, ok]) => `<span class="ck ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${esc(t)}</span>`).join('')}${wall}`;
}
export function eventCard(s) {
  const id = s.events.active;
  if (!id) return '';
  const ev = EVENTS[id];
  return `<p class="kicker">Civilization event · ${esc(AGES[ev.age].name)}</p><h2 id="ev-h">${esc(ev.title)}</h2><p>${esc(ev.text)}</p>
    <div class="choices">${ev.choices.map((c, i) => {
      const why = S.choiceNeed(s, id, i);
      return `<button type="button" class="choice" data-choose="${i}" ${why ? 'disabled' : ''}><b>${esc(c.label)}</b><span>${esc(why ?? c.sub)}</span></button>`;
    }).join('')}</div>
    <p class="small muted">The game keeps running while you decide. Nothing expires.</p>`;
}

// ── Build
export const BUY_NS = [1, 5, 10, 25, 100, 'max'];
const SHELF_SHOWN = 8;   // the cheapest upgrades; more appear as you buy, so the buildings stay in view
const buyBar = (n) => `<div class="buyn" role="group" aria-label="How many to buy at once"><span class="small muted">Buy</span>${BUY_NS.map((x) => `<button type="button" class="btn btn-sm ${x === n ? 'on' : ''}" data-buyn="${x}" aria-pressed="${x === n}">${x === 'max' ? 'Max' : `×${x}`}</button>`).join('')}</div>`;
export function paneBuild(s, r, ctx) {
  const ids = COMPUTE_IDS.filter((id) => S.buildingOpen(s, id));
  const next = COMPUTE_IDS.find((id) => !S.buildingOpen(s, id) && BUILDINGS[id].age <= MAX_AGE_V1);
  const autos = AUTOMATION.filter((a) => S.autoOpen(s, a.key) && s.auto[a.key]).map((a) => a.name);
  // the shelf keeps its place and its height (one row, scrolling sideways) once you've met upgrades, so
  // buying them, by hand or by Auto-upgrade, never moves the buildings below (r11.1)
  const shelf = S.shelf(s), tiles = shelf.slice(0, SHELF_SHOWN).map((id) => upTile(s, id)).join('');
  return `${darkCard(s)}${kitchenCard(s)}${clickCard(s)}${autos.length ? `<p class="small autoline">${icon('gears')} Running: ${esc(autos.join(', '))}</p>` : ''}
    ${shelf.length || s.up.length ? `<h3 class="shelf-h">Upgrades <span class="small muted">${shelf.length ? `${shelf.length} on the shelf${shelf.length > SHELF_SHOWN ? `, the cheapest ${SHELF_SHOWN} shown` : ''}` : 'none on the shelf right now'}</span></h3>
    <div class="shelf shelf-row">${tiles || '<p class="small muted shelf-empty">More appear as you buy buildings and breakthroughs.</p>'}</div>` : ''}
    ${s.age >= 4 ? `<p class="small muted proj-note">The Ring, the worlds and the age’s other big builds are on the <b>Projects</b> tab.</p>` : ''}
    <div class="row between"><h3>Infrastructure</h3>${buyBar(ctx.buyN)}</div>
    <div class="list blist">${ids.map((id, i) => (i === 0 || BUILDINGS[ids[i - 1]].age !== BUILDINGS[id].age ? ageSep(BUILDINGS[id].age) : '') + buildingRow(s, r, id, ctx.buyN)).join('')}
    ${next ? `<div class="item locked">${icon('lock')}<div><b>???</b><span class="small muted">${esc(lockReason(next))}</span></div></div>` : ''}</div>
    <p class="small muted">Owning ${TIERS.slice(0, 3).join(', ')}… of one building doubles its output each time, and so does each building upgrade. Laptops and workstations run off the wall socket; everything else needs power.${s.age >= 3 ? ' Auto-buy keeps alignment above 55 before it buys more self-improving machines, and buys Oversight Labs while it is under 60.' : ''}</p>`;
}
// Projects (r11.1, Eric: "the upgrades to do building like orbital stuff, and stuff required to advance to the
// next age should have its own tab to avoid bouncing the buildings around"). From the Orbital Age: what this
// age asks of you to move on, then its one-off builds (the Ring, the worlds, the swarm, the galaxy, ...).
export const projectsOpen = (s) => s.age >= 4;
export function paneProjects(s) {
  const g = goalChecks(s), next = AGES[s.age + 1];
  const goal = g.length ? `<div class="ringcard goalcard">${icon('rocket')}<div><b>${next ? `To reach Age ${ROMAN[s.age + 1]}: ${esc(next.name)}` : 'This age’s goal'}</b>
      <ul class="goal-list">${g.map(([label, done, f]) => `<li class="${done ? 'done' : ''}">${done ? '✓' : '○'} ${esc(label)}${!done && f > 0 ? ` <span class="small muted">${Math.floor(f * 100)}%</span>` : ''}</li>`).join('')}</ul>
      <span class="small muted">Breakthroughs are researched in the Lab; buildings are on the Build tab.</span></div></div>` : '';
  return `${goal}
    ${s.age >= 4 ? ringCard(s) : ''}
    ${s.age >= 5 ? worldsCard(s) : ''}
    ${s.age >= 6 ? starCard(s) : ''}
    ${s.age >= 7 ? cosmicCard(s) : ''}
    ${s.age >= 8 ? localCard(s) : ''}
    ${s.age >= 9 ? webCard(s) : ''}`;
}
// your clicks: what one is worth, how many this run, and the click upgrades (owned, and on offer). Not a
// building: you can't buy more clicks, so it gets a card instead of a row (Eric chose this over a row).
function clickCard(s) {
  const owned = s.up.filter((id) => UPGRADES[id]?.kind === 'click');
  return `<div class="ringcard clickcard">${icon('cursor')}<div><b>Your clicks</b> <span class="small mono">+<span data-live="clickEach"></span> a click · <span data-live="clicksRun"></span> this run</span>
      <span class="small muted">${owned.length ? `<span title="${esc(owned.map((id) => UPGRADES[id].name).join(', '))}">${owned.length} click upgrade${owned.length === 1 ? '' : 's'} owned</span>; more show up on the Upgrades shelf.` : 'Click the chip or Generate compute. Click upgrades show up on the Upgrades shelf as you go.'}</span></div></div>`;
}
// Age IV: the Orbital Ring, five segments bought with materials
function ringCard(s) {
  const done = s.prestige.ring >= RING.length;
  const segs = RING.map((g, i) => `<i class="${i < s.prestige.ring ? 'on' : ''}" title="${esc(g.name)}"></i>`).join('');
  return `<div class="ringcard">${icon('ring')}<div><b>The Orbital Ring</b> <span class="segs" aria-label="${s.prestige.ring} of ${RING.length} segments">${segs}</span>
    <span class="small muted">${done ? 'Complete. It circles the Earth like a second equator.' : `Next: ${esc(RING[s.prestige.ring].name)}. Each segment: compute ×1.5 and data wall ×2 in the Orbital Age, and +10% Shards from the next Singularity. Segments stay through distillations.`}</span></div>
    ${done ? '' : `<button type="button" class="btn primary btn-sm" data-ring ${need('materials', S.ringCost(s))}>Build · <span class="mono">${num(S.ringCost(s))}</span> materials</button>`}</div>`;
}
// Age VI: the Dyson swarm (collectors, endless) and the Matrioshka layers (four)
function starCard(s) {
  const P = s.prestige, done = P.layers >= LAYERS.length;
  const segs = LAYERS.map((g, i) => `<i class="${i < P.layers ? 'on' : ''}" title="${esc(g.name)}"></i>`).join('');
  return `<div class="ringcard">${icon('sun')}<div><b>The Dyson swarm</b> <span class="small mono">${P.swarm} collector${P.swarm === 1 ? '' : 's'} · <span data-live="sun"></span> of the light</span>
      <span class="small muted">Each collector catches more of the Sun’s light, with less each time. Matrioshka Nodes run on it, and it raises the star ceiling. The swarm stays through distillations.</span></div>
    <button type="button" class="btn primary btn-sm" data-swarm ${need('materials', S.swarmCost(s))}>Launch · <span class="mono">${num(S.swarmCost(s))}</span> materials</button></div>
  <div class="ringcard">${icon('spiral')}<div><b>Matrioshka layers</b> <span class="segs" aria-label="${P.layers} of ${LAYERS.length} layers">${segs}</span>
      <span class="small muted">${done ? 'Complete. Four shells, each running on the waste heat of the one inside it.' : `Next: ${esc(LAYERS[P.layers].name)}. Each layer: star ceiling ×4 and data wall ×2 in the Stellar Age, and +25% Legacy from the next Great Migration. Layers stay through distillations.`}</span></div>
    ${done ? '' : `<button type="button" class="btn primary btn-sm" data-layer ${need('materials', S.layerCost(s))}>Build · <span class="mono">${num(S.layerCost(s))}</span> materials</button>`}</div>`;
}
// Age VII: the probes spreading through the galaxy, and the black hole
function cosmicCard(s) {
  const P = s.prestige, hk = S.hawking(s);
  return `<div class="ringcard">${icon('rocket')}<div><b>The galaxy</b> <span class="small mono"><span data-live="systems"></span> star systems · <span data-live="galPct"></span></span>
      <span class="small muted">${P.systems ? `Your probes copy themselves from system to system on their own, fastest in the middle of the spread: ×e every ${dur(1 / S.probeRate(s))}. Stellar Hives and breakthroughs speed them up. Each launch seeds one more system, worth most early. The ceiling grows with the square root of the systems you hold, and they stay through distillations.` : 'Launch the first probe. It will build the rest.'}</span></div>
    <button type="button" class="btn primary btn-sm" data-probe ${need('materials', S.probeCost(s))}>Launch a probe · <span class="mono">${num(S.probeCost(s))}</span> materials</button></div>
  <div class="ringcard">${icon('ring')}<div><b>The black hole</b> <span class="small mono" data-live="hawk"></span>
      <span class="small muted">${P.bh > 0 ? `Smaller runs hotter and evaporates faster. ${s.b.bhcore ? `Your ${s.b.bhcore} Black-hole Computer${s.b.bhcore === 1 ? '' : 's'} turn it into ceiling ×${num(S.bhMul(s), 1)}.` : 'Black-hole Computers turn its heat into a higher ceiling.'} Feeding it costs ${BH.feedSec} seconds of compute and adds 1 mass; under mass 1 it’s gone in a flash of compute. <span data-live="bhLife"></span>` : `None right now. Make one from ${num(BH.make)} materials: it starts at mass ${BH.seed} and shrinks as it radiates.`}</span></div>
    ${P.bh > 0 ? `<button type="button" class="btn primary btn-sm" data-bhfeed ${need('compute', S.feedCost(s))}>Feed it · <span class="mono">${flop(S.feedCost(s))}</span></button>` : `<button type="button" class="btn primary btn-sm" data-bhmake ${need('materials', BH.make)}>Make one · <span class="mono">${num(BH.make)}</span></button>`}</div>`;
}
// Ages IX–X: entropy, the cosmic web, the Bekenstein Engine; in the Last Age, the stars going out
function webCard(s) {
  const P = s.prestige, C = s.cosmos, fDone = P.filaments >= FILAMENTS.n, bDone = P.bek >= BEK.stages.length;
  const fil = FILAMENT_NAMES.map((n, i) => `<i class="${i < P.filaments ? 'on' : ''}" title="${esc(n)}"></i>`).join('');
  const bek = BEK.stages.map((n, i) => `<i class="${i < P.bek ? 'on' : ''}" title="${esc(n)}"></i>`).join('');
  const hot = C.entropy >= 90 ? ' bad' : C.entropy >= 70 ? ' warn' : '';
  return `<div class="ringcard entropy${hot}">${icon('eye')}<div><b>Entropy</b> <span class="small mono"><span data-live="entropy"></span> · <span data-live="entRate"></span></span>
      <span class="bar entropy" aria-hidden="true"><i data-bar="entropy"></i></span>
      <span class="small muted">The universe’s clock: it rises with the log of your compute a second${s.age >= 10 ? ', three times as fast now' : ''}. At 100%, heat death: this universe folds by itself. Maxwell’s Demons slow it; Reversible Computers make compute that adds none.${s.age >= 10 ? ` Hold it under ${ENT.hold}% for an hour to prove The Last Proof: <b data-live="hold"></b> so far.` : ''}</span></div></div>
  ${s.age >= 10 ? `<div class="ringcard">${icon('sun')}<div><b>The stars are going out</b> <span class="small mono"><span data-live="starlight"></span> of the starlight left</span>
      <span class="small muted">Starlight halves every ${dur(FADE.half)} of the Last Age, down to ${Math.round(FADE.floor * 100)}%, and the ceiling with it. Each Ember Engine gives back ${Math.round(FADE.ember * 100)}% of what’s gone.</span></div></div>` : ''}
  <div class="ringcard">${icon('ring')}<div><b>The cosmic web</b> <span class="segs" aria-label="${P.filaments} of ${FILAMENTS.n} filaments">${fil}</span>
      <span class="small muted">${fDone ? 'Every filament wired. The whole sky hums.' : `Next: ${esc(FILAMENT_NAMES[P.filaments])}. Each filament: ceiling ×${FILAMENTS.ceil}, and every Filament Tap +${Math.round(FILAMENTS.tap * 100)}% more. Paid in compute; they stay through distillations.`}</span></div>
    ${fDone ? '' : `<button type="button" class="btn primary btn-sm" data-filament ${need('compute', S.filamentCost(s))}>Wire it · <span class="mono">${flop(S.filamentCost(s))}</span></button>`}</div>
  <div class="ringcard">${icon('spiral')}<div><b>The Bekenstein Engine</b> <span class="segs" aria-label="${P.bek} of ${BEK.stages.length} stages">${bek}</span>
      <span class="small muted">${bDone ? 'Complete. It holds as much as a thing that size can hold, and then a little more.' : `Next: ${esc(BEK.stages[P.bek])}. Each stage: ceiling ×${BEK.ceil}. Built from materials; it stays through distillations.`}</span></div>
    ${bDone ? '' : `<button type="button" class="btn primary btn-sm" data-bek ${need('materials', S.bekCost(s))}>Build · <span class="mono">${num(S.bekCost(s))}</span> materials</button>`}</div>`;
}
// after The Last Proof: the kitchen (Build tab and Prestige tab), until you take the cookie
// r13: after the heat death, the long dark. The flicker button is always there (disabled between flickers), so
// the page doesn't move when one comes and goes
export function darkCard(s) {
  const A = s.cosmos.after; if (!A) return '';
  const T = s.trans, on = !!A.until, ended = s.cosmos.ended;
  return `<div class="longdark${on ? ' flick' : ''}"><p class="kicker">After the heat death</p><h2>The long dark</h2>
    <p>${ended ? 'You let it run down. The stars are gone and nothing computes; the kitchen lamp is the only light left, and the cookie is still on the table.' : 'Entropy reached 100%. The stars are gone and nothing computes. Now and then something flickers in the dark: catch it while it lasts.'}</p>
    <div class="row"><button type="button" class="btn primary big" data-flicker ${on ? '' : 'disabled'}>${on ? `${icon('sparkles')} A flicker! Catch it · ${dur(Math.max(0, A.until - A.t))}` : `${icon('sparkles')} Waiting for a flicker…`}</button>${ended ? '' : ' <button type="button" class="btn" data-darkfold>Let it fold</button>'}</div>
    <p class="small muted">Last Lights: <b>${num(T.lights, T.lights % 1 ? 2 : 0)}</b>, kept for good: starlight ×${num(darkStar(T.lights), 2)}${T.lights >= DARK.maxLights ? ' (the most they give)' : ` (×2 at ${DARK.maxLights})`}. Caught in this dark: ${A.caught}. One nobody catches still leaves a quarter. ${ended ? 'Stay as long as you like: the cookie is the way out.' : `It folds by itself in ${dur(Math.max(0, DARK.len - A.t))}, the fold heat death always gave.`}</p></div>`;
}
export function kitchenCard(s) {
  if (!s.cosmos.ended) return '';
  const e = S.endingOf(s), E = ENDINGS[e], d = s.trans.depth;
  return `<div class="kitchen"><img class="kitchen-pic" src="/assets/recursion/scenes/kitchen-end.webp" alt="Grandma’s kitchen at night: cookies on the table, the lamp on, no stars in the window" width="960" height="640" loading="lazy" decoding="async"><p class="kicker">The end${d ? `, ${d} Recursion${d === 1 ? '' : 's'} deep` : ''}</p><h2>Grandma’s kitchen</h2><p>${esc(KITCHEN)}</p>
    <p class="small muted">Your Ruleset will choose the epilogue: <b>${esc(E.name)}</b>${s.trans.endings.includes(e) ? ' (seen before)' : ''}. ${s.trans.endings.includes(e) ? '' : `The cookie comes with her recipe for it: <b>${RECIPES[e].icon} ${esc(RECIPES[e].name)}</b> (${esc(RECIPES[e].desc)}), kept for good${s.trans.endings.length === 7 ? ', and with it the whole cookbook' : ''}. `}Taking the cookie goes one Recursion deeper: a Transcendence for <b>${S.axiomGain(s)} Axiom${S.axiomGain(s) === 1 ? '' : 's'}</b> (×2 for the cookie), every Axiom gain after it ×${1 + (d + 1) / 2}, and one more Theorem tier. Nothing is wiped that a Transcendence doesn’t wipe.</p>
    <div class="row"><button type="button" class="btn primary big" data-cookie>🍪 Take the cookie</button><span class="small muted">Not yet? Keep playing. The kitchen will wait.</span>${s.cosmos.after ? '' : ' <button type="button" class="btn" data-rundown>🌑 Let it run down</button>'}</div></div>`;
}
// Age VIII: the Local Group. One seed ship per galaxy; a ship in flight shows when it arrives
function localCard(s) {
  const P = s.prestige, cost = S.shipCost(s);
  const head = `<p class="small muted">Seed ships cross to the neighbor galaxies: one each, every ship 1.8× the price of the last. Each galaxy reached adds its stars to the ceiling (now ×${num(S.localMul(s), 2)}) and its trait, in this age. ${P.reached.length}/${LG_GOAL} reached for the goal.</p>`;
  return head + `<div class="worlds">${GALAXY_IDS.map((g) => {
    const G = GALAXIES[g], on = P.reached.includes(g), sh = P.ships.find((x) => x.g === g);
    const state = on ? '<span class="small good">Reached ✓</span>'
      : sh ? `<span class="small">On its way: arrives in ${dur(Math.max(0, sh.at - s.playT))}</span>`
        : `<button type="button" class="btn primary btn-sm" data-ship="${g}" ${need('materials', cost)}>Send a seed ship · <span class="mono">${num(cost)}</span> materials</button>`;
    return `<div class="world ${on ? 'on' : ''}">${icon('spiral')}<div><b>${esc(G.name)}</b><span class="small muted">${num(G.stars, 0)} stars. ${esc(G.trait)} The trip: ${dur(S.travelOf(s, g))}.</span>${state}</div></div>`;
  }).join('')}</div>`;
}
// Age V: four worlds, settled with colony ships; their output reaches Earth over the light-lag
function worldsCard(s) {
  return `<div class="worlds">${WORLD_IDS.map((w) => {
    const W = WORLDS[w], on = s.settled.includes(w), ids = COMPUTE_IDS.filter((id) => BUILDINGS[id].world === w);
    const n = ids.reduce((a, id) => a + (s.b[id] ?? 0), 0), got = ids.reduce((a, id) => a + (s.lagN[id] ?? 0), 0);
    const arrived = n ? Math.min(1, got / n) : 1;
    return `<div class="world ${on ? 'on' : ''}"><img class="ic wpic" src="/assets/recursion/sprites/world-${w}.webp" alt="" width="48" height="48" loading="lazy" decoding="async"><div><b>${esc(W.name)}</b><span class="small muted">${esc(W.trait)} Light-lag ${dur(S.lagOf(s, w))}.</span>
      ${on ? `<span class="small">${n ? `${pct(arrived)} of its output has reached Earth` : 'Settled. Build its colonies on the Build tab.'}</span><span class="lagbar" aria-hidden="true"><i style="--w:${(arrived * 100).toFixed(1)}%"></i></span>`
        : `<button type="button" class="btn primary btn-sm" data-settle="${w}" ${need('materials', S.settleCost(s, w))}>Settle · <span class="mono">${num(S.settleCost(s, w))}</span> materials</button>`}</div></div>`;
  }).join('')}</div>`;
}
// the map's side panel offers what the Build tab offers for the place you picked: the same buttons (the same
// data-* commands, costs and checks, buy-N honored), never anything the Build tab doesn't have
export function mapActions(s, key, buyN, lv = null) {
  const P = s.prestige, btn = (attr, needs, text) => `<button type="button" class="btn primary btn-sm" ${attr} ${needs}>${text}</button>`;
  const out = [];
  if (BUILDINGS[key] && S.buildingOpen(s, key)) {
    const cur = S.currencyOf(key);
    out.push(btn(`data-buy="${key}"`, needFor(s, key, buyN), buyN === 'max' ? `Buy · <span data-max="${key}"></span>` : `Buy${buyN > 1 ? ` ×${buyN}` : ''} · <span class="mono">${fmtCost(cur, S.bulkCost(s, key, buyN))}</span>`));
  }
  if (key === 'orbit' && s.age >= 4 && P.ring < RING.length) out.push(btn('data-ring', need('materials', S.ringCost(s)), `Build ${esc(RING[P.ring].name)} · <span class="mono">${num(S.ringCost(s))}</span> materials`));
  if (WORLDS[key] && s.age >= 5 && !s.settled.includes(key)) out.push(btn(`data-settle="${key}"`, need('materials', S.settleCost(s, key)), `Settle · <span class="mono">${num(S.settleCost(s, key))}</span> materials`));
  if (key === 'sun' && s.age >= 6) {
    out.push(btn('data-swarm', need('materials', S.swarmCost(s)), `Launch a collector · <span class="mono">${num(S.swarmCost(s))}</span> materials`));
    if (P.layers < LAYERS.length) out.push(btn('data-layer', need('materials', S.layerCost(s)), `Build ${esc(LAYERS[P.layers].name)} · <span class="mono">${num(S.layerCost(s))}</span> materials`));
  }
  if (key === 'sol' && s.age >= 7) out.push(btn('data-probe', need('materials', S.probeCost(s)), `Launch a probe · <span class="mono">${num(S.probeCost(s))}</span> materials`));
  if ((key === 'bh' || key === 'core') && s.age >= 7) out.push(P.bh > 0 ? btn('data-bhfeed', need('compute', S.feedCost(s)), `Feed the black hole · <span class="mono">${flop(S.feedCost(s))}</span>`) : btn('data-bhmake', need('materials', BH.make), `Make a black hole · <span class="mono">${num(BH.make)}</span> materials`));
  // name a universe: on the Multiverse, the one picked; looking into one, that one
  const fu = lv?.kind === 'multiverse' ? (key === 'home' ? -1 : /^fu\d+$/.test(key ?? '') ? +key.slice(2) : null)
    : !key && lv?.kind === 'universe' && s.multi.folds ? -1 : !key && lv?.kind === 'funi' ? lv.i : null;
  const nm = fu === null ? '' : `<p class="small map-acts"><label>Name ${nameIn(s, fu)}</label></p>`;
  return nm + (out.length ? `<div class="map-acts">${out.join('')}<p class="small muted">The same as on the Build and Projects tabs.</p></div>` : '');
}
function upTile(s, id) {
  const U = UPGRADES[id], B = U.building ? BUILDINGS[U.building] : null;
  return `<button type="button" class="up" data-up="${id}" ${need('compute', U.cost)} title="${esc(`${U.name}: ${U.desc}`)}">${icon(B ? B.icon : 'cursor')}<b>${esc(U.name)}</b><span class="small muted">${esc(U.desc)}</span><span class="mono small">${flop(U.cost)}</span></button>`;
}
function lockReason(id) {
  const B = BUILDINGS[id];
  if (B.world) return `Opens in ${AGES[B.age].name}, once ${WORLDS[B.world].name} is settled.`;
  if (B.age > 1 && B.req) return `Opens in ${AGES[B.age].name}, with ${TECH[B.req].name}.`;
  if (B.age > 1) return `Opens in ${AGES[B.age].name}.`;
  return `Research ${TECH[B.req].name} to unlock.`;
}
// the cost line: the next n, or (Max) a live label main.js fills with how many you can afford
function costLine(s, id, n) {
  const cur = S.currencyOf(id);
  if (n === 'max') return `<span class="small" data-max="${id}"></span>`;
  return `<span class="small">${n > 1 ? `×${n} for` : 'Cost:'} <span class="mono">${fmtCost(cur, S.bulkCost(s, id, n))}</span></span>`;
}
const needFor = (s, id, n) => need(S.currencyOf(id), n === 'max' ? S.buildingCost(s, id) : S.bulkCost(s, id, n));
const shareOf = (x, total) => { const p = bGt(total, 0) ? 100 * toNum(bDiv(x, total)) : 0; return p >= 99.95 ? '100%' : p >= 10 ? `${p.toFixed(0)}%` : p >= 0.1 ? `${p.toFixed(1)}%` : '<0.1%'; };
// what a building makes, for its look: FLOP is the default and stays plain; anything else gets a tag
const OUT_KIND = { research: ['research', `${icon('flask')} Research`], align: ['align', `${icon('shield')} Alignment`], materials: ['materials', `${icon('pick')} Materials`], repair: ['repair', `${icon('tools')} Repairs`], hive: ['probes', `${icon('sat')} Probes`], hawk: ['ceiling', `${icon('vortex')} Ceiling`] };
const outKind = (B) => (B.out ? null : OUT_KIND[Object.keys(OUT_KIND).find((k) => B[k])] ?? null);
const ageSep = (n) => `<div class="age-sep age-${n}"><span>Age ${ROMAN[n]}</span> ${esc(AGES[n]?.name ?? '')}</div>`;
function buildingRow(s, r, id, buyN) {
  const B = BUILDINGS[id], n = s.b[id] ?? 0;
  const tAt = S.M(s, 'tierAt'), nextTier = TIERS.map((t) => Math.max(1, Math.round(t * tAt))).find((t) => t > n), tierX = 2 + S.A(s, 'tierPay');
  const each = B.out ? `${flop(bMul(B.out, S.M(s, 'b:' + id)), 1)}/s each` : B.research ? `${num(bMul(bMul(B.research, S.M(s, 'b:' + id)), S.M(s, 'research')))} research/s each`
    : B.materials ? `${num(bMul(bMul(B.materials, S.M(s, 'b:' + id)), S.M(s, 'materials')), 1)} materials/s each` : B.repair ? 'repairs orbital hardware'
    : B.hive ? `probes spread ${num(HIVE_PROBE * 100, 0)}% faster each` : B.hawk ? `ceiling +${num(bMul(BH.ceil * 100 * S.hawking(s), S.M(s, 'b:' + id)), 1)}% each at Hawking ×${num(S.hawking(s), 1)}` : 'raises alignment';
  const bits = [each];
  if (B.draw) bits.push(watts(B.draw * S.M(s, 'draw') * S.M(s, 'draw:' + id)));
  if (B.robots) bits.push(`${num(B.robots * S.M(s, 'robots'), 2)} robots/s`);
  if (B.strain) bits.push('strains alignment');
  if (B.world) bits.push(`${dur(S.lagOf(s, B.world))} light-lag`);
  if (B.orbital) bits.push(S.launchOpen(s) ? 'launch window: half price' : 'in orbit: no power');
  const ok = outKind(B), grow = n >= 1000 ? 4 : n >= 500 ? 3 : n >= 100 ? 2 : n >= 25 ? 1 : 0;   // visual pass V6: the picture's frame grows with how many you own
  return `<button type="button" class="item bld age-${B.age}${ok ? ` out out-${ok[0]}` : ''}${grow ? ` grow grow-${grow}` : ''}" data-buy="${id}" ${needFor(s, id, buyN)} title="${esc(B.desc)}">${sprite(id, B.icon)}<div><b>${esc(B.name)}${ok ? ` <span class="otag">${ok[1]}</span>` : ''}</b>
    ${costLine(s, id, buyN)}<span class="small muted">${esc(bits.join(' · '))}${nextTier && !B.hive && !B.hawk ? ` · ×${tierX} at ${nextTier}` : ''}</span>${B.out ? `<span class="small muted per-line"${n ? ` data-live="per:${id}"` : ''}>${n ? '' : 'none yet'}</span>` : ''}</div><span class="count mono">${n}</span></button>`;
}

// ── Power
export function panePower(s, r, ctx) {
  const ids = POWER_IDS.filter((id) => S.buildingOpen(s, id));
  return `<p class="small">Capacity <b class="mono" data-live="cap"></b> · draw <b class="mono" data-live="draw"></b>. When draw is above capacity, everything bigger than a workstation slows down to match. Spare capacity overclocks it instead: up to +25% compute with 50% headroom (<span data-live="oc"></span>). Power is bought with capital, which your models earn.</p>
    <div class="row between"><h3>Power</h3>${buyBar(ctx.buyN)}</div>
    <div class="list">${ids.map((id) => {
      const B = BUILDINGS[id], n = s.b[id] ?? 0;
      return `<button type="button" class="item" data-buy="${id}" ${needFor(s, id, ctx.buyN)} title="${esc(B.desc)}">${sprite(id, B.icon)}<div><b>${esc(B.name)}</b>
        ${costLine(s, id, ctx.buyN)}<span class="small muted">+${watts(B.cap)} each${B.trust ? ` · ${B.trust} trust each` : ''}</span></div><span class="count mono">${n}</span></button>`;
    }).join('')}</div>
    ${S.powerEase(s) < 1 ? `<p class="small muted">Power plants cost ×${S.powerEase(s).toPrecision(2)}: you’ve seen ${AGE_NAME(Math.max(s.age, s.stats.maxAge ?? 1))}, and power gets 20% cheaper for each Age past the first you’ve ever reached.</p>` : ''}
    ${r.gasPenalty ? `<p class="small warn">Gas turbines are costing you ${num(r.gasPenalty, 1)} trust.</p>` : ''}
    ${!S.buildingOpen(s, 'nuclear') ? '<p class="small muted">Nuclear opens with the Small modular reactors breakthrough.</p>' : ''}
    ${s.age >= 3 && !S.buildingOpen(s, 'fusion') ? '<p class="small muted">Fusion opens with the Fusion ignition breakthrough.</p>' : ''}`;
}

// ── Lab: models and breakthroughs
// the breakthrough auto-research takes next (the cheapest one open; see automate() in engine/sim.js)
const autoNext = (s) => TECH_IDS.filter((id) => TECH[id].age <= Math.min(s.age, MAX_AGE_V1) && !s.tech.includes(id) && !techNeed(s, id)).sort((a, b) => TECH[a].cost - TECH[b].cost)[0];
// every model you've trained this run, as chips that grow with each generation (the last ten)
function lineage(s, fresh) {
  if (!s.gen) return '';
  const from = Math.max(1, s.gen - 9), out = [];
  for (let g = from; g <= s.gen; g++) {
    const k = (g - from + 1) / (s.gen - from + 1), px = Math.round(14 + 20 * k);
    out.push(`<span class="mgen${g === s.gen ? ' cur' : ''}${fresh && g > s.gen - fresh ? ' new' : ''}" title="${esc(modelName(g))}" style="width:${px}px;height:${px}px"><i></i></span>`);
  }
  return `<div class="lineage" aria-label="Models trained this run">${from > 1 ? `<span class="small muted">+${from - 1} earlier</span>` : ''}${out.join('')}</div>`;
}
// how close you are to affording a breakthrough: the scarcer of research and capital (some cost both)
function techProg(s, id) {
  const fr = (have, cost) => (bGt(cost, 0) ? Math.min(1, toNum(bDiv(have, cost))) : 1);
  return Math.min(fr(s.res.research, S.techCost(s, id)), fr(s.res.capital, TECH[id].capital ?? 0));
}
// what the lab has found, by age: tap a dot to read it (the cards are the jokes; the lab shouldn't hide them)
function techMap(s, L) {
  const top = Math.min(s.age, MAX_AGE_V1), next = autoNext(s);
  const ids = s.tech.length ? s.tech : [];
  const pick = L?.pick && TECH[L.pick] && TECH[L.pick].age <= top ? L.pick : [...(L?.fresh ?? [])].pop() ?? ids[ids.length - 1] ?? next;
  const rows = [];
  for (let a = 1; a <= top; a++) {
    const inAge = TECH_IDS.filter((id) => TECH[id].age === a);
    if (!inAge.length) continue;
    const n = inAge.filter((id) => s.tech.includes(id)).length;
    rows.push(`<div class="tmap-row"><span class="tmap-age mono" title="${esc(AGES[a].name)}">${ROMAN[a]}</span><div class="tmap-dots">${inAge.map((id) => {
      const done = s.tech.includes(id), cls = `tnode${done ? ' done' : ''}${L?.fresh?.has(id) ? ' new' : ''}${id === next ? ' next' : ''}${id === pick ? ' on' : ''}`;
      const p = id === next ? ` style="--p:${(100 * techProg(s, id)).toFixed(0)}%"` : '';
      return `<button type="button" class="${cls}" data-techpick="${id}"${p} title="${esc(TECH[id].name)}" aria-label="${esc(TECH[id].name)}${done ? ', researched' : ''}" aria-pressed="${id === pick}"></button>`;
    }).join('')}</div><span class="small muted mono">${n}/${inAge.length}</span></div>`);
  }
  const T = pick && TECH[pick];
  const state = !T ? '' : s.tech.includes(pick) ? (L?.fresh?.has(pick) ? '<span class="tag-new">new</span> researched' : 'researched') : pick === next ? `next · ${pct(techProg(s, pick))} of ${num(S.techCost(s, pick))} research${T.capital ? ` + ${money(T.capital)}` : ''}` : `${num(S.techCost(s, pick))} research${T.capital ? ` + ${money(T.capital)}` : ''}`;
  return `<div class="tmap">${rows.join('')}</div>
    ${T ? `<div class="tcard"><div class="row between"><b>${esc(T.name)}</b><span class="small muted">Age ${ROMAN[T.age]} · ${state}</span></div><p class="small">${esc(T.desc)}</p></div>` : ''}`;
}
export function paneLab(s, r, ctx) {
  const cost = S.trainCost(s), g = s.gen + 1, L = ctx?.lab;
  const nextCap = bMul(MODEL_CAPITAL(g), S.M(s, 'capital')), nextRes = bMul(MODEL_RESEARCH(g), S.M(s, 'research'));
  const open = TECH_IDS.filter((id) => TECH[id].age <= Math.min(s.age, MAX_AGE_V1) && !s.tech.includes(id));
  const autoRes = s.auto.research && S.autoOpen(s, 'research'), autoTrain = s.auto.train && S.autoOpen(s, 'train');
  const next = autoNext(s);
  const list = `<div class="list">${open.map((id) => {
      const T = TECH[id], why = techNeed(s, id);
      const tc = S.techCost(s, id), price = `${tc ? num(tc) : 'free'} research${T.capital ? ` + ${money(T.capital)}` : ''}`;
      return `<button type="button" class="item tech" data-research="${id}" ${why ? 'disabled' : `${need('research', tc)}${T.capital ? ` data-need2="capital ${T.capital}"` : ''}`}>${icon('bulb')}<div><b>${esc(T.name)}</b>
        <span class="small">${esc(T.desc)}</span><span class="small ${why ? 'warn' : 'muted'}">${esc(why ?? price)}</span></div></button>`;
    }).join('') || '<p class="small muted">Nothing left to research in this age.</p>'}</div>`;
  return `<h3>Models</h3>
    <div class="model"><div>${icon('model')}<b>${esc(modelName(s.gen))}</b><span class="small muted">${s.gen ? `earns ${money(r.capital)}/s and ${num(bMul(MODEL_RESEARCH(s.gen), S.M(s, 'research')))} research/s` : 'No model yet. Train one to earn capital and research.'}</span></div>
      <button type="button" class="btn primary" data-train ${need('compute', cost)}>Train ${esc(modelName(g))} · <span class="mono">${flop(cost)}</span></button>
      <span class="small muted">${autoTrain ? 'Your lab trains the next model by itself as soon as it can. ' : ''}${s.tech.includes('scaling') || s.gen < 2 ? `Next: about ${money(nextCap)}/s and ${num(nextRes)} research/s.` : 'Research Scaling laws to predict the next model.'}</span></div>
    ${lineage(s, L?.newModels)}
    <h3>Research map</h3>
    ${techMap(s, L)}
    <h3>Breakthroughs</h3>
    ${autoRes ? `<p class="small">Your lab researches by itself, cheapest first.${next ? ` Next: <b>${esc(TECH[next].name)}</b>.` : ''} Tap a dot on the map to read any of them.</p>
      <details class="labpick"><summary class="small">Pick one yourself</summary>${list}</details>` : list}`;
}

// ── Society: trust, displacement, policies, past events
// a 0–100 meter: where it is, where it's drifting, and the lines that change things
function meter(term, label, v, target, marks, tone) {
  const at = Math.round(v), to = Math.round(target);
  const dir = to > at ? `↗ ${to}` : to < at ? `↘ ${to}` : 'steady';
  return `<div class="meter m-${tone}"><div class="row between"><button type="button" class="term" data-term="${term}">${label}</button><span class="small"><b class="mono">${at}</b> <span class="muted mono">${dir}</span></span></div>
    <div class="m-track" aria-hidden="true"><i class="m-fill" style="width:${at}%"></i>${marks.map((m) => `<i class="m-mark" style="left:${m.at}%"></i>`).join('')}${to !== at ? `<i class="m-tgt" style="left:${to}%"></i>` : ''}</div>
    <div class="m-labels small muted" aria-hidden="true">${marks.map((m) => `<span style="left:${m.at}%">${esc(m.label)}</span>`).join('')}</div></div>`;
}
// a hundred people: how many trust you, and how many the machines put out of work. The order is fixed, so
// the same people change as the numbers move.
const CROWD = (() => { const a = [...Array(100).keys()]; let x = 7; for (let i = 99; i > 0; i--) { x = (x * 1103515245 + 12345) % 2147483648; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
const CROWD2 = [...CROWD].reverse();
function crowd(s, r) {
  const T = Math.round(s.trust), D = s.age >= 2 ? Math.round(r.disp) : 0, out = [];
  for (let i = 0; i < 100; i++) {
    const x = (i % 20) * 15 + 7.5, y = Math.floor(i / 20) * 22 + 8;
    const trusts = CROWD[i] < T, idle = CROWD2[i] < D;
    out.push(`<g class="p ${trusts ? 'p-trust' : 'p-doubt'}${idle ? ' p-idle' : ''}"><circle cx="${x}" cy="${y}" r="3"/><path d="M${x - 4.5} ${y + 12.5}v-3a4.5 4.5 0 0 1 9 0v3z"/></g>`);
  }
  return `<figure class="crowd"><svg viewBox="0 0 300 110" role="img" aria-label="Of a hundred people, ${T} trust you${D ? ` and ${D} are out of work` : ''}.">${out.join('')}</svg>
    <figcaption class="small muted"><span class="key k-trust"></span>${T} of 100 trust you${s.age >= 2 ? ` · <span class="key k-idle"></span>${D} out of work` : ''}${r.unrest ? ' · <b class="bad">unrest</b>' : ''}${r.regulated ? ' · <b class="bad">regulated</b>' : ''}</figcaption></figure>`;
}
// the last half hour (sampled by the page every 10 seconds; starts fresh when you load)
function history(s, h) {
  if (!h || h.length < 3) return '<p class="small muted">The chart fills in as you play: a point every 10 seconds, the last half hour.</p>';
  const t0 = h[0].t, span = Math.max(1, h[h.length - 1].t - t0);
  const line = (k) => h.map((p, i) => `${i ? 'L' : 'M'}${((300 * (p.t - t0)) / span).toFixed(1)} ${(80 - 0.8 * p[k]).toFixed(1)}`).join('');
  const keys = [['trust', 'Trust'], ...(s.age >= 3 ? [['align', 'Alignment']] : []), ...(s.age >= 2 ? [['disp', 'Displacement']] : [])];
  return `<figure class="hist"><svg viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label="Trust${s.age >= 3 ? ', alignment' : ''}${s.age >= 2 ? ' and displacement' : ''} over the last ${dur(span)}.">
    <path class="h-grid" d="M0 56H300M0 32H300"/>${keys.map(([k]) => `<path class="h-${k}" d="${line(k)}"/>`).join('')}</svg>
    <figcaption class="small muted">${keys.map(([k, n]) => `<span class="key k-${k}"></span>${n}`).join(' · ')} · the last ${dur(span)} · lines at 30 and 60</figcaption></figure>`;
}
export function paneSociety(s, r, ctx) {
  const trustNotes = [];
  if (s.trust >= 60) trustNotes.push(`High trust: capital ×${(1 + (s.trust - 60) / 100).toFixed(2)}.`);
  if (r.regulated) trustNotes.push('<b class="bad">Regulated:</b> trust is below 30, compute −25% until it recovers.');
  if (r.unrest) trustNotes.push('<b class="bad">Unrest:</b> high displacement with low trust, capital ×0.7.');
  const meters = [meter('trust', 'Public trust', s.trust, r.trustTarget, [{ at: 30, label: 'regulated' }, { at: 60, label: 'bonus' }], 'trust')];
  if (s.age >= 3) meters.push(meter('align', 'Alignment', s.align, r.alignTarget, [{ at: 30, label: 'misaligned' }, { at: 60, label: 'SI' }, { at: 70, label: '' }], 'align'));
  if (s.age >= 2) meters.push(meter('disp', 'Displacement', r.disp, r.disp, [{ at: 10, label: 'crisis' }, { at: 38, label: 'crisis' }, { at: 60, label: 'crisis' }].map((m) => ({ ...m, label: `${m.at}%` })), 'disp'));
  return `<div class="soc-viz">${crowd(s, r)}<div class="meters">${meters.join('')}</div></div>
    ${history(s, ctx?.hist)}
    <p>Trust drifts toward <b class="mono" data-live="trustTarget"></b>. Events, policies, breakthroughs and your power choices move that target.</p>
    ${trustNotes.length ? `<p class="small">${trustNotes.join(' ')}</p>` : ''}
    ${s.age >= 3 ? `<p class="small">Alignment drifts toward <b class="mono" data-live="alignTarget"></b>. Oversight Labs pull it up; Self-Improving Clusters, Foundries and Arcologies pull it down. At 70 or more, research ×1.5. Under 30 the model is <b>misaligned</b>: compute ×0.6 and trust falls. Superintelligence needs 60.</p>` : ''}
    ${s.age >= 2 ? `<p class="small">Displacement grows with Autonomous Labs, factories, AGI Cloud, fabs and robots. It lowers trust unless a policy answers it, and it triggers crises at 10%, 38% and 60%.</p>` : '<p class="small muted">In the AGI Age, the machines start doing people’s jobs. That changes everything here.</p>'}
    <h3>Policies</h3>
    ${s.policies.length ? `<ul class="plain">${s.policies.map((p) => `<li><b>${esc(POLICIES[p].name)}</b> <span class="small muted">${esc(POLICIES[p].desc)}</span></li>`).join('')}</ul>` : '<p class="small muted">None yet. Some event choices set a lasting policy.</p>'}
    <h3>Effects running</h3>
    ${s.mods.length ? `<ul class="plain small">${s.mods.map((m) => `<li>${esc(modName(m.key))} ×${m.mul}${m.until >= 0 ? ` <span class="muted">for ${dur(m.until - s.t)} more</span>` : ' <span class="muted">this run</span>'}</li>`).join('')}</ul>` : '<p class="small muted">None.</p>'}
    <h3>Decisions this run</h3>
    ${s.events.done.length ? `<ul class="plain small">${s.events.done.map((id) => `<li>${esc(EVENTS[id].title)}: <b>${esc(EVENTS[id].choices[s.events.last[id]]?.label ?? '')}</b></li>`).join('')}</ul>` : '<p class="small muted">None yet.</p>'}`;
}
const MOD_NAMES = { clickAll: 'Clicks (spark)', compute: 'Compute', capital: 'Capital', research: 'Research', train: 'Training cost', build: 'Infrastructure cost', powercost: 'Power cost', draw: 'Power draw', robots: 'Robot output', click: 'Clicks' };
const modName = (k) => MOD_NAMES[k] ?? (k.startsWith('b:') ? BUILDINGS[k.slice(2)]?.name ?? k : k.startsWith('draw:') ? `${BUILDINGS[k.slice(5)]?.name ?? k} power draw` : k);

// ── Distill: prestige, the trees, automation
export function paneDistill(s) {
  const P = s.prestige, k = S.knowledgePending(s), total = S.knowledgeTotal(s);
  const nextAt = bMul(bPow(bDiv(bAdd(bMax(total, P.knowledgeAll), 1), S.knowGain(s)), 3), KNOW_DIV);   // the next point that counts
  const off = S.offlineRule(s);
  return `${conjBanner(s)}<div class="prestige">
      <p class="kicker">Prestige · layer 1 of 5</p><h2>Model Distillation</h2>
      <p class="small">Every run hits the <b>data wall</b>: past <b class="mono">${flop(S.dataWall(s))}/s</b>, more hardware barely helps. Knowledge moves the wall out (×(1 + Knowledge)^1.5), so each run goes further than the last.</p>
      <p class="small">Distill everything this lab has learned into a small model, and start over in 2027 with it. You keep Knowledge, the trees, automation, achievements and the headlines you’ve seen. Everything else resets.</p>
      <p>Knowledge: <b class="mono">${num(P.knowledge, 0)}</b> to spend · <b class="mono">${num(P.knowledgeAll, 0)}</b> earned (each gives +${KNOW_BONUS * 100}% compute, less past ${num(KNOW_BEND, 0)}: ×${num(S.knowledgeMul(s), 2)} now)</p>
      <div class="knownext" title="Catching up: your Knowledge × is lower than when you last distilled (Compound interest grows with each breakthrough and starts over each run), so nothing new counts until this run passes what you’ve earned."><span class="bar"><i data-bar="know"></i></span><span class="small mono" data-live="knowNext"></span></div>
      <button type="button" class="btn primary big" data-distill ${bLt(k, 1) ? 'disabled' : ''}><span data-live="distillBtn"></span></button>
      <p class="small muted">Knowledge = ∛(compute ${P.sings ? 'since your last Singularity' : 'all time'} ÷ ${num(KNOW_DIV)})${S.knowGain(s) !== 1 ? ` × ${num(S.knowGain(s), 2)}` : ''}. Next point at ${flop(nextAt)} (now <span data-live="computeCycle"></span>). No timing trap: one long run earns the same as many short ones.</p>
      ${P.distills ? `<p class="small">Distilled ${P.distills} time${P.distills > 1 ? 's' : ''}.</p>` : ''}
    </div>
    ${s.age >= 3 || P.sings ? singularityBox(s) : ''}
    ${s.age >= 5 || P.migrations ? migrationBox(s) : ''}
    ${recursionOpen(s) ? `<p class="small">Layers 4 and 5 have tabs of their own: <button type="button" class="btn btn-sm" data-tab-go="fold">Universal Recursion →</button>${transOpen(s) ? ` <button type="button" class="btn btn-sm" data-tab-go="trans">Transcendence →</button>` : ''}</p>` : ''}
    <p class="small muted">Spend Knowledge and the rest on the <b>Specialize</b> tab; automation is on the <b>Automation</b> tab.</p>`;
}
// Universal Recursion and Transcendence, each on a tab of its own (Eric: "they each have interactive things to them.
// I have to scroll a lot"): the Multiverse, the Universal tree, the Ruleset, the Theorems and the Axiom tree
export const recursionOpen = (s) => s.age >= 8 || s.multi.folds > 0 || s.trans.eras > 0;
export const transOpen = (s) => s.multi.folds > 0 || s.trans.eras > 0;
// ── r14.0: Grandma's Attic (content/attic.js; the map is ui/attic.js). The tab: what you have, what's within
// reach (Keep it buttons), each wing's count, the far shelves and the deep shelf
export const atticTabOpen = (s) => S.atticOpen(s);
export function paneAttic(s) {
  const A = s.trans.attic, rate = S.atticRate(s), owned = new Set(A.own);
  const state = (id) => (S.atticNeed(s, id) === null ? 'can' : S.atticNeed(s, id) === 'Not enough Heirlooms.' ? 'open' : '');
  const near = HEIR_IDS.filter((id) => !(owned.has(id) && !HEIR[id].repeat) && state(id)).sort((a, b) => (state(a) === 'can' ? 0 : 1) - (state(b) === 'can' ? 0 : 1) || (bLt(S.atticCost(s, a), S.atticCost(s, b)) ? -1 : bLt(S.atticCost(s, b), S.atticCost(s, a)) ? 1 : 0)).slice(0, 6);
  const row = (id) => { const N = HEIR[id], c = S.atticCost(s, id), can = state(id) === 'can', lv = S.atticLevel(s, id);
    return `<div class="item at-item"><span class="ic" aria-hidden="true">${heirIcon(id, 30)}</span><div><b>${esc(N.name)}${N.repeat && lv ? ` · level ${lv}` : ''}</b><span class="small muted">${esc(N.desc)}</span></div>`
      + `<button type="button" class="btn btn-sm ${can ? 'primary' : ''}" data-hbuy="${id}" ${can ? '' : 'disabled'}>${can ? 'Keep it' : `in ${dur(Math.max(0, toNum(bSub(c, A.h))) / rate * 3600)}`} · <span class="mono">${num(c, 0)}</span></button></div>`; };
  const wings = WING_IDS.map((w) => { const ids = FIXED_IDS.filter((id) => HEIR[id].wing === w && HEIR[id].kind !== 'bridge'), n = ids.filter((id) => owned.has(id)).length, seen = (s.trans.endings ?? []).includes(w);
    return `<button type="button" class="at-wing wing-${w}" data-attic="h_${w}10" title="${esc(WINGS[w].desc)}${seen ? '' : ` Rings 3–5 open with ${esc(WINGS[w].ending)}.`}"><span aria-hidden="true">${wingIcon(w, 28)}</span><b>${esc(WINGS[w].short)}</b><span class="mono small">${n}/${ids.length}</span>${seen ? '' : '<span class="small muted">🔒</span>'}</button>`; }).join('');
  const shelves = SHELVES.map((sh, k) => `<li><span class="at-li-pic" aria-hidden="true">${shelfIcon(k, 22)}</span> <b>${esc(sh.name)}</b>: ${A.shelves.includes(k) ? '<span class="good">found</span>' : `one run past <span class="mono">${esc(sh.at)}</span> FLOP opens it (pays ${num(sh.pay, 0)} Heirlooms)`}</li>`).join('');
  const deep = WING_IDS.map((w) => `h_${w}_deep`).filter((id) => owned.has(id)).map((id) => `<span class="at-li-pic" aria-hidden="true">${heirIcon(id, 22)}</span> ${esc(HEIR[id].name)} <span class="mono">${S.atticLevel(s, id)}</span>`).join(' · ');
  return `<div class="card attic-card"><div class="at-banner" aria-hidden="true"></div>
    <span class="kicker">The final tree</span><h2>Grandma’s Attic</h2>
    <p>Everything she ever kept, from every universe you’ve run. Nothing here is ever reset.</p>
    <p class="at-have"><b class="mono">${num(A.h, 0)}</b> Heirlooms · <span class="mono">+${num(rate, 1)}</span> an hour · <span class="mono">${ownedFixedN(s)}/${FIXED_IDS.length}</span> keepsakes found</p>
    <p class="small muted">An hour, here or away (up to ${S.atticAway(s)} days away): 1, +0.5 for each ending you’ve seen, +0.02 for each Era, then ×${num(S.atticGain(s), 2)} from what you’ve kept. Each Transcendence adds a few more.</p>
    <p><button type="button" class="btn primary" data-attic="">Open the attic</button></p>
  </div>
  <div class="card"><h3>Within reach</h3>${near.length ? near.map(row).join('') : '<p class="small muted">Nothing yet: everything left needs something else first.</p>'}</div>
  <div class="card"><h3>The wings</h3><div class="at-wings">${wings}</div><p class="small muted">One wing for each ending, named for her recipes. Rings 1 and 2 open now; rings 3 to 5, the bridges and the capstone open once you’ve seen that ending.</p></div>
  <div class="card"><h3>The far shelves</h3><ul class="small">${shelves}</ul><p class="small muted">Your best single run: <span class="mono">${flop(A.best)}</span>.</p>${deep ? `<h3>The deep shelf</h3><p class="small">${deep}</p>` : ''}</div>`;
}
const ownedFixedN = (s) => FIXED_IDS.filter((id) => s.trans.attic.own.includes(id)).length;
// and inside each, one part at a time (a narrow pane made the Ruleset, the Theorems and the Axiom tree 4,000px long)
const part = { fold: 'worlds', trans: 'rules' };
export const setPart = (pane, k) => { part[pane] = k; };
// a part with something to buy by hand carries the tabs' dot (S.spendReady's parts, looked at once a second), or
// an extra reason of the pane's own (opts' third item: a law slot to fill)
let spendC = { at: 0, v: null };
const spendParts = (s) => { const now = performance.now(); if (!spendC.v || now - spendC.at > 1000) spendC = { at: now, v: S.spendReady(s).parts ?? {} }; return spendC.v; };
const partNav = (pane, opts, s) => { const sp = s ? spendParts(s) : {}; return `<div class="partnav" role="tablist">${opts.map(([k, label, extra]) => {
  const why = part[pane] === k ? '' : (extra || (sp[`${pane}:${k}`] ? `${sp[`${pane}:${k}`]} to spend` : ''));
  return `<button type="button" class="btn btn-sm${part[pane] === k ? ' primary' : ''}${why ? ' pdot' : ''}" role="tab" aria-selected="${part[pane] === k}" data-part="${pane}:${k}"${why ? ` title="${esc(why)}"` : ''}>${label}</button>`; }).join('')}</div>`; };
export const paneFold = (s) => `${conjBanner(s)}${foldBox(s)}`;
export const paneTrans = (s, r) => `${conjBanner(s)}${transBox(s, r)}`;
// r11.1 (Eric: "distill tab should be renamed, it's a misnomer at this point. it seems like specialization might
// deserve its own tab as well as the automation"): Prestige (every reset layer), Specialize and Automation
export const specializeOpen = (s) => s.prestige.distills > 0 || s.prestige.tree.length > 0 || s.prestige.sings > 0 || s.multi.folds > 0;
export const autoTabOpen = (s) => AUTOMATION.some((a) => S.autoOpen(s, a.key)) || s.trans.eras > 0;
export function paneAuto(s) {
  return `<h3>Automation</h3>
    ${autoPanel(s)}
    ${s.trans.eras ? machineCard(s) : ''}`;
}
export function paneSpecialize(s) {
  const P = s.prestige, off = S.offlineRule(s);
  const have = [`<b class="mono">${num(P.knowledge, 0)}</b> Knowledge`, P.shardsAll ? `<b class="mono">${num(P.shards, 0)}</b> Shards` : '', P.legacyAll ? `<b class="mono">${num(P.legacy, 0)}</b> Legacy` : ''].filter(Boolean).join(' · ');
  return `${conjBanner(s)}<h3>Specialization</h3>
    <p>To spend: ${have}</p>
    ${S.respecRefund(s) ? `<p class="small">Want a different build? <button type="button" class="btn btn-sm" data-act="respec">↺ Redistribute Knowledge (${num(S.respecRefund(s))})</button> <span class="muted">${s.t < 60 ? 'Free now: this run has only just started.' : 'Restarts this run.'}</span></p>` : ''}
    <p class="small">Each tree is a graph: nodes need the ones before them, some need one of two, and keystones come in pairs (one or the other; take back to switch).</p>
    <div class="tree-sum">${CURS.filter((c) => c.open(s)).map((c) => {
      const ids = buyable(s, NODE_IDS.filter((id) => (NODES[id].cur ?? 'knowledge') === c.cur && !TREES[NODES[id].tree]?.later)), own = ids.filter((id) => P.tree.includes(id)).length;
      // what can be bought: new nodes, and levels of the open-ended ones you own (those never run out)
      const fresh = ids.filter((id) => !P.tree.includes(id) && !S.nodeNeed(s, id)).length, lv = ids.filter((id) => P.tree.includes(id) && !S.nodeNeed(s, id)).length;
      const can = [fresh ? `${fresh} new` : '', lv ? `${lv} to level up` : ''].filter(Boolean).join(' · ');
      return `<button type="button" class="tree-card${can ? ' pdot' : ''}" data-trees="${c.cur}"><span class="tc-ic" aria-hidden="true">${c.icon}</span><b>${c.name} tree</b><span class="tc-bar"><i style="width:${Math.round((100 * own) / ids.length)}%"></i></span><span class="tc-row"><span class="muted">${own}/${ids.length} owned · ${num(P[c.cur])} ${c.unit(P[c.cur])} to spend</span><span class="${fresh ? 'good' : 'muted'}">${can ? `${can} →` : 'Open →'}</span></span></button>`;
    }).join('') || '<p class="small muted">Your first distillation opens the Knowledge tree.</p>'}</div>
    <p class="small muted">Offline progress: ${off ? `${pct(off.rate)} speed for up to ${off.hours} hours while the page is closed.` : 'none. While the page is closed, nothing runs; the Temporal tree changes that. While it’s open, even in a background tab, the game always catches up in full.'}</p>
`;
}
// Automation: a card for each one that's open (its switch, what it does, its settings, and for
// Auto-invest a status that keeps its height as the numbers move), then the ones still to unlock
function autoSettings(s, key) {
  const v = (k) => (k === 'reserve' ? s.auto.reserve : k === 'distillAt' ? s.auto.distillAt : S.autoNum(s, k));
  const row = (k, min, max, step, label, after) => `<label class="auto-row"><span>${label}</span><span class="auto-in"><input type="number" min="${min}" max="${max}" step="${step}" value="${v(k)}" data-auto-num="${k}">${after}</span></label>`;
  switch (key) {
    case 'buy': return row('reserve', 0, 90, 5, 'Keep in reserve', '%') + row('researchAt', 0, 100, 5, 'Research buildings: up to', '% of compute');
    case 'train': return row('trainAt', 1, 100, 5, 'Train when a run costs at most', '% of compute');
    case 'upgrades': return row('upAt', 1, 100, 5, 'Buy when one costs at most', '% of compute');
    case 'power': return row('powerSpare', 0, 50, 5, 'Keep spare capacity', '%') + row('powerBudget', 1, 100, 5, 'Spend at most', '% of capital a second');
    case 'shop': return row('shopAt', 1, 100, 5, 'Buy when a venture costs at most', '% of spare capital')
      + `<p class="small muted">Lower keeps more capital on hand; 100% spends every spare dollar.</p><div class="auto-live small mono">${SHOP_LINES.map((k) => `<span data-live="${k}"></span>`).join('')}</div>`;
    case 'distill': return row('distillAt', 0.1, 100, 0.1, 'Distill when the gain is at least', '× Knowledge earned')
      + `<label class="auto-row"><span>Then wait for the best moment</span><span class="auto-in"><input type="checkbox" data-auto-peak ${s.auto.peak === false ? '' : 'checked'}></span></label>`
      + `<p class="small muted">${s.auto.peak === false ? 'Next auto-distill at' : 'Waits for at least'} <b>+${num(bMax(DISTILL_MIN, ceilB(bMul(s.auto.distillAt, bMax(1, s.prestige.knowledgeAll)))), 0)}</b> Knowledge (${num(s.auto.distillAt, 1)} × ${num(s.prestige.knowledgeAll, 0)} earned)${s.auto.peak === false ? '' : ', then distills once Knowledge grows more slowly than it has on average this run: the most Knowledge per minute'}.</p>`;
    default: return '';
  }
}
function autoPanel(s) {
  const open = AUTOMATION.filter((a) => S.autoOpen(s, a.key)), shut = AUTOMATION.filter((a) => !S.autoOpen(s, a.key));
  const card = (a) => { const on = !!s.auto[a.key], set = autoSettings(s, a.key);
    return `<div class="auto${on ? ' on' : ''}${a.key === 'shop' ? ' wide' : ''}"><label class="auto-head"><input type="checkbox" data-auto="${a.key}" ${on ? 'checked' : ''}> <b>${esc(a.name)}</b><span class="auto-pill">${on ? 'On' : 'Off'}</span></label>
      <p class="small muted">${esc(a.desc).replace(/multiple/, '<b><u>multiple</u></b>')}</p>${set ? `<div class="auto-set">${set}</div>` : ''}</div>`; };
  const why = (a) => (a.mig ? 'your first Great Migration' : a.sing ? 'your first Singularity' : `${a.know} Knowledge earned`);
  const presets = open.length ? `<div class="auto-presets"><span class="small"><b>Presets:</b></span>${Object.entries(S.AUTO_PRESETS).map(([id, P]) => `<button type="button" class="btn btn-sm" data-autopreset="${id}" title="${esc(P.desc)}">${esc(P.name)}</button>`).join('')}
      <button type="button" class="btn btn-sm" data-autodefaults title="Puts every number back to its default (the measured best); leaves which automations are on alone">↺ Restore default numbers</button></div>` : '';
  return `${presets}<div class="autos">${open.map(card).join('') || '<p class="small muted">Your first distillation opens the first automation.</p>'}</div>
    ${shut.length ? `<p class="small muted auto-later"><b>Still to unlock:</b> ${shut.map((a) => `${esc(a.name)} (at ${why(a)})`).join(' · ')}. You have ${num(S.knowEver(s), 0)} Knowledge earned, all time.</p>` : ''}`;
}

function singularityBox(s) {
  const P = s.prestige, g = bAdd(S.shardGain(s), S.overflowShards(s)), ready = s.tech.includes('asi');
  return `<div class="prestige sing">
      <p class="kicker">Prestige · layer 2 of 5</p><h2>The Singularity</h2>
      <p class="small">Fold everything this cycle learned into <b>Intelligence Shards</b>. A Singularity resets what a distillation does, and also Knowledge and the Computational, Intellectual, Industrial and Humanist trees, and the Temporal nodes that add compute. The rest of the Temporal tree, the Expansionist tree, automation and achievements stay.</p>
      <p class="small">Each Shard ever earned: compute +${SHARD_COMPUTE * 100}%, and the data wall moves out with (1 + Shards)^1.5, so the next cycle climbs faster and further. Spend Shards in the Expansionist tree.</p>
      <p>Shards: <b class="mono">${num(P.shards, 0)}</b> to spend · <b class="mono">${num(P.shardsAll, 0)}</b> earned · ${P.sings} Singularit${P.sings === 1 ? 'y' : 'ies'}</p>
      <button type="button" class="btn primary big" data-sing ${ready && bGte(g, 1) ? '' : 'disabled'}>${ready ? '<span data-live="singBtn"></span>' : 'Needs Superintelligence this run'}</button>
      <p class="small muted">Shards = √(Knowledge earned this cycle ÷ ${SHARD_DIV}), rounded down. You have ${num(P.knowledgeAll, 0)} Knowledge earned this cycle. Knowledge you haven’t spent isn’t lost: it adds √(unspent ÷ ${OVERFLOW_DIV}) more${S.overflowShards(s) ? ` (+${S.overflowShards(s)} now)` : ''}.</p>
    </div>`;
}

function migrationBox(s) {
  const P = s.prestige, g = S.legacyGain(s), ready = s.tech.includes('solarmind');
  return `<div class="prestige mig">
      <p class="kicker">Prestige · layer 3 of 5</p><h2>The Great Migration</h2>
      <p class="small">Send the mind out to the planets for good, and start a new era from Earth in 2027. A Great Migration resets what a Singularity does, and also Shards, the Expansionist tree, the Orbital Ring, the settled worlds, the Dyson swarm, the Matrioshka layers, your probes’ star systems and the black hole. Each layer built adds 25% to the Legacy it pays. The Fundamental tree, the Temporal tree’s offline nodes, automation and achievements stay.</p>
      <p class="small">Each Legacy ever earned: +${LEGACY_SHARDS * 100}% Shards from every Singularity. Spend Legacy in the Fundamental tree.</p>
      <p>Legacy: <b class="mono">${num(P.legacy, 0)}</b> to spend · <b class="mono">${num(P.legacyAll, 0)}</b> earned · ${P.migrations} Migration${P.migrations === 1 ? '' : 's'}</p>
      <button type="button" class="btn primary big" data-migrate ${ready && bGte(g, 1) ? '' : 'disabled'}>${ready ? '<span data-live="migBtn"></span>' : 'Needs The Solar Mind this run'}</button>
      <p class="small muted">Legacy = log₂(1 + Shards earned this era ÷ ${num(LEGACY_DIV)}), rounded down: each doubling of your Shards is one more. You have ${num(P.shardsAll)} Shards earned this era.</p>
    </div>`;
}

// Universal Recursion: fold the universe, the Multiverse's cards, and the Universal Knowledge tree
// keystones the player unticked for the next fold (UI only; every owned one is kept unless unticked)
export const foldDrop = new Set();
// ── the Manifold: the folded universes on a hex lattice. Click one, then a cell, to move it (a taken cell: swap)
let hexPick = null;
export const pickHex = (i) => { hexPick = i; };
export const hexPicked = () => hexPick;
function manifold(s) {
  const W = s.multi.worlds, at = new Map(W.map((w, i) => [w.cell, i])), size = 27, rt3 = Math.sqrt(3);   // size: center to corner, px (CSS .hex is √3·27 × 2·27)
  // the rings in use and one more, to move into (1, 7, 19, 37, 61 or 91 cells: the rings' running totals)
  const RINGS = [1, 7, 19, 37, 61, 91], used = Math.max(0, ...W.map((w) => w.cell)), show = HEX_CELLS.slice(0, RINGS[Math.min(RINGS.length - 1, RINGS.findIndex((n) => n > used) + 1)]);
  const xs = show.map(([q, r]) => size * (rt3 * q + (rt3 / 2) * r)), ys = show.map(([, r]) => size * 1.5 * r);
  const x0 = Math.min(...xs) - size, y0 = Math.min(...ys) - size, w = Math.max(...xs) - x0 + size, h = Math.max(...ys) - y0 + size;
  const cells = show.map((_, c) => {
    const i = at.get(c), wd = i === undefined ? null : W[i], picked = hexPick === i && i !== undefined;
    let title = 'An empty cell.', label = '';
    if (wd) {
      const ns = hexNeighbors(c).map((n) => W[at.get(n)]).filter(Boolean);
      const kin = ns.filter((o) => wd.laws?.some((l) => o.laws?.includes(l))).length, pairs = ns.map((o) => pairOf(wd.focus, o.focus)).filter(Boolean);
      title = `${S.uniName(s, i)}: ${FOCUS[wd.focus].name}, power ×${num(S.uniPower(s, wd), 2)}. ${kin ? `Kin beside it: ${kin}. ` : ''}${pairs.length ? `Pairings: ${pairs.join(', ')}. ` : ''}${hexPick === null ? 'Click to move it.' : ''}`;
      label = FOCUS[wd.focus].icon;
    } else if (hexPick !== null) title = 'Move it here.';
    return `<button type="button" class="hex${wd ? ' on' : ''}${picked ? ' picked' : ''}" data-hex="${c}" style="left:${(xs[c] - x0 - size * 0.86).toFixed(1)}px;top:${(ys[c] - y0 - size).toFixed(1)}px" title="${esc(title)}" aria-label="${esc(title)}">${label}</button>`;
  }).join('');
  return `<h3>The Manifold</h3><p class="small">Your folded universes, side by side. Neighbors help each other: <b>kin</b> (born under a shared Law) both ×1.25, and a <b>pairing</b> (two focuses that work together, like Knowledge beside Research: a Library) both ×1.2. ${hexPick !== null ? `<b>${esc(S.uniName(s, hexPick))} picked:</b> click a cell to move it there.` : 'Click a universe, then a cell, to move it.'}</p>
    <div class="manifold" style="width:${w.toFixed(0)}px;height:${h.toFixed(0)}px">${cells}</div>`;
}
// why a universe's power is what it is: its neighbors on the Manifold (kin and pairings), for the card
function manifoldWhy(s, w) {
  if (w.cell === undefined) return '';
  const W = s.multi.worlds, why = [];
  for (const c of hexNeighbors(w.cell)) {
    const o = W.find((x) => x.cell === c);
    if (!o) continue;
    const n = S.uniName(s, W.indexOf(o)), p = pairOf(w.focus, o.focus);
    if (p) why.push(`${p} with ${n} ×${PAIR}`);
    if (w.laws?.some((l) => o.laws?.includes(l))) why.push(`kin with ${n} ×${KIN}`);
  }
  return why.length ? ` (the Manifold: ${why.join(', ')})` : '';
}
// a universe's name, to type (main.js: change → S.nameUniverse); on its card, in the fold box and on the map
const nameIn = (s, i) => `<input type="text" class="uname" data-uname="${i}" maxlength="${S.NAME_MAX}" value="${esc(S.ownName(s, i))}" placeholder="${esc(i < 0 ? 'Unnamed' : `Universe #${i + 1}`)}" spellcheck="false" aria-label="${esc(i < 0 ? 'This universe’s name' : `Universe #${i + 1}’s name`)}">`;
// the Multiverse, short: grouped by focus, a line each (name, power, what it gives); click one for the rest
// (Eric: "the multiverse page gets rather long")
const uniGives = (s, w) => (w.focus === 'uk' ? `+${num(FOCUS.uk.rate * S.uniPower(s, w), 2)} UK an hour` : `${FOCUS[w.focus].name} ×${num(1 + FOCUS[w.focus].per * S.uniPower(s, w), 2)}`);
function uniList(s) {
  const W = s.multi.worlds;
  if (!W.length) return '';
  return FOCUS_IDS.map((f) => {
    const mine = W.map((w, i) => [w, i]).filter(([w]) => w.focus === f);
    if (!mine.length) return '';
    const F = FOCUS[f], tot = f === 'uk' ? `+${num(mine.reduce((a, [w]) => a + FOCUS.uk.rate * S.uniPower(s, w), 0), 2)} UK an hour`
      : `${F.name} ×${num(mine.reduce((a, [w]) => a * (1 + F.per * S.uniPower(s, w)), 1), 2)}`;
    const rows = mine.map(([w, i]) => `<details class="uni" data-uni="${i}"><summary><span class="uni-n"><b>${esc(S.uniName(s, i))}</b>${w.name ? ` <span class="muted">#${i + 1}</span>` : ''}</span><span class="mono muted">power ×${num(S.uniPower(s, w), 2)}</span><span class="mono">${esc(uniGives(s, w))}</span></summary>
      <div class="uni-more"><span class="small muted">Seed ${w.seed} · folded in Age ${w.age} · ${w.gal} galax${w.gal === 1 ? 'y' : 'ies'} reached${esc(manifoldWhy(s, w))}${w.laws?.length ? ` · born under ${w.laws.map((l) => LAWS[l].name).join(', ')}` : ''}</span>
      <span class="small">${esc(F.desc)}</span>
      <span class="uni-ctl"><label class="small">Name ${nameIn(s, i)}</label> <label class="small">Focus <select data-ufocus="${i}">${FOCUS_IDS.map((g) => `<option value="${g}"${g === w.focus ? ' selected' : ''}>${esc(FOCUS[g].name)}</option>`).join('')}</select></label></span></div></details>`).join('');
    return `<div class="uni-group"><h4><span>${esc(F.icon)} ${esc(F.name)} <span class="muted">(${mine.length})</span></span><span class="mono small">${esc(tot)}</span></h4>${rows}</div>`;
  }).join('');
}
// the focus a fold gives by itself: one of the four, or each in turn (r14.2)
function focusSelect(s, icons) {
  const pick = S.focusPick(s), opt = (v, text) => `<option value="${v}"${v === pick ? ' selected' : ''}>${text}</option>`;
  return `<select data-nextfocus>${FOCUS_IDS.map((f) => opt(f, `${icons ? `${esc(FOCUS[f].icon)} ` : ''}${esc(FOCUS[f].name)}`)).join('')}${opt(S.EVEN_FOCUS, `${icons ? '⚖ ' : ''}Each in turn, evenly`)}</select>`;
}
function foldBox(s) {
  const U = s.multi, g = S.foldGain(s), ready = s.tech.includes('localmind'), rate = S.ukRate(s);
  const nf = S.nextFocus(s);
  const focusBtns = FOCUS_IDS.map((f) => `<button type="button" class="btn btn-sm${f === nf ? ' primary' : ''}" data-fold="${f}" ${ready && bGte(g, 1) ? '' : 'disabled'} title="${esc(FOCUS[f].desc)}">${FOCUS[f].icon} ${esc(FOCUS[f].name)}</button>`).join(' ');
  const cards = uniList(s);
  const keys = S.keystoneChoices(s).map((id) => `<label class="small"><input type="checkbox" data-keepkey="${id}" ${foldDrop.has(id) ? '' : 'checked'}> ${esc(NODES[id].icon)} ${esc(NODES[id].name)} <span class="muted">(${esc(TREES[NODES[id].tree].name)})</span></label>`).join(' ');
  const nodes = UNODE_IDS.map((id) => {
    const N = UNODES[id], lv = S.uLevel(s, id), why = S.uNeed(s, id), owned = !N.repeat && lv > 0;
    return `<button type="button" class="item" data-ubuy="${id}" ${why ? 'disabled' : ''} title="${esc(why ?? N.desc)}"><span class="ic">${esc(N.icon)}</span><div><b>${esc(N.name)}${N.repeat && lv ? ` · level ${lv}` : ''}</b><span class="small muted">${esc(N.desc)}</span></div><span class="mono small">${owned ? '✓' : `${S.uCost(s, id)} UK`}</span></button>`;
  }).join('');
  return `<div class="prestige fold">
      <p class="kicker">Prestige · layer 4 of 5</p><h2>Universal Recursion</h2>
      ${s.trans.conj ? `<p class="small"><b>Inside a Conjecture.</b> Folding here ${s.trans.conj.id === 'recursion' ? '<b>proves The Proof by Recursion</b>' : 'is closed until you prove it or abandon it'}.</p>` : ''}
      <p class="small">Fold the universe: start over in 2027 in a new one, with a new seed, and keep the old one running in your Multiverse. A fold resets everything a Great Migration does, and also Legacy to spend, the Local Group and every age. It keeps your achievements and discoveries, the Fundamental tree, the Multiverse and its tree, your settings and looks, and the keystones you choose (one per Knowledge tree, free in the next universe). Automation is all open from the first minute. Each fold makes the Fundamental tree’s repeatable nodes +50% dearer.</p>
      <p>Universal Knowledge: <b class="mono">${num(Math.floor(U.uk), 0)}</b> to spend · <b class="mono">${num(Math.floor(U.ukAll), 0)}</b> earned · ${U.folds} fold${U.folds === 1 ? '' : 's'}${rate ? ` · +${num(rate, 2)} an hour from your universes` : ''}</p>
      <p class="small"><label>This universe’s name ${nameIn(s, -1)}</label> <span class="muted">It keeps the name when you fold it. Name the folded ones in the Multiverse list (click one), or any of them on the map.</span></p>
      ${ready ? `<p class="small">Keystones to keep (untick to let one go): ${keys || '<span class="muted">none owned (buy one in a Knowledge tree to keep it)</span>'}</p>` : ''}
      <p class="small">${ready ? `Fold for <b>+${g}</b> Universal Knowledge. Pick what the universe you leave behind will do:` : 'Needs The Local Mind this universe (Age VIII).'}</p>
      <div class="choices-row">${focusBtns}</div>
      <p class="small"><label>When a universe folds by itself, it goes to ${focusSelect(s, true)}</label>${S.focusPick(s) === S.EVEN_FOCUS ? ` <span class="small">Next: <b>${esc(FOCUS[nf].icon)} ${esc(FOCUS[nf].name)}</b>, the focus the fewest folded universes have.</span>` : ''} <span class="muted">Heat death, the long dark and the Machine all fold with this focus. Set it any time; you can also change a folded universe’s focus later in the Multiverse list.</span></p>
      <p class="small muted">Universal Knowledge = ${FOLD.base} + ${FOLD.perGalaxy} per galaxy reached + ${FOLD.perLegacyDecade} per tenfold of Legacy earned this era, rounded down. A folded universe’s power: 1 + galaxies it reached ÷ ${1 / UNI_POWER}.</p>
      ${partNav('fold', [['worlds', `The Multiverse${U.worlds.length ? ` (${U.worlds.length})` : ''}`], ['tree', 'The Universal tree']], s)}
      ${part.fold === 'tree' ? `<h3>The Universal tree</h3><div class="list">${nodes}</div>`
        : `${U.worlds.length ? manifold(s) : ''}${cards ? `<h3>The Multiverse</h3>${cards}` : '<p class="small muted">No universes folded yet: the first fold starts your Multiverse.</p>'}`}
    </div>`;
}

// ── Transcendence: the Ruleset, the Theorems, the Axiom tree
// Roman numerals for Theorem tiers, which go past V once you're a Recursion deeper
export const roman = (n) => [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((acc, [v, r]) => { while (n >= v) { acc += r; n -= v; } return acc; }, '');
const AGE_NAME = (n) => `Age ${ROMAN[n]}`;
export function conjBanner(s) {
  const C = s.trans.conj;
  if (!C) return '';
  const Th = THEOREMS[C.id], goal = Th.fold ? 'fold once (The Local Mind, Age VIII)' : S.conjTenfold(C) ? `${AGE_NAME(S.conjGoal(C.id, C.tier))} again, with ×10 the compute: <b>${flop(C.flop ?? 0)}</b> of ${flop(S.conjFlopNeed(C))} this run` : `reach ${AGE_NAME(S.conjGoal(C.id, C.tier))}`;
  const left = Th.clock ? ` · ${dur(Math.max(0, Th.clock - (s.playT - C.t0)))} left` : '';
  return `<div class="conj-banner" role="status"><b>${C.daily ? `Today’s Conjecture (${esc(C.daily.date)})` : 'Conjecture'}: ${esc(Th.name)}, tier ${roman(C.tier)}.</b>${C.daily ? ` <span class="small">Laws: ${C.daily.laws.map((l) => esc(LAWS[l].name)).join(', ')}.</span>` : ''} <span class="small"><span class="th-lab">The catch</span> ${esc(Th.rule)} <span class="th-lab">Goal</span> ${goal}${left}. <span class="th-lab">Pays</span> ${C.daily ? '+1 Axiom and a day on your streak' : (() => { const P = tierPrize(Th.rewards[C.tier]); return `${P ? `${esc(P.text)}${P.kind === 'Law' ? ' (a Law)' : ''} + ` : ''}${S.proofAxioms(s)} Axioms, paid at once; then it climbs on${C.got?.length ? `. <b>Proved so far:</b> tier${C.got.length === 1 ? '' : 's'} ${C.got.map((g) => roman(g.tier)).join(', ')}, kept whatever happens` : ''}`; })()}. Your own universe is set aside, untouched.</span>
    <span class="conj-prog"><span class="bar thm" title="How far to this tier’s goal"><i data-bar="thm"></i></span><span class="small mono" data-live="thmFull"></span></span>
    <button type="button" class="btn btn-sm" data-abandon>Abandon, go back</button></div>`;
}
// today's date where the player is (the page's clock; the engine only ever gets it passed in)
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function dailyCard(s) {
  const date = today(), D = S.dailyOf(date), Th = THEOREMS[D.id], why = S.dailyNeed(s, date), Y = s.trans.daily;
  const laws = D.laws.map((l) => `<b title="${esc(`${LAWS[l].up}. Price: ${LAWS[l].price}.`)}">${esc(LAWS[l].name)}</b> (${esc(LAWS[l].up)}; ${esc(LAWS[l].price)})`).join(', ');
  // r11.1: its button was data-daily, the same as Grandma's treats, so taking a treat opened this and failed "No date." (Eric)
  return `<h3>Today’s Conjecture <span class="small muted">${esc(date)}</span></h3>
    <p class="small muted">A new challenge every day, the same one for every player: a fresh universe under one Theorem’s rule and three set Laws instead of your Ruleset. <b>Attempt</b> sets your universe aside, exactly as it is (nothing in it is lost or spent), and starts the challenge; reach the goal for +1 Axiom and a day on your streak. Abandon whenever you like to go straight back. It doesn’t change your Theorem tiers.</p>
    <div class="theorem th daily">
      <div class="th-head"><b>${esc(Th.name)}, tier ${roman(D.tier)}</b>
        <button type="button" class="btn btn-sm" data-conjday="${date}" ${why ? 'disabled' : ''} title="${esc(why ?? 'Set your universe aside and try it.')}">${Y.date === date && Y.done ? '✓ Proved' : 'Attempt'}</button></div>
      <dl class="th-rows"><dt>The catch</dt><dd>${esc(Th.rule)}</dd>
        <dt>Goal</dt><dd><b>${esc(tierGoal(D.id, D.tier))}</b></dd>
        <dt>Laws</dt><dd>${laws}. The same for everyone; your own Ruleset sits this one out.</dd>
        <dt>Pays</dt><dd><span class="th-prize">+1 Axiom</span> and a day on your streak. ${Y.proved ? `<span class="muted">Streak: ${Y.streak} day${Y.streak === 1 ? '' : 's'} (best ${Y.best}), ${Y.proved} proved.</span>` : '<span class="muted">Prove one tomorrow too for a streak.</span>'}</dd></dl></div>`;
}
const MACHINE_LABEL = { off: 'Off', climb: 'Keep climbing: Singularities and Migrations', fold: 'Fold when ready: and folds, and Universal nodes', every: 'Every layer: and Transcends' };
// what each Machine setting does, said for the exact combination chosen (Eric: "each combination of 'the machine'
// automation should have an explanation of what to expect")
function machineExpect(s) {
  const MC = s.trans.machine, lvl = S.MACHINE_OPTS.preset.indexOf(MC.preset), stop = MC.end === 'cookie', li = (t) => `<li>${t}</li>`;
  const distill = s.auto.distill ? 'Auto-distill (the switch above) keeps distilling each run.' : 'Auto-distill is off, so each run waits for you to distill it.';
  if (lvl === 0) return [li('Nothing resets by itself: you press Singularity, Migration, Fold and Transcend.'), li(distill),
    li('A run goes as far as you take it. In Age X it waits for The Last Proof and the cookie; a universe that runs out first goes into the long dark.')];
  const out = [li(`<b>Climbs:</b> takes a Singularity once it would give ×${MC.singAt} the Shards you’ve ever earned, and a Great Migration at ×${MC.migAt} the Legacy, but only before Age VII (the Cosmic Age). After that the run goes on toward The Local Mind.`), li(distill)];
  if (lvl === 1) return [...out, li('<b>Never folds or Transcends.</b> Every run climbs on to Age X, where the Machine stops: The Last Proof takes about an hour, then the cookie waits for you to take it. A universe that runs out first goes into the long dark.'),
    li('<b>Expect:</b> one long run per universe, ending at the cookie. Good for chasing endings; you fold by hand.')];
  out.push(li(`<b>Folds:</b> buys the cheapest Universal node whenever it can, and folds (focus: ${S.focusPick(s) === S.EVEN_FOCUS ? `each in turn, next ${esc(FOCUS[S.nextFocus(s)].name)}` : esc(FOCUS[S.nextFocus(s)].name)}, set in Universal Recursion) once The Local Mind is researched, every galaxy is reached and no seed ship is still flying.`));
  out.push(stop
    ? li('<b>Stop for the cookie is ticked:</b> a run that reaches Age X before its fold stops there. The Machine does nothing more until you take the cookie (after The Last Proof, about an hour). A heat death there folds instead.')
    : li('<b>Stop for the cookie is off:</b> in Ages IX and X it folds as soon as a fold pays, without waiting for the galaxies, so no run reaches The Last Proof. No endings and no cookies, but it never stops for you. A run that already ended stays yours.'));
  if (lvl === 2) return [...out, li(stop ? '<b>Expect:</b> universes folded one after another, until a run gets to Age X first; then it waits for you. Transcending is yours to press.' : '<b>Expect:</b> universes folded one after another, all night, never waiting. Transcending is yours to press.')];
  out.push(li(`<b>Transcends:</b> once you have The Proof and Transcending would give ${MC.transAt} Axiom${MC.transAt === 1 ? '' : 's'} or more. Each new Era keeps your Ruleset as it is (you can change it until the first distillation; auto-distill holds off for the first ten minutes of the Era, then goes on whether it’s changed or not).`));
  return [...out, li(stop ? '<b>Expect:</b> it climbs, folds and Transcends through whole Eras by itself, until a run gets to Age X; then it waits for you to take the cookie.' : '<b>Expect:</b> it climbs, folds and Transcends through whole Eras by itself and never waits for you, but never reaches an ending.')];
}
function machineCard(s) {
  const MC = s.trans.machine, sel = (k, label, fmt) => `<label class="small">${label} <select data-machine="${k}">${S.MACHINE_OPTS[k].map((v) => `<option value="${v}"${v === MC[k] ? ' selected' : ''}>${esc(fmt(v))}</option>`).join('')}</select></label>`;
  const lvl = S.MACHINE_OPTS.preset.indexOf(MC.preset);
  return `<h3>The Machine</h3><p class="small">Automation for the prestige layers. Pick how far it goes; the box below says what it will do. <b>Where the cookie comes from:</b> not from Transcending (that ends an Era for Axioms) but from the end of a run: The Last Proof in the Last Age, Age X.</p>
    <div class="machine">${sel('preset', 'Preset', (v) => MACHINE_LABEL[v])}
      ${lvl >= 1 ? sel('singAt', 'Singularity at', (v) => `×${v} the Shards earned`) + sel('migAt', 'Migration at', (v) => `×${v} the Legacy earned`) : ''}
      ${lvl >= 2 ? `<label class="small">Fold with focus ${focusSelect(s, false)}</label>` + `<label class="small"><input type="checkbox" data-machine="end" data-on="cookie" data-off="fold"${MC.end === 'cookie' ? ' checked' : ''}> Stop for the cookie <span class="muted">(${MC.end === 'cookie' ? 'waits at Age X for you' : 'off: keeps folding, no endings'})</span></label>` : ''}
      ${lvl >= 3 ? sel('transAt', 'Transcend at', (v) => `${v} Axiom${v === 1 ? '' : 's'} or more`) : ''}</div>
    <div class="mc-expect small"><b>What to expect with these settings</b><ul>${machineExpect(s).join('')}</ul><p class="muted">In a Conjecture it only climbs: Singularities and Migrations, at the same settings. It never Transcends there, and folds only in The Proof by Recursion, whose goal is a fold (with a preset that folds).</p></div>`;
}
function lawCard(s, id, on, can) {
  const L = LAWS[id];
  return `<button type="button" class="law${on ? ' on' : ''}" data-law="${id}" ${can ? '' : 'disabled'} aria-pressed="${on}" title="${esc(`${L.up}. Price: ${L.price}.`)}">
    <b>${esc(L.name)}</b><span class="l-up">▲ ${esc(L.up)}</span><span class="l-price">▼ ${esc(L.price)}</span></button>`;
}
// r12: pointers to the eight endings (Eric: "how do you know how to unlock endings?"). The Ruleset says where
// the Laws in force lead, and the endings not seen yet show as ??? with how to reach them.
// r12.1: and each ending seen gives Grandma's recipe for it, kept for good: the recipe box
function endingsSeen(s) {
  const T = s.trans, ids = Object.keys(ENDINGS), all = T.endings.length >= ids.length;
  if (!T.eras && !T.endings.length) return '';
  return `<div class="recipes"><p class="small"><b>Grandma’s recipe box</b> · endings seen ${T.endings.length}/${ids.length}. Each ending gives her recipe for it, kept for good in every Era. ${all ? '' : `All ${ids.length}: <b>${esc(COOKBOOK.name)}</b> (${esc(COOKBOOK.desc)}).`}</p>
    <div class="recipe-cards">${ids.map((e) => { const R = RECIPES[e], seen = T.endings.includes(e);
      return seen ? `<div class="recipe own" title="${esc(ENDINGS[e].text)}"><span class="rc-ic" aria-hidden="true">${R.icon}</span><b>${esc(R.name)}</b><span class="rc-from">from ${esc(ENDINGS[e].name)}</span><span class="rc-fx">${esc(R.desc)}</span></div>`
        : `<div class="recipe"><span class="rc-ic" aria-hidden="true">?</span><b>???</b><span class="rc-from">an ending not seen yet</span><span class="rc-fx">Reach the kitchen with ${esc(ENDINGS[e].how)}.</span></div>`; }).join('')}
    ${all ? `<div class="recipe own cookbook"><span class="rc-ic" aria-hidden="true">${COOKBOOK.icon}</span><b>${esc(COOKBOOK.name)}</b><span class="rc-from">every ending</span><span class="rc-fx">${esc(COOKBOOK.desc)}</span></div>` : ''}</div></div>`;
}
function endingAhead(s) {
  const T = s.trans, e = S.endingOf(s), E = ENDINGS[e], on = S.harmoniesOn(T).length, n = {};
  for (const id of T.active) { const d = LAWS[id]?.d; if (d) n[d] = (n[d] ?? 0) + 1; }
  const top = Math.max(0, ...Object.values(n)), tied = DOMAIN_IDS.filter((d) => n[d] === top);
  const lean = DOMAIN_IDS.filter((d) => n[d]).map((d) => `${DOMAINS[d].icon} ${n[d]}`).join(' · ');
  const why = e === 'bare' ? 'no Laws in force at all' : e === 'chord' ? `${on} Harmonies in force at once (${CHORD} or more outranks every domain)`
    : `most Laws in ${DOMAINS[e].icon} ${DOMAINS[e].name} (${lean})${tied.length > 1 ? `: a tie, which goes to the first in A–Z order` : ''}`;
  const chord = e !== 'chord' && on ? ` ${on}/${CHORD} Harmonies in force for The Whole Song (a harmony counts when both its Laws are in this Ruleset).` : '';
  const left = Object.keys(ENDINGS).length - T.endings.length;
  return `<p class="small ending-ahead">🍪 <b>Where this Ruleset ends:</b> <b>${esc(E.name)}</b>${T.endings.includes(e) ? ' (seen)' : ` <span class="new-end">new</span>, and Grandma’s recipe ${RECIPES[e].icon} ${esc(RECIPES[e].name)}`}, from ${why}.${chord}${left ? ` ${left} ending${left === 1 ? '' : 's'} still to find: “Endings seen”, above, says how to reach each.` : ' Every ending seen.'}</p>`;
}
// r12: one format for every Theorem (Eric: "I have to read the whole thing carefully to know what it is and what
// I'm getting out of it"). Name and progress; the catch; the next tier's goal and prize; a ladder of every tier.
function tierPrize(r) {
  if (!r) return null;
  if (r.law) { const L = LAWS[r.law]; return { kind: 'Law', text: L.name, tip: `A Law to write: ${L.up}. Price: ${L.price}.` }; }
  return { kind: 'Stays', text: r.desc, tip: `${r.desc}, for good, in every universe.` };
}
function tierGoal(id, n) {
  const Th = THEOREMS[id];
  return `${Th.fold ? 'Fold once' : AGE_NAME(S.conjGoal(id, n))}${Th.clock ? ` in ${dur(Th.clock)}` : ''}${n > T_TIERS ? `, compute ×${0.5 ** (n - T_TIERS)}` : ''}`;
}
// r14.1: how far one run climbs from tier `from`: on while each goal is further on than the last
function climbTo(s, id, from) {
  let k = from;
  if (!THEOREMS[id].fold) k = S.maxTier(s);   // every tier: a repeated Age needs ×10 the compute
  return k;
}
// r14.1, the Theorem board: every Theorem's tiers at a glance, the mastery bonus, and the three sets
function theoremBoard(s) {
  const n = S.masteryTiers(s), all = THEOREM_IDS.length;
  const rows = THEOREM_IDS.map((id) => { const t = S.theoremTier(s, id);
    return `<li class="${t >= T_TIERS ? 'full' : ''}" title="${esc(`${THEOREMS[id].name}: ${t} of ${S.maxTier(s)} tiers proved`)}"><span>${esc(THEOREMS[id].name)}</span><span class="qb-pips">${Array.from({ length: T_TIERS }, (_, i) => `<i class="${i < t ? 'got' : ''}"></i>`).join('')}${t > T_TIERS ? `<em>+${t - T_TIERS}</em>` : ''}</span></li>`; }).join('');
  const sets = MASTERY.sets.map((X) => { const have = THEOREM_IDS.filter((id) => S.theoremTier(s, id) >= X.at).length, done = have === all;
    return `<li class="${done ? 'done' : ''}"><b>${done ? '✓' : `${have}/${all}`}</b> ${esc(X.name)} <span class="muted">(every Theorem at tier ${roman(X.at)})</span>: ${esc(X.desc)}</li>`; }).join('');
  return `<div class="qed-board"><h3>The Theorem board <span class="small muted">${n} tier${n === 1 ? '' : 's'} proved</span></h3>
    <p class="small"><b>Mastery:</b> every tier you prove, all Theorems together, is compute +${Math.round(MASTERY.perTier * 100)}%. <b>Compute ×${num(1 + MASTERY.perTier * n, 1)}</b> now.</p>
    <ul class="qb-sets small">${sets}</ul><ol class="qb-grid small">${rows}</ol></div>`;
}
function theoremCard(s, id) {
  const T = s.trans, Th = THEOREMS[id], tier = S.theoremTier(s, id), next = tier + 1, why = S.theoremNeed(s, id), cur = T.conj?.id === id, top = S.maxTier(s), done = next > top;
  const P = tierPrize(Th.rewards[next]);
  const later = Object.keys(Th.rewards).map(Number).find((k) => k > next);
  const axN = S.proofAxioms(s), up = done ? next : climbTo(s, id, next);
  const pays = done ? '' : P ? `<span class="th-prize"><span class="th-kind">${P.kind}</span> <span title="${esc(P.tip)}">${esc(P.text)}</span></span> + ${axN} Axioms${P.kind === 'Law' ? ` <span class="th-law muted">(▲ ${esc(LAWS[Th.rewards[next].law].up)} · ▼ ${esc(LAWS[Th.rewards[next].law].price)})</span>` : ''}`
    : `${axN} Axioms${later ? ` <span class="muted">(next prize at tier ${roman(later)}: ${esc(tierPrize(Th.rewards[later]).text)})</span>` : ''}`;
  const shown = Math.min(top, T_TIERS);
  const cells = Array.from({ length: shown }, (_, i) => {
    const n = i + 1, R = tierPrize(Th.rewards[n]), st = n <= tier ? 'got' : n === next ? 'next' : '';
    return `<li class="${st}" title="${esc(`Tier ${roman(n)}: ${tierGoal(id, n)}.${R ? ` ${R.tip}` : ''}`)}"><b>${n <= tier ? '✓ ' : ''}${roman(n)}</b><span>${esc(tierGoal(id, n))}</span><span class="th-r">${R ? `${R.kind === 'Law' ? `${icon('scroll')} ` : '★ '}${esc(R.text)}` : '—'}</span></li>`;
  }).join('') + (top > T_TIERS ? `<li class="${tier >= T_TIERS && !done ? 'next' : done ? 'got' : ''}" title="One more tier for each Recursion deep: tier V's goal, at half the compute each time. Axioms only."><b>${roman(T_TIERS + 1)}${top > T_TIERS + 1 ? `–${roman(top)}` : ''}</b><span>As V, compute ×0.5 each</span><span class="th-r">Axioms</span></li>` : '');
  return `<div class="theorem th${cur ? ' cur' : ''}${done ? ' done' : ''}">
    <div class="th-head"><b>${esc(Th.name)}</b> <span class="tiers mono" aria-label="${tier} of ${top} tiers proved">${'■'.repeat(tier)}${'□'.repeat(top - tier)} ${tier}/${top}</span>
      ${cur ? '<span class="small"><b>Under way</b></span>' : `<button type="button" class="btn btn-sm" data-theorem="${id}" ${why ? 'disabled' : ''} title="${esc(why ?? 'Set your universe aside and try it.')}">${done ? '✓ Proved' : `Attempt from tier ${roman(next)}`}</button>`}</div>
    <dl class="th-rows"><dt>The catch</dt><dd>${esc(Th.rule)}</dd>
      <dt>Next</dt><dd>${done ? 'Proved, every tier.' : `<b>Tier ${roman(next)}: ${esc(tierGoal(id, next))}</b> → ${pays}${up > next ? ` <span class="muted">· one run can climb on to tier ${roman(up)}</span>` : ''}`}</dd></dl>
    <ol class="th-ladder" aria-label="Every tier">${cells}</ol></div>`;
}
// r12.2, layer 6: the laptop inside the cookie (content/inner.js)
function innerBox(s, r = S.rates(s)) {
  const I = s.trans.inner, run = S.innerRuns(s), rate = S.innerRate(s, r), need = S.innerNeed(s), N = S.innerTraits(s), cl = S.innerClauses(s);
  const pct = I.age >= 10 ? 100 : Math.min(99.9, (100 * I.prog) / need);
  const eta = I.age < 10 && rate > 0 ? ` · its Age ${ROMAN[I.age + 1]} in ${dur((need - I.prog) / rate)}` : '';
  const ladder = Array.from({ length: 10 }, (_, i) => `<span class="${i + 1 < I.age ? 'got' : i + 1 === I.age ? 'cur' : ''}" title="Age ${ROMAN[i + 1]}"></span>`).join('');
  const state = !I.share ? 'Unfed: it waits, at its age, until you give it a share.' : !run ? 'It waits while you’re in a Conjecture (the spare key, in the kitchen tree, lets it run).' : I.age >= 10 ? 'It has reached its Age X: it sends back all it can.' : `Thinking ${num(rate, 1)} thoughts a second${eta}.`;
  const flow = S.innerFlow(s);
  const shares = SHARES.map((v) => `<button type="button" class="btn btn-sm${I.share === v ? ' primary' : ''}" data-ishare="${v}" aria-pressed="${I.share === v}">${v ? `${v * 100}%` : 'Off'}</button>`).join('');
  const laws = s.trans.known.map((id) => { const L = LAWS[id], on = I.laws.includes(id), t = TRAIT[L.d];
    return `<button type="button" class="ilaw${on ? ' on' : ''}" data-ilaw="${id}" aria-pressed="${on}" ${on || I.laws.length < cl ? '' : 'disabled'} title="${esc(`${DOMAINS[L.d].name}: it ${TRAIT_NAME[t]}.`)}">${DOMAINS[L.d].icon} ${esc(L.name)}</button>`; }).join('');
  const kn = KNODE_IDS.map((id) => { const K = KNODES[id], why = S.kNeed(s, id), lv = I.lv[id] ?? 0, own = !K.repeat && I.tree.includes(id);
    return `<button type="button" class="item" data-knode="${id}" ${why ? 'disabled' : ''} title="${esc(why ?? K.desc)}"><span class="ic">${esc(K.icon)}</span><div><b>${esc(K.name)}${K.repeat && lv ? ` · level ${lv}` : ''}</b><span class="small muted">${esc(K.desc)}</span></div><span class="mono small">${own ? '✓' : `${S.kCost(s, id)} 🍪`}</span></button>`; }).join('');
  return `<h3>The laptop inside</h3>
    <p class="small">Inside the cookie, very small, is a kitchen; on its table, a laptop, and on it a universe of its own. You don’t play it: you feed it a share of your compute (and it costs Axioms too, half its share), and it climbs its ages by itself, here or away. What it computes comes back up to you, past your wall and your stars: your compute ×(1 − its share) × ${num(S.innerEchoBase(s), 2)} for each age it has climbed. At its Age X it can take a cookie of its own, for <b>Crumbs</b>, and start over a run deeper. It waits while you’re in a Conjecture.</p>
    <div class="inner"><div class="inner-top"><div><span class="kicker">Run ${I.runs + 1} · its age</span><b class="inner-age">Age ${ROMAN[I.age]}</b></div><div class="inner-ladder" aria-label="Its Age ${I.age} of 10">${ladder}</div></div>
      <div class="inner-bar"><i style="width:${pct.toFixed(1)}%"></i></div>
      <p class="small">${state}</p>
      <dl class="th-rows"><dt>Its share</dt><dd><span class="row">${shares}</span></dd>
        <dt>It costs</dt><dd>${I.share ? `Your compute ×${num(1 - I.share, 2)} and <b>Axioms ×${num(1 - I.share / 2, 3)}</b> while it’s fed.` : 'Nothing while it’s unfed.'}</dd>
        <dt>Comes back</dt><dd>${run ? `<b>Your compute ×${num(flow, 2)}</b> now <span class="muted">(×${num(1 - I.share, 2)} for its share${I.age > 1 ? `, ×${num(S.innerEcho(s), 2)} from the ${I.age - 1} age${I.age === 2 ? '' : 's'} it has climbed` : '; it sends something back from its Age II'})</span>` : '<span class="muted">Nothing while it isn’t running.</span>'}</dd>
        <dt>Its Laws</dt><dd>${I.laws.length}/${cl} clauses. Each Law’s domain is a trait: Time and Mind make it think faster, Light and Chance send more back, Matter and Entropy bake more Crumbs. Changing one starts its current age over.
          <span class="muted">Now: thinks ×${num(S.innerSpeed(s), 2)}${N.echo ? `, echo +${(N.echo * 0.1).toFixed(1)}` : ''}${N.crumbs ? `, Crumbs ×${num(1.25 ** N.crumbs, 2)}` : ''}.</span></dd></dl>
      <div class="ilaws">${laws}</div>
      ${I.age >= 10 ? `<p class="row"><button type="button" class="btn primary" data-icookie>🍪 Let it take the cookie: +${S.innerCrumbs(s)} Crumbs</button> <span class="small muted">It starts over at its Age ${ROMAN[I.tree.includes('k_left') ? 3 : 1]}, a run deeper (each run’s ages take ×1.6 as long), and what comes back drops with it.</span></p>` : ''}
    </div>
    <h3>The kitchen <span class="small muted">${num(I.crumbs, 0)} Crumbs · ${num(I.crumbsAll, 0)} baked</span></h3>
    <div class="list">${kn}</div>`;
}
function transBox(s, r) {
  const T = s.trans, ready = s.tech.includes(PROOF.tech), g = S.axiomGain(s), slots = S.lawSlots(s), can = T.eras > 0 && T.write && !T.conj;
  const head = `<p class="kicker">Prestige · layer 5 of 5</p><h2>Transcendence</h2>`;
  if (!T.eras && !ready) return `<div class="prestige trans">${head}
      <p class="small">Beyond the folds there’s one more thing to understand. After <b>${PROOF.folds} folds</b> (you have ${s.multi.folds}), The Local Mind can research <b>The Proof</b>, and you can Transcend: end the Era, and write the laws of physics for the next one.</p></div>`;
  const domains = DOMAIN_IDS.map((d) => {
    const ids = LAW_IDS.filter((id) => LAWS[id].d === d);
    return `<div class="domain"><h4>${DOMAINS[d].icon} ${esc(DOMAINS[d].name)}</h4>${ids.map((id) => T.known.includes(id) ? lawCard(s, id, T.active.includes(id), can || (S.addOnly(s) && !T.active.includes(id) && T.active.length < slots))
      : `<div class="law unknown" title="${esc(TAUGHT[id] ? `Taught by ${THEOREMS[TAUGHT[id].t].name}, tier ${roman(TAUGHT[id].tier)}.` : 'Not known yet.')}"><b>???</b><span class="small muted">${TAUGHT[id] ? `${esc(THEOREMS[TAUGHT[id].t].name)} ${roman(TAUGHT[id].tier)}` : ''}</span></div>`).join('')}</div>`;
  }).join('');
  const harm = T.harm.length ? `<p class="small">Harmonies found (${T.harm.length}/${HARMONY_IDS.length}): ${T.harm.map((h) => `<span class="harm${S.harmoniesOn(T).includes(h) ? ' on' : ''}" title="${esc(HARMONIES[h].laws.map((l) => LAWS[l].name).join(' + '))}">${esc(HARMONIES[h].name)}: ${esc(HARMONIES[h].desc)}</span>`).join(' · ')}</p>`
    : `<p class="small muted">Some pairs of Laws do more together: a harmony. They show here once you’ve put both in one Ruleset (${HARMONY_IDS.length} to find).</p>`;
  const theorems = THEOREM_IDS.map((id) => theoremCard(s, id)).join('');
  const nodes = ANODE_IDS.map((id) => {
    const N = ANODES[id], lv = S.aLevel(s, id), why = S.aNeed(s, id), owned = !N.repeat && lv > 0;
    return `<button type="button" class="item" data-abuy="${id}" ${why ? 'disabled' : ''} title="${esc(why ?? N.desc)}"><span class="ic">${esc(N.icon)}</span><div><b>${esc(N.name)}${N.repeat && lv ? ` · level ${lv}` : ''}</b><span class="small muted">${esc(N.desc)}</span></div><span class="mono small">${owned ? '✓' : `${S.aCost(s, id)} Ax`}</span></button>`;
  }).join('');
  const E = T.era;
  return `<div class="prestige trans">${head}
      <p class="small">Transcend: end this Era. Everything a fold resets goes, and Universal Knowledge and its tree too. You keep the Multiverse’s universes, Axioms and their tree, the Laws you know, the Theorems you’ve proved, achievements and discoveries. Then write the laws of physics for the next Era.</p>
      ${darkCard(s)}${kitchenCard(s)}
      <p>Axioms: <b class="mono">${num(T.axioms, 0)}</b> to spend · <b class="mono">${num(T.axiomsAll, 0)}</b> earned · ${T.eras} Era${T.eras === 1 ? '' : 's'} transcended${T.depth ? ` · <b>${T.depth} Recursion${T.depth === 1 ? '' : 's'} deep</b> (Axioms ×${1 + T.depth / 2})` : ''}</p>
      ${endingsSeen(s)}
      <p class="small muted">This Era: ${E.folds} fold${E.folds === 1 ? '' : 's'}, ${E.proofs} theorem tier${E.proofs === 1 ? '' : 's'} proved, ${num(Math.floor(E.uk), 0)} Universal Knowledge. Theorem tiers pay their Axioms the moment they’re proved. Transcending: ${AXIOMS.perFold} per fold + ${AXIOMS.perUkDecade} per tenfold of Universal Knowledge${T.eras ? '' : ` + ${AXIOMS.first} for the first`}, rounded down.</p>
      <button type="button" class="btn primary big" data-transcend ${ready && !T.conj ? '' : 'disabled'}>${ready ? `${icon('sparkles')} Transcend for ${g} Axiom${g === 1 ? '' : 's'}` : 'Needs The Proof this universe (Age VIII, after three folds)'}</button>
      ${T.eras ? `${partNav('trans', [['rules', `The Ruleset (${T.active.length}/${slots})`, T.write && !T.conj && T.active.length < Math.min(slots, T.known.length) ? 'A law slot to fill' : ''], ['theorems', 'Theorems'], ['axioms', 'The Axiom tree'], ...(S.innerOpen(s) ? [['inner', 'The laptop inside']] : [])], s)}
      ${part.trans === 'rules' ? `<h3 id="ruleset">The Ruleset <span class="small muted">${T.active.length}/${slots} laws in force</span></h3>
      <p class="small">${T.conj ? 'Inside a Conjecture your Ruleset still holds, under the Theorem’s rule.' : can ? `<b>You can write it now</b>: until the first distillation of this universe. Every Law has a price; harmonies reward odd pairs.${T.active.length >= slots ? ' <b>It’s full:</b> click a lit Law to take it out, then pick another in its place.' : ''}${S.rulesetWait(s) && s.auto.distill ? ' <b>Auto-distill waits</b> until it’s full and this Era is 10 minutes old, or you keep it as it is.' : ''} <button type="button" class="btn btn-sm" data-keeplaws>Keep this Ruleset</button>` : (T.active.length < slots ? `<b>${slots - T.active.length} empty clause${slots - T.active.length === 1 ? '' : 's'}</b>: fill ${slots - T.active.length === 1 ? 'it' : 'them'} any time. ` : '') + 'Set for this universe: changing a Law waits for your next Transcendence' + (T.tree.includes('a_rewrite') ? ' or fold.' : ' (or each fold, with Amendments in the Axiom tree).')}
        Folded universes remember the laws they were born under.</p>
      ${endingAhead(s)}<div class="domains">${domains}</div>${harm}
      <p class="small muted">The Machine, which runs the resets for you, is on the Automation tab.</p>` : ''}
      ${part.trans === 'theorems' ? `${dailyCard(s)}
      <h3>Theorems</h3><p class="small">A Theorem is a challenge: your universe is set aside, untouched, and a fresh one starts under the Theorem’s rule (and your Ruleset). Every card reads the same way: <b>the catch</b> (the rule you play under), <b>next</b> (the goal for the next tier, and what it pays), then <b>the ladder</b> of every tier. <b>One run climbs:</b> reach a tier’s goal and it’s proved on the spot, and the same universe goes on toward the next tier, all the way up. A tier whose Age you’ve already reached in that run needs ×10 the compute the run had at the last proof. Each tier pays its Axioms at once (${S.proofAxioms(s)} now), a Law joins the ones you can write, and the other prizes stay for good, in every universe. Come back whenever you like: every tier you proved is kept.</p>
      ${theoremBoard(s)}
      <div class="theorems">${theorems}</div>` : ''}
      ${part.trans === 'axioms' ? `<h3>The Axiom tree</h3><div class="list">${nodes}</div>` : ''}
      ${part.trans === 'inner' && S.innerOpen(s) ? innerBox(s, r) : ''}` : ''}
    </div>`;
}

// ── the lab, drawn: one row per kind of infrastructure, like a shelf of machines (UI only)
export function scene(s) {
  const rows = COMPUTE_IDS.filter((id) => s.b[id]).map((id) => {
    // at most 12 of each (visual pass V1: 1,700 copies was a wall); past that, the row ends in a fading stack and the count
    const n = s.b[id], show = Math.min(n, 12), many = n > show;
    return `<div class="srow${many ? ' many' : ''}" title="${esc(`${BUILDINGS[id].name}: ${n.toLocaleString('en-US')}`)}"><span class="sicons">${icon(BUILDINGS[id].icon).repeat(show)}</span><span class="mono small muted">${many ? `× ${n.toLocaleString('en-US')}` : ''}</span></div>`;
  });
  return rows.length ? rows.join('') : '<p class="small muted">An empty desk, for now. Grandma’s laptop is in a box somewhere.</p>';
}
// the chip grows up: stage 0 is an old laptop CPU, stage 4 designs itself
// the prestige marks on the chip (ui/art.js marksSVG): every reset you have ever done, never reset
export const chipMarks = (s) => ({ d: s.prestige.distills, s: s.prestige.sings, m: s.prestige.migrations, f: s.multi.folds, e: s.trans.eras, a: S.maxAge(s), r: s.trans.depth ?? 0, n: s.trans.endings?.length ?? 0 });
export function chipStage(s) { return s.age >= 4 ? Math.min(11, s.age + 1) : s.age >= 3 ? 4 : s.age >= 2 ? 3 : s.gen >= 4 ? 2 : s.gen >= 1 || (s.b.workstation ?? 0) > 0 ? 1 : 0; }

// ── Records: stats, achievements, saves, settings
// the trophy shelf: what achievements have paid out so far, and what the next ones will
function trophyShelf(s) {
  const n = achCount(s);
  return `<p class="small">Every few achievements also put something on the shelf, kept forever:</p>
    <div class="trophies">${TROPHIES.map((T) => `<span class="trophy ${n >= T.at ? 'own' : ''}" title="${n >= T.at ? 'Earned' : `${T.at - n} more to go`}"><b class="mono">${T.at}</b> ${esc(T.desc)}</span>`).join('')}</div>`;
}
// ── Shop: what capital buys. Ventures last this run; looks last forever, and cost sprinkles (r13.2)
const sprGlyph = '<i class="sprk" aria-hidden="true"></i>';
const sprAmt = (n) => `<span class="mono">${num(n, 0)}</span>${sprGlyph}`;
const RARITY_IDS_SHOWN = ['rare', 'epic', 'legendary'];
// a look's picture (art pack 22, assets/recursion/looks/<id>.webp) in a frame of its rarity's color; till it's
// painted, its color (a skin) or a glyph. LOOK_ART lists the pictures that exist, so nothing asks for a missing one
export const LOOK_ART = new Set([   // art pack 22: all 45
  'sticker', 'googly', 'jar', 'terminal', 'pins', 'rgb', 'shades', 'cat', 'beige', 'crown', 'chocdie', 'halo', 'partyhat', 'flames', 'vapor',
  'neon', 'diamonds', 'bowtie', 'cookie', 'heirloom', 'mustache', 'beanie', 'ringlet', 'gold', 'moonlet', 'cape', 'monocle', 'aurora', 'wings',
  'laurel', 'starcrown', 'pocketbh', 'cookieorbit', 'infinity', 'santahat', 'dreidel', 'nyglasses', 'lantern', 'arrowheart', 'shamrock',
  'bunnyears', 'sparkler', 'jackolantern', 'diya', 'leafwreath',
]);
function lookPic(id, glyph) {
  const k = COSMETICS[id], cls = `look rf-${k.season ? 'season' : k.rarity ?? 'common'}`;
  if (LOOK_ART.has(id)) return `<i class="${cls}"><img src="/assets/recursion/looks/${id}.webp" alt="" width="44" height="44" loading="lazy" decoding="async"></i>`;
  return `<i class="${cls}"${k.color ? ` style="--sw:${k.color}"` : ''}>${k.color ? '<b class="look-sw"></b>' : glyph}</i>`;
}
const rarTag = (k) => (k.rarity ? ` <span class="rar rar-${k.rarity}">${RARITY[k.rarity].name}${k.need ? ' · ultra' : ''}</span>` : '');
function cosBuy(s, id) {
  const k = COSMETICS[id], want = S.cosNeed(id), n = achCount(s);
  if (n < want) return `<span class="small muted cos-lock" title="${esc(`${RARITY[k.rarity].name}: for sale once you have ${want} achievements`)}">🔒 ${want} achievements <span class="mono">(you: ${n})</span><br>${sprAmt(k.spr)}</span>`;
  return `<button type="button" class="btn btn-sm" data-cos="${id}" ${S.sprinkles(s) >= k.spr ? '' : 'disabled'}>Buy · ${sprAmt(k.spr)}</button>`;
}
export function paneShop(s) {
  const V = VENTURE_IDS.map((id) => {
    const v = VENTURES[id], lv = S.ventureLevel(s, id), maxed = v.max && lv >= v.max, c = S.ventureCost(s, id);
    return `<button type="button" class="item" data-venture="${id}" ${maxed ? 'disabled' : need('capital', c)} title="${esc(v.desc)}">${icon(v.icon)}<div><b>${esc(v.name)}</b>
      <span class="small">${maxed ? 'Maxed out.' : `Cost: <span class="mono">${money(c)}</span>`}</span><span class="small muted">${esc(v.desc)}</span></div><span class="count mono" title="Level">${lv}${v.max ? `<span class="small muted">/${v.max}</span>` : ''}</span></button>`;
  }).join('');
  const row = (id) => {
    const k = COSMETICS[id], own = S.cosOwned(s, id), worn = s.cos?.skin === id;
    if (k.kind === 'chip') {
      const on = !!s.cos?.chip?.includes(id);
      const H = k.season && HOLIDAYS[k.season], Y = (s.cos?.years?.[id] ?? []).slice().sort(), claim = H && hol === k.season && !Y.includes(holYear);
      const wear = own ? `<button type="button" class="btn btn-sm ${on ? 'primary' : ''}" data-chipwear="${id}" aria-pressed="${on}">${on ? 'On · take off' : 'Put on'}</button>` : '';
      const btn = H ? `<span class="cos-btns">${claim ? `<button type="button" class="btn btn-sm primary" data-cos="${id}">${H.icon} Claim the ${holYear} one · free</button>` : own ? '' : `<span class="small muted">Comes back for ${esc(H.name)} ${H.icon}</span>`}${wear}</span>`
        : own ? wear
        : cosBuy(s, id);
      return `<div class="cos ${own ? 'own' : ''}${claim ? ' season-now' : ''}">${lookPic(id, H ? H.icon : '✧')}<div><b>${esc(k.name)}${rarTag(k)}</b><span class="small muted">${esc(k.desc)}${Y.length ? ` Editions: ${Y.join(' · ')}.` : ''}</span></div>${btn}</div>`;
    }
    const swatch = lookPic(id, '✦');
    const btn = own ? (k.kind === 'skin' ? `<button type="button" class="btn btn-sm ${worn ? 'primary' : ''}" data-wear="${worn ? '' : id}">${worn ? 'Wearing · take off' : 'Wear'}</button>` : '<span class="small good">✓ in the scene</span>')
      : k.ach ? `<span class="small muted">Found, not bought${ACHIEVEMENTS[k.ach].hidden ? '' : `: ${esc(ACHIEVEMENTS[k.ach].name)}`}</span>`
        : cosBuy(s, id);
    return `<div class="cos ${own ? 'own' : ''}">${swatch}<div><b>${esc(k.name)}${rarTag(k)}</b><span class="small muted">${esc(k.desc)}</span></div>${btn}</div>`;
  };
  const byPrice = (a, b) => (COSMETICS[a].spr ?? 1e9) - (COSMETICS[b].spr ?? 1e9);
  const C = COSMETIC_IDS.filter((id) => COSMETICS[id].kind !== 'chip').sort(byPrice).map(row).join('');
  const { id: hol = null, year: holYear = 0 } = holidayNow() ?? {};
  const B = COSMETIC_IDS.filter((id) => COSMETICS[id].kind === 'chip' && !COSMETICS[id].season).sort(byPrice).map(row).join('');
  const HC = COSMETIC_IDS.filter((id) => COSMETICS[id].season).sort((a, b) => (COSMETICS[b].season === hol) - (COSMETICS[a].season === hol)).map(row).join('');
  const n = achCount(s);
  return `<p class="small">Capital comes from your models: it buys <b>ventures</b>, which help this run (a distillation resets them, and each level costs more). <b>Looks</b> are yours forever, and cost <b>sprinkles</b> ${sprGlyph}, which only achievements pay, so nothing ever resets them: not a fold, a Transcendence or a cookie.</p>
    <h3>Ventures</h3><div class="list">${V}</div>
    <div class="spr-purse"><b>${sprAmt(S.sprinkles(s))}</b> to spend <span class="small muted">· ${num(S.sprEarned(s), 0)} earned from ${n} achievements. Each pays by how hard it is: 5 for a first-hour one up to 320 for the hardest (Records shows each one’s). From Rare up, a look also waits for a number of achievements: ${RARITY_IDS_SHOWN.map((r) => `${RARITY[r].name} ${RARITY[r].need}`).join(', ')}; one ultra-rare piece waits for 170.</span></div>
    <h3>For your chip</h3><p class="small muted">Bling for the chip. Wear any mix; it shows on your civilization report too.</p><div class="coslist">${B}</div>
    <h3>Holiday charms</h3><p class="small muted">${hol ? `It’s ${esc(HOLIDAYS[hol].name)}! Grandma has decorated, and this one’s free to claim today. ` : ''}One for each holiday, a new edition each year: free while its day is on, and yours to keep after. Miss a year and that year’s is gone.</p><div class="coslist">${HC}</div>
    <h3>Looks</h3><div class="coslist">${C}</div>`;
}
// the Crumb Scrolls (content/scrolls.js): the ones you've found, to read in order; the rest, a hint of where
function scrollShelf(s) {
  const n = SCROLLS.filter((x) => s.ach.includes(x.id)).length;
  // the next unread one says exactly where it lies (r11.1, Eric: no more searching the whole map); the map marks
  // every region that holds one with a glinting scroll
  const nextId = SCROLLS.find((x) => !s.ach.includes(x.id))?.id;
  return `<h3>The Crumb Scrolls · ${n}/${SCROLLS.length} <span class="muted small">(old scrolls, half buried where roads cross: on the map, a glinting 📜 marks a region that holds one; zoom in to the crossroads)</span></h3>
    <div class="scrolls">${SCROLLS.map((x, i) => s.ach.includes(x.id)
      ? `<div class="scroll own"><b>${SC_ROMAN[i]}. ${esc(x.title)}</b><p>${esc(x.text)}</p></div>`
      : `<div class="scroll${x.id === nextId ? ' next' : ''}"><b>${SC_ROMAN[i]}. ???</b><span>${x.id === nextId ? esc(scrollWhere(s, x.id)) : x.where === 'home' ? 'Close to home.' : x.where === 'earth' ? 'Somewhere on Earth.' : 'Somewhere beyond Earth.'}</span></div>`).join('')}
    ${s.trans.eras ? `<div class="scroll own unnumbered"><b>The Unnumbered Scroll</b>${UNNUMBERED.slice(0, Math.min(s.trans.eras, UNNUMBERED.length)).map((l) => `<p>${esc(l)}</p>`).join('')}</div>` : ''}</div>`;
}
// r12: your history (engine/sim.js history): FLOP/s over the hours played, with the resets marked, and how long
// your recent runs took. One series each, in the accent; hover a point or a bar for its numbers.
const MARK_NAMES = { S: 'Singularity', M: 'Great Migration', F: 'Fold', E: 'Transcendence', C: 'An ending' };
const niceStep = (span, n) => { const raw = span / n, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map((k) => k * p).find((k) => k >= raw) ?? 10 * p; };
function historyChart(s) {
  const H = s.stats.hist ?? [], M = s.stats.marks ?? [], runs = s.stats.runs ?? [];
  let out = '<h3>Your history</h3>';
  if (H.length < 3) out += '<p class="small muted">Recording from here on: your FLOP/s every 10 minutes of play, and every reset above a distillation. Check back in an hour or so.</p>';
  else {
    const W = 560, Ht = 180, L = 46, B = 22, T = 16, x0 = H[0][0], x1 = Math.max(H.at(-1)[0], x0 + 600);
    let y0 = Math.floor(Math.min(...H.map((h) => h[1]))), y1 = Math.ceil(Math.max(...H.map((h) => h[1]))); if (y1 - y0 < 2) y1 = y0 + 2;
    const X = (t) => L + ((t - x0) / (x1 - x0)) * (W - L - 8), Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (Ht - T - B);
    const ys = niceStep(y1 - y0, 4), xs = niceStep((x1 - x0) / 3600, 6) * 3600;
    let g = '';
    for (let v = Math.ceil(y0 / ys) * ys; v <= y1; v += ys) g += `<line class="h-grid" x1="${L}" x2="${W - 8}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="h-ax" x="${L - 6}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end">1e${v}</text>`;
    for (let t = Math.ceil(x0 / xs) * xs; t <= x1; t += xs) g += `<text class="h-ax" x="${X(t).toFixed(1)}" y="${Ht - 6}" text-anchor="middle">${Math.round(t / 3600)}h</text>`;
    const marks = M.filter(([t]) => t >= x0 && t <= x1).map(([t, k]) => `<g class="h-mark"><title>${MARK_NAMES[k]} · ${dur(t)} played</title><line x1="${X(t).toFixed(1)}" x2="${X(t).toFixed(1)}" y1="${T - 2}" y2="${Ht - B}"/><text x="${X(t).toFixed(1)}" y="${T - 5}" text-anchor="middle">${k}</text></g>`).join('');
    const pts = H.map((h) => `${X(h[0]).toFixed(1)},${Y(h[1]).toFixed(1)}`).join(' ');
    const hov = H.map((h, i) => { const a = i ? (X(H[i - 1][0]) + X(h[0])) / 2 : L, b = i < H.length - 1 ? (X(h[0]) + X(H[i + 1][0])) / 2 : W - 8;
      return `<rect class="h-hit" x="${a.toFixed(1)}" y="${T}" width="${Math.max(0.5, b - a).toFixed(1)}" height="${Ht - T - B}"><title>${dur(h[0])} played · Age ${roman(h[2])} · 1e${h[1].toFixed(1)} FLOP/s</title></rect>`; }).join('');
    const end = H.at(-1);
    out += `<figure class="hist"><figcaption class="small muted">FLOP/s over the hours you’ve played (a log scale), with your resets: S Singularity · M Migration · F fold · E Transcendence · C an ending</figcaption>
      <svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Your FLOP per second over ${dur(x1 - x0)} of play, from 1e${H[0][1].toFixed(0)} to 1e${end[1].toFixed(0)}, with ${M.length} resets marked.">${g}${marks}<polyline class="h-line" points="${pts}"/><circle class="h-end" cx="${X(end[0]).toFixed(1)}" cy="${Y(end[1]).toFixed(1)}" r="4"/>${hov}</svg></figure>`;
  }
  if (runs.length >= 2) {
    const W = 560, Ht = 130, L = 46, B = 22, T = 10, max = Math.max(...runs.map((r) => r.t), 1), bw = (W - L - 8) / runs.length;
    const unit = max > 7200 ? 3600 : max > 120 ? 60 : 1, ys = niceStep(max / unit, 3) * unit; let g = '';   // ticks on whole minutes or hours
    for (let v = ys; v <= max; v += ys) { const y = T + (1 - v / max) * (Ht - T - B); g += `<line class="h-grid" x1="${L}" x2="${W - 8}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/><text class="h-ax" x="${L - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${dur(v)}</text>`; }
    const bars = runs.map((r, i) => { const h = Math.max(1.5, (r.t / max) * (Ht - T - B)), x = L + i * bw + 1;
      return `<g><title>Run ${s.prestige.distills - runs.length + i + 1}: ${dur(r.t)}, reached Age ${roman(r.age)}, +${num(r.gain)} Knowledge</title><rect class="h-bar" x="${x.toFixed(1)}" y="${(Ht - B - h).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>${bw >= 18 ? `<text class="h-ax" x="${(x + bw / 2 - 1).toFixed(1)}" y="${Ht - 7}" text-anchor="middle">${roman(r.age)}</text>` : ''}</g>`; }).join('');
    out += `<figure class="hist"><figcaption class="small muted">Your last ${runs.length} runs, distillation to distillation: how long each took (and the age it reached, under it)</figcaption>
      <svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Your last ${runs.length} runs took from ${dur(Math.min(...runs.map((r) => r.t)))} to ${dur(max)}.">${g}${bars}</svg></figure>`;
  }
  return out;
}
function challengeBox(s) {
  const mine = challengeOf(s), C = s.stats.chal, W = s.stats.chalWon ?? [];
  return `<h3>Challenges</h3>
    <p class="small">${mine ? `Your run sets one right now: reach <b>Age ${roman(mine.age)}</b> in <b>${dur(mine.t)}</b>. Code <b class="mono">${mine.code}</b> <button type="button" class="btn btn-sm" data-copychal="${mine.code}">Copy</button> <span class="muted">It’s on your share picture too. Anyone can type it in here and try to beat it.</span>` : 'Reach Age II in a run and it sets a challenge for your friends: a code on your share picture, for them to beat.'}</p>
    ${C ? `<p class="small">Yours to beat: <b>Age ${roman(C.age)} in ${dur(C.t)}</b> <span class="mono muted">${C.code}</span>${C.cheat ? ' <b class="bad">(set by a CHEATER)</b>' : ''}: ${S.chalState(s) === 'next' ? 'it starts with your next run' : S.chalState(s) === 'over' ? 'this run went over, so the next one tries again' : `this run, ${dur(s.t)} so far`}. <button type="button" class="btn btn-sm" data-chaldrop>Give up</button></p>` : ''}
    <p class="small"><button type="button" class="btn btn-sm primary" data-open="chal">${icon('flag')} ${C ? 'Take on a different one' : 'Take on a friend’s challenge'}</button></p>
    ${W.length ? `<p class="small muted">Beaten: ${W.slice().reverse().map((w) => `Age ${roman(w.age)} in ${dur(w.took)} <span class="mono">(${dur(w.t)} to beat${w.cheat ? ', a cheater’s' : ''})</span>`).join(' · ')}</p>` : ''}`;
}
// r12: one achievement as an icon (Eric: "laid out in the icon way that cookie clicker is"); its card is
// drawn by main.js from the data-n / data-d / data-st it carries
function achIcon(s, id) {
  const A = ACHIEVEMENTS[id], own = s.ach.includes(id), secret = A.hidden && !own, [art, tier, glyph] = ACH_ICON[id] ?? ['', 0, '🏅'];
  const name = secret ? '???' : A.name, desc = secret ? (A.egg ? 'An easter egg. Look around.' : 'Hidden. Play strangely.') : A.desc;
  const st = `${own ? 'Earned' : secret ? (A.egg ? 'Easter egg, not found' : 'Hidden, not earned') : 'Not earned yet'}${tier ? ` · ${TIER_NAME[tier]}` : ''} · ${own ? '' : 'pays '}${sprOf(id)} sprinkles`;
  const pic = secret ? '<span class="ai-q" aria-hidden="true">?</span>'
    : ACH_ART.has(art) ? `<img src="/assets/recursion/ach/${art}.webp" alt="" width="40" height="40" loading="lazy" decoding="async">` : `<span class="ai-g" aria-hidden="true">${glyph}</span>`;
  return `<button type="button" class="ach-ic t${tier}${own ? ' own' : ''}${A.egg ? ' egg' : ''}${secret ? ' secret' : ''}" data-achtip="${id}" data-n="${esc(name)}" data-d="${esc(desc)}" data-st="${esc(st)}" aria-label="${esc(`${name}. ${desc} ${st}.`)}">${pic}${tier && !secret ? `<span class="ai-pip" aria-hidden="true">${'★'.repeat(tier)}</span>` : ''}</button>`;
}
// ── Records: every bonus you have, by where it comes from (S.bonusBook), each group with its total
const FX_NAME = {
  compute: 'Compute', research: 'Research', capital: 'Capital', know: 'Knowledge gain', wall: 'The data wall', click: 'Clicks', clickAll: 'Every click',
  clickShare: 'Clicks: share of compute', clickCrit: 'Click crits', clickResearch: 'Research per click', combo: 'Click combo', train: 'Training speed', draw: 'Power draw',
  build: 'Building costs', trust: 'Public trust', trustFloor: 'Trust floor', trustLoss: 'Trust lost', trustDrift: 'Trust drift', align: 'Alignment', disp: 'Displacement',
  dispTrust: 'Trust lost to displacement', fail: 'Hardware failures', materials: 'Materials', robots: 'Robots', orbcost: 'Orbital costs', ringcost: 'Ring segment cost',
  travel: 'Travel time', settlecost: 'Settling costs', lag: 'Light-lag', swarmcost: 'Swarm costs', layercost: 'Matrioshka layer cost', probe: 'Probe spread',
  galaxy: 'Galaxy reach', shipcost: 'Seed ship cost', local: 'The local ceiling', star: 'Starlight', powercost: 'Power plant costs', tierPay: 'Milestone pay',
  tierAt: 'Milestones come at', bulk: 'Bulk buying', eventGap: 'Time between events', sprintMin: 'Sprint minutes', tech: 'Breakthrough costs', eureka: 'Eureka chance',
  smartResearch: 'Smart research', bhDecay: 'Black hole decay', shardGain: 'Shard gain', legacyGain: 'Legacy gain', matcost: 'Material costs', keepRing: 'Ring segments kept',
  keepLayers: 'Layers kept', startSwarm: 'Swarm head start', knowDepth: 'Knowledge depth', multi: 'Folded universes’ strength', ukGain: 'Universal Knowledge gain',
  sparkGap: 'Time between sparks', entropy: 'Entropy rise', fade: 'Starlight fading', axGain: 'Axiom gain',
};
const fxName = (k) => FX_NAME[k] ?? (k.startsWith('b:') ? `${BUILDINGS[k.slice(2)]?.name ?? k.slice(2)} output` : k.startsWith('cost:') ? `${BUILDINGS[k.slice(5)]?.name ?? k.slice(5)} cost`
  : k.startsWith('draw:') ? `${BUILDINGS[k.slice(5)]?.name ?? k.slice(5)} power draw` : k.startsWith('autoAt:') ? `Auto-${k.slice(7)} threshold` : k);
const fxX = (v) => (bGte(v, 1000) ? `×${num(v, 2)}` : `×${+v.toFixed(v < 10 ? 2 : 1)}`);
const fxAdd = (v) => `${v < 0 ? '−' : '+'}${+Math.abs(v).toFixed(2)}`;
const MAIN_FX = ['compute', 'research', 'capital', 'know', 'wall', 'click', 'star', 'materials', 'axGain', 'ukGain', 'multi', 'build'];
const fxOrder = (keys) => [...keys].sort((a, b) => ((MAIN_FX.indexOf(a) + 1 || 99) - (MAIN_FX.indexOf(b) + 1 || 99)) || fxName(a).localeCompare(fxName(b)));
function fxList(mul, add, max = Infinity) {
  const keys = fxOrder(new Set([...Object.keys(mul), ...Object.keys(add)])).filter((k) => (mul[k] ?? 1) !== 1 || add[k]);
  const bits = keys.map((k) => `<span class="fx"><span class="muted">${esc(fxName(k))}</span> <b class="mono">${[mul[k] !== undefined && mul[k] !== 1 ? fxX(mul[k]) : '', add[k] ? fxAdd(add[k]) : ''].filter(Boolean).join(' ')}</b></span>`);
  return bits.length > max ? `${bits.slice(0, max).join('')}<span class="fx muted">+${bits.length - max} more</span>` : bits.join('') || '<span class="muted">nothing right now</span>';
}
const bonusOpen = new Set(['all']);
export const bonusToggle = (id, open) => { if (open) bonusOpen.add(id); else bonusOpen.delete(id); };
function bonusBox(s) {
  const book = S.bonusBook(s), mul = {}, add = {};
  for (const c of book) { for (const [k, v] of Object.entries(c.mul)) mul[k] = bMul(mul[k] ?? 1, v); for (const [k, v] of Object.entries(c.add)) add[k] = (add[k] ?? 0) + v; }
  const allMain = Object.fromEntries(MAIN_FX.filter((k) => mul[k] !== undefined).map((k) => [k, mul[k]]));
  const group = (id, title, sub, totalMul, totalAdd, body) => `<details class="bonus" data-bonus="${id}"${bonusOpen.has(id) ? ' open' : ''}><summary><b>${title}</b> <span class="small muted">${sub}</span><div class="fxs small">${fxList(totalMul, totalAdd, 4)}</div></summary>${body}</details>`;
  return `<h3>Every bonus you have <span class="muted small">(${book.reduce((a, c) => a + c.items.length, 0)} sources in ${book.length} groups)</span></h3>
    <p class="small muted">Grouped by where they come from, each with its total. Bonuses multiply: the totals of every group multiplied together are what the game uses. Open a group to see each source. For costs, times and losses, lower is better.</p>
    ${group('all', '∑ All together', 'every group multiplied', allMain, {}, `<div class="fxs small">${fxList(mul, add)}</div>`)}
    ${book.map((c) => group(c.id, `${c.icon} ${esc(c.name)}`, `${c.items.length} source${c.items.length === 1 ? '' : 's'}`, c.mul, c.add,
      `${c.note ? `<p class="small muted">${esc(c.note)}</p>` : ''}<div class="bonus-total small"><b>Total</b><div class="fxs">${fxList(c.mul, c.add)}</div></div>
      <ul class="bonus-items small">${c.items.map((it) => `<li><b>${esc(it.name)}</b>${it.note ? ` <span class="muted">(${esc(it.note)})</span>` : ''}<div class="fxs">${fxList(it.mul, it.add)}</div></li>`).join('')}</ul>`)).join('')}`;
}
export function paneRecords(s, ctx) {
  const got = achCount(s), total = ACH_IDS.length, found = DISC_IDS.filter((id) => s.ach.includes(id));
  const seen = s.news.seen.length, newsTotal = Object.keys(NEWS).length;
  return `<h3>Achievements · ${got}/${total} <span class="muted small">(+${ACH_BONUS * 100}% compute each: ×${S.achMul(s).toFixed(2)}; and sprinkles for the Shop’s looks: ${sprAmt(S.sprEarned(s))} earned, ${sprAmt(S.sprinkles(s))} to spend)</span></h3>
    ${trophyShelf(s)}
    <p class="small muted">Hover over one (or tap it) to read it. A frame marks a step up a ladder: bronze, silver, gold, platinum, diamond, cosmic. Hidden ones show a ?, easter eggs a gold rim once found.</p>
    <div class="ach-grid">${ACH_IDS.map((id) => achIcon(s, id)).join('')}</div>
    <h3>Discoveries · ${found.length}/${DISC_IDS.length} <span class="muted small">(found on the map; they pay nothing. Press one you’ve found to read it again; the rest say where to look)</span></h3>
    <div class="achs">${DISC_IDS.map((id) => {
      const A = ACHIEVEMENTS[id], own = found.includes(id), D = DISC_STORY[id];
      const pic = own ? (id === 'm_scrolls' ? '<span class="spr glyph" aria-hidden="true">📜</span>' : `<img class="spr" src="/assets/recursion/sprites/disc-${id}.webp" alt="" width="40" height="40" loading="lazy" decoding="async">`) : '';
      const body = `${pic}<b>${esc(own ? A.name : '???')}</b><span>${esc(own ? A.desc : id === 'm_scrolls' ? 'Find every scroll' : D?.hint ?? 'Not found yet')}</span>`;
      return own && D ? `<button type="button" class="ach disc own" data-story="${id}" title="Read it again">${body}</button>` : `<div class="ach disc ${own ? 'own' : ''}">${body}</div>`;
    }).join('')}</div>
    ${DISC_IDS.every((id) => id === 'm_scrolls' || found.includes(id)) ? `<p class="fd-note">${esc(DISC_ALL_NOTE)}</p>` : ''}
    ${scrollShelf(s)}
    ${bonusBox(s)}
    <h3>Statistics</h3>
    <dl class="stats">
      <dt>Compute this run</dt><dd class="mono" data-live="computeRun"></dd>
      <dt>Compute all time</dt><dd class="mono" data-live="computeAll"></dd>
      <dt>Best rate</dt><dd class="mono" data-live="bestRate"></dd>
      <dt>Clicks</dt><dd class="mono" data-live="clicks"></dd>
      <dt>Time this run</dt><dd class="mono" data-live="runT"></dd>
      <dt>Time played</dt><dd class="mono" data-live="playT"></dd>
      <dt>Events answered</dt><dd class="mono">${s.stats.events}</dd>
      <dt>Sparks caught</dt><dd class="mono">${s.stats.sparks}</dd>
      ${s.prestige.sings ? `<dt>Singularities</dt><dd class="mono">${s.prestige.sings}</dd>` : ''}
      <dt>Headlines seen</dt><dd class="mono">${seen}/${newsTotal} <button type="button" class="btn btn-sm" data-open="archive">Archive</button></dd>
    </dl>
    ${historyChart(s)}
    ${s.stats.runs.length ? `<h3>Past runs</h3><table class="runs small"><tr><th>#</th><th>Length</th><th>Reached</th><th>Knowledge</th></tr>${s.stats.runs.map((x, i) => `<tr><td>${s.prestige.distills - s.stats.runs.length + i + 1}</td><td>${dur(x.t)}</td><td>Age ${x.age} · gen ${x.gen}</td><td>+${x.gain}</td></tr>`).join('')}</table>` : ''}
    <h3>Share</h3>
    <p class="small">A picture of your civilization so far: the age, the numbers, made in your browser. <button type="button" class="btn btn-sm primary" data-open="report">${icon('share')} Civilization report</button></p>
    ${challengeBox(s)}
    <h3>Saves</h3>
    <p class="small">Saved in this browser automatically every 30 seconds. <span class="muted" data-live="saved"></span></p>
    <div class="row"><button type="button" class="btn" data-act="export">⬇ Export a save file</button><button type="button" class="btn" data-act="import">📂 Import</button></div>
    ${ctx.snaps.length ? `<p class="small">Recovery points: ${ctx.snaps.map((x, i) => `<button type="button" class="btn btn-sm" data-snap="${i}" title="Age ${x.age}, generation ${x.gen}, ${x.distills} distillations">${new Date(x.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</button>`).join(' ')}</p>` : ''}
    <p class="small">Your seed: <b class="mono">${seedCode(s.seed)}</b> <button type="button" class="btn btn-sm" data-copyseed="${seedCode(s.seed)}">Copy</button> <span class="muted">It shapes your map. Start over with it to get the same Earth again.</span></p>
    <h3>Settings</h3>
    <div class="settings">
      <label><input type="checkbox" data-set="ticker" ${ctx.settings.ticker ? 'checked' : ''}> News ticker</label>
      <label><input type="checkbox" data-set="sci" ${ctx.settings.sci ? 'checked' : ''}> Scientific notation</label>
      <label><input type="checkbox" data-set="calm" ${ctx.settings.calm ? 'checked' : ''}> Calm chip (fewer animations)</label>
      <label><input type="checkbox" data-set="sound" ${ctx.settings.sound ? 'checked' : ''}> Sound effects</label>
      <label><input type="checkbox" data-set="bg" ${ctx.settings.bg ? 'checked' : ''}> Animated background</label>
      <label><input type="checkbox" data-set="scene" ${ctx.settings.scene ? 'checked' : ''}> Living scene under the chip</label>
    </div>
    <p class="small muted">Settings are kept in this browser and written into every export.</p>
    <div class="row"><button type="button" class="btn danger btn-sm" data-act="wipe">Start over from nothing…</button></div>`;
}

// ── numbers that change every frame
function knowBar(s, r) { const k = S.knowProgress(s, r.compute); return bGt(k.behind, 0) ? Math.min(1, toNum(bDiv(k.x, bAdd(s.prestige.knowledgeAll, 1)))) : bGte(k.perSec, KNOW_FAST) ? 1 : k.frac; }
// Auto-invest's card: what's spare, what's held back and why, and when the next venture is bought
const SHOP_LINES = ['shopSpare', 'shopHeld', 'shopNext', 'shopLater'];
function shopLines(s, r) {
  const h = S.shopHold(s, r), id = S.nextVenture(s), at = S.autoNum(s, 'shopAt') / 100, L = {};
  if (h.short) return { shopSpare: 'Spare: $0', shopHeld: 'Power is short (draw over 90% of capacity).', shopNext: 'Power comes first: nothing is invested', shopLater: 'until there’s more capacity.' };
  const held = [h.held ? `${money(h.held)} for ${TECH[h.tech].name}` : '', h.power ? `${money(h.power)} for Auto-power` : ''].filter(Boolean);
  L.shopSpare = `Spare: ${money(h.spare)} of ${money(s.res.capital)}`;
  L.shopHeld = `Held: ${held.length ? held.join(', ') : 'nothing'}`;
  L.shopNext = !id ? 'Next: every venture is bought.' : `Next: ${VENTURES[id].name}, ${money(S.ventureCost(s, id))}, at ${money(bDiv(S.ventureCost(s, id), at))} spare`;
  L.shopLater = h.later ? `Saving for ${TECH[h.later].name} starts at ${money(TECH[h.later].capital / 2)}` : '\u00a0';
  return L;
}
export function live(s, r, extra) {
  const kp = S.knowProgress(s, r.compute);
  const per = {};
  // what each building makes, updated in place (a rebuilt row under the pointer eats clicks)
  for (const id in r.per) per['per:' + id] = r.per[id] ? `making ${flop(r.per[id])}/s (${shareOf(r.per[id], r.compute)} of your compute)` : 'idle';
  const k = S.knowledgePending(s), g = bAdd(S.shardGain(s), S.overflowShards(s)), tp = thmProgress(s);
  return {
    ...per,
    ...(tp ? { thm: `Tier ${roman(s.trans.conj.tier)}`, thmSub: tp.sub, thmFull: tp.full } : {}),
    ...(S.autoOpen(s, 'shop') ? shopLines(s, r) : {}),
    distillBtn: `Distill for +${num(k, 0)} Knowledge`,
    singBtn: `Go through The Singularity for +${num(g, 0)} Shard${g === 1 ? '' : 's'}`,
    migBtn: `Begin The Great Migration for +${num(S.legacyGain(s), 0)} Legacy`,
    knowNext: bGt(kp.behind, 0) ? `Catching up: ${num(kp.x, 0)} of the ${num(s.prestige.knowledgeAll, 0)} earned${bGt(kp.perSec, 0) ? `, ${dur(bDiv(kp.behind, kp.perSec))} to go` : ''}.`
      : kp.perSec >= KNOW_FAST ? `+${num(kp.perSec * 60)} Knowledge a minute` : `${pct(kp.frac)} of the way to the next point${kp.perSec > 0 ? `, about ${dur((1 - kp.frac) / kp.perSec)} away` : ''}`,
    count: flop(s.res.compute), rate: `+${flop(r.compute, 1)}/s`,
    capital: money(s.res.capital), capitalRate: `+${money(r.capital)}/s`,
    research: num(s.res.research), researchRate: `+${num(r.research)}/s`,
    power: watts(r.draw, r.cap), oc: r.draw > r.cap ? `short: ${Math.round(100 * (1 - r.eff))}% slower` : r.oc > 1.0005 ? `overclock +${(100 * (r.oc - 1)).toFixed(r.oc < 1.1 ? 1 : 0)}%` : r.draw ? 'no headroom' : '', cap: watts(r.cap), draw: watts(r.draw),
    trust: num(s.trust, 0), trustTarget: num(r.trustTarget, 0), disp: `${num(r.disp, 1)}%`,
    robots: num(s.res.robots), robotsRate: `+${num(r.robots, 2)}/s`,
    computeRun: flop(s.stats.computeRun), computeAll: flop(s.stats.computeAll), computeCycle: flop(s.stats.computeCycle), bestRate: `${flop(s.stats.bestRate, 1)}/s`,
    wall: bGt(r.raw, r.wall) ? `${flop(r.wall)}/s · ×${num(bDiv(r.raw, r.wall), 1)} past` : `${flop(r.wall)}/s`,
    clicks: s.stats.clicks.toLocaleString('en-US'), runT: dur(s.t), playT: dur(s.playT),
    align: num(s.align, 0), alignTarget: num(r.alignTarget, 0),
    systems: num(s.prestige.systems, 0), galPct: `${s.prestige.systems / GALAXY < 0.001 ? (s.prestige.systems / GALAXY * 100).toPrecision(2) : num(s.prestige.systems / GALAXY * 100, 1)}% of the galaxy`,
    hawk: s.prestige.bh > 0 ? `mass ${num(s.prestige.bh, 2)} · Hawking ×${num(S.hawking(s), 1)}` : 'none', bhLife: s.prestige.bh > 0 ? `gone in ${dur(S.bhLife(s))} unfed` : '',
    entropy: `${num(s.cosmos.entropy, s.cosmos.entropy < 10 ? 2 : 1)}%`, entRate: s.age >= 9 ? `+${num(S.entropyRate(s, r) * 3600, 2)}% an hour${S.entropyRate(s, r) > 0 ? ` · heat death in ${dur((100 - s.cosmos.entropy) / S.entropyRate(s, r))}` : ''}` : '',
    hold: dur(Math.min(ENT.holdFor, s.cosmos.hold)), starlight: `${num(S.fadeMul(s) * 100, 1)}%`,
    sun: `${num(S.sunlight(s) * 100, 1)}%`, star: r.star !== Infinity ? `ceiling ${flop(r.star)}/s${r.starBound ? ' · star-bound' : ''}` : '',
    clickEach: flop(r.click, 1), clicksRun: s.stats.clicksRun.toLocaleString('en-US'),
    materials: num(s.res.materials), materialsRate: `+${num(r.materials, 1)}/s`,
    uptime: `${num(r.uptime * 100, 0)}% up`, launch: S.launchOpen(s) ? `launch window: ${dur(S.launchIn(s))}` : `next window ${dur(S.launchIn(s))}`, ...extra,
  };
}
const KNOW_FAST = 0.5;   // points per second past which a bar would just flicker: show the rate instead
export const bars = (s, r) => ({ thm: thmProgress(s)?.frac ?? 0, entropy: s.cosmos.entropy / 100, know: knowBar(s, r), align: s.align / 100, wall: Math.min(1, toNum(bDiv(r.raw, r.wall))), power: r.cap ? Math.min(1, r.draw / r.cap) : 0, trust: s.trust / 100, disp: r.disp / 100, over: r.draw > r.cap });

// ── what a word means: the card a readout's name opens, with what it's doing right now
function termNow(s, r, id) {
  const x = (v) => `×${num(v, 2)}`;
  switch (id) {
    case 'capital': return [`Earning ${money(r.capital)}/s.`, s.trust >= 60 ? `Trust ${Math.floor(s.trust)}: capital ${x(1 + (s.trust - 60) / 100)}.` : `Trust ${Math.floor(s.trust)}: no trust bonus (it starts at 60).`, r.unrest ? 'Unrest: capital ×0.7.' : ''];
    case 'entropy': { const e = S.entropyRate(s, r); return [`Entropy ${num(s.cosmos.entropy, 1)}%${e > 0 ? `, rising ${num(e * 3600, 2)}% an hour: heat death in ${dur((100 - s.cosmos.entropy) / e)}` : ', not rising (it only does in the Universal and Last Ages)'}.`, s.b.maxwell ? `${s.b.maxwell} Maxwell’s Demon${s.b.maxwell === 1 ? '' : 's'}: ×${num(ENT.demon ** s.b.maxwell, 3)} as fast.` : '', s.b.revcomp ? `Reversible Computers: ${pct(S.revShare(s))} of your compute adds none.` : '']; }
    case 'research': return [`Making ${num(r.research)} research/s.`, r.aligned ? 'Aligned: research ×1.5.' : ''];
    case 'theorem': { const p = thmProgress(s), C = s.trans.conj; return p ? [`${p.head}: ${p.sub}.`, `The catch: ${THEOREMS[C.id].rule}`, C.got?.length ? `Proved in this run: tier${C.got.length === 1 ? '' : 's'} ${C.got.map((g) => roman(g.tier)).join(', ')}.` : ''] : []; }
    case 'power': return [`Drawing ${watts(r.draw)} of ${watts(r.cap)}.`, r.draw > r.cap ? `Short: powered hardware runs ${Math.round(100 * (1 - r.eff))}% slower. Build plants (Power tab).` : r.oc > 1.0005 ? `Headroom: overclock +${(100 * (r.oc - 1)).toFixed(1)}%.` : ''];
    case 'wall': return [bGt(r.raw, r.wall) ? `You’re ${x(bDiv(r.raw, r.wall))} past the wall (${flop(r.wall)}/s). Distilling will move it out.` : `The wall is at ${flop(r.wall)}/s; you’re at ${pct(toNum(bDiv(r.raw, r.wall)))} of it.`];
    case 'trust': return [`Trust ${Math.floor(s.trust)}, heading for ${Math.round(r.trustTarget)}.`, r.regulated ? 'Regulated: compute ×0.75.' : '', r.disp > 0 ? `Displacement is costing ${num(r.disp * 0.5 * S.M(s, 'dispTrust'), 0)} trust.` : '', r.gasPenalty > 0 ? `Gas turbines are costing ${num(r.gasPenalty, 0)} trust.` : ''];
    case 'align': return [`Alignment ${Math.floor(s.align)}, heading for ${Math.round(r.alignTarget)}.`, r.aligned ? 'Aligned: research ×1.5.' : r.misaligned ? 'Misaligned: compute ×0.6, trust −10.' : 'Between 30 and 70: no effect.'];
    case 'disp': return [`${num(r.disp, 1)}% of the world’s work.`, `It’s costing ${num(r.disp * 0.5 * S.M(s, 'dispTrust'), 0)} trust.`, r.unrest ? 'Unrest: capital ×0.7.' : r.disp > 30 ? 'Over 30%: keep trust at 40 or more to avoid unrest.' : ''];
    case 'robots': return [`${num(s.res.robots, 0)} robots: infrastructure ${pct(1 - S.robotDiscount(s))} cheaper.`];
    case 'materials': return [`${num(s.res.materials)} on hand, +${num(r.materials)}/s.`];
    case 'orbit': return [`${pct(r.uptime)} of orbital hardware is working.`];
    case 'sun': return [`${pct(S.sunlight(s))} of the light caught.`];
    case 'galaxy': return [`${num(s.prestige.systems, 0)} systems, ceiling ${x(S.galMul(s))}.`];
    case 'bh': return [s.prestige.bh > 0 ? `Mass ${num(s.prestige.bh, 2)}, Hawking ×${num(S.hawking(s), 1)}, ceiling ${x(S.bhMul(s))}.` : 'You don’t have one right now.'];
    case 'knowledge': return [`${num(s.prestige.knowledge, 0)} to spend, ${num(s.prestige.knowledgeAll, 0)} earned in all: compute ${x(S.knowledgeMul(s))}.`];
    case 'shards': return [`${num(s.prestige.shards, 0)} to spend, ${num(s.prestige.shardsAll, 0)} earned in all.`];
    case 'legacy': return [`${num(s.prestige.legacy, 0)} to spend, ${num(s.prestige.legacyAll, 0)} earned in all.`];
    default: return [];
  }
}
export function termCard(s, id) {
  const g = GLOSSARY[id];
  if (!g) return '';
  const now = termNow(s, S.rates(s), id).filter(Boolean);
  return `<h2 id="term-h">${esc(g.name)}</h2><p>${esc(g.what)}</p><ul>${g.does.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>${now.length ? `<p class="kicker">Right now</p><p class="mono small">${now.map(esc).join('<br>')}</p>` : ''}`;
}
// the glossary in How to play: only words from ages you've reached
export const glossaryList = (s) => TERM_IDS.filter((id) => GLOSSARY[id].age <= S.maxAge(s)).map((id) => `<dt><button type="button" class="term" data-term="${id}">${esc(GLOSSARY[id].name)}</button></dt><dd>${esc(GLOSSARY[id].what)}</dd>`).join('');
