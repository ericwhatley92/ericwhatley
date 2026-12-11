# RECURSION: art for the map's regions (2026-12-11)

Eric: "is there any way to make the images in the regions not look so... like it was done in paint? are
there other images we can generate (like maybe generate a bunch of themed tiles?)"

**All in (2026-12-11):** pack 12 is wired into `ui/map.js` (`drawRegion`): painted ground per land kind, roads that grow around the plots you build on, old tracks through wild regions (through the scroll's crossing when one lies there), stone pads under plots (colony pads on other worlds), the scroll as a picture, and a seeded scatter that keeps clear of roads, plots and the scroll. Files: `site/assets/recursion/region/`.

## What looks wrong now, and the fix

A region (zoom into Earth, then into a region) is a 7 × 5 grid of plots. Today its ground is a soft
noise enlarged into 20-pixel blocks, the roads are flat grey lines, and each building stands on a dark
square. Only the building and landmark pictures are painted.

The fix is **painted ground that repeats seamlessly** (one per kind of land), **road pieces** that join up,
a **foundation pad** for each building plot, and a little **scatter** (rocks, shrubs, ice chunks) the code
sprinkles by seed, so no two regions look alike. The building and landmark pictures stay as they are.

There are eight kinds of land: green and desert and ice on Earth, red on Mars, grey on Mercury (and rocky
planets), haze on Titan, lava, and gas (cloud tops on gas giants).

Order of value: pack 12a (ground), then 12b (roads, pads and scroll), then 12c (scatter).

---

## Pack 12a: ground (8 images, opaque, seamless)

> Game texture, the ground seen straight from above (top-down, no perspective, no horizon), painted
> illustration with soft natural shading, gentle detail at a small scale, the same cozy painterly style as
> an indie strategy game's map. It must tile seamlessly in both directions: the left edge continues into
> the right edge and the top into the bottom, with no visible seam and no single feature large enough to
> show a repeat. Even lighting, no shadows from tall objects, no objects, no roads, no buildings, no
> text, no people. Square 1024 × 1024 PNG.

| file | prompt |
|---|---|
| g-green.png | Temperate grassland: short grass in a few greens, small patches of clover and bare earth, a few tiny wildflowers |
| g-desert.png | Sandy desert: fine ripples of warm golden sand, a few small pebbles and dry cracked patches |
| g-ice.png | Polar ground: packed snow and blue-white ice, faint wind ripples, a few small cracks |
| g-red.png | The surface of Mars: rusty red dust and small dark rocks, faint wind streaks |
| g-grey.png | An airless rocky world like Mercury: grey regolith dust with many tiny craters and scattered pebbles |
| g-haze.png | The surface of Titan: dim orange-brown sandy ground with darker damp patches, under a hazy light |
| g-lava.png | A volcanic world: black cooled lava rock with thin glowing orange cracks |
| g-gas.png | The cloud tops of a gas giant seen from just above: soft swirling cream and tan cloud bands |

---

## Pack 12b: roads, plots and the scroll (6 images, transparent)

Same style block as 12a, but replace "It must tile seamlessly... show a repeat." with "On a transparent
background." and "Square 1024 × 1024 PNG" with "Square 512 × 512 PNG".

| file | prompt |
|---|---|
| road-h.png | A straight stretch of narrow paved road running left to right across the whole square, edge to edge, worn grey asphalt with faded dashed center line and dusty edges, everything above and below it transparent; the left and right ends must line up so copies join seamlessly |
| road-x.png | A crossroads of the same narrow paved road: one road left to right and one top to bottom, crossing in the middle, each reaching the edges of the square; the rest transparent |
| track-h.png | A straight dirt track running left to right across the whole square, two wheel ruts with a strip of sparse grass between, edges soft, everything else transparent; the ends line up so copies join |
| pad.png | A square concrete foundation pad seen from above, slightly weathered, with a thin curb around its edge and a few faint markings, filling most of the square, transparent around it |
| pad-colony.png | A square landing pad for a space colony seen from above, light grey composite panels with a thin yellow edge stripe and small corner lights, transparent around it |
| scroll.png | An old rolled parchment scroll tied with a faded red ribbon, half buried in a little mound of earth, a faint warm glow around it, seen from slightly above (the same three-quarter view as the landmark pictures), transparent background |

---

## Pack 12c: scatter (12 images, transparent, small)

Little things the code scatters across a region's ground by seed (a few dozen per region, small).
Same style block as 12b, at 256 × 256, each a single small object seen straight from above.

| file | prompt |
|---|---|
| s-bush.png | A round green shrub |
| s-tree.png | A single leafy tree seen from directly above, its round crown |
| s-flowers.png | A small cluster of wildflowers in the grass |
| s-rocks.png | Two or three grey stones |
| s-cactus.png | A small desert cactus seen from above |
| s-drygrass.png | A tuft of dry desert grass |
| s-icechunk.png | A chunk of blue-white ice |
| s-snowdrift.png | A small soft snowdrift |
| s-redrock.png | A rust-red Martian boulder |
| s-crater.png | A small impact crater in grey dust |
| s-ember.png | A crack in black rock glowing orange |
| s-methane.png | A small dark puddle of liquid methane on orange ground |

---

When a pack is ready, zip it and drop it in chat. Claude converts it (WebP), lays the ground and roads
under the plots, and keeps today's drawing as the fallback until each picture loads.
