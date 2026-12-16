# RECURSION: pack 14, replacing the hand-drawn art (2026-12-16)

Eric: "I want to get rid of the low resolution, drawn images, and switch to something generated. The planets,
galaxies, some stuff still in grandma's house, the story strip thing."

What is still drawn by code today, and what this pack replaces:

| where | drawn today | replaced by |
|---|---|---|
| The story strip (the scene under the chip, ui/diorama.js) | everything: the room, Grandma's laptop, the skyline, orbit, the planets | 14a backdrops, plus the building sprites we already have |
| Grandma's house on the map (ui/map.js `drawHouse`) | a brown box with a red roof | `house.webp` (already made, just not used there) |
| The galaxy view, the Local Group, the universe view | dots and gradients | 14b |
| The Solar System and seeded star systems | gradient circles for the Sun and stars | 14c |
| Planet globes (seeded planets, gas giants) | textures from earlier packs at 1024 × 512 | 14d, at 2048 × 1024 |

Already made and only needing code (no new images): `house.webp`, every building sprite (the strip's skyline
can use them), the room pieces in `room/` (desk, laptops, cat, window: the strip's opening room), the kitchen
pieces in `room/k-*`.

**How to make them.** Each pack is self-contained: paste its quoted style block into ChatGPT first, then ask
for one image per line of its table. Save each as the PNG filename shown, zip each pack, and drop the zips in
chat, the same as the other packs. Claude crops, converts to WebP and wires them in. No real logos, names or
brands anywhere.

---

## Pack 14a: the story strip (9 images, opaque, wide) (done, 2026-12-16)

The long thin scene under the chip, one backdrop per stretch of the game. The game draws your machines in
front of them, so they hold only the setting. Claude cuts a 1200 × 120 band from each.

> Game background, flat clean illustration with soft shading, same style as an isometric building set,
> no text, no logos, no people, no machines in the foreground (the game draws its own in front). Wide
> 1536 × 1024. All the important detail in a thin horizontal band across the middle third, as if the
> picture will be cropped to a long letterbox strip; the bottom of that band is a floor or ground line.

| file | prompt |
|---|---|
| strip-room.png | Inside a small worn bedroom at night: peeling wallpaper, a window with a streetlight outside, a bare wooden floor, a warm lamp glow on the left, empty space along the floor for furniture |
| strip-garage.png | A cluttered suburban garage at night turned into a server room: concrete floor, a roll-up door half open to a dark street, cable trays on the ceiling, cool blue light |
| strip-city.png | A night city skyline seen from an empty lot at its edge: distant towers with lit windows, a low hill, a flat dark ground line along the bottom of the band |
| strip-orbit.png | Low Earth orbit: the curve of the Earth's night side along the bottom, city lights, a thin blue atmosphere glow, black space with stars above |
| strip-planets.png | The Solar System seen from far out: a small bright Sun on the left, a few planets as small discs in a line, the faint asteroid belt, a dark rocky ground line at the bottom |
| strip-sun.png | Close to the Sun: a huge glowing orange limb filling the bottom of the band, solar prominences arcing up, a deep orange-to-black sky |
| strip-galaxy.png | Inside a galaxy: a bright band of the Milky Way across the middle, dust lanes, thousands of small stars, a dark metal deck line along the bottom |
| strip-deep.png | Intergalactic space: near-black, a few distant galaxies as small soft smudges, a large spiral galaxy low on the left, a dark metal deck line at the bottom |
| strip-end.png | The end of the universe: almost dark, a few dim red stars, one warm kitchen-window glow far away on the horizon |

---

## Pack 14b: galaxies (17 images) (done, 2026-12-16)

The Milky Way you spread through in the Cosmic Age, the Local Group you send seed ships to, and the kinds of
galaxy that fill the universe view. Our own galaxy is a top-down portrait (the game puts your star systems on
top of it); the others are small portraits on transparent backgrounds.

> Astronomical illustration, realistic but soft and painterly, no text, no labels, no frame, deep black or
> transparent background as stated. Clean edges so it reads at small sizes. Square 1024 × 1024 PNG, the
> galaxy centered and filling about 80% of the frame.

| file | background | prompt |
|---|---|---|
| gal-milkyway.png | black | Our galaxy seen straight from above: a barred spiral with two major arms and several minor ones, a warm yellow-white bar at the center, blue-white star-forming arms with pink nebula knots, dark dust lanes |
| gal-andromeda.png | transparent | A large spiral galaxy seen at a steep angle, a bright warm core, dusty arms, two small companion galaxies nearby |
| gal-triangulum.png | transparent | A loose face-on spiral galaxy with patchy blue arms and bright pink star-forming regions, a small faint core |
| gal-lmc.png | transparent | A large irregular galaxy with a short bright bar and one stubby arm, a big pink nebula on one side |
| gal-smc.png | transparent | A small irregular galaxy, an uneven cloud of stars brighter on one side, a few pink knots |
| gal-sagittarius.png | transparent | A faint stretched-out dwarf galaxy being pulled apart into a long thin stream of stars |
| gal-canis.png | transparent | A very faint flattened dwarf galaxy, a sparse elongated smudge of old yellow stars |
| gal-draco.png | transparent | A faint round dwarf galaxy: a dim fuzzy ball of old reddish stars, no structure |
| gal-sculptor.png | transparent | A faint dwarf elliptical galaxy, a soft oval of old stars, slightly brighter in the middle |
| gal-fornax.png | transparent | A dwarf elliptical galaxy, a soft oval with several tiny bright globular clusters around it |
| gal-leo1.png | transparent | A small compact dwarf galaxy with a bright foreground star just beside it |
| gal-barnard.png | transparent | A small barred irregular galaxy with bright blue clumps and pink bubbles of gas along its bar |
| gal-ic10.png | transparent | A small starburst irregular galaxy, intensely blue and pink, hazy with dust |
| gal-spiral.png | transparent | A generic face-on spiral galaxy, two clean arms, warm core, cool blue arms |
| gal-elliptical.png | transparent | A generic giant elliptical galaxy, a smooth golden oval glow fading at the edges |
| gal-lenticular.png | transparent | A generic lenticular galaxy seen edge-on, a bright bulge and a thin dark dust lane across it |
| gal-irregular.png | transparent | A generic irregular galaxy, a lumpy cloud of blue stars and pink gas with no clear shape |

---

## Pack 14c: stars, the Sun and the black hole (9 images, transparent) (done, 2026-12-16)

The Sun in the Solar System view, the stars of the systems you open in the galaxy, and the black hole of the
Cosmic Age. The game spins and scales them.

> Astronomical illustration, realistic but soft and painterly, a single object on a transparent background,
> no text, no labels. Square 1024 × 1024 PNG, the object centered, its glow fading out before the edges.

| file | prompt |
|---|---|
| star-sun.png | Our Sun seen whole: a yellow-white disc with fine granulation, a few dark sunspots, soft orange corona glow, two small prominences on the rim |
| star-red.png | A red dwarf star: a small deep red-orange disc, dim, a few dark spots, faint glow |
| star-orange.png | An orange star: an amber disc, gentle granulation, warm glow |
| star-white.png | A hot white star: a bright white disc tinged pale blue, a strong clean glow |
| star-blue.png | A blue giant star: a large intense blue-white disc, a wide bright halo |
| star-giant.png | A red giant star: a huge swollen orange-red disc, mottled surface, loose glowing outer layers |
| star-dwarf.png | A white dwarf: a tiny brilliant white point with a sharp halo, a faint ring of old gas around it |
| star-neutron.png | A neutron star: a tiny blue-white point with two thin opposed beams of light and faint magnetic loops |
| blackhole.png | A black hole seen slightly from above: a perfectly black center, a bright orange-white accretion disc bent over the top and under the bottom by gravity, a thin bright photon ring |

---

## Pack 14d: planet textures (13 images, opaque) (done, 2026-12-16)

Wrapped around the spinning globes, so each must be a flat map of the whole surface: left edge meets right
edge, the top row is the north pole and the bottom the south. These replace the 1024 × 512 textures with
sharper ones.

> Planet surface texture, an equirectangular map (the whole sphere unrolled, 2:1), seamless left to right,
> the poles stretched across the top and bottom rows as a real map would be. Realistic but soft, no text,
> no grid, no labels, no shading or lighting (the game lights it). 2048 × 1024 PNG.

| file | prompt |
|---|---|
| tex-mercury.png | Mercury: grey cratered rock, bright ray craters, a few large smooth dark basins |
| tex-venus.png | Venus: thick pale yellow-cream clouds in soft swirled bands, no surface visible |
| tex-mars.png | Mars: rusty red-orange deserts, darker grey-brown regions, a huge canyon system, white polar caps |
| tex-moon.png | The Moon: grey highlands with dense craters, dark smooth maria, a few bright ray craters |
| tex-jupiter.png | Jupiter: cream, tan and rust horizontal bands with turbulent edges, one large oval red storm |
| tex-saturn.png | Saturn: soft pale gold and cream bands, very gentle, a faint hexagon pattern at the north pole |
| tex-uranus.png | Uranus: almost featureless pale cyan with the faintest banding |
| tex-neptune.png | Neptune: deep blue with darker bands, one dark oval storm, a few thin white clouds |
| tex-europa.png | Europa: pale cream ice crossed by long thin reddish-brown cracks, a few chaotic patches |
| tex-titan.png | Titan: a hazy orange atmosphere over faint darker dune fields and a few dark methane lakes near the top |
| tex-g-ocean.png | A habitable ocean world: deep blue oceans, scattered green and tan continents, white swirls of cloud, small ice caps |
| tex-g-lava.png | A lava world: black cooled rock cracked with glowing orange rivers and lakes of lava |
| tex-g-ice.png | An ice world: white and pale blue ice sheets, long blue fractures, a few grey rocky ridges |

(The other seeded types, desert, gas giant, haze, ice giant and rocky, can follow in a second pass if these
read well.)

---

## Wiring (Claude, once the images are in)

- ui/diorama.js: the strip picks its backdrop by age (room → garage → city → orbit → planets → sun → galaxy →
  deep → end) and draws your buildings with the existing sprites instead of code-drawn shapes.
- ui/map.js: `drawHouse` uses `house.webp`; the galaxy view draws `gal-milkyway` under the star dots; the Local
  Group and universe views use the galaxy portraits; system views use the star sprites and the black hole.
- ui/globe.js: the new textures at 2048 × 1024 (WebP, about 200–400 KB each).
