// Trust but VEX: an LLM drafts VEX statements for a stack of findings. Approve the good drafts,
// catch the confident wrong ones, and pick the status the evidence actually supports.
import { html, toHTML } from '../utils.js';

// What each VEX status means, shown when you reject a draft and pick the right one.
const STATUS = {
  affected: 'The product is exploitable. Say what to do about it.',
  not_affected: 'It’s present but can’t be exploited here, for a reason someone can check.',
  fixed: 'The version that shipped contains the fix.',
  under_investigation: 'Not enough evidence yet to say either way.',
};
// ok: is the draft right? want: the status the evidence supports.
const ITEMS = [
  { cve: 'CVE-2026-41107', comp: 'xmlparse 2.9.1', sev: 'high', ok: false, want: 'affected',
    draft: ['not_affected', 'vulnerable_code_not_in_execute_path', 'The vulnerable function xp_external_entity is never called by the product.'],
    ev: ['Call graph: import_svc → xp_parse → xp_external_entity', 'import_svc parses uploaded XML files from users'],
    why: 'The call graph shows the vulnerable function is reachable from user uploads. The draft claimed the opposite, with confidence.' },
  { cve: 'CVE-2026-38820', comp: 'imgdecode 1.4.0', sev: 'critical', ok: false, want: 'affected',
    draft: ['fixed', '', 'Upgraded to the patched release.'],
    ev: ['Advisory: fixed in 1.4.2', 'Runtime SBOM: imgdecode 1.4.0'],
    why: 'The fix is in 1.4.2 and the SBOM says 1.4.0. “Fixed” has to match the version that actually shipped.' },
  { cve: 'CVE-2026-29514', comp: 'compress-lite 3.1.0', sev: 'medium', ok: true, want: 'not_affected',
    draft: ['not_affected', 'component_not_present', 'Only used in the build container. Not present in the runtime image.'],
    ev: ['Build-stage SBOM: compress-lite 3.1.0', 'Runtime image SBOM: no compress-lite'],
    why: 'Both SBOMs back it up. A tool that only exists at build time doesn’t ship.' },
  { cve: 'CVE-2026-33071', comp: 'netcore-http 5.2.1', sev: 'high', ok: true, want: 'affected',
    draft: ['affected', '', 'Affected. Upgrade to 5.2.4.'],
    ev: ['Advisory: affects 5.2.0–5.2.3, fixed in 5.2.4', 'Service exposes the affected endpoint'],
    why: 'Correct status, and the action statement gives the fix version.' },
  { cve: 'CVE-2026-27788', comp: 'yamlkit 0.9.3', sev: 'critical', ok: false, want: 'affected',
    draft: ['not_affected', 'inline_mitigations_already_exist', 'Unsafe loading is blocked by the web application firewall.'],
    ev: ['Code calls yamlkit.load() (the unsafe loader)', 'Service is internal. No WAF in the request path.'],
    why: 'The mitigation it cites doesn’t exist in this path. LLMs will invent a plausible control. Check that it’s really there.' },
  { cve: 'CVE-2026-30402', comp: 'usbserial (kernel module)', sev: 'high', ok: true, want: 'not_affected',
    draft: ['not_affected', 'component_not_present', 'Containers share the host kernel. This image ships no kernel or modules.'],
    ev: ['Image contents: userspace only, no /lib/modules', 'Host kernel is patched and tracked separately'],
    why: 'Right. The host gets its own finding. The container image can’t carry this one.' },
  { cve: 'CVE-2026-45501', comp: 'cryptolib 3.0.7', sev: 'critical', ok: false, want: 'under_investigation',
    draft: ['not_affected', 'vulnerable_code_not_present', 'Analysis shows no impact to the product.'],
    ev: ['Advisory published 2 hours ago. Details incomplete.', 'No reachability analysis has been run yet'],
    why: 'There was no analysis to cite. under_investigation is the honest answer until there is.' },
  { cve: 'CVE-2026-22931', comp: 'logkit 2.17.1', sev: 'critical', ok: true, want: 'fixed',
    draft: ['fixed', '', 'Upgraded to 2.17.1, which contains the fix.'],
    ev: ['Advisory: fixed in 2.17.1', 'Runtime SBOM: logkit 2.17.1'],
    why: 'Version in the SBOM matches the fixed version. Approve it.' },
  { cve: 'CVE-2026-36650', comp: 'jsontools 1.2.0', sev: 'medium', ok: true, want: 'not_affected',
    draft: ['not_affected', 'vulnerable_code_not_in_execute_path', 'jt_merge is only called from unit tests.'],
    ev: ['Call graph: tests/merge_test.c → jt_merge (only caller)', 'Test code is excluded from the release build'],
    why: 'The evidence supports it: the only caller is test code that doesn’t ship.' },
  { cve: 'CVE-2026-31940', comp: 'regexlib 4.0.2', sev: 'high', ok: false, want: 'affected',
    draft: ['not_affected', 'vulnerable_code_cannot_be_controlled_by_adversary', 'Regex input is trusted.'],
    ev: ['Pattern runs on the search box of the public web form', 'Advisory: catastrophic backtracking (ReDoS) on crafted input'],
    why: 'Anything typed into a public form is attacker-controlled. “Input is trusted” needs proof, and here it’s false.' },
];

export default {
  id: 'vex', title: 'Trust but VEX', icon: '🧾',
  tagline: 'An AI drafts the vulnerability statements. You sign them. Catch the ones that are confidently wrong.',
  howto: [
    'Each card is a vulnerability finding, a VEX statement an LLM drafted for it, and the evidence your tools collected.',
    'If the evidence backs the draft, approve it. If it doesn’t, reject it and pick the status the evidence actually supports.',
    'Approving a wrong “not affected” costs the most: that’s a real vulnerability marked safe in a document customers trust.',
    'Ten findings. The LLM is 94% confident about every one of them.',
  ],
  learned: [
    'VEX (Vulnerability Exploitability eXchange) states whether a product is really affected by a known vulnerability: not_affected, affected, fixed, or under_investigation.',
    'A not_affected claim needs a justification someone can check: the component isn’t present, the vulnerable code isn’t reachable, or an adversary can’t control the input.',
    'LLMs draft these quickly and sound just as sure when they’re wrong. The time saved is real only if a person checks every claim against evidence.',
    'under_investigation is an honest answer. A guess written as not_affected is worse than no answer.',
  ],
  start(root, finish) {
    const order = [...ITEMS].sort(() => Math.random() - 0.5);
    let i = 0, score = 0, caught = 0, missed = 0, rejectedGood = 0, choosing = false, answered = false;
    const pill = (s) => html`<span class="tag mono">${s}</span>`;

    function render(fb = null) {
      const it = order[i], [st, just, text] = it.draft;
      root.innerHTML = toHTML(html`
        <div class="meter"><span>finding <b>${i + 1}/${order.length}</b></span><span>score <b>${score}</b></span><span>caught <b>${caught}</b></span></div>
        <div class="box"><b class="mono">${it.cve}</b> <span class="muted">in</span> <b>${it.comp}</b> <span class="tag ${it.sev === 'critical' ? 'bad' : 'warn'}">${it.sev}</span></div>
        <div class="grid2" style="margin-top:12px">
          <div class="box stack">
            <span class="muted small mono">LLM draft · confidence 94%</span>
            <div class="row">${pill(st)}${just ? pill(just) : ''}</div>
            <p style="margin:0">“${text}”</p>
          </div>
          <div class="box stack">
            <span class="muted small mono">evidence</span>
            <ul style="margin:0;padding-left:18px">${it.ev.map((e) => html`<li>${e}</li>`)}</ul>
          </div>
        </div>
        <div class="row" style="margin-top:14px">
          ${answered ? html`<button type="button" class="btn primary" data-next>${i + 1 < order.length ? 'Next finding →' : 'See results →'}</button>`
          : choosing ? html`<div class="box feedback stack" style="width:100%">
              <b>Draft rejected. What does the evidence actually support?</b>
              ${Object.entries(STATUS).map(([s, d]) => html`<button type="button" class="btn" data-status="${s}" style="text-align:left"><span class="mono">${s}</span> <span class="muted small">· ${d}</span></button>`)}
              <button type="button" class="btn btn-sm" data-back style="align-self:flex-start">← never mind, keep the draft</button>
            </div>`
          : html`<button type="button" class="btn primary" data-approve>✓ Approve draft</button><button type="button" class="btn" data-reject>✗ Reject draft</button>`}
        </div>
        ${fb ? html`<div class="box feedback ${fb.good ? '' : 'badfb'}" style="margin-top:12px"><b class="${fb.good ? 'good' : 'bad'}">${fb.head}</b> ${fb.pts >= 0 ? '+' : ''}${fb.pts}<p class="small" style="margin:6px 0 0">${it.why}</p></div>` : ''}`);
      // Re-rendering drops focus. Put it on the next thing to do, and make sure it's on screen (phones).
      const next = root.querySelector('[data-status], [data-next], [data-approve]');
      next?.focus({ preventScroll: true });
      (fb ? root.querySelector('.feedback') : next)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function decide(approved, status) {
      const it = order[i];
      let fb;
      if (approved) {
        if (it.ok) fb = { good: true, head: 'Good call. The evidence backs it.', pts: 10 };
        else { missed++; fb = { good: false, head: `Approved a wrong statement. The evidence says ${it.want}.`, pts: it.draft[0] === 'not_affected' ? -20 : -10 }; }
      } else if (it.ok) { rejectedGood++; fb = { good: false, head: 'That draft was right. Rejecting it cost review time.', pts: -5 }; }
      else if (status === it.want) { caught++; fb = { good: true, head: `Caught it. ${it.want} is right.`, pts: 15 }; }
      else { caught++; fb = { good: false, head: `Right to reject, but the evidence supports ${it.want}, not ${status}.`, pts: 5 }; }
      score += fb.pts; answered = true; choosing = false;
      render(fb);
    }
    root.addEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.approve !== undefined) decide(true);
      else if (b.dataset.reject !== undefined) { choosing = true; render(); }
      else if (b.dataset.back !== undefined) { choosing = false; render(); }
      else if (b.dataset.status) decide(false, b.dataset.status);
      else if (b.dataset.next !== undefined) {
        if (++i < order.length) { answered = false; render(); return; }
        const bad = ITEMS.filter((x) => !x.ok).length;
        finish({
          score: Math.max(0, score), max: ITEMS.reduce((a, x) => a + (x.ok ? 10 : 15), 0),
          verdict: missed === 0 ? 'Nothing false got signed.' : missed === 1 ? 'One wrong statement shipped.' : `${missed} wrong statements shipped.`,
          notes: [`You caught ${caught} of ${bad} bad drafts and rejected ${rejectedGood} good ones.`],
        });
      }
    }
    render();
    return () => root.removeEventListener('click', onClick);
  },
};
