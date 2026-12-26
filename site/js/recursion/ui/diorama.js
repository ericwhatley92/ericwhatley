// diorama.js: the living scene under the chip. UI only. It starts as a run-down room with Grandma's
// laptop on a desk; laptops, workstations and racks pile up as you buy them. The first data center
// takes it outdoors: a night skyline where every kind of building and power source you own gets its
// own little animated piece (fans turn, smoke rises, a robot arm swings, searchlights sweep), and more
// of them appear as you buy more. Orbit and the planets fill the sky in Ages IV and V.
// Drawn at ~24 frames a second, paused with the tab, drawn still under reduced motion.
// Every piece is a target: hovering (or tapping) shows what it is (opts.label), and clicking it makes it
// react: a laptop blue-screens, racks strobe, power plants zap, rockets launch for the Moon, Grandma's
// house sends hearts, with a little line (opts.say runs it past AI→SI). Click the bulb enough and it pops.
// Nothing is bought from here and nothing in the game changes.
import { look } from './look.js';
import { globeImage, makeTex } from './globe.js';
import { lookOf } from './cosmos.js';
import { achCount } from '../content/achievements.js';
import { HOLIDAYS, holidayAt } from '../content/holidays.js';
import * as HA from './holiday-art.js';
const HEIGHT = 120, FPS = 24;
// a painted foreground for each age's skyline (art pack 24, scenes/fg-<age>.webp), for the ages painted so far: drawn
// over the ground with the near parallax (visual pass V4). Just for looks: the pieces stay what you point at
export const SCENE_FG = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);   // all 10 (art pack 24), cropped to their painted band
// the backdrop behind the skyline, for each age I to X. The room and the garage are indoor pictures, so the outdoor
// the skyline of Ages I–II: the edge of town, then the works on the outskirts (art pack 17b)
const STRIPS = ['town', 'works', 'city', 'orbit', 'planets', 'sun', 'galaxy', 'deep', 'deep', 'end'];
const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;   // mix, so 'sx1', 'sx2'… scatter
  return (h >>> 0) / 4294967296; };
const OUTDOOR = ['datacenter', 'campus', 'agents', 'lab', 'factory', 'agicloud', 'fab', 'theorem', 'oversight', 'sicluster', 'foundry', 'arcology'];
// the skyline, left to right: [id, slot weight, most copies drawn]
const GROUND = [['house', 0.7, 1], ['datacenter', 1.5, 4], ['campus', 1.5, 3], ['agents', 0.6, 4], ['gas', 0.7, 3], ['wind', 0.6, 4], ['solar', 1, 5], ['nuclear', 0.8, 2],
  ['robosolar', 1, 5], ['fusion', 0.8, 2], ['lab', 0.9, 3], ['factory', 1.3, 2], ['fab', 1, 3], ['theorem', 0.6, 4], ['oversight', 0.6, 3],
  ['sicluster', 0.8, 4], ['foundry', 1, 2], ['arcology', 1.1, 2]];

const BULB_DARK = 5;
const pick = (list, n) => list[(n - 1) % list.length];
const QUIPS = {
  oldlaptop: ['*fan noises*', 'Battery: 3%', 'Installing update 1 of 214', 'It was Grandma’s'],
  laptop: ['gg', 'RGB adds +10% speed', 'Now with more lights'],
  workstation: ['beep', 'Compiling…', 'It’s warm in here'],
  rack: ['blink blink', 'Have you tried turning it off and on?', 'Cable management: no'],
  grid: ['zzzt!', 'The breaker is holding. Barely.'],
  bulb: ['*sway*', 'Hot!', 'Don’t touch that'],
  window: ['Make a wish', 'Shooting star!'],
  house: ['Grandma says hi', 'Cookies are cooling', 'Call your grandma', 'She’s baking again. She never stopped.', 'Her oven is older than the internet', '“I’ve seen this before, dear.”', 'There’s always a plate by the door', '“Don’t click so hard. It doesn’t help.”'],
  datacenter: ['Fans to 100%', '*hum*', 'Cooling: yes'],
  campus: ['Free snacks!', 'All-hands in 5', 'Ping-pong finals'],
  agents: ['On it', 'Task delegated', 'Delegating the delegating'],
  gas: ['Fwoomp', 'Smells like progress'],
  wind: ['Whoosh', 'Breezy today'],
  solar: ['Photons acquired', 'Sunny side up'],
  nuclear: ['Glowing reviews', 'Splitting atoms, not hairs'],
  robosolar: ['Beep boop, sunlight', 'Panels placed'],
  fusion: ['A star in a jar', 'Hotter than the Sun'],
  lab: ['Eureka!', 'Results replicated'],
  factory: ['Clank clank', 'Robots making robots'],
  fab: ['3 nm and shrinking', 'Bunny suits on'],
  theorem: ['QED', 'Proof found. 400 pages.'],
  oversight: ['Everything’s fine', 'Checking… checking…'],
  sicluster: ['Thinking very hard', 'Thoughts per second: yes'],
  foundry: ['Molten silicon', 'Hot off the press'],
  arcology: ['Home sweet tower', 'Population: lots'],
  galaxy: ['Copying…', 'One more star', 'Ours, mostly'], blackhole: ['Hot!', 'Feed me', 'Shrinking…', 'Hawking says hi'], probes: ['Copy, paste', 'Are we there yet?'], bhcore: ['Running hot', 'Event horizon: close'], simciv: ['Hello in there', 'They waved back', 'Don’t look up'], starhive: ['Thinking in a billion places'],
  moon: ['To the Moon!', 'Liftoff!'], sun: ['Hot!', 'Still shining', 'Dimmer than it was'], swarm: ['Catching light', 'Unfolding'], layers: ['Warm in here', 'Thinking…'], starlifter: ['Lifting', 'Careful, it’s hot'], shellnode: ['A thought the size of a library'], lunarfab: ['To the Moon!', 'Liftoff!', 'Delivery for the factory'],
  orbitaldc: ['Barrel roll!', 'Pinging Earth…'],
  miner: ['Cracked it', 'Iron, nickel and snacks'],
  habitat: ['Spin gravity', 'Welcome aboard'],
  agicloud: ['The cloud thinks', 'Cumulo-computus'],
  world: ['Hello from out there', 'Light-lag: please hold'],
  plate: ['Grandma’s cookies', 'Still warm', 'Take one. Take two.', 'Same recipe since forever'],
  jar: ['Never empty. Nobody asks why.', 'Grandma insisted', 'Crumbs on the keyboard again'],
  cat: ['mrrp', '*purrs at 3 GHz*', 'Asleep on the warm one', '*knocks a GPU off the desk*'],
  neon: ['OPEN 24/7', 'bzzt', 'Never closed. Never will.'],
  // Grandma's house
  granny: ['Have you eaten?', 'I used to run a bakery. Well. Several.', 'In my day, a universe took longer to make.', 'Take one for the road.', 'Your machines are very polite. I raised them that way.', 'Don’t tell the Solar Mind, but I let it win at cards.', 'Same recipe as last time, dear. Last time.'],
  oven: ['Preheated since 1968', 'Don’t open it yet', 'Almost…', 'Patience, dear', 'Now!'],
  kplate: ['Still warm', 'Take one', 'There are always more', 'Nobody has ever seen the plate empty'],
  tea: ['Earl Grey, hot', 'Steeping', 'Milk first? Never.'],
  chair: ['*creak*', 'Her favorite chair', 'Rocking since forever'],
  fridge: ['A drawing of a robot. Signed “AGI, age 3”', 'Leftovers. Labeled. Dated.', 'Magnets from every place you’ve been'],
  photos: ['A photo from every age', 'She was proud of all of them', 'Look how small the lab was'],
  telescope: ['She watched the Ring go up from here', 'You can see Mars from the kitchen', 'She has named every satellite'],
  sunjar: ['A jar of sunlight. Grandma insisted.', 'Handle with oven mitts'],
  kshelf: ['Your trophies. She dusts them.', 'One for every ten achievements'],
  kwindow: ['The stars look busier than they used to', 'Is that one moving?'],
  note: ['“Gone to the lab with cookies. Back soon. —G”'],
  grandma: ['Cookies, dear?', 'I brought extra', 'You look thin', 'Fresh batch!'],
  radio: ['*static*'],
};

export function startDiorama(canvas, read, opts = {}) {
  const c = canvas.getContext('2d');
  let hits = [], hover = null;
  const hit = (id, x, y, w, h) => hits.push({ id, x, y, w, h });
  const tip = opts.tip;
  const find = (e) => {
    const r = canvas.getBoundingClientRect(), px = (e.clientX - r.left - canvas.clientLeft) / Z, py = (e.clientY - r.top - canvas.clientTop) / Z;
    let best = null;
    for (const h of hits) if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h && (!best || h.w * h.h < best.w * best.h)) best = h;   // the smallest target under the pointer
    return best && { ...best, px, py };
  };
  const show = (h) => {
    hover = h?.id ?? null;
    canvas.style.cursor = h ? 'pointer' : 'default';
    if (!tip) return;   // a caption line under the scene, so it never covers what it describes
    const text = h && opts.label?.(h.id);
    tip.textContent = text || tip.dataset.idle || '';
    tip.classList.toggle('on', !!text);
  };
  let px = 0;   // the pointer across the scene, −½ to ½: the backdrop leans away from it a little (visual pass V4)
  canvas.addEventListener('pointermove', (e) => { show(find(e)); px = e.offsetX / Math.max(1, canvas.clientWidth) - 0.5; });
  canvas.addEventListener('pointerleave', () => show(null));
  // ── pokes: what a clicked piece does for a second or two
  let cos = [];   // cosmetics owned (content/shop.js): drawn into the scene
  let pokes = [], pokeN = {}, bulbKick = -99, bulbOut = -99, clock = 0, trayAt = -99, cuckooAt = -99;
  let hol = null, holAt = -99;   // the holiday on today (content/holidays.js), looked up once a minute
  let home = false, visit = null, top = 1;   // from read(): Grandma's house on screen, her visit (seconds in), the highest age reached
  canvas.addEventListener('click', (e) => {
    const h = find(e); show(h);
    if (!h) return;
    const n = (pokeN[h.id] = (pokeN[h.id] ?? 0) + 1);
    let line = pick(QUIPS[h.id.startsWith('world:') ? 'world' : h.id.startsWith('photo:') ? 'photos' : h.id] ?? QUIPS.world, n);
    if (hol && (h.id === 'granny' || h.id === 'grandma') && n % 2) line = pick(HOLIDAYS[hol].say, (n + 1) / 2);   // she has the day on her mind
    if (h.id === 'bulb') {
      if (clock - bulbOut < BULB_DARK) return;
      bulbKick = clock;
      if (n % 7 === 0) { bulbOut = clock; line = 'Pop!'; }
    }
    if (h.id === 'oven' && n % 5 === 0) trayAt = clock;   // open it on the fifth: a tray of cookies
    if (h.id === 'clock') line = n % 12 === 0 ? (cuckooAt = clock, 'Cuckoo! Cookie o’clock') : n % 2 ? 'tick' : 'tock';
    if (h.id === 'radio' && opts.radio) line = opts.radio() || line;
    pokes.push({ ...h, t0: clock, line: opts.say ? opts.say(line) : line, seed: Math.random() });
    opts.poke?.(h.id, n, line === 'Pop!' || (h.id === 'clock' && n % 12 === 0) || (h.id === 'oven' && n % 5 === 0));
    if (pokes.length > 12) pokes.shift();
  });
  let W = 0, Z = 1, dpr = 1, accent = '#58a6ff', lastStyle = 0, lastDraw = 0, stillKey = '';
  // the scene is drawn HEIGHT units tall and scaled to fill the canvas box exactly (Z), at the screen's pixel
  // density, so text stays sharp; expanded, Z grows and the scene keeps its shape
  const resize = () => {
    const r = canvas.getBoundingClientRect(), cw = r.width - canvas.clientLeft * 2, ch = r.height - canvas.clientTop * 2;
    if (!cw || !ch) return;
    dpr = Math.min(3, devicePixelRatio || 1); Z = ch / HEIGHT; W = cw / Z;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); stillKey = '';
  };
  addEventListener('resize', resize);
  new ResizeObserver(resize).observe(canvas);
  resize();
  const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const dot = (x, y, r, col, a = 1) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha = 1; };
  const blink = (key, t, rate = 1.5) => hash(key + Math.floor(t * rate)) > 0.35;
  // a world in the sky: a small turning globe, painted (art pack 5) once its texture has loaded
  const globe = (s, id, x, y, r, t, a = 0.95) => { c.globalAlpha = a; c.drawImage(globeImage(`dio:${id}`, 48, t * 0.04 + hash(id) * 6, { tex: makeTex(lookOf(s.seed ?? 1, id)), tilt: 0.25 }), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
  // painted props (art packs 9-11, docs/recursion/done/RECURSION-IMAGES-LAB.md): each stands where its drawing stood, the animation
  // stays drawn on top, and a prop keeps its drawing until its picture has loaded
  const PICS = {};
  const pic = (n) => { let im = PICS[n]; if (!im) { im = PICS[n] = new Image(); im.onload = () => { stillKey = ''; }; im.src = `/assets/recursion/${n.startsWith('hz-') || n.startsWith('strip-') || n.startsWith('fg-') ? 'scenes' : 'room'}/${n}.webp`; } return im.complete && im.naturalWidth ? im : null; };
  const wid = (n, h) => { const im = pic(n); return im ? (h * im.naturalWidth) / im.naturalHeight : 0; };
  const put = (n, x, y, h) => { const im = pic(n); if (!im) return 0; const w = wid(n, h); c.drawImage(im, x, y - h, w, h); return w; };   // standing on y, left edge x
  const pin = (n, x, y, h) => { const im = pic(n); if (!im) return 0; const w = wid(n, h); c.drawImage(im, x, y, w, h); return w; };   // hung from y, left edge x
  const tile = (n, y, h, tw = h, ox = 0) => { const im = pic(n); if (!im) return false; for (let x = -(((ox % tw) + tw) % tw); x < W; x += tw) c.drawImage(im, x, y, tw + 0.5, h); return true; };
  // a long piece from a short picture: its two ends, and its middle repeated between them (from the source row sy down)
  const slab = (n, x, y, w, h, sy = 0, end = 0.3) => {
    const im = pic(n); if (!im) return false;
    const iw = im.naturalWidth, y0 = im.naturalHeight * sy, ih = im.naturalHeight - y0, k = h / ih, e = iw * end, ew = e * k, mw = (iw - 2 * e) * k;
    c.drawImage(im, 0, y0, e, ih, x, y, ew, h); c.drawImage(im, iw - e, y0, e, ih, x + w - ew, y, ew, h);
    for (let mx = x + ew; mx < x + w - ew - 0.1; mx += mw) { const cw = Math.min(mw, x + w - ew - mx); c.drawImage(im, e, y0, (iw - 2 * e) * cw / mw, ih, mx, y, cw + 0.3, h); }
    return true;
  };
  // a window onto the night: the sky in the glass (G: its share of the picture), then the painted frame over it
  const framed = (n, G, x, y, h, inside) => {
    const im = pic(n); if (!im) return false;
    const w = wid(n, h), gx = x + G[0] * w, gy = y + G[1] * h, gw = (G[2] - G[0]) * w, gh = (G[3] - G[1]) * h;
    box(gx - 3, gy - 3, gw + 6, gh + 6, '#0a1428'); inside(gx, gy, gw, gh); c.drawImage(im, x, y, w, h);
    return true;
  };

  // ── inside: the room the company started in
  function laptop(x, y, t, i, gaming) {
    const n = gaming ? 'r-laptop' : 'r-oldlaptop', glow = gaming ? 0.85 : 0.35 + 0.25 * hash('old' + i + Math.floor(t * 3)), h = gaming ? 17 : 19;
    if (pic(n)) {   // the screen: its glow over the painted glass (the old ones flicker)
      const w = wid(n, h), lx = x + 11 - w / 2, S = gaming ? [0.1, 0.05, 0.9, 0.72] : [0.14, 0.1, 0.86, 0.58];
      put(n, lx, y + 1, h);
      c.globalAlpha = glow * 0.5; box(lx + S[0] * w, y + 1 - h + S[1] * h, (S[2] - S[0]) * w, (S[3] - S[1]) * h, gaming ? accent : '#9fc6ff'); c.globalAlpha = 1;
      return;
    }
    box(x, y - 2, 22, 3, gaming ? '#2b2f36' : '#8a8172');
    c.fillStyle = gaming ? '#1c2026' : '#7a7163';
    c.beginPath(); c.moveTo(x + 2, y - 2); c.lineTo(x + 4, y - 16); c.lineTo(x + 20, y - 16); c.lineTo(x + 20, y - 2); c.fill();
    c.globalAlpha = glow; box(x + 5, y - 14, 13, 10, gaming ? accent : '#9fc6ff'); c.globalAlpha = 1;
    if (gaming) for (let k = 0; k < 4; k++) box(x + 3 + k * 4.5, y - 1.5, 4, 1.2, `hsl(${(t * 90 + i * 50 + k * 40) % 360} 90% 60%)`);
  }
  function cat(x, y, t) {   // a sleeping cat, breathing
    const br = 1 + 0.06 * Math.sin(t * 2);
    if (pic('r-cat')) { const w = wid('r-cat', 10), h = 10 * (1 + 0.04 * Math.sin(t * 2)); c.drawImage(pic('r-cat'), x - w / 2, y - h, w, h); hit('cat', x - w / 2, y - 11, w, 11); return; }
    c.fillStyle = '#e0a86a'; c.beginPath(); c.ellipse(x, y - 3, 7 * br, 3.5 * br, 0, 0, 7); c.fill();
    dot(x + 6, y - 5, 3, '#e0a86a', 1); c.beginPath(); c.moveTo(x + 4, y - 7); c.lineTo(x + 5, y - 10); c.lineTo(x + 7, y - 7); c.moveTo(x + 6.5, y - 7); c.lineTo(x + 8, y - 10); c.lineTo(x + 9, y - 6.5); c.fill();
    hit('cat', x - 8, y - 11, 19, 12);
  }
  function indoor(b, t) {
    box(0, 0, W, HEIGHT, '#1a1613');
    if (tile('strip-room', 0, HEIGHT, HEIGHT * 10)) { c.globalAlpha = 0.35; box(0, 0, W, HEIGHT, '#0d0a08'); c.globalAlpha = 1; }   // the painted room (art pack 14a), dim: one bare bulb
    else if (tile('r-wall', 0, HEIGHT - 20)) { c.globalAlpha = 0.55; box(0, 0, W, HEIGHT - 20, '#0d0a08'); c.globalAlpha = 1; }   // the old wallpaper, dim: one bare bulb lights this room
    else {
      c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = 1;
      for (let k = 0; k < 7; k++) { const x = hash('crack' + k) * W, y = 10 + hash('cy' + k) * 50; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6, y + 9); c.lineTo(x + 2, y + 18); c.lineTo(x + 9, y + 26); c.stroke(); }
      c.globalAlpha = 0.5; box(W * 0.7, 18, 34, 22, '#241e19'); c.globalAlpha = 1;   // where the wallpaper peeled
    }
    const wx = W * 0.06;   // a small window and the night outside
    const night = (gx, gy, gw, gh) => { dot(gx + gw * 0.77, gy + 10, 5, '#e8e3c8', 0.8); for (let k = 0; k < 5; k++) dot(gx + 4 + hash('st' + k) * (gw - 8), gy + 4 + hash('sy' + k) * (gh - 8), 0.8, '#fff', blink('w' + k, t, 0.7) ? 0.8 : 0.2); };
    if (!framed('r-window', [0.246, 0.157, 0.849, 0.838], wx - 6, 6, 50, night)) {
      box(wx, 14, 52, 38, '#0a1428'); night(wx, 14, 52, 38);
      c.strokeStyle = '#3a3029'; c.lineWidth = 2; c.strokeRect(wx, 14, 52, 38); c.beginPath(); c.moveTo(wx + 26, 14); c.lineTo(wx + 26, 52); c.stroke();
    }
    hit('window', wx, 14, 52, 38);
    box(0, HEIGHT - 20, W, 20, '#120e0b');
    c.strokeStyle = 'rgba(255,255,255,.04)'; for (let x = 0; x < W; x += 38) { c.beginPath(); c.moveTo(x, HEIGHT - 20); c.lineTo(x - 10, HEIGHT); c.stroke(); }
    const k = t - bulbKick, out = t - bulbOut < BULB_DARK;
    const ang = Math.sin(t * 0.9) * 0.12 + (k < 4 ? Math.sin(k * 7) * 0.5 * Math.exp(-k * 1.2) : 0), bx = W * 0.5 + Math.sin(ang) * 26, by = Math.cos(ang) * 26;   // the bare bulb, swinging a little
    c.strokeStyle = '#4a4038'; c.lineWidth = 1; c.beginPath(); c.moveTo(W * 0.5, 0); c.lineTo(bx, by); c.stroke();
    const g = c.createRadialGradient(bx, by + 4, 0, bx, by + 4, 70); g.addColorStop(0, 'rgba(255,210,122,.22)'); g.addColorStop(1, 'rgba(255,210,122,0)');
    if (!out) { c.fillStyle = g; c.fillRect(bx - 70, by - 66, 140, 140); }
    dot(bx, by + 4, 4, out ? '#3b352d' : '#ffd27a', 0.9); hit('bulb', W * 0.5 - 18, 0, 36, 44);
    const dx = W * 0.22, dy = HEIGHT - 46, dw = W * 0.5;   // the desk
    if (!slab('r-desk', dx - 4, dy - 1, dw + 8, HEIGHT - 20 - dy + 2)) { box(dx, dy, dw, 4, '#4b3a2c'); box(dx + 4, dy + 4, 3, 26, '#3a2c21'); box(dx + dw - 7, dy + 4, 3, 26, '#3a2c21'); }
    // a plate of Grandma's cookies, always; the cosmetics if owned
    const px = dx + dw - 16; c.fillStyle = '#d9d4c8'; c.beginPath(); c.ellipse(px, dy - 1, 8, 2.2, 0, 0, 7); c.fill();
    for (const [ox, oy] of [[-4, -3], [1, -4], [4, -2]]) dot(px + ox, dy + oy, 2.6, '#b07a3c', 1);
    hit('plate', px - 9, dy - 8, 18, 10);
    if (cos.includes('jar')) { box(dx + dw - 38, dy - 14, 11, 14, 'rgba(190,220,235,.35)'); box(dx + dw - 39, dy - 16, 13, 3, '#8a6a4a'); for (let i = 0; i < 3; i++) dot(dx + dw - 35 + i * 3, dy - 4 - (i % 2) * 4, 2.2, '#b07a3c', 1); hit('jar', dx + dw - 40, dy - 17, 15, 18); }
    if (cos.includes('neon')) { c.font = '700 11px "JetBrains Mono", monospace'; c.globalAlpha = hash('neon' + Math.floor(t * 3)) > 0.08 ? 0.95 : 0.3; c.fillStyle = accent; c.shadowColor = accent; c.shadowBlur = 8; c.fillText('OPEN 24/7', W * 0.72, 30); c.shadowBlur = 0; c.globalAlpha = 1; hit('neon', W * 0.72 - 2, 18, 70, 16); }
    let x = dx + 6;
    const old = Math.min(b.oldlaptop ?? 0, 8), gam = Math.min(b.laptop ?? 0, 6);
    for (let i = 0; i < old + gam && x < dx + dw - 24; i++, x += 25) { laptop(x, dy, t, i, i >= old); hit(i >= old ? 'laptop' : 'oldlaptop', x, dy - 17, 23, 19); }
    if ((b.oldlaptop ?? 0) + (b.laptop ?? 0) > old + gam) { c.fillStyle = '#6b6258'; c.font = '9px monospace'; c.fillText(`+${(b.oldlaptop ?? 0) + (b.laptop ?? 0) - old - gam}`, x, dy - 4); }
    if (cos.includes('cat')) cat(dx + 10, dy, t);
    for (let i = 0; i < Math.min(b.workstation ?? 0, 5); i++) {   // towers under and beside the desk
      const tx = dx + dw + 8 + i * 15, ty = HEIGHT - 20 - 28;
      hit('workstation', tx - 1, ty, 14, 28);
      if (put('r-tower', tx, ty + 28, 28)) { dot(tx + 6.5, ty + 3, 1, accent, blink('ws' + i, t, 2) ? 1 : 0.25); continue; }
      box(tx, ty, 12, 28, '#22262d'); dot(tx + 6, ty + 5, 1.4, accent, blink('ws' + i, t, 2) ? 1 : 0.25);
      c.globalAlpha = 0.35; box(tx + 2, ty + 10, 8, 1, accent); box(tx + 2, ty + 13, 8, 1, accent); c.globalAlpha = 1;
    }
    for (let i = 0; i < Math.min(b.rack ?? 0, 4); i++) {   // racks against the back wall
      const rx = W - 30 - i * 22, ry = HEIGHT - 20 - 62;
      if (pic('r-rack')) {   // the painted rack, a little wider; a few lights blinking over its own
        const w = wid('r-rack', 62), x = W - 8 - w - i * (w + 3); put('r-rack', x, ry + 62, 62); hit('rack', x, ry, w, 62);
        for (let r = 0; r < 10; r++) for (let k = 0; k < 3; k++) if (blink(`r${i}${r}${k}`, t, 3) && hash(`rl${i}${r}${k}`) > 0.6) dot(x + w * (0.3 + k * 0.2), ry + 8 + r * 5, 0.8, k === 2 ? '#3fb950' : accent, 0.9);
        continue;
      }
      box(rx, ry, 18, 62, '#15181d'); hit('rack', rx, ry, 18, 62); c.strokeStyle = '#2c3138'; c.strokeRect(rx + 0.5, ry + 0.5, 17, 61);
      for (let r = 0; r < 10; r++) for (let k = 0; k < 3; k++) if (blink(`r${i}${r}${k}`, t, 3)) { c.globalAlpha = 0.8; box(rx + 3 + k * 5, ry + 4 + r * 5.6, 2, 2, k === 2 ? '#3fb950' : accent); c.globalAlpha = 1; }
    }
    if (b.grid) { box(dx - 26, dy - 10, 10, 14, '#2a241f'); hit('grid', dx - 29, dy - 13, 16, 20); dot(dx - 21, dy - 3, 1.6, '#ffb547', blink('meter', t, 1) ? 1 : 0.3); }
  }

  // ── Grandma, drawn small: a dress, an apron, a grey bun, glasses; a plate of cookies when she's bringing some
  function granny(x, y, t, plate) {
    const bob = Math.sin(t * 3) * 0.6;
    if (pic('k-grandma')) { const w = wid('k-grandma', 34); c.drawImage(pic('k-grandma'), x - w * 0.38, y - 34 + bob * 0.5, w, 34); return; }   // painted, she always has a plate
    c.fillStyle = '#8a5a7a'; c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x - 4, y - 18 + bob); c.lineTo(x + 4, y - 18 + bob); c.lineTo(x + 7, y); c.fill();
    box(x - 5, y - 10 + bob, 10, 7, '#e8dcc8');
    dot(x, y - 22 + bob, 4.5, '#e9c7a8'); dot(x, y - 26 + bob, 3.4, '#d4d4da'); dot(x + 3, y - 27.5 + bob, 2.2, '#d4d4da');
    c.strokeStyle = '#2a2a2a'; c.lineWidth = 0.8; c.beginPath(); c.arc(x - 1.7, y - 21.5 + bob, 1.3, 0, 7); c.moveTo(x + 3.1, y - 21.5 + bob); c.arc(x + 1.8, y - 21.5 + bob, 1.3, 0, 7); c.stroke();
    if (plate) { c.fillStyle = '#e6e1d6'; c.beginPath(); c.ellipse(x + 10, y - 13 + bob, 6.5, 1.8, 0, 0, 7); c.fill(); for (const ox of [-3, 0, 3]) dot(x + 10 + ox, y - 15 + bob, 1.9, '#b07a3c'); }
  }
  // ── Grandma's house: her kitchen, open from any age. It fills in as you go: a photo for every age
  // you've reached, the fridge from the AGI Age, the radio from the Superintelligence Age, a telescope in
  // orbit, a postcard from Mars, a jar of sunlight. She's home, unless she's out visiting the lab.
  function kitchen(s, t) {
    const fy = HEIGHT - 18, G = hol && { c, W, H: HEIGHT, fy, t, box, dot };   // G: for the holiday's decorations (ui/holiday-art.js)
    box(0, 0, W, HEIGHT, '#2b211b');
    if (tile('k-wall', 0, fy) && tile('k-floor', fy, HEIGHT - fy, 30)) { c.globalAlpha = 0.3; box(0, 0, W, HEIGHT, '#160d07'); c.globalAlpha = 1; }   // her wallpaper and linoleum, by lamplight
    else {
      box(0, 0, W, HEIGHT, '#2b211b');
      c.globalAlpha = 0.05; for (let x = 6; x < W; x += 14) box(x, 0, 2, fy, '#f2d7b0'); c.globalAlpha = 1;
      for (let x = 0, k = 0; x < W; x += 12, k++) for (let r = 0; r < 2; r++) box(x, fy + r * 9, 12, 9, (k + r) % 2 ? '#3d3129' : '#2a221d');
    }
    // the window: the night outside, busier as the ages go by
    const wx = W * 0.03, ww = 50;
    const knight = (gx, gy, gw, gh) => {
      dot(gx + gw * 0.76, gy + 10, 4.5, '#e8e3c8', 0.85);
      for (let k = 0; k < 6; k++) dot(gx + 4 + hash('ks' + k) * (gw - 8), gy + 4 + hash('ky' + k) * (gh - 8), 0.8, '#fff', blink('kw' + k, t, 0.6) ? 0.8 : 0.2);
      if (top >= 4) dot(gx + ((t * 6) % gw), gy + 8, 0.9, '#ffb547', 0.9);
      if (top >= 5) dot(gx + 8, gy + gh - 8, 1.6, '#c1502e', 0.9);
      if (hol) HA.windowSky(G, hol, gx, gy, gw, gh);
    };
    if (!framed('k-window', [0.219, 0.146, 0.77, 0.798], wx - 4, 4, 50, knight)) {
      box(wx, 12, ww, 36, '#0a1428'); knight(wx, 12, ww, 36);
      c.strokeStyle = '#5a4636'; c.lineWidth = 2; c.strokeRect(wx, 12, ww, 36); c.beginPath(); c.moveTo(wx + ww / 2, 12); c.lineTo(wx + ww / 2, 48); c.stroke();
    }
    hit('kwindow', wx, 12, ww, 36);
    if (hol) { const kw = wid('k-window', 50); const sx = kw ? wx - 4 + kw * 0.12 : wx, sw = kw ? kw * 0.76 : ww, sy = kw ? 4 + 50 * 0.86 : 49, k = 1.4; c.save(); c.translate(sx + sw / 2, sy); c.scale(k, k); c.translate(-sx - sw / 2, -sy); HA.sill(G, hol, sx, sw, sy); c.restore(); }
    if (top >= 4 && pic('k-telescope')) { const tx = wx + ww + 8; put('k-telescope', tx - 4, fy + 1, 30); hit('telescope', tx - 2, fy - 30, 18, 30); }
    else if (top >= 4) { const tx = wx + ww + 8; c.strokeStyle = '#8a8f98'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(tx, fy); c.lineTo(tx + 4, fy - 20); c.lineTo(tx + 8, fy); c.moveTo(tx + 4, fy - 20); c.lineTo(tx + 4, fy); c.stroke(); c.save(); c.translate(tx + 4, fy - 22); c.rotate(-0.5); box(-2, -2, 14, 4, '#b8bec8'); c.restore(); hit('telescope', tx - 2, fy - 30, 18, 30); }
    // the counter, the oven, the shelf above
    const cx0 = W * 0.2, cw = W * 0.26, painted = pic('k-oven') && pic('k-counter'), CT = 0.3, CH = 36;
    let ct = fy - 26, ox = cx0 + 8, runX = cx0;
    const open = t - trayAt < 3;
    if (painted) {   // her stove, the counter beside it, and the cupboards running on (their tops only, no more canisters)
      ox = cx0; const ow = put('k-oven', ox, fy, 36), kw = put('k-counter', ox + ow, fy, CH);
      ct = fy - CH * (1 - CT); runX = ox + ow + kw;
      if (runX < cx0 + cw - 4) slab('k-counter', runX - 1, ct, cx0 + cw - runX + 1, fy - ct, CT);
      hit('oven', ox, fy - 36, ow, 36);
      if (!open) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.12 + 0.1 * Math.sin(t * 2); box(ox + ow * 0.2, fy - 36 * 0.48, ow * 0.6, 36 * 0.26, '#ff8a3d'); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    } else {
      box(cx0, ct, cw, 26, '#4b3a2c'); box(cx0 - 2, ct - 3, cw + 4, 3, '#6b5544');
      box(ox, ct + 3, 30, 21, '#26262a'); hit('oven', ox, ct + 1, 30, 24);
      c.globalAlpha = open ? 0.25 : 0.55 + 0.25 * Math.sin(t * 2); box(ox + 4, ct + 8, 22, 11, '#ff8a3d'); c.globalAlpha = 1;
      for (let k = 0; k < 3; k++) dot(ox + 7 + k * 8, ct + 5.5, 1.2, '#b8bec8');
    }
    if (open && painted) {   // the door down, a tray of cookies, steam
      const ow = wid('k-oven', 36), dy0 = fy - 36 * 0.5;
      box(ox + 1, dy0, ow - 2, 36 * 0.5, '#2a2320'); box(ox - 1, fy - 3, ow + 2, 3, '#e8dcc0'); box(ox + 3, dy0 + 6, ow - 6, 2, '#9aa0a8');
      if (pic('k-tray')) { const th = (ow - 2) * 0.37; c.drawImage(pic('k-tray'), ox + 1, dy0 + 7 - th, ow - 2, th); } else for (let k = 0; k < 5; k++) dot(ox + 5 + k * (ow - 10) / 4, dy0 + 5, 2, '#b07a3c');
      for (let k = 0; k < 3; k++) { c.globalAlpha = 0.4 * (1 - (t - trayAt) / 3); c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(ox + 6 + k * 7, dy0 + 2); c.quadraticCurveTo(ox + 2 + k * 7 + Math.sin(t * 4 + k) * 4, dy0 - 10 - (t - trayAt) * 6, ox + 6 + k * 7, dy0 - 20 - (t - trayAt) * 8); c.stroke(); } c.globalAlpha = 1;
    } else if (open) {
      box(ox, ct + 24, 30, 4, '#33333a'); box(ox + 2, ct + 20, 26, 2, '#9aa0a8');
      for (let k = 0; k < 5; k++) dot(ox + 5 + k * 5, ct + 19, 2, '#b07a3c');
      for (let k = 0; k < 3; k++) { c.globalAlpha = 0.4 * (1 - (t - trayAt) / 3); c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(ox + 8 + k * 7, ct + 16); c.quadraticCurveTo(ox + 4 + k * 7 + Math.sin(t * 4 + k) * 4, ct + 6 - (t - trayAt) * 6, ox + 8 + k * 7, ct - 4 - (t - trayAt) * 8); c.stroke(); } c.globalAlpha = 1;
    }
    if (top >= 3 && painted) { const rx = Math.max(runX + 2, cx0 + cw - 34); put('k-radio', rx, ct + 0.5, 12); hit('radio', rx - 1, ct - 13, 16, 14); }
    else if (top >= 3) { const rx = cx0 + cw - 34; box(rx, ct - 12, 18, 9, '#7a5a3a'); for (let k = 0; k < 4; k++) box(rx + 2 + k * 3, ct - 10, 1.5, 5, '#3a2a1c'); dot(rx + 14, ct - 7.5, 1.6, '#e8d8b0'); c.strokeStyle = '#9aa0a8'; c.beginPath(); c.moveTo(rx + 15, ct - 12); c.lineTo(rx + 20, ct - 22); c.stroke(); hit('radio', rx - 1, ct - 22, 22, 20); }
    if (cos.includes('jar') && pic('k-cookiejar')) { const jx = cx0 + cw - 12; put('k-cookiejar', jx - 2, ct + 0.5, 15); hit('jar', jx - 2, ct - 15, 13, 15); }
    else if (cos.includes('jar')) { const jx = cx0 + cw - 12; box(jx, ct - 12, 9, 12, 'rgba(190,220,235,.4)'); box(jx - 1, ct - 14, 11, 3, '#8a6a4a'); dot(jx + 4.5, ct - 5, 2, '#b07a3c'); hit('jar', jx - 2, ct - 15, 13, 15); }
    const sy = 32, SB = 0.62, shw = wid('k-shelf', 22);   // her shelf of jars, and the board of trophies beside it
    if (shw) put('k-shelf', cx0, sy + 2 + 22 * (1 - SB), 22);
    box(cx0 + shw, sy, cw - shw, 2, '#6b5544');
    const cups = Math.min(10, Math.floor(achCount(s) / 10));
    for (let k = 0; k < cups; k++) { const x = cx0 + shw + 4 + k * 8; if (put('k-trophy', x - 0.5, sy + 0.5, 7.5)) continue; box(x, sy - 5, 5, 4, '#ffd24a'); box(x + 1.5, sy - 1, 2, 1, '#ffd24a'); }
    hit('kshelf', cx0, sy - 8, cw * 0.7, 10);
    if (top >= 6) { const jx = cx0 + cw - 12; const g = c.createRadialGradient(jx + 4, sy - 6, 0, jx + 4, sy - 6, 14); g.addColorStop(0, 'rgba(255,214,90,.6)'); g.addColorStop(1, 'rgba(255,214,90,0)'); c.fillStyle = g; c.fillRect(jx - 12, sy - 22, 32, 32); if (!put('k-sunjar', jx - 1, sy + 0.5, 15)) { box(jx, sy - 11, 8, 11, 'rgba(255,230,140,.8)'); box(jx - 1, sy - 13, 10, 2, '#8a6a4a'); } hit('sunjar', jx - 3, sy - 15, 14, 16); }
    // the clock, the photos: one for every age you've reached
    const kx = W * 0.52, ky = 20;
    if (pic('k-clock')) { const w = wid('k-clock', 20); c.drawImage(pic('k-clock'), kx - w / 2, ky - 20 * 0.48, w, 20); c.strokeStyle = '#3a2a1c'; }
    else { dot(kx, ky, 8, '#e8dcc8'); c.strokeStyle = '#4b3a2c'; c.lineWidth = 1.5; c.beginPath(); c.arc(kx, ky, 8, 0, 7); c.stroke(); }
    const now = new Date(), hh = ((now.getHours() % 12) + now.getMinutes() / 60) / 12 * 6.283, mm = now.getMinutes() / 60 * 6.283;
    c.lineWidth = 1.2; c.beginPath(); c.moveTo(kx, ky); c.lineTo(kx + Math.sin(hh) * 4, ky - Math.cos(hh) * 4); c.moveTo(kx, ky); c.lineTo(kx + Math.sin(mm) * 6, ky - Math.cos(mm) * 6); c.stroke();
    hit('clock', kx - 9, ky - 9, 18, 18);
    if (t - cuckooAt < 2 && pic('k-cuckoo')) { const p = Math.min(1, (t - cuckooAt) * 4); c.globalAlpha = p; pin('k-cuckoo', kx - 18 - 6 * p, ky - 3, 9); c.globalAlpha = 1; }   // out of her clock's side, under the poke's bubble
    else if (t - cuckooAt < 2) { const p = Math.min(1, (t - cuckooAt) * 4); box(kx - 2, ky - 12 - 8 * p, 6, 4, '#c9a66b'); dot(kx + 4, ky - 11 - 8 * p, 0.8, '#222'); }
    const AGE_COL = ['#58a6ff', '#2fd0b5', '#b48cff', '#ffb547', '#ff7a59', '#ffd23f', '#e6edf3'];
    for (let k = 0; k < top; k++) { const px = W * 0.58 + k * 13, py = 12 + (k % 2) * 4; hit(`photo:${Math.min(10, k + 1)}`, px - 1, py - 4, 13, 15); if (pin(`k-photo-${Math.min(10, k + 1)}`, px - 0.5, py - 3, 13)) continue; box(px, py, 11, 9, '#6b5544'); box(px + 1.5, py + 1.5, 8, 6, AGE_COL[k]); }
    // the table, a plate of cookies, tea
    const tx = W * 0.6, tPaint = wid('k-table', 26), tw = tPaint || W * 0.16, tt = tPaint ? fy - 25 : fy - 16;
    if (tPaint) put('k-table', tx, fy + 1, 26);
    else { box(tx, tt, tw, 3, '#6b4a33'); box(tx + 3, tt + 3, 2, 13, '#4b3a2c'); box(tx + tw - 5, tt + 3, 2, 13, '#4b3a2c'); }
    const px = tx + tw * 0.35; if (pic('k-plate')) put('k-plate', px - 10, tt + 1, 8.5); else { c.fillStyle = '#e6e1d6'; c.beginPath(); c.ellipse(px, tt - 1, 8, 2.2, 0, 0, 7); c.fill(); for (const [dx, dy] of [[-4, -3], [1, -4], [4, -2]]) dot(px + dx, tt + dy, 2.5, '#b07a3c'); }
    hit('kplate', px - 9, tt - 8, 18, 10);
    const qx = tx + tw * 0.75; if (!put('k-tea', qx - 3, tt + 1, 12)) { box(qx, tt - 6, 6, 6, '#e8e3d8'); c.strokeStyle = '#e8e3d8'; c.beginPath(); c.arc(qx + 7, tt - 3, 2, -1.6, 1.6); c.stroke(); }
    c.globalAlpha = 0.35; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(qx + 3, tt - 7); c.quadraticCurveTo(qx + 1 + Math.sin(t * 2) * 2, tt - 12, qx + 3, tt - 17); c.stroke(); c.globalAlpha = 1;
    hit('tea', qx - 2, tt - 18, 14, 18);
    if (visit != null) { if (!put('k-note', px - 5, tt + 3, 5.5)) box(tx + 4, tt - 3, 8, 3, '#f4f1e8'); hit('note', tx + 2, tt - 6, 12, 7); }
    // the rocking chair (and the cat, if she has one now)
    const rx = W * 0.8, rock = Math.sin(t * 1.4) * 0.06;
    c.save(); c.translate(rx, fy); c.rotate(rock); c.strokeStyle = '#6b4a33'; c.lineWidth = 2.5;
    const chw = wid('k-chair', 36);
    if (chw) c.drawImage(pic('k-chair'), -chw / 2, -36, chw, 36);
    else {
      c.beginPath(); c.moveTo(-10, -12); c.lineTo(10, -12); c.moveTo(8, -12); c.lineTo(10, -32); c.moveTo(-8, -12); c.lineTo(-8, -2); c.moveTo(8, -12); c.lineTo(8, -2); c.stroke();
      c.beginPath(); c.ellipse(0, -1, 14, 3, 0, 0, 3.14); c.stroke();
    }
    c.restore();
    hit('chair', rx - 14, fy - 34, 28, 34);
    if (cos.includes('cat')) cat(rx + (chw ? 2 : -1), chw ? fy - 15 : fy - 12, t);
    // the fridge (from the AGI Age): a drawing, magnets, a postcard from Mars
    if (top >= 2 && pic('k-fridge')) {   // painted: her magnets and drawing are on it; a magnet for every age, a postcard from Mars
      const w = wid('k-fridge', 56), fx = W - 6 - w; put('k-fridge', fx, fy + 1, 56);
      for (let k = 0; k < Math.min(top, 6); k++) {
        const mx = fx + w * 0.18 + k * 3.4, my = fy + 1 - 56 * 0.16;
        if (pic('k-magnet')) { pin('k-magnet', mx - 1.6, my - 1.6, 3.3); c.globalCompositeOperation = 'multiply'; dot(mx, my, 1.5, AGE_COL[k]); c.globalCompositeOperation = 'source-over'; }   // her pale magnet, tinted per age
        else dot(mx, my, 1.3, AGE_COL[k]);
      }
      if (top >= 5 && !pin('k-postcard', fx + w * 0.08, fy - 56 * 0.42, 8)) { box(fx + w * 0.1, fy + 1 - 56 * 0.4, 10, 7, '#c1502e'); box(fx + w * 0.1 + 1, fy + 2 - 56 * 0.4, 4, 2, '#fff'); }
      hit('fridge', fx - 1, fy - 56, w + 2, 57);
    } else if (top >= 2) {
      const fx = W - 30; box(fx, fy - 54, 24, 54, '#d8d8d0'); box(fx, fy - 36, 24, 1, '#a8a8a0'); box(fx + 20, fy - 50, 2, 10, '#9a9a92'); box(fx + 20, fy - 30, 2, 12, '#9a9a92');
      box(fx + 4, fy - 31, 10, 12, '#fff'); c.strokeStyle = '#3b6fd1'; c.lineWidth = 1; c.strokeRect(fx + 6.5, fy - 29, 5, 5); c.beginPath(); c.moveTo(fx + 9, fy - 24); c.lineTo(fx + 9, fy - 21); c.moveTo(fx + 7, fy - 23); c.lineTo(fx + 11, fy - 23); c.stroke();
      for (let k = 0; k < Math.min(top, 6); k++) dot(fx + 4 + k * 3.4, fy - 47, 1.3, AGE_COL[k]);
      if (top >= 5) { box(fx + 3, fy - 15, 11, 7, '#c1502e'); box(fx + 4, fy - 14, 4, 2, '#fff'); }
      hit('fridge', fx - 1, fy - 55, 26, 56);
    }
    if (hol) {   // Grandma decorates for the day: the painted piece and swags (pack 18: room/h-<id>, g-<id>), else the drawn ones
      const x = W * 0.715, fp = pic(`h-${hol}`), gp = pic(`g-${hol}`);
      if (fp) { const ar = fp.naturalWidth / fp.naturalHeight, h = Math.min(50, 54 / ar), w = h * ar; c.drawImage(fp, x - w / 2, fy + 2 - h, w, h); }
      else { const k = 1.35; c.save(); c.translate(x, fy + 1); c.scale(k, k); c.translate(-x, -fy - 1); HA.floor(G, hol, x); c.restore(); }
      if (gp) { const n = Math.max(2, Math.round(W / 170)), tw = W / n, th = tw * gp.naturalHeight / gp.naturalWidth; for (let i = 0; i < n; i++) c.drawImage(gp, i * tw, -1, tw + 0.5, th); }
      else HA.garland(G, hol);
    }
    if (visit == null) { granny(W * 0.5, fy, t, false); hit('granny', W * 0.5 - 9, fy - 32, 18, 32); }
  }
  // ── outside: the skyline
  function sky(s, t) {
    const L = look(), g = c.createLinearGradient(0, 0, 0, HEIGHT);   // the sky shifts through the age with the page's colors
    g.addColorStop(0, L.top); g.addColorStop(1, L.bot);
    c.fillStyle = g; c.fillRect(0, 0, W, HEIGHT);
    const sn = `strip-${STRIPS[Math.max(1, Math.min(STRIPS.length, s.age)) - 1]}`, strip = tile(sn, 0, HEIGHT, wid(sn, HEIGHT) || HEIGHT * 10, t * 1.2 + px * 10);   // drifting slowly, leaning from the pointer (visual pass V4)   // one painted backdrop per age (art pack 14a)
    if (strip) { c.globalAlpha = 0.15; c.fillStyle = g; c.fillRect(0, 0, W, HEIGHT); c.globalAlpha = 1; }
    else if (tile(s.age >= 6 ? 'hz-stars' : s.age >= 4 ? 'hz-orbit' : 'hz-city', 0, HEIGHT, HEIGHT * 4)) { c.globalAlpha = 0.3; c.fillStyle = g; c.fillRect(0, 0, W, HEIGHT); c.globalAlpha = 1; }   // the far horizon (art pack 11), tinted toward the age's sky
    const h = c.createLinearGradient(0, HEIGHT * 0.45, 0, HEIGHT);   // a horizon glow that grows as the age goes on
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(1, L.glow);
    c.globalAlpha = 0.06 + 0.16 * L.p; c.fillStyle = h; c.fillRect(0, HEIGHT * 0.45, W, HEIGHT * 0.55); c.globalAlpha = 1;
    for (let k = 0; k < 40; k++) dot(hash('sx' + k) * W, hash('sy' + k) * 70, 0.7, '#fff', blink('tw' + k, t, 0.5) ? 0.7 : 0.25);
    if (hol) HA.outdoorSky({ c, W, H: HEIGHT, t, box, dot }, hol, s.age);   // fireworks, lanterns, snow for the day
    const b = s.b;
    if (s.age >= 4 || b.lunarfab) {   // the Moon, with factory lights as you build them
      const mx = W - 46, my = 24; globe(s, 'moon', mx, my, 13, t); hit(b.lunarfab ? 'lunarfab' : 'moon', mx - 15, my - 15, 30, 30);
      for (let i = 0; i < Math.min(b.lunarfab ?? 0, 8); i++) dot(mx - 8 + hash('lf' + i) * 16, my - 6 + hash('lg' + i) * 12, 0.9, '#ffb547', blink('lf' + i, t, 2) ? 1 : 0.4);
    }
    for (let i = 0; i < Math.min(b.orbitaldc ?? 0, 6); i++) {   // orbital data centers crossing the sky
      const p = (t * (0.02 + 0.01 * hash('o' + i)) + hash('op' + i)) % 1, x = p * (W + 40) - 20, y = 14 + hash('oy' + i) * 30 + Math.sin(p * 3.1) * -6;
      box(x - 4, y - 1, 8, 2, '#9aa4b2'); hit('orbitaldc', x - 8, y - 7, 16, 14); box(x - 1.5, y - 2.5, 3, 5, '#dfe6ee'); dot(x, y, 0.9, accent, blink('ob' + i, t, 2) ? 1 : 0.2);
      if (b.drones) dot(x + 6 + Math.sin(t * 2 + i) * 3, y + 3, 0.8, '#fff', 0.7);
    }
    if (b.miner) { const p = (t * 0.012) % 1, x = W * 0.15 + p * W * 0.5, y = 30 + Math.sin(p * 6) * 5; dot(x, y, 5, '#6b5a4a', 0.9); hit('miner', x - 9, y - 9, 18, 18); c.globalAlpha = 0.4; c.strokeStyle = accent; c.beginPath(); c.moveTo(x - 14, y + 6); c.lineTo(x - 4, y + 2); c.stroke(); c.globalAlpha = 1; }
    if (b.habitat) { hit('habitat', W * 0.62 - 12, 14, 24, 16); c.save(); c.translate(W * 0.62, 22); c.rotate(t * 0.3); c.strokeStyle = '#c9d1d9'; c.globalAlpha = 0.7; c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, 0, 9, 3, 0, 0, 7); c.stroke(); c.restore(); c.globalAlpha = 1; }
    if (b.agicloud) { const x = (W * 0.3 + t * 4) % (W + 60) - 30; hit('agicloud', x - 10, 16, 42, 26); c.globalAlpha = 0.18 + 0.06 * Math.sin(t); c.fillStyle = accent; for (const [dx, dy, r] of [[0, 0, 9], [10, -4, 11], [22, 0, 8]]) { c.beginPath(); c.arc(x + dx, 30 + dy, r, 0, 7); c.fill(); } c.globalAlpha = 1; }
    if (s.age >= 5) {   // the settled worlds, small in the sky; lights for their colonies
      const worlds = [['mercury', '#b5a58f', 3, 'sunforge'], ['mars', '#c1502e', 4, 'marsfab'], ['europa', '#dfe7ee', 3, 'abyss'], ['titan', '#d49a3c', 4, 'titanlab']];
      worlds.forEach(([w, col, r, bid], i) => {
        if (!s.settled.includes(w)) return;
        const x = W * (0.12 + i * 0.13), y = 16 + (i % 2) * 10;
        globe(s, w, x, y, r + 1, t); hit(b[bid] ? bid : 'world:' + w, x - 8, y - 8, 16, 16);
        if (b[bid]) dot(x + r * 0.4, y - r * 0.3, 0.9, '#fff', blink(w, t, 1.5) ? 1 : 0.3);
      });
      if (s.age >= 6) {   // the Sun, low on the left: the swarm circles it and the shells close around it
        const P = s.prestige, sx = 30, sy = 44, cover = 1 - Math.exp(-P.swarm / 30);
        const g3 = c.createRadialGradient(sx, sy, 0, sx, sy, 60); g3.addColorStop(0, `rgba(255,214,90,${0.5 - 0.3 * cover})`); g3.addColorStop(1, 'rgba(255,214,90,0)'); c.fillStyle = g3; c.fillRect(0, 0, 100, 100);
        if (P.layers) hit('layers', sx - 30, sy - 26, 60, 52);
        for (let i = 0; i < P.layers; i++) { c.globalAlpha = 0.5 - i * 0.08; c.strokeStyle = accent; c.lineWidth = 1.2; c.beginPath(); c.arc(sx, sy, 14 + i * 4, 0, 7); c.stroke(); }
        c.globalAlpha = 1;
        for (let i = 0; i < Math.min(P.swarm, 60); i++) { const a = t * (0.15 + 0.3 * hash('sw' + i)) + hash('sa' + i) * 7, rr = 13 + hash('sr' + i) * 18; dot(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr * 0.55, 0.8, '#fff3c4', 0.85); }
        if (P.swarm) hit('swarm', sx - 32, sy - 12, 64, 24);
        if (b.starlifter) { c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3); c.strokeStyle = '#ffb547'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(sx + 8, sy - 4); c.lineTo(sx + 34, sy - 18); c.stroke(); c.globalAlpha = 1; hit('starlifter', sx + 14, sy - 24, 24, 16); }
        if (b.shellnode) { for (let i = 0; i < Math.min(b.shellnode, 6); i++) dot(sx + 40 + i * 7, sy + 10 - (i % 2) * 4, 2.2, '#c9b8ff', blink('sn' + i, t, 1) ? 1 : 0.5); hit('shellnode', sx + 36, sy, 46, 18); }
        dot(sx, sy, 9, '#ffe9a8', 1 - 0.55 * cover); hit('sun', sx - 10, sy - 10, 20, 20);
      }
      if (s.age >= 7) {   // the Cosmic Age: the galaxy (its lit stars are yours), the black hole, probes on their way
        const P = s.prestige, gx = W * 0.8, gy2 = 30, lit = P.systems > 0 ? Math.log(1 + P.systems) / Math.log(1e11) : 0;
        c.save(); c.translate(gx, gy2); c.scale(1, 0.42); c.rotate(t * 0.02);
        for (let i = 0; i < 160; i++) {   // two arms of a spiral; the first `lit` share of stars glow in the accent
          const k = i / 160, arm = i % 2 ? Math.PI : 0, a = arm + k * 7, r = 3 + k * 44 + hash('gr' + i) * 4;
          c.globalAlpha = 0.35 + 0.5 * hash('ga' + i); c.fillStyle = k < lit ? accent : '#8b95a8'; c.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1.6, 1.6);
        }
        c.restore(); c.globalAlpha = 1; dot(gx, gy2, 4, '#fff6d8', 0.8); hit('galaxy', gx - 48, gy2 - 22, 96, 44);
        if (P.bh > 0) {   // the black hole: brighter disk the hotter (smaller) it runs
          const hk = Math.min(1, Math.sqrt(Math.min(100, (10 / P.bh) ** 2)) / 10), bx = W * 0.58, by = 26;
          c.save(); c.translate(bx, by); c.scale(1, 0.35); c.globalAlpha = 0.5 + 0.5 * hk;
          for (let i = 0; i < 3; i++) { c.strokeStyle = i ? '#ff9b4a' : '#ffe2a0'; c.lineWidth = 2.2 - i * 0.6; c.beginPath(); c.arc(0, 0, 9 + i * 3 + Math.sin(t * 4 + i) * 0.4, 0, 7); c.stroke(); }
          c.restore(); c.globalAlpha = 1; dot(bx, by, 5, '#000'); c.strokeStyle = '#ffe2a0'; c.globalAlpha = 0.6; c.lineWidth = 0.8; c.beginPath(); c.arc(bx, by, 5.5, 0, 7); c.stroke(); c.globalAlpha = 1;
          hit('blackhole', bx - 14, by - 10, 28, 20);
          if (b.bhcore) { for (let i = 0; i < Math.min(b.bhcore, 5); i++) dot(bx - 12 + i * 6, by + 12, 1.6, accent, blink('bc' + i, t, 2) ? 1 : 0.4); hit('bhcore', bx - 16, by + 8, 32, 10); }
        }
        if (P.probes) for (let i = 0; i < Math.min(4, P.probes); i++) {   // probes streaking off toward the galaxy
          const p = (t * 0.05 + hash('pr' + i)) % 1, x = W * 0.3 + p * W * 0.45, y = 40 - p * 22 + hash('py' + i) * 8;
          c.globalAlpha = 0.6 * (1 - p); c.strokeStyle = accent; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 8, y + 3); c.lineTo(x, y); c.stroke(); c.globalAlpha = 1; dot(x, y, 1, '#fff');
          if (i === 0) hit('probes', x - 8, y - 5, 16, 10);
        }
        if (b.starhive) { for (let i = 0; i < Math.min(b.starhive, 8); i++) dot(gx - 40 + hash('sh' + i) * 80, gy2 - 12 + hash('sy' + i) * 24, 1.4, '#fff', blink('sh' + i, t, 1) ? 1 : 0.3); }
        if (b.simciv) { for (let i = 0; i < Math.min(b.simciv, 4); i++) { const x = W * 0.42 + i * 12, y = 12; c.globalAlpha = 0.8; c.strokeStyle = accent; c.lineWidth = 0.8; c.strokeRect(x - 4, y - 4, 8, 8); dot(x, y, 1.5, ['#4f8cff', '#3fb950', '#c1502e', '#ffd24a'][i], 0.9); c.globalAlpha = 1; } hit('simciv', W * 0.42 - 6, 6, 48, 12); }
      }
      if (s.settled.includes('mercury')) { const g2 = c.createRadialGradient(0, 0, 0, 0, 0, 60); g2.addColorStop(0, 'rgba(255,200,90,.35)'); g2.addColorStop(1, 'rgba(255,200,90,0)'); c.fillStyle = g2; c.fillRect(0, 0, 60, 60); }
    }
  }
  const PIECES = {
    house: (x, w, y, n, t) => { box(x + 4, y - 16, 22, 16, '#20262e'); c.fillStyle = '#20262e'; c.beginPath(); c.moveTo(x + 2, y - 16); c.lineTo(x + 15, y - 26); c.lineTo(x + 28, y - 16); c.fill(); dot(x + 15, y - 9, 2.4, '#ffd27a', 0.5 + 0.3 * hash('h' + Math.floor(t * 4)));
      if (cos.includes('jar')) { box(x + 28, y - 7, 5, 7, 'rgba(190,220,235,.4)'); dot(x + 30.5, y - 3, 1.5, '#b07a3c', 1); hit('jar', x + 26, y - 9, 9, 10); }
      if (cos.includes('cat')) cat(x + 15, y - 22, t);
      if (cos.includes('neon')) { c.font = '700 8px "JetBrains Mono", monospace'; c.fillStyle = accent; c.globalAlpha = hash('neon' + Math.floor(t * 3)) > 0.08 ? 0.9 : 0.3; c.fillText('OPEN', x + 4, y - 28); c.globalAlpha = 1; hit('neon', x + 2, y - 36, 24, 10); } },
    datacenter: (x, w, y, n, t, i) => { const ww = w - 4, h = 18; box(x, y - h, ww, h, '#1f2630'); box(x, y - h, ww, 2, '#2c3540');
      for (let f = 0; f < Math.max(1, Math.floor(ww / 14)); f++) { const fx = x + 7 + f * 14, fy = y - h - 3; c.save(); c.translate(fx, fy); c.rotate(t * 6 + f); c.strokeStyle = '#6b7686'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4, 0); c.lineTo(4, 0); c.moveTo(0, -4); c.lineTo(0, 4); c.stroke(); c.restore(); }
      for (let k = 0; k < ww / 5 - 1; k++) if (blink(`dc${i}${k}`, t, 2)) { c.globalAlpha = 0.7; box(x + 3 + k * 5, y - 7, 2, 2, accent); c.globalAlpha = 1; } },
    campus: (x, w, y, n, t, i) => { const ww = w - 5, h = 30 + hash('ch' + i) * 12; box(x, y - h, ww, h, '#1b222c');
      for (let r = 0; r < h / 6 - 1; r++) for (let k = 0; k < ww / 6 - 1; k++) if (hash(`cw${i}${r}${k}`) < 0.3 + 0.08 * Math.log2(1 + n)) { c.globalAlpha = blink(`cw${i}${r}${k}`, t, 0.3) ? 0.75 : 0.35; box(x + 3 + k * 6, y - h + 4 + r * 6, 3, 3, '#ffd27a'); c.globalAlpha = 1; } },
    agents: (x, w, y, n, t, i) => { box(x + w / 2 - 1, y - 30, 2, 30, '#39424e'); dot(x + w / 2, y - 31, 2, accent, blink('ag' + i, t, 1.2) ? 1 : 0.2); },
    gas: (x, w, y, n, t, i) => { box(x + 4, y - 26, 6, 26, '#3b3f46'); box(x, y - 10, w - 4, 10, '#2a2e35');
      for (let k = 0; k < 4; k++) { const p = (t * 0.3 + k / 4 + hash('g' + i)) % 1; dot(x + 7 + p * 8, y - 28 - p * 24, 2 + p * 4, '#8b949e', 0.25 * (1 - p)); } },
    wind: (x, w, y, n, t, i) => { const cx = x + w / 2 - 2, hy = y - 30 - hash('wh' + i) * 6; box(cx - 1, hy, 2, y - hy, '#8b949e');
      c.strokeStyle = '#c9d1d9'; c.lineWidth = 1.5; c.beginPath(); for (let b = 0; b < 3; b++) { const a = t * 2.2 + hash('wa' + i) * 6 + b * 2.094; c.moveTo(cx, hy); c.lineTo(cx + Math.cos(a) * 10, hy + Math.sin(a) * 10); } c.stroke(); },
    solar: (x, w, y, n, t, i) => { c.fillStyle = '#1d3a63'; c.beginPath(); c.moveTo(x, y - 3); c.lineTo(x + w - 4, y - 3); c.lineTo(x + w - 8, y - 10); c.lineTo(x + 4, y - 10); c.fill();
      const p = (t * 0.25 + hash('so' + i)) % 1; c.globalAlpha = 0.5; box(x + 4 + p * (w - 14), y - 10, 3, 7, '#9fc6ff'); c.globalAlpha = 1; },
    robosolar: (x, w, y, n, t, i) => { PIECES.solar(x, w, y, n, t, i); const p = (Math.sin(t * 0.8 + i) + 1) / 2; box(x + p * (w - 8), y - 14, 4, 4, '#c9d1d9'); },
    nuclear: (x, w, y, n, t, i) => { c.fillStyle = '#4a5260'; c.beginPath(); c.moveTo(x + 2, y); c.quadraticCurveTo(x + w * 0.32, y - 18, x + 6, y - 34); c.lineTo(x + w - 10, y - 34); c.quadraticCurveTo(x + w * 0.6, y - 18, x + w - 4, y); c.fill();
      for (let k = 0; k < 5; k++) { const p = (t * 0.2 + k / 5 + hash('n' + i)) % 1; dot(x + w / 2 - 3 + Math.sin(p * 5 + k) * 4, y - 36 - p * 30, 4 + p * 6, '#c9d1d9', 0.22 * (1 - p)); } },
    fusion: (x, w, y, n, t, i) => { box(x + 2, y - 14, w - 6, 14, '#232b36'); c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3 + i); c.strokeStyle = accent; c.lineWidth = 2; c.beginPath(); c.ellipse(x + w / 2 - 1, y - 20, w * 0.3, 4, 0, 0, 7); c.stroke(); c.restore(); },
    lab: (x, w, y, n, t, i) => { c.fillStyle = '#1f2a33'; c.beginPath(); c.arc(x + w / 2, y, Math.max(0.5, w / 2 - 3), Math.PI, 0); c.fill(); dot(x + w / 2, y - w / 4, w / 6, accent, 0.25 + 0.2 * Math.sin(t * 2 + i)); },
    factory: (x, w, y, n, t, i) => { const ww = w - 4; box(x, y - 16, ww, 16, '#262c34'); c.fillStyle = '#262c34'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x + k * ww / 3, y - 16); c.lineTo(x + k * ww / 3, y - 24); c.lineTo(x + (k + 1) * ww / 3, y - 16); c.fill(); }
      box(x + ww - 7, y - 34, 5, 18, '#30363f'); for (let k = 0; k < 3; k++) { const p = (t * 0.35 + k / 3) % 1; dot(x + ww - 4 + p * 6, y - 36 - p * 18, 2 + p * 3, '#8b949e', 0.22 * (1 - p)); }
      const a = -1.1 + Math.sin(t * 1.6 + i) * 0.6, ax = x + 8, ay = y - 16; c.strokeStyle = '#ffb547'; c.lineWidth = 2; c.beginPath(); c.moveTo(ax, ay); const ex = ax + Math.cos(a) * 10, ey = ay + Math.sin(a) * 10; c.lineTo(ex, ey); c.lineTo(ex + Math.cos(a + 1.2) * 7, ey + Math.sin(a + 1.2) * 7); c.stroke(); },
    fab: (x, w, y, n, t, i) => { box(x, y - 22, w - 4, 22, '#e6edf3'); c.globalAlpha = 0.15; box(x, y - 22, w - 4, 22, '#000'); c.globalAlpha = 1; for (let k = 0; k < (w - 8) / 7; k++) { c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 2 + k); box(x + 3 + k * 7, y - 15, 4, 6, accent); } c.globalAlpha = 1; },
    theorem: (x, w, y, n, t, i) => { c.fillStyle = '#1c2230'; c.beginPath(); c.moveTo(x + w / 2 - 5, y); c.lineTo(x + w / 2 - 2, y - 44); c.lineTo(x + w / 2 + 2, y - 44); c.lineTo(x + w / 2 + 5, y); c.fill(); const k = Math.floor(t * 3 + i * 2) % 8; dot(x + w / 2, y - 6 - k * 5, 1.4, accent, 0.9); },
    oversight: (x, w, y, n, t, i) => { box(x + w / 2 - 3, y - 34, 6, 34, '#2a3140'); const a = -Math.PI / 2 + Math.sin(t * 0.7 + i * 2) * 0.9; c.save(); c.globalAlpha = 0.12; c.fillStyle = '#fff6c0'; c.beginPath(); c.moveTo(x + w / 2, y - 34); c.lineTo(x + w / 2 + Math.cos(a - 0.12) * 70, y - 34 + Math.sin(a - 0.12) * 70); c.lineTo(x + w / 2 + Math.cos(a + 0.12) * 70, y - 34 + Math.sin(a + 0.12) * 70); c.fill(); c.restore(); dot(x + w / 2, y - 35, 2, '#fff6c0', 0.9); },
    sicluster: (x, w, y, n, t, i) => { const h = 30 + 8 * Math.sin(t * 0.4 + i) + Math.min(14, 3 * Math.log2(1 + n)); box(x + 3, y - h, w - 8, h, '#251f3a'); c.globalAlpha = 0.4 + 0.3 * Math.sin(t * 2 + i); box(x + 3, y - h, w - 8, 2, accent); c.globalAlpha = 1; },
    foundry: (x, w, y, n, t, i) => { box(x, y - 18, w - 4, 18, '#2c2420'); const g = c.createRadialGradient(x + w / 2, y - 6, 0, x + w / 2, y - 6, 16); g.addColorStop(0, `rgba(255,120,40,${0.5 + 0.2 * Math.sin(t * 4 + i)})`); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.fillRect(x, y - 22, w, 22); },
    arcology: (x, w, y, n, t, i) => { for (let k = 0; k < 4; k++) { const ww = (w - 6) * (1 - k * 0.2), h = 18; box(x + (w - 6 - ww) / 2, y - (k + 1) * h, ww, h, k % 2 ? '#1e2733' : '#222c3a'); for (let j = 0; j < ww / 5 - 1; j++) if (hash(`ar${i}${k}${j}`) < 0.5) { c.globalAlpha = blink(`ar${i}${k}${j}`, t, 0.4) ? 0.7 : 0.3; box(x + (w - 6 - ww) / 2 + 2 + j * 5, y - (k + 1) * h + 6, 2, 3, accent); c.globalAlpha = 1; } } },
  };
  function outdoor(s, t) {
    sky(s, t);
    const b = s.b, gy = HEIGHT - 12;
    const items = GROUND.filter(([id]) => id === 'house' || b[id]);
    const copiesOf = (id, cap) => (id === 'house' ? 1 : Math.min(cap, b[id]));
    const total = items.reduce((a, [id, wt, cap]) => a + wt * copiesOf(id, cap) ** 0.6, 0);
    let x = 8;
    for (const [id, wt, cap] of items) {
      const n = id === 'house' ? 1 : b[id], copies = copiesOf(id, cap), slot = ((W - 16) * wt * copies ** 0.6) / total;
      for (let i = 0; i < copies; i++) PIECES[id](x + (i * slot) / copies, slot / copies, gy, n, t, i);
      hit(id, x, gy - 58, slot, 60);
      x += slot;
    }
    box(0, gy, W, HEIGHT - gy, '#0b0f15');
    c.globalAlpha = 0.25; box(0, gy, W, 1, accent); c.globalAlpha = 1;
    const fa = Math.max(1, Math.min(10, s.age));
    if (SCENE_FG.has(fa)) tile(`fg-${fa}`, HEIGHT - 34, 34, wid(`fg-${fa}`, 34) || 340, t * 3 + px * 24);   // the near layer moves more than the far
  }

  function draw(s, t, still) {
    c.setTransform(dpr * Z, 0, 0, dpr * Z, 0, 0);
    c.clearRect(0, 0, W, HEIGHT);
    hits = [];
    cos = s.cos?.own ?? [];
    if (!(clock - holAt < 60 && clock >= holAt)) { hol = holidayAt(); holAt = clock; }
    const inside = !home && !(s.age >= 2 || OUTDOOR.some((id) => s.b[id]));
    if (home) kitchen(s, t); else if (inside) indoor(s.b, t); else outdoor(s, t);
    if (!home && visit != null) {   // Grandma's visit: she walks in from the left with a plate
      const x = -14 + Math.min(1, visit / 2.5) * 44, y = HEIGHT - 13;
      granny(x, y, t, true); hit('grandma', x - 10, y - 34, 28, 36);
      if (visit > 2.5 && Math.floor(t / 3) % 2 === 0) say(x + 12, y - 34, 'Cookies, dear?', 0.9);
    }
    if (inside && t - bulbOut < BULB_DARK) {   // the bulb popped: dark but for the screens, then a new one
      const d = t - bulbOut;
      c.globalAlpha = d > BULB_DARK - 0.8 && Math.floor(d * 12) % 2 ? 0.15 : 0.62; box(0, 0, W, HEIGHT, '#000'); c.globalAlpha = 1;
      if (d > 1 && d < 3) say(W * 0.5, 40, 'Someone get a new bulb', 1);
      if (d > BULB_DARK - 1) say(W * 0.5, 40, 'New bulb. Expensed.', 1);
    }
    drawPokes(t, still);
  }
  function say(x, y, text, a) {
    c.font = '600 11px "Space Grotesk", sans-serif'; const w = c.measureText(text).width + 12;
    const bx = Math.min(Math.max(2, x - w / 2), W - w - 2), by = Math.max(2, y - 18);
    c.globalAlpha = 0.92 * a; c.fillStyle = '#0d1117'; c.beginPath(); c.roundRect(bx, by, w, 16, 5); c.fill();
    c.strokeStyle = accent; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#e6edf3'; c.fillText(text, bx + 6, by + 12); c.globalAlpha = 1;
  }
  const KIND = (id) => /laptop/.test(id) ? 'screen' : /^(workstation|rack|datacenter|campus|sicluster|agicloud)$/.test(id) ? 'leds'
    : /^(gas|solar|nuclear|robosolar|fusion|grid)$/.test(id) ? 'zap' : /^(moon|lunarfab)$/.test(id) ? 'rocket' : id === 'house' || id === 'cat' ? 'hearts'
      : id === 'window' ? 'star' : id === 'radio' ? 'notes' : id === 'granny' || id === 'grandma' || id === 'kplate' ? 'hearts' : id === 'miner' ? 'crack' : id === 'orbitaldc' ? 'spin' : /^(habitat|marsfab|sunforge|abyss|titanlab)$/.test(id) || id.startsWith('world:') ? 'pulse' : id === 'bulb' ? 'none' : 'confetti';
  function drawPokes(t, still) {
    pokes = pokes.filter((p) => t - p.t0 < 2.2);
    for (const p of pokes) {
      const d = t - p.t0, a = Math.min(1, (2.2 - d) / 0.5), cx = p.w > 70 ? p.px : p.x + p.w / 2, cy = p.y + p.h / 2, r = (k) => hash(p.seed + ':' + k);
      if (!still) switch (KIND(p.id)) {
        case 'screen': if (d < 1.3) { c.globalAlpha = 0.9; box(p.x + 3, p.y + 1, p.w - 6, 11, /old/.test(p.id) ? '#1f4fbf' : `hsl(${d * 600} 90% 55%)`); c.fillStyle = '#fff'; c.font = '700 8px monospace'; c.fillText(/old/.test(p.id) ? ':(' : 'GG', cx - 5, p.y + 10); c.globalAlpha = 1; } break;
        case 'leds': for (let i = 0; i < 18; i++) { const y = p.y + p.h - (d * 40 + r(i) * 30) % p.h; c.globalAlpha = a * 0.9; c.fillStyle = `hsl(${(i * 47 + d * 400) % 360} 90% 60%)`; c.font = '700 9px monospace'; c.fillText(r('b' + i) > 0.5 ? '1' : '0', p.x + r('x' + i) * p.w, y); } c.globalAlpha = 1; break;
        case 'zap': if (d < 0.9 && Math.floor(d * 20) % 2 === 0) { c.strokeStyle = '#ffe066'; c.lineWidth = 2; c.beginPath(); let x = cx + (r('z') - 0.5) * p.w * 0.5, y = 0; c.moveTo(x, y); while (y < p.y + p.h * 0.4) { y += 8; x += (r('z' + y) - 0.5) * 14; c.lineTo(x, y); } c.stroke(); c.globalAlpha = 0.15; box(0, 0, W, HEIGHT, '#fff6c2'); c.globalAlpha = 1; } break;
        case 'rocket': { const sx = cx - 90 * (1 - d / 2.2) - 40, k = Math.min(1, d / 1.6), x = sx + (cx - sx) * k, y = HEIGHT - 8 - (HEIGHT - 8 - cy) * k * k; if (k < 1) { box(x - 1.5, y - 5, 3, 7, '#e6edf3'); for (let i = 0; i < 6; i++) dot(x - i * 2 * k, y + 4 + i * 3, 2.2 - i * 0.3, i ? '#ffb547' : '#fff2c2', 0.8 - i * 0.12); } else for (let i = 0; i < 10; i++) { const ag = (i / 10) * 6.28, rr = (d - 1.6) * 40; dot(cx + Math.cos(ag) * rr, cy + Math.sin(ag) * rr, 1.5, `hsl(${i * 36} 90% 65%)`, a); } break; }
        case 'hearts': for (let i = 0; i < 6; i++) { const y = p.y + 10 - d * 30 - i * 7, x = cx + Math.sin(d * 4 + i) * 10 + (r(i) - 0.5) * 20; c.globalAlpha = a; c.fillStyle = '#ff6b8a'; c.font = '12px sans-serif'; c.fillText('♥', x, y); } c.globalAlpha = 1; break;
        case 'star': if (d < 1) { const x = p.x + p.w * (1 - d), y = p.y + 4 + d * 22; c.strokeStyle = '#fff'; c.globalAlpha = 1 - d; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 14, y - 7); c.stroke(); c.globalAlpha = 1; } break;
        case 'crack': for (let i = 0; i < 7; i++) { const ag = r(i) * 6.28, rr = d * 26; box(cx + Math.cos(ag) * rr - 1.5, cy + Math.sin(ag) * rr - 1.5 + d * d * 6, 3, 3, i % 2 ? '#6b5a4a' : '#c9a66b'); } break;
        case 'notes': for (let i = 0; i < 4; i++) { c.globalAlpha = a; c.fillStyle = accent; c.font = '11px sans-serif'; c.fillText(i % 2 ? '♪' : '♫', cx - 8 + i * 6 + Math.sin(d * 5 + i) * 3, p.y - d * 18 - i * 5); } c.globalAlpha = 1; break;
        case 'spin': for (let i = 0; i < 3; i++) { const ag = d * 9 + i * 2.1; dot(cx + Math.cos(ag) * 12, cy + Math.sin(ag) * 5, 1.4, accent, a); } break;
        case 'pulse': for (let i = 0; i < 3; i++) { const rr = ((d * 30 + i * 10) % 30); c.strokeStyle = accent; c.globalAlpha = a * (1 - rr / 30); c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.stroke(); } c.globalAlpha = 1; break;
        case 'confetti': for (let i = 0; i < 16; i++) { const vx = (r(i) - 0.5) * 70, vy = -40 - r('v' + i) * 40; box(cx + vx * d, p.y + 8 + vy * d + 60 * d * d, 3, 2, `hsl(${(i * 53) % 360} 85% 62%)`); } break;
      }
      say(cx, p.y - (still ? 2 : 2 + d * 6), p.line, still ? 1 : a);
    }
  }
  function frame(now) {
    const st = read();
    canvas.hidden = !st.on;
    home = !!st.home; visit = st.visit ?? null; top = st.top ?? st.s.age;
    if (st.on && W > 0) {
      if (now - lastStyle > 1000) { accent = getComputedStyle(document.body).getPropertyValue('--accent').trim() || accent; lastStyle = now; if (!canvas.clientWidth !== !W || canvas.clientWidth !== W) resize(); }
      clock = now / 1000;
      if (st.still) {   // reduced motion: no movement; a poke only shows its line, the popped bulb only goes dark
        const live = pokes.length || clock - bulbOut < BULB_DARK + 0.1;
        const key = `${JSON.stringify(st.s.b)}|${st.s.cos?.own.length}|${st.s.age}|${st.s.settled}|${st.s.prestige.swarm}|${st.s.prestige.layers}|${st.s.prestige.probes}|${Math.round(Math.log10(1 + st.s.prestige.systems))}|${st.s.prestige.bh > 0}|${home}|${visit != null}|${accent}|${look().top}|${W}|${pokes.length}|${live ? Math.floor(clock * 4) : ''}`;
        if (key !== stillKey) { draw(st.s, live ? clock : 0, true); stillKey = key; }
      } else if (now - lastDraw > 1000 / FPS) { draw(st.s, clock); lastDraw = now; stillKey = ''; }
    } else if (st.on && canvas.clientWidth) resize();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
