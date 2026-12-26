# RECURSION: numbers past 1e308 (2026-12-24)

## Why

A JavaScript number tops out at about 1.8e308; past it, it is Infinity, and Infinity − Infinity, Infinity × 0
and Infinity / Infinity are NaN, which never changes again. Eric's late game outgrew that:

- On his 12-23 save, auto-distill fires every 1–30 s and each run's peak FLOP/s climbed from 1e32 to 1e236 in
  80 game-minutes; Knowledge reaches about 1e90.
- Overnight, research overflowed and turned NaN (fixed by a 1e300 cap, 443301c, and a load-time repair,
  83be360). The next day the compute multiplier itself overflowed: 0 FLOP at +∞ FLOP/s (stopgap 08a54be: each
  building's share is capped).

Caps keep the game alive but pin it at the top. Eric wants it to keep scaling, and a months-long final tree
(see the tree section) needs costs far past 1e308. So amounts get a number type that holds the exponent apart.

## The type: `engine/big.js`

Written in-house (about 250 lines, no download), in the style of the big incremental games:

- `Big` is immutable: `m` (the mantissa, 1 ≤ |m| < 10, or 0) and `e` (the exponent, a plain double, so up to
  about 1e308 digits). Precision is a double's, about 15 figures, which is all a game shows.
- `B(x)` takes a number, a `Big` or a saved string. Operations: `add sub mul div pow sqrt cbrt log10 neg abs`,
  comparisons `cmp eq lt lte gt gte`, `max min floor`, `toNumber()` (Infinity past range), `toString()`.
- `valueOf` returns `toNumber()` (Infinity past range). With `Big.strict` on, it throws instead, so a Big used
  as a plain number (`x > y`, `x * y`, `Math.max`) shows up as an error with its line. The tests turn it on.
- Saved as JSON: a plain number when it's under 1e300 (so most saves look as they do today), otherwise a
  string like `"1.2345e456"`. `mendNumbers` turns those strings back into Bigs on load. No version bump was
  needed: a save that never passed 1e300 is byte for byte what it was.

## How the game uses it: values promote themselves

The plan was a log-domain twin for the multipliers (`ML`/`MB`). What was built is simpler: helpers in
`engine/big.js` (`add sub mul div pow sqrt cbrt floor log10 cmp lt lte gt gte min max toNum isBig`) that take
numbers or Bigs. While both sides are plain numbers and the result is under 1e300, they do the plain
arithmetic and return a number. Only past that do they make a Big, and a Big result that fits again comes
back as a number. So:

- A game that never reaches 1e300 runs the same arithmetic in the same order as before. The golden and replay
  tests still match exactly. Products keep their old left-to-right order through `prod(a, b, c, ...)` in
  sim.js.
- A game that does reach it keeps going: amounts, counters, rates, multipliers, costs, Knowledge and Shards
  all pass 1e308 as Bigs.
- Anything that only needs a ratio, a share or a log (bars, percentages, the background's depth) uses `toNum`
  and gets a plain number (Infinity past range, which those clamp).

| Can become a Big | Stays a number |
|---|---|
| amounts: compute, capital, research, materials | trust, alignment, displacement, entropy, robots |
| counters: computeAll, computeRun, computeCycle, bestRate | counts: buildings, clicks, generations, distills |
| Knowledge, knowledgeAll, Shards, shardsAll, knowEver, each run's gain | time, power (MW), probes, lag |
| rates: compute, raw, research, capital, materials, per building, click, the wall, the star ceiling | small multipliers (draw, tier, bulk, sprint, …) |
| costs: buildings, bulk buys, tech, training, upgrades, tree nodes, ventures, swarm/probe/ship/filament | |
| every M(s, key) (a product of many factors) | |

Buttons write their cost in `data-need` as `1.23e456` past 1e300; main.js reads it back with `B()`. The model
generation cap in the validator went from 500 to 1e6, because training at 4.5^gen passed a double at 500.

## Status (2026-12-24)

1. **The type** (8dada15): `engine/big.js`, `num`/`flop`/`money` show a Big (`1.23e456`, and past e1e6
   `e1.23e6`).
2. **Amounts, counters and saves**, 3. **rates, multipliers, costs and prestige**, 4. **panels, the main loop,
   achievements and news**: done together. The stopgaps are gone (the 1e300 cap `HUGE`/`plus`, the step-end
   clamp, the per-building `share` cap).
5. **Proof:**
   - Test "past 1e308: every panel and readout draws...": four late-game fixtures pumped to 1e400. With strict
     mode on, it runs 20 steps and draws every panel and live readout.
   - Test "past 1e308: amounts go Big...": rates, Knowledge, validation and a JSON round trip past 1e400, plus
     mending of the NaN saves from the cap days.
   - Eric's 12-23 save, by hand (it isn't a fixture): 12,000 game-seconds, valid at every check, research to
     1e385. The old code went NaN at about second 4,800, and the event-card fix in this pass covers what went
     Infinity at 7,010.
   - The game page on a test copy, with a save at 1e637 FLOP: every tab draws and the console shows no errors.
   - Speed, in a fresh page: 3.0 ms per game-second against 2.8 ms before; about 5 ms once values are Bigs.
     In the test page, after the Big tests have run, both are slower and the gap is about 2×; that is the JIT,
     not the game.

## The final tree (after big numbers)

Eric played Cookie Clicker for six weeks, idle with an autoclicker, and never finished its heavenly tree. The
last layer here should feel like that: a large tree bought with the last prestige currency, its costs rising
by orders of magnitude, so a player who leaves it running for months is still buying nodes. Its design is in
RECURSION-FINAL-TREE.md.
