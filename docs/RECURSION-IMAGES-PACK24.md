# RECURSION art pack 24: the scene's foreground, one per Age (2026-12-23)

Visual pass V4 (RECURSION-VISUAL-PLAN.md): the scene under the chip is now taller, and its painted
backdrop drifts slowly and leans away from your mouse. A **near layer** in front of the skyline gives it
depth: it moves faster than the backdrop, so the scene reads as a real place you're looking into.

10 images, one per Age, **transparent**, very wide and short: silhouettes along the bottom edge only
(the top two thirds of each image are empty), so they frame the skyline without hiding the buildings you
own. Each must **tile seamlessly left to right**, because it repeats as it scrolls. Save them as
`fg-1.png` … `fg-10.png` and drop them in chat. Claude converts them to WebP in
`site/assets/recursion/scenes/` and lists the Ages in `SCENE_FG` in ui/diorama.js.

## The style block (paste first, for each image)

> A very wide, short game foreground strip on a transparent background, 2048 × 256 PNG, that tiles
> seamlessly left to right (the left and right edges must line up). Only the bottom third holds anything:
> dark foreground silhouettes with a soft rim light from the upper left, painted in a cozy indie game
> style with soft shapes and clean edges. The top two thirds are fully transparent. The shapes are low,
> sparse and dark so a skyline behind them stays visible. No text, letters, numbers, logos or people.

Then add "The foreground:" and that Age's line.

| file | Age | The foreground: |
|---|---|---|
| fg-1 | I, the AI Age | the edge of a small town at night: a low picket fence, tufts of grass, a mailbox, a cable dipping between two wooden poles, warm window light on the rims |
| fg-2 | II, AGI | outskirts at dawn: chain-link fence, a delivery drone resting on a crate, cable spools, pale teal rim light |
| fg-3 | III, Superintelligence | a city rooftop edge: air vents, antenna masts, a low parapet, violet and magenta rim light |
| fg-4 | IV, Orbital | a launch site's edge: gantry legs, fuel pipes, a low blast wall, orange launch-flame rim light |
| fg-5 | V, Interplanetary | Martian ground: low red rocks, a rover track, a small habitat airlock pipe, rust and ice rim light |
| fg-6 | VI, Stellar | the edge of a space station deck: railings, folded solar panels, bright white-gold rim light |
| fg-7 | VII, Cosmic | dark asteroid rocks drifting low, with faint cyan starlight on their edges |
| fg-8 | VIII, Intergalactic | a few dark crystal shards and drifting dust, a dim violet rim |
| fg-9 | IX, Universal | sparse dark rubble and thin glowing filaments trailing along the ground, very faint |
| fg-10 | X, the Last Age | nearly black ground with a few cooling embers glowing red in cracks, and far right the warm square of a kitchen window on the ground |

---

Wiring (Claude): check the left and right edges match; WebP at quality 0.86 into
`site/assets/recursion/scenes/fg-<age>.webp`; add the Age numbers to `SCENE_FG` in ui/diorama.js.
