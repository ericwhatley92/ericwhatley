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
export const COSMETIC_IDS = Object.keys(COSMETICS);
