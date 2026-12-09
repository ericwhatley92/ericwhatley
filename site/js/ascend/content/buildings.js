// buildings.js: every building, as data. The engine reads these fields:
//   cost            resources to build
//   tech            technology required (null = known from the start)
//   site            where it can go: { on: [terrain] } and/or { near: { terrain: minCount, radius } }
//   workers         jobs it offers
//   makes / uses    per worker per game hour, before modifiers
//   seasonal        output follows the growing season
//   prio            default job priority 1-5 (players override it)
//   housing, storage, reach (logistics radius), water (well radius), wooden (can burn)
// Terrain ids come from engine/world.js: water, grass, forest, rock, clay, ore.
export const BUILDINGS = {
  hall: { name: 'Town hall', letter: 'T', color: '#b08a4a', cat: 'core', cost: {}, unique: true, housing: 4, storage: 300, reach: 6,
    desc: 'The heart of the settlement. Stores goods and reaches the buildings around it.' },
  hut: { name: 'Hut', letter: 'H', color: '#7b8f5a', cat: 'housing', cost: { wood: 12 }, housing: 4, wooden: true,
    desc: 'Shelter for four. Needs a well in range for water, and firewood in winter.' },
  forager: { name: 'Forager’s camp', letter: 'F', color: '#6f9a4c', cat: 'food', cost: { wood: 6 }, workers: 2, prio: 4, makes: { food: 0.13 }, wild: true,
    desc: 'Gathers berries and roots anywhere. Poor yields, worse in winter, but no tools or tech needed.' },
  well: { name: 'Well', letter: 'W', color: '#4a7fb0', cat: 'services', cost: { wood: 4, stone: 6 }, water: 5,
    desc: 'Water for every house within 5 tiles. Also helps put out fires nearby.' },
  woodcutter: { name: 'Woodcutter', letter: 'L', color: '#5a7a3a', cat: 'materials', cost: { wood: 8 }, workers: 2, makes: { wood: 0.3 }, site: { near: { forest: 3, radius: 2 } }, wooden: true,
    desc: 'Cuts the forest within 2 tiles. Trees grow back slowly; cut too fast and the forest disappears.' },
  quarry: { name: 'Quarry', letter: 'Q', color: '#8a8a8a', cat: 'materials', cost: { wood: 10 }, workers: 2, makes: { stone: 0.2 }, site: { near: { rock: 1, radius: 1 } },
    desc: 'Cuts stone from rock next to it.' },
  store: { name: 'Storehouse', letter: 'S', color: '#a07a4a', cat: 'logistics', cost: { wood: 20, stone: 4 }, storage: 250, reach: 5, wooden: true,
    desc: 'More storage, and extends logistics reach: buildings outside reach work at half speed.' },
  scholar: { name: 'Scholar’s hut', letter: 'R', color: '#7a6aa8', cat: 'research', cost: { wood: 15, stone: 5 }, workers: 2, makes: { research: 0.06 }, wooden: true,
    desc: 'Produces research. Pick what to research in the Research tab.' },
  farm: { name: 'Farm', letter: 'A', color: '#a8a24a', cat: 'food', cost: { wood: 14 }, workers: 3, prio: 4, makes: { food: 0.32 }, seasonal: true, site: { on: ['grass'] }, tech: 'agriculture',
    desc: 'Big harvests in summer and autumn, nothing in winter. Plan your stores.' },
  claypit: { name: 'Clay pit', letter: 'C', color: '#a0673f', cat: 'materials', cost: { wood: 8 }, workers: 2, makes: { clay: 0.25 }, site: { near: { clay: 1, radius: 1 } }, tech: 'pottery',
    desc: 'Digs clay from the riverbanks.' },
  kiln: { name: 'Kiln', letter: 'K', color: '#b05a3a', cat: 'industry', cost: { wood: 10, stone: 10 }, workers: 2, uses: { clay: 0.2, wood: 0.08 }, makes: { pottery: 0.1 }, tech: 'pottery',
    desc: 'Fires clay into pottery: jars that keep food from spoiling, and a building material.' },
  workshop: { name: 'Workshop', letter: 'P', color: '#8a6a4a', cat: 'industry', cost: { wood: 18, stone: 8 }, workers: 2, uses: { wood: 0.1, stone: 0.06 }, makes: { tools: 0.05 }, wooden: true, tech: 'toolmaking',
    desc: 'Makes tools. Workers with tools are a quarter faster; tools wear out.' },
  granary: { name: 'Granary', letter: 'G', color: '#c0a060', cat: 'food', cost: { wood: 16, stone: 12, pottery: 8 }, storage: 0, foodStorage: 300, tech: 'granaries',
    desc: 'Sealed jars and dry floors: food stored here barely spoils.' },
  stonehouse: { name: 'Stone house', letter: 'B', color: '#9a9480', cat: 'housing', cost: { stone: 24, wood: 6 }, housing: 6, tech: 'masonry',
    desc: 'Shelter for six. Doesn’t burn, and holds heat better: half the firewood in winter.' },
  mine: { name: 'Mine', letter: 'M', color: '#6a5a4a', cat: 'materials', cost: { wood: 20, stone: 10, tools: 4 }, workers: 3, makes: { ore: 0.12 }, site: { near: { ore: 1, radius: 1 } }, tech: 'mining',
    desc: 'Digs iron ore from a vein next to it.' },
  charcoal: { name: 'Charcoal kiln', letter: 'O', color: '#4a4a4a', cat: 'industry', cost: { wood: 10, stone: 14 }, workers: 2, uses: { wood: 0.3 }, makes: { charcoal: 0.12 }, tech: 'smelting',
    desc: 'Slow-burns wood into charcoal, hot enough to smelt iron. Hungry for wood.' },
  smelter: { name: 'Bloomery', letter: 'Y', color: '#a04a3a', cat: 'industry', cost: { stone: 30, clay: 10 }, workers: 3, uses: { ore: 0.1, charcoal: 0.1 }, makes: { iron: 0.05 }, tech: 'smelting',
    desc: 'Smelts ore with charcoal into iron.' },
  smithy: { name: 'Smithy', letter: 'I', color: '#7a7a9a', cat: 'industry', cost: { stone: 20, wood: 10, iron: 6 }, workers: 2, uses: { iron: 0.05, wood: 0.02 }, makes: { irontools: 0.035 }, tech: 'ironworking',
    desc: 'Forges iron tools: half again as fast as stone tools, and they last.' },
  palisade: { name: 'Palisade', letter: '#', color: '#8a6a44', cat: 'defense', cost: { wood: 4 }, wooden: true, wall: true, hp: 30,
    desc: 'A wall of sharpened logs. Raiders have to go around or hack through, and both take time. Funnel them toward your towers.' },
  watchtower: { name: 'Watchtower', letter: 'V', color: '#7a6a50', cat: 'defense', cost: { wood: 20, stone: 8 }, workers: 2, prio: 2, guard: 'archer', hp: 40, wooden: true, tech: 'warfare',
    desc: 'Two archers who shoot anything hostile within 4½ tiles (5½ from rock). Spots raiders early. Jobs: 2.' },
  barracks: { name: 'Barracks', letter: 'X', color: '#5a4a6a', cat: 'defense', cost: { wood: 24, stone: 12 }, workers: 4, prio: 2, guard: 'spearman', hp: 50, tech: 'warfare',
    desc: 'Four spearmen who drill instead of farming. When raiders come they form up at the rally point and fight. Iron tools in store make them hit harder. Jobs: 4.' },
};
export const BUILDING_IDS = Object.keys(BUILDINGS);
export const CATS = { core: 'Core', housing: 'Housing', food: 'Food', services: 'Services', materials: 'Materials', logistics: 'Logistics', research: 'Research', industry: 'Industry', defense: 'Defense' };
