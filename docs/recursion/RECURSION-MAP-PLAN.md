# RECURSION: the map (plan)

Eric (2026-12-09): a map mode where you can see your current infrastructure, and you can always zoom
in. Outer levels open as you reach them (solar system, galaxy, then multiple universes). Seeded, so every
seed's planets and universes look different. Easter eggs found only by exploring. You can build from
the map, but it is never required. Headlines tied to places: clicking one takes you there. The ultimate
egg: a simulated universe whose Earth has a house with a computer running this game. *Plan in chunks:
this isn't a single implementation.*

## The rule: the map is never required (Eric)
You never have to open, interact with or build from the map. Concretely:
- Every action the map offers is also on the Build tab, with the same command and cost.
- Nothing the map shows is only on the map: every number it draws is also in the panels.
- Discoveries are for curiosity only: they give no compute, capital, research or other bonus, don't
  count toward the trophy shelf or the achievement bonus, and nothing (goal, breakthrough, event,
  age, ending) waits on them. They're listed in their own Discoveries row, apart from achievements.
- The ending egg (M6) is a picture and a line, not a reward.
- The bot never opens the map, so balance numbers don't depend on it. A test checks discoveries change no rate.

## Shape

One full-screen map (a `<dialog>` with a canvas, opened by a 🗺 Map button beside Expand). Zooming is
**semantic**: each level is its own drawing, and zooming past a threshold crossfades into the child you
are pointed at (wheel, pinch, double-click, `+`/`−`, or click a thing to fly to it). Zooming out past the
top of a level goes to its parent, if you've unlocked it. A breadcrumb shows where you are
(Galaxy › Sol › Earth › Home region › Data Center) and is clickable. A side panel describes what you
selected and, where it makes sense, offers the same actions as the Build tab.

| Level | What it shows | Open from |
|---|---|---|
| Multiverse | your universes, their laws, intelligence and output | Universal Recursion (not built yet) |
| Galaxy | systems held, probe routes, your black hole, hives | Age VII |
| Star system | the Sun, swarm and layers, planets, the ring, colonies | Age IV |
| Planet | Earth (or a settled world): regions lit as you build | start |
| Region | plots: Grandma's house, data centers, plants, labs, factories | start |
| Facility | inside a building: racks, hardware generation, efficiency, workloads | start |

Everything drawn comes from the save: counts of each building, worlds settled, swarm, layers, systems,
black hole, Simulated Civilizations. Layout and looks come from `s.seed` (a seeded RNG in `ui/`), so two
players' Earth coastlines, Mars, galaxy arms and region plots differ, but your own map is the same every
time you open it. The map only reads state and calls existing `sim.js` commands; **the map's own state
(where you are, zoom) is not saved**, and found discoveries are hidden achievements in `s.ach`, so no
chunk needs a save version bump unless noted.

Rules that carry over: plain ES modules, no build, strict CSP, canvas drawn crisp at devicePixelRatio,
reduced motion = no flying (cut between levels), keyboard reachable (Tab through things on a level,
Enter to zoom in, Esc/Backspace to zoom out), works on a phone (pinch, tap), paused when closed.

## Chunks (each one: its own commit, checked in the browser, tests pass, asked before push)

### M1: the map shell and Earth (Facility · Region · Planet) (done)
Built: `ui/map.js` and `ui/seed.js`; a 🗺 Map button beside Expand. Earth is drawn from the seed (land,
deserts, ice) with up to 24 regions lit by how much you've built, the Ring by segment and orbital
hardware circling from Age IV. Zooming in on home (wheel, pinch, double-click, `+`, or the list's
"Zoom in") crossfades into the region: Grandma's house in the middle and a plot per building kind,
nearest-first, with a count badge. Each plot zooms into its facility, colored by hardware generation.
Esc/Backspace back out a level, and the breadcrumb is clickable. The seed shows in Records with Copy, and
*Start over* takes an optional seed (a `7F3A-91C2` code, or any text hashed to one).
- `ui/map.js`: the dialog, camera, semantic zoom with crossfade, breadcrumb, hit-testing, the side
  panel (read-only for now), keyboard and touch, reduced motion.
- `ui/seed.js`: a small seeded RNG and noise for coastlines, terrain and plot layout.
- Region: your buildings as plots (one per kind, sized by count, with a count badge), Grandma's house
  always at the middle. Planet: a seeded Earth with your home region marked, more regions lit as
  totals grow, the Orbital Ring and orbital data centers around it from Age IV. Facility: racks for
  the building you zoomed into, generations by tier, power draw, output share.
- Test: the seeded layout is stable for a seed and differs between seeds; opening/closing the map
  changes nothing in the state.
- **Seeds (Eric: every player gets a generated seed unless they choose one).** New games already draw a
  random 32-bit seed (`crypto.getRandomValues`), so two players share one only by chance. Add: your seed
  shown in Records (copyable, short form like `7F3A-91C2`), and *Start over* offers an optional "use this
  seed" box, so a player can replay or share a universe. A typed seed is hashed to the same 32 bits. The
  seed stays the same through distillations, Singularities and Migrations.

### M2: the Solar System and the Galaxy (done)
Built: Sol (the Sun with its Matrioshka shells and swarm, the planets on seeded orbits, Europa by
Jupiter and Titan by Saturn, dashed light-lag lines with packets heading to Earth); each settled world
as its own planet, then its colony region (a landing dome and a plot per colony kind), then the
facility. The Galaxy: a seeded spiral of 1,400 stars with your share lit on a log scale (the exact share
is in the panels), probe routes from Sol, the black hole's disk, the Stellar Hives. Zooming out past
what's open says what opens it.
- Star system: the Sun with the swarm and Matrioshka layers, the planets on seeded orbits (Mercury,
  Earth, Mars, Europa at Jupiter, Titan at Saturn), settled worlds with their colonies, light-lag shown.
  Zoom into a settled world: its own planet and region levels (Mars Foundries, Mercury Sun-forges…).
- Galaxy: seeded spiral, the share of systems you hold lit (same numbers as the scene), probe routes
  spreading outward, the black hole and its disk, Stellar Hives as clusters.
- The 🗺 button and the outer levels stay locked with a line ("Reach the Orbital Age to see the Solar
  System") until reached.

### M3: build from the map (optional, never required) (done)
Built: `mapActions()` in ui/render.js gives the side panel the Build and Power tabs' own buttons (same
`data-*` commands, so main.js runs them through the same handler with the same costs, checks, sounds and
toasts; buy-N honored). Plots and facilities buy more of their building; Orbit builds the next Ring
segment; unsettled worlds settle; the Sun launches collectors and builds layers; Sol launches probes;
the core or the black hole makes or feeds it. A test checks every map button is on the Build or Power tab
with the same command and price.
- The side panel gets the Build tab's actions for what you've selected: buy N of a building on its
  region plot, settle a world, launch a collector at the Sun, build the next layer, launch a probe, make
  or feed the black hole. Same costs and checks, same `sim.js` commands, buy-N honored.
- Nothing is map-only: every action stays on the Build tab. A test checks each map action is the
  same command as its Build-tab button.

### M4: discoveries (map-only eggs) (done)
Built: eleven discoveries (all but The Original Universe, which waits for M7), each placed by the seed and
most visible only zoomed in (Hello, World in a corner plot; The Developer behind the last machine of one
facility; The Teapot between Earth and Mars; The Last Human at the system's edge; five in the Galaxy);
The Fermi Signal shows only zoomed all the way out of the Galaxy, and The Observer only after the page
was closed for 10+ minutes. Picking one finds it. They're `map: true` eggs in `s.ach`, but `ACH_IDS`
leaves them out and `achCount()` (the bonus, the trophy shelf, "Trophy cabinet", totals, the report)
skips them. Records lists them as Discoveries; they appear in the map's list only once found. A test
finds every one and checks no rate moved.
Hidden achievements that are in no research tree and found only by looking. Placed by seed, so their
spot differs per player. Ids are new (`m_…`), since `paperclip` and `hello` are already typed eggs.

| Discovery | Where | Shown when |
|---|---|---|
| The Answer | a signal from system 42 (galaxy, its label reads 42) | Age VII |
| The Paperclip Planet | a planet in some system, covered in paperclip factories | Age VII |
| Hello, World | an abandoned computer in a corner plot of your region | always |
| The Great Filter | ruins of a civilization that reached superintelligence | Age VII |
| The Last Human | a remote colony that refuses all automation (outer system or a far star) | Age V+ |
| The Library of Babel | a structure holding every text of a given length; it shows one seeded page | Age VII |
| The Fermi Signal | a transmission from past the galaxy's edge (zoom out at the galaxy rim) | Age VII |
| The Teapot | a tiny object between Earth and Mars, only visible zoomed far in | Age IV+ |
| The Developer | a hidden server in a facility with the game's "source" (fictional) | always |
| Cookie Protocol | an ancient intelligence that only makes cookies (Grandma has opinions) | Age VII |
| The Observer | appears after you come back from being away: it knows how long you were gone | after an away |
| The Original Universe | evidence your first universe was a simulation | Multiverse (with M7) |

They pay nothing (see the rule above): they're kept in `s.ach` with a `map: true` flag that the achievement
bonus, trophy counts and the "x of y" achievement total skip. A "Discoveries" row in Records shows found / ???
without saying where.

### M5: headlines tied to places (done)
Built: `WHERE` in content/news.js tags 28 headlines with a place (`level:key`); clicking the ticker while
one shows opens the map there (`openAt`: the level if it's open, centered and zoomed in on the thing,
picked), and a 📍 says so. The ☰ button at the ticker's right end opens the archive, where placed
headlines get "Show on map". Three new headlines lead to discoveries: the teapot, the knitting colony
(The Last Human) and the lost probe (The Great Filter). A test opens every placed headline and checks
it lands on a real place and changes nothing.
- Headlines get an optional `where` (a map path). Clicking the ticker while it shows one opens the map
  there; a small button beside the ticker opens the archive, and each placed headline in it gets "Show on map".
- Existing headlines tagged (Europa, Mercury, Mars, the Sun, the galaxy, Grandma's house), plus new
  ones written to have places. "A probe stopped responding in an uncharted system" marks a seeded
  system; going there finds The Great Filter (or another unfound discovery).
- Cosmetic only (Eric): headlines link to places but change nothing. No damage or repair mechanic.

### M6: It Was Always You (done)
Built: your Simulated Civilizations glow as boxes by the Galaxy's core. With The Galactic Mind and 10 of
them, one opens: a galaxy, their Sun, their Earth at night, a city, a kitchen, and a laptop on the table
running RECURSION, with a map in its corner. Picking the screen finds *It Was Always You* (a discovery,
`m_always`); zooming into it lands on your own Galaxy, so the zoom loops. Drawn from the simulation's
own seed (`hash(seed, 'nest')`).
At the very end (Age VII, The Galactic Mind, 10+ Simulated Civilizations), one of your simulations'
boxes in the galaxy can be zoomed into: its galaxy, its star, its Earth, a city, a house, and on the
desk a computer running RECURSION. Clicking it awards *It Was Always You* and the screen's map is the
top of your own: the zoom loops, so you can always zoom in. Drawn with the nested universe's own seed.

### M7: the Multiverse (with Universal Recursion)
Teaser built: zooming out past the Galaxy says the Multiverse opens with Universal Recursion.
Needs prestige layer 4 (Universal Recursion), which isn't built. Until then the level above the galaxy
is a locked teaser. When it exists: your universes side by side, each with its laws (the seed and the
choices that made it), intelligence level and output; *The Original Universe* lives here.

## Decided (Eric, 2026-12-09)
1. The Solar System opens in the Orbital Age (IV).
2. Clicking the ticker goes to the headline's place when it has one; a small button beside the ticker
   opens the archive, and headlines without a place still open it.
3. Place-linked news stays cosmetic: no damage/repair mechanic, no save version bump for it.

## Order
M1 → M2 → M3 → M4 → M5 → M6, each shippable alone. M7 waits for Universal Recursion.
