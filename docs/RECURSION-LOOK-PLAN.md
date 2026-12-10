# RECURSION: an evolving world in a steady interface (plan)

Eric (2026-12-09), replacing the first version of this plan: keep the core typography, layout, text
contrast and content backgrounds the same all game long. Progress should show in evolving artwork
and surroundings, not in a UI color scheme that changes. Take the cookie games' approach and evolve:
- borders, panel frames and dividers;
- the main clickable object;
- how the news ticker is presented;
- building illustrations, particles, foreground scenery and decoration.

All of it should reflect the technology of each age. Animations in free space should be living and
interactive: they emerge, grow, transform, disappear and are replaced (circuits → neural nets →
robots → orbits → cosmic phenomena). Some can be clicked for bonuses, discoveries, easter eggs or
events. Changes follow purchases, research, achievements and milestones, not only new ages. Each age
has several meaningful stages. Decoration stays apart from functional UI, so it can't hurt
readability. The goal: an evolving world inside a consistent interface, not a dashboard cycling
through CSS themes.

## What went wrong with v1, and the rules now

v1 (a07a3a7) skinned the cards themselves (paper, perfboard, metal, glass) and changed the page's
colors, and text over textures got hard to read. It was removed in the commit that added this plan.

1. **The interface never changes.** Page and card backgrounds, text colors, fonts, sizes, spacing and
   layout are fixed (`recursion.css`, plus the light theme). The only exceptions are the existing
   per-age accent (one highlight color for bars and buttons) and shop skins.
2. **Nothing decorative sits behind text.** Art goes in these places only:
   - the **chip** area;
   - the **scene** (the diorama canvas);
   - the **gutters** beside the game (`bg.js`);
   - **frames**: the 1–6 px border of each card and the dividers between sections, never inside the
     padding;
   - the **ticker's** chrome around the headline.
3. **Art follows what you did.** A piece appears because you bought a building, finished research, earned
   an achievement or hit a milestone. The age only sets which art is available. This keeps v1's rule:
   things grow, change and hand over to each other gradually, never all at once.
4. **Living, not looping.** Free-space art has a life: it emerges, grows, changes form, fades and is
   replaced. Some of it is clickable.
5. **Clicking is never required.** Same rule as the map: every bonus from clicking art is small, or
   repeats something you can get elsewhere (like the spark). Easter eggs give cosmetics and
   achievements, never power.
6. **Cheap and calm.** Canvas or SVG only, paused when the tab is hidden, drawn still under reduced
   motion (still art keeps its stage; only motion stops). Strict CSP: no inline scripts, `data:` SVG
   is fine.

`ui/look.js` now only tints the scene's sky (one start and end per age, never going backwards). The
interface no longer uses it.

## The engine (W1)

- **Milestones → world state.** A pure function `world(s)` in `ui/world.js` turns the game state into
  a list of facts:
  - what you own, with counts (`racks: 14`);
  - research done (`agents`, `asi`, …);
  - achievements;
  - lifetime milestones (first distill, first robot, 1 PFLOP…).

  Every artwork module reads these facts, never the age alone. Testable without a browser.
- **Growth, not switching.** Each art piece has a `born` time and eases in (fade and scale, about 2–4
  s). A piece that's being replaced morphs or dissolves into its successor; it never just vanishes.
- **A lifetime for free-space life.** Small creatures and phenomena (a spark of current, a neural blob,
  a drone, a comet) spawn, wander, grow and expire. Their kind and rate come from `world(s)`. Each has
  a hit area, a hover label (shared with the scene's existing tooltip) and an optional click.
- **Frames.** Card borders and dividers are drawn as SVG, outside the content box: a `::before` inset
  -6 px, using `border-image` or a mask, with `pointer-events: none`. Each frame part has stages chosen
  from `world(s)`. Never under text, and the same in both themes.

## Resets are moments, and leave traces (Eric: "distilling should have a type of effect on the UI too. and the shard thing")

The world follows the current run, as the scene does: distilling sends you back to 2027, and the world
replays from the spare room as you rebuild. What stays are the traces of resets, drawn from the prestige
counters (log-scaled, capped):
- **Distilling** condenses the world. Gutter life rushes to the chip; the chip squeezes into a smaller,
  brighter model; the frames flash; the background tree collapses to its root and regrows a level at a
  time. A new **Knowledge seed** sprouts at the foot of a gutter, and the seeds stay for good.
- **The Singularity** (and The Great Migration) pulls everything into one point. The chip shrinks to a
  white-hot dot and the gutters flare. **Intelligence Shard crystals** fall into the gutters and stay.
- Seeds and crystals are clickable: each opens its glossary card.

## The story, age by age

Every stage below is triggered by something you did (in brackets). The age makes the stages
available, not the timing.

| Age | Stage | Trigger | Chip | Frames and dividers | Free space (gutters and scene) |
|---|---|---|---|---|---|
| I | a | start | Grandma's i3, a sticker on it | plain, a pencil line | dust motes; a mouse cursor wanders |
| | b | first Gaming laptop | GPU with fans that spin per click | masking-tape corners | circuit traces start creeping up the gutters |
| | c | first Server Rack | accelerator board, heatsink | cable-tie notches, a status LED per card | traces branch; packets of light run along them (click one: a little compute) |
| | d | first Data Center / Distill | — | rack-rail edges with screw heads | traces knot into the first neural nodes |
| II | a | start (AGI) | AGI core, a pulsing ring | rails gain a soft data glow | neurons fire in cascades; clusters form and dissolve |
| | b | first Agent Cluster | — | dividers become dotted data buses | little agent sprites run errands between nodes (click: they wave; rarely an event) |
| | c | first Robotic Factory | — | rivets and hazard-stripe corners | robot arms grow from the gutter base; drones lift parts |
| | d | first AGI Cloud | — | | clouds of nodes float up into the sky band |
| III | a | start (SI) | self-designed chip, shape shifting | | the network rewires itself faster (bg tree) |
| | b | first Oversight Lab / alignment 70+ | | calm blue guard rails on cards | "overseer" eyes watch the agents |
| | c | misaligned (< 30) | the chip flickers red | frames crackle | glitch creatures, clickable to "patch" (a small trust bump, with a cooldown) |
| | d | first Singularity | | | the network collapses into a single bright point, then regrows |
| IV | a | start (Orbital) | the chip in a satellite bus | | the gutters' tops open onto low orbit; satellites cross |
| | b | first Lunar Factory | | solar-panel tiling on frame corners | moon dust trails; mass-driver launches |
| | c | first Orbital Ring | | an orbital-ring divider that slowly turns | debris to click away (a little uptime) |
| V | a | colonies | the chip, light-lagged (echo) | | planets appear in the gutters as you settle them |
| | b | first colony ship | | | ships travel planet to planet |
| VI | a | start (Stellar) | the chip inside a star | sun-glare edge | Dyson panels assemble around the sun in the scene |
| | b | each swarm layer | | one more shell ring per layer | solar flares to catch (click: compute) |
| VII | a | start (Cosmic) | the chip as a galaxy core | | probes branch star to star across the gutters |
| | b | first black hole | | lensing at the frame corners | an accretion disk; feed it by clicking |
| | c | galaxy over 50% | | | the gutters become the galaxy; the "It Was Always You" egg hides here |

The news ticker's frame follows the same steps:
- paper strip → LED marquee → holographic band → a laser link to orbit → a starlight readout.

Headlines keep the same font and contrast.

## Chunks

1. **W1, the engine** (done):
   - `world(s)` and its tests.
   - Born/ease/expire and hit areas for free-space life.
   - The frame layer on all three cards (pencil, then tape at I.b), crossfading between stages.
   - Reset moments, Knowledge seeds and Shard crystals.
   - Dust motes and a stray cursor (click it: it clicks for you) as the first life.
   - The dev override `?world=II.c` (or `recursion.setWorld('II.c')`) for checking.
   - Built as `ui/world.js`, `ui/life.js` and `ui/frames.js`. Gutters need a screen wider than about
     1460 px; on narrower screens the chip, frames and scene carry the world.
2. **W2–W5, every age** (done, 2026-12-09). Built in `ui/life.js` (SPECIES, SCENERY), `ui/frames.js`
   (FRAMES, the ticker) and `ui/art.js` (AURA):
   - **Gutter life, by stage:**
     - **Age I:** dust and a stray cursor; circuit traces from the first laptop; packets along them from
       the first rack (clickable); neurons from the first data center.
     - **Age II:** agents hopping between nodes (clickable); robot arms and drones from the first
       factory (drones clickable); clouds of minds.
     - **Age III:** self-rewriting glyphs; overseer eyes from the first Oversight Lab, watching the
       nearest glitch or agent; glitches when misaligned (click to patch).
     - **Age IV:** satellites; mass-driver launches; debris from the Ring (clickable).
     - **Age V:** your settled worlds as planets with city lights; colony ships between them
       (clickable).
     - **Age VI:** the sun with the swarm's panels orbiting it; flares to catch.
     - **Age VII:** stars and probes hopping between them; the black hole with its accretion disk
       (click to feed); the galaxy at VII.c, with the "It Was Always You" figure at its core.
   - **Frames, by stage:** pencil → tape → cable ties and an LED → rack rails and screws → a data glow →
     dotted data buses → hazard stripes and rivets → clean self-designed lines → blue guard rails →
     an orbit line → solar-panel corners → the turning ring → a light-lag echo → sun glare and
     sparkles → starry edges → lensing at the corners. Misaligned, the frames crackle.
   - **The ticker's label and bottom edge:** paper strip → LED marquee → holographic band → laser link →
     starlight. The headline never changes.
   - **The chip's surroundings:** an antenna and a satellite in orbit (IV), a light-lag echo (V), a
     corona (VI), galaxy arms (VII), on top of its existing five stages.
   - Rewards are small: one click's worth, or five for debris, flares and the black hole.
6. **W6, polish:**
   - Sound cues for clickable life.
   - Achievements for discoveries.
   - A performance pass on old phones.
   - Reduced-motion stills for every stage.
   - Light-theme versions of every stage.

Each chunk ends with a browser check at every stage it adds, in both themes, plus a contrast check:
no decoration may overlap a text box (a test walks the layout, ensuring every decorative layer has
`pointer-events: none` and sits outside the text's box).
