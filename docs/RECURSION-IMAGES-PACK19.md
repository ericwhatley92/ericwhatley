# RECURSION art pack 19: achievement icons (2026-12-19)

Eric: "I would also like to see achievements laid out in the icon way that cookie clicker is. I think a hover
over them tells you what they are. give me a list of icons to generate for them."

Records now shows the achievements (154 with layer 6) as a grid of icons, each with a card on hover (or a tap). An
achievement you have is in full color, one you don't is a dark shape, and a hidden one is a "?" until
you earn it. Until the pictures come, each icon is an emoji. Like Cookie Clicker, a ladder of
achievements (click 1, 100, 1,000…) uses one picture, and the step shows in the frame the game draws
around it: bronze, silver, gold, platinum, diamond, cosmic. So the pictures need **no frame or background**.
That makes **119 pictures** for 154 achievements (the last two came with layer 6, the laptop inside).

**How to make them.** Paste the style block, then ask for one sheet at a time: "a 4 × 4 sprite sheet,
16 separate icons, in this order, left to right and top to bottom". Paste the sheet's list as it is. Save
each sheet as the filename shown, zip them, and drop the zip in chat. Claude cuts each sheet into its 16
icons, cleans the edges, converts them to WebP, and wires them in (`site/assets/recursion/ach/<name>.webp`,
listed in `ACH_ART` in ui/ach-icons.js). If a sheet comes out uneven or an icon drifts in style, ask for
just that one icon instead and save it as `<name>.png` (the names in the tables). Single icons and sheets
can be mixed in one zip.

No real logos, brands, people's faces or readable text or numbers anywhere.

---

## The style block (paste first, every time)

> Game achievement icons, a 4 × 4 sprite sheet on a transparent background: 16 separate icons in a
> square grid of equal cells, each icon centered in its cell with clear empty space around it, nothing
> crossing into the next cell, no grid lines, no borders or frames, no background tiles. Bold, chunky
> painted icon style like a cozy indie incremental game: thick dark outline, simple readable shapes,
> soft shading lit from the upper left, rich saturated colors (deep blues and purples for space, warm
> honey, cream and rust for Grandma's kitchen, bright greens and cyans for computers). Each icon must
> read clearly at 40 × 40 pixels: one main object, little detail. No text, letters, numbers or logos.
> 1024 × 1024 PNG.


## Sheet 1: `ach-sheet-1.png` (16 icons)

| # | name | icon | for |
|---|---|---|---|
| 1 | click | A glowing fingertip pressing down on a small square computer chip, a little spark where they touch | click1, click100, click1k, click10k, click50k |
| 2 | servers | A short stack of three server units with blinking green and blue lights on their fronts | b10, b100, b500, b1000 |
| 3 | datacenter | A low windowless data center building with big cooling fans on its roof | dc1 |
| 4 | model | A friendly little robot head with round glowing eyes, made of a computer chip | gen1, gen5, gen8, gen12, gen15 |
| 5 | paper | A rolled research paper tied with a ribbon, a small lightbulb drawn on its seal | tech5, tech12 |
| 6 | flop | A golden abacus whose beads are glowing like tiny lights | flopM, flopG, flopT, flopP, flopE, flopZ |
| 7 | agi | A glowing pink brain with circuit lines running through it | age2 |
| 8 | won | A curling arrow that loops back into itself, made of light | won |
| 9 | distill | A glass distillation flask with a bright blue drop falling from its spout into a small vial | distill1, distill5, distill25, distill50 |
| 10 | tree | A small round tree whose branches are circuit traces with glowing nodes for leaves | tree5, treeAll |
| 11 | keystone | A carved stone keystone of an arch, with one gold key-shaped notch | keystone |
| 12 | bridge | A little stone arch bridge joining two floating islands | bridge |
| 13 | arborist | A pair of pruning shears in front of a neatly trimmed, glowing tree | arborist |
| 14 | depth | A round hole with a staircase spiralling down into a glowing deep | depth10 |
| 15 | wall | A brick wall with a glowing data cable running into it and stopping | wall |
| 16 | trust | A warm golden heart held between two open hands | trust90 |

## Sheet 2: `ach-sheet-2.png` (16 icons)

| # | name | icon | for |
|---|---|---|---|
| 1 | villain | A cartoon villain's top hat and curly black moustache | trust10 |
| 2 | policy | A rolled-up official scroll with a red wax seal | policy3 |
| 3 | events | A ballot box with a paper slip half inside the slot | events10 |
| 4 | oldlaptop | A chunky old beige laptop, open, with a pixel-art solitaire card on its screen | old1 |
| 5 | upgrade | A wrench crossed with an upward-pointing green arrow | up1, up15 |
| 6 | mouse | A sleek computer mouse with a soft glow along its edge | clickup |
| 7 | spark | A bright yellow lightning-bolt spark bursting from a small cloud | spark1, spark25, spark100 |
| 8 | asi | A single large all-seeing eye made of soft light, calm and kind | age3 |
| 9 | align | A human hand and a robot hand shaking | align80 |
| 10 | lastinvention | A lightbulb with a tiny glowing brain inside instead of a filament | asi |
| 11 | arcology | A tall rounded city-tower covered in green terraces and lights | arcology |
| 12 | sing | A swirling purple-blue spiral vortex, like a small galaxy, pulling in specks of light | sing1, sing5, sing10 |
| 13 | liftoff | A small white rocket lifting off on a plume of orange flame | age4 |
| 14 | orbit | A satellite with solar panels and a glowing server rack in its middle | orbit25 |
| 15 | moon | A pale grey moon with a small domed factory on its surface | lunar |
| 16 | ring | A thin glowing ring circling a small blue Earth | ring1, ring5 |

## Sheet 3: `ach-sheet-3.png` (16 icons)

| # | name | icon | for |
|---|---|---|---|
| 1 | decree | A megaphone with a little ribbon of paper coming out | decree |
| 2 | mars | A red planet with a tiny torch-like rocket flame streaking toward it | torch |
| 3 | worlds | Four small planets in a row: a grey one, a red one, an icy white one, an orange hazy one | worlds4 |
| 4 | solarmind | The Sun with a soft circuit pattern on its face | solar |
| 5 | stellar | A big golden star with scaffolding around one side | stellar |
| 6 | swarm | A cloud of small hexagonal mirrors catching sunlight | swarm1 |
| 7 | halfsun | A sun half covered by a dark shell of panels | halfsun |
| 8 | matrioshka | A sun wrapped in four nested glowing shells, like nesting dolls cut open | layers4 |
| 9 | stellarmind | A bright white-blue star with a small brain-shaped glow at its center | stellarmind |
| 10 | eclipse | A black disc completely covering a sun, only a bright thin halo around its edge | eclipse |
| 11 | cosmic | A purple and blue nebula with a few bright stars | cosmic |
| 12 | probe | A sleek silver interstellar probe with a long glowing trail | probe1 |
| 13 | blackhole | A black hole with a bright orange swirling accretion disk | bhhot |
| 14 | billion | A dense cluster of countless tiny golden stars | billion |
| 15 | galmind | A spiral galaxy with a soft brain-like glow at its core | galmind |
| 16 | intergal | A shooting light crossing the dark between two tiny galaxies | intergal |

## Sheet 4: `ach-sheet-4.png` (16 icons)

| # | name | icon | for |
|---|---|---|---|
| 1 | ship | A message in a glass bottle with a tiny galaxy inside it, drifting | ship1 |
| 2 | galaxies | Several small spiral galaxies of different colors grouped together | gal10 |
| 3 | localmind | A brass telescope pointed at a cluster of galaxies | localmind |
| 4 | fold | A sheet of starry sky being folded in half like paper | fold1, fold3 |
| 5 | lend | Two cupped hands passing a small glowing universe-bubble | ukfocus |
| 6 | regress | A stack of turtles, each standing on the back of the one below, disappearing downward | regress |
| 7 | transcend | A figure-less burst of white light rising upward with sparkles | t_first |
| 8 | law | Balanced golden scales with a tiny star on one pan and a tiny planet on the other | t_rules |
| 9 | qed | A drafting triangle and compass crossed over a chalk-white square symbol | t_proof, t_tierv |
| 10 | harmony | Two music notes joined by a glowing curved line | t_harmony, t_harmonies |
| 11 | eras | An hourglass with stars instead of sand | t_era3 |
| 12 | scholar | A tall stack of old leather books with a pair of round spectacles on top | t_laws |
| 13 | universal | A glowing infinity loop made of starlight | universal |
| 14 | web | A glowing blue cosmic web of threads with bright knots where they meet | web |
| 15 | lastage | A single candle burning in the dark | lastage |
| 16 | enough | A warm chocolate-chip cookie on a small white plate | enough |

## Sheet 5: `ach-sheet-5.png` (16 icons)

| # | name | icon | for |
|---|---|---|---|
| 1 | deeper | A cookie with a tiny kitchen window glowing inside it | deeper3 |
| 2 | endings | Eight small plates arranged in a circle on a table, viewed from above | endings |
| 3 | heat | A thermometer with its red line all the way to the top, frost around its base | heat |
| 4 | andromeda | A large pink-and-blue spiral galaxy seen at a tilt | andromeda |
| 5 | pop | A small black hole bursting into a flash of white light | pop |
| 6 | milkyway | A wide band of the Milky Way across a dark sky | milkyway |
| 7 | simnews | A newspaper with a smaller newspaper printed on its front page, and a smaller one inside that | turtles |
| 8 | migration | A battered suitcase with a planet sticker and a star sticker | mig1, mig2 |
| 9 | habitat | A rotating ring-shaped space habitat with green inside | habitat |
| 10 | auto | A brass gear turning by itself with little motion lines | auto1 |
| 11 | answer | A twenty-sided die and a small towel folded beside it | answer |
| 12 | offgrid | An unplugged power plug with a little leaf growing from it | offgrid |
| 13 | handcrafted | An open hand with small sparkles, a callus on the fingertip | streak |
| 14 | balance | A perfectly level golden balance with equal small weights | fifty |
| 15 | smokestack | A brick factory chimney with a big plume of grey smoke | gasonly |
| 16 | hardware | A bolt and a nut and a small circuit board, no screen | nomodel |

## Sheet 6: `ach-sheet-6.png` (16 icons)

| # | name | icon | for |
|---|---|---|---|
| 1 | grandmacompute | A grandmother's knitted tea cozy covering a laptop | oldonly |
| 2 | debris | Bits of space junk and a broken solar panel tumbling in orbit | kessler |
| 3 | box | A cardboard box with a soft glow coming out of a gap in the lid | boxed |
| 4 | offrails | A little toy train jumping off its curved track | misfit |
| 5 | handsoff | Two raised open hands, palms out, with a calm smile mark between them | idle |
| 6 | konami | A retro game controller with a plus-shaped pad and two round buttons | konami |
| 7 | sudo | A brass key with a small crown on its bow | sudo |
| 8 | paperclip | A shiny silver paperclip, large, with a few small paperclips around it | paperclip |
| 9 | hello | A waving hand coming out of an old computer monitor | hello |
| 10 | ticker | A strip of scrolling news ticker tape curling in a loop | ticker |
| 11 | frenzy | A computer chip with flames coming off it and speed lines | frenzy |
| 12 | throttle | A chip with wavy heat lines rising and a small red thermometer beside it | hold |
| 13 | owl | A small owl sitting on a laptop at night, a crescent moon behind | night |
| 14 | lightswitch | A light switch with half the icon in daylight and half in night | lights |
| 15 | credits | A film clapperboard with a small star on it | credit |
| 16 | phone | An old rotary telephone with a heart on the dial | grandma |

## Sheet 7: `ach-sheet-7.png` (16 icons)

| # | name | icon | for |
|---|---|---|---|
| 1 | recurse | Two arrows chasing each other in a circle, each smaller one inside the next | recurse |
| 2 | library | Tall library shelves full of glowing books | know100, know1000 |
| 3 | venture | A leather briefcase with a small sprouting seedling on top | venture1, venture25 |
| 4 | style | A painter's palette with a brush, bright dabs of paint | style |
| 5 | cabinet | A glass trophy cabinet with small cups and medals inside | ach50 |
| 6 | minimal | A single green leaf floating, very simple | minimal |
| 7 | speedrun | A stopwatch with motion lines and a tiny lightning bolt | speedrun |
| 8 | patience | A snail with a little clock for a shell | patience |
| 9 | hoard | A plump money sack overflowing with gold coins | hoard |
| 10 | smell | A cookie with three wavy lines of warm smell rising from it | cookie |
| 11 | recipe | An old handwritten recipe card, stained and worn, a wooden spoon beside it (no readable writing) | recipe |
| 12 | bulb | A cracked lightbulb with a tiny puff of smoke | bulb |
| 13 | homevisit | A cozy little cottage with a warm lit window and smoke from its chimney | homevisit |
| 14 | cookiejar | A glass cookie jar full of cookies, its lid tilted | cookie1, regular |
| 15 | sunday | A set dinner table for two with a candle and a pie | sundays |
| 16 | cuckoo | A wooden cuckoo clock with a little bird popping out | cuckoo |

## Sheet 8: `ach-sheet-8.png` (7 icons)

(Only 7: ask for "a 4 × 4 sheet with 7 icons, the rest of the cells empty".)

| # | name | icon | for |
|---|---|---|---|
| 1 | nahai | A hand doing a cheeky "nah" wave in front of an official stamp | nahai |
| 2 | tray | A baking tray of golden cookies straight from the oven, steam rising | tray |
| 3 | bsod | A small laptop with a bright blue screen and a frowning face on it | bsod |
| 4 | rockets | Five tiny rockets flying in an arc toward a moon | liftoff |
| 5 | respec | Two circular arrows around a small glowing tree node | respec |
| 6 | innerverse | A tiny laptop on a kitchen table whose screen shows a little universe of swirling stars | inner10 |
| 7 | crumbs | A small heap of golden cookie crumbs that sparkle faintly, like stardust | crumbs1, inner3 |

---

Wiring (Claude): cut each sheet in a 4 × 4 grid (256 px cells), trim to the icon, pad it to a square,
96 × 96 WebP in `site/assets/recursion/ach/`, then add the names to `ACH_ART` in ui/ach-icons.js. The
grid shows them at 40 px; the frame color comes from the tier in `ACH_ICON`.

**Wired 2026-12-19:** 117 of 119 came in `Recursion-Achievement-Sheets.zip` (sheets 1–8, transparent, every
icon inside its cell). Still to paint: sheet 8's **6 `innerverse`** and **7 `crumbs`** (the sheet was made before
layer 6 added them); until then those show their emoji. Ask for just those two and save them as
`innerverse.png` and `crumbs.png`. **Pack 20** (RECURSION-IMAGES-PACK20.md) has all four missing pictures in one 2 × 2 sheet.

**Added with r13 (2026-12-19): 2 more pictures**, same style block, ask for them as single icons:

| name | icon | for |
|---|---|---|
| longdark | A black, starless sky with one tiny warm flicker of light in the middle | dark1 |
| lastlight | A small candle flame cupped in two hands against total darkness | light25, light100 |

**Tiers (r13):** the step now also shows in the picture itself, in code: a metal outline traced round the
icon's own shape (bronze, silver, gold, platinum, diamond, cosmic), gold and up glowing, diamond with a
sparkle, cosmic cycling its colors, and a star in the corner per step. No extra pictures are needed for it.

