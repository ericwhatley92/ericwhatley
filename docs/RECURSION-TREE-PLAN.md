# RECURSION: specialization as real trees (plan)

Eric (2026-12-09): "the specialization stuff should be tree based. with that, I think it can be reworked
(which probably means reconsidering a lot of the game balance) to include a lot more steps with
different effects."

## Where it is now (`content/tree.js`)

- Seven "trees" that are really **chains**: each node needs the one before it (`after`). Five are bought
  with Knowledge (Computational, Intellectual, Industrial, Humanist, Temporal), one with Shards
  (Expansionist), one with Legacy (Fundamental). 33 nodes in all, 7 of them repeatable sinks at the end.
- Almost every effect is a flat multiplier (compute, research, capital, wall, Knowledge), a start kit
  (buildings, tech, capital, generation) or an offline rate. No choices: everyone ends up owning the same
  nodes in nearly the same order, so the trees add numbers, not decisions.
- Saved as `s.prestige.tree` (owned ids, in purchase order, which *Auto-specialize* replays) and
  `levels` (repeatables). Achievements *Specialist* (5 nodes) and *Polymath* (the first 25).
  Prices were smoothed in Dec 2026 with a one-time refund (`treeRefund`).

## What it becomes

**One branching tree per currency**, drawn as a graph you pan around, with far more nodes that do
different things, and real choices.

- **Knowledge tree** (layer 1): about 60 nodes. The five old chains become five regions around a center
  (Computational, Intellectual, Industrial, Humanist, Temporal), each forking into two or three
  branches, with **bridges** between neighboring regions (a node that needs one parent from each side).
- **Shards tree** (layer 2, Singularity): about 25 nodes. **Legacy tree** (layer 3, Migration): about 20.
  **Universal Knowledge** (layer 4) gets a tree when Universal Recursion is built.
- **Prerequisites**: `after: [a]` (all of) or `any: [a, b]` (one of), so paths can converge.
- **Node kinds**: *minor* (small, cheap steps between the others), *notable* (a new effect, below),
  *keystone* (a big change with a cost; at most one per region, in exclusive groups), and *depth*
  (repeatable sinks at the leaves, as now).
- **Respec**: free, at a distill (see Decided below), so keystones are choices you can undo, not traps.

### New kinds of effect (each needs engine support)
- **Per building**: one building kind ×N (`b:<id>`), or its cost/draw only.
- **Synergy**: kind A +x% per kind B owned (racks per data center, labs per theorem engine…).
- **Conditional**: while trust > 80, while under the data wall, while power has 20% headroom, during a
  launch window, for the first 10 minutes of a run.
- **Click**: critical clicks (a chance of ×10), click combos (fast clicks stack), clicks feed research.
- **Thresholds**: the building milestones (25/50/100…) come sooner, or pay ×2.5 instead of ×2.
- **Events**: better odds for good events, an extra choice on some, a cooldown shortened.
- **Automation**: auto-buyers earlier, smarter or for free.
- **Age-specific**: orbit failures, light-lag, swarm cost, probe speed, black hole decay: a branch
  that matters most in the ages where those exist.
- **Conversions and trade-offs** (keystones): research becomes compute; capital ×3 but trust drifts
  down; no clicks at all but compute ×4; offline full speed but online ×0.8.

### Balance
The trees feed nearly every multiplier, so this is a rebalance, not an addition:
- Write an **effect budget**: how much total power the tree should give at each milestone (first
  distill, Age II, first Singularity, Age IV …), roughly matching today's curve for a typical build;
  no single build more than about 25% ahead.
- Give the bot **tree builds** (a greedy value-per-cost buyer and 3–4 fixed builds: clicker,
  industrialist, researcher, idler), run every build through the whole game, and retune until each
  milestone lands within ±15% of today's pacing (the numbers in RECURSION-PLAN.md).
- Check the data wall still forces resets and Shards still can't run away (the old caution in tree.js).

### Saves
Save version 7. The old node ids stay as nodes in the new trees (mostly in the first ring), so old
purchases carry over; anything removed or repriced is refunded once, like `treeRefund`.
*Auto-specialize* keeps working (purchase order is still stored). Fixtures v7 appended; old ones untouched.

## Chunks (each its own commit, tested, asked before push)

- **T1** (done: [RECURSION-TREE-NODES.md](RECURSION-TREE-NODES.md)) the full node list as a table (id, region, kind, cost, effect, needs) for Eric to read before
  anything is built. Nothing in the game changes.
- **T2** (done: content/tree.js documents the fields; engine/sim.js runs them; tested on a made-up tree) the engine: graph prerequisites (`after`/`any`), exclusive groups, respec, and the new effect
  kinds, tested on a small fake tree. Today's content still works unchanged.
- **T3** (done: ui/treeview.js, opened from the Distill tab; laid out from the prerequisites alone) the tree view: a pannable graph with a details panel, keyboard reachable, readable on a phone
  (it can share the map's camera code from the map plan's M1).
  - **Redrawn in lanes (2026-12-10, Eric: “it shouldn't look like a tangled mess… icons and short
    descriptions… not clear which items go to which paths… click and drag and zoom is buggy”).** One
    colored lane per region (Knowledge) or theme (`LANES` in content/tree.js: Shards Momentum / Reach /
    Ignition, Legacy Memory / Stars / Minds), rows by depth, at most three columns a lane; bridges in a
    narrow lane between their two regions; a prerequisite two lanes away is a "+ needs …" note, not a line;
    right-angled lines in the gaps; keystone pairs side by side in a "choose one" frame. Every node has
    `icon` and `short` (the card's one line); the panel has the full text, needs with checkmarks, the other
    keystone and Buy. Chips jump to a lane; Fit; it opens on the first lane at a readable zoom. Input: a
    drag never selects, a click never pans, a mouse wheel zooms 15% a notch (detected by `deltaMode` or
    `wheelDeltaY % 120`, since `deltaY` is fractional under display scaling), trackpads pan and pinch.
- **T4** (done; no save v7 was needed, see RECURSION-TREE-NODES.md) the Knowledge tree content, save v7, migration, refund and fixtures.
- **T5** (done) the Shards and Legacy trees.
- **T6** (done for the first cycle; numbers in RECURSION-PLAN.md, *The trees, measured*) the bot builds and the balance pass across the whole game; achievements updated (*Polymath*
  and new ones for keystones).
- **T7** (done) docs: RECURSION-PLAN.md's balance section rewritten with the new numbers.

## Decided (2026-12-09)
Eric hadn't reached the trees yet and left these to judgment; decided for a player meeting them fresh:
1. **Respec is free, when you distill.** On the Distill screen you can clear and rebuy your trees for
   the next run at no cost. There's no fee to learn or dread, a keystone is never a trap, and the
   choice still holds for a whole run. *Auto-specialize* replays the new order.
2. **Keystones are exclusive in pairs** (one of two per region); every other node can eventually be
   owned. Since respec is free at a distill, picking one is a choice about this run, not forever,
   and builds stay different from each other.
3. **One tree per currency.** Each appears when you reach its reset (Knowledge at the first
   distill, Shards at the first Singularity, Legacy at the first Migration), so a new player only
   ever sees the tree they can use.
