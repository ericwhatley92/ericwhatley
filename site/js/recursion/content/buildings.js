// buildings.js: infrastructure (bought with compute) and power (bought with capital). Plain data.
// out: FLOP/s each. draw: MW each. cap: MW of capacity each. research / robots: per second each.
// req: a breakthrough that must be researched first. age: the age it appears in.
export const GROWTH = 1.15;       // each purchase costs 15% more than the last
export const BASE_CAPACITY = 1;   // MW: the office breaker panel you start with
export const TIERS = [10, 25, 50, 100, 150, 200, 300, 400];   // owning this many doubles that building's output

export const BUILDINGS = {
  // ── Age I: compute
  laptop: { kind: 'compute', age: 1, name: 'Laptop GPU', cost: 15, out: 0.1, draw: 0, icon: 'laptop',
    desc: 'A gaming laptop running inference at 3 a.m. It sounds like a jet.' },
  workstation: { kind: 'compute', age: 1, name: 'GPU Workstation', cost: 100, out: 1, draw: 0, icon: 'chip',
    desc: 'Four GPUs, one power strip, and a fan curve set to “yes”.' },
  rack: { kind: 'compute', age: 1, name: 'Server Rack', cost: 1100, out: 8, draw: 0.4, icon: 'rack',
    desc: 'Forty-two units of blinking lights. Needs real power.' },
  datacenter: { kind: 'compute', age: 1, name: 'Data Center', cost: 12000, out: 47, draw: 2.5, icon: 'dc',
    desc: 'A windowless building with excellent air conditioning and a nervous utility company.' },
  campus: { kind: 'compute', age: 1, name: 'Hyperscale Campus', cost: 130000, out: 260, draw: 10, icon: 'campus',
    desc: 'Several data centers, a substation, and a water permit someone fought hard for.' },
  agents: { kind: 'compute', age: 1, name: 'Agent Cluster', cost: 1.4e6, out: 1400, draw: 30, icon: 'agents', req: 'agents',
    desc: 'Models that write the code that schedules the models. Self-tuning, mostly.' },
  // ── Age II: compute, research and robots
  lab: { kind: 'compute', age: 2, name: 'Autonomous Lab', cost: 2e7, out: 0, research: 60, draw: 80, icon: 'lab',
    desc: 'AI researchers that run their own experiments around the clock. They do not attend meetings.' },
  factory: { kind: 'compute', age: 2, name: 'Robotic Factory', cost: 2e8, out: 20000, robots: 0.4, draw: 200, icon: 'factory', req: 'robotics',
    desc: 'Builds robots, which build things cheaper, which builds more robots.' },
  agicloud: { kind: 'compute', age: 2, name: 'AGI Cloud', cost: 2e9, out: 120000, draw: 500, icon: 'cloud',
    desc: 'General intelligence, metered by the second. The terms of service are 900 pages.' },
  fab: { kind: 'compute', age: 2, name: 'AI-designed Fab', cost: 3e10, out: 900000, draw: 1200, icon: 'fab', req: 'fab',
    desc: 'A chip fab running a chip the AI designed for itself. Nobody fully understands the layout.' },
  // ── power (bought with capital)
  grid: { kind: 'power', age: 1, name: 'Grid contract', cost: 150, cap: 2, icon: 'plug',
    desc: 'A bigger feed from the local utility. They ask what you need it for.' },
  gas: { kind: 'power', age: 1, name: 'Gas turbines', cost: 2500, cap: 15, trust: -0.6, icon: 'flame',
    desc: 'Fast to build, cheap to run. The neighbors notice. (−0.6 trust each, up to −15.)' },
  solar: { kind: 'power', age: 1, name: 'Solar farm', cost: 22000, cap: 60, icon: 'sun',
    desc: 'Clean, quiet, and very large. Batteries smooth out the night.' },
  nuclear: { kind: 'power', age: 1, name: 'Nuclear PPA', cost: 300000, cap: 400, req: 'smr', icon: 'atom',
    desc: 'A twenty-year contract with a small modular reactor. Steady as a heartbeat.' },
  robosolar: { kind: 'power', age: 2, name: 'Robot-built solar', cost: 8e6, cap: 3000, req: 'robotics', icon: 'sun',
    desc: 'Robots install panels across a desert in a week. The desert has opinions.' },
};
export const BUILDING_IDS = Object.keys(BUILDINGS);
export const COMPUTE_IDS = BUILDING_IDS.filter((id) => BUILDINGS[id].kind === 'compute');
export const POWER_IDS = BUILDING_IDS.filter((id) => BUILDINGS[id].kind === 'power');
