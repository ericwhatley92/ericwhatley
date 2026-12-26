# RECURSION: sprinkles, the looks currency (r13.2, 2026-12-22)

Eric: "there needs to be a different currency for cosmetics that doesn't reset throughout any transcendence.
I'm thinking achievements as the primary mechanism to acquire the currency … do the math to figure out which
achievements should be worth what, and what cosmetic stuff in the shop should be worth. some items should be
ultra rare and hard to get (i.e. you need a lot of achievements)."

## How it works

- Every achievement pays **sprinkles** once, by its **grade** (content/sprinkles.js). The balance is
  worked out, not stored: sprinkles earned (the grades of the achievements you have) minus `s.cos.spent`.
  Achievements never go away, so nothing resets sprinkles: not a distillation, a fold, a Transcendence
  or a cookie.
- Only the Shop's **looks** (skins, scene pieces, chip bling) spend them. Capital buys ventures only.
- Looks bought with capital before r13.2 stay owned and cost nothing (older saves have no `spent`).
- The map's discoveries and scrolls still pay nothing, as the map rule says.
- Holiday charms stay free while their holiday is on.

## The grades

A grade's worth doubles each step. The grade follows how long an achievement takes a steady player, from
test/timeline-worker.js (fresh games, two play styles) and Eric's own saves:

| grade | sprinkles | when | how many | sprinkles in all | running total (achievements / sprinkles) |
|---|---|---|---|---|---|
| 1 | 5 | the first hour, and the typed easter eggs | 27 | 135 | 27 / 135 |
| 2 | 10 | a few hours: Ages II–III, the odd-play hidden ones, the scene eggs | 34 | 340 | 61 / 475 |
| 3 | 20 | the first day: the Superintelligence Age, the first Singularity | 29 | 580 | 90 / 1,055 |
| 4 | 40 | the first week: Ages IV–VI, the Migration | 30 | 1,200 | 120 / 2,255 |
| 5 | 80 | the first fold and Transcendence, Ages VII–X | 32 | 2,560 | 152 / 4,815 |
| 6 | 160 | the deep Eras: the cookie, ten folds, every Law, every Axiom node | 18 | 2,880 | 170 / 7,695 |
| 7 | 320 | the hardest: 25 folds, ten Eras, every ending, five Recursions deep | 10 | 3,200 | 180 / 10,895 |

The bot timings behind the "when" column: the AGI Age at about 1 h, the Superintelligence Age at 4–5 h,
the first Singularity at 11–25 h, the Orbital Age at 19–40 h, the first Migration at about 34 h. Past that,
from Eric's save: a fold every ~2 h and a Transcendence every ~15 h once the Machine runs.

Eric's save of 2026-12-22 has 125 achievements, worth **5,625 sprinkles**.

## The prices

All the looks together cost **10,000**, 92% of everything the achievements pay, so owning every look
means earning nearly every achievement. Prices climb inside each rarity, and from Rare up a look also
**waits for a number of achievements** before it's for sale, so the rarest ones mark a long road and not
only a full purse.

| rarity | waits for | looks | prices | together | reachable around |
|---|---|---|---|---|---|
| Common | – | sticker, googly eyes, cookie jar, Terminal green, gold pins | 15–45 | 150 | the first hour |
| Uncommon | – | RGB edge, pixel shades, Grandma's cat, Beige box, tiny crown | 70–150 | 550 | the first day |
| Rare | 40 achievements | chocolate-chip die, halo, party hat, flames, Vaporwave, neon sign, diamond studs, bow tie | 150–275 | 1,700 | the first week |
| Epic | 100 achievements | mustache, beanie, ring, Gold-plated, pet moon, cape, monocle, **Aurora** (new) | 325–500 | 3,300 | the first fold |
| Legendary | 140 achievements | wings, **Laurel wreath** (new), crown of stars, pocket black hole, **Orbiting cookies** (new) | 550–900 | 3,550 | the first Transcendences |
| Legendary, ultra rare | **170 achievements** | **Recursion, worn** (new): an infinity loop over the chip | 750 | 750 | the deep Eras |

Two skins, Chocolate chip and Heirloom, are still found by their easter eggs, not bought (shown as Rare).

## New achievements (23)

The Machine (`machine`), a full Ruleset (`fullrules`), every Theorem proved (`t_proofs`) and every one to
tier V (`t_allv`, hidden), Daily Conjectures (`daily1`, seven in a row `daily7`), every Axiom node
(`t_axioms`), every Universal node at once (`u_all`), ten Eras (`t_era10`), 10 and 25 folds (`fold10`,
`fold25`), a full ring on the Manifold (`manifold`), naming a universe (`uname`), four endings (`endings4`),
five and ten Recursions deep (`deeper5`, `deeper10` hidden), the whole Local Group (`localgroup`), the
Bekenstein Engine (`bek`), five pieces of bling at once (`bling5`), three holiday charms (`charms3`), a
legendary look (`legendary`, hidden), and 100 and 150 achievements (`ach100`, `ach150`).

Each also adds +1% compute, like every achievement. The trophy shelf is unchanged (it stops at 95).
Icons: docs/recursion/done/RECURSION-IMAGES-PACK21.md (9 new pictures; the rest reuse a ladder's picture one tier up).
