// evolution.js: the /evolution page. Watch traits drift under selection; change the world and
// watch them drift somewhere else. Runs are seeded, so a link replays the same start.
import { $, html, toHTML } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { World, W, H, GENES } from './evolution/world.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

const q = new URLSearchParams(location.search);
const opts = { food: +(q.get('food') ?? 1), predators: +(q.get('predators') ?? 0), mutation: +(q.get('mutation') ?? 0.1) };
let world, speed = 4, paused = false, selected = null;

function reset(seed = Math.floor(Math.random() * 1e6)) {
  world = new World(seed, { ...opts });
  selected = null;
  $('#seed').textContent = seed;
  syncControls();
}
function syncControls() {
  $('#food').value = opts.food; $('#food-v').textContent = `${opts.food.toFixed(2)}×`;
  $('#mut').value = opts.mutation; $('#mut-v').textContent = opts.mutation ? `${Math.round(opts.mutation * 100)}%` : 'off';
  $('#pred').value = opts.predators; $('#pred-v').textContent = opts.predators;
}

// ── drawing the world
const cv = $('#world'), g = cv.getContext('2d');
const hue = (s) => 220 - ((s - GENES.speed.min) / (GENES.speed.max - GENES.speed.min)) * 220;   // blue slow → red fast
function draw() {
  g.fillStyle = css('--card-2'); g.fillRect(0, 0, W, H);
  g.fillStyle = '#4ef0a0';
  for (const f of world.food) g.fillRect(f.x - 1.5, f.y - 1.5, 3, 3);
  for (const c of world.creatures) {
    g.fillStyle = `hsl(${hue(c.g.speed)} 80% 60%)`;
    g.beginPath(); g.arc(c.x, c.y, c.g.size, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + Math.cos(c.a) * c.g.size, c.y + Math.sin(c.a) * c.g.size); g.stroke();
  }
  for (const p of world.predators) {
    g.save(); g.translate(p.x, p.y); g.rotate(p.a);
    g.fillStyle = p.rest ? '#8a3b44' : '#ff5d6c'; g.beginPath(); g.moveTo(14, 0); g.lineTo(-9, 9); g.lineTo(-5, 0); g.lineTo(-9, -9); g.closePath(); g.fill();
    g.restore();
  }
  const sel = selected && world.creatures.find((c) => c.id === selected);
  if (sel) {
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.setLineDash([4, 4]); g.beginPath(); g.arc(sel.x, sel.y, sel.g.sense, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(sel.x, sel.y, sel.g.size + 4, 0, Math.PI * 2); g.stroke();
  }
  if (!world.creatures.length) {
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.font = '700 30px "Space Grotesk", sans-serif'; g.textAlign = 'center';
    g.fillText('Extinct.', W / 2, H / 2 - 8); g.font = '16px "Space Grotesk", sans-serif'; g.fillText('The world was too harsh. Try more food or fewer predators, then reset.', W / 2, H / 2 + 22); g.textAlign = 'start';
  }
  info(sel);
}

// ── charts: population, and each trait's average as a share of its possible range
const ch = $('#chart'), cg = ch.getContext('2d');
const SERIES = [['speed', '#ff8a65'], ['sense', '#5aa9ff'], ['size', '#c792ea']];
function chart() {
  const CW = ch.width, CH = ch.height, h = world.history;
  cg.clearRect(0, 0, CW, CH);
  if (h.length < 2) return;
  const x = (i) => 30 + (i / (h.length - 1)) * (CW - 40), y = (v) => CH - 18 - v * (CH - 30);
  cg.strokeStyle = css('--line'); cg.lineWidth = 1;
  for (const v of [0, 0.5, 1]) { cg.beginPath(); cg.moveTo(30, y(v)); cg.lineTo(CW - 10, y(v)); cg.stroke(); }
  const maxPop = Math.max(60, ...h.map((d) => d.pop));
  const line = (get, color, w = 2) => { cg.strokeStyle = color; cg.lineWidth = w; cg.beginPath(); h.forEach((d, i) => (i ? cg.lineTo(x(i), y(get(d))) : cg.moveTo(x(i), y(get(d))))); cg.stroke(); };
  line((d) => d.pop / maxPop, css('--dim'), 1.5);
  for (const [k, color] of SERIES) { const def = GENES[k]; line((d) => (d[k] - def.min) / (def.max - def.min), color); }
  cg.fillStyle = css('--dim'); cg.font = '11px "JetBrains Mono", monospace';
  cg.fillText(`tick ${world.tick.toLocaleString()} · whole run shown`, 34, 12);
  const last = h.at(-1);
  put($('#avgs'), html`<span style="color:var(--dim)">population <b>${world.creatures.length}</b></span>${SERIES.map(([k, color]) => html`<span style="color:${color}">${GENES[k].label} <b>${last[k].toFixed(k === 'sense' ? 0 : 2)}</b> <span class="muted">(started ${GENES[k].start})</span></span>`)}<span class="muted">births ${world.births.toLocaleString()}</span>`);
}

function info(c) {
  if (!c) { put($('#info'), html`<span class="muted">Click a creature to see its genes. Its dashed circle is how far it can sense.</span>`); return; }
  put($('#info'), html`<b>Creature #${c.id}</b> · generation ${c.g.gen ?? 0}<br>
    speed <b>${c.g.speed.toFixed(2)}</b> · sense <b>${c.g.sense.toFixed(0)}</b> · size <b>${c.g.size.toFixed(1)}</b><br>
    energy ${c.e.toFixed(2)} (splits at 2.4) · burns ${world.cost(c.g).toFixed(4)}/tick · age ${c.age}${c.escaped ? ` · escaped ${c.escaped} predator${c.escaped > 1 ? 's' : ''}` : ''}`);
}

// ── the loop
let frame = 0;
function tick() {
  if (!paused && world.creatures.length) for (let i = 0; i < speed * 3; i++) world.step();
  draw();
  if (frame++ % 6 === 0) chart();
  requestAnimationFrame(tick);
}

// ── controls
$('#food').addEventListener('input', (e) => { opts.food = world.opts.food = +e.target.value; syncControls(); });
$('#mut').addEventListener('input', (e) => { opts.mutation = world.opts.mutation = +e.target.value; syncControls(); });
$('#pred').addEventListener('input', (e) => { opts.predators = +e.target.value; world.setPredators(opts.predators); syncControls(); });
document.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => { speed = +b.dataset.speed; document.querySelectorAll('[data-speed]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
$('#pause').addEventListener('click', (e) => { paused = !paused; e.target.textContent = paused ? '▶ Resume' : '⏸ Pause'; });
$('#reset').addEventListener('click', () => reset());
$('#replay').addEventListener('click', () => reset(world.seed));
$('#copy').addEventListener('click', async () => {
  const u = new URL(location.href);
  u.search = new URLSearchParams({ seed: world.seed, food: opts.food, predators: opts.predators, mutation: opts.mutation }).toString();
  try { await navigator.clipboard.writeText(u.toString()); $('#copy').textContent = '✓ Link copied'; } catch { prompt('Copy this link:', u.toString()); }
  setTimeout(() => { $('#copy').textContent = '🔗 Copy a link to this run'; }, 2000);
});
cv.addEventListener('click', (e) => {
  const r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
  let best = null, bd = 30 * 30;
  for (const c of world.creatures) { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; best = c; } }
  selected = best?.id ?? null;
});
put($('#lede'), html`Each creature has three ${T('gene', 'genes')}: speed, how far it can sense, and size. All three cost energy. Food gives energy; enough energy and it splits in two, with small ${T('mutation', 'mutations')}. Nobody picks the winners: ${T('selection', 'natural selection')} does. Change the world and watch the averages move.`);

reset(q.get('seed') ? +q.get('seed') : undefined);
requestAnimationFrame(tick);

function GLOSSARY() {
  return {
    gene: { g: 'Evolution', t: 'Gene', d: 'A heritable number. Here each creature has three, and its child gets copies with small random changes.' },
    mutation: { g: 'Evolution', t: 'Mutation', d: 'A random change when genes are copied. Most do nothing much or hurt a little; occasionally one helps. With mutation off, nothing can ever change.' },
    selection: { g: 'Evolution', t: 'Natural selection', d: 'Creatures whose genes suit the world eat more and split more often, so their genes spread. No goal, no designer: just differential survival and reproduction.' },
    tradeoff: { g: 'Evolution', t: 'Trade-off', d: 'Every trait costs energy. Speed wins races to food but burns fuel; size wards off predators but costs upkeep; long sight finds scarce food. Which trade pays depends on the world.' },
    drift: { g: 'Evolution', t: 'Genetic drift', d: 'Random change in gene averages that has nothing to do with fitness, strongest in small populations. Replay a seed with a different setting to tell drift from selection.' },
  };
}
