# ASCEND: story, callings, hero and secrets (plan)

Status: **Phase 1 built** (the Founder, Act I chapters, the three sites, Callings for Age I, the Calling tree, faiths, save v5). Decisions taken: magic ambiguous early, necromancy dark but never gory, the Founder returns each Age by path, gender is the player's choice (it changes the portrait and the story's pronouns, nothing else), default name Aren, mages come with the Veil path. This adds a story layer to the existing game without changing what already works: the economy, events, saves and tests stay as they are.

## The idea in one paragraph
Every night the settlers see one star that the old songs call **the Last Star**, and every year it's a little dimmer. The **Founder** (the player's hero) dreams about it. The seven Ages are one long climb toward it: from the first fire to actually reaching it. *How* you climb depends on what you choose along the way. You might master **the Hand** (craft and technology), **the Veil** (the old magic of ley lines and stars), or **the Ash** (the dead and what they know). Faith, rivals and mistakes push and pull on that path. The story is told through chapters that arrive like the current events (a card that pauses the game), but with the Founder's portrait and choices that matter for the rest of the game.

## The Founder
- **The player names them** (default: *Aren*), **chooses a gender** (man, woman or neither; it shapes the portrait and sets the pronouns the story uses) and **designs their look**: build, skin tone, face, hair style and color, beard, eye color, and clothing colors. The editor sits on the new-game screen and can be reopened anytime from a new **Founder** tab.
- **He's on the map.** A distinct walker with a banner walks between the hall and wherever things are happening (a fire, a new building, a dig site). Clicking him opens his panel. His look on the map and in his portrait comes from the same drawing code, like the building icons.
- **He persists through every Age, and your path decides how.** This is what keeps one hero across thousands of years:
  - **Hand**: his mind is kept and rebuilt: journals, then archives, then a machine mind, then a body for the stars.
  - **Veil**: he is reborn: each Age the same soul returns, recognized by a mark.
  - **Ash**: he simply does not die. It costs him something each Age, and the story shows it.
  - **Faith** adds its own version (a saint's return, an ancestor speaking through an heir).

  Between Ages, a short "interlude" chapter tells how he came back. His name stays; the player can change his appearance at each return.
- **The Wayfarer**, a recurring stranger who appears at key moments, gives advice and is never quite explained. Late in the game you learn the Wayfarer is the Founder himself, from the end of the climb, walking backward through time. That loop is also how the story keeps going after Age VII (see *Playing forever*).

## Three paths, and the classes along them
Each Age has a **Calling** (a class) on each path, and most Ages fork into two. Classes give real mechanics, not just titles.

| Age | The Hand (craft, tech) | The Veil (magic) | The Ash (the dead) |
|---|---|---|---|
| I Survival | Tinker → **Smith** or **Surveyor** | Hedge-Seer → **Ley-Walker** or **Druid** | Gravewarden → **Bone-Speaker** or **Plague Doctor** |
| II Industrial | **Machinist** or **Railwright** | **Alchemist** or **Aetherist** | **Resurrectionist** or **Undertaker-King** |
| III Information | **Engineer** or **Cryptographer** | **Weaver** (spells as programs) or **Scryer** | **Archivist of the Dead** or **Medium** |
| IV Intelligence | **Mind-Architect** or **Roboticist** | **Oracle** (AI as summoned spirits) or **Binder** | **Mind-Keeper** (uploading the dead) or **Revenant** |
| V Orbital | **Orbital Engineer** | **Astromancer** | **Void Warden** |
| VI Interplanetary | **Terraformer** | **Worldsinger** | **Ferryman** (crews of the undying) |
| VII Stellar | **Starwright** (build a ring around the Star) | **Starborn** (become its light) | **Lich of the Long Night** (keep watch until it rekindles) |

**Hybrid classes** appear when two paths run high at once:
- **Runesmith**: Hand + Veil.
- **Reanimator**: Hand + Ash. This line leads to cybernetics.
- **Spirit-Caller**: Veil + Ash.
- **Triune**: all three. Rare, and secret until you find it.

The paths **converge in Age IV**, and that is deliberate: artificial minds are where engineering, summoning and keeping the dead all meet. It's the game's central question, seen through whichever lens you chose.

### What each path actually does in Age I
These fit the current economy and can be balanced with the existing bot.
- **Hand**:
  - an *Artificer's bench* where tools last longer;
  - Surveyor: buildings reach farther, and you can see the ground before you build;
  - Smith: iron comes earlier and is cheaper.
- **Veil**:
  - *standing stones* on hidden **ley lines** (a map layer you discover) make **aether**;
  - rituals spend aether: *call rain* ends a drought, *blessing* raises farm output for a while, *ward* lowers the fire risk;
  - Druid: forests regrow faster;
  - Ley-Walker: rituals reach farther.
- **Ash**:
  - an *ossuary* turns the dead into **remains**;
  - *raise the dead*: workers that need no food, homes or wood, but frighten the living, lower stability and wear out, and summer heat speeds that up;
  - *speak with the dead*: research from the ancestors;
  - Plague Doctor: fever events become chances instead of disasters.
  - It's dark but not gory. The interesting part is the moral cost, and the settlers react to it (events, stability, faith conflicts).

## Faiths
Faith is a second axis, separate from your path. It's chosen in Act I, and you can convert later through a crisis-of-faith chapter.
- **The Hearth**: ancestors and family. Stability bonuses, and it tolerates the Ash ("our dead stay with us").
- **The Green**: cycles and the forest. Pairs with the Veil; quarries and charcoal make it uneasy.
- **The Sun Choir**: order, light and worship of the Last Star. Best for festivals and morale, and it treats necromancy as heresy, so expect schism events if you walk the Ash.
- **Reason**: no gods, faster research, weaker festivals.
- **Later faiths** appear in later Ages, for example the *Machine Saint* in Age IV.

Temples are buildings, festivals are events, and rival faiths in one town can split it.

## How decisions reveal the tree
- **Chapters** are scripted story cards: about 6–8 per Age, triggered by milestones such as the first winter survived, the first death, the first iron, or finding a hidden site. Their choices move three **affinity** meters (Hand, Veil, Ash) and set flags.
- **Deeds** count too: what you build and research slowly nudges affinity. Ten smithies say something; so does an ossuary.
- **The Calling tree** is a separate view, drawn like a constellation:
  - *Walked*: classes you've held are bright and linked into your path.
  - *Current*: your class now glows.
  - *Glimpsed*: the next choices show as silhouettes with a one-line hint ("Something in the barrow remembers you…").
  - *Roads not taken*: forks you saw but didn't take stay dimly visible.
  - *Unknown*: everything else is dark. Hybrids and the Triune only appear once you're close.
- **Crossroads chapters** (at least one per Age) let you change path. So a long game isn't locked into one choice, and over time you can walk most of the tree in a single save.

## Gear
- **Slots**: head, body, hands (tool or focus), trinket and banner. Banners show on the map walker and on the town hall's flag.
- **Earned, never bought**: from chapters, treasure, deeds (for example "forge 20 iron tools") and easter eggs.
- **Gear changes with your class.** Each piece has a look per path, so when your class changes, your gear changes with it. For example, the *Founder's Coat* is a leather apron with tool loops for the Hand, a robe with stitched runes for the Veil, and a cloak with a bone clasp for the Ash. Hybrids blend the two.
- **Effects are small** (a few percent, or a ritual that costs less) so gear never breaks balance. Mostly it's about identity and showing off.

## Saves, export, and playing forever
Your question was how a branching tree works with import/export when the game never ends. The answer is to split it in two:
- **The Chronicle** belongs to one save. It's your single winding path through the tree, every chapter choice, the Founder, his gear and the treasure you've found. It lives in the game state, gets exported with it, and replays exactly, because story choices are commands like everything else.
- **The Atlas** belongs to you, the player, not to one civilization. It's the combined record of every class, chapter, faith, treasure and easter egg you've ever found across all your saves. Like settings, it's stored in the browser and written into every export. Importing a file **merges** its Atlas into yours, so nothing you've found is ever lost. The Atlas shows the whole tree: what this save has walked, and what other saves have discovered.
- **The Atlas unlocks only cosmetics and options, never power.** Examples: starting looks, heirloom gear designs, a "Legacy" start that begins with a relic, and lore pages. That keeps saves fair and deterministic, and makes the Atlas a collection worth filling.

**After Age VII** the story becomes a loop:
1. The Founder reaches the Last Star and learns he is the Wayfarer.
2. You can **begin a new Cycle**: a new valley with your Atlas, your heirlooms, and the Founder walking backward as the Wayfarer.
3. Or you can stay in the same save and keep going with endless "epilogue" chapters drawn from what your civilization actually did.

Either way, one save has one long Chronicle, and the Atlas grows across all of them.

## Hidden treasure
- Each valley seed hides caches in fixed spots: about 12 in the Age I land, with more opening along with new land.
- **Finding them**: clicking the exact tile reveals a cache, and you get hints so it isn't pure guesswork:
  - a faint glint at dawn and dusk when you're zoomed in;
  - birds circling the spot;
  - *map fragments* found in other caches, which mark a spot on the map;
  - the Veil's *dowsing* ritual;
  - some caches need a condition: winter ice over a river bend, a quarry next to a cliff, or a full moon.
- **Contents**: resources, gear, **lore pages** (the history of the valley and the Wayfarer), **relics** (one-of-a-kind items with a small perk), and map fragments.
- **Found spots** leave a dug patch on the map. Everything found is recorded in the Chronicle and the Atlas.

## Easter eggs (all original, a few winks at the site)
- A rune stone carved `sudo rm -rf /`. Click it three times and the settlers whisper that someone will have to explain this to their boss.
- A rubber duck on the riverbank. Explain your problem to it and get a tiny research boost.
- A cat that adopts the Founder if you visit the same hut three times. It then follows him around the map.
- A tile that says "404: this tile could not be found."
- A ruin with an old terminal. Clicking it opens a tiny prompt that answers a few commands (`help`, `ls`, `cat legend.txt`).
- The Konami code sets off a sky-lantern festival.
- A meteor that occasionally streaks across the night sky. Click it before it fades for a piece of star-iron.
- Click the river twenty times and you finally catch *the Old Fish*.
- Special greetings for a few seeds (42, 1337) and for a Founder named after the site's owner.
- The Wayfarer's hat, hidden in the last cache. Wearing it changes how he greets you.

All of it is stored in the Atlas, with an "Oddities" page showing how many you've found and blanks for the rest.

## How it's built (fits the current code)
- **Data, not code paths**, like buildings and events:
  - `content/story.js`: chapters with triggers, scenes, choices and effects;
  - `content/callings.js`: the tree, with requirements and perks;
  - `content/gear.js`: items, with a look per path;
  - `content/faiths.js`;
  - `content/secrets.js`: treasure and easter eggs.
- **New state**: `s.founder` (name, look, gear, inventory), `s.story` (chapter queue, flags, choices, affinity, class history), `s.faith`, `s.found` (treasure and eggs found). The cache spots are worked out from the seed, so only what's been found gets saved.
- **Saves**: this is save **v4**, with a v3 → v4 migration and a new fixture set. The Atlas travels next to the game in the export file, the same way settings do, and the suite gets tests for merging and conflicts.
- **UI**:
  - a Founder tab with portrait, gear and look editor;
  - a story card with the portrait (the event card, grown up);
  - the Calling tree and the Atlas as a full-screen constellation (SVG);
  - the Founder walker and dig marks drawn in the existing life layer.

## Phases (each one playable and pushed on its own)
1. **The Founder and Act I's spine.**
   - Look editor, portrait, and a walker on the map.
   - The chapter engine plus Act I: the first fire, the first winter, the stranger at the ford, three discoveries (standing stones, a barrow, a broken machine), choosing a faith, and choosing a Calling.
   - The Calling tree view with reveal.
   - Save v4, fixtures and tests.
2. **The three paths in Age I.**
   - Aether, stones and rituals; the ossuary, raising the dead and speaking with them; the artificer's bench.
   - The four faiths, temples, festivals and schisms.
   - Balance with the bot, one bot per path.
3. **Gear and secrets.** Slots, items with a look per path, about 12 caches per valley, hints, relics, lore pages and the easter eggs.
4. **The Atlas.** A cross-save record, merged on import, with heirloom cosmetics, a Legacy start and the Oddities page.
5. **Later Ages.** Each Age (II–VII) ships with its own act, Callings, faith changes and caches. After Age VII, the Wayfarer loop and endless epilogues.

## Decisions I'd like from you
1. **Tone.** I'd keep magic *ambiguous early* (the settlers can't tell ritual from coincidence; the numbers say it works) and *overt later* (Astromancers really do bend orbits).
2. **Necromancy.** I'd include it as described: dark, morally loaded, never gory, with real costs in fear, faith and stability.
3. **The hero's persistence.** The rebirth-by-path mechanic described above, rather than a family line of heirs.
4. **Where to start.** Phase 1 as described.
