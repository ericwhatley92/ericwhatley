// bg.js: the animated background, a tree that rewrites itself. UI only (Math.random is fine here).
// It grows a level deeper as the lab grows, its branches keep re-angling themselves (faster each age:
// the system improving its own structure), and pulses of signal run from the root out to the tips.
// Paused when the tab is hidden (requestAnimationFrame stops) and drawn still under reduced motion.
// It grows only in the empty space beside the game (two trees, one per side gutter, clipped there), never
// under the cards; on a screen with no room beside the game it draws nothing.
// A reset (distilling, The Singularity) collapses it to its root, and it regrows a level at a time.
const MAX_DEPTH = 10, MIN_GUTTER = 90;

function build(d) {
  const n = { spread: 0.42 + Math.random() * 0.2, tilt: (Math.random() - 0.5) * 0.25, len: 0.7 + Math.random() * 0.08, kids: [] };
  n.target = { spread: n.spread, tilt: n.tilt, len: n.len };
  if (d < MAX_DEPTH) n.kids = [build(d + 1), build(d + 1)];
  return n;
}
const all = (n, out = [], d = 0) => { out.push([n, d]); for (const k of n.kids) all(k, out, d + 1); return out; };

export function startBackground(canvas, read) {
  const ctx = canvas.getContext('2d');
  const root = build(0), nodes = all(root);
  let W = 0, H = 0, dpr = 1, shown = 0, accent = '#58a6ff', light = false, box = null;
  const game = document.querySelector('.game');
  // the empty space: left and right of the game, below its top edge
  const measure = () => { const r = game?.getBoundingClientRect(); box = r ? { l: r.left, r: r.right, top: Math.max(0, r.top) } : null; };
  let pulses = [], lastPulse = 0, lastRewrite = 0, lastStyle = 0, still = false, drawnStill = '';
  const resize = () => {
    dpr = Math.min(1.5, devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    drawnStill = ''; measure();
  };
  addEventListener('resize', resize);
  addEventListener('scroll', () => { measure(); drawnStill = ''; }, { passive: true });
  resize();

  // the self-rewrite: one branch picks a new shape and eases into it, along with everything under it
  function rewrite(age) {
    const internal = nodes.filter(([n, d]) => n.kids.length && d < shown);
    const [n] = internal[Math.floor(Math.random() * internal.length)] ?? [];
    if (!n) return;
    n.target = { spread: 0.32 + Math.random() * 0.4, tilt: (Math.random() - 0.5) * 0.4, len: 0.66 + Math.random() * 0.12 };
    n.flash = 1 + age * 0.2;
  }
  function ease(dt) {
    const k = 1 - Math.exp(-dt * 0.6);
    for (const [n] of nodes) {
      for (const key of ['spread', 'tilt', 'len']) n[key] += (n.target[key] - n[key]) * k;
      if (n.flash) n.flash = Math.max(0, n.flash - dt * 0.5);
    }
  }
  // one random path from the root to a leaf at the shown depth
  const path = () => { const p = []; let n = root; for (let d = 0; d <= shown && n; d++) { p.push(n); n = n.kids[Math.random() < 0.5 ? 0 : 1]; } return p; };

  function draw(depth) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!box) return;
    const sides = [[0, box.l, 1], [box.r, W, -1]].filter(([a, b]) => b - a >= MIN_GUTTER);
    for (const [a, b, mirror] of sides) {
      ctx.save();
      ctx.beginPath(); ctx.rect(a, box.top, b - a, H - box.top); ctx.clip();
      drawTree(depth, (a + b) / 2, Math.min(H * 0.26, (b - a) * 0.62), mirror);
      ctx.restore();
    }
  }
  function drawTree(depth, rootX, base, mirror) {
    const pts = new Map();
    ctx.lineCap = 'round';
    ctx.strokeStyle = accent;
    const seg = (n, x, y, ang, len, d) => {
      const grow = Math.min(1, Math.max(0, depth - d));   // a new level grows in
      if (grow <= 0) return;
      const l = len * grow, x2 = x + mirror * Math.sin(ang) * l, y2 = y - Math.cos(ang) * l;
      pts.set(n, [x, y, x2, y2]);
      ctx.globalAlpha = Math.min(0.9, (light ? 0.22 : 0.3) + (n.flash ?? 0) * 0.35);
      ctx.lineWidth = Math.max(0.8, 4.5 * 0.74 ** d);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
      if (grow < 1) return;
      n.kids.forEach((k, i) => seg(k, x2, y2, ang + n.tilt + (i ? n.spread : -n.spread), len * n.len, d + 1));
    };
    seg(root, rootX, H + 4, root.tilt * 0.3, base, 0);
    // pulses: bright dots running out along a path
    ctx.fillStyle = accent;
    for (const p of pulses) {
      const i = Math.floor(p.t), f = p.t - i, s = pts.get(p.path[i]);
      if (!s) continue;
      const x = s[0] + (s[2] - s[0]) * f, y = s[1] + (s[3] - s[1]) * f;
      ctx.globalAlpha = light ? 0.18 : 0.25;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = light ? 0.6 : 0.9;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const st = read();
    if (now - lastStyle > 1000) {
      const cs = getComputedStyle(document.body);
      accent = cs.getPropertyValue('--accent').trim() || accent;
      light = document.documentElement.dataset.theme === 'light';
      lastStyle = now;
      const was = box && `${box.l}|${box.r}|${box.top}`; measure();
      if (box && `${box.l}|${box.r}|${box.top}` !== was) drawnStill = '';
    }
    canvas.hidden = !st.on;
    document.body.classList.toggle('bg', st.on);
    if (st.on) {
      if (st.still) {
        // reduced motion: the tree at its depth, drawn once, no movement
        const key = `${st.depth}|${accent}|${W}x${H}`;
        if (key !== drawnStill) { shown = st.depth; pulses = []; draw(shown); drawnStill = key; }
      } else {
        drawnStill = '';
        shown += Math.sign(st.depth - shown) * Math.min(Math.abs(st.depth - shown), dt * 0.4);
        if (now - lastRewrite > 6000 / st.age) { rewrite(st.age); lastRewrite = now; }
        if (now - lastPulse > 1400 / Math.sqrt(st.age)) { pulses.push({ path: path(), t: 0 }); lastPulse = now; }
        for (const p of pulses) p.t += dt * (2.5 + st.age);
        pulses = pulses.filter((p) => p.t < p.path.length);
        ease(dt);
        draw(shown);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { collapse: () => { shown = 0; pulses = []; } };
}
// how deep the tree is: a level per age, and one per four orders of magnitude of compute
export const treeDepth = (age, rate) => Math.min(MAX_DEPTH, 2 + age + Math.floor(Math.log10(1 + rate) / 4));
