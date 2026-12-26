# RECURSION art pack 17: Grandma's last hand-drawn things, and two outdoor backdrops (2026-12-19)

Eric: "there are still manually drawn things in grandma's house, want art for those" and "the little thing
with the buildings, sometimes has a background of grandma's house and of a room - doesn't make sense."

Grandma's kitchen (ui/diorama.js `kitchen()`) is painted already: wall, floor, stove, counter, shelf, window,
clock, radio, table, rocking chair, fridge and Grandma herself (pack LAB, `assets/recursion/room/k-*`). These
are still drawn with boxes and dots in code: the telescope, the cookie jar, the trophies on the shelf, the jar
of sunlight, the photos on the wall, the plate of cookies, the cup of tea, the note she leaves, the tray of
cookies when the oven opens, the cuckoo, the postcard from Mars and the age magnets on the fridge. Pack 17a
paints them.

The strip under the chip (the "diorama") puts a painted backdrop behind the skyline. Ages I and II used the
bedroom (`strip-room`) and the garage-server-room (`strip-garage`), both indoor pictures, behind an outdoor
row of data centers and power plants. Since 2026-12-19 they use the city backdrop until pack 17b gives them their
own outdoor ones.

**How to make it.** For each part, paste its quoted style block into ChatGPT first, then ask for each image in
its table, one at a time, pasting the style block again if the look drifts. Save each as the PNG filename
shown, zip them, and drop the zip in chat. Claude crops, converts to WebP, and wires them in. No real logos,
names, brands or text anywhere (the postcard and the note are blank of writing).

---

## Pack 17a: Grandma's kitchen props (21 images, transparent)

Style block (paste first):

> Game asset, a single object seen straight from the front (a flat side view, no perspective, no
> isometric angle), on a transparent background, clean painted illustration with soft shading,
> warm cozy palette (honey, cream, rust, sage), lit warmly from a lamp on the left, the same style
> as a cozy indie game's props. No text, no logos, no people unless asked, no floor or shadow beyond
> a thin soft contact shadow. Square 512 × 512 PNG, the object centered, sitting on the bottom edge.
> It will be shown very small (about 20 pixels tall), so keep the shapes bold and simple.

| file | prompt |
|---|---|
| k-telescope.png | A small brass telescope on a wooden tripod, pointed up to the right, the kind a grandparent keeps by the window |
| k-cookiejar.png | A round ceramic cookie jar, cream with a painted sage band, a rust-colored lid with a knob, a cookie peeking out from under the lid |
| k-trophy.png | One small gold trophy cup with two handles on a short wooden base, plain (no engraving) |
| k-sunjar.png | A glass mason jar with a metal lid, glowing from inside with warm golden sunlight like a captured little sun, soft light spilling out around it |
| k-plate.png | A white plate seen from the side with a small stack of chocolate chip cookies on it |
| k-tea.png | A cream china teacup on a saucer with a thin curl of steam rising |
| k-note.png | A small folded paper note propped up like a tent card, blank, slightly handwritten-looking smudges but no readable writing |
| k-tray.png | A metal baking tray seen from the front edge, five golden cookies on it, faint steam |
| k-cuckoo.png | A tiny wooden cuckoo bird popping out mid-call, wings slightly open, beak open |
| k-postcard.png | A small postcard pinned at a slight angle, its picture side showing a red Martian landscape with a dome, no text |
| k-magnet.png | A single round fridge magnet, a plain colored button shape with a soft highlight, pale grey (the game tints it per age) |

Photos on the wall, one for every age reached (small framed pictures in a row). Same style block, plus:

> A small picture frame, simple wood, hanging on a nail, square-ish, the photo inside fills the frame.
> The photo inside is a warm, slightly faded snapshot.

| file | the photo shows |
|---|---|
| k-photo-1.png | An old laptop glowing on a desk in a dim bedroom |
| k-photo-2.png | A suburban garage full of blinking server racks at night |
| k-photo-3.png | A city skyline at dusk with huge data center buildings |
| k-photo-4.png | The Earth from orbit with a thin glowing ring of stations around it |
| k-photo-5.png | Domes on the red plains of Mars under a pale sky |
| k-photo-6.png | The Sun wrapped in a lacy shell of thousands of mirrors |
| k-photo-7.png | A spiral galaxy, its arms sprinkled with tiny lights |
| k-photo-8.png | A small ship with a glowing sail heading toward a distant galaxy |
| k-photo-9.png | A glowing web of filaments and knots of galaxies in the dark |
| k-photo-10.png | A nearly dark universe, a few dim red stars, one warm window far away |

## Pack 17b: outdoor backdrops for Ages I and II (2 images, opaque, wide)

Style block (paste first):

> Game background, flat clean illustration with soft shading, same style as an isometric building set,
> no text, no logos, no people, no machines in the foreground (the game draws its own in front). Wide
> 1536 × 1024. All the important detail in a thin horizontal band across the middle third, as if the
> picture will be cropped to a long letterbox strip; the bottom of that band is a flat ground line.
> Night, deep blue sky, a few stars.

| file | prompt |
|---|---|
| strip-town.png | The edge of a small quiet town at night, seen from an empty lot: low houses with a few warm windows far off, power lines on wooden poles, a water tower, a dark grassy ground line along the bottom of the band |
| strip-works.png | An industrial park on the outskirts at dusk turning to night: long low warehouses, cooling towers and a few cranes in the distance, rows of security lights, a substation's lattice towers, a flat concrete ground line along the bottom of the band |

---

## Wiring (Claude, once the images are in)

- WebP into `site/assets/recursion/room/` (17a) and `site/assets/recursion/scenes/` (17b), trimmed and
  resized like the other `k-*` and `strip-*` files.
- ui/diorama.js `kitchen()`: draw each painted prop where its box-and-dot version is now, keeping the
  fallback: telescope (top ≥ 4), cookie jar (shop cosmetic `jar`), a trophy per ten achievements on the
  shelf, the sun jar (top ≥ 6), a photo per age reached (`k-photo-N`), plate and tea on the table, the note
  during a visit, the tray when the oven opens, the cuckoo on the hour, the postcard (top ≥ 5) and a
  tinted magnet per age on the fridge.
- ui/diorama.js `STRIPS`: Ages I and II become `town` and `works` (now `city`).
