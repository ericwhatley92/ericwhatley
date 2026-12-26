# BUTTERFLY EFFECT: plan (2026-12-25)

> You do one small thing. Watch what it turns into.

Eric's brief: "you do one small (or large) thing, then see a chain of events as it progresses to a final
event. You start as a regular person with specific goals (cause thing X to happen) and interact with
things to see what they do. A LOT of options and branches."

Lives at `ericwhatley.com/butterfly`. Static, no build step, strict CSP, plain ES modules, saves in
localStorage only. Same rules as every other game on the site.

## The pitch

A diorama point-and-click. Each level is one cutaway scene at 7:00 in the morning: a city block, an
airport, a royal wedding, a space station. You get **three nudges**: click an object, pick a verb
(untie the dog, honk the horn, cut the banner string). Then you press **Let the day play** and watch the
consequences spread across the screen as a branching chain that grows like wings, climbing an escalation
ladder:

| Scale | Name | Example |
|---|---|---|
| 1 | You | A cat sunbathes all day |
| 2 | Street | Two strangers go on a date |
| 3 | Neighborhood | The festival is cancelled |
| 4 | City | The mayor loses the election |
| 5 | World | It rains money, live on national TV |
| 6 | Cosmos | First contact |

The run ends on one **final event**: the biggest ending your chain reached. A newspaper front page
shows the headline. Every run, even a failed one, fills in more of the **Chaos Map** (every cause → effect
link you've seen) and the **Endings** gallery.

Tone: absurd comedy with a heart. Nothing gory, no one dies, no real people or brands.

## Why a rules engine, not a story tree

A hand-written branching tree grows exponentially and you burn out writing it. Instead every level is a
small **causal simulation**:

- **Facts**: the world state is a set of facts (`rex_loose`, `mail_scattered`, `street_flooded`) plus a
  few counters (`scandal`).
- **Rules**: "when these facts are true (and these aren't), at or after this time, after this delay,
  this event happens": it adds facts, removes facts, changes counters, and may be an **ending**.
- **Schedules**: the townspeople keep a timetable (the mail at 8:00, the bus at 8:15, the rally at noon,
  polls close at 20:00). The world rules are the "normal day". Your nudges bend it.
- **Deterministic**: same nudges, same day, every time. That makes it a puzzle you can learn, not a slot
  machine. (A later level can add a seeded "weather" to vary things per day.)

The combinatorics are the point. The first level has 17 objects and 30 verbs; three nudges give about
4,000 distinct days, and because rules key off facts, not off specific nudges, each new rule multiplies
paths instead of adding one. Rules are data: a new branch is a few lines in a content file.

### Engine (js/butterfly/engine.js)

Discrete-event simulation over the day:

1. Start with the level's initial facts and the player's nudges (each nudge's facts, at 7:00).
2. Repeatedly find every unfired rule whose conditions hold right now; its fire time is
   `max(rule.at, newest cause fact's time, now) + delay`, and a rule with `before` is skipped once that
   time has passed. Fire the earliest (ties by authoring order). Each rule fires at most once.
3. Firing applies adds, removes and counter changes, and records which facts (and which counter changes)
   caused it, so the chain is a real causal graph, not a timeline.
4. Stop at the level's end time.

State only changes when an event fires, so taking the global earliest next event is exact.

An event is **touched** (shown in your chain) when it's one of your nudges or any of its causes came from
a touched event. World events that directly cause a touched event appear as small gray "meanwhile" nodes.
Untouched events (the normal day) stay hidden. The final event is the touched ending with the highest
scale (ties: the later one); if there isn't one, the level's quiet ending ("Just another Tuesday").

Conditions: `all` (every fact), `any` (at least one), `none` (no fact), `min`/`max` on counters, `at`,
`before`. Text can have variants chosen by facts present when it fires.

### Content (js/butterfly/levels/*.js)

```
{ id, title, start, end, scales, initial: [facts], counters: {},
  objects: [{ id, name, icon, x, y, verbs: [{ id, label, hint, group?, adds: [facts], text, icon }] }],
  rules:   [{ id, all, any, none, min, max, at, before, delay, adds, removes, counters, text, icon,
              variants, ending, world }],
  endings: { id: { title, scale, blurb, icon } },
  goals:   [{ id, title, test: { ending | fact }, hints: [3 strings] }] }
```

A nudge's `group` makes verbs exclusive (one verb per object; the banana can be eaten or given, not both).

### UI (js/butterfly/main.js, ui.js, graph.js)

- **Scene**: a CSS diorama (sky, storefronts, scaffold, street, crosswalk) with hotspots placed in
  percentages so it scales from phone to desktop. Hotspots are OpenMoji icons (open source, CC BY-SA 4.0,
  vendored to `site/assets/butterfly/icons/`, credited in the page and here). Click a hotspot for a verb
  menu. Nudges fill three slots; click a slot to take it back.
- **Goal card**: current goal, stars for solved, and up to three hints that unlock one per failed attempt.
- **Playback**: a full-width graph. Nodes appear in time order with the clock ticking; edges curve from
  cause to effect; the escalation ladder on the side lights up as the chain climbs. Click any node for
  its full text and its causes. Skip button.
- **Front page**: headline (final ending), blurb, goal result, other endings this run, new discoveries.
  Buttons: tweak nudges, clear nudges, next goal.
- **Chaos Map**: every rule as "cause → effect", undiscovered ones as `???` with a count. **Endings**:
  gallery with locked silhouettes.

Art: v1 runs entirely on CSS + OpenMoji. Painted art comes from prompt packs (see
`BUTTERFLY-IMAGES-PACK01.md`): the backdrop, character portraits and one card per ending. The code looks
for `assets/butterfly/endings/<id>.webp` and falls back to the icon, so art can land a piece at a time.

## Level 1: The Block (Maple Street, Tuesday, election day)

Day: 7:00 to midnight. The Maple Festival fireworks are tonight; polls close at 20:00.

**People**: Gus (retired, café regular, Rex's owner; secretly Mayor Pell's estranged father), Rex (dog),
Priya (barista), Marco (window washer on the bank's scaffold), Lena (nervous, waiting for the 8:15 bus to
a speechwriter interview at Pell's campaign), Theo (Channel 6 weather intern, jogs past at 8:05), Dot
(mail carrier, 8:00), Dr. Ruiz (astronomer, posting her resignation letter at 7:50), Mayor Barbara Pell
(rally at noon), Sal (her driver), Hal (fireworks delivery, 9:00), Mr. Whiskers (cat, third-floor sill).

**Objects (17) and verbs (30)**: Rex (untie, pet, bark at), hydrant (open), café sign (FREE COFFEE, knock
over), postbox (post a love note to Priya, jam the slot), Marco's rig (loosen rope, tip bucket), pigeons
(scatter crumbs, clap), bus timetable (change), Lena (help rehearse, give banana), banana (drop peel at the
crosswalk), cat window (open, tap glass), traffic box (blink red), campaign car (honk, release brake),
newspaper box (take every paper), payphone (tip Channel 6, prank-order a giant cake to the rally), bakery
back door (swap salt and sugar), festival banner (cut a string), balloon cart (release all, pop one).

**Goals**: fall in love (two ways) · get Mr. Whiskers on the news · cancel the festival · cause a
blackout · vote the mayor out · make it rain money · elect Gus by write-in · make first contact.

**Endings (26)**, from "Just another Tuesday" to "First Contact". Several key systems interlock:
- *Noise* (honk, popped balloon, barking, a car alarm) scatters pigeons, which plaster the campaign car.
- *Slippery things* (peel, suds, a fallen sign) trip Theo, Dot and Gus: Dot's mailbag scatters the love
  note and Dr. Ruiz's resignation letter.
- *The fire crew* comes for the hydrant and pumps out the flooded substation, unless the cat on the wire,
  Marco dangling, or gridlock keeps them busy, in which case the city blacks out at 20:00 when the
  festival lights come on.
- *Scandal* counter: the poop-covered car, Gus heckling, the cake bill, the salt spit-take, gridlock,
  the cancelled festival... and the things that help Pell (Lena's speech, a pigeon landing on her head,
  hugging rescued Marco on camera, holding the cat). Three or more scandals and she loses.

## Level 2: Terminal B (an airport, Friday, the busiest travel day of the year)

Unlocks after 3 goals on the Block. Starts at 5:00. The new mechanic is **the watch**: some nudges are
**timed**, and you pick when they happen (6:00, 9:00, noon or 3:00). The share key is `obj.verb@9:00`.
Whoever is in the spot at that hour is who it hits:

- the departures board swap hits whichever flight is boarding;
- the walkway reversal hits whoever is on it;
- the belt tags need bags to be loading.

Engine additions (all data, no special code per level):

- `times`: a verb's allowed hours; the nudge becomes a rule pinned to that hour.
- `requires` + `fizzle`: a nudge only works if those facts are true then. Otherwise it shows as a
  dashed "fizzle" card.
- `pulse`: a nudge's facts last only N minutes. Scheduled world events use `at` + `before`, so they
  can't fire late.

The threads:

- **Wendell** (gate agent, last day after 40 years): the 13:00 party, a song, karaoke, Director Wendell.
- **Ambassadors Thorne and Kask**: miss the 9:40 Geneva flight, and both are rebooked onto the 18:30
  together. That leads to silence, a smile, or the Napkin Accords, or to the summit collapsing.
- **Commander Sato** (Mars launch at 23:00): a dead phone, Gerald the pigeon stowing away in her bag, a
  rock named June.
- **Vela** (a pop star incognito at noon): spotted, unplugged at B12, viral.
- **June** (8, flying alone at 15:30): lost, found by Biscuit the beagle, running the gate desk.
- A 16:00 storm grounds everything. Three ways to shut down the airport.

Content (`levels/terminal.js`): 15 objects, 23 verbs (8 timed), 98 discoverable links, 31 endings,
8 goals. 13,985 legal days.

Solver: every goal and every ending is reachable, and no rule is dead. Fewest nudges: Wendell, Biscuit,
June 1; shutdown, Vela, peace, collapse, Mars 2. Solutions per goal: Wendell 3,722, June 2,993, Biscuit
874, peace 163, collapse 163, Vela 192, shutdown 84, Mars 43. The most common final event is June at the
gate desk, on 18% of days.

Art: `BUTTERFLY-IMAGES-PACK02.md` (backdrop + 31 ending cards).

## Status (2026-12-25): v1 is playable at /butterfly

- 17 objects, 30 verbs, 144 rules (128 discoverable links), 31 endings, 8 goals. 3,387 legal days.
- Solver (every combination of up to 3 nudges): every goal and every ending is reachable, no dead rules.
  Fewest nudges: love 1; cat, festival, cash, blackout, mayor, Gus 2; first contact 3. Solutions per goal:
  love 474, mayor 195, Gus 160, festival 104, blackout 94, cash 81, cat 45, first contact 15.
- Final events are spread out: the most common (Rex on the news, the decorated campaign car) are each
  about 20% of days; the routine election result is "minor" and only headlines when nothing else happens.
- Shared days: `/butterfly#level=block&day=rex.untie,banner.cut,sign.free` loads those nudges (old
  `#day=` links still open the Block). Level picker in the header; the last level played is remembered.
- Run the solver in a browser console on the local server:
  `(await import('/js/butterfly/test/solve.mjs')).solve((await import('/js/butterfly/levels/block.js')).default)`
- Icons: OpenMoji, fetched by `tools/butterfly-icons.py`; the hydrant is hand-drawn in the same style.
- Art: `BUTTERFLY-IMAGES-PACK01.md` (backdrop + 31 ending cards). Switch on in `main.js` (`BACKDROP`,
  `PAINTED`) as files land.

## The living world (2026-12-25, the Block)

The Block is now a living street drawn in SVG, and the whole day plays out on it: every event, in order.
Your chain gets the camera and bold captions; the normal day goes on around it, dimmed. The chain map is
the recap afterwards. No libraries. The engine (`engine.js`) is unchanged: it still decides what
happens, and the world only shows it.

- `js/butterfly/world/core.js`: one game clock (speed, slow motion), tweens, waits, a camera, particles.
- `world/rigs.js`: puppets drawn in code. People with elbows, knees, a walk cycle, eyes and mouths;
  a dog, a cat, pigeons; vehicles (car, van, fireworks truck, armored truck, fire engine, bus, tow).
- `world/audio.js`: every sound is synthesized with Web Audio (no files): about 60 effects, loops
  (alarm, siren, crowd, traffic), gibberish voices pitched per character, day and night ambience.
  The Sound pill mutes it (`bfx:mute`).
- `world/fx.js`: speech bubbles, emotes, bursts (soil, glass, money, mail...), flash, POW, cutaways
  for places off the street, the ending stamp.
- `world/living.js`: plays a day. Gives each beat a director `b` (cast, camera, sound, effects, and
  `b.happens(id)` / `b.has(fact)` so a beat can look ahead or check the street).
- `levels/block-world.js`: the street, the cast and their routines (sipping, wiping, dozing, traffic).
- `levels/block-beats.js`: one async beat per nudge and rule. Off-street events are cutaways.
  A rule with no beat still plays as a "Meanwhile" cutaway.
- Tested: 18 nudge combinations that between them fire nearly every rule run to the newspaper with no
  errors.
- Terminal B has its own world now (below). `stage.js` stays as a fallback for a level with `beats`
  and no `living`.
- Art: the puppets are code, so complexity is cheap. To look better, the same skeletons can later wear
  drawn parts (SVG or PNG per limb) without changing any beat.

### Terminal B (2026-12-26)

- `levels/terminal-world.js`: the concourse in SVG. Windows onto the tarmac with real planes at their
  gates (they push back, take off and a new one taxis in), sky from 5 a.m. dark through dawn, dusk and
  night, the 4 p.m. storm (rain, lightning, thunder), a departures board that repaints from flight state
  (gate swaps, DELAYED, GROUND STOP, CANCELLED), the VIP lounge, BEANS, duty free, the baggage hatch and
  belt, the moving walkway, the charging station, Gate B7's desk, Gerald in the rafters.
- `levels/terminal-beats.js`: a beat for every nudge and rule. Nudges planned for later (the lounge,
  June, Vela) are a thought bubble at 5:00; you then show up and do it inside the rule's beat.
- `living.js` is now level-agnostic: a level can add `between(b, t0, t1)` (background events as the
  clock passes, here the departures), `director(d)` (extra director verbs: `takeoff`, `flight`),
  `LANE`, `SPOTY`, `LOOK_Y`, and a `where` label for the caption ("In Terminal B:").
- New rig bits: hair you can change mid-scene (Vela's hood), more held props, a `Plane`. New sounds:
  PA chime, jet, thunder, ukulele, singing, snoring; loops for rain, evacuation alarm, disco.
- Tested: 22 nudge combinations that between them fire all 112 rules, run to the newspaper with no
  errors.

1. **v1 (now)**: engine, scene, playback graph, front page, Chaos Map, endings, The Block, 8 goals.
   OpenMoji icons. Art pack 01 prompts.
2. **Art pass**: paint pack 01 in (backdrop layers, portraits, 26 ending cards). Node vignettes later.
3. **Juice**: little scene animations during playback (the dog runs, the car rolls), sound toggle,
   a share code for a day (`?day=rex.untie,hydrant.open,...`) so friends can replay your chain.
4. **Level 2: Terminal B** (done, 2026-12-25): an airport with **timed nudges** (the watch), nudges
   that need something present, and fizzles. Art pack 02 prompts.
5. **Level 3: The Royal Wedding**: a 5-nudge budget and **rivals** (another meddler acting too).
6. **Level 4: Orbital** (a space station): chains that leave the planet; the Cosmos rung becomes common.
7. **Daily Butterfly**: one seeded daily goal across levels, compare nudge counts.
8. **Editor**: a page to write rules and test levels, with a validator that finds unreachable endings
   and dead rules (the same validator runs as a test in `js/butterfly/test/`).

## Testing

`js/butterfly/test/solver.html` brute-forces every combination of up to three nudges, reports which goals
each solves, the reachable endings, rules that never fire, and the most common final events, so balance
problems show up without playing.
