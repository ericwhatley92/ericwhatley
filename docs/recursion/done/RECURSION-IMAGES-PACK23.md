# RECURSION art pack 23: the chip's painted surface, one per stage (2026-12-23)

Visual pass V3 (RECURSION-VISUAL-PLAN.md): the chip is the thing you look at most, and before your first
reset it's a flat grey square. Each of its 12 stages gets a painted surface. The game lays it on the die,
the square under the glowing core, and keeps drawing the pins, the core, the blinking cells, the label,
the glow and the bling in code on top. So the **center of each picture stays calm and dark** (the core
covers about the middle 70%), and the character lives in the **border ring**.

12 separate images, square, opaque. Save them as `chip-0.png` … `chip-11.png` and drop them in chat.
Claude crops them square, converts them to 512 × 512 WebP in `site/assets/recursion/core/`, and lists the
stages in `CHIP_ART` in ui/art.js. Until then the chip stays as it is.

## The style block (paste first, for each image)

> A square game texture: the top-down surface of one computer chip's die, filling the whole square edge
> to edge, seen straight from above with no perspective. Painted in a cozy indie game style: soft
> painterly shapes with clean edges, light from the upper left, rich but not neon colors. The middle 70%
> of the square is calm, dark and low-detail (a glowing core will be drawn over it later); the interest is
> in the outer border ring: circuitry, materials and small details around the edges. No text, letters,
> numbers or logos. No background beyond the chip itself. 1024 × 1024 PNG.

Then add "The chip:" and one line from the table.

## The 12 stages

| file | stage | The chip: |
|---|---|---|
| chip-0 | Grandma's i3 (Age I, start) | an old, slightly dusty beige-grey laptop processor, worn silver edges, a tiny scratch, warm desk-lamp light |
| chip-1 | the gaming GPU | a black graphics chip with a thin RGB light strip glowing around its border, brushed metal heat spreader edges |
| chip-2 | the accelerator | a dark green circuit board die with dense copper traces in the border ring and small gold contacts, a cool data-center blue light |
| chip-3 | the AGI core | a deep teal die with glowing teal neural-like traces branching through the border ring, soft pre-dawn light |
| chip-4 | self-designed | a violet die whose border circuitry grows in organic, almost fractal patterns no human would draw, faint magenta glow |
| chip-5 | the orbital mind | a white and gold space-grade die with small solar-cell tiles in the border ring and foil-like edges, orange launch light |
| chip-6 | the light-lag mesh | a rust-red and ice-blue die with a mesh of fine lines in the border ring linking tiny nodes, like a map of distant worlds, Martian dusk light |
| chip-7 | the stellar engine | a die of white-gold metal with concentric panel rings around the edge, like a Dyson swarm seen from above, bright solar light |
| chip-8 | the galactic mind | a deep navy die with a faint spiral of tiny star points sweeping through the border ring, cold cyan starlight |
| chip-9 | the seed mind | a dark violet die with a few seed-like glowing pods along the border, connected by thin threads across empty space |
| chip-10 | the cosmic web | a near-black die with glowing filaments in the border ring branching and joining like the cosmic web, faint and cool |
| chip-11 | the last light | a nearly dark die, cooling embers of red and orange glowing faintly in the cracks of its border, everything else quiet and black |

## Redoing one

Copy the style block, then "The chip:" and that row's line, and save it under the same file name.

---

Wiring (Claude): center-crop to a square, 512 × 512 WebP at quality 0.86, into
`site/assets/recursion/core/chip-<stage>.webp`; add the stage numbers to `CHIP_ART` in ui/art.js. A prestige
tier's die texture (die-1 … die-5) still takes over once you've reset.
