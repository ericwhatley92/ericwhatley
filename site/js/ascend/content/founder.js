// founder.js: the hero. Name, gender (which sets pronouns in the story) and look, as data with a
// schema, so anything loaded from a save or typed in is cleaned the same way.
export const GENDERS = {
  man: { label: 'Man', they: 'he', them: 'him', their: 'his', theirs: 'his', themself: 'himself', title: 'Founder' },
  woman: { label: 'Woman', they: 'she', them: 'her', their: 'her', theirs: 'hers', themself: 'herself', title: 'Founder' },
  person: { label: 'Neither (they/them)', they: 'they', them: 'them', their: 'their', theirs: 'theirs', themself: 'themself', title: 'Founder' },
};
export const SKIN = ['#f6d7c3', '#eac09f', '#d9a37c', '#c18660', '#a26a44', '#83522f', '#663d22', '#4a2b18'];
export const HAIR_COLORS = ['#1c1714', '#3b2619', '#6a4126', '#9c6a3a', '#d6b06a', '#b8442a', '#d8d4cc', '#6a7a9a'];
export const EYES = ['#3a2a1a', '#6a4a2a', '#4a6a3a', '#3a5a8a', '#6a6a72'];
export const CLOTH = ['#7a3a2a', '#3a5a7a', '#4a6a3a', '#6a4a7a', '#8a6a2a', '#3a3a40', '#a04a5a', '#2a6a6a'];
export const LOOK = {
  build: { label: 'Build', options: ['Slight', 'Average', 'Broad'] },
  skin: { label: 'Skin', swatches: SKIN },
  face: { label: 'Face', options: ['Round', 'Oval', 'Square', 'Long'] },
  hair: { label: 'Hair', options: ['None', 'Cropped', 'Short', 'Shoulder', 'Long', 'Braid', 'Bun', 'Curls'] },
  hairColor: { label: 'Hair color', swatches: HAIR_COLORS },
  beard: { label: 'Beard', options: ['None', 'Stubble', 'Short', 'Full', 'Braided'] },
  eyes: { label: 'Eyes', swatches: EYES },
  cloth: { label: 'Clothes', swatches: CLOTH },
  accent: { label: 'Trim', swatches: CLOTH },
};
const count = (k) => (LOOK[k].options ?? LOOK[k].swatches).length;

export function defaultFounder(seed = 1, gender = 'man', name = 'Aren') {
  // a varied but stable look from the valley seed
  let h = (seed * 2654435761) >>> 0;
  const r = (n) => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; return h % n; };
  return {
    name, gender,
    look: { build: 1, skin: r(8), face: r(4), hair: gender === 'woman' ? 3 + r(5) : 1 + r(3), hairColor: r(6), beard: gender === 'man' ? r(4) : 0, eyes: r(5), cloth: r(8), accent: r(8) },
  };
}

export function sanitizeFounder(f, seed = 1) {
  const d = defaultFounder(seed);
  if (!f || typeof f !== 'object') return d;
  const name = typeof f.name === 'string' ? f.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) : '';
  const out = { name: name || d.name, gender: GENDERS[f.gender] ? f.gender : d.gender, look: {} };
  for (const k of Object.keys(LOOK)) { const v = f.look?.[k]; out.look[k] = Number.isInteger(v) && v >= 0 && v < count(k) ? v : d.look[k]; }
  return out;
}
export const validFounder = (f) => JSON.stringify(sanitizeFounder(f)) === JSON.stringify(f);
export const pron = (s) => GENDERS[s.founder?.gender] ?? GENDERS.person;
