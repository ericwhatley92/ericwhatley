# RECURSION: where painted art would help (art run, 2026-12-10)

The 36 building sprites (docs/RECURSION-SPRITES.md) worked: one style block plus a line per image gave a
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

Paste the style block from docs/RECURSION-SPRITES.md first, then:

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
