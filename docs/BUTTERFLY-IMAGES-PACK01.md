# BUTTERFLY EFFECT art pack 01: The Block (2026-12-25)

The game runs today on a CSS-drawn street and OpenMoji icons. This pack paints the two places where art
matters most:

1. **The backdrop**: one painting of Maple Street at 7 a.m. that replaces the CSS buildings. The clickable
   things stay as icons on top, so the painting must leave them out.
2. **31 ending cards**: the picture on the newspaper front page for every ending.

How to hand it over: save the files with the names below and drop them in chat (or zip them). Claude
converts them to WebP (backdrop 1920 × 1080 at `site/assets/butterfly/block-day.webp`, cards 512 × 512 at
`site/assets/butterfly/endings/<id>.webp`), cuts the card sheets apart, and switches each one on in
the game (`BACKDROP` and `PAINTED` in `site/js/butterfly/main.js`). Anything without a painting keeps
its icon, so it's fine to deliver a few at a time.

Rules for every image: original characters only, no real people, brands, logos, flags or readable text
(signs and papers are blank or show gray squiggles), nothing gory or scary. Absurd and warm, like a
cozy picture book.

---

## Part 1: the backdrop

### Style block (paste first)

> Cozy storybook game background, a 2D side-on cutaway of one city street like a diorama or a stage set,
> seen straight on at eye level, no perspective vanishing point. Flat painted shapes with a thick dark
> brown outline, soft gouache texture, warm early-morning light from the upper right, long soft shadows to
> the left, a pale blue sky fading to peach near the rooftops. Friendly, slightly chunky proportions like
> an indie puzzle game. No people, no animals, no vehicles, no text, letters, numbers or logos anywhere.
> 16:9, 1920 × 1080 PNG.

### Prompt: `block-day.png`

> Maple Street at 7 in the morning, left to right, all buildings standing on one sidewalk along the
> bottom third of the picture, with a gray asphalt street with a dashed yellow center line across the
> bottom quarter:
>
> 1. **Far left, 0–27% of the width**: a small two-story corner café with terracotta walls, a striped
>    teal-and-cream awning, a big warm-lit front window and a brown door. Its roofline is about 30% down
>    from the top of the image.
> 2. **27–52%**: a tall, pale stone bank with columns and tall blue windows, its roof near the very top
>    of the image. A plain wooden window-washer's scaffold platform hangs on two ropes across its middle,
>    about 20% down from the top. Empty.
> 3. **52–75%**: a brick apartment building, rusty red, four rows of cream windows, a black iron fire
>    escape down its right side. One window on the third floor, about 25% down and 63% across, has a
>    sunny empty windowsill and a geranium pot.
> 4. **75–100%**: a cheerful yellow bakery, one story, striped red-and-cream awning, a glass bus shelter
>    with a teal roof on the sidewalk in front of its left half.
> 5. A black telephone wire sags from the left edge to the top of the bank at about 13% down. A traffic
>    light pole stands at the curb at 52% across.
> 6. A zebra crosswalk crosses the street at 58–68% across.
> 7. A small teal arrow-shaped sign at the far right of the street with no text.
>
> Leave clear, uncluttered space on the sidewalk in front of the café door, beside the bank, by the
> crosswalk and by the bus shelter: game icons will stand there. No festival banner (the game draws it).
> No hydrant, postbox, newspaper box, payphone, cars, people, dog, cat or birds: the game adds those.

If it comes out with things that should be left out, ask for "the same picture with no X". If the
layout drifts, it's still usable: Claude can nudge the icon positions to match the painting.

---

## Part 2: the ending cards

**31 cards, square, on 4 sheets of 3 × 3** (the last sheet has 4). One card = one moment, readable at
200 px on the front page of a newspaper.

### Style block (paste first, every sheet)

> Square illustrations for a newspaper front page in a cozy puzzle game, a 3 × 3 sheet of 9 separate
> pictures in equal square cells with a thin cream gap between them, no borders, no frames, no captions.
> Storybook gouache style: thick dark brown outlines, chunky friendly characters with simple dot eyes and
> big expressions, flat warm colors with soft texture, gentle shading, one clear focal moment per picture,
> simple backgrounds. Absurd, warm, funny. No text, letters, numbers or logos anywhere (signs and papers
> are blank). 1536 × 1536 PNG.

Then say "a 3 × 3 sheet, 9 separate pictures, in this order, left to right, top to bottom:" and paste
that sheet's numbered **picture** column. For sheet 4 add "a 2 × 2 sheet of 4 pictures" instead.

### The recurring cast (paste with any sheet that uses them)

> Recurring characters, keep them consistent: **Gus**, a grumpy retired man in his seventies, flat cap,
> cardigan, bushy white mustache. **Rex**, his scruffy golden mutt with one floppy ear. **Mayor Pell**, a
> woman in her fifties with a silver bob, a red suit and a big campaign smile. **Lena**, a nervous young
> woman in her twenties with curly dark hair and a blue blazer. **Theo**, a lanky young man with messy red
> hair in jogging clothes. **Priya**, a barista with a long black braid and a green apron. **Marco**, a
> stocky window washer with a bushy black beard and orange overalls. **Mr. Whiskers**, a fat orange tabby
> cat. **Dr. Ruiz**, an astronomer in her sixties, gray bun, round glasses, a long coat.

### Sheet 1: `endings-1.png` (the small days)

| # | id | ending | picture |
|---|---|---|---|
| 1 | quiet | Just Another Tuesday | A peaceful empty street at noon, a single leaf drifting down, a pigeon napping on a wire. |
| 2 | sunbathe | A Very Relaxed Cat | Mr. Whiskers asleep belly-up on a sunny third-floor window ledge, utterly content. |
| 3 | love_pm | Love From Above | Priya on the sidewalk holding up a latte to Marco, who leans down from his scaffold, both blushing, a little heart floating between them. |
| 4 | love_lt | Two Strangers, One Table | Lena and Theo laughing across a tiny candle-lit café table at night, two cups, string lights. |
| 5 | weather_sports | Weather by the Sports Guy | A burly TV sportscaster in a team jersey pointing at a weather map covered in football play diagrams and little football icons instead of clouds. |
| 6 | lena_job | Lena Gets the Job | Lena at a desk in a campaign office, beaming, holding up a fresh stack of speech pages, a "new hire" cupcake with one candle. |
| 7 | cafe_bust | 412 Free Coffees | A chaotic café counter buried under hundreds of paper coffee cups, a frazzled barista peeking out from the pile. |
| 8 | water_park | Maple Street Water Park | Kids in swimsuits splashing in an ankle-deep flooded street, a fire hydrant spraying a rainbow arc. |
| 9 | marco_saved | Window Washer Rescued | Firefighters on a tall ladder helping a pale, relieved Marco off a tilted scaffold high on a stone bank. |

### Sheet 2: `endings-2.png` (the neighborhood talks)

| # | id | ending | picture |
|---|---|---|---|
| 1 | car_fountain | The Campaign Car Goes for a Swim | A small red campaign car nose-down in a town plaza fountain, water spouting around it, a tow truck backing up. |
| 2 | bakery_closed | Crumb & Co. Closes Early | A baker in a white hat flipping a blank sign on a bakery door, a tray of croissants with a big salt shaker, an unhappy customer with a puckered face. |
| 3 | ruiz_stays | One More Night | Dr. Ruiz alone in a dark observatory dome, a cup of tea, looking through a big telescope at a hazy orange city-glow sky. |
| 4 | mayor_slip | Mayor Takes a Tumble | Mayor Pell mid-air after stepping on a banana peel, papers flying, a ring of people holding up phones. |
| 5 | poop_car | The Decorated Campaign Car | A red campaign car with a smiling woman's portrait on the door, generously splattered with white bird droppings, pigeons flying off looking pleased. |
| 6 | family_feud | Family Feud, Live | Gus in the front row of a rally shaking his fist and shouting at Mayor Pell at a podium, who looks mortified; Rex barking beside him. |
| 7 | cakegate | Cakegate | A huge six-tier cake on a rally stage with a long paper receipt unrolling down the front steps. |
| 8 | pigeon_cake | Pigeons vs. Cake | A swarm of pigeons dive-bombing a giant tiered cake on a stage, frosting flying, Mayor Pell ducking under the podium. |
| 9 | cat_news | Mr. Whiskers, Star | A TV screen showing Mr. Whiskers in a firefighter's arms, a crowd cheering in the background, camera flashes. |

### Sheet 3: `endings-3.png` (the city notices)

| # | id | ending | picture |
|---|---|---|---|
| 1 | rex_news | Dog Steals the Show | Rex leaping off a rally stage with a giant sandwich in his mouth, Mayor Pell reaching after him, cameras flashing. |
| 2 | pigeon_head | A Pigeon Endorses Pell | Mayor Pell speaking at a podium with a dignified pigeon sitting on top of her head, the crowd cheering wildly. |
| 3 | gridlock | Maple Street Gridlock | A downtown street packed bumper to bumper with little cars at dusk, all traffic lights blinking red, drivers leaning on horns. |
| 4 | festival_cancelled | No Fireworks This Year | A dark, empty festival plaza at night, a lonely string of lights, a kid on a bench holding an unlit sparkler and pouting. |
| 5 | mayor_narrow | Pell Squeaks By | Mayor Pell, bruised but smiling, holding a tiny trophy at a sparse victory party, half the balloons deflated. |
| 6 | landslide | Pell in a Landslide | Mayor Pell on a stage in a blizzard of confetti, arms raised, an enormous crowd cheering. |
| 7 | mayor_loses | Pell Voted Out | Mayor Pell alone at a podium in an empty hall, a single deflating balloon drifting down past her. |
| 8 | gus_mayor | Mayor Gus | Gus behind a huge mayor's desk with a grumpy face, a gold chain of office over his cardigan, Rex asleep on the desk. |
| 9 | blackout | The City Goes Dark | A whole city skyline completely dark at night, every window black, and above it a sky absolutely full of stars and the Milky Way, people on rooftops looking up. |

### Sheet 4: `endings-4.png` (2 × 2: the world and beyond)

| # | id | ending | picture |
|---|---|---|---|
| 1 | salt_trend | The Salt Croissant Craze | A long line of excited people around the block outside a small yellow bakery, everyone holding a croissant and a salt shaker, a tiny Eiffel-like tower silhouette far in the background. |
| 2 | spit_take | The Spit Heard Round the World | Mayor Pell on stage mid spit-take, a spray of cake crumbs in a big arc, a wall of TV screens around the world showing the same moment. |
| 3 | cash_storm | It's Raining Money | Banknotes (plain green, no faces or numbers) fluttering down over a street like snow, an armored truck with its doors blown open, people jumping to catch them. |
| 4 | first_contact | First Contact | Dr. Ruiz in a dark observatory, eyes wide, a big radio dish glowing, a beam of soft light reaching up to a friendly, glowing pattern of shapes in a starry sky. |

### If one card comes out wrong

Paste the style block with "a single square picture" instead of the sheet line, the cast block if
needed, then the one picture line. Save it as `<id>.png`.

---

## Later packs (not in this one)

- **Pack 02: event vignettes**: about 40 small pictures for the chain's big beats (the car rolling, the
  fireworks under the truck, the cat on the wire), shown inside the chain nodes.
- **Pack 03: the cast**: portraits for a "Who's who on Maple Street" panel with each person's schedule.
- **Terminal B** (level 2's backdrop and endings) is its own pack: `BUTTERFLY-IMAGES-PACK02.md`.
