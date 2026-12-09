// units.js: everything that fights, as data. Speeds are tiles per game hour; damage is per strike;
// cd is hours between strikes; range is in tiles. Rock gives archers +1 range, forest gives anyone
// standing in it cover (incoming ranged damage is reduced).
export const UNITS = {
  spearman: { name: 'Spearman', side: 'us', hp: 12, dmg: 2.4, range: 1.2, cd: 0.5, speed: 3, color: '#3a6ac8' },
  archer: { name: 'Archer', side: 'us', hp: 8, dmg: 1.6, range: 4.5, cd: 0.75, speed: 0, color: '#2a9a6a', ranged: true },
  raider: { name: 'Raider', side: 'them', hp: 9, dmg: 2.2, range: 1.2, cd: 0.6, speed: 2.4, color: '#b8342a', loot: 7 },
  marauder: { name: 'Marauder', side: 'them', hp: 15, dmg: 3, range: 1.2, cd: 0.6, speed: 2.2, color: '#7a1a14', loot: 12 },
  slinger: { name: 'Slinger', side: 'them', hp: 7, dmg: 1.4, range: 3.5, cd: 0.9, speed: 2.4, color: '#c86a2a', ranged: true, loot: 4 },
  wolf: { name: 'Wolf', side: 'them', hp: 6, dmg: 1.8, range: 1.1, cd: 0.4, speed: 4, color: '#6a6a72', beast: true },
};
// how often and how hard, per difficulty. off = peaceful valley.
export const RAID_LEVELS = {
  off: { label: 'Peaceful (no raids or wolves)', raids: false },
  gentle: { label: 'Gentle', raids: true, gap: [40, 60], size: 0.6, wolves: 0.5 },
  normal: { label: 'Normal', raids: true, gap: [35, 55], size: 1, wolves: 1 },
  hard: { label: 'Hard', raids: true, gap: [18, 30], size: 1.5, wolves: 1.5 },
};
