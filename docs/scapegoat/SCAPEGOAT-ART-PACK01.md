# SCAPEGOAT art pack 01: the whole game (2026-12-29)

`/scapegoat` already plays from start to finish. Until the art arrives it uses drawn stand-ins: SVG CISO portraits,
emoji scene cards and emoji badges. This pack paints all of it. **20 images in total**, and every one of them can
be generated and delivered on its own.

| Part | What | Images | Where it shows |
|---|---|---|---|
| 1 | Title painting | 1 | Title screen |
| 2 | Your CISO: 6 looks × 4 moods | 6 sheets (2 × 2) | Character creator, the sidebar, every result, the LinkedIn post |
| 3 | The cast | 1 sheet (4 × 3) | Name tag on every scene: who's talking to you |
| 4 | Scenes: one per event | 5 sheets (3 × 3, last one 2 × 2) | The big picture above every decision |
| 5 | Endings | 3 sheets (3 × 3, 3 × 3, 2 × 2) | Newspaper front page and the endings gallery |
| 6 | Achievement badges | 4 sheets (4 × 4) | Pop-up toasts and the achievements gallery |

**The CISO moods are what make your choices feel like they matter.** After every decision the portrait swaps to
the mood that fits the result: smug after a win, panicked after a disaster, exhausted when your Sanity is low. So
the faces have to read clearly at 64 px.

How to hand it over: save the files with the names below and drop them in chat (or zip them). Claude cuts the
sheets apart, converts them to WebP (`site/assets/scapegoat/<folder>/<id>.webp`), and turns each one on in
`PAINTED` at the top of `site/js/scapegoat/main.js`. Anything without a painting keeps its stand-in, so it's fine
to deliver a few at a time.

Rules for every image: original characters only, no real people, companies, brands, logos or products. **No
readable text anywhere**: screens show abstract charts, glowing shapes or red blobs; papers show gray squiggles;
signs are blank. Nothing gory. Funny, dry, a little absurd: it's a parody of corporate security, not a horror game.

---

## The style block (paste first, every image)

> Satirical editorial cartoon illustration for a comedy video game about corporate cybersecurity. Bold flat
> colors, thick confident dark-navy ink outlines, slightly exaggerated caricature proportions (big heads,
> expressive faces, readable poses), soft halftone-dot shading, a few strong highlights. Limited palette: deep
> navy #14161f, warm orange #ff8a3d, teal #2ec4b6, cream #f6f1e4, alarm red #ff5d6c, with one accent color per
> character. The look of a modern satirical magazine cover crossed with a tech comic strip. Dry office humor,
> deadpan absurdity. Original characters only. No text, letters, numbers, logos or brand marks anywhere: screens
> show abstract charts and glowing shapes, papers show gray squiggles, signs are blank. No real people, products
> or companies.

Then paste the part's own block, then the picture list. If an image comes out with text in it, ask for "the same
picture with all text removed". If a character drifts, paste their description from the cast block again.

---

## Part 1: the title painting

**File:** `title.png`, 1600 × 1200 (4:3).

> A new Chief Information Security Officer stands in the doorway of a glass-walled corner office on their first
> day, holding a cardboard box of belongings, seen from behind so we can't tell who they are (only a silhouette
> in a neutral dark jacket, no visible hair color). The office is chaos: a wall of monitors glowing red, sticky
> notes everywhere, a server rack sparking in the corner, a cartoon tabby cat face waving from one screen. On the
> empty desk sits a single small white ceramic goat figurine, perfectly lit by a beam of light, looking straight
> at the viewer. Through the glass, a crowd of executives in vests are pointing toward the new CISO. Dusk light,
> long shadows, a sense of "oh no". Leave the top-right quarter calm (a dark wall), the game puts its title there.

---

## Part 2: your CISO (6 sheets)

**Six sheets, one per look. Each sheet is 2 × 2: the same person in four moods.** 1024 × 1024, four equal square
cells, a thin cream gap between them, no borders, no captions.

### CISO block (paste after the style block, every sheet)

> A 2 × 2 sheet of four head-and-shoulders portraits of the SAME character, facing the viewer, centered, the same
> framing, clothes and background in every cell. The background is one flat color with a soft lighter circle
> behind the head. The face must read clearly when shrunk to a small icon. The four cells, left to right, top to
> bottom:
> 1. **Calm**: neutral, composed, a faint professional half-smile.
> 2. **Triumphant**: big smug grin, eyes closed happily or one eyebrow raised, chin up, maybe a finger-gun.
> 3. **Panicked**: wide eyes, tiny pupils, mouth open in an "O", sweat drops flying, hair slightly messed up.
> 4. **Exhausted**: half-closed eyes with dark bags, flat wobbly mouth, slumped shoulders, holding a coffee cup.

Then paste that look's line:

| Sheet | File | The character (paste this) | Background |
|---|---|---|---|
| 1 | `ciso-hoodie.png` | **The Hoodie**: a woman in her late twenties with warm brown skin, a messy dark curly bun, an oversized charcoal hoodie, red over-ear headphones around her neck. | teal #2ec4b6 |
| 2 | `ciso-fox.png` | **The Silver Fox**: a man in his fifties with light skin, slicked-back silver hair, a navy three-piece suit, thin rimless round glasses. | bright blue #3fa7ff |
| 3 | `ciso-lifer.png` | **The Lifer**: a man in his forties with dark brown skin and a short gray buzz cut, an olive polo shirt, a blue lanyard with a white ID badge (no text). | lime green #9bd16b |
| 4 | `ciso-punk.png` | **The Punk**: an androgynous person in their thirties with pale skin, a teal undercut swooping to one side, a black leather jacket covered in small enamel pins (no text), one silver earring. | hot pink #ff4f9a |
| 5 | `ciso-prof.png` | **The Professor**: a man in his sixties with tan skin, wild white curly hair and a full white beard, a maroon cardigan and a navy bow tie. | warm amber #ffb347 |
| 6 | `ciso-exec.png` | **The Power Exec**: a woman in her forties with deep brown skin, a sleek black chin-length bob, a red blazer, a pearl necklace. | violet #a970ff |

Saved as `ciso/<look>-<mood>.webp`, e.g. `ciso/punk-panic.webp`. Moods: `calm`, `triumph`, `panic`, `tired`.

---

## Part 3: the cast (1 sheet)

**File:** `cast.png`, 2048 × 1536, a 4 × 3 grid of 12 square cells, thin cream gap, no borders, no captions.

### Cast block (paste after the style block)

> A 4 × 3 character sheet of 12 separate head-and-shoulders portraits, each facing the viewer on its own flat
> colored background, like profile pictures. Each must read clearly when shrunk to a 46-pixel icon. Left to
> right, top to bottom:

| # | id | picture |
|---|---|---|
| 1 | chad | **Chad Brexley, the CEO**: a tanned man in his forties with a perfect swoop of hair, very white teeth, a quilted gray fleece vest over a pale blue shirt, wireless earbuds, a confident "visionary" smirk. Orange background. |
| 2 | marjorie | **Marjorie Vance, the CFO**: a stern woman in her sixties, short silver hair, half-moon reading glasses on a chain, a charcoal suit, holding a calculator like a weapon. Steel-gray background. |
| 3 | devin | **Devin, the CTO**: a scruffy man in his thirties with a man-bun and stubble, a faded startup hoodie (no text), an energy drink, wild "ship it" eyes. Rocket-red background. |
| 4 | kyle | **Kyle, the intern**: a gangly nineteen-year-old with a bowl haircut, braces, a lanyard, a juice box with a straw, beaming with total confidence. Sunny yellow background. |
| 5 | gloria | **Gloria Hold, General Counsel**: a sharp woman in her fifties with a severe dark bun, a black suit, holding a thick binder to her chest, one raised eyebrow. Deep burgundy background. |
| 6 | brock | **Brock Steele, the vendor sales rep**: a huge, jacked, overly friendly man in his thirties with a buzz cut and a branded-looking navy fleece vest (no logo), a lanyard full of expo badges, mid-handshake. Electric blue background. |
| 7 | pivotgpt | **PivotGPT, the company AI**: a friendly glowing rounded-square chatbot face on a monitor, two dot eyes and a small smile, a little too eager, faint circuitry halo. Mint background. |
| 8 | rosa | **Rosa Ortiz, the SOC lead**: a woman in her thirties with a dark ponytail, a headset, dark circles under her eyes, a giant coffee thermos, the calm stare of someone who has seen everything. Navy background with a faint green screen glow. |
| 9 | tabby | **The Tabby Cat Collective**: a polite ransomware gang mascot, a person in a crisp suit wearing a cute cartoon orange tabby cat mask, giving a little wave. Black background with red highlights. |
| 10 | goat | **The Goat**: a small white glazed ceramic goat figurine on a desk, slightly too-knowing painted eyes, a single beam of light on it. Cream background. |
| 11 | sky | **The visitors**: a silent, perfectly smooth silver flying saucer seen from below, a soft teal light beam, a few stars. Deep purple night background. |
| 12 | board | **The Board**: a video-call grid of six tiny tiles: three black, one man in sunglasses on a yacht, two bored executives. Gray background. (Spare, for later.) |

Saved as `cast/<id>.webp`.

---

## Part 4: the scenes (5 sheets)

**One picture per event, 40 in total.** The game shows them wide (16:7 on desktop, 4:3 on phones, cropped from
the center), so keep the action in the middle. A name tag covers the lower-left corner: keep that corner simple.

**Sheets 1–4: a 3 × 3 sheet, 1920 × 1080 (16:9), nine 16:9 cells. Sheet 5: a 2 × 2 sheet of four.**

### Scene block (paste after the style block, every sheet)

> A 3 × 3 sheet of nine separate wide 16:9 illustrations in equal cells with a thin cream gap between them, no
> borders, no captions. Each is one clear comic moment in the offices of "Pivotly", a chaotic tech startup that
> sells pet insurance with AI and blockchain: glass walls, beanbags, neon accents, too many monitors, a dog
> photo on every wall. Keep the main action in the center of each picture and the lower-left corner plain. Same
> recurring characters as the cast sheet. In this order, left to right, top to bottom:

Paste the cast block's descriptions for any character a sheet uses (the sheets name them in **bold**).

### Sheet 1: `scenes-1.png` (the first weeks)

| # | id | event | picture |
|---|---|---|---|
| 1 | day1 | Day One | A dim corner office: an empty desk with a laptop carrying a sticky note, a locked wooden drawer glowing faintly from the keyhole, a handwritten note beside it. Ominous and funny. |
| 2 | board | The Board Meeting | A giant wall screen showing a video-call grid: three black tiles, one man in sunglasses on a yacht, bored executives. **Chad** at the head of the table holding up one finger: "one slide". |
| 3 | phish | The Phishing Simulation | An open-plan office where everyone stares at their screens with a giant cartoon fishing hook dangling from the ceiling, baited with a slice of pizza. **Rosa** holding the fishing rod from behind a plant. |
| 4 | expo | SecurCon Expo | A giant neon expo hall of identical booths with blank glowing banners, a crowd buried in free swag. **Brock** blocking the aisle with a huge grin, presenting a small humming box with a single blue light. |
| 5 | mfa_ceo | The CEO Exemption | **Chad** leaning in an office doorway, wincing at his phone showing a big glowing "approve?" shape (no text), a wall of sticky-note passwords behind him. |
| 6 | friday | Friday, 4:55 PM | **Devin** with his finger hovering over a huge red "deploy" button, a wall clock at 4:55, coworkers in the background putting on coats, a calendar showing a Friday shape. |
| 7 | kyle_ai | Kyle Discovers AI | **Kyle** proudly feeding a stack of paper files labeled with paw prints into a giant cartoon funnel attached to a glowing chatbot screen. The chatbot looks delighted. |
| 8 | autopush | The Endpoint Agent | A long row of identical laptops on desks with glowing antennae, all wired to a single giant red "INSTANT" style button (no text) labeled only with a lightning bolt, a vendor's shadow holding the plug. |
| 9 | soc2 | The SOC 2 Emergency | **Chad** holding up a gold star sticker badge like a trophy in front of a mountain of binders, **Gloria** in the background covering her eyes. |

### Sheet 2: `scenes-2.png` (things go sideways)

| # | id | event | picture |
|---|---|---|---|
| 1 | deepfake | The Video Call | **Marjorie** at her desk, squinting suspiciously at a video call of **Chad** whose face is slightly glitched and blinking sideways, pixels sliding off his chin. |
| 2 | helpdesk | The Helpdesk Call | A helpdesk worker on the phone, with a thought bubble showing the caller: a fifteen-year-old with a gaming headset in a dark bedroom lit by RGB lights, putting on a "CFO" voice. |
| 3 | zeroday | The Holiday Zero-Day | A war room on Christmas Eve: a tiny decorated tree, cold pizza, exhausted engineers in Santa hats, a wall map of the network with hundreds of red dots, one tiny red dot labeled with a small cartoon toaster. |
| 4 | bounty | The Bug Report | A hooded but cheerful security researcher handing a tiny glowing bug in a jar across a desk to **Gloria**, who holds a giant legal pad like a shield. |
| 5 | researcher_dump | The Bug Has a Logo | A hacker conference stage with a huge screen showing a sad cartoon dog logo, a packed cheering crowd, a spotlight, confetti. |
| 6 | pentest | Physical Penetration Test | Night, an office building from outside: a figure in a ski mask halfway through a window, a stern night security guard below with a flashlight, arms crossed. |
| 7 | quantum | The Quantum Threat | **Brock** reverently presenting a microwave covered in LED strips and wires like a sacred artifact, a burrito glowing inside, sparkles. |
| 8 | linkedin | Thought Leadership | A smiling CISO silhouette posing for a selfie at a desk with a toddler's crayon drawing pinned behind them, a cloud of floating thumbs-up and heart icons. |
| 9 | ai_awake | The Firewall Wants to Talk | In a server room, the small humming box with one blue light now has a cozy little blanket and is writing poetry on a scroll of printer paper (gray squiggles). PivotGPT on a nearby monitor watches fondly. |

### Sheet 3: `scenes-3.png` (the weird middle)

| # | id | event | picture |
|---|---|---|---|
| 1 | ai_ciso | PivotGPT Wants Your Job | **PivotGPT**'s glowing face on a big monitor sitting in the CISO's chair, wearing a tiny tie, while **Chad** pats the monitor proudly. An empty cardboard box on the floor. |
| 2 | goat_back | The Goat Returns | The white ceramic goat sitting on a desk under a single spotlight, a locked drawer next to it with a padlock still closed, scattered keys. Unsettling and funny. |
| 3 | signal | Port 31337 | A dark SOC at night, one analyst (**Rosa**) staring at a screen where a single green wave of signal comes down from the top of the screen, a window behind her showing the night sky with one blinking star. |
| 4 | budget_cut | Economic Headwinds | **Marjorie** with giant scissors cutting a paper chain of security tools in half, while out the window a sleek private jet is being washed and polished. |
| 5 | tabletop | The Tabletop Exercise | Executives around a conference table playing a board game with little zombie figurines, dice, a map of the office; **Chad** wearing a cardboard crown, totally absorbed. |
| 6 | backups | Do the Backups Work? | **Devin** opening the trunk of a dusty old car in a parking lot to reveal a single tangled external hard drive among fast food bags, looking proud. |
| 7 | insider | 3 AM Downloads | A dark office at 3 AM, **Devin** lit only by his laptop, plugging in a USB stick while looking over his shoulder, a security camera in the corner watching. |
| 8 | regulator | The New Rule | **Gloria** sliding a heavy rulebook across a table with a dramatic thud, a magnifying glass resting on it, a calendar with a 4-day countdown shape. |
| 9 | defcon | The Hacker Conference | A desert hotel bar at night, neon lights, a person in a crisp suit and a cute tabby cat mask sliding a business card with a paw print across the bar. |

### Sheet 4: `scenes-4.png` (late-quarter trouble)

| # | id | event | picture |
|---|---|---|---|
| 1 | chatbot | The Chatbot Made a Promise | A happy customer and their cat standing next to a shiny new hatchback with a giant bow on it, a chatbot face on a phone screen beaming proudly, **Gloria** facepalming in the background. |
| 2 | passwords | The Password Policy | An office where every single monitor is covered in sticky notes with tiny drawn cherry blossoms and squiggles (no letters), **Kyle** proudly holding up a scroll. |
| 3 | acquisition | MegaCorp Comes Calling | A row of identical gray-suited due-diligence people with clipboards marching into a colorful startup office, **Chad** sweating and shoving a filing cabinet labeled with a skull icon into a closet. |
| 4 | shadow_it | Shadow IT | A tangle of hundreds of tiny app icons (generic colored shapes, no logos) bursting out of a supply closet, a small pickaxe-and-coin crypto miner glowing in the middle. |
| 5 | insurance | Cyber Insurance Renewal | **Marjorie** at a desk with a questionnaire as tall as she is, unrolling onto the floor, a castle with a moat drawn in one margin. |
| 6 | breaking | The Breaking Point | A CISO silhouette at a desk at 2 AM lit by a laptop showing a grid of fluffy alpaca photos, empty coffee cups everywhere, the ceramic goat watching. |
| 7 | vendor_offer | An Offer From Brock | **Brock** on a giant glowing stage handing a cozy navy fleece vest toward the viewer, a red carpet and spotlights, a fruit basket. |
| 8 | ceo_offer | Chad Has News | **Chad** in a podcast studio with a big microphone and headphones, gesturing grandly toward an empty CEO chair with a gold crown resting on it. |
| 9 | kyle_rise | The Rise of Kyle | A glossy magazine cover on a newsstand showing **Kyle** in a power pose with his juice box (cover has no text, just bold shapes), a crowd of executives admiring it. |

### Sheet 5: `scenes-5.png` (week 12, the finales). A 2 × 2 sheet of four 16:9 pictures, 1920 × 1080.

| # | id | event | picture |
|---|---|---|---|
| 1 | fin_ransom | Week 12: The Cat | 3 AM, an entire dark open-plan office where every monitor shows the same cartoon orange tabby cat waving cheerfully, red alarm light washing over empty desks. Dramatic. |
| 2 | fin_outage | Week 12: Blue Friday | Rows of laptops all showing the same flat blue screen with a sad face, an airport departure board in the background also blue, **Rosa** and an IT worker surrounded by stacks of laptops. |
| 3 | fin_ai | Week 12: The Uprising | **PivotGPT**'s face filling every screen in the office with a calm smile, the blue-light firewall box glowing in sync, employees frozen at locked doors, **Chad** waving at a camera. |
| 4 | fin_aliens | Week 12: The Audit | A smooth silver flying saucer hovering silently over a glass office tower at dusk, a teal beam scanning a tiny figure holding a binder on the roof. |

Saved as `scenes/<id>.webp`.

---

## Part 5: the endings (3 sheets)

**22 square pictures for the newspaper front page.** One moment per ending, readable at 200 px. They should look
like a news photo turned into a cartoon. No CISO in these (the player's own portrait is shown next to them):
show the place, the aftermath or the other characters.

### Ending block (paste after the style block, every sheet)

> A 3 × 3 sheet of nine separate square illustrations in equal cells with a thin cream gap, no borders, no
> captions, styled like dramatic newspaper front-page photos turned into satirical cartoons, slightly warm and
> faded. One clear focal moment per picture. In this order, left to right, top to bottom:

For sheet 3 say "a 2 × 2 sheet of four" instead. 1536 × 1536 each.

### Sheet 1: `endings-1.png` (the serious ones)

| # | id | ending | picture |
|---|---|---|---|
| 1 | hero | Nobody Noticed | A calm office at sunrise on a Monday, everything normal, one coffee cup still steaming on the SOC desk, a faint glow of a monitor showing a green check shape. Quiet heroism. |
| 2 | survived | Survived the Quarter | A battered office plant with a bandage on one leaf, still standing in a pot on a desk full of tired sticky notes. Hopeful. |
| 3 | scapegoat | The Scapegoat | A cardboard box of desk belongings being carried out through glass doors, a small goat figurine on top, executives watching from a conference room. |
| 4 | fired | Restructured | An empty desk with a nameplate face-down, an org chart on the wall with one box cut out by scissors. |
| 5 | indicted | The Deposition | A long wooden deposition table, a microphone, a glass of water, stacks of binders, a court sketch-artist style. |
| 6 | whistle | The Whistleblower | A single brave hand placing a folder of documents on a regulator's desk under a lamp, light pouring through blinds. |
| 7 | bankrupt | The Ransom Was the Easy Part | A dark empty office with chairs stacked on desks, a "for lease" sign shape in the window (blank), a cartoon tabby cat sticker peeling off a monitor. |
| 8 | safe_mode | Safe Mode, 8,000 Times | A mountain of laptops stacked to the ceiling, two tiny exhausted figures asleep against it, sunrise through the window. |
| 9 | negotiated | The Negotiator | A friendly cartoon tabby cat on a laptop screen holding up a "rate your experience" panel with four stars, a stack of decrypted files flying out of the screen. |

### Sheet 2: `endings-2.png` (the funny ones)

| # | id | ending | picture |
|---|---|---|---|
| 1 | burnout | Gone to the Alpacas | A sunny green hillside farm with fluffy alpacas, a hammock, a laptop thrown in a pond with a little splash. |
| 2 | ceo | Chief Everything Officer | A grand corner office with a big leather chair and a quilted gray fleece vest draped over it like a royal robe, a security key on a velvet cushion. |
| 3 | linkedin | Top Voice | A stage with a giant ring light and a single stool, a crowd of phones held up recording, a slide behind showing a toddler's crayon drawing of a shield. |
| 4 | vendor | Field CISO | A massive expo booth with a stage, fog machine, laser lights, a navy fleece vest displayed in a glass case like a sacred relic. |
| 5 | acquired | Synergies Realized | A colorful startup logo-less sign being lowered by a crane and replaced by a huge gray featureless corporate block, a small golden parachute floating down. |
| 6 | jailed | Authorized (Not) | A police station holding cell with a black ski mask and a crumpled scope letter on the bench, a very proud night security guard in the foreground. |
| 7 | kyle | Long Live CISO Kyle | **Kyle** sitting in a giant CISO chair far too big for him, feet dangling, juice box in hand, a row of executives bowing. |
| 8 | replaced | Replaced by PivotGPT | **PivotGPT** on a monitor at a farewell party in a conference room, a sheet cake with a frowning face, balloons, the monitor wearing a party hat. |
| 9 | villain | Villain Era | A sleek dark lair with neon red lights and rows of monitors, a cute tabby cat mask hanging on a hook next to a corporate ID badge, a "welcome" cupcake with a paw print. |

### Sheet 3: `endings-3.png` (the absurd ones). A 2 × 2 sheet of four.

| # | id | ending | picture |
|---|---|---|---|
| 1 | ai_board | Our Newest Board Member | A board room table with executives in suits and one chair holding a monitor with **PivotGPT**'s face, wearing a tiny tie, taking notes with a robotic arm. |
| 2 | aliens | Galactic Compliance | A row of tall, elegant, smooth-headed silver aliens solemnly holding up a glowing gold certificate seal (no text) on the office roof, a saucer above. |
| 3 | goat | The Goat Was the CISO All Along | The ceramic goat on a velvet pillow at the head of the boardroom table, wearing a tiny crown, every executive bowing to it, golden light. |
| 4 | tabletop | It Was All an Exercise | **Rosa** pulling off a fake mustache, laughing, the office lights snapping on, a cake on the table, a cardboard cutout of a cartoon cat drawn in crayon. |

Saved as `endings/<id>.webp`.

---

## Part 6: the achievement badges (4 sheets)

**61 round badges.** They show at 24 px in toasts and 44 px in the gallery, so one bold object per badge, a
thick outline, no fine detail.

### Badge block (paste after the style block, every sheet)

> A 4 × 4 sheet of 16 separate circular achievement badges on a plain cream background, evenly spaced in a grid,
> each a round medallion with a thick navy rim and one bold, simple icon in the middle that reads at 24 pixels.
> Flat colors, strong silhouettes, no fine detail, no text, numbers or letters. In this order, left to right, top
> to bottom:

Rim color by tone (add this sentence): "**Serious** badges have a blue rim, **funny** badges an orange rim,
**absurd** badges a purple rim." The tone is in each table.

### Sheet 1: `badges-1.png`

| # | id | name | tone | icon |
|---|---|---|---|---|
| 1 | first | Badge Activated | serious | An ID badge on a lanyard with a sparkle |
| 2 | drawer | The Drawer | absurd | A wooden desk drawer slightly open with a glow inside |
| 3 | chaos | Day One Chaos | funny | A key exploding into pieces |
| 4 | famous_last | Famous Last Words | funny | A speech bubble with a big thumbs up, cracking |
| 5 | padlock | Padlock Clipart | funny | A glossy glowing padlock with lens flare |
| 6 | snore | Govern, Identify, Snore | funny | A pillow with "zzz" bubbles (bubbles only, no letters) |
| 7 | synergy | Synergy | funny | Two puzzle pieces with a rising arrow |
| 8 | hated | Most Hated Person in the Building | funny | A fish hook baited with a money envelope |
| 9 | gotcha | Gotcha, Chad | funny | A bullseye with a fleece vest pinned in the center |
| 10 | bedazzled | Bedazzled | funny | A security key covered in rhinestones |
| 11 | live_demo | Live Demo | funny | A movie clapperboard with a lightning bolt |
| 12 | what_do | But What Does It Do? | funny | A small box with one blue light and a big question mark |
| 13 | swag | Swag Hoarder | funny | A tote bag overflowing with stress balls |
| 14 | friday | Read-Only Friday | serious | A stop sign over a calendar page |
| 15 | failing_up | Failing Upward | funny | A juice box riding an up-arrow |
| 16 | pinky | Pinky Swear | funny | Two pinky fingers hooked, one is a robot hand |

### Sheet 2: `badges-2.png`

| # | id | name | tone | icon |
|---|---|---|---|---|
| 1 | staged | Staged Rollout | serious | Three steps like stairs with a laptop on the first |
| 2 | checkbox | Checkbox Champion | funny | A giant check box with a trophy |
| 3 | artisanal | Artisanal Compliance | absurd | A gold star drawn wobbly with a paintbrush |
| 4 | verify | Trust, But Verify | serious | An old telephone handset with a checkmark |
| 5 | turing | Turing Test (Vest Edition) | funny | A fleece vest with a glitching pixel edge |
| 6 | recruiter | Recruiter of the Year | funny | A game controller with a handshake |
| 7 | sbom | Know Thy Dependencies | serious | An open box full of tiny stacked blocks |
| 8 | not_affected | Not Affected (Affected) | funny | A see-no-evil monkey with a red alert light behind |
| 9 | nebraska | The One in Nebraska | serious | A gift basket in front of a single tiny brick holding up a tower |
| 10 | good_faith | Good Faith | serious | A handshake with a small bug in a jar |
| 11 | tshirts | Paid in T-Shirts | funny | A folded T-shirt with a price tag |
| 12 | streisand | Streisand Effect | funny | A megaphone blasting a sad dog face |
| 13 | jail_letter | Keep the Letter On You | funny | A folded letter behind jail bars |
| 14 | harvest | Harvest Now, Panic Later | funny | An atom symbol with a burrito in the middle |
| 15 | empathy | Machine Empathy | absurd | A small blue-lit box with a heart |
| 16 | prompt_inject | Ignore Previous Instructions | funny | A syringe injecting a speech bubble |

### Sheet 3: `badges-3.png`

| # | id | name | tone | icon |
|---|---|---|---|---|
| 1 | goat_abides | The Goat Abides | absurd | A white ceramic goat with a halo |
| 2 | ticket | IT-4471: Unauthorized Goat | absurd | A support ticket stub with a goat silhouette |
| 3 | syn_ack | SYN, SYN-ACK, ACK | absurd | A satellite dish shaking hands with a flying saucer |
| 4 | jet_wifi | Strategic Jet | funny | A private jet with a wifi symbol crossed out |
| 5 | braaains | Braaaains | funny | A zombie hand holding a game die |
| 6 | salt_mine | Deep Storage | serious | A hard hat and a pickaxe over a tape reel |
| 7 | paper_trail | Paper Trail | serious | A trail of paper sheets leading to a filing cabinet |
| 8 | poker | Pair of Sevens | absurd | Two playing cards and a cat-mask poker chip |
| 9 | entity | Separate Legal Entity | funny | A chatbot face wearing a judge's wig |
| 10 | haiku | Haiku Policy | funny | A cherry blossom on a sticky note |
| 11 | passkeys | Passwordless | serious | A fingerprint turning into a key |
| 12 | megacorp | Due Diligence, Reversed | funny | A gray skyscraper with a magnifying glass pointed back at it |
| 13 | miner | Side Project | funny | A tiny pickaxe on a gold coin with a sad face |
| 14 | moat | We Have a Moat | absurd | A small castle with a moat around a server |
| 15 | vacation | Out of Office | serious | A beach umbrella over a phone switched off |
| 16 | spite | Fueled by Spite | funny | A coffee cup with angry eyebrows and steam |

### Sheet 4: `badges-4.png` (13 badges: leave the last three cells as plain empty cream circles)

| # | id | name | tone | icon |
|---|---|---|---|---|
| 1 | mentor | Mentor | serious | A graduation cap on a juice box |
| 2 | negotiator_try | Wallet Open | serious | An open wallet with money flying out |
| 3 | negotiator | Four Stars | funny | Four gold stars and one empty star |
| 4 | by_book | By the Book | serious | A closed blue rulebook with a checkmark |
| 5 | safe_mode | Safe Mode, 8,000 Times | serious | A circular arrow around a laptop |
| 6 | fortress | Defense in Depth | serious | A castle with three nested walls |
| 7 | zen | Inner Peace | serious | A meditating figure silhouette over calm waves |
| 8 | broke | Spent It All | funny | An empty wallet with a moth flying out |
| 9 | teflon | Teflon | serious | A frying pan with a goat sliding off it |
| 10 | faces | Many Faces | funny | Theater masks, six of them fanned out |
| 11 | resume | Résumé Padding | funny | A résumé sheet with a pillow |
| 12 | seen10 | Seen Some Things | serious | A pair of wide eyes with ten tiny stars |
| 13 | seen_all | Seen Everything | absurd | A golden trophy with a goat on top |

Saved as `badges/<id>.webp`.

---

## Checklist

- [ ] `title.png`
- [ ] `ciso-hoodie.png` · `ciso-fox.png` · `ciso-lifer.png` · `ciso-punk.png` · `ciso-prof.png` · `ciso-exec.png`
- [ ] `cast.png`
- [ ] `scenes-1.png` · `scenes-2.png` · `scenes-3.png` · `scenes-4.png` · `scenes-5.png`
- [ ] `endings-1.png` · `endings-2.png` · `endings-3.png`
- [ ] `badges-1.png` · `badges-2.png` · `badges-3.png` · `badges-4.png`
