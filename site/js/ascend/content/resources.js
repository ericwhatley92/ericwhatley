// resources.js: everything that can be stockpiled. Data only.
// spoil: share lost per day in storage (reduced by granaries for food).
export const RESOURCES = {
  food: { name: 'Food', icon: '🌾', spoil: 0.012 },
  wood: { name: 'Wood', icon: '🌲' },
  stone: { name: 'Stone', icon: '⛰️' },
  clay: { name: 'Clay', icon: '🧱' },
  pottery: { name: 'Pottery', icon: '🏺' },
  tools: { name: 'Tools', icon: '🔨' },
  ore: { name: 'Iron ore', icon: '⛏️' },
  charcoal: { name: 'Charcoal', icon: '⚫' },
  iron: { name: 'Iron', icon: '🔩' },
  irontools: { name: 'Iron tools', icon: '⚒️' },
};
export const RESOURCE_IDS = Object.keys(RESOURCES);
