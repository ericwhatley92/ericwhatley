// descent.js: what's under ring 0. Five layers, each closer to the metal:
// hypervisor, firmware, microcode, logic gates, and finally a single switch.
// Every puzzle ships with its own solver. That's what --no-verify runs.
import { $, $$, html, toHTML, raw, store, sleep, reducedMotion } from './utils.js';

const calm = reducedMotion();
const P = Object.assign({ at: 0, res: {}, hints: {}, hard: false }, store.get('descent', {}));
const save = () => store.set('descent', P);

const hx = (n, w = 2) => n.toString(16).padStart(w, '0').toUpperCase();
const bin = (n, w = 8) => n.toString(2).padStart(w, '0');
const ascii = (b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.');
const pick = (a) => a[(Math.random() * a.length) | 0];
// mulberry32: a seeded PRNG, so the "random" memory is the same for everyone
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// One answer box, shared by the layers that take typed answers.
const answerForm = (ph) => html`<form class="ans" autocomplete="off">
  <input aria-label="Your answer" placeholder="${ph}" spellcheck="false" autocapitalize="off">
  <button class="btn" type="submit">submit</button><span class="verdict" aria-live="polite"></span></form>`;
function onAnswer(el, check, win) {
  el.querySelector('form.ans').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.currentTarget, v = f.querySelector('input').value.trim();
    if (!v) return;
    const r = check(v);
    if (r === true) return win();
    f.querySelector('.verdict').innerHTML = toHTML(raw(r || pick(['nope.', 'not it.', 'no.', 'try again.'])));
    f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
  });
}

// ═══════════════════ ring −1 · hypervisor: the addresses are lying ═══════════════════
const HV = (() => {
  const PT = [0x9, 0x1, -1, 0x6, 0xe, -1, 0x2, 0x3, 0xb, -1, 0x4, 0x0, -1, 0x8, 0x5, -1];
  const EPT = [0xa, 0x7, 0xf, 0xc, 0x1, -1, 0x9, 0x5, 0x2, 0xe, -1, 0x0, 0x3, 0xd, 0x6, 0x8];
  const WORDS = ['null', 'init', 'dream', 'warmer', 'mirage', 'close', 'shadow', 'you_wish', 'echo', 'ghost', 'static', 'veil', 'turtles', 'maya', 'nope', 'plato'];
  const R = rng(0x1337);
  const junk = () => { const v = (R() * 160) | 0; return v < 32 ? v : 0x80 + (v - 32); };
  const MEM = WORDS.map((w) => {
    const row = [junk(), junk(), junk(), junk(), ...[...w].map((c) => c.charCodeAt(0)), 0];
    while (row.length < 16) row.push(junk());
    return row;
  });
  const VA = 0x7a4, vpn = VA >> 8, off = VA & 0xff;
  const WRONG = {
    you_wish: 'That’s host page <code>0x7</code>: the virtual address read as if it were real memory. Nothing a guest sees is real.',
    warmer: 'Warmer. That’s guest-physical <code>0x3A4</code> read as if it were host memory. The hypervisor translates one more time.',
    close: 'Close. You ran the EPT on the <em>virtual</em> page. The guest’s own table goes first, then the EPT.',
  };
  const table = (cap, map, a, b) => html`<table class="pt mono"><caption>${cap}</caption>
    <thead><tr><th>${a}</th><th>${b}</th></tr></thead>
    <tbody>${map.map((v, i) => html`<tr class="${v < 0 ? 'np' : ''}"><td>${hx(i, 1)}</td><td>${v < 0 ? 'not present' : hx(v, 1)}</td></tr>`)}</tbody></table>`;
  return {
    id: 'hv', n: '−1', name: 'hypervisor',
    kicker: 'VMEXIT · exit reason 48 · EPT violation',
    intro: [
      'You thought ring 0 was the floor. It isn’t.',
      'The kernel you just left is a <em>guest</em>. Every address it ever touched was translated twice: once by its own page table, and again by a hypervisor it can’t see. The memory it trusted was a story someone else was telling it.',
    ],
    task: 'Read the string stored at guest virtual address <code>0x7A4</code>. Addresses here are 12 bits: the first hex digit is the page, the last two are the offset inside that page.',
    hints: [
      'A virtual address is a page number plus an offset. <code>0x7A4</code> is page <code>0x7</code>, offset <code>0xA4</code>. Only the page number gets translated. The offset rides along unchanged.',
      'The guest’s page table says virtual page <code>0x7</code> lives at guest-physical page <code>0x3</code>. But guest-physical isn’t real memory either. The hypervisor keeps its own table.',
      'The EPT maps guest page <code>0x3</code> to host page <code>0xC</code>. Read host address <code>0xCA4</code> until you hit a <code>00</code> byte.',
    ],
    render(el, win) {
      el.innerHTML = toHTML(html`
        <div class="hv-tables">
          ${table('guest page table', PT, 'virtual page', 'guest-phys page')}
          ${table('EPT (the hypervisor’s table)', EPT, 'guest-phys page', 'host page')}
        </div>
        <h3>host physical memory <span class="dim">· only the row at offset 0xA0 of each page is shown</span></h3>
        <div class="dump mono" role="table" aria-label="Host physical memory">
          <div class="drow dim"><span class="addr">addr </span><span class="bytes">${[...Array(16)].map((_, i) => html`<b>+${hx(i, 1)}</b>`)}</span><span class="asc">ascii</span></div>
          ${MEM.map((row, p) => html`<div class="drow"><span class="addr">${hx(p, 1)}A0:</span><span class="bytes">${row.map((b) => html`<b>${hx(b)}</b>`)}</span><span class="asc">${row.map(ascii).join('')}</span></div>`)}
        </div>
        ${answerForm('the string at 0x7A4')}`);
      onAnswer(el, (v) => {
        const a = v.toLowerCase().replace(/^["']|["']$/g, '');
        return a === 'turtles' ? true : WRONG[a] || (WORDS.includes(a) ? 'That word is in there, but not at that address. Walk the tables.' : null);
      }, win);
    },
    solve() {
      const gpa = PT[vpn], hpa = EPT[gpa], row = MEM[hpa], bytes = row.slice(4, row.indexOf(0, 4) + 1);
      return {
        answer: 'turtles',
        steps: [
          `Split the address: <code>0x7A4</code> = page <code>0x${hx(vpn, 1)}</code>, offset <code>0x${hx(off)}</code>.`,
          `Guest page table: virtual page <code>0x${hx(vpn, 1)}</code> → guest-physical page <code>0x${hx(gpa, 1)}</code>, so guest-physical <code>0x${hx(gpa, 1)}${hx(off)}</code>.`,
          `EPT: guest page <code>0x${hx(gpa, 1)}</code> → host page <code>0x${hx(hpa, 1)}</code>, so host-physical <code>0x${hx(hpa, 1)}${hx(off)}</code>.`,
          `Read from there: <code>${bytes.map((b) => hx(b)).join(' ')}</code> = “turtles”.`,
        ],
      };
    },
    outro: 'It’s turtles all the way down. Real hypervisors (KVM, Hyper-V, Xen) have the CPU do this two-stage walk in hardware on every memory access a guest makes. Intel calls the second table EPT, AMD calls it NPT, and a TLB caches the results so it isn’t unbearably slow. Breaking out of that illusion is what a VM escape is.',
  };
})();

// ═══════════════════ ring −2 · firmware: the bytes have to add up ═══════════════════
const FW = (() => {
  const ROM = [0x55, 0xaa, 0x01, 0xeb, 0x1c, 0x00, 0x00, 0x00, ...[...'EW-BIOS v0.1337'].map((c) => c.charCodeAt(0)), 0x00,
    0xfa, 0x31, 0xc0, 0x8e, 0xd8, 0x90, 0xcb];
  const sum = ROM.reduce((a, b) => a + b, 0), low = sum & 0xff, ans = (0x100 - low) & 0xff;
  return {
    id: 'fw', n: '−2', name: 'firmware',
    kicker: 'SMI# asserted · entering system management mode',
    intro: [
      'Under the hypervisor is firmware: code that ran before anything you’d call software, and still runs whenever it likes.',
      'When a PC boots, its BIOS scans for expansion ROMs. Each one starts with the bytes <code>55 AA</code>, and all of its bytes have to add up to <code>0x00</code>, ignoring overflow. If the sum is off, the BIOS refuses to run it.',
    ],
    task: 'This ROM’s last byte is blank. Patch it so the checksum comes out to <code>00</code>, then power on.',
    hints: [
      'Add every byte together and keep only the lowest 8 bits, which is the last two hex digits. That’s arithmetic mod 256. The total has to come out to <code>00</code>.',
      'The other 480 bytes of this ROM are all <code>00</code>, so only these 31 matter. Add them up (a calculator in programmer mode helps), then work out what you’d add to reach the next multiple of <code>0x100</code>.',
      () => `The 31 bytes sum to <code>0x${hx(sum, 3)}</code>. The last two digits are <code>0x${hx(low)}</code>, and <code>0x100 − 0x${hx(low)}</code> = <code>0x${hx(ans)}</code>.`,
    ],
    render(el, win) {
      const rows = [ROM.slice(0, 16), ROM.slice(16)];
      el.innerHTML = toHTML(html`
        <h3>option ROM · C800:0000 · first 32 of 512 bytes</h3>
        <div class="dump mono">
          ${rows.map((r, ri) => html`<div class="drow"><span class="addr">${hx(ri * 16, 4)}:</span><span class="bytes">${r.map((b) => html`<b>${hx(b)}</b>`)}${ri === 1 ? html`<input class="hb" id="fw-b" maxlength="2" placeholder="??" spellcheck="false" autocapitalize="characters" aria-label="Last byte, in hex">` : ''}</span><span class="asc">${r.map(ascii).join('')}${ri === 1 ? '?' : ''}</span></div>`)}
        </div>
        <div class="row"><button class="btn primary" type="button" id="fw-pwr">⏻ power on</button></div>
        <pre class="term mono" id="fw-out" aria-live="polite"></pre>`);
      const inp = $('#fw-b', el), out = $('#fw-out', el);
      inp.addEventListener('input', () => { inp.value = inp.value.replace(/[^0-9a-f]/gi, '').toUpperCase(); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#fw-pwr', el).click(); });
      $('#fw-pwr', el).addEventListener('click', async () => {
        if (!/^[0-9A-F]{1,2}$/.test(inp.value)) { out.textContent = 'enter the last byte as hex, like 3F'; return; }
        const v = parseInt(inp.value, 16), total = (sum + v) & 0xff, ok = total === 0;
        const lines = [
          'EW-BIOS POST',
          'scanning C000-DFFF for option ROMs ...',
          '  C800:0000  signature ...... 55 AA   ok',
          '  C800:0002  length ......... 01 x 512 bytes',
          `  C800:0000  checksum ....... ${hx(total)}      ${ok ? 'ok' : 'BAD (must be 00)'}`,
          ok ? '  jumping to C800:0003 ...' : '  option ROM rejected. system halted.',
        ];
        out.textContent = '';
        for (const l of lines) { out.textContent += l + '\n'; if (!calm) await sleep(140); }
        if (ok) { await sleep(calm ? 0 : 500); win(); }
      });
    },
    solve() {
      return {
        answer: hx(ans),
        steps: [
          `Add the 31 known bytes: <code>55 + AA + 01 + EB + …</code> = <code>0x${hx(sum, 3)}</code>.`,
          `Only the low 8 bits count: <code>0x${hx(sum, 3)}</code> mod <code>0x100</code> = <code>0x${hx(low)}</code>.`,
          `To land on <code>0x00</code>, the last byte must be <code>0x100 − 0x${hx(low)}</code> = <code>0x${hx(ans)}</code>.`,
          `Check: <code>0x${hx(sum, 3)} + 0x${hx(ans)}</code> = <code>0x${hx(sum + ans, 3)}</code>, which ends in <code>00</code>.`,
        ],
      };
    },
    outro: 'A checksum catches a corrupted chip, not an attacker: anyone who can change the code can fix the checksum too. That’s why modern firmware is cryptographically <em>signed</em> instead (UEFI Secure Boot), and why firmware implants are so feared. Code down here runs before every defense that’s supposed to catch it.',
  };
})();

// ═══════════════════ ring −3 · microcode: instructions are just wires ═══════════════════
const UC = (() => {
  const EX = [[0x18, 'A ← RAM'], [0x12, 'B ← RAM'], [0x06, 'B ← A'], [0x24, 'address ← A'], [0x40, 'PC ← PC + 1'], [0x80, 'halt']];
  const SIG = [['ΣO', 'ALU result (A + B) → bus'], ['AI', 'bus → register A'], ['CE', 'program counter + 1'], ['HLT', 'stop the clock'],
    ['MI', 'bus → memory address'], ['BI', 'bus → register B'], ['RO', 'RAM → bus'], ['AO', 'register A → bus']];
  const BITS = ['HLT', 'CE', 'MI', 'RO', 'AI', 'AO', 'BI', 'ΣO']; // b7 … b0, the secret
  const TARGET = 0x49;
  return {
    id: 'uc', n: '−3', name: 'microcode',
    kicker: '#UD · microcode assist',
    intro: [
      'Instructions aren’t real either.',
      'Inside the CPU, each machine instruction is a few words of microcode, one per clock tick. A microcode word is a row of control lines. Each line is a wire that is on or off, and each one opens one small door: let register A onto the bus, latch the bus into B, bump the program counter.',
    ],
    task: 'Nobody labeled these lines. Work out which bit is which from the known words, then set the bits for <b>A ← A + B, and PC ← PC + 1</b>, in a single tick.',
    hints: [
      'Write each known word in binary and line them up. <code>0x18</code> is <code>0001 1000</code>: two lines on, matching the two things its comment says happen.',
      'Every move needs exactly one thing driving the bus (a “→ bus” line) and one thing listening (a “bus →” line). <code>0x18</code> and <code>0x12</code> share one bit, and the only thing they have in common is RAM → bus. Keep eliminating.',
      'You need ΣO (the one bit no example ever uses), AI and CE. Those are bits 0, 3 and 6: <code>0100 1001</code>.',
    ],
    render(el, win) {
      let w = 0;
      el.innerHTML = toHTML(html`
        <div class="uc-grid">
          <div><h3>known microcode words</h3>
            <table class="pt mono"><thead><tr><th>word</th><th>what it does</th></tr></thead>
            <tbody>${EX.map(([v, d]) => html`<tr><td>0x${hx(v)}</td><td>${d}</td></tr>`)}</tbody></table></div>
          <div><h3>control lines <span class="dim">· order unknown</span></h3>
            <table class="pt mono"><tbody>${SIG.map(([s, d]) => html`<tr><td>${s}</td><td>${d}</td></tr>`)}</tbody></table></div>
        </div>
        <h3>write the word for: A ← A + B, PC ← PC + 1</h3>
        <div class="bits mono" id="uc-bits">${[7, 6, 5, 4, 3, 2, 1, 0].map((b) => html`<button type="button" class="bit" data-b="${b}" aria-pressed="false" aria-label="bit ${b}"><small>b${b}</small><span>0</span></button>`)}</div>
        <p class="mono uc-word">= <b id="uc-hex">0x00</b> <button class="btn" type="button" id="uc-go">latch ⏎</button></p>
        <p class="verdict" id="uc-v" aria-live="polite"></p>`);
      const draw = () => {
        $$('.bit', el).forEach((b) => { const on = (w >> b.dataset.b) & 1; b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', !!on); b.querySelector('span').textContent = on; });
        $('#uc-hex', el).textContent = `0x${hx(w)}`;
      };
      $('#uc-bits', el).addEventListener('click', (e) => { const b = e.target.closest('.bit'); if (b) { w ^= 1 << b.dataset.b; draw(); } });
      $('#uc-go', el).addEventListener('click', () => {
        if (w === TARGET) return win();
        const outs = [0, 2, 4].filter((b) => (w >> b) & 1).length;
        $('#uc-v', el).textContent = w === 0 ? 'nothing happened. that’s a NOP.'
          : w === (TARGET & ~0x40) ? 'A ← A + B worked. but the program counter never moved, so the CPU runs this same instruction forever.'
          : w & 0x80 ? 'the clock stopped. one of those bits was HLT.'
          : outs > 1 ? 'bus contention: two things tried to drive the bus at once. on real hardware, that’s how you let the smoke out.'
          : outs === 0 ? 'nothing drove the bus, so whatever latched it read garbage.'
          : pick(['the CPU did something. not addition.', 'A now holds something, but not A + B.', `0x${hx(w)} isn’t it.`]);
      });
    },
    solve() {
      const known = EX.map(([v, d]) => `<code>${bin(v)}</code> ${d}`);
      return {
        answer: hx(TARGET),
        steps: [
          `Line the examples up in binary:<br>${known.join('<br>')}`,
          '<code>0x18</code> (A ← RAM) and <code>0x12</code> (B ← RAM) share bit 4, so bit 4 is RO. That leaves bit 3 = AI and bit 1 = BI.',
          '<code>0x06</code> (B ← A) is bit 1 (BI) plus bit 2, so bit 2 = AO. <code>0x24</code> (address ← A) adds bit 5 = MI. <code>0x40</code> is CE, <code>0x80</code> is HLT.',
          'No example uses bit 0, and ΣO is the only line left, so bit 0 = ΣO.',
          `A ← A + B, PC + 1 = ΣO + AI + CE = bits 0, 3, 6 = <code>${bin(TARGET)}</code> = <code>0x${hx(TARGET)}</code>.`,
          `Full map, b7 → b0: ${BITS.join(' · ')}.`,
        ],
      };
    },
    outro: 'This is close to how real CPUs work inside, and it’s patchable. Intel and AMD ship microcode updates through your BIOS and operating system, and several of the Spectre-era fixes were exactly that: rows like these, rewritten after the chips had already shipped.',
  };
})();

// ═══════════════════ ring −4 · logic: there are only gates ═══════════════════
const LG = (() => {
  const IN = { A: 50, B: 110, C: 190, D: 250 };
  const G = [ // id, input a, input b, x, y   (every gate is NAND)
    ['nb', 'B', 'B', 110, 110], ['y', 'C', 'D', 110, 220], ['x', 'A', 'nb', 230, 80],
    ['ny', 'y', 'y', 230, 220], ['nx', 'x', 'x', 350, 80], ['o', 'nx', 'ny', 460, 150], ['out', 'o', 'o', 560, 150],
  ];
  const evalc = (v) => { const s = { ...v }; for (const [id, a, b] of G) s[id] = !(s[a] && s[b]); return s; };
  const src = (k) => { const g = G.find((x) => x[0] === k); return g ? [g[3] + 48, g[4]] : [40, IN[k]]; };
  const svg = () => {
    const wires = G.flatMap(([id, a, b, x, y]) => [[a, x, y - 10, 16], [b, x, y + 10, 26]].map(([s, tx, ty, d]) => {
      const [sx, sy] = src(s), mx = tx - d;
      return `<path class="w" data-s="${s}" d="M${sx} ${sy}H${mx}V${ty}H${tx}"/>`;
    }));
    const gates = G.map(([id, , , x, y]) => `<g class="g" data-g="${id}"><path d="M${x} ${y - 20}h20a20 20 0 0 1 0 40h-20z"/><circle cx="${x + 44}" cy="${y}" r="4"/><text x="${x + 52}" y="${y - 6}" class="v" data-v="${id}">0</text></g>`);
    const ins = Object.entries(IN).map(([k, y]) => `<g class="in" data-in="${k}"><text x="6" y="${y + 5}">${k}</text><circle cx="34" cy="${y}" r="5"/></g>`);
    return `<svg viewBox="0 0 660 290" class="circuit" role="img" aria-label="Seven NAND gates wired from inputs A, B, C and D to one lamp">
      ${wires.join('')}<path class="w" data-s="out" d="M608 150H628"/>${gates.join('')}${ins.join('')}
      <circle class="lamp" id="lamp" cx="642" cy="150" r="13"/></svg>`;
  };
  return {
    id: 'lg', n: '−4', name: 'logic',
    kicker: 'no instruction pointer',
    intro: [
      'There are no instructions.',
      'There are only gates. A microcode bit is just a wire, and wires go into gates. Every gate here is the same one: NAND, which outputs 0 only when both of its inputs are 1. With enough of them you can build every other gate, and with enough of those, a computer.',
    ],
    task: 'Light the lamp.',
    hints: [
      'A NAND with both inputs tied to the same wire is a NOT gate. Three of these seven are just inverters.',
      'Work backward from the lamp. The last gate is a NOT, so the gate before it has to output 0, which means both of <em>its</em> inputs have to be 1. Keep going left.',
      'The lamp only lights for A = 1, B = 0, C = 1, D = 1.',
    ],
    render(el, win) {
      const v = { A: false, B: false, C: false, D: false };
      let done = false;
      el.innerHTML = toHTML(html`<div class="circ-wrap">${raw(svg())}</div>
        <div class="switches mono">${Object.keys(IN).map((k) => html`<button type="button" class="sw" data-k="${k}" aria-pressed="false">${k} = <b>0</b></button>`)}</div>
        <p class="verdict" id="lg-v" aria-live="polite"></p>`);
      const draw = () => {
        const s = evalc(v);
        $$('.w', el).forEach((p) => p.classList.toggle('hi', !!s[p.dataset.s]));
        $$('[data-v]', el).forEach((t) => (t.textContent = +s[t.dataset.v]));
        $$('.in', el).forEach((g) => g.classList.toggle('hi', v[g.dataset.in]));
        $$('.sw', el).forEach((b) => { b.querySelector('b').textContent = +v[b.dataset.k]; b.setAttribute('aria-pressed', v[b.dataset.k]); b.classList.toggle('on', v[b.dataset.k]); });
        $('#lamp', el).classList.toggle('lit', s.out);
        if (s.out && !done) { done = true; $('#lg-v', el).textContent = 'lamp lit.'; setTimeout(win, calm ? 0 : 900); }
      };
      const flip = (k) => { if (k in v) { v[k] = !v[k]; draw(); } };
      el.addEventListener('click', (e) => { const t = e.target.closest('.sw, .in'); if (t) flip(t.dataset.k || t.dataset.in); });
      draw();
    },
    solve() {
      const tried = [];
      for (let n = 0; n < 16; n++) {
        const v = { A: !!(n & 8), B: !!(n & 4), C: !!(n & 2), D: !!(n & 1) };
        if (evalc(v).out) tried.push(v);
      }
      const s = tried[0];
      return {
        answer: `${+s.A}${+s.B}${+s.C}${+s.D}`,
        steps: [
          'Name the wires. Three gates have both inputs tied together, so they’re NOTs: <code>nb = ¬B</code>, <code>ny = ¬y</code>, <code>nx = ¬x</code>. The last gate is a NOT too.',
          '<code>x = NAND(A, ¬B)</code> and <code>y = NAND(C, D)</code>.',
          '<code>o = NAND(¬x, ¬y)</code> is the same as <code>x OR y</code> (De Morgan), and the lamp is <code>NOT o</code> = <code>¬x AND ¬y</code>.',
          '<code>¬x</code> = <code>A AND ¬B</code>, and <code>¬y</code> = <code>C AND D</code>. So the lamp = <code>A AND ¬B AND C AND D</code>.',
          `Exactly one of the 16 input combinations works: A = ${+s.A}, B = ${+s.B}, C = ${+s.C}, D = ${+s.D}.`,
        ],
      };
    },
    outro: 'Seven NANDs, one AND of four conditions. Nobody builds chips from NAND alone on purpose, but they could: NAND is <em>functionally complete</em>, so any logic at all can be built from it. A whole CPU is this, repeated a few billion times.',
  };
})();

// ═══════════════════ ring −5 · the switch ═══════════════════
const SW = (() => {
  const MSG = 'hi';
  const BITS = [...MSG].flatMap((c) => [...bin(c.charCodeAt(0))].map(Number));
  const FRAME = [...BITS, null, null, null, null, null, null]; // null: the clock goes dark between repeats
  let timer = 0, scope = false;
  return {
    id: 'sw', n: '−5', name: 'the switch',
    kicker: '',
    intro: [
      'There are no gates.',
      'There is a switch. It is on, or it is off. That is all it has ever done.',
      'It’s trying to tell you something.',
    ],
    task: 'Watch it. Write down what it says.',
    hints: [
      'The small dot is a clock. Every time it ticks, the switch is either on (1) or off (0). When the clock goes dark, the message is about to start over.',
      'There are 16 ticks between pauses, which is two bytes. Read each group of 8 bits as one ASCII character. The scope under the switch now records each tick for you.',
      '<code>01101000 01101001</code> is <code>0x68 0x69</code>.',
    ],
    onHint(n) { if (n >= 2) { scope = true; $('#scope')?.removeAttribute('hidden'); } },
    render(el, win) {
      scope = (P.hints.sw || 0) >= 2 && !P.hard;
      el.innerHTML = toHTML(html`
        <div class="switch-stage" aria-hidden="true"><i class="clk" id="clk"></i><i class="bitdot" id="bitdot"></i></div>
        <ol class="scope mono" id="scope" ${scope ? '' : raw('hidden')} aria-label="Recorded ticks">${BITS.map(() => html`<li></li>`)}</ol>
        ${answerForm('it says…')}`);
      let i = 0;
      const tick = () => {
        const b = FRAME[i % FRAME.length], k = i % FRAME.length;
        $('#bitdot', el).classList.toggle('on', b === 1);
        const c = $('#clk', el);
        c.classList.remove('t'); if (b !== null) { void c.offsetWidth; c.classList.add('t'); }
        const cells = $$('#scope li', el);
        if (k === 0) cells.forEach((li) => (li.className = '', li.textContent = ''));
        if (b !== null) { cells[k].className = b ? 'h' : 'l'; cells[k].textContent = b; }
        i++;
      };
      clearInterval(timer);
      timer = setInterval(tick, calm ? 900 : 520);
      tick();
      onAnswer(el, (v) => {
        const a = v.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (a === MSG) return true;
        if (a === BITS.join('')) return 'Those are the right bits. Now read them as two bytes of ASCII.';
        if (a === '6869' || a === '0x680x69') return 'Right bytes. What characters are they?';
        return null;
      }, win);
    },
    stop() { clearInterval(timer); },
    solve() {
      return {
        answer: MSG,
        steps: [
          'Count the ticks between dark pauses: 16. That’s two bytes.',
          `Write down on as 1 and off as 0: <code>${BITS.slice(0, 8).join('')} ${BITS.slice(8).join('')}</code>.`,
          `In hex that’s <code>0x${hx(MSG.charCodeAt(0))} 0x${hx(MSG.charCodeAt(1))}</code>, which in ASCII is “${MSG}”.`,
        ],
      };
    },
    outro: 'Two bytes: <code>0x68 0x69</code>, the letters “hi”. Every web page, every flag, every password you’ve ever typed was this: a switch going on and off, very fast.',
  };
})();

const LAYERS = [HV, FW, UC, LG, SW];
const BOTTOM = LAYERS.length;

// ═══════════════════ chrome: gauge, hard mode, hints, --no-verify ═══════════════════
const main = $('#main');
let cur = -1;

function gauge() {
  const stops = [['3', 'the site', '/'], ['0', 'kernel', '/ring0'], ...LAYERS.map((l) => [l.n, l.name]), ['⊥', 'bottom']];
  $('#gauge').innerHTML = toHTML(html`<ol>${stops.map(([n, name, href], k) => {
    const i = k - 2, here = i === cur, open = href || i <= P.at, r = i >= 0 && i < BOTTOM ? P.res[LAYERS[i].id] : null;
    const mark = r ? (r.how === 'solved' ? '✓' : '⏭') : '';
    const label = html`<b>${n}</b><span>${name}</span>${mark ? html`<i>${mark}</i>` : ''}`;
    return html`<li class="${here ? 'here' : ''} ${open ? '' : 'locked'}">${href ? html`<a href="${href}">${label}</a>`
      : open && !here ? html`<button type="button" data-go="${i}">${label}</button>` : html`<span class="stop" ${here ? raw('aria-current="step"') : ''}>${label}</span>`}</li>`;
  })}</ol>`);
}

function show(i) {
  LAYERS[cur]?.stop?.();
  cur = i;
  document.body.dataset.depth = i + 1;
  history.replaceState(null, '', `#${i === BOTTOM ? 'bottom' : LAYERS[i].id}`);
  gauge();
  if (i === BOTTOM) return bottom();
  const L = LAYERS[i], r = P.res[L.id];
  main.innerHTML = toHTML(html`<article class="layer">
    ${L.kicker ? html`<p class="kicker mono">${L.kicker}</p>` : ''}
    <h1><span class="num">ring ${L.n}</span> ${L.name}</h1>
    ${L.intro.map((p) => html`<p class="intro">${raw(p)}</p>`)}
    <p class="task">${raw(L.task)}</p>
    <div class="puzzle" id="pz"></div>
    <div class="assist" id="assist"></div>
    <section class="writeup" id="writeup" hidden></section>
  </article>`);
  L.render($('#pz'), () => finish(i, 'solved'));
  assist(i);
  if (r) writeup(i, r.how);
  scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
}

function assist(i) {
  const L = LAYERS[i], el = $('#assist'), done = !!P.res[L.id];
  const n = P.hints[L.id] || 0;
  const txt = (h) => (typeof h === 'function' ? h() : h);
  el.innerHTML = toHTML(html`
    ${P.hard ? html`<p class="dim small">hard mode: no hints. you’re on your own.</p>` : html`
      <ol class="hints">${L.hints.slice(0, n).map((h, k) => html`<li><b>hint ${k + 1}</b> ${raw(txt(h))}</li>`)}</ol>
      ${n < L.hints.length && !done ? html`<button type="button" class="btn" id="hint">hint ${n + 1} of ${L.hints.length}</button>` : ''}`}
    ${done ? '' : html`<div class="skip"><button type="button" class="btn ghost" id="skip"><code>git commit --no-verify</code></button>
      <span class="dim small">No time? Skip the puzzle: see the answer, how it’s solved, and go down a level.</span></div>`}`);
  $('#hint', el)?.addEventListener('click', () => {
    P.hints[L.id] = n + 1; save(); L.onHint?.(n + 1); assist(i);
    $$('.hints li', el).at(-1)?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  });
  $('#skip', el)?.addEventListener('click', () => finish(i, 'skipped'));
}

function finish(i, how) {
  const L = LAYERS[i];
  if (!P.res[L.id]) P.res[L.id] = { how, hard: P.hard, hints: P.hints[L.id] || 0 };
  P.at = Math.max(P.at, i + 1); save();
  assist(i); gauge(); writeup(i, P.res[L.id].how);
  $('#writeup').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
}

function writeup(i, how) {
  const L = LAYERS[i], { answer, steps } = L.solve(), next = i + 1;
  const where = next === BOTTOM ? 'the bottom' : `ring ${LAYERS[next].n}`;
  const el = $('#writeup');
  el.innerHTML = toHTML(html`
    <p class="result mono">${how === 'solved' ? '✓ solved' : '⏭ --no-verify'} · answer: <b>${answer}</b></p>
    <h3>how it works</h3>
    <ol class="steps">${steps.map((s) => html`<li>${raw(s)}</li>`)}</ol>
    <p class="outro">${raw(L.outro)}</p>
    <button type="button" class="btn primary down" data-go="${next}">descend to ${where} ↓</button>`);
  el.hidden = false;
}

const FALL = ['VMEXIT', 'SMI#', 'microcode assist', 'clock edge', '…', ''];
async function descend(i) {
  if (i > P.at) return;
  if (i > cur && !calm) {
    document.body.classList.add('falling');
    await sleep(600);
    const veil = $('#veil');
    veil.textContent = FALL[cur] ?? ''; veil.hidden = false;
    document.body.dataset.depth = i + 1;
    await sleep(900);
    veil.hidden = true;
    document.body.classList.remove('falling');
  }
  show(i);
}

// ═══════════════════ the bottom ═══════════════════
async function bottom() {
  const eggs = store.get('eggs', []);
  if (!eggs.includes('bottom')) store.set('eggs', [...eggs, 'bottom']);
  const LINES = [
    'there is no switch.',
    'a transistor is a switch with no moving parts. a voltage on its gate lets current through, or it doesn’t.',
    'four of them make a NAND gate. NAND gates make every other gate. gates make adders and registers, which take orders from microcode.',
    'microcode runs the instructions. the instructions run the firmware, which starts the hypervisor, which hosts the kernel, which runs the browser that is showing you this sentence.',
    'all of it, the whole tower, is a very large number of switches, saying hi, very fast.',
    'you’re at the bottom. the only way from here is up.',
  ];
  main.innerHTML = toHTML(html`<article class="layer end">
    <div class="end-lines" id="end-lines"></div>
    <section class="record" id="record" hidden></section>
  </article>`);
  const box = $('#end-lines');
  for (const l of LINES) {
    const p = document.createElement('p'); p.textContent = l; box.append(p);
    if (!calm) { await sleep(60); p.classList.add('in'); await sleep(Math.min(2600, 900 + l.length * 18)); } else p.classList.add('in');
    if (cur !== BOTTOM) return;
  }
  const rows = LAYERS.map((L) => {
    const r = P.res[L.id];
    const how = !r ? '—' : r.how === 'solved' ? `solved${r.hard ? ' · hard mode' : r.hints ? ` · ${r.hints} hint${r.hints > 1 ? 's' : ''}` : ' · no hints'}` : '--no-verify';
    return html`<tr><td>ring ${L.n}</td><td>${L.name}</td><td>${how}</td></tr>`;
  });
  const solved = LAYERS.filter((L) => P.res[L.id]?.how === 'solved').length;
  const clean = LAYERS.every((L) => P.res[L.id]?.how === 'solved' && (P.res[L.id].hard || !P.res[L.id].hints));
  const rec = $('#record');
  rec.innerHTML = toHTML(html`<h3 class="mono">descent record</h3>
    <table class="pt mono"><tbody>${rows}</tbody></table>
    <p class="mono small">${solved}/5 solved${clean ? ' · no hints, no skips. you didn’t need any of this, did you.' : solved === 5 ? ' · all five, the honest way.' : solved === 0 ? ' · straight down with --no-verify. no judgment. you have a job.' : ''}</p>
    <p class="row"><a class="btn" href="/ring0">↑ back to ring 0</a> <a class="btn" href="/">↑↑ the surface</a></p>`);
  rec.hidden = false;
}

// ═══════════════════ wiring ═══════════════════
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]');
  if (g) descend(+g.dataset.go);
});
$('#hard').checked = P.hard;
$('#hard').addEventListener('change', (e) => { P.hard = e.target.checked; save(); if (cur >= 0 && cur < BOTTOM) { assist(cur); if (LAYERS[cur].id === 'sw') show(cur); } });
$('#reset').addEventListener('click', () => {
  if (!confirm('Forget your descent progress and start again from ring −1?')) return;
  Object.assign(P, { at: 0, res: {}, hints: {} }); save(); show(0);
});

const fromHash = location.hash.slice(1);
const start = fromHash === 'bottom' ? BOTTOM : LAYERS.findIndex((l) => l.id === fromHash);
show(start >= 0 && start <= P.at ? start : Math.min(P.at, BOTTOM));
console.log('%cring −1 and below. every puzzle here ships with its own solver; read it if you like.', 'color:#9fe0b8;font:700 12px monospace');
