# BUTTERFLY EFFECT art pack 02: Terminal B (2026-12-25)

Level 2 runs today on a CSS-drawn terminal and OpenMoji icons. This pack paints it the same way pack 01
paints the Block:

1. **The backdrop**: one painting of the Terminal B gate area at dawn. It replaces the CSS terminal. The
   clickable things stay as icons on top, so the painting must leave them out.
2. **31 ending cards**: the picture on the front page of *The Daily Layover* for every ending.

How to hand it over: save the files with the names below and drop them in chat (or zip them). Claude
converts them to WebP: the backdrop goes to `site/assets/butterfly/terminal-day.webp` at 1920 × 1080, and
the cards go to `site/assets/butterfly/endings/<id>.webp` at 512 × 512. Claude also cuts the sheets apart
and switches the art on in `site/js/butterfly/main.js` (`BACKDROP.terminal` and `PAINTED.terminal`).
Anything without a painting keeps its icon, so a few at a time is fine.

Rules for every image: original characters only. No real people, airlines, brands, logos, flags or
readable text: boards and signs are blank or show gray squiggles. Nothing gory or scary. Absurd and warm,
like a cozy picture book.

---

## Part 1: the backdrop

### Style block (paste first)

> Cozy storybook game background: a 2D side-on cutaway of one airport gate area, like a diorama or a
> stage set. Seen straight on at eye level, with no perspective vanishing point. Flat painted shapes with
> a thick dark brown outline, soft gouache texture, and friendly, slightly chunky proportions, like an
> indie puzzle game. Early-morning light pours through a long window wall: a pale blue sky fading to
> peach at the horizon. No people, no animals, no text, letters, numbers or logos anywhere. 16:9,
> 1920 × 1080 PNG.

### Prompt: `terminal-day.png`

> The Terminal B gate area at 5 in the morning. Positions run left to right; heights are measured from
> the top of the picture.
>
> 1. **Ceiling, top 4%**: exposed gray steel rafters across the full width.
> 2. **Window wall, 4–44% down, full width**: tall glass panes in slim gray frames. Through them, a
>    gray tarmac strip at the bottom of the view. A chubby white passenger jet with a plain teal tail
>    is parked at 58–84% across, with no markings. A small control tower stands at 88–92% across.
> 3. **Departures board, 7–25% across, 9–24% down**: a big black flip-board hanging from the ceiling.
>    Its rows are blank amber dashes.
> 4. **Floor, from 70% down to the bottom**: warm beige terrazzo. A long moving walkway with a dark
>    ribbed belt runs along the bottom at 22–78% across, 87–95% down.
> 5. **VIP lounge, 1–18% across, 46–72% down**: a frosted glass box with a deep leather armchair and a
>    potted palm inside.
> 6. **Coffee kiosk, 22–32% across, 50–71% down**: a small terracotta coffee stand with a chalkboard
>    (blank) and a shiny espresso machine.
> 7. **Duty-free stand, 35–47% across, 48–71% down**: a lilac boutique counter with glass shelves of
>    pretty perfume bottles.
> 8. **Pillar, 51.5–54.5% across**: a slim silver column from floor to ceiling. A small beige thermostat
>    box is on it at about 48% down.
> 9. **Baggage hatch, 57–65% across, 54–70% down**: a square hatch with rubber flaps in the wall, and
>    the end of a conveyor belt poking out.
> 10. **Gate desk, 70–83% across, 60–71% down**: a teal gate-agent desk with a gooseneck microphone and
>     a small retirement cake box on it.
> 11. **Charging station, 85–90% across**: a slim post with plug sockets beside the desk.
> 12. Rows of linked blue gate seats along the floor between the stands, with gaps.
>
> Leave clear, uncluttered floor space by each stand, at the gate desk, at the seats at the bottom left
> and bottom right, and at the top of the pillar: game icons stand there. No people, no beagle, no
> pigeon, no luggage, no ukulele: the game adds those.

If it comes out with things that should be left out, ask for "the same picture with no X". If the layout
drifts, it's still usable: Claude can nudge the icon positions to match.

---

## Part 2: the ending cards

**31 cards, square, on 4 sheets** (three of 3 × 3, one of 2 × 2). One card = one moment, readable at
200 px on a newspaper front page.

### Style block (paste first, every sheet)

> Square illustrations for a newspaper front page in a cozy puzzle game: a 3 × 3 sheet of 9 separate
> pictures in equal square cells with a thin cream gap between them. No borders, no frames, no captions.
> Storybook gouache style: thick dark brown outlines, chunky friendly characters with simple dot eyes and
> big expressions, flat warm colors with soft texture, and gentle shading. One clear focal moment per
> picture, with simple airport backgrounds. Absurd, warm, funny. No text, letters, numbers, logos or
> flags anywhere: boards, signs and papers are blank. 1536 × 1536 PNG.

Then say "a 3 × 3 sheet, 9 separate pictures, in this order, left to right, top to bottom:" and paste that
sheet's numbered list. For sheet 4, say "a 2 × 2 sheet of 4 pictures" instead.

### The recurring cast (paste with every sheet)

> Recurring characters; keep them consistent:
>
> - **Wendell**: a kind, round gate agent in his sixties, bald with a white fringe, a teal uniform
>   vest and a tie.
> - **Biscuit**: a tricolor beagle in a little blue working vest.
> - **Gerald**: a plump gray city pigeon with an iridescent green neck.
> - **June**: a bright eight-year-old girl with two puffy pigtails, a yellow raincoat and an
>   unaccompanied-minor lanyard.
> - **Vela**: a pop star in her twenties trying to go unnoticed, in a huge purple hoodie and round
>   sunglasses.
> - **Ambassador Thorne**: a tall, stern woman in a navy suit with a silver chignon.
> - **Ambassador Kask**: a short, gruff man with a black beard and a gray three-piece suit.
>   Thorne's and Kask's countries are made up, so no flags.
> - **Commander Sato**: an astronaut in her forties with a short black bob, in a white mission
>   jumpsuit with no patches.
> - **Captain Okafor**: a cheerful airline pilot, a woman with short gray locs, a navy uniform and a
>   captain's hat.

### Sheet 1: `endings-t1.png` (the gate)

| # | id | picture |
|---|----|---------|
| 1 | `quiet` | A traveler slumped in a gate seat reading a magazine, empty coffee cup, a big window behind with a plane taking off. Calm and a little boring. |
| 2 | `searched` | Biscuit the beagle sitting proudly beside an open briefcase overflowing with wheels of brie, while Thorne pinches her nose. |
| 3 | `omelette` | Thorne in the VIP lounge, eyes closed in bliss, holding up a fork with a fluffy cheese omelette. A tiny chef beams behind her. |
| 4 | `honolulu_early` | Captain Okafor's jet lifting off at sunrise while a mountain of colorful suitcases sits forgotten on the tarmac. |
| 5 | `phoneless` | A crowd of travelers at the gate talking, laughing, playing cards, two strangers holding hands, a dead phone charger in the foreground. |
| 6 | `wendell_naps` | Wendell fast asleep in a gate chair with a party hat askew, a retirement cake and streamers around him, colleagues tiptoeing. |
| 7 | `wendell_song` | Wendell at the gate microphone with his eyes closed, singing his heart out, travelers holding up lighters and phones. |
| 8 | `pigeon_dutyfree` | Gerald strutting among perfume bottles in a glittering mist, very pleased with himself. |
| 9 | `sato_pigeon` | Commander Sato on a gate bench sharing a sandwich with Gerald, both looking out the window at the sky. |

### Sheet 2: `endings-t2.png` (the terminal)

| # | id | picture |
|---|----|---------|
| 1 | `grandma_guitar` | A delighted grandmother in a cardigan strumming a sparkly purple guitar on a gate seat. |
| 2 | `silence` | Thorne and Kask side by side in airplane seats 3A and 3B, arms crossed, facing away from each other, thundercloud between them. |
| 3 | `kask_smiles` | Kask on an airplane, reading a small handwritten note (blank squiggles), a surprised little smile under his beard. |
| 4 | `karaoke_night` | A crowd of stranded travelers singing karaoke at the gate under a disco ball made of foil, Wendell clapping happily. |
| 5 | `bunny` | A white fluffy bunny sitting very properly in a big chair at a long summit table among serious diplomats. |
| 6 | `vela_spotted` | Vela in her hoodie and sunglasses frozen mid-sip as a ring of fans with phones closes in around her. |
| 7 | `evacuated` | Travelers streaming out of the terminal onto the tarmac in a pink, sparkling perfume cloud, some holding their noses, some swooning. |
| 8 | `bags_mixed` | A skier on a beach in a puffy parka and a beachgoer in the snow in a swimsuit, each looking at the other's suitcase. |
| 9 | `hawaiian` | Thorne at a formal dinner in a loud tropical flower shirt, the stiff dignitaries around her loosening their ties. |

### Sheet 3: `endings-t3.png` (the city)

| # | id | picture |
|---|----|---------|
| 1 | `vela_concert` | Vela on a gate seat playing a ukulele, a happy crowd sitting on the carpet around her, the window behind her full of rain. |
| 2 | `june_show` | June standing on a gate seat fanning out a deck of cards, an amazed crowd gasping. |
| 3 | `june_desk` | June standing on a stool at the gate desk, speaking into the microphone like a pro, Wendell behind her giving a thumbs up. |
| 4 | `biscuit_june` | Biscuit licking June's face as she hugs him, a security officer pinning a medal on his vest. |
| 5 | `biscuit_stowaway` | Biscuit nose-to-beak with Gerald, who is peeking out of a carry-on bag looking guilty. |
| 6 | `shutdown` | A dark, closed terminal at night, hundreds of travelers asleep on the carpet in rows, one night light glowing. |
| 7 | `wendell_director` | Wendell in a director's suit with a little crown-shaped name pin, standing on the gate desk while the staff cheer. |
| 8 | `mars_scrub` | A tall white rocket on a launch pad at night, a red stop light glowing and mission control people throwing up their hands. |
| 9 | `summit_collapse` | An empty summit table with two empty chairs and a cracked water glass, storm clouds through the window. |

### Sheet 4: `endings-t4.png` (2 × 2: the world and beyond)

| # | id | picture |
|---|----|---------|
| 1 | `napkin` | Thorne and Kask in a crowded gate bar shaking hands over a cocktail napkin covered in squiggles, everyone around them cheering. |
| 2 | `vela_viral` | A giant world map dotted with glowing screens, each showing Vela playing ukulele at the gate. |
| 3 | `gerald_mars` | Gerald in a tiny round space helmet looking out a rocket porthole at the red planet. |
| 4 | `rover_june` | A rover on a red Mars plain pointing its little camera at a heart-shaped rock. A tiny drawing of June is taped to the rover. |

### If one card comes out wrong

Re-run just that card: paste the style block and the cast, but ask for "one square picture, 1024 × 1024"
instead of a sheet, followed by that row's picture text. Name it `<id>.png`.
