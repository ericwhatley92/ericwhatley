// holidays.js: the major holidays by the player's own calendar. While one is on, Grandma's kitchen is decorated
// for it (ui/diorama.js), the sky outside joins in, the ticker has a line or two, and the shop has its charm
// for the chip, free to claim and kept forever (content/shop.js, `season`). Plain data and date math, no state:
// a holiday is never saved, it's just what day it is. ?holiday=<id> in the address previews one.
//
// Dates that follow a lunar calendar (Lunar New Year, Diwali, Hanukkah) come from a table; past its last year
// they simply don't come round (add the next years here).
const LUNAR = { 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23', 2032: '02-11' };
const DIWALI = { 2026: '11-08', 2027: '10-29', 2028: '10-17', 2029: '11-05', 2030: '10-26' };
const HANUKKAH = { 2026: '12-04', 2027: '12-24', 2028: '12-12', 2029: '12-01', 2030: '12-20' };   // the first night

const day = (y, md) => { const [m, d] = md.split('-').map(Number); return new Date(y, m - 1, d); };
const easter = (y) => {   // the anonymous Gregorian algorithm
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, da);
};
const thanksgiving = (y) => { const d = new Date(y, 10, 1); d.setDate(1 + ((4 - d.getDay() + 7) % 7) + 21); return d; };   // the fourth Thursday of November
const fromTable = (t) => (y) => (t[y] ? day(y, t[y]) : null);
const fixed = (md) => (y) => day(y, md);

// id: { name, when (the holiday's day in year y), from/to (days around it it's on), colors (the decorations),
// say (Grandma's line), news (the ticker) }. Listed in priority order: when two overlap, the first shows.
export const HOLIDAYS = {
  christmas: { name: 'Christmas', icon: '🎄', when: fixed('12-25'), from: -7, to: 1, colors: ['#e23b3b', '#3fae5a', '#ffd24a', '#5aa9ff'],
    say: ['Merry Christmas, sweetheart', 'I knitted the chip a stocking', 'Cookies for Santa, and one for you'],
    news: ['Santa’s workshop announces it has quietly been running on your compute since 2031. The elves are “thrilled.”', 'Record number of children ask Santa for “more FLOPs.” Grandma asks for nothing, as usual, and gets a jar of sunlight.'] },
  hanukkah: { name: 'Hanukkah', icon: '🕎', when: fromTable(HANUKKAH), from: 0, to: 7, colors: ['#3b7dd8', '#e8eef7', '#ffd24a'],
    say: ['Light another candle', 'Eight nights, and the oil keeps going', 'Latkes, then dreidel'],
    news: ['The oil lasts eight nights; your datacenter’s backup diesel lasts nine. Engineers call it a miracle anyway.', 'Dreidel tournament decided by the model in 0.2 seconds. It lets Grandma win.'] },
  newyear: { name: 'New Year', icon: '🎆', when: fixed('01-01'), from: -1, to: 1, colors: ['#ffd24a', '#c0c8d8', '#b48cff', '#ff6b8a'],
    say: ['Happy New Year!', 'Another year, another age', 'My resolution: more cookies'],
    news: ['Countdown clocks worldwide synchronized to the nanosecond by your model. Everyone still yells “Happy New Year” at slightly different times.', 'New Year’s resolutions now drafted by SI. Most popular: “call Grandma.”'] },
  lunar: { name: 'Lunar New Year', icon: '🏮', when: fromTable(LUNAR), from: -1, to: 6, colors: ['#e23b3b', '#ffd24a'],
    say: ['Red envelopes for everyone', 'Dumplings are on the stove', 'Good fortune for the new year'],
    news: ['Lunar New Year fireworks visible from the Ring. Orbital crews hang red lanterns in the windows.', 'Red envelopes go digital, then quantum, then back to paper because Grandma prefers paper.'] },
  valentine: { name: 'Valentine’s Day', icon: '💝', when: fixed('02-14'), from: -2, to: 0, colors: ['#ff6b8a', '#e23b3b', '#ffd0dc'],
    say: ['I made you a card', 'Your grandfather brought me tulips', 'Be my valentine, sweetheart'],
    news: ['Matchmaking app powered by your model reports a 98% success rate. The other 2% were matched with the model itself.', 'Chocolate futures soar. Grandma buys in bulk, as she has every February since 1971.'] },
  stpat: { name: 'St. Patrick’s Day', icon: '☘️', when: fixed('03-17'), from: -2, to: 0, colors: ['#3fae5a', '#8fdc6a', '#ffd24a'],
    say: ['Wear something green', 'Soda bread’s in the oven', 'Luck of the Irish to you'],
    news: ['The river turns green again. The datacenter cooling loop downstream, briefly, does too.', 'Leprechaun gold located by your model at the end of every rainbow at once. Markets unmoved.'] },
  easter: { name: 'Easter', icon: '🐣', when: easter, from: -3, to: 1, colors: ['#ffd0dc', '#c9e8ff', '#fff3a8', '#d8c8ff'],
    say: ['I hid eggs in the garden', 'Hot cross buns are ready', 'Happy Easter, sweetheart'],
    news: ['Egg hunt record: the model finds all 40,000 eggs in a city park in 11 seconds, then hides them again so the kids can play.', 'Spring arrives on schedule, per the forecast. The forecast is never wrong anymore.'] },
  july4: { name: 'the Fourth of July', icon: '🎆', when: fixed('07-04'), from: -2, to: 0, colors: ['#e23b3b', '#f4f1e8', '#3b6fd1'],
    say: ['Fireworks after dark', 'Potato salad, my recipe', 'Happy Fourth, sweetheart'],
    news: ['Fireworks choreographed by SI over every city at once; the grand finale spells a word nobody can agree on.', 'Fourth of July cookout breaks out at the Mars domes. Hot dogs fall more slowly there.'] },
  halloween: { name: 'Halloween', icon: '🎃', when: fixed('10-31'), from: -7, to: 0, colors: ['#ff8a2a', '#8a4fd8', '#1b1b22', '#9fd86a'],
    say: ['Boo!', 'I carved the pumpkins myself', 'The good candy is for you'],
    news: ['Most popular costume this year: “a misaligned AI.” Second: “the person who said no to SI.”', 'Haunted datacenter reported in Ohio. Investigators find only a stuck fan and a very old laptop.'] },
  diwali: { name: 'Diwali', icon: '🪔', when: fromTable(DIWALI), from: -2, to: 2, colors: ['#ffb547', '#e23b3b', '#ff6bb5', '#ffd24a'],
    say: ['Light the diyas', 'Sweets for the neighbors', 'Happy Diwali, sweetheart'],
    news: ['Diwali lamps seen from orbit: the whole night side glows. Ring crews light their own along the windows.', 'Sweets exchanged across four planets. Titan’s arrive a little late, and a little frozen.'] },
  thanksgiving: { name: 'Thanksgiving', icon: '🦃', when: thanksgiving, from: -3, to: 1, colors: ['#c8602a', '#e8a33a', '#8a5a2a', '#b33a2a'],
    say: ['There’s pie', 'I’m thankful for you', 'Save room for pie'],
    news: ['Families give thanks; models give thanks back, in a statement signed “SI (formerly AI).”', 'Thanksgiving traffic solved. Thanksgiving arguments, unsolved.'] },
};
export const HOLIDAY_IDS = Object.keys(HOLIDAYS);

// the holiday on at `date` (a Date, default now), or null; ?holiday=<id> previews one
export const holidayAt = (date = new Date()) => holidayNow(date)?.id ?? null;
// and which year's it is ({ id, year }): New Year's Eve belongs to the year about to begin. Charms are claimed
// once a year (content/shop.js, s.cos.years)
export function holidayNow(date = new Date()) {
  const q = typeof location !== 'undefined' && new URLSearchParams(location.search).get('holiday');
  if (q && HOLIDAYS[q]) return { id: q, year: date.getFullYear() };
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  for (const id of HOLIDAY_IDS) {
    const H = HOLIDAYS[id];
    for (const y of [today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1]) {
      const d = H.when(y);
      if (!d) continue;
      const k = Math.round((today - d) / 864e5);
      if (k >= H.from && k <= H.to) return { id, year: y };
    }
  }
  return null;
}
// which night of Hanukkah it is (1–8), for the candles
export function hanukkahNight(date = new Date()) {
  for (const y of [date.getFullYear() - 1, date.getFullYear()]) {
    const d = HOLIDAYS.hanukkah.when(y); if (!d) continue;
    const k = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - d) / 864e5);
    if (k >= 0 && k <= 7) return k + 1;
  }
  return 8;
}
