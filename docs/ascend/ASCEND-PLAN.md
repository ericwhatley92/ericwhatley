# ASCEND: a civilization engineering simulator

> From the first spark to the last star. Free forever. No accounts. No limits on curiosity.

The crown jewel of the lab: a long-form game about building the systems that build the future. You start with a handful of settlers and end, eventually, with a civilization that runs itself across worlds. You don't buy upgrades; you engineer the systems that make progress possible, and every solution creates a new problem one level of abstraction up.

Lives at `ericwhatley.com/ascend`. Runs entirely in the browser. Saves locally, and exports and imports to a file.

## Non-negotiables (from Eric's brief)
- No artificial waiting, microtransactions, ads, accounts or tracking. No external infrastructure.
- No upgrades that just multiply numbers. Every mechanic is a system with trade-offs: cost, reliability, efficiency, complexity, maintainability.
- Every major system interacts with others. Failures emerge from the simulation's state, not from random punishment.
- Automation is earned and designed by the player. The ultimate goal is a civilization that manages itself.
- Saves are portable and backward-compatible through versioned migrations.
- Each system can be tested on its own; content can be added without touching the engine.
- Prove the core loop is fun in Age I before building wide.

## Platform decisions
The site is static, build-free, and runs under a strict CSP (`script-src 'self'`, no third-party code). ASCEND follows those rules:

| Brief suggested | ASCEND uses | Why |
|---|---|---|
| React + TypeScript | Plain ES modules, JSDoc where useful | No build step on this site. |
| PixiJS / WebGL | Canvas 2D (WebGL later if a map ever needs it) | No dependencies; plenty fast for a tile map. |
| Dexie | Raw IndexedDB, wrapped in about 60 lines | No dependencies. |
| Compression Streams | Same: gzip export/import | Built into browsers. |
| Web Workers | Simulation on the main thread at first, behind an interface that can move to a worker | Age I is small; the engine is written so the move is mechanical. |

## Architecture
```
site/ascend.html, ascend.css
site/js/ascend/
  main.js                 bootstraps the UI, the loop and saving
  engine/
    rng.js                seeded generator; state is one integer, saved with the game
    world.js              seeded map generation
    sim.js                state, fixed-timestep tick, system registry, content index
    save.js               IndexedDB slots, rotating snapshots, export/import (gzip), checksum, migrations
    rules.js              automation: triggers, conditions, actions, evaluation, validation
  systems/                one file per system, each a pure function of (state, content, dt)
    population.js  production.js  logistics.js  research.js  hazards.js  insights.js
  content/                data only: no logic
    resources.js  buildings.js  tech.js  ages.js
  ui/
    map.js  panels.js  rules-editor.js
```
Systems never call each other directly; they read and write state and post events. The UI reads state and dispatches commands (`build`, `demolish`, `setPriority`, `research`, `saveRule`…), which the engine validates. That keeps every system testable headlessly and makes a worker move straightforward.

### Determinism
Everything random goes through `engine/rng.js`, whose state is saved. Same save + same commands = same future. World generation is seeded.

### Content
Resources, buildings, technologies and ages are plain data with ids. A new building or technology is a new entry, not new engine code. Later: validated JSON content packs imported by players (data only, never code).

### Saves
- Autosave to IndexedDB every 60 seconds and when the tab is hidden. Several save slots.
- Five rotating recovery snapshots per slot.
- Export: `{format, version, contentVersion, savedAt, checksum, state}`, gzipped to `name.ascend.json.gz`. Import decompresses, checks the format and checksum, runs migrations, and validates the result before loading.
- A gentle reminder to export when the last export is more than an hour of play old.
- `migrations[v]` upgrades a save from version v to v+1; old saves always load.

## The core loop
Gather → build systems → hit problems → engineer solutions → automate → expand. Repeat at a higher level.

## Age I: Survival (milestone 1, playable)
A small valley on a seeded map. Eight settlers, a town hall, some food and wood.

**Time.** One tick is one game hour. A day is 24 hours, a season 30 days, a year 4 seasons. Speeds: paused, 1×, 2×, 5×, 10×. Nothing waits on real time except what you choose to watch.

**Map and placement.** Tiles: water, grassland, forest, rock, clay, ore. Buildings care where they are: farms need grassland, woodcutters count nearby forest (which gets cut down and slowly regrows), quarries need rock, wells serve houses in a radius.

**Logistics.** Buildings work at full speed inside the reach of a town hall or storehouse; outside it, carrying goods takes longer (half speed). Storehouses extend reach and storage. That's the first logistics problem.

**People.** Each needs food, water (a well in range of their house), shelter, and warmth in winter (firewood). Met needs raise stability; unmet ones lower it and, if severe, cause sickness. Growth needs spare housing, food and stability. Workers fill jobs by building priority (1–5), which the player sets, and which automation can set later.

**Production chains.** Food: foragers (anywhere, poor), then farms (seasonal: nothing grows in winter). Wood, stone and clay. Tools (wood + stone) make every worker faster and wear out. Pottery cuts food spoilage. Later in the age: ore, smelting with charcoal, and iron tools.

**Emergent problems.** Winter food gaps, spoilage, deforestation, tool wear, fire spreading through clustered wooden buildings (wells nearby help), sickness from missing water, overcrowding, and logistics reach.

**Insights (root-cause finding).** For every resource: production, consumption, stock and days left. For every building: why it isn't working ("no workers", "needs wood", "out of reach", "no forest nearby", "winter"). For a shortage, a "why" chain follows dependencies back to the cause.

**Research.** A scholar's hut produces research. A data-driven tech tree: agriculture, pottery, masonry, toolmaking, wells, granaries, record keeping (unlocks automation), mining, smelting, ironworking.

**Automation (unlocked by record keeping).** A visual rule editor: trigger (a resource above or below a value, the season, an event), an optional condition, then actions for true and false (set a building's priority, switch a building type on or off, focus research, notify). Rules are evaluated every game hour and logged. You start with a few rule slots; more come with technology (later, with compute). Rules export and import as blueprints.

**Age gate.** Reach the Industrial Age: iron tools produced and a population of about 60. Milestone 1 ends there with "Age II is being built."

## Roadmap
1. **Foundations (Age I)**: engine, saves, map, people, chains, hazards, insights, research, automation v1.
2. **Industrial (Age II)**: electricity as a network with load and capacity, machines, rail and supply chains with buffers, refining, mass production. Grid overload → load balancing and storage. The Pipeline Factory model returns as manufacturing lines.
3. **Digital Frontier (Age III)**: compute as a resource, data centers, networks with topology (from the Network sandbox), software with defects and release gates (from Release Gate), cyber incidents (from Incident Commander), backups and data loss. Automation gets scheduling and a sandboxed script language.
4. **Autonomous (Age IV)**: ML research (Neural lab), robots, intelligent logistics, AI governance, compute contention and scheduling.
5. **Orbital (Age V)**: launch, satellites and ground passes (Mission Control), stations, lunar settlements.
6. **Interplanetary (Age VI)**: colonies with their own economies, asteroid mining, interplanetary routing with delays, fusion.
7. **Stellar (Age VII)**: megastructures, self-replicating infrastructure, interstellar probes.

Each age adds systems that interact with the old ones, and problems that only automation can tame at scale.

## Game modes (later)
Sandbox, Survival, Architect (efficiency and reliability), Autonomous (minimize manual input), Exodus, Collapse (recover after failure), Speedrun, Legacy, and custom scenarios: all data-driven starting conditions and goals.

## Testing
Each system has headless checks (run in the browser console or a test page): determinism (same seed + commands = same hash), save round-trip, every migration, rule validation, and balance runs (a scripted "reasonable player" survives the first winter; a neglectful one doesn't).

### Save compatibility (the rule: every save ever exported keeps loading)
- `site/js/ascend/test/fixtures/` holds real exports from every save version (`v1-…`, `v2-…`) and a `manifest.json` of what each must still contain after import. They are never edited or deleted.
- When `VERSION` (save format) or `CONTENT_VERSION` changes: add a migration in `engine/save.js` (`migrations[old]`), generate new fixtures with `test/make-fixtures.js`, and add them. The suite fails until both exist.
- Run the suite at `/js/ascend/test/` (108 tests today, 35 fixtures across save versions 1 to 5): every fixture imports, migrates, keeps its contents and runs ten more days; round trips are exact and replay identically; corruption, truncation, tampering, junk files and newer-version saves fail with clear messages; validation rejects 18 kinds of broken state; migrations chain, can't skip or stall; IndexedDB slots and old-version slots load; rule blueprints round-trip.

## Status
| Milestone | State |
|---|---|
| 1 Foundations (Age I) | built, local (not yet pushed) |
| 1b Living map | built: drawn building icons, walkers, birds, smoke, sparks, snow, day and night, click stories, pan and zoom, a 64 × 40 valley with land that opens by age (save v2, migrated from v1) |
| 2a Events | built: nine decision events (caravans, fever, drought, families, storms, harvests, scholars, finds, rats) with timed effects; the game pauses to ask, and an undecided event resolves itself. Save v3, content age1.1. Softer day and night (off at 4× and up). |
| 2c Settings and sound | built: a settings dialog (graphics toggles, volumes, pause on events, hints, autosave interval, export reminder) stored in the browser and carried in exports outside the checksum. Music is generative Web Audio (a mode per season, darker in a crisis); effects and ambience are synthesized. No recordings, so nothing to license. |
| 2d Combat | built: raider bands (raiders, slingers, marauders) that announce themselves (fight, pay tribute, or hide), walk in from outside your land along A* paths, loot the nearest store and leave; winter wolves. Defense: palisades (walls raiders must hack through), watchtowers (archers, +1 range on rock), barracks (spearmen who form up at a rally point you set). Forest gives cover, water slows. Raid level per civilization: peaceful, gentle, normal, hard, changeable anytime. Save v4 with a battle fixture saved mid-fight. Mages arrive with the Veil path (story phase 2). |
| 3 Story, phase 1 | built: the Founder (name, gender, look editor, portrait, walker on the map), Act I in 12 chapters as story cards, three ancient sites hidden per valley, affinity for the Hand, Veil and Ash moved by choices and deeds, Age I Callings with perks (Tinker, Smith, Surveyor, Hedge-Seer, Ley-Walker, Druid, Gravewarden, Bone-Speaker, Plague Doctor, three hybrids and a secret Triune), four faiths, the Calling tree with progressive reveal. Save v5. See ASCEND-STORY.md. |
| 4 Story phase 2 (paths in Age I) | next: see ASCEND-HANDOFF.md |
| 5 Raid and wolf base camps you can destroy | planned: see ASCEND-HANDOFF.md |
| 2b Age I depth, continued (tutorial polish, more events, statistics) | later |
| 3 Age II Industrialization | planned |

### Milestone 1 notes
- Playable at /ascend: title screen with save slots, new game by name and seed, import.
- Engine: deterministic hourly simulation (economy, people, hazards, research, rules); 18 buildings, 12 technologies, 10 resources.
- Root-cause tracing: every building reports why it isn't working; Insights follows a shortage back through producers to the real blocker. Winter forecast warns before the gap hits.
- Automation: rules unlock with Record keeping (3 slots), Ledgers adds 3 more and an "otherwise" branch. Visual editor, templates, JSON blueprint export/import, all validated by the same function.
- Saves: IndexedDB slots, autosave each minute, 3 s after any change and on tab hide; five recovery points; gzip + SHA-256 export; import verifies, migrates and validates; export nudge after 90 minutes of play.
- Balance (js/ascend/test/bot.js): a scripted reasonable player survives winters and an adaptive one completes Age I in about 165 to 200 days on most seeds; a neglectful one falls in the first summer.
- Known gaps: some seeds start with thin forest nearby (wood is tight); the bot can't win on every seed; there's no in-game sound or art beyond tiles and letters.
