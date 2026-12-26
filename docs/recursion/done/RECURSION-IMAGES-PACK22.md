# RECURSION art pack 22: Shop thumbnails for every look (2026-12-22)

Eric: "ok do that" (painted Shop thumbnails, so you can see what a look is before you spend sprinkles on it).

Every look in the Shop gets a small painted picture: 45 in all, on **5 sheets of 9**. The game puts each one
in a frame of its rarity's color (grey, green, blue, purple, glowing gold; holiday charms amber), so the
pictures need **no frame, no background and no ring**. Until a picture arrives, the Shop shows the look's color
or a glyph in that frame.

The chip pieces are pictured **on their own, not on a chip**: just the crown, just the bow tie. Skins (a
color for the whole game) are pictured as an object in that color.

**How to make them.** For each sheet: paste the style block, then that sheet's table, in one message. Save the
results as `looks-sheet-1.png` … `looks-sheet-5.png`, zip them (or drop the PNGs in chat). Claude cuts each
sheet into its 9 pictures, converts them to 96 × 96 WebP in `site/assets/recursion/looks/`, and lists them in
`LOOK_ART` in ui/render.js. If one comes out wrong, use its ready-made prompt at the bottom and save it as
`<name>.png`.

No real logos, brands, people's faces, or readable text or numbers anywhere.

---

## The style block (paste first, every sheet)

> Game shop item icons, a 3 × 3 sprite sheet on a transparent background: 9 separate icons in a square
> grid of equal cells, each icon centered in its cell with clear empty space around it, nothing crossing
> into the next cell, no grid lines, no borders or frames, no background tiles. Bold, chunky painted icon
> style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit
> from the upper left, rich saturated colors. Each icon must read clearly at 44 × 44 pixels: one main
> object, little detail. No text, letters, numbers or logos. 1024 × 1024 PNG.

Then ask for "a 3 × 3 sprite sheet, 9 separate icons, in this order, left to right and top to bottom".

## Sheet 1: `looks-sheet-1.png` (Common, Uncommon)

| # | name | icon |
|---|---|---|
| 1 | sticker | A puffy pink heart-shaped sticker with a white border, one corner peeling up |
| 2 | googly | A pair of big googly eyes, white with black pupils looking sideways |
| 3 | jar | A round glass cookie jar with a cork lid, full of golden chocolate-chip cookies |
| 4 | terminal | A chunky old computer monitor with a black screen glowing bright phosphor green (lines and a blinking block cursor, no readable text) |
| 5 | pins | A row of shiny gold-plated electrical connector pins, gleaming |
| 6 | rgb | A glowing rounded square outline whose edge shifts through rainbow colors, red to blue to green |
| 7 | shades | Black pixel-art "deal with it" sunglasses, blocky and stepped, with white pixel shine |
| 8 | cat | A plump orange tabby cat curled up asleep, tail over its nose |
| 9 | beige | A boxy beige 1990s desktop computer tower with a floppy slot and a round power button |

## Sheet 2: `looks-sheet-2.png` (Uncommon, Rare)

| # | name | icon |
|---|---|---|
| 1 | crown | A small gold crown with three points, set with one red and two blue gems |
| 2 | chocdie | A square computer chip baked like a cookie: golden-brown dough with chocolate chips |
| 3 | halo | A glowing golden halo ring, floating, with a soft light around it |
| 4 | partyhat | A pink cone party hat with yellow stripes, blue dots and a yellow pompom on top |
| 5 | flames | Hot-rod racing flames, orange and yellow, streaking to the side |
| 6 | vapor | A pink and cyan vaporwave sunset: a striped half sun over a glowing grid, one palm tree |
| 7 | neon | A glowing pink neon sign shaped like a little open storefront arch with a heart (no letters) |
| 8 | diamonds | Four small brilliant-cut diamonds, sparkling, arranged in a square |
| 9 | bowtie | A red bow tie with pale pink polka dots |

## Sheet 3: `looks-sheet-3.png` (Rare, Epic)

| # | name | icon |
|---|---|---|
| 1 | cookie | A square computer chip in warm chocolate-brown, its surface dotted like a chocolate-chip cookie |
| 2 | heirloom | A soft rose-pink crocheted doily, round and lacy, folded at one edge |
| 3 | mustache | A big distinguished chestnut-brown handlebar mustache with curled tips |
| 4 | beanie | A propeller beanie: blue, red, yellow and green panels with a two-blade propeller on top |
| 5 | ringlet | A tilted golden planetary ring, like Saturn's, with nothing in the middle |
| 6 | gold | A computer chip plated in shiny gold, reflecting light |
| 7 | moonlet | A small grey cratered moon with a faint dotted orbit line curving around it |
| 8 | cape | A flowing red superhero cape, billowing to one side |
| 9 | monocle | A round gold monocle with a glass lens catching the light and a little gold chain |

## Sheet 4: `looks-sheet-4.png` (Epic, Legendary, and the ultra-rare one)

| # | name | icon |
|---|---|---|
| 1 | aurora | A ribbon of aurora light, glowing mint green fading to violet, curling across a small dark sky |
| 2 | wings | A pair of white feathered angel wings, spread wide |
| 3 | laurel | A golden laurel wreath, two leafy branches curving to meet at the top |
| 4 | starcrown | A crown made only of seven bright golden stars in an arc, glowing |
| 5 | pocketbh | A tiny black hole: a black sphere with a bright orange glowing disk around it, light bending |
| 6 | cookieorbit | Three small chocolate-chip cookies circling on one glowing orbit path |
| 7 | infinity | A glowing cyan infinity loop, bright like neon, with a faint trail running down from its middle. Make this one look special and rare: extra glow, a few tiny sparkles |
| 8 | santahat | A red Santa hat with a white fur trim and a white pompom, a little too big |
| 9 | dreidel | A blue spinning top dreidel with a silver handle |

## Sheet 5: `looks-sheet-5.png` (holiday charms)

| # | name | icon |
|---|---|---|
| 1 | nyglasses | Gold star-shaped party glasses, sparkly |
| 2 | lantern | A round red paper lantern with a gold top and a gold tassel, glowing warmly |
| 3 | arrowheart | A red heart pierced by a gold cupid's arrow |
| 4 | shamrock | A green three-leaf shamrock pin |
| 5 | bunnyears | White bunny ears with soft pink insides, on a thin headband |
| 6 | sparkler | A lit sparkler stick throwing off golden sparks |
| 7 | jackolantern | A carved orange jack-o'-lantern with a friendly smile, glowing yellow inside |
| 8 | diya | A small clay oil lamp (diya) with a bright flame |
| 9 | leafwreath | A small cluster of autumn leaves in red, orange and gold |

---

## Redoing one picture (only if one comes out wrong)

Copy this, then add the icon line from the tables above at the end, all in one message:

> A single game shop item icon on a transparent background, centered with clear empty space around it, no
> border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental
> game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated
> colors. It must read clearly at 44 × 44 pixels: one main object, little detail. No text, letters, numbers
> or logos. 1024 × 1024 PNG. The icon:

Example for the bow tie, the whole message:

> A single game shop item icon on a transparent background, centered with clear empty space around it, no
> border, frame, ring or background tile. Bold, chunky painted icon style like a cozy indie incremental
> game: thick dark outline, simple readable shapes, soft shading lit from the upper left, rich saturated
> colors. It must read clearly at 44 × 44 pixels: one main object, little detail. No text, letters, numbers
> or logos. 1024 × 1024 PNG. The icon: A red bow tie with pale pink polka dots.

Save it as `bowtie.png`.

---

Wiring (Claude): zero alpha ≤ 24; split each sheet into its separate shapes and give each shape to the cell
its center falls in (icons that touch a cell edge stay whole), trim, fit into 88 px, pad to 96 × 96, WebP at
quality 0.86, into `site/assets/recursion/looks/<name>.webp`; then add the names to `LOOK_ART` in ui/render.js.
