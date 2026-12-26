# RECURSION style guide (visual pass V1, 2026-12-23)

One painted world, one quiet interface. Every new image, icon and animation follows this page, so the
next few hundred pieces look like one game. The plan is in RECURSION-VISUAL-PLAN.md; the rules about
where art may go (never behind text, the interface never reskinned) are in RECURSION-LOOK-PLAN.md.

## Three families, and what goes in each

| Family | What | How it's made |
|---|---|---|
| **Painted objects** | anything that is a thing in the world: buildings' icons, achievements, discoveries, Shop thumbnails, the chip's base, scenery, creatures, title cards | generated images, the style blocks below |
| **Scene sprites** | the buildings standing in the scene and on the map | generated, isometric (RECURSION-SPRITES.md) |
| **Interface** | panels, numbers, bars, buttons and their glyphs | code; glyphs from game-icons.net (ui/icons.js), tinted with the text color |

Emoji only in content (a headline, a holiday's name), never as an interface glyph.

## The style blocks

**Painted icons** (achievements, Shop thumbnails, small objects). Paste first:

> Bold, chunky painted icon style like a cozy indie incremental game: thick dark outline, simple
> readable shapes, soft shading lit from the upper left, rich saturated colors (deep blues and purples
> for space, warm honey, cream and rust for Grandma's kitchen, bright greens and cyans for computers).
> One main object, little detail, readable at 40 × 40 pixels. Transparent background, no frame, no
> text, letters, numbers or logos.

**Painted scenes** (backdrops, scene layers, title cards). Paste first:

> Painted game background in a cozy indie style: soft painterly shapes with clean edges, a single warm
> or cool key light as given, gentle atmospheric depth, rich but not neon colors, calm and uncluttered
> so small sprites read on top of it. No text, letters, numbers, logos or people's faces.

Then add the Age's light from the table below ("lit by …").

**Scene sprites:** the style in RECURSION-SPRITES.md (isometric 3/4 from the front-left, toy-like).

## Each Age's light

The interface's colors never change; these are for art. The accents are the ones in ui/look.js, which
tints the scene's sky; the light is what to ask for in a prompt.

| Age | Accent | Light (for prompts) |
|---|---|---|
| I, the AI Age | #7aa7d6 → #38bdf8 | warm desk-lamp light in a dark spare room, then a data center's blue glow |
| II, AGI | #2fd0b5 → #7ee787 | pre-dawn teal, then dawn over an automated city |
| III, Superintelligence | #b48cff → #f472d0 | violet twilight, then a magenta aurora |
| IV, Orbital | #ffb547 → #ffd98a | launch-flame orange, then the night side of Earth from orbit |
| V, Interplanetary | #ff7a59 → #ff4d6d | Martian dusk, rust and ice |
| VI, Stellar | #fff06a → #fff4d6 | full white-gold sunlight, then white-hot shells on a dark sky |
| VII, Cosmic | #67e8f9 → #e0e7ff | cold cyan, then starlight on black |
| VIII, Intergalactic | — | the dim violet between galaxies |
| IX, Universal | — | a faint, cooling glow; everything far away |
| X, the Last Age | — | the last red embers, and the kitchen's warm lamp |

## Motion

Every animation takes its timing from the tokens in recursion.css:

| Token | Value | For |
|---|---|---|
| `--t-tap` | 80 ms | answering a click (a squash, a press) |
| `--t-fast` | 160 ms | hover, small pops |
| `--t-mid` | 320 ms | things appearing, a row updating |
| `--t-slow` | 700 ms | moments: a reset, a new tier |
| `--t-scene` | 2.4 s | the world easing to a new light, a title card |
| `--ease-pop` | overshoots a little | arrivals and click answers |
| `--ease-settle` | fast then soft | things easing into place |
| `--ease-out` | plain | fades |

Under reduced motion the timings drop to 0: still art keeps its stage; only the motion stops.

## Rules of thumb

- One light source, upper left, in every painted piece.
- Thick dark outlines on painted objects; none on painted backgrounds.
- A thing is drawn the same way everywhere it appears (icon, scene, map, toast).
- Small sizes first: if it doesn't read at 40 px, it's too detailed.
- Something moves on every screen, slowly. Nothing flashes.
