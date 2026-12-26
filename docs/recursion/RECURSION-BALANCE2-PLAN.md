# RECURSION: late-game balance and what comes after Age VII (plan, 2026-12-10)

Eric reached the end: "the last bit has spiraled quite hard where I'm creating a ton of Knowledge",
"after just 2 singularities I bought all of the stuff with shards", and the Knowledge tree read
61/66 owned with 80,982 Knowledge to spend, +183,035 Knowledge for the next distill.

Nothing here is built yet. Chunks B1–B4 are balance and come first; N1–N4 are the next layer.
Five questions for Eric are at the end.

## What's wrong, in numbers

**Every tree is priced for the first cycle.** All 66 Knowledge nodes cost 3,186 together; the 24
Shard nodes, 245; the 20 Legacy nodes, 164. One of Eric's late distills pays about 57 times the
whole Knowledge tree. The repeatable nodes (5 Knowledge, 1 Shard, 2 Legacy) grow 1.5–2.2× a level, so
a pile of 80,000 Knowledge buys about 15 levels of each at once and then sits unspent.

**Payouts grow without limit, and they feed themselves.**
- A distill pays ∛(compute this cycle ÷ 5×10⁶) × the Knowledge multipliers. Compute grows
  exponentially through the late ages, so even a cube root grows exponentially.
- The multipliers stack: Echoes ×1.5, Deep time ×2, Deep roots ×1.5, and *Remembered universes*,
  ×2 per level at a Legacy price of 15 × 2.2ⁿ. That last one is exponential at a cost that Legacy
  keeps up with.
- Every Knowledge point ever earned gives +2% compute (linear: a million Knowledge is compute
  ×20,000) and pushes the data wall out by (1 + Knowledge)^k. More compute means more Knowledge.
- A Singularity pays √(Knowledge ever ÷ 10) Shards. At a million Knowledge that's about 300 Shards,
  more than the whole Shard tree, which is what Eric saw: two Singularities bought it all.

**Ages VI–VII were never balanced with the new trees.** The bot's runs (RECURSION-PLAN.md, "Later
cycles") stopped at 40–72 hours, and no build reached Age VI. Everything past the first Migration
is unmeasured.

## Balance: the fix, in four chunks

The goal: each currency always has something worth buying, and no pile grows faster than its
uses. The pacing targets stay (resets every 30–60 minutes early, days to months overall).

### B1. Measure first (no gameplay change)
Extend the bot to play past the first Migration into Ages VI–VII: 150-hour runs, seeds 1–2, the
greedy and baseline builds. Record, per cycle: Knowledge, Shards and Legacy earned; what's unspent
when each reset comes; hours to each age. Save a late fixture near Eric's state (Age VII, tens of
thousands of Knowledge) so every fix below can be replayed from it. This gives the before numbers
and turns "spiraled" into a test that fails.

### B2. Make the self-feeding loops sublinear
- **Knowledge's compute bonus** goes from +2% per point (linear) to a curve that bends after a
  few thousand points, for example 1 + 0.02·K up to 1,000, then growing as K^0.5. Early play is
  unchanged.
- **Remembered universes** (f_depth) stops multiplying: +50% Knowledge a level, added, not ×2.
- **Shards per Singularity** read this cycle's Knowledge, not all-time Knowledge, so the payout
  follows how well this cycle went instead of growing every time.
Each of these is one line in sim.js or tree.js, measured with B1 before and after.

**Done (r7.0):** the bonus is 1 + 0.02·K to 1,000 points, then 1 + 20·√(K/1000) (4,000 → ×41 instead
of ×81; 100,000 → ×201 instead of ×2,001). Remembered universes adds +50% a level. Shards already read
only this cycle's Knowledge (knowledgeAll resets at each Singularity), so that item needed nothing.
The order changed: B1's 150-hour bot runs take hours of wall time, so Age VIII was built while they
ran, and B2 went in with it; B3–B4 follow the measurements.

### B3. Give every currency a sink that grows with it
- **Prices that grow with the cycle.** The repeatable nodes' base price rises with the count of the
  layer's resets (for Knowledge, distillations; for Shards, Singularities). A level bought in the
  tenth cycle costs more than in the first, so late piles still buy a few levels, not fifteen.
- **One open-ended node per region** (about 9 in all) where today there are 5: each a small,
  always-useful bonus with a steep curve (3× a level). Then there's always something to buy, but
  never a whole tree.
- **Overflow:** Knowledge left unspent at a Singularity becomes a sliver of Shards (√ of it), so a
  big pile isn't wasted. That's a reason not to hoard.

**Done (r7.0):** repeatables cost +10% per Singularity (Knowledge) and +25% per Migration (Shards);
Legacy prices wait for Universal Recursion. Four new open-ended nodes, ×3 a level, so every Shard and
Legacy lane has one: Deep mining (materials ×1.5), Star charts (star ceiling ×1.3), Echoes (Shards
×1.25), Brighter skies (star ceiling ×1.5). The Knowledge lanes already had one each (c5, i5, n5, h5,
t5). Overflow: a Singularity adds √(unspent Knowledge ÷ 100) Shards, at most about a third of a full
payout, so hoarding never beats spending.

### B1 results (2026-12-10, seed 1, test/balance-worker.js)

Before any change (r6.0), Knowledge earned this cycle / Shards earned / resets:

| hour | greedy | baseline |
|---|---|---|
| 10 | 550 K, Age III | 370 K, Age III |
| 20 | 2.5e4 K, 91 Shards, 4 Singularities, Age IV | 21 K, 24 Shards, 2 Singularities |
| 40 | 3.2e12 K, 8.6e5 Shards, 20 Singularities | 72 K, 3 Singularities, 1 Migration |
| 60 / 80 | 4.6e8 Shards, 58 Singularities, 3 Migrations | 2.5e11 K, 10 Singularities, Age V |
| 150 | | 6.3e12 K, 5.4e6 Shards, 45 Singularities, 7 Migrations, still Age IV |

The runaway is real and fast: once the specialization trees fill, Knowledge grows by ten or more
orders of magnitude inside one cycle (hour 20 → 40). The bots also keep resetting instead of pushing
on through the ages, so they spend 150 hours in Ages II–V; Eric pushed on and reached Age VII.

After B2–B3 (r8.0), greedy: hour 20, 2.2e4 K, Age IV; hour 25, 2.1e8 K, Age V; **hour 30, 1.5e13 K
with 1.2e11 unspent, Age VI**. The bend didn't stop it.

Tried and reverted: every Knowledge repeatable at ×2 the price a level (Fresh data ×1.3). Greedy still
went from 1.5e3 Knowledge at hour 20 to 3.3e6 at hour 23 and 7.5e6 at hour 24 (Age IV). So the
repeatables aren't the main driver either.

**The real cause is structural.** Knowledge = ∛(compute this cycle ÷ 5e6), and each age multiplies
compute by many orders of magnitude (that's the point of the later ages). Age V compute of ~1e30/s
for an hour is ∛(7e26) ≈ 1e9 Knowledge; Age VII's ~1e55 is about 1e18. A cube root can't hold that
down. What B2–B3 fixed is the *feel* (Shards and Legacy trees never run out, unspent Knowledge
isn't wasted, the compute bonus no longer multiplies by billions), not the size of the numbers.

**Decision for Eric** (not made unattended; it changes ages already played):
1. **Leave the size alone.** Big numbers are normal in incremental games; the sinks now absorb
   them. Cheapest, and nothing already tuned moves.
2. **Compress Knowledge past a point** (e.g. linear to 10,000, then 10,000 × (1 + ln(x ÷ 10,000))):
   about 3e5 at Age VII instead of 1e18. But the data wall grows with Knowledge^1.5, so the wall
   and the later ages' ceilings would need retuning together. A day of work with the bot.
3. **Per-age Knowledge:** each age pays Knowledge at its own rate (a divisor per age), so a
   distill in Age VII is worth tens of Age I distills, not billions. Also touches the wall.

Recommendation: 1 now (it's in), and 2 only if the late game still feels like it races.

**Decided (Eric, 2026-12-10): option 1, leave the size alone.** Revisit option 2 only if the late game
still feels like it races in play.

### B4. Re-measure and set bands

**Status (2026-12-10):** measured (above); Eric chose to leave the size alone, so no Knowledge-size
bands. Bands for the sinks (unspent Knowledge, the Shard tree's length) are still to write. The 150-hour runs take hours of wall time each in the browser; 40-hour runs take ~15 minutes.
Run B1 again. Targets to write into the tests: no reset leaves more than about 5× the cheapest
available node unspent; the Shard tree takes at least 6 Singularities to fill; Age VII takes about
100–150 hours with the greedy build. Adjust the numbers in B2–B3 until the bands hold.

## What comes next: Universal Recursion

The roadmap already names the layer after Age VII: **Universal Recursion**, prestige layer 4,
paying **Universal Knowledge**, where "the old universe keeps running (multiverse)". The game
points at it today (the ∞ on the age track, "Universal Recursion is coming"). This is the design
for it, and it is also the biggest Knowledge sink, so it fixes part of the balance problem for good.

### The idea
When the Galactic Mind wakes up, you can **fold the universe**: everything resets to 2027 in a
new universe, and the old one doesn't stop. It keeps running in the background as a **universe
you own**, making a trickle of Universal Knowledge, forever. Each universe has a seed (the map's
Universe view already draws a few hundred galaxies from one) and one **focus** you set: compute,
research, materials or Knowledge. Later universes run faster for having been folded from a better
one.

### Chunks
- **N1. Folding.** The reset itself: what it keeps (Legacy trees? the map's discoveries? the
  trophies) and what it clears; a new seed; the first universe card. Save version 7 with a migration.
- **N2. The multiverse.** A Multiverse panel: each folded universe as a small card (its seed, its
  age when folded, its focus, what it makes). Offline progress applies to them too.
- **N3. Universal Knowledge and its tree.** A small, slow tree (about 15 nodes) that changes the
  rules rather than the numbers: start each universe at a chosen age, keep one tree's nodes, let a
  universe's focus feed the next. Priced so a fold every few days is the rhythm.
- **N4. The map and the story.** The Universe view shows your folded universes as bright galaxies
  you can visit (their own seeded Earths, frozen at their last age); headlines and events for the
  layer; the ending text.

### Built (2026-12-10, save v8 / content r8.0)

N1–N3 are in, and N4's story; N4's map visits are not.

- **Fold** (Distill tab, after The Local Mind): Universal Knowledge = 3 + ½ per galaxy reached + 2 per
  tenfold of Legacy earned this era (× the tree). You pick the old universe's focus as you fold. A
  new seed; Age I. **Kept:** achievements and discoveries (so trophies), stats and play time, settings,
  the Fundamental tree, the Multiverse and its tree; with *Kept charts*, the Expansionist tree and
  Shards too. Automation is all open after a fold. The "one keystone per tree" idea is left for later.
- **The Multiverse:** each folded universe is a card (seed, age, galaxies reached, power = 1 +
  galaxies ÷ 4). Focus, changeable any time: Universal Knowledge (0.1 an hour × power), or compute ×(1
  + ½·power), research ×(1 + ½·power), Knowledge ×(1 + ¼·power) in the universe you're in.
- **Real time while away:** seed ships and the UK trickle run on real time while the page is closed,
  not just the Temporal tree's simulated share (`passTime` in sim.js). That's the "what's progressing
  in the meantime" answer.
- **The Universal tree:** 10 nodes, 1–8 UK: Cosmic memory (Knowledge ×2), Old light (Shards ×2),
  Deep time (Legacy ×2), Many worlds (universes ×2), Shortcut (wall ×100), Known roads (ships ×0.5,
  probes ×2), Kept charts, Prior art (research ×10), Recursion of recursion (UK ×1.5), Infinite
  regress (compute ×3 a level, ×3 price).
- **Story:** 4 headlines, 4 achievements (one hidden), a glossary term; the age track's ∞ and the
  map's edge-of-the-universe note point at it; the page text says it's playable.
- **Pacing guess:** a first fold right after The Local Mind pays about 8–10 UK, enough for 2–4 nodes;
  a universe on the UK focus adds 2–5 a day. Not measured with the bot yet.
- **Added in save v9 / content r9.0:**
  - **Keystones kept:** at a fold, every keystone you own in a Knowledge tree (one per tree, since
    the pairs are exclusive) is kept, free and without its path, unless you untick it in the fold
    panel. It stays through distillations, Singularities and Migrations, isn't refunded, and keeps
    its pair locked; the next fold can keep it again or let it go (`multi.keys`).
  - **Legacy prices:** the Fundamental tree's repeatable nodes cost +50% per fold.
  - **The map (N4):** zoom out past the Universe (after a fold) to the Multiverse: your universe in
    the middle and each folded one around it, colored by its seed. Each opens to its own seeded
    universe, and its Milky Way to their Earth at night, frozen as it was (lights by age, the Ring
    if it got that far).

### Or another age first
If you'd rather the main game keep going before a new layer: **Age VIII, the Intergalactic Age**
(neighbor galaxies as the next "worlds", travel time measured in millions of years, the Local
Group as the ceiling). It reuses the Age V and VII patterns, so it's about one session of work,
but it doesn't fix the balance by itself, and the number of ages already makes each cycle long.

My recommendation: **B1–B4 first, then Universal Recursion (N1–N4).** It's the layer the game
promises, it gives Knowledge a place to go, and it's what makes the game last months.

## Eric's answers and the decisions (2026-12-10)

1. **The run:** hard to time; it ran since the game was first built, often left open. Two
   Singularities once Knowledge ran away, **no Migration yet**, and Age VII reached anyway. That's a
   finding in itself: the bot's runs assumed a Migration before Age VI; a real player got to Age VII
   on Shards alone. B1 adds an idle, rarely-resetting player (page left open, few resets) next to
   the greedy one, and the targets come from both.
2. **Current save or new cycles:** Eric wasn't sure. **Decision: all saves, at their next reset.**
   The formulas only pay out at a reset, so nothing already earned is taken away; the next distill
   or Singularity just pays by the new rules. The node prices in B3 apply at once (owned nodes stay
   owned).
3. **Next: Age VIII first**, then Universal Recursion. (Age VII is the Cosmic Age: probes through the
   galaxy, black-hole computers, Simulated Civilizations, ending with The Galactic Mind.) The balance
   chunks B1–B4 still come before Age VIII, so the new age is tuned on a sane economy.
4. **What survives a fold:** Eric left it to Claude. Decision, for when Universal Recursion is built:
   - **Kept:** the map's discoveries and trophies (they're about you, not the run); the Legacy
     tree; one keystone choice per Specialization tree (you pick which, at the fold); the shop's
     looks.
   - **Reset:** Knowledge, Shards and Legacy to spend, the Knowledge and Shard trees, ages,
     buildings, research, the world.
   - **New:** the folded universe keeps running as a card in the Multiverse.
5. **How often to fold:** "more than a few hours", but every few days "might be hard to keep
   engaged. What would be progressing in the meantime?" Decision: **a first fold around 2–3 days
   of play, later ones about a day**, with plenty moving in between:
   - inside a fold you still distill (every 30–60 minutes), Singularity (every few hours) and
     Migrate (about daily), each with its own tree, as today;
   - the folded universes keep producing Universal Knowledge, offline too, so coming back always
     shows something;
   - a fold has milestones on the way (the Universal Knowledge you'd get, rising), like the
     distill button does now, so the long goal is always visible.

## Age VIII: the Intergalactic Age (outline)

The galaxy is the ceiling in Age VII; Age VIII makes the **Local Group** the ceiling. It reuses the
patterns players already know: worlds to settle (Age V) become **galaxies to reach**, and the
light-lag (output arriving late) becomes travel measured in millions of years, compressed by research.

- **Opens with:** The Galactic Mind (today's Age VII goal). The age track's ∞ moves past VIII.
- **The new resource, Reach:** probes already spread through your galaxy (Age VII). Intergalactic
  seed ships cost galaxy-scale compute and fly to a neighbor (Andromeda, Triangulum, the Magellanic
  Clouds, then a few dozen dwarf galaxies, under parody-safe names where needed). Arrival is a
  countdown you can shorten with research; on arrival that galaxy adds to the ceiling.
- **Buildings (about 4):** an intergalactic launcher, a dark-matter collector, a galaxy-scale
  relay (cuts the lag), a void station between galaxies.
- **Research (about 6):** relativistic sails, time-dilated crews, dark-matter computing, a
  galaxy-to-galaxy link, and the goal, **The Local Mind** (the Local Group thinking as one).
- **Goal:** reach 10 galaxies, run a dark-matter computer at scale, research The Local Mind.
- **What's new to do:** choosing which galaxy to reach next (each has a trait, like Age V's
  worlds: Andromeda is huge but far, the Magellanic Clouds are near but small).
- **The map:** the Universe view already draws a few hundred galaxies around yours from your seed;
  the reached ones light up, and seed ships draw their paths.
- **Story:** headlines and events for the age; a Simulated Civilization notices it's being
  watched by a bigger one.
- **Balance:** a save version and content bump, a fixture, and the bot extended through Age VIII,
  targeting about 15–25 hours for the age on a mid-game build.

Chunks: V1 content and engine (resource, buildings, research, goal), V2 the panel and map, V3
headlines, events, art (one sprite pack for the 4 buildings, with its style block), V4 balance.

### Built (2026-12-10, save v7 / content r7.0)

V1–V3 are in; the art pack and V4 are not.

- **Opens with** a new Age VII research, *Intergalactic seed ships* (needs The Galactic Mind), so
  The Galactic Mind stays Age VII's goal and the Migration offer at that point is unchanged.
- **Twelve galaxies** (content/ages.js `GALAXIES`): Sagittarius Dwarf to Andromeda, each with stars,
  a trip time and a trait (materials, probes, research, data wall, travel or ceiling). Real names:
  they're astronomy, not brands.
- **Seed ships** cost materials, 1e13 then ×1.8 each, one per galaxy. A ship arrives on *play time*
  (offline counts), so the trips are what progresses while you're away: Sagittarius 40 minutes,
  the LMC 2 hours, Andromeda 10 hours, all before research (sails ×0.6, crews ×0.7, Sculptor ×0.8,
  each Seed-ship Yard 3% faster).
- **The ceiling** in Age VIII: × (1 + stars reached ÷ 1e11)^1.5 × the galaxies' ceiling traits ×
  (1 + 1% per Galactic Relay per galaxy reached). Traits count in Age VIII only, like the Ring's.
- Ships and galaxies stay through distillations (and keep flying) and go with The Singularity.
- **Buildings:** Seed-ship Yard, Dark-matter Collector (materials), Galactic Relay, Void Station
  (research). Drawn on the map; icons in the Build tab until their paintings exist
  (`UNPAINTED` in ui/art.js).
- **Research:** Relativistic sails, Time-dilated crews, Dark-matter computing, Galaxy-to-galaxy link,
  The Local Mind (needs 10 galaxies and 20 relays).
- **Goal:** ten galaxies, 20 Galactic Relays, The Local Mind.
- **Map:** in the Universe view the nearest seeded galaxies take the real names (nearest trip,
  nearest place), reached ones get a ring, ships in flight a dot moving along a dashed line.
- **Story:** 9 headlines, 3 events, 5 achievements (one hidden), 2 glossary terms.
- **Auto-colonize** sends ships to the nearest open galaxy first, before the probes eat the materials.
- **Not yet:** V4 (a bot run through Age VIII to check the 15–25 hour target; prices are calibrated
  from Age VII's ratios, not measured) and the art (prompts in docs/recursion/done/RECURSION-IMAGES-NEXT.md, pack 8).

**V4 attempt (2026-12-10): the bot can't get there.** Two "push" runs (greedy, never Migrate, no
Singularity past Age IV, no distill from Age VI on; test/balance-worker.js) reached Age VI by hour
25–30, then sat walled at ~1e35 FLOP/s for 25 more hours: without distilling the data wall doesn't
move, and distilling eagerly sends the run back to Age I. The age8-local fixture is no stand-in either
(its compute rate is ~1e22/s against 1e60 buildings: resources were added, not an economy built).
**What would measure it:** a real Age VII or VIII save. The worker takes `{ state }` now, so an
export of Eric's save can be played forward from where it is. Until then the prices stay as
calibrated.

## Order of work

B1 → B2 → B3 → B4 → Age VIII (V1–V4) → Universal Recursion (N1–N4).

## Questions for Eric (asked 2026-12-10; answered above)
1. How long did your run take to reach the end (hours played, about), and how many
   distillations, Singularities and Migrations? That sets the B4 targets.
2. Should balance changes apply to your current save, or only to new cycles? (B2 changes the
   payout formulas, so a mid-game save would feel the change at its next reset.)
3. Universal Recursion next, or Age VIII first?
4. When the universe folds, what should survive: the Legacy tree, the map's discoveries, the
   Specialization trees' keystone picks?
5. Is a fold every few days the right rhythm, or should it be closer to a Migration (hours)?

## Late-game pacing check (2026-12-11, content r10.0)

Bot ('steady' build, from Eric's save at Age V, balance-worker.js now logs the Age VII gate's parts):

| | before | after |
|---|---|---|
| galaxy full (1e9 systems) | h11–13 | h11–12 |
| The Galactic Mind | h19 (a lucky long run) | **h12** |
| Age VIII | h19 | **h13** |
| first Galactic Relay | never (60 h) | h17; 11 by h20 |
| galaxies reached by h20 | 0 | 7 |

The cause: research resets with every distill, so a run's research tops out near 1e58 in Age VII and
6e60 in Age VIII, while the costs assumed it piled up. Fixes: The Galactic Mind 1e59 → 3e57, seed ships
3e59 → 1e58; every Age VIII research ÷100 (sails 3e58 … The Local Mind 3e60, The Proof 1e61); Age VIII
buildings ÷100, Galactic Relays 1e61 → 1e57 (twenty used to cost ~1e63 against ~5e55 compute a second).
Still to confirm on a longer run: ten galaxies and The Local Mind land 15–25 h into Age VIII.
