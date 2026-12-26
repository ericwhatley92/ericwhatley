# RECURSION art pack 27: Grandma's Attic (2026-12-24)

Eric: "Write pack 27". The attic (docs/recursion/RECURSION-FINAL-TREE.md, built in bfe9830) draws its keepsakes as
emoji. This pack paints them, plus two backdrops: the attic floor behind the round map, and a wide attic
room for the top of the Attic tab.

**36 small icons**, transparent, on **4 sheets of 3 × 3**, plus **2 backdrops** (opaque).

- Save the sheets as `attic-sheet-1.png` … `attic-sheet-4.png`, and the backdrops as `bg-attic-map.png`
  and `bg-attic.png`. Zip them (or drop them in chat).
- Claude cuts the sheets into 96 × 96 WebP in `site/assets/recursion/attic/` and lists them in
  `ATTIC_ART` (the map and the Attic tab). Ordinary ring keepsakes keep their small effect glyphs inside a
  painted ring in their wing's color, so 234 pictures aren't needed: the wing icon, the capstone and the deep
  shelf carry each wing's look.
- If one comes out wrong, use the single-icon prompt at the bottom and save it as `<name>.png`.

The feel: a warm, dusty attic at Grandma's house. Every keepsake is a homely object (a jar, a recipe
card, a tin, a photo) with a small hint of the cosmic game around it. Nothing scary, nothing sad. No real
brands, logos, people's faces, or readable text or numbers.

---

## The style block (paste first, every sheet)

> Game keepsake icons, a 3 × 3 sprite sheet on a transparent background: 9 separate icons in a square
> grid of equal cells, each icon centered in its cell with clear empty space around it, nothing crossing
> into the next cell, no grid lines, no borders or frames, no background tiles. Bold, chunky painted icon
> style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit
> from the upper left, warm rich colors with a faint golden glow, as if found in a sunlit attic. Each icon
> must read clearly at 32 × 32 pixels: one main object, little detail. No text, letters, numbers or logos.
> 1024 × 1024 PNG.

Then ask for "a 3 × 3 sprite sheet, 9 separate icons, in this order, left to right and top to bottom",
and paste the sheet's table.

## Sheet 1: `attic-sheet-1.png` (the middle and the eight wings)

Each wing is one of Grandma's recipes, tied to one of the game's eight endings.

| # | name | icon |
|---|---|---|
| 1 | shoebox | an old cardboard shoebox with its lid slightly open, a faded photo peeking out |
| 2 | wing-light | a round glass jar of golden sun tea with a lid, sunlight glowing through it |
| 3 | wing-matter | a plump loaf of crusty homemade bread on a small wooden board |
| 4 | wing-time | a cast-iron stew pot with a lid, a curl of steam shaped like a clock hand |
| 5 | wing-mind | a round biscuit sitting on a folded newspaper crossword grid (blank squares, no letters) |
| 6 | wing-entropy | a small round cake with one glowing ember on top instead of a candle flame |
| 7 | wing-chance | a golden fortune cookie cracked open, a tiny blank paper slip and a sparkle |
| 8 | wing-bare | a single plain round butter cookie, pale gold, with a fork-press pattern |
| 9 | wing-chord | a lattice-top fruit pie with a tiny musical note rising from it like steam |

## Sheet 2: `attic-sheet-2.png` (the capstones and the heart)

The last keepsake of each wing, and the heart of the house in the middle. A little grander than sheet 1.

| # | name | icon |
|---|---|---|
| 1 | cap-light | a teacup in front of a low golden sunset, long warm light |
| 2 | cap-matter | a short wooden pantry shelf packed with jars and tins |
| 3 | cap-time | an old brass hourglass with golden sand, glowing softly |
| 4 | cap-mind | a pencil lying across a finished crossword grid, all squares shaded in |
| 5 | cap-entropy | a small cast-iron oven with its door open, warm orange glow inside |
| 6 | cap-chance | a four-leaf clover made of golden fortune cookies |
| 7 | cap-bare | a stick of butter, a small bag of flour and a sugar bowl, grouped together |
| 8 | cap-chord | a pie dish with musical notes swirling up out of it in a ring |
| 9 | heart | a warm glowing heart-shaped locket on a fine chain, slightly open, soft light inside |

## Sheet 3: `attic-sheet-3.png` (the deep shelves and the bridge)

The endless shelf at the end of each wing ("one more"), and the keepsake that joins two wings.

| # | name | icon |
|---|---|---|
| 1 | deep-light | a small sun shining through a round attic window |
| 2 | deep-matter | a glass storage jar with a hinged lid, full of dried beans |
| 3 | deep-time | a tear-off wall calendar with blank pages, one page curling away |
| 4 | deep-mind | a folded newspaper with a pencil tucked under its fold (blank, no print) |
| 5 | deep-entropy | a short lit candle in a brass holder |
| 6 | deep-chance | a shiny old gold coin with a plain star stamped on it |
| 7 | deep-bare | a stack of three butter cookies |
| 8 | deep-chord | a single glowing musical note, warm gold |
| 9 | bridge | two recipe cards tied together with red kitchen string in a bow (cards blank) |

## Sheet 4: `attic-sheet-4.png` (the far shelves and the special keepsakes)

The four far shelves (found only by a single run past 1e500, 1e1000, 1e2000 and 1e5000), the four special
kinds of keepsake, and the tape on a box that isn't open yet.

| # | name | icon |
|---|---|---|
| 1 | shelf-box | a worn cardboard moving box with a faint glow of starlight leaking from its flaps |
| 2 | shelf-trunk | an old leather travel trunk with brass corners, tiny galaxies painted on its side |
| 3 | shelf-crate | a wooden crate with rope handles, packed with straw and a few tiny glowing stars |
| 4 | shelf-chest | a heavy wooden treasure chest with iron bands, closed, warm light around its seam |
| 5 | k-offline | a crescent moon resting on a small plump pillow |
| 6 | k-away | a picture postcard of a seaside, slightly bent (no writing) |
| 7 | k-start | a wooden starter crate of three small old laptops, lids closed |
| 8 | k-heir | a small gift box wrapped in brown paper with a gold ribbon |
| 9 | taped | a strip of cream masking tape stuck in an X, one corner lifting |

---

## Backdrop 1: `bg-attic-map.png` (behind the round map)

The round map is drawn on top of this, so it must stay calm and dim in the middle.

> Game background, painted illustration with soft shading, cozy indie game style. Looking straight down
> from above at the wooden floor of a big round attic: wide old floorboards running in rings around the
> center, a large faded round rag rug filling most of the middle, warm dusty light from the edges as if
> from small windows, a few out-of-focus boxes, trunks and a dress form at the very rim. The middle two
> thirds must be plain and low in contrast (just rug and floorboards), slightly dark, so small round
> icons drawn on top stay readable. No text, no logos, no people. Square 1536 × 1536.

## Backdrop 2: `bg-attic.png` (the top of the Attic tab)

A wide band about 4 times wider than tall, like the game's other room backdrops.

> Game background, flat clean illustration with soft shading, same style as an isometric building set,
> no text, no logos, no people. Grandma's attic: a sloped wooden roof with exposed beams, one round window
> letting in a long beam of golden afternoon light with dust floating in it, cardboard boxes, an old
> trunk, a rocking chair, a lamp and stacked picture frames along the walls. Wide 1536 × 1024, all the
> important detail in the middle horizontal third; the bottom third is an empty wooden floor in
> perspective.

---

## Redoing one icon

> A single game keepsake icon on a transparent background, centered with clear empty space around it, no
> border, frame or background tile. Bold, chunky painted icon style like a cozy indie incremental game:
> thick dark outline, simple readable shapes, soft shading lit from the upper left, warm rich colors with a
> faint golden glow, as if found in a sunlit attic. It must read clearly at 32 × 32 pixels. No text,
> letters, numbers or logos. 1024 × 1024 PNG. The icon:

Then add the icon line from the tables, and save it as `<name>.png`.

---

Wiring (Claude): split by shape into cells, trim, fit into 88 px, pad to 96 × 96, WebP at quality 0.86,
into `site/assets/recursion/attic/<name>.webp`. Backdrops: `bg-attic-map` to 1536 × 1536 WebP at 0.8,
`bg-attic` to 1536 × 1024 WebP at 0.8, both in `site/assets/recursion/scenes/`. Then `ATTIC_ART` in
ui/attic.js and ui/render.js (the map, the side panel, the wing chips and the Attic tab), with the emoji
kept as the fallback for anything missing.
