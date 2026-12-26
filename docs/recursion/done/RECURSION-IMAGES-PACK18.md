# RECURSION art pack 18: Grandma decorates for the holidays (2026-12-19)

Eric: "can generate art for holidays if needed too."

Since b1bbedc, Grandma's kitchen (ui/diorama.js, decorations in ui/holiday-art.js) is decorated for eleven
holidays (content/holidays.js): a garland along the top of her wall and one piece on the floor between her
table and her rocking chair. They are drawn in code with shapes; this pack paints them, like pack 17 painted
her keepsakes. The drawing stays as the fallback until a picture loads, and what moves stays drawn on top
(the tree's lights blinking, the pumpkins' glow, the flag waving, the menorah's flames, the sky effects).

**How to make it.** For each part, paste its quoted style block into ChatGPT first, then ask for each image in
its table, one at a time, pasting the style block again if the look drifts. Save each as the PNG filename
shown, zip them, and drop the zip in chat. Claude crops, converts to WebP, and wires them in. No real logos,
names, brands or text anywhere (no "Merry Christmas" banners or written numbers).

---

## Pack 18a: the floor pieces (11 images, transparent)

Style block (paste first):

> Game asset, a single object seen straight from the front (a flat side view, no perspective, no
> isometric angle), on a transparent background, clean painted illustration with soft shading,
> warm cozy palette (honey, cream, rust, sage) plus the holiday's own colors, lit warmly from a lamp on
> the left, the same style as a cozy indie game's props. No text, no logos, no people, no floor or shadow
> beyond a thin soft contact shadow. Square 512 × 512 PNG, the object centered, sitting on the bottom edge.
> It will be shown small (about 50 pixels tall), so keep the shapes bold and simple.

| file | prompt |
|---|---|
| h-christmas.png | A small decorated Christmas tree in a wooden stand, a gold star on top, a few round ornaments and a string of small colored lights, two wrapped presents at its foot (one red with a gold ribbon, one blue with a white ribbon) |
| h-hanukkah.png | A wrapped gift in blue paper with a white ribbon, and a small silver dreidel standing beside it |
| h-newyear.png | A cluster of five shiny party balloons (gold, silver, purple, pink) on strings tied to a small weight |
| h-lunar.png | A plum blossom branch in a red ceramic pot with a gold rim, pink blossoms along the dark branches |
| h-valentine.png | Three red roses in a tall pale pink glass vase, a small red paper heart leaning against it |
| h-stpat.png | A black cast-iron pot overflowing with gold coins, a small rainbow arcing down into it from the upper left |
| h-easter.png | A woven wicker basket with a handle, full of pastel painted eggs (pink, blue, yellow, lilac), two more eggs on the ground beside it |
| h-july4.png | A small striped red, white and blue flag (stars on a blue field, simplified) on a short silver flagpole, waving |
| h-halloween.png | Three carved jack-o'-lanterns, two side by side and a small one on top, glowing warm yellow from inside |
| h-diwali.png | A round colorful rangoli pattern on the floor (pink, yellow, green, orange, blue petals), seen slightly from above, with a small clay oil lamp burning at each side |
| h-thanksgiving.png | Two pumpkins (one deep orange, one pale gold) in front of a small bundled sheaf of dried corn stalks |

Wiring: `site/assets/recursion/room/h-<id>.webp`; ui/holiday-art.js `floor()` puts the picture where its
drawing stands (about 50 px tall, centred at W × 0.715) and keeps the moving bits drawn on top.

---

## Pack 18b: the garlands (11 images, transparent)

Style block (paste first):

> Game asset, a decorative garland hanging in one gentle swag from two points at the top corners, seen
> straight from the front, on a transparent background, clean painted illustration with soft shading,
> warm cozy palette plus the holiday's own colors, the same style as a cozy indie game's props. No text, no
> logos. Wide PNG, 1024 × 256, the two ends exactly at the top-left and top-right corners at the same height
> so copies placed side by side join into one long garland; the lowest point of the swag in the middle,
> about two thirds of the way down. Shown small (about 12 pixels tall), so keep it bold and simple.

| file | prompt |
|---|---|
| g-christmas.png | A fir garland with small round colored lights (red, green, gold, blue) along it and a red bow at each end |
| g-hanukkah.png | A string of small pennant flags alternating blue, white and gold |
| g-newyear.png | A string with small gold and silver stars and curling ribbon streamers hanging from it |
| g-lunar.png | A red cord with three small round red paper lanterns hanging from it, gold caps and tassels |
| g-valentine.png | A string of small red and pink paper hearts |
| g-stpat.png | A string of small green shamrocks |
| g-easter.png | A string of small pastel pennant flags (pink, blue, yellow, lilac) |
| g-july4.png | Red, white and blue bunting, pleated fan-style half-rounds along a string |
| g-halloween.png | A string of small orange and purple lights with tiny black paper bats between them |
| g-diwali.png | A string of small warm golden fairy lights and marigold flowers |
| g-thanksgiving.png | A string of small autumn leaves (rust, gold, deep red) |

Wiring: `site/assets/recursion/room/g-<id>.webp`; ui/holiday-art.js `garland()` tiles one swag per
70-ish pixels along the top of her wall, keeping the drawn lights' blinking on top for Christmas, Halloween
and Diwali.

The holiday charms for the chip (Santa hat, dreidel, and so on, content/shop.js) are drawn in the chip's own
vector style (ui/art.js) like the rest of its bling, and don't need pictures.
