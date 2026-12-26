# RECURSION: images to make next (2026-12-10)

**All in (2026-12-11).** Packs 8a, 8b, 5, 6 and 7 are converted (WebP: sprites and portraits 256 px,
textures 1024 × 512 in assets/recursion/tex/, the backdrop a 1200 × 276 strip) and wired in: the Age VIII
buildings and their backdrop; Sol's worlds as painted globes in the map's Solar System view, each world's
globe and the lab pane's sky; generated planets from the six kinds (turned, mirrored and tinted per
planet, a quarter of rocky ones hazy); the world cards' portraits. Kept below for the record.

Everything still to generate, in order of what helps most. Each pack is self-contained: paste its
quoted style block into ChatGPT first, then ask for one image per line of its table. Save each as the
PNG filename shown, zip each pack, and drop the zips in chat, the same as packs 1–4. Claude crops,
converts to WebP and wires them in.

Total: 27 images (5 for the new age, then 22 from art pass two).

---

## Pack 8a: Age VIII buildings (4 images, transparent)

The four new Intergalactic Age buildings. Until these exist they show as small icons in the Build tab.

> Game asset, a single building on a transparent background, isometric 3/4 view from the front-left,
> clean flat illustration with soft shading, limited palette, slightly toy-like proportions, no text,
> no logos, no people, no ground beyond a small shadow. Square 512 × 512 PNG, the building centered
> and touching the bottom third. Same style as the rest of the set.

| file | prompt |
|---|---|
| shipyard.png | A seed-ship yard floating in space: a ring of gantries holding three slim silver seed ships, blue engine glow |
| dmcollector.png | A dark-matter collector: nested translucent violet rings around a glowing purple core, faint swirling wisps |
| relay.png | A galactic relay: a tall grey mast with a curved dish on top, a bright gold beacon at its focus |
| voidstation.png | A void station: a dark compact lab hub with a long thin solar wing across the top, one violet window |

---

## Pack 8b: the backdrop between galaxies (1 image, opaque, wide)

Behind the Age VIII machines when you open one of their places on the map.

> Game background, flat clean illustration with soft shading, same style as an isometric building set,
> no text, no logos, no people, no machines in the foreground (the game draws its own machines in front).
> Wide 1536 × 1024, all the important detail in the middle horizontal third; the bottom third is an
> empty floor or ground in perspective.

| file | prompt |
|---|---|
| bg-deep.png | Intergalactic space: almost black, very few stars, three whole galaxies far off (a big golden spiral on the left, a small blue one, a pinkish smudge), a faint dark metal deck in front |

---

## Pack 5: Sol's planets and moons (10 images, texture maps, opaque)

Wrapped onto the turning globes in the Solar System view and each world's view.

> Seamless planet surface texture map for wrapping onto a 3D sphere: an equirectangular projection,
> exactly 2:1 (2048 × 1024; if only 1536 × 1024 is possible, that's fine). The left and right edges must
> join with no seam. Flat, even lighting with no shading, no shadows, no highlights, no terminator, no
> stars or space: only the surface, edge to edge. Clean painted illustration with soft detail, the same
> slightly stylized look as a cozy isometric game, readable when shrunk to a small ball. No text, no
> labels, no grid. Keep the top and bottom tenth plain (they pinch to the poles).

| file | prompt |
|---|---|
| tex-mercury.png | Mercury: grey-brown rock covered in overlapping craters of every size, bright ray streaks from a few young craters |
| tex-venus.png | Venus as seen from space: thick pale yellow-cream cloud bands swirling in broad V-shaped chevrons, no surface visible |
| tex-moon.png | Earth's Moon: light grey highlands full of craters, darker smooth grey seas (maria) |
| tex-mars.png | Mars: rusty orange-red desert, darker basalt patches, a long canyon system, a few huge volcanoes, white polar caps in the top and bottom tenth |
| tex-jupiter.png | Jupiter: horizontal bands of cream, tan, brown and rust with turbulent swirls at the band edges, one large oval red storm |
| tex-saturn.png | Saturn: soft horizontal bands of pale gold and butterscotch, calmer and more muted than Jupiter (no rings) |
| tex-uranus.png | Uranus: almost featureless pale cyan with very faint horizontal banding |
| tex-neptune.png | Neptune: deep blue with faint bands, a dark oval storm and a few streaks of bright white cloud |
| tex-europa.png | Europa: cream-white ice crossed by a web of long reddish-brown crack lines, a few mottled rusty patches |
| tex-titan.png | Titan as seen from space: smooth hazy orange-amber atmosphere, very soft darker band near one pole, no surface visible |

---

## Pack 6: generated planets (8 images, texture maps, opaque)

One per kind of planet in other star systems; the game turns, tints and mirrors each per planet.

> Seamless planet surface texture map for wrapping onto a 3D sphere: an equirectangular projection,
> exactly 2:1 (2048 × 1024; if only 1536 × 1024 is possible, that's fine). The left and right edges must
> join with no seam. Flat, even lighting with no shading, no shadows, no highlights, no terminator, no
> stars or space: only the surface, edge to edge. Clean painted illustration with soft detail, the same
> slightly stylized look as a cozy isometric game, readable when shrunk to a small ball. No text, no
> labels, no grid. Keep the top and bottom tenth plain (they pinch to the poles). An imaginary planet,
> not one in our solar system.

| file | prompt |
|---|---|
| tex-g-rocky.png | A barren rocky planet: grey and slate stone, craters, long cliffs and a few dark lava plains |
| tex-g-desert.png | A desert planet: sand seas in ochre and tan, dune fields, dry riverbeds, a few rocky mesas |
| tex-g-ocean.png | An ocean planet with a few green and tan continents and island chains, shallow turquoise shelves, white ice caps in the top and bottom tenth |
| tex-g-ice.png | An ice planet: white and pale blue ice sheets, glacier flow lines, deep blue crevasse cracks |
| tex-g-lava.png | A lava planet: black cooled crust cracked by glowing orange-red rivers and lakes of lava |
| tex-g-gas.png | A gas giant: broad horizontal bands in warm amber, coral and cream with swirls and two small storms |
| tex-g-icegiant.png | An ice giant: horizontal bands in teal and soft blue, gentle swirls, one dark storm |
| tex-g-haze.png | A hazy planet wrapped in a thick violet-grey atmosphere with faint soft bands, no surface visible |

---

## Pack 7: world portraits (4 images, transparent, small)

The Age V world cards (Mercury, Mars, Europa, Titan) in the Build tab.

> Game asset, a single planet or moon seen whole from space on a transparent background, lit from the
> upper left with a soft shadowed right side, clean flat illustration with soft shading, limited
> palette, the same cozy style as an isometric game's icons. No text, no stars, no background. Square
> 512 × 512 PNG, the ball centered and filling about 85% of the width.

| file | prompt |
|---|---|
| world-mercury.png | Mercury, grey and cratered, with a tiny glinting solar-panel field on the day side |
| world-mars.png | Mars, rusty red with a white polar cap and a small glowing dome colony |
| world-europa.png | Europa, white ice with red-brown cracks and a small drill rig on the surface |
| world-titan.png | Titan, hazy orange with a faint darker methane sea showing through |
