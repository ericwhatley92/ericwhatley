// callings.js: the Founder's classes, as a tree. Each node has the Age it belongs to, its tier,
// its parents, what it takes to reach (affinity on each path), a one-line hint shown before it's
// known, and perks the systems read through perk(s, key) in systems/story.js.
// Perk keys: toolWear, research, iron, woodcut, farm, spear (multipliers);
//            reach, health, stability (added); deathGuard, feverShield (multiply losses).
export const PATHS = {
  hand: { name: 'The Hand', color: '#d08a3a', desc: 'Craft and technology: tools, metal, machines, and later, minds you build.' },
  veil: { name: 'The Veil', color: '#7a8ad8', desc: 'The old magic of ley lines and stars: weather, growth, foresight.' },
  ash: { name: 'The Ash', color: '#b8b4ac', desc: 'The dead and what they know: memory, endurance, and a price.' },
};

export const CALLINGS = {
  founder: { name: 'Founder', path: 'founder', age: 1, tier: 0, parents: [], perks: {}, desc: 'Someone who led eight people into a valley and decided to stay.' },

  tinker: { name: 'Tinker', path: 'hand', age: 1, tier: 1, parents: ['founder'], hint: 'Hands that fix things.', perks: { toolWear: 0.75 }, desc: 'Mends, improves, invents. Tools wear out a quarter slower.' },
  smith: { name: 'Smith', path: 'hand', age: 1, tier: 2, parents: ['tinker'], hint: 'Fire, hammer, and iron.', perks: { toolWear: 0.75, iron: 1.3, spear: 1.2 }, desc: 'Master of the forge. Bloomeries and smithies make more; spearmen hit harder.' },
  surveyor: { name: 'Surveyor', path: 'hand', age: 1, tier: 2, parents: ['tinker'], hint: 'Lines on the land.', perks: { toolWear: 0.75, reach: 2, woodcut: 1.12 }, desc: 'Roads, measures, plans. Storage reaches 2 tiles farther; woodcutters and quarries work faster.' },

  hedgeseer: { name: 'Hedge-Seer', path: 'veil', age: 1, tier: 1, parents: ['founder'], hint: 'Someone who listens to the wind.', perks: { health: 4, farm: 1.05 }, desc: 'Reads weather, herbs and signs. People stay healthier; fields do a little better.' },
  leywalker: { name: 'Ley-Walker', path: 'veil', age: 1, tier: 2, parents: ['hedgeseer'], hint: 'Paths under the paths.', perks: { health: 4, farm: 1.05, research: 1.2 }, desc: 'Walks the lines of power between the stones. Research comes faster.' },
  druid: { name: 'Druid', path: 'veil', age: 1, tier: 2, parents: ['hedgeseer'], hint: 'The forest answers.', perks: { health: 4, farm: 1.12, regrow: 3 }, desc: 'Keeper of groves. Forests grow back three times as fast; farms do better.' },

  gravewarden: { name: 'Gravewarden', path: 'ash', age: 1, tier: 1, parents: ['founder'], hint: 'Someone who keeps watch over the dead.', perks: { deathGuard: 0.7, stability: 2 }, desc: 'Tends the dead and the grieving. Fewer people die in hard times.' },
  bonespeaker: { name: 'Bone-Speaker', path: 'ash', age: 1, tier: 2, parents: ['gravewarden'], hint: 'The dead remember.', perks: { deathGuard: 0.7, stability: 2, research: 1.15 }, desc: 'Asks the ancestors and is answered. Research comes faster.' },
  plaguedoctor: { name: 'Plague Doctor', path: 'ash', age: 1, tier: 2, parents: ['gravewarden'], hint: 'A mask, a staff, no fear of fever.', perks: { deathGuard: 0.5, stability: 2, feverShield: 0.5, health: 3 }, desc: 'Walks among the sick unafraid. Sickness hurts half as much; far fewer die.' },

  runesmith: { name: 'Runesmith', path: 'hand+veil', age: 1, tier: 3, parents: ['smith', 'surveyor', 'leywalker', 'druid'], need: { hand: 55, veil: 55 }, hint: 'Metal that remembers a song.', perks: { toolWear: 0.7, research: 1.15, iron: 1.15, health: 3 }, desc: 'Craft and the Veil together: tools carved with runes that last, and iron that rings true.' },
  reanimator: { name: 'Reanimator', path: 'hand+ash', age: 1, tier: 3, parents: ['smith', 'surveyor', 'bonespeaker', 'plaguedoctor'], need: { hand: 55, ash: 55 }, hint: 'What is broken can be made to move again.', perks: { toolWear: 0.75, deathGuard: 0.6, spear: 1.25 }, desc: 'Craft and the Ash together: splints, braces, stitched-up soldiers who keep fighting.' },
  spiritcaller: { name: 'Spirit-Caller', path: 'veil+ash', age: 1, tier: 3, parents: ['leywalker', 'druid', 'bonespeaker', 'plaguedoctor'], need: { veil: 55, ash: 55 }, hint: 'Voices on the wind, and some of them are old.', perks: { health: 5, research: 1.2, deathGuard: 0.7 }, desc: 'The Veil and the Ash together: the land and the dead both speak to you.' },
  triune: { name: 'Triune', path: 'hand+veil+ash', age: 1, tier: 4, parents: ['runesmith', 'reanimator', 'spiritcaller'], need: { hand: 60, veil: 60, ash: 60 }, secret: true, hint: '???', perks: { toolWear: 0.8, research: 1.2, health: 4, deathGuard: 0.7, stability: 3 }, desc: 'All three paths in one person. The Wayfarer bows when they see you.' },

  // Age II: glimpsed from Age I, walked when Age II is built
  machinist: { name: 'Machinist', path: 'hand', age: 2, tier: 3, parents: ['smith'], hint: 'Steam and steel.', perks: {}, desc: 'Opens in Age II.' },
  railwright: { name: 'Railwright', path: 'hand', age: 2, tier: 3, parents: ['surveyor'], hint: 'Iron roads.', perks: {}, desc: 'Opens in Age II.' },
  alchemist: { name: 'Alchemist', path: 'veil', age: 2, tier: 3, parents: ['leywalker'], hint: 'Transmutation.', perks: {}, desc: 'Opens in Age II.' },
  aetherist: { name: 'Aetherist', path: 'veil', age: 2, tier: 3, parents: ['druid'], hint: 'The lightning in the stones.', perks: {}, desc: 'Opens in Age II.' },
  resurrectionist: { name: 'Resurrectionist', path: 'ash', age: 2, tier: 3, parents: ['bonespeaker'], hint: 'No grave is final.', perks: {}, desc: 'Opens in Age II.' },
  undertaker: { name: 'Undertaker-King', path: 'ash', age: 2, tier: 3, parents: ['plaguedoctor'], hint: 'A crown of black lilies.', perks: {}, desc: 'Opens in Age II.' },
};
export const CALLING_IDS = Object.keys(CALLINGS);
export const basePath = (id) => CALLINGS[id]?.path.split('+')[0] ?? 'founder';

export const FAITHS = {
  hearth: { name: 'The Hearth', icon: '🔥', perks: { stability: 4, deathGuard: 0.9 }, desc: 'Ancestors and family. Our dead stay with us. Steadier hearts, fewer lost.' },
  green: { name: 'The Green', icon: '🌿', perks: { regrow: 2, farm: 1.05 }, desc: 'Cycles and the forest. What is taken is given back. Forests regrow, fields thrive.' },
  sun: { name: 'The Sun Choir', icon: '☀️', perks: { stability: 3, health: 2 }, desc: 'Order, light, and the Last Star. Hymns at dawn. Calm and well.' },
  reason: { name: 'Reason', icon: '📐', perks: { research: 1.1 }, desc: 'No gods: questions. Research comes faster.' },
};
