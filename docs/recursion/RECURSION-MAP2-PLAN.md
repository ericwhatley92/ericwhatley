# RECURSION: the map, second pass (plan)

Eric (2026-12-10), after looking at an Age VII save: *"just plan for this for now as I think this will be
a large undertaking"*.
- Planets should be rotatable.
- Regions should be explorable too.
- Infrastructure on the planet views is "varying gray blocks with different lights": every kind needs its
  own look, on the plot and inside (its own imagery and background). Free images where they fit the
  theme, otherwise made to fit. The same for the other planets.
- Zoom out from facility → region → planet → star system → galaxy → multiverse, and zoom back into any
  of them: multiverses hold galaxies hold systems hold planets hold regions hold facilities, each themed
  to its planet. It can't be infinite, but it should feel expansive.
- Everybody can start at Earth and Sol, but the seed should make everybody's universe different.

The first map plan (RECURSION-MAP-PLAN.md, M1–M6 built) still holds where this doesn't change it, above
all **the rule: the map is never required**. Exploring, art and new places are cosmetic; discoveries pay
nothing; every action stays on the Build tab; the bot never opens the map.

## What's there now (to build on, not throw away)
- `ui/map.js` (677 lines): one canvas in a dialog, a 1000 × 700 world per level, semantic zoom with a
  crossfade between levels, breadcrumb, side panel with the Build tab's actions, discoveries, the nested
  simulation (M6).
- Levels: Facility, Region (home only), Earth (a flat disc of seeded noise, 24 region spots), the Solar
  System, settled worlds (disc, one colony region each), the Galaxy (1,400 seeded stars, only Sol opens).
- Plots are a box per building kind with lights; facilities are rows of racks colored by tier.
- `ui/seed.js`: mulberry32, FNV hash, value noise, seed codes.

## The idea: a universe made from addresses
Every place has an **address**, a path from the top:
`multiverse / universe u / galaxy g / system k / planet p / region r / site i`.
A place's look and contents come from `hash(seed, address)` alone, made the moment you open it and
forgotten when you leave (a small cache). Nothing is stored, so the universe can be as large as we like:
a galaxy can hold millions of systems, because only the few you open are ever made. That's how it feels
expansive without being infinite in memory.

A handful of addresses are **yours**: they hold the save's real state (Earth, your home region and the
regions you've lit, Sol with its swarm and layers, the worlds you've settled, the systems your probes
hold, the black hole). Everything else is **wild**: generated, explorable, empty of your buildings, home
to discoveries.

| Level | Contents (generated, per seed) | Yours |
|---|---|---|
| Multiverse | universes, each with its own laws | your universes (Universal Recursion) |
| Universe | galaxy clusters, a few hundred galaxies | the Milky Way |
| Galaxy | arms, bar, dust; a billion systems, ~2,000 drawn at a time | Sol, held systems, black hole, hives |
| Star system | a star (type, color), 2–10 planets, moons, belts | Sol |
| Planet | a rotating globe: biomes, oceans, ice, clouds, night lights | Earth, settled worlds |
| Region | terrain from the globe's biome at that spot, sites | your plots (home and lit regions) |
| Facility | an interior or a site scene per building kind | your buildings |

**Seeds:** everyone starts at Earth and Sol, but the seed changes everything around and on them: Earth's
coastlines and biomes, the other planets' looks and orbits, the galaxy's shape (arm count, twist, bar,
color), the neighboring stars and what orbits them, the other galaxies, the generated place names. Two
players never share a universe unless they share a seed.

## Chunks (each: its own commit, checked in the browser, tests pass, asked before push)

### MV1: the address generator (no visible change) (done)
Built: `ui/cosmos.js`: `nameOf`, `galaxyShape`, `starOf` (spectral types by how common they are), `systemOf`
(Sol's eight planets for everyone; elsewhere 2–10 planets by orbit and star: lava and rock close in, gas and ice
far out, moons and rings), `lookOf` (a planet's palette and texture parameters), `regionsOf` (24 per planet,
by latitude and longitude), `universeOf` (the Milky Way and 359 galaxies in nine clusters), `mine`, a
600-place cache. Tested: stable per seed, different between seeds, Sol always there, a thousand systems
in well under a second, the save untouched.
`ui/cosmos.js`: `place(seed, address)` returns a place's kind, name, look parameters and child count;
`children(seed, address)` lists what it holds; `mine(s, address)` says which places carry your state. A
name generator (syllables by place kind, seeded). Galaxy parameters from the seed. Tests: the same seed
and address give the same place; different seeds differ; Sol, Earth and your home region are always
there; generating changes nothing in the save; a thousand random places generate quickly.

### MV2: planets you can turn (done)
Shipped: ui/globe.js. Earth is the Blue Marble with night lights (self-hosted, credited in How to play),
clouds from the seed, regions at real land spots picked by the seed; other worlds use textures from
cosmos.lookOf. Drag turns and tilts (with inertia), arrow keys too, slow drift when nothing is picked.
The planned spec:
A globe renderer: a seeded equirectangular texture (biomes from noise by latitude and height: ocean,
coast, forest, desert, tundra, ice; per-world palettes for Mars, Mercury, Europa, Titan and generated
planets), drawn as a lit sphere by looking up each screen pixel's latitude and longitude (a table made
once per size, so turning is a cheap offset). Drag or swipe to turn, with inertia; arrow keys turn; it
drifts slowly when left alone (still under reduced motion). Clouds, terminator, city lights on the night
side where you've built, the Ring and orbital hardware in front of and behind the globe. Regions become
patches by latitude and longitude, clickable on the visible side.

### MV3: regions you can explore (done)
Shipped: all 24 Earth regions and 8 per settled world open. Lit ones hold a share of your buildings
(map.js `spread`: home keeps some of every kind, the rest goes to up to log2(n) seeded regions); wild ones
have seeded landmarks by biome; the ground is the globe's color at that spot. Regions you've walked into
stay named (`stats.seen`, optional, validated). Not done: regions are still one screen, not larger than it.
The planned spec:
Every region on every planet opens, not only home. Its terrain comes from the globe's biome at that spot
(desert regions are sandy, polar ones icy, Martian ones red). A region is larger than the screen: pan
around it. Your home region holds Grandma's house and your plots as now; lit regions on Earth show your
buildings spread out the way the region count already implies; wild regions have terrain, seeded
landmarks (towns, ruins, craters, a lake) and discoveries. Settled worlds get several regions each
instead of one colony.

### MV4: infrastructure that looks like itself (the plots) (done)
Shipped: ui/sprites.js, a drawn 2.5D sprite for all 36 kinds, growing with the count, with a second and
third copy at 10 and 100. Painted images can replace any (docs/recursion/done/RECURSION-SPRITES.md, optional). Not done:
per-world variants (no kind is built on more than one world yet). The planned spec:
A drawn sprite for every building and power kind (about 40), in one illustrated style that matches the
scene by the chip: the old laptop on Grandma's table, a gaming laptop's RGB, a server rack, a data
center's cooling towers, a campus, a fab's clean-room roof, solar fields, gas turbines' stacks, a
reactor dome, a fusion torus, orbital stations, Lunar factories, asteroid miners, Mars foundries, Mercury
sun-forges, Europa's under-ice engines, Titan's refineries. Size and detail grow with the count owned.
Themed by world: the same kind looks Martian on Mars.

### MV5: inside each building (the facilities) (done)
Shipped: ui/scenes.js, 18 scenes (kitchen, gaming room, server hall, clean room, works, city, orbit over the
Blue Marble, asteroid belt, the Moon under the Orion Earthset photo, Mars, Mercury, Europa, Titan, the Sun,
the black hole, the simulation void, the power field). Machines stand below the backdrop; in space they
float. No new photos were downloaded: the ones already on the site are reused (more NASA photos for the
planet skies would need a download, asked first). The planned spec:
A scene per building kind, with its own background: a room, a hall, a site, an orbit, an ice cavern. The
tier and count still show (racks fill up, generations change color). Photos where a free, fitting one
exists: NASA images are public domain (Earth from orbit, the Moon, Mars, Mercury, Europa, Titan, the Sun),
self-hosted under `site/assets/recursion/` (the CSP allows only our own images) with a credits list in
How to play. Illustrated where no photo fits (data centers, fabs and the far-future buildings), in the
MV4 style. Budget: under ~2 MB of images in all, loaded only when the map opens.

### MV6: zooming out to everything (done)
Shipped: every star in the Galaxy opens (seen once you zoom in a little) to its generated system; every
planet there turns and has 8 wild regions with landmarks; the Universe sits above the Galaxy (360 seeded
galaxies in clusters, opening with the Galaxy), and each other galaxy opens to its own stars. A 🏠 button
flies home. Held systems say so but show no buildings. The planned spec:
One continuous zoom from facility to universe: zooming out past a level shows its parent with where you
came from marked; any child zooms in. Generated star systems in the galaxy open (their star, planets,
moons; every planet turns and has regions, all wild unless your probes hold the system). A Universe
level above the galaxy: galaxy clusters, a few hundred seeded galaxies, each opening to its own spiral or
elliptical. A 🏠 button flies home; the breadcrumb names generated places. Levels open as you reach them,
as now (the Solar System in Age IV, the Galaxy in Age VII, the Universe with the Galaxy).

### MV7: the Multiverse (with Universal Recursion)
Your universes side by side, each opening to its own generated universe (its seed and laws), when
Universal Recursion (prestige layer 4) is built. Until then, the level above the Universe is the
teaser it is now.

### Along the way
- Discoveries spread into the generated places (cosmetic, as now), found by exploring.
- Performance: 60 fps on a mid laptop while turning a globe; the map's memory capped by the cache.
- Phone: pinch to zoom, drag to turn and pan, tap to open; tested at 375 px.
- Tests per chunk: determinism by seed, no state change from the map, every map action still on the
  Build tab.

## Questions for Eric before building (answered below, under Decided)
1. **Images.** One illustrated style everywhere (consistent, all ours), photos where they fit (NASA for
   space and planets, mixed with illustrations elsewhere), or photos wherever any free one exists
   (Wikimedia, with credits; looks will vary)? *Recommended: illustrated plots, NASA photos as
   backdrops for space and planet scenes.*
2. **Earth.** Earth's real continents (NASA's public-domain Blue Marble as the texture, the same for
   everyone, the seed changing only clouds and where you build), or seeded coastlines as now (a
   different Earth for every seed)?
3. **Remembering exploration.** Should the map remember where you've been (a fog that lifts, places you
   named), which needs a small optional field in the save, or forget it all as now?
4. **Your buildings across Earth.** Keep everything in the home region and only light the others, or
   spread your buildings across the lit regions?

## Decided (Eric, 2026-12-10)
1. **Images:** illustrations for the plots and facilities, NASA photos as backdrops for space and
   planet scenes. "Let's see how it looks": judge it on the first scenes built (MV2/MV5), not up front.
2. **Earth:** real continents, from NASA's public-domain Blue Marble, the same for everyone; the seed
   changes clouds, where your regions sit and everything beyond Earth. "Let's see what it looks like":
   try it in MV2 and compare with the seeded coastlines. Needs a downloaded image (asked before
   downloading: file, source, size), self-hosted and kept small (an equirectangular JPEG around 2048 ×
   1024, a few hundred KB).
3. **Exploring is remembered:** a fog that lifts where you've been, in a small optional save field (no
   save version change: missing means nothing explored). Cosmetic, like discoveries.
4. **Your buildings spread** across the regions you've lit, so the other regions are worth a look: the
   home region keeps Grandma's house and the first of each kind; the rest are shared out by a seeded,
   stable rule (the same region holds the same buildings every time you open it).

## Order
MV1 → MV2 → MV3 → MV4 → MV5 → MV6, each shippable alone; MV7 waits for Universal Recursion. MV4 and MV5
can come earlier if the look matters most.
