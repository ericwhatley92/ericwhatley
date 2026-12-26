# RECURSION trees: the node list (T1, for review)

This is the draft of every node in the three new trees, for Eric to read before anything is built
(chunk T1 of [RECURSION-TREE-PLAN.md](RECURSION-TREE-PLAN.md)). Nothing in the game has changed yet.
Prices and sizes are first guesses: T6 retunes them with the bot. Names, effects and the tree's shape
are what to react to.

**How to read the tables**
- **Kind**: *minor* (a small, cheap step), *notable* (a new kind of effect), *keystone* (a big change
  with a cost; exclusive with its pair, one per region), *depth* (repeatable forever; the price
  grows by the factor shown).
- **Needs**: `a + b` means both; `a / b` means either one. A dash means it's in the first ring
  (buyable from the start).
- **Engine**: *now* means today's engine already supports the effect. Anything else names the kind of
  new support T2 has to add: *click*, *milestones*, *synergy*, *conditional*, *per building*,
  *events*, *automation*, *start*, *carry*, *new key*.
- Old node ids (c1…f5) keep their ids, names and effects, so old saves keep what they bought.
  Prices of old nodes don't change.

## Built (T4, Knowledge tree)
The Knowledge tree is in the game as below, with these changes from the draft, each because the game
doesn't track what the draft needed:
- **h_press Good press**: events come 20% more often (events aren't marked good or bad).
- **h_busy Standing orders** (was Busy calendar): auto-decide unlocks at 25 Knowledge instead of 50.
- **h_third Calm hands** (was Third way, which needed new event writing): trust lost to an event's
  answer is halved.
- **n_grid Grid operator**: only the earlier unlock; the spare capacity is now your own auto-power setting.
- **b_nh Fair automation**: Robotic Factories ×1.5 and displacement ×0.85 (displacement isn't tracked per building).
- **b_ht Local news** (was Slow news): events 15% more often and +5 trust.
- **b_ti Morning reading** (was Overnight reading): research ×1.5 for the first 20 minutes of a run.
- **t_k1 Dreamer**: offline at full speed for up to a year (not unlimited); compute ×0.8.
- **t_sprint2 Long sprint** extends every first-minutes bonus, Morning reading included.
- No save version 7: every old node kept its id and price, and new nodes only add, so old saves load
  as they are and nothing needs a refund. *Polymath* now means the 25 nodes of the old five chains.

## Built (T5, Shards and Legacy trees)
As drafted, except:
- **x_age Running start** is left out (it skipped Age I for later runs); **x_gen5 Born wiser** (every
  run starts at model generation 5) takes its place.
- **x_comp Compound interest**: Knowledge gain +0.5% per breakthrough in the run you distill (distills
  per cycle aren't counted).
- **f_ring Old ring** and **f_layer Heirloom shell** keep their segments and shell through a
  Singularity too, not only a Migration.
- Grants now chain: Instinct of ages grants Second nature, which grants Warm start and the rest.

## 1. Knowledge tree (66 nodes)

Five regions around the center, in a ring: Computational, Industrial, Humanist, Temporal,
Intellectual, and back to Computational. Neighbors are joined by a bridge that needs a node from each.

### ⚡ Computational: raw output and clicks (13)
Two branches: **hands** (clicks) and **scale** (buildings and milestones).

| id | name | kind | cost | effect | needs | engine |
|---|---|---|---|---|---|---|
| c1 | Muscle memory | minor | 1 | Clicks ×3. | – | now |
| c2 | Warm start | notable | 4 | Every run starts with 10 GPU Workstations. | c1 | now |
| c3 | Efficient kernels | minor | 12 | All compute ×1.5. | c2 | now |
| c4 | Dense compute | minor | 45 | All compute ×2. | c3 | now |
| c5 | Deeper networks | depth ×1.5 | 100 | Compute ×1.25 per level. | c4 | now |
| c_crit | Lucky strike | notable | 3 | Each click has a 5% chance to count ×10. | c1 | click |
| c_combo | Flow state | notable | 10 | Clicks less than half a second apart stack: +10% each, up to +200%, gone after a pause. | c_crit | click |
| c_feed | Hands-on research | notable | 25 | Each click also gives one second's worth of research. | c_combo | click |
| c_rack | Rack density | minor | 20 | Server Racks +2% for every Data Center you own. | c3 | synergy |
| c_tier | Economies of scale | notable | 35 | Building milestones (25, 50, 100…) multiply output ×2.5 instead of ×2. | c3 | milestones |
| c_tier2 | Bulk discount | minor | 80 | Milestones come 20% sooner (20, 40, 80…). | c_tier | milestones |
| c_k1 | **Hand-tuned** | keystone (A) | 150 | Clicks ×25 and critical clicks twice as likely; all buildings ×0.7. | c_combo | click |
| c_k2 | **Hands off** | keystone (A) | 150 | No clicking at all; compute ×4. | c4 | click |

### 🏭 Industrial: cheaper hardware and power (12)
Two branches: **supply** (prices) and **power**.

| id | name | kind | cost | effect | needs | engine |
|---|---|---|---|---|---|---|
| n1 | Supply contracts | minor | 2 | Infrastructure 10% cheaper. | – | now |
| n2 | Efficient silicon | minor | 6 | Power draw −20%. | n1 | now |
| n3 | Utility partner | minor | 15 | Power 40% cheaper. | n2 | now |
| n4 | Seed funding | notable | 40 | Every run starts with $25K. | n3 | now |
| n5 | Fresh data | depth ×1.6 | 80 | Data wall ×1.4 per level. | n4 | now |
| n_bulk | Bulk orders | notable | 5 | Buying 10 or more at once is 15% cheaper. | n1 | new key |
| n_fab | Vertical integration | minor | 30 | AI-designed Fabs and Self-designing Foundries ×2. | n1 | per building |
| n_solar | Panel subsidies | minor | 8 | Solar farms and Robot-built solar cost half. | n2 | per building |
| n_spare | Spare capacity | notable | 25 | Compute ×1.25 while power has 20% headroom. | n3 | conditional |
| n_grid | Grid operator | notable | 20 | Auto-power unlocks at 10 Knowledge (not 25) and keeps 30% spare. | n2 | automation |
| n_k1 | **Brute force** | keystone (B) | 120 | Infrastructure 40% cheaper; power draw ×1.5. | n4 | now |
| n_k2 | **Lean build** | keystone (B) | 120 | Power draw ×0.4; infrastructure 20% dearer. | n_spare | now |

### 🤝 Humanist: trust, people and events (12)
Two branches: **goodwill** (trust and capital) and **the news** (events).

| id | name | kind | cost | effect | needs | engine |
|---|---|---|---|---|---|---|
| h1 | Good reputation | minor | 2 | +5 trust. | – | now |
| h2 | Community ties | notable | 6 | Trust never falls below 25. | h1 | now |
| h3 | Retraining programs | minor | 18 | Displacement ×0.75. | h2 | now |
| h4 | Shared prosperity | minor | 60 | Capital ×2. | h3 | now |
| h5 | Public mandate | depth ×1.5 | 100 | Capital ×1.3 and +1 trust per level. | h4 | now |
| h_ubi | Basic income | notable | 30 | Displacement costs half as much trust. | h3 | now |
| h_good | Public goodwill | notable | 40 | Capital ×1.5 while trust is above 80. | h2 | conditional |
| h_press | Good press | notable | 4 | Events come 20% more often (events aren't marked good or bad, so "better odds" isn't possible; T4 may rework this). | h1 | events |
| h_busy | Busy calendar | minor | 12 | Events come 25% more often. | h_press | events |
| h_third | Third way | notable | 50 | Eight of the hard events get a third, gentler answer. | h_busy | events (+ content) |
| h_k1 | **Popular mandate** | keystone (C) | 150 | Trust can't fall below 60; capital ×0.7. | h_good | now |
| h_k2 | **Move fast** | keystone (C) | 150 | Capital ×3; trust drifts down 1 a minute. | h4 | conditional |

### ⏳ Temporal: time, away and back (12)
Two branches: **away** (offline) and **tempo** (the shape of a run).

| id | name | kind | cost | effect | needs | engine |
|---|---|---|---|---|---|---|
| t1 | Background jobs | notable | 3 | While the page is closed: 10% speed, up to 2 hours. | – | now |
| t2 | Night shift | minor | 9 | Offline: 25% speed, up to 6 hours. | t1 | now |
| t3 | Persistent agents | minor | 35 | Offline: 50% speed, up to 12 hours. | t2 | now |
| t4 | Never sleeps | minor | 120 | Offline: full speed, up to 24 hours. | t3 | now |
| t5 | Longer memory | depth ×1.7 | 150 | +6 hours of offline progress per level. | t4 | now |
| t_sprint | Fresh start | notable | 5 | Compute ×3 for the first 10 minutes of a run. | t1 | conditional |
| t_sprint2 | Long sprint | minor | 20 | Fresh start lasts 20 minutes. | t_sprint | conditional |
| t_back | Welcome back | notable | 15 | After time away, compute ×2 for as long as you were gone, up to 30 minutes. | t2 | conditional |
| t_bloom | Late bloomer | notable | 45 | Compute +1% for every minute of this run, up to +100%. | t_sprint2 | conditional |
| t_patient | Patience | notable | 30 | Auto-distill unlocks at 40 Knowledge (not 80). | t2 | automation |
| t_k1 | **Dreamer** | keystone (D) | 150 | Offline at full speed with no time limit; online compute ×0.8. | t4 | conditional |
| t_k2 | **Present tense** | keystone (D) | 150 | Online compute ×1.5; nothing happens while the page is closed. | t_bloom | conditional |

### 🧠 Intellectual: research and training (12)
Two branches: **study** (research) and **models** (training and generations).

| id | name | kind | cost | effect | needs | engine |
|---|---|---|---|---|---|---|
| i1 | Remembered papers | minor | 1 | Research ×1.5. | – | now |
| i2 | Distilled weights | minor | 5 | Training runs cost 40% less. | i1 | now |
| i3 | Head start | notable | 15 | Every run starts with the first three breakthroughs. | i2 | now |
| i4 | Research taste | minor | 60 | Research ×2. | i3 | now |
| i5 | Better curricula | depth ×1.5 | 100 | Research ×1.3 per level. | i4 | now |
| i_lit | Literature review | minor | 3 | Breakthroughs 10% cheaper. | i1 | new key |
| i_eureka | Eureka | notable | 25 | Each breakthrough bought has a 10% chance to make the next one free. | i_lit | new key |
| i_assist | Research assistant | notable | 12 | Auto-research unlocks at 5 Knowledge (not 10) and picks the best value, not the cheapest. | i_lit | automation |
| i_scale | Scaling laws | notable | 30 | Compute +5% for each model generation trained this run. | i2 | conditional |
| i_lab | Lab partnerships | minor | 40 | Autonomous Labs +5% for every Theorem Engine you own. | i3 | synergy |
| i_k1 | **Theory first** | keystone (E) | 150 | Research ×4; compute ×0.75. | i4 | now |
| i_k2 | **Applied research** | keystone (E) | 150 | Research ×0.5; compute ×2.5. | i_scale | now |

### Bridges (5)
Each needs one node from each neighbor (both, not either).

| id | name | kind | cost | effect | needs | engine |
|---|---|---|---|---|---|---|
| b_cn | Overclocked racks | notable | 25 | Data Centers and Hyperscale Campuses ×1.5. | c3 + n2 | per building |
| b_nh | Fair automation | notable | 30 | Robotic Factories ×1.5 and the displacement they cause ×0.7. | n3 + h2 | per building |
| b_ht | Slow news | notable | 20 | Trust doesn't drift while the page is closed. | h2 + t2 | conditional |
| b_ti | Overnight reading | notable | 25 | Offline progress earns research at full rate. | t2 + i2 | conditional |
| b_ic | Compiler research | notable | 30 | Compute +2% for every breakthrough researched this run. | i2 + c3 | synergy |

## 2. Shards tree (24 nodes)
Bought with Intelligence Shards, appears at the first Singularity, kept through Singularities.
Three branches from the old chain: **momentum** (carrying runs forward), **reach** (Ages IV–V:
orbit and settling) and **ignition** (Ages VI–VII: the swarm, the star, the galaxy).

| id | name | kind | cost | effect | needs | engine |
|---|---|---|---|---|---|---|
| x1 | Echoes | minor | 1 | Knowledge gain ×1.5. | – | now |
| x2 | Instinct | notable | 2 | Owns Muscle memory, Remembered papers, Supply contracts and Good reputation, through every Singularity. | x1 | now |
| x3 | Far horizon | minor | 3 | Data wall ×3. | x2 | now |
| x4 | Born smart | notable | 5 | Every run starts with model generation 3. | x3 | now |
| x5 | Dyson dreams | depth ×1.6 | 8 | Compute ×1.5 per level. | x4 | now |
| x_inst2 | Second nature | minor | 4 | Also owns Warm start, Distilled weights, Efficient silicon and Community ties. | x2 | now |
| x_kit | Founding kit | notable | 6 | Every run starts with 25 Server Racks and 5 Grid contracts. | x2 | start |
| x_comp | Compound interest | notable | 8 | Knowledge gain +2% for each distill this cycle, up to +60%. | x3 | conditional |
| x_age | Running start | notable | 15 | Once this cycle has reached Age III, later runs in it start in Age II. | x4 | start |
| x_mat | Asteroid surveys | minor | 4 | Materials ×1.5. | x3 | now |
| x_fail | Hardened orbit | minor | 5 | Orbital failures halved. | x_mat | now |
| x_drone | Drone swarms | minor | 6 | Repair Drones ×2. | x_fail | per building |
| x_settle | Cheap land | minor | 6 | Settling a world costs 40% less. | x_mat | now |
| x_lag | Fast relays | minor | 8 | Light-lag effects ×0.6. | x_settle | now |
| x_ring | Ring engineers | notable | 10 | Orbital Ring segments cost half. | x_fail + x_settle | now |
| x_swarm | Collector printing | minor | 10 | Swarm collectors cost half. | x5 / x_ring | now |
| x_star | Brighter star | notable | 14 | Star ceiling ×2. | x_swarm | now |
| x_probe | Fast probes | minor | 12 | Probes travel twice as fast. | x_star | now |
| x_bh | Hawking accounts | minor | 14 | Black holes decay half as fast. | x_star | new key |
| x_gal | Galactic charts | notable | 20 | Galactic spread ×2. | x_probe | now |
| x_hive | Hive minds | minor | 16 | Stellar Hives ×2. | x_gal | per building |
| x_sim | Sandbox | minor | 18 | Simulated Civilizations cost 30% less. | x_gal | per building |
| x_k1 | **Deep roots** | keystone (F) | 25 | Knowledge gain ×3; Shards from the next Singularity ×0.5. | x_comp | new key |
| x_k2 | **Wide reach** | keystone (F) | 25 | From Age IV on, everything bought with materials costs half; Knowledge gain ×0.7. | x_ring | new key |

## 3. Legacy tree (20 nodes)
Bought with Legacy, appears at the first Great Migration, kept through Migrations. Three branches:
**memory** (what a Migration keeps), **stars** (Age VI) and **minds** (Age VII).

| id | name | kind | cost | effect | needs | engine |
|---|---|---|---|---|---|---|
| f1 | Old roads | notable | 1 | Owns Echoes, Instinct, Far horizon and Born smart, through every Great Migration. | – | now |
| f2 | Deep time | minor | 2 | Knowledge gain ×2. | f1 | now |
| f3 | Settled sky | notable | 3 | Orbital buildings and settling cost half; orbital failures halved. | f2 | now |
| f4 | Old light | minor | 5 | Light-lag effects ×0.25. | f3 | now |
| f5 | Recursion | depth ×2 | 8 | Compute ×3 per level. | f4 | now |
| f_grant | Instinct of ages | notable | 3 | Also owns Second nature, Founding kit and Compound interest, through every Migration. | f1 | now |
| f_shard | Shard memory | minor | 3 | Shards gain ×1.5. | f2 | new key |
| f_ring | Old ring | notable | 5 | Two Orbital Ring segments survive each Migration. | f3 | carry |
| f_layer | Heirloom shell | notable | 8 | The inner Matrioshka shell survives each Migration. | f_ring | carry |
| f_wall | Endless data | minor | 6 | Data wall ×10. | f2 | now |
| f_swarm | Inherited swarm | notable | 5 | Every cycle starts with 10 swarm collectors. | f3 | start |
| f_star | Second sun | minor | 8 | Star ceiling ×3. | f_swarm | now |
| f_yards | Shell yards | minor | 10 | Matrioshka shells cost half. | f_star | new key |
| f_hive | Hive song | minor | 8 | Stellar Hives ×3. | f4 | per building |
| f_bh | Event horizon | minor | 10 | Black-hole Computers ×2 and decay half as fast. | f_hive | per building |
| f_sim | Nested worlds | notable | 12 | Simulated Civilizations ×2. | f_bh | per building |
| f_gal | Long charts | minor | 12 | Galactic spread ×2. | f_sim | now |
| f_depth | Remembered universes | depth ×2.2 | 15 | Knowledge gain ×2 per level. | f_gal / f_yards | now |
| f_k1 | **Long memory** | keystone (G) | 20 | Legacy gain ×2; Shards gain ×0.5. | f_shard | new key |
| f_k2 | **Short memory** | keystone (G) | 20 | Shards gain ×2; Legacy gain ×0.6. | f_shard | new key |

## 4. Totals and the effect budget

| tree | nodes | old | new | keystones (pairs) | depth | cost to own every non-depth node (one keystone per pair) |
|---|---|---|---|---|---|---|
| Knowledge | 66 | 20 | 46 | 10 (5) | 5 | about 1,930 Knowledge (today: 459) |
| Shards | 24 | 5 | 19 | 2 (1) | 1 | about 210 Shards (today: 11) |
| Legacy | 20 | 5 | 15 | 2 (1) | 2 | about 120 Legacy (today: 11) |

**Budget.** The aim (to be checked by the bot in T6) is to land each milestone within ±15% of
today's pacing for a typical build, with no build more than 25% ahead:
- **First distill → Age II:** the first ring only (c1, i1, n1, h1, t1, plus the cheap notables:
  c_crit, n_bulk, h_press, t_sprint, i_lit). Roughly what c1–c2 and i1–i2 give today.
- **Age II → first Singularity:** the first two rings of every region and the bridges. Today's
  compute nodes give ×3 compute here; the new ones add situational power (sprints, synergies,
  conditionals) worth very roughly another ×1.5 to ×2 for a build that leans on them. T6 cuts
  prices or sizes until the totals match today's curve.
- **After the first Singularity:** keystones and depth. A keystone is about a ×2–3 swing paid for
  with a real cost, so it changes the build, not the total.
- The data wall still has to force resets: no node moves the wall except n5, x3, f_wall and the
  ones that already do. Shards still never multiply Knowledge gain directly, except x_k1 (Deep
  roots), which pays for it with half the Shards. That one needs a careful look in T6.

## 5. Questions for Eric
1. **Clicks**: is a whole clicking branch (crits, combos, *Hand-tuned*) welcome, or should clicks
   stay a small early-game thing? *Hands off* removes clicking for a run.
2. **Running start (x_age)** skips Age I for later runs in a cycle. Fun, or does it lose the
   start of the game you like?
3. **Third way (h_third)** needs new writing: a third answer for eight events. Worth it?
4. **Region names and the ring order** (Computational, Industrial, Humanist, Temporal, Intellectual):
   keep, or rename?
5. Anything you'd cut or add before T2 starts on the engine.

## Changed after the long runs (2026-12-10)
- **Deep roots** (x_k1): Knowledge ×3 / Shards ×0.5 → Knowledge ×1.5 / Shards ×0.6. Knowledge compounds through the wall; ×3 gave 100× the Shards.
- **Fresh start, Long sprint, Welcome back, Late bloomer, Present tense** now reset with a Singularity (`resets: true`). Kept, they boosted every short run after one.
- **Hands off** (c_k2) compute ×4 → ×3; **Applied research** (i_k2) compute ×2.5 → ×2.
