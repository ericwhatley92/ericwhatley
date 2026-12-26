# RECURSION art pack 26: the creatures beside the game (2026-12-23)

Visual pass V5 (RECURSION-VISUAL-PLAN.md): the life in the margins beside the game (ui/life.js) is drawn
as thin lines. Its most visible creatures get painted versions. The code still moves them, fades them in
and out, and makes them clickable; only their look changes.

16 small icons, **transparent**, on 2 sheets of 3 × 3 (the last two cells of sheet 2 empty). Save them as
`life-sheet-1.png` and `life-sheet-2.png` and drop them in chat. Claude cuts them, converts them to
96 × 96 WebP in `site/assets/recursion/life/`, and lists them in `LIFE_ART` in ui/life.js.

## The style block (paste first, every sheet)

> Game creature and object icons, a 3 × 3 sprite sheet on a transparent background: 9 separate icons in
> a square grid of equal cells, each centered in its cell with clear empty space around it, nothing
> crossing into the next cell, no grid lines, no borders or frames, no background tiles. Bold, chunky
> painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft
> shading lit from the upper left, rich saturated colors with a soft glow. Each icon must read clearly at
> 28 × 28 pixels: one main object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG.

Ask for "a 3 × 3 sprite sheet, 9 separate icons, in this order, left to right and top to bottom".

## Sheet 1: `life-sheet-1.png`

| # | name | icon |
|---|---|---|
| 1 | cursor | a white mouse-pointer arrow with a tiny friendly sparkle, slightly tilted |
| 2 | packet | a small glowing cube of light, blue-white, with a short motion trail |
| 3 | agent | a tiny cheerful robot helper with one antenna and a little briefcase |
| 4 | drone | a small quadcopter drone carrying a box, rotors blurred |
| 5 | eye | a watchful round blue eye inside a soft glowing ring, calm, not scary |
| 6 | glitch | a small jittery creature made of broken magenta and cyan pixels, mischievous |
| 7 | sat | a small satellite with two blue solar panels and a dish |
| 8 | debris | a bent piece of space junk, a broken metal panel with a loose bolt |
| 9 | ship | a sleek small colony ship with a glowing blue engine |

## Sheet 2: `life-sheet-2.png`

| # | name | icon |
|---|---|---|
| 1 | flare | a curling tongue of white-gold solar flame |
| 2 | probe | a tiny self-copying space probe, a gold core with three thin arms |
| 3 | node | a glowing neural node, a soft sphere with three short connecting threads |
| 4 | cloud | a small puffy cloud made of tiny glowing dots and links |
| 5 | panel | a single hexagonal golden solar panel catching light |
| 6 | launch | a small rocket lifting off on a bright orange flame |
| 7 | star | a small twinkling four-point star, pale yellow |
| 8 | (empty) | leave this cell empty |
| 9 | (empty) | leave this cell empty |

## Redoing one

> A single game creature icon on a transparent background, centered with clear empty space around it,
> no border, frame or background tile. Bold, chunky painted icon style like a cozy indie incremental game:
> thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated colors
> with a soft glow. It must read clearly at 28 × 28 pixels. No text, letters, numbers or logos.
> 1024 × 1024 PNG. The icon:

Then add the icon line from the tables, and save it as `<name>.png`.

---

Wiring (Claude): split by shape into cells, trim, fit into 88 px, pad to 96 × 96, WebP at quality 0.86,
into `site/assets/recursion/life/<name>.webp`; add the names to `LIFE_ART` in ui/life.js.
