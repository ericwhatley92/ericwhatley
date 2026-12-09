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
const HEIGHT = 120, FPS = 24;
const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;   // mix, so 'sx1', 'sx2'… scatter
  return (h >>> 0) / 4294967296; };
const OUTDOOR = ['datacenter', 'campus', 'agents', 'lab', 'factory', 'agicloud', 'fab', 'theorem', 'oversight', 'sicluster', 'foundry', 'arcology'];
// the skyline, left to right: [id, slot weight, most copies drawn]
const GROUND = [['house', 0.7, 1], ['datacenter', 1.5, 4], ['campus', 1.5, 3], ['agents', 0.6, 4], ['gas', 0.7, 3], ['solar', 1, 5], ['nuclear', 0.8, 2],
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
};

export function startDiorama(canvas, read, opts = {}) {
  const c = canvas.getContext('2d');
  let hits = [], hover = null;
  const hit = (id, x, y, w, h) => hits.push({ id, x, y, w, h });
  const tip = opts.tip;
  const find = (e) => {
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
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
  canvas.addEventListener('pointermove', (e) => show(find(e)));
  canvas.addEventListener('pointerleave', () => show(null));
  // ── pokes: what a clicked piece does for a second or two
  let cos = [];   // cosmetics owned (content/shop.js): drawn into the scene
  let pokes = [], pokeN = {}, bulbKick = -99, bulbOut = -99, clock = 0;
  canvas.addEventListener('click', (e) => {
    const h = find(e); show(h);
    if (!h) return;
    const n = (pokeN[h.id] = (pokeN[h.id] ?? 0) + 1);
    let line = pick(QUIPS[h.id.startsWith('world:') ? 'world' : h.id] ?? QUIPS.world, n);
    if (h.id === 'bulb') {
      if (clock - bulbOut < BULB_DARK) return;
      bulbKick = clock;
      if (n % 7 === 0) { bulbOut = clock; line = 'Pop!'; }
    }
    pokes.push({ ...h, t0: clock, line: opts.say ? opts.say(line) : line, seed: Math.random() });
    opts.poke?.(h.id, n, line === 'Pop!');
    if (pokes.length > 12) pokes.shift();
  });
  let W = 0, dpr = 1, accent = '#58a6ff', lastStyle = 0, lastDraw = 0, stillKey = '';
  const resize = () => { dpr = Math.min(2, devicePixelRatio || 1); W = canvas.clientWidth; canvas.width = Math.round(W * dpr); canvas.height = Math.round(HEIGHT * dpr); stillKey = ''; };
  addEventListener('resize', resize);
  resize();
  const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const dot = (x, y, r, col, a = 1) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha = 1; };
  const blink = (key, t, rate = 1.5) => hash(key + Math.floor(t * rate)) > 0.35;

  // ── inside: the room the company started in
  function laptop(x, y, t, i, gaming) {
    box(x, y - 2, 22, 3, gaming ? '#2b2f36' : '#8a8172');
    c.fillStyle = gaming ? '#1c2026' : '#7a7163';
    c.beginPath(); c.moveTo(x + 2, y - 2); c.lineTo(x + 4, y - 16); c.lineTo(x + 20, y - 16); c.lineTo(x + 20, y - 2); c.fill();
    const glow = gaming ? 0.85 : 0.35 + 0.25 * hash('old' + i + Math.floor(t * 3));   // the old ones flicker
    c.globalAlpha = glow; box(x + 5, y - 14, 13, 10, gaming ? accent : '#9fc6ff'); c.globalAlpha = 1;
    if (gaming) for (let k = 0; k < 4; k++) box(x + 3 + k * 4.5, y - 1.5, 4, 1.2, `hsl(${(t * 90 + i * 50 + k * 40) % 360} 90% 60%)`);
  }
  function cat(x, y, t) {   // a sleeping cat, breathing
    const br = 1 + 0.06 * Math.sin(t * 2);
    c.fillStyle = '#e0a86a'; c.beginPath(); c.ellipse(x, y - 3, 7 * br, 3.5 * br, 0, 0, 7); c.fill();
    dot(x + 6, y - 5, 3, '#e0a86a', 1); c.beginPath(); c.moveTo(x + 4, y - 7); c.lineTo(x + 5, y - 10); c.lineTo(x + 7, y - 7); c.moveTo(x + 6.5, y - 7); c.lineTo(x + 8, y - 10); c.lineTo(x + 9, y - 6.5); c.fill();
    hit('cat', x - 8, y - 11, 19, 12);
  }
  function indoor(b, t) {
    box(0, 0, W, HEIGHT, '#1a1613');
    c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = 1;
    for (let k = 0; k < 7; k++) { const x = hash('crack' + k) * W, y = 10 + hash('cy' + k) * 50; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6, y + 9); c.lineTo(x + 2, y + 18); c.lineTo(x + 9, y + 26); c.stroke(); }
    c.globalAlpha = 0.5; box(W * 0.7, 18, 34, 22, '#241e19'); c.globalAlpha = 1;   // where the wallpaper peeled
    const wx = W * 0.06;   // a small window and the night outside
    box(wx, 14, 52, 38, '#0a1428'); hit('window', wx, 14, 52, 38); dot(wx + 40, 24, 5, '#e8e3c8', 0.8);
    for (let k = 0; k < 5; k++) dot(wx + 6 + hash('st' + k) * 40, 18 + hash('sy' + k) * 28, 0.8, '#fff', blink('w' + k, t, 0.7) ? 0.8 : 0.2);
    c.strokeStyle = '#3a3029'; c.lineWidth = 2; c.strokeRect(wx, 14, 52, 38); c.beginPath(); c.moveTo(wx + 26, 14); c.lineTo(wx + 26, 52); c.stroke();
    box(0, HEIGHT - 20, W, 20, '#120e0b');
    c.strokeStyle = 'rgba(255,255,255,.04)'; for (let x = 0; x < W; x += 38) { c.beginPath(); c.moveTo(x, HEIGHT - 20); c.lineTo(x - 10, HEIGHT); c.stroke(); }
    const k = t - bulbKick, out = t - bulbOut < BULB_DARK;
    const ang = Math.sin(t * 0.9) * 0.12 + (k < 4 ? Math.sin(k * 7) * 0.5 * Math.exp(-k * 1.2) : 0), bx = W * 0.5 + Math.sin(ang) * 26, by = Math.cos(ang) * 26;   // the bare bulb, swinging a little
    c.strokeStyle = '#4a4038'; c.lineWidth = 1; c.beginPath(); c.moveTo(W * 0.5, 0); c.lineTo(bx, by); c.stroke();
    const g = c.createRadialGradient(bx, by + 4, 0, bx, by + 4, 70); g.addColorStop(0, 'rgba(255,210,122,.22)'); g.addColorStop(1, 'rgba(255,210,122,0)');
    if (!out) { c.fillStyle = g; c.fillRect(bx - 70, by - 66, 140, 140); }
    dot(bx, by + 4, 4, out ? '#3b352d' : '#ffd27a', 0.9); hit('bulb', W * 0.5 - 18, 0, 36, 44);
    const dx = W * 0.22, dy = HEIGHT - 46, dw = W * 0.5;   // the desk
    box(dx, dy, dw, 4, '#4b3a2c'); box(dx + 4, dy + 4, 3, 26, '#3a2c21'); box(dx + dw - 7, dy + 4, 3, 26, '#3a2c21');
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
      box(tx, ty, 12, 28, '#22262d'); hit('workstation', tx - 1, ty, 14, 28); dot(tx + 6, ty + 5, 1.4, accent, blink('ws' + i, t, 2) ? 1 : 0.25);
      c.globalAlpha = 0.35; box(tx + 2, ty + 10, 8, 1, accent); box(tx + 2, ty + 13, 8, 1, accent); c.globalAlpha = 1;
    }
    for (let i = 0; i < Math.min(b.rack ?? 0, 4); i++) {   // racks against the back wall
      const rx = W - 30 - i * 22, ry = HEIGHT - 20 - 62;
      box(rx, ry, 18, 62, '#15181d'); hit('rack', rx, ry, 18, 62); c.strokeStyle = '#2c3138'; c.strokeRect(rx + 0.5, ry + 0.5, 17, 61);
      for (let r = 0; r < 10; r++) for (let k = 0; k < 3; k++) if (blink(`r${i}${r}${k}`, t, 3)) { c.globalAlpha = 0.8; box(rx + 3 + k * 5, ry + 4 + r * 5.6, 2, 2, k === 2 ? '#3fb950' : accent); c.globalAlpha = 1; }
    }
    if (b.grid) { box(dx - 26, dy - 10, 10, 14, '#2a241f'); hit('grid', dx - 29, dy - 13, 16, 20); dot(dx - 21, dy - 3, 1.6, '#ffb547', blink('meter', t, 1) ? 1 : 0.3); }
  }

  // ── outside: the skyline
  function sky(s, t) {
    const g = c.createLinearGradient(0, 0, 0, HEIGHT);
    g.addColorStop(0, '#04060b'); g.addColorStop(1, s.age >= 4 ? '#14203a' : '#101a2c');
    c.fillStyle = g; c.fillRect(0, 0, W, HEIGHT);
    for (let k = 0; k < 40; k++) dot(hash('sx' + k) * W, hash('sy' + k) * 70, 0.7, '#fff', blink('tw' + k, t, 0.5) ? 0.7 : 0.25);
    const b = s.b;
    if (s.age >= 4 || b.lunarfab) {   // the Moon, with factory lights as you build them
      const mx = W - 46, my = 24; dot(mx, my, 13, '#cfd3da', 0.9); hit(b.lunarfab ? 'lunarfab' : 'moon', mx - 15, my - 15, 30, 30); dot(mx + 4, my - 3, 3, '#aab0ba', 0.8); dot(mx - 5, my + 4, 2, '#aab0ba', 0.8);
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
        dot(x, y, r, col, 0.9); hit(b[bid] ? bid : 'world:' + w, x - 8, y - 8, 16, 16);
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
    solar: (x, w, y, n, t, i) => { c.fillStyle = '#1d3a63'; c.beginPath(); c.moveTo(x, y - 3); c.lineTo(x + w - 4, y - 3); c.lineTo(x + w - 8, y - 10); c.lineTo(x + 4, y - 10); c.fill();
      const p = (t * 0.25 + hash('so' + i)) % 1; c.globalAlpha = 0.5; box(x + 4 + p * (w - 14), y - 10, 3, 7, '#9fc6ff'); c.globalAlpha = 1; },
    robosolar: (x, w, y, n, t, i) => { PIECES.solar(x, w, y, n, t, i); const p = (Math.sin(t * 0.8 + i) + 1) / 2; box(x + p * (w - 8), y - 14, 4, 4, '#c9d1d9'); },
    nuclear: (x, w, y, n, t, i) => { c.fillStyle = '#4a5260'; c.beginPath(); c.moveTo(x + 2, y); c.quadraticCurveTo(x + w * 0.32, y - 18, x + 6, y - 34); c.lineTo(x + w - 10, y - 34); c.quadraticCurveTo(x + w * 0.6, y - 18, x + w - 4, y); c.fill();
      for (let k = 0; k < 5; k++) { const p = (t * 0.2 + k / 5 + hash('n' + i)) % 1; dot(x + w / 2 - 3 + Math.sin(p * 5 + k) * 4, y - 36 - p * 30, 4 + p * 6, '#c9d1d9', 0.22 * (1 - p)); } },
    fusion: (x, w, y, n, t, i) => { box(x + 2, y - 14, w - 6, 14, '#232b36'); c.save(); c.globalAlpha = 0.5 + 0.3 * Math.sin(t * 3 + i); c.strokeStyle = accent; c.lineWidth = 2; c.beginPath(); c.ellipse(x + w / 2 - 1, y - 20, w * 0.3, 4, 0, 0, 7); c.stroke(); c.restore(); },
    lab: (x, w, y, n, t, i) => { c.fillStyle = '#1f2a33'; c.beginPath(); c.arc(x + w / 2, y, w / 2 - 3, Math.PI, 0); c.fill(); dot(x + w / 2, y - w / 4, w / 6, accent, 0.25 + 0.2 * Math.sin(t * 2 + i)); },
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
  }

  function draw(s, t, still) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, HEIGHT);
    hits = [];
    cos = s.cos?.own ?? [];
    const inside = !(s.age >= 2 || OUTDOOR.some((id) => s.b[id]));
    if (inside) indoor(s.b, t); else outdoor(s, t);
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
      : id === 'window' ? 'star' : id === 'miner' ? 'crack' : id === 'orbitaldc' ? 'spin' : /^(habitat|marsfab|sunforge|abyss|titanlab)$/.test(id) || id.startsWith('world:') ? 'pulse' : id === 'bulb' ? 'none' : 'confetti';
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
    if (st.on && W > 0) {
      if (now - lastStyle > 1000) { accent = getComputedStyle(document.body).getPropertyValue('--accent').trim() || accent; lastStyle = now; if (!canvas.clientWidth !== !W || canvas.clientWidth !== W) resize(); }
      clock = now / 1000;
      if (st.still) {   // reduced motion: no movement; a poke only shows its line, the popped bulb only goes dark
        const live = pokes.length || clock - bulbOut < BULB_DARK + 0.1;
        const key = `${JSON.stringify(st.s.b)}|${st.s.cos?.own.length}|${st.s.age}|${st.s.settled}|${st.s.prestige.swarm}|${st.s.prestige.layers}|${accent}|${W}|${pokes.length}|${live ? Math.floor(clock * 4) : ''}`;
        if (key !== stillKey) { draw(st.s, live ? clock : 0, true); stillKey = key; }
      } else if (now - lastDraw > 1000 / FPS) { draw(st.s, clock); lastDraw = now; stillKey = ''; }
    } else if (st.on && canvas.clientWidth) resize();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
