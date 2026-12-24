# RECURSION art pack 25: the world behind the page, one per Age (2026-12-23)

Visual pass V5 (RECURSION-VISUAL-PLAN.md): a painted backdrop fills the whole window behind the game, so
the world shows in the margins, the gaps between the cards and around the header on every screen, not
only on wide ones. The game darkens it heavily and the cards stay opaque, so it never sits behind text.
Until an Age's picture arrives, that Age gets a slow glow in its color.

10 images, one per Age, **opaque**, wide (16:9), **dark and low-contrast** with the interest at the
**edges and corners** (the middle is mostly covered by the game). Save them as `world-1.png` …
`world-10.png` and drop them in chat. Claude converts them to WebP (about 1920 × 1080, quality 0.8) in
`site/assets/recursion/scenes/` and lists the Ages in `WORLD_ART` in main.js.

## The style block (paste first, for each image)

> A wide 16:9 painted game background, 1920 × 1080, in a cozy indie style: soft painterly shapes with
> clean edges, gentle atmospheric depth, rich but muted colors. Dark and low-contrast overall, because
> it sits far behind the game's panels; the middle 60% is calm and nearly empty, and the details live at
> the left and right edges and the corners. One key light as given. No text, letters, numbers, logos or
> people's faces.

Then add "The world:" and that Age's line.

| file | Age | The world: |
|---|---|---|
| world-1 | I, the AI Age | a quiet small town at night seen from a hill: warm lit windows at the left and right edges, telephone wires, a few stars, warm desk-lamp light |
| world-2 | II, AGI | the town's outskirts before dawn: warehouses and data centers glowing teal along the edges, delivery drones as tiny lights, pre-dawn teal |
| world-3 | III, Superintelligence | a city skyline at twilight framing both sides, a faint violet and magenta aurora overhead |
| world-4 | IV, Orbital | Earth's curved night side along the bottom edge with city lights, satellites as small points, orange dawn on the horizon at one side |
| world-5 | V, Interplanetary | Mars dusk: rust-colored ridges at the edges, a thin blue sunset, a far icy moon in one corner |
| world-6 | VI, Stellar | deep space near a huge sun glowing white-gold at one edge, faint swarm panels catching its light |
| world-7 | VII, Cosmic | the Milky Way seen from far outside, a spiral glowing softly at one corner, cold cyan starlight |
| world-8 | VIII, Intergalactic | the dark between galaxies: a few small distant galaxies at the edges, dim violet |
| world-9 | IX, Universal | the cosmic web: faint glowing filaments reaching in from the edges, mostly dark |
| world-10 | X, the Last Age | nearly black, the last few red embers of stars at the edges, and in one bottom corner the small warm window of a kitchen |

---

Wiring (Claude): WebP at about 1920 × 1080 into `site/assets/recursion/scenes/world-<age>.webp`; add the
Age numbers to `WORLD_ART` in main.js.
