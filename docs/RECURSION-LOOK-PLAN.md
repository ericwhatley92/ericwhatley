# RECURSION: the interface grows up (plan)

Eric (2026-12-09): the game's visual identity should evolve through each age, the way the cookie games
transform as you play: far beyond colors. Backgrounds, textures, typography, panel designs, borders,
icons, illustrations, animations, decoration and atmosphere change to tell the civilization's story.
Each age has a rich identity with several intermediate stages that introduce, replace and evolve
individual elements. An age's end looks substantially different from its start, and the move from one
age to the next feels like evolution, not a theme swap. The interface itself tells the story.

The color shift (`ui/look.js`, v1e55728) is the first layer of this; this plan builds on it.

## The engine (V1)

- **Era.** One number for "how far along the story you are": `E = (age − 1) + p`, 0 … 7, where `p` is
  the age's goal progress (furthest reached; never goes backwards). Eased like the colors (τ ≈ 10 s), so
  every change arrives gradually. Published as `--e` on `<body>`.
- **Features.** A list in `ui/style-stages.js`: each feature (tape on the cards, a blueprint grid, HUD
  brackets…) has a window on the era, `[in, full, fade, out]`. Its weight 0 … 1 is published as a CSS
  variable (`--f-tape`), and a body class (`f-tape`) is on while the weight is above 0. CSS draws the
  feature with the weight (opacity, size, color-mix share, letter-spacing), so features fade, grow and
  hand over to each other instead of switching. Overlapping windows are how one element replaces another.
- **Stages.** Each age has three stages (start, middle, end), shown as `data-stage="1a"` … `"7c"`, for
  the few things that can't be blended (a font family, an icon set). Those swap one element group at a
  time, at different points, so the page never changes everything at once.
- **Atmosphere.** A fixed layer behind the page (`#atmos`) with one child per backdrop (paper grain, grid,
  blueprint, circuits, glyphs, starfield, dust, orbits, glare, rings, nebula, void), each at its
  feature's weight. Textures are inline SVG (`data:` images are allowed by the CSP) or CSS gradients; no
  new files, no new requests.
- **Panels.** Panel radius, border width and style, shadow and glow, corner ornaments and inner texture
  are variables driven by the features, drawn with extra background layers (no extra elements).
- **Motion.** Ambient animation per feature (a scanline, drifting dust, heat shimmer, twinkle), all off
  under reduced motion, all cheap (transform/opacity only).
- Off switch: none needed, but *Calm* (reduced motion) stops the animation, and the light theme gets
  its own versions of the textures.

## The story, age by age (stages a → b → c)

| Age | Start | Middle | End |
|---|---|---|---|
| I · AI | Grandma's spare room: paper grain, tape on the cards, round soft cards, a handwritten sticky note | a hobby rig: masking tape gives way to cable ties, mono numbers creep in | the first data center: radius tightens, an LED strip along each card's top, a faint rack grid behind |
| II · AGI | a startup: frosted glass cards, clean sans, pill buttons | the automation: dashboard grid, status dots, a slow scanline | the automated city: blueprint backdrop, dashed construction borders, dimension ticks, mono labels |
| III · SI | sleek dark glass, a soft glow around the cards | the decree: SI glyphs at the margins, letters spread wider | something alien: flowing borders, glyph patterns, light breathing through the panels |
| IV · Orbital | launch: stencilled kicker type, hazard ticks | telemetry: HUD corner brackets, edge ticks, a horizon line | the station: hex panels, rivets, a starfield behind the glass |
| V · Interplanetary | Mars: rust dust texture, rugged double borders | the network: orbit lines and light-lag dashes across the backdrop | four worlds: colony insignia in the corners, a planet-lit edge glow |
| VI · Stellar | full sunlight: glare from one corner, gold filigree corners | the swarm: collector dots drift across the backdrop | Matrioshka: concentric shell rings, heat shimmer, white-hot hairlines |
| VII · Cosmic | the first probes: a nebula, constellation lines between panels | the spread: star density rises, panels go glass-thin | the galaxy: near-void, hairline borders, wide tracking, starlight only |

Moving between ages: the end of one age and the start of the next share pieces on purpose (the
first data center's rack grid becomes the startup's dashboard grid; the SI glow becomes the launch's
heat; the white-hot shells become the first nebula), so each age's features fade out while the next
one's fade in over the same ~30 seconds.

## Chunks (each its own commit, checked in the browser across stages, tests pass, asked before push)

- **V1** the engine (era, features, stages, atmosphere, panel variables) and Ages I–II in full.
- **V2** Ages III–IV.
- **V3** Ages V–VII.
- **V4** the rest of the page joins in: icons (stroke, fill, set per stage), the chip art, buttons,
  the ticker, the age track, dialogs and the report picture; plus a short "moment" when a new age
  begins (a sweep across the page, not a swap) and a performance pass (style recalcs, paint cost).

A test checks that every stage differs from its neighbours, no feature switches on at full weight in
one step, and the page never draws more than a few backdrops at once.
