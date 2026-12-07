// Idempotent: write a STIG hardening playbook for a small Linux fleet. Apply each task, skip a host
// with a documented exception, or add the pre-task that makes it safe. Run it. Then run it again.
import { html, toHTML } from '../utils.js';

const L = (...lines) => lines.join('\n');
const PRE = 'margin:0;padding:10px;overflow-x:auto;white-space:pre;background:var(--card);border:1px solid var(--line);border-radius:8px;font-size:12px;max-width:100%';
const HOSTS = [
  { role: 'web', note: 'Public website on 443. Nothing unusual. Suspiciously nothing.' },
  { role: 'db', note: 'PostgreSQL on 5432. The web servers reach it from the app subnet.' },
  { role: 'jump', note: 'Admins SSH in here. The break-glass account still logs in with a password. It has no key.' },
  { role: 'build', note: 'The CI agent unpacks toolchains and runs compilers out of /tmp.' },
  { role: 'legacy', note: 'A 2009 app that hashes with MD5 through an old crypto library. Vendor fix due next quarter.' },
];
const JUST = [
  { id: 'poam', text: 'Breaks a required service. POA&M with a fix date.' },
  { id: 'later', text: 'Low priority. We’ll circle back.' },
  { id: 'fp', text: 'The scanner’s probably wrong.' },
];
// breaks: role → what happens if applied as-is. prep: a pre-task that makes it safe everywhere.
// variants: two ways to write the same task; only the module one is idempotent.
const TASKS = [
  { name: 'Disable SSH password login', rule: 'SSH must use keys, not passwords.',
    yaml: L('- name: Disable SSH password authentication', '  ansible.builtin.lineinfile:', '    path: /etc/ssh/sshd_config', "    regexp: '^#?PasswordAuthentication'", '    line: PasswordAuthentication no', '  notify: restart sshd'),
    breaks: { jump: 'the break-glass account has no key. The next 2 a.m. emergency starts at a locked door.' },
    prep: 'Pre-task: install the break-glass public key on jump hosts',
    why: 'Keys first, then turn passwords off. Order matters when you’re removing the only way in.' },
  { name: 'Enable FIPS mode', rule: 'Use FIPS-validated cryptography.',
    yaml: L('- name: Enable FIPS mode', '  ansible.builtin.command: fips-mode-setup --enable', '  args:', '    creates: /etc/system-fips', '  notify: reboot'),
    breaks: { legacy: 'the old crypto library refuses MD5 under FIPS. The app won’t start.' },
    why: 'No pre-task fixes an app that needs MD5. The honest answer is a documented exception with a POA&M date until the vendor fix lands.' },
  { name: 'Set the login banner', rule: 'Show the approved notice before login.',
    variants: {
      shell: L('- name: Set login banner', '  ansible.builtin.shell: >', '    echo "Authorized use only. Activity is monitored."', '    >> /etc/issue'),
      module: L('- name: Set login banner', '  ansible.builtin.copy:', '    dest: /etc/issue', '    content: "Authorized use only. Activity is monitored."'),
    },
    rerun: '/etc/issue now has the banner twice. Run nightly, it’s a novel by spring.',
    why: 'Nothing on this fleet minds a banner. The interesting part comes on the second run.' },
  { name: 'Enforce password complexity', rule: 'Passwords must be at least 15 characters.',
    yaml: L('- name: Set minimum password length', '  ansible.builtin.lineinfile:', '    path: /etc/security/pwquality.conf', "    regexp: '^#?\\s*minlen'", '    line: minlen = 15'),
    why: 'It only applies the next time someone changes a password. Nothing breaks today.' },
  { name: 'Add auditd rules', rule: 'Audit changes to account files.',
    variants: {
      shell: L('- name: Watch /etc/passwd', '  ansible.builtin.shell: >', '    echo "-w /etc/passwd -p wa -k identity"', '    >> /etc/audit/rules.d/stig.rules'),
      module: L('- name: Watch /etc/passwd', '  ansible.builtin.lineinfile:', '    path: /etc/audit/rules.d/stig.rules', '    line: "-w /etc/passwd -p wa -k identity"', '    create: true'),
    },
    rerun: 'another copy of the audit rule got appended. They pile up with every run.',
    why: 'Audit rules are safe everywhere. How the task is written matters more than where.' },
  { name: 'Remove the telnet server', rule: 'Unencrypted remote login must not be installed.',
    yaml: L('- name: Remove telnet server', '  ansible.builtin.package:', '    name: telnet-server', '    state: absent'),
    why: 'Nothing here uses telnet, not even the old app. Old doesn’t mean fragile everywhere.' },
  { name: 'Mount /tmp noexec', rule: '/tmp must not allow running programs.',
    yaml: L('- name: Mount /tmp with noexec', '  ansible.posix.mount:', '    path: /tmp', '    src: tmpfs', '    fstype: tmpfs', '    opts: nodev,nosuid,noexec', '    state: mounted'),
    breaks: { build: 'the compiler can’t run its helpers out of /tmp. Every build fails.' },
    prep: 'Pre-task: point the CI agent’s TMPDIR at /var/lib/ci/tmp',
    why: 'Move the build’s scratch space, then lock /tmp down. Compliant and the builds still run.' },
  { name: 'Firewall default deny', rule: 'Deny all inbound traffic not explicitly allowed.',
    yaml: L('- name: Apply firewall baseline', '  ansible.builtin.include_role:', '    name: firewall_baseline', '  vars:', '    default_zone: drop', '    allowed: [ssh, https]'),
    breaks: { db: 'default deny dropped 5432. The web servers can’t reach the database, so the site is down too.' },
    prep: 'Pre-task: allow 5432 from the app subnet on database hosts',
    why: 'Default deny is right. It just needs the allow list to know what the host is for.' },
];

const shuffle = (a) => [...a].sort(() => Math.random() - 0.5);

export default {
  id: 'playbook', title: 'Idempotent', icon: '📜',
  tagline: 'Harden five Linux servers to the STIG. Break nothing. Then run it again and prove nothing changes.',
  howto: [
    'Eight hardening tasks, one at a time, for a fleet of five Linux servers. By default every task runs on every server.',
    'Some tasks break one specific server. Each server’s note is where the clue is. You have two ways out: add the optional pre-task that makes the task safe, or skip that server and write down why.',
    'Not sure? 🧪 Dry run (--check) shows which servers would break with your current plan. It costs 1 point.',
    'Two tasks can be written two ways. That choice matters later: after the playbook runs, you run it again, and a good playbook changes nothing the second time.',
  ],
  learned: [
    'STIGs are the hardening checklists. SCAP scanners check hosts against them automatically, and automation like Ansible fixes what the scan finds.',
    'Idempotent means running it twice does nothing the second time. Modules like lineinfile and copy check first. shell: echo >> just appends again.',
    'A skipped control without a written exception is a finding. A documented risk acceptance with a POA&M date is something an accreditation can live with.',
    'Run new hardening on one canary host per role before the fleet. That’s where you find out about the break-glass account, not at 2 a.m.',
  ],
  start(root, finish) {
    const hosts = HOSTS.map((h) => ({ ...h, name: `${h.role}0${1 + Math.floor(Math.random() * 9)}` }));
    const order = shuffle(TASKS).map((t) => ({ ...t, vorder: t.variants ? shuffle(Object.keys(t.variants)) : null }));
    const just = shuffle(JUST);
    const stats = hosts.map(() => ({ ok: 0, failed: 0, skipped: 0, shell: 0 }));
    const outages = [], gaps = [], exceptions = [], idem = [];
    const fresh = () => ({ prep: false, variant: null, dry: null, hosts: hosts.map(() => ({ mode: 'apply', just: null })) });
    let i = 0, score = 0, done = false, cur = fresh(), run = 0;

    const withWhen = (text) => {
      const out = hosts.filter((_, k) => cur.hosts[k].mode === 'skip').map((h) => h.name);
      return out.length ? `${text}\n  when: inventory_hostname not in [${out.join(', ')}]` : text;
    };
    // One row per server: what it runs (the clue), whether this task runs there, and why not if it doesn't.
    const hostRow = (h, k) => {
      const c = cur.hosts[k], skip = c.mode === 'skip', dry = cur.dry?.[k];
      return html`<div class="box stack" style="gap:6px;${skip ? 'border-style:dashed' : ''}">
        <div class="row" style="justify-content:space-between;flex-wrap:nowrap">
          <span><b class="mono">${h.name}</b> <span class="tag">${h.role}</span></span>
          <button type="button" class="btn btn-sm ${skip ? '' : 'primary'}" data-host="${k}" data-toggle aria-pressed="${!skip}" ${done ? 'disabled' : ''}>${skip ? '✗ skipping' : '✓ runs here'}</button>
        </div>
        <span class="small muted">${h.note}</span>
        ${dry ? html`<span class="small mono ${dry.bad ? 'bad' : 'good'}">--check: ${dry.text}</span>` : ''}
        ${skip ? html`<div class="stack" style="gap:4px"><span class="small">Why skip it? An assessor will read this.</span>
          <div class="row">${just.map((j) => html`<button type="button" class="btn btn-sm ${c.just === j.id ? 'primary' : ''}" data-host="${k}" data-just="${j.id}" ${done ? 'disabled' : ''}>${j.text}</button>`)}</div></div>` : ''}
      </div>`;
    };
    const step = (n, title, sub) => html`<div style="margin:16px 0 8px"><b>${n}. ${title}</b>${sub ? html` <span class="small muted">${sub}</span>` : ''}</div>`;
    const safeOn = (t, h) => !t.breaks?.[h.role] || (t.prep && cur.prep);
    function planLine(t) {
      const skipped = hosts.filter((_, k) => cur.hosts[k].mode === 'skip').map((h) => h.name);
      return `Plan: ${t.variants ? (cur.variant ? `the ${cur.variant === 'module' ? 'module' : 'shell'} version, ` : 'no version picked yet, ') : ''}`
        + `runs on ${hosts.length - skipped.length} of ${hosts.length} servers${skipped.length ? ` (skips ${skipped.join(', ')})` : ''}`
        + `${t.prep ? (cur.prep ? ', pre-task added' : ', no pre-task') : ''}.`;
    }

    function render(fb = null) {
      const t = order[i];
      let n = 0;
      const needVariant = t.variants && !cur.variant;
      root.innerHTML = toHTML(html`
        <div class="meter"><span>task <b>${i + 1}/${order.length}</b></span><span>score <b>${score}</b></span><span>outages <b>${outages.length}</b></span></div>
        <div class="box stack">
          <div><b>${t.name}</b> <span class="tag">STIG</span> <span class="small muted">${t.rule}</span></div>
          ${t.variants ? '' : html`<pre class="mono" style="${PRE}">${withWhen(t.yaml)}</pre>`}
        </div>
        ${t.variants ? html`${step(++n, 'How should this task be written?', 'Both do the same thing the first time.')}
          <div class="grid2">${t.vorder.map((v) => html`<div class="stack" style="gap:6px">
            <pre class="mono" style="${PRE}">${withWhen(t.variants[v])}</pre>
            <button type="button" class="btn btn-sm ${cur.variant === v ? 'primary' : ''}" data-variant="${v}" ${done ? 'disabled' : ''}>${cur.variant === v ? '✓ using this one' : 'use this one'}</button></div>`)}</div>` : ''}
        ${t.prep ? html`${step(++n, 'Optional pre-task', 'Runs first, on every server.')}
          <button type="button" class="btn ${cur.prep ? 'primary' : ''}" data-prep style="text-align:left;width:100%" aria-pressed="${cur.prep}" ${done ? 'disabled' : ''}>${cur.prep ? '✓ Added: ' : '+ Add: '}${t.prep.replace(/^Pre-task: /, '')}</button>` : ''}
        ${step(++n, 'Where does it run?', 'Read each server’s note. Skip one only if you can say why.')}
        <div class="stack">${hosts.map(hostRow)}</div>
        ${done ? html`<div class="row" style="margin-top:14px"><button type="button" class="btn primary" data-next>${i + 1 < order.length ? 'Next task →' : 'Run playbook ▶'}</button></div>`
        : html`<p class="small" style="margin:14px 0 8px">${planLine(t)}</p>
          <div class="row">
            <button type="button" class="btn primary" data-commit ${needVariant ? 'disabled' : ''}>Add to playbook →</button>
            <button type="button" class="btn" data-dry ${needVariant ? 'disabled' : ''}>🧪 Dry run (--check) · −1</button>
            ${needVariant ? html`<span class="small muted">Pick how it’s written first.</span>` : ''}
          </div>
          ${cur.dry ? html`<p class="small ${cur.dry.some((d) => d.bad) ? 'bad' : 'good'}" style="margin:8px 0 0">${cur.dry.some((d) => d.bad) ? 'Dry run: something would break. See the red line on the server above.' : 'Dry run: nothing would break with this plan.'}</p>` : ''}`}
        ${fb ? html`<div class="box feedback ${fb.lines.some((l) => l.bad) ? 'badfb' : ''}" style="margin-top:12px">
          <b class="${fb.lines.some((l) => l.bad) ? 'bad' : 'good'}">${fb.lines.some((l) => l.bad) ? 'Added, with problems.' : 'Clean task.'}</b> ${fb.pts >= 0 ? '+' : ''}${fb.pts}
          ${fb.lines.length ? html`<ul class="small" style="margin:6px 0 0;padding-left:18px">${fb.lines.map((l) => html`<li class="${l.bad ? 'bad' : ''}">${l.text}</li>`)}</ul>` : ''}
          <p class="small" style="margin:6px 0 0">${t.why}</p></div>` : ''}`);
      if (fb) { root.querySelector('[data-next]')?.focus({ preventScroll: true }); root.querySelector('.feedback')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    }
    function dryRun() {
      const t = order[i];
      cur.dry = hosts.map((h, k) => cur.hosts[k].mode === 'skip' ? { text: 'skipped (when: condition)' }
        : safeOn(t, h) ? { text: t.breaks?.[h.role] ? 'ok. The pre-task covers it.' : 'ok' }
        : { bad: true, text: `would fail. ${t.breaks[h.role]}` });
      score -= 1;
      render();
    }

    function commit() {
      const t = order[i], fb = { pts: 0, lines: [] };
      hosts.forEach((h, k) => {
        const c = cur.hosts[k], hurt = t.breaks?.[h.role], safe = hurt && t.prep && cur.prep;
        if (c.mode === 'apply') {
          stats[k].ok++;
          if (t.variants && cur.variant === 'shell') stats[k].shell++;
          if (hurt && !safe) { fb.pts -= 10; stats[k].failed++; outages.push(`${h.name}: ${t.name}`); fb.lines.push({ bad: true, text: `${h.name}: ${hurt}` }); }
          else { fb.pts += 2; if (safe) fb.lines.push({ text: `${h.name}: the pre-task made it safe. Compliant and still working.` }); }
          return;
        }
        stats[k].skipped++;
        if (c.just === 'poam' && hurt) {
          fb.pts += t.prep ? 1 : 2; exceptions.push(`${h.name}: ${t.name}`);
          fb.lines.push({ text: t.prep ? `${h.name}: documented exception. Fine, but the pre-task would have fixed it outright.` : `${h.name}: documented exception with a fix date. That’s what an assessor wants to see.` });
        } else {
          fb.pts -= 3; gaps.push(`${h.name}: ${t.name}`);
          fb.lines.push({ bad: true, text: `${h.name}: ${!c.just ? 'skipped with no reason written down. That’s a finding, not an exception.' : !hurt ? 'nothing breaks here. Convenience isn’t risk acceptance.' : 'an assessor won’t accept that reason. It counts as a gap.'}` });
        }
      });
      if (t.variants) idem.push({ t, v: cur.variant, n: cur.hosts.filter((c) => c.mode === 'apply').length });
      score += fb.pts; done = true;
      render(fb);
    }

    function renderRun() {
      const total = order.length * hosts.length, applied = stats.reduce((a, s) => a + s.ok, 0);
      const pct = Math.round((applied / total) * 100), pad = Math.max(...hosts.map((h) => h.name.length)) + 2;
      const list = (xs, none) => (xs.length ? html`<ul class="small" style="margin:0;padding-left:18px">${xs.map((x) => html`<li>${x}</li>`)}</ul>` : html`<span class="small good">${none}</span>`);
      root.innerHTML = toHTML(html`
        <div class="meter"><span>run <b>${run}</b></span><span>score <b>${score}</b></span><span>compliance <b>${pct}%</b></span></div>
        <pre class="mono" style="${PRE}"><span class="muted">PLAY RECAP ${'*'.repeat(36)}</span>
${hosts.map((h, k) => { const s = stats[k], ch = run === 1 ? s.ok : s.shell; return html`<span class="${s.failed ? 'bad' : ch ? 'warn' : 'good'}">${h.name.padEnd(pad)}: ok=${s.ok} changed=${ch} failed=${s.failed} skipped=${s.skipped}</span>${k < hosts.length - 1 ? '\n' : ''}`; })}</pre>
        <p class="small muted">failed = a service health check after the play. skipped = hosts left out by a when: condition.${outages.length ? ' The compliance scan still counts broken hosts. It doesn’t know they’re down.' : ''}</p>
        <div class="grid2">
          <div class="box stack"><b>Broken services</b>${list(outages, 'None. Everything still works.')}</div>
          <div class="box stack"><b>Undocumented gaps</b>${list(gaps, 'None. Every skip has paperwork.')}</div>
        </div>
        <p class="small muted">Documented exceptions: ${exceptions.length ? exceptions.join('; ') : 'none'}.</p>
        ${run === 1 ? html`<p class="small">First run: everything applied reports changed. That’s expected. The real test is running it again on the same hosts.</p>
          <div class="row"><button type="button" class="btn primary" data-again>Run it again ↻</button></div>`
        : html`<div class="box feedback ${idem.some((x) => x.v === 'shell') ? 'badfb' : ''}"><b>Second run</b>
            <ul class="small" style="margin:6px 0 0;padding-left:18px">${idem.map((x) => (x.v === 'module'
              ? html`<li class="good">${x.t.name}: changed=0. The module saw the content was already right and left it alone. +5</li>`
              : html`<li class="bad">${x.t.name}: changed on ${x.n} host${x.n === 1 ? '' : 's'} again. shell: echo >> doesn’t check first, so ${x.t.rerun}</li>`))}</ul></div>
          <div class="row" style="margin-top:12px"><button type="button" class="btn primary" data-done>See results →</button></div>`}`);
    }

    root.addEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      const d = b.dataset;
      // Any change to the plan makes an earlier dry run out of date.
      if (d.toggle !== undefined) { const h = cur.hosts[+d.host]; h.mode = h.mode === 'skip' ? 'apply' : 'skip'; h.just = null; cur.dry = null; render(); }
      else if (d.just) { cur.hosts[+d.host].just = d.just; render(); }
      else if (d.variant) { cur.variant = d.variant; render(); }
      else if (d.prep !== undefined) { cur.prep = !cur.prep; cur.dry = null; render(); }
      else if (d.dry !== undefined) dryRun();
      else if (d.commit !== undefined) commit();
      else if (d.next !== undefined) {
        if (++i < order.length) { done = false; cur = fresh(); render(); return; }
        run = 1; renderRun(); scrollTo({ top: 0 });
      } else if (d.again !== undefined) {
        run = 2; score += idem.filter((x) => x.v === 'module').length * 5; renderRun();
      } else if (d.done !== undefined) {
        const idemOk = idem.every((x) => x.v === 'module');
        finish({
          score: Math.max(0, score), max: TASKS.length * HOSTS.length * 2 + TASKS.filter((t) => t.variants).length * 5,
          verdict: outages.length ? `${outages.length} service${outages.length === 1 ? '' : 's'} broke on the way to compliance.`
            : gaps.length ? `Nothing broke, but ${gaps.length} gap${gaps.length === 1 ? '' : 's'} had no paperwork.`
            : idemOk ? 'Compliant, still running, and boring on the second run.' : 'Safe and documented. The second run still changed things.',
          notes: [
            `Compliance ${Math.round((stats.reduce((a, s) => a + s.ok, 0) / (order.length * hosts.length)) * 100)}% with ${exceptions.length} documented exception${exceptions.length === 1 ? '' : 's'}.`,
            idemOk ? 'Both tricky tasks were written idempotently.' : 'At least one task used shell: echo >> and changed things on every run.',
          ],
        });
      }
    }
    render();
    return () => root.removeEventListener('click', onClick);
  },
};
