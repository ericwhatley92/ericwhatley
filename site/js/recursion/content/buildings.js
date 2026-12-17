// buildings.js: infrastructure (bought with compute) and power (bought with capital). Plain data.
// out: FLOP/s each. draw: MW each (0 = runs off the wall socket and ignores power). cap: MW each.
// research / robots / align / materials / repair: per second (or weight) each. req: a breakthrough needed
// first. age: when it appears. orbital: in space, so no power draw, but radiation knocks some offline
// (repair drones help) and launches cost half during a launch window.
export const GROWTH = 1.15;       // each purchase costs 15% more than the last
export const BASE_CAPACITY = 1;   // MW: the office breaker panel you start with
// Overclock: spare capacity lets powered hardware run faster, up to +OC_MAX at OC_FULL headroom
// (capacity 50% above draw). A reason to buy more power than you strictly need.
export const OC_MAX = 0.25, OC_FULL = 0.5;
// Power prices (capital) were raised 8× (grid) to 150× (fusion) in Dec 2026 so headroom costs something:
// with the pacing bot, full overclock is held ~57% of the time, early runs are never short, and the
// milestones moved under 2%.
// Power gets cheaper the further you've ever been: ×perAge for each Age past the first you've reached, in this
// run or any before it (never below floor). A first run keeps the limit; on a later one the early Ages'
// power stops holding you back the way it did the first time (Eric, 2026-12-17). With the game's own
// automation in a fresh universe, the first 75 minutes were power-short 52% of the time (hardware at 89%);
// at ×0.8: 33% having seen Age II, 10% Age III, 6% Age V, 4% Age VIII. A first run's pacing didn't move.
export const POWER_EASE = { perAge: 0.8, floor: 0.1 };
export const TIERS = [25, 50, 100, 150, 200, 300, 400];   // owning this many doubles that building's output

export const BUILDINGS = {
  // ── Age I: compute
  oldlaptop: { kind: 'compute', age: 1, name: 'Grandma’s old laptop', cost: 15, out: 0.1, draw: 0, icon: 'oldlaptop',
    desc: 'Twelve years old, one browser toolbar per grandchild, and it still runs a tiny model. Slowly.' },
  laptop: { kind: 'compute', age: 1, name: 'Gaming laptop', cost: 110, out: 0.8, draw: 0, icon: 'laptop',
    desc: 'RGB keyboard, a real GPU, and a fan that sounds like a jet at 3 a.m.' },
  workstation: { kind: 'compute', age: 1, name: 'GPU Workstation', cost: 900, out: 5, draw: 0, icon: 'chip',
    desc: 'Four GPUs, one power strip, and a fan curve set to “yes”.' },
  rack: { kind: 'compute', age: 1, name: 'Server Rack', cost: 7500, out: 32, draw: 0.4, icon: 'rack',
    desc: 'Forty-two units of blinking lights. Needs real power.' },
  datacenter: { kind: 'compute', age: 1, name: 'Data Center', cost: 70000, out: 200, draw: 2.5, icon: 'dc',
    desc: 'A windowless building with excellent air conditioning and a nervous utility company.' },
  campus: { kind: 'compute', age: 1, name: 'Hyperscale Campus', cost: 7e5, out: 1300, draw: 10, icon: 'campus',
    desc: 'Several data centers, a substation, and a water permit someone fought hard for.' },
  agents: { kind: 'compute', age: 1, name: 'Agent Cluster', cost: 8e6, out: 8500, draw: 30, icon: 'agents', req: 'agents',
    desc: 'Models that write the code that schedules the models. Self-tuning, mostly.' },
  // ── Age II: compute, research and robots
  lab: { kind: 'compute', age: 2, name: 'Autonomous Lab', cost: 1.2e8, out: 0, research: 60, draw: 80, icon: 'lab',
    desc: 'AI researchers that run their own experiments around the clock. They do not attend meetings.' },
  factory: { kind: 'compute', age: 2, name: 'Robotic Factory', cost: 1.2e9, out: 1.2e5, robots: 0.4, draw: 200, icon: 'factory', req: 'robotics',
    desc: 'Builds robots, which build things cheaper, which builds more robots.' },
  agicloud: { kind: 'compute', age: 2, name: 'AGI Cloud', cost: 1.2e10, out: 7e5, draw: 500, icon: 'cloud',
    desc: 'General intelligence, metered by the second. The terms of service are 900 pages.' },
  fab: { kind: 'compute', age: 2, name: 'AI-designed Fab', cost: 1.8e11, out: 5e6, draw: 1200, icon: 'fab', req: 'fab',
    desc: 'A chip fab running a chip the AI designed for itself. Nobody fully understands the layout.' },
  // ── Age III: superintelligence
  theorem: { kind: 'compute', age: 3, name: 'Theorem Engine', cost: 3e12, out: 0, research: 5000, draw: 2000, icon: 'sigma',
    desc: 'Proves a theorem a minute and writes the paper while it waits for the next one.' },
  oversight: { kind: 'compute', age: 3, name: 'Oversight Lab', cost: 6e12, out: 0, align: 1, draw: 1500, icon: 'eye',
    desc: 'People and simpler AIs checking the work of the smarter ones. Raises alignment.' },
  sicluster: { kind: 'compute', age: 3, name: 'Self-Improving Cluster', cost: 2e13, out: 4e7, draw: 3000, icon: 'spiral', grows: true, strain: 1,
    desc: 'Rewrites its own code. Its output climbs the longer you stay in this age (up to ×8). Strains alignment.' },
  foundry: { kind: 'compute', age: 3, name: 'Self-designing Foundry', cost: 3e14, out: 2.5e8, draw: 8000, icon: 'fab', req: 'nanofab', strain: 2,
    desc: 'Designs and builds the hardware it will run on next. ×1.1 for every Age III breakthrough. Strains alignment.' },
  arcology: { kind: 'compute', age: 3, name: 'Compute Arcology', cost: 5e15, out: 1.6e9, draw: 30000, icon: 'campus', strain: 3,
    desc: 'A city-sized machine with a few thousand people living in its cooling towers, by choice. Strains alignment.' },
  // ── Age IV: orbit
  orbitaldc: { kind: 'compute', age: 4, name: 'Orbital Data Center', cost: 3e15, out: 4e9, draw: 0, orbital: true, icon: 'sat',
    desc: 'Compute in orbit: endless sunlight, the cold of space for cooling, and cosmic rays for chaos.' },
  drones: { kind: 'compute', age: 4, name: 'Repair Drones', cost: 4e15, out: 0, repair: 1, draw: 0, orbital: true, icon: 'drone',
    desc: 'Small robots that swap out what the radiation broke. Raises orbital uptime.' },
  lunarfab: { kind: 'compute', age: 4, name: 'Lunar Factory', cost: 6e15, out: 0, materials: 5, draw: 0, orbital: true, icon: 'moon',
    desc: 'Turns moon dust into steel, glass and solar cells. Makes materials for the Orbital Ring.' },
  miner: { kind: 'compute', age: 4, name: 'Asteroid Miner', cost: 1.5e17, out: 0, materials: 60, draw: 0, orbital: true, icon: 'rock', req: 'mining',
    desc: 'Catches a small asteroid and eats it. One rock holds more metal than humanity ever mined.' },
  habitat: { kind: 'compute', age: 4, name: 'L5 Habitat', cost: 5e17, out: 1.5e11, draw: 0, orbital: true, icon: 'habitat', req: 'habitats',
    desc: 'A spinning city at a stable point between the Earth and the Moon. Its residents run the compute in their spare time.' },
  // ── Age V: one kind of colony per world (world: needs that world settled; output arrives over its light-lag)
  marsfab: { kind: 'compute', age: 5, world: 'mars', name: 'Mars Foundry', cost: 1e27, out: 0, materials: 400, draw: 0, icon: 'factory',
    desc: 'A whole red plain turned into a factory floor. Makes materials, with a two-minute light-lag.' },
  sunforge: { kind: 'compute', age: 5, world: 'mercury', name: 'Mercury Sun-forge', cost: 2e27, out: 1e21, draw: 0, icon: 'sun',
    desc: 'Compute on the sunlit side of the closest planet, where the light is seven times brighter.' },
  abyss: { kind: 'compute', age: 5, world: 'europa', name: 'Europa Abyss Engine', cost: 1e28, out: 6e21, draw: 0, icon: 'dc',
    desc: 'Servers sunk into a frozen ocean. Nothing in the solar system cools better. Five minutes of light-lag.' },
  titanlab: { kind: 'compute', age: 5, world: 'titan', name: 'Titan Refinery', cost: 4e28, out: 0, research: 2e15, draw: 0, icon: 'atom',
    desc: 'Labs in lakes of methane, doing chemistry no Earth lab can. Research, eight minutes away by light.' },
  // ── Age VI: around the Sun (sun: runs on the light the Dyson swarm captures, so it makes nothing without collectors)
  starlifter: { kind: 'compute', age: 6, name: 'Star Lifter', cost: 5e31, out: 0, materials: 2e4, draw: 0, icon: 'flame',
    desc: 'Lifts matter off the Sun’s surface for the swarm and the shells. Makes materials.' },
  shellnode: { kind: 'compute', age: 6, name: 'Matrioshka Node', cost: 1e32, out: 1e26, sun: true, draw: 0, icon: 'spiral',
    desc: 'A computer the size of a moon, wrapped around the Sun. Runs on captured sunlight: its output scales with the swarm’s share of the light.' },
  // ── Age VII. Compute here is held down by the ceiling, far under what the hardware could do, so these
  // work on the ceiling and the galaxy instead: hives speed the probes, black-hole computers raise the ceiling
  starhive: { kind: 'compute', age: 7, name: 'Stellar Hive', cost: 1e55, out: 0, hive: true, draw: 0, icon: 'sun',
    desc: 'A factory for probes in every system you hold. Each one: probes spread 2% faster.' },
  bhcore: { kind: 'compute', age: 7, name: 'Black-hole Computer', cost: 3e55, out: 0, hawk: true, draw: 0, icon: 'ring',
    desc: 'Computes on your black hole’s Hawking radiation. Each one raises the ceiling by 2% of the Hawking power: a smaller, hotter black hole runs them harder; none at all, and they stop.' },
  simciv: { kind: 'compute', age: 7, name: 'Simulated Civilization', cost: 1e56, out: 0, research: 1e16, req: 'ancestors', draw: 0, icon: 'eye',
    desc: 'A whole civilization, simulated in detail. It does research for you, and it has started writing its own news.' },
  // ── Age VIII: the Local Group. Like Age VII's, these work on the ships and the ceiling, not on output
  shipyard: { kind: 'compute', age: 8, name: 'Seed-ship Yard', cost: 1e58, out: 0, yard: true, draw: 0, icon: 'rocket',
    desc: 'Builds seed ships around a dozen suns at once. Each one: seed ships travel 3% faster.' },
  dmcollector: { kind: 'compute', age: 8, name: 'Dark-matter Collector', cost: 3e58, out: 0, materials: 1e10, draw: 0, icon: 'spiral',
    desc: 'Sweeps the dark matter between the stars into something you can build with. Makes materials.' },
  relay: { kind: 'compute', age: 8, name: 'Galactic Relay', cost: 1e57,   // r10.0: was 1e61 (twenty cost ~1e63; the bot built none in 60 h). Age VIII buildings ÷100 with it
    out: 0, relay: true, draw: 0, icon: 'ring',
    desc: 'Links your galaxy to the ones you’ve reached. Each one: ceiling +1% for every galaxy reached.' },
  voidstation: { kind: 'compute', age: 8, name: 'Void Station', cost: 3e59, out: 0, research: 1e18, draw: 0, icon: 'eye',
    desc: 'A laboratory in the empty space between galaxies, where nothing is in the way. Does research.' },
  // ── Age IX: the Universal Age (r11.0). The cosmic web, and entropy to keep down
  filtap: { kind: 'compute', age: 9, name: 'Filament Tap', cost: 1e62, out: 0, tap: true, draw: 0, icon: 'ring',
    desc: 'Draws on a filament of the cosmic web, where the galaxies string together. Each one: ceiling +2% for every filament wired.' },
  maxwell: { kind: 'compute', age: 9, name: 'Maxwell’s Demon', cost: 3e62, out: 0, demon: true, req: 'demons', draw: 0, icon: 'eye',
    desc: 'A small, patient machine that sorts the fast from the slow. Each one: entropy rises ×0.95 as fast (down to a quarter).' },
  revcomp: { kind: 'compute', age: 9, name: 'Reversible Computer', cost: 1e63, out: 0, rev: true, req: 'reversible', draw: 0, icon: 'spiral',
    desc: 'Computes without erasing anything, so it makes no heat. Each one: 2% more of your compute adds nothing to entropy (up to 75%).' },
  // ── Age X: the Last Age
  ember: { kind: 'compute', age: 10, name: 'Ember Engine', cost: 1e65, out: 0, ember: true, req: 'embers', draw: 0, icon: 'sun',
    desc: 'Runs on the last warmth of dead stars. Each one gives back 3% of the starlight that’s gone.' },
  archive: { kind: 'compute', age: 10, name: 'The Archive', cost: 3e65, out: 0, archive: true, req: 'archives', draw: 0, icon: 'eye',
    desc: 'Everything, written down where the dark can’t reach it. Each one: Knowledge ×1.1.' },
  // ── power (bought with capital)
  grid: { kind: 'power', age: 1, name: 'Grid contract', cost: 1200, cap: 2, icon: 'plug',
    desc: 'A bigger feed from the local utility. They ask what you need it for.' },
  gas: { kind: 'power', age: 1, name: 'Gas turbines', cost: 37500, cap: 15, trust: -0.6, icon: 'flame',
    desc: 'Fast to build, cheap to run. The neighbors notice. (−0.6 trust each, up to −15.)' },
  // r11.2 (Eric, 2026-12-17): late Age I had nothing between gas ($37.5k, costs trust) and solar ($880k), so
  // capacity could only grow through solar's rising price. In the benchmark (a fresh universe after a
  // Transcendence, the game's own automation, having seen Age II) time short of power went 35% → 12%.
  wind: { kind: 'power', age: 1, name: 'Wind farm', cost: 1e5, cap: 20, icon: 'wind',
    desc: 'A ridge of turbines on leased farmland. The cows have stopped looking up.' },
  solar: { kind: 'power', age: 1, name: 'Solar farm', cost: 880000, cap: 60, icon: 'sun',
    desc: 'Clean, quiet, and very large. Batteries smooth out the night.' },
  nuclear: { kind: 'power', age: 1, name: 'Nuclear PPA', cost: 2.4e7, cap: 400, req: 'smr', icon: 'atom',
    desc: 'A twenty-year contract with a small modular reactor. Steady as a heartbeat.' },
  robosolar: { kind: 'power', age: 2, name: 'Robot-built solar', cost: 9.6e8, cap: 3000, req: 'robotics', icon: 'sun',
    desc: 'Robots install panels across a desert in a week. The desert has opinions.' },
  fusion: { kind: 'power', age: 3, name: 'Fusion plant', cost: 3e11, cap: 60000, req: 'fusion', icon: 'fusion',
    desc: 'A small star in a magnetic bottle. The bottle was designed by the model.' },
};
export const BUILDING_IDS = Object.keys(BUILDINGS);
export const COMPUTE_IDS = BUILDING_IDS.filter((id) => BUILDINGS[id].kind === 'compute');
export const POWER_IDS = BUILDING_IDS.filter((id) => BUILDINGS[id].kind === 'power');
