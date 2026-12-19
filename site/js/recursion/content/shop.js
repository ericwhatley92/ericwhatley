// shop.js: things capital buys (Eric: capital piled up with nothing to spend it on).
// VENTURES: bought again every run (a distillation resets them), each level costing `grow`× the last.
// fx per level: mul values are raised to the level, add values multiplied by it. max: a level cap.
// COSMETICS: kept forever, through every reset. skin: an accent color for the chip and the page.
// scene: an extra in the living scene. ach: unlocked by that achievement instead of bought.
export const VENTURES = {
  bakesale: { icon: 'oldlaptop', name: 'Grandma’s bake sale', cost: 2000, grow: 3, fx: { mul: { click: 1.5 } }, desc: 'Cookies for the whole team. Clicks ×1.5 per level.' },
  lobby: { icon: 'eye', name: 'Lobbyists', cost: 5e4, grow: 4, fx: { mul: { build: 0.95 } }, desc: 'Permits go faster. Infrastructure 5% cheaper per level.' },
  cooling: { icon: 'plug', name: 'Cooling contracts', cost: 1e5, grow: 4, fx: { mul: { draw: 0.92 } }, desc: 'Power draw −8% per level.' },
  pr: { icon: 'spark', name: 'Charm offensive', cost: 1e5, grow: 4, max: 5, fx: { add: { trust: 3 } }, desc: '+3 trust per level (up to 5).' },
  acquire: { icon: 'lab', name: 'Acquire a rival lab', cost: 3e5, grow: 4, fx: { mul: { research: 1.25 } }, desc: 'Their researchers, your problems. Research ×1.25 per level.' },
  moonshot: { icon: 'atom', name: 'Moonshot fund', cost: 1e6, grow: 4, fx: { mul: { compute: 1.1 } }, desc: 'Compute ×1.1 per level.' },
};
export const VENTURE_IDS = Object.keys(VENTURES);

export const COSMETICS = {
  jar: { kind: 'scene', name: 'Cookie jar', cost: 2e5, desc: 'On the desk at the start of every run, and on Grandma’s porch after that. Grandma insisted.' },
  cat: { kind: 'scene', name: 'Grandma’s cat', cost: 5e6, desc: 'Sleeps on the warmest machine. Later, on the warmest roof.' },
  neon: { kind: 'scene', name: 'Neon sign', cost: 5e9, desc: '“OPEN 24/7” over the lab, in your accent color.' },
  terminal: { kind: 'skin', name: 'Terminal green', cost: 1e6, color: '#39ff88', desc: 'Phosphor on black, like it’s 1983.' },
  beige: { kind: 'skin', name: 'Beige box', cost: 1e8, color: '#d8c8a0', desc: 'The color of every computer in 1998.' },
  vapor: { kind: 'skin', name: 'Vaporwave', cost: 1e10, color: '#ff71ce', desc: 'Aesthetic.' },
  gold: { kind: 'skin', name: 'Gold-plated', cost: 1e13, color: '#ffd24a', desc: 'Tasteful, in the way gold-plated things are.' },
  cookie: { kind: 'skin', name: 'Chocolate chip', ach: 'cookie', color: '#c68642', desc: 'Found, not bought.' },
  heirloom: { kind: 'skin', name: 'Heirloom', ach: 'recipe', color: '#e8a0a0', desc: 'Grandma’s favorite color. Found, not bought.' },
};
// chip: bling for the chip, kept forever; wear any mix (s.cos.chip). Drawn in ui/art.js and on the report.
Object.assign(COSMETICS, {
  sticker: { kind: 'chip', name: 'Grandma’s heart sticker', cost: 5e4, desc: 'She stuck it on when you weren’t looking.' },
  googly: { kind: 'chip', name: 'Googly eyes', cost: 3e5, desc: 'The chip can see you now.' },
  pins: { kind: 'chip', name: 'Gold-plated pins', cost: 2e6, desc: 'Same signal, better conductivity, much better vibes.' },
  rgb: { kind: 'chip', name: 'RGB edge lighting', cost: 2e7, desc: 'Every color, slowly. +0% compute, +100% style.' },
  shades: { kind: 'chip', name: 'Pixel shades', cost: 1e8, desc: 'For when the chip has dealt with it.' },
  crown: { kind: 'chip', name: 'A tiny crown', cost: 2e9, desc: 'Ruler of all it computes.' },
  chocdie: { kind: 'chip', name: 'Chocolate-chip die', cost: 3e10, desc: 'Grandma’s recipe, at the nanometer scale.' },
  halo: { kind: 'chip', name: 'Halo', cost: 5e11, desc: 'Aligned, and wants everyone to know.' },
  flames: { kind: 'chip', name: 'Racing flames', cost: 1e13, desc: 'Flames make it faster. Everyone knows this.' },
  diamonds: { kind: 'chip', name: 'Diamond studs', cost: 1e15, desc: 'Four diamonds, one on each corner. They twinkle.' },
});
// r12: more bling for the late game, where capital runs to 1e100 and beyond
Object.assign(COSMETICS, {
  bowtie: { kind: 'chip', name: 'Bow tie', cost: 1e18, desc: 'For formal computations.' },
  mustache: { kind: 'chip', name: 'Distinguished mustache', cost: 1e22, desc: 'It has opinions about the old days.' },
  beanie: { kind: 'chip', name: 'Propeller beanie', cost: 1e26, desc: 'The propeller turns at the speed of thought, which is slowly.' },
  ringlet: { kind: 'chip', name: 'A ring of its own', cost: 1e32, desc: 'Saturn has one. Now the chip does too.' },
  moonlet: { kind: 'chip', name: 'Pet moon', cost: 1e40, desc: 'A tiny moon on a tiny orbit. It follows the chip everywhere.' },
  cape: { kind: 'chip', name: 'Superhero cape', cost: 1e48, desc: 'Super, after all. It says so on the executive order.' },
  monocle: { kind: 'chip', name: 'Monocle', cost: 1e58, desc: 'For reading the fine print of the universe.' },
  wings: { kind: 'chip', name: 'Wings', cost: 1e70, desc: 'They flap. It doesn’t need to fly. It flies anyway.' },
  partyhat: { kind: 'chip', name: 'Party hat', cost: 1e85, desc: 'Every age is a reason.' },
  starcrown: { kind: 'chip', name: 'A crown of stars', cost: 1e100, desc: 'Seven of them, borrowed from a galaxy that won’t miss them.' },
  pocketbh: { kind: 'chip', name: 'Pocket black hole', cost: 1e120, desc: 'Very small, very heavy, very well-behaved. Mostly.' },
});
// holiday charms (content/holidays.js): free to claim while their holiday is on, kept forever after
Object.assign(COSMETICS, {
  santahat: { kind: 'chip', season: 'christmas', name: 'Santa hat', desc: 'Grandma knitted it. It’s a little big.' },
  dreidel: { kind: 'chip', season: 'hanukkah', name: 'Dreidel charm', desc: 'It always lands on gimel for you.' },
  nyglasses: { kind: 'chip', season: 'newyear', name: 'New Year glasses', desc: 'Star-shaped, sparkly, a little blurry by midnight.' },
  lantern: { kind: 'chip', season: 'lunar', name: 'Red lantern', desc: 'Good fortune for the year ahead.' },
  arrowheart: { kind: 'chip', season: 'valentine', name: 'Cupid’s arrow', desc: 'Straight through the heart sticker’s heart.' },
  shamrock: { kind: 'chip', season: 'stpat', name: 'Shamrock pin', desc: 'Three leaves. The fourth is in the cache.' },
  bunnyears: { kind: 'chip', season: 'easter', name: 'Bunny ears', desc: 'The chip hid the eggs. It knows where all of them are.' },
  sparkler: { kind: 'chip', season: 'july4', name: 'Sparkler', desc: 'Hold it at arm’s length. The chip has no arms. Careful.' },
  jackolantern: { kind: 'chip', season: 'halloween', name: 'Jack-o’-lantern', desc: 'Carved by Grandma. The face is meant to be you.' },
  diya: { kind: 'chip', season: 'diwali', name: 'Diya', desc: 'A little lamp against the dark.' },
  leafwreath: { kind: 'chip', season: 'thanksgiving', name: 'Autumn leaves', desc: 'Raked by hand. Well, by robot.' },
});
export const COSMETIC_IDS = Object.keys(COSMETICS);
