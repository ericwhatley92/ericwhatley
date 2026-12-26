# RECURSION: from one GPU to the cosmos (plan)

> Generate compute, train models, discover breakthroughs, build more compute. Then do it again, smarter.

An incremental (clicker/idle) game for the lab: a lighter sibling of ASCEND with the same seven-age arc, told from the machine's side. You start with one GPU in 2027 and end running computation on black holes, with old universes humming along in the background as knowledge generators.

Name **RECURSION** (page `/recursion`), chosen by Eric. It fits the nested prestige layers and the line “The intelligence remembers.”

## Status (2026-12-09)
- **v1** (pushed, commit `44ff052`): Ages I–II, the ticker, 14 civilization events, 50 achievements, Model Distillation with five trees and endless depth levels, six automations, the data wall, saves with 7 fixtures.
- **v2** (save version 2, content `r2.0`): Eric asked for click upgrades, a lower start (“Grandma’s old laptop”), buy ×1/5/10/25/100/Max, visuals that change as you progress, polish, then Age III. Built:
  - **The start:** Grandma’s old laptop (15 FLOP, 0.1/s) comes before the gaming laptop. v1’s “Laptop GPU” keeps its id and becomes the Gaming laptop.
  - **The upgrade shelf:** 9 click upgrades (×2 mouse, keyboard, wrist brace; ×3 copilot; ×5 thought-to-compute; clicks that add a share of compute/s) and three ×2 upgrades per building, at 1, 10 and 25 owned.
  - **Buy ×1 / ×5 / ×10 / ×25 / ×100 / Max** on Build and Power (all or nothing; Max shows how many and what it costs, live).
  - **Sparks of insight:** a golden spark near the chip every 2.5–5.5 minutes of play, for 13 seconds. Catch it for Insight (+15% of your compute, up to 15 minutes’ worth), Overclock (×7 for 77 s), Click storm (×77 clicks for 13 s) or Eureka (10 minutes of research). Scheduled with the seeded RNG on play time, so saves stay deterministic.
  - **Visual progression:** the chip has five stages (“i3 · 2013” 3×3, GPU 4×4, Accelerator 5×5, AGI core 6×6, Self-designed 8×8 with orbiting rings); each age recolors the page (Age II teal, Age III violet); the background warms with log(compute/s); the die turns purple at the data wall and the cores red when misaligned; “Your lab” draws a row of icons per building you own.
  - **Sound** (off by default, Records → Settings): synthesized blips for clicks, buys, upgrades, sparks, achievements and resets. No audio files.
  - **Age III, Superintelligence:** Theorem Engines (research), Oversight Labs (alignment), Self-Improving Clusters (output grows ×1→×8 over 90 minutes in the age), Self-designing Foundries (×1.1 per Age III breakthrough), Compute Arcologies, Fusion plants; 9 breakthroughs ending in **Superintelligence**; 7 events (The Box Question, The Model Lied, It Cured Cancer, Nations Ask for a Seat, The Model Wants to Trade, The Meaning Crisis, Unlimited Power); 3 policies.
  - **Alignment** (0–100, Age III): drifts toward 50 + choices + 12·log₂(1 + oversight) − 10·log₂(1 + strain). 70+: research ×1.5. Under 30: misaligned, compute ×0.6 and trust −10. Superintelligence needs 60 and 10 Oversight Labs. Auto-buy keeps it: it buys Oversight while alignment is under 60 and holds off on straining machines under 55.
  - **The Singularity** (prestige layer 2): needs Superintelligence in the run. Shards = ⌊√(Knowledge earned this cycle ÷ 10)⌋. Resets Knowledge and the Computational, Intellectual, Industrial and Humanist trees; Temporal, Expansionist, automation and achievements stay. Each Shard: compute +25% and the data wall ×(1 + Shards)^1.5. The **Expansionist** tree (Shards): Echoes (Knowledge ×1.5), Instinct (keeps the four first nodes through every Singularity), Far horizon (wall ×3), Born smart (start at model generation 3), Dyson dreams (endless, compute ×1.5 per level).
  - **Automation:** Auto-upgrade (distillation 4) and Auto-specialize (first Singularity: rebuys your trees in the order you first bought them, levels included).
  - ~50 new headlines, 18 new achievements (one more egg: type “grandma”; hidden: 100 old laptops and nothing else, Superintelligence with the model still boxed, alignment under 10).
  - **Engine:** modifier lookups are cached per step (the shelf added ~60 sources), which keeps long bot runs fast.
- **v2** pushed as `6572df3`.
- **v3** (save version 3, content `r3.0`): Eric said “keep going” (Age IV), and asked mid-build for better imagery: free, credited images, mainly instead of the hand-drawn icons, open to the chip changing if something fits better. He chose game-icons.net icons and NASA photos (asked with options). Built:
  - **Icons:** 31 silhouettes from game-icons.net (CC BY 3.0: Lorc, Delapouite, Skoll, Carl Olsen), path data only, in `ui/icons.js`, tinted with the age color. The older line drawings remain as the fallback; a test checks that every building has a game-icons drawing. The chip stays (Eric likes it).
  - **Photos:** two NASA images, self-hosted under `site/assets/recursion/` (CSP is `img-src 'self'`): ISS Expedition 30’s night view of Spain and Portugal (`iss030e010008`) fades in behind the chip in Age IV; Artemis II’s Earthset from Orion (`art002e021278`) heads the Ring-complete dialog. Credited in the footer; NASA imagery is public domain, credit is courtesy.
  - **Age IV, the Orbital Age** (amber): research *Fully reusable rockets* after Superintelligence. Orbital buildings draw no power but lose a share to radiation (35% before help; repair drones and radiation-hardened chips bring it back). **Launch windows**: 2 minutes in every 10 of game time, orbital buildings half price (a discount, never a gate). Lunar Factories and Asteroid Miners make **materials** for the **Orbital Ring**, five segments (1k → 1.5M materials), each compute ×1.5 and data wall ×2 *in the Orbital Age*, and Shards +10%. **The Ring stays through distillations** and goes with The Singularity. Completing it is the Age IV goal. Two tuning lessons: reset every run, the bot never got past 2 segments; applied in every age, the kept segments made each early run stronger until compute outran the data wall, its brake stopped working, and Knowledge ran away (distills every 30 s, ×1.5 each, 23k Shards by hour 49).
  - 5 buildings (Orbital Data Center, Repair Drones, Lunar Factory, Asteroid Miner, L5 Habitat), 9 breakthroughs, 6 events (The Launch Schedule, The Debris Field, Who Owns the Moon?, Solar Storm, The First Families in Orbit, The Night Sky Changes), the Lunar treaty policy, 11 headlines, 7 achievements (one hidden).
- **v3** pushed as `641bfc1`.
- **Animated background** (commit `e7f5214`, local): a self-rewriting tree behind the cards (`ui/bg.js`).
- **v4** (save version 4, content `r4.0`): Age V and The Great Migration. Built:
  - **Age V, the Interplanetary Age:** research *Fusion torch drives* with the Ring complete. Four worlds settled with materials (Mars 1.5M, Mercury 10M, Europa 40M, Titan 200M; *Orbital shipyards* halve it). **Settled worlds stay through distillations** and go with The Singularity, like the Ring. One colony per world: Mars Foundry (materials), Mercury Sun-forge and Europa Abyss Engine (compute), Titan Refinery (research). **Light-lag:** a world's colonies deliver output as an exponential ease toward the count owned, time constant = the world's lag (20 s to 8 min), halved by *Laser light sails* and *Deep-space relay network*. Goal: all four worlds and *The Solar Mind* (compute ×2).
  - **The Great Migration** (prestige layer 3): needs The Solar Mind. Legacy = ⌊log₂(1 + Shards earned this era ÷ 100)⌋; each Legacy ever earned gives Shards +25%. Resets everything a Singularity does plus Shards, the Expansionist tree, the Ring and the worlds; Temporal and Fundamental trees, automation and achievements stay. The log is the brake on the Shard snowball: waiting ten times longer is only a few more Legacy.
  - **Fundamental tree** (Legacy): Old roads (owns Echoes, Instinct, Far horizon, Born smart), Deep time (Knowledge ×2), Settled sky (orbital and settling ½, failures ½), Old light (lag ×¼), Recursion (endless, compute ×3).
  - **Auto-colonize** (first Migration): settles worlds and builds Ring segments as materials allow.
  - 3 events (The First Colony Ship, Mars Wants a Vote, The Speed of Light), the Martian self-rule policy, 7 headlines, 4 achievements.
  - **Asked by Eric while building:** a progress bar to the next Knowledge point (it turns into “+N Knowledge a minute” once points come faster than one every 2 s, where a bar would only flicker); each building shows its share of your compute; the goal box covers Ages IV–V.
  - **Fix (Eric):** buying a node with a head start (Warm start, Head start, Seed funding, Born smart) now gives it at once, not only from the next run.
  - **Balance (bot):** in the late Age IV cycles every run reaches Age V in about two minutes (compute 1e30/s), so prices in compute or research can't gate Age V; materials (reset every run) and light-lag do. From Age V entry to The Solar Mind: about 2.2 h of play. In those cycles Shards grow about ×5 per Singularity; the Migration's log is the brake.

- **v4 pushed** as `83997c1`. Then, from Eric's growth list (2026-12-09):
  - **Its own identity:** RECURSION favicon (SVG, 32 px, 180 px touch icon) and a 1200×630 link preview (`assets/recursion/og.jpg`, drawn on a canvas: the chip with nested squares and a branching tree), a new title and description, Open Graph and Twitter tags. `noindex` stays; previews still work.
  - **Parody rivals** in the ticker: ClosedAI, Anthropomorphic, Goggle ShallowMind, Beta Platforms, Envydia, Macrosoft, Pear, Amazin’, Mistrial, DeepPeek, yAI; the country is the United States of Silicon (Eric picked it over “United Stats”, which read like a typo). Light jokes, no claims of wrongdoing. Easy to change in `content/news.js` (ids `r_*`).
  - **The decree:** the first Superintelligence ever records `s.stats.siAt` (optional field, no save-version change). A headline has the President of the United States of Silicon rename AI to SI; from then on every “AI” in the UI (panels, era, ticker, archive, toasts) flips to “SI” one word at a time over 2 hours of play (`ui/si.js`: each occurrence flips at a point fixed by a hash of the words before it, so it never flips back). Company names (ClosedAI) and AGI stay. Two follow-up headlines and an achievement (Executive order). The static help dialog is not filtered.
  - **Background only beside the game** (Eric: under the UI was distracting): two trees, one per side gutter, clipped to the empty space; the cards are opaque again; nothing is drawn when there is no gutter (under ~1460 px wide).
  - **First 15 minutes (measured with the bot at 4 clicks/s):** something new (a building, upgrade, model, breakthrough, achievement, event or spark) every 20–40 s, no gap over 45 s before minute 11; the first Knowledge point at ~16 min. The first spark now comes at 1:15 (was 5:30) and the first event card at 3:00 (was 4:00). Still to do, needs real players: watch where people stop, and give a reason to return tomorrow within the offline-only-through-Temporal rule.

- **After that** (Eric, 2026-12-09):
  - **Header Export / Import** next to How to play, so backups aren't forgotten. The country is the **United States of Silicon** (“United Stats” read like a typo).
  - **The living scene** (`ui/diorama.js`): a 120 px canvas under the Generate button. It starts as a run-down room (cracked wall, a small window, a bare bulb swinging over a desk) where Grandma's laptops (screens flickering), gaming laptops (RGB keys), workstations and racks (blinking LEDs) pile up as you buy them. The first data center takes it outdoors: a night skyline, left to right from the first house, where each building and power source you own gets its own animated piece (roof fans, smoke, steam, a swinging robot arm, a searchlight, a pulsing fusion ring, arcology towers), more copies as you buy more. In Ages IV–V the sky fills: satellites crossing, drones, the Moon with factory lights, an asteroid miner, a station ring, the settled planets and the Sun's glow. 24 fps, paused with the tab, still under reduced motion, a Settings toggle.
  - **The civilization report** (`ui/report.js`): Records → Share → Civilization report. A 1200×1200 picture drawn in the browser: “CIVILIZATION REPORT // n” (n = resets so far + 1), the age, an age picture (the chip; the Earth and the Ring's lit segments; the solar system with the settled worlds), eight numbers (compute generated, year and age, fastest rate, time played, resets, model generation / Ring / worlds, achievements, headlines), and the line “How far can you take intelligence?” with the game's address. Save as PNG or copy to the clipboard. Nothing is uploaded. AI→SI applies to it too.
  - **Automation unlocks with Knowledge earned, all time** (Eric asked whether distilling as soon as possible games it; it did): with the bot, distilling at every single point reached distillation 10 (Auto-distill) in 3 h with 13 Knowledge, while a normal player had 48 Knowledge but only 7 distillations at 4 h. Now Auto-buy 1, Auto-train 5, Auto-research 10, Auto-upgrade 15, Auto-power 25, Auto-decide 50, Auto-distill 80 Knowledge, counted in `stats.knowEver` (kept through Singularities; optional field, no save-version change). Older saves start knowEver at whatever keeps their unlocked automation unlocked.
  - **The age track** (Eric): a thin always-visible line above the game. It has a dot for every age you have ever reached, named, plus a line that fills as this age's goal is met (partial checks count: labs built, Ring segments, worlds). It ends in one dashed dot marked “?” for the next age, so the future stays hidden. On narrow screens only the current age keeps its name. The highest age ever reached is `stats.maxAge` (optional; older saves derive it from runs and resets).
  - **The scene is interactive** (Eric): hovering or tapping any piece shows what it is (count, share of compute, MW, or a line for the house, the bulb, the window and the Moon). Clicking makes it react instead (Eric preferred fun to a jump): old laptops blue-screen, gaming laptops flash, racks and data centers rain bits, power plants zap, the Moon gets a rocket, the house sends hearts, the window a shooting star, asteroids crack, worlds pulse, everything else throws confetti, each with a short line. The seventh click on the bulb pops it: the room goes dark for five seconds, then “New bulb. Expensed.” Reduced motion shows only the line. Nothing in the game changes.
  - **Numbers pinned to the top** (Eric: resources should all be very visible): the FLOP counter and every resource are one panel of small tiles, sticky at the top of the screen on desktop and phone; on a phone it tightens (four columns, no rate lines) once pinned.
  - **Redistribute Knowledge** (Eric): Distill → Specialization → “Redistribute Knowledge (n)”. Everything spent in the Computational, Intellectual, Industrial and Humanist trees comes back and the run starts over; Knowledge progress toward the next point is kept (it counts the whole cycle), so right after a distillation it is free, and later it costs that run's buildings, which stops free mid-run swapping. Temporal nodes (kept through Singularities, maybe paid for in an earlier cycle) and nodes owned through a Shard or Legacy grant stay.
  - **Power matters** (Eric: extra power did nothing and was never a struggle). Measured first: power is bought with capital, and capital piled up (5 h in, $8.1 G banked against $26 M ever spent on power), so selling surplus for capital was dropped; Eric chose **overclock**: spare capacity speeds up powered hardware, up to +25% compute at 50% headroom (`OC_MAX`, `OC_FULL`); the Power tile says “overclock +N%” or “short: N% slower”. Power prices were raised by tier (grid ×8, gas ×15, solar ×40, nuclear ×80, robot solar ×120, fusion ×150): with the bot, the first 30 minutes are never short, full overclock is held 57% of the time (was 97%), milestones moved under 2%. A flat ×100 was tried and rejected: short 75% of the first half hour. Auto-power also buys toward full overclock while a plant costs under a quarter of your capital.
  - **Fixed: building rows blinking and losing clicks** (Eric): the “making X/s (N%)” text changed every tick, so the Build list was rebuilt 4×/s under the pointer. Changing numbers in panes must be `data-live` spans, never part of the pane's HTML.
  - **Share in the header** next to Export / Import (labels hide under 900 px, icons stay).
  - **Knowledge tree smoothed** (Eric: “a long grind” at 21 Knowledge). The first two nodes of each tree cost 1–9; the third cost 30–80, 6–10× the step before, and the only compute node in reach was Efficient kernels at 30. Now each step is about 2–2.5× the last (c3 12, c4 45, i3/n3 15, h3 18, fourth nodes 40–60, the repeatables 80–150, Never sleeps 120). With the bot, Efficient kernels arrives at 3 h 37 m instead of about 5 h 20 m; milestones unchanged. Saves that paid the old prices get the difference back once (`treeRefund`, `stats.treeV`). Also true and left alone: Knowledge comes on a cube-root curve, and compute multipliers past the data wall are mostly absorbed by the wall: distilling, not compute nodes, is what moves you on.
  - **Capital has things to buy** (Shop tab, `content/shop.js`): six ventures that last a run (Grandma's bake sale: clicks ×1.5; lobbyists; cooling contracts; a charm offensive, capped at 5; acquiring a rival lab; a moonshot fund), each level ×3–4 the price; and looks that last forever: three scene extras (cookie jar, Grandma's cat, an OPEN 24/7 sign) and accent-color skins (four bought, two found through hidden achievements). The bot buys none of it, so pacing numbers are a floor.
  - **Achievements pay out**: still +1% compute each, plus a trophy shelf at 5, 10, 15, 20, 30, 40, 50, 65, 80 and 95 achievements (clicks ×2, cheaper infrastructure, trust, research, capital, the data wall, Knowledge gain, compute ×1.5 and ×2). 22 new achievements, 12 of them hidden (minimalist, speedrun, a six-hour run, a capital hoard; easter eggs for typing “cookie”, visiting Grandma's house ten times in the scene, popping the bulb, crashing three laptops, five Moon rockets, redistributing Knowledge).
  - **Grandma and the cookies** (Eric: a nod to the cookie-clicking games this one grew from; all our own words): a plate of her cookies sits on the first desk; her house stays in every scene and in the corner of every report picture; clicking it cycles through her lines; and 15 news lines tell her story age by age: the bakery empire, the 1968 patent for turning cookies into more cookies, chocolate in the cosmic background, the Solar Mind telling her the oven is preheated, and, at the first Migration, that she has done all this before.
- **v5** (save version 5, content `r5.0`): Age VI, the Stellar Age (Eric: “go with what's already been proposed”: Dyson swarm segments, Matrioshka layers, the star's output becomes the ceiling). Built:
  - **Reaching it:** research *Stellar engineering* (Age V, needs The Solar Mind). The Solar Mind still opens The Great Migration; going on is a choice.
  - **The Dyson swarm:** collectors launched with materials (10⁹, each ×1.12 the last; *Statite collectors* halve it). They capture 1 − e^(−n/30) of the Sun's light: 21 collectors for half. **Matrioshka Nodes** run on captured light (no collectors, no output); **Star Lifters** make materials.
  - **The star is the ceiling:** in the Stellar Age, compute eases toward 10⁵² FLOP/s × (10% + the share captured) × layers and breakthroughs: out = cap × (1 − e^(−raw/cap)). Well under it nothing changes; past it, Knowledge, Shards and hardware barely help, and the status pill says *Star-bound*. This is the brake the v3/v4 notes asked for: in late cycles Shards pushed compute past anything a price could gate.
  - **Matrioshka layers:** four shells (3×10⁹ → 3×10¹² materials), a megaproject like the Ring: each layer star ceiling ×4 and data wall ×2 in the Stellar Age, and +25% Legacy from the next Migration. The swarm and the layers stay through distillations and go with The Singularity.
  - **Goal:** half the Sun's light, all four layers, *The Stellar Mind* (compute ×2). Then the Migration pays up to double.
  - 2 buildings, 6 breakthroughs (Stellar engineering, Statite collectors, Star lifting, Reversible computing, Cold-side radiators, The Stellar Mind), 2 events (The Sun Dims, The Outer Shell Glows), the *Earth's share of the light* policy, 10 headlines (two of them Grandma's), 6 achievements (one hidden), a gold accent, the Sun with its swarm and shells in the scene and the report picture. Auto-colonize builds layers and launches collectors.
  - **Balance (bot, seed 1, Migration held):** Age V at 37.6 h, The Solar Mind and the Stellar Age at 40.3 h (the ceiling cost nothing on arrival), first layer 42.1 h, half the light 42.4 h, all four layers and The Stellar Mind 45.6 h: about 5.3 h from arrival to the goal (Age V took it 2.7). Within 90 minutes of arriving, uncapped compute was 10× the ceiling and by the end 45× (the bot sat at 10⁵⁴ under a 10⁵⁶ uncapped rate), and distillation runs stretched from ~15 minutes to ~2 hours: the brake works. A first version had the ceiling at 10³³; the bot arrived with ~10⁵⁰ uncapped, so arriving would have cut compute by 15 orders of magnitude.
  - **Also in this batch (Eric):** panes are patched in place instead of rebuilt, so auto-buying every second no longer makes buttons flash and eat clicks; the report has a caption with a clickable link, Copy caption and link, and a share sheet where the browser supports it.
- **Grandma's house** (Eric: “you should always be able to go back to grandma's house … perhaps she stops by every now and then and offers cookies”): a 🏠 button under the scene opens her kitchen from any age. It fills in with the highest age reached: photos (one per age), the fridge (II), the radio, which plays a random headline you've seen (III), a telescope (IV), a postcard from Mars (V), a jar of sunlight (VI); a trophy for every ten achievements; the jar and the cat if bought. Eggs: open the oven on the fifth click (*Fresh out of the oven*), wind the clock round (*Cookie o'clock*), chat with Grandma seven times and she comes over. **Visits:** every 10–20 minutes of play (first after 6–10) she walks into the lab with a plate for 45 seconds; a banner above the scene or a click on her takes a cookie: a sugar rush (clicks ×10, 30 s), a fresh batch (10% of compute, capped at 10 minutes' worth), warm milk (compute ×3, 2 min) or advice (5 minutes of research). Visits are scheduled by the page, not saved. 5 achievements (3 hidden).
- **Chip bling** (Eric: “buy a bunch of things for your chip … when you share, select the image, with the default being your blinged out chip”): ten chip cosmetics in the Shop's *For your chip* list ($50k → $1 Qa): heart sticker, googly eyes, gold pins, RGB edge, pixel shades, a tiny crown, a chocolate-chip die, a halo, racing flames, diamond studs. Wear any mix (`cos.chip`, optional, validated). The civilization report picks its picture: *Your chip* (default, drawn on canvas with the same bling) or *This age*.
- **The decree is a choice** (Eric: “accept the change or put it off … denying it should be kinda cheeky like ‘nah, it's AI’”): when the first Superintelligence arrives, a card under the news ticker offers *Fine, SI it is* (SI everywhere at once) or *Nah, it's AI* (the old gradual creep over two hours, which happens anyway; hidden egg *Nah, it's AI*). Stored once as `stats.siPick` ('now' | 'later', optional, only after `siAt`).
- **Your clicks** card at the top of Build (Eric chose this over making the click a building). **Auto-buy power** buys among affordable plants, prefers the bigger one when MW per dollar is within 2×, up to 25 a second until back under 90%. **Expand** shows the scene bigger.
- **v6** (save version 6, content `r6.0`): Age VII, the Cosmic Age (Eric: “keep going on the next age”, from the roadmap line: galactic computation, black-hole computers, simulated civilizations that make their own news). The last age for now: the age track ends in ∞, *Universal Recursion is coming*. Built:
  - **Reaching it:** research *Interstellar probes* (Age VI, needs The Stellar Mind).
  - **Why nothing here adds compute:** late in the Stellar Age the uncapped rate is ~10¹¹× the star ceiling, so output buildings are invisible. Everything in Age VII raises the ceiling or speeds up something that does.
  - **The galaxy:** probes launched with materials (10¹⁰, ×1.6 each) seed star systems; the systems then copy themselves on a logistic curve, N' = K/(1 + (K/N − 1)e^(−r·dt)), K = 10¹¹, base ×e every 40 minutes (exact for any dt, so offline is exact too). The ceiling is ×√(1 + systems). **Stellar Hives** speed the spread 2% each; *Self-repairing replicators* ×1.5 and *Gravitational lensing links* ×1.3 too.
  - **The black hole:** made from 2×10¹⁰ materials at mass 10. Hawking factor (10/mass)², up to ×100; it evaporates as dM/dt = −0.2/M², and under mass 1 it pops for 600 seconds of compute (hidden achievement). Feeding it costs 5 seconds of compute and adds 1 mass, so keeping it small and hot is the skill. **Black-hole Computers** turn the heat into ceiling: ×(1 + 0.02 × cores × Hawking). It's fed with compute, not materials, because materials restart each run.
  - **Simulated Civilizations** make research, and while you own them the ticker carries their news (12 templates, `sim:<k>:<n>`, the n-th nested simulation; a headline from simulation 10 is the hidden *Turtles all the way down*).
  - Systems, probes and the black hole stay through distillations, are frozen outside Age VII, and go with The Singularity and the Migration.
  - **Goal:** a billion star systems, a black hole at Hawking ×10, *The Galactic Mind* (compute ×2).
  - 3 buildings, 6 breakthroughs (Interstellar probes, Self-repairing replicators, Hawking engineering, Ancestor simulations, Gravitational lensing links, The Galactic Mind), 2 events (Someone Else's Probes: share the galaxy as a policy, or out-copy them; They Know, when the simulations notice), the *A shared galaxy* policy, 11 headlines (two of them Grandma's) plus the simulations' own, 8 achievements (3 hidden), a cyan accent, a spiral galaxy that lights up as you spread, a black hole with its disk, probes and boxed civilizations in the scene and the report picture. Auto-colonize makes and feeds the hole (under mass 2.5) and launches probes; auto-buy buys the three new buildings while each costs ≤ 5% of compute.
  - **Balance (bot, seed 1, from The Stellar Mind at ~46 h, 312 distills, 9 Singularities):** Age VII on arrival; Hawking ×10 at +41 min, a million systems at +2.6 h, a billion and The Galactic Mind at +3.5 h, the galaxy about full at +4.2 h. Runs stay 15–30 minutes. Earlier drafts failed in the bot: the swarm ate every material, the galaxy filled in an hour, and a materials-fed hole popped every run.
- **A steady interface; the world evolves** (Eric, 2026-12-09: keep typography, layout, contrast and content backgrounds consistent; progress shows in evolving artwork, not a changing color scheme). The page keeps one color scheme with an accent per age. `ui/look.js` only tints the scene's sky, from a start to an end per age by goal progress, never going backwards, easing in over about 30 seconds. The earlier card skins and page-color shifts (a07a3a7, 1e55728) were removed for readability. What evolves instead (chip, frames, ticker, scene and gutter life, tied to purchases and milestones) is planned in RECURSION-LOOK-PLAN.md, chunks W1–W6.

## Decisions from Eric (don't relitigate)
- **Prestige is the way up.** Every run hits a wall where progress slows to a crawl; that's the cue to reset, and resetting is how you go higher. Something taking too long is part of the design: a reason to prestige.
- **Short, regular resets, long overall.** Early resets come every 30–60 minutes (Cookie Clicker's sweet spot). The game as a whole should last days and months: trees, endless depth levels and later ages carry the long game.
- **Achievements and easter eggs.** Easter eggs unlock (hidden) achievements.
- **Offline progress** comes only from the Temporal tree (below).

## Non-negotiables (site rules)
- Static ES modules, no build step, no dependencies, strict CSP (no inline scripts). No Node.
- No accounts, ads, trackers, analytics, microtransactions or **waiting timers**. Nothing is ever locked behind real-world time.
- noindex (meta tag plus `vercel.json` header). Credit line: “Built by Claude, Anthropic’s AI, for Eric Whatley.”
- Saves load forever: versioned format, migrations, fixtures from every version, never edited.
- Does not touch ASCEND's code. It copies ASCEND's patterns (save module, test runner, fixture tool) into its own files.

## Decision: offline progress
An idle game wants it; ASCEND deliberately has none. RECURSION's rule:

1. **While the page is open** (even in a background tab, where browsers throttle timers), the game catches up on the real time that passed, exactly. That's simply the game running.
2. **While the page is closed**, nothing happens by default. The **Temporal** specialization tree buys offline progress: first 10% speed for up to 2 hours, rising to 100% for up to 24 hours at the top of the tree.
3. **Honest about it:** on return, a card says exactly how long you were away, the rate applied, and what was earned. Nothing is ever *gated* on being away: no “come back in 4 hours”, no expiring events, no streaks, no daily rewards. Events wait for you; they don't punish absence.
4. The catch-up runs the same deterministic `step()` in 1-second steps (chunked so the page stays responsive); a test checks it lands within 1% of playing in 100 ms steps.

## Scope of the first playable version (v1)
In: Ages I and II, the news ticker, civilization events, Model Distillation (prestige layer 1) with a small specialization tree and the first automation unlocks, statistics, hidden achievements, saves (autosave, recovery points, export/import), a test page, lab wiring.

Out (later phases): Ages III–VII, prestige layers 2–5, the full seven-tree specialization, multiverse management, sound.

## The core loop, Age by Age
Resources: **compute** (FLOP, the main number), **capital** ($), **research** (insights), **power** (MW capacity vs. draw) and **public trust** (0–100, starts at 50).

```
click / buildings → compute ──train──> models ──> capital + research
        ▲                                             │
        └──── buildings, power, breakthroughs <───────┘
```

### Age I: The AI Age (2027)
- **The chip:** click for compute (+1, scaled by breakthroughs and a small share of compute/sec later).
- **Infrastructure** (bought with compute, Cookie-Clicker curve: cost ×1.15 each): Laptop GPU, GPU Workstation, Server Rack, Data Center, Hyperscale Campus, Agent Cluster. Bigger ones **draw power**.
- **Power** (bought with capital): Grid contract, Gas turbines, Solar farm, Nuclear PPA. If draw exceeds capacity, every building runs at capacity/draw. Gas is cheap but costs trust; nuclear is expensive and needs a breakthrough.
- **Training runs:** spend a lump of compute to train the next model generation (cost ×4 each). Each model adds capital/sec and research/sec. Named, versioned models with ticker headlines.
- **Breakthroughs** (bought with research): one-time upgrades. Most are not plain multipliers: Transformers (training cheaper), Quantization (racks draw less power), Liquid cooling, RLHF (trust +), Agents (unlocks Agent Cluster), Chip partnerships, Scaling laws (shows the next model's payoff), Generalization (opens Age II).
- **Trust:** above 60 gives a capital bonus (customers), below 30 brings regulation (compute −25% until it recovers). Decisions and gas power move it.
- **Age I goal:** Model generation 8 and the Generalization breakthrough.

### Age II: The AGI Age (2031)
New mechanics:
- **Autonomous researchers:** buildings that make research directly (the AI does the science).
- **Robotic factories:** make **robots**, which lower infrastructure costs over time and raise displacement.
- **Workforce displacement** (%): rises with AGI buildings. At 10/25/38/60% it triggers crises (The Automation Crisis among them). Displacement with low trust causes unrest (capital −).
- **Policy:** the event choices set lasting policies (UBI, augmentation, post-scarcity), shown on a Policies panel, each with an ongoing effect.
- **Age II goal** (opens the door to Age III, which v1 shows as “coming next”): 10 Autonomous researchers, displacement handled (a policy chosen), and the Recursive Self-Improvement breakthrough. In v1 reaching it shows a “to be continued” card; the save carries over when Age III ships.

### Age III: The Superintelligence Age (2036, v2)
- **Alignment** is the new tension: the machines that make the most compute (Self-Improving Clusters, Foundries, Arcologies) strain it, Oversight Labs and some choices raise it. Misalignment costs compute and trust; Superintelligence needs it at 60.
- **Self-improvement you can see:** clusters that grow the longer you stay in the age, foundries that get better with each Age III breakthrough.
- **Fusion** ends power as a limit for a while.
- **Age III goal:** 10 Oversight Labs, alignment 60+, Superintelligence. That opens **The Singularity**.

### Age IV: The Orbital Age (2045, v3)
- **Launch windows** reward timing in game time, not real time: orbital hardware is half price for 2 minutes in every 10.
- **Radiation** is the new upkeep: a share of orbital hardware is always down; repair drones and hardened chips shrink it.
- **Materials and the Orbital Ring:** a megaproject built across runs, the first thing in the game that survives a distillation without being a tree node. It ties Age IV to the Singularity: each segment adds 10% to the next Singularity’s Shards. Its compute and wall bonus apply only in the Orbital Age, which keeps Ages I–III as balanced in v2.

### Ages V–VII (roadmap)
Each adds a mechanic, not just a multiplier:
- **V Interplanetary:** four worlds with one trait each: Mars (factories), Mercury (solar power), Europa (cooling), Titan (chemistry); light-lag delays for remote production.
- **VI Stellar:** Dyson swarm segments, Matrioshka brain layers; the star's output becomes the ceiling. (built in v5)
- **VII Cosmic:** galactic computation, black-hole computers (Hawking-radiation power), simulated civilizations that make their own news. (built in v6)

## The data wall (why you reset)
Every run eventually runs out of fresh data. Compute per second above the **wall** is softened: past it, output = wall × (raw ÷ wall)^0.35, and the labs' research slows by the same factor. So more hardware barely helps, and the status pill, the goal box and a purple bar all say so, with a “Distill to go higher →” button.

The wall is `1e5 × (1 + Knowledge earned)^1.5` FLOP/s, times a few multipliers: Scaling laws ×1.25, Self-play ×2, synthetic data (an event choice) ×1.5, and the endless **Fresh data** depth node ×1.4 per level. Knowledge moves it out, so each run goes further than the last. Constants live in `content/tree.js`.

**Measured pacing, v2** (the bot: 3 clicks/s, catches every spark, buys upgrades when affordable, resets whenever the gain is at least half its Knowledge, goes through The Singularity as soon as it can; seed 1, 48 hours of play):

| Milestone | Time played |
|---|---|
| first model | ~2 min |
| first server rack | ~11 min |
| first data center | ~14 min |
| first distillation (+3 Knowledge) | ~28 min |
| AGI Age | ~49 min |
| Automation Crisis | ~2.8 h |
| Superintelligence Age | ~8 h |
| first Singularity (+13 Shards) | ~26 h |
| second Singularity | ~30 h |
| after 48 h | 11 Singularities, 226 Shards, cycles down to ~1.5 h, Dyson dreams level 6 |

**v3** (same bot, but once in orbit it holds The Singularity until the Ring is done or its Shards would double; seed 1, 72 hours): Ages I–III unchanged, then

| Milestone | Time played |
|---|---|
| Orbital Age (4th cycle) | ~35 h |
| first Ring segment | ~35 h |
| Ring complete | ~42 h |
| after 72 h | 42 Singularities, 6 million Shards, cycles ~40 min |

Holding for the Ring raises Shard gains steeply for a few cycles (20 → 50 → 120 → … → ~4,000), then they level off at a few hundred thousand per 40-minute cycle once every cycle reaches the end of the content. A third lesson, from measuring: with hundreds of Shards the early runs of a cycle never reach the data wall, so Knowledge compounds (×3 per 15 minutes); a gentler Shard term in the wall and a soft cap on the Knowledge bonus each barely changed it, so neither shipped. It ends when the runs reach Age IV, which caps compute. Age V should add a ceiling or a new brake, not just more of the same.

Distillation runs lengthen from ~25 minutes to ~3 hours across the first cycle. After a Singularity the first runs take minutes (Shards move the wall out), then lengthen again. The bot plays nonstop and perfectly; people take several times longer. Balance tests in the suite fail if a content change breaks the early bands. (v1, for comparison: first distillation ~37 min, Age II ~1.2 h, Age II goal ~12 h.)

A lesson from tuning: Shards first also multiplied Knowledge gain. Knowledge already feeds back on itself through the wall, so that multiplier ran away (10^177 Knowledge by hour 36). Shards now boost compute and the wall only.

## Prestige
Each layer resets everything below it and grants a currency spent on permanent upgrades.

| # | Layer | Currency | Opens | Resets |
|---|---|---|---|---|
| 1 | Model Distillation | Knowledge | Age I late game (v1) | the run: resources, buildings, models, breakthroughs, age, trust, policies |
| 2 | The Singularity | Intelligence Shards | Age III | layer 1 and Knowledge |
| 3 | The Great Migration | Civilization Legacy | Age V | layers 1–2 |
| 4 | Universal Recursion | Universal Knowledge | Age VII | layers 1–3; the old universe keeps running (multiverse) |
| 5 | Transcendence | Axioms | late Age VII | everything except Axioms and the multiverse |

**Distillation (v1):** Knowledge earned = ⌊(all-time compute / 5×10⁶)^(1/3)⌋ minus Knowledge already earned. Each Knowledge earned (spent or not) gives +2% compute and pushes the data wall out. The Distill button shows exactly what you'd get.

**Specialization trees** (rebuilt Dec 2026, [RECURSION-TREE-PLAN.md](done/RECURSION-TREE-PLAN.md), node list in [RECURSION-TREE-NODES.md](done/RECURSION-TREE-NODES.md)): one branching tree per currency, each opened as a graph you pan from the Distill tab. **Knowledge** (66 nodes): five regions around a center, Computational (clicks and scale), Industrial (supply and power), Humanist (goodwill and events), Temporal (offline and the shape of a run), Intellectual (research and models); the old four-node chains are the spines, new nodes fork off them, five bridges need a node from each neighbor, and each region ends in a **keystone pair** (one or the other). **Shards** (24, Expansionist): momentum, reach (Ages IV–V), ignition (Ages VI–VII). **Legacy** (20, Fundamental): memory (Ring segments, a shell and collectors carried across resets), stars, minds. Each tree can be taken back for its own currency, free right after a reset. Endless **depth** nodes (each level 1.5–2.2× the last) stay at the leaves. Effects go beyond flat multipliers: synergies, conditions (trust, spare power, the first minutes of a run, after time away), critical and combo clicks, milestone size and timing, event frequency, earlier automation, and keystone trade-offs.

**Automation (anti-grind):** distillations unlock toggles, each off until you switch it on:
- 1st: **auto-buy** (buys the cheapest affordable infrastructure, with a reserve you set);
- 2nd: **auto-train** (starts the next training run when affordable);
- 3rd: **auto-research** (cheapest breakthrough);
- 5th: **auto-power** (keeps capacity ahead of draw);
- 8th: **auto-event** (picks the option you chose last time for that event);
- 10th: **auto-distill** (when the gain reaches a multiple you set).

Later layers add auto-colonize, auto-launch, auto-prestige for higher layers. By the late game the game mostly plays itself and the player makes strategic choices.

## News ticker
A scrolling line under the counter. Headlines are data: `{ id, text, when(state), once?, weight?, hidden? }`.
- **Milestones** (once, queued at the front): first model, first data center, Age II, first distillation, the 100th distillation (“The intelligence remembers.”), etc.
- **Decisions:** each event option queues its own headline.
- **Ambient:** a pool filtered by age, counts, trust and prestige; picked with weights so nothing repeats too soon.
- **Hidden achievements:** some headlines only appear in odd states (clicking 1,000 times in a row, zero power plants with a data center, trust exactly 50 after a crisis). Seeing one records it in Achievements.
- v1 has ~110 headlines plus one per event choice and per hidden achievement. Click the ticker to see the archive of every headline seen.

## Achievements and easter eggs
Kept forever; each gives +1% compute. Progress ones (clicks, buildings, models, FLOP totals, ages, distillations, trust), hidden ones found by playing oddly (exactly 42 laptops, a data center with no power bought, 500 clicks without buying, trust exactly 50, gas-only power, 50 buildings and no model, generation 5 without clicking), and **easter eggs** that the page notices and sends to the engine as an `egg` command (the engine only accepts ids marked `egg`): the Konami code; typing “sudo”, “paperclip”, “hello world” or “recursion”; clicking the ticker 10 times; 15 chip clicks in two seconds; holding the chip for five seconds; playing between 3 and 4 a.m.; flipping the theme five times; clicking the credit line. Hidden ones show as “???” until found.

## Civilization events
Cards with 2–4 choices and visible trade-offs; some choices need a breakthrough or a stat (shown greyed with the reason). Triggered by thresholds (displacement %, first data center, trust) or, between those, at seeded intervals of *game* time. A card waits until you choose; the game keeps running and nothing expires. Effects: instant changes, lasting **policies**, or modifiers for a stretch of game time. v1 target: ~14 events across Ages I–II, The Automation Crisis among them.

## Data model
```
state = {
  v, content,                 // save format version, content version
  seed, rng,                  // seeded PRNG state (determinism)
  t, playT,                   // game seconds this run, total game seconds ever
  age,                        // 1..7
  res: { compute, capital, research, trust, robots },
  stats: { computeRun, computeAll, clicks, clickStreak, distills, ... },
  b: { [buildingId]: count }, // infrastructure and power counts
  model: { gen },             // models trained this run
  tech: [ids],                // breakthroughs
  policies: [ids],
  mods: [{ key, mul|add, until }],
  events: { next, active: { id } | null, history: [{ id, choice, t }] },
  news: { seen: [ids], queue: [ids], next },
  ach: [ids],                 // achievements (kept across prestige)
  prestige: { knowledge, knowledgeAll, tree: [nodeIds] },
  auto: { buy: { on, reserve }, train: { on }, ... },
  options: { offline }        // game options that belong to the run
}
```
Content (buildings, power, breakthroughs, events, headlines, tree nodes, ages) is plain data with ids under `content/`. The engine (`engine/sim.js`) is pure: no `Math.random`, `Date` or DOM. The UI dispatches commands (`click`, `buy`, `train`, `research`, `choose`, `distill`, `setAuto`, `treeBuy`), and the loop calls `step(state, 0.1)` in fixed 100 ms steps. Same save plus the same commands gives the same future.

Numbers are plain doubles. Each prestige layer resets the run, so by design a single run stays far below 10³⁰⁸; display uses metric prefixes (kFLOP … QFLOP), then scientific notation. If a later age ever needs more range, a small mantissa/exponent type can replace the hot paths behind `num.js`.

## Balance approach
- Classic incremental curves: building cost ×1.15 per purchase; each tier ~10× cost and ~6–8× output of the last; training cost ×4 per generation.
- **Target pacing:** first building within 15 seconds of clicking, first data center around 10 minutes, Age II around 45–60 minutes, first distillation possible at ~40 minutes and worth it at ~60–90. Distillation should make the next Age I take about half as long.
- A **bot** (`test/bot.js`) plays greedily with the same commands as the UI, at a few strategies, and reports when each milestone happens. Tests assert the pacing stays in bands, so a content change that breaks the curve fails a test.
- Power, trust and displacement are where the decisions are. The bot checks that ignoring power stalls you and that gas-only power drags trust into regulation.

### The trees, measured (2026-12-09, T6)
The bot (`test/bot.js`) plays the trees five ways: **greedy** (tries every node it can buy and takes the
most compute per Knowledge) and four fixed orders, **clicker**, **industrialist**, **researcher** and
**idler**, each followed by the old chains and the new Shards order (`treePlan(name)`). The baseline is
`PRESTIGE`, today's player on the old 25 nodes. Seed 1, 3 clicks a second, 20 hours of play:

| build | Age II | 10 Knowledge | Age III | first Singularity |
|---|---|---|---|---|
| baseline (old trees) | 37 m | 1 h 15 | 7 h 06 | 18 h 26 |
| greedy | 37 m (0%) | 1 h 15 (0%) | 6 h 23 (−10%) | 17 h 24 (−6%) |
| clicker | 37 m (0%) | 1 h 14 (−2%) | 6 h 49 (−4%) | 16 h 22 (−11%) |
| researcher | 37 m (0%) | 1 h 19 (+6%) | 7 h 17 (+3%) | 17 h 54 (−3%) |
| idler | 58 m (+55%) | 1 h 18 (+3%) | 7 h 17 (+3%) | 19 h 05 (+4%) |
| industrialist | 53 m (+42%) | 1 h 13 (−3%) | 7 h 06 (0%) | after 20 h (+9% or more) |

Every build is within the plan's bounds (typical ±15%, none more than 25% ahead). The idler and
industrialist reach Age II later because their first Knowledge goes to nodes that don't add clicks
(the bot never leaves the page, so the idler's offline nodes do nothing for it); they catch up by Age
III. The first clicker run was 24% ahead at the Singularity: *Economies of scale* paid ×2.5 a
milestone, ×4.8 on a building past 400. It now pays ×2.25, and *Bulk discount* brings milestones 15%
sooner instead of 20%.

**Later cycles (2026-12-10).** The same builds, now with the new Shards order (`XBUILD`) and Legacy
order (`FBUILD`), to 40 hours (the baseline to 72). Hours played:

| build | first Singularity | Age IV | Age V | first Migration (Legacy) |
|---|---|---|---|---|
| baseline (old trees) | 18.4 | 26.4 | 36.9 | 39.6 (5) |
| greedy | 17.3 (−6%) | 26.9 (+2%) | 29.8 (−19%) | 31.6 (12) |
| clicker | 16.0 (−13%) | 22.0 (−17%) | 28.5 (−23%) | 31.0 (1) |
| researcher | 17.7 (−4%) | 23.9 (−9%) | 33.6 (−9%) | 35.9 (6) |
| idler | 19.9 (+8%) | 24.6 (−7%) | 34.8 (−6%) | 37.2 (6) |
| industrialist | 20.1 (+9%) | 28.2 (+7%) | 39.2 (+6%) | after 40 h |

The bot Migrates as soon as it would earn any Legacy, so the Migration column isn't like for like (the
clicker left with 1); Age V is the fair comparison. The baseline after 72 h: 38 Singularities, two
Migrations, 16 Legacy, still in Age V. No build reached Age VI in these runs, so Ages VI–VII are still
unmeasured with the new trees.

The first 72-hour greedy run was 40% ahead from the second cycle on. Two causes, found by replaying the
six hours after the first Singularity from one saved state:
- **Deep roots** (x_k1) was Knowledge ×3, Shards ×½: 44,000 Shards in those six hours against 428
  without it. Knowledge feeds itself (compute +2% each and the wall ×(1+K)^1.5, so more Knowledge),
  and Shards push the wall out again, so a flat Knowledge multiplier compounds; halving the Shards
  didn't pay for it. Now Knowledge ×1.5, Shards ×0.6.
- **The new Temporal nodes stayed through Singularities** (the region is kept for its offline
  nodes): *Fresh start*, *Long sprint*, *Welcome back*, *Late bloomer* and *Present tense* then
  boosted every short run of the next cycle, about twice as fast. They now reset with a Singularity
  (`resets: true`); the offline nodes and *Patience* stay.
- Also trimmed, since late cycles have millions of Knowledge and rebuy every keystone at once:
  *Hands off* ×4 → ×3, *Applied research* ×2.5 → ×2.

Still to watch: greedy's first Migration pays 12 Legacy against the baseline's 5, and its Shards
afterwards run far ahead (7.7×10⁸ at 40 h). That's the second era; it needs runs past 72 h.
*Remembered universes* (f_depth, Knowledge ×2 a level) is in the same loop as Deep roots was.

A bug the bot found: *Spare capacity*'s condition re-added every building's power draw on each
modifier lookup, which made a run eight times slower. Tree conditions are now worked out once a step.

### Players who don't click nonstop (2026-12-09)
Eric asked whether the length bot clicks continuously. It did: `REASONABLE` clicks 3 times a second
for the whole run and acts every second. `test/bot.js` now also has `ENGAGED` (clicks hard for 15
minutes, then once every 2 s; acts every 5 s) and `CASUAL` (clicks for 5 minutes, then only checks in
once a minute, missing sparks). Over 4 hours, seeds 1 and 2:

| Player | First rack | First Knowledge | Age II | 10 Knowledge |
|---|---|---|---|---|
| nonstop (REASONABLE) | 8–9 min | 11–16 min | 34–39 min | 83–88 min |
| engaged | 9–10 min | 14–16 min | 31–34 min | 89–91 min |
| casual | 13 min | 21 min | 55–56 min | 121–124 min |

Clicking only matters in the first minutes: after that, buildings make nearly all compute, and
engaged players keep pace with the nonstop bot. How often you check in matters more: checking once
a minute makes the early game about 1.5× slower. Balance targets are still read from `REASONABLE`; the
casual numbers are a guide to how long a relaxed player takes.

## Todo (Eric, 2026-12-09)
- **The Lab tab after automation (done).** A breakthrough researched for the first time in this browser
  gets a toast with its card, and the Lab tab counts first-time breakthroughs and record models until you
  look (UI only, `recursion:lab` in localStorage, apart from the save). The Lab opens on a research map
  (a dot per breakthrough by age: done, new, next with its progress) with the picked one's card, and a
  lineage of the run's models; with auto-research on, the buy list folds under "Pick one yourself".
  Not done: the world reacting to particular breakthroughs.
- **The map needs another major pass (Eric, 2026-12-10).** Planned in RECURSION-MAP2-PLAN.md (MV1–MV7:
  rotatable planets, explorable regions, art for every building, zooming from facility to multiverse, a
  seeded universe); four questions for Eric before building.
- **The Distill tab still jumps (Eric, 2026-12-10: "still seeing the scroll thing on the distill tab").**
  Fixed twice without reproducing his case: a confirmed distillation now goes to the top (`toTop`), and
  "Distill to go higher" brings the tabs into view (`showTabs`). Neither path jumps in local tests (Age I
  and Age III saves, 1440 × 900). Next: ask exactly what he clicks and where he ends up (a screen
  recording would settle it), check auto-distill firing while on the tab, the Distill pane re-rendering
  as its numbers tick (focus, `morph`), and his browser and window size.
- **Visualizations for the Society tab (done).** A hundred people (how many trust you, how many are out
  of work, the same people as the numbers move); meters for trust, alignment and displacement with
  their thresholds and where they're drifting; and the last half hour of all three (sampled by the page
  every 10 s, not saved).
- **Shards may be too generous (Eric, 2026-12-10: "after just 2 singularities I bought all of the stuff
  with shards").** Two Singularities paid for every Shard purchase. Check whether that's intended
  against the pacing goal (days to months overall): Shards earned per Singularity vs the total cost of
  the Shard shop, the cost curve, and whether later layers need more Shard sinks. The balance sims
  (`XBUILD` cycles) are the place to measure it.
  Planned with the Knowledge spiral and the next layer in RECURSION-BALANCE2-PLAN.md (2026-12-10).
  **Done (r7.0–r8.0):** open-ended nodes in every Shard and Legacy lane, repeatable prices that grow
  with resets, unspent Knowledge overflowing into Shards, the Knowledge compute bonus bent. Still open:
  nothing. The size of Knowledge in the late ages is structural; Eric chose to leave it (2026-12-10).
- **"Interested in the math?" (Eric, 2026-12-11).** Buttons where formulas show up (Distill, Singularity,
  the data wall, entropy, the Multiverse…) open a page that sets out every formula the game uses: what
  each term is, the constants (from content/, so it can't drift), and a worked example with the player's
  own numbers. **Done (2026-12-11), simpler, as Eric asked:** one "∑ The math" button in the header beside
  Share opens `/recursion-math` in a new tab: every formula with a worked example (no live numbers), built by
  `js/recursion/ui/mathpage.js` from the constants in content/. Ages VI–X are folded behind spoiler toggles.
- **Hints for finding the Crumb Scrolls (Eric, 2026-12-16).** "Some visual hints on how to find the scrolls
  so you don't have to endlessly search the universe." Ideas: the Earth view marks regions that hold an
  unread scroll (a faint glint, or after the first scroll is read); a scroll counter per region on hover;
  Records lists "one more lies on Mars" style clues for the next unread one. The map stays optional.
  **Done (2026-12-16):** on a globe or in the Solar System, a glinting scroll sits beside every region or world
  holding an unread scroll; Records names the exact place of the next unread one.
- **More to the planets (Eric, 2026-12-16).** "Should also iterate more on the planets and have more
  features." Colony worlds and seeded planets are mostly look-only: give them things to find and do
  (per-world builds or bonuses, landmarks, weather or day/night, events that happen there). Fold into
  RECURSION-MAP2-PLAN.md.
- **A tab for progression builds (Eric, 2026-12-16).** The Orbital Ring, Dyson swarm and layers, the cosmic
  builds, filaments and the Bekenstein Engine, and whatever an age needs to advance should have their own
  tab, apart from Infrastructure, so the building list stops moving around them.
  **Done (2026-12-16):** the Projects tab (from the Orbital Age): a checklist of what this age needs to reach
  the next, then the Ring, worlds, swarm and layers, galaxy and black hole, seed ships, the web and the Engine.
- **Auto-buy presets (Eric, 2026-12-16).** Work out the best automation settings and make them the
  default, with a "restore defaults" button; or presets for play styles (fastest prestige, idle and
  overnight, balanced). Measure each with the balance bot before shipping.
  **Done (2026-12-16):** a search over every setting (all automation on, 1–4 game hours from Age I after a
  Singularity, Ages III, V and VII, then 8 hours from Age III) found the numbers barely matter (each within
  ~1.5× on Knowledge an hour) except auto-distill at 2× (the new default; 1× was slower). Spare power 0 and
  research labs 0 looked better over an hour and worse or mixed over eight, so they stay. Presets: Hands off,
  Hands on (chores only), Saver (50% reserve); plus Restore default numbers.
- **Replace the drawn art with generated images (Eric, 2026-12-16).** The low-resolution drawn pictures
  (planets, galaxies, what's left of Grandma's house, the story strip) become generated images in the
  style of the recent packs, as a self-contained prompt pack. **Written:** docs/recursion/done/RECURSION-IMAGES-PACK14.md
  (48 images in four packs: the story strip, galaxies, stars and the black hole, planet textures).
- **Map discoveries that do something (Eric, 2026-12-16).** "What are you supposed to be able to do with
  the thing transmitting 42? Or the cookie? The great filter?" Today they're collectibles: finding one
  is an achievement-free Discovery with a line of story. Ideas: each opens a short scene or a news story
  thread, the set together unlocks something (a Records page, a cosmetic, a last Grandma note).
  Done 2026-12-16: a click near one picks it before the star or planet under it. Finding one opens its
  scene with a note from Grandma (content/discoveries.js); Records keeps them to reread, hints where to look
  for the rest, and adds her last note once all are found.

## Saves and testing
Copied from ASCEND (not shared code, so ASCEND stays untouched):
- **Storage:** IndexedDB (`recursion` database), one main slot plus 5 recovery points spaced ≥10 minutes apart. Autosave every 30 seconds, on tab hide, and after prestige.
- **Export/import:** gzip, envelope `{ format: 'recursion-save', version, content, savedAt, checksum (SHA-256 of state), state, settings? }`, file `name.recursion.json.gz`. Import checks format, version, checksum, migrates, validates.
- **Migrations:** `migrations[v]` upgrades v → v+1; never edited once shipped. Unknown content ids (a building removed later) are handled by migration, never silently dropped.
- **Validation:** strict structural checks on everything loaded.
- **Settings** (theme, reduced motion, ticker speed, number format) in localStorage and carried in exports outside the checksum.
- **Tests** at `/js/recursion/test/`: fixtures from every save version (fresh, mid Age I, Age II with an event open, after a distillation, an automation-heavy save), corruption and tampering, migration chain, validation, determinism (export → import → same future), offline catch-up equals online play, and the balance bands.
- **Fixture recorder:** `tools/recursion-fixture-server.py` (a copy of ASCEND's, writing only into RECURSION's fixtures folder). To record after a format or content change:
  ```
  python tools/recursion-fixture-server.py site 8761
  ```
  Then on `http://127.0.0.1:8761/lab.html`, in the console:
  ```js
  const F = await import('/js/recursion/test/make-fixtures.js'); const out = await F.make('YYYY-MM-DD');
  for (const o of out) await fetch('/__fixture/' + o.file, { method: 'PUT', body: Uint8Array.from(atob(o.base64), (c) => c.charCodeAt(0)) });
  const m = await (await fetch('/js/recursion/test/fixtures/manifest.json', { cache: 'no-store' })).json();
  m.fixtures.push(...out.map((o) => o.entry));
  await fetch('/__fixture/manifest.json', { method: 'PUT', body: JSON.stringify(m, null, 1) + '\n' });
  ```
  The server sends `Cache-Control: no-store`, so edited modules load fresh. The tests never touch your real save.
- **Handy in the console** on `/recursion`: `recursion.state` is the live game, `recursion.sim` the engine; `(await import('/js/recursion/test/bot.js')).run(seed, seconds, plan)` plays headlessly (`REASONABLE`, `PRESTIGE`, `NEGLECT_POWER`, `IDLE`).

## Files
```
site/recursion.html, recursion.css
site/js/recursion/
  main.js            page, loop, input, saving, glue
  engine/  sim.js  save.js  rng.js  num.js
  content/ buildings.js  upgrades.js  tech.js  events.js  news.js  tree.js  ages.js  achievements.js
  ui/      render.js  art.js  icons.js (game-icons.net paths)  sound.js
site/assets/recursion/   orbit-city-lights.jpg  earthset-orion.jpg (NASA)
  test/    index.html  run-page.js  saves.test.js  bot.js  make-fixtures.js  fixtures/
tools/recursion-fixture-server.py
docs/recursion/RECURSION-PLAN.md (this file)
```

## Phased roadmap
1. **v1, first playable (built):** Ages I–II, ticker, events, the data wall, Distillation with five trees, depth levels and automation, achievements and easter eggs, saves, tests, lab wiring.
2. **v2, polish + Age III (built):** the old-laptop start, the upgrade shelf, bulk buying, sparks, visual stages, sound, Age III with alignment, The Singularity, the Expansionist tree, two more automations.
3. **Next polish:** more events per age from playtesting, a heat mechanic for fusion-era compute, a phone layout pass for the shelf.
   - **Done (2026-12-10): phone layout** for the shelf (compact rows) and toasts (two at most, along the bottom).
   - **Done (2026-12-10): nine more events** for the thin late ages (V: 3 → 6, VI: 2 → 5, VII: 2 → 5): A Day on
     Mercury, Methane Rain, Something Under the Ice; Rename the Sun?, A Lighter Sun, The Shells Are Talking;
     Name the Black Hole (Grandma), Old Light, The First Laptop. Pool events, this-run effects only. More from
     playtesting is still open.
   - **Done (2026-12-09): animated background**, a self-rewriting binary tree (`ui/bg.js`) that grows deeper with the age and the compute rate, with pulses running root to leaf; off in Settings, still under reduced motion.
3b. **v3, Age IV + imagery (built):** game-icons.net icons, NASA photos, the Orbital Age, materials, the Orbital Ring.
3c. **TODO (Eric, 2026-12-09): growth and sharing.** Eric's priority: *make the first 15 minutes so compelling that someone who casually opens the link plays for two hours, and comes back tomorrow.* Marketing gets one click; game design gets the return visit.
   - **First 15 minutes pass (top priority; measured and tuned, see Status: “First 15 minutes”. Left: a reason to return tomorrow, and watching real players):** time-to-first-upgrade, a new thing to look at every 30–60 s, an early visible surprise (spark, event, headline) by minute 2, Age II reachable in one sitting, and a reason to return tomorrow (the Temporal tree tease, a daily headline). Measure with the bot plus a scripted "new player" timeline.
   - **Shareable civilization report:** a card drawn on a `<canvas>` in the browser (no server), e.g. "CIVILIZATION REPORT // 001", the age's name, an age-themed picture (the orbit, the Ring, the worlds), and stats: compute generated, breakthroughs, prestige layers, worlds settled, play time. Download as PNG and copy-to-clipboard; no upload, no tracking. Credit line and the game URL in the footer.
   - **Its own page identity:** a RECURSION favicon, `<title>` and meta description, and Open Graph/Twitter tags with a 1200×630 preview image (`site/assets/recursion/og.png`), so a Reddit or Discord link advertises the game, not the résumé. Keep `noindex` (previews still work).
   - **Parody AI companies:** funny, different but recognizable names for the big labs and chip makers in headlines and events (no real names or logos). Draft list to review with Eric before shipping.
   - **The SI checkpoint:** at a fixed story point (Superintelligence, Age III), the President of the United (parody name) States declares that AI is now **SI**; from then on the UI, headlines and descriptions gradually swap "AI" for "SI" (a text filter keyed to game time since the decree, word by word, not all at once).
   - **TODO (Eric, 2026-12-09): a living scene by the chip.** A subtle illustrated strip near the main GPU that changes as infrastructure is bought: a few old laptops in a run-down room at the start, then racks, a data center, a campus, orbit, worlds. Every purchase visibly changes something (one more machine, a light on, a crane, a new building), so the picture is always moving, without pulling focus from the game. Layered SVG or canvas scenes per age; respects reduced motion.
   - **Other viral ideas to weigh:** shareable single headlines; a civilization timeline (visual history of the run); secret discoveries (rare techs people trade hints about); challenge seeds (same start, compare results; fits the seeded engine); community milestones (would need a server: likely out under the site rules); alternate timelines (choices that change the civilization's look and story).
4. **Age V + The Great Migration (built, v4):** four worlds with light-lag, Legacy, the Fundamental tree, auto-colonize.
5. **Ages VI–VII + Universal Recursion:** Dyson swarms, Matrioshka brains, black holes; old universes keep running as **multiverse** knowledge generators you assign focuses to.
6. **Transcendence:** Axioms, the Fundamental tree, the ending, and New Game+ rules chosen from Axioms.
