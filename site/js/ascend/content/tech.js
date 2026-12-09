// tech.js: the technology tree, as data. cost is research points; needs are prerequisites.
// effects are read by systems: { farmYield, ruleSlots, sickness, toolLife, ... }.
export const TECH = {
  agriculture: { name: 'Agriculture', age: 1, cost: 12, needs: [], desc: 'Fields of grain on open grassland. Huge harvests, but only in the growing season.' },
  pottery: { name: 'Pottery', age: 1, cost: 18, needs: [], desc: 'Dig clay and fire it in kilns.' },
  toolmaking: { name: 'Toolmaking', age: 1, cost: 22, needs: [], desc: 'A workshop for stone tools. Every worker with tools works faster.' },
  masonry: { name: 'Masonry', age: 1, cost: 26, needs: ['toolmaking'], desc: 'Stone houses: bigger, warmer, and they don’t burn.' },
  granaries: { name: 'Granaries', age: 1, cost: 28, needs: ['pottery', 'agriculture'], desc: 'Store the harvest without losing it to rot.' },
  records: { name: 'Record keeping', age: 1, cost: 30, needs: ['pottery'], effects: { ruleSlots: 3 }, desc: 'Tally sticks and clay tablets. Unlocks automation: rules that run the settlement while you plan the next step.' },
  irrigation: { name: 'Irrigation', age: 1, cost: 34, needs: ['agriculture', 'masonry'], effects: { farmYield: 0.35 }, desc: 'Channels from the river: farms yield more.' },
  warfare: { name: 'Warfare', age: 1, cost: 20, needs: ['toolmaking'], desc: 'Drill, spears and bows. Unlocks the barracks and watchtowers.' },
  herbalism: { name: 'Herbalism', age: 1, cost: 20, needs: [], effects: { sickness: 0.5 }, desc: 'Remedies and healers: sickness spreads less and people recover faster.' },
  mining: { name: 'Mining', age: 1, cost: 36, needs: ['toolmaking'], desc: 'Shafts into iron veins.' },
  ledgers: { name: 'Ledgers', age: 1, cost: 40, needs: ['records'], effects: { ruleSlots: 3, ruleElse: true }, desc: 'Double-entry thinking: more rules, and rules with an “otherwise” branch.' },
  smelting: { name: 'Smelting', age: 1, cost: 48, needs: ['mining', 'pottery'], desc: 'Charcoal and bloomeries: iron from ore.' },
  ironworking: { name: 'Ironworking', age: 1, cost: 60, needs: ['smelting'], effects: { toolLife: 2 }, desc: 'A smithy for iron tools. Better, and they last twice as long.' },
};
export const TECH_IDS = Object.keys(TECH);
