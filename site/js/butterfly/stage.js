// stage.js: watch mode. Plays a day's events as small animations in the scene, so the chain is
// something you see happen instead of a list of cards.
//
// A level opts in with `beats` (see levels/block-beats.js):
//   cast:  extra actors { id: { icon, x, y, off } }; `off` actors start hidden.
//   hide:  object ids not drawn as actors (tools like scissors).
//   alias: script names for object ids, e.g. { cat: 'window' }.
//   reset: [selector, class] pairs removed at the start of a day.
//   steps: { 'rex.untie' | ruleId: script }.
// A script is steps split by `;` (one after another); `&` runs steps together.
//   walk|run|drive|roll|fly|fall ID X Y [sec]   move (fly arcs up, fall drops with a bounce)
//   enter ID ICON X Y      place a hidden actor there (no-op if it's already on stage)
//   spawn ID ICON X Y      place an actor there, now
//   hide|show|hop|shake|spin ID     tilt ID DEG
//   say ID "text"          speech bubble        emote ID ICON   little icon pops above
//   burst ICON X Y [N]     particles fly out    float ICON X Y [N]   particles rise away
//   drop ICON X1 X2 Y [N]  things rain down and stay (money, poop)
//   crowd ICON X1 X2 Y [N] N extras walk in from the nearest edge
//   leave                  the crowd heads off the nearest edge
//   fx flood|drain|dark|lights|flash|shake      cls SEL CLASS / uncls SEL CLASS
//   cut "Title" ICON...    a picture-in-picture for things that happen off the street
//   wait SEC
// X and Y are percent of the scene. `~5` means 5 more than the actor's current spot; `@id` is
// another actor's spot (one token for both X and Y).
// Events with no script still play: your nudges walk you over, other events show as a cutaway.

const ICON = (k) => `/assets/butterfly/icons/${k}.svg`;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rnd = (a, b) => a + Math.random() * (b - a);

function parse(src) {
  if (!src) return [];
  return src.split(';').map((g) => g.split('&').map((s) => {
    const out = [];
    s.trim().replace(/"([^"]*)"|(\S+)/g, (m, q, w) => { out.push(q !== undefined ? q : w); });
    return out;
  }).filter((t) => t.length)).filter((g) => g.length);
}

export function createStage({ scene, ui, level }) {
  const B = level.beats;
  const objects = new Map(level.objects.map((o) => [o.id, o]));
  const actors = new Map();
  const running = new Set();
  let speed = 1, aborted = false, zoomOK = true;

  // Layers, back to front.
  const water = el('div', 'st-water');
  const layer = el('div', 'st-layer');
  const tint = el('div', 'st-tint');
  const night = el('div', 'st-night');
  const lights = el('div', 'st-lights', '<i></i>'.repeat(24));
  const flash = el('div', 'st-flash');
  scene.append(water, layer, lights, tint, night, flash);
  const cut = el('div', 'st-cut'); cut.hidden = true;
  const stamp = el('div', 'st-stamp'); stamp.hidden = true;
  ui.append(cut, stamp);

  const ms = (sec) => (aborted ? 0 : (sec * 1000) / speed);
  const wait = (sec) => new Promise((r) => { const t = setTimeout(r, ms(sec)); running.add({ finish: () => { clearTimeout(t); r(); } }); });
  function anim(node, frames, opts) {
    const a = node.animate(frames, { fill: 'forwards', ...opts, duration: aborted ? 0 : opts.duration });
    running.add(a);
    return a.finished.catch(() => {}).then(() => running.delete(a));
  }
  const name = (id) => (B.alias && B.alias[id]) || id;

  function make(id, icon, x, y, visible = true) {
    actors.get(id)?.el.remove();
    const a = { id, x, y, rot: 0, el: el('div', 'st-actor'), img: new Image() };
    a.img.src = ICON(icon); a.img.alt = '';
    a.el.appendChild(a.img);
    a.el.style.left = `${x}%`; a.el.style.top = `${y}%`;
    a.el.hidden = !visible;
    layer.appendChild(a.el);
    actors.set(id, a);
    return a;
  }
  const get = (id) => actors.get(name(id));

  function reset() {
    aborted = false;
    for (const a of running) a.finish?.();
    running.clear();
    layer.innerHTML = ''; actors.clear();
    for (const o of level.objects) if (!B.hide?.includes(o.id)) make(o.id, o.icon, o.x, o.y);
    for (const [id, c] of Object.entries(B.cast || {})) make(id, c.icon, c.x, c.y, !c.off);
    for (const [sel, cls] of B.reset || []) scene.querySelector(sel)?.classList.remove(cls);
    water.style.height = '0%'; night.style.opacity = 0; lights.classList.remove('on');
    setTime(level.start);
    camera(50, 50, 1);
    cut.hidden = true; stamp.hidden = true;
  }

  // Dusk from 5 p.m., night by 8:30.
  function setTime(min) {
    const k = Math.max(0, Math.min(1, (min - 17 * 60) / 210));
    tint.style.opacity = (k * 0.62).toFixed(2);
  }

  function camera(x, y, z) {
    if (!zoomOK) z = 1;
    scene.style.transformOrigin = `${x}% ${y}%`;
    scene.style.transform = z === 1 ? '' : `scale(${z})`;
    const box = scene.parentElement;
    if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: (x / 100) * scene.offsetWidth - box.clientWidth / 2, behavior: aborted ? 'auto' : 'smooth' });
  }

  // Read X Y from tokens at i: numbers, `~n` relative to actor a, or `@id`.
  function xy(t, i, a) {
    if (t[i]?.startsWith('@')) { const b = get(t[i].slice(1)); return [b ? b.x : 50, b ? b.y : 70, i + 1]; }
    const n = (s, base) => (s.startsWith('~') ? base + Number(s.slice(1)) : Number(s));
    return [n(t[i], a?.x ?? 50), n(t[i + 1], a?.y ?? 70), i + 2];
  }

  async function move(kind, a, x, y, sec) {
    if (!a) return;
    a.el.hidden = false;
    if (x !== a.x && kind !== 'fall') a.img.style.transform = `${x > a.x ? 'scaleX(-1)' : ''} rotate(${a.rot}deg)`;
    const from = { left: `${a.x}%`, top: `${a.y}%` }, to = { left: `${x}%`, top: `${y}%` };
    let frames = [from, to], easing = 'ease-in-out';
    if (kind === 'fly') { const peak = Math.min(a.y, y) - 12; frames = [from, { left: `${(a.x + x) / 2}%`, top: `${peak}%` }, to]; easing = 'ease-out'; }
    if (kind === 'fall') { frames = [from, { ...to, offset: 0.75 }, { left: `${x}%`, top: `${y - 3}%`, offset: 0.88 }, to]; easing = 'ease-in'; }
    if (kind === 'drive' || kind === 'roll') easing = kind === 'roll' ? 'ease-in' : 'ease-in-out';
    const cls = { walk: 'bob', run: 'bob fast', drive: 'rumble', roll: 'rumble' }[kind];
    if (cls) a.el.classList.add(...cls.split(' '));
    a.x = x; a.y = y;
    await anim(a.el, frames, { duration: ms(sec), easing });
    a.el.style.left = to.left; a.el.style.top = to.top;
    if (cls) a.el.classList.remove(...cls.split(' '));
  }

  function bubble(a, text) {
    if (!a) return Promise.resolve();
    a.el.hidden = false;
    const b = el('span', 'st-say', esc(text));
    if (a.x > 70) b.classList.add('left');
    a.el.appendChild(b);
    setTimeout(() => b.remove(), ms(2.2) + 50);
    return wait(Math.min(1.6, 0.5 + text.length * 0.04));
  }

  function emote(a, icon) {
    if (!a) return Promise.resolve();
    a.el.hidden = false;
    const e = el('img', 'st-emote'); e.src = ICON(icon); e.alt = '';
    a.el.appendChild(e);
    setTimeout(() => e.remove(), ms(1.6) + 50);
    return wait(0.7);
  }

  function particles(icon, x, y, n, mode) {
    const all = [];
    for (let k = 0; k < n; k++) {
      const p = el('img', 'st-p'); p.src = ICON(icon); p.alt = '';
      p.style.left = `${x}%`; p.style.top = `${y}%`;
      layer.appendChild(p);
      const dx = rnd(-14, 14), dy = mode === 'float' ? rnd(-60, -35) : rnd(-16, -4);
      const fall = mode === 'float' ? dy * 1.4 : rnd(8, 20);
      const frames = [
        { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}cqi), calc(-50% + ${dy}cqi)) scale(1) rotate(${rnd(-90, 90)}deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(calc(-50% + ${dx * 1.4}cqi), calc(-50% + ${fall}cqi)) scale(.9) rotate(${rnd(-180, 180)}deg)`, opacity: 0 },
      ];
      all.push(anim(p, frames, { duration: ms(rnd(0.9, mode === 'float' ? 2.2 : 1.4)), easing: 'cubic-bezier(.2,.7,.4,1)', delay: ms(rnd(0, 0.25)) }).then(() => p.remove()));
    }
    return Promise.race([Promise.all(all), wait(1)]);
  }

  function drop(icon, x1, x2, y, n) {
    const all = [];
    for (let k = 0; k < n; k++) {
      const p = el('img', 'st-p stay'); p.src = ICON(icon); p.alt = '';
      const x = rnd(x1, x2), ty = y + rnd(-4, 4);
      p.style.left = `${x}%`; p.style.top = `${ty}%`;
      layer.appendChild(p);
      all.push(anim(p, [
        { transform: `translate(-50%, calc(-50% - ${ty + 10}cqi * .5625)) rotate(0deg)` },
        { transform: `translate(calc(-50% + ${rnd(-2, 2)}cqi), -50%) rotate(${rnd(-200, 200)}deg)` },
      ], { duration: ms(rnd(1, 1.8)), easing: 'ease-in', delay: ms(rnd(0, 1)) }));
    }
    return Promise.race([Promise.all(all), wait(1.4)]);
  }

  function crowd(icon, x1, x2, y, n) {
    const all = [];
    const fromLeft = (x1 + x2) / 2 < 50;
    for (let k = 0; k < n; k++) {
      const id = `crowd${k}`;
      const a = get(id)?.el.hidden === false ? get(id) : make(id, icon, fromLeft ? rnd(-12, -4) : rnd(104, 112), y + rnd(-3, 3));
      all.push(wait(k * 0.12).then(() => move('run', a, x1 + ((x2 - x1) * (k + 0.5)) / n + rnd(-2, 2), y + rnd(-3, 3), rnd(0.9, 1.3))));
    }
    return Promise.all(all);
  }

  async function step(t) {
    const [op, id] = t, a = get(id);
    switch (op) {
      case 'walk': case 'run': case 'drive': case 'roll': case 'fly': case 'fall': {
        const [x, y, i] = xy(t, 2, a);
        const dist = a ? Math.hypot(x - a.x, (y - a.y) * 0.56) : 0;
        const sec = t[i] ? Number(t[i]) : Math.max(0.35, dist / { walk: 22, run: 45, drive: 55, roll: 40, fly: 40, fall: 60 }[op]);
        return move(op, a, x, y, sec);
      }
      case 'enter': case 'spawn': {
        const [x, y] = xy(t, 3, a);
        if (op === 'enter' && a && !a.el.hidden) return;
        make(name(id), t[2], x, y);
        return;
      }
      case 'hide': if (a) { await anim(a.el, [{ opacity: 1 }, { opacity: 0 }], { duration: ms(0.3) }); a.el.hidden = true; a.el.getAnimations().forEach((x) => x.cancel()); } return;
      case 'show': if (a) a.el.hidden = false; return;
      case 'hop': if (a) { a.el.hidden = false; await anim(a.img, [{ translate: '0 0' }, { translate: '0 -45%' }, { translate: '0 0' }, { translate: '0 -18%' }, { translate: '0 0' }], { duration: ms(0.55), fill: 'none' }); } return;
      case 'shake': if (a) await anim(a.img, [0, -9, 9, -7, 7, -4, 0].map((d) => ({ rotate: `${d}deg` })), { duration: ms(0.5), fill: 'none' }); return;
      case 'spin': if (a) await anim(a.img, [{ rotate: '0deg' }, { rotate: '360deg' }], { duration: ms(0.6), fill: 'none' }); return;
      case 'tilt': if (a) { a.rot = Number(t[2]); a.img.style.transition = `transform ${ms(0.3)}ms`; a.img.style.transform = `${a.img.style.transform.includes('scaleX') ? 'scaleX(-1) ' : ''}rotate(${a.rot}deg)`; await wait(0.3); } return;
      case 'say': return bubble(a, t[2]);
      case 'emote': return emote(a, t[2]);
      case 'burst': case 'float': { const [x, y, i] = xy(t, 2, null); return particles(t[1], x, y, Number(t[i] || 8), op); }
      case 'drop': return drop(t[1], Number(t[2]), Number(t[3]), Number(t[4]), Number(t[5] || 12));
      case 'crowd': return crowd(t[1], Number(t[2]), Number(t[3]), Number(t[4]), Number(t[5] || 5));
      case 'cls': scene.querySelector(t[1])?.classList.add(t[2]); return wait(0.4);
      case 'uncls': scene.querySelector(t[1])?.classList.remove(t[2]); return wait(0.4);
      case 'wait': return wait(Number(t[1]));
      case 'leave': return Promise.all([...actors.values()].filter((c) => c.id.startsWith('crowd') && !c.el.hidden)
        .map((c) => move('run', c, c.x < 50 ? -10 : 110, c.y, 1).then(() => { c.el.hidden = true; })));
      case 'cut': return showCut(t[1], t.slice(2));
      case 'fx': return fx(t[1]);
      default: console.warn('stage: unknown step', t.join(' '));
    }
  }

  function fx(kind) {
    if (kind === 'flood') { water.style.transition = `height ${ms(1.4)}ms ease-out`; water.style.height = '17%'; return wait(1); }
    if (kind === 'drain') { water.style.transition = `height ${ms(1.4)}ms ease-in`; water.style.height = '0%'; return wait(0.8); }
    if (kind === 'dark') { night.style.transition = `opacity ${ms(0.5)}ms`; night.style.opacity = 0.86; lights.classList.remove('on'); return wait(0.8); }
    if (kind === 'lights') { lights.classList.add('on'); return wait(0.8); }
    if (kind === 'flash') return anim(flash, [{ opacity: 0.9 }, { opacity: 0 }], { duration: ms(0.5) });
    if (kind === 'shake') return anim(scene, [0, -1.2, 1.2, -0.8, 0.8, 0].map((d) => ({ translate: `${d}% 0` })), { duration: ms(0.5), fill: 'none' });
    return Promise.resolve();
  }

  function showCut(title, icons) {
    cut.innerHTML = `<b>${esc(title)}</b><div>${icons.map((k, i) => `<img src="${ICON(k)}" alt="" style="animation-delay:${i * 0.15}s">`).join('')}</div>`;
    cut.hidden = false;
    cut.classList.remove('in'); void cut.offsetWidth; cut.classList.add('in');
    return wait(0.5);
  }

  // Where the action is, for the camera: the first spot a script names.
  function focusOf(groups) {
    for (const g of groups) for (const t of g) {
      if (['walk', 'run', 'drive', 'roll', 'fly', 'fall', 'enter', 'spawn'].includes(t[0])) {
        const a = get(t[1]);
        if (t[0] === 'enter' || t[0] === 'spawn') { const [x, y] = xy(t, 3, a); return [x, y]; }
        if (a) return [a.x, a.y];
      }
      if (['hop', 'shake', 'spin', 'say', 'emote', 'tilt'].includes(t[0]) && get(t[1])) { const a = get(t[1]); return [a.x, a.y]; }
      if (['burst', 'float'].includes(t[0])) { const [x, y] = xy(t, 2, null); return [x, y]; }
    }
    return null;
  }

  /** Play one event. meta: { ending: {title, scale label, color} | null, context: bool }. */
  async function play(ev, meta = {}) {
    const t0 = performance.now();
    setTime(ev.time);
    cut.hidden = true; stamp.hidden = true;
    let groups = parse(B.steps[ev.nudge ? ev.key.split('@')[0] : ev.rule?.id]);
    if (ev.fizzle) groups = parse('say you "Huh. Nothing happened."');
    if (ev.nudge && !ev.fizzle) {
      const o = objects.get(ev.key.split('.')[0]);
      const y = Math.max(66, Math.min(o.y + 6, 80));
      groups = [[['walk', 'you', String(o.x + (o.x > 50 ? -3 : 3)), String(y), '0.6']], ...groups, [['burst', 'sparkle', String(o.x), String(o.y), '5']]];
    }
    if (!groups.length) groups = [[['cut', meta.context ? 'Meanwhile…' : 'Elsewhere…', ev.icon || 'question']]];
    const f = focusOf(groups);
    camera(f ? f[0] : 50, f ? f[1] : 50, f ? 1.22 : 1);
    if (f) await wait(0.35);
    for (const g of groups) { if (aborted) break; await Promise.all(g.map(step)); }
    if (meta.ending) {
      stamp.style.setProperty('--sc', meta.ending.color);
      stamp.innerHTML = `<small>★ ${esc(meta.ending.scale)}</small>${esc(meta.ending.title)}`;
      stamp.hidden = false; stamp.classList.remove('in'); void stamp.offsetWidth; stamp.classList.add('in');
      await wait(1.4);
    }
    // Leave time to read the caption.
    const read = ev.silent ? 0 : (700 + (ev.text || '').length * 30) / speed;
    const left = read - (performance.now() - t0);
    if (left > 0 && !aborted) await new Promise((r) => { const tm = setTimeout(r, left); running.add({ finish: () => { clearTimeout(tm); r(); } }); });
  }

  return {
    reset, play,
    setSpeed: (s) => { speed = s; },
    abort: () => { aborted = true; for (const a of [...running]) a.finish?.(); },
    get aborted() { return aborted; },
    end: () => { camera(50, 50, 1); cut.hidden = true; stamp.hidden = true; },
    // Back to planning: undo scene classes the day's scripts set (the main page re-applies previews).
    clearScene: () => { camera(50, 50, 1); for (const [sel, cls] of B.reset || []) scene.querySelector(sel)?.classList.remove(cls); },
    setZoom: (ok) => { zoomOK = ok; },
  };
}
