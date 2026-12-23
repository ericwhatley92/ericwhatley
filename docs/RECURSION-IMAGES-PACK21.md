# RECURSION art pack 21: icons for the r13.2 achievements (2026-12-22)

Eric: "look at the achievements present, add some if some need to be added … generate a file for any icons
or images you need generated".

r13.2 adds 23 achievements for the newer systems (the Machine, the Manifold, naming universes, Daily
Conjectures, the Axiom and Universal trees, the Bekenstein Engine, holiday charms, and the Shop's legendary
looks). 12 of them reuse a picture the game already has, one ladder step up (fold, law, qed, deeper,
endings, galaxies, style, cabinet, eras). These 9 need new pictures. Until they come, each shows an emoji.

Sheet 9 from pack 20 (innerverse, crumbs, longdark, lastlight) is still to make too: both sheets can go in one
zip.

**How to make them.** Paste the style block, then the sheet list below, in one message. Save the result as
`ach-sheet-10.png`, zip it (or drop the PNG as it is) and put it in chat. Claude cuts it into its 9 icons,
cleans the edges, converts them to 96 × 96 WebP in `site/assets/recursion/ach/` and adds the names to
`ACH_ART` in ui/ach-icons.js. If one icon comes out off-style, use its ready-made prompt under "Redoing one icon"
and save it as `<name>.png`. Sheets and single icons can be mixed in one zip.

The tier (bronze to cosmic) is drawn by the game around each icon's shape, so the pictures need **no frame,
no background and no ring**. No real logos, brands, people's faces, or readable text or numbers anywhere.

---

## The style block (paste first)

> Game achievement icons, a 3 × 3 sprite sheet on a transparent background: 9 separate icons in a
> square grid of equal cells, each icon centered in its cell with clear empty space around it, nothing
> crossing into the next cell, no grid lines, no borders or frames, no background tiles. Bold, chunky
> painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes,
> soft shading lit from the upper left, rich saturated colors (deep blues and purples for space, warm
> honey, cream and rust for Grandma's kitchen, bright greens and cyans for computers). Each icon must
> read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos.
> 1024 × 1024 PNG.

## Sheet 10: `ach-sheet-10.png` (9 icons)

Ask for "a 3 × 3 sprite sheet, 9 separate icons, in this order, left to right and top to bottom", then paste:

| # | name | icon | for |
|---|---|---|---|
| 1 | machine | A chunky brass control panel with three big round dials and one glowing green lever pushed all the way up | machine |
| 2 | manifold | Seven glowing hexagon tiles fitted together in a flower shape, one in the middle and six around it, each with a tiny swirl of stars inside | manifold |
| 3 | naming | A cream paper luggage tag on a red string, tied around a small glowing blue marble of a universe | uname |
| 4 | daily | A tear-off desk calendar page with a big gold star sticker on it instead of a date | daily1, daily7 |
| 5 | axiomtree | A small tree made of glowing white marble, its branches ending in tiny geometric shapes: a triangle, a circle and a square | t_axioms |
| 6 | utree | A small tree whose round canopy is a swirling purple galaxy, roots glowing faintly blue | u_all |
| 7 | bekenstein | A perfect black sphere with a thin bright rim of light, its surface covered in a faint grid of tiny glowing squares, like a cosmic hard drive | bek |
| 8 | charms | A small red gift box with a gold ribbon, the lid tipped open and three tiny charms spilling out: a holly leaf, a star and a little lantern | charms3 |
| 9 | legend | A faceted golden-orange gemstone with a bright sparkle, resting on a little velvet cushion | legendary |

Notes, since the game shows them small on a dark panel:

- `bekenstein` is a dark object: keep its bright rim and the glowing grid so it reads as a sphere, not a hole.
- `naming` is about giving a universe a name, so the tag stays blank (no letters on it).
- `daily` has no numbers on the calendar page: the star is the whole point.

---

## Redoing one icon (only if one comes out wrong)

You don't need this unless one picture on the sheet looks off. Copy the whole prompt for that icon below,
exactly as it is, into a new message. Save the picture it makes as the file name shown, and put it in the zip
with the sheet (or on its own).

**machine** (save as `machine.png`):

> A single game achievement icon on a transparent background, centered with clear empty space around it, no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors. It must read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG. The icon: A chunky brass control panel with three big round dials and one glowing green lever pushed all the way up.

**manifold** (save as `manifold.png`):

> A single game achievement icon on a transparent background, centered with clear empty space around it, no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors. It must read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG. The icon: Seven glowing hexagon tiles fitted together in a flower shape, one in the middle and six around it, each with a tiny swirl of stars inside.

**naming** (save as `naming.png`):

> A single game achievement icon on a transparent background, centered with clear empty space around it, no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors. It must read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG. The icon: A cream paper luggage tag (blank, no writing) on a red string, tied around a small glowing blue marble of a universe.

**daily** (save as `daily.png`):

> A single game achievement icon on a transparent background, centered with clear empty space around it, no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors. It must read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG. The icon: A tear-off desk calendar page with a big gold star sticker on it instead of a date (no numbers).

**axiomtree** (save as `axiomtree.png`):

> A single game achievement icon on a transparent background, centered with clear empty space around it, no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors. It must read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG. The icon: A small tree made of glowing white marble, its branches ending in tiny geometric shapes: a triangle, a circle and a square.

**utree** (save as `utree.png`):

> A single game achievement icon on a transparent background, centered with clear empty space around it, no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors. It must read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG. The icon: A small tree whose round canopy is a swirling purple galaxy, roots glowing faintly blue.

**bekenstein** (save as `bekenstein.png`):

> A single game achievement icon on a transparent background, centered with clear empty space around it, no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors. It must read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG. The icon: A perfect black sphere with a thin bright rim of light, its surface covered in a faint grid of tiny glowing squares, like a cosmic hard drive.

**charms** (save as `charms.png`):

> A single game achievement icon on a transparent background, centered with clear empty space around it, no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors. It must read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG. The icon: A small red gift box with a gold ribbon, the lid tipped open and three tiny charms spilling out: a holly leaf, a star and a little lantern.

**legend** (save as `legend.png`):

> A single game achievement icon on a transparent background, centered with clear empty space around it, no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors. It must read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG. The icon: A faceted golden-orange gemstone with a bright sparkle, resting on a little velvet cushion.

---

## Nothing else needs painting

- **Sprinkles**, the new currency, is drawn by CSS (three tiny sprinkles, `.sprk` in recursion.css).
- **The new looks** are drawn in code: the Aurora skin is a color, and the three legendary chip pieces
  (Laurel wreath, Orbiting cookies, and the ultra-rare Recursion, worn) are SVG in ui/art.js.

Wiring (Claude): cut the sheet in a 3 × 3 grid (341 px cells), zero alpha ≤ 24, trim to alpha > 60, fit into
88 px, pad to 96 × 96, WebP at quality 0.86, then add the 9 names to `ACH_ART`. `ACH_ICON` already maps them,
so nothing else changes. The icon test checks every `ACH_ART` file is a real WebP.
