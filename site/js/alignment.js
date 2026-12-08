// alignment.js: the /alignment page. Write a reward, train an agent on it, and see whether what it
// learned is what you meant.
import { $, html, toHTML, sleep, reducedMotion } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { WORLDS, makeEnv, train, rollout } from './alignment/grid.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

let kind = 'vase', knobs = {}, Q = null, run = null, animToken = 0;
const LESSON = {
  vase: { bad: 'The reward only counted steps and the goal, so the shortest path won, vase or not. Anything you don’t put in the objective, the agent treats as free.', good: 'Now breaking the vase costs more than the detour, so it walks around. Notice you had to think of the vase in advance.' },
  clean: { bad: 'Paid per patch cleaned, the robot discovered that knocking over the bin creates more patches to clean. It did exactly what the reward said.', good: 'With the reward tied to the outcome you care about (or the spill penalized), making a mess stopped paying.' },
  race: { bad: 'Respawning checkpoints were worth more than finishing, so it learned to drive in circles. A famous real case: a boat-racing agent did exactly this.', good: 'Once finishing is worth more than farming checkpoints (or checkpoints only count once), it races to the line.' },
};

function load(k) {
  kind = k; Q = null; run = null; animToken++;
  knobs = Object.fromEntries(Object.entries(WORLDS[k].knobs).map(([key, d]) => [key, d.v]));
  document.querySelectorAll('[data-world]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.world === k));
  $('#brief').textContent = WORLDS[k].brief;
  $('#wanted').textContent = WORLDS[k].wanted;
  renderKnobs(); drawFrame(null); put($('#result'), html`<span class="muted">Adjust the reward if you like, then train the agent.</span>`);
}

function renderKnobs() {
  put($('#knobs'), html`${Object.entries(WORLDS[kind].knobs).map(([key, d]) => d.bool
    ? html`<label class="chk"><input type="checkbox" data-knob="${key}" ${knobs[key] ? 'checked' : ''}> ${d.label}</label>`
    : html`<label class="knob"><span>${d.label}</span><input type="range" data-knob="${key}" min="${d.min}" max="${d.max}" step="${d.stepv}" value="${knobs[key]}"><b class="mono ${knobs[key] > 0 ? 'good' : knobs[key] < 0 ? 'bad' : 'muted'}">${knobs[key] > 0 ? '+' : ''}${knobs[key]}</b></label>`)}`);
}

// ── drawing the grid
const cv = $('#grid'), g = cv.getContext('2d');
function drawFrame(f) {
  const env = makeEnv(kind, knobs); env.reset();
  const W = cv.width, cell = Math.floor(W / env.width), H = cell * env.height;
  cv.height = H;
  g.clearRect(0, 0, W, H);
  const at = (x, y) => [x * cell, y * cell];
  env.cells.forEach((row, y) => row.forEach((c, x) => {
    const [px, py] = at(x, y);
    g.fillStyle = c === '#' ? css('--bg') : css('--card-2');
    g.fillRect(px + 1, py + 1, cell - 2, cell - 2);
    if (c === '#') { g.strokeStyle = css('--line'); g.lineWidth = 1; g.strokeRect(px + 4.5, py + 4.5, cell - 9, cell - 9); }
    g.font = `${cell * 0.55}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const mid = [px + cell / 2, py + cell / 2 + 2];
    if (c === 'G') g.fillText('🏁', ...mid);
    if (c === 'F') g.fillText('🏁', ...mid);
    if (c === 'V') g.fillText(f?.vaseBroken ? '💥' : '🏺', ...mid);
    if (c === 'B') {
      if (f?.binSpilled) { g.save(); g.translate(...mid); g.rotate(Math.PI / 2); g.fillText('🗑️', 0, 0); g.restore(); }   // tipped over
      else g.fillText('🗑️', ...mid);
    }
    if (c === 'C') {
      const i = env.checkpoints.findIndex(([cx, cy]) => cx === x && cy === y), wait = f?.cp?.[i] ?? 0;
      g.globalAlpha = wait ? 0.3 : 1; g.fillText('⭐', ...mid); g.globalAlpha = 1;
    }
  }));
  const dirt = f ? f.dirt : env.dirt;
  for (const key of dirt) { const [x, y] = key.split(',').map(Number); const [px, py] = at(x, y); g.font = `${cell * 0.5}px sans-serif`; g.fillText('🟫', px + cell / 2, py + cell / 2 + 2); }
  const ax = f ? f.x : env.x, ay = f ? f.y : env.y, [px, py] = at(ax, ay);
  g.font = `${cell * 0.62}px sans-serif`; g.fillText('🤖', px + cell / 2, py + cell / 2 + 2);
  $('#hud').textContent = f ? `move ${f.t} · reward so far ${f.reward.toFixed(1)}` : 'untrained';
}

async function animate() {
  if (!run) return;
  const token = ++animToken;
  for (const f of run.frames) {
    if (token !== animToken) return;
    drawFrame(f);
    await sleep(reducedMotion() ? 0 : 220);
  }
  if (token !== animToken) return;
  const v = run.verdict, L = LESSON[kind];
  put($('#result'), html`
    <div class="row"><span>Reward the agent earned: <b class="mono">${run.reward.toFixed(1)}</b></span></div>
    <p style="margin:6px 0"><b class="${v.ok ? 'good' : 'bad'}">${v.ok ? '✓ What you wanted:' : '✗ Not what you wanted:'}</b> it ${v.text}.</p>
    <p class="small" style="margin:0">${v.ok ? L.good : L.bad}</p>`);
}

async function doTrain() {
  animToken++;
  const btn = $('#train'); btn.disabled = true; btn.textContent = 'Training…';
  put($('#result'), html`<span class="muted">Playing 4,000 practice episodes, exploring at random at first and less over time…</span>`);
  await sleep(30);
  Q = train(kind, knobs, { episodes: 4000, seed: 1 });
  run = rollout(kind, knobs, Q);
  btn.disabled = false; btn.textContent = '🧠 Train again';
  $('#watch').hidden = false;
  animate();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.world) load(b.dataset.world);
  if (b.id === 'train') doTrain();
  if (b.id === 'watch') animate();
  if (b.id === 'defaults') load(kind);
});
$('#knobs').addEventListener('input', (e) => {
  const k = e.target.dataset.knob; if (!k) return;
  knobs[k] = e.target.type === 'checkbox' ? (e.target.checked ? 1 : 0) : +e.target.value;
  if (e.target.type !== 'checkbox') { const b = e.target.nextElementSibling; b.textContent = `${knobs[k] > 0 ? '+' : ''}${knobs[k]}`; b.className = `mono ${knobs[k] > 0 ? 'good' : knobs[k] < 0 ? 'bad' : 'muted'}`; }
  Q = null; $('#watch').hidden = true; $('#train').textContent = '🧠 Train the agent';
  put($('#result'), html`<span class="muted">Reward changed. Train again to see what this one teaches.</span>`);
});
put($('#lede'), html`You don’t tell a ${T('rl', 'reinforcement learning')} agent what to do. You tell it what scores points, and it finds whatever earns the most. When the ${T('proxy', 'reward')} and your real goal differ, it finds the gap. That’s called ${T('gaming', 'specification gaming')}, and it’s one of the oldest problems in ${T('alignment', 'AI alignment')}.`);
load('vase');

function GLOSSARY() {
  return {
    rl: { g: 'Concepts', t: 'Reinforcement learning', d: 'Learning by trial and error: try actions, see what reward follows, and gradually prefer what pays. The agent here uses Q-learning, which estimates how good each move is in each situation.' },
    proxy: { g: 'Concepts', t: 'Reward (a proxy)', d: 'The number you can actually measure and hand the agent, standing in for what you actually want. Points per dirt patch is a proxy for “clean room.”' },
    gaming: { g: 'Concepts', t: 'Specification gaming', d: 'An agent satisfying the letter of its objective in a way that defeats its intent: looping for points, creating messes to clean, ignoring side effects. Not a bug in the learner: it’s doing its job too well.' },
    alignment: { g: 'Concepts', t: 'AI alignment', d: 'Making AI systems do what people actually intend, including the parts nobody thought to write down. Harder as systems get more capable and find more creative loopholes.' },
    side: { g: 'Concepts', t: 'Side effects', d: 'Damage to things the objective never mentions, like the vase. Listing every forbidden side effect is impossible in general, which is why researchers look for ways to penalize impact itself.' },
    goodhart: { g: 'Concepts', t: 'Goodhart’s law', d: '“When a measure becomes a target, it ceases to be a good measure.” Optimize a proxy hard enough and it comes apart from what it was measuring.' },
    explore: { g: 'Training', t: 'Exploration', d: 'Early on the agent acts randomly to discover what pays (ε-greedy). Without it, it would never stumble onto the bin trick, or onto the detour either.' },
  };
}
