# RECURSION art pack 28: every attic keepsake (2026-12-25)

Eric: "why do some of attic icons have art and others don't? if we're going to do some, let's do all".
Pack 27 painted only the 36 one-of-a-kind keepsakes (the shoebox, the heart, wing icons, capstones, deep
shelves, bridges, far shelves, the four special kinds) and left the 208 ordinary ring keepsakes as an
effect glyph in a wing-colored ring. This pack paints those 208. Each already has a name in the game
(`content/attic.js`, WINGS.*.names): 26 per wing, ring by ring (3 + 4 + 6 + 7 + 6).

**208 small icons**, transparent, on **24 sheets of 3 × 3**: 3 sheets per wing (9, 9 and 8; the last
sheet of each wing leaves its bottom-right cell empty).

- Save the sheets as `attic-<wing>-1.png` … `attic-<wing>-3.png` (wings: light, matter, time, mind,
  entropy, chance, bare, chord). Zip them (or drop them in chat), all at once or a wing at a time.
- Claude cuts them into 96 × 96 WebP in `site/assets/recursion/attic/<name>.webp`, the same folder and
  size as pack 27. On the map the picture replaces the glyph; the effect glyph moves to a small corner
  badge so you can still see what a keepsake does at a glance. The special kinds (offline, away, head
  start, Heirlooms) get their own object picture too, and keep pack 27's k-* picture as the badge.
- If one comes out wrong, use the single-icon prompt at the bottom and save it as `<name>.png`.

The feel matches pack 27: a warm, dusty attic at Grandma's house. Every keepsake is a homely object
from her house, one main object, readable at 32 px. Nothing scary, nothing sad. No real brands, logos,
people's faces, religious symbols, or readable text or numbers (paper, books and cards are blank or show
only gray lines).

---

## The style block (paste first, every sheet)

> Game keepsake icons, a 3 × 3 sprite sheet on a transparent background: 9 separate icons in a square
> grid of equal cells, each icon centered in its cell with clear empty space around it, nothing crossing
> into the next cell, no grid lines, no borders or frames, no background tiles. Bold, chunky painted icon
> style like a cozy indie incremental game: thick dark outline, simple readable shapes, soft shading lit
> from the upper left, warm rich colors with a faint golden glow, as if found in a sunlit attic. Each icon
> must read clearly at 32 × 32 pixels: one main object, little detail. No text, letters, numbers or logos.
> 1024 × 1024 PNG.

Then ask for "a 3 × 3 sprite sheet, 9 separate icons, in this order, left to right and top to bottom",
and paste the sheet's **icon** column, numbered. For the 8-icon sheets add: "Leave the 9th cell, bottom
right, completely empty."

The **name** column is the file name Claude uses; the **keepsake** column is its name in the game. Neither
needs to go in the prompt.

---

### Sheet 1: `attic-light-1.png` (Sun Tea, 1 of 3)

Theme for this sheet: sunlight, summer and the sky.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | light10 | Lace curtains | a pair of white lace curtains tied back, sunlight glowing through them |
| 2 | light11 | A sun hat | a wide straw sun hat with a yellow ribbon |
| 3 | light12 | Postcards from the coast | a small fan of three seaside postcards (pictures only, no writing) |
| 4 | light20 | Sunglasses | a pair of round retro sunglasses with a golden glint |
| 5 | light21 | The good teapot | a round flowered china teapot |
| 6 | light22 | Summer photographs | a small stack of sunny square photos with white borders, landscapes only, no faces |
| 7 | light23 | A jar of honey | a jar of golden honey with a wooden dipper |
| 8 | light30 | A garden almanac | a green cloth-bound book with a pressed leaf on its cover (no title) |
| 9 | light31 | Seed packets | three paper seed packets with flower pictures (no writing) |

### Sheet 2: `attic-light-2.png` (Sun Tea, 2 of 3)

Theme for this sheet: sunlight, summer and the sky.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | light32 | A paper fan | an open folding paper fan with a sun pattern |
| 2 | light33 | A beach towel | a rolled-up striped beach towel |
| 3 | light34 | Pressed flowers | dried pressed flowers under a small glass frame |
| 4 | light35 | The window-seat cushion | a plump square cushion in a patch of sunlight |
| 5 | light40 | A sundial | a small stone garden sundial with a bronze pointer |
| 6 | light41 | A kaleidoscope | a brass kaleidoscope with a colorful glass end |
| 7 | light42 | Tinted glass bottles | three small tinted glass bottles, amber, green and blue, light shining through |
| 8 | light43 | A box of candles | an open box of plain white household candles |
| 9 | light44 | A brass telescope | a small brass telescope on a little tripod |

### Sheet 3: `attic-light-3.png` (Sun Tea, 3 of 3)

Theme for this sheet: sunlight, summer and the sky.

**Only 8 icons: leave the 9th cell (bottom right) empty.**

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | light45 | A star chart | a rolled-out parchment star chart, dots joined into constellations |
| 2 | light46 | A lighthouse figurine | a small red-and-white lighthouse figurine with a glowing lamp |
| 3 | light50 | The porch lamp | an old brass porch lantern, lit warm |
| 4 | light51 | A bird feeder | a little wooden house-shaped bird feeder with seeds |
| 5 | light52 | A watering can | a galvanized metal watering can |
| 6 | light53 | A straw basket | a woven straw basket with a handle |
| 7 | light54 | The picnic blanket | a folded red-and-white checked picnic blanket |
| 8 | light55 | A glass prism | a triangular glass prism splitting a beam of light into a small rainbow |

### Sheet 4: `attic-matter-1.png` (Pantry Bread, 1 of 3)

Theme for this sheet: the pantry and baking day.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | matter10 | A flour tin | a cream enamel canister with a lid, dusted with flour (no label) |
| 2 | matter11 | Mason jars | two glass mason jars of jam with metal lids |
| 3 | matter12 | The bread board | a worn wooden bread board with a handle |
| 4 | matter20 | A rolling pin | a wooden rolling pin with red handles |
| 5 | matter21 | Recipe cards | a small wooden box of blank index cards |
| 6 | matter22 | A butter dish | a glass butter dish with a block of butter under the lid |
| 7 | matter23 | The spice rack | a small wooden spice rack with tiny jars of colorful spices |
| 8 | matter30 | Tea towels | a stack of folded striped tea towels |
| 9 | matter31 | A cast-iron pan | a black cast-iron skillet |

### Sheet 5: `attic-matter-2.png` (Pantry Bread, 2 of 3)

Theme for this sheet: the pantry and baking day.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | matter32 | A sack of oats | a burlap sack tied at the top, oats spilling out |
| 2 | matter33 | Jam labels | a few blank scalloped jam-jar labels beside a jar with a gingham lid cover |
| 3 | matter34 | The bread bin | a vintage enamel bread bin with a roll-top lid |
| 4 | matter35 | A pie dish | an empty fluted ceramic pie dish |
| 5 | matter40 | A set of scales | old kitchen balance scales with little brass weights |
| 6 | matter41 | The good mixing bowl | a big cream stoneware mixing bowl with a wooden spoon |
| 7 | matter42 | A sourdough crock | a stoneware crock with bubbly dough rising over the rim |
| 8 | matter43 | A coffee grinder | a wooden hand-crank coffee grinder |
| 9 | matter44 | A cheese grater | a box grater with a wedge of cheese |

### Sheet 6: `attic-matter-3.png` (Pantry Bread, 3 of 3)

Theme for this sheet: the pantry and baking day.

**Only 8 icons: leave the 9th cell (bottom right) empty.**

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | matter45 | Canning lids | a small stack of metal jar lids and rings |
| 2 | matter46 | A pantry ledger | a thick leather ledger book with a ribbon marker (no writing) |
| 3 | matter50 | The big stockpot | a big tall steel stockpot with a lid |
| 4 | matter51 | A pasta machine | a chrome hand-crank pasta machine with a ribbon of pasta |
| 5 | matter52 | A cookie press | a metal cookie press with a few star-shaped cookies |
| 6 | matter53 | A bundt tin | a fluted ring-shaped bundt cake tin |
| 7 | matter54 | A jar of wooden spoons | a crock full of wooden spoons and spatulas |
| 8 | matter55 | The pantry key | a large ornate iron key on a ribbon |

### Sheet 7: `attic-time-1.png` (Slow-Cooked Stew, 1 of 3)

Theme for this sheet: clocks, keepsakes and the passing years.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | time10 | An alarm clock | a twin-bell wind-up alarm clock (hands, no numbers) |
| 2 | time11 | A kitchen timer | a round kitchen timer shaped like a tomato |
| 3 | time12 | A wall calendar | a hanging paper calendar with a grid of blank squares |
| 4 | time20 | Old diaries | a stack of three small diaries with brass clasps |
| 5 | time21 | An egg timer | a small sand egg timer in a wooden frame |
| 6 | time22 | The mantel clock | a wooden arched mantel clock (no numbers) |
| 7 | time23 | A pocket watch | an open gold pocket watch on a chain |
| 8 | time30 | A slow cooker | a cream ceramic slow cooker with a glass lid and a wisp of steam |
| 9 | time31 | A bundle of letters | a bundle of old envelopes tied with ribbon (no writing) |

### Sheet 8: `attic-time-2.png` (Slow-Cooked Stew, 2 of 3)

Theme for this sheet: clocks, keepsakes and the passing years.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | time32 | A school report | a folded report card with a gold star sticker (no writing) |
| 2 | time33 | A photo album | a thick leather photo album, photo corners peeking out |
| 3 | time34 | The family Bible | a thick old family book with a worn leather cover, gilt page edges and a ribbon marker (no symbols) |
| 4 | time35 | An hourglass | a small wooden hourglass |
| 5 | time40 | A cuckoo clock | a carved wooden cuckoo clock with pinecone weights |
| 6 | time41 | Birthday cards | a few standing folded greeting cards with balloons on them (no writing) |
| 7 | time42 | A wind-up radio | a small retro radio with a wind-up crank handle |
| 8 | time43 | The guest book | an open guest book with a pen in the fold (lines, no writing) |
| 9 | time44 | A tin of buttons | an open round tin full of colorful buttons |

### Sheet 9: `attic-time-3.png` (Slow-Cooked Stew, 3 of 3)

Theme for this sheet: clocks, keepsakes and the passing years.

**Only 8 icons: leave the 9th cell (bottom right) empty.**

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | time45 | A metronome | a wooden pyramid metronome, its arm mid-swing |
| 2 | time46 | Old newspapers | a folded stack of yellowed newspapers tied with string (gray blocks, no readable print) |
| 3 | time50 | A sewing basket | a round wicker sewing basket with spools of thread |
| 4 | time51 | Knitting needles | two knitting needles in a ball of wool with a few rows knitted |
| 5 | time52 | A half-done jigsaw | a half-finished jigsaw puzzle with a few loose pieces |
| 6 | time53 | A rocking chair | a small wooden rocking chair with a cushion |
| 7 | time54 | A box of keys | a small open wooden box full of old keys |
| 8 | time55 | The kettle | a classic stovetop kettle with a curl of steam |

### Sheet 10: `attic-mind-1.png` (Crossword Biscuits, 1 of 3)

Theme for this sheet: puzzles, books and clever things.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | mind10 | A crossword book | a puzzle book open to a crossword grid (blank squares) |
| 2 | mind11 | Reading glasses | half-moon reading glasses on a cord |
| 3 | mind12 | A dictionary | a fat dictionary with thumb-index tabs (no lettering) |
| 4 | mind20 | A chess set | a small chessboard with a king and a knight |
| 5 | mind21 | A box of pencils | an open tin of sharpened colored pencils |
| 6 | mind22 | An encyclopedia set | a row of matching leather-bound volumes with gold bands (no lettering) |
| 7 | mind23 | Library cards | a few cardboard library cards tucked in a paper pocket (no writing) |
| 8 | mind30 | A slide rule | a wooden slide rule with its cursor (tick marks, no numbers) |
| 9 | mind31 | A thesaurus | a thick blue book with a bookmark ribbon (no lettering) |

### Sheet 11: `attic-mind-2.png` (Crossword Biscuits, 2 of 3)

Theme for this sheet: puzzles, books and clever things.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | mind32 | A puzzle box | a wooden puzzle box with sliding interlocking panels |
| 2 | mind33 | Exam papers | a stack of papers with a big red tick and a paper clip (lines, no writing) |
| 3 | mind34 | A globe | a desk globe on a brass stand |
| 4 | mind35 | A typewriter | a vintage typewriter with a blank sheet of paper |
| 5 | mind40 | Chess by post | an envelope with a single chess pawn resting on it |
| 6 | mind41 | A twisty cube | a colorful twisty puzzle cube |
| 7 | mind42 | Old textbooks | a stack of worn textbooks tied with a leather strap |
| 8 | mind43 | A fountain pen | a fountain pen beside a small ink blot |
| 9 | mind44 | An abacus | a wooden abacus with colored beads |

### Sheet 12: `attic-mind-3.png` (Crossword Biscuits, 3 of 3)

Theme for this sheet: puzzles, books and clever things.

**Only 8 icons: leave the 9th cell (bottom right) empty.**

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | mind45 | A box of floppy disks | a small box of colorful floppy disks (blank labels) |
| 2 | mind46 | A programming manual | a thick ring-bound manual with a tiny pixel computer on its cover (no text) |
| 3 | mind50 | A calculator watch | a digital wristwatch with tiny calculator buttons (blank screen) |
| 4 | mind51 | Grandpa's notebooks | a stack of worn notebooks with doodled diagrams spilling out (shapes and arrows, no writing) |
| 5 | mind52 | A magnifying glass | a brass magnifying glass |
| 6 | mind53 | Trivia cards | a small box of question cards with colored edges (no writing) |
| 7 | mind54 | A blackboard | a small framed blackboard with chalk shapes and arrows (no letters) |
| 8 | mind55 | The last clue | a crossword grid with one empty square glowing gold |

### Sheet 13: `attic-entropy-1.png` (Ember Cake, 1 of 3)

Theme for this sheet: warmth, embers and the oven.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | entropy10 | A box of matches | a small matchbox slid open, one match lit |
| 2 | entropy11 | An oven mitt | a quilted red oven mitt |
| 3 | entropy12 | Birthday candles | a small bunch of striped birthday candles |
| 4 | entropy20 | A hot-water bottle | a red hot-water bottle in a knitted cover |
| 5 | entropy21 | A wool blanket | a folded tartan wool blanket |
| 6 | entropy22 | A coal scuttle | a black metal coal scuttle with a few glowing coals |
| 7 | entropy23 | A cake tin | a round cake tin with a lid and a floral pattern |
| 8 | entropy30 | A space heater | a small vintage space heater with glowing orange bars |
| 9 | entropy31 | Fireplace tongs | iron fireplace tongs holding a glowing ember |

### Sheet 14: `attic-entropy-2.png` (Ember Cake, 2 of 3)

Theme for this sheet: warmth, embers and the oven.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | entropy32 | A toasting fork | a long brass toasting fork with a toasted marshmallow |
| 2 | entropy33 | Bellows | leather fireplace bellows with wooden handles |
| 3 | entropy34 | A thermos | a tartan flask with a cup lid and a wisp of steam |
| 4 | entropy35 | Ember-red yarn | a ball of glowing ember-red yarn |
| 5 | entropy40 | A cooling rack | a wire cooling rack with two cookies on it |
| 6 | entropy41 | A tray of embers | a shallow iron tray of softly glowing embers |
| 7 | entropy42 | The pilot light | a small blue gas flame on a brass burner |
| 8 | entropy43 | A warming drawer | an open oven drawer with a covered plate inside, warm glow |
| 9 | entropy44 | A heat lamp | a red-bulb heat lamp on a clamp |

### Sheet 15: `attic-entropy-3.png` (Ember Cake, 3 of 3)

Theme for this sheet: warmth, embers and the oven.

**Only 8 icons: leave the 9th cell (bottom right) empty.**

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | entropy45 | A dented kettle | an old dented copper kettle |
| 2 | entropy46 | Charcoal pencils | a few black charcoal sticks on a smudged sheet of paper |
| 3 | entropy50 | An old thermostat | a round dial wall thermostat (no numbers) |
| 4 | entropy51 | A baking stone | a round baking stone with a little flour dust |
| 5 | entropy52 | Hand warmers | a pair of knitted mittens with a small glowing pouch |
| 6 | entropy53 | The cake stand | a glass cake stand with a domed lid over a slice of cake |
| 7 | entropy54 | A box of fuses | a small open box of old glass fuses |
| 8 | entropy55 | The oven door | a cast-iron oven door with a round window, warm glow inside |

### Sheet 16: `attic-chance-1.png` (Lucky Fortune Cookies, 1 of 3)

Theme for this sheet: luck, games and little fortunes.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | chance10 | A lucky penny | a shiny copper coin with a plain star (no lettering) |
| 2 | chance11 | A deck of cards | a fanned deck of playing cards, patterned backs showing |
| 3 | chance12 | A pair of dice | two ivory dice tumbling |
| 4 | chance20 | A horseshoe | an iron horseshoe, open end up, with a glint |
| 5 | chance21 | A four-leaf clover | a single four-leaf clover |
| 6 | chance22 | Raffle tickets | a strip of red raffle tickets (no numbers) |
| 7 | chance23 | A bingo card | a bingo grid with a few red counters on it (no numbers) |
| 8 | chance30 | A fortune slip | a small curled blank paper slip with a sparkle |
| 9 | chance31 | A wishbone | a dried wishbone |

### Sheet 17: `attic-chance-2.png` (Lucky Fortune Cookies, 2 of 3)

Theme for this sheet: luck, games and little fortunes.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | chance32 | A lucky keychain | a keyring with a little gold clover charm |
| 2 | chance33 | A board-game box | a battered board-game box with a colorful winding track on the lid (no text) |
| 3 | chance34 | A coin jar | a glass jar half full of coins |
| 4 | chance35 | A pack of fortune cards | a small pack of cards with a star and moon on the back |
| 5 | chance40 | Scratch cards | two cards with silver scratch-off panels, one scratched to show a gold star |
| 6 | chance41 | A fortune-telling ball | a crystal ball on a small stand with a swirling glow |
| 7 | chance42 | A bag of marbles | a drawstring pouch spilling glass marbles |
| 8 | chance43 | Old lottery stubs | a few faded paper ticket stubs held by a paper clip (no numbers) |
| 9 | chance44 | A spinning top | a wooden spinning top, spinning |

### Sheet 18: `attic-chance-3.png` (Lucky Fortune Cookies, 3 of 3)

Theme for this sheet: luck, games and little fortunes.

**Only 8 icons: leave the 9th cell (bottom right) empty.**

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | chance45 | Dominoes | a short row of toppling dominoes |
| 2 | chance46 | A stray jigsaw piece | a single golden jigsaw piece |
| 3 | chance50 | Snakes and ladders | a folded game board showing a ladder and a friendly snake |
| 4 | chance51 | A charm bracelet | a silver bracelet with tiny charms: a star, a clover and a horseshoe |
| 5 | chance52 | A coin from abroad | a large silver coin with a square hole in the middle |
| 6 | chance53 | A tin of buttons for luck | a small tin of golden buttons with a clover on the lid |
| 7 | chance54 | A lucky sweater | a folded green knitted sweater with a clover pattern |
| 8 | chance55 | The lucky batch tin | a cookie tin overflowing with fortune cookies, glowing gold |

### Sheet 19: `attic-bare-1.png` (Plain Butter Cookies, 1 of 3)

Theme for this sheet: plain, simple, everyday things.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | bare10 | A plain biscuit tin | a plain round silver tin with a lid |
| 2 | bare11 | Butter paper | a folded square of waxed butter wrapper |
| 3 | bare12 | A sugar bowl | a white sugar bowl with a lid and a spoon |
| 4 | bare20 | A sack of flour | a cloth sack of flour with a little puff of flour |
| 5 | bare21 | The basic cookbook | a plain cream hardback cookbook with a ribbon marker (no title) |
| 6 | bare22 | A cookie cutter | a round metal cookie cutter with a scalloped edge |
| 7 | bare23 | A baking sheet | a flat metal baking sheet with rows of dough balls |
| 8 | bare30 | A sifter | a hand-crank flour sifter |
| 9 | bare31 | Measuring cups | a nested set of metal measuring cups |

### Sheet 20: `attic-bare-2.png` (Plain Butter Cookies, 2 of 3)

Theme for this sheet: plain, simple, everyday things.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | bare32 | A whisk | a balloon whisk |
| 2 | bare33 | A plain apron | a plain cream apron hanging on a hook |
| 3 | bare34 | A pastry brush | a pastry brush with a wooden handle |
| 4 | bare35 | Parchment paper | a roll of parchment paper, partly unrolled |
| 5 | bare40 | A plain plate | a plain white dinner plate |
| 6 | bare41 | An empty notebook | an open notebook with blank lined pages |
| 7 | bare42 | A pencil stub | a short worn pencil stub |
| 8 | bare43 | A blank postcard | the back of a blank postcard with an empty stamp corner |
| 9 | bare44 | A ball of string | a ball of kitchen string |

### Sheet 21: `attic-bare-3.png` (Plain Butter Cookies, 3 of 3)

Theme for this sheet: plain, simple, everyday things.

**Only 8 icons: leave the 9th cell (bottom right) empty.**

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | bare45 | Brown paper | a roll of brown wrapping paper |
| 2 | bare46 | Rubber bands | a ball of colorful rubber bands |
| 3 | bare50 | A paper bag | a folded brown paper bag |
| 4 | bare51 | A tin of nails | a small tin of nails |
| 5 | bare52 | Spare batteries | a few plain cylindrical batteries (no markings) |
| 6 | bare53 | A plain mug | a plain cream mug |
| 7 | bare54 | A clean tea towel | a neatly folded white tea towel |
| 8 | bare55 | The old laptop's charger | a coiled old laptop charger with a small glowing green light |

### Sheet 22: `attic-chord-1.png` (Harmony Pie, 1 of 3)

Theme for this sheet: music, songs and harmony.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | chord10 | A music box | a small open wooden music box with a brass cylinder inside |
| 2 | chord11 | Sheet music | a few sheets of music with staff lines and notes (notes only, no words) |
| 3 | chord12 | A harmonica | a silver harmonica |
| 4 | chord20 | A tuning fork | a steel tuning fork with little vibration lines |
| 5 | chord21 | A record player | a portable record player with a record on it |
| 6 | chord22 | A box of records | a wooden crate of vinyl records in plain sleeves |
| 7 | chord23 | A hymn book | a small dark red book with a ribbon marker (no lettering or symbols) |
| 8 | chord30 | A ukulele | a small ukulele |
| 9 | chord31 | Wind chimes | a set of metal tube wind chimes |

### Sheet 23: `attic-chord-2.png` (Harmony Pie, 2 of 3)

Theme for this sheet: music, songs and harmony.

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | chord32 | A cassette tape | a cassette tape with a blank label |
| 2 | chord33 | A piano stool | a round wooden piano stool |
| 3 | chord34 | A doorbell chime | a brass doorbell button with three small chime tubes |
| 4 | chord35 | A choir robe | a deep red choir robe on a wooden hanger |
| 5 | chord40 | A recorder | a cream recorder flute |
| 6 | chord41 | A song she hummed | a teacup with musical notes rising gently from it like steam |
| 7 | chord42 | A radio | an old wooden radio with a fabric speaker grille |
| 8 | chord43 | A violin case | a closed violin case with a bow tucked beside it |
| 9 | chord44 | A mixtape | a cassette tape with a hand-drawn heart on its label |

### Sheet 24: `attic-chord-3.png` (Harmony Pie, 3 of 3)

Theme for this sheet: music, songs and harmony.

**Only 8 icons: leave the 9th cell (bottom right) empty.**

| # | name | keepsake | icon |
|---|---|---|---|
| 1 | chord45 | A metronome key | a small brass winding key |
| 2 | chord46 | A pie dish with a crack | an old fluted pie dish with its crack mended in gold |
| 3 | chord50 | Dance shoes | a pair of dance shoes with ribbons |
| 4 | chord51 | A concert programme | a folded concert programme with a music-note design (no text) |
| 5 | chord52 | A harp string | a single coiled golden harp string |
| 6 | chord53 | A little bell | a small brass hand bell |
| 7 | chord54 | A duet for two | two musical notes tied together with a red ribbon |
| 8 | chord55 | The last chord | three glowing piano keys pressed down together |
---

## Redoing one icon

> A single game keepsake icon on a transparent background, centered with clear empty space around it, no
> border, frame or background tile. Bold, chunky painted icon style like a cozy indie incremental game:
> thick dark outline, simple readable shapes, soft shading lit from the upper left, warm rich colors with a
> faint golden glow, as if found in a sunlit attic. It must read clearly at 32 × 32 pixels. No text,
> letters, numbers or logos. 1024 × 1024 PNG. The icon:

Then add the icon line from the tables, and save it as `<name>.png` (for example `light10.png`).

---

Wiring (Claude): split by shape into cells (cell 9 of each wing's third sheet is empty), trim, fit into
88 px, pad to 96 × 96, WebP at quality 0.86, into `site/assets/recursion/attic/<name>.webp`. Then
`heirArt(id)` in ui/attic.js returns the ring keepsake's own picture (`h_light10` → `light10`), with the
effect glyph (or the k-* picture for the special kinds) as a corner badge, and the wing-colored ring kept
around it. Emoji stays the fallback for anything missing.
