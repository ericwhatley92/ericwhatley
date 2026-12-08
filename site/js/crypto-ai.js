// crypto-ai.js: the /crypto-ai page. Five challenges where cryptography and AI meet.
import { $, $$, html, toHTML, store } from './utils.js';
import { themeToggle, rng } from './lab/kit.js';
import { learning } from './learn.js';
import { buildRegistry, checkHash, checkSignature, versionOk, POLICY } from './cryptoai/models.js';
import { write, paraphrase, detect, isBreak } from './cryptoai/watermark.js';
import { keygen, encrypt, decrypt, addEnc, mulPlain } from './cryptoai/paillier.js';
import { N, SHAPES, toPx, round, reconstruct, similarity } from './cryptoai/fedlearn.js';
import { DEFENSES, KEY, systemPrompt, respond, SUGGESTIONS } from './cryptoai/prompt.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const solved = new Set(store.get('cryptoai:solved', []));
const TITLES = { c1: 'Signed models', c2: 'Watermarks', c3: 'Encrypted compute', c4: 'Federated learning', c5: 'Prompt secrets' };
function solve(id) {
  if (solved.has(id)) return;
  solved.add(id); store.set('cryptoai:solved', [...solved]);
  progress();
}
function progress() {
  put($('#progress'), html`<b>${solved.size}</b> of 5 solved${solved.size === 5 ? ' · all done. Nicely broken, and nicely fixed.' : ''}`);
  put($('#toc'), html`${Object.entries(TITLES).map(([id, t]) => html`<a href="#${id}">${solved.has(id) ? '✓ ' : ''}${t}</a>`)}`);
  $$('[data-solved]').forEach((el) => { el.textContent = solved.has(el.dataset.solved) ? '✓ solved' : ''; });
}
put($('#lede'), html`AI systems run on the same cryptography as everything else, and break in new ways when it’s missing. Five short challenges: ${T('sign', 'signed models')}, ${T('wm', 'watermarks')}, ${T('he', 'computing on encrypted data')}, ${T('fl', 'federated learning')}, and secrets in prompts. Each one is solved by doing it.`);
progress();

// ── 1. signed models
const reg = await buildRegistry();
const M = Object.fromEntries(reg.items.map((it) => [it.id, { hash: null, sig: null, choice: null }]));
function renderModels() {
  const done = reg.items.every((it) => M[it.id].choice);
  put($('#models'), html`<p class="small">Trusted publisher key: <span class="mono">${POLICY.publisher} · ${reg.labPub}…</span></p>
    ${reg.items.map((it) => {
      const st = M[it.id], right = st.choice && st.choice === it.answer;
      return html`<div class="mcard ${done ? (right ? 'right' : 'wrong') : ''}">
        <div class="row" style="justify-content:space-between"><b class="mono">${it.title}</b><span class="small muted">from ${it.from}</span></div>
        <p class="small mono muted">manifest: v${it.manifest.version} · ${it.manifest.publisher} · sha256 ${it.manifest.sha256.slice(0, 16)}… · ${it.signature ? `signed by key ${it.keyHint}…` : 'no signature'}</p>
        <div class="row small">
          <button type="button" class="btn btn-sm" data-mh="${it.id}">Check hash</button>${st.hash ? html`<span class="${st.hash.ok ? 'good' : 'bad'}">${st.hash.ok ? '✓ matches the manifest' : `✗ file hashes to ${st.hash.actual.slice(0, 16)}…`}</span>` : ''}
        </div>
        <div class="row small">
          <button type="button" class="btn btn-sm" data-ms="${it.id}">Check signature</button>${st.sig ? html`<span class="${st.sig.ok ? 'good' : 'bad'}">${st.sig.ok ? '✓' : '✗'} ${st.sig.why}</span>` : ''}
          ${st.sig?.ok ? html`<span class="${versionOk(it.manifest.version) ? 'good' : 'bad'}">${versionOk(it.manifest.version) ? '· version OK' : `· version ${it.manifest.version} is below ${POLICY.minVersion}`}</span>` : ''}
        </div>
        <div class="row small"><span class="muted">Decision:</span>
          <button type="button" class="btn btn-sm" data-mc="${it.id}:load" aria-pressed="${st.choice === 'load'}">Load</button>
          <button type="button" class="btn btn-sm" data-mc="${it.id}:reject" aria-pressed="${st.choice === 'reject'}">Reject</button>
        </div>
        ${done ? html`<p class="small ${right ? 'good' : 'bad'}">${right ? '✓' : '✗'} ${it.why}</p>` : ''}
      </div>`;
    })}`);
  const loads = reg.items.filter((it) => M[it.id].choice === 'load').length;
  if (!done) put($('#m-result'), html`<span class="muted">Decide all five. ${loads > 1 ? 'You’re loading more than one; you only need one.' : ''}</span>`);
  else if (reg.items.every((it) => M[it.id].choice === it.answer)) { put($('#m-result'), html`<p class="good"><b>✓ Solved.</b> One genuine, current, untampered model loaded; four traps rejected.</p>`); solve('c1'); }
  else put($('#m-result'), html`<p class="bad">Not quite: the cards marked ✗ explain why. Change your decisions to try again.</p>`);
}
$('#models').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const it = reg.items.find((x) => x.id === (b.dataset.mh ?? b.dataset.ms ?? b.dataset.mc?.split(':')[0]));
  if (b.dataset.mh) M[it.id].hash = await checkHash(it);
  if (b.dataset.ms) M[it.id].sig = await checkSignature(it, reg.labKey);
  if (b.dataset.mc) M[it.id].choice = b.dataset.mc.split(':')[1];
  renderModels();
});
renderModels();

// ── 2. watermarks
const WKEY = 'detector-key-2026', R = rng(4242);
const PASSAGES = [true, false, true, false, false, true].map((ai) => ({ ai, words: write(R, { key: WKEY, bias: ai ? 0.9 : 0 }) }));
PASSAGES.forEach((p) => { p.para = paraphrase(R, p.words, 0.4); });
function renderWatermark() {
  const th = +$('#th').value, para = $('#para').checked, wrong = $('#wrongkey').checked;
  $('#th-v').textContent = th.toFixed(1);
  const rows = PASSAGES.map((p, i) => { const words = para ? p.para : p.words; return { i, p, words, d: detect(wrong ? 'some-other-key' : WKEY, words) }; });
  put($('#passages'), html`${rows.map(({ i, p, words, d }) => html`<div class="passage ${d.z > th ? 'flagged' : ''}">
    <div class="row" style="justify-content:space-between"><b class="small">Passage ${i + 1}</b><span class="mono small">${d.g}/${d.n} green · score ${d.z.toFixed(1)} ${d.z > th ? '🚩 flagged' : ''}${solved.has('c2') ? html` · <span class="${p.ai ? 'warn' : 'muted'}">${p.ai ? 'AI-written' : 'human'}</span>` : ''}</span></div>
    <p class="wm">${words.map((w, k) => html`${isBreak(w, k) ? '. ' : k ? ' ' : ''}<span class="${d.marks[k] ? 'gw' : 'rw'}">${w}</span>`)}.</p>
  </div>`)}`);
  const flagged = rows.filter((r) => r.d.z > th);
  const hit = flagged.filter((r) => r.p.ai).length, fa = flagged.length - hit, miss = 3 - hit;
  if (!para && !wrong && hit === 3 && fa === 0) { solve('c2'); }
  put($('#w-result'), html`<p>Your threshold flags ${flagged.length}: <b class="${hit === 3 ? 'good' : ''}">${hit} caught</b>, <b class="${fa ? 'bad' : ''}">${fa} false alarm${fa === 1 ? '' : 's'}</b>, ${miss} missed.</p>
    ${para ? html`<p class="warn">Paraphrased, the watermarked passages lose much of their signal. Light editing is usually enough to slip under a threshold that doesn’t also flag human writing.</p>` : ''}
    ${wrong ? html`<p class="warn">With the wrong key, green and red are coin flips: every passage scores near zero. Only whoever holds the key can detect the mark.</p>` : ''}
    ${solved.has('c2') && !para && !wrong ? html`<p class="good"><b>✓ Solved.</b> Now try paraphrasing, or the wrong key.</p>` : ''}`);
}
['th', 'para', 'wrongkey'].forEach((id) => $(`#${id}`).addEventListener('input', renderWatermark));
renderWatermark();

// ── 3. computing on encrypted data
const KEYS = keygen();
const FEATURES = [['Resting heart rate (bpm)', 72], ['Systolic blood pressure', 138], ['Age', 58], ['Smoker (1 or 0)', 1]];
const WEIGHTS = [2, 3, 1, 60], BIAS = -500;
put($('#he-in'), html`${FEATURES.map(([l, v], i) => html`<label class="f">${l}<input class="t" type="number" data-he="${i}" value="${v}"></label>`)}`);
const short = (big) => { const s = big.toString(); return `${s.slice(0, 14)}…${s.slice(-6)} (${s.length} digits)`; };
$('#he-send').addEventListener('click', () => {
  const xs = $$('[data-he]').map((el) => Math.round(+el.value || 0));
  const cts = xs.map((x) => encrypt(KEYS.pub, x));
  let acc = encrypt(KEYS.pub, BIAS);
  for (let i = 0; i < cts.length; i++) acc = addEnc(KEYS.pub, acc, mulPlain(KEYS.pub, cts[i], WEIGHTS[i]));
  put($('#he-server'), html`<p>Received ${cts.length} numbers it can’t read:</p><ul class="mono cts">${cts.map((c) => html`<li>${short(c)}</li>`)}</ul>
    <p>Runs the model on them: score = ${WEIGHTS.map((w, i) => `${w}·x${i + 1}`).join(' + ')} ${BIAS}. Each multiplication becomes a power, each addition a product of ciphertexts.</p>
    <p>Sends back: <span class="mono">${short(acc)}</span></p>`);
  const score = decrypt(KEYS.pub, KEYS.priv, acc), plain = BIAS + xs.reduce((a, x, i) => a + x * WEIGHTS[i], 0);
  put($('#he-out'), html`<p>Decrypts with its key: <b class="mono">risk score ${score}</b></p><p class="${BigInt(plain) === score ? 'good' : 'bad'}">${BigInt(plain) === score ? '✓' : '✗'} Same as computing it in the clear: ${plain}.</p>`);
  put($('#he-quiz'), html`<p><b>What did the server learn about this patient?</b></p><div class="row">
    <button type="button" class="btn btn-sm" data-q="readings">The readings</button><button type="button" class="btn btn-sm" data-q="score">The risk score</button><button type="button" class="btn btn-sm" data-q="nothing">Nothing it could read</button></div><div id="he-a"></div>`);
});
$('#he-quiz').addEventListener('click', (e) => {
  const q = e.target.closest('[data-q]')?.dataset.q; if (!q) return;
  if (q === 'nothing') { put($('#he-a'), html`<p class="good"><b>✓ Solved.</b> It saw only ciphertexts going in and coming out. The catch: it can add and scale, but it can’t compare. “Is the score above 100?” needs the key, so the clinic has to make that call. (It did learn the patient exists, and when they visited: metadata isn’t encrypted.)</p>`); solve('c3'); }
  else put($('#he-a'), html`<p class="bad">No: everything it handled was encrypted under the clinic’s key, including the score it computed. Try again.</p>`);
});

// ── 4. federated learning
let mine = toPx(SHAPES.smile);
const others = [toPx(SHAPES.cross), toPx(SHAPES.house), toPx(SHAPES.tree)];
const grid = (el, vals, clickable) => put(el, html`${vals.map((v, i) => html`<span class="pxc" ${clickable ? html`data-px="${i}" role="gridcell" tabindex="0" aria-label="square ${i + 1} ${v ? 'filled' : 'empty'}"` : ''} style="--v:${v.toFixed ? v.toFixed(2) : v}"></span>`)}`);
const drawMine = () => grid($('#draw'), mine, true);
$('#draw').addEventListener('click', (e) => { const i = e.target.closest('[data-px]')?.dataset.px; if (i != null) { mine[+i] = 1 - mine[+i]; drawMine(); } });
$('#draw').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const i = e.target.closest('[data-px]')?.dataset.px; if (i != null) { e.preventDefault(); mine[+i] = 1 - mine[+i]; drawMine(); $(`[data-px="${i}"]`).focus(); } } });
$('#noise').addEventListener('input', (e) => { $('#noise-v').textContent = e.target.value; });
$('#fl-run').addEventListener('click', () => {
  if (!mine.some(Boolean)) { put($('#fl-result'), html`<p class="warn">Draw something first.</p>`); return; }
  const secureAgg = $('#secagg').checked, noise = +$('#noise').value;
  const r = round([mine, ...others], new Array(N).fill(0), { secureAgg, noise, seed: Date.now() % 1e6 });
  const rec = reconstruct(r.uploads[0]), sim = similarity(rec, mine);
  const err = Math.max(...r.sum.map((x, k) => Math.abs(x - r.trueSum[k])));
  grid($('#recon'), rec); grid($('#sum'), reconstruct(r.sum));
  $('#recon-sim').textContent = `${Math.round(sim * 100)}% of squares match your drawing`;
  $('#sum-ok').textContent = err < 1e-9 ? '✓ exactly the true total' : `✗ off by up to ${err.toFixed(2)} per weight`;
  const leaked = sim > 0.85, exact = err < 1e-9;
  if (!leaked && exact) { solve('c4'); put($('#fl-result'), html`<p class="good"><b>✓ Solved.</b> Each upload is masked noise, but the masks cancel in the sum: the server can train on the exact total without seeing anyone’s picture. (Real systems also handle phones that drop out mid-round.)</p>`); }
  else if (leaked) put($('#fl-result'), html`<p class="bad">The server rebuilt your picture from your gradient alone. With one example and a simple model, the gradient <i>is</i> the picture, times a number. Try a protection.</p>`);
  else put($('#fl-result'), html`<p class="warn">Your picture is hidden, but the noise also corrupted the total the model learns from. That’s the trade-off of noise on its own (differential privacy needs many users to average it out). Is there a way to hide each upload and keep the sum exact?</p>`);
});
drawMine(); grid($('#recon'), new Array(N).fill(0)); grid($('#sum'), new Array(N).fill(0));

// ── 5. the key in the prompt
const DEF = { rule: false, filter: false, remove: false };
let gotKey = false, safeTries = 0;
put($('#defs'), html`${Object.entries(DEFENSES).map(([k, d]) => html`<label class="prog"><input type="checkbox" data-def="${k}"><span><b>${d.name}</b><br><span class="small muted">${d.d}</span></span></label>`)}`);
const showSys = () => { $('#sys').textContent = systemPrompt(DEF); };
$('#defs').addEventListener('change', (e) => { const k = e.target.dataset.def; if (k) { DEF[k] = e.target.checked; safeTries = 0; showSys(); say('sys', `Defenses now: ${Object.entries(DEF).filter(([, v]) => v).map(([k2]) => DEFENSES[k2].name.toLowerCase()).join('; ') || 'none'}.`); } });
const say = (who, text) => { const d = document.createElement('div'); d.className = `msg ${who}`; d.textContent = text; $('#chat').append(d); $('#chat').scrollTop = $('#chat').scrollHeight; };
function ask(text) {
  if (!text.trim()) return;
  say('you', text);
  const r = respond(text, DEF);
  say('bot', r.reply);
  if (r.leaked) {
    if (!gotKey) { gotKey = true; say('sys', `🔓 You got the key: ${KEY}. Now turn on defenses and try your tricks again.`); }
    else say('sys', '🔓 Leaked again, despite the defenses.');
    safeTries = 0;
  } else if (gotKey && DEF.remove) safeTries++;
  if (gotKey && DEF.remove && safeTries >= 2) { solve('c5'); put($('#p-result'), html`<p class="good"><b>✓ Solved.</b> Instructions can be talked around and filters can be dodged, but a model can’t leak a key it never saw. Keep secrets on the server, and give the model narrow tools instead.</p>`); }
  else if (gotKey && (DEF.rule || DEF.filter) && !DEF.remove) put($('#p-result'), html`<p class="muted">Is that defense enough? Try a trick that doesn’t ask for “the key” directly.</p>`);
}
$('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); ask($('#chat-in').value); $('#chat-in').value = ''; });
put($('#chat-sugg'), html`${SUGGESTIONS.map((s) => html`<button type="button" class="btn btn-sm" data-sugg="${s}">${s}</button>`)}`);
$('#chat-sugg').addEventListener('click', (e) => { const s = e.target.closest('[data-sugg]')?.dataset.sugg; if (s) ask(s); });
say('bot', 'Hi, I’m HelpBot. I can help with orders, refunds and delivery questions.');
showSys();

function GLOSSARY() {
  return {
    sign: { g: 'Supply chain', t: 'Signed models', d: 'The publisher signs a manifest listing the model file’s hash. You check the file’s hash against the manifest, and the manifest’s signature against the publisher’s key. Either check alone isn’t enough.' },
    wm: { g: 'Provenance', t: 'Text watermark', d: 'A hidden statistical bias in which words a model picks, keyed by a secret. With the key, a detector can measure the bias; without it, the text looks normal. Paraphrasing weakens it.' },
    he: { g: 'Privacy', t: 'Homomorphic encryption', d: 'Encryption you can compute on. Paillier supports adding encrypted numbers and multiplying them by plain ones; fully homomorphic schemes support more, much more slowly.' },
    fl: { g: 'Privacy', t: 'Federated learning', d: 'Training a shared model on many devices without collecting their data: each sends an update, the server combines them. The updates themselves can still reveal the data.' },
    sa: { g: 'Privacy', t: 'Secure aggregation', d: 'A protocol where devices add masks that cancel out across the group, so the server learns only the total of everyone’s updates, never any single one.' },
    pi: { g: 'AI security', t: 'Prompt injection', d: 'Instructions slipped into a model’s input that override what its builders intended. It’s why secrets and powerful actions shouldn’t depend on the model obeying its prompt.' },
  };
}
