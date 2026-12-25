// mathpage.js: "The math", every formula RECURSION runs on, with a worked example for each.
// The constants and the examples come from content/, so the page can't drift from the game.
// Ages VI–X fold behind spoiler toggles: the page doesn't know how far the reader has got.
import { num, flop, money, dur } from '../engine/num.js';
import { BUILDINGS, GROWTH, TIERS, OC_MAX, OC_FULL } from '../content/buildings.js';
import { KNOW_DIV, KNOW_BONUS, KNOW_BEND, WALL_BASE, WALL_K, WALL_EXP, SHARD_DIV, SHARD_COMPUTE, OVERFLOW_DIV } from '../content/tree.js';
import { AGES, TRAIN_BASE, TRAIN_GROWTH, MODEL_CAPITAL, MODEL_RESEARCH, MODEL_COMPUTE, RING_FX, RING_SHARDS, LAUNCH_EVERY, LAUNCH_OPEN, FAIL_BASE, LEGACY_DIV, LEGACY_SHARDS, SWARM, STAR_FLOP, STAR_FLOOR, LAYER_FX, LAYER_LEGACY, GALAXY, GAL_EXP, PROBE, BH, SHIP, LG_EXP, FILAMENTS, BEK, ENT, FADE } from '../content/ages.js';
import { ACH_BONUS } from '../content/achievements.js';
import { FOLD, UNI_POWER, FOCUS, KIN, PAIR } from '../content/multiverse.js';
import { AXIOMS, MASTERY } from '../content/transcendence.js';

const f = (s) => `<div class="mp-f mono">${s}</div>`;
const ex = (s) => `<p class="mp-ex"><b>Example.</b> ${s}</p>`;
const n2 = (x) => num(x, 2);
const knowMul = (k) => 1 + KNOW_BONUS * (k <= KNOW_BEND ? k : KNOW_BEND * Math.sqrt(k / KNOW_BEND));
const wallOf = (k, sh = 0) => WALL_BASE * (1 + k) ** WALL_K * (1 + sh) ** WALL_K;

// each section: the age it belongs to (VI on are spoilers), a title, and its body
const SECTIONS = [
  { age: 1, id: 'units', title: 'How big the numbers get', body: () => {
    // the symbols come from the game's own formatter, so this table always matches what the game shows
    const WORDS = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion'];
    const sym = (fmt, i, unit = '') => fmt(10 ** (3 * i)).replace(/^1(\.00)? ?/, '').replace(unit, '').trim();
    const rows = WORDS.slice(1).map((w, k) => { const i = k + 1, fs = sym(flop, i, 'FLOP'), ns = sym(num, i);
      const shown = (s, unit) => (/e/.test(s) ? 'scientific' : /^[,\d]/.test(s) ? `1${s}${unit && ' ' + unit}` : s + unit);   // under a million the game writes the number out
      return `<tr><td class="mono">10<sup>${3 * i}</sup></td><td>${/^o/.test(w) ? 'an' : 'a'} ${w}</td><td class="mono">${shown(fs, 'FLOP')}</td><td class="mono">${shown(ns, '')}</td></tr>`; }).join('');
    return `<p>Compute is counted in FLOP (one calculation) with the metric prefixes, each a thousand times the last. Everything else (Knowledge, materials, capital) uses short names. Past the last name (QFLOP for compute, Dc for the rest) the game switches to scientific notation: <span class="mono">1.00e36</span> means 1 followed by 36 zeros.</p>
    <table class="mp-t"><thead><tr><th>Power of ten</th><th>In words</th><th>Compute</th><th>Everything else</th></tr></thead><tbody>${rows}</tbody></table>
    ${ex(`1 YFLOP is a thousand ZFLOP, a million EFLOP, 10<sup>24</sup> FLOP. Going from ${flop(1e24)} to ${flop(1e27)} is ×1,000, and from ${flop(1e24)} to ${flop(1e30)} ×1,000,000. Each new prefix on your counter is three more zeros.`)}`;
  } },
  { age: 1, id: 'compute', title: 'Compute', body: () => {
    const L = BUILDINGS.laptop, n = 60, tiers = TIERS.filter((t) => n >= t).length, gen = 3;
    return `<p>Every building makes compute a second. Owning ${TIERS.slice(0, 3).join(', ')}, ${TIERS.slice(3).join(', ')} of one building doubles its output each time.</p>
    ${f(`each building = owned × output × 2<sup>tiers reached</sup> × its upgrades × global<br>
    global = breakthroughs × model (1 + ${n2(MODEL_COMPUTE(1) - 1)} × generation) × Knowledge bonus × (1 + ${SHARD_COMPUTE} × Shards) × (1 + ${ACH_BONUS} × achievements)<br>
    &nbsp;&nbsp;× 0.75 if regulated (trust under 30) × 0.6 if misaligned`)}
    ${ex(`${n} ${L.name}s (${num(L.out)} FLOP/s each) have reached ${tiers} tiers (${TIERS.slice(0, tiers).join(' and ')}), so ×${2 ** tiers}. A generation-${gen} model adds ×${n2(MODEL_COMPUTE(gen))} and 20 achievements ×${n2(1 + 20 * ACH_BONUS)}: ${n} × ${num(L.out)} × ${2 ** tiers} × ${n2(MODEL_COMPUTE(gen))} × ${n2(1 + 20 * ACH_BONUS)} = <b>${flop(n * L.out * 2 ** tiers * MODEL_COMPUTE(gen) * (1 + 20 * ACH_BONUS), 1)}/s</b>.`)}`;
  } },
  { age: 1, id: 'prices', title: 'Prices', body: () => {
    const L = BUILDINGS.laptop, k = 20, b = 10, p = L.cost * GROWTH ** k;
    return `<p>Each building costs ${Math.round((GROWTH - 1) * 100)}% more than the last one of its kind.</p>
    ${f(`price of the next = base price × ${GROWTH}<sup>owned</sup><br>price of the next n = price of the next × (${GROWTH}<sup>n</sup> − 1) ÷ ${n2(GROWTH - 1)}`)}
    ${ex(`A ${L.name} starts at ${flop(L.cost)}. With ${k} owned, the next costs ${flop(L.cost)} × ${GROWTH}<sup>${k}</sup> = <b>${flop(p, 1)}</b>, and the next ${b} cost <b>${flop(p * (GROWTH ** b - 1) / (GROWTH - 1), 1)}</b> together.`)}`;
  } },
  { age: 1, id: 'power', title: 'Power and overclocking', body: () => {
    const cap = 30, draw = 20, oc = 1 + OC_MAX * Math.min(1, (cap - draw) / draw / OC_FULL);
    return `<p>Racks and anything bigger draw power. Over capacity, everything slows to fit. With power to spare, they overclock.</p>
    ${f(`over capacity: speed = capacity ÷ draw<br>under it: speed = 1 + ${OC_MAX} × min(1, (capacity − draw) ÷ draw ÷ ${OC_FULL})`)}
    ${ex(`Drawing ${draw} MW of ${cap} MW leaves half the draw spare: ×<b>${n2(oc)}</b>, the most there is (+${OC_MAX * 100}% at ${OC_FULL * 100}% spare). At 40 MW of 30, everything runs at <b>75%</b>.`)}`;
  } },
  { age: 1, id: 'models', title: 'Training models', body: () => {
    const g = 5;
    return `<p>Each model generation costs more compute to train and earns more capital and research.</p>
    ${f(`training cost = ${TRAIN_BASE} × ${TRAIN_GROWTH}<sup>generation</sup> FLOP<br>capital = ${MODEL_CAPITAL(1)} × 3<sup>generation − 1</sup> $/s · research = ${MODEL_RESEARCH(1)} × 2.6<sup>generation − 1</sup> a second`)}
    ${ex(`Training generation ${g + 1} with generation ${g} running costs ${TRAIN_BASE} × ${TRAIN_GROWTH}<sup>${g}</sup> = <b>${flop(TRAIN_BASE * TRAIN_GROWTH ** g, 1)}</b>. Generation ${g} earns <b>${money(MODEL_CAPITAL(g))}/s</b> and <b>${n2(MODEL_RESEARCH(g))}</b> research a second, before multipliers.`)}`;
  } },
  { age: 1, id: 'trust', title: 'Trust and displacement', body: () => {
    const W = 30, d = 100 * (1 - Math.exp(-W / 60));
    return `<p>Trust above 60 raises capital; under 30 you're regulated. From Age II, machines doing people's work is displacement, and it pulls trust down.</p>
    ${f(`capital × (1 + (trust − 60) ÷ 100) above 60 · compute × 0.75 under 30<br>displacement = 100% × (1 − e<sup>−work ÷ 60</sup>) · trust target −0.5 per point of it<br>unrest (displacement over 30% and trust under 40): capital × 0.7`)}
    ${ex(`At trust 80, capital is ×<b>1.2</b>. Machines doing ${W} units of work (a Factory is 3, a Lab 1) is <b>${d.toFixed(0)}%</b> displacement, which pulls the trust target down ${(d / 2).toFixed(0)} points.`)}`;
  } },
  { age: 1, id: 'wall', title: 'The data wall', body: () => {
    const k = 1000, w = wallOf(k);
    return `<p>Past the wall, more hardware barely helps: what's over it counts only to a small power. Knowledge and Shards ever earned move it out. That's what makes a reset worth it.</p>
    ${f(`wall = ${num(WALL_BASE)} × (1 + Knowledge earned)<sup>${WALL_K}</sup> × (1 + Shards earned)<sup>${WALL_K}</sup> × breakthroughs<br>past it: compute = wall × (raw ÷ wall)<sup>${WALL_EXP}</sup>`)}
    ${ex(`With ${num(k, 0)} Knowledge earned the wall is ${num(WALL_BASE)} × ${num(k + 1, 0)}<sup>${WALL_K}</sup> = <b>${flop(w, 1)}/s</b>. Hardware for ten times that gives only ×10<sup>${WALL_EXP}</sup> = <b>×${n2(10 ** WALL_EXP)}</b> the wall.`)}`;
  } },
  { age: 1, id: 'knowledge', title: 'Knowledge (Model Distillation)', body: () => {
    const c = 1e30, k = Math.floor(Math.cbrt(c / KNOW_DIV)), big = 1e6;
    return `<p>Knowledge is a running total: the cube root of all the compute since your last Singularity (all time, before one). Distilling banks what's new. Each run adds to the same total, so one long run earns the same as many short ones.</p>
    ${f(`Knowledge = ⌊∛(compute this cycle ÷ ${num(KNOW_DIV)}) × Knowledge ×⌋<br>
    compute bonus = 1 + ${KNOW_BONUS} × Knowledge, up to ${num(KNOW_BEND, 0)}; past that 1 + ${KNOW_BONUS} × ${num(KNOW_BEND, 0)} × √(Knowledge ÷ ${num(KNOW_BEND, 0)})`)}
    ${ex(`${flop(c)} of compute this cycle is ∛(${num(c / KNOW_DIV)}) = <b>${num(k, 0)}</b> Knowledge. ${num(big, 0)} Knowledge earned gives compute ×<b>${num(knowMul(big), 0)}</b> (it would be ×${num(1 + KNOW_BONUS * big, 0)} without the bend).`)}
    <p class="small muted">Catching up: the Knowledge × (Compound interest, +0.5% a breakthrough) starts over each run. Early in a run the total can be under what you've already earned, and nothing new counts until it passes it.</p>`;
  } },
  { age: 3, id: 'alignment', title: 'Alignment', body: () => {
    const t = (o, s) => 12 * Math.log2(1 + o) - 10 * Math.log2(1 + s);
    return `<p>Oversight Labs pull alignment up. Self-improving machines pull it down. Both count by doublings, so the tenth lab adds less than the first.</p>
    ${f(`alignment target = base + 12 × log<sub>2</sub>(1 + oversight) − 10 × log<sub>2</sub>(1 + strain)<br>70 and over: research × 1.5 · under 30: compute × 0.6 and trust −10`)}
    ${ex(`15 oversight against 7 strain: 12 × 4 − 10 × 3 = <b>+${t(15, 7).toFixed(0)}</b> on the base. Doubling the strain to 15 makes it <b>${t(15, 15).toFixed(0)}</b>.`)}`;
  } },
  { age: 3, id: 'singularity', title: 'Shards (The Singularity)', body: () => {
    const k = 1e6, sh = Math.floor(Math.sqrt(k / SHARD_DIV)), ring = 5, leg = 4;
    return `<p>The Singularity turns this cycle's Knowledge into Intelligence Shards. Unspent Knowledge isn't lost: it overflows into Shards too.</p>
    ${f(`Shards = ⌊√(Knowledge earned ÷ ${SHARD_DIV}) × (1 + ${RING_SHARDS} × Ring segments) × (1 + ${LEGACY_SHARDS} × Legacy earned)⌋<br>overflow = ⌊√(unspent Knowledge ÷ ${OVERFLOW_DIV})⌋<br>each Shard ever earned: compute +${SHARD_COMPUTE * 100}%, and the wall × (1 + Shards)<sup>${WALL_K}</sup>`)}
    ${ex(`${num(k, 0)} Knowledge is √${num(k / SHARD_DIV, 0)} = <b>${num(sh, 0)}</b> Shards. With the whole Ring (${ring} segments) and ${leg} Legacy, ×${n2(1 + RING_SHARDS * ring)} × ${n2(1 + LEGACY_SHARDS * leg)} = <b>${num(Math.floor(sh * (1 + RING_SHARDS * ring) * (1 + LEGACY_SHARDS * leg)), 0)}</b>.`)}`;
  } },
  { age: 4, id: 'orbit', title: 'Orbit: radiation, launch windows, the Ring', body: () => {
    const down = (d) => Math.min(0.9, FAIL_BASE / (1 + 0.15 * d));
    return `<p>Radiation knocks orbital hardware offline; repair drones bring it back. Launch windows halve orbital prices. Each Ring segment counts in the Orbital Age on.</p>
    ${f(`offline share = min(90%, ${FAIL_BASE * 100}% × breakthroughs ÷ (1 + 0.15 × drones))<br>a window opens every ${dur(LAUNCH_EVERY)} for ${dur(LAUNCH_OPEN)}: orbital prices × 0.5<br>each Ring segment: compute × ${RING_FX.compute}, wall × ${RING_FX.wall}`)}
    ${ex(`No drones: <b>${(down(0) * 100).toFixed(0)}%</b> of orbital hardware is down. Twenty drones: ${FAIL_BASE * 100}% ÷ 4 = <b>${(down(20) * 100).toFixed(1)}%</b>. All five segments: compute ×<b>${n2(RING_FX.compute ** 5)}</b>, wall ×<b>${RING_FX.wall ** 5}</b>.`)}`;
  } },
  { age: 5, id: 'migration', title: 'Legacy (The Great Migration)', body: () => {
    const sh = 10000, lay = 2, g = Math.floor(Math.log2(1 + sh / LEGACY_DIV) * (1 + LAYER_LEGACY * lay));
    return `<p>The Great Migration pays Legacy, one more for each doubling of the Shards you earned. Each settled world's output reaches Earth over its light-lag, so new colonies ease in.</p>
    ${f(`Legacy = ⌊log<sub>2</sub>(1 + Shards earned ÷ ${LEGACY_DIV}) × (1 + ${LAYER_LEGACY} × Matrioshka layers)⌋<br>each Legacy ever earned: Shards + ${LEGACY_SHARDS * 100}%`)}
    ${ex(`${num(sh, 0)} Shards earned is log<sub>2</sub>(${num(1 + sh / LEGACY_DIV, 0)}) = ${n2(Math.log2(1 + sh / LEGACY_DIV))}; with ${lay} layers ×${n2(1 + LAYER_LEGACY * lay)}: <b>${g}</b> Legacy.`)}`;
  } },
  { age: 6, id: 'star', title: 'The star ceiling', body: () => {
    const sun = (n) => 1 - Math.exp(-n / SWARM.k), c = STAR_FLOP * (STAR_FLOOR + sun(40));
    return `<p>From the Stellar Age the Sun is the ceiling: compute eases toward what the captured light can run. Well under it nothing changes; near it, only collectors and layers help.</p>
    ${f(`sunlight = 1 − e<sup>−collectors ÷ ${SWARM.k}</sup><br>ceiling = ${flop(STAR_FLOP)} × (${STAR_FLOOR} + sunlight) × layers (×${LAYER_FX.star} each) × breakthroughs<br>compute = ceiling × (1 − e<sup>−compute ÷ ceiling</sup>) · a collector costs ${num(SWARM.cost)} × ${SWARM.grow}<sup>owned</sup> materials`)}
    ${ex(`${SWARM.k} collectors catch ${(sun(SWARM.k) * 100).toFixed(0)}% of the light, 40 catch ${(sun(40) * 100).toFixed(0)}%: a ceiling of <b>${flop(c, 1)}/s</b>. Raw compute equal to the ceiling runs at 1 − e<sup>−1</sup> = <b>63%</b> of it.`)}`;
  } },
  { age: 7, id: 'galaxy', title: 'The galaxy and the black hole', body: () => {
    const sys = 1e6, m = 5;
    return `<p>Probes copy themselves from star to star, and every system they hold raises the ceiling. A black hole's Hawking power climbs as it shrinks.</p>
    ${f(`ceiling × (1 + star systems)<sup>${GAL_EXP}</sup> · probes: × e every ${dur(1 / PROBE.r)} · a probe costs ${num(PROBE.cost)} × ${PROBE.grow}<sup>launched</sup><br>Hawking power = min(100, (${BH.seed} ÷ mass)<sup>2</sup>) · Black-hole Computers: ceiling × (1 + ${BH.ceil} × computers × Hawking)`)}
    ${ex(`A million systems: ceiling ×<b>${num((1 + sys) ** GAL_EXP, 0)}</b>. A black hole at mass ${m} has Hawking power (${BH.seed} ÷ ${m})<sup>2</sup> = <b>${(BH.seed / m) ** 2}</b>.`)}`;
  } },
  { age: 8, id: 'local', title: 'The Local Group', body: () => {
    const st = 1e12;
    return `<p>Seed ships cross to the neighbor galaxies. Each galaxy reached adds its stars to the ceiling.</p>
    ${f(`ceiling × (1 + stars reached ÷ ${num(GALAXY)})<sup>${LG_EXP}</sup> × relays · a ship costs ${num(SHIP.cost)} × ${SHIP.grow}<sup>ships</sup> materials`)}
    ${ex(`A galaxy of a trillion stars: (1 + ${num(st / GALAXY, 0)})<sup>${LG_EXP}</sup> = ceiling ×<b>${num((1 + st / GALAXY) ** LG_EXP, 1)}</b>. The fourth ship costs ${num(SHIP.cost)} × ${SHIP.grow}<sup>3</sup> = <b>${num(SHIP.cost * SHIP.grow ** 3)}</b>.`)}`;
  } },
  { age: 8, id: 'fold', title: 'Universal Knowledge (Universal Recursion)', body: () => {
    const gal = 6, leg = 1000, g = Math.floor(FOLD.base + FOLD.perGalaxy * gal + FOLD.perLegacyDecade * Math.log10(1 + leg));
    const p = (1 + UNI_POWER * gal) * KIN * PAIR ** 2;
    return `<p>Folding a universe pays Universal Knowledge, and the folded universe keeps working for you. In the Manifold, each neighbor that shares a Law, or whose focus pairs with yours, makes it stronger.</p>
    ${f(`UK = ⌊${FOLD.base} + ${FOLD.perGalaxy} × galaxies reached + ${FOLD.perLegacyDecade} × log<sub>10</sub>(1 + Legacy earned)⌋<br>a universe's power = (1 + ${UNI_POWER} × its galaxies) × ${KIN} per kin neighbor × ${PAIR} per pairing<br>a Universal Knowledge universe: ${FOCUS.uk.rate} × power an hour`)}
    ${ex(`${gal} galaxies and ${num(leg, 0)} Legacy: ${FOLD.base} + ${FOLD.perGalaxy * gal} + ${FOLD.perLegacyDecade} × 3 = <b>${g}</b> UK. That universe, with one kin neighbor and two pairings, has power ${n2(1 + UNI_POWER * gal)} × ${KIN} × ${PAIR}<sup>2</sup> = <b>${n2(p)}</b>: ${n2(FOCUS.uk.rate * p)} UK an hour.`)}`;
  } },
  { age: 8, id: 'transcend', title: 'Axioms (Transcendence)', body: () => {
    const fo = 8, uk = 5000, raw = AXIOMS.perFold * fo + AXIOMS.perUkDecade * Math.floor(Math.log10(1 + uk)) + AXIOMS.first;
    return `<p>Transcending ends the Era for Axioms. They count what the Era did: folds, and the decades of Universal Knowledge. Each Theorem tier pays its own the moment it’s proved: ⌊${AXIOMS.perProof} × the same multipliers (but not the ending’s ×2)⌋, at least 1. Every tier proved, all Theorems together, is also compute +${Math.round(MASTERY.perTier * 100)}% (Theorem mastery).</p>
    ${f(`Axioms = ⌊(${AXIOMS.perFold} × folds + ${AXIOMS.perUkDecade} × ⌊log<sub>10</sub>(1 + UK)⌋ + ${AXIOMS.first} the first time) × Axiom tree × 1.5 with Plain Butter Cookies × (1 + Recursion depth ÷ 2) × 2 after the ending⌋, at least 1`)}
    ${ex(`A first Era with ${fo} folds and ${num(uk, 0)} UK: ${fo} + ${Math.floor(Math.log10(1 + uk))} + ${AXIOMS.first} = <b>${raw}</b> Axioms. One Recursion deeper, the same Era pays <b>${Math.floor(raw * 1.5)}</b>.`)}`;
  } },
  { age: 9, id: 'web', title: 'The cosmic web and entropy', body: () => {
    const fil = 6, taps = 40, bek = 2, web = FILAMENTS.ceil ** fil * (1 + FILAMENTS.tap * taps * fil) * BEK.ceil ** bek;
    const c = 1e65, rate = (dem, rev) => ENT.k * Math.log10(1 + c) * (1 - Math.min(ENT.revMax, ENT.rev * rev)) * Math.max(ENT.demonMin, ENT.demon ** dem) * 3600;
    return `<p>Filaments, the Taps on them and the Bekenstein Engine raise both the star ceiling and the data wall. Running all that compute makes entropy, and at 100% the universe dies its heat death.</p>
    ${f(`web = ${FILAMENTS.ceil}<sup>filaments</sup> × (1 + ${FILAMENTS.tap} × Taps × filaments) × ${BEK.ceil}<sup>Engine stages</sup><br>
    a filament costs ${flop(FILAMENTS.cost)} × ${FILAMENTS.grow}<sup>wired</sup> · an Engine stage ${num(BEK.cost)} × ${BEK.grow}<sup>stages</sup> materials<br>
    entropy, % a second = ${ENT.k} × log<sub>10</sub>(compute a second) × (1 − Reversible share, ${ENT.rev * 100}% each up to ${ENT.revMax * 100}%) × max(${ENT.demonMin}, ${ENT.demon}<sup>Demons</sup>)`)}
    ${ex(`${fil} filaments, ${taps} Taps and ${bek} Engine stages: ${FILAMENTS.ceil}<sup>${fil}</sup> × ${n2(1 + FILAMENTS.tap * taps * fil)} × ${BEK.ceil}<sup>${bek}</sup> = <b>×${num(web, 0)}</b>. At ${flop(c)}/s entropy climbs <b>${rate(0, 0).toFixed(1)}%</b> an hour bare, <b>${rate(20, 15).toFixed(1)}%</b> with 20 Demons and 15 Reversible Computers.`)}`;
  } },
  { age: 10, id: 'last', title: 'The Last Age', body: () => {
    const h = 3, left = Math.max(FADE.floor, 0.5 ** h), emb = 10, back = left + (1 - left) * Math.min(1, FADE.ember * emb);
    return `<p>The stars go out. Entropy climbs ×${ENT.last} as fast. The Last Proof needs ${dur(ENT.holdFor)} in a row under ${ENT.hold}%.</p>
    ${f(`starlight = max(${FADE.floor * 100}%, ½<sup>time in the Last Age ÷ ${dur(FADE.half)}</sup>)<br>with Ember Engines: starlight + (what's gone) × min(1, ${FADE.ember} × Embers)`)}
    ${ex(`${h} hours in, ${(left * 100).toFixed(1)}% of the light is left. ${emb} Ember Engines give back ${FADE.ember * emb * 100}% of what's gone: <b>${(back * 100).toFixed(1)}%</b>.`)}`;
  } },
];

const roman = (n) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] ?? String(n);
const SPOIL = 6;   // from the Stellar Age on, behind a toggle

function section(x) {
  const html = `<section class="mp-sec" id="${x.id}"><h2>${x.title} <span class="small muted">Age ${roman(x.age)}</span></h2>${x.body()}</section>`;
  if (x.age < SPOIL) return html;
  // the titles give the late game away too: the summary names only the age
  const same = SECTIONS.filter((y) => y.age === x.age), i = same.indexOf(x) + 1;
  return `<details class="mp-spoil"><summary>Age ${roman(x.age)}, ${AGES[x.age]?.name ?? ''}${same.length > 1 ? ` (${i} of ${same.length})` : ''}: spoiler, click to show</summary>${html}</details>`;
}

export function mathPage() {
  const toc = SECTIONS.filter((x) => x.age < SPOIL || SECTIONS.find((y) => y.age === x.age) === x)
    .map((x) => `<li><a href="#${x.id}">${x.age >= SPOIL ? `Age ${roman(x.age)} (spoiler)` : x.title}</a></li>`).join('');
  return `<nav class="mp-toc" aria-label="Sections"><ol>${toc}</ol></nav>${SECTIONS.map(section).join('')}`;
}

// opening a spoiler from the contents: unfold its section before jumping
function unfold() {
  const el = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  const d = el?.closest('details');
  if (d && !d.open) { d.open = true; el.scrollIntoView(); }
}

const root = document.getElementById('math');
if (root) {
  root.innerHTML = mathPage();
  addEventListener('hashchange', unfold);
  unfold();
}
