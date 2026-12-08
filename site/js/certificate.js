// certificate.js: the reward for finding every easter egg. Reads the same egg list the main page
// keeps in localStorage. The name you type stays in this browser.
import { $, html, toHTML, store, cyrb53 } from './utils.js';
import { CORE, BONUS } from './eggs.js';

const found = new Set(store.get('eggs', []));
const got = CORE.filter((e) => found.has(e.id));
const bonus = BONUS.filter((e) => found.has(e.id)).length;
const main = $('#main');

if (got.length < CORE.length) {
  const missing = CORE.filter((e) => !found.has(e.id));
  main.innerHTML = toHTML(html`
    <div class="locked">
      <p class="kicker mono">$ cat certificate.pdf</p>
      <h1>Not yet.</h1>
      <p>You’ve found <b>${got.length} of ${CORE.length}</b> easter eggs on this browser. The certificate unlocks when you find all of them. Still out there:</p>
      <ul>${missing.map((e) => html`<li>${e.hint}</li>`)}</ul>
      <p><a href="/?view=engineering">Back to the site →</a></p>
    </div>`);
} else {
  // Date of the first full set on this browser, so the certificate doesn't re-date itself.
  const issued = store.get('ceep:issued', null) ?? new Date().toISOString().slice(0, 10);
  store.set('ceep:issued', issued);
  const serial = 'CEEP-' + cyrb53([...found].sort().join() + issued).toString(36).toUpperCase().slice(0, 8);
  main.innerHTML = toHTML(html`
    <p class="kicker mono" style="text-align:center">$ ./issue-certificate --all-eggs</p>
    <div class="controls">
      <input id="name" placeholder="Your name, as it should appear" aria-label="Name on the certificate" maxlength="60" spellcheck="false">
      <button type="button" class="btn" id="print">🖨 Print it</button>
    </div>
    <article class="cert">
      <span class="seal" aria-hidden="true">🏆</span>
      <p class="issuer mono">ericwhatley.com · office of easter egg accreditation</p>
      <h1>Certified Easter Egg Professional</h1>
      <p class="abbr mono">CEEP</p>
      <p class="certifies">This certifies that</p>
      <p class="who" id="who"></p>
      <p class="body">found all ${CORE.length} easter eggs on ericwhatley.com${bonus ? `, plus ${bonus} of ${BONUS.length} bonus eggs that only appear at certain times` : ''}, and has demonstrated persistence, curiosity and a worrying familiarity with terminals.</p>
      <div class="meta mono"><span>Issued ${issued}</span><span>Serial ${serial}</span><span>Valid until: forever. No CPEs required.</span></div>
      <p class="fine">Issuing authority: a static website. Site and certificate built by Claude, Anthropic’s AI, for Eric Whatley. Recognized by no one, respected by some.</p>
    </article>`);
  const input = $('#name'), who = $('#who');
  input.value = store.get('ceep:name', '');
  const show = () => { who.textContent = input.value.trim() || ' '; store.set('ceep:name', input.value.trim()); };
  input.addEventListener('input', show); show();
  $('#print').addEventListener('click', () => print());
}

$('#theme').addEventListener('click', () => {
  const root = document.documentElement, next = root.dataset.theme === 'light' ? 'dark' : 'light';
  root.dataset.theme = next;
  store.set('theme', next);
});
