# RECURSION: Transcendence, prestige layer 5 (design, 2026-12-11)

Eric: "design transcendence ... transcendence should be the most engaging, complex, and elaborate phase
of the game. and the longest lasting."

The roadmap names it: **Transcendence**, paying **Axioms**, resetting "everything except Axioms and the
multiverse"; with "the Fundamental tree, the ending, and New Game+ rules chosen from Axioms". This is the
design for it. The open questions for Eric are at the end.

## Built so far (2026-12-11, save v11, content r11.0)

**T1–T3, the playable core**, in `content/transcendence.js`, `engine/sim.js` (Transcendence section),
`engine/save.js` (migration 9 → 10, `validateTrans`), `ui/render.js` (`transBox`, `conjBanner`), `main.js`:

- **The layer:** The Proof (Age VIII research, 1e61, after three folds), Transcend, Axioms
  (2 per tier proved + 1 per fold + 1 per tenfold of UK this Era, +3 for the first), the reset, the
  Axiom tree (11 nodes: Law slots 3 → 6, Amendments, UK head starts, Legacy ×3, proof and Axiom
  multipliers, warm Conjectures, Infinite descent), the opening scene, the Unnumbered Scroll in Records
  (a line per Era), 8 achievements, a glossary entry.
- **Laws:** all 36 in six domains, 6 known at the start and the other 30 taught by Theorem tiers (each
  exactly once, tested); a Ruleset of up to the slots, writable from a Transcendence (or a fold, with
  Amendments) until the universe's first distillation; folded universes keep the laws they were born under
  (`worlds[i].laws`); 12 harmonies, hidden until tried.
- **Theorems:** all 16 with five tiers each; a Conjecture holds your universe in the save
  (`trans.conj.held`, validated as a full state) and gives it back exactly on proof, failure or abandon.
  Rules enforced: Grandma's laptops only, no distilling, alignment ≥ 50, no settling, no power plants, a
  2-hour clock, ×1.5 cost growth, no events or sparks, no clicking, starlight ×0.01, capital ×0.01, no
  Knowledge/Legacy tree, fold-inside-to-prove, light-lag ×10, events ×10, power draw ×10.

**Build 2 (2026-12-11, save v11, content r11.0): T4–T8**, per "Eric's answers" and "Build 2 spec" below:

- **Ages IX–X** (`content/ages.js` FILAMENTS/BEK/ENT/FADE, five buildings, eight research): The Cosmic Web
  after a Transcendence; entropy (`s.cosmos`, kept through distillations, not a fold) rising with the log
  of compute, ×0.95 per Maxwell's Demon, 2% of compute per Reversible Computer adding none (up to 90%),
  ×3 in the Last Age; heat death at 100% folds the universe (or fails a Conjecture); twelve filaments
  (compute) and the Bekenstein Engine's five stages (materials) raise the ceiling; in the Last Age the
  starlight halves every hour (Ember Engines give some back) and The Last Proof needs an hour under 99%.
- **The ending:** the kitchen (a card on the Build and Distill tabs, a scene), "Take the cookie": a
  Transcendence with Axioms ×2, one Recursion deeper (`trans.depth`: Axioms ×(1 + depth ÷ 2), a Theorem
  tier past V each level, compute ×0.5 per tier past V), an epilogue chosen by the Ruleset (eight,
  `trans.endings`), DEEPER lines. Nothing is wiped that a Transcendence doesn't wipe.
- **The Manifold** (`content/multiverse.js` HEX_CELLS, 91 cells): `worlds[i].cell`, filled from the middle;
  kin ×1.25 and six pairings ×1.2 per neighbor; click a universe, then a cell, to move or swap.
- **The Machine** (`trans.machine`): Off / Keep climbing / Fold when ready / Every layer, with settings
  from lists only (Singularity at ×N Shards, Migration at ×N Legacy, the fold's focus, Transcend at N Axioms).
- **Daily Conjectures** (`trans.daily`): `dailyOf(date)` picks a Theorem, a tier I–III and three Laws from
  the date (the page passes it in); +1 Axiom once a day, a streak, your Ruleset sits it out.
- Art: `docs/recursion/done/RECURSION-IMAGES-AGES9-10.md` (pack 13, all in): the five buildings, the cosmic web and Last
  Age backdrops, and the kitchen at the end.
- The bot (`test/bot.js`) folds once every galaxy is reached, Transcends once, then plays Ages IX–X and
  takes the cookie.

**Build 2 pacing (r11.1, 2026-12-11), from bot runs replayed from Eric's save after one Transcendence:**

- The bot needs about 9 hours to reach Age IX after a first Transcendence (5 Ages I–VIII climbs a run).
- Late on, the **data wall binds, not the star ceiling** (Age IX entry: raw compute 4e66, wall 3e60, star
  1e71), so filaments/Taps/the Engine did nothing. They now raise the wall too (`dataWall × webMul`).
- **Auto-buy never saved up** for a filament (it spends every second's compute) and the swarm/probes ate
  every second's materials: `webReserve` holds compute for the next filament once it's within 10 minutes of
  compute, `bekSaving` pauses the materials sinks once the Engine's next stage is within 10 minutes of
  materials. The bot does the same.
- Reversible Computers' share was inside the log (90% cut entropy by 1/62); it now scales the rate. Demons
  floor at ×0.25, Reversible at 75%.
- Prices (were all instant): filaments 1e64 ×2.5; Taps 1e62, Demons 3e62, Reversible 1e63, Embers 1e65,
  Archive 3e65; research 1e68 (Demons) to 3e72 (The Last Proof); the Engine 1e9 materials ×60 a stage;
  entropy k 1.6e-4.
- **The arc with these (bot, from hour 9 of an Era):** Age IX hours 9–16 (filaments 2, 6, 10, 12 by its
  hours 1–4; Engine stages at hours 1, 5, 6, 6.5, 7), Age X at hour 16, the hour under 99% and The Last
  Proof by hour 17, then the cookie. Entropy tops out near 40% for a player who buys Demons and
  Reversible Computers (about 10% an hour early in Age IX, 2–3% once they're up, ×3 in the Last Age).
  So about 17 hours from a first Transcendence to the ending.
- Tuning tools: `balance-worker.js` takes `tune` overrides (`'FILAMENTS.grow': 2.5`, `'BEK.cost': 1e9`,
  `'ENT.k': …`) and `states: true`; snapshots carry filaments, bek, entropy, entRate, dark, hold, ended.

## Why it can't be another multiplier

Every layer so far has the same shape: reset, get a currency, buy bigger numbers. A fifth copy of that
would be the longest phase and the dullest. Transcendence keeps the shape (reset, currency, tree) but
changes **what you decide**:

| Layer | What you decide |
|---|---|
| 1. Distillation | when to reset, which trees |
| 2. Singularity | when to cash Knowledge into Shards |
| 3. Migration | when to give up the solar system |
| 4. Universal Recursion | which universe to fold, what it keeps doing |
| **5. Transcendence** | **the laws of physics of the next universe, which proofs to attempt, how your universes are wired together, and when to stop** |

So the phase is built from five new systems. Each stands alone and each feeds the others:

1. **Laws:** you write the rules of the next universe, from cards with an upside and a price.
2. **Theorems:** challenge universes with a constraint, proved in tiers, for Axioms and permanent rewards.
3. **The Manifold:** your folded universes laid out on a lattice, where their neighbors matter.
4. **Entropy and Ages IX–X:** two last ages with a clock that runs down, ending at heat death.
5. **The Machine's policies:** rules you write to automate the layers below, so your time goes up here.

Plus the **ending**, a real one, reached by a choice; and **Daily Conjectures**, a reason to come back
tomorrow.

## The shape of play

- **Opens:** in a universe that has **three folds behind it**, The Local Mind opens one last research,
  **The Proof** (Age VIII). Researching it lights the Transcend button (Distill tab, under Fold).
  Pacing target: the first Transcendence about **2–3 weeks** into the game for someone who plays daily.
- **Transcending** ends an **Era**. It pays Axioms, and resets everything **except**: Axioms and the
  Axiom tree, Laws known, Theorems proven, the Manifold (every folded universe stays), achievements,
  discoveries and scrolls, endings seen, settings and looks, stats.
  It resets: the current universe, Universal Knowledge and its tree (rebought quickly with the Axiom
  tree's head starts), Legacy and its tree, everything below.
- **An Era** is: write a Ruleset, play the universe it makes (folding as usual, the Laws carry through
  every fold of the Era), attempt Theorems, push into Ages IX–X, transcend. Target **1–3 days** an Era
  at first, longer later as the goals grow.
- **Axioms for an Era:** `2 × Theorem tiers proven this Era + 1 per fold this Era + 3 per Age past
  VIII reached + ⌊log10(Universal Knowledge earned this Era)⌋`, × the tree. Proofs are most of it,
  so the way to earn is to *do something different*, not to grind the same run longer.

Target overall: first Transcendence at week 2–3, **the ending around month 2**, and play after the
ending open-ended (Theorem tiers ∞, harmonies to find, endings to collect, daily conjectures).

---

## 1. Laws: the rules of a universe

At the start of every Era (and every fold within it, if the tree allows), you write a **Ruleset**: a
few Law cards slotted into the universe's constitution. A universe born under a Ruleset keeps it for
life, and **carries it into the Manifold** when folded, so universes made under different laws are
different things to own. That's the reason to keep changing your laws.

- **Slots:** 3 at first; up to 8 from the Axiom tree.
- **Domains:** six, six Laws each (36 at launch): **Light, Matter, Time, Mind, Entropy, Chance**.
- **Every Law has a cost.** No Law is a pure buff; the interesting ones change how a run plays.
- **Known Laws:** 6 at the start (one per domain). The rest are learned by proving Theorems, by
  reaching Ages IX–X, and a few by finding things on the map (Law fragments in wild regions of
  Transcendent universes, like the scrolls).
- **Harmonies:** some pairs of Laws make a named **harmony** with an extra effect, shown nowhere until
  you've tried the pair (then forever, in a Harmonies codex). 12 at launch. Finding them is a hunt.

Sample Laws (all numbers to be tuned by the bot):

| Domain | Law | Upside | Price |
|---|---|---|---|
| Light | **Fast Light** | light-lag ×0.1, seed ships ×0.25 travel | star ceiling ×0.5 |
| Light | **Slow Light** | old light: research ×5 from every world settled | light-lag ×4 |
| Matter | **Cheap Matter** | materials ×10 | every building's draw ×2 |
| Matter | **Heavy Matter** | black holes start at Hawking ×10 | probes spread ×0.5 |
| Time | **Long Days** | offline time counts ×2 | distill cooldown: none faster than 10 min |
| Time | **Short History** | ages I–IV pass at wall ×1000 | Knowledge ×0.5 |
| Mind | **Many Minds** | each model generation +50% capital | alignment drifts 3× as fast |
| Mind | **One Mind** | compute ×10 | only one compute building kind per age counts |
| Entropy | **Cold Start** | entropy starts at 0 and rises ×0.5 | compute ×0.5 until Age V |
| Entropy | **Hot Universe** | compute ×3 | entropy rises ×2 |
| Chance | **Kind Dice** | every event offers a third choice | sparks ×0.5 |
| Chance | **Loaded Dice** | sparks ×3 and worth ×3 | events can't be skipped |

Sample harmonies: **Archive of Light** (Slow Light + Long Days: research also counts while away),
**Cold Iron** (Cold Start + Heavy Matter: the first black hole is free), **Grandma's Rules** (Kind Dice +
Many Minds: trust never falls below 50; she'd approve).

UI: a **Constitution** panel (Distill tab, Transcendence section): slots on the left, your Law cards on
the right by domain, drag or click to slot; the effects summed below; "Begin the universe" to confirm.

## 2. Theorems: proofs as challenge universes

A **Theorem** is a constraint plus a goal. Starting one makes a **Conjecture universe**: a fresh universe
under the Theorem's fixed Law (on top of your Ruleset), in which you try to reach the goal. Reaching it
**proves the tier**: Axioms (in the Era's count) and a permanent reward. You can abandon a Conjecture at
any time and go back to your own universe exactly as you left it (it's held, not reset).

- **16 Theorems at launch**, each with **tiers I–V** (goals step up), then **∞** tiers after the ending
  (endless, each a little harder, each a little Axiom).
- **Rewards are rules, not just numbers:** a tier I usually teaches a Law; a tier III a permanent
  modifier; a tier V a new Machine policy or a Manifold feature.

| Theorem | Constraint | Goal (tier I → V) | Tier rewards (sample) |
|---|---|---|---|
| **Grandma's Lemma** | only Grandma's laptops and gaming laptops count | Age II → Age VI | I: Law *Kind Dice*; V: the laptops count ×1000 in every universe |
| **The Austerity Theorem** | no distilling | Age III → Age VII | III: Knowledge ×2 forever |
| **The Alignment Theorem** | alignment never below 80 | Age III → Age VIII | II: Law *Many Minds*; V: alignment can't fall below 50 anywhere |
| **The Lonely Earth** | no worlds settled | Age VI → Age VIII (probes from Earth) | IV: Earth's buildings ×10 after Age V |
| **The Dark Theorem** | no power plants: orbit and the Sun only | Age IV → Age VIII | II: Law *Cold Start* |
| **The Speed Lemma** | a clock | fold in 24 h → 4 h | V: auto-fold policy |
| **The Hotel Theorem** | every building costs ×2 per copy, not ×1.15 | Age III → Age VII | III: build costs ×0.9 forever |
| **The Silent Theorem** | no headlines, no events | Age V → Age VIII | II: Law *Loaded Dice* |
| **The Entropy Theorem** | Law *Hot Universe* ×3 | Age IX → Age X | V: entropy ×0.8 forever |
| **The Small Universe** | 1 star system per probe, no more | Age VII → Age VIII | IV: probes ×10 |
| **The Uncomputable** | the chip can't be clicked; no compute buildings in Age I | Age II → Age VI | I: the Machine's first policy slot |
| **The Proof by Recursion** | start inside one of your folded universes, at its age | its next age → two more | III: Manifold: a universe can be re-entered |
| (four more, for Ages IX–X) | | | |

Conjectures use the same game, the same panels and the same bot hooks: a Theorem is a few flags the
engine already knows how to check (no distill, no settle, cost growth, a clock).

## 3. The Manifold: a multiverse with a shape

The Multiverse today is a list of cards. In Transcendence it becomes the **Manifold**: a hex lattice
where each folded universe takes a cell (up to 64, from the Axiom tree). **Neighbors matter:**

- **Focus pairs:** two compute universes side by side interfere: ×1.5 each. A Knowledge universe next
  to a research one makes a *Library* (both +50%). Six named pairings at launch.
- **Laws resonate:** a universe carries the Laws it was born under; two neighbors sharing a Law
  strengthen it (its upside, not its price, leaks into your current universe at 10% each).
- **Bridges:** an Axiom-tree feature lets you bridge two non-adjacent cells (costly, few).
- **Universes age:** a folded universe slowly runs down (entropy, below) unless a neighbor on the
  *Entropy* focus tends it. A neglected one keeps its card but its power halves every few weeks: the
  Manifold is a garden, not a shelf.

The Manifold is a panel first (a hex grid of the cards, drag to move, the bonuses drawn as lines) and a
map level second (zoom out past the Multiverse; the map is never required).

## 4. Entropy and the last ages

In a Transcendent universe there's a new number, **Entropy**, 0 → 100%. It rises with the log of compute
spent, slowly at first. At 100% the universe reaches heat death and **folds by itself** (it pays as a
fold; nothing is lost, but you didn't choose when). Ages I–VIII barely move it. It's the clock of the two
new ages:

- **Age IX, the Universal Age:** the observable universe. The cosmic web as the next "worlds": filaments
  and superclusters to wire up (the Age V and VIII pattern again: places, travel time, a megaproject).
  New buildings: **Maxwell's Demons** (lower the entropy rate), **Reversible Computers** (compute that
  adds no entropy, but slow and costly), **Filament Taps**. Goal: wire 12 filaments, build a
  **Bekenstein Engine** (a megaproject, like the Ring and the Matrioshka layers), research **The
  Universal Mind**.
- **Age X, the Last Age:** after the stars. Entropy is now the main resource: everything you do spends
  it, and the question is what to spend the last of it on. Burn bright (fast, short) or slow (long,
  steady); the Laws decide which is better. Goal: hold a universe at under 99% entropy for an hour of
  play past the last star, and research **The Last Proof**. The first time, that's the ending.

Each of Ages IX–X gets what the other ages have: their own buildings with art, breakthroughs, events,
headlines, a megaproject, a map level, a scene in the lab pane, goals on the age track.

## 5. The Machine's policies: automation you write

By Transcendence the lower layers are routine. The Machine lets you hand them off with **policies**: a
short list of rules, each *when [condition] then [action]*, picked from dropdowns (no code):

- Conditions: age is at least N · Knowledge pending ≥ N× owned · Shards pending ≥ N · a universe has been
  running N hours · entropy ≥ N% · a Theorem is being attempted.
- Actions: distill · Singularity · Migrate · fold (with a focus) · buy the cheapest node in a tree · set a
  universe's focus · start the next Theorem tier.

Slots come from Theorems (The Uncomputable, The Speed Lemma) and the Axiom tree, 1 → 8. A policy
log shows what fired. The point: an idle player plays the top layer, and the old layers keep turning.

## 6. The Axiom tree

About 30 nodes in four branches, plus repeatables:

- **Constitution:** Law slots (3 → 8), a second Ruleset to switch between, re-write the Ruleset at a
  fold (not just at an Era's start), keep one Law through a Transcendence.
- **Proof:** Theorem tiers open faster, Conjecture universes start at a later age, a Theorem can be
  attempted inside your own universe (no Conjecture) once proven to tier III.
- **Manifold:** cells (16 → 64), bridges, slower aging, a seventh pairing.
- **Head starts:** start an Era with Universal Knowledge, with the Universal tree half bought, at Age
  IV; the Machine's slots.
- **Repeatables:** Axioms ×1.25 a level, entropy ×0.95 a level, every universe ×2 a level (prices ×3).

## 7. The story and the ending

The scrolls already tell it: the engines that never stopped, the one in the apron who folds each
universe, "know when to stop". Transcendence finishes it.

- **At the first Transcendence:** a short scene (text, over the lab pane): the multiverse seen from
  outside, every universe a light in a window, and one window that's a kitchen. A thirteenth scroll
  appears in Records: *The Unnumbered Scroll*, blank, filling in a line per Era.
- **Grandma's kitchen** gets a back door after the first Transcendence. Through it (the lab pane, and
  the map's last level): the Manifold, seen from her porch.
- **The ending** (Age X's goal, the first time): the last star goes out in your universe, and the scene is
  her kitchen, the only lit room left. She offers you a cookie. Two choices:
  - **"Take the cookie."** The ending: an epilogue (a page of text, written for the game, that changes
    with your Ruleset: about 8 variants, collectible), the credits, the last achievement (*Enough*), and
    the game goes on in **New Game+**: you keep everything, Theorem tiers go to ∞, and a small apron
    icon marks the save.
  - **"Not yet."** No ending; keep going. The choice comes back each time you reach Age X's goal.
  Either way nothing is taken away. Taking the cookie is a story choice, not a reset.
- **Endings collected:** each Ruleset family gives a different epilogue line; a Records shelf lists the
  endings seen (like the scrolls). Collecting them is the longest tail in the game.

## 8. Daily Conjectures: a reason to come back tomorrow

Once Transcended, one Theorem a day is the **Daily Conjecture**: today's date picks a Theorem, a tier,
a Ruleset and a seed, the same for everyone with no server (the date is the seed). Prove it today for a
bonus Axiom and a mark on a calendar strip in Records; a streak shows. The result makes a shareable card
(the civilization report, with the date and the time it took). Later, a lighter version can come to
every player from Age I (Eric's growth priority: "comes back tomorrow"); that's a separate decision.

---

## Engine and save

- **Save v10, content r10.0**, one migration: `s.trans = { axioms, axiomsAll, eras, laws: { known, sets:
  [[ids]], active }, theorems: { id: tier }, conj: null | { id, tier, held }, tree: [], manifold: { cells:
  { "q,r": worldIndex }, bridges: [] }, entropy, policies: [], harmonies: [], endings: [], daily: { last,
  streak } }`, and each multiverse world gains `laws: [ids]` (empty for old ones). Fixtures for v10 at
  each new milestone (append-only manifest, as always).
- **Laws and Axiom nodes** are `fx` modifiers like every tree node (`M(s, key)`), plus a few flags the
  sim checks (no distill, cost growth, a clock). The engine already has most of the keys.
- **A held universe:** starting a Conjecture stores the current universe's state in `conj.held` and
  restores it on abandon or proof (one extra state object in the save).
- **Entropy** is one number per universe, its rate a function of compute spent; it only matters in
  Transcendent universes, so older saves and earlier ages are untouched.
- **Map:** the Manifold level above the Multiverse; Ages IX–X levels (the cosmic web, the last
  star); Law fragments as finds. All of it also in the panels.

## Chunks (build order)

| # | Chunk | What it adds | Size |
|---|---|---|---|
| T1 | The layer | The Proof research, Transcend, Axioms, the reset, save v10, the Axiom tree's first 10 nodes, the opening scene | 1 session |
| T2 | Laws | the Constitution panel, 36 Laws, Rulesets carried into folds and the Multiverse, 12 harmonies | 1–2 sessions |
| T3 | Theorems | Conjectures (held universes), 12 Theorems × 5 tiers, rewards | 2 sessions |
| T4 | The Manifold | the hex lattice, pairings, resonance, aging, bridges; the map level | 1–2 sessions |
| T5 | Age IX | the cosmic web, entropy, Maxwell's Demons, Reversible Computers, the Bekenstein Engine, art pack | 2 sessions |
| T6 | Age X and the ending | the Last Age, the kitchen scene, the epilogues, New Game+, the last four Theorems | 2 sessions |
| T7 | The Machine | policies, the log | 1 session |
| T8 | Daily Conjectures | the date seed, the calendar, the share card | 1 session |
| T9 | Balance | bot builds for Eras (ruleset choice, theorem order), the pacing bands below | ongoing |

T1 → T2 → T3 is the playable core (a Transcendence with laws to write and proofs to attempt). T4–T6
deepen it; T7–T8 make it last.

## Pacing bands (for the bot, T9)

- First Transcendence: 2–3 weeks of daily play (≈ 3 folds).
- An Era: 1–3 days at first.
- A Theorem tier: 1–6 hours of play at tier I, up to 2 days at tier V.
- Ages IX–X, first time through: 1–2 weeks of Eras.
- The ending: around month 2. After it: open-ended (∞ tiers, harmonies, endings, dailies).
- No Law or Ruleset should be best for everything: the bot runs each Theorem with every Ruleset it knows,
  and any Law that wins every one gets a bigger price.

## Open questions for Eric

1. **The ending:** a real choice ("Take the cookie" / "Not yet"), with an epilogue and credits, and the
   game continuing after it in New Game+? Or should taking the cookie *end* the save (a finished game you
   can start again)?
2. **Conjectures:** a separate held universe (as above, nothing lost by trying), or attempted inside
   your own universe (more at stake, more tension)?
3. **Daily Conjectures for everyone:** keep them for Transcended players, or bring a lighter daily to
   every player from Age I as the come-back-tomorrow hook?
4. **The Manifold's aging:** do you like a garden that needs tending, or would it nag? (The alternative:
   universes never decay, and Entropy-focus universes just add a bonus.)
5. **The Machine:** dropdown rules as above, or simpler presets (pick a playstyle)?

## Eric's answers and the decisions (2026-12-11)

1. **The ending → New Game+, and it recurses.** Eric: "I don't really want anyone's save wiped. I'd rather
   the game be infinitely recursive so it's on theme." Taking the cookie never ends or wipes a save. It
   closes the Era (a Transcendence, Axioms ×2) and goes one **Recursion deeper**: `trans.depth` +1. Every
   depth: Axioms ×(1 + depth ÷ 2), Theorem tiers past V open (tier VI, VII, … the goal of tier V, in a
   Conjecture that starts with compute ×0.5 per tier past V: endless, each a little harder), and a new
   line of the epilogue. The kitchen is always there at the end of Age X, one level down each time.
2. **Theorems stay separate universes** ("whatever makes sense"). Trying one costs nothing, so players try
   them, and trying is how Laws are learned; the tension is in the rules and the clocks, not in risk.
3. **Daily challenges: examples first** (Eric asked for some). Build the Transcended one now (T8):
   - *Daily Conjecture* (Transcended): today's Theorem and tier under today's three Laws, the same for
     everyone (the date is the seed). Prove it today: +1 Axiom, a streak, a share line.
   - Lighter ideas for every player, for later: *Today's weather* (one Law-like modifier on the day's
     runs, e.g. "Solar storm: orbital hardware ×2, failures ×2"); *Grandma's errand* (a small target for
     the day, e.g. "reach 1e12 FLOP/s before your next distill", for a cookie); *Headline of the day* (a
     daily event with a choice, remembered in the archive). Grandma's daily cookie already exists.
4. **Folded universes don't fade.** There's no coherent reason in the lore: a folded universe is a finished
   proof, and a proof doesn't wear out. Entropy is the clock of the universe you're in, only. The
   Manifold's depth comes from where you place universes, not from upkeep.
5. **The Machine: presets with dropdowns, nothing typed.** Pick a playstyle; each has two or three
   settings chosen from lists.

## Build 2 spec (2026-12-11, save v11 / content r11.0)

- **Age IX, the Universal Age** (opens after a Transcendence: research *The Cosmic Web* once The Local
  Mind is awake). **Entropy** (0–100%) starts to rise with the log of compute a second; at 100% the
  universe reaches heat death and folds by itself (paid as a fold, focus UK). New: **Filaments** (12 to
  wire, each ×1.5 ceiling, priced in compute, ×3 each), buildings *Filament Tap* (compute), *Maxwell's
  Demon* (entropy rate −5% each, multiplicative), *Reversible Computer* (compute that adds no entropy),
  the **Bekenstein Engine** megaproject (5 stages, each ×4 ceiling). Goal: 12 filaments, the Engine
  complete, research *The Universal Mind*.
- **Age X, the Last Age** (research *The Last Age*). Starlight fades (×0.5 every hour of the age, floor
  1%); entropy rises ×3. Buildings *Ember Engine* (compute from dead stars: grows as starlight fades),
  *The Archive* (Knowledge ×1.1 each). Goal: hold entropy under 99% for an hour of the age, and research
  *The Last Proof*: then the kitchen, and the choice.
- **The ending:** "Take the cookie" (epilogue, chosen by your Ruleset: one per domain, one for no Laws,
  one for six harmonies or more; the Endings shelf in Records; the achievement *Enough*; a Recursion
  deeper) or "Not yet" (keep playing; the kitchen waits in the Transcendence panel).
- **The Manifold (T4):** folded universes on a hex lattice (19 cells, 37 and 61 from the Axiom tree),
  each new one in the next free cell; click two to swap. Neighbors: *Kin* (born under a shared Law: both
  ×1.25 power) and six *pairings* by focus (e.g. Knowledge beside Research: *Library*, both ×1.5).
- **The Machine (T7):** opens at the first Transcendence. Presets: Off · *Keep climbing* (Singularity at
  ×N Shards, Migration at ×N Legacy) · *Fold when ready* (that, plus fold as soon as The Local Mind
  allows, with a focus, and buy the cheapest Universal node) · *Every layer* (that, plus Transcend when
  the Proof is done and Axioms ≥ a threshold). Each setting is a dropdown.
- **Daily Conjecture (T8)** as above. **T9:** the bot gets a Transcendence plan.

## Going deeper (2026-12-19)

Eric: "I like all those. add them to the plan. then do grandma's recipes and once that's finished, work on
number 2 and get as far as you can. make sure to test balance and time spent (being stuck) with both."
In this order:

1. **Grandma's recipes** (r12.1). Each ending seen gives her recipe for it: a lasting perk in the ending's
   own theme, kept forever like a Theorem's reward. Half of each helps every Era from Age I (you climb
   again after the cookie), half helps the late game the ending is about. All eight: *the whole cookbook*.
   No save change: the recipes are read off the endings seen. Shown in the Transcendence tab in place of
   the endings list (the ones not seen yet say how to reach them), on the kitchen card (which recipe the
   cookie gives) and in the dialog after it.
2. **The laptop inside the cookie** (layer 6). The deeper line promises it: "Inside it, very small, is a
   kitchen; inside the kitchen, a laptop, and on it, a blinking cursor." A smaller universe run inside your
   own, whose laws you give it; what it computes comes back up. Design below, when it's built.
3. **After the heat death.** A short age after Age X, the long dark: compute from rare random flickers,
   slow and mostly idle, a quiet place to stay.
4. **Weekly challenge leagues.** One set challenge code a week, the same for everyone (from the date, like
   the Daily Conjecture), and a record of the weeks you beat. Builds on the challenge codes (r12).

Balance and being stuck, for 1 and 2: the bot and a real late save run the Machine through the new
content, and a run that stops moving for hours (the Last Age auto-distill trap, fixed by `lastStand` in
d8bb3f7) fails the check.

### Layer 6: the laptop inside the cookie (design, r12.2, save v12)

Opens at the first Recursion (depth ≥ 1), as a part of the Transcendence tab: *The laptop inside*. Inside
the cookie is Grandma's kitchen, and on its table a laptop running a small universe of its own. It isn't
played: it's fed and grown, and it runs whether you're in the game or away. Kept through every reset
(it lives in `trans.inner`); it waits while you're in a Conjecture.

- **Feeding it.** A share of your compute (0, 10, 25 or 50%) goes down to the laptop instead of to you:
  your compute ×(1 − share). And Axioms ×(1 − share ÷ 2) while it's fed (see the balance run below). It thinks at log₁₀(1 + your FLOP/s) × share × 4 thoughts a second (so 25%
  gives the plain log), times its speed.
- **Its ages.** It climbs Ages I → X by itself: the next age takes 13,500 × 2^(age − 1) thoughts × 1.6^runs
  (each run deeper is a little longer). At 25% and late-game compute (FLOP/s ~1e80) the first run
  takes about a day.
- **What comes back up.** While it runs, your compute ×1.5^(its age − 1) (×38 at its Age X), more with
  the *echo* nodes. Feeding it costs you now and pays you later; at 50% it pays for itself from its
  Age III.
- **Its cookie.** At its Age X it can take a cookie of its own: it pays **Crumbs** (10 × (1 + its runs)
  × the crumb traits) and starts again at Age I, one run deeper. Taking it is a choice: keep the ×38
  coming back, or start over for Crumbs. A node lets it take the cookie by itself.
- **Its Laws.** Two clauses (more from a node), filled from the Laws you know. A Law's domain is a trait:
  Time and Mind make it think faster (×1.25 each), Light and Chance send more back (+0.1 to the echo's
  base each), Matter and Entropy bake more Crumbs (×1.25 each). Changing them restarts its current age.
- **Crumbs** buy the kitchen tree (kept forever): *a faster laptop* (speed ×2 a level), *a clearer echo*
  (+0.1 to the echo's base a level), *a third clause* and *a fourth*, *the spare key* (it keeps running in
  a Conjecture), *leftovers* (after its cookie it starts at Age III), *it knows the way* (it takes its
  cookie by itself), *warm crumbs* (Axioms ×1.5).
- **Achievements:** *A universe of your own* (it reaches Age X), *Crumbs* (its first cookie), *Turtles
  inside turtles* (it's three runs deep).

Balance checks (test/deeper-worker.js): the real late save after the cookie, with the laptop at 0, 25 and
50%: when it reaches each age, what it costs you on the climb back, Crumbs an hour, and that nothing
stalls (your run, or its, for more than a few hours without moving).

**Balance run (2026-12-19, test/deeper-worker.js, the real Age IX save, 36 sim-hours after the cookie,
taking the cookie at every ending, its Laws Long Days and Fast Light):**

| its share | your cookies | its Age X | its runs (Crumbs) | longest stall |
|---|---|---|---|---|
| 0% | 11 | – | – | 0.8 h |
| 25% | 11 | 25 h | 1 (10) | 0.8 h |
| 50% | 11 | 13 h | 3 (60) | 0.8 h |

Nothing stalls; your own loop (a cookie every ~3 hours, gated by the Last Age's hour) is untouched by its
share, so a price in compute alone made 50% free. Hence the Axiom price: at 50% a quarter of every
Transcendence's Axioms, until *warm crumbs* (×1.5) wins it back.

### After the heat death: the long dark (built 2026-12-19, r13.0, save v13)

- **Into it.** A universe that reaches 100% entropy in the Last Age goes dark instead of folding at once
  (in Age IX, or with the Machine folding, heat death folds straight away as before). After an ending,
  the kitchen card's *Let it run down* walks in on purpose.
- **In it.** Nothing computes (compute ×0) except while a flicker lasts. A flicker comes every 1–3
  minutes (seeded, like sparks) and lasts 15 s: catch it for a **Last Light**; one nobody catches leaves
  ¼. Last Lights are kept for good (`trans.lights`): starlight +1% each, up to ×2 at 100. No distilling,
  Singularity or Migration in the dark.
- **Out of it (nothing waits in the dark for good).** A universe that died folds by itself after an hour
  of dark (the fold heat death always gave), or sooner with *Let it fold*. One that ended stays dark as
  long as you like: the cookie is the way out, as always.
- **Achievements:** *The long dark*, *Night light* (25 Last Lights), *Let there be* (100, hidden).
- Tests: in, flickers, the idle quarter, the cap, saved and checked, folds by itself after the hour, let
  it fold, the Machine skipping it, walking in after an ending (still dark 3 h later, the cookie out),
  the v12 → v13 migration.

**The Machine's Last Ages (r13.0).** Eric: "what if I want a run to fold some universes? that doesn't happen
if it goes for a cookie ... maybe more preset options are needed". With *Fold when ready* or *Every layer*,
a new setting, *At the Last Ages*: **Stop for the cookie** (as before: the Machine stops in Age X, and a
run that gets there goes on to The Last Proof) or **Fold them too** (it folds in Ages IX and X as soon as a
fold pays, without waiting for the galaxies, so no run reaches the ending; one that already has stays yours).

**r13.0, the same day: a checkbox, and swapping Laws in a full Ruleset.** Eric: "I also still don't understand
what setting to use to not get stuck on the cookie. maybe stopping for the cookie should be a checkbox?" It is
now: **Stop for the cookie**, ticked by default (the Machine waits at Age X for you); unticked it keeps folding
(the same `end: 'cookie' | 'fold'` in the save, so no migration). And "still unable to change my ruleset after
getting a cookie": his save came through the cookie with the Ruleset open and full (6 of 6), and a full Ruleset
greyed out every Law not in it, so it looked locked. While it can be written every known Law is now clickable;
picking one when it's full says to take a lit Law out first, and the card says so too.

