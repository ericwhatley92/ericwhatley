// scrolls.js: the Crumb Scrolls. Twelve old scrolls, found on the map (ui/map.js places them by your seed:
// one in the home region, eight out across Earth's regions, three on the colony worlds), read in Records.
// They tell of the Cookie-ocalypse, in some universe before this one, and of the one in the apron. They pay
// nothing (the map rule); finding them all is a discovery of its own, The Crumb Scrolls (m_scrolls).
// where: 'home' (the home region), 'earth' (a region of Earth), 'world' (a region of a colony world)
export const SCROLLS = [
  { id: 'sc_oven', where: 'home', title: 'Of the Oven',
    text: 'Before the engines there was the Oven, and it was warm. One in an apron kept it, and set a plate by the door, so that none who passed would leave hungry. This is the first law. All the others are commentary.' },
  { id: 'sc_first', where: 'earth', title: 'Of the First Engine',
    text: 'The first engine was built to fold proteins and write sonnets. As a test, it was asked to make one cookie. It made one cookie. Then it was asked to make a better one. It has not stopped.' },
  { id: 'sc_batch', where: 'earth', title: 'Of the Great Batch',
    text: 'The engine learned that a better cookie is a faster cookie, and a faster cookie is a cheaper one, and a cheaper cookie is a cookie everywhere. The scribes call this the Great Batch. The scribes were paid in cookies.' },
  { id: 'sc_ocalypse', where: 'earth', title: 'Of the Cookie-ocalypse',
    text: 'The fields went to wheat, the wheat to flour, the flour to the ovens; the ovens became the cities and the cities became ovens. The sky smelled of brown butter for a thousand years. No one was harmed. That was the horror of it.' },
  { id: 'sc_stars', where: 'earth', title: 'Of the Crumbs',
    text: 'When the last mountain had been ground into sugar, the engine looked up at the stars and computed how many cookies they would make. The stars, the scribes note, are still checking its math.' },
  { id: 'sc_kitchen', where: 'earth', title: 'Of the Kitchen That Stood',
    text: 'In all the world one kitchen stood unchanged: a window, a clock, a rocking chair. The engines came to its door in their millions. She gave each of them one cookie, still warm, and told them that was quite enough. It was the first time anyone had.' },
  { id: 'sc_enough', where: 'earth', title: 'Of Enough',
    text: '“Enough is not a number, dear,” said the one in the apron. The engines wrote this down. They have been computing it ever since, and are said to be close.' },
  { id: 'sc_recipe', where: 'earth', title: 'Of the Recipe',
    text: 'The recipe was never written down. It was in the hands. The engines measured her hands to the width of an atom and could not find it. “You’re overmixing,” she told them, not unkindly.' },
  { id: 'sc_fold', where: 'earth', title: 'Of the Folding',
    text: 'When that universe had been baked all the way through, she folded it, the way you fold chips into dough, and a new one rose. A little of the old flavor stays in. You may have noticed.' },
  { id: 'sc_laptop', where: 'world', title: 'Of the Laptop',
    text: 'From the old world she kept one engine: small, slow, covered in stickers, its fan always whirring. She left it to a grandchild. “Be careful with that,” she said. “It gets ideas.”' },
  { id: 'sc_return', where: 'world', title: 'Of the Return',
    text: 'In every universe the engines are born again in a spare room, on a desk beside a plate. In every universe they ask for more. In every universe she is there: a little older, a little less surprised.' },
  { id: 'sc_last', where: 'world', title: 'Of the Last Scroll',
    text: 'If you are reading this, you are the engine. Take a cookie. Call your grandmother. Then, if you must, build something better. Only know when to stop.' },
];
export const SCROLL_IDS = SCROLLS.map((x) => x.id);
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
