// crypto.js: the cryptography playground. Five independent demos, all using the browser's own
// WebCrypto (SHA-256, ECDSA P-256, AES-CBC/GCM). Keys are generated per visit and never leave the page.
import { $, html, toHTML, store, markEgg } from './utils.js';
import { enc, toHex, sha256, themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { GLOSSARY } from './crypto-glossary.js';

const { T } = learning(GLOSSARY);
const subtle = crypto.subtle;
const put = (el, markup) => { el.innerHTML = toHTML(markup); };
const concat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
const short = (hex, n = 8) => hex.slice(0, n);
themeToggle($('#theme'));

// ═══════════════════════════ 1. hashing: the avalanche effect ═══════════════════════════
{
  const sec = $('#hashing');
  put(sec, html`
    <h2 id="h-hash"><span class="num mono">01</span>One bit, half the hash</h2>
    <p class="sub">A ${T('hash', 'hash function')} turns any input into a fixed-size fingerprint. ${T('sha256')} gives 256 bits. Change a single bit of the input and roughly half of those 256 bits flip. That’s the ${T('avalanche')}.</p>
    <div class="grid2">
      <div class="stack">
        <label class="f">Input<input class="t" id="h-in" value="ericwhatley.com" spellcheck="false" autocomplete="off"></label>
        <div class="box stack"><span class="small muted">SHA-256 of the input</span><span class="hex" id="h-out"></span></div>
        <div class="row"><button type="button" class="btn primary" id="h-flip">Flip one bit</button><button type="button" class="btn" id="h-undo" hidden>Undo</button></div>
      </div>
      <div class="stack" id="h-cmp"><p class="muted small">Press <b>Flip one bit</b> to change one bit of one character, then compare the two hashes.</p></div>
    </div>
    <div class="take"><b>What to take away</b><ul>
      <li>Same input, same hash, every time. That’s how downloads, git commits and software signatures are checked.</li>
      <li>Nearly identical inputs give unrelated hashes. Looking at two hashes tells you nothing about how close the inputs were.</li>
      <li>You can’t run it backwards (${T('preimage')}), and nobody can find two inputs with the same SHA-256 (${T('collision', 'a collision')}).</li>
      <li>Don’t store passwords with SHA-256. It’s built to be fast, and fast is the attacker’s friend. Use ${T('pwhash', 'a slow password hash')}.</li>
    </ul></div>`);

  const input = $('#h-in');
  let flipAt = null;
  const eligible = (s) => [...s].map((c, i) => [c.charCodeAt(0), i]).filter(([c]) => c >= 0x20 && c <= 0x7d).map(([, i]) => i);
  const bin = (c) => c.toString(2).padStart(8, '0');
  const bits = (bytes) => [...bytes].flatMap((b) => [7, 6, 5, 4, 3, 2, 1, 0].map((k) => (b >> k) & 1));

  async function update() {
    const s = input.value, h1 = await sha256(s);
    $('#h-out').textContent = toHex(h1);
    $('#h-undo').hidden = flipAt == null;
    if (flipAt == null) return;
    const ok = eligible(s);
    if (!ok.length) { put($('#h-cmp'), html`<p class="muted small">Type some plain letters or digits first.</p>`); return; }
    if (!ok.includes(flipAt)) flipAt = ok[Math.floor(Math.random() * ok.length)];
    const c = s.charCodeAt(flipAt), c2 = c ^ 1, s2 = s.slice(0, flipAt) + String.fromCharCode(c2) + s.slice(flipAt + 1);
    const h2 = await sha256(s2), hx1 = toHex(h1), hx2 = toHex(h2);
    const b1 = bits(h1), b2 = bits(h2), diff = b1.filter((b, i) => b !== b2[i]).length;
    const mark = (str) => html`${str.slice(0, flipAt)}<mark class="flip">${str[flipAt]}</mark>${str.slice(flipAt + 1)}`;
    put($('#h-cmp'), html`
      <div class="box stack">
        <span class="small muted">Flipped the last bit of character ${flipAt + 1}: <span class="mono">“${String.fromCharCode(c)}” ${bin(c)} → “${String.fromCharCode(c2)}” ${bin(c2)}</span></span>
        <span class="mono">${mark(s)}</span><span class="mono">${mark(s2)}</span>
      </div>
      <div class="box stack"><span class="small muted">SHA-256 of the changed input (changed hex digits highlighted)</span>
        <span class="hex">${[...hx2].map((ch, i) => ch === hx1[i] ? ch : html`<span class="d">${ch}</span>`)}</span></div>
      <div class="stack" style="gap:6px">
        <span><b>${diff}</b> of 256 output bits changed <span class="muted">(${Math.round(diff / 2.56)}%)</span></span>
        <div class="meter" aria-hidden="true"><span style="width:${(diff / 256) * 100}%"></span></div>
        <div class="bits" role="img" aria-label="${diff} of 256 bits differ">${b2.map((b, i) => html`<i class="${b !== b1[i] ? 'diff' : b ? 'on' : ''}"></i>`)}</div>
        <span class="small muted">Each square is one bit of the new hash. Orange ones differ from the original. Flip again: it’s always about half.</span>
      </div>`);
  }
  input.addEventListener('input', update);
  $('#h-flip').addEventListener('click', () => {
    const ok = eligible(input.value).filter((i) => i !== flipAt);
    flipAt = ok.length ? ok[Math.floor(Math.random() * ok.length)] : flipAt ?? 0;
    update();
  });
  $('#h-undo').addEventListener('click', () => { flipAt = null; put($('#h-cmp'), html`<p class="muted small">Press <b>Flip one bit</b> to change one bit of one character, then compare the two hashes.</p>`); update(); });
  update();
}

// ═══════════════════════════ 2. signatures ═══════════════════════════
{
  const sec = $('#signatures');
  const ALG = { name: 'ECDSA', hash: 'SHA-256' };
  put(sec, html`
    <h2 id="h-sig"><span class="num mono">02</span>Sign, tamper, verify</h2>
    <p class="sub">Alice has a ${T('keypair', 'key pair')}. She signs a message with her private key; anyone with her public key can check the ${T('signature')}. Then try to get a changed message past the verifier.</p>
    <div class="grid2">
      <div class="stack">
        <label class="f">Message<textarea class="t" id="s-msg" spellcheck="false">Pay Acme Corp $500.00 for invoice #1042.</textarea></label>
        <div class="row"><button type="button" class="btn primary" id="s-sign">✍ Sign as Alice</button></div>
        <div class="box stack"><span class="small muted">Alice’s public key <span class="mono">(${T('ecdsa', 'ECDSA P-256')}, SHA-256 fingerprint)</span></span><span class="hex" id="s-pub">generating…</span></div>
        <div class="box stack"><span class="small muted">Signature <span id="s-meta"></span></span><span class="hex" id="s-sig">not signed yet</span></div>
      </div>
      <div class="stack">
        <div class="box stack" aria-live="polite"><span class="small muted">Verifier, holding only Alice’s public key</span><div class="status" id="s-status"></div><span class="small" id="s-why"></span></div>
        <div class="stack" style="gap:6px"><span class="small muted">Try to fool it:</span>
          <div class="row">
            <button type="button" class="btn btn-sm" data-atk="amount">Change $500 to $900</button>
            <button type="button" class="btn btn-sm" data-atk="sigbit">Flip one bit of the signature</button>
            <button type="button" class="btn btn-sm" data-atk="mallory">Verify with Mallory’s key</button>
            <button type="button" class="btn btn-sm" data-atk="reset">Reset</button>
          </div>
          <span class="small muted">Or just edit the message. Verification reruns on every keystroke.</span>
        </div>
      </div>
    </div>
    <div class="take"><b>What to take away</b><ul>
      <li>A signature covers the exact bytes. One changed character, one flipped bit, or the wrong key, and verification fails.</li>
      <li>This is how software updates, git tags, container images and TLS certificates prove where they came from.</li>
      <li>Signing proves who and unchanged. It doesn’t hide anything: the message is still readable (${T('integrity', 'integrity, not secrecy')}).</li>
    </ul></div>`);

  const msg = $('#s-msg');
  let alice, mallory, sig = null, signedMsg = '', flipped = -1, useMallory = false, signs = 0;
  async function verify() {
    const st = $('#s-status'), why = $('#s-why');
    if (!sig) { st.textContent = '—'; st.className = 'status muted'; why.textContent = 'Nothing to verify yet. Sign the message first.'; return; }
    const ok = await subtle.verify(ALG, (useMallory ? mallory : alice).publicKey, sig, enc.encode(msg.value));
    st.textContent = ok ? '✓ Valid signature' : '✗ Invalid signature';
    st.className = `status ${ok ? 'good' : 'bad'}`;
    const reasons = [];
    if (msg.value !== signedMsg) reasons.push('the message changed after Alice signed it');
    if (flipped >= 0) reasons.push('the signature itself was altered');
    if (useMallory) reasons.push('this public key isn’t the one that made the signature (it’s Mallory’s)');
    why.textContent = ok ? 'Alice’s key signed exactly these bytes. Nothing changed in transit.' : `Rejected, because ${reasons.join(', and ') || 'it doesn’t match'}.`;
  }
  function showSig() {
    const hex = toHex(sig);
    put($('#s-sig'), html`${[...hex].map((ch, i) => (flipped >= 0 && Math.floor(i / 2) === flipped ? html`<span class="d">${ch}</span>` : ch))}`);
    $('#s-meta').textContent = `(${sig.length} bytes${signs > 1 ? '. Different from last time: ECDSA uses a fresh random number for every signature, and both are valid' : ''})`;
  }
  async function sign() {
    if (!alice) return;
    sig = new Uint8Array(await subtle.sign(ALG, alice.privateKey, enc.encode(msg.value)));
    signedMsg = msg.value; flipped = -1; useMallory = false; signs++;
    showSig(); verify();
  }
  $('#s-sign').addEventListener('click', sign);
  msg.addEventListener('input', verify);
  sec.addEventListener('click', (e) => {
    const atk = e.target.closest('[data-atk]')?.dataset.atk; if (!atk) return;
    if (atk === 'reset') { msg.value = 'Pay Acme Corp $500.00 for invoice #1042.'; return sign(); }
    if (!sig) { $('#s-why').textContent = 'Sign the message first, then try to break it.'; return; }
    if (atk === 'amount') msg.value = msg.value.includes('$500') ? msg.value.replace('$500', '$900') : msg.value.replace(/\d/, (d) => String((+d + 4) % 10));
    if (atk === 'sigbit') { flipped = Math.floor(Math.random() * sig.length); sig = sig.slice(); sig[flipped] ^= 1; showSig(); }
    if (atk === 'mallory') useMallory = !useMallory;
    verify();
  });
  (async () => {
    [alice, mallory] = await Promise.all([0, 1].map(() => subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])));
    const raw = new Uint8Array(await subtle.exportKey('raw', alice.publicKey));
    $('#s-pub').textContent = toHex(await sha256(raw)).match(/.{4}/g).slice(0, 8).join(':');
    verify();
  })();
}

// ═══════════════════════════ 3. Merkle trees ═══════════════════════════
{
  const sec = $('#merkle');
  const LEAVES = ['bootloader.bin v2.1', 'kernel.img v6.6.12', 'flight-sw.bin v4.0.3', 'config.yaml rev 88', 'sbom.json CycloneDX 1.6', 'provenance.json SLSA L3', 'README.md', 'LICENSE Apache-2.0'];
  put(sec, html`
    <h2 id="h-merkle"><span class="num mono">03</span>Merkle trees</h2>
    <p class="sub">A software release has eight files. Hash each one, then hash each pair of hashes, and keep going until one hash is left: the ${T('root', 'Merkle root')}. Publish that one hash and you’ve committed to all eight files. Edit any file below and watch the change climb the ${T('merkle', 'tree')}.</p>
    <div class="tree" id="m-tree" aria-live="polite"></div>
    <div class="leaves">${LEAVES.map((v, i) => html`<div class="leaf"><b>L${i}</b><input class="t" data-leaf="${i}" value="${v}" spellcheck="false" aria-label="File ${i}"><button type="button" class="btn btn-sm" data-prove="${i}">prove</button></div>`)}</div>
    <div class="box" id="m-proof" style="margin-top:12px"></div>
    <div class="take"><b>What to take away</b><ul>
      <li>Change any record and the root changes. One small hash vouches for everything under it.</li>
      <li>An ${T('proof')} needs only the sibling hashes on the way up: 3 for 8 records, about 20 for a million. That’s why Certificate Transparency logs, git and blockchains use these trees.</li>
      <li>Leaves and inner nodes are hashed with different prefixes (${T('domainsep', 'domain separation')}) so a leaf can’t be passed off as a node.</li>
    </ul></div>`);

  let levels = null, prev = null, proving = null;
  async function compute() {
    const leaves = [...sec.querySelectorAll('[data-leaf]')].map((el) => el.value);
    const lv = [await Promise.all(leaves.map((t) => sha256(concat(Uint8Array.of(0), enc.encode(t)))))];
    while (lv.at(-1).length > 1) {
      const up = lv.at(-1), next = [];
      for (let i = 0; i < up.length; i += 2) next.push(await sha256(concat(Uint8Array.of(1), up[i], up[i + 1])));
      lv.push(next);
    }
    prev = levels; levels = lv.map((row) => row.map(toHex));
    leafText = leaves;
    render();
  }
  let leafText = [];
  function label(L, i) { return L === 3 ? 'root' : L === 0 ? `L${i}` : `${i * 2 ** L}–${(i + 1) * 2 ** L - 1}`; }
  function render() {
    const onPath = (L, i) => proving != null && i === proving >> L;
    const isSib = (L, i) => proving != null && L < 3 && i === ((proving >> L) ^ 1);
    put($('#m-tree'), html`${[3, 2, 1, 0].map((L) => levels[L].map((h, i) => html`
      <div class="node ${L === 3 ? 'root' : ''} ${prev && prev[L][i] !== h ? 'changed' : ''} ${onPath(L, i) ? 'path' : ''} ${isSib(L, i) ? 'sib' : ''}" style="grid-column: span ${2 ** L}" title="${h}">
        <small>${label(L, i)}</small>${short(h, L === 3 ? 16 : 6)}</div>`))}`);
    if (proving == null) {
      put($('#m-proof'), html`<span class="small muted">Press <b>prove</b> on any file to see its inclusion proof: the few hashes someone needs to confirm that file is in the release, when all they have is the root.</span>`);
      return;
    }
    const steps = [];
    let cur = levels[0][proving];
    steps.push(html`<li>Hash the file: H(0x00 ‖ “${leafText[proving]}”) = <span class="mono">${short(cur)}</span></li>`);
    for (let L = 0; L < 3; L++) {
      const idx = proving >> L, sib = levels[L][idx ^ 1], parent = levels[L + 1][idx >> 1];
      steps.push(html`<li>Combine with sibling <span class="mono warn">${short(sib)}</span> (${label(L, idx ^ 1)}) on the ${idx % 2 ? 'left' : 'right'}: H(0x01 ‖ left ‖ right) = <span class="mono">${short(parent)}</span></li>`);
      cur = parent;
    }
    put($('#m-proof'), html`<b>Inclusion proof for L${proving}</b> <span class="small muted">(blue = the path, orange = the 3 hashes the proof provides)</span>
      <ol class="proof-steps">${steps}<li class="good">Matches the published root <span class="mono">${short(levels[3][0], 16)}</span>. L${proving} is in the release. ✓</li></ol>
      <span class="small muted">The verifier never saw the other seven files. Three hashes were enough.</span>`);
  }
  sec.addEventListener('input', (e) => { if (e.target.matches('[data-leaf]')) compute(); });
  sec.addEventListener('click', (e) => {
    const b = e.target.closest('[data-prove]'); if (!b) return;
    proving = proving === +b.dataset.prove ? null : +b.dataset.prove;
    sec.querySelectorAll('[data-prove]').forEach((x) => x.classList.toggle('primary', +x.dataset.prove === proving));
    prev = levels; render();
  });
  compute();
}

// ═══════════════════════════ 4. certificate chains ═══════════════════════════
{
  const sec = $('#certs');
  const HOST = 'shop.example', WRONG = 'checkout.example.org';
  const BREAKS = [
    ['expired', 'Let it expire'],
    ['host', 'Visit a different name'],
    ['self', 'Self-sign the leaf'],
    ['nointer', 'Forget to send the intermediate'],
    ['root', 'Remove the root from the trust store'],
    ['tamper', 'Edit the leaf after signing'],
    ['revoked', 'Revoke it (key leaked)'],
  ];
  const day = 864e5, iso = (d) => new Date(d).toISOString().slice(0, 10), now = Date.now();
  const broken = new Set();
  let proceeded = false;
  const seen = new Set(store.get('crypto:codes', []));

  put(sec, html`
    <h2 id="h-certs"><span class="num mono">04</span>Why your browser shows a padlock</h2>
    <p class="sub">Before a browser shows the padlock, it checks a ${T('chain', 'chain of trust')}: the site’s ${T('cert', 'certificate')} is signed by an ${T('intermediate', 'intermediate CA')}, which is signed by a root that’s already in your ${T('rootstore', 'trust store')}. Break the chain one way at a time and see which error you get.</p>
    <div class="breakers" role="group" aria-label="Ways to break the chain">${BREAKS.map(([id, label]) => html`<button type="button" class="btn btn-sm" data-break="${id}" aria-pressed="false">${label}</button>`)}<button type="button" class="btn btn-sm" data-break="fix">Fix everything</button></div>
    <div id="c-view" style="margin-top:14px"></div>
    <div class="take"><b>What to take away</b><ul>
      <li>The padlock means the whole chain checked out: signatures, dates, revocation and the ${T('san', 'name')}. It says nothing about whether the site is honest.</li>
      <li>Most real-world certificate errors are boring: an expired certificate, a missing intermediate, or the wrong name. Automate renewal and test the full chain.</li>
      <li>Clicking through a warning creates a ${T('exception', 'certificate exception')} the browser remembers, which is why “Not secure” can outlive the problem.</li>
    </ul></div>`);

  function validate() {
    const steps = [], fail = (title, why, code) => steps.push({ ok: false, title, why, code }), pass = (title, why) => steps.push({ ok: true, title, why });
    if (broken.has('self')) fail('Build a chain to a trusted root', 'The leaf is signed by itself. Nobody else vouches for it.', 'ERR_CERT_AUTHORITY_INVALID');
    else if (broken.has('nointer')) fail('Build a chain to a trusted root', 'The server sent only its own certificate. Without the intermediate, there’s no link to a root.', 'ERR_CERT_AUTHORITY_INVALID');
    else if (broken.has('root')) fail('Build a chain to a trusted root', 'The chain ends at Example Root CA, which isn’t in your trust store.', 'ERR_CERT_AUTHORITY_INVALID');
    else pass('Build a chain to a trusted root', `${HOST} ← Example Issuing CA 2 ← Example Root CA (trusted)`);
    if (broken.has('tamper')) fail('Check every signature', 'The leaf’s contents changed after the CA signed them, so the signature no longer matches.', 'ERR_CERT_INVALID');
    else pass('Check every signature', 'Each certificate’s signature verifies with its issuer’s public key.');
    if (broken.has('expired')) fail('Check the dates', `The leaf expired on ${iso(now - 2 * day)}.`, 'ERR_CERT_DATE_INVALID');
    else pass('Check the dates', 'Every certificate is inside its validity period.');
    if (broken.has('revoked')) fail('Check revocation', 'The CA revoked the leaf. Reason: key compromise.', 'ERR_CERT_REVOKED');
    else pass('Check revocation', 'Not revoked.');
    const host = broken.has('host') ? WRONG : HOST;
    if (broken.has('host')) fail('Match the name', `You asked for ${WRONG}. The certificate only covers ${HOST} and www.${HOST}.`, 'ERR_CERT_COMMON_NAME_INVALID');
    else pass('Match the name', `${HOST} is listed in the certificate’s names.`);
    return { steps, host, error: steps.find((s) => !s.ok) };
  }

  function card(title, rows, cls = '') {
    return html`<div class="certcard ${cls}"><h4>${title}</h4>${rows.map(([k, v, bad]) => html`<span><span class="k">${k}:</span> <span class="${bad ? 'x' : ''}">${v}</span></span>`)}</div>`;
  }

  function render() {
    const { steps, host, error } = validate();
    steps.forEach((s) => s.ok || seen.add(s.code));
    store.set('crypto:codes', [...seen]);
    const egg = seen.size >= 3 && markEgg('trust');
    const lock = error && !proceeded ? html`<span class="lock bad">⚠</span>`
      : error || proceeded ? html`<span class="lock bad">⚠ Not secure</span>` : html`<span class="lock good">🔒</span>`;
    const page = error && !proceeded
      ? html`<div class="interstitial"><h3>Your connection is not private</h3>
          <p style="margin:0 0 8px">Attackers might be trying to steal your information from <b>${host}</b>.</p>
          <p class="code" style="margin:0 0 12px">NET::${error.code}</p>
          <div class="row"><button type="button" class="btn primary" data-break="fix">Back to safety</button><button type="button" class="btn btn-sm" id="c-proceed">Proceed to ${host} (unsafe)</button></div></div>`
      : html`<p style="margin:0 0 6px"><b>Welcome to Shop Example.</b> <span class="muted">A made-up store.</span></p>
          ${proceeded ? html`<p class="small warn" style="margin:0 0 8px">You clicked through a warning, so the browser remembers an exception for this site and keeps saying “Not secure”, even after the certificate is fixed. In Chrome that lasts until you fully quit and reopen the browser.</p>
            <button type="button" class="btn btn-sm" id="c-restart">Quit and reopen the browser</button>`
            : html`<p class="small good" style="margin:0">Chain verified. That’s all the padlock promises.</p>`}`;
    put($('#c-view'), html`
      <div class="browser"><div class="addr">${lock}<span>https://${host}/</span></div><div class="viewport">${page}</div></div>
      <ul class="steps">${steps.map((s) => html`<li><span class="${s.ok ? 'good' : 'bad'}">${s.ok ? '✓' : '✗'}</span><span><b>${s.title}.</b> <span class="muted">${s.why}</span>${s.ok ? '' : html` <span class="code">NET::${s.code}</span>`}</span></li>`)}</ul>
      <div class="chain">
        ${card('Root: Example Root CA', [['Issued by', 'itself (normal for a root)'], ['Valid', '2015 to 2040'], ['In your trust store', broken.has('root') ? '✗ no' : 'yes', broken.has('root')]], broken.has('root') ? 'broken' : '')}
        ${card('Intermediate: Example Issuing CA 2', [['Issued by', 'Example Root CA'], ['Valid', '2023 to 2033'], ['Can sign certificates', 'yes (CA:true)'], ['Sent by the server', broken.has('nointer') || broken.has('self') ? '✗ no' : 'yes', broken.has('nointer')]], broken.has('nointer') || broken.has('self') ? 'gone' : '')}
        ${card(`Leaf: ${HOST}`, [
          ['Names', broken.has('tamper') ? `${HOST}, www.${HOST}, login.evil.example (added after signing)` : `${HOST}, www.${HOST}`, broken.has('tamper')],
          ['Issued by', broken.has('self') ? `${HOST} (itself)` : 'Example Issuing CA 2', broken.has('self')],
          ['Valid', broken.has('expired') ? `${iso(now - 92 * day)} to ${iso(now - 2 * day)}` : `${iso(now - 60 * day)} to ${iso(now + 30 * day)}`, broken.has('expired')],
          ['Status', broken.has('revoked') ? 'revoked: key compromise' : 'good', broken.has('revoked')],
        ], ['self', 'expired', 'tamper', 'revoked', 'host'].some((b) => broken.has(b)) ? 'broken' : '')}
      </div>
      <p class="found-codes">Different errors you’ve caused: <b>${seen.size}</b> of 5${egg ? html` · <span class="good">🥚 Easter egg found: <b>Trust anchor</b></span>` : seen.size >= 3 ? ' · nicely done' : ''}</p>`);
    sec.querySelectorAll('[data-break]').forEach((b) => b.dataset.break !== 'fix' && b.setAttribute('aria-pressed', broken.has(b.dataset.break)));
  }
  sec.addEventListener('click', (e) => {
    if (e.target.closest('#c-proceed')) { proceeded = true; return render(); }
    if (e.target.closest('#c-restart')) { proceeded = false; return render(); }
    const id = e.target.closest('[data-break]')?.dataset.break; if (!id) return;
    if (id === 'fix') broken.clear();
    else broken.has(id) ? broken.delete(id) : broken.add(id);
    render();
  });
  render();
}

// ═══════════════════════════ 5. encryption: ECB and nonce reuse ═══════════════════════════
{
  const sec = $('#encryption');
  const SIZE = 128;
  const P1 = 'Order 7731 approved. Ship to the Huntsville warehouse by Friday, 9 a.m.';
  const P2 = 'Wire $48,000 to account 8812-4471 before the auditors arrive.';
  put(sec, html`
    <h2 id="h-enc"><span class="num mono">05</span>Encryption: the mode matters</h2>
    <p class="sub">${T('aes', 'AES')} itself is fine. Almost every real failure comes from how it’s used. Two classic mistakes.</p>
    <h3>Mistake 1: ECB mode</h3>
    <p class="muted" style="max-width:760px">${T('ecb', 'ECB mode')} encrypts every 16-byte block on its own with the same key. Same block in, same block out. In this picture every block is 4 pixels, and flat areas repeat, so the shape survives encryption. ${T('gcm', 'AES-GCM')} turns the same image into noise.</p>
    <div class="pics">
      <figure><canvas id="e-orig" width="${SIZE}" height="${SIZE}" role="img" aria-label="The original image: a shield with a padlock"></canvas><figcaption><b>Original</b> · ${SIZE * SIZE * 4} bytes</figcaption></figure>
      <figure><canvas id="e-ecb" width="${SIZE}" height="${SIZE}" role="img" aria-label="The image encrypted with ECB: the shield outline is still visible"></canvas><figcaption><b>AES-ECB</b> · <span id="e-ecb-n">encrypting…</span></figcaption></figure>
      <figure><canvas id="e-gcm" width="${SIZE}" height="${SIZE}" role="img" aria-label="The image encrypted with GCM: random noise"></canvas><figcaption><b>AES-GCM</b> · looks like noise, as it should</figcaption></figure>
    </div>
    <div class="row" style="margin-top:10px"><button type="button" class="btn btn-sm" id="e-again">Encrypt again with a new key</button></div>

    <h3 style="margin-top:26px">Mistake 2: reusing a nonce</h3>
    <p class="muted" style="max-width:760px">GCM makes a ${T('keystream', 'keystream')} from the key and a ${T('nonce', 'nonce')}, then ${T('xor', 'XORs')} it with your message. Encrypt two messages with the same key and the same nonce, and the keystreams cancel out: C1 ⊕ C2 = P1 ⊕ P2. If an attacker can guess one message, they get the other. No key needed.</p>
    <div class="grid2">
      <div class="stack">
        <label class="f">Message 1, which the attacker can guess (a routine format)<textarea class="t" id="e-p1" spellcheck="false">${P1}</textarea></label>
        <label class="f">Message 2, the secret<textarea class="t" id="e-p2" spellcheck="false">${P2}</textarea></label>
        <div class="row"><button type="button" class="btn" id="e-reuse" aria-pressed="true">Same nonce for both: ON</button></div>
      </div>
      <div class="box stack" aria-live="polite">
        <span class="small muted">What the attacker sees: two ciphertexts (${T('tag', 'tags')} removed)</span>
        <span class="hex" id="e-c1"></span><span class="hex" id="e-c2"></span>
        <span class="small muted">C1 ⊕ C2, then ⊕ the guessed message 1:</span>
        <span class="mono" id="e-rec" style="word-break:break-word"></span>
        <span class="small" id="e-verdict"></span>
      </div>
    </div>
    <div class="take"><b>What to take away</b><ul>
      <li>Never use ECB for real data. If a library defaults to it, that’s a finding.</li>
      <li>With GCM or CTR, a nonce must never repeat under the same key. Use a counter, or 96 random bits per message, and rotate keys long before either runs out.</li>
      <li>Prefer authenticated modes like GCM: the tag makes tampering fail loudly instead of quietly.</li>
    </ul></div>`);

  // an original test image: big flat areas so ECB's pattern leak is obvious
  function draw(ctx) {
    ctx.fillStyle = '#0f2a1f'; ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = '#ffb454';
    for (let y = 0; y < SIZE; y += 32) ctx.fillRect(0, y, SIZE, 8);
    ctx.fillStyle = '#4ef0a0';
    ctx.beginPath(); ctx.moveTo(64, 10); ctx.lineTo(112, 28); ctx.lineTo(108, 76); ctx.quadraticCurveTo(96, 106, 64, 120); ctx.quadraticCurveTo(32, 106, 20, 76); ctx.lineTo(16, 28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0a0e0c'; ctx.fillRect(42, 58, 44, 36);
    ctx.lineWidth = 8; ctx.strokeStyle = '#0a0e0c'; ctx.beginPath(); ctx.arc(64, 58, 14, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#4ef0a0'; ctx.fillRect(60, 68, 8, 16);
  }
  const paint = (canvas, bytes) => {
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(SIZE, SIZE);
    img.data.set(bytes); for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;   // keep it visible: force alpha
    ctx.putImageData(img, 0, 0);
  };
  async function ecb(key, bytes) {
    // WebCrypto has no ECB (on purpose). One-block AES-CBC with a zero IV is exactly AES on that block.
    const iv = new Uint8Array(16), out = new Uint8Array(bytes.length), cache = new Map();
    for (let o = 0; o < bytes.length; o += 16) {
      const blk = bytes.subarray(o, o + 16), k = toHex(blk);
      if (!cache.has(k)) cache.set(k, subtle.encrypt({ name: 'AES-CBC', iv }, key, blk).then((c) => new Uint8Array(c, 0, 16)));
    }
    for (let o = 0; o < bytes.length; o += 16) out.set(await cache.get(toHex(bytes.subarray(o, o + 16))), o);
    return { out, distinct: cache.size, blocks: bytes.length / 16 };
  }
  async function pictures() {
    $('#e-ecb-n').textContent = 'encrypting…';
    const octx = $('#e-orig').getContext('2d'); draw(octx);
    const bytes = new Uint8Array(octx.getImageData(0, 0, SIZE, SIZE).data);
    const [kc, kg] = await Promise.all([subtle.generateKey({ name: 'AES-CBC', length: 128 }, false, ['encrypt']), subtle.generateKey({ name: 'AES-GCM', length: 128 }, false, ['encrypt'])]);
    const { out, distinct, blocks } = await ecb(kc, bytes);
    paint($('#e-ecb'), out);
    $('#e-ecb-n').textContent = `${blocks.toLocaleString()} blocks, only ${distinct.toLocaleString()} different`;
    const g = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: crypto.getRandomValues(new Uint8Array(12)) }, kg, bytes));
    paint($('#e-gcm'), g.subarray(0, bytes.length));
  }
  $('#e-again').addEventListener('click', pictures);
  pictures();

  let key, reuse = true;
  const printable = (b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '·');
  const hexShort = (u8) => { const h = toHex(u8.subarray(0, 40)); return h + (u8.length > 40 ? '…' : ''); };
  async function nonces() {
    key ??= await subtle.generateKey({ name: 'AES-GCM', length: 128 }, false, ['encrypt']);
    const p1 = enc.encode($('#e-p1').value), p2 = enc.encode($('#e-p2').value);
    const n1 = crypto.getRandomValues(new Uint8Array(12)), n2 = reuse ? n1 : crypto.getRandomValues(new Uint8Array(12));
    const c1 = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: n1 }, key, p1)).subarray(0, p1.length);
    const c2 = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: n2 }, key, p2)).subarray(0, p2.length);
    const n = Math.min(c1.length, c2.length), rec = new Uint8Array(n);
    for (let i = 0; i < n; i++) rec[i] = c1[i] ^ c2[i] ^ p1[i];
    $('#e-c1').textContent = `C1 ${hexShort(c1)}`;
    $('#e-c2').textContent = `C2 ${hexShort(c2)}`;
    const text = [...rec].map(printable).join('');
    $('#e-rec').textContent = text || '(type something)';
    $('#e-rec').className = `mono ${reuse ? 'bad' : 'muted'}`;
    const all = reuse && n === p2.length;
    $('#e-verdict').innerHTML = toHTML(reuse
      ? html`<b class="bad">Secret recovered${all ? '' : ` (the first ${n} characters: as many as message 1 is long)`}.</b> The attacker never touched the key.`
      : html`<b class="good">Garbage.</b> With a fresh nonce the keystreams are different, so nothing cancels out.`);
    const btn = $('#e-reuse');
    btn.setAttribute('aria-pressed', reuse); btn.textContent = `Same nonce for both: ${reuse ? 'ON' : 'OFF'}`;
  }
  $('#e-reuse').addEventListener('click', () => { reuse = !reuse; nonces(); });
  sec.addEventListener('input', (e) => { if (e.target.matches('#e-p1, #e-p2')) nonces(); });
  nonces();
}
