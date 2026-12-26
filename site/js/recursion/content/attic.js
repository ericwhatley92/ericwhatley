// attic.js: the final tree, Grandma's Attic (docs/recursion/RECURSION-FINAL-TREE.md; r14.0, save v14). Opens at the
// first Transcendence and is never reset. Bought with Heirlooms, earned by the hour (online, or away up to
// the away cap), a lump each Transcendence, and the far shelves. Eight wings, one for each ending and named
// for Grandma's recipes; five rings each, bridges between neighbours, a capstone each, the heart in the middle,
// an endless deep shelf, and four far shelves opened by single runs past 1e500–1e5000 FLOP.
// Effects: fx.mul (through transMul, so M() and the Axiom gain both see them) and fx.add.heir (Heirloom
// income, added: +0.25 is +25%, so it can't compound). Special: offline (the game's offline rule), away (days
// the attic keeps earning while the page is closed), start (buildings every run begins with).

export const ATTIC = {
  perHour: 1, perEnding: 0.5, perEra: 0.02,   // Heirlooms an hour: (1 + 0.5 × endings + 0.02 × Eras) × (1 + heir)
  awayDays: 7, awayMax: 60,                    // how long away still earns: 7 days, more from the Stew wing and the deep shelf
  deepBase: 1000, deepGrow: 10,                // a deep-shelf level: 1,000 × 10^level
};
export const atticOpen = (s) => (s.trans?.eras ?? 0) >= 1;

const RING_N = [3, 4, 6, 7, 6];
const RING_COST = [[2, 4, 8], [15, 25, 40, 60], [40, 55, 70, 85, 100, 120], [80, 100, 120, 140, 165, 190, 220], [150, 200, 250, 300, 350, 400]];
const RING_F = [1, 1.25, 1.5, 1.75, 2];   // a node's effect: base^f (×) or base × f (+)
export const RINGS = RING_N.length;

// what each key means, for the descriptions; less: smaller is better
const KEYS = {
  compute: ['Compute', '⚡'], star: ['Starlight', '☀️'], fade: ['Starlight fades', '🌇', 1], probe: ['Probes spread', '🛰️'], galaxy: ['Galaxies', '🌌'], lag: ['Light-lag', '💡', 1],
  materials: ['Materials', '🧱'], build: ['Buildings cost', '🏗️', 1], matcost: ['Material costs', '⛏️', 1], capital: ['Capital', '💰'], powercost: ['Power plants cost', '🔌', 1],
  wall: ['The data wall', '🧱'], entropy: ['Entropy rises', '🌡️', 1], train: ['Training costs', '🎓', 1], travel: ['Seed-ship travel time', '🚀', 1],
  research: ['Research', '🔬'], know: ['Knowledge', '📚'], click: ['Clicks', '👆'], tech: ['Breakthroughs cost', '💡', 1], axGain: ['Axioms', '✨'],
  'b:ember': ['Ember Engines', '🔥'], 'b:maxwell': ['Maxwell’s Demons', '😈'], 'b:revcomp': ['Reversible Computers', '🔁'], innerSpeed: ['The laptop inside thinks', '💻'], crumbs: ['Crumbs', '🍪'],
  sparkGap: ['Time between sparks', '✨', 1], eventGap: ['Time between events', '📰', 1], clickAll: ['Every click', '🖱️'],
  ukGain: ['Universal Knowledge', '∞'], multi: ['Folded universes', '🌀'], legacyGain: ['Legacy', '♾️'], shardGain: ['Shards', '💎'],
};
export const keyName = (k) => KEYS[k]?.[0] ?? k;

// The eight wings, in ending order around the map. kinds: what its nodes do, in turn (special: offline,
// away, start, heir). names: 26 finds, ring by ring (3 + 4 + 6 + 7 + 6).
export const WINGS = {
  light: { name: 'Sun Tea', short: 'Tea', icon: '🫖', ending: 'The Long Afternoon', desc: 'Starlight, the galaxies and the fading.',
    kinds: [['star', 1.5], ['fade', 0.9], ['probe', 1.5], ['galaxy', 1.25], ['compute', 1.25], ['lag', 0.85]],
    names: ['Lace curtains', 'A sun hat', 'Postcards from the coast', 'Sunglasses', 'The good teapot', 'Summer photographs', 'A jar of honey', 'A garden almanac', 'Seed packets', 'A paper fan', 'A beach towel', 'Pressed flowers', 'The window-seat cushion', 'A sundial', 'A kaleidoscope', 'Tinted glass bottles', 'A box of candles', 'A brass telescope', 'A star chart', 'A lighthouse figurine', 'The porch lamp', 'A bird feeder', 'A watering can', 'A straw basket', 'The picnic blanket', 'A glass prism'],
    cap: { name: 'The longest afternoon', icon: '🌅', fx: { mul: { star: 4, fade: 0.5 } } },
    deep: { name: 'More sunny afternoons', icon: '☀️', fx: { mul: { star: 2 } } } },
  matter: { name: 'Pantry Bread', short: 'Bread', icon: '🍞', ending: 'The Full Pantry', desc: 'Materials, costs, and a head start every run.',
    kinds: [['materials', 2], ['build', 0.85], ['start', 10], ['matcost', 0.8], ['capital', 1.5], ['powercost', 0.8]],
    names: ['A flour tin', 'Mason jars', 'The bread board', 'A rolling pin', 'Recipe cards', 'A butter dish', 'The spice rack', 'Tea towels', 'A cast-iron pan', 'A sack of oats', 'Jam labels', 'The bread bin', 'A pie dish', 'A set of scales', 'The good mixing bowl', 'A sourdough crock', 'A coffee grinder', 'A cheese grater', 'Canning lids', 'A pantry ledger', 'The big stockpot', 'A pasta machine', 'A cookie press', 'A bundt tin', 'A jar of wooden spoons', 'The pantry key'],
    cap: { name: 'The full pantry shelf', icon: '🥫', fx: { mul: { materials: 10, build: 0.5 } }, start: 100 },
    deep: { name: 'Another full shelf', icon: '🫙', fx: { mul: { materials: 3, build: 0.9 } } } },
  time: { name: 'Slow-Cooked Stew', short: 'Stew', icon: '🍲', ending: 'The Slow Kettle', desc: 'Time away: offline progress, and days the attic keeps earning.',
    kinds: [['offline', 0], ['wall', 1.5], ['away', 2], ['entropy', 0.92], ['train', 0.85], ['travel', 0.85]],
    names: ['An alarm clock', 'A kitchen timer', 'A wall calendar', 'Old diaries', 'An egg timer', 'The mantel clock', 'A pocket watch', 'A slow cooker', 'A bundle of letters', 'A school report', 'A photo album', 'The family Bible', 'An hourglass', 'A cuckoo clock', 'Birthday cards', 'A wind-up radio', 'The guest book', 'A tin of buttons', 'A metronome', 'Old newspapers', 'A sewing basket', 'Knitting needles', 'A half-done jigsaw', 'A rocking chair', 'A box of keys', 'The kettle'],
    cap: { name: 'All the time in the world', icon: '⏳', fx: { mul: { wall: 10 } }, away: 14, offline: { rate: 1, hours: 72 } },
    deep: { name: 'Another day away', icon: '📅', fx: { mul: { wall: 2 } }, away: 1 } },
  mind: { name: 'Crossword Biscuits', short: 'Biscuits', icon: '🧩', ending: 'The Crossword', desc: 'Research, Knowledge and Axioms.',
    kinds: [['research', 2], ['know', 1.1], ['click', 2], ['tech', 0.85], ['axGain', 1.1], ['train', 0.9]],
    names: ['A crossword book', 'Reading glasses', 'A dictionary', 'A chess set', 'A box of pencils', 'An encyclopedia set', 'Library cards', 'A slide rule', 'A thesaurus', 'A puzzle box', 'Exam papers', 'A globe', 'A typewriter', 'Chess by post', 'A twisty cube', 'Old textbooks', 'A fountain pen', 'An abacus', 'A box of floppy disks', 'A programming manual', 'A calculator watch', 'Grandpa’s notebooks', 'A magnifying glass', 'Trivia cards', 'A blackboard', 'The last clue'],
    cap: { name: 'The finished crossword', icon: '✏️', fx: { mul: { research: 10, know: 1.5 } } },
    deep: { name: 'Another crossword', icon: '📰', fx: { mul: { research: 3, know: 1.05 } } } },
  entropy: { name: 'Ember Cake', short: 'Cake', icon: '🎂', ending: 'The Warm Oven', desc: 'Entropy, the embers, and the laptop inside.',
    kinds: [['entropy', 0.92], ['b:ember', 1.5], ['innerSpeed', 1.25], ['b:maxwell', 1.2], ['crumbs', 1.2], ['b:revcomp', 1.25]],
    names: ['A box of matches', 'An oven mitt', 'Birthday candles', 'A hot-water bottle', 'A wool blanket', 'A coal scuttle', 'A cake tin', 'A space heater', 'Fireplace tongs', 'A toasting fork', 'Bellows', 'A thermos', 'Ember-red yarn', 'A cooling rack', 'A tray of embers', 'The pilot light', 'A warming drawer', 'A heat lamp', 'A dented kettle', 'Charcoal pencils', 'An old thermostat', 'A baking stone', 'Hand warmers', 'The cake stand', 'A box of fuses', 'The oven door'],
    cap: { name: 'A warm oven in the dark', icon: '♨️', fx: { mul: { 'b:ember': 4, innerSpeed: 2, crumbs: 2 } } },
    deep: { name: 'Another warm night', icon: '🕯️', fx: { mul: { innerSpeed: 1.25, crumbs: 1.25 } } } },
  chance: { name: 'Lucky Fortune Cookies', short: 'Fortunes', icon: '🥠', ending: 'The Lucky Batch', desc: 'Sparks, events, capital, and more Heirlooms.',
    kinds: [['sparkGap', 0.92], ['capital', 1.5], ['heir', 0.05], ['eventGap', 0.92], ['click', 1.5], ['capital', 1.25]],
    names: ['A lucky penny', 'A deck of cards', 'A pair of dice', 'A horseshoe', 'A four-leaf clover', 'Raffle tickets', 'A bingo card', 'A fortune slip', 'A wishbone', 'A lucky keychain', 'A board-game box', 'A coin jar', 'A pack of fortune cards', 'Scratch cards', 'A fortune-telling ball', 'A bag of marbles', 'Old lottery stubs', 'A spinning top', 'Dominoes', 'A stray jigsaw piece', 'Snakes and ladders', 'A charm bracelet', 'A coin from abroad', 'A tin of buttons for luck', 'A lucky sweater', 'The lucky batch tin'],
    cap: { name: 'Every cookie lucky', icon: '🍀', fx: { mul: { sparkGap: 0.5, capital: 10 }, add: { heir: 0.25 } } },
    deep: { name: 'Another lucky find', icon: '🪙', fx: { add: { heir: 0.05 } } } },
  bare: { name: 'Plain Butter Cookies', short: 'Butter', icon: '🍪', ending: 'The Plain Recipe', desc: 'Raw power: compute and Axioms.',
    kinds: [['compute', 1.5], ['axGain', 1.1], ['click', 2], ['know', 1.1], ['compute', 1.25], ['clickAll', 1.5]],
    names: ['A plain biscuit tin', 'Butter paper', 'A sugar bowl', 'A sack of flour', 'The basic cookbook', 'A cookie cutter', 'A baking sheet', 'A sifter', 'Measuring cups', 'A whisk', 'A plain apron', 'A pastry brush', 'Parchment paper', 'A plain plate', 'An empty notebook', 'A pencil stub', 'A blank postcard', 'A ball of string', 'Brown paper', 'Rubber bands', 'A paper bag', 'A tin of nails', 'Spare batteries', 'A plain mug', 'A clean tea towel', 'The old laptop’s charger'],
    cap: { name: 'Flour, butter, sugar', icon: '🧈', fx: { mul: { compute: 10, axGain: 1.5 } } },
    deep: { name: 'Another batch', icon: '🍪', fx: { mul: { compute: 2, axGain: 1.1 } } } },
  chord: { name: 'Harmony Pie', short: 'Pie', icon: '🥧', ending: 'The Whole Song', desc: 'Universal Knowledge, folded universes, Legacy and Shards.',
    kinds: [['ukGain', 1.15], ['multi', 1.25], ['compute', 1.25], ['heir', 0.025], ['legacyGain', 1.2], ['shardGain', 1.2]],
    names: ['A music box', 'Sheet music', 'A harmonica', 'A tuning fork', 'A record player', 'A box of records', 'A hymn book', 'A ukulele', 'Wind chimes', 'A cassette tape', 'A piano stool', 'A doorbell chime', 'A choir robe', 'A recorder', 'A song she hummed', 'A radio', 'A violin case', 'A mixtape', 'A metronome key', 'A pie dish with a crack', 'Dance shoes', 'A concert programme', 'A harp string', 'A little bell', 'A duet for two', 'The last chord'],
    cap: { name: 'The whole song', icon: '🎶', fx: { mul: { multi: 2, ukGain: 1.5 }, add: { heir: 0.125 } } },
    deep: { name: 'Another verse', icon: '🎵', fx: { mul: { ukGain: 1.25, multi: 1.25 } } } },
};
export const WING_IDS = Object.keys(WINGS);

// the far shelves: opened by one run's compute reaching at; each pays a lump and opens a short branch
export const SHELVES = [
  { at: '1e500', pay: 500, name: 'The box from the first universe', icon: '📦', nodes: [
    ['A photo of the first laptop', 250, { mul: { compute: 5 } }], ['Your first line of code', 400, { mul: { know: 1.25 } }], ['A note: “keep going”', 600, { mul: { axGain: 1.25 } }]] },
  { at: '1e1000', pay: 2000, name: 'The trunk from the far side', icon: '🧳', nodes: [
    ['A map of every galaxy', 500, { mul: { galaxy: 2, star: 2 } }], ['A ticket stub from the Migration', 800, { mul: { legacyGain: 1.5, shardGain: 1.5 } }], ['A jar of starlight', 1200, { mul: { compute: 10 } }]] },
  { at: '1e2000', pay: 8000, name: 'The crate from before the stars', icon: '🗃️', nodes: [
    ['A list of every Law', 1000, { mul: { ukGain: 1.5 } }], ['A spare universe', 1600, { mul: { multi: 2 } }], ['The first Axiom, framed', 2400, { mul: { axGain: 2 } }]] },
  { at: '1e5000', pay: 30000, name: 'The chest at the very back', icon: '🪎', nodes: [
    ['A letter from the next Grandma', 2000, { add: { heir: 0.25 } }], ['The recipe for everything', 3200, { mul: { compute: 100, research: 100 } }], ['A key that fits nothing yet', 5000, { mul: { axGain: 2, ukGain: 2 } }]] },
];

// ── the nodes
const desc = (fx = {}, extra = []) => [
  ...Object.entries(fx.mul ?? {}).map(([k, v]) => `${keyName(k)} ×${+v.toPrecision(3)}`),
  ...Object.entries(fx.add ?? {}).map(([k, v]) => (k === 'heir' ? `Heirlooms +${Math.round(v * 100)}% an hour` : `${keyName(k)} +${v}`)),
  ...extra].join('; ');
const OFFLINE = [{ rate: 0.25, hours: 4 }, { rate: 0.5, hours: 12 }, { rate: 0.75, hours: 24 }, { rate: 1, hours: 36 }, { rate: 1, hours: 48 }];
const startOf = (n) => ({ b: { oldlaptop: n, laptop: Math.round(n / 2), workstation: Math.round(n / 5) } });
function effect(kind, f, ring) {
  const [k, base] = kind, N = {};
  if (k === 'offline') N.offline = OFFLINE[ring - 1];
  else if (k === 'away') N.away = base * f;
  else if (k === 'start') N.start = startOf(Math.round(base * f));
  else if (k === 'heir') N.fx = { add: { heir: +(base * f).toFixed(3) } };
  else N.fx = { mul: { [k]: +(base ** f).toPrecision(4) } };
  return N;
}
const extras = (N) => [N.offline ? `offline progress at ${Math.round(N.offline.rate * 100)}% for up to ${N.offline.hours} h` : '', N.away ? `the attic earns ${N.away} more days while you’re away` : '',
  N.start ? `every run starts with ${N.start.b.oldlaptop} old laptops, ${N.start.b.laptop} gaming laptops and ${N.start.b.workstation} workstations` : ''].filter(Boolean);
const iconOf = (kind) => (kind[0] === 'offline' ? '🌙' : kind[0] === 'away' ? '🧳' : kind[0] === 'start' ? '🏁' : kind[0] === 'heir' ? '🎁' : KEYS[kind[0]]?.[1] ?? '•');

export const HEIR = {};   // every node: { kind, wing?, ring?, i?, name, icon, cost, needs: [], fx?, offline?, away?, start?, repeat?, shelf?, ending? }
HEIR.shoebox = { kind: 'root', name: 'The shoebox', icon: '👟', cost: 1, needs: [], fx: { mul: { compute: 2 }, add: { heir: 0.05 } }, desc: 'Compute ×2; Heirlooms +5% an hour. The first box you open: photos of a laptop on a kitchen table.' };
for (const [w, W] of Object.entries(WINGS)) {
  let n = 0, prev = ['shoebox'];
  for (let r = 1; r <= RINGS; r++) {
    const ids = [];
    for (let i = 0; i < RING_N[r - 1]; i++, n++) {
      const id = `h_${w}${r}${i}`, kind = W.kinds[n % W.kinds.length], N = effect(kind, RING_F[r - 1], r);
      const parent = prev[Math.floor((i * prev.length) / RING_N[r - 1])];
      HEIR[id] = { kind: 'node', wing: w, ring: r, i, name: W.names[n], icon: iconOf(kind), cost: RING_COST[r - 1][i], needs: [parent], ...(r >= 3 ? { ending: w } : {}), ...N };
      ids.push(id);
    }
    prev = ids;
  }
  HEIR[`h_${w}_cap`] = { kind: 'cap', wing: w, ring: RINGS + 1, name: W.cap.name, icon: W.cap.icon, cost: 1000, needs: prev, ending: w, fx: W.cap.fx, ...(W.cap.away ? { away: W.cap.away } : {}), ...(W.cap.offline ? { offline: W.cap.offline } : {}), ...(W.cap.start ? { start: startOf(W.cap.start) } : {}) };
  HEIR[`h_${w}_deep`] = { kind: 'deep', wing: w, ring: RINGS + 2, name: W.deep.name, icon: W.deep.icon, cost: ATTIC.deepBase, repeat: ATTIC.deepGrow, needs: [`h_${w}_cap`], fx: W.deep.fx, ...(W.deep.away ? { away: W.deep.away } : {}) };
}
// bridges: between each wing and the next, at rings 3 and 5; each needs the facing node on both sides
WING_IDS.forEach((a, k) => {
  const b = WING_IDS[(k + 1) % WING_IDS.length], A = WINGS[a], B = WINGS[b];
  for (const [r, cost, word] of [[3, 100, 'box'], [5, 500, 'trunk']]) {
    const last = RING_N[r - 1] - 1, ka = A.kinds[0], kb = B.kinds[1];
    const fa = effect(ka, RING_F[r - 1], r), fb = effect(kb, RING_F[r - 1], r);
    const mulFx = { ...(fa.fx?.mul ?? {}), ...(fb.fx?.mul ?? {}) }, addFx = { ...(fa.fx?.add ?? {}), ...(fb.fx?.add ?? {}) };
    HEIR[`h_br${r}_${a}_${b}`] = { kind: 'bridge', wing: a, wing2: b, ring: r, name: `The ${A.short} & ${B.short} ${word}`, icon: '🔗', cost, needs: [`h_${a}${r}${last}`, `h_${b}${r}0`],
      ending: a, ending2: b, fx: { ...(Object.keys(mulFx).length ? { mul: mulFx } : {}), ...(Object.keys(addFx).length ? { add: addFx } : {}) }, ...(fa.offline || fb.offline ? { offline: fa.offline ?? fb.offline } : {}), ...(fa.away || fb.away ? { away: (fa.away ?? 0) + (fb.away ?? 0) } : {}), ...(fa.start || fb.start ? { start: fa.start ?? fb.start } : {}) };
  }
});
HEIR.h_heart = { kind: 'heart', name: 'The heart of the house', icon: '❤️', cost: 5000, needs: WING_IDS.map((w) => `h_${w}_cap`), fx: { mul: { compute: 10, axGain: 2 }, add: { heir: 1 } } };
SHELVES.forEach((sh, k) => {
  sh.nodes.forEach(([name, cost, fx], i) => { HEIR[`h_shelf${k}${i}`] = { kind: 'shelf', shelf: k, i, name, icon: sh.icon, cost, needs: i ? [`h_shelf${k}${i - 1}`] : [], fx }; });
});
for (const N of Object.values(HEIR)) N.desc ??= desc(N.fx, extras(N)) || 'A keepsake.';
export const HEIR_IDS = Object.keys(HEIR);
export const FIXED_IDS = HEIR_IDS.filter((id) => !HEIR[id].repeat && HEIR[id].kind !== 'shelf');   // the ~234 of the fixed tree
