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
- Numbers mix in: every operation accepts a plain number. `valueOf` returns `toNumber()`, so code not yet
  converted keeps working below 1e308 while the conversion is under way. Once it's done, the tests switch on
  strict mode, where `valueOf` throws, so any arithmetic left behind on a `Big` shows up as a failing test
  rather than a wrong number.
- Saved as JSON: a plain number when it's under 1e300 (so most saves look as they do today), otherwise a
  string like `"1.2345e456"`.

## What becomes a Big

Everything in the economy that grows with the multipliers; everything else stays a plain number.

| Becomes a Big | Stays a number |
|---|---|
| amounts: compute, capital, research, materials | trust, alignment, displacement, entropy, robots |
| counters: computeAll, computeRun, computeCycle, bestRate | counts: buildings, clicks, generations, distills |
| Knowledge, knowledgeAll (and the other prestige currencies that grow from them) | time, power (MW), probes, lag |
| rates: compute, raw, research, capital, materials, per building, click, the wall, the star ceiling | small multipliers (draw, tier, bulk, sprint, …) |
| costs in those currencies: buildings, bulk buys, tech, upgrades, model training | |
| the economy multipliers: M for compute, b:<building>, research, capital, know, click | |

The multipliers are products of many factors (repeatable nodes are `v ** level`), so the economy keys get a
log-domain twin, `ML(s, key)` (the sum of the factors' log10), and `MB(s, key)` builds the Big from it. The
small keys keep using `M` as today.

## Phases (each pushed on its own, all tests passing)

1. **The type.** `engine/big.js` and its tests; `num`, `flop` and `money` accept a Big (past 1e308:
   `1.23e456`, and past e1e6: `e1.23e6`). Nothing in the game uses it yet.
2. **Amounts, counters and saves.** Resources and counters hold Big; `addCompute`, spending and
   affordability use it; saves write and read it (a version bump with a migration; old saves load unchanged);
   the validator and `mendNumbers` accept it.
3. **Rates and multipliers.** `ML`/`MB`; `rates()` computes the economy as Big, the data wall and star
   ceiling in Big; Knowledge and the reset formulas in Big; costs in Big. Then remove the stopgaps: the 1e300
   cap (`HUGE`, `plus`) and the per-building `share` cap.
4. **Panels, the main loop, achievements and news.** Every reader of these values; strict mode on in the tests.
5. **Proof.** A test runs Eric's 12-23 save on to past 1e400 FLOP and checks every save along the way; the
   bot's long runs; catch-up speed checked against today's (no more than twice as slow).

## The final tree (after big numbers)

Eric played Cookie Clicker for six weeks, idle with an autoclicker, and never finished its heavenly tree. The
last layer here should feel like that: a large tree bought with the last prestige currency, its costs rising
by orders of magnitude, so a player who leaves it running for months is still buying nodes. It is designed
once phase 3 is in (its costs need Big), in its own doc, RECURSION-FINAL-TREE.md.
