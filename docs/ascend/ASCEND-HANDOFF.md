# ASCEND: handoff (where things stand, and how to pick it back up)

Written 2026-12-09, after story phase 1 shipped. Read this first, then `ASCEND-PLAN.md` (roadmap and status table) and `ASCEND-STORY.md` (story design).

## Where it stands
Live at **ericwhatley.com/ascend** (noindex, like the other games). Everything below is pushed to `main`.

| Area | State |
|---|---|
| Age I economy | Done. 21 buildings, 13 technologies, 10 resources, seasons, tools, storage, spoilage, fire, forest regrowth, root-cause Insights, winter forecast. |
| Automation | Rules unlock with Record keeping; visual editor, templates, JSON blueprints. |
| Map | 64 × 40 valley; Age I builds in the middle 34 × 22, the rest fogged until later ages. Pan/zoom, drawn building icons, living ambient layer (people, birds, smoke, snow, gentle day/night), click stories. |
| Events | 9 decision events + raid warnings, pause-to-decide, timed modifiers. |
| Combat | Raids (raiders, slingers, marauders) and winter wolves; palisades, watchtowers, barracks, rally point; peaceful/gentle/normal/hard per civilization. |
| Story phase 1 | The Founder (name, gender, look, portrait, map walker), Act I in 12 chapters, three ancient sites, Hand/Veil/Ash affinity, Age I Callings with perks, four faiths, Calling tree. |
| Settings and sound | Settings dialog (graphics, audio, game), carried in exports; generative Web Audio music and synthesized effects. |
| Saves | Save format **v5**, content **age1.3**. IndexedDB slots, autosave, recovery points, gzip + SHA-256 export/import, migrations v1→v5. |
| Tests | 108 passing at `/js/ascend/test/`, 35 fixtures across v1–v5. |

## Decisions already made (don't relitigate)
- No accounts, ads, trackers, analytics, waiting timers or microtransactions. The user declined analytics.
- Static ES modules, no build step, no dependencies, strict CSP (no inline scripts). No Node in this environment.
- Determinism: the simulation never touches `Math.random`, `Date` or the DOM. Player choices are commands. UI-only effects (`ui/life.js`, map fx) may use `Math.random`.
- Saves must load forever. Every format or content change needs a migration and new fixtures; old fixtures are never edited or deleted.
- Settings belong to the player (localStorage, written into exports outside the checksum). Raid level belongs to the civilization (in the state).
- Story: magic is ambiguous early and overt later. Necromancy is dark but never gory. The Founder returns each Age by their path. Gender is the player's choice and changes only the portrait and the story's pronouns; **no pronouns are shown in the Founder tab**. Default name Aren. Mages arrive with the Veil path.
- The game doesn't run while you're away; events and raids pause for a decision.
- Credit line stays: "Built by Claude, Anthropic’s AI, for Eric Whatley."
- **Ask before pushing.** Commit locally, then ask. (The user sometimes says "push and keep going" for one task; that doesn't carry over.)

## Backlog, in the order I'd do it
1. **Story phase 2: the three paths in Age I** (see ASCEND-STORY.md). Real mechanics behind the Callings:
   - Veil: a hidden ley-line map layer, standing stones that make *aether*, rituals (call rain, blessing, ward), and the first mage unit for defense.
   - Ash: an ossuary, *remains*, raising the dead (workers that need no food but cost stability and decay), speaking with the dead.
   - Hand: an artificer's bench.
   - Faiths: temples, festivals and schisms (Sun Choir vs. the Ash).
   - One bot per path for balance. Save v6.
2. **Raid and wolf base camps** (requested 2026-12-09). Raids and wolves should come from camps on the map that you can destroy to stop them:
   - **Placement:** raider camps (and a wolf den) live in or near the fogged land, placed from the seed like the ancient sites. Bands come from the nearest camp instead of a random edge.
   - **Growth:** a camp grows over time (more raiders, marauders sooner), so leaving it alone gets worse.
   - **Attacking it:** the player sends spearmen out, a new "march on the camp" order from the barracks. The camp has its own defenders and a palisade, and it's a fight on their ground.
   - **Effects:** destroying a camp stops raids from that direction for a long while, and maybe yields loot or a story beat. A den cleared in winter ends wolf attacks for that season.
   - **Peaceful mode** hides camps entirely.
   - **Fits existing code:** `systems/combat.js` already has units, A* paths (`engine/path.js`), the rally point and `entryPoint()`; replace `entryPoint()` with "nearest live camp".
   - **Needs:** new state (`s.combat.camps`), so it's a save bump with a migration that places camps for old saves.
   - **Open question for the user:** should camps outside the Age I land be attackable before Age II opens that land? I'd say yes: marching out is allowed, building isn't.
3. **Story phase 3: gear and secrets.** Gear slots and items with a look per path; about 12 treasure caches per valley with hints; relics, lore pages and the easter eggs listed in ASCEND-STORY.md.
4. **Story phase 4: the Atlas.** A cross-save record of discoveries, in the browser and in exports, merged on import; cosmetic only.
5. **Age II (Industrial)**: new land opens, Act II, Age II Callings (already glimpsed in the tree), power, machines, rail.
6. Smaller items:
   - tutorial polish and a statistics/history view;
   - phone tap targets on the map;
   - the bot can't win seed 4242 (its opening stalls on stone);
   - the "won" fixture sometimes has a raid card open (fine, just noted);
   - recorded music only if the user asks (it would mean downloading CC0 files, which needs their OK first).

## How to work on it
**Run it locally** (the dev server isn't in the repo; any static server works):
```
python -m http.server 8744 --bind 127.0.0.1 --directory site
```
Open `http://127.0.0.1:8744/ascend.html`. Pages need the `.html` suffix locally (Vercel has cleanUrls).

**Caching:** browsers cache ES modules hard. After editing, either `fetch(url, {cache: 'reload'})` each changed file and then reload, or use a port you haven't used before (a fresh origin).

**Handy in the console:**
- `window.ascend.state` is the live game, and `ascend.sim` is the engine.
- `(await import('/js/ascend/test/bot.js')).run(seed, days, plan, every, adapt, raids)` runs a scripted player. Use `REASONABLE` with adapt `true`; `NEGLECT` with adapt `false`. The result's `.text` is a log.
- Balance target: neglect always falls, a reasonable bot survives winters and usually completes Age I in 170–270 days, and peaceful plays the same economy.

**Tests:** open `/js/ascend/test/` (locally or live). The page runs everything in the browser.

**When you change the save format or the content:**
1. Bump `VERSION` and/or `CONTENT_VERSION` in `engine/sim.js`.
2. Add `migrations[old]` in `engine/save.js`. Never edit a shipped migration.
3. Extend `validateState` for new state.
4. If you add state worth checking, extend `summary()` in `test/make-fixtures.js` additively; older fixtures only compare the keys they recorded. Add new scenarios gated on `S.VERSION >= n`.
5. Record new fixtures:
   ```
   python tools/ascend-fixture-server.py site 8750
   ```
   Then on `http://127.0.0.1:8750/lab.html`, in the console:
   ```js
   const F = await import('/js/ascend/test/make-fixtures.js'); const out = await F.make('YYYY-MM-DD');
   for (const o of out) await fetch('/__fixture/' + o.file, { method: 'PUT', body: Uint8Array.from(atob(o.base64), (c) => c.charCodeAt(0)) });
   const m = await (await fetch('/js/ascend/test/fixtures/manifest.json', { cache: 'no-store' })).json();
   m.fixtures.push(...out.map((o) => o.entry));
   await fetch('/__fixture/manifest.json', { method: 'PUT', body: JSON.stringify(m, null, 1) });
   ```
6. Run the tests. The suite fails until fixtures exist for the new version. Fixtures not yet committed may be deleted and regenerated; committed ones never.

**Git and deploy** (the repo lives in WSL):
```
wsl.exe -d ubuntu-20.04 -- git -C /home/ewhatley/repos/ericwhatley.com add -A site docs tools
wsl.exe -d ubuntu-20.04 -- git -C /home/ewhatley/repos/ericwhatley.com commit -F <message file>
wsl.exe -d ubuntu-20.04 -- git -C /home/ewhatley/repos/ericwhatley.com push -q origin main   # only after the user says so
```
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Write them to a file without a BOM; PowerShell `Set-Content` adds one.
- Vercel deploys `site/` on push.
- After a push, poll a new JS file with a cache-buster until it serves, then run `/js/ascend/test/` live. If the first live load races the deploy, a module can come back 404 and stick in the browser cache; reload it with `cache: 'reload'` and re-run.

## Gotchas learned the hard way
- **Circular imports:** `engine/sim.js` imports systems that import `sim.js` back. Never use an imported binding at module top level in a cycle. It caused a TDZ error with `HOURS_PER_DAY`, which is why `systems/events.js` keeps its own constant. Register data-driven things where load order is safe: story chapters register inside `content/events.js`.
- **Name clashes in `main.js`:** it's big. Check before adding a top-level name; `openEditor` already exists for the rules editor.
- **Editing files:**
  - Big multi-line edits work best as small Python scripts written to a file and run with `python script.py <root>`, using `io.open(..., encoding='utf-8', newline='\n')`.
  - Inline bash heredocs with regexes sometimes trip a safety check.
  - Windows Python defaults to cp1252 and CRLF unless told otherwise.
- **Testing edge cases:** a fixture must only contain states the game can actually produce. The validator is strict on purpose; for example Founder names never contain `<` or `>`.
- **UI checks:** the browser pane screenshots at a reduced scale. Emulate a ~1000 × 640 viewport for near-1:1 detail, check phones at 375 wide, and reset the viewport afterwards.

## Code map (site/js/ascend/)
- `engine/`:
  - `sim.js`: state, commands and the tick loop;
  - `save.js`: storage, export/import, migrations and validation;
  - `world.js`: map generation and land per age;
  - `path.js`: A*;
  - `rules.js`: automation;
  - `rng.js`.
- `systems/`: `economy`, `people`, `hazards`, `research`, `events`, `combat`, `story` (perks, sites, chapter triggers), `insights`.
- `content/`: plain data plus small functions: `buildings`, `tech`, `resources`, `ages`, `events`, `units`, `founder`, `callings` (with faiths), `story` (chapters).
- `ui/`:
  - `map.js`: camera, terrain cache, buildings, units, sites, the Founder;
  - `life.js`: ambient effects and click stories;
  - `art.js`: building icons;
  - `portrait.js`: the Founder;
  - `panels.js`: tabs;
  - `rules-editor.js`, `settings.js`, `audio.js`, `founder-editor.js`, `tree.js`.
- `main.js`: title screen, game loop, input, saving, and the glue between all of these.
- `test/`: `saves.test.js` (the suite), `run-page.js` and `index.html` (the runner), `bot.js`, `make-fixtures.js`, `fixtures/`.
- Repo root: `tools/ascend-fixture-server.py` (dev only).
- Docs: `docs/ascend/ASCEND-PLAN.md`, `ASCEND-STORY.md`, this file.
