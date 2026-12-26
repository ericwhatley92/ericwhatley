// block-beats.js: what you see and hear for every nudge and rule on Maple Street. Each beat is an async
// function (b, ev) run by world/living.js; b is the director (cast in b.A, persistent state in b.state).
// Beats leave the world in the state their rule describes, so later beats pick up from there.
import { FEET, IN_Y, LANE, DOOR, WIN, SPOT, wireY, person, townsperson } from './block-world.js';
import { W, kill, rnd, pick, particle, el, Thing } from '../world/core.js';

// ── helpers ──────────────────────────────────────────────────────────
const inCafe = (p) => p.g.parentNode === W.L.cafeIn;
function door(b, x = DOOR) {
  const d = b.A.door; d.setAttribute('fill', '#3a2418'); b.sfx('bell', x);
  (async () => { await b.wait(0.9); d.setAttribute('fill', '#2e8f6e'); })();
}
/** Step out of the café onto the sidewalk. */
function out(b, p) {
  if (!inCafe(p)) return p;
  p.busy = true;
  p.into('walk');
  Object.assign(p, { x: DOOR, y: FEET, crouch: 0, legF: 0, legB: 0, kneeF: 0, kneeB: 0, armF: 0, armB: 0, elbowF: 12, elbowB: 12, head: 0 });
  door(b);
  return p;
}
async function inside(b, p, x) {
  await b.walk(p, DOOR);
  door(b); p.into('cafeIn'); p.x = x; p.y = IN_Y; p.face = 1; p.busy = false;
}
function crowd(b, n, x0, x1, o = {}) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const p = townsperson(W.L.walk, o);
    p.x = rnd(x0, x1); p.y = FEET + rnd(-6, 10); p.face = Math.random() < 0.5 ? 1 : -1;
    arr.push(p);
  }
  return arr;
}
async function arrive(b, arr, from) {
  await Promise.all(arr.map(async (p, i) => { const x = p.x; p.x = from + (from < 800 ? -i * 30 : i * 30); await b.wait(i * 0.08); await b.walk(p, x, rnd(150, 230)); }));
}
function leave(b, arr, to) {
  return Promise.all(arr.map(async (p) => { await b.wait(rnd(0, 0.4)); await b.walk(p, to ?? (p.x < 800 ? -80 : 1680), rnd(170, 240), true); kill(p); }));
}
async function fireTruck(b, x) {
  const S = b.state;
  if (S.truck) { if (Math.abs(S.truck.x - x) > 40) await S.truck.driveTo(x, 300); return S.truck; }
  const t = b.vehicle('fire', {}, 'a');
  t.siren = true;
  const stop = b.loop('siren', x);
  await t.driveTo(x, 420);
  b.sfx('brakes', x); stop();
  S.truck = t;
  S.ff = [person(W.L.walk, 'ff'), person(W.L.walk, 'ff')];
  S.ff.forEach((f, i) => { f.x = x - 60 + i * 110; f.y = FEET + 4; f.face = 1; });
  return t;
}
async function ladderTo(b, f, x, y) {
  // a firefighter climbs the truck's ladder to (x, y)
  f.busy = true;
  b.sfx('clang', x);
  await b.tween(f, { x, y, armF: 160, armB: 140 }, 1.4, 'io');
}
async function slip(b, p, x, word = 'WHOA!') {
  b.sfx('slip', x);
  b.yell(p, word, { dur: 0.6 });
  p.walking = false;
  await b.tween(p, { y: p.y - 46, rot: -70 * p.face, legF: 70, legB: -20 }, 0.25, 'out');
  await b.tween(p, { y: FEET + 2, rot: -90 * p.face }, 0.22, 'in');
  b.sfx('thud', x); b.shake(6);
  p.eyes = 'x';
}
async function getUp(b, p) {
  p.eyes = 'open';
  await b.tween(p, { rot: 0, y: FEET, legF: 0, legB: 0 }, 0.4);
}
function money(b, x0, x1, n = 40) {
  b.drop('money', x0, x1, 360, { n, height: 380, restFn: (x) => (x > 640 ? FEET + rnd(-20, 30) : FEET + 20), sway: 50 });
}
async function phoneCall(b, p, text) {
  b.sfx('ring', p.x);
  p.holding('phone');
  await p.pose({ armF: 150, elbowF: 150 }, 0.2);
  await b.say(p, text);
  await p.pose({ armF: 0, elbowF: 12 }, 0.2);
  p.holding('none');
}
const rally = (b, icons) => b.cut('At the rally, in the plaza', icons);
const tv = (b, icons) => b.cut("6 o'clock news", icons, { tv: true });
const observatory = (b, icons) => b.cut('The observatory, on the hill', icons, { night: true });
const office = (b, t, icons) => b.cut(`Pell campaign office, ${t}`, icons);
const vault = (b, icons) => b.cut('Under the street: the substation vault', icons, { night: true });
const fountain = (b, icons) => b.cut('The plaza fountain', icons);
const election = (b, icons) => b.cut('Election night', icons, { night: true });

async function bark(b, big) {
  const r = b.A.rex;
  b.tween(r, { head: -16, jaw: 30 }, 0.07, 'out');
  const m = r.mouthAt();
  b.sfx('bark', m.x, { big });
  if (big) for (let i = 0; i < 3; i++) { b.wait(i * 0.12).then(() => b.ring(m.x, m.y, { r0: 20, r1: 640, dur: 1.9, width: 7 - i * 2, op: 0.95 - i * 0.2, ease: 'lin' })); }
  else b.ring(m.x, m.y, { r0: 10, r1: 90, dur: 0.6 });
  b.yell(r, 'WOOF!', { dur: big ? 0.8 : 0.4, size: big ? 30 : 22, voice: false });
  await b.wait(0.14);
  await b.tween(r, { head: 0, jaw: 0 }, 0.12);
}
function barkLoop(b) {
  const S = b.state;
  if (S.barking) return;
  S.barking = b.every(0.9, () => { if (!S.barking || S.leash !== 'post') return false; bark(b, false); });
}
function stopBarking(b) { if (b.state.barking) { b.state.barking(); b.state.barking = null; } }
async function scatterPigeons(b) {
  const P = b.A.pigeons;
  b.sfx('flap', 900, { n: 16 });
  b.burst('feather', 900, 180, { n: 8, vy: [-120, 40], g: 60, life: 2.5, sway: 40, spread: 80 });
  await Promise.all(P.map(async (p) => {
    p.flying = true; p.flap = 1;
    await b.wait(rnd(0, 0.25));
    await b.tween(p, { x: p.x + rnd(-500, 400), y: rnd(-80, 60) }, rnd(1.2, 1.8), 'in');
    p.vis = false;
  }));
}
async function carAlarm(b) {
  const c = b.A.car, S = b.state;
  c.alarm = true;
  if (!S.alarmStop) S.alarmStop = b.loop('alarm', c.x);
  let k = 0;
  S.alarmFx = b.every(0.62, () => { if (!c.alarm) return false; b.ring(c.x, c.y - 80, { r0: 30, r1: 240, dur: 1.1, color: '#ffd23f', width: 5, op: 0.7 }); if (k++ % 2 === 0) b.yell({ x: c.x + (k % 4 ? 130 : -140), y: c.y - 120 }, 'WEE-OO!', { dur: 0.35, size: 22 }); });
}
function alarmOff(b) { const S = b.state; b.A.car.alarm = false; if (S.alarmStop) { S.alarmStop(); S.alarmStop = null; } }

// ── the beats ────────────────────────────────────────────────────────
const beats = {
  // ── your nudges (you have already walked over) ──
  'rex.untie': async (b) => {
    const { you, rex } = b.A;
    await you.pose({ crouch: 14, armF: 60, elbowF: 40, head: 12 });
    b.sfx('scrape', 360);
    await b.wait(0.4);
    b.state.leash = null;
    await you.rest();
    b.tween(rex, { hopY: 20 }, 0.15, 'out').then(() => b.tween(rex, { hopY: 0 }, 0.15, 'in'));
    rex.wagAmp = 30; rex.wag = 7;
    b.sfx('bark', rex.x);
    await b.say(rex, 'Woof!', { voice: false });
  },
  'rex.pet': async (b) => {
    const { you, rex } = b.A;
    await you.pose({ crouch: 14, armF: 70, elbowF: 20, head: 12 });
    rex.wagAmp = 34; rex.wag = 8; rex.mood = 'sleep';
    for (let i = 0; i < 4; i++) { await you.pose({ armF: 80 }, 0.15); await you.pose({ armF: 62 }, 0.15); }
    b.emote(rex, '♥'); b.emote(rex, '♥', { dx: 20, dur: 1.4 });
    rex.mood = 'happy';
    await you.rest();
  },
  'rex.bark': async (b) => {
    const { you, rex } = b.A;
    await you.pose({ crouch: 12, armF: 50, armB: 30, head: 10 });
    you.mouth = 'yell';
    b.sfx('bark', you.x);
    b.yell(you, 'BARK!', { dur: 0.8, voice: false });
    await b.wait(0.3);
    rex.mood = 'offended'; rex.wagAmp = 0;
    b.tween(rex, { ear: 35, head: 8, tail: 30 }, 0.2);
    b.emote(rex, '💢');
    await b.wait(0.7);
    you.mouth = 'smile';
    await you.rest();
    await b.walk(you, you.x + 80, 100); you.face = -1;
  },
  'sign.free': async (b) => {
    const { you, sign } = b.A;
    you.face = -1;
    await you.pose({ crouch: 10, armF: 80, elbowF: 30 });
    b.sfx('scrape', sign.x);
    for (let i = 0; i < 5; i++) { await you.pose({ armF: 90 }, 0.1); await you.pose({ armF: 75 }, 0.1); }
    sign.label.textContent = 'FREE'; sign.label2.textContent = 'COFFEE!';
    b.emote(sign, '$', { dy: -20 });
    await you.rest();
    await b.say(you, 'FREE COFFEE. Heh.');
  },
  'sign.kick': async (b) => {
    const { you, sign } = b.A;
    you.face = -1;
    await you.pose({ legF: -30, kneeF: 30 }, 0.15);
    await you.pose({ legF: 70, kneeF: 0 }, 0.1);
    b.sfx('thud', sign.x);
    await b.tween(sign, { rot: -90, y: FEET + 14 }, 0.35, 'bounce');
    b.state.signDown = true;
    await you.rest();
  },
  'phone.tip': async (b) => { const { you } = b.A; you.face = -1; b.sfx('dial', 45); await b.wait(0.6); await phoneCall(b, you, 'Channel 6? Something BIG is happening on Maple Street.'); },
  'phone.cake': async (b) => { const { you } = b.A; you.face = -1; b.sfx('dial', 45); await b.wait(0.6); await phoneCall(b, you, 'One six-tier cake to the rally. Bill City Hall.'); },
  'hydrant.open': async (b) => {
    const { you } = b.A;
    you.face = -1;
    await you.pose({ crouch: 16, armF: 70, elbowF: 40 });
    b.sfx('squeak', 470);
    for (let i = 0; i < 3; i++) { await you.pose({ armF: 100 }, 0.15); await you.pose({ armF: 60 }, 0.15); }
    b.state.gushing = true;
    b.state.gushStop = b.loop('gush', 470);
    b.sfx('gush', 470);
    you.eyes = 'wide'; you.mouth = 'o';
    await b.tween(you, { crouch: 0, armF: 30, x: you.x + 60 }, 0.3, 'out');
    await b.yell(you, 'WHOA!', { dur: 0.6 });
    you.eyes = 'open'; you.mouth = 'smile';
  },
  'rig.rope': async (b) => {
    const { you } = b.A;
    you.face = 1;
    await you.pose({ crouch: 14, armF: 50, elbowF: 30 });
    b.sfx('scrape', 776);
    await b.wait(0.4);
    b.state.ropeLoose = true;
    await you.rest();
    await b.say(you, 'Just a little looser…', { think: true });
  },
  'rig.bucket': async (b) => {
    const { you, bucket, suds } = b.A;
    you.face = -1;
    await you.pose({ legF: 50 }, 0.15);
    await b.tween(bucket, { rot: -100, y: FEET + 2 }, 0.3, 'out');
    b.sfx('splash', 735);
    b.burst('suds', 720, FEET, { n: 22, vx: [-260, 120], vy: [-140, -40], g: 500, life: 1.4, rest: FEET + 20 });
    b.tween({ get o() { return +suds.getAttribute('opacity'); }, set o(v) { suds.setAttribute('opacity', v); } }, { o: 1 }, 0.8);
    b.state.soapy = true;
    await you.rest();
  },
  'pigeons.crumbs': async (b) => {
    const { you, pigeons } = b.A;
    await you.pose({ armF: 70, elbowF: 0 });
    b.sfx('rustle', you.x);
    b.burst('crumb', you.x + 20, FEET - 60, { n: 24, vx: [-160, 160], vy: [-120, 0], g: 800, life: Infinity, rest: FEET + 10 });
    await you.rest();
    b.sfx('flap', 900, { n: 14 });
    await Promise.all(pigeons.map(async (p, i) => {
      p.flap = 1; p.flying = true;
      await b.wait(i * 0.07);
      await b.tween(p, { x: you.x + rnd(-120, 120), y: FEET + rnd(2, 12) }, 0.9, 'io');
      p.flap = 0; p.flying = false;
    }));
    b.state.pigeonsDown = true;
    b.sfx('coo', 880);
    b.emote(you, '♥');
  },
  'pigeons.clap': async (b) => {
    const { you } = b.A;
    for (let i = 0; i < 2; i++) { await you.pose({ armF: 90, armB: 90, elbowF: 40, elbowB: 40 }, 0.12); b.sfx('clap', you.x); b.ring(you.x + 20, you.y - 80, { r1: 160, dur: 0.5 }); await you.pose({ armF: 60, armB: 60 }, 0.1); }
    b.yell(you, 'CLAP! CLAP!', { dur: 0.6, voice: false });
    await you.rest();
  },
  'trafficbox.blink': async (b) => {
    const { you, tbox } = b.A;
    await you.pose({ armF: 100, elbowF: 30 });
    b.sfx('clang', 860); tbox.setAttribute('fill', '#4a525c');
    await b.wait(0.3);
    b.sfx('zap', 860); b.burst('spark', 860, 580, { n: 6, g: 600, life: 0.5 });
    b.state.lights = 'blink';
    await you.rest();
    await b.say(you, 'Oops. All of them.');
  },
  'news.take': async (b) => {
    const { you, news } = b.A;
    you.face = -1;
    b.sfx('coins', 905);
    await you.pose({ crouch: 10, armF: 80, elbowF: 20 });
    for (let i = 0; i < 4; i++) { b.sfx('rustle', 905); await b.wait(0.15); }
    news.papers.setAttribute('opacity', 0);
    you.holding('paper');
    await you.pose({ crouch: 0, armF: 60, armB: 60, elbowF: 70, elbowB: 70 });
    await b.say(you, 'Forty papers. One quarter.');
  },
  'window.open': async (b) => {
    const { you, sash, cat } = b.A;
    await b.walk(you, 868, 160);
    b.look(930, 380, 1.5, 1.2);
    for (const [x, y] of [[868, 560], [868, 428], [880, 288]]) { b.sfx('clang', 868); await b.tween(you, { x, y, armF: 160, armB: 120, legF: 40 }, 0.7, 'io'); }
    you.rest();
    await b.walk(you, 930, 90); you.face = 1;
    await you.pose({ armF: 110, elbowF: 20 });
    b.sfx('squeak', 1000);
    await b.tween(sash, { y: -48 }, 0.5, 'out');
    b.state.windowOpen = true;
    cat.eyes = 'open'; cat.asleep = false;
    b.emote(cat, '?');
    await you.rest();
    await b.walk(you, 880, 90);
    for (const [x, y] of [[868, 428], [868, 560], [868, FEET + 2]]) { b.sfx('clang', 868); await b.tween(you, { x, y }, 0.45, 'io'); }
  },
  'window.tap': async (b) => {
    const { you, cat } = b.A;
    you.face = 1;
    await you.pose({ armF: -40 }, 0.15);
    await you.pose({ armF: 150 }, 0.12);
    const peb = new Thing(el('circle', { r: 4, fill: '#777' }, W.L.fx));
    peb.x = you.x + 20; peb.y = you.y - 120;
    b.tween(peb, { x: 1000 }, 0.7, 'lin');
    b.tween(peb, { y: 200 }, 0.35, 'out').then(() => b.tween(peb, { y: 255 }, 0.35, 'in')).then(() => kill(peb));
    await b.wait(0.7);
    b.sfx('ding', 1000); b.ring(1000, 250, { r1: 40, dur: 0.3 });
    await you.rest();
    await b.say(you, 'tink', { dur: 0.6 });
  },
  'postbox.note': async (b) => {
    const { you } = b.A;
    you.holding('note');
    await you.pose({ armF: 95, elbowF: 10 });
    b.sfx('rustle', 1165);
    you.holding('none');
    b.emote(you, '♥');
    await you.rest();
  },
  'postbox.jam': async (b) => {
    const { you, postbox } = b.A;
    you.face = -1;
    you.talking = 0.8; await b.wait(0.8);
    await you.pose({ armF: 95, elbowF: 10 });
    b.sfx('squeak', 1165);
    postbox.gum.setAttribute('opacity', 1);
    await you.rest();
    await b.say(you, 'Gross.');
  },
  'banana.peel': async (b) => {
    const { you } = b.A;
    await you.pose({ armF: 150, elbowF: 140 }, 0.25);
    you.talking = 1; b.sfx('sip', you.x); await b.wait(0.9);
    await you.rest();
    b.A.peel = b.A.peel || prop2(b, 1215, FEET + 10);
    b.A.peel.vis = true; b.A.peel.y = FEET - 60;
    b.sfx('thud', 1215);
    await b.tween(b.A.peel, { y: FEET + 10 }, 0.3, 'bounce');
    await b.walk(you, 1150, 90);
  },
  'bakery.salt': async (b) => {
    const { you, bdoor } = b.A;
    bdoor.setAttribute('fill', '#3a1a20'); b.sfx('squeak', 1385);
    you.vis = false;
    await b.wait(0.4);
    for (let i = 0; i < 3; i++) { b.sfx('rustle', 1385); await b.wait(0.25); }
    b.burst('salt', 1386, 560, { n: 14, vy: [-200, -60], g: 500, life: 1 });
    await b.wait(0.4);
    you.vis = true; bdoor.setAttribute('fill', '#8a3a4a');
    await b.say(you, 'Sweet. Or not.');
  },
  'busstop.change': async (b) => {
    const { you } = b.A;
    you.face = 1;
    await you.pose({ armF: 100, elbowF: 20 });
    b.sfx('scrape', 1233);
    for (let i = 0; i < 4; i++) { await you.pose({ armF: 106 }, 0.08); await you.pose({ armF: 96 }, 0.08); }
    b.A.tt.textContent = '8:45';
    await you.rest();
    await b.say(you, '8:45. Perfect.');
  },
  'lena.rehearse': async (b) => {
    const { you, lena } = b.A;
    lena.face = -1;
    await b.say(you, 'Tell me about a weakness.');
    await b.say(lena, 'I… care too much?');
    await b.say(you, 'Hired!');
    b.sfx('laugh', lena.x); lena.eyes = 'happy'; lena.mouth = 'grin';
    await b.wait(0.6);
    lena.mouth = 'smile'; lena.eyes = 'open';
  },
  'lena.banana': async (b) => {
    const { you, lena } = b.A;
    lena.face = -1;
    await you.pose({ armF: 80, elbowF: 10 });
    lena.holding('none');
    await lena.pose({ armF: 150, elbowF: 140 });
    await you.rest();
    lena.talking = 1; await b.wait(0.8);
    await lena.pose({ armF: 30, elbowF: 60 });
    lena.holding('folder');
    b.emote(lena, '♥');
    await b.say(lena, 'You are a lifesaver!');
  },
  'car.honk': async (b) => {
    const { you, car } = b.A;
    you.face = -1;
    await you.pose({ lean: -20, armF: 90, elbowF: 10 });
    b.sfx('honk', car.x, { long: true });
    car.bv = 30;
    b.yell(car, 'HOOOONK!', { dur: 1, voice: false });
    for (let i = 0; i < 4; i++) { b.ring(car.x - 120, car.y - 70, { r1: 200, dur: 0.6, color: '#ffde3b' }); await b.wait(0.25); }
    await you.rest();
  },
  'car.brake': async (b) => {
    const { you, car } = b.A;
    you.face = -1;
    await you.pose({ lean: -25, armF: 90, elbowF: 10 });
    b.sfx('scrape', car.x); b.sfx('squeak', car.x);
    car.bv = 20;
    await b.wait(0.5);
    await you.rest();
  },
  'banner.cut': async (b) => {
    const { you, banner, bannerTie } = b.A;
    b.look(560, 400, 1.3, 1);
    await you.pose({ armF: 170, elbowF: 0 });
    b.sfx('snip', 470);
    bannerTie.style.display = 'none';
    b.sfx('rip', 600);
    await b.tween(banner, { rot: -105 }, 0.6, 'in');
    await b.tween(banner, { rot: -80 }, 0.3, 'out');
    await b.tween(banner, { rot: -90 }, 0.3, 'io');
    await you.rest();
    await b.say(you, 'Snip.');
  },
  'balloons.release': async (b) => {
    const { you, balloons } = b.A;
    await you.pose({ crouch: 8, armF: 70 });
    b.sfx('whoosh', 1500);
    await you.rest();
    b.state.balloonsFree = true;
    b.tween(balloons, { y: 120, x: 1350 }, 4, 'in');
    you.face = 1; you.head = -20;
    await b.wait(1.4);
    b.emote(you, '!?');
    you.head = 0;
  },
  'balloons.pop': async (b) => {
    const { you } = b.A;
    await you.pose({ armF: 130, elbowF: 0 });
    b.sfx('pop', 1500); b.flash(0.5); b.ring(1490, 500, { r1: 200, dur: 0.5 });
    b.burst('confetti', 1490, 500, { n: 14, g: 300, life: 1.4 });
    b.pow('BANG!', 1460, 440, { size: 44 });
    you.eyes = 'wide'; await you.rest(); you.eyes = 'open';
  },

  // ── noise ──
  noise_pigeons: async (b) => { b.look(900, 300, 1.4, 0.8); await scatterPigeons(b); },
  noise_rex: async (b) => {
    const { rex } = b.A;
    b.look(410, 560, 1.5, 0.8);
    rex.mood = 'offended';
    await b.tween(rex, { hopY: 18, ear: -40 }, 0.14, 'out'); await b.tween(rex, { hopY: 0 }, 0.14, 'in');
    await bark(b, false);
  },
  noise_cat: async (b) => {
    const { cat } = b.A;
    b.look(1000, 260, 2.4, 1.3);
    await b.wait(0.8);
    cat.asleep = false; cat.eyes = 'wide';
    b.emote(cat, '!');
    b.sfx('meow', 1000, { yowl: true });
    await b.tween(cat, { puff: 1, y: cat.y - 18, tail: -60 }, 0.13, 'out');
    await b.tween(cat, { y: WIN.sill }, 0.12, 'in');
    b.W.slow = 0.3; await b.wait(0.12); b.W.slow = 1;
  },
  rex_barks: async (b) => {
    const { rex, you } = b.A;
    b.look(560, 520, 1.4, 0.8);
    rex.mood = 'happy';
    await bark(b, false); await b.wait(0.15); await bark(b, false); await b.wait(0.2);
    if (b.happens('noise_cat') && b.touched) b.look(1010, 255, 2.4, 1.9);
    await bark(b, true);
    barkLoop(b);
    if (you.x < 700) { you.eyes = 'wide'; b.emote(you, '!'); }
    await b.wait(0.6);
  },
  gus_storms: async (b) => {
    const { gus, rex } = b.A, S = b.state;
    b.look(380, 560, 1.4, 1);
    gus.busy = true; gus.eyes = 'angry'; gus.mouth = 'yell';
    b.yell(gus, 'REX!', { dur: 0.6 });
    await b.wait(0.7);
    out(b, gus); gus.eyes = 'angry';
    await b.walk(gus, 368, 120); gus.face = 1;
    b.yell(gus, 'REX! HUSH!', { dur: 1 });
    stopBarking(b);
    rex.mood = 'sorry'; b.tween(rex, { ear: 40, tail: 50, head: 12 }, 0.25);
    await b.wait(0.8);
    await gus.pose({ crouch: 8, armF: 55 }); await b.wait(0.3);
    S.leash = gus; gus.holding('none');
    await gus.pose({ crouch: 0, armF: 25 });
    const g1 = b.walk(gus, -140, 95);
    await b.wait(0.3);
    rex.walking = true;
    await Promise.all([g1, b.tween(rex, { x: -80 }, (rex.x + 80) / 95, 'lin')]);
    rex.walking = false; rex.vis = false; gus.vis = false; S.leash = null;
  },

  // ── the cat ──
  cat_pot: async (b) => {
    const { cat, pot } = b.A;
    b.look(1010, 255, 2.4, 0.6);
    b.tween(cat, { tail: 55 }, 0.12, 'out');
    (async () => {
      await b.tween(cat, { y: 262, x: 1000, s: 0.9 }, 0.16, 'out');
      cat.into('aptIn');
      await b.tween(cat, { y: 360, s: 0.8 }, 0.22, 'in');
      cat.vis = false;
    })();
    await b.wait(0.06);
    b.sfx('scrape', 1030);
    for (const r of [14, -6, 19, -2]) await b.tween(pot, { rot: r }, 0.14);
    await b.wait(0.15);
    await b.tween(pot, { rot: 34, x: pot.x + 12 }, 0.24, 'in');
    pot.into('fx');
    b.state.potFalling = true;
  },
  pot_car: async (b) => {
    const { pot, car } = b.A;
    const tx = car.x + 20, ty = car.y - 96;
    b.look(1030, 520, 1.6, 0.95);
    b.sfx('whoosh', 1030);
    b.tween(pot, { rot: pot.rot + 320 }, 1.0, 'lin');
    await b.tween(pot, { y: ty - 60, x: tx + 4 }, 0.8, 'in');
    b.W.slow = 0.16;
    await b.tween(pot, { y: ty, x: tx }, 0.07, 'lin');
    b.W.slow = 1;
    pot.vis = false;
    b.flash(); b.shake(18); car.bv = 140; car.crack(-20, -96);
    b.sfx('smash', tx);
    const restAt = (px) => (px > 830 && px < 1180 ? car.y - 70 : LANE.park + 6);
    b.burst('shard', tx, ty, { n: 8, vx: [-160, 220], vy: [-300, -120], spin: 500, life: Infinity, rest: restAt });
    b.burst('soil', tx, ty, { n: 22, vx: [-200, 260], vy: [-320, -60], life: Infinity, rest: restAt });
    b.burst('petal', tx, ty - 10, { n: 12, vx: [-90, 90], vy: [-260, -120], g: 220, drag: 1.6, sway: 30, spin: 200, life: Infinity, rest: restAt });
    b.burst('glass', tx, ty, { n: 10, vx: [-200, 200], vy: [-260, -40], spin: 700, life: 0.8 });
    b.pow('SMASH!', tx - 40, ty - 80);
    await carAlarm(b);
    await b.wait(1.2);
  },
  pot_curb: async (b) => {
    const { pot } = b.A;
    b.look(1030, 520, 1.5, 0.9);
    b.tween(pot, { rot: pot.rot + 320 }, 1.0, 'lin');
    await b.tween(pot, { y: FEET + 34, x: 1022 }, 0.95, 'in');
    pot.vis = false; b.sfx('smash', 1022); b.shake(6);
    b.burst('shard', 1022, FEET + 34, { n: 8, vy: [-200, -60], spin: 400, life: Infinity, rest: FEET + 36 });
    b.burst('soil', 1022, FEET + 34, { n: 18, vy: [-200, -40], life: Infinity, rest: FEET + 36 });
    b.pow('CRASH!', 1000, FEET - 40, { size: 40 });
    await b.wait(0.8);
  },
  cat_out: async (b) => {
    const { cat } = b.A;
    b.look(990, 280, 2, 1);
    cat.asleep = false; cat.eyes = 'open'; cat.walking = true;
    await b.tween(cat, { x: 950 }, 1.2, 'lin');
    cat.walking = false;
    b.sfx('meow', 950);
  },
  cat_wire: async (b) => {
    const { cat } = b.A;
    b.look(930, 230, 2, 1);
    cat.puff = 0.5;
    b.sfx('meow', 950, { yowl: true });
    await b.tween(cat, { y: cat.y - 60, x: 940 }, 0.3, 'out');
    await b.tween(cat, { y: wireY(925) + 18, x: 925, rot: 180 }, 0.3, 'in');
    cat.into('wire');
    b.sfx('flap', 900, { n: 6 });
    const p = b.A.pigeons.find((q) => q.vis && Math.abs(q.x - 925) < 60);
    if (p) { p.flying = true; p.flap = 1; b.tween(p, { y: p.y - 120, x: p.x + 160 }, 0.8, 'out'); }
    b.state.catOnWire = true;
    await b.yell(cat, 'MRRROW?!', { voice: false });
  },
  cat_banner: async (b) => {
    const { cat, banner } = b.A;
    b.look(860, 420, 1.4, 1);
    cat.walking = true;
    await b.tween(cat, { x: 800, y: banner.y + 10 }, 1.2, 'io');
    await b.tween(cat, { x: 776, y: FEET, rot: 90 }, 1.8, 'io');
    cat.rot = 0; cat.into('walk');
    cat.walking = false;
    b.sfx('meow', 776);
    await b.say(cat, 'mrrp.', { voice: false });
  },
  cat_sun: async (b) => {
    const { cat } = b.A;
    b.look(960, 280, 1.8, 1);
    cat.asleep = true; cat.eyes = 'closed'; cat.puff = 0;
    b.emote(cat, 'sun', { icon: true });
    await b.wait(1);
  },
  cat_call: async (b) => {
    const { alv } = b.A;
    b.look(990, 260, 1.8, 1);
    await b.tween(alv, { y: 338 }, 0.45, 'out');
    alv.eyes = 'wide'; alv.mouth = 'o';
    await b.yell(alv, 'WHISKERS!');
    await phoneCall(b, alv, 'Fire department? My cat is on the wire!');
  },
  cat_fire: async (b) => { b.look(800, 600, 1.2, 1); await fireTruck(b, 900); await b.say(b.state.ff[0], 'Engine 9, on scene.'); },
  cat_fire_slow: async (b) => { b.look(800, 600, 1.2, 1); await fireTruck(b, 900); await b.say(b.state.ff[0], 'Sorry. Traffic.'); },
  cat_rescue: async (b) => {
    const { cat } = b.A, f = b.state.ff[0];
    b.look(900, 400, 1.3, 1.2);
    await ladderTo(b, f, 920, wireY(920) + 120);
    cat.puff = 0; cat.rot = 0;
    cat.into('walk');
    await b.tween(cat, { x: 920, y: f.y - 70 }, 0.3);
    b.sfx('meow', 920);
    await Promise.all([b.tween(f, { y: FEET + 4, armF: 60, armB: 60 }, 1.3), b.tween(cat, { y: FEET - 66 }, 1.3)]);
    await b.tween(cat, { x: 960, y: FEET }, 0.4, 'out');
    b.state.catOnWire = false;
    const fans = crowd(b, 5, 700, 1150); await arrive(b, fans, 1700);
    b.sfx('cheer', 900); fans.forEach((p) => p.pose({ armF: 160, armB: 150 }));
    b.burst('heart', 920, FEET - 120, { n: 6, g: -60, life: 1.6, sway: 20, vy: [-60, -20] });
    await b.wait(1.2);
    await leave(b, fans);
  },
  cat_filmed: async (b) => {
    const r = b.state.reporter || b.A.you;
    b.sfx('shutter', 900);
    b.emote(r, 'camera', { icon: true });
    await b.say(r, 'Did you get that?!');
  },
  cat_rally: async (b) => {
    const { cat } = b.A;
    if (cat.vis && cat.g.parentNode === W.L.walk) { cat.walking = true; await b.tween(cat, { x: 1700 }, 3, 'lin'); cat.vis = false; }
    await rally(b, ['cat', 'mic']);
  },
  cat_chase: (b) => rally(b, ['dog', 'cat', 'collision']),
  cat_held: (b) => rally(b, ['mayor', 'cat', 'hearts']),
  cat_news: (b) => tv(b, ['cat', 'star']),

  // ── Rex and Gus ──
  rex_charge: async (b) => {
    const { rex, pigeons, you } = b.A;
    b.look(820, 560, 1.3, 1);
    rex.walking = true; rex.cadence = 18; rex.face = 1;
    b.sfx('bark', rex.x);
    await b.tween(rex, { x: you.x - 40 }, 1.2, 'in');
    b.sfx('flap', 880, { n: 20 }); b.sfx('bark', rex.x, { big: true });
    b.yell(rex, 'WOOF!', { voice: false });
    b.burst('feather', you.x, FEET - 40, { n: 14, vy: [-200, -40], g: 80, life: 2.4, sway: 40, spread: 60 });
    await Promise.all(pigeons.map(async (p) => { p.flying = true; p.flap = 1; await b.tween(p, { x: p.x + rnd(-400, 400), y: rnd(-80, 100) }, rnd(1, 1.6), 'in'); p.vis = false; }));
    b.state.pigeonsDown = false;
    await b.tween(rex, { x: 1720 }, 2.2, 'lin');
    rex.walking = false; rex.vis = false;
  },
  rex_roam: async (b) => {
    const { rex } = b.A;
    b.look(600, 560, 1.2, 1);
    rex.walking = true; rex.cadence = 13; rex.face = 1;
    await b.tween(rex, { x: 640 }, 1.4, 'io');
    rex.walking = false; rex.head = 30; b.sfx('sip', 640); await b.wait(0.6); rex.head = 0;
    rex.walking = true;
    await b.tween(rex, { x: 1720 }, 3, 'lin');
    rex.walking = false; rex.vis = false;
  },
  gus_search: async (b) => {
    const { gus } = b.A;
    b.look(360, 560, 1.4, 1);
    out(b, gus); gus.holding('none');
    await b.walk(gus, 368, 110);
    gus.eyes = 'wide'; gus.mouth = 'o';
    await gus.pose({ head: 20 });
    await b.say(gus, 'Rex? REX?');
    gus.mouth = 'frown'; gus.eyes = 'sad';
    await gus.rest();
    await b.walk(gus, 1720, 120);
    gus.vis = false;
  },
  gus_devoted: async (b) => {
    const { gus, rex } = b.A;
    b.emote(rex, '♥');
    rex.wagAmp = 30;
    out(b, gus); gus.holding('none');
    await b.walk(gus, 340, 110);
    await b.say(gus, 'Come on, boy.');
    b.sfx('whine', rex.x);
    rex.face = 1;
    await b.wait(0.4);
    await b.say(gus, 'Fine. Another coffee.');
    await inside(b, gus, 222); gus.sit(); gus.face = -1; gus.holding('cup');
  },
  gus_leaves: async (b) => {
    const { gus, rex } = b.A, S = b.state;
    out(b, gus); gus.holding('none');
    await b.walk(gus, 368, 110); gus.face = 1;
    await gus.pose({ crouch: 8, armF: 55 }); S.leash = gus; await gus.rest();
    const g1 = b.walk(gus, -140, 95);
    await b.wait(0.3);
    rex.walking = true;
    await Promise.all([g1, b.tween(rex, { x: -80 }, (rex.x + 80) / 95, 'lin')]);
    rex.walking = false; rex.vis = false; gus.vis = false; S.leash = null;
  },
  gus_slips: async (b) => {
    const { gus, rex } = b.A, S = b.state;
    b.look(640, 560, 1.4, 1);
    Object.assign(gus, { vis: true, x: -60, y: FEET }); gus.into('walk');
    Object.assign(rex, { vis: true, x: -10, y: FEET + 6, face: 1 });
    S.leash = gus;
    rex.walking = true;
    const r1 = b.tween(rex, { x: 690 }, 690 / 110, 'lin');
    await b.walk(gus, 640, 110);
    await slip(b, gus, 640, 'WHOA!');
    S.leash = null;
    b.burst('suds', 640, FEET, { n: 12, vy: [-160, -40], g: 500, life: 1, rest: FEET + 16 });
    await r1;
    b.sfx('bark', 690);
    await b.tween(rex, { x: 1720 }, 2.6, 'lin');
    rex.walking = false; rex.vis = false;
    await getUp(b, gus);
    await b.say(gus, 'REX! Come back!');
    await b.walk(gus, 1720, 130);
    gus.vis = false;
  },
  dot_chase: async (b) => {
    const S = b.state, dot = S.dot || person(W.L.walk, 'dot');
    S.dot = dot; Object.assign(dot, { vis: true, x: 1000, y: FEET });
    const { rex } = b.A;
    b.look(1000, 560, 1.3, 1);
    Object.assign(rex, { vis: true, x: 1700, face: -1 });
    rex.walking = true; rex.cadence = 18;
    await b.tween(rex, { x: 1090 }, 1.2, 'in');
    dot.eyes = 'wide'; dot.mouth = 'yell';
    b.yell(dot, 'AAAH!');
    b.sfx('bark', 1090, { big: true });
    b.burst('mail', 1000, FEET - 60, { n: 14, vx: [-200, 200], vy: [-300, -100], g: 300, drag: 1, sway: 30, spin: 200, life: Infinity, rest: FEET + 14 });
    S.mailScattered = true;
    await Promise.all([b.run(dot, -80, 320), b.tween(rex, { x: -40 }, 2.2, 'lin')]);
    dot.vis = false; rex.vis = false; rex.walking = false;
  },
  rex_rally: async (b) => {
    const { rex } = b.A;
    Object.assign(rex, { vis: true, x: -60, face: 1, y: FEET + 6 });
    rex.walking = true;
    b.emote(rex, 'hotdog', { icon: true, dur: 2 });
    await b.tween(rex, { x: 1720 }, 4, 'lin');
    rex.vis = false; rex.walking = false;
  },
  gus_finds: (b) => rally(b, ['gus', 'dog', 'mayor']),
  gus_papers: (b) => b.cut('In the park', ['gus', 'newspaper', 'closed']),
  gus_bored_rally: (b) => rally(b, ['gus', 'mayor']),
  gus_cafe_rally: async (b) => {
    const { gus, rex } = b.A, S = b.state;
    out(b, gus); gus.holding('none');
    await b.walk(gus, 368, 110); gus.face = 1;
    await gus.pose({ crouch: 8, armF: 55 }); S.leash = gus; await gus.rest();
    await b.say(gus, 'Let\'s go see Barbara.');
    rex.walking = true;
    await Promise.all([b.walk(gus, 1720, 110), b.tween(rex, { x: 1680 }, 1300 / 110, 'lin')]);
    rex.walking = false; rex.vis = false; gus.vis = false; S.leash = null;
  },
  gus_heckle: (b) => rally(b, ['gus', 'loud', 'mayor']),
  rex_sandwich: (b) => rally(b, ['dog', 'sandwich', 'mayor']),
  rex_news: (b) => tv(b, ['dog', 'sandwich']),

  // ── the mail ──
  ruiz_posts: async (b) => {
    const S = b.state, r = S.ruiz || person(W.L.walk, 'ruiz');
    S.ruiz = r; Object.assign(r, { vis: true, x: -60, y: FEET }); r.holding('letter');
    await b.walk(r, 1135, 150); r.face = 1;
    await b.say(r, 'Thirty years. Nothing.', { think: true });
    await r.pose({ armF: 95, elbowF: 10 }); b.sfx('rustle', 1165); r.holding('none');
    await r.rest();
    await b.walk(r, 1720, 150); r.vis = false;
  },
  ruiz_jam: async (b) => {
    const S = b.state, r = S.ruiz || person(W.L.walk, 'ruiz');
    S.ruiz = r; Object.assign(r, { vis: true, x: -60, y: FEET }); r.holding('letter');
    b.look(1100, 560, 1.4, 1);
    await b.walk(r, 1135, 150); r.face = 1;
    await r.pose({ armF: 95, elbowF: 10 }); b.sfx('thud', 1165); b.shake(3);
    for (let i = 0; i < 2; i++) { await r.pose({ armF: 100 }, 0.1); await r.pose({ armF: 90 }, 0.1); }
    r.mouth = 'frown';
    await r.rest();
    await b.say(r, 'Fine. Tomorrow.');
    await b.walk(r, -80, 150); r.vis = false;
  },
  mail_pickup: async (b) => {
    const S = b.state, d = S.dot || person(W.L.walk, 'dot');
    S.dot = d; Object.assign(d, { vis: true, x: 1700, y: FEET });
    await b.walk(d, 1195, 170); d.face = -1;
    await d.pose({ crouch: 10, armF: 60 }); b.sfx('rustle', 1165); b.sfx('clang', 1165);
    await b.wait(0.4); await d.rest();
    S.dotOut = true;
    if (!b.happens('dot_chase') && !b.happens('dot_sign') && !b.happens('dot_soap') && !b.happens('note_delivered')) { await b.walk(d, -80, 170); d.vis = false; }
  },
  dot_gum: async (b) => {
    const S = b.state, d = S.dot || person(W.L.walk, 'dot');
    S.dot = d; Object.assign(d, { vis: true, x: 1700, y: FEET });
    await b.walk(d, 1195, 170); d.face = -1;
    await d.pose({ crouch: 10, armF: 80 });
    for (let i = 0; i < 4; i++) { b.sfx('scrape', 1165); await d.pose({ armF: 90 }, 0.12); await d.pose({ armF: 75 }, 0.12); }
    d.eyes = 'angry';
    await b.say(d, 'Who DOES this?');
    await d.rest(); await b.walk(d, -80, 170); d.vis = false;
  },
  dot_sign: async (b) => {
    const d = b.state.dot || person(W.L.walk, 'dot');
    b.state.dot = d; d.vis = true;
    b.look(260, 560, 1.4, 1);
    if (d.x < 200) d.x = 1100;
    await b.walk(d, 190, 200);
    await slip(b, d, 175, 'OOF!');
    b.burst('mail', 175, FEET - 30, { n: 16, vx: [-220, 220], vy: [-320, -100], g: 300, drag: 1, sway: 30, spin: 200, life: Infinity, rest: FEET + 14 });
    b.state.mailScattered = true;
    await getUp(b, d);
    await b.say(d, 'My letters!');
    await b.walk(d, -80, 160); d.vis = false;
  },
  dot_soap: async (b) => {
    const d = b.state.dot || person(W.L.walk, 'dot');
    b.state.dot = d; d.vis = true;
    b.look(700, 560, 1.4, 1);
    await b.walk(d, 720, 200);
    await slip(b, d, 700, 'WHOA!');
    b.burst('mail', 700, FEET - 30, { n: 16, vx: [-220, 220], vy: [-320, -100], g: 300, drag: 1, sway: 30, spin: 200, life: Infinity, rest: FEET + 14 });
    b.burst('suds', 700, FEET, { n: 10, vy: [-150, -40], g: 500, life: 1, rest: FEET + 16 });
    b.state.mailScattered = true;
    await getUp(b, d);
    await b.walk(d, -80, 160); d.vis = false;
  },
  note_delivered: async (b) => {
    const d = b.state.dot || person(W.L.walk, 'dot'), { priya } = b.A;
    b.state.dot = d; d.vis = true;
    await b.walk(d, DOOR + 10, 170);
    door(b); d.holding('note'); await d.pose({ armF: 80 }); d.holding('none'); await d.rest();
    priya.busy = true; priya.holding('note'); await priya.pose({ armF: 70, elbowF: 70 });
    b.emote(priya, '♥');
    await b.walk(d, -80, 170); d.vis = false;
  },
  note_flies: async (b) => {
    const n = el('rect', { x: -8, y: -6, width: 16, height: 11, fill: '#ffd1dc', stroke: '#c77' }, W.L.fx);
    const t = new Thing(n); // a Thing
    t.x = 700; t.y = FEET - 30;
    b.state.note = t;
    b.sfx('whoosh', 700);
    await b.tween(t, { x: 1000, y: 420, rot: 200 }, 1.6, 'out');
    await b.tween(t, { x: 1180, y: 520, rot: 380 }, 1.2, 'io');
  },
  resign_lost: async (b) => {
    const n = el('rect', { x: -8, y: -6, width: 16, height: 11, fill: '#fff', stroke: '#999' }, W.L.fx);
    particle(n, { x: 700, y: FEET - 20, vx: 60, vy: -60, g: 200, life: 1.6, sway: 30, vr: 200 });
    b.sfx('whoosh', 700);
    await b.wait(1.2); b.sfx('slosh', 760);
    await b.say({ x: 760, y: 700 }, 'glug', { dur: 0.6 });
  },
  priya_looks: async (b) => {
    const { priya, marco } = b.A;
    b.look(480, 420, 1.2, 1);
    priya.busy = true; priya.face = 1;
    out(b, priya);
    await b.walk(priya, 330, 100);
    await priya.pose({ head: -25 });
    marco.busy = true;
    await marco.pose({ armF: 170, elbowF: 0 });
    b.say(marco, 'Hi!');
    for (let i = 0; i < 3; i++) { await marco.pose({ armF: 150 }, 0.15); await marco.pose({ armF: 175 }, 0.15); }
    b.emote(priya, '♥'); priya.eyes = 'happy';
    marco.busy = false;
    await b.wait(0.6);
    await inside(b, priya, 70); priya.busy = false; priya.holding('none');
  },
  priya_latte: async (b) => {
    const { priya, marco } = b.A;
    out(b, priya); priya.holding('cup');
    await b.walk(priya, 640, 120);
    if (b.state.marcoUp) { marco.busy = true; await b.tween(marco, { y: FEET, x: 690 }, 1.2); b.state.marcoUp = false; }
    marco.face = -1;
    await priya.pose({ armF: 80 }); priya.holding('none'); marco.holding('cup');
    b.emote(priya, '♥'); b.emote(marco, '?');
    await b.say(marco, '…Yes?');
    b.emote(marco, '♥');
    await priya.rest();
  },
  date_pm: (b) => b.cut('Tonight', ['barista', 'hearts', 'worker'], { night: true }),
  note_catch: async (b) => {
    const S = b.state, theo = S.theo || person(W.L.walk, 'theo'), { lena } = b.A, note = S.note;
    S.theo = theo; Object.assign(theo, { vis: true, rot: 0 });
    if (theo.x < 0 || theo.x > 1600) theo.x = -60;
    b.look(1150, 520, 1.4, 1);
    await b.run(theo, 1160, 300);
    await theo.pose({ armF: 170, elbowF: 0 }, 0.15);
    if (note) kill(note);
    theo.holding('note');
    await b.walk(theo, 1240, 120); theo.face = 1; lena.face = -1;
    await theo.pose({ armF: 80 });
    theo.holding('none'); lena.holding('note');
    await b.wait(0.5);
    b.emote(lena, '♥'); b.emote(theo, '♥');
    lena.eyes = 'happy'; theo.eyes = 'happy';
    await b.wait(1);
  },
  note_face: async (b) => {
    const S = b.state, theo = S.theo, { lena } = b.A, note = S.note;
    if (note) await b.tween(note, { x: theo.x, y: theo.y - 20 }, 0.6, 'io');
    await b.walk(lena, theo.x + 50, 140); lena.face = -1;
    await lena.pose({ crouch: 16 });
    if (note) kill(note);
    lena.holding('note');
    await b.say(lena, '"To the barista…"');
    b.emote(lena, '♥'); b.emote(theo, '♥');
    await b.wait(0.8);
  },
  note_river: async (b) => { const n = b.state.note; if (n) { await b.tween(n, { x: 1750, y: 200, rot: 900 }, 2.2, 'in'); kill(n); } else await b.wait(0.5); },

  // ── Theo and Lena ──
  theo_jogs: async (b) => {
    const S = b.state, theo = S.theo || person(W.L.walk, 'theo');
    S.theo = theo; Object.assign(theo, { vis: true, x: -60, y: FEET });
    if (b.happens('theo_slips') || b.happens('theo_cafe') || b.happens('note_catch') || b.happens('note_face')) { await b.run(theo, 120, 300); return; }
    b.run(theo, 1720, 300).then(() => { theo.vis = false; });
    await b.wait(1.5);
  },
  theo_slips: async (b, ev) => {
    const S = b.state, theo = S.theo;
    const x = b.has('peel_down') ? 1215 : b.has('sign_down') ? 165 : 690;
    b.look(x, 560, 1.5, 1);
    if (theo.x > x) theo.x = x - 300;
    await b.run(theo, x, 300);
    if (b.has('peel_down')) { b.sfx('slip', x); b.yell(theo, 'WHOAAA!', { dur: 0.8 }); theo.walking = false; await b.tween(theo, { y: FEET - 120, rot: -200, x: x + 60 }, 0.4, 'out'); await b.tween(theo, { y: FEET + 2, rot: -270, x: x + 110 }, 0.3, 'in'); b.sfx('thud', x); b.shake(8); theo.eyes = 'x'; if (b.A.peel) { b.tween(b.A.peel, { x: x - 40, rot: 200 }, 0.4, 'out'); } }
    else await slip(b, theo, x, 'WHOA!');
    if (b.has('sidewalk_soapy')) { b.burst('suds', theo.x, FEET, { n: 12, vy: [-150, -40], g: 500, life: 1, rest: FEET + 16 }); await b.tween(theo, { x: theo.x + 160 }, 0.6, 'out'); }
    theo.rot = 90 * (theo.rot < 0 ? -1 : 1);
    S.theoDown = true;
    await b.wait(0.4);
  },
  theo_cafe: async (b) => {
    const theo = b.state.theo;
    await b.run(theo, 165, 300);
    b.emote(theo, 'coffee', { icon: true });
    await b.say(theo, 'Free coffee?!');
    await b.walk(theo, DOOR, 140); door(b); theo.vis = false;
  },
  lena_helps: async (b) => {
    const theo = b.state.theo, { lena } = b.A;
    b.look((theo.x + 1290) / 2, 540, 1.3, 1);
    await b.run(lena, theo.x + 50, 220); lena.face = -1;
    await b.say(lena, 'Are you OK?');
    await lena.pose({ crouch: 14, armF: 60 });
    theo.eyes = 'open';
    await b.tween(theo, { rot: 0, y: FEET }, 0.5);
    await lena.rest();
    b.sfx('laugh', theo.x); theo.eyes = 'happy'; lena.eyes = 'happy';
    theo.holding('phone'); lena.holding('phone');
    await b.wait(0.6);
    b.emote(lena, '♥'); b.emote(theo, '♥');
    await b.wait(0.8);
    theo.holding('none'); lena.holding('folder');
    S_lenaBack(b);
  },
  theo_limps: async (b) => {
    const theo = b.state.theo;
    theo.eyes = 'sad';
    await b.tween(theo, { rot: 0, y: FEET }, 0.6);
    b.emote(theo, 'bandage', { icon: true });
    theo.mouth = 'frown';
    await b.walk(theo, 1720, 60); theo.vis = false;
  },
  weather: (b) => tv(b, ['football', 'storm']),
  lena_cafe: async (b) => {
    const { lena } = b.A;
    b.look(1240, 560, 1.4, 1);
    lena.face = -1;
    await lena.pose({ head: -10 });
    await b.say(lena, 'Next bus 8:45?');
    await lena.rest();
    b.state.lenaWaiting = false;
    await inside(b, lena, 180);
    lena.face = 1;
  },
  cafe_meet: async (b) => {
    const { lena } = b.A, theo = b.state.theo;
    if (theo) { theo.into('cafeIn'); Object.assign(theo, { vis: true, x: 230, y: IN_Y, face: -1, rot: 0 }); }
    b.look(140, 540, 1.8, 1);
    b.sfx('laugh', 180);
    b.emote(lena, '♥'); if (theo) b.emote(theo, '♥');
    await b.wait(1.2);
  },
  bus: async (b) => {
    const { lena } = b.A;
    const bus = b.vehicle('bus', {}, 'a');
    b.sfx('engine', 400, { d: 2.5 });
    await bus.driveTo(lena.x - 200, 320);
    b.sfx('brakes', lena.x); b.sfx('hiss_door', lena.x);
    await b.walk(lena, lena.x - 10, 80);
    lena.vis = false;
    b.state.lenaWaiting = false;
    await b.wait(0.4); b.sfx('engine', lena.x, { d: 2 });
    await bus.driveTo(1900, 300, 'in'); kill(bus);
  },
  bus_late: async (b) => {
    const { lena } = b.A;
    lena.eyes = 'angry';
    await b.say(lena, 'Come ON…');
    lena.eyes = 'open';
    await beats.bus(b);
  },
  bus_845: async (b) => {
    const { lena } = b.A;
    out(b, lena); lena.busy = false;
    await b.walk(lena, 1290, 170); lena.face = -1;
    await beats.bus(b);
  },
  hired: (b) => office(b, '9:00', ['lena', 'briefcase', 'star']),
  not_hired: (b) => office(b, '9:00', ['lena', 'question']),
  lena_late_job: (b) => office(b, '9:30', ['lena', 'clock', 'closed']),
  speech: (b) => office(b, '11:00', ['lena', 'memo', 'sparkle']),
  speech_lands: (b) => rally(b, ['mayor', 'mic', 'star']),
  lena_job: (b) => b.cut('Pell campaign office, 5:00', ['lena', 'briefcase', 'tv']),
  date_lt: (b) => b.cut('Tonight', ['lena', 'hearts', 'runner'], { night: true }),

  // ── free coffee ──
  cafe_line: async (b) => {
    b.look(260, 560, 1.1, 1);
    const line = crowd(b, 9, 40, 640);
    line.sort((p, q) => p.x - q.x).forEach((p, i) => { p.x = 330 + i * 40; p.face = -1; });
    await arrive(b, line, 1700);
    line.forEach((p) => { p.face = -1; });
    b.state.line = line;
    b.state.crowdStop = b.loop('crowd', 400);
    await b.say(line[0], 'Free coffee!');
  },
  cafe_bust: async (b) => {
    const { priya } = b.A;
    b.look(200, 540, 1.6, 1);
    priya.busy = true;
    b.burst('coffee', 140, 540, { n: 20, vy: [-200, -60], life: 1, layer: 'cafeIn' });
    b.emote(priya, '$');
    await b.say(priya, '412 coffees?!');
    if (b.state.crowdStop) { b.state.crowdStop(); b.state.crowdStop = null; }
    if (b.state.line) { await leave(b, b.state.line); b.state.line = null; }
  },

  // ── the hydrant, the flood, the substation ──
  flood: async (b) => {
    b.look(700, 640, 1.1, 1);
    b.sfx('slosh', 600);
    await b.tween(b.state, { water: 1 }, 2.2, 'io');
  },
  fire_hydrant: async (b) => { b.look(600, 600, 1.2, 1); await fireTruck(b, 620); },
  fire_hydrant_slow: async (b) => { b.look(600, 600, 1.2, 1); await fireTruck(b, 620); await b.say(b.state.ff[0], 'Traffic was murder.'); },
  hydrant_shut: async (b) => {
    const f = b.state.ff[0], S = b.state;
    b.look(480, 580, 1.5, 1);
    f.holding('wrench');
    await b.walk(f, 500, 120); f.face = -1;
    await f.pose({ crouch: 14, armF: 70 });
    for (let i = 0; i < 4; i++) { b.sfx('squeak', 470); await f.pose({ armF: 100 }, 0.15); await f.pose({ armF: 60 }, 0.15); }
    S.gushing = false; if (S.gushStop) { S.gushStop(); S.gushStop = null; }
    await f.rest();
    await b.say(f, 'Got it!');
  },
  vault: (b) => vault(b, ['wave', 'plug', 'zap']),
  drain: async (b) => { await b.tween(b.state, { water: 0 }, 3, 'io'); },
  water_park: async (b) => {
    b.look(700, 620, 1.15, 1);
    const kids = crowd(b, 6, 420, 1100, { kid: true, sleeve: 'short' });
    await arrive(b, kids, -80);
    b.sfx('laugh', 700);
    for (let k = 0; k < 3; k++) {
      await Promise.all(kids.map(async (p, i) => { await b.wait(i * 0.07); await b.tween(p, { y: p.y - 40, armF: 160, armB: 160 }, 0.25, 'out'); b.sfx('splash', p.x); b.burst('water', p.x, FEET + 10, { n: 6, vy: [-300, -120], life: 0.8 }); await b.tween(p, { y: FEET + 6, armF: 20, armB: 20 }, 0.25, 'in'); }));
    }
    await leave(b, kids);
  },
  pump: (b) => vault(b, ['firefighter', 'plug', 'sparkle']),
  pump_busy: (b) => vault(b, ['plug', 'wave', 'question']),
  pump_jam: (b) => b.cut('The pump truck', ['traffic', 'tow', 'closed']),
  lights_on: async (b) => {
    const S = b.state;
    b.sfx('ding', 800);
    S.festival = true;
    b.burst('spark', 760, 220, { n: 12, g: 200, life: 1, spread: 300 });
    if (!b.quiet) await b.say(b.A.you, 'Ooh.');
    await b.wait(0.8);
  },
  blackout: async (b) => {
    const S = b.state;
    b.look(800, 300, 1.1, 0.6);
    b.sfx('zap', 800);
    b.burst('spark', 760, 230, { n: 26, g: 400, life: 0.9, spread: 360 });
    b.flash(0.7); b.shake(10);
    await b.wait(0.4);
    b.sfx('powerdown');
    S.blackout = true; S.festival = false; S.lights = 'dead';
    await b.wait(0.8);
    await b.say(b.A.you, 'Uh-oh.');
    await b.wait(0.6);
    b.sfx('gasp', 800);
  },

  // ── Marco ──
  marco_starts: async (b) => {
    const { marco, plat } = b.A;
    await b.walk(marco, 690, 110);
    marco.face = 1;
    b.sfx('clang', 690);
    await b.tween(marco, { y: plat.y, x: plat.x, armF: 170, armB: 150 }, 1.6, 'io');
    b.state.marcoUp = true;
    await marco.rest();
  },
  dangle: async (b) => {
    const { marco, plat } = b.A, S = b.state;
    b.look(640, 360, 1.6, 1);
    b.sfx('scrape', 760); b.sfx('rip', 720);
    S.safetyCut = true;
    marco.busy = true;
    await b.tween(plat, { rot: 45 }, 0.35, 'in');
    b.sfx('clang', 640); b.shake(6);
    marco.holding('none');
    await b.tween(marco, { x: 600, y: plat.y + 90, armF: 180, armB: 175, elbowF: 0, legF: 10 }, 0.35, 'out');
    S.marcoUp = false; S.marcoDangling = true;
    marco.eyes = 'wide'; marco.mouth = 'yell';
    b.yell(marco, 'HELP!');
    S.dangleSway = b.onTick(() => { if (!S.marcoDangling) return false; marco.rot = Math.sin(W.T * 2) * 6; marco.legF = Math.sin(W.T * 9) * 20; return true; });
    await b.wait(1);
  },
  marco_call: async (b) => {
    const { priya } = b.A;
    priya.busy = true; priya.face = 1;
    await phoneCall(b, priya, 'Hello, 911? A man is hanging off the bank!');
  },
  marco_fire: async (b) => { b.look(640, 560, 1.1, 1); await fireTruck(b, 640); },
  marco_saved: async (b) => {
    const { marco, plat } = b.A, S = b.state, f = S.ff[0];
    b.look(640, 420, 1.3, 1);
    await ladderTo(b, f, 620, marco.y + 40);
    S.marcoDangling = false;
    marco.rot = 0; marco.legF = 0;
    await Promise.all([b.tween(f, { y: FEET + 4 }, 1.4), b.tween(marco, { y: FEET, x: 660, armF: 0, armB: 0 }, 1.4)]);
    await f.rest();
    marco.eyes = 'happy'; marco.mouth = 'smile';
    b.tween(plat, { rot: 0 }, 0.6);
    b.sfx('cheer', 640);
    b.burst('heart', 640, FEET - 140, { n: 5, g: -60, life: 1.6, sway: 20, vy: [-60, -20] });
    await b.say(marco, 'I\'m taking tomorrow off.');
  },
  photo_op: async (b) => {
    const { marco } = b.A, S = b.state;
    const m = S.mayor || person(W.L.walk, 'mayor');
    S.mayor = m; Object.assign(m, { vis: true, x: 1700, y: FEET });
    await b.walk(m, marco.x + 60, 160); m.face = -1;
    await m.pose({ armF: 100, armB: 100, elbowF: 60, elbowB: 60 });
    b.sfx('shutter', marco.x); b.flash(0.4); b.sfx('shutter', marco.x);
    b.emote(m, 'camera', { icon: true });
    await b.wait(0.8); await m.rest();
    await b.walk(m, 1720, 160); m.vis = false;
  },

  // ── pigeons ──
  poop: async (b) => {
    const { car, pigeons } = b.A;
    b.look(1000, 560, 1.3, 1);
    pigeons.forEach((p) => { p.vis = true; p.flying = true; p.flap = 1; p.x = 1600 + rnd(0, 200); p.y = rnd(380, 480); });
    b.sfx('flap', 1300, { n: 18 });
    await Promise.all(pigeons.map(async (p, i) => {
      await b.wait(i * 0.12);
      await b.tween(p, { x: 1000 + rnd(-150, 150) }, 0.9, 'lin');
      const n = el('path', { d: 'M0,-4 q4,-4 6,1 q2,5 -3,6 q-6,1 -3,-7 Z', fill: '#f4f4ee', stroke: '#bbb' }, W.L.fx);
      particle(n, { x: p.x, y: p.y, vx: -40, vy: 0, g: 900, life: 0.6 });
      await b.tween(p, { x: -200 }, 1.2, 'lin');
      p.vis = false;
    }));
    car.splat(16);
    b.sfx('thud', 1000);
    await b.say(car, 'SPLAT.', { voice: false });
  },
  poop_rally: async (b) => {
    const { car, sal } = b.A, S = b.state;
    const m = S.mayor || person(W.L.walk, 'mayor');
    S.mayor = m; Object.assign(m, { vis: true, x: -60, y: FEET });
    out(b, sal);
    await Promise.all([b.walk(m, 960, 160), b.walk(sal, 1040, 120)]);
    m.vis = false; sal.vis = false;
    b.sfx('engine', 1000);
    car.into('laneA'); car.y = LANE.a;
    await car.driveTo(1900, 260, 'in');
    car.vis = false;
    await b.cut('Arriving at the rally', ['car', 'poo', 'camera']);
  },
  pigeons_follow: async (b) => {
    const { pigeons } = b.A;
    b.sfx('flap', 900, { n: 12 });
    await Promise.all(pigeons.map(async (p) => { if (!p.vis) return; p.flying = true; p.flap = 1; await b.tween(p, { x: 1800, y: rnd(300, 500) }, rnd(1.5, 2.2), 'in'); p.vis = false; }));
  },
  cake_attack: (b) => rally(b, ['pigeon', 'cake', 'mayor']),
  pigeon_head: (b) => rally(b, ['mayor', 'pigeon', 'star']),

  // ── the campaign car ──
  car_fountain: async (b) => {
    const { car } = b.A;
    b.look(1200, 600, 1.2, 1);
    b.sfx('scrape', car.x);
    await b.tween(car, { x: 1100 }, 1.2, 'in');
    await b.tween(car, { x: 1900 }, 1.8, 'in');
    car.vis = false;
    b.sfx('splash', 1600);
    await b.cut('The plaza fountain', ['car', 'fountain', 'splash']);
  },
  sal_finds: async (b) => {
    const { sal } = b.A;
    out(b, sal); sal.holding('none');
    await b.walk(sal, 1000, 140); sal.face = 1;
    sal.eyes = 'wide'; sal.mouth = 'o';
    await b.say(sal, 'Where\'s the car?');
    await b.walk(sal, 1720, 200); sal.vis = false;
    await fountain(b, ['car', 'fountain', 'phone']);
  },
  tow: (b) => fountain(b, ['tow', 'car', 'closed']),
  tow_slow: (b) => fountain(b, ['tow', 'car', 'traffic']),
  fountain_filmed: (b) => b.cut('Channel 6, live', ['tv', 'fountain', 'car'], { tv: true }),
  mayor_walks: async (b) => {
    const S = b.state, m = S.mayor || person(W.L.walk, 'mayor');
    S.mayor = m; Object.assign(m, { vis: true, x: -60, y: FEET, face: 1 });
    if (b.happens('mayor_slips')) { await b.walk(m, 1000, 140); return; }
    await b.walk(m, 1720, 150); m.vis = false;
  },
  mayor_slips: async (b) => {
    const m = b.state.mayor;
    b.look(1200, 560, 1.5, 1);
    await b.walk(m, 1215, 140);
    b.sfx('slip', 1215);
    b.yell(m, 'EEK!');
    m.walking = false;
    await b.tween(m, { y: FEET - 110, rot: -190, x: 1260 }, 0.4, 'out');
    await b.tween(m, { y: FEET + 2, rot: -270, x: 1300 }, 0.3, 'in');
    b.sfx('thud', 1300); b.shake(8);
    if (b.A.peel) b.tween(b.A.peel, { x: 1150, rot: 260 }, 0.4, 'out');
    const fans = crowd(b, 6, 1050, 1500, { phone: true });
    await arrive(b, fans, 1700);
    fans.forEach((p) => { p.face = p.x < 1300 ? 1 : -1; p.pose({ armF: 110, elbowF: 40 }); });
    for (let i = 0; i < 5; i++) { b.sfx('shutter', 1300); b.flash(0.15); await b.wait(0.25); }
    await b.wait(0.6);
    await leave(b, fans);
  },

  // ── gridlock ──
  balloon_wire: async (b) => {
    const { balloons } = b.A;
    b.look(950, 260, 1.3, 1);
    await b.tween(balloons, { y: 200, x: 980 }, 1.6, 'io');
    await scatterPigeons(b);
  },
  balloon_lines: async (b) => {
    const { balloons } = b.A, S = b.state;
    b.look(840, 320, 1.6, 1);
    await b.tween(balloons, { x: 840, y: 300 }, 1.6, 'io');
    b.sfx('zap', 840); b.flash(0.6);
    b.burst('spark', 840, 320, { n: 24, g: 500, life: 0.9 });
    S.lights = 'dead';
    S.sparks = b.loop('sparks', 840);
    b.pow('ZZZT!', 800, 260, { size: 40 });
    await b.wait(0.8);
  },
  gridlock: async (b) => {
    const S = b.state;
    b.look(800, 700, 1.05, 1);
    S.jam = [];
    for (let i = 0; i < 6; i++) {
      const c = b.vehicle('car', { color: pick(['#e2403a', '#3f6fb5', '#f5b83d', '#3f8f4a', '#8b5fb8', '#f4f4ee']), from: -300 - i * 420 }, 'b');
      S.jam.push(c);
      b.tween(c, { x: 1500 - i * 380 }, 2.2 + i * 0.2, 'out');
    }
    b.sfx('brakes', 800);
    await b.wait(2.4);
    S.trafficStop = b.loop('traffic', 800);
    b.yell(S.jam[1], 'HONK!', { voice: false }); b.yell(S.jam[4], 'HOOONK!', { voice: false, dur: 0.8 });
    b.sfx('honk', 600); b.sfx('honk', 1100, { long: true });
    await b.wait(1);
  },
  gridlock_blame: (b) => b.cut('Evening rush hour', ['traffic', 'car', 'clock']),

  // ── news van ──
  van_tip: async (b) => van(b, 'Something big, they said.'),
  van_tip_slow: async (b) => van(b, 'Finally.'),
  van: async (b) => van(b, 'Rally coverage, let\'s go.'),
  van_slow: async (b) => van(b, 'We missed it?!'),
  van_snag: async (b) => {
    const { banner } = b.A, v = b.state.van;
    b.look(780, 520, 1.4, 1);
    if (v) { b.tween(v, { mast: 120 }, 0.6); await b.wait(0.6); }
    b.sfx('scrape', 780); b.sfx('crash', 780);
    await b.tween(banner, { rot: -60 }, 0.25, 'out');
    if (v) v.broken = true;
    b.burst('spark', 790, 640, { n: 10, g: 600, life: 0.6 });
    b.pow('CRACK!', 760, 560, { size: 40 });
    await b.tween(banner, { y: banner.y + 500, op: 0 }, 0.6, 'in');
    banner.vis = false;
    if (v) { b.tween(v, { mast: 0 }, 0.5); await b.say(b.state.reporter || v, 'The mast! No!'); }
  },

  // ── fireworks and the armored truck ──
  truck_snag: async (b) => {
    const { banner } = b.A, S = b.state;
    const t = b.vehicle('truck', {}, 'a');
    b.sfx('engine', 400, { d: 2 });
    b.look(760, 560, 1.15, 1);
    await t.driveTo(700, 360, 'lin');
    b.sfx('crash', 760); b.shake(8); t.bv = 60;
    b.tween(banner, { rot: -40 }, 0.3, 'out');
    await t.driveTo(760, 200, 'out');
    banner.vis = false;
    S.crates = crates(b, 760);
    b.sfx('thud', 760);
    await b.wait(0.4);
    await t.driveTo(1950, 380, 'in'); kill(t);
  },
  curb: async (b) => {
    const S = b.state;
    const hal = S.hal || person(W.L.walk, 'hal'); S.hal = hal;
    Object.assign(hal, { vis: true, x: 1700, y: FEET });
    await b.walk(hal, 560, 180); hal.face = -1;
    S.crates = crates(b, 520, true);
    b.sfx('thud', 520);
    await b.say(hal, 'They\'ll be fine here.');
    await b.walk(hal, 1720, 180); hal.vis = false;
  },
  soaked: async (b) => {
    const c = b.state.crates;
    b.look(760, 760, 1.5, 1);
    b.sfx('splash', 760);
    b.burst('water', 760, 800, { n: 16, vy: [-260, -80], life: 0.8 });
    if (c) c.forEach((k) => { k.g.style.filter = 'saturate(0.3) brightness(0.8)'; });
    await b.emote({ x: 760, y: 740 }, '💢');
  },
  hal_coffee: async (b) => {
    const S = b.state, hal = S.hal || person(W.L.walk, 'hal'); S.hal = hal;
    Object.assign(hal, { vis: true, x: 1700, y: FEET });
    await b.walk(hal, 820, 180);
    await b.say(hal, 'Free coffee? Crates can wait.');
    await b.walk(hal, DOOR, 180); door(b); hal.vis = false;
  },
  hal_rex: async (b) => {
    const { rex } = b.A, S = b.state, hal = S.hal || person(W.L.walk, 'hal'); S.hal = hal;
    Object.assign(rex, { vis: true, x: 1700, face: -1, y: FEET + 6 });
    Object.assign(hal, { vis: true, x: 1000, y: FEET });
    b.look(800, 600, 1.2, 1);
    rex.walking = true;
    await b.tween(rex, { x: 780 }, 1.2, 'in');
    rex.carry('rocket'); b.sfx('bark', 780);
    hal.eyes = 'wide';
    b.yell(hal, 'HEY! That\'s a rocket!');
    await Promise.all([b.tween(rex, { x: -80 }, 2.2, 'lin'), (async () => { await b.wait(0.3); await b.run(hal, -80, 300); })()]);
    rex.vis = false; rex.walking = false; hal.vis = false;
  },
  hal_cleans: async (b) => {
    const S = b.state, hal = S.hal || person(W.L.walk, 'hal'); S.hal = hal;
    Object.assign(hal, { vis: true, x: 1700, y: FEET });
    await b.walk(hal, 800, 180);
    for (const c of S.crates || []) { await hal.pose({ crouch: 14 }, 0.2); kill(c); b.sfx('thud', 800); await hal.rest(0.2); }
    S.crates = null;
    await b.say(hal, 'Close call.');
    await b.walk(hal, 1720, 160); hal.vis = false;
  },
  bang: async (b) => armored(b, 760, false),
  curb_bang: async (b) => armored(b, 520, true),
  curb_ok: async (b) => {
    const S = b.state, hal = S.hal || person(W.L.walk, 'hal'); S.hal = hal;
    Object.assign(hal, { vis: true, x: 1700, y: FEET });
    await b.walk(hal, 560, 180);
    for (const c of S.crates || []) { kill(c); b.sfx('thud', 560); await b.wait(0.2); }
    S.crates = null;
    await b.walk(hal, 1720, 160); hal.vis = false;
  },
  cash: async (b) => {
    const t = b.state.armored, x = t ? t.x : 760;
    b.look(800, 450, 1.05, 1);
    if (t) await b.tween(t, { doorsOpen: 1 }, 0.4, 'out');
    b.sfx('coins', x);
    b.burst('money', x + 100, LANE.a - 120, { n: 26, vx: [-300, 300], vy: [-600, -300], g: 300, drag: 0.8, sway: 40, spin: 200, life: Infinity, rest: (px) => FEET + rnd(-20, 40) });
    money(b, 0, 1600, 70);
    b.sfx('cheer', 800);
    await b.wait(2.6);
  },
  frenzy: async (b) => {
    b.look(800, 600, 1, 1);
    const mob = crowd(b, 14, 60, 1540);
    b.state.mob = mob;
    await arrive(b, mob, 1700);
    b.state.crowdStop2 = b.loop('crowd', 800);
    b.yell(mob[0], 'MINE!'); b.yell(mob[5], 'FREE MONEY!');
    for (let k = 0; k < 2; k++) { await Promise.all(mob.map(async (p) => { await p.pose({ crouch: 18, armF: 80 }, 0.2); await p.pose({ crouch: 0, armF: 150 }, 0.2); })); }
    mob.forEach((p) => p.holding('money'));
    await b.wait(0.4);
  },
  cancel: (b) => b.cut('City Hall', ['fireworks', 'closed']),

  // ── bakery and cake ──
  bakery_open: async (b) => { b.sfx('bell', 1385); b.emote({ x: 1500, y: 480 }, 'croissant', { icon: true }); await b.wait(0.6); },
  salty: async (b) => {
    const S = b.state, c = townsperson(W.L.walk); S.taster = c;
    Object.assign(c, { x: 1700, y: FEET, face: -1 });
    b.look(1450, 560, 1.5, 1);
    await b.walk(c, 1420, 160);
    c.holding('none'); await c.pose({ armF: 150, elbowF: 140 });
    await b.wait(0.4);
    c.eyes = 'x'; c.mouth = 'yell'; b.sfx('spray', 1420);
    b.burst('crumb', 1430, 560, { n: 14, vx: [-200, -40], vy: [-120, 20], g: 500, life: 0.8 });
    await b.yell(c, 'BLEH! SALT!');
    await c.rest(); c.eyes = 'open'; c.mouth = 'frown';
    await b.walk(c, 1720, 160); c.vis = false;
  },
  salt_trend: async (b) => {
    const line = crowd(b, 7, 1250, 1600);
    line.forEach((p) => { p.face = -1; });
    await arrive(b, line, 1720);
    await tv(b, ['salt', 'croissant', 'globe']);
  },
  bakery_closes: async (b) => {
    const { closed } = b.A;
    b.look(1500, 540, 1.6, 1);
    b.sfx('clang', 1500);
    closed.setAttribute('opacity', 1);
    await b.emote({ x: 1510, y: 480 }, 'closed', { icon: true });
  },
  cake: async (b) => {
    const t = b.vehicle('van', { color: '#ffd1dc' }, 'a');
    t.gMast.style.display = 'none';
    b.sfx('engine', 400, { d: 2 });
    await t.driveTo(1950, 360, 'lin'); kill(t);
    await b.cut('Off to the rally', ['cake', 'truck', 'money']);
  },
  no_cake: (b) => rally(b, ['cake', 'closed', 'mayor']),
  spit: (b) => rally(b, ['mayor', 'cake', 'splash']),
  spit_viral: (b) => b.cut('Everywhere on Earth', ['globe', 'splash', 'tv']),
  cake_bill: (b) => tv(b, ['cake', 'money']),

  // ── the rally and the vote ──
  rally: async (b) => { b.sfx('cheer', 1600); await rally(b, ['mayor', 'mic', 'people']); },
  polls: (b) => b.cut('8 p.m.: the polls close', ['ballot', 'clock'], { night: true }),
  lose: (b) => election(b, ['ballot', 'mayor', 'closed']),
  gus_wins: (b) => election(b, ['crown', 'gus', 'dog']),
  narrow: (b) => election(b, ['ballot', 'mayor']),
  landslide: (b) => election(b, ['trophy', 'mayor', 'star']),
  reelected: (b) => election(b, ['ballot', 'mayor']),

  // ── the observatory ──
  ruiz_shift: (b) => observatory(b, ['scientist', 'phone', 'telescope']),
  signal: async (b) => { b.sfx('alien'); await observatory(b, ['satellite', 'star', 'question']); },
  contact: async (b) => {
    b.sfx('alien');
    await observatory(b, ['alien', 'star', 'globe']);
    b.burst('spark', 800, 120, { n: 40, g: 60, life: 2.5, spread: 700, vy: [-40, 40] });
    await b.wait(0.8);
  },
  ruiz_nothing: (b) => observatory(b, ['scientist', 'telescope']),
};

// ── beats that need extra props ──────────────────────────────────────
function prop2(b, x, y) {
  const t = new Thing(el('g', {}, W.L.props));
  el('path', { d: 'M-14,0 Q-10,-10 0,-6 Q10,-10 14,0 Q6,-3 0,-2 Q-6,-3 -14,0 Z', fill: '#f5d34a', stroke: '#b5951a' }, t.g);
  t.x = x; t.y = y; return t;
}
function crates(b, x, curb = false) {
  const out = [];
  for (let i = 0; i < 4; i++) {
    const t = new Thing(el('g', {}, W.L[curb ? 'props' : 'laneA']));
    el('rect', { x: -22, y: -36, width: 44, height: 36, fill: '#c9a46a', stroke: '#7a5a2a', 'stroke-width': 3 }, t.g);
    el('text', { x: 0, y: -12, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#e2403a' }, t.g).textContent = 'BOOM';
    t.x = x + (i - 1.5) * 50 + rnd(-6, 6); t.y = (curb ? FEET + 10 : LANE.a - 4) - (i === 3 ? 36 : 0); t.rot = rnd(-8, 8);
    out.push(t);
  }
  return out;
}
async function van(b, line) {
  const S = b.state;
  const v = b.vehicle('van', {}, 'a');
  S.van = v;
  b.sfx('engine', 400, { d: 2 });
  await v.driveTo(780, 320);
  b.sfx('brakes', 780);
  const r = S.reporter || person(W.L.walk, 'reporter');
  S.reporter = r; Object.assign(r, { vis: true, x: 860, y: FEET + 4, face: 1 }); r.holding('mic');
  b.tween(v, { mast: 40 }, 0.8);
  await b.say(r, line);
}
async function armored(b, x, curb) {
  const S = b.state;
  const t = b.vehicle('armored', {}, 'a');
  S.armored = t;
  b.look(x, 600, 1.15, 1);
  b.sfx('engine', 300, { d: 2.5, f: 45 });
  if (curb) { await t.driveTo(x - 260, 300, 'lin'); await b.tween(t, { y: FEET + 40, x: x - 120 }, 0.5); }
  await t.driveTo(x + 40, 260, 'lin');
  for (const c of S.crates || []) kill(c);
  S.crates = null;
  for (let i = 0; i < 3; i++) {
    b.sfx('bang', x); b.flash(0.6); b.shake(16);
    b.burst('spark', x + rnd(-80, 80), LANE.a - 60, { n: 18, vy: [-500, -200], g: 400, life: 1 });
    b.burst('smoke', x, LANE.a - 40, { n: 6, vy: [-80, -30], g: -40, life: 2, sway: 20 });
    b.pow(['BANG!', 'BANG!!', 'BANG!!!'][i], x + rnd(-100, 100), LANE.a - 200);
    t.bv = 120;
    await b.wait(0.5);
  }
  t.rot = -4;
  await b.wait(0.4);
}
function S_lenaBack(b) { b.state.lenaWaiting = true; }

export default beats;
