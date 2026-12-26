# RECURSION art pack 20: the last 4 achievement icons (2026-12-20)

Eric: "Yes, write it" (a single prompt for the 4 achievement pictures pack 19 left missing).

The Records grid has 117 of its 121 pictures. These 4 still show an emoji:

- `innerverse` and `crumbs`, from sheet 8 (it was made before layer 6 added them)
- `longdark` and `lastlight`, for the new achievements in r13 (after the heat death)

**How to make them.** Paste the style block, then the sheet list below, in one message. Save the result as
`ach-sheet-9.png`, zip it (or drop the PNG as it is) and put it in chat. Claude cuts it into its 4 icons,
cleans the edges, converts them to 96 × 96 WebP in `site/assets/recursion/ach/` and adds the names to
`ACH_ART` in ui/ach-icons.js. If one icon comes out off-style, ask for just that one, with the
single-icon style block, and save it as `<name>.png`. Sheets and single icons can be mixed in one zip.

The tier (bronze to cosmic) is drawn by the game around each icon's shape, so the pictures need **no frame,
no background and no ring**. No real logos, brands, people's faces, or readable text or numbers anywhere.

---

## The style block (paste first)

> Game achievement icons, a 2 × 2 sprite sheet on a transparent background: 4 separate icons in a
> square grid of equal cells, each icon centered in its cell with clear empty space around it, nothing
> crossing into the next cell, no grid lines, no borders or frames, no background tiles. Bold, chunky
> painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes,
> soft shading lit from the upper left, rich saturated colors (deep blues and purples for space, warm
> honey, cream and rust for Grandma's kitchen, bright greens and cyans for computers). Each icon must
> read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos.
> 1024 × 1024 PNG.

## Sheet 9: `ach-sheet-9.png` (4 icons)

Ask for "a 2 × 2 sprite sheet, 4 separate icons, in this order, left to right and top to bottom", then paste:

| # | name | icon | for |
|---|---|---|---|
| 1 | innerverse | A tiny open laptop sitting on a small wooden kitchen table; its screen shows a little swirling galaxy of stars | inner10 |
| 2 | crumbs | A small heap of golden cookie crumbs that sparkle faintly, like stardust, with a few glints rising off it | crumbs1, inner3 |
| 3 | longdark | A round porthole of near-black night sky with no stars, rimmed in dark slate, and one tiny warm golden flicker of light in its center | dark1 |
| 4 | lastlight | Two cupped hands, warm and softly lit from below, sheltering one small candle flame; the hands fade into darkness at the edges | light25, light100 |

Notes for the two dark ones, since the game shows them small on a dark panel:

- `longdark` is a **shape** (a round porthole with a visible rim), not a black square, so it still reads as
  an object at 40 px. The warm flicker is its only bright spot.
- `lastlight` keeps the flame bright gold and the hands warm; only the very edges fall into shadow.

---

## Single-icon style block (for redoing one icon)

> A single game achievement icon on a transparent background, centered with clear empty space around it,
> no border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie
> incremental game: thick dark outline, simple readable shapes, soft shading lit from the upper left,
> rich saturated colors (deep blues and purples for space, warm honey, cream and rust for Grandma's
> kitchen, bright greens and cyans for computers). It must read clearly at 40 × 40 pixels: one main
> object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG.

Then paste the one row you want from the sheet 9 table (just the icon description).

---

Wiring (Claude): cut the sheet in a 2 × 2 grid (512 px cells), zero alpha ≤ 24, trim to alpha > 60, fit
into 88 px, pad to 96 × 96, WebP at quality 0.86, then add the 4 names to `ACH_ART`. `ACH_ICON` already
maps innerverse (inner10), crumbs (crumbs1, inner3), longdark (dark1) and lastlight (light25, light100),
so nothing else changes. The icon test checks every `ACH_ART` file is a real WebP.
