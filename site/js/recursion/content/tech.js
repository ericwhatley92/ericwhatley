// tech.js: breakthroughs, bought with research (some also with capital). One-time.
// fx.mul multiplies a named quantity; fx.add adds to one. Keys are listed in engine/sim.js (M and A).
// need(s) returns why it can't be researched yet, or null.
const has = (s, id) => s.tech.includes(id);

export const TECH = {
  // ── Age I
  optim: { age: 1, name: 'Better optimizers', cost: 8, fx: { mul: { click: 2, 'b:oldlaptop': 2, 'b:laptop': 2 } },
    desc: 'Adam, then something better than Adam. Clicks and both kinds of laptop ×2.' },
  transformers: { age: 1, name: 'Attention, everywhere', cost: 30, fx: { mul: { train: 0.75 } },
    desc: 'Training runs cost 25% less.' },
  kernels: { age: 1, name: 'Kernel fusion', cost: 90, fx: { mul: { 'b:laptop': 2, 'b:workstation': 2 } },
    desc: 'Hand-tuned GPU kernels. Laptops and workstations ×2.' },
  quant: { age: 1, name: 'Quantization', cost: 250, fx: { mul: { draw: 0.75, 'b:rack': 1.5 } },
    desc: 'Eight bits are plenty. Everything draws 25% less power; racks ×1.5.' },
  prompting: { age: 1, name: 'Prompt engineering', cost: 600, fx: { add: { clickShare: 0.02 } },
    desc: 'Each click also yields 2% of your compute per second.' },
  rlhf: { age: 1, name: 'RLHF', cost: 1500, fx: { add: { trust: 8 }, mul: { capital: 1.25 } },
    desc: 'Models people actually like talking to. +8 trust, capital ×1.25.' },
  liquid: { age: 1, name: 'Liquid cooling', cost: 4000, fx: { mul: { 'b:datacenter': 2, 'b:campus': 2, draw: 0.9 } },
    desc: 'Water to the chip. Data centers and campuses ×2; power draw −10%.' },
  scaling: { age: 1, name: 'Scaling laws', cost: 9000, fx: { mul: { capital: 1.5, research: 1.25, wall: 1.25 } },
    desc: 'You can predict the next model before you train it. Capital ×1.5, research ×1.25, data wall ×1.25.' },
  agents: { age: 1, name: 'Tool use', cost: 20000, fx: {},
    desc: 'Models that call tools, then other models. Unlocks the Agent Cluster.' },
  smr: { age: 1, name: 'Small modular reactors', cost: 45000, capital: 200000, fx: {},
    desc: 'You fund the paperwork. Unlocks Nuclear PPAs.' },
  moe: { age: 1, name: 'Mixture of experts', cost: 90000, fx: { mul: { compute: 1.5 } },
    desc: 'Only the parts of the model that matter wake up. All compute ×1.5.' },
  general: { age: 1, name: 'Generalization', cost: 200000, fx: {},
    need: (s) => (s.gen < 8 ? `Needs model generation 8 (you have ${s.gen}).` : null),
    desc: 'A model that learns anything you can describe. Opens the AGI Age.' },
  // ── Age II
  selfplay: { age: 2, name: 'Self-play research', cost: 1e6, fx: { mul: { research: 2, wall: 2 } },
    desc: 'The AI argues with itself and both sides learn, making its own data. Research ×2; data wall ×2.' },
  robotics: { age: 2, name: 'Embodied AI', cost: 2e6, fx: {},
    desc: 'Models that can fold laundry and weld steel. Unlocks Robotic Factories and robot-built solar.' },
  interp: { age: 2, name: 'Interpretability', cost: 5e6, fx: { add: { trust: 12 } },
    desc: 'You can show regulators what the model is thinking. +12 trust.' },
  fab: { age: 2, name: 'AI-designed chips', cost: 1e7, fx: { mul: { 'b:agicloud': 1.5 } },
    desc: 'The model designs its own hardware. Unlocks the AI-designed Fab; AGI Cloud ×1.5.' },
  augment: { age: 2, name: 'Neural interfaces', cost: 1.5e7, fx: { mul: { research: 1.5, disp: 0.8 } },
    need: (s) => (s.policies.includes('augment') ? null : 'Comes from choosing human augmentation in a crisis.'),
    desc: 'People keep up with the machines. Research ×1.5, displacement −20%.' },
  advmfg: { age: 2, name: 'Advanced manufacturing', cost: 3e7, fx: { mul: { build: 0.8 } },
    need: (s) => (s.res.robots < 100 ? `Needs 100 robots (you have ${Math.floor(s.res.robots)}).` : null),
    desc: 'Robots building robot factories. Infrastructure 20% cheaper; makes a post-scarcity economy possible.' },
  rsi: { age: 2, name: 'Recursive self-improvement', cost: 1e9, fx: { mul: { research: 2, compute: 2 } },
    need: (s) => ((s.b.lab ?? 0) < 20 ? `Needs 20 Autonomous Labs (you have ${s.b.lab ?? 0}).`
      : !s.policies.some((p) => ['ubi', 'accelerate', 'augment', 'postscarcity'].includes(p)) ? 'Needs an answer to the Automation Crisis first.' : null),
    desc: 'The model improves the model that improves the model. Opens the Superintelligence Age.' },
  // ── Age III
  debate: { age: 3, name: 'AI debate', cost: 3e9, fx: { add: { align: 10 } },
    desc: 'Two copies argue; a person judges. Lies are harder to win with. +10 alignment.' },
  nanofab: { age: 3, name: 'Nanofabrication', cost: 6e9, fx: {},
    desc: 'Building things one atom at a time, at scale. Unlocks the Self-designing Foundry.' },
  fusion: { age: 3, name: 'Fusion ignition', cost: 1e10, capital: 1e9, fx: {},
    desc: 'The model solves plasma stability on a Tuesday. Unlocks Fusion plants.' },
  proof: { age: 3, name: 'Formal reasoning', cost: 3e10, fx: { mul: { research: 2, wall: 2 } },
    desc: 'Every claim comes with a machine-checked proof. Research ×2; data wall ×2.' },
  worldsim: { age: 3, name: 'World simulators', cost: 8e10, fx: { mul: { wall: 3 } },
    desc: 'Fresh data from simulated worlds, as much as you like. Data wall ×3.' },
  mechinterp: { age: 3, name: 'Mechanistic interpretability', cost: 2e11, fx: { mul: { 'b:oversight': 2 }, add: { align: 5, trust: 5 } },
    desc: 'You can read the model’s thoughts, neuron by neuron. Oversight Labs ×2, +5 alignment, +5 trust.' },
  matter: { age: 3, name: 'Programmable matter', cost: 5e11, fx: { mul: { build: 0.6 } },
    desc: 'Materials that rearrange themselves on request. Infrastructure 40% cheaper.' },
  nanomed: { age: 3, name: 'Nanomedicine', cost: 1e12, fx: { add: { trust: 15 }, mul: { disp: 0.8 } },
    desc: 'Most diseases become a prescription. +15 trust; displacement ×0.8.' },
  asi: { age: 3, name: 'Superintelligence', cost: 4e12, fx: { mul: { compute: 2, research: 2 } },
    need: (s) => ((s.b.oversight ?? 0) < 10 ? `Needs 10 Oversight Labs (you have ${s.b.oversight ?? 0}).`
      : s.align < 60 ? `Needs alignment 60 or more (now ${Math.floor(s.align)}).` : null),
    desc: 'A mind beyond every human mind put together, and on your side. Opens The Singularity.' },
  launch: { age: 3, name: 'Fully reusable rockets', cost: 6e12, capital: 5e12, fx: {},
    need: (s) => (has(s, 'asi') ? null : 'Needs Superintelligence first.'),
    desc: 'Rockets that land, refuel and fly again the same afternoon. Opens the Orbital Age.' },
  // ── Age IV
  radhard: { age: 4, name: 'Radiation-hardened chips', cost: 8e12, fx: { mul: { fail: 0.5 } },
    desc: 'Chips that shrug off cosmic rays. Orbital failures halved.' },
  vacuum: { age: 4, name: 'Vacuum cooling', cost: 1.5e13, fx: { mul: { 'b:orbitaldc': 2 } },
    desc: 'Radiators the size of football fields, glowing faintly in the dark. Orbital Data Centers ×2.' },
  mining: { age: 4, name: 'Asteroid prospecting', cost: 2.5e13, fx: {},
    desc: 'A map of every rock worth catching. Unlocks Asteroid Miners.' },
  regolith: { age: 4, name: 'Regolith refining', cost: 4e13, fx: { mul: { materials: 2 } },
    desc: 'Moon dust turns out to be 40% oxygen and mostly useful. Materials ×2.' },
  assembly: { age: 4, name: 'Self-assembling satellites', cost: 6e13, fx: { mul: { orbcost: 0.6 } },
    desc: 'Launch the parts; they build themselves on the way up. Orbital buildings 40% cheaper.' },
  habitats: { age: 4, name: 'Rotating habitats', cost: 1e14, fx: {},
    desc: 'Spin for gravity, rock for shielding. Unlocks L5 Habitats.' },
  beaming: { age: 4, name: 'Power beaming', cost: 1.5e14, fx: { mul: { capital: 2 }, add: { trust: 5 } },
    desc: 'Orbital solar, beamed down to cities as microwaves. Capital ×2, +5 trust.' },
  tethers: { age: 4, name: 'Space tethers', cost: 2.5e14, fx: { mul: { ringcost: 0.6 } },
    desc: 'Spinning cables that fling cargo to orbit for almost nothing. Ring segments 40% cheaper.' },
};
export const TECH_IDS = Object.keys(TECH);
export const techNeed = (s, id) => {
  const t = TECH[id];
  if (!t) return 'Unknown.';
  if (s.age < t.age) return 'Later age.';
  if (has(s, id)) return 'Done.';
  return t.need?.(s) ?? null;
};
