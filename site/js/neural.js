// neural.js: the /neural page. Build a small network, train it live on a 2-D toy problem, and watch
// the decision boundary, the loss curves and the weights change as it learns.
import { $, html, toHTML } from './utils.js';
import { svg, rng, loop, themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { MLP, dataset } from './neural/mlp.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const C0 = [255, 180, 84], C1 = [90, 169, 255];

const S = { data: 'circle', noise: 0.1, extra: false, layers: [4, 4], act: 'tanh', lr: 0.1, l2: 0, seed: 7 };
let net, train = [], test = [], epoch = 0, hist = [], hover = null;

const FEATS = [
  { k: 'x', f: (p) => p[0] }, { k: 'y', f: (p) => p[1] },
  { k: 'x²', f: (p) => p[0] * p[0], extra: true }, { k: 'y²', f: (p) => p[1] * p[1], extra: true }, { k: 'x·y', f: (p) => p[0] * p[1], extra: true },
];
const feats = () => FEATS.filter((f) => !f.extra || S.extra);
const enc = (p) => feats().map((f) => f.f(p));

function rebuild(keepData = false) {
  const r = rng(S.seed);
  if (!keepData) {
    const all = dataset(S.data, 300, S.noise, r);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    train = all.slice(0, 200); test = all.slice(200);
  }
  net = new MLP([feats().length, ...S.layers, 1], S.act, rng(S.seed + 1));
  epoch = 0; hist = [];
  renderControls(); drawNet(); drawPlot(); drawLoss(); stats();
}

function step() {
  const ex = train.map((d) => ({ x: enc(d.p), y: d.y }));
  for (let i = ex.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ex[i], ex[j]] = [ex[j], ex[i]]; }
  for (let k = 0; k < ex.length; k += 10) net.train(ex.slice(k, k + 10), S.lr, S.l2);
  epoch++;
  const tl = net.loss(train.map((d) => ({ x: enc(d.p), y: d.y }))), vl = net.loss(test.map((d) => ({ x: enc(d.p), y: d.y })));
  hist.push({ tl: Number.isFinite(tl) ? tl : 5, vl: Number.isFinite(vl) ? vl : 5 });
  if (hist.length > 500) hist.shift();
}

// ── the decision boundary and the points
const plot = $('#plot'), pg = plot.getContext('2d');
const RES = 60;
function drawPlot() {
  const W = plot.width, H = plot.height, cell = W / RES;
  for (let i = 0; i < RES; i++) for (let j = 0; j < RES; j++) {
    const x = -1 + (2 * (i + 0.5)) / RES, y = 1 - (2 * (j + 0.5)) / RES;
    const p = net.predict(enc([x, y])), c = p > 0.5 ? C1 : C0, a = Math.abs(p - 0.5) * 1.3;
    pg.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
    pg.clearRect(i * cell, j * cell, cell + 1, cell + 1);
    pg.fillRect(i * cell, j * cell, cell + 1, cell + 1);
  }
  const px = (v) => ((v + 1) / 2) * W, py = (v) => ((1 - v) / 2) * H;
  for (const [set, hollow] of [[train, false], [test, true]]) {
    for (const d of set) {
      const c = d.y ? C1 : C0;
      pg.beginPath(); pg.arc(px(d.p[0]), py(d.p[1]), 4.2, 0, Math.PI * 2);
      if (hollow) { pg.strokeStyle = `rgb(${c})`; pg.lineWidth = 2; pg.stroke(); }
      else { pg.fillStyle = `rgb(${c})`; pg.fill(); pg.strokeStyle = 'rgba(0,0,0,0.5)'; pg.lineWidth = 1; pg.stroke(); }
    }
  }
  if (hover) { pg.strokeStyle = '#fff'; pg.lineWidth = 2; pg.beginPath(); pg.arc(px(hover[0]), py(hover[1]), 7, 0, Math.PI * 2); pg.stroke(); }
}

// ── loss curves
const lossC = $('#loss'), lg = lossC.getContext('2d');
function drawLoss() {
  const W = lossC.width, H = lossC.height, css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  lg.clearRect(0, 0, W, H);
  if (!hist.length) return;
  const max = Math.max(0.8, ...hist.map((h) => Math.max(h.tl, h.vl)).slice(-200)), y = (v) => H - 6 - (Math.min(v, max) / max) * (H - 12);
  const line = (k, color) => { lg.strokeStyle = color; lg.lineWidth = 2; lg.beginPath(); hist.forEach((h, i) => { const x = (i / Math.max(1, hist.length - 1)) * W; i ? lg.lineTo(x, y(h[k])) : lg.moveTo(x, y(h[k])); }); lg.stroke(); };
  line('tl', css('--good')); line('vl', css('--warn'));
}

// ── the network diagram: edge width = |weight|, color = sign; nodes light up for the hovered point
const netSvg = $('#net');
function drawNet() {
  netSvg.replaceChildren();
  const sizes = net.sizes, W = 520, H = 290, colX = (l) => 40 + (l * (W - 80)) / (sizes.length - 1);
  const nodeY = (l, i) => (H - 26) / 2 + (i - (sizes[l] - 1) / 2) * Math.min(34, (H - 60) / Math.max(1, sizes[l] - 1 || 1));
  const acts = hover ? net.forward(enc(hover)) : null;
  const maxW = Math.max(0.5, ...net.W.flat(2).map(Math.abs));
  net.W.forEach((m, l) => m.forEach((row, j) => row.forEach((w, i) => {
    svg('line', { x1: colX(l), y1: nodeY(l, i), x2: colX(l + 1), y2: nodeY(l + 1, j), stroke: w > 0 ? 'rgb(90,169,255)' : 'rgb(255,180,84)', 'stroke-width': (0.4 + (Math.abs(w) / maxW) * 5).toFixed(2), 'stroke-opacity': 0.75 }, netSvg);
  })));
  sizes.forEach((n, l) => {
    for (let i = 0; i < n; i++) {
      const v = acts ? acts[l][i] : null;
      const lvl = v == null ? 0 : l === sizes.length - 1 ? v * 2 - 1 : Math.max(-1, Math.min(1, v));
      const c = lvl >= 0 ? C1 : C0;
      svg('circle', { cx: colX(l), cy: nodeY(l, i), r: 11, fill: v == null ? 'var(--card)' : `rgba(${c},${Math.abs(lvl).toFixed(2)})`, stroke: 'var(--dim)', 'stroke-width': 1.5 }, netSvg);
      if (l === 0) { const t = svg('text', { x: colX(0) - 18, y: nodeY(0, i) + 4, 'text-anchor': 'end', class: 'nlab' }, netSvg); t.textContent = feats()[i].k; }
    }
    const t = svg('text', { x: colX(l), y: H - 4, 'text-anchor': 'middle', class: 'nlab' }, netSvg);
    t.textContent = l === 0 ? 'input' : l === sizes.length - 1 ? 'output' : `hidden ${l}`;
  });
}

function stats() {
  const tr = net.accuracy(train.map((d) => ({ x: enc(d.p), y: d.y }))), te = net.accuracy(test.map((d) => ({ x: enc(d.p), y: d.y })));
  const h = hist.at(-1);
  put($('#stats'), html`<span>epoch <b class="mono">${epoch}</b></span><span>training accuracy <b class="mono">${(tr * 100).toFixed(0)}%</b></span><span>test accuracy <b class="mono ${te < tr - 0.1 ? 'warn' : ''}">${(te * 100).toFixed(0)}%</b></span>${h ? html`<span>loss <b class="mono good">${h.tl.toFixed(3)}</b> / <b class="mono warn">${h.vl.toFixed(3)}</b></span>` : ''}`);
  const params = net.W.flat(2).length + net.b.flat().length;
  $('#params').textContent = `${params} trainable parameters`;
}

function renderControls() {
  document.querySelectorAll('[data-ds]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ds === S.data));
  put($('#layers'), html`${S.layers.map((n, l) => html`<span class="layer"><span class="small muted">hidden ${l + 1}</span><button type="button" class="btn btn-sm" data-ln="${l}" data-d="-1" aria-label="Fewer neurons in layer ${l + 1}">−</button><b class="mono">${n}</b><button type="button" class="btn btn-sm" data-ln="${l}" data-d="1" aria-label="More neurons in layer ${l + 1}">+</button></span>`)}
    <button type="button" class="btn btn-sm" id="add-layer" ${S.layers.length >= 4 ? 'disabled' : ''}>+ layer</button><button type="button" class="btn btn-sm" id="rm-layer" ${S.layers.length ? '' : 'disabled'}>− layer</button>`);
}

// ── controls
const sim = loop({ hz: 30, step: () => step(), draw: () => { drawPlot(); drawLoss(); drawNet(); stats(); } });
let playing = false;
const setPlay = (on) => { playing = on; on ? sim.play() : sim.pause(); $('#play').textContent = on ? '⏸ Pause' : '▶ Train'; };
$('#play').addEventListener('click', () => setPlay(!playing));
$('#step').addEventListener('click', () => { setPlay(false); step(); drawPlot(); drawLoss(); drawNet(); stats(); });
$('#reset').addEventListener('click', () => { setPlay(false); rebuild(true); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ds) { S.data = b.dataset.ds; setPlay(false); rebuild(); }
  else if (b.dataset.ln) { const l = +b.dataset.ln; S.layers[l] = Math.max(1, Math.min(8, S.layers[l] + +b.dataset.d)); setPlay(false); rebuild(true); }
  else if (b.id === 'add-layer') { S.layers.push(4); setPlay(false); rebuild(true); }
  else if (b.id === 'rm-layer') { S.layers.pop(); setPlay(false); rebuild(true); }
  else if (b.id === 'reseed') { S.seed = Math.floor(Math.random() * 1e6); setPlay(false); rebuild(); }
});
for (const [id, key, parse, keep] of [['act', 'act', String, true], ['lr', 'lr', Number, null], ['l2', 'l2', Number, null], ['noise', 'noise', Number, false], ['extra', 'extra', null, true]]) {
  $('#' + id).addEventListener('change', (e) => {
    S[key] = key === 'extra' ? e.target.checked : parse(e.target.value);
    if (keep === null) return stats();                     // learning rate / L2 apply to the next step, no rebuild
    setPlay(false); rebuild(keep);
  });
}
plot.addEventListener('pointermove', (e) => { const r = plot.getBoundingClientRect(); hover = [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; if (!playing) { drawNet(); drawPlot(); } });
plot.addEventListener('pointerleave', () => { hover = null; if (!playing) { drawNet(); drawPlot(); } });
put($('#lede'), html`A ${T('nn', 'neural network')} is layers of simple units, each a weighted sum and a squashing function. ${T('train', 'Training')} nudges every ${T('weight', 'weight')} to make the ${T('loss', 'loss')} smaller. Pick a problem, shape the network, press Train, and watch the ${T('boundary', 'decision boundary')} form.`);
rebuild();

function GLOSSARY() {
  return {
    nn: { g: 'Basics', t: 'Neural network', d: 'A function built from layers. Each unit takes a weighted sum of the previous layer, adds a bias, and passes it through an activation like tanh. Stack enough of them and it can draw almost any boundary.' },
    weight: { g: 'Basics', t: 'Weight', d: 'How much one unit listens to another. In the diagram, thickness is size and color is sign (blue positive, orange negative). Training is nothing but adjusting these numbers.' },
    loss: { g: 'Training', t: 'Loss', d: 'One number for how wrong the network is (here, cross-entropy). The green curve is loss on training data, the orange curve on held-out test data.' },
    train: { g: 'Training', t: 'Gradient descent', d: 'Backpropagation works out which way each weight should move to lower the loss; the learning rate is how big a step to take. Too small is slow, too big overshoots and the loss jumps around.' },
    boundary: { g: 'Basics', t: 'Decision boundary', d: 'Where the network switches from “orange” to “blue.” The background shows its confidence everywhere: strong color is sure, pale is unsure.' },
    overfit: { g: 'Training', t: 'Overfitting', d: 'When the network memorizes training points (filled dots) instead of learning the pattern, so it does worse on test points (hollow dots). The test loss rises while the training loss keeps falling.' },
    l2: { g: 'Training', t: 'Regularization (L2)', d: 'A small penalty on big weights. It keeps boundaries smoother and fights overfitting, at the cost of fitting the training data a little less exactly.' },
    features: { g: 'Basics', t: 'Feature engineering', d: 'Feeding the network useful inputs, like x² and y². With them, a circle becomes a straight-line problem and even a network with no hidden layer can solve it.' },
    act: { g: 'Basics', t: 'Activation function', d: 'The squashing step after each weighted sum. Without it, any number of layers collapses into one straight line. tanh and ReLU are the usual choices.' },
  };
}
