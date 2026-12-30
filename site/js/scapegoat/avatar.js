// avatar.js: a drawn CISO portrait for each look and mood. It stands in when a painted portrait is missing
// (the paintings came from docs/scapegoat/done/SCAPEGOAT-ART-PACK01.md; main.js prefers them).

const HAIR = {
  bun: (c) => `<circle cx="50" cy="16" r="9" fill="${c}"/><path d="M28 44 Q26 22 50 21 Q74 22 72 44 Q68 30 50 30 Q32 30 28 44Z" fill="${c}"/>
    <circle cx="31" cy="36" r="5" fill="${c}"/><circle cx="69" cy="36" r="5" fill="${c}"/><circle cx="40" cy="25" r="5" fill="${c}"/><circle cx="60" cy="25" r="5" fill="${c}"/>`,
  slick: (c) => `<path d="M29 42 Q28 20 52 20 Q73 21 71 40 Q66 27 46 28 Q36 29 29 42Z" fill="${c}"/><path d="M40 24 Q55 18 68 30" stroke="#fff" stroke-opacity=".35" stroke-width="2" fill="none"/>`,
  buzz: (c) => `<path d="M30 40 Q30 22 50 22 Q70 22 70 40 Q66 28 50 28 Q34 28 30 40Z" fill="${c}"/>`,
  undercut: (c) => `<path d="M30 40 Q30 30 33 28 L33 40Z" fill="#3a3a3a"/><path d="M32 30 Q40 12 66 18 Q76 24 72 38 Q64 26 52 30 Q42 33 32 30Z" fill="${c}"/>`,
  wild: (c) => [[28, 30, 8], [36, 21, 8], [48, 17, 9], [60, 19, 8], [70, 27, 8], [74, 38, 6], [26, 40, 6]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('') +
    `<path d="M33 54 Q36 72 50 74 Q64 72 67 54 Q60 62 50 62 Q40 62 33 54Z" fill="${c}"/>`,
  bob: (c) => `<path d="M27 58 Q22 22 50 20 Q78 22 73 58 L66 58 Q68 34 56 28 Q46 34 34 34 Q32 44 34 58Z" fill="${c}"/>`,
};

const ACC = {
  headphones: () => `<path d="M24 76 Q50 92 76 76" stroke="#222" stroke-width="5" fill="none"/><rect x="18" y="70" width="10" height="12" rx="4" fill="#e74c3c"/><rect x="72" y="70" width="10" height="12" rx="4" fill="#e74c3c"/>`,
  glasses: () => `<g stroke="#333" stroke-width="1.6" fill="none"><circle cx="42" cy="45" r="6"/><circle cx="58" cy="45" r="6"/><path d="M48 45h4"/></g>`,
  lanyard: () => `<path d="M40 70 L48 92 M60 70 L52 92" stroke="#2f6fd6" stroke-width="3"/><rect x="44" y="88" width="12" height="9" rx="1.5" fill="#fff"/>`,
  earring: () => `<circle cx="29" cy="52" r="2.4" fill="#ddd" stroke="#888" stroke-width=".6"/>`,
  bowtie: () => `<path d="M42 72 L50 76 L42 80Z M58 72 L50 76 L58 80Z" fill="#1f4e8c"/><circle cx="50" cy="76" r="2" fill="#163a6b"/>`,
  pearls: () => Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.15 + 0.7 * i / 8); return `<circle cx="${50 - 15 * Math.cos(a)}" cy="${70 + 7 * Math.sin(a)}" r="1.9" fill="#f7f3e8"/>`; }).join(''),
};

const FACE = {
  calm: `<circle cx="42" cy="45" r="2.3" fill="#1b1b1b"/><circle cx="58" cy="45" r="2.3" fill="#1b1b1b"/>
    <path d="M43 57 Q50 61 57 57" stroke="#3b1f12" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  triumph: `<path d="M38 46 Q42 41 46 46 M54 46 Q58 41 62 46" stroke="#1b1b1b" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M41 55 Q50 66 59 55Z" fill="#5a1d14"/><path d="M43 56 Q50 58 57 56" stroke="#fff" stroke-width="2" fill="none"/>
    <circle cx="36" cy="53" r="3" fill="#ff6b6b" opacity=".35"/><circle cx="64" cy="53" r="3" fill="#ff6b6b" opacity=".35"/>`,
  panic: `<circle cx="42" cy="45" r="4.5" fill="#fff" stroke="#1b1b1b" stroke-width="1"/><circle cx="58" cy="45" r="4.5" fill="#fff" stroke="#1b1b1b" stroke-width="1"/>
    <circle cx="42" cy="46" r="1.6" fill="#1b1b1b"/><circle cx="58" cy="46" r="1.6" fill="#1b1b1b"/>
    <ellipse cx="50" cy="59" rx="4" ry="5" fill="#5a1d14"/>
    <path d="M71 34 Q74 40 71 43 Q68 40 71 34Z" fill="#7cc7ff"/><path d="M27 42 Q29 46 27 48 Q25 46 27 42Z" fill="#7cc7ff"/>`,
  tired: `<path d="M38 46 h8 M54 46 h8" stroke="#1b1b1b" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M38 49 Q42 51 46 49 M54 49 Q58 51 62 49" stroke="#6b4c7a" stroke-width="1.4" fill="none" opacity=".7"/>
    <path d="M43 59 Q46.5 57 50 59 Q53.5 61 57 59" stroke="#3b1f12" stroke-width="2" fill="none" stroke-linecap="round"/>`,
};

export function avatar(look, mood = 'calm') {
  const L = look;
  const beardInFront = L.hairStyle === 'wild';
  const hair = HAIR[L.hairStyle](L.hair);
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
    <rect width="100" height="100" fill="${L.bg}"/>
    <circle cx="80" cy="18" r="22" fill="#fff" opacity=".12"/>
    <path d="M12 100 Q12 72 50 69 Q88 72 88 100Z" fill="${L.outfit}"/>
    <path d="M44 62 h12 v10 q-6 4 -12 0Z" fill="${L.skin}"/>
    <path d="M42 70 L50 80 L58 70" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none"/>
    ${beardInFront ? '' : hair}
    <ellipse cx="50" cy="46" rx="20" ry="23" fill="${L.skin}"/>
    <ellipse cx="30" cy="48" rx="3" ry="5" fill="${L.skin}"/><ellipse cx="70" cy="48" rx="3" ry="5" fill="${L.skin}"/>
    ${beardInFront ? hair : ''}
    ${FACE[mood] || FACE.calm}
    ${ACC[L.acc] ? ACC[L.acc]() : ''}
  </svg>`;
}
