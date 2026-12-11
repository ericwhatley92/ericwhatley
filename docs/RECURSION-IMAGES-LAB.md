# RECURSION: art for Grandma's house and the live lab pane (2026-12-11)

Eric: "is there any generated art we can create for grandma's house and the live lab pane? I like
that the planets are incorporated in, but wondering if we can make it more than what it is."

**All in (2026-12-11).** Packs 9, 10 and 11 are converted (props cropped to their shape, at most 384 px, in
assets/recursion/room/; wall and floor tiles 512 px; horizons 2048 × 512 as scenes/hz-*.webp) and drawn in
ui/diorama.js, each where its drawing stood, with the animation on top (screens, the oven's glow and tray,
clock hands, blinking racks, the breathing cat, the rocking chair). Kept below for the record.

## How it would fit

The lab pane (the strip under the chip) is a small side-on stage, 120 units tall and as wide as
the screen. It shows three scenes: Grandma's spare room (Age I), the night skyline (from the first
data center on), and Grandma's kitchen (the house button). Each is made of small clickable props the
code lays out across whatever width the pane has, many of them animated (the bulb swings, the clock
ticks, the oven opens, screens flicker).

So the art is **side-view props on transparent backgrounds**, not one wide painting: each prop is
drawn where it stands now, the animation stays drawn on top (clock hands, glows, screens, steam), and
every prop keeps its drawn fallback until its image loads. A tileable wall strip goes behind each room.

**Important:** these are **flat side views** (straight-on, like a theater set), not the isometric
3/4 view of the building sprites. The scene is a side-on stage, and isometric props would sit wrong
on its flat floor.

Order of value: pack 9 (the kitchen) first, then 10 (the spare room), then 11 (the skyline).

---

## Pack 9: Grandma's kitchen (12 images, transparent)

> Game asset, a single object seen straight from the front (a flat side view, no perspective, no
> isometric angle), on a transparent background, clean painted illustration with soft shading,
> warm cozy palette (honey, cream, rust, sage), lit warmly from a lamp on the left, the same style
> as a cozy indie game's props. No text, no logos, no people unless asked, no floor or shadow beyond
> a thin soft contact shadow. Square 512 × 512 PNG, the object centered, sitting on the bottom edge.

| file | prompt |
|---|---|
| k-wall.png | A strip of kitchen wall to repeat side by side: faded cream wallpaper with small sage flowers above, warm wood wainscoting below, edges that join seamlessly left to right, filling the whole square, opaque (no transparency) |
| k-floor.png | A strip of kitchen floor to repeat side by side: old checkered linoleum in rust and cream seen from the front edge, edges that join seamlessly, filling the whole square, opaque |
| k-oven.png | An old enamel kitchen stove and oven, cream with chrome trim, four burners, a small window in the oven door, the door closed |
| k-counter.png | A wooden kitchen counter with two cupboard doors, a few canisters and a wooden spoon in a jar on top |
| k-shelf.png | A short wooden wall shelf with mismatched jars, a teapot and a cookbook |
| k-window.png | A small kitchen window with a wooden frame and gingham curtains tied back, the glass fully transparent so the night sky behind shows through |
| k-clock.png | A round wooden wall clock with a cream face and plain tick marks, **no hands** (the game draws them) |
| k-radio.png | A small vintage tabletop radio, wood case, cloth speaker, two knobs |
| k-table.png | A small round kitchen table with a lace tablecloth, nothing on it |
| k-chair.png | A wooden rocking chair with a knitted blanket over the back |
| k-fridge.png | A rounded retro refrigerator, mint green, a few magnets and a child's crayon drawing on the door |
| k-grandma.png | Grandma, standing, seen from the side facing right: a kind older woman, grey hair in a bun, round glasses, a floral dress and an apron, holding a plate of cookies out in front of her |

---

## Pack 10: Grandma's spare room, where the lab began (8 images, transparent)

Same style block as pack 9, but replace "warm cozy palette (honey, cream, rust, sage)" with "dim,
slightly run-down palette (faded teal, brown, grey) with warm light from one bare bulb".

| file | prompt |
|---|---|
| r-wall.png | A strip of old bedroom wall to repeat side by side: faded teal wallpaper, peeling in one spot, a brown skirting board, edges that join seamlessly left to right, filling the whole square, opaque |
| r-desk.png | A long plain wooden desk, a bit scratched, nothing on it |
| r-oldlaptop.png | A very old, thick beige laptop, open, the screen dark (the game draws the glow), a sticky note on the lid's edge |
| r-laptop.png | A modern gaming laptop, open, black with a hint of RGB light along the keyboard, the screen dark |
| r-tower.png | A tall black desktop tower PC with a mesh front, one small blue power light |
| r-rack.png | A tall black server rack, front view, rows of servers with tiny green and blue lights, a messy tangle of cables at the bottom |
| r-window.png | A small square window with a plain wooden frame and a thin worn curtain, the glass fully transparent |
| r-cat.png | A ginger cat curled up asleep, seen from the side |

---

## Pack 11: the skyline's horizon (3 images, opaque, wide)

Behind the building silhouettes outside (they stay drawn, so they can light up and animate): a
far horizon that repeats side to side and changes with the ages.

> Game background, a wide night horizon seen from the ground, flat painted illustration with soft
> shading, deep blue night palette, the same cozy style as an indie game. It must repeat seamlessly
> left to right. The bottom quarter is plain dark ground (the game draws buildings over it); the
> horizon line sits about 70% down; above it, sky. No text, no logos, no people, no foreground
> buildings. Wide 2048 × 512 PNG.

| file | prompt |
|---|---|
| h-city.png | A far-off city skyline at night along the horizon, tiny lit windows, a faint orange glow over it, a few stars |
| h-orbit.png | The same horizon, but the sky above is crossed by the faint arc of a huge ring around the Earth catching sunlight, and a rocket trail rising |
| h-stars.png | The same horizon, but the sky is full of stars and the Milky Way, with a faint golden glow on the left as if a sun were wrapped in a shell of machines |

---

When a pack is ready, zip it and drop it in chat. Claude converts it (WebP), lines each prop up with the
spot it's drawn at now, keeps the animation drawn on top, and keeps the drawn version as the fallback.
