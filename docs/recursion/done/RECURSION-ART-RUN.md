# RECURSION: where painted art would help (art run, 2026-12-10)

The 36 building sprites (docs/recursion/done/RECURSION-SPRITES.md) worked: one style block plus a line per image gave a
consistent set. This is a pass over every visual in the game, ranked by how much painted art would add.
Drop a finished set in a zip with the file names below; Claude shrinks them (WebP, about 15–20 KB each),
self-hosts them and wires them in. Everything keeps a drawn fallback, so any set can come in any order.

## The survey

| # | Where | Drawn today | Painted art? | Count |
|---|---|---|---|---|
| 1 | Map plots: Grandma's house, the Mars landing site | simple canvas shapes, now out of place beside the painted buildings | **Yes, first** | 2 |
| 2 | Map landmarks in every region (towns, lakes, craters, storms…) | flat canvas shapes | **Yes** | 18 |
| 3 | Facility interiors: the backdrop behind the machines | canvas gradients and boxes | **Yes**, the biggest visual gain after #1–2 | 14 |
| 4 | Build list: one icon per building | game-icons.net silhouettes | **Reuse the 36 sprites**, no new images | 0 |
| 5 | Map discoveries (the teapot, the Library of Babel…) | emoji | Yes, small | 12 |
| 6 | The simulation descent (galaxy → desk) | canvas | Yes, later | 6 |
| 7 | The scene under the chip (diorama) | animated canvas pieces that react to clicks | Reuse sprites for the still pieces only; the animation stays drawn | 0 |
| 8 | Age skies behind the core card | one NASA photo for Ages IV–VII, nothing before | Maybe: one wide painting per age | 7 |
| — | Planets, galaxies, the Universe, the chip, the specialization trees, the side gutters | procedural or SVG | **No**: they turn, grow or are generated from the seed; paintings would freeze them | — |
| — | Orbit and the Moon backdrops | NASA photos (Blue Marble, Earthset) | **No**: real photos beat paintings there | — |

## Pack 1: the plot pieces (2 images, transparent) (done, 2026-12-10)

Paste the style block from docs/recursion/done/RECURSION-SPRITES.md first, then:

| file | prompt |
|---|---|
| house.png | Grandma's small cottage: red roof, warm lit windows, a little garden, a satellite dish added later |
| landing.png | A first Mars landing site: a glass habitat dome, a lander on legs, a small flag, red ground |

## Pack 2: landmarks (18 images, transparent) (done, 2026-12-10)

Same style block, but replace its first line with: *"Game asset, a single natural or abandoned landmark
(no buildings of ours) on a transparent background, isometric 3/4 view…"*

| file | prompt |
|---|---|
| lm-town.png | A small town: a dozen houses, a church spire, lit windows |
| lm-oasis.png | A desert oasis town: palms, a well, a market, a cell tower |
| lm-lake.png | A blue lake with reeds and a little jetty |
| lm-methane.png | A dark orange methane lake under haze, smooth as oil |
| lm-forest.png | A clump of old trees, a forest |
| lm-ruins.png | Old stone ruins, broken columns, overgrown |
| lm-sandruins.png | A city's ruins half-buried in sand |
| lm-hills.png | Rolling green hills |
| lm-dunes.png | Sand dunes |
| lm-reddunes.png | Red Martian dunes |
| lm-mesa.png | A layered red-rock mesa |
| lm-station.png | A tiny polar research station with a weather balloon |
| lm-glacier.png | A glacier tongue, blue-white ice |
| lm-crater.png | An impact crater in grey rock |
| lm-lander.png | An old dusty Mars lander with solar panels |
| lm-caldera.png | A glowing volcanic caldera |
| lm-lavafield.png | A black lava field, cracks glowing |
| lm-storm.png | A cloud-top storm vortex, seen from above (a gas giant) |

## Pack 3: facility backdrops (14 images, opaque, wide) (done, 2026-12-10)

These sit behind the machines, in a band about 4.3 times wider than tall, so ask for wide images and keep
the interest in the middle third of the height. Style block for this pack:

> Game background, flat clean illustration with soft shading, same style as an isometric building set,
> no text, no logos, no people, no machines in the foreground (the game draws its own machines in front).
> Wide 1536 × 1024, all the important detail in the middle horizontal third; the bottom third is an
> empty floor or ground in perspective.

| file | prompt |
|---|---|
| bg-kitchen.png | Grandma's kitchen: window, shelves, a clock, warm light, a wooden floor |
| bg-room.png | A teenager's gaming room at night: posters, RGB light strips, a dark floor |
| bg-hall.png | A server hall: rows of racks going back, ceiling lights, cable trays, a dark floor |
| bg-clean.png | A chip fab clean room: yellow light, white walls, robot tool bays, a pale floor |
| bg-works.png | A factory interior: sawtooth roof, glowing furnace light, a concrete floor |
| bg-city.png | A city skyline at dusk, lit windows, terraces with gardens, a plaza in front |
| bg-field.png | An open field under a blue sky with clouds, green grass, distant hills |
| bg-belt.png | The asteroid belt: tumbling rocks against black space and stars |
| bg-mars.png | A Martian plain: butterscotch sky, red rocks, a tiny Phobos |
| bg-mercury.png | Mercury's surface: a huge white Sun low on the horizon, black sky, grey rock |
| bg-europa.png | Europa's ice: cracked white plain, Jupiter huge in a black sky |
| bg-titan.png | Titan: orange haze, dunes, Saturn faint through the clouds |
| bg-sun.png | Close to the Sun: a wall of golden plasma, loops of fire, black space |
| bg-hole.png | A black hole with an orange accretion disk, bent starlight around it |

(The simulation void stays drawn: its whole point is the little universes in boxes.)

## Pack 4: discoveries (12 images, transparent, small) (done, 2026-12-10)

Copy everything in this box into ChatGPT, then ask for one image per line:

> Game asset, a single object on a transparent background, isometric 3/4 view from the front-left,
> clean flat illustration with soft shading, limited palette, slightly toy-like proportions, no text,
> no logos, no people, no ground beyond a small shadow. Square 512 × 512 PNG, the object centered and
> touching the bottom third. Same style as the rest of the set.

| file | prompt |
|---|---|
| disc-m_hello.png | An old green-screen terminal blinking a cursor |
| disc-m_dev.png | A dusty dev server under a desk, a README taped to it |
| disc-m_observer.png | A satellite shaped like a watchful eye |
| disc-m_teapot.png | A china teapot floating in space |
| disc-m_lasthuman.png | A lone tent and campfire on a dark plain |
| disc-m_answer.png | A radio dish receiving a signal |
| disc-m_paperclip.png | A paperclip the size of a moon |
| disc-m_filter.png | A ruined alien outpost |
| disc-m_babel.png | Endless hexagonal library rooms |
| disc-m_cookie.png | One giant, slightly overbaked cookie |
| disc-m_fermi.png | A radio dish under stars, listening |
| disc-m_always.png | An old laptop on a kitchen table, its screen glowing |

## No new images needed

**#4, build list icons:** the 36 sprites can replace the silhouettes in the Build tab as small
thumbnails. Pure code; can be done any time.

# Pass two (2026-12-10): planets, worlds, and reusing what's here

Eric: "the planets could also probably use images. do another pass looking for places that can use art."
Packs 1–4 are in. Pass one said no to planets because they turn; that's wrong. Globes are drawn
from a flat texture map wrapped onto a sphere (ui/globe.js, the same way Earth's NASA photo is
shown), so a **painted texture map** turns, lights and clouds over exactly like the procedural one.

| # | Where | Drawn today | Painted art? | Count |
|---|---|---|---|---|
| 9 | Sol's planets and moons: the System view and each world's globe | procedural noise in two colors | **Yes, first**: texture maps | 10 |
| 10 | Generated planets in other star systems | procedural, one look per kind | **Yes**: one map per kind, varied per planet by your seed (turned, tinted, mirrored) | 8 |
| 11 | The Age V world cards (Mercury, Mars, Europa, Titan) | game-icons silhouettes | **Yes**, small portraits | 4 |
| 12 | The scene under the chip | small canvas buildings | **Reuse the 36 sprites** for the still pieces; animation stays drawn | 0 |
| 13 | Age skies behind the core card (#8) | one NASA photo | Still maybe; after these | 7 |

Still no: the Sun, galaxies and the Universe (they're glow and thousands of seeded stars).

## Pack 5: Sol's planets and moons (10 images, texture maps, opaque)

Copy everything in this box into ChatGPT, then ask for one image per line:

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

## Pack 6: generated planets (8 images, texture maps, opaque)

Copy everything in this box into ChatGPT, then ask for one image per line:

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

## Pack 7: world portraits (4 images, transparent, small)

Copy everything in this box into ChatGPT, then ask for one image per line:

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

## No new images needed (pass two)

**#12, the scene under the chip:** its still pieces (racks, data centers, plants, factories) can
use the 36 building sprites like the map and the Build tab do; the moving parts (fans, smoke, robot
arms, searchlights) stay drawn on top. Pure code.

# Pack 8 (2026-12-10): Age VIII, the Intergalactic Age

## Pack 8a: the four buildings (4 images, transparent)

They show as icons in the Build tab and drawn shapes on the map until these exist. When they're in,
take them out of `UNPAINTED` in ui/art.js. Copy everything in this box into ChatGPT, then ask for one
image per line:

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

## Pack 8b: the backdrop between galaxies (1 image, opaque, wide)

Behind the Age VIII machines, in the same band as pack 3. When it's in, add `'deep'` to `PAINTED` in
ui/scenes.js. Copy everything in this box into ChatGPT:

> Game background, flat clean illustration with soft shading, same style as an isometric building set,
> no text, no logos, no people, no machines in the foreground (the game draws its own machines in front).
> Wide 1536 × 1024, all the important detail in the middle horizontal third; the bottom third is an
> empty floor or ground in perspective.

| file | prompt |
|---|---|
| bg-deep.png | Intergalactic space: almost black, very few stars, three whole galaxies far off (a big golden spiral on the left, a small blue one, a pinkish smudge), a faint dark metal deck in front |
