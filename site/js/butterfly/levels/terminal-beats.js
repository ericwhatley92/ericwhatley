// terminal-beats.js: what you see and hear for every nudge and rule in Terminal B. Each beat is an async
// function (b, ev) run by world/living.js; b is the director (cast in b.A, persistent state in b.state).
import { BACK, MID, FRONT, WALK_Y, LOUNGE_Y, DOOR, WALKWAY, FLIGHTS, person, traveller, roller, suitcase } from './terminal-world.js';
import { W, kill, rnd, pick, el, particle } from '../world/core.js';
import { Person } from '../world/rigs.js';

// ── helpers ──────────────────────────────────────────────────────────
const Y = { mid: MID, front: FRONT, back: BACK, shopIn: LOUNGE_Y };
/** Put someone on stage (if they aren't already) in a layer at x. */
function on(p, x, layer = 'mid', y = Y[layer]) {
  if (p.vis && p.g.parentNode === W.L[layer]) return p;
  p.into(layer); Object.assign(p, { vis: true, x, y, rot: 0 }); return p;
}
const lounging = (p) => p.vis && p.g.parentNode === W.L.shopIn;
/** Walk into the lounge and sit in the armchair. */
async function toLounge(b, p) {
  on(p, p.vis ? p.x : -60, 'mid');
  await b.walk(p, DOOR.lounge, 130);
  p.into('shopIn'); p.y = LOUNGE_Y;
  await b.walk(p, 150, 110);
  p.face = 1; p.sit(); p.y = LOUNGE_Y - 6;
}
async function outLounge(b, p) {
  if (!lounging(p)) return;
  await p.rest(0.2); p.y = LOUNGE_Y;
  await b.walk(p, DOOR.lounge, 130);
  p.into('mid'); p.y = MID;
}
function seat(p, x) { p.face = 1; p.sit(); p.y = FRONT - 22; p.x = x; }
function crowd(b, n, x0, x1, layer = 'mid', o = {}) {
  return Array.from({ length: n }, () => { const p = traveller(W.L[layer], o); p.x = rnd(x0, x1); p.y = Y[layer] + rnd(-8, 6); p.face = Math.random() < 0.5 ? 1 : -1; return p; });
}
async function arrive(b, arr, from, run = false) {
  await Promise.all(arr.map(async (p, i) => { const x = p.x; p.x = from + (from < 800 ? -i * 26 : i * 26); await b.wait(i * 0.06); await b.walk(p, x, run ? rnd(250, 320) : rnd(150, 220), run); }));
}
function leave(b, arr, to) {
  return Promise.all(arr.filter((p) => p.vis).map(async (p) => { await b.wait(rnd(0, 0.4)); await b.walk(p, to ?? (p.x < 800 ? -80 : 1680), rnd(170, 240)); kill(p); }));
}
const face = (arr, x) => arr.forEach((p) => { p.face = p.x < x ? 1 : -1; });
/** Airport announcement from the ceiling speakers. */
async function pa(b, text) {
  b.sfx('chime');
  await b.wait(0.9);
  await b.say({ x: 800, y: 130 }, text, { voice: 1.05, size: 20, dur: 1.6 + text.length * 0.02 });
}
async function phoneBuzz(b, p, text, dead = false) {
  p.holding('phone');
  if (!dead) b.sfx('buzz', p.x);
  await p.pose({ armF: 140, elbowF: 140, head: 14 }, 0.25);
  await b.wait(0.4);
  if (dead) { for (let i = 0; i < 3; i++) { b.sfx('click', p.x); await b.wait(0.25); } }
  await b.say(p, text);
  await p.rest(0.25); p.holding('none');
}
const zz = (b, p, key) => { const S = b.state; S[key] = b.every(1.3, () => { if (!S[key] || !p.vis) return false; b.burst('z', p.x + p.face * 10, p.y - 120 * p.s, { n: 1, vx: [6, 12], vy: [-26, -18], g: -4, life: 2, sway: 8 }); }); };
const unz = (b, key) => { if (b.state[key]) { b.state[key](); b.state[key] = null; } };
async function medal(b, dog) {
  b.sfx('tada');
  b.emote(dog, 'star', { icon: true, dur: 1.8 });
  b.burst('spark', dog.x, dog.y - 60, { n: 10, g: 200, life: 1, spread: 30 });
  b.burst('confetti', dog.x, dog.y - 120, { n: 14, g: 300, life: 1.4 });
  dog.wagAmp = 34; dog.wag = 8;
  await b.wait(1.2);
}
/** Bags pile up at the jammed hatch. */
async function pileUp(b, n = 6) {
  const S = b.state; S.piled = S.piled || [];
  b.look(990, 600, 1.6, 0.8);
  b.sfx('grind', 990);
  for (let i = 0; i < n; i++) {
    const k = S.piled.length, s = suitcase(b.A.pile, {});
    s.x = 990 + ((k % 4) - 1.5) * 30; s.y = 560; s.s = 0.8; s.rot = rnd(-15, 15);
    S.piled.push(s);
    await b.tween(s, { y: 692 - Math.floor(k / 4) * 22 }, 0.22, 'in');
    b.sfx('thud', 990);
  }
}
/** Two bags in the hatch swap tags. */
async function swapTags(b, k1, k2, label) {
  const A = b.A;
  b.look(990, 600, 2, 0.8);
  const a = suitcase(A.beltBags, k1), c = suitcase(A.beltBags, k2);
  Object.assign(a, { x: 965, y: 618, s: 0.8 }); Object.assign(c, { x: 1012, y: 618, s: 0.8 });
  await b.wait(0.4);
  b.sfx('snip', 990);
  const ta = a.tag.getAttribute('fill'), tc = c.tag.getAttribute('fill');
  a.tag.setAttribute('fill', '#ff8a3d'); c.tag.setAttribute('fill', '#2f5fd0');
  b.burst('spark', 990, 600, { n: 6, g: 100, life: 0.6, spread: 30 });
  void ta; void tc;
  if (label) await b.say({ x: 990, y: 540 }, label, { voice: false, size: 18 });
  await b.wait(0.4);
  await Promise.all([b.tween(a, { x: 900 }, 1.2, 'lin'), b.tween(c, { x: 930 }, 1.3, 'lin')]);
  kill(a); kill(c);
}
/** The ground crew outside: 'fast', 'wilt' or back to normal. */
async function crew(b, mode) {
  const C = b.A.crew;
  b.look(1150, 300, 2.2, 0.9);
  if (mode === 'fast') {
    b.state.wired = true;
    await Promise.all(C.map(async (p, i) => { for (let k = 0; k < 4; k++) { await b.tween(p, { x: p.x + (k % 2 ? 40 : -40), armF: 150 }, 0.18); b.burst('spark', p.x, p.y - 40, { n: 1, g: 100, life: 0.4 }); } p.armF = 0; void i; }));
    b.sfx('whoosh', 1150);
  } else if (mode === 'wilt') {
    for (const p of C) p.pose({ crouch: 14, lean: 14, head: 20, armF: -10, armB: -10 }, 0.5);
    b.burst('water', 1150, 270, { n: 8, vy: [-60, -20], g: 300, life: 0.6, spread: 50, s: 0.6 });
    await b.wait(1);
  }
}
const ensureOkafor = (b) => { const o = b.A.okafor; if (!o.vis) { on(o, 470, 'mid'); o.holding('cup'); } return o; };
const cut = (b, title, icons, o) => b.cut(title, icons, o);
function nextFlight(b) { const S = b.state; return FLIGHTS.map((f) => ({ ...f, ...(S.fl[f.id] || {}) })).filter((f) => !f.gone && f.t >= S.min - 5).sort((x, y) => x.t - y.t)[0]; }
async function flipBoard(b) {
  const rows = b.A.boardRows; const keep = rows.map((r) => r.map((t) => t.textContent));
  for (let k = 0; k < 6; k++) { b.sfx('click', 270); for (const r of rows) r[1].textContent = Math.random().toString(36).slice(2, 9).toUpperCase(); await b.wait(0.06); }
  rows.forEach((r, i) => r.forEach((t, j) => { t.textContent = keep[i][j]; }));
  b.state.paint?.();
}
/** Everyone runs for the exits (and remembers where they were). */
function everyone(b) { return W.things.filter((t) => t instanceof Person && t.vis && t.y > 600 && t !== b.A.barista && !t.isCrew); }

// ── the beats ────────────────────────────────────────────────────────
const plan = (thought) => { const f = async (b) => { const { you } = b.A; you.holding('none'); b.emote(you, 'watch', { icon: true }); await b.say(you, thought, { think: true }); }; f.noWalk = true; return f; };

const beats = {
  // ── your nudges (you have already walked over) ──
  'board.swap': async (b) => {
    const { you, panel } = b.A;
    you.face = 1;
    await you.pose({ armF: 175, elbowF: 0, head: -20 });
    b.sfx('squeak', 380);
    await b.tween(panel, { rot: 70 }, 0.2);
    for (let i = 0; i < 4; i++) { b.sfx('click', 380); await you.pose({ armF: 168 }, 0.08); await you.pose({ armF: 178 }, 0.08); }
    const f = nextFlight(b);
    if (f) { const swap = { B7: 'B9', B9: 'B7', B5: 'B3', B3: 'B5', B12: 'B3' }[f.gate] || 'B9'; b.flight(f.id, { gate: swap, realGate: f.gate }); }
    await flipBoard(b);
    await b.tween(panel, { rot: 24 }, 0.2);
    await you.rest();
    await b.say(you, 'Heh.');
  },
  'pa.upgrades': async (b) => {
    const { you, wendell } = b.A;
    wendell.busy = true; await b.walk(wendell, 1290, 80);
    you.face = 1;
    await you.pose({ lean: 12, armF: 80, elbowF: 60 });
    b.sfx('chime'); await b.wait(0.8);
    you.mouth = 'grin';
    await b.say(you, '"FREE FIRST-CLASS UPGRADES at the next departing gate!"', { size: 20, dur: 1.8 });
    await you.rest(); you.mouth = 'flat';
    b.walk(wendell, 1230, 80).then(() => { wendell.face = -1; wendell.busy = false; });
  },
  'pa.karaoke': async (b) => {
    const { you, wendell } = b.A;
    wendell.busy = true; await b.walk(wendell, 1290, 80);
    you.face = 1;
    await you.pose({ lean: 12, armF: 80, elbowF: 60 });
    b.sfx('chime'); await b.wait(0.8);
    await b.say(you, '"Karaoke for Wendell, 7 p.m., Gate B7! Everyone welcome!"', { size: 20, dur: 1.8 });
    b.emote(wendell, '!?');
    await you.rest();
    b.walk(wendell, 1230, 80).then(() => { wendell.face = -1; wendell.busy = false; });
  },
  'kiosk.decaf': async (b) => {
    const { you, barista, beans } = b.A;
    barista.busy = true; barista.face = -1; barista.armF = 100;
    you.face = -1;
    await you.pose({ crouch: 18, armF: 70, elbowF: 30 });
    for (let i = 0; i < 4; i++) { b.sfx('rustle', 470); await you.pose({ armF: 90 }, 0.12); await you.pose({ armF: 60 }, 0.12); }
    beans.textContent = 'EXTRA BOLD*'; beans.setAttribute('fill', '#bbb');
    await you.rest();
    barista.busy = false; barista.face = 1;
    b.emote(you, '🤫');
    await b.say(you, 'Nobody will notice.', { think: true });
  },
  'kiosk.espresso': async (b) => {
    const { you, barista } = b.A;
    barista.busy = true;
    for (let i = 0; i < 4; i++) { b.sfx('spray', 440); b.burst('steam', 440, 590, { n: 2, vy: [-40, -20], g: -10, life: 1, sway: 6 }); await b.wait(0.2); }
    barista.busy = false;
    you.holding('tray'); await you.pose({ armF: 70, elbowF: 70 });
    await b.walk(you, 990, 170);
    you.face = 1;
    await you.pose({ armF: 100, elbowF: 20 });
    b.sfx('rustle', 990); you.holding('none');
    await you.rest();
    await crew(b, 'fast');
    await b.say({ x: 1150, y: 250 }, 'WOO!', { voice: 1.2, size: 18 });
  },
  'belt.tags': async (b) => {
    const { you } = b.A;
    you.face = 1;
    await you.pose({ lean: 18, armF: 100, elbowF: 10 });
    await swapTags(b, { color: '#2f5fd0' }, { color: '#e2403a' });
    await you.rest();
  },
  'belt.jam': async (b, ev) => {
    const { you } = b.A, S = b.state;
    you.face = 1;
    you.holding('umbrella');
    await you.pose({ lean: 18, armF: 100, elbowF: 0 });
    b.sfx('scrape', 990);
    you.holding('none');
    S.beltJam = ev.time + 60;
    b.sfx('grind', 990); b.shake(5);
    b.pow('GRRK!', 990, 520, { size: 40 });
    await you.rest();
    await pileUp(b, 4);
  },
  'biscuit.cheese': async (b) => {
    const { you, biscuit } = b.A;
    you.face = -1; you.holding('briefcase');
    await you.pose({ crouch: 10, armF: 50 });
    await b.tween(biscuit, { head: 30 }, 0.3);
    for (let i = 0; i < 3; i++) { b.sfx('sip', biscuit.x); await b.tween(biscuit, { head: 24 }, 0.12); await b.tween(biscuit, { head: 32 }, 0.12); }
    await b.tween(biscuit, { hopY: -6 }, 0.15);
    biscuit.tail = 10; biscuit.wagAmp = 0;
    b.emote(biscuit, '!');
    await you.rest(); you.holding('none');
    await b.say(you, 'Uh-oh.');
  },
  'biscuit.salami': async (b) => {
    const { you, biscuit, handler } = b.A;
    handler.face = -1;
    you.face = -1; you.holding('sandwich');
    await you.pose({ crouch: 18, armF: 40, elbowF: 0 });
    biscuit.carry('sandwich'); you.holding('none');
    b.sfx('sip', biscuit.x);
    for (let i = 0; i < 3; i++) { await b.tween(biscuit, { jaw: 25 }, 0.1); await b.tween(biscuit, { jaw: 0 }, 0.1); }
    biscuit.carry(null); b.emote(biscuit, '♥');
    await you.rest(); handler.face = 1;
  },
  'walkway.reverse': async (b) => {
    const { you, walkSwitch } = b.A, S = b.state;
    you.face = -1;
    await you.pose({ crouch: 12, armF: 60 });
    b.sfx('clang', 572);
    walkSwitch.lever.setAttribute('transform', 'rotate(40 0 -40)');
    S.walkDir = -1;
    b.sfx('grind', 800);
    await you.rest();
    (async () => { await b.wait(12); S.walkDir = 1; walkSwitch.lever.setAttribute('transform', ''); })();
  },
  'gerald.crumbs': async (b) => {
    const { you, gerald } = b.A;
    you.face = 1;
    b.look(760, 400, 1.2, 1);
    await you.pose({ armF: 160, elbowF: 0 });
    b.sfx('rustle', 735);
    for (let x = 740; x <= 810; x += 14) b.burst('crumb', x, BACK - 10, { n: 2, vx: [-10, 10], vy: [-20, 0], g: 400, life: Infinity, rest: BACK + 4 });
    await you.rest();
    gerald.busy = true; gerald.flying = true; gerald.flap = 1;
    b.sfx('flap', 735, { n: 10 });
    await b.tween(gerald, { y: 400, x: 745 }, 0.6, 'in');
    gerald.into('back');
    await b.tween(gerald, { y: BACK, x: 760 }, 0.4, 'out');
    gerald.flying = false; gerald.flap = 0; gerald.face = 1;
    for (let i = 0; i < 4; i++) { await b.tween(gerald, { peck: 50, x: gerald.x + 12 }, 0.18); await b.tween(gerald, { peck: 0 }, 0.12); }
    b.sfx('coo', 800);
  },
  'gerald.shoo': async (b) => {
    const { you, gerald } = b.A;
    you.face = 1;
    for (let i = 0; i < 3; i++) { await you.pose({ armF: 170, armB: 170, elbowF: 0 }, 0.14); b.sfx('whoosh', you.x); await you.pose({ armF: 70, armB: 70 }, 0.14); }
    b.yell(you, 'SHOO!');
    gerald.busy = true; gerald.flying = true; gerald.flap = 1;
    b.sfx('flap', 735, { n: 14 });
    b.burst('feather', 735, 60, { n: 4, g: 40, life: 2, sway: 30 });
    await b.tween(gerald, { x: 640, y: 380 }, 0.8, 'io');
    gerald.into('wall');
    await b.tween(gerald, { x: 620, y: 470, s: 0.8 }, 0.4);
    gerald.vis = false;
    await you.rest();
  },
  'dutyfree.spray': async (b) => {
    const { you } = b.A, S = b.state;
    you.face = -1;
    await you.pose({ armF: 80, elbowF: 20 });
    for (let i = 0; i < 8; i++) {
      b.sfx('spray', 660);
      const x = 640 + rnd(-30, 30);
      for (let k = 0; k < 3; k++) { const n = el('ellipse', { rx: 18, ry: 12, fill: pick(['#ff9ad5', '#e8b0ff']), opacity: 0.3 }, W.L.fx); particle(n, { x, y: 620, vx: rnd(-80, 80), vy: rnd(-60, -20), g: -10, life: 2, sway: 20, s: 1 }); }
      await b.wait(0.12);
    }
    await b.tween(S, { perfume: 1 }, 1.2);
    await you.rest();
    you.eyes = 'closed'; await b.say(you, 'Achoo!'); you.eyes = 'open';
  },
  'thermostat.heat': async (b) => {
    const { you } = b.A, S = b.state;
    you.face = -1;
    b.look(890, 520, 2, 0.8);
    await you.pose({ armF: 120, elbowF: 40 });
    for (let i = 0; i < 6; i++) { b.sfx('click', 882); await b.wait(0.1); }
    await b.tween(S, { temp: 88 }, 1.4);
    S.paint?.();
    await you.rest();
    await b.say(you, '88. Toasty.');
  },
  'lounge.hide': plan('When the ambassador steps away…'),
  'lounge.brie': plan('Brie omelette. Life-changing.'),
  'kask.note': async (b) => {
    const { you, note } = b.A;
    you.face = 1;
    await you.pose({ crouch: 14, armF: 60 });
    you.holding('note'); await b.wait(0.2); you.holding('none');
    note.vis = true; b.sfx('rustle', 1205);
    await you.rest();
    b.emote(you, '♥');
  },
  'charging.unplug': async (b) => {
    const { you, charger } = b.A, S = b.state;
    you.face = 1;
    await you.pose({ crouch: 18, armF: 40 });
    b.sfx('pop', 1395);
    charger.plug.setAttribute('d', 'M22,-20 Q60,10 80,2');
    S.unplugged = true;
    b.sfx('powerdown');
    await you.rest();
    await b.say(you, 'Oops.');
  },
  'wendell.dream': async (b) => {
    const { you, wendell } = b.A;
    wendell.busy = true; wendell.armF = 0;
    await b.say(you, 'If you weren\'t a gate agent?');
    wendell.head = -12; wendell.eyes = 'happy';
    await b.say(wendell, 'Sing. Lounge singer.');
    wendell.eyes = 'sad';
    await b.say(wendell, 'Never had the nerve.');
    wendell.eyes = 'open'; wendell.head = 0; wendell.busy = false;
  },
  'june.trick': plan('Noon, Gate B9. Card trick.'),
  'june.space': plan('Noon, Gate B9. The Mars game.'),
  'vela.autograph': plan('Noon, Gate B12. The hoodie.'),
  'vela.uke': plan('Noon, Gate B12. Ukulele.'),

  // ── 6:00 · Captain Okafor and the Honolulu flight ──
  okafor: async (b) => {
    const { okafor, barista } = b.A;
    b.look(450, 600, 1.4, 1);
    on(okafor, -60, 'mid'); okafor.holding('none');
    await b.walk(okafor, 500, 160);
    okafor.face = -1; barista.busy = true; barista.face = 1;
    await b.say(okafor, 'Large, black.');
    b.sfx('spray', 440); await b.wait(0.4);
    okafor.holding('cup'); barista.busy = false;
    if (b.happens('swap_f1') || b.happens('rev_f1')) return;
    await b.walk(okafor, DOOR.b7, 160);
    okafor.vis = false;
  },
  swap_f1: async (b) => {
    const o = ensureOkafor(b);
    b.look(320, 500, 1.4, 1);
    await b.walk(o, 330, 150);
    await o.pose({ head: -24 }); await b.wait(0.5); await o.rest();
    await b.say(o, 'B9. Right.');
    await b.walk(o, -80, 170);
    o.vis = false;
  },
  up_f1: async (b) => {
    const { wendell } = b.A, S = b.state;
    b.look(1150, 620, 1.1, 1);
    const mob = crowd(b, 12, 1020, 1440); S.mobB7 = mob;
    await arrive(b, mob, -80, true);
    face(mob, 1220);
    b.state.crowdStop = b.loop('crowd', 1220);
    b.yell(mob[2], 'FIRST CLASS!'); b.yell(mob[7], 'ME FIRST!');
    wendell.busy = true; wendell.eyes = 'wide'; wendell.mouth = 'o';
    for (let i = 0; i < 6; i++) { await wendell.pose({ armF: 140, armB: 40 }, 0.12); await wendell.pose({ armF: 40, armB: 140 }, 0.12); }
    b.burst('water', wendell.x, wendell.y - 125, { n: 4, vy: [-60, -20], g: 300, life: 0.6, s: 0.6 });
    await b.say(wendell, 'One. At. A. Time.');
    wendell.eyes = 'open'; wendell.mouth = 'flat'; wendell.busy = false;
    (async () => { await b.wait(3); if (S.crowdStop) { S.crowdStop(); S.crowdStop = null; } await leave(b, mob, DOOR.b7); })();
  },
  jam_f1: async (b) => { await pileUp(b, 6); b.flight('f1', { status: 'DELAYED' }); },
  rev_f1: async (b) => {
    const o = ensureOkafor(b);
    b.look(850, 760, 1.3, 1);
    await b.walk(o, WALKWAY[1] - 10, 160);
    o.into('front'); o.y = WALK_Y; o.face = 1;
    o.walking = true;
    await b.wait(0.5);
    o.eyes = 'wide';
    b.yell(o, 'WHAT—?!');
    await b.tween(o, { x: WALKWAY[0] }, 2.2, 'lin');
    b.burst('coffee', o.x, o.y - 70, { n: 8, vx: [-80, 60], vy: [-120, -40], life: 0.8 });
    await b.walk(o, -80, 150);
    o.vis = false; o.eyes = 'open';
  },
  heat_f1: (b) => crew(b, 'wilt'),
  espresso_f1: (b) => crew(b, 'fast'),
  f1_early_go: async (b) => {
    const { cart } = b.A;
    b.look(1150, 290, 1.6, 1);
    b.flight('f1', { gone: true });
    await b.takeoff('B7');
    cart.bags.style.display = '';
    await b.say({ x: 1080, y: 270 }, 'Wait—the bags!', { voice: 1, size: 18 });
  },
  f1_late_go: async (b) => {
    const { wendell, okafor } = b.A;
    if (!okafor.vis) { on(okafor, -60, 'mid'); okafor.holding('cup'); }
    b.look(1200, 520, 1.2, 1);
    await b.run(okafor, DOOR.b7, 260); okafor.vis = false;
    b.flight('f1', { gone: true });
    b.takeoff('B7');
    await b.wait(1.4);
    wendell.busy = true;
    b.look(1230, 560, 2, 0.8);
    await b.wait(0.4);
    wendell.mouth = 'grin'; wendell.eyes = 'happy';
    b.sfx('laugh', 1230);
    b.yell(wendell, 'HA! HA HA!');
    for (let i = 0; i < 3; i++) { await wendell.pose({ lean: -10, head: -14 }, 0.15); await wendell.pose({ lean: 0, head: 0 }, 0.15); }
    wendell.mouth = 'smile'; wendell.busy = false;
  },
  tags_f1: (b) => swapTags(b, { color: '#ff8ae0' }, { kind: 'black' }, 'HNL ↔ GVA'),
  bags_mixed: (b) => cut(b, 'Geneva and Honolulu, 6 p.m.', ['luggage', 'shirt', 'globe']),

  // ── Ambassador Thorne ──
  thorne: async (b) => {
    const { thorne, you, chair, case: bc, buffet } = b.A;
    b.look(200, 560, 1.4, 1);
    on(thorne, -60, 'mid'); thorne.holding('briefcase');
    await toLounge(b, thorne);
    thorne.holding('none'); bc.vis = true;
    if (b.has('thorne_brie')) {
      await b.walk(you, DOOR.lounge + 20, 170); you.face = -1;
      await b.say(you, 'Try the brie omelette. Life-changing.');
      await b.say(thorne, 'Then I must.');
    }
    if (b.has('case_hidden')) {
      await thorne.rest(); thorne.y = LOUNGE_Y;
      await b.walk(thorne, 225, 60); thorne.face = 1; thorne.holding('cup');
      on(you, DOOR.lounge + 20, 'mid');
      await b.walk(you, DOOR.lounge, 160);
      you.into('shopIn'); you.y = LOUNGE_Y;
      await b.walk(you, 175, 120); you.face = -1;
      await you.pose({ crouch: 18, armF: 50 });
      chair.g.parentNode.insertBefore(bc.g, chair.g);
      await b.tween(bc, { x: 126 }, 0.4);
      b.sfx('scrape', 150);
      await you.rest();
      await b.walk(you, DOOR.lounge, 160); you.into('mid'); you.y = MID;
      await b.walk(you, 380, 160);
      await b.walk(thorne, 150, 60); thorne.face = 1; thorne.sit(); thorne.y = LOUNGE_Y - 6; thorne.holding('none');
    }
    void buffet;
  },
  swap_f2: async (b) => {
    const { thorne, case: bc } = b.A;
    b.look(300, 520, 1.3, 1);
    await outLounge(b, thorne); thorne.holding('briefcase'); bc.vis = false;
    await b.walk(thorne, 300, 120);
    await thorne.pose({ head: -24 }); await b.wait(0.6); await thorne.rest();
    await b.say(thorne, 'B9. The far end.');
    await b.walk(thorne, 1680, 150);
    thorne.vis = false;
  },
  up_f2: async (b) => {
    const { thorne, case: bc } = b.A, S = b.state;
    b.look(900, 620, 1.05, 1);
    const mob = crowd(b, 12, 1020, 1440); S.mobB7 = mob;
    await arrive(b, mob, -80, true); face(mob, 1220);
    S.crowdStop = b.loop('crowd', 1220);
    b.yell(mob[3], 'UPGRADE ME!');
    await outLounge(b, thorne); thorne.holding('briefcase'); bc.vis = false;
    await b.walk(thorne, 1180, 150);
    await b.say(thorne, 'Excuse me. Diplomat.');
    await b.walk(thorne, DOOR.b7, 120);
    thorne.vis = false;
    (async () => { await b.wait(2); if (S.crowdStop) { S.crowdStop(); S.crowdStop = null; } await leave(b, mob); })();
  },
  espresso_f2: async (b) => { await crew(b, 'fast'); b.flight('f2', { t: 575, status: 'BOARDING' }); },
  jam_f2: async (b) => { await pileUp(b, 6); b.flight('f2', { t: 660, status: 'DELAYED' }); },
  brie: async (b) => {
    const { thorne, cleaner } = b.A;
    b.look(160, 560, 2, 1);
    on(cleaner, DOOR.lounge, 'shopIn'); cleaner.holding('tray');
    await b.walk(cleaner, 190, 80); cleaner.face = -1;
    await b.wait(0.3); cleaner.holding('none');
    thorne.holding('sandwich');
    for (let i = 0; i < 3; i++) { await thorne.pose({ armF: 130, elbowF: 140 }, 0.2); b.sfx('sip', 150); await thorne.pose({ armF: 60, elbowF: 60 }, 0.2); }
    thorne.holding('none'); thorne.eyes = 'happy';
    b.emote(thorne, '♥');
    await b.say(thorne, 'Five stars. Ten, if I could.');
    thorne.eyes = 'open';
    await b.walk(cleaner, DOOR.lounge, 90); cleaner.vis = false;
  },
  brie_chase: async (b) => {
    const { thorne, biscuit, handler, case: bc } = b.A, S = b.state;
    b.look(300, 620, 1.1, 1);
    thorne.holding('sandwich');
    biscuit.head = -20; b.emote(biscuit, '!');
    await b.wait(0.4);
    S.leash = false;
    biscuit.walking = true; biscuit.cadence = 22; biscuit.face = -1;
    b.yell(handler, 'BISCUIT!');
    await b.tween(biscuit, { x: DOOR.lounge }, 0.8, 'in');
    biscuit.into('shopIn'); biscuit.y = LOUNGE_Y;
    await b.tween(biscuit, { x: 175 }, 0.4, 'lin');
    thorne.holding('none'); biscuit.carry('sandwich'); b.sfx('bark', 175);
    thorne.eyes = 'angry'; thorne.mouth = 'yell';
    biscuit.face = 1;
    await b.tween(biscuit, { x: DOOR.lounge }, 0.4, 'lin');
    biscuit.into('mid'); biscuit.y = MID + 4;
    const run = b.tween(biscuit, { x: 1700 }, 2.2, 'lin');
    await thorne.rest(0.1); thorne.y = LOUNGE_Y; bc.vis = false;
    await b.run(thorne, DOOR.lounge, 280); thorne.into('mid'); thorne.y = MID;
    b.yell(thorne, 'MY OMELETTE!');
    await Promise.all([run, b.run(thorne, 1700, 300)]);
    biscuit.vis = false; thorne.vis = false; biscuit.walking = false;
  },
  brie_caught: async (b) => {
    const { thorne, biscuit, handler } = b.A, S = b.state;
    b.look(650, 640, 1.4, 1);
    Object.assign(biscuit, { vis: true, x: 1700, face: -1 }); biscuit.into('mid'); biscuit.y = MID + 4; biscuit.walking = true;
    on(thorne, 1760, 'mid');
    await Promise.all([b.tween(biscuit, { x: 640 }, 2, 'out'), b.run(thorne, 720, 300)]);
    biscuit.walking = false; biscuit.carry(null);
    thorne.face = -1; thorne.eyes = 'angry';
    await thorne.pose({ armF: 60, armB: 60, elbowF: 110, elbowB: 110 });
    b.sfx('sip', 640); b.emote(biscuit, '♥');
    await b.say(thorne, 'It\'s… gone.');
    await thorne.rest(); thorne.eyes = 'open'; thorne.mouth = 'flat';
    await b.walk(handler, 600, 140);
    S.leash = true; biscuit.into('front'); biscuit.y = FRONT + 4;
    await Promise.all([b.walk(handler, 430, 120), (async () => { biscuit.walking = true; await b.tween(biscuit, { x: 490 }, 1.2); biscuit.walking = false; })()]);
    handler.face = 1; biscuit.face = 1;
    await toLounge(b, thorne); b.A.case.vis = true;
  },
  hide_search: async (b) => {
    const { thorne } = b.A, S = b.state;
    b.look(160, 560, 1.8, 1);
    await thorne.pose({ lean: 20, armF: -40, elbowF: 0 });
    b.emote(thorne, '?');
    await b.wait(0.6);
    await thorne.rest(); thorne.y = LOUNGE_Y;
    thorne.eyes = 'wide'; thorne.mouth = 'o';
    b.yell(thorne, 'My briefcase!');
    for (let i = 0; i < 3; i++) {
      await b.walk(thorne, i % 2 ? 80 : 230, 220, true);
      b.burst('paper', thorne.x, LOUNGE_Y - 60, { n: 4, vy: [-260, -100], g: 400, life: 1.2, spin: 300, layer: 'shopIn' });
      b.sfx('rustle', thorne.x);
    }
    S.searching = true;
  },
  hide_found: async (b) => {
    const { thorne, cleaner, case: bc } = b.A, S = b.state;
    b.look(160, 560, 1.8, 1);
    on(cleaner, DOOR.lounge, 'shopIn');
    await b.walk(cleaner, 150, 90);
    await cleaner.pose({ crouch: 20, armF: 50 });
    bc.vis = false; cleaner.holding('briefcase');
    await cleaner.rest();
    await b.say(cleaner, 'Under the chair, ma\'am.');
    cleaner.holding('none'); thorne.holding('briefcase');
    thorne.eyes = 'happy'; thorne.mouth = 'smile';
    await thorne.pose({ armF: 70, armB: 70, elbowF: 110, elbowB: 110 });
    b.emote(thorne, '♥');
    await b.wait(0.6); await thorne.rest();
    S.searching = false;
    await b.walk(cleaner, DOOR.lounge, 100); cleaner.vis = false;
    await b.walk(thorne, 150, 80); thorne.face = 1; thorne.sit(); thorne.y = LOUNGE_Y - 6; thorne.holding('none'); bc.vis = true; bc.x = 172;
  },
  case_left: async (b) => {
    const { cleaner, case: bc } = b.A;
    b.look(160, 560, 1.6, 1);
    on(cleaner, DOOR.lounge, 'shopIn');
    await b.walk(cleaner, 150, 90);
    await cleaner.pose({ crouch: 20, armF: 50 });
    bc.vis = false; cleaner.holding('briefcase');
    await cleaner.rest();
    await b.say(cleaner, 'Lost and Found, then.');
    await b.walk(cleaner, DOOR.lounge, 100); cleaner.into('mid'); cleaner.y = MID;
    await b.walk(cleaner, -80, 120); cleaner.vis = false; cleaner.holding('none');
  },
  decaf_doze: async (b) => {
    const { thorne } = b.A;
    b.look(160, 560, 1.8, 1);
    thorne.holding('cup'); b.sfx('sip', 150);
    await thorne.pose({ armF: 120, elbowF: 140 }); await thorne.pose({ armF: 30, elbowF: 40 });
    thorne.holding('none');
    for (const h of [10, 4, 18, 24]) await b.tween(thorne, { head: h }, 0.4);
    thorne.eyes = 'closed';
    zz(b, thorne, 'thorneZ'); b.sfx('snore', 150);
    await b.wait(0.8);
  },
  decaf_wake: async (b) => {
    const { thorne } = b.A;
    unz(b, 'thorneZ');
    thorne.eyes = 'wide'; thorne.head = 0;
    b.emote(thorne, '!');
    b.sfx('gasp', 150);
    await b.say(thorne, 'What time is it?!');
    thorne.eyes = 'open';
  },
  thorne_boards: async (b) => {
    const { thorne, case: bc } = b.A;
    b.look(700, 600, 1.05, 1);
    await outLounge(b, thorne); thorne.holding('briefcase'); bc.vis = false;
    await b.walk(thorne, DOOR.b7, 150);
    thorne.vis = false;
  },
  f2_early_miss: async (b) => {
    const { thorne, case: bc } = b.A;
    b.flight('f2', { gone: true });
    b.look(1150, 420, 1.1, 1);
    const go = b.takeoff('B7');
    await outLounge(b, thorne); thorne.holding('briefcase'); bc.vis = false;
    await b.walk(thorne, 1200, 170);
    thorne.face = 1; b.emote(thorne, '!?');
    await go;
    await b.say(thorne, 'It left EARLY?');
    await toLounge(b, thorne); thorne.holding('none'); bc.vis = !b.has('case_hidden');
  },
  thorne_miss: async (b) => {
    const { thorne, case: bc } = b.A;
    b.flight('f2', { gone: true });
    b.look(1150, 300, 1.2, 1);
    await b.takeoff('B7');
    if (b.has('thorne_lost') && !b.has('evacuated')) {
      on(thorne, 1700, 'mid'); thorne.holding('briefcase');
      await b.run(thorne, 1250, 280);
      thorne.eyes = 'sad'; await b.say(thorne, 'No, no, no…');
      thorne.eyes = 'open';
      await toLounge(b, thorne); thorne.holding('none'); bc.vis = true;
    } else if (lounging(thorne) && !b.has('thorne_dozing')) { b.emote(thorne, '!?'); await b.wait(0.6); }
  },
  thorne_late_board: async (b) => beats.thorne_boards(b),
  thorne_miss_late: async (b) => { b.flight('f2', { gone: true }); b.look(1150, 300, 1.2, 1); await b.takeoff('B7'); },
  rebook: async (b) => {
    const { thorne } = b.A;
    if (!thorne.vis) { on(thorne, 150, 'shopIn', LOUNGE_Y - 6); thorne.sit(); }
    b.look(thorne.x, thorne.y - 80, 1.8, 0.8);
    await phoneBuzz(b, thorne, 'Six-thirty? Next to KASK?');
    b.emote(thorne, '💢');
  },
  no_rebook: async (b) => {
    const { thorne } = b.A;
    if (!thorne.vis) { on(thorne, 150, 'shopIn', LOUNGE_Y - 6); thorne.sit(); }
    b.look(thorne.x, thorne.y - 80, 1.8, 0.8);
    await phoneBuzz(b, thorne, 'Hello? …Dead.', true);
  },
  tags_f2: (b) => swapTags(b, { kind: 'black' }, { kind: 'floral' }, 'GVA ↔ HNL'),
  hawaiian: (b) => cut(b, 'Geneva: the summit dinner', ['diplomat', 'shirt', 'star'], { night: true }),

  // ── Commander Sato and Gerald ──
  sato: async (b) => {
    const { sato, satoBag } = b.A;
    b.look(780, 580, 1.4, 1);
    on(sato, 1700, 'back'); roller(sato, '#596b8a');
    await b.walk(sato, 790, 150);
    sato.gRoller.remove(); sato.gRoller = null;
    satoBag.vis = true; satoBag.x = 820;
    sato.face = 1; sato.holding('phone');
    await sato.pose({ armF: 110, elbowF: 120, head: 14 });
  },
  rev_f2: async (b) => {
    const { sato, satoBag } = b.A;
    b.look(840, 720, 1.1, 1);
    await sato.rest(); sato.holding('none');
    await b.walk(sato, WALKWAY[1] - 20, 150);
    sato.into('front'); sato.y = WALK_Y; sato.face = 1;
    sato.mouth = 'grin'; sato.eyes = 'happy';
    b.sfx('laugh', 900);
    await sato.pose({ armF: 90, armB: 90, elbowF: 0, elbowB: 0 });
    b.say(sato, 'Ha! Backward!');
    await b.tween(sato, { x: WALKWAY[0] + 20 }, 2, 'lin');
    b.sfx('thud', 820);
    satoBag.rot = -90; satoBag.open.setAttribute('opacity', 1); satoBag.lid.setAttribute('opacity', 0);
    b.burst('paper', 830, BACK - 20, { n: 4, vx: [-80, 80], vy: [-160, -60], g: 500, life: Infinity, rest: BACK + 6, layer: 'back' });
    await sato.rest(); sato.eyes = 'open'; sato.mouth = 'smile';
    sato.into('back'); sato.y = BACK;
    await b.walk(sato, 790, 150); sato.face = 1;
  },
  heat_f2: async (b) => {
    const { sato } = b.A;
    b.look(790, 600, 1.6, 1);
    b.burst('water', sato.x, sato.y - 125, { n: 3, vy: [-40, -20], g: 300, life: 0.6, s: 0.6 });
    await sato.rest(); sato.holding('none');
    await sato.pose({ crouch: 30, legF: 80, legB: 80, kneeF: -70, kneeB: -70, head: 20 }, 0.6);
    sato.eyes = 'closed';
    zz(b, sato, 'satoZ'); b.sfx('snore', 790);
    await b.wait(0.8);
  },
  gerald_bag: async (b) => {
    const { gerald, satoBag } = b.A;
    b.look(810, 640, 2, 1);
    on(gerald, 780, 'back', BACK);
    for (let i = 0; i < 3; i++) { await b.tween(gerald, { x: gerald.x + 12, hop: 8 }, 0.12, 'out'); await b.tween(gerald, { hop: 0 }, 0.1, 'in'); }
    await b.tween(gerald, { x: satoBag.x, y: BACK - 26, hop: 12 }, 0.3, 'out');
    await b.tween(gerald, { y: BACK - 8, s: 0.6, op: 0 }, 0.3, 'in');
    gerald.vis = false; gerald.op = 1; gerald.s = 1;
    b.sfx('coo', 820);
    for (let i = 0; i < 2; i++) { await b.tween(satoBag, { rot: satoBag.rot + 6 }, 0.1); await b.tween(satoBag, { rot: satoBag.rot - 6 }, 0.1); }
  },
  gerald_sato: async (b) => {
    const { gerald, sato } = b.A;
    b.look(790, 620, 1.8, 1);
    on(gerald, 760, 'back', BACK);
    gerald.face = 1;
    for (let i = 0; i < 4; i++) { await b.tween(gerald, { x: gerald.x + 8, hop: 6 }, 0.12, 'out'); await b.tween(gerald, { hop: 0 }, 0.1, 'in'); }
    b.sfx('coo', 790);
    sato.face = -1; await sato.rest();
    sato.holding('sandwich');
    await sato.pose({ crouch: 22, armF: 40 });
    b.burst('crumb', gerald.x, BACK - 30, { n: 8, g: 600, life: Infinity, rest: BACK + 4, layer: 'back' });
    await b.say(sato, 'You and me both, buddy.');
    b.emote(gerald, '♥');
    await sato.rest(); sato.holding('none');
  },
  sweep: async (b) => {
    const { handler, biscuit, satoBag, gerald } = b.A, S = b.state;
    b.look(760, 640, 1.3, 1);
    handler.into('mid'); biscuit.into('mid'); handler.y = MID; biscuit.y = MID + 4;
    biscuit.walking = true;
    await Promise.all([b.walk(handler, 730, 120), b.tween(biscuit, { x: 790 }, 2.4, 'lin')]);
    biscuit.walking = false;
    for (let i = 0; i < 3; i++) { b.sfx('sip', 800); await b.tween(biscuit, { head: 30 }, 0.15); await b.tween(biscuit, { head: 14 }, 0.15); }
    b.sfx('thud', 790);
    await b.tween(biscuit, { hopY: -8, head: -10 }, 0.15);
    b.emote(biscuit, '!');
    await handler.pose({ crouch: 16, armF: 60 });
    b.sfx('flap', 820, { n: 14 });
    satoBag.open.setAttribute('opacity', 1);
    Object.assign(gerald, { vis: true, x: satoBag.x, y: BACK - 30, flying: true, flap: 1, busy: true }); gerald.into('fx');
    b.burst('feather', satoBag.x, BACK - 40, { n: 8, g: 60, life: 2, sway: 30 });
    b.yell(handler, 'A PIGEON?!');
    await b.tween(gerald, { x: 735, y: 46 }, 1.2, 'io');
    gerald.into('rafters'); gerald.flying = false; gerald.flap = 0; gerald.busy = false;
    await handler.rest();
    await medal(b, biscuit);
    await b.say(handler, 'Good boy! GOOD boy!');
    handler.into('front'); biscuit.into('front'); handler.y = FRONT; biscuit.y = FRONT + 4;
    handler.x = 430; biscuit.x = 490; handler.face = 1; biscuit.face = 1; S.leash = true;
  },
  sweep_miss: async (b) => {
    const { handler, biscuit } = b.A;
    b.look(480, 700, 1.6, 1);
    if (b.has('biscuit_napping')) { await handler.pose({ armF: 40, armB: 40, elbowF: 100, elbowB: 100 }); await b.say(handler, 'Biscuit? Sweep time?'); b.sfx('snore', biscuit.x); await handler.rest(); return; }
    biscuit.walking = true;
    for (const x of [420, 560, 450, 520]) { biscuit.face = x > biscuit.x ? 1 : -1; await b.tween(biscuit, { x, head: 30 }, 0.4); b.sfx('sip', x); }
    biscuit.walking = false; biscuit.head = 0; biscuit.face = 1;
    b.emote(biscuit, 'cheese', { icon: true });
    await b.say(handler, 'There\'s no more cheese, buddy.');
  },
  sato_boards: async (b) => {
    const { sato, satoBag } = b.A;
    unz(b, 'satoZ');
    b.look(790, 600, 1.4, 1);
    await sato.rest(); sato.holding('none'); sato.eyes = 'open';
    satoBag.vis = false; roller(sato, '#596b8a');
    await b.walk(sato, DOOR.b5, 120);
    sato.vis = false; if (sato.gRoller) { sato.gRoller.remove(); sato.gRoller = null; }
  },
  gerald_aboard: async (b) => { b.look(785, 560, 1.6, 0.8); await b.say({ x: 785, y: 520 }, 'coo…', { voice: false, size: 16, dur: 0.9 }); },
  sato_miss: async (b) => {
    const { sato } = b.A;
    b.flight('f3', { gone: true });
    b.look(760, 400, 1.1, 1);
    await b.takeoff('B5');
    unz(b, 'satoZ');
    sato.eyes = 'wide'; b.emote(sato, '!');
    await sato.rest();
    b.yell(sato, 'NO NO NO!');
    await b.wait(0.6); sato.eyes = 'open';
  },
  sato_rebook: async (b) => { const { sato } = b.A; b.look(790, 600, 1.6, 0.8); await phoneBuzz(b, sato, 'A 1:30 charter. Okay.'); },
  sato_charter: async (b) => {
    const { sato, satoBag } = b.A;
    b.look(790, 500, 1.2, 1);
    on(sato, 790, 'back');
    satoBag.vis = false; roller(sato, '#596b8a');
    await b.walk(sato, DOOR.b5, 120);
    sato.vis = false;
    b.flight('f3', { gone: true });
    await b.takeoff('B5');
  },
  scrub: (b) => cut(b, 'Mission control', ['rocket', 'closed', 'phone']),
  launch: async (b) => {
    b.look(1200, 220, 1.4, 1);
    b.sfx('rumble', 1300);
    const r = el('g', {}, W.L.outside);
    el('path', { d: 'M0,-14 L5,0 L-5,0 Z', fill: '#fff' }, r);
    const st = { y: 290, x: 1300 };
    const tick = { g: r, render() { r.setAttribute('transform', `translate(${st.x} ${st.y})`); } };
    W.things.push(tick);
    b.every(0.05, () => { if (st.y < 60) return false; const n = el('circle', { r: 4, fill: '#ffd28a', opacity: 0.8 }, W.L.outside); particle(n, { x: st.x, y: st.y + 6, vx: rnd(-10, 10), vy: 20, g: 0, life: 1.6, s: 1 }); });
    await b.tween(st, { y: 40, x: 1330 }, 3, 'in');
    await cut(b, 'Cape Canaveral, 11 p.m.', ['rocket', 'star'], { night: true });
  },
  gerald_mars: (b) => cut(b, 'Twenty minutes after launch', ['rocket', 'pigeon', 'star'], { night: true }),

  // ── Vela ──
  vela: async (b) => {
    const { vela, uke, you, benches } = b.A, S = b.state;
    b.look(260, 700, 1.4, 1);
    S.fans = crowd(b, 3, 260, 360, 'front'); S.fans.forEach((p, i) => seat(p, benches.b12.seat(2 + (i % 2)) + (i > 1 ? 0 : 0)));
    S.fans[2].x = benches.b3.seat(0);
    on(vela, -60, 'front');
    await b.walk(vela, benches.b12.seat(0), 110);
    seat(vela, benches.b12.seat(0)); vela.head = 16;
    if (b.has('vela_uke')) {
      on(you, 400, 'mid');
      await b.walk(you, 260, 150); you.face = -1;
      you.holding('ukulele'); await you.pose({ crouch: 14, armF: 60 }); you.holding('none');
      uke.vis = true;
      await you.rest();
      await b.walk(you, 520, 140);
      b.say(you, '♪ whistle ♪', { think: true });
    }
  },
  autograph: async (b) => {
    const { you, vela } = b.A, S = b.state;
    on(you, 300, 'mid');
    await b.walk(you, 280, 120); you.face = -1;
    you.mouth = 'yell';
    await b.yell(you, 'AREN\'T YOU VELA?!', { size: 26 });
    you.mouth = 'flat';
    b.sfx('gasp', 300);
    for (const p of S.fans || []) { p.face = p.x < vela.x ? 1 : -1; b.emote(p, '!'); }
    vela.head = 26; b.emote(vela, '💢');
    await b.wait(0.8);
  },
  swap_f4: async (b) => {
    const { vela, benches } = b.A;
    b.look(600, 640, 1.05, 1);
    await vela.rest(); vela.y = FRONT; vela.into('mid'); vela.y = MID;
    await b.walk(vela, 300, 120); await vela.pose({ head: -24 }); await b.wait(0.4); await vela.rest();
    await b.walk(vela, 1000, 150);
    const teen = traveller(W.L.mid, { kid: true }); teen.x = 1200; teen.y = MID; teen.face = -1;
    teen.holding('phone');
    await teen.pose({ armF: 120, elbowF: 40 });
    b.yell(teen, 'OMG. VELA?!'); b.sfx('shutter', 1200);
    vela.eyes = 'wide';
    await b.walk(vela, 300, 220, true);
    vela.into('front'); seat(vela, benches.b12.seat(0)); vela.eyes = 'open';
    b.walk(teen, 1700, 150).then(() => kill(teen));
  },
  up_f4: async (b) => {
    const { vela } = b.A, S = b.state;
    b.look(300, 680, 1.1, 1);
    const mob = crowd(b, 10, 150, 520); S.mobB12 = mob;
    await arrive(b, mob, 1700, true); face(mob, vela.x);
    b.sfx('gasp', 300);
    mob.forEach((p, i) => { if (i % 3 === 0) b.emote(p, '!'); });
    b.yell(mob[1], 'IT\'S VELA!');
    S.velaMob = true;
    vela.eyes = 'wide';
    await b.wait(0.8);
  },
  rev_f4: async (b) => {
    const { vela, benches } = b.A, S = b.state;
    b.look(800, 760, 1.3, 1);
    await vela.rest(); vela.into('mid'); vela.y = MID;
    await b.walk(vela, WALKWAY[1] - 20, 130);
    vela.into('front'); vela.y = WALK_Y; vela.face = -1;
    await b.wait(0.3);
    b.sfx('slip', 1000);
    await b.tween(vela, { rot: 14, x: vela.x + 30 }, 0.2);
    vela.setHair('long', '#f2d16b');
    await b.tween(vela, { rot: 0 }, 0.2);
    b.sfx('gasp', 900);
    for (let i = 0; i < 4; i++) { b.sfx('shutter', 900); b.flash(0.15); await b.wait(0.2); }
    S.velaSpotted = true;
    vela.into('mid'); vela.y = MID;
    await b.walk(vela, 300, 200, true);
    vela.into('front'); seat(vela, benches.b12.seat(0));
  },
  heat_f4: async (b) => {
    const { vela } = b.A;
    b.look(220, 720, 2, 1);
    b.burst('water', vela.x, vela.y - 110, { n: 3, vy: [-40, -20], g: 300, life: 0.6, s: 0.6 });
    await vela.pose({ armF: 170, armB: 170, elbowF: 40, elbowB: 40, head: -10 });
    vela.setHair('long', '#f2d16b');
    await vela.pose({ armF: 40, armB: 40, elbowF: 60, elbowB: 60, head: 0 });
    b.sfx('gasp', 300);
    for (const p of b.state.fans || []) b.emote(p, '!');
    await b.wait(0.6);
  },
  jam_f4: async (b) => { await pileUp(b, 6); b.flight('f4', { t: 900, status: 'DELAYED' }); },
  espresso_f4: async (b) => { await crew(b, 'fast'); b.flight('f4', { t: 795, status: 'BOARDING' }); },
  spotted: async (b) => {
    const { vela } = b.A, S = b.state;
    b.look(300, 660, 1.05, 1);
    const mob = S.mobB12 || crowd(b, 10, 140, 560); if (!S.mobB12) { S.mobB12 = mob; await arrive(b, mob, 1700); }
    face(mob, vela.x);
    mob.forEach((p) => p.holding('phone'));
    for (let i = 0; i < 6; i++) { b.sfx('shutter', 300); b.flash(0.12); await b.wait(0.18); }
    const sec = [person(W.L.front, 'security'), person(W.L.front, 'security')];
    sec.forEach((p, i) => { p.x = 1700 + i * 40; p.y = FRONT; });
    await Promise.all(sec.map((p, i) => b.walk(p, [120, 380][i], 220)));
    sec.forEach((p) => { p.face = p.x < vela.x ? 1 : -1; p.pose({ armF: 60, armB: 60, elbowF: 100, elbowB: 100 }); });
    S.security = sec; S.velaMob = true;
    await b.say(sec[0], 'Step back, folks.');
  },
  concert: async (b) => {
    const { vela, uke, june, benches } = b.A, S = b.state;
    b.look(300, 680, 1.15, 1);
    S.concert = true;
    await vela.pose({ crouch: 22, armF: 60 }); uke.vis = false; vela.holding('ukulele');
    vela.rest(); vela.y = FRONT; vela.x = 240; vela.face = 1;
    if (vela.o.hair !== 'long') vela.setHair('long', '#f2d16b');
    await vela.pose({ armF: 40, elbowF: 90, armB: 70, elbowB: 60 });
    const stop = b.loop('uke', 260);
    b.state.ukeStop = stop;
    const notes = b.every(0.4, () => { if (!S.concert) return false; b.burst('note', vela.x + 20, vela.y - 90, { n: 1, vx: [-30, 30], vy: [-80, -50], g: -10, life: 1.6, sway: 14 }); });
    const strum = b.onTick(() => { if (!S.concert) return false; vela.armF = 40 + Math.sin(W.T * 14) * 10; vela.head = Math.sin(W.T * 2) * 6; return true; });
    const fans = crowd(b, 9, 330, 620, 'front');
    await arrive(b, fans, 1700);
    fans.forEach((p) => { p.face = -1; p.sit(); p.y = FRONT - 4; });
    S.concertFans = fans;
    if (b.has('june_trick')) {
      on(june, benches.b9.seat(1), 'front'); await june.rest(); june.y = FRONT;
      await b.walk(june, 340, 200);
      june.face = -1; june.holding('cards');
      await june.pose({ armF: 150, elbowF: 0 });
      b.burst('confetti', 340, FRONT - 100, { n: 10, g: 300, life: 1.2 });
      b.sfx('tada');
      await b.say(june, 'Is THIS your card?');
      june.holding('none'); await june.rest();
    }
    await b.wait(2.4);
    b.sfx('cheer', 400);
    fans.forEach((p) => p.pose({ armF: 160, armB: 150 }));
    await b.wait(1);
    stop(); notes(); strum();
  },
  viral: async (b) => {
    const fans = b.state.concertFans || [];
    fans.forEach((p) => { p.holding('phone'); p.pose({ armF: 150, elbowF: 20 }); });
    for (let i = 0; i < 5; i++) { b.sfx('shutter', 400); b.flash(0.1); await b.wait(0.15); }
    await cut(b, 'Everywhere on Earth', ['globe', 'guitar', 'tv'], { tv: true });
  },
  concert_dark: async (b) => {
    const fans = b.state.concertFans || crowd(b, 3, 330, 500, 'front');
    const f = fans[0];
    f.holding('phone'); await f.pose({ armF: 120, elbowF: 40 });
    await b.say(f, 'My phone\'s DEAD!');
    b.sfx('laugh', f.x);
    await b.say(fans[1] || f, 'We were THERE, though.');
  },
  tags_f4: (b) => swapTags(b, { kind: 'guitar' }, { kind: 'bunny' }, 'LAX ↔ DEN'),
  grandma: (b) => cut(b, 'Baggage claim, Denver', ['guitar', 'sparkle', 'star'], { night: true }),

  // ── June ──
  june: async (b) => {
    const { june, escort, you, benches } = b.A;
    b.look(1480, 680, 1.4, 1);
    on(june, 1720, 'front'); on(escort, 1680, 'front');
    await Promise.all([b.walk(june, benches.b9.seat(1), 120), b.walk(escort, benches.b9.seat(2), 120)]);
    seat(june, benches.b9.seat(1)); seat(escort, benches.b9.seat(2));
    if (b.has('june_trick') || b.has('june_space')) {
      on(you, 1300, 'mid');
      await b.walk(you, 1440, 140); you.face = 1;
      if (b.has('june_trick')) {
        you.holding('cards'); await you.pose({ armF: 90, elbowF: 30 });
        await b.say(you, 'Pick a card. Any card.');
        b.sfx('tada'); b.burst('confetti', 1470, 720, { n: 8, g: 300, life: 1 });
        june.eyes = 'wide'; b.emote(june, '!');
        you.holding('none'); june.holding('cards');
        await you.rest(); june.eyes = 'happy';
        b.state.juneCards = b.every(1.6, () => { if (!june.vis || june.held !== 'cards') return false; june.pose({ armF: 120 }, 0.15).then(() => june.pose({ armF: 40 }, 0.2)); });
      }
      if (b.has('june_space')) {
        you.holding('phone'); await you.pose({ armF: 90, elbowF: 30 }); you.holding('none');
        june.holding('phone'); await june.pose({ armF: 100, elbowF: 120 });
        b.emote(june, 'rocket', { icon: true });
        await b.say(june, 'MARS!');
      }
      await b.walk(you, 1250, 140);
    }
  },
  rover_promise: async (b) => {
    const { june, sato } = b.A;
    on(sato, 790, 'back');
    b.look(900, 640, 1.2, 1);
    await june.rest(); june.y = FRONT;
    await b.walk(june, 860, 200, true);
    june.face = -1; june.holding('phone');
    for (const q of ['Are you REAL?', 'Is Mars cold?', 'Can I come?']) { b.emote(june, '?'); await b.say(june, q, { dur: 0.8 }); }
    sato.face = 1; sato.eyes = 'happy';
    await b.say(sato, 'First rock I drill on Mars? It\'s yours.');
    b.emote(june, '♥'); june.eyes = 'happy';
    await b.walk(june, b.A.benches.b9.seat(1), 180);
    seat(june, b.A.benches.b9.seat(1));
  },
  swap_f5: async (b) => {
    const { june, escort } = b.A, S = b.state;
    b.look(1300, 660, 1.1, 1);
    await escort.rest(); escort.y = FRONT; await escort.pose({ head: -20 }); await b.wait(0.5); await escort.rest();
    await b.say(escort, 'Wrong gate, sweetie. This way.');
    await june.rest(); june.y = FRONT;
    await Promise.all([b.walk(escort, -80, 140), b.walk(june, -60, 140)]);
    escort.vis = false; june.vis = false; S.juneAway = true;
  },
  rev_f5: async (b) => {
    const { june, escort } = b.A, S = b.state;
    b.look(850, 760, 1.15, 1);
    await june.rest(); june.y = FRONT; await escort.rest(); escort.y = FRONT;
    await b.walk(june, WALKWAY[1] - 10, 260, true);
    june.y = WALK_Y; june.face = 1;
    june.mouth = 'grin'; june.eyes = 'happy';
    b.yell(june, 'WHEEEE!');
    const ride = b.tween(june, { x: WALKWAY[0] + 10 }, 2, 'lin');
    await b.walk(escort, WALKWAY[1], 200, true);
    b.yell(escort, 'JUNE! Come back!');
    await ride;
    june.y = FRONT;
    await Promise.all([b.walk(june, -60, 260, true), b.walk(escort, -80, 230, true)]);
    june.vis = false; escort.vis = false; S.juneAway = true;
  },
  heat_f5: async (b) => {
    const { june, escort } = b.A;
    b.look(1500, 700, 1.6, 1);
    escort.eyes = 'closed'; await b.tween(escort, { head: 22 }, 0.6);
    zz(b, escort, 'escortZ'); b.sfx('snore', escort.x);
    await b.wait(0.6);
    await june.rest(); june.y = FRONT;
    june.face = 1; b.emote(june, '?');
    await b.walk(june, 1700, 120);
    june.vis = false;
  },
  up_f5: async (b) => {
    const mob = crowd(b, 10, 1300, 1600);
    b.look(1450, 640, 1.1, 1);
    await arrive(b, mob, -80, true); face(mob, 1530);
    b.yell(mob[2], 'FREE UPGRADE!');
    b.flight('f5', { status: 'DELAYED' });
    (async () => { await b.wait(3); await leave(b, mob, DOOR.b9); })();
  },
  jam_f5: async (b) => { await pileUp(b, 6); b.flight('f5', { t: 990, status: 'DELAYED' }); },
  espresso_f5: async (b) => { await crew(b, 'fast'); b.flight('f5', { status: 'ON TIME' }); },
  biscuit_june: async (b) => {
    const { biscuit, handler, june, escort, benches } = b.A, S = b.state;
    b.look(900, 680, 1, 1);
    await b.tween(biscuit, { head: 28 }, 0.3);
    for (let i = 0; i < 3; i++) { b.sfx('sip', biscuit.x); await b.tween(biscuit, { head: 18 }, 0.12); await b.tween(biscuit, { head: 30 }, 0.12); }
    b.emote(biscuit, '!');
    handler.into('mid'); biscuit.into('mid'); handler.y = MID; biscuit.y = MID + 4;
    biscuit.walking = true; biscuit.cadence = 20;
    b.yell(handler, 'Whoa, Biscuit!');
    await Promise.all([b.tween(biscuit, { x: 1700 }, 3.2, 'lin'), b.run(handler, 1680, 280)]);
    await b.wait(0.6);
    on(june, 1720, 'mid'); june.holding('paper');
    biscuit.face = -1; handler.face = -1;
    await Promise.all([b.tween(biscuit, { x: 1440 }, 1.4, 'lin'), b.walk(handler, 1500, 160), b.walk(june, 1460, 140)]);
    biscuit.walking = false;
    june.holding('none');
    await june.pose({ crouch: 20, armF: 60, armB: 60 });
    b.emote(june, '♥');
    unz(b, 'escortZ'); escort.eyes = 'wide'; b.emote(escort, '!');
    await medal(b, biscuit);
    await june.rest();
    june.into('front'); seat(june, benches.b9.seat(1)); escort.eyes = 'open'; escort.head = 0;
    await Promise.all([b.walk(handler, 430, 220), (async () => { biscuit.walking = true; await b.tween(biscuit, { x: 490 }, 3.6, 'lin'); biscuit.walking = false; })()]);
    handler.into('front'); biscuit.into('front'); handler.y = FRONT; biscuit.y = FRONT + 4; handler.face = 1; biscuit.face = 1; S.leash = true;
  },
  wendell_june: async (b) => {
    const { wendell, june, escort, benches } = b.A;
    b.look(1230, 620, 1.6, 1);
    wendell.busy = true;
    await wendell.pose({ crouch: 30, lean: 20, head: 20 });
    on(june, 1205, 'back', BACK); june.face = -1; june.eyes = 'closed';
    await june.pose({ crouch: 26, legF: 80, kneeF: -80 });
    b.emote(wendell, '!');
    await b.say(wendell, 'Well, hello there.');
    june.eyes = 'open'; await june.rest(); await wendell.rest();
    june.into('front'); june.y = FRONT;
    unz(b, 'escortZ'); escort.eyes = 'open'; escort.head = 0;
    await b.walk(june, benches.b9.seat(1), 140); seat(june, benches.b9.seat(1));
    wendell.busy = false;
  },
  june_boards: async (b) => {
    const { june, escort } = b.A;
    b.look(1520, 620, 1.3, 1);
    await june.rest(); await escort.rest(); june.y = FRONT; escort.y = FRONT;
    june.holding('none');
    await Promise.all([b.walk(june, DOOR.b9, 110), b.walk(escort, DOOR.b9 + 20, 110)]);
    june.vis = false; escort.vis = false;
  },
  june_stranded: async (b) => {
    const { june, escort, benches } = b.A;
    if (!june.vis) { on(june, 1720, 'front'); on(escort, 1760, 'front'); await Promise.all([b.walk(june, benches.b9.seat(1), 160), b.walk(escort, benches.b9.seat(2), 160)]); }
    june.into('front'); seat(june, benches.b9.seat(1)); escort.into('front'); seat(escort, benches.b9.seat(2));
    b.look(1500, 700, 1.6, 1);
    june.eyes = 'sad'; june.mouth = 'frown';
    await b.say(june, 'Grandma\'s gonna be sad.');
  },
  june_show: async (b) => {
    const { june } = b.A;
    b.look(1450, 660, 1.1, 1);
    const fans = crowd(b, 12, 1150, 1400, 'mid');
    await arrive(b, fans, -80); face(fans, 1500);
    fans.forEach((p) => { p.sit(); p.y = MID + 18; });
    await june.rest(); june.y = FRONT - 44; june.eyes = 'happy'; june.mouth = 'grin';
    june.holding('cards');
    await b.say(june, 'Pick a card! Any card!');
    await june.pose({ armF: 170, elbowF: 0 });
    b.burst('confetti', june.x, june.y - 110, { n: 20, g: 300, life: 1.6 });
    b.burst('spark', june.x, june.y - 110, { n: 8, g: 100, life: 1 });
    b.sfx('tada');
    await b.wait(0.4);
    fans.forEach((p) => { p.rest(0.3); p.y = MID; });
    b.sfx('cheer', 1300); b.sfx('clap', 1300);
    fans.forEach((p) => p.pose({ armF: 160, armB: 150 }));
    b.burst('heart', 1450, 650, { n: 6, g: -60, life: 1.6, sway: 20, vy: [-60, -20] });
    await b.wait(1.2);
    june.holding('none'); june.y = FRONT - 22;
    await leave(b, fans);
  },
  june_desk: async (b) => {
    const { june, wendell } = b.A;
    b.look(1200, 560, 1.6, 1);
    if (!june.vis) on(june, 1500, 'front');
    await june.rest(); june.into('back'); june.y = BACK;
    await b.walk(june, 1185, 160);
    june.face = 1; june.y = BACK - 40;
    wendell.busy = true; wendell.face = -1;
    b.sfx('chime'); await b.wait(0.8);
    await b.say(june, 'Flight 9 is late. Sorry.');
    await b.say(june, 'Here is a joke.');
    b.sfx('laugh', 1000); b.sfx('laugh', 1300);
    b.emote(wendell, '♥');
    wendell.mouth = 'grin'; await b.wait(0.6); wendell.mouth = 'flat'; wendell.busy = false;
  },
  tags_f5: (b) => swapTags(b, { kind: 'bunny' }, { kind: 'black' }, 'DEN ↔ GVA'),
  bunny: (b) => cut(b, 'Geneva: the peace summit', ['bunny', 'napkin', 'star']),

  // ── Biscuit ──
  searched: async (b) => {
    const { you, biscuit, handler } = b.A;
    b.look(520, 700, 1.5, 1);
    const sec = person(W.L.mid, 'security'); sec.x = -60; sec.y = MID;
    await b.walk(sec, 470, 200);
    sec.face = 1; you.face = -1;
    await b.say(handler, 'Sir. Bag, please.');
    const bag = suitcase(W.L.mid, { color: '#5a4a3a' }); bag.x = 500; bag.y = MID; bag.rot = -12;
    for (let i = 0; i < 3; i++) { b.sfx('rustle', 500); await sec.pose({ crouch: 16, armF: 60 }, 0.15); await sec.pose({ armF: 90 }, 0.15); }
    b.emote(sec, 'cheese', { icon: true, dur: 1.6 });
    await b.say(sec, 'Two pounds of brie.');
    you.eyes = 'sad'; you.mouth = 'frown';
    kill(bag); await sec.rest();
    b.emote(biscuit, '💢');
    biscuit.wagAmp = 40; biscuit.wag = 9;
    await b.walk(sec, -80, 160); kill(sec);
    you.eyes = 'open'; you.mouth = 'flat';
  },
  salami: async (b) => {
    const { biscuit } = b.A;
    b.look(470, 760, 1.8, 1);
    biscuit.walking = true;
    await b.tween(biscuit, { x: 470 }, 0.6);
    biscuit.walking = false;
    biscuit.mood = 'sleep'; biscuit.wagAmp = 0;
    await b.tween(biscuit, { head: 24, hopY: -6 }, 0.5);
    zz(b, biscuit, 'biscuitZ'); b.sfx('snore', 470);
    await b.wait(0.8);
  },
  biscuit_wakes: async (b) => {
    const { biscuit } = b.A;
    unz(b, 'biscuitZ');
    biscuit.mood = 'happy'; biscuit.wagAmp = 18;
    await b.tween(biscuit, { head: -20, hopY: 0 }, 0.4);
    b.sfx('whine', biscuit.x);
    await b.tween(biscuit, { head: 0 }, 0.3);
  },
  cheese_party: async (b) => {
    const { biscuit, handler, cake } = b.A, S = b.state;
    b.look(900, 660, 1, 1);
    S.leash = false;
    biscuit.into('mid'); biscuit.y = MID + 4; biscuit.walking = true; biscuit.cadence = 22;
    b.yell(handler, 'BISCUIT! NO!');
    await b.tween(biscuit, { x: 1080 }, 1.6, 'in');
    biscuit.walking = false;
    await b.tween(biscuit, { hopY: 40 }, 0.2, 'out');
    cake.cheese.style.display = 'none'; b.sfx('sip', 1100);
    b.burst('crumb', 1100, BACK - 60, { n: 14, g: 600, life: 1 });
    await b.tween(biscuit, { hopY: 0 }, 0.2, 'in');
    b.emote(biscuit, '♥');
    await b.run(handler, 1040, 260);
    S.leash = true;
    await Promise.all([b.walk(handler, 430, 180), (async () => { biscuit.walking = true; biscuit.face = -1; await b.tween(biscuit, { x: 490 }, 3.4, 'lin'); biscuit.walking = false; })()]);
    handler.face = 1; biscuit.face = 1; biscuit.into('front'); biscuit.y = FRONT + 4;
  },

  // ── Gerald, the duty-free, the heat ──
  dutyfree: async (b) => {
    const { gerald, pyramid } = b.A, S = b.state;
    b.look(660, 580, 1.5, 1);
    Object.assign(gerald, { vis: true, x: 620, y: 470, s: 0.8, flying: true, flap: 1 }); gerald.into('fx');
    b.sfx('flap', 640, { n: 10 });
    await b.tween(gerald, { x: 660, y: 600, s: 1 }, 0.5, 'in');
    pyramid.bottles.forEach((n) => (n.style.display = 'none'));
    b.flash(0.6); b.shake(10);
    b.sfx('smash', 660);
    b.burst('glass', 660, 620, { n: 20, vx: [-260, 260], vy: [-360, -100], spin: 600, life: 1.2 });
    b.burst('confetti', 660, 620, { n: 14, g: 400, life: 1.2 });
    b.burst('feather', 660, 600, { n: 8, g: 60, life: 2.4, sway: 30 });
    b.pow('CRASH!', 640, 520);
    for (let k = 0; k < 10; k++) { const n = el('ellipse', { rx: 26, ry: 16, fill: pick(['#ff9ad5', '#e8b0ff']), opacity: 0.35 }, W.L.fx); particle(n, { x: 660, y: 620, vx: rnd(-160, 160), vy: rnd(-120, -30), g: -10, life: 2.5, sway: 20 }); }
    b.tween(S, { perfume: 1 }, 1.5);
    await b.wait(0.6);
    await b.tween(gerald, { y: 560, rot: 20 }, 0.3);
    b.emote(gerald, '♪');
    await b.tween(gerald, { x: 735, y: 46, rot: 0 }, 1.4, 'io');
    gerald.into('rafters'); gerald.flying = false; gerald.flap = 0;
  },
  cool_heat: async (b) => {
    const S = b.state, m = person(W.L.mid, 'maint');
    m.x = -60; m.y = MID;
    b.look(900, 600, 1.4, 1);
    await b.walk(m, 915, 180); m.face = -1;
    await m.pose({ armF: 120, elbowF: 40 });
    for (let i = 0; i < 6; i++) { b.sfx('click', 882); await b.wait(0.08); }
    await b.tween(S, { temp: 72 }, 1);
    await b.say(m, 'Who set it to 88?!');
    await m.rest(); await b.walk(m, -80, 180); kill(m);
  },
  air_out: async (b) => { await b.tween(b.state, { perfume: 0 }, 2); },
  evac: async (b) => {
    const S = b.state, A = b.A;
    b.wide(0.8);
    S.evac = true;
    S.evacStop = b.loop('evac', 800);
    b.yell({ x: 800, y: 160 }, 'EVACUATE TERMINAL B', { voice: false, size: 28, dur: 1.4 });
    const ppl = everyone(b);
    S.evacuees = ppl.map((p) => ({ p, x: p.x, y: p.y, layer: p.g.parentNode, face: p.face, rot: p.rot }));
    const faint = ppl.filter((p) => !p.kind).slice(0, 2);
    for (const p of faint) { p.eyes = 'x'; b.tween(p, { rot: -80 * p.face, y: p.y + 6 }, 0.5, 'in'); }
    b.sfx('gasp', 800);
    await b.wait(0.6);
    await Promise.all(ppl.map(async (p) => { if (faint.includes(p)) return; p.walking = false; await p.rest(0.1); if (p.g.parentNode === W.L.shopIn) { await b.walk(p, DOOR.lounge, 250, true); p.into('mid'); p.y = MID; } else if (p.y < MID - 20) { p.y = MID; } await b.walk(p, -100, rnd(240, 320), true); p.vis = false; }));
    for (const p of faint) { const m = person(W.L.mid, 'security'); m.x = -60; m.y = MID; await b.walk(m, p.x, 400, true); await Promise.all([b.walk(m, -100, 300, true), b.tween(p, { x: -100 }, Math.abs(p.x + 100) / 300, 'lin')]); p.vis = false; kill(m); }
    A.barista.vis = false;
  },
  evac_f2: async (b) => { await b.say({ x: 100, y: 640 }, 'Ambassador, this way, please!', { voice: 1, size: 18 }); },
  evac_f4: (b) => cut(b, 'Out on the curb', ['hoodie', 'star', 'camera']),
  evac_f1: async (b) => { b.flight('f1', { status: 'HOLD' }); await pa(b, 'Honolulu boarding is on hold.'); },
  evac_end: async (b) => {
    const S = b.state;
    if (S.evacStop) { S.evacStop(); S.evacStop = null; }
    S.evac = false;
    b.A.barista.vis = true;
    await pa(b, 'Terminal B is now open. Thank you.');
    await Promise.all((S.evacuees || []).map(async (e, i) => {
      const p = e.p; p.eyes = 'open'; p.rot = 0;
      Object.assign(p, { vis: true, x: -80 - i * 20, y: e.layer === W.L.shopIn ? MID : e.y }); p.into(e.layer === W.L.shopIn ? 'mid' : e.layer);
      await b.wait(i * 0.05);
      if (e.layer === W.L.shopIn) { await b.walk(p, DOOR.lounge, 180); p.into('shopIn'); p.y = e.y; }
      await b.walk(p, e.x, rnd(170, 230));
      p.face = e.face;
      if (e.layer === W.L.shopIn && p === b.A.thorne) { p.sit(); p.y = LOUNGE_Y - 6; }
      if (e.layer === W.L.front && Math.abs(e.y - (FRONT - 22)) < 2) { p.sit(); p.y = e.y; }
    }));
    S.evacuees = null;
  },

  // ── Wendell ──
  party: async (b) => {
    const { partyDeco, cake, wendell } = b.A, S = b.state;
    b.look(1200, 600, 1.2, 1);
    partyDeco.setAttribute('opacity', 1); cake.vis = true;
    const crew = crowd(b, 5, 1040, 1400, 'mid', { coat: '#1d3b6e', shirt: '#f4f4f4' });
    crew.forEach((p) => { p.isCrew = true; });
    await arrive(b, crew, 1700); face(crew, 1230);
    S.partyCrew = crew;
    b.burst('confetti', 1220, 430, { n: 30, g: 200, life: 2, spread: 120 });
    b.sfx('cheer', 1220); b.sfx('pop', 1220);
    wendell.eyes = 'happy'; b.emote(wendell, '♥');
    await b.say(crew[1], 'SPEECH!');
    wendell.eyes = 'open';
  },
  wendell_naps: async (b) => {
    const { wendell } = b.A;
    b.look(1200, 560, 1.8, 1);
    wendell.busy = true;
    await b.say(wendell, 'Forty years ago, I…');
    for (const h of [8, 14, 26]) await b.tween(wendell, { head: h }, 0.5);
    wendell.eyes = 'closed';
    zz(b, wendell, 'wendellZ'); b.sfx('snore', 1230);
    await b.wait(0.6);
    b.sfx('laugh', 1150);
    await b.say(b.state.partyCrew?.[0] || { x: 1100, y: 600 }, 'Let him sleep.');
  },
  loose_song: async (b) => {
    const { wendell } = b.A, S = b.state;
    b.look(1200, 560, 1.5, 1);
    wendell.busy = true; wendell.holding('mic'); wendell.face = 1;
    await b.walk(wendell, 1160, 100);
    await wendell.pose({ armF: 100, elbowF: 120, head: -10 });
    wendell.mouth = 'o'; wendell.eyes = 'closed';
    for (let i = 0; i < 2; i++) { b.sfx('sing', 1160, { k: 1 }); b.burst('note', 1160, 560, { n: 4, vx: [-60, 60], vy: [-90, -50], g: -10, life: 1.6, sway: 14 }); await b.wait(1.4); }
    wendell.mouth = 'grin'; wendell.eyes = 'happy';
    b.sfx('cheer', 1200);
    (S.partyCrew || []).forEach((p) => p.pose({ armF: 160, armB: 150 }));
    b.burst('heart', 1160, 560, { n: 5, g: -60, life: 1.6, sway: 20, vy: [-60, -20] });
    await b.wait(0.8);
    wendell.holding('none'); await wendell.rest(); wendell.busy = false;
    await b.walk(wendell, 1230, 100); wendell.face = -1;
  },
  karaoke: async (b) => {
    const { wendell } = b.A, S = b.state;
    b.look(1200, 620, 1.05, 1);
    if (!wendell.vis) { on(wendell, 1700, 'back'); await b.walk(wendell, 1230, 140); wendell.face = -1; }
    S.disco = true;
    S.discoStop = b.loop('disco', 1200);
    const fans = crowd(b, 12, 1000, 1420, 'mid');
    await arrive(b, fans, -80); face(fans, 1220);
    S.karaokeFans = fans;
    S.sway = b.onTick(() => { if (!S.disco) return false; fans.forEach((p, i) => { if (p.vis) p.lean = Math.sin(W.T * 3 + i) * 6; }); return true; });
    b.sfx('cheer', 1200);
  },
  karaoke_song: async (b) => {
    const { wendell } = b.A, S = b.state;
    b.look(1180, 560, 1.6, 1);
    wendell.busy = true; wendell.holding('mic');
    await b.walk(wendell, 1160, 100); wendell.face = 1;
    await wendell.pose({ armF: 100, elbowF: 120, head: -10 });
    if (S.discoStop) { S.discoStop(); S.discoStop = null; }
    await b.wait(0.4);
    wendell.mouth = 'o'; wendell.eyes = 'closed';
    for (let i = 0; i < 3; i++) { b.sfx('sing', 1160, { notes: [523, 587, 659, 784, 659, 587][i % 6] ? [523, 587, 659, 784, 659, 587] : undefined }); b.burst('note', 1160, 560, { n: 5, vx: [-60, 60], vy: [-90, -50], g: -10, life: 1.8, sway: 14 }); await b.wait(1.4); }
    wendell.mouth = 'grin'; wendell.eyes = 'happy';
    b.sfx('cheer', 1200); b.sfx('clap', 1200);
    (S.karaokeFans || []).forEach((p) => p.pose({ armF: 160, armB: 150 }));
    b.burst('heart', 1160, 560, { n: 8, g: -60, life: 1.8, sway: 20, vy: [-60, -20] });
    if (b.has('shutdown')) b.burst('confetti', 1200, 300, { n: 40, g: 200, life: 2.2, spread: 400 });
    await b.wait(1);
    wendell.holding('none'); await wendell.rest(); wendell.busy = false;
  },
  karaoke_shy: async (b) => {
    const { wendell } = b.A, S = b.state;
    b.look(1200, 600, 1.2, 1);
    const fans = S.karaokeFans || [];
    const singer = fans[0] || traveller(W.L.mid);
    singer.holding('mic'); await singer.pose({ armF: 100, elbowF: 120 });
    for (let i = 0; i < 3; i++) { b.sfx('sing', singer.x, { sour: true, k: 0.9 + i * 0.07 }); b.burst('note', singer.x, singer.y - 130, { n: 3, vx: [-50, 50], vy: [-80, -40], g: -10, life: 1.4, sway: 20 }); await b.wait(1.3); }
    singer.holding('none');
    wendell.mouth = 'grin'; wendell.eyes = 'happy'; b.sfx('laugh', 1230);
    b.emote(wendell, '♥');
    await b.say(wendell, 'Best night of my career.');
  },
  shift_end: async (b) => {
    const { wendell } = b.A;
    b.look(1230, 560, 1.7, 1);
    wendell.busy = true;
    wendell.holding('badge'); await wendell.pose({ armF: 70, elbowF: 40 });
    b.sfx('thud', 1230); wendell.holding('none');
    await wendell.rest();
    wendell.eyes = 'happy';
    await wendell.pose({ armF: 160, elbowF: 20 }); await wendell.pose({ armF: 130 }); await wendell.rest();
    await b.walk(wendell, 1700, 90);
    wendell.vis = false; wendell.busy = false; wendell.eyes = 'open';
  },

  // ── the storm, the shutdown, the ambassadors ──
  storm: async (b) => {
    const S = b.state;
    b.look(800, 250, 1.1, 1);
    S.storm = true;
    S.paint?.();
    await b.wait(0.4);
    S.rainStop = b.loop('rain', 800);
    b.flash(0.5); b.sfx('thunder');
    await b.wait(0.6);
    for (const f of ['f5', 'f6']) if (!S.fl[f]?.gone) b.flight(f, { status: 'GROUND STOP' });
    await pa(b, 'Ground stop. No departures until six.');
    b.sfx('gasp', 800);
  },
  kask: async (b) => {
    const { kask, benches } = b.A;
    b.look(1200, 700, 1.4, 1);
    on(kask, 1720, 'front'); kask.holding('briefcase');
    await b.walk(kask, benches.b3.seat(1), 120);
    kask.holding('none'); seat(kask, benches.b3.seat(1)); kask.eyes = 'angry';
  },
  note: async (b) => {
    const { kask, note } = b.A;
    b.look(1210, 720, 2, 1);
    note.vis = false; kask.holding('note');
    await kask.pose({ armF: 110, elbowF: 120, head: 14 });
    for (let i = 0; i < 3; i++) { await b.tween(kask, { head: 6 }, 0.35); await b.tween(kask, { head: 18 }, 0.35); }
    kask.eyes = 'sad'; await b.wait(0.4); kask.eyes = 'happy';
    await b.say(kask, '…Thorne.');
    await kask.pose({ armF: 40, elbowF: 70 });
  },
  lf_case: async (b) => {
    const { kask, cleaner } = b.A;
    b.look(1200, 700, 1.6, 1);
    b.emote(kask, '?');
    await b.say(kask, 'My briefcase…');
    on(cleaner, -60, 'mid'); cleaner.holding('briefcase');
    await b.walk(cleaner, 1170, 180); cleaner.face = 1;
    await b.say(cleaner, 'Lost and Found! This one?');
    cleaner.holding('none'); kask.holding('paper');
    await kask.pose({ armF: 110, elbowF: 120, head: 14 });
    await b.say({ x: kask.x, y: kask.y - 150 }, '"I actually admire Kask."', { voice: false, size: 18, think: true });
    kask.eyes = 'wide';
    await b.wait(1);
    kask.eyes = 'sad';
    b.walk(cleaner, -80, 160).then(() => { cleaner.vis = false; });
  },
  phones_quiet: async (b) => {
    const S = b.state;
    b.look(800, 640, 1, 1);
    const ppl = crowd(b, 8, 300, 1300, 'mid');
    await arrive(b, ppl, 1700);
    ppl.forEach((p, i) => { p.face = i % 2 ? -1 : 1; p.x = 360 + Math.floor(i / 2) * 230 + (i % 2) * 40; });
    for (const p of ppl.filter((_, i) => i % 2 === 0)) { p.holding('phone'); await b.wait(0.1); }
    await b.say(ppl[0], 'Dead. Yours?');
    await b.say(ppl[1], 'Dead. Pretzel?');
    ppl.forEach((p) => p.holding('none'));
    b.sfx('laugh', 600); b.sfx('laugh', 1000);
    b.burst('heart', 800, 600, { n: 6, g: -60, life: 1.6, sway: 20, vy: [-60, -20], spread: 300 });
    S.talkers = ppl;
    (async () => { await b.wait(6); await leave(b, ppl); })();
  },
  shutdown_evac: async (b) => {
    const S = b.state;
    S.closed = true; S.paint?.();
    b.look(270, 200, 1.6, 1);
    await b.wait(0.4);
    b.sfx('powerdown');
    await pa(b, 'The airport is closed for the night.');
    b.sfx('gasp', 800);
  },
  shutdown_desk: async (b) => {
    const { wendell } = b.A, S = b.state;
    b.look(1200, 620, 1.05, 1);
    const mob = crowd(b, 16, 1000, 1450); S.mobB7 = mob;
    await arrive(b, mob, -80, true); face(mob, 1230);
    S.crowdStop = b.loop('crowd', 1220);
    b.yell(mob[1], 'REBOOK ME!'); b.yell(mob[6], 'MY PHONE\'S DEAD!');
    wendell.busy = true; wendell.eyes = 'wide';
    for (let i = 0; i < 5; i++) { await wendell.pose({ armF: 140, armB: 40 }, 0.12); await wendell.pose({ armF: 40, armB: 140 }, 0.12); }
    wendell.eyes = 'open'; await wendell.rest(); wendell.busy = false;
    S.closed = true; S.paint?.();
    if (S.crowdStop) { S.crowdStop(); S.crowdStop = null; }
    await pa(b, 'The airport is closed for the night.');
  },
  shutdown_end: async (b) => {
    const S = b.state;
    b.wide(1);
    if (S.mobB7) { await leave(b, S.mobB7.filter((p) => p.vis).slice(0, 8)); }
    const sleepers = crowd(b, 10, 80, 1520, 'mid');
    sleepers.forEach((p) => { p.rot = -90 * p.face; p.y = MID + 14; p.eyes = 'closed'; });
    S.sleepers = sleepers;
    S.sleepZ = b.every(1.1, () => { if (!S.sleepers) return false; const p = pick(sleepers); b.burst('z', p.x, p.y - 30, { n: 1, vx: [6, 12], vy: [-26, -18], g: -4, life: 2, sway: 8 }); });
    b.sfx('snore', 800);
    await b.wait(1);
  },
  geneva_flight: async (b) => {
    const { kask, thorne } = b.A;
    b.look(1150, 520, 1.05, 1);
    const go = [];
    if (kask.vis) { await kask.rest(); kask.y = FRONT; kask.holding('briefcase'); go.push(b.walk(kask, DOOR.b7, 120).then(() => { kask.vis = false; })); }
    if (b.has('thorne_rebooked')) {
      if (lounging(thorne)) await outLounge(b, thorne);
      if (!thorne.vis) on(thorne, -60, 'mid');
      thorne.holding('briefcase');
      go.push(b.walk(thorne, DOOR.b7, 150).then(() => { thorne.vis = false; }));
    }
    await Promise.all(go);
    b.flight('f6', { gone: true });
    await b.takeoff('B7');
  },
  kask_smiles: (b) => cut(b, 'Geneva, the next morning', ['diplomat2', 'memo', 'star']),
  plane_peace: (b) => cut(b, 'Over the Atlantic, seats 3A and 3B', ['diplomat', 'napkin', 'diplomat2'], { night: true }),
  plane_ice: (b) => cut(b, 'Seats 3A and 3B', ['diplomat', 'chair', 'diplomat2'], { night: true }),
  stranded_peace: async (b) => {
    const { thorne, kask, june, benches } = b.A;
    b.look(1210, 700, 1.6, 1);
    if (lounging(thorne)) await outLounge(b, thorne);
    on(thorne, thorne.vis ? thorne.x : -60, 'mid');
    await b.walk(thorne, benches.b3.seat(0), 140);
    thorne.into('front'); seat(thorne, benches.b3.seat(0));
    on(kask, benches.b3.seat(1), 'front'); seat(kask, benches.b3.seat(1));
    thorne.face = 1; kask.face = -1;
    if (b.has('karaoke_on')) {
      thorne.holding('mic'); kask.holding('mic');
      b.sfx('sing', 1200, { k: 1.1 }); await b.wait(0.4); b.sfx('sing', 1200, { k: 0.75 });
      b.burst('note', 1210, 650, { n: 8, vx: [-60, 60], vy: [-90, -50], g: -10, life: 1.8, sway: 14 });
      await b.wait(1.4);
      thorne.holding('none'); kask.holding('none');
    } else if (b.has('june_stranded') && !b.has('kask_soft')) {
      on(june, 1290, 'front'); await june.rest(); june.y = FRONT; june.face = -1; june.holding('cards');
      await b.say(june, 'You two. Cards. Now.');
    }
    await b.say(kask, 'Pizza?');
    await b.say(thorne, 'Only if we split the crust.');
    thorne.holding('note');
    for (let i = 0; i < 3; i++) { await thorne.pose({ armF: 70, elbowF: 70 }, 0.2); await thorne.pose({ armF: 60, elbowF: 90 }, 0.2); }
    b.emote(thorne, '♥'); b.emote(kask, '♥');
    await b.wait(0.6);
  },
  adrift: async (b) => {
    const { thorne } = b.A;
    if (lounging(thorne)) await outLounge(b, thorne);
    on(thorne, thorne.vis ? thorne.x : -60, 'mid');
    b.look(1100, 450, 1.2, 1);
    await b.walk(thorne, 1100, 120);
    thorne.face = 1; await thorne.pose({ head: -16 }); thorne.eyes = 'sad';
    await b.wait(0.8);
    await cut(b, 'Geneva: the summit opens', ['chair', 'storm', 'closed']);
  },
  director: async (b) => {
    const { wendell } = b.A;
    if (!wendell.vis) on(wendell, 1230, 'back');
    wendell.into('mid'); wendell.y = MID;
    b.look(800, 640, 1, 1);
    wendell.holding('clipboard');
    for (const x of [1000, 600, 300]) { await b.walk(wendell, x, 160); await wendell.pose({ armF: 120, elbowF: 20 }, 0.2); await b.say(wendell, pick(['Blankets this way.', 'Pretzels for everyone.', 'Kids sleep by the window.']), { dur: 0.9 }); await wendell.rest(0.2); }
    b.emote(wendell, 'crown', { icon: true, dur: 1.8 });
    b.sfx('tada');
    await b.wait(1);
  },
  rover_june: (b) => cut(b, 'Past the Moon', ['astronaut', 'memo', 'girl'], { night: true }),
};

export default beats;
