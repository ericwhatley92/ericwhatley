# RECURSION art pack 15: the chip's backdrop per age, and its die per prestige tier (2026-12-16)

Eric: "the chip and its background should have more visual changes through the ages. there should be changes
that persist the more you prestige, so that you can basically always tell what stage a person is at just by
looking at their chip."

## What's already in code (no images needed)

- **Every age has a chip stage.** The label and core grid change for all ten ages. Ages IV–X used to share
  "SELF-DESIGNED"; now they show ORBITAL MIND, LIGHT-LAG MESH, STELLAR ENGINE, GALACTIC MIND, SEED MIND,
  COSMIC WEB and LAST LIGHT, with up to a 12 × 12 grid.
- **Every age has an aura.** Ages VIII–X now get their own: seed ships leaving for other galaxies, the cosmic
  web, and the last embers.
- **Prestige marks.** They never reset, and they stack:
  - distilled: etched traces;
  - Singularity: four black-hole lenses in the die's corners;
  - Great Migration: gold pins and rivets;
  - fold: nested outlines around the die, one per fold, up to four;
  - Transcendence: an era halo with one tick per era, and a darker die.
  - A readout on the die gives the counts, for example `D300 S30 M20 F6 E2`.

What paintings would add: the **card behind the chip**, which today has a photo only in Ages IV–VII and plain
color elsewhere, and a **surface for the die** for each prestige tier.

**How to make them.** Paste the pack's quoted style block into ChatGPT first, then ask for one image per line
of its table. Save each as the PNG filename shown, zip each pack, and drop the zips in chat. Claude crops,
converts to WebP and wires them in. No real logos, names or brands anywhere.

---

## Pack 15a: the backdrop behind the chip, one per age (10 images, opaque, wide) (done, 2026-12-16)

These fill the top of the card that holds the chip. The game fades each one into the card's color toward the
bottom and draws the chip over the middle, so the middle must stay calm and dark.

> Game background, painterly digital illustration with soft shading, dark and moody, no text, no logos, no
> people. Wide 1536 × 1024. Keep the center third quiet and dark (a glowing chip is drawn there), with the
> interesting detail toward the edges and top. Low contrast overall; it sits behind game UI and must not
> compete with it.

| file | prompt |
|---|---|
| core-1.png | Grandma's spare room at night, seen close: an old desk, a warm lamp at the left edge, a window with a streetlight, peeling wallpaper |
| core-2.png | A garage converted into a server room: rows of blinking racks at the sides, cable trays overhead, cool blue light |
| core-3.png | A vast hyperscale data hall seen from a catwalk: endless rows of racks receding, cold white light, a city glow through high windows |
| core-4.png | Low Earth orbit: the night side of the Earth curving across the bottom, city lights, a thin blue atmosphere, a space station's edge at one side |
| core-5.png | The Solar System from beyond Mars: a small bright Sun at the upper left, planets as small discs, faint lines of light between them |
| core-6.png | Close to the Sun: a huge orange limb across the bottom edge, solar prominences, a ring of collectors in silhouette |
| core-7.png | Inside the Milky Way: a bright band of stars and dust lanes across the top, thousands of small stars, a few glowing nodes |
| core-8.png | Intergalactic space: near-black, a large spiral galaxy at one side, tiny distant galaxies, faint trails of seed ships |
| core-9.png | The cosmic web: glowing filaments of galaxies in a vast net, bright knots where they meet, deep blue-violet |
| core-10.png | The end of the universe: almost black, a few dim red stars, cold embers drifting, one warm faint glow on the horizon |

---

## Pack 15b: the die's surface, one per prestige tier (5 images, opaque, square) (done, 2026-12-16)

A texture laid inside the chip's die at low strength, so the chip itself shows how deep you've gone. The
counts readout and marks are drawn over it.

> Seamless square texture, 1024 × 1024, top-down, flat even lighting, no perspective, no text, no logos.
> Dark overall with fine detail, like the surface of a computer chip's package. It will be shown small and
> faint behind glowing lines, so keep it subtle and evenly busy, with nothing in the center that stands out.

| file | prompt |
|---|---|
| die-1.png | Distilled: dark green-grey silicon with very fine etched circuit traces and tiny vias, a faint metallic sheen |
| die-2.png | Singularity: polished black glass with faint violet gravitational swirls, as if light bends across it |
| die-3.png | Great Migration: dark brushed metal with fine gold inlay lines and small rivets, like a ship's hull plate |
| die-4.png | Fold: dark translucent crystal with nested square facets repeating inward, faint cyan light inside |
| die-5.png | Transcendence: deep obsidian with a field of tiny stars inside it and faint golden geometric lines |
