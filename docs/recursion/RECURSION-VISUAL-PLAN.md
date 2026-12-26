# RECURSION: making it look alive and coherent (visual pass, 2026-12-23)

Eric: "do a large pass on discovering how to make this game more visually appealing. come up with
improvements and a plan. we can generate whatever images we need, or if there are open source sprites
or something that can be utilized that would look good, I'm open to that as well. everything should feel
alive and coherent".

This builds on RECURSION-LOOK-PLAN.md (an evolving world in a steady interface) and keeps its rules:
the interface's colors, fonts and layout stay fixed; nothing decorative sits behind text; art follows
what you did; clicking art is never required; canvas or SVG, calm under reduced motion, strict CSP.

## What I looked at

A fresh game at 1600 × 1000, the world stages II.c and VI.b (`recursion.setWorld`), and a copy of
Eric's save in the Last Age: the Build tab, the kitchen, the chip, the HUD, the scene, the lab, the
Shop and Records. Plus every asset folder (about 400 painted images) and the art code (art.js,
diorama.js, life.js, frames.js, bg.js).

## What's wrong now

The game already has a lot of good art. The problem is mostly **coherence and placement**, not quantity.

1. **Four visual languages at once.**
   - Painted, warm "cozy indie" art: building icons, achievements, the room and kitchen backdrops, the
     scene strips, the discovery cards.
   - Flat vector art drawn in code: the chip, the bling, the gutter life, the frames.
   - Emoji, which look different on every OS: tab and button glyphs (📜 ⚖️ 🎶 🏷️), holiday charms,
     toasts, the Shop and Records rows. render.js alone has about 220.
   - Plain text tiles: the HUD.

   The painted kitchen next to a flat grey HUD and an emoji toast reads as three different games.
2. **The main object is the plainest thing on screen.** In Age I, the chip is a grey 3 × 3 grid in a
   rounded square, laid over a painted room. The painted die textures (core/die-1…5) only appear
   after a prestige tier. Late game, the chip has the opposite problem: eye, ring, bling, aura and marks
   all compete.
3. **The scene is a strip, and late game it's hidden.** The diorama is 548 × 120. In the Last Age the
   sticky HUD grows to 14 tiles and 495 px of a 1000 px screen, so once you scroll, the chip and the
   scene sit underneath it.
4. **The HUD has no hierarchy.** Fourteen identical boxes (capital, research, power, trust, entropy,
   alignment, materials, displacement, orbit, galaxy, black hole, sunlight, robots…). No icons, no
   grouping, and the important number doesn't stand out from the rest.
5. **Your Lab turns into noise.** With 1,700 of each building, it draws rows and rows of tiny copies of
   each icon.
6. **The living world mostly lives where few people see it.** The gutter life needs a screen wider
   than about 1460 px, and even there it's thin lines and a dot for the sun. On a laptop, the world is
   nearly invisible.
7. **Building rows don't change.** A 24 px icon and three lines of text, the same at 0 owned and at
   1,714. Nothing shows growth, except the number.
8. **Big moments are toasts.** Buying, milestones, a new Age, a new harmony: mostly a toast and a sound.
   Distill and Singularity have chip animations; nothing else gets a moment.
9. **The first screen is a wall of text.** A new player's first sight is the long How to play dialog.
10. **A bug.** Two `@keyframes flick` in recursion.css (lines 896 and 942). The second (a box-shadow)
    replaces the first, so the jack-o'-lantern and diya bling never flicker.

## The direction: one painted world, one quiet interface

- **Things are painted.** Anything that is an object in the world uses the painted style the game
  already has: thick dark outline, light from the upper left, rich saturated color, readable at small
  size. That covers buildings, the chip, scenery, creatures, looks, achievements and discoveries.
- **The interface is quiet and drawn in code.** Panels, numbers, bars and buttons stay as they are.
  Their glyphs become **one line-icon set**, in the text color, instead of emoji.
- **Motion is shared.** One set of easings and durations for everything (appear, pop, settle, fade), so
  every animation feels like it belongs to the same game.
- **Each Age has a palette and a light.** Age I: warm lamp light. II: cool data blue. III: violet.
  IV: orbital dawn. V: rust and ice. VI: solar gold. VII: deep cosmic. VIII–X: darker and quieter,
  ending in the kitchen's warm light again. Painted pieces, the scene, the world and the chip's glow all
  take their light from it. The interface's colors don't change (look plan, rule 1).
- **A style guide** (docs/recursion/RECURSION-STYLE.md) holds the style block every prompt pack pastes, the
  per-Age palettes, the icon rules and the motion tokens. That keeps the next 300 images coherent.

## Open-source art: where it fits

Generated painted art should stay the main art: it already matches 400 images, and mixing a second
illustration style would undo the coherence. Open-source art fits the parts that aren't illustrations:

| Source | License | Use it for | Notes |
|---|---|---|---|
| Kenney (kenney.nl), Particle Pack and Smoke Particles | CC0 | particle textures: sparks, smoke, glow, stars, magic | neutral white shapes, tinted in code; no credit needed |
| game-icons.net | CC BY 3.0 | the line-icon set replacing emoji in the interface (4,000+ SVGs, one consistent style) | needs a credits line; recolored to the text color |
| Lucide or Tabler icons | ISC / MIT | the same job, if a lighter UI look is wanted instead | fewer game-themed glyphs |
| NASA imagery | public domain | photos for the planets and Earth, which the game already uses | keep using |
| Solar System Scope textures | CC BY 4.0 | planet surface maps | needs a credits line |
| Fonts: Space Grotesk, Fraunces, Inter | OFL | a display face for big numbers and titles, if wanted | self-hosted |

**Not recommended:** Kenney's or OpenGameArt's illustrated sprite packs (space ships, buildings,
characters). They're good, but flat or pixel art next to the painted pieces is exactly the clash
described above.

Every download needs your OK first, goes in its own folder, and is checked before use. Credits go in
a Credits section of How to play.

## The plan

Each phase works on its own, ends with a browser check in both themes, and keeps the look plan's
no-art-behind-text test passing. Image counts are for generated art; each pack gets a self-contained
prompt file like packs 21 and 22.

### V1: foundations (code only, no images)

1. Fix the duplicate `flick` keyframes.
2. Write the style guide, the per-Age palette and light tokens, and the motion tokens (CSS custom
   properties: `--ease-pop`, `--ease-settle`, `--t-fast`, `--t-slow`).
3. **Reorganize the HUD.**
   - The big FLOP number and its rate stay on top.
   - Under it, one row with up to 4 stats that matter for the current Age, each with a small icon.
   - Everything else goes into a "More" strip that opens on click.
   - The sticky part stays at most about 180 px, so the chip and scene stay visible.
4. **Cap Your Lab.** Each building draws at most 12 icons, then a "× 1,714" stack, sized by its log
   count. The illustration grows as you own more, without becoming a wall.

### V2: one icon language

- Replace interface emoji with one line-icon set, in tabs, buttons, toasts, Records and the Shop's
  labels: about 60 glyphs from game-icons.net (with your OK to download) or a generated set.
- Painted things stay painted. Emoji that are content stay where they are: news text, holiday names.
- Toasts get a painted icon when one exists (achievements, harmonies, discoveries) and a line icon
  otherwise.

### V3: the chip as the hero

- **A painted chip per Age, under the code layers.** 10 base images, the chip as an object in each
  Age's style: i3 laptop chip, GPU, accelerator, AGI core, self-designed die, satellite bus, light-lag
  echo, star core, galaxy core, the last light. Transparent, 512 × 512.
- **Code keeps the living part:** LEDs, glow in the Age's light, heat shimmer, the bling (it still
  stacks and follows the accent), the eye and the marks.
- **Clutter control.** The bling keeps at most 3 slots (head, face, around), so pieces can't pile up.
- **Click juice.** On each click:
  - the chip squashes and stretches (80 ms);
  - a burst of 3–6 tinted particles (Kenney textures) flies out;
  - the floating number keeps its current style.

  A combo glow builds with fast clicking and fades after a second. Reduced motion keeps only the
  number.
- **Images:** 10 chips, plus 6 Kenney particle textures.

### V4: the scene as a window

- **The diorama grows to about 548 × 220,** and is collapsible (the Expand button stays).
- **Three parallax layers per Age:** far sky, mid scenery, near foreground, all transparent. They
  drift slowly; on hover, the scene tilts a little toward the mouse. The existing strip and background
  images become the far layer where they fit.
- **What you own walks into it.** Buildings appear as small sprites (82 already exist in sprites/) in
  rough count bands (1, 10, 100, 1,000). Something always moves:
  - Ages I–II: steam, blinking LEDs, a cat.
  - Ages III–V: drones, launches, ships.
  - Ages VI–X: panels, probes, flares.
- **Images:** about 20 mid and near layers; the far layers mostly exist.

### V5: the world beside the game, on every screen

- **The gutters become a full-width backdrop behind the cards:** a painted, low-contrast,
  softly-blurred layer per Age, in the gaps between and around the cards. The cards stay opaque, so
  nothing sits behind text (rule 2). On a laptop the world is visible in the margins and the header.
- **Gutter life gets painted versions of its key creatures:** agents, drones, satellites, ships, the
  sun, the black hole. They're small sprites on top of the vector traces; the code still moves them.
- **Images:** 10 backdrops (wide, opaque, dark) and about 16 creature sprites.

### V6: buildings that show growth

- **Bigger icons:** 40 px in the row, painted (they exist).
- **Tiers at 25, 100, 500 and 1,000 owned:** the icon gets a frame in its Age's light, then a small
  badge, then a glow. These are drawn in code, so no new images are needed.
- **Buying pops the row:** the icon bounces and the count ticks up. Rows you can afford brighten
  gently.

### V7: moments

- **A new Age:** a 2-second title card over the chip area, with the Age's painted vignette and name.
  Then the world's palette eases to the new light. Skippable, and off under reduced motion.
- **Achievements and harmonies:** the toast shows the painted icon, which flies into the Records tab.
- **First copy of a building:** a short spotlight on its new sprite in the scene.
- **Onboarding:** the How to play dialog turns into 3 painted cards (click, build, grow), with the full
  text one click away. Later tips appear in context.
- **Images:** 10 Age vignettes (where a scene strip doesn't fit already), 3 onboarding cards.

### V8: polish

- Typography: optionally a self-hosted display face for the FLOP number and card titles.
- A performance pass: everything paused in background tabs; check on an old phone; a cap on particles.
- Light-theme versions of every new layer; reduced-motion stills.

## Image budget

| Pack | What | Count | Type |
|---|---|---|---|
| 22 | Shop look thumbnails (already written) | 45 | transparent, small |
| 23 | painted chips, one per Age | 10 | transparent, 512² |
| 24 | scene mid and near layers | ~20 | transparent, wide |
| 25 | world backdrops | 10 | opaque, wide, dark |
| 26 | gutter creatures | ~16 | transparent, small |
| 27 | Age vignettes and onboarding cards | ~13 | opaque |
| — | particle textures (Kenney, CC0) | 6 | download |
| — | interface icons (game-icons.net, CC BY 3.0) | ~60 | download, SVG |

About 115 generated images on top of pack 22, and two downloads.

## Suggested order

V1 first: it's quick, and the HUD and lab fixes matter most day to day. Then V3, the chip (the most
seen piece), V2, the icons, and V4, the scene. V5–V8 after those.

## Eric's answers (2026-12-23)

- **Interface icons:** game-icons.net. The game already uses 32 of its glyphs (ui/icons.js, credited in
  the footer), so V2 extends that set.
- **A display font:** yes, try one (V8, or earlier with V2).
- **Age title cards:** yes, 2 seconds, only the first time you reach each Age.
- V1 is done in the commit that adds this section: the flicker fix, the style guide
  (RECURSION-STYLE.md), the motion tokens, the pinned HUD, and Your Lab capped at 12 icons per building.

## Where it stands (2026-12-23, end of the pass)

Every phase's code is in, pushed one commit per phase:

| Phase | Commit | Done | Waiting on images |
|---|---|---|---|
| V1 | 829a9e3 | pinned HUD (495 → 155 px late game), Your Lab capped, style guide, motion tokens, flicker fix | — |
| V2 | 6707ad0 | 39 more game-icons.net glyphs replace interface emoji: header, tabs, scene buttons, badges, toasts | — |
| V3 | 35d2ef3 | click squash, sparks and combo glow; `CHIP_ART` hook | pack 23: 12 chip surfaces |
| V4 | 7d90a5e | scene 168 px tall, backdrop drift and mouse parallax; `SCENE_FG` hook | pack 24: 10 foregrounds |
| V5 | c3e9622 | full-page world layer (a glow in the Age's color until painted); `WORLD_ART`, `LIFE_ART` hooks | pack 25: 10 backdrops; pack 26: 16 creatures |
| V6 | a78cf25 | building frames at 25 / 100 / 500 / 1,000 owned, stars under the count, a hop when bought by hand | — |
| V7 | a699b0f | first-time Age title card (on the existing painted strips, so no pack 27), achievement picture flies to Records, 3-card welcome | — |
| V8 | the commit adding this section | Fraunces for titles and moments (Google Fonts, like the other two faces); light theme and reduced motion checked | — |

Also pack 22 (45 Shop thumbnails, `LOOK_ART`) is still to paint.

Left for later: the bling slot limit (at most one piece per head, face, around); a spotlight on a building's
first sprite in the scene; a performance check on an old phone.
