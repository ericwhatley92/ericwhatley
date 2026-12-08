// crypto-break.js: the /crypto-break page. Break small RSA keys for real, extrapolate honestly, then
// turn the what-if dial and see which algorithms and systems would fall.
import { $, $$, html, toHTML } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { keygen, encryptText, decryptText, privateFromFactors, gnfsCoreYears } from './cryptobreak/rsa.js';
import { FAMILIES, ALGOS, CAPS, PRESETS, strength, verdict, SYSTEMS, systemStatus } from './cryptobreak/whatif.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };

put($('#lede'), html`Almost everything private online rests on a few math problems being too hard to solve. What happens if something gets good enough to solve them: a breakthrough in ${T('ai', 'AI-driven mathematics')}, or a large ${T('quantum', 'quantum computer')}? Break a key yourself, then turn the dial.`);
put($('#reality'), html`<b>What’s real today.</b> There’s no public evidence that AI can break modern encryption like AES, RSA or elliptic curves. AI does help find software bugs and guess passwords, and that’s a real near-term risk. The credible threat to the math is a large quantum computer, which would break RSA and elliptic curves. That’s why new ${T('pqc', 'post-quantum')} standards were published in 2024 and migration has begun. The rest of this page asks “what if” and labels its guesses.`);

// ── 1. break keys of growing size
const fmtTime = (s) => {
  if (s < 1e-3) return 'under a millisecond';
  if (s < 1) return `${Math.round(s * 1000)} ms`;
  if (s < 120) return `${s.toFixed(1)} seconds`;
  const y = s / 31_557_600;
  if (s < 7200) return `${Math.round(s / 60)} minutes`;
  if (s < 172800) return `${Math.round(s / 3600)} hours`;
  if (y < 2) return `${Math.round(s / 86400)} days`;
  if (y < 1e6) return `${Math.round(y).toLocaleString()} years`;
  if (y > 1.4e10) return `${(y / 1.4e10).toExponential(1).replace('e+', ' × 10^')} times the age of the universe`;
  return `${(y / 1e9).toFixed(1)} billion years`;
};
let worker = null, stopped = false;
function factor(n, limitMs) {
  return new Promise((resolve) => {
    worker?.terminate();
    // each attempt keeps its own worker, so a stale timer can't kill a newer attempt
    const w = new Worker('/js/cryptobreak/worker.js');
    worker = w;
    const t = setTimeout(() => { w.terminate(); if (worker === w) worker = null; resolve({ timeout: true }); }, limitMs);
    w.onmessage = (e) => { clearTimeout(t); if (worker === w) worker = null; w.terminate(); resolve(e.data); };
    w.postMessage({ id: 1, n: n.toString() });
  });
}
$('#go').addEventListener('click', async () => {
  stopped = false;
  $('#go').disabled = true; $('#stop').hidden = false;
  const rows = [], text = $('#msg').value || 'hello';
  let lastBroken = null;
  const draw = (running) => put($('#ladder'), html`<table class="benchtab"><tbody>${rows.map((r) => html`<tr><td class="mono">${r.bits}-bit key</td><td class="barcell"><span class="hbar ${r.timeout ? 'dead' : ''}" style="width:${r.timeout ? 100 : Math.max(1.5, Math.min(100, ((Math.log10(Math.max(r.ms, 0.1)) + 1) / 5) * 100))}%"></span></td><td class="mono">${r.timeout ? 'gave up' : fmtTime(r.ms / 1000)}</td></tr>`)}</tbody></table>${running ? html`<p class="small muted">Factoring a ${running}-bit key…</p>` : ''}`);
  for (const bits of [32, 48, 64, 80, 96, 104, 112, 120, 128, 136, 144]) {
    if (stopped) break;
    const key = keygen(bits), blocks = encryptText(text, key);
    draw(key.bits);
    const r = await factor(key.n, 8000);
    if (stopped) break;
    if (r.timeout) { rows.push({ bits: key.bits, timeout: true }); break; }
    rows.push({ bits: key.bits, ms: r.ms });
    const p = BigInt(r.p), d = privateFromFactors(key.n, key.e, p);
    lastBroken = { key, p, q: key.n / p, d, blocks, plain: decryptText(blocks, { n: key.n, d }) };
    showBroken(lastBroken);
  }
  draw(0);
  $('#go').disabled = false; $('#stop').hidden = true;
  showExtrap(rows);
});
$('#stop').addEventListener('click', () => { stopped = true; worker?.terminate(); worker = null; $('#go').disabled = false; $('#stop').hidden = true; });
function showBroken(b) {
  const short = (x) => { const s = x.toString(); return s.length > 36 ? `${s.slice(0, 18)}…${s.slice(-12)}` : s; };
  put($('#broken'), html`<div class="box broke"><p><b>Broken: a ${b.key.bits}-bit key.</b></p>
    <p class="small mono">public n = ${short(b.key.n)}<br>= ${short(b.p)} × ${short(b.q)}</p>
    <p class="small">The ciphertext was <span class="mono">${b.blocks.slice(0, 2).map((x) => short(x.c)).join(' ')}${b.blocks.length > 2 ? ' …' : ''}</span>. With the two primes, rebuilding the private key takes one line of math, and the message reads: <b>“${b.plain}”</b></p></div>`);
}
function showExtrap(rows) {
  const ok = rows.filter((r) => !r.timeout);
  const last = ok.at(-1);
  // Pollard's rho grows about 2x for every 4 bits: extrapolate from the largest key it broke
  const rho = (bits) => (last ? (last.ms / 1000) * 2 ** ((bits - last.bits) / 4) : null);
  const yr = 31_557_600;
  const real = [
    { label: 'Your browser, the same method, a 256-bit key', s: rho(256), note: 'extrapolated: doubling every 4 bits' },
    { label: 'Best known method, RSA-512', s: gnfsCoreYears(512) * yr, note: 'broken in 1999; today a few months on one computer' },
    { label: 'Best known method, RSA-768', s: gnfsCoreYears(768) * yr, note: 'factored in 2009 with about 2,000 computer-years of work' },
    { label: 'Best known method, RSA-2048', s: gnfsCoreYears(2048) * yr, note: 'what most of the web uses today' },
    { label: 'Best known method, RSA-4096', s: gnfsCoreYears(4096) * yr, note: '' },
  ];
  const max = 30;
  const w = (s) => Math.max(1, Math.min(100, ((Math.log10(Math.max(s, 1e-3)) + 3) / (max + 3)) * 100));
  put($('#extrap'), html`<h3 class="h3">Now scale it up</h3>
    <p class="small">${last ? html`Your browser broke a ${last.bits}-bit key in ${fmtTime(last.ms / 1000)}. Every extra 4 bits roughly doubles the work for this method.` : ''} Real keys are 2048 bits, and attackers use the far better number field sieve. Times are for one computer, on a log scale:</p>
    <table class="benchtab ext"><tbody>${real.filter((r) => r.s != null).map((r) => html`<tr><td>${r.label}<br><span class="small muted">${r.note}</span></td><td class="barcell"><span class="hbar" style="width:${w(r.s)}%"></span></td><td class="mono small">${fmtTime(r.s)}</td></tr>`)}
      <tr class="q"><td>A large quantum computer, RSA-2048<br><span class="small muted">published estimates: under a million error-prone qubits running for under a week. The biggest machines today have around a thousand qubits.</span></td><td class="barcell"><span class="hbar qbar" style="width:${w(5 * 86400)}%"></span></td><td class="mono small">days</td></tr>
      <tr class="q"><td>An AI breakthrough in the mathematics<br><span class="small muted">no evidence this exists. If it did, the dial below shows what follows.</span></td><td class="barcell"><span class="hbar unk"></span></td><td class="mono small">unknown</td></tr>
    </tbody></table>
    <p class="small muted">That gap, from milliseconds to longer than the universe has existed, is what RSA-2048’s security rests on. Nothing makes it smaller except a new kind of attack.</p>`);
}

// ── 2. the what-if dial
let C = { ...PRESETS.today.caps };
put($('#presets'), html`<span class="small muted">Scenario:</span>${Object.entries(PRESETS).map(([k, p]) => html`<button type="button" class="btn btn-sm" data-preset="${k}">${p.name}</button>`)}`);
function renderCaps() {
  put($('#caps'), html`${Object.entries(CAPS).map(([k, c]) => html`<div class="cap ${(k === 'bitsOff' ? C.bitsOff > 0 : C[k]) ? 'on' : ''}">
    ${k === 'bitsOff' ? html`<label class="knob2"><span><b>${c.name}</b>: <b class="mono">${C.bitsOff} bits</b></span><input type="range" id="bitsOff" min="0" max="64" step="4" value="${C.bitsOff}"></label>`
      : html`<label class="chk"><input type="checkbox" data-cap="${k}" ${C[k] ? 'checked' : ''}> <b>${c.name}</b></label>`}
    <p class="small muted">${c.d}</p><p class="small ${/^Already/.test(c.real) ? 'warn' : 'muted'}"><i>${c.real}</i></p></div>`)}`);
}
function renderDial() {
  const mig = $('#migrated').checked;
  put($('#algos'), html`<thead><tr><th>Algorithm</th><th>Security</th><th></th></tr></thead><tbody>${Object.entries(ALGOS).map(([id, a]) => {
    const b = strength(id, C), v = verdict(b);
    return html`<tr class="${v.level}"><td>${a.name}<br><span class="small muted">${FAMILIES[a.family]}</span></td><td class="mono">${b === a.bits ? `${a.bits}` : html`<s>${a.bits}</s> → ${b}`} bits</td><td><span class="chip ${v.level === 'safe' ? 'good' : v.level === 'weak' ? 'warn' : 'bad'}">${v.label}</span></td></tr>`;
  })}</tbody>`);
  put($('#systems'), html`${SYSTEMS.map((s) => {
    const st = systemStatus(s, C, mig);
    return html`<div class="sys ${st.level}">
      <div class="row" style="justify-content:space-between"><b>${s.icon} ${s.name}</b><span class="chip ${st.level === 'safe' ? 'good' : st.level === 'weak' ? 'warn' : 'bad'}">${st.level === 'safe' ? 'holds' : st.level === 'weak' ? 'at risk' : 'falls'}</span></div>
      <p class="small muted">Relies on ${st.algos.map((id) => ALGOS[id].name.split(' (')[0]).join(', ')}${mig && s.dual ? ' (updates carry both signatures; a forgery needs both)' : ''}${mig && s.stuck ? ' (can’t migrate without everyone agreeing)' : ''}.</p>
      ${st.level !== 'safe' ? html`<p class="small">${s.fall}</p><p class="small muted">Weakest link: ${C.bugs && s.bugs && st.bits === 70 ? 'old, bug-ridden implementations' : ALGOS[st.weakest].name}.</p>` : ''}
      ${st.pastExposed ? html`<p class="small bad">Migrating protects new messages, but everything recorded before the switch is still readable.</p>` : ''}
    </div>`;
  })}`);
  const falls = SYSTEMS.filter((s) => systemStatus(s, C, mig).level === 'broken').length;
  $('#systems').insertAdjacentHTML('afterbegin', toHTML(html`<p class="small"><b>${falls} of ${SYSTEMS.length}</b> systems fall in this scenario${mig ? ', after migrating' : ''}.</p>`));
}
$('#presets').addEventListener('click', (e) => { const k = e.target.closest('[data-preset]')?.dataset.preset; if (k) { C = { ...PRESETS[k].caps }; renderCaps(); renderDial(); $$('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.preset === k)); } });
$('#caps').addEventListener('input', (e) => {
  if (e.target.id === 'bitsOff') C.bitsOff = +e.target.value;
  else if (e.target.dataset.cap) C[e.target.dataset.cap] = e.target.checked;
  else return;
  $$('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  renderCaps(); renderDial();
  if (e.target.id === 'bitsOff') $('#bitsOff').focus();
});
$('#migrated').addEventListener('change', renderDial);
renderCaps(); renderDial();
$('[data-preset="today"]').setAttribute('aria-pressed', 'true');

// ── 3. harvest now, decrypt later (Mosca's inequality: x + y > z means trouble)
const EX = [['Chat messages', 1], ['Business plans', 5], ['Trade secrets', 15], ['Medical records', 30], ['State secrets', 50]];
put($('#hn-ex'), html`<span class="small muted">Examples:</span>${EX.map(([n, x]) => html`<button type="button" class="btn btn-sm" data-x="${x}">${n} (${x} yr)</button>`)}`);
$('#hn-ex').addEventListener('click', (e) => { const x = e.target.closest('[data-x]')?.dataset.x; if (x) { $('#x').value = x; mosca(); } });
function mosca() {
  const x = +$('#x').value, y = +$('#y').value, z = +$('#z').value;
  $('#v-x').textContent = `${x} year${x > 1 ? 's' : ''}`; $('#v-y').textContent = `${y} year${y > 1 ? 's' : ''}`; $('#v-z').textContent = `${z} year${z > 1 ? 's' : ''}`;
  const now = new Date().getFullYear(), end = Math.max(x + y, z) + 2, pct = (v) => `${(v / end) * 100}%`, exposed = x + y - z;
  put($('#mosca'), html`<div class="tl">
      <div class="tl-row"><span class="tl-lbl small">Still migrating: new data uses old cryptography</span><span class="tl-bar mig" style="left:0;width:${pct(y)}"></span></div>
      <div class="tl-row"><span class="tl-lbl small">The last data sent the old way must stay secret until</span><span class="tl-bar sec" style="left:${pct(0)};width:${pct(x + y)}"></span></div>
      <div class="tl-row"><span class="tl-lbl small">Cryptography breaks</span><span class="tl-mark" style="left:${pct(z)}"></span></div>
      <div class="tl-axis small mono"><span>${now}</span><span style="left:${pct(z)}">${now + z}</span><span style="right:0">${now + end}</span></div>
    </div>
    ${exposed > 0
      ? html`<p class="bad"><b>Exposed for ${exposed} year${exposed > 1 ? 's' : ''}.</b> Data sent before your migration finishes is recorded today and becomes readable in ${now + z}, while it still matters. The only fixes: start migrating sooner, migrate faster, or keep less of it.</p>`
      : exposed === 0 ? html`<p class="warn"><b>Right on the edge.</b> The last data sent the old way stops mattering the same year the break arrives. Any delay to your migration, or a break a year early, and some of it is exposed.</p>`
      : html`<p class="good"><b>Safe, with ${-exposed} year${-exposed === 1 ? '' : 's'} to spare.</b> Everything you send the old way expires before the break.</p>`}
    <p class="small muted">This is ${T('mosca', 'Mosca’s inequality')}: if how long data must stay secret, plus how long migration takes, is more than the years left before a break, you’re already too late for some of it.</p>`);
}
['x', 'y', 'z'].forEach((id) => $(`#${id}`).addEventListener('input', mosca));
mosca();

function GLOSSARY() {
  return {
    ai: { g: 'Threats', t: 'AI and cryptanalysis', d: 'Using machine learning to find weaknesses in ciphers or their implementations. So far it helps find software bugs and side channels; there’s no public sign it has broken a modern algorithm.' },
    quantum: { g: 'Threats', t: 'Quantum computer (Shor’s algorithm)', d: 'A large, error-corrected quantum computer could factor numbers and solve discrete logs quickly, breaking RSA, Diffie-Hellman and elliptic-curve cryptography. Symmetric ciphers and hashes are only modestly affected.' },
    pqc: { g: 'Defenses', t: 'Post-quantum cryptography', d: 'New public-key algorithms based on problems believed hard even for quantum computers. NIST published the first standards in 2024: ML-KEM for key exchange, and ML-DSA and SLH-DSA for signatures.' },
    bits: { g: 'Basics', t: 'Bits of security', d: 'A measure of attack cost: 128 bits means about 2^128 operations. Each bit doubles it. Around 80 bits is within reach of nation states; 112 or more is considered safe for decades.' },
    mosca: { g: 'Defenses', t: 'Mosca’s inequality', d: 'If x (how long your data must stay secret) plus y (how long it takes to migrate) is greater than z (years until a break), you have a problem now. Proposed by Michele Mosca.' },
    hndl: { g: 'Threats', t: 'Harvest now, decrypt later', d: 'Recording encrypted traffic today in the expectation of decrypting it once the cryptography is broken. It makes long-lived secrets urgent.' },
    agility: { g: 'Defenses', t: 'Crypto agility', d: 'Designing systems so algorithms can be swapped by configuration. The last big migrations (away from SHA-1, from 1024-bit RSA) took a decade partly because algorithms were hard-coded.' },
  };
}
