// common-picture.js: a sensor-fusion game.
// Radars and a data link send plots over pub/sub. Your tracker associates them into tracks,
// you label each track from its evidence, and between increments you fix the tracker.
// Score is picture quality: every aircraft shown once, in the right place, with a supportable identity.
import { $, html, toHTML, store } from './utils.js';
import { CONFIG } from './data.js';
import { GLOSSARY, TIPS } from './cp-glossary.js';
import { learning } from './learn.js';

// ═══════════════════════════ content ═══════════════════════════
const W = 100, H = 64, LEN = 60, KT = 220;   // world units are nautical-mile-ish; KT turns units/s into knots
const INCS = [
  { title: 'One radar', target: 4, sensors: ['A'] },
  { title: 'Second radar', target: 6, sensors: ['A', 'B'] },
  { title: 'Data link', target: 7, sensors: ['A', 'B', 'L'] },
  { title: 'Drift and deception', target: 8, sensors: ['A', 'B', 'L'], clockAt: 16, spoofAt: 6 },
  { title: 'Demo day', target: 10, sensors: ['A', 'B', 'L'], clockAt: 10, spoofAt: 4, restartAt: 32 },
];
const SENSORS = {
  A: { label: 'Radar A', short: 'RDR-A', x: 16, y: 40, r: 60, phase: 0, lat: 0.1, noise: 0.55, color: '#e8eef5' },
  B: { label: 'Radar B', short: 'RDR-B', x: 72, y: 58, r: 54, phase: 0.5, lat: 0.1, noise: 0.55, color: '#ffb454', bias: [5.2, -4.4] },
  L: { label: 'Data link', short: 'LINK', x0: 60, phase: 0.25, lat: 2.0, noise: 0.8, color: '#c792ea' },
};
const AIRWAYS = [[0, 12, 100, 52], [0, 56, 100, 14]];
const GATES = { tight: 3, medium: 6, wide: 10 };
const ID = {
  P: { label: 'Pending', color: '#ffd166' }, U: { label: 'Unknown', color: '#ffd166' }, F: { label: 'Friend', color: '#5aa9ff' },
  N: { label: 'Neutral', color: '#3ddc97' }, S: { label: 'Suspect', color: '#ff5d6c' },
};
// How well each identity fits each kind of aircraft: 1 right, 0.5 safe but incomplete, 0 wrong.
const FIT = {
  civil: { N: 1, U: 0.5 }, friend: { F: 1, U: 0.5 }, unknown: { U: 1, S: 0.5 }, spoof: { S: 1, U: 0.5 },
};

const UPGRADES = {
  reg:    { label: 'Sensor registration', cost: 3, term: 'registration', desc: 'Measure radar B’s bias against radar A and remove it.' },
  pred:   { label: 'Predictive gating', cost: 3, term: 'predict', desc: 'An alpha-beta filter: gate each plot against where a track should be now, not where it was.' },
  align:  { label: 'Time alignment', cost: 3, term: 'timealign', needs: 'pred', desc: 'Use each report’s timestamp to compare it at the right time. Needs a motion model, so it needs Predictive gating.' },
  clock:  { label: 'Clock monitoring', cost: 2, term: 'clock', desc: 'Detect a drifting sensor clock within a few seconds and correct its timestamps.' },
  rules:  { label: 'ID rules engine', cost: 3, term: 'rules', desc: 'Auto-label clear cases: secure IFF → Friend. ADS-B + Mode 3 + airway → Neutral. No reply after 6 s → Unknown.' },
  xcheck: { label: 'ADS-B cross-check', cost: 2, term: 'crosscheck', desc: 'Compare each ADS-B claim with the radar track. Flags mismatches, and the rules engine labels them Suspect.' },
};

// What can go wrong each increment, and what currently handles it.
const PROBLEMS = {
  id:      { inc: 1, label: 'Every track needs an identity', term: 'identity',
    st: () => lvl('rules') ? ['covered', 'the rules engine labels the clear cases. You handle the odd ones.'] : ['mitigated', 'you label them by hand. The ID rules engine would take the easy ones.'] },
  bias:    { inc: 2, label: 'Radar B is misaligned', term: 'bias',
    st: () => lvl('reg') ? ['covered', 'Sensor registration removes the bias.'] : S.cfg.gate === 'wide' ? ['mitigated', 'the wide gate absorbs it, and makes swaps more likely.'] : ['open', 'dual tracks. Fix: Sensor registration, or a wide gate.'] },
  cross:   { inc: 2, label: 'Aircraft crossing close', term: 'swap',
    st: () => lvl('pred') ? ['covered', 'Predictive gating keeps crossing tracks apart.'] : S.cfg.gate === 'tight' ? ['mitigated', 'a tight gate limits swaps, and fast aircraft may slip out of it.'] : ['open', 'swaps likely. Fix: Predictive gating, or a tighter gate.'] },
  latency: { inc: 3, label: 'Link reports arrive 2 s late', term: 'latency',
    st: () => lvl('align') ? ['covered', 'Time alignment compares each report at its own time.'] : S.cfg.gate === 'wide' ? ['mitigated', 'the wide gate absorbs it. Tracks still lag.'] : ['open', 'late data looks like a second aircraft. Fix: Time alignment.'] },
  drops:   { inc: 3, label: 'Link samples get lost', term: 'reliability',
    st: () => S.cfg.rel === 'reliable' ? ['covered', 'RELIABLE resends lost samples, a little later.'] : ['open', 'BEST_EFFORT loses about a third of link samples. Set the link topic to RELIABLE.'] },
  clock:   { inc: 4, label: 'Radar B’s clock drifts', term: 'clock',
    st: () => !lvl('align') ? ['mitigated', 'timestamps are ignored without Time alignment, so drift does nothing yet.'] : lvl('clock') ? ['covered', 'Clock monitoring catches the drift.'] : ['open', 'Time alignment will trust a bad clock. Fix: Clock monitoring.'] },
  spoof:   { inc: 4, label: 'A spoofed ADS-B broadcast', term: 'spoof',
    st: () => lvl('xcheck') ? ['covered', 'ADS-B cross-check flags it.'] : lvl('rules') ? ['open', 'the rules engine trusts ADS-B and will call it Neutral. Fix: ADS-B cross-check.'] : ['mitigated', 'you’ll have to spot it. Compare its speed and its ADS-B position with the radar.'] },
  restart: { inc: 5, label: 'A display restarts mid-demo', term: 'latejoiner',
    st: () => S.cfg.dur === 'transient' ? ['covered', 'TRANSIENT_LOCAL replays identities to the restarted display.'] : lvl('rules') ? ['mitigated', 'IDs are lost, and the rules engine re-labels the easy ones.'] : ['open', 'every identity is lost. Set the identity topic to TRANSIENT_LOCAL.'] },
};

const LESSONS = {
  dual: 'Two symbols for one aircraft. Remove the cause: Sensor registration for a misaligned radar, Time alignment for late link data. A wider gate hides duals and makes swaps more likely.',
  swap: 'Updates went to the wrong track when aircraft passed close. Predictive gating compares plots with where tracks should be now. A tighter gate helps too.',
  missing: 'Aircraft with no track. Usually lost samples (RELIABLE fixes that), a gate too tight for fast movers, or a display restarting.',
  lag: 'Tracks sat well behind their aircraft because late data was treated as current. Predictive gating plus Time alignment fix it.',
  pending: 'Tracks sat at Pending. The ID rules engine clears the easy ones so you can spend attention on the strange ones.',
  id: 'Labels that didn’t match the evidence. Check IFF, ADS-B, speed and airway before labeling, and watch for swaps carrying a label onto a different aircraft.',
  false: 'Symbols with no aircraft under them: leftovers from duals or bad merges. Drop them (Delete key), then fix the cause.',
  part: 'Unknown is safe, but incomplete when the evidence supports more.',
};
const ISSUE_LABEL = { dual: 'Dual tracks', swap: 'Swapped or merged', missing: 'No track', lag: 'Lagging track', pending: 'Pending too long', id: 'Wrong identity', false: 'False tracks', part: 'Unknown when more was supportable' };
const ISSUE_TERM = { dual: 'dual', swap: 'swap', missing: 'track', lag: 'latency', pending: 'identity', id: 'combatid', false: 'falsetrack', part: 'identity' };

const { T, I } = learning(GLOSSARY, { onOpen: () => { if (S.phase === 'run') { S.paused = true; render(); } } });

// ═══════════════════════════ state ═══════════════════════════
const fresh = () => ({
  inc: 0, phase: 'brief', budget: 3, score: 0, up: {}, cart: new Set(), earned: 0,
  cfg: { gate: 'medium', rel: 'best', dur: 'volatile' }, speed: 1, paused: false, history: [], sel: null,
});
let S = fresh(), Wd = null;
const lvl = (k) => S.up[k] ?? 0;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4;
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const tn = (c) => `TN ${c.tn.toString(8).padStart(4, '0')}`;
const inWorld = (o) => o.x >= 0 && o.x <= W && o.y >= 0 && o.y <= H;
const active = () => INCS[S.inc - 1].sensors;
const covers = (s, o) => s === 'L' ? o.x >= SENSORS.L.x0 : Math.hypot(o.x - SENSORS[s].x, o.y - SENSORS[s].y) <= SENSORS[s].r;
const seenBy = (o) => active().filter((s) => covers(s, o));
function airwayDist(x, y) {
  return Math.min(...AIRWAYS.map(([x1, y1, x2, y2]) => {
    const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
  }));
}

function newWorld() {
  return {
    t: 0, objs: [], comps: [], plots: [], queue: [], nextObj: 1, nextTN: 0o400, scanId: 0,
    next: { A: 0, B: 0.5, L: 0.25 }, spawnT: 0, lost: 0, lostT: 5, blackout: 0,
    tally: { ok: 0, part: 0, missing: 0, dual: 0, swap: 0, lag: 0, pending: 0, id: 0, false: 0, objSec: 0, pts: 0 },
    incidents: [], clockBad: false, clockFixAt: Infinity, spoofDone: false, restartDone: false,
    scoreT: 1, ruleT: 0.5, mergeT: 0.5, live: { dual: 0, swap: 0, false: 0 },
  };
}

// ═══════════════════════════ traffic ═══════════════════════════
const PREFIX = ['CAB', 'SKY', 'ORB', 'NOV', 'LYR', 'PIK', 'TAL', 'VEX'];
const callsign = () => `${pick(PREFIX)} ${(100 + Math.random() * 899) | 0}`;
const squawk = () => Array.from({ length: 4 }, () => (1 + Math.random() * 6) | 0).join('');

function addObj(kind, x, y, vx, vy, extra = {}) {
  const o = { id: Wd.nextObj++, kind, x, y, vx, vy, w: 0, born: Wd.t, entered: false, covSince: null, nSec: 0, ...extra };
  if (kind === 'civil' || kind === 'spoof') { o.cs = callsign(); o.m3 = squawk(); }
  Wd.objs.push(o);
  return o;
}
function spawnAirway(kind, speed) {
  const [x1, y1, x2, y2] = S.inc === 1 ? AIRWAYS[0] : pick(AIRWAYS), fwd = Math.random() < 0.5;
  const [ax, ay, bx, by] = fwd ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
  const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, off = rnd(-1.2, 1.2);
  return addObj(kind, ax - ux * 4 - uy * off, ay - uy * 4 + ux * off, ux * speed, uy * speed);
}
function edgePoint() {
  const side = (Math.random() * 4) | 0, u = Math.random();
  return [[u * W, -3], [W + 3, u * H], [u * W, H + 3], [-3, u * H]][side];
}
function spawnFree(kind) {
  const [x, y] = edgePoint(), tx = rnd(20, 80), ty = rnd(10, 54), d = Math.hypot(tx - x, ty - y);
  const sp = kind === 'friend' ? rnd(1.6, 2.6) : rnd(1.1, 2.2);
  const o = addObj(kind, x, y, ((tx - x) / d) * sp, ((ty - y) / d) * sp);
  if (Math.random() < 0.25) o.w = rnd(0.03, 0.07) * (Math.random() < 0.5 ? -1 : 1);
}
function spawnPair() {
  const px = rnd(30, 70), py = rnd(16, 48), t = rnd(11, 16), h1 = rnd(0, Math.PI * 2), h2 = h1 + rnd(1.0, 2.0) * (Math.random() < 0.5 ? -1 : 1);
  const kinds = Math.random() < 0.5 ? ['friend', 'unknown'] : ['unknown', 'friend'];
  [h1, h2].forEach((h, i) => { const sp = rnd(1.5, 2.4); addObj(kinds[i], px - Math.cos(h) * sp * t, py - Math.sin(h) * sp * t, Math.cos(h) * sp, Math.sin(h) * sp); });
}
function spawnTraffic() {
  const alive = Wd.objs.length, target = INCS[S.inc - 1].target;
  if (alive >= target) return;
  if (S.inc >= 2 && Math.random() < 0.3) return spawnPair();
  const r = Math.random();
  if (r < 0.45) spawnAirway('civil', rnd(1.3, 2.0)); else spawnFree(r < 0.75 ? 'friend' : 'unknown');
}

// ═══════════════════════════ sensors and middleware ═══════════════════════════
function scan(s, t) {
  const id = ++Wd.scanId, sn = SENSORS[s];
  for (const o of Wd.objs) {
    if (!inWorld(o) || !covers(s, o)) continue;
    let lat = sn.lat;
    if (s === 'L' && Math.random() < 0.35) {               // the lossy link
      if (S.cfg.rel === 'best') { Wd.lost++; continue; }
      lat += 0.9;                                           // RELIABLE: the resend arrives later
    }
    let x = o.x + gauss() * sn.noise, y = o.y + gauss() * sn.noise;
    if (s === 'B') { const k = lvl('reg') ? 0.06 : 1; x += sn.bias[0] * k; y += sn.bias[1] * k; }
    const clockOff = s === 'B' && Wd.clockBad && Wd.t < Wd.clockFixAt ? -1.6 : 0;
    Wd.queue.push({ s, obj: o.id, x, y, stamp: t + clockOff, arrive: t + lat, scan: id });
  }
}

// ═══════════════════════════ the tracker ═══════════════════════════
const ALPHA = 0.55, BETA = 0.3;
// Where a track is believed to be at time `at`. Without prediction, a track is wherever it was last updated.
const posAt = (c, at) => lvl('pred') ? [c.x + c.vx * (at - c.t), c.y + c.vy * (at - c.t)] : [c.x, c.y];
const disp = (c) => posAt(c, Wd.t);

function associate(p) {
  const now = Wd.t, pt = lvl('align') ? p.stamp : now, gate = GATES[S.cfg.gate];
  let best = null, bd = gate;
  for (const c of Wd.comps) {
    if (c.scan[p.s] === p.scan) continue;                   // one plot per sensor scan per track
    const [px, py] = posAt(c, pt), d = Math.hypot(p.x - px, p.y - py);
    if (d < bd) { bd = d; best = c; }
  }
  if (!best) {
    Wd.comps.push({ tn: Wd.nextTN++, x: p.x, y: p.y, vx: 0, vy: 0, t: pt, hits: 1, firm: false, hist: [p.obj], scan: { [p.s]: p.scan },
      last: { [p.s]: now }, seen: now, born: now, id: 'P', manual: false });
    return;
  }
  // The filter always predicts. The upgrade only changes what the gate compares against.
  const c = best, dt = pt - c.t, fx = c.x + c.vx * dt, fy = c.y + c.vy * dt, rx = p.x - fx, ry = p.y - fy;
  if (dt >= 0) {
    if (c.hits === 1 && dt > 0.3) { c.vx = (p.x - c.x) / dt; c.vy = (p.y - c.y) / dt; c.x = p.x; c.y = p.y; }
    else {
      c.x = fx + ALPHA * rx; c.y = fy + ALPHA * ry;
      if (dt > 0.3) { c.vx += (BETA * rx) / dt; c.vy += (BETA * ry) / dt; }
    }
    c.t = pt;
  } else { c.x += ALPHA * rx; c.y += ALPHA * ry; }
  c.hits++; c.scan[p.s] = p.scan; c.last[p.s] = now; c.seen = now;
  c.hist.push(p.obj); if (c.hist.length > 6) c.hist.shift();
  if (!c.firm && c.hits >= 3) { c.firm = true; log(`${tn(c)} firm track from ${srcs(c)}`, 'dim'); }
}
const srcs = (c) => Object.entries(c.last).filter(([, t]) => Wd.t - t < 3).map(([s]) => SENSORS[s].short).join(' + ') || 'coasting';
function majority(c) {
  const recent = c.hist.slice(-4), n = {};
  recent.forEach((o) => (n[o] = (n[o] ?? 0) + 1));
  const obj = +Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
  return { obj, mixed: Object.keys(n).length > 1 };
}
const objById = (id) => Wd.objs.find((o) => o.id === id);

// Merge tracks fed by different sensors that sit on top of each other: the classic duplicate cleanup.
function mergeDuplicates() {
  const gate = GATES[S.cfg.gate] * 0.8, firm = Wd.comps.filter((c) => c.firm);
  const sensors = (c) => Object.keys(c.last).filter((s) => Wd.t - c.last[s] < 2.5);
  for (let i = 0; i < firm.length; i++) for (let j = i + 1; j < firm.length; j++) {
    const a = firm[i], b = firm[j]; if (a.dead || b.dead) continue;
    const sa = sensors(a), sb = sensors(b);
    if (sa.some((s) => sb.includes(s))) continue;
    const [ax, ay] = disp(a), [bx, by] = disp(b);
    if (Math.hypot(ax - bx, ay - by) > gate) continue;
    if (lvl('pred') && Math.hypot(a.vx - b.vx, a.vy - b.vy) > 1.0) continue;
    const [keep, drop] = a.born <= b.born ? [a, b] : [b, a];
    if (keep.id === 'P' && drop.id !== 'P') { keep.id = drop.id; keep.manual = drop.manual; }
    Object.assign(keep.last, drop.last); Object.assign(keep.scan, drop.scan);
    keep.hits += drop.hits; drop.dead = true;
    if (S.sel === drop.tn) S.sel = keep.tn;
    log(`${tn(drop)} merged into ${tn(keep)}`, 'dim');
  }
  Wd.comps = Wd.comps.filter((c) => !c.dead);
}

// ═══════════════════════════ identity ═══════════════════════════
function evidence(c) {
  const o = objById(c.major ?? majority(c).obj), [x, y] = disp(c);
  const radar = o && (covers('A', o) || (active().includes('B') && covers('B', o)));
  const ev = {
    iff: !o ? 'none' : !radar ? 'n/a' : o.kind === 'friend' ? 'm5' : o.kind === 'civil' || o.kind === 'spoof' ? 'm3' : 'none',
    m3: o?.m3, ads: null, kt: Math.round(Math.hypot(c.vx, c.vy) * KT), hdg: Math.round(((Math.atan2(c.vx, -c.vy) * 180) / Math.PI + 360) % 360),
    airway: airwayDist(x, y) < 3.5, mismatch: false, srcs: srcs(c),
  };
  if (o && (o.kind === 'civil' || o.kind === 'spoof')) {
    const off = o.kind === 'spoof' ? o.adsOff : [0, 0];
    ev.ads = { cs: o.cs, x: o.x + off[0], y: o.y + off[1], kt: o.kind === 'spoof' ? Math.round(rnd(300, 330)) : Math.round(Math.hypot(o.vx, o.vy) * KT) };
    ev.adsGap = Math.hypot(ev.ads.x - x, ev.ads.y - y);
    ev.mismatch = ev.adsGap > 3;
  }
  return ev;
}
function rulesEngine() {
  for (const c of Wd.comps) {
    if (!c.firm || c.manual || Wd.t < Wd.blackout) continue;
    const ev = evidence(c), age = Wd.t - c.born;
    let id = c.id;
    if (ev.iff === 'm5') id = 'F';
    else if (ev.ads && lvl('xcheck') && ev.mismatch) id = 'S';
    else if (ev.ads && ev.m3 && ev.airway) id = 'N';
    else if (ev.iff === 'none' && !ev.ads && age >= 6) id = 'U';
    if (id !== c.id) { c.id = id; log(`${tn(c)} auto-ID ${ID[id].label} (rules engine)`, id === 'S' ? 'warn' : 'dim'); }
  }
}
function setId(c, id) {
  if (!c || Wd.t < Wd.blackout) return;
  c.id = id; c.manual = true;
  const o = objById(majority(c).obj);
  log(`${tn(c)} identity set to ${ID[id].label}`, 'ok');
  if (id === 'S' && o && (o.kind === 'civil' || o.kind === 'friend'))
    incident(`${tn(c)} labeled Suspect, and it was ${o.kind === 'civil' ? `civil traffic (${o.cs})` : 'a friendly aircraft with a valid secure IFF reply'}.`);
  render();
}
function incident(msg) { Wd.incidents.push(msg); log(`ID ERROR: ${msg}`, 'bad'); }

// ═══════════════════════════ scoring ═══════════════════════════
function scoreTick() {
  const tl = Wd.tally, byObj = new Map(), live = { dual: 0, swap: 0, false: 0 };
  const shown = Wd.comps.filter((c) => c.hits >= 2);
  for (const c of shown) {
    const m = majority(c);
    if (c.major != null && c.major !== m.obj && c.id !== 'P' && objById(c.major) && objById(m.obj))
      log(`${tn(c)} now follows a different aircraft. Its ${ID[c.id].label} label went with it.`, 'warn');
    c.major = m.obj; c.mixed = m.mixed;
    byObj.set(m.obj, [...(byObj.get(m.obj) ?? []), c]);
  }
  for (const o of Wd.objs) {
    if (!inWorld(o) || !seenBy(o).length) { o.covSince = null; continue; }
    o.covSince ??= Wd.t;
    if (Wd.t - o.covSince < 3) continue;                   // give a new arrival time to form a track
    const list = byObj.get(o.id) ?? [];
    let st;
    if (Wd.t < Wd.blackout || !list.length) st = 'missing';
    else if (list.length > 1) st = 'dual';
    else {
      const c = list[0], [x, y] = disp(c);
      if (c.mixed) st = 'swap';
      else if (Math.hypot(x - o.x, y - o.y) > 5) st = 'lag';
      else if (c.id === 'P') st = Wd.t - c.born < 8 ? 'ok' : 'pending';
      else { const f = FIT[o.kind][c.id] ?? 0; st = f === 1 ? 'ok' : f ? 'part' : 'id'; }
      if (o.kind === 'spoof' && c.id === 'N' && ++o.nSec === 6) incident(`${tn(c)} kept a Neutral label for a spoofed broadcast: it claimed to be ${o.cs}, and radar disagreed.`);
    }
    tl[st]++; tl.objSec++; tl.pts += st === 'ok' ? 1 : st === 'part' ? 0.5 : 0;
    if (st === 'dual' || st === 'swap') live[st]++;
  }
  for (const c of shown) {
    const o = objById(c.major);
    const [x, y] = disp(c);
    if (!inWorld({ x, y })) continue;                       // coasting off the edge is normal
    if (!o || Math.hypot(x - o.x, y - o.y) > 8) { tl.false++; tl.objSec++; live.false++; }
  }
  Wd.live = live;
}
const quality = () => (Wd?.tally.objSec ? Wd.tally.pts / Wd.tally.objSec : null);

// ═══════════════════════════ simulation ═══════════════════════════
function tick(dt) {
  const w = Wd, inc = INCS[S.inc - 1];
  w.t += dt;
  w.spawnT -= dt;
  if (w.spawnT <= 0) { spawnTraffic(); w.spawnT = rnd(1.2, 2.4); }
  if (inc.spoofAt && !w.spoofDone && w.t >= inc.spoofAt) {
    w.spoofDone = true;
    const o = spawnAirway('spoof', 3.1); o.adsOff = [rnd(6, 8) * (Math.random() < 0.5 ? -1 : 1), rnd(5, 7)];
  }
  if (inc.clockAt && !w.clockBad && w.t >= inc.clockAt) {
    w.clockBad = true;
    if (lvl('clock')) { w.clockFixAt = w.t + 3; log('radar-B: clock offset detected (−1.6 s). Correcting in 3 s.', 'warn'); }
    else if (lvl('align')) log('radar-B: timestamps look normal to everyone but the radar.', 'dim');
  }
  if (inc.restartAt && !w.restartDone && w.t >= inc.restartAt) {
    w.restartDone = true; w.blackout = w.t + 1.8; S.sel = null;
    log('display-02 restarting (rolling update). Rejoining the identity topic as a late joiner…', 'warn');
    if (S.cfg.dur === 'volatile') {
      w.comps.forEach((c) => { c.id = 'P'; c.manual = false; });
      log('identity topic is VOLATILE: the restarted display got no identities. Every track is Pending again.', 'bad');
    } else log('identity topic is TRANSIENT_LOCAL: identities replayed to the late joiner.', 'ok');
  }

  for (const o of w.objs) {
    if (o.w) { const c = Math.cos(o.w * dt), s = Math.sin(o.w * dt); [o.vx, o.vy] = [o.vx * c - o.vy * s, o.vx * s + o.vy * c]; }
    o.x += o.vx * dt; o.y += o.vy * dt;
    if (inWorld(o)) o.entered = true;
  }
  w.objs = w.objs.filter((o) => !(o.entered && (o.x < -6 || o.x > W + 6 || o.y < -6 || o.y > H + 6)) && w.t - o.born < 60);

  for (const s of active()) while (w.t >= w.next[s]) { scan(s, w.next[s]); w.next[s] += 1; }
  w.queue.sort((a, b) => a.arrive - b.arrive);
  while (w.queue.length && w.queue[0].arrive <= w.t) {
    const p = w.queue.shift();
    w.plots.push({ s: p.s, x: p.x, y: p.y, t: w.t });
    associate(p);
  }
  w.plots = w.plots.filter((p) => w.t - p.t < 2.5);
  for (const c of w.comps) if (w.t - c.seen > (c.firm ? 6 : 2.2)) { c.dead = true; if (c.firm) log(`${tn(c)} dropped after coasting`, 'dim'); }
  w.comps = w.comps.filter((c) => !c.dead);
  if (S.sel != null && !w.comps.some((c) => c.tn === S.sel)) S.sel = null;

  if ((w.mergeT -= dt) <= 0) { w.mergeT = 0.5; mergeDuplicates(); }
  if (lvl('rules') && (w.ruleT -= dt) <= 0) { w.ruleT = 0.5; rulesEngine(); }
  if ((w.scoreT -= dt) <= 0) { w.scoreT = 1; scoreTick(); }
  if ((w.lostT -= dt) <= 0) { w.lostT = 5; if (w.lost) log(`link/tracks: ${w.lost} samples lost in 5 s (BEST_EFFORT)`, 'warn'); w.lost = 0; }
  if (w.t >= LEN) endIncrement();
}

// ═══════════════════════════ log ═══════════════════════════
const logLines = [];
let logDirty = false;
function log(msg, cls = '') {
  logLines.push({ t: fmt(Wd?.t ?? 0), msg, cls });
  if (logLines.length > 80) logLines.shift();
  logDirty = true;
}

// ═══════════════════════════ phases ═══════════════════════════
function show(id) { ['s-brief', 's-board', 's-review', 's-final'].forEach((s) => ($('#' + s).hidden = s !== id)); scrollTo({ top: 0 }); }

function plan() {
  S.inc++; S.phase = 'plan'; S.sel = null; Wd = newWorld();
  logLines.length = 0;
  log(`increment ${S.inc}: ${INCS[S.inc - 1].title.toLowerCase()}. Set the tracker up, then start.`, 'dim');
  show('s-board'); sizeScope(); render(true);
}
function startRun() {
  S.phase = 'run'; S.paused = false;
  log(`${active().map((s) => SENSORS[s].short).join(', ')} publishing. Traffic inbound.`, 'dim');
  render(true);
}

function endIncrement() {
  S.phase = 'review';
  const tl = Wd.tally, q = quality() ?? 0, qp = Math.round(q * 100);
  const pen = Wd.incidents.length * 25, total = Math.round(q * 500) - pen;
  S.score += total;
  S.earned = 3 + Math.floor(Math.max(0, qp - 50) / 10);
  S.budget += S.earned; S.cart = new Set();
  S.history.push({ q: qp, total, incidents: Wd.incidents.length });
  const issues = ['dual', 'swap', 'missing', 'lag', 'pending', 'id', 'false', 'part'].filter((k) => tl[k]).sort((a, b) => tl[b] - tl[a]);
  const last = S.inc === INCS.length;
  const rows = [['Correct', tl.ok, 'good'], ...issues.map((k) => [ISSUE_LABEL[k], tl[k], k === 'part' ? '' : 'bad'])];

  $('#s-review').innerHTML = toHTML(html`
    <p class="kicker mono">increment ${S.inc} of ${INCS.length} · ${INCS[S.inc - 1].title} · picture review</p>
    <h1>Picture quality ${qp}%. <span class="${total >= 0 ? 'good' : 'bad'}">${total >= 0 ? '+' : ''}${total}</span></h1>
    <div class="grid2">
      <div>
        <h2>Aircraft-seconds</h2>
        <table class="score">${rows.map(([k, v, cls]) => html`<tr><td>${k}</td><td class="${cls}">${v}</td></tr>`)}
          ${pen ? html`<tr><td>Identity errors (−25 each)</td><td class="bad">−${pen}</td></tr>` : ''}
          <tr class="sum"><td>Increment score</td><td>${total}</td></tr></table>
        <p class="muted small">Score is picture quality × 500, minus identity errors. Each second, every aircraft in coverage counts once.</p>
      </div>
      <div>
        <h2>${issues.length ? 'What hurt the picture' : 'A clean picture'}</h2>
        ${issues.length ? html`<ul class="escapes">${issues.slice(0, 3).map((k) => html`<li><b>${T(ISSUE_TERM[k], ISSUE_LABEL[k])}</b> <span class="muted">${tl[k]} s</span><span class="lesson">${LESSONS[k]}</span></li>`)}</ul>`
          : html`<p>Every aircraft, once, in the right place, with the right label. That’s the job.</p>`}
        ${Wd.incidents.length ? html`<h2 class="mt bad">Identity errors</h2><ul class="escapes">${Wd.incidents.map((m) => html`<li>${m}</li>`)}</ul>
          <p class="lesson">${T('combatid', 'Combat identification')} exists to prevent exactly this. When the evidence is thin, Unknown is the honest label.</p>` : ''}
      </div>
    </div>
    ${last ? '' : html`
      <div id="shop-wrap">${shopHTML()}</div>
      <h2 class="mt">Coming in increment ${S.inc + 1}: ${INCS[S.inc].title}</h2>
      <ul class="threats">${Object.values(PROBLEMS).filter((p) => p.inc === S.inc + 1).map((p) => html`<li><b>${T(p.term, p.label)}</b> <span class="muted small">${p.st()[1]}</span></li>`)}</ul>`}
    <div class="row mt"><button class="btn primary" type="button" id="b-next">${last ? 'Final report →' : `Plan increment ${S.inc + 1} →`}</button></div>`);
  show('s-review'); render();
}

const cartCost = () => [...S.cart].reduce((a, k) => a + UPGRADES[k].cost, 0);
const pointsLeft = () => S.budget - cartCost();
const has = (k) => lvl(k) > 0 || S.cart.has(k);
function shopHTML() {
  const left = pointsLeft();
  return html`
    <h2 class="mt">Spend your story points</h2>
    <p class="small muted">This increment earned <b>+${S.earned}</b> (3 base, plus 1 per 10% of picture quality above 50%). Click a card to select it, click again to undo. Nothing is spent until you plan the next increment, and unspent points carry over.</p>
    <div class="row wallet-row"><div class="wallet mono" aria-live="polite"><b>${left}</b> points available${S.cart.size ? html` <span class="muted">(${S.budget} − ${cartCost()} selected)</span>` : ''}</div>
      ${S.cart.size ? html`<button type="button" class="btn btn-sm" id="b-clear">Clear selections</button>` : ''}</div>
    <div class="shop">${Object.entries(UPGRADES).map(([k, u]) => {
      const owned = lvl(k) > 0, picked = S.cart.has(k), blocked = u.needs && !has(u.needs), short = !picked && !owned && left < u.cost;
      const status = picked ? `Selected (${u.cost}) · click to undo` : owned ? 'Already done' : blocked ? `Needs ${UPGRADES[u.needs].label} first` : short ? `Need ${u.cost - left} more` : 'Click to select';
      return html`<div class="card-wrap"><button type="button" class="upg ${picked ? 'picked' : ''} ${owned ? 'owned' : ''}" data-buy="${k}" aria-pressed="${picked}" ${picked || (!owned && !short && !blocked) ? '' : 'disabled'}>
        <span class="upg-h"><b>${u.label}</b><span class="cost">${picked ? html`<span class="undo">✕ undo</span>` : `${u.cost} pts`}</span></span>
        <span class="small muted">${u.desc}</span>
        <span class="upg-f small"><span>${status}</span></span></button>${I(u.term)}</div>`;
    })}</div>`;
}
function commitCart() {
  for (const k of S.cart) { S.budget -= UPGRADES[k].cost; S.up[k] = 1; }
  S.cart = new Set();
}

function finalReport() {
  S.phase = 'final';
  const best = Math.max(store.get('cp:best', 0), S.score);
  store.set('cp:best', best);
  const avgQ = Math.round(S.history.reduce((a, h) => a + h.q, 0) / S.history.length);
  const errs = S.history.reduce((a, h) => a + h.incidents, 0);
  const grade = S.score >= 2150 ? 'S' : S.score >= 1850 ? 'A' : S.score >= 1500 ? 'B' : S.score >= 1100 ? 'C' : 'D';
  const email = [...CONFIG.emailReversed].reverse().join('');
  $('#s-final').innerHTML = toHTML(html`
    <p class="kicker mono">final review · after demo day</p>
    <h1>Grade ${grade} · ${S.score} points</h1>
    <div class="stats">
      <div><b>${avgQ}%</b><span>average picture quality</span></div>
      <div><b>${errs}</b><span>identity errors</span></div>
      <div><b>${Object.keys(S.up).length}/${Object.keys(UPGRADES).length}</b><span>tracker fixes shipped</span></div>
      <div><b>${best}</b><span>best score on this browser</span></div>
    </div>
    <h2 class="mt">What you were actually doing</h2>
    <ul class="map">
      <li><b>${T('track', 'Track management')} and ${T('fusion', 'sensor fusion')}</b>: ${T('correlation', 'correlation')} with a ${T('gate', 'gate')}, an ${T('alphabeta', 'alpha-beta filter')} for prediction, ${T('composite', 'composite tracks')} from several sensors, ${T('coast', 'coasting')}, and duplicate cleanup.</li>
      <li><b>${T('registration', 'Sensor registration')} and ${T('timealign', 'time alignment')}</b>: removing ${T('bias', 'bias')} and ${T('latency', 'latency')}, which only works when every ${T('clock', 'clock')} in a ${T('distributed', 'distributed system')} agrees.</li>
      <li><b>${T('pubsub', 'Publish/subscribe middleware')}</b> with ${T('dds', 'DDS-style')} ${T('qos', 'QoS')}: ${T('reliability', 'reliability')} for a lossy link, ${T('durability', 'durability')} for ${T('latejoiner', 'late joiners')}. The right QoS depends on the data: positions are replaced every second, identities are not.</li>
      <li><b>${T('combatid', 'Identification')} from evidence</b>: ${T('iff', 'IFF')}, ${T('adsb', 'ADS-B')}, ${T('airway', 'airways')}, ${T('kinematics', 'kinematics')}. ${T('crosscheck', 'Cross-checking')} self-reported data against your own sensors is the same instinct as security work: don’t trust what you can’t verify.</li>
      <li><b>${T('operatorui', 'Operator UI')}</b>: a scope and a track table, the evidence next to the label, and keyboard shortcuts for the common actions, the way a desktop C2 client works.</li>
      <li><b>${T('safe', 'Increments')} and ${T('demo', 'demo day')}</b>: planning limited ${T('points', 'story points')} against the problems coming next, then a time-compressed release where things restart in the middle.</li>
    </ul>
    <div class="pitch">
      <p>Claude, Anthropic’s AI, built this game for me. It’s about software where the data is late, noisy and sometimes lying, and the picture still has to be right: tracking, fusion, pub/sub QoS, identity evidence, and real-time distributed systems.</p>
      <p class="row wrap">
        <a class="btn primary" href="${CONFIG.resume}" download="Eric-Whatley-Resume.pdf">Download my résumé</a>
        <a class="btn" href="mailto:${email}?subject=${encodeURIComponent('Common Picture: ' + S.score + ' points')}">Email me</a>
        <a class="btn" href="/">ericwhatley.com</a>
        <button class="btn" type="button" id="b-again">Play again</button>
        <button class="btn" type="button" data-open-guide>Browse the field guide</button>
      </p>
    </div>`);
  show('s-final'); render();
}

// ═══════════════════════════ scope ═══════════════════════════
const cv = $('#scope'), g = cv.getContext('2d');
let k = 1;
function sizeScope() {
  const w = cv.parentElement.clientWidth || 600, dpr = Math.min(2, devicePixelRatio || 1);
  k = w / W;
  cv.width = Math.round(w * dpr); cv.height = Math.round(w * (H / W) * dpr);
  cv.style.height = `${w * (H / W)}px`;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', () => { if (S.phase === 'plan' || S.phase === 'run') sizeScope(); });

function symbol(c, x, y, sel) {
  const id = ID[c.id], col = id.color;
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1.6;
  if (!c.firm) { g.globalAlpha = 0.6; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.moveTo(x, y - 3); g.lineTo(x, y + 3); g.stroke(); g.globalAlpha = 1; return; }
  g.setLineDash(c.id === 'P' ? [2, 2] : []);
  g.beginPath();
  if (c.id === 'F') g.arc(x, y, 5.5, 0, Math.PI * 2);
  else if (c.id === 'N') g.rect(x - 5, y - 5, 10, 10);
  else if (c.id === 'S') { g.moveTo(x, y - 7); g.lineTo(x + 7, y); g.lineTo(x, y + 7); g.lineTo(x - 7, y); g.closePath(); }
  else for (const [dx, dy] of [[0, -3], [3, 0], [0, 3], [-3, 0]]) { g.moveTo(x + dx + 2.8, y + dy); g.arc(x + dx, y + dy, 2.8, 0, Math.PI * 2); }
  g.stroke(); g.setLineDash([]);
  const vx = c.vx, vy = c.vy;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + vx * 3 * k, y + vy * 3 * k); g.stroke();
  g.font = '600 10px "JetBrains Mono", monospace'; g.fillStyle = sel ? '#ffffff' : 'rgba(220,230,240,0.75)';
  g.fillText(c.tn.toString(8).padStart(4, '0'), x + 8, y - 6);
  if (sel) { g.strokeStyle = '#ffffff'; g.setLineDash([3, 3]); g.strokeRect(x - 10, y - 10, 20, 20); g.setLineDash([]); }
}

function drawScope() {
  const w = W * k, h = H * k;
  g.fillStyle = '#071017'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(120,160,190,0.08)'; g.lineWidth = 1;
  for (let x = 10; x < W; x += 10) { g.beginPath(); g.moveTo(x * k, 0); g.lineTo(x * k, h); g.stroke(); }
  for (let y = 10; y < H; y += 10) { g.beginPath(); g.moveTo(0, y * k); g.lineTo(w, y * k); g.stroke(); }
  const sens = S.inc ? active() : ['A'];
  g.font = '10px "JetBrains Mono", monospace';
  if (sens.includes('L')) {
    g.fillStyle = 'rgba(199,146,234,0.06)'; g.fillRect(SENSORS.L.x0 * k, 0, w - SENSORS.L.x0 * k, h);
    g.strokeStyle = 'rgba(199,146,234,0.35)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(SENSORS.L.x0 * k, 0); g.lineTo(SENSORS.L.x0 * k, h); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(199,146,234,0.7)'; g.fillText('LINK COVERAGE →', SENSORS.L.x0 * k + 6, 14);
  }
  for (const s of sens.filter((s) => s !== 'L')) {
    const sn = SENSORS[s];
    g.strokeStyle = s === 'A' ? 'rgba(232,238,245,0.18)' : 'rgba(255,180,84,0.25)'; g.setLineDash([5, 5]);
    g.beginPath(); g.arc(sn.x * k, sn.y * k, sn.r * k, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.fillStyle = sn.color; g.beginPath(); g.moveTo(sn.x * k, sn.y * k - 5); g.lineTo(sn.x * k + 4, sn.y * k + 3); g.lineTo(sn.x * k - 4, sn.y * k + 3); g.closePath(); g.fill();
    g.fillText(sn.short, sn.x * k + 7, sn.y * k + 4);
  }
  g.strokeStyle = 'rgba(61,220,151,0.13)'; g.lineWidth = 6;
  for (const [x1, y1, x2, y2] of AIRWAYS) { g.beginPath(); g.moveTo(x1 * k, y1 * k); g.lineTo(x2 * k, y2 * k); g.stroke(); }
  g.lineWidth = 1;
  if (!Wd) return;

  if ($('#c-plots').checked) for (const p of Wd.plots) {
    g.globalAlpha = Math.max(0, 1 - (Wd.t - p.t) / 2.5) * 0.85; g.fillStyle = SENSORS[p.s].color;
    g.fillRect(p.x * k - 1.5, p.y * k - 1.5, 3, 3);
  }
  g.globalAlpha = 1;
  if (Wd.t < Wd.blackout) return;
  const sel = Wd.comps.find((c) => c.tn === S.sel);
  if (sel?.firm) {
    const ev = evidence(sel), [x, y] = disp(sel);
    if (ev.ads) {
      g.strokeStyle = ev.mismatch && lvl('xcheck') ? '#ff5d6c' : 'rgba(220,230,240,0.75)';   // red only when the cross-check says so g.setLineDash([2, 3]);
      g.beginPath(); g.moveTo(x * k, y * k); g.lineTo(ev.ads.x * k, ev.ads.y * k); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(ev.ads.x * k, ev.ads.y * k - 6); g.lineTo(ev.ads.x * k + 5, ev.ads.y * k + 4); g.lineTo(ev.ads.x * k - 5, ev.ads.y * k + 4); g.closePath(); g.stroke();
      g.fillStyle = g.strokeStyle; g.fillText(`ADS-B ${ev.ads.cs}`, ev.ads.x * k + 8, ev.ads.y * k + 12);
    }
  }
  for (const c of Wd.comps) { const [x, y] = disp(c); symbol(c, x * k, y * k, c.tn === S.sel); }
}
cv.addEventListener('click', (e) => {
  if (!Wd || S.phase !== 'run') return;
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
  let best = null, bd = 4.5;
  for (const c of Wd.comps) { if (!c.firm) continue; const [cx, cy] = disp(c), d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = c; } }
  select(best?.tn ?? null);
});
function select(t) { S.sel = t; buildSel(); render(); }

// ═══════════════════════════ panels ═══════════════════════════
function gateBtns() {
  const opt = (key, val, label) => html`<button type="button" class="seg ${S.cfg[key] === val ? 'on' : ''}" data-cfg="${key}" data-val="${val}" aria-pressed="${S.cfg[key] === val}">${label}</button>`;
  return html`
    <div class="knob"><span>${T('gate', 'Correlation gate')}</span><div class="segs">${opt('gate', 'tight', 'tight · 3')}${opt('gate', 'medium', 'medium · 6')}${opt('gate', 'wide', 'wide · 10')}</div></div>
    ${S.inc >= 3 ? html`<div class="knob"><span>${T('topic', 'link/tracks')} ${T('reliability', 'reliability')}</span><div class="segs">${opt('rel', 'best', 'BEST_EFFORT')}${opt('rel', 'reliable', 'RELIABLE')}</div></div>` : ''}
    ${S.inc >= 5 ? html`<div class="knob"><span>${T('topic', 'track/identity')} ${T('durability', 'durability')}</span><div class="segs">${opt('dur', 'volatile', 'VOLATILE')}${opt('dur', 'transient', 'TRANSIENT_LOCAL')}</div></div>` : ''}`;
}
function planHTML() {
  const inc = INCS[S.inc - 1], owned = Object.keys(S.up);
  return html`
    <p class="field-note"><b>Field note</b> ${TIPS[S.inc - 1]}</p>
    <h2>Tracker config</h2>
    ${gateBtns()}
    <p class="small muted">Fixes shipped: ${owned.length ? owned.map((u, i) => html`${i ? ', ' : ''}${T(UPGRADES[u].term, UPGRADES[u].label)}`) : 'none yet. You buy them between increments.'}</p>
    <h2 class="mt">What can go wrong in increment ${S.inc}</h2>
    <p class="legend small muted"><span class="covered"><span class="dot"></span> handled</span> <span class="mitigated"><span class="dot"></span> partly handled</span> <span class="open"><span class="dot"></span> open</span></p>
    <ul class="threats">${Object.values(PROBLEMS).filter((p) => p.inc <= S.inc).map((p) => { const [cls, note] = p.st(); return html`<li class="${cls}"><span class="dot"></span><b>${T(p.term, p.label)}</b>${p.inc === S.inc && S.inc > 1 ? html` <span class="new">new</span>` : ''} <span class="muted small">${note}</span></li>`; })}</ul>
    <p class="small muted mt">${inc.sensors.map((s) => SENSORS[s].label).join(', ')} online. About ${inc.target} aircraft at a time.</p>`;
}

function buildSel() {
  const c = Wd?.comps.find((x) => x.tn === S.sel);
  if (!c) { $('#sel').innerHTML = toHTML(html`<p class="muted small">Click a track on the scope, or a row in the table. Keys: F N U S to label, Delete to drop.</p>`); return; }
  $('#sel').innerHTML = toHTML(html`
    <div class="sel-h"><b class="mono" id="sel-tn"></b> <span id="sel-id" class="idchip"></span></div>
    <div class="idbtns">${['F', 'N', 'U', 'S'].map((k2) => html`<button type="button" class="seg idb" data-setid="${k2}" style="--c:${ID[k2].color}"><u>${k2}</u>${ID[k2].label.slice(1)}</button>`)}
      <button type="button" class="seg" data-drop aria-label="Drop track">drop</button></div>
    <dl class="ev mono">
      <dt>${T('composite', 'sources')}</dt><dd id="ev-src"></dd>
      <dt>${T('kinematics', 'speed / hdg')}</dt><dd id="ev-kin"></dd>
      <dt>${T('iff', 'IFF')}</dt><dd id="ev-iff"></dd>
      <dt>${T('adsb', 'ADS-B')}</dt><dd id="ev-ads"></dd>
      <dt>${T('airway', 'airway')}</dt><dd id="ev-aw"></dd>
    </dl>
    <p class="small" id="ev-x"></p>`);
}
function updateSel() {
  const c = Wd?.comps.find((x) => x.tn === S.sel);
  if (!c || !$('#sel-tn')) return;
  const ev = evidence(c);
  $('#sel-tn').textContent = tn(c);
  $('#sel-id').textContent = `${ID[c.id].label}${c.manual ? '' : c.id !== 'P' ? ' · auto' : ''}`;
  $('#sel-id').style.color = ID[c.id].color;
  $('#ev-src').textContent = ev.srcs;
  $('#ev-kin').textContent = `${ev.kt} kt / ${String(ev.hdg).padStart(3, '0')}°`;
  $('#ev-iff').textContent = { m5: 'secure mode: valid', m3: `Mode 3/A ${ev.m3}, no secure reply`, none: 'no reply', 'n/a': 'no interrogator in range (link only)' }[ev.iff];
  $('#ev-ads').textContent = ev.ads ? `${ev.ads.cs}, claims ${ev.ads.kt} kt${lvl('xcheck') ? `, ${ev.adsGap.toFixed(1)} nm from radar track` : ' (self-reported)'}` : 'none';
  $('#ev-aw').textContent = ev.airway ? 'in airway' : 'off airway';
  const x = $('#ev-x');
  x.className = `small ${ev.mismatch && lvl('xcheck') ? 'bad' : 'muted'}`;
  x.textContent = ev.mismatch && lvl('xcheck') ? '⚠ Cross-check: ADS-B position and speed don’t match the radar track.' : ev.ads ? 'The triangle on the scope is where ADS-B says it is.' : '';
}
function tableHTML() {
  const rows = Wd.comps.filter((c) => c.firm).sort((a, b) => a.tn - b.tn);
  return html`<tr><th>TN</th><th>ID</th><th>src</th><th>kt</th></tr>${rows.map((c) => html`<tr class="${c.tn === S.sel ? 'on' : ''}" data-tn="${c.tn}" tabindex="0">
    <td>${c.tn.toString(8).padStart(4, '0')}</td><td style="color:${ID[c.id].color}">${ID[c.id].label}</td><td>${srcs(c)}</td><td>${Math.round(Math.hypot(c.vx, c.vy) * KT)}</td></tr>`)}`;
}

// ═══════════════════════════ render ═══════════════════════════
function render(full = false) {
  $('#h-rel').textContent = S.inc ? `${S.inc}/${INCS.length}` : '–';
  $('#h-clock').textContent = S.inc && Wd ? fmt(Math.max(0, LEN - Wd.t)) : '–';
  $('#h-score').textContent = S.score;
  $('#h-budget').textContent = S.phase === 'review' ? pointsLeft() : S.budget;
  if (S.phase !== 'plan' && S.phase !== 'run') return;
  const running = S.phase === 'run', q = quality();
  $('#m-q').textContent = q == null ? '–' : `${Math.round(q * 100)}%`;
  $('#m-q-bar').style.width = `${(q ?? 0) * 100}%`;
  const bad = Wd.live.dual + Wd.live.swap + Wd.live.false;
  $('#m-bad').textContent = bad;
  $('#m-bad').parentElement.classList.toggle('hot', bad > 2);
  $('#m-bad-note').textContent = `${Wd.live.dual} dual · ${Wd.live.swap} swapped · ${Wd.live.false} false`;
  const firm = Wd.comps.filter((c) => c.firm);
  $('#m-tracks').textContent = firm.length;
  $('#m-pend').textContent = `${firm.filter((c) => c.id === 'P').length} pending ID`;
  $('#b-run').hidden = running; $('#b-pause').hidden = !running; $('#b-speed').hidden = !running;
  $('#b-pause').textContent = S.paused ? '▶ resume' : '❚❚ pause';
  $('#b-speed').textContent = `${S.speed}×`;
  $('#scope-sub').textContent = `increment ${S.inc}: ${INCS[S.inc - 1].title.toLowerCase()} · gate ${GATES[S.cfg.gate]} nm`;
  $('#legend').innerHTML = toHTML(html`${T('symbology', 'Symbols')}: <span style="color:${ID.F.color}">● Friend</span> · <span style="color:${ID.N.color}">■ Neutral</span> · <span style="color:${ID.U.color}">✤ Unknown / Pending (dashed)</span> · <span style="color:${ID.S.color}">◆ Suspect</span> · + ${T('tentative', 'tentative')} · ${T('plot', 'plots')}: <span style="color:${SENSORS.A.color}">A</span> <span style="color:${SENSORS.B.color}">B</span> <span style="color:${SENSORS.L.color}">link</span> · green bands are ${T('airway', 'airways')}`);
  const msg = $('#scope-msg');
  msg.hidden = !(Wd.t < Wd.blackout) && running;
  msg.textContent = Wd.t < Wd.blackout ? 'display-02 restarting…' : running ? '' : 'Set the tracker up on the right, then start the increment.';
  if (!running && full) msg.hidden = false;

  $('#plan-panel').hidden = running; $('#ops-panel').hidden = !running;
  if (!running && full) $('#plan-panel').innerHTML = toHTML(planHTML());
  if (running) { $('#ttable').innerHTML = toHTML(tableHTML()); updateSel(); }
  if (logDirty) {
    $('#log').innerHTML = toHTML(logLines.map((l) => html`<span class="${l.cls}">[${l.t}] ${l.msg}</span>\n`));
    $('#log').scrollTop = $('#log').scrollHeight; logDirty = false;
  }
}

// ═══════════════════════════ input ═══════════════════════════
document.addEventListener('click', (e) => {
  if (e.target.closest('.term') || e.target.closest('[data-open-guide]')) return;
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.id === 'b-start') return plan();
  if (b.id === 'b-run') return startRun();
  if (b.id === 'b-pause') { S.paused = !S.paused; return render(); }
  if (b.id === 'b-speed') { S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 4 : 1; return render(); }
  if (b.id === 'b-next') { commitCart(); return S.inc >= INCS.length ? finalReport() : plan(); }
  if (b.id === 'b-again') { S = fresh(); Wd = null; show('s-brief'); return render(); }
  if (b.id === 'b-clear') { S.cart = new Set(); $('#shop-wrap').innerHTML = toHTML(shopHTML()); return render(); }
  if (b.dataset.cfg && S.phase === 'plan') { S.cfg[b.dataset.cfg] = b.dataset.val; return render(true); }
  if (b.dataset.buy) {
    const key = b.dataset.buy, u = UPGRADES[key];
    if (S.cart.has(key)) { S.cart.delete(key); for (const [k2, u2] of Object.entries(UPGRADES)) if (u2.needs === key) S.cart.delete(k2); }
    else if (pointsLeft() >= u.cost && !lvl(key)) S.cart.add(key);
    $('#shop-wrap').innerHTML = toHTML(shopHTML());
    $(`[data-buy="${key}"]`)?.focus();
    return render();
  }
});
// Track actions fire on pointerdown: the panels redraw several times a second, and a click needs the same element under both mouse events.
document.addEventListener('pointerdown', (e) => {
  if (S.phase !== 'run' || e.button) return;
  const row = e.target.closest('#ttable tr[data-tn]');
  if (row) return select(+row.dataset.tn);
  const b = e.target.closest('button'); if (!b) return;
  const c = Wd.comps.find((x) => x.tn === S.sel);
  if (b.dataset.setid) setId(c, b.dataset.setid);
  if (b.dataset.drop !== undefined) dropTrack(c);
});
function dropTrack(c) { if (!c) return; c.dead = true; Wd.comps = Wd.comps.filter((x) => !x.dead); log(`${tn(c)} dropped by operator`, 'dim'); select(null); }
addEventListener('keydown', (e) => {
  if (S.phase !== 'run' || e.target.closest('input, dialog') || document.querySelector('dialog[open]')) return;
  const c = Wd.comps.find((x) => x.tn === S.sel), key = e.key.toUpperCase();
  if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); S.paused = !S.paused; return render(); }
  if (e.key === 'Enter' && e.target.closest('#ttable tr[data-tn]')) return select(+e.target.closest('tr').dataset.tn);
  if (!c) return;
  if (['F', 'N', 'U', 'S'].includes(key) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setId(c, key); }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); dropTrack(c); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && S.phase === 'run') { S.paused = true; render(); } });

// ═══════════════════════════ loop ═══════════════════════════
let last = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (S.phase === 'run' && !S.paused) {
    for (let left = dt * S.speed; left > 0 && S.phase === 'run'; left -= 0.05) tick(Math.min(0.05, left));
    if ((acc += dt) > 0.25) { acc = 0; render(); }
  }
  if (S.phase === 'run' || S.phase === 'plan') drawScope();
  requestAnimationFrame(frame);
}
// Local playtesting only: drive the clock by hand when the tab can't animate.
if (location.hostname === '127.0.0.1') window.__cp = {
  state: () => S, world: () => Wd,
  advance: (sec) => { for (let t = 0; t < sec && S.phase === 'run'; t += 0.05) tick(0.05); render(); drawScope(); },
};

const best = store.get('cp:best', 0);
if (best) $('#best').textContent = `Best score on this browser: ${best}`;
render();
requestAnimationFrame(frame);
