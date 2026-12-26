# RECURSION: the final tree, Grandma's Attic (design, 2026-12-24)

Eric: "I also want a larger final upgrade tree that lasts through months of playing. I played cookie clicker
for at least 1 month and a half consistently just letting it run and had an auto clicker, and there was a
tree that I never got completely upgraded."

Big numbers are in (27d599c, docs/recursion/done/RECURSION-BIG-NUMBERS.md), so the tree can price things past 1e308.

## Built (2026-12-24, save v14, content r14.0)

Eric: "Build it". The open questions below were taken at the recommended answers: the names as written,
3–4 months, opening at the first Transcendence, and away time earning up to the away cap.

- **content/attic.js:** 234 fixed keepsakes, eight deep shelves and twelve far-shelf keepsakes, all named.
- **engine/sim.js:**
  - effects through `transMul`, so `M()`, the Axiom gain and Records' bonus book all see them;
  - Heirlooms earned in `step`, away in `passTime`, and a lump in `transcend`;
  - far shelves checked once a second;
  - `atticBuy`, `atticNeed`, `atticCost`, `atticRate`, `atticAway`;
  - Stew wing nodes in `offlineRule`, Pantry head starts in `resetRun`;
  - the Cake wing in `innerSpeed`/`innerCrumbs`.
- **engine/save.js:** v13 → v14 migration (an empty attic) and validation. The far shelves' `best` is a Big
  past 1e300.
- **The page:** an *Attic* tab (Heirlooms, rate, within reach with Keep it buttons, wings, far shelves, deep
  shelf) and the round map (ui/attic.js: drag, zoom, wing chips, side panel).
- **Tests:**
  - 23 v14 fixtures, including `attic`, which stores a Big in a fixture;
  - shape, opening, earning, the away cap, gating, the heart, the deep shelf past 1e300, effects, offline,
    head starts, the laptop inside, the far shelves, the Transcendence lump;
  - the 120-day pacing model.

**Changes from the design:**
- *Offline.* Simulated offline time costs about 3 ms per game-second, so 30 days of it would mean hours of
  catching up. The Stew wing therefore gives the game's offline progress at most 100% for 48 hours (72 with
  its capstone). Its 7 → 30-day reach (60 with the deep shelf) is the attic's own *away cap*: how long the
  attic keeps earning Heirlooms while the page is closed. That part costs nothing to compute.
- *Heirloom gains halved* (+5% a node in the Fortunes wing, +2.5% in the Pie wing). The first pacing run
  finished the heart on day 83, with 78% of the keepsakes at six weeks. Halved, the model (Eric's cadence,
  8 Eras a day, all endings) gives:
  - ring 1 done on day 1;
  - ring 2 by day 10;
  - about 70% of the keepsakes at week 6;
  - ring 5 done around day 68;
  - the heart around day 100.

  The test holds these within a factor of about 2.
- *The heart* sits just below the shoebox in the middle of the map, not at the outer edge.

**Not done yet:**
- the far shelves' new looks and news lines;
- art: node icons are emoji for now, and pack 27 (the attic scene and its keepsakes) is still to write;
- a bot run of the attic inside the real game loop. The pacing model uses the game's own income and buying
  but a modelled Era cadence.

## What it has to do

- **Last for months of idle play.** Someone who leaves the game running (or closed, within the offline cap)
  should still be buying nodes after six weeks, finish the fixed tree after about three months, and never
  run out of repeatable levels.
- **Always be buying something.** In the first hour there's a node, and every day after that. Later the gaps
  grow, but on any day you open the game there's something near enough to look forward to.
- **Help every layer, not just one.** The trees today each belong to one layer. This one sits over all of
  them, like Cookie Clicker's heavenly upgrades, so it never resets.
- **Stay balanced.** Nothing compounds on itself (tree.js already warns that Knowledge feeding Knowledge runs
  away). Gains to the tree's own currency add up; they don't multiply.

## The theme

Above the kitchen is Grandma's attic: everything she ever kept, in boxes, from every universe you've run.
You don't build it, you sort through it. Each node is something you find up there (a photo, a letter, an old
cookie tin, a box of floppy disks), and it helps from then on, forever.

- **Currency: Heirlooms.** Never reset, never spent by anything else.
- **Opens:** at the first Transcendence (layer 5). It gets its own tab, *Attic*, next to Transcendence.
- **Kept:** through everything, cookies and folds included.

## Earning Heirlooms

Three sources. The steady one is time, so idle play earns at a rate you can plan around:

1. **Time.** While the game runs, online or offline within the offline cap, it pays
   **1 + 0.5 × endings seen + 0.02 × Eras ended** Heirlooms an hour, × the tree's own gain nodes (those add:
   +25% each, so they can't run away).
   - Eric's cadence today is a cookie every ~3 hours, about 8 Eras a day. With all 8 endings seen that's
     about 5/h on day one and 10/h after a month, before gain nodes.
2. **Each Transcendence:** log₁₀(1 + Universal Knowledge earned that Era), rounded down. That's 3 to 5 each,
   roughly another 1/h at Eric's cadence.
3. **Far shelves** (see below): one-off finds, gated on how far a single run gets in FLOP: 1e500, 1e1000,
   1e2000, 1e5000. They pay a lump and open a part of the tree. These are the goals that need Big.

## The tree's shape

A big round map, zoomable, reusing the tree view (ui/treeview.js: camera, pan and zoom, lanes become wings).
At the center is **the shoebox**, the first node (cost 1). Around it are **eight wings**, one for each
ending and named for Grandma's recipes, so each points at a part of the game:

| Wing | Ending | What its nodes help |
|---|---|---|
| Sun Tea | The Long Afternoon | starlight, the star ceiling, fading; Last Lights' cap raised past ×2 |
| Pantry Bread | The Full Pantry | materials, building costs; start every run with some of each building |
| Slow-Cooked Stew | The Slow Kettle | offline: rate up to 100%, cap to 7 days then 30; the data wall; catch-up speed |
| Crossword Biscuits | The Crossword | research, Knowledge (a fixed ×, not compounding); Theorems a tier easier |
| Ember Cake | The Warm Oven | entropy, the long dark, the laptop inside (its speed, Crumbs) |
| Lucky Fortune Cookies | The Lucky Batch | sparks, events, Daily Conjectures; small lucky Heirloom finds |
| Plain Butter Cookies | The Plain Recipe | raw compute and Axioms: the power wing |
| Harmony Pie | The Whole Song | Universal Knowledge, folded universes, Harmonies; nodes that grow with wings owned |

Each wing has five **rings**, outward from the center; a node needs the one inside it. **Bridges** join
neighbouring wings at rings 3 and 5 and need both sides. Each wing ends in a **capstone**, its
recipe's big version. In the middle of all eight capstones is **the heart**: the last fixed node.

- Rings 1–2 of any wing are open from the start.
- Ring 3 and out need that ending seen. Endings you haven't reached show as boxes still taped shut.

### How many nodes, and what they cost

| Part | Nodes | Cost each | Total |
|---|---|---|---|
| the shoebox | 1 | 1 | 1 |
| ring 1 | 8 × 3 | 2–8 | ~120 |
| ring 2 | 8 × 4 | 15–60 | ~1,000 |
| ring 3 | 8 × 6 | 40–120 | ~3,500 |
| ring 4 | 8 × 7 | 80–220 | ~8,000 |
| ring 5 | 8 × 6 | 150–400 | ~12,000 |
| bridges | 16 | 100–600 | ~4,000 |
| capstones | 8 | 1,000 | 8,000 |
| the heart | 1 | 5,000 | 5,000 |
| **fixed tree** | **~234** | | **~41,600** |

### Pacing (the target the bot checks)

| When | Heirlooms/h | Where you are |
|---|---|---|
| hour 1 | ~5 | the shoebox and the first ring-1 nodes |
| day 1 | ~5 | ring 1 done (~120) |
| day 10 | ~8 | ring 2 done |
| week 4 | ~12 | ring 3 done |
| week 6 (Cookie Clicker Eric) | ~15 | most of ring 4: about 60% of the nodes, a quarter of the Heirlooms |
| week 10 | ~20 | ring 5 under way, first capstones |
| month 3–4 | ~25 | the heart |

Most of the node *count* comes early and most of the *cost* comes late, as in Cookie Clicker: the map fills
fast at first, then the outer rings take weeks each.

### The deep shelf: endless

Past ring 5, each wing has one **repeatable** (eight in all), such as *more of Grandma's photos*: compute ×2 a
level, Axioms ×1.25 a level, offline +1 day a level up to 60 days, and so on. A level costs
**1,000 × 10^level**. Income grows about linearly with time, so each level takes about ten times longer than
the one before, and nobody finishes them. Their effects stack without limit, which is what Big is for.

### Far shelves: goals in FLOP

Four boxes at the map's edge, each opened by a single run reaching **1e500, 1e1000, 1e2000 or 1e5000 FLOP**.
Each one pays 500 / 2,000 / 8,000 / 30,000 Heirlooms and opens a small extra branch (3–4 nodes): new looks
for the world backdrop, news lines, and one strong effect each. Before big numbers these were impossible;
now they're the long-range goals.

## Rules that keep it from breaking the game

- Its Knowledge and Shards effects are fixed multipliers, never "per Knowledge" or "per Shard".
- Its gains to Heirloom income add (+25% each), so income stays roughly linear in time.
- Offline tops out at 30 days, or 60 with the deep shelf. Past that, closing the game earns nothing.
- Every node is checked by the existing balance tests: the golden run, the bot's pacing bands, and the "no
  stall over a few hours" check from Going deeper.

## Engine, save and tests

- **Save v14:** `attic: { h, hAll, own: [], lv: {}, shelves: [] }`, plus `stats.bestRunFlop` (a Big) for the
  far shelves. A migration adds it empty. The validator checks it (Heirlooms are numbers; tolerated as Big).
- **content/attic.js:** wings, rings, nodes (`fx.mul` / `fx.add` like every tree), bridges, capstones, the
  heart, the deep shelf, the far shelves. Effects feed `M()` through `mulStatic` like the other trees.
- **Earning:** a per-second trickle in `step`, the per-Transcendence lump in `transcend`, shelf checks once
  a second.
- **View:** the tree view with an `heirlooms` currency and a radial layout (wings as spokes, rings as
  circles).
- **Art:** an icon per node from game-icons.net (already approved), and a pack for the attic scene and the
  far shelves' looks (a self-contained prompt pack like the others).
- **Tests:**
  - migration and validation;
  - the trickle and the lump;
  - wings gated by endings;
  - the deep shelf's costs past 1e300;
  - an hourly pacing model run over 120 days at Eric's cadence, which must match the table above within a
    factor of 2. Simulating 120 days tick by tick would take hours, so the model uses the measured Eras per
    day.

## Build order

1. Content, save v14, earning, buying, effects in `M()`, tests. The tab can be a plain list at first.
2. The radial map view.
3. The far shelves and the deep shelf.
4. Node icons and the art pack.
5. The pacing model, then tuning against the table.

## Open questions for Eric

1. **Name and theme:** *Grandma's Attic* and *Heirlooms*, with wings named for her recipes. Keep, or
   something else?
2. **Length:** about 3–4 months for the fixed tree, with an endless deep shelf after. Longer, shorter?
3. **When it opens:** at the first Transcendence. Earlier, at the first Singularity, would make it felt
   sooner, but its nodes would then need to be tuned for the middle game too.
4. **Time away:** offline time earns Heirlooms up to the offline cap (7 days at first, 30 with the Stew
   wing). Or should the attic need the game open?
