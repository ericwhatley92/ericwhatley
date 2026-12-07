// Audit Week: five days of audit logs. A few lines matter, most don’t, and some only look like they do.
// Flag the ones worth a ticket, check them against the approved-change list, then submit the weekly review.
import { html, toHTML } from '../utils.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const TIME = 210; // seconds until the review is due
const PTS = 15, FALSE = 5;
const REF = [
  ['Approved changes', ['CR-2207 (Mon): add tbrandt to Administrators on srv-web-01', 'CR-2211 (Wed 01:00–03:00): monthly patch window, all servers, run by svc.patch']],
  ['Removable media', ['Allowed only on ws-xfer-01, the scanning station. Blocked by policy everywhere else.']],
  ['People', ['On call this week: adm.cfen', 'jharlow left the company Monday. Account to be disabled at 17:00.']],
];
const FIND = {
  guess: { name: 'Password guessing that worked', why: 'Twelve bad passwords in four minutes, then a success, from a workstation nobody has seen before, on an account that just got admin rights. Reset it, find ws-tmp-09, and ask why the account never locked.' },
  group: { name: 'Admin rights with no change ticket', why: 'dkerr was added to Administrators and nothing on the approved list matches. Privilege changes need a ticket. Without one, treat it as unauthorized until someone explains.' },
  usb: { name: 'USB drive where removable media is banned', why: 'ws-eng-04 isn’t the scanning station. A drive mounted there is a policy violation and a way for data to leave, or malware to arrive.' },
  clear: { name: 'Security log cleared', why: 'Clearing the security log at 3 a.m. erases the evidence. Admins almost never need to. Attackers do it on the way out. Same account as Tuesday night’s guessing, too.' },
  ghost: { name: 'Disabled account logged on', why: 'jharlow left Monday and was disabled at 17:00. A VPN logon Thursday night means the disable didn’t stick or someone turned it back on.' },
  svc: { name: 'New service at 2 a.m.', why: 'A new service running as SYSTEM, installed at 2 a.m. Friday, outside any patch window or change. Services are a favorite way to stay on a box.' },
};
const LOCK = 'A lockout, then a help-desk reset with a ticket eight minutes later. Someone forgot their password over the weekend.';
const PATCH = 'Patch night. CR-2211 covers 01:00–03:00 on every server. A reboot storm inside the window is the plan working.';
const NOISE_WHY = 'Routine. It fits the normal pattern for that host and user, and nothing else points at it.';
// [day, time, host, user, event, finding id | 'ok' (looks bad, is fine), why it’s fine]
const KEY = [
  [0, '09:05', 'srv-web-01', 'adm.pvoss', 'tbrandt added to group Administrators', 'ok', 'Matches CR-2207: same person, same host, same day. Approved. This is why the change list stays open while you read.'],
  [0, '10:47', 'ws-eng-04', 'asingh', 'USB mass storage mounted (64 GB, unknown vendor)', 'usb'],
  [0, '13:30', 'ws-xfer-01', 'rlopez', 'USB mass storage mounted, malware scan passed', 'ok', 'ws-xfer-01 is the one place removable media is allowed, and it got scanned. That’s the control working.'],
  [0, '17:00', 'dc-01', 'adm.pvoss', 'account disabled: jharlow', 'ok', 'Offboarding on schedule. Not a finding, but worth remembering by Thursday.'],
  [1, '08:12', 'ws-fin-03', 'mkowal', 'account locked out', 'ok', LOCK],
  [1, '08:20', 'dc-01', 'helpdesk.ops', 'password reset for mkowal (ticket HD-4471)', 'ok', LOCK],
  [1, '22:37', 'ws-tmp-09', 'tbrandt', 'logon failure (bad password) ×12 in 4 minutes', 'guess'],
  [1, '22:41', 'ws-tmp-09', 'tbrandt', 'logon success', 'guess'],
  [2, '01:04', 'srv-web-01', 'svc.patch', 'patch installed (monthly rollup)', 'ok', PATCH],
  [2, '01:09', 'srv-web-01', 'svc.patch', 'system restart', 'ok', PATCH],
  [2, '01:12', 'srv-db-01', 'svc.patch', 'patch installed (monthly rollup)', 'ok', PATCH],
  [2, '01:15', 'srv-db-01', 'svc.patch', 'service installed: PatchAgent', 'ok', 'Installed by svc.patch inside the CR-2211 window. Expected. Who, when and which change all line up.'],
  [2, '01:18', 'srv-db-01', 'svc.patch', 'system restart', 'ok', PATCH],
  [2, '01:21', 'srv-app-02', 'svc.patch', 'system restart', 'ok', PATCH],
  [2, '01:24', 'srv-files-01', 'svc.patch', 'system restart', 'ok', PATCH],
  [2, '16:10', 'srv-files-01', 'adm.pvoss', 'dkerr added to group Administrators', 'group'],
  [3, '03:12', 'srv-app-02', 'tbrandt', 'security log cleared', 'clear'],
  [3, '21:14', 'vpn-gw', 'jharlow', 'logon success (VPN)', 'ghost'],
  [3, '23:50', 'srv-web-01', 'adm.cfen', 'after-hours logon', 'ok', 'adm.cfen is on call this week. Late logons are the job.'],
  [4, '02:07', 'srv-db-01', 'SYSTEM', 'service installed: WinHlpSvc (runs as SYSTEM)', 'svc'],
  [4, '02:07', 'srv-db-01', 'SYSTEM', 'service started: WinHlpSvc', 'svc'],
];
// [host, user, event, earliest hour, latest hour (exclusive)]
const NOISE = [
  ['ws-eng-04', 'asingh', 'logon success', 7, 9], ['ws-eng-11', 'dkerr', 'logon success', 7, 10],
  ['ws-fin-03', 'mkowal', 'logon success', 8, 9], ['ws-hr-02', 'lnguyen', 'logon success', 8, 10],
  ['ws-eng-11', 'dkerr', 'screen unlocked', 10, 16], ['ws-hr-02', 'lnguyen', 'logoff', 16, 18],
  ['ws-eng-04', 'asingh', 'logoff', 16, 18], ['srv-files-01', 'svc.backup', 'backup completed', 23, 24],
  ['srv-db-01', 'svc.backup', 'backup completed', 23, 24], ['ws-fin-03', 'mkowal', 'file share opened (finance)', 9, 16],
  ['ws-eng-11', 'dkerr', 'logon failure (bad password)', 8, 9], ['dc-01', 'SYSTEM', 'group policy refreshed', 0, 24],
  ['srv-web-01', 'SYSTEM', 'antivirus definitions updated', 5, 6], ['ws-hr-02', 'lnguyen', 'password changed (expired, user-initiated)', 9, 11],
  ['srv-app-02', 'svc.report', 'scheduled task ran: nightly-report', 22, 23], ['ws-eng-04', 'asingh', 'print job sent (14 pages)', 10, 15],
  ['dc-01', 'adm.pvoss', 'logon success', 8, 9],
];
const pad = (n) => String(n).padStart(2, '0');
const rnd = (n) => (Math.random() * n) | 0;
function noise() {
  const out = [];
  DAYS.forEach((_, d) => {
    for (let k = 0, n = 5 + rnd(2); k < n; k++) {
      const [host, user, ev, a, b] = NOISE[rnd(NOISE.length)];
      out.push({ d, t: `${pad(a + rnd(b - a))}:${pad(rnd(60))}`, host, user, ev, f: 'noise' });
    }
  });
  return out;
}

export default {
  id: 'audit', title: 'Audit Week', icon: '🔎',
  tagline: 'A week of audit logs and a review due Friday. Find what matters before it finds you.',
  howto: [
    'Five days of audit logs from a small system, about fifty lines. Most of it is routine.',
    'Six events deserve a ticket. Flag any line from each one. Some are a single line. Some are a pattern across a few.',
    'Some lines look alarming and are fine. Check the reference box: approved changes, where USB drives are allowed, who’s on call.',
    `+${PTS} per real finding, −${FALSE} per false flag. You have three and a half minutes before the review is due.`,
  ],
  learned: [
    'Continuous monitoring is the part of the Risk Management Framework that happens after the system is authorized: keep checking the controls every week so the authorization stays true.',
    'Audit logs only help if someone reads them. A log nobody reviews is a detailed record of what you missed.',
    'Most scary-looking events are explained by an approved change, a patch window or a help-desk ticket. Correlating with those is most of the job.',
    'A cleared security log is a red flag on its own. Admins rarely need to clear it, and attackers almost always want to.',
    'Removable media rules exist because a USB drive is the easiest way for data to walk out, or for malware to walk in.',
  ],
  start(root, finish) {
    const lines = [...KEY.map(([d, t, host, user, ev, f, why]) => ({ d, t, host, user, ev, f, why })), ...noise()]
      .sort((a, b) => a.d - b.d || a.t.localeCompare(b.t)).map((x, id) => ({ ...x, id }));
    const flags = new Set(), N = Object.keys(FIND).length;
    let day = 0, left = TIME, done = false, ended = false, r = null;
    const clock = () => `${(left / 60) | 0}:${pad(left % 60)}`;
    const stamp = (l) => `${DAYS[l.d]} ${l.t} · ${l.host} · ${l.user}`;

    function render() {
      root.innerHTML = toHTML(html`
        <div class="meter"><span>flagged <b>${flags.size}</b></span><span>lines <b>${lines.length}</b></span><span>review due in <b data-clock>${clock()}</b></span></div>
        <div class="box small stack" style="gap:6px">${REF.map(([h, items]) => html`<div><b>${h}</b>${items.map((x) => html`<div class="muted">${x}</div>`)}</div>`)}</div>
        <div class="row" style="margin:12px 0 8px" role="group" aria-label="Day">${DAYS.map((n, d) => {
          const c = lines.filter((l) => l.d === d && flags.has(l.id)).length;
          return html`<button type="button" class="chip ${d === day ? 'on' : ''}" data-day="${d}" aria-pressed="${d === day}">${n}${c ? ` ⚑${c}` : ''}</button>`;
        })}</div>
        <ul style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px">${lines.filter((l) => l.d === day).map((l) => {
          const on = flags.has(l.id);
          return html`<li class="box" style="display:flex;gap:10px;align-items:center;padding:8px 10px;${on ? 'border-color:var(--warn)' : ''}">
            <div style="flex:1;min-width:0"><div class="mono small muted" style="overflow-wrap:anywhere">${stamp(l)}</div><div style="overflow-wrap:anywhere">${l.ev}</div></div>
            <button type="button" class="chip ${on ? 'on' : ''}" data-flag="${l.id}" aria-pressed="${on}" aria-label="${on ? 'Unflag' : 'Flag'}: ${l.ev}">${on ? '⚑ flagged' : 'flag'}</button>
          </li>`;
        })}</ul>
        <div class="row" style="margin-top:14px">
          ${day < DAYS.length - 1 ? html`<button type="button" class="btn" data-day="${day + 1}">Next day: ${DAYS[day + 1]} →</button>` : ''}
          <button type="button" class="btn primary" data-submit>Submit the weekly review</button>
        </div>`);
    }
    function submit(timeout = false) {
      done = true; clearInterval(timer);
      const found = Object.keys(FIND).filter((k) => lines.some((l) => l.f === k && flags.has(l.id)));
      const wrong = lines.filter((l) => flags.has(l.id) && !FIND[l.f]);
      r = { found, wrong, timeout, missed: N - found.length, score: Math.max(0, found.length * PTS - wrong.length * FALSE) };
      root.innerHTML = toHTML(html`
        <div class="meter"><span>score <b>${r.score}</b></span><span>found <b>${found.length}/${N}</b></span><span>false flags <b>${wrong.length}</b></span></div>
        ${timeout ? html`<div class="box feedback badfb small">Time’s up. The review went in with whatever was flagged.</div>` : ''}
        <div class="stack" style="margin-top:12px">
          ${Object.keys(FIND).map((k) => {
            const ok = found.includes(k);
            return html`<div class="box feedback ${ok ? '' : 'badfb'}"><b class="${ok ? 'good' : 'bad'}">${ok ? '✓ Found' : '✗ Missed'}: ${FIND[k].name}</b> ${ok ? `+${PTS}` : ''}
              ${lines.filter((l) => l.f === k).map((l) => html`<div class="mono small muted" style="margin-top:4px;overflow-wrap:anywhere">${stamp(l)} · ${l.ev}</div>`)}
              <p class="small" style="margin:6px 0 0">${FIND[k].why}</p></div>`;
          })}
          ${wrong.map((l) => html`<div class="box feedback badfb"><b class="warn">False flag</b> −${FALSE}
            <div class="mono small muted" style="margin-top:4px;overflow-wrap:anywhere">${stamp(l)} · ${l.ev}</div>
            <p class="small" style="margin:6px 0 0">${l.why || NOISE_WHY}</p></div>`)}
        </div>
        <div class="row" style="margin-top:14px"><button type="button" class="btn primary" data-done>See results →</button></div>`);
      root.querySelector('[data-done]')?.focus({ preventScroll: true });
      root.scrollIntoView({ block: 'start' });
    }
    const timer = setInterval(() => {
      if (done) return;
      left--;
      const c = root.querySelector('[data-clock]');
      if (c) c.textContent = clock();
      if (left <= 0) submit(true);
    }, 1000);

    root.addEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.done !== undefined && !ended) {
        ended = true;
        finish({
          score: r.score, max: N * PTS,
          verdict: r.missed === 0 ? (r.wrong.length ? 'All six found, plus some noise.' : 'Clean review. Nothing slipped past.')
            : r.missed <= 2 ? `${r.missed} finding${r.missed > 1 ? 's' : ''} slipped through.` : 'The logs saw it. The review didn’t.',
          notes: [`You found ${r.found.length} of ${N} and flagged ${r.wrong.length} ${r.wrong.length === 1 ? 'line that was' : 'lines that were'} fine.`,
            ...(r.timeout ? ['The clock ran out before you submitted.'] : [])],
        });
        return;
      }
      if (done) return;
      if (b.dataset.flag !== undefined) {
        const id = +b.dataset.flag;
        flags.has(id) ? flags.delete(id) : flags.add(id);
        render(); root.querySelector(`[data-flag="${id}"]`)?.focus();
      } else if (b.dataset.day !== undefined) {
        day = +b.dataset.day; render(); root.querySelector(`[data-day="${day}"]`)?.focus();
      } else if (b.dataset.submit !== undefined) submit();
    }
    render();
    return () => { clearInterval(timer); root.removeEventListener('click', onClick); };
  },
};
