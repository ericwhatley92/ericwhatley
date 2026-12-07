// Change Board: you chair the change control board for a fielded system. Approve what’s ready,
// send back what isn’t (and say what’s missing), and reject what shouldn’t happen at all.
import { html, toHTML } from '../utils.js';

const TESTS = { none: 'none', unit: 'unit tests only', regression: 'full regression', lab: 'tested on the lab system' };
const SIA = { done: 'done', none: 'not done', claimed: '“no impact” (no reasoning given)' };
const DEFER = { tests: 'test evidence', sia: 'a security impact analysis', rollback: 'a rollback plan', timing: 'after the test event' };
// best: full-credit answers. part: defensible but not quite. stab: stability gained by approving a good one.
// risk/hit: what happens if a bad one gets approved.
const CARDS = [
  { id: 'CR-212', sum: 'Vendor security patch for the remote-access service', who: 'Cyber team', sched: 'half a day, inside the patch window',
    test: 'lab', sia: 'done', rb: true, urg: 'high: exploit code is public', note: 'The same patch has run on the lab system for a week.',
    best: ['approve'], part: [], stab: 10,
    why: 'Public exploit, lab-tested, analyzed, with a way back. This is what “ready” looks like. Sitting on it is the risky choice.' },
  { id: 'CR-215', sum: 'Quick config tweak so the status dashboard loads faster', who: 'Dashboard team', sched: 'none',
    test: 'unit', sia: 'claimed', rb: true, urg: 'low', note: 'Files touched: hostfw.profile (allowed_ports)',
    best: ['defer:sia'], part: ['reject', 'defer:tests'], risk: 20, hit: 'It opened a port on the host firewall. Nobody had checked what else could reach it.',
    why: 'A “quick tweak” to a firewall profile is a security change. It might be fine. Someone has to show it with a real security impact analysis.' },
  { id: 'CR-219', sum: 'New route planning module (4,200 lines)', who: 'Program manager', sched: '3 weeks of integration. The customer test event is next week.',
    test: 'unit', sia: 'done', rb: true, urg: 'medium: the customer asked for it', note: 'Touches the main display and the message bus.',
    best: ['defer:timing', 'reject'], part: ['defer:tests'], risk: 18, hit: 'Integration broke the message bus three days before the test event.',
    why: 'Nothing is wrong with the feature. The timing is wrong. Freeze the baseline before a test event and bring this back after.' },
  { id: 'CR-221', sum: 'Upgrade the logging library from 2.3 to 2.6', who: 'Software lead', sched: '1 day',
    test: 'regression', sia: 'done', rb: true, urg: 'medium: 2.3 is end of life', note: 'Release notes reviewed. No removed APIs are used.',
    best: ['approve'], part: [], stab: 4,
    why: 'Full regression, SIA done, rollback ready. Dependencies that never get upgraded turn into their own security findings.' },
  { id: 'CR-224', sum: 'Bump the version string to 4.10.0', who: 'Build engineer', sched: 'none',
    test: 'none', sia: 'claimed', rb: true, urg: 'low', note: '“No testing needed. It’s just a version string.”',
    best: ['defer:tests'], part: ['defer:sia'], risk: 15, hit: 'The installer compared “4.10.0” to “4.9.2” as text, decided it was a downgrade, and refused to install.',
    why: 'Installers, licenses and update checks all read that string. It still needs an install test on the lab system. “No security impact” is believable here. Missing tests is the real gap.' },
  { id: 'CR-227', sum: 'Fix misaligned labels on the status screen', who: 'UI developer', sched: '2 hours',
    test: 'regression', sia: 'done', rb: true, urg: 'low', note: 'SIA: display text only. No data, interface or permission changes.',
    best: ['approve'], part: [], stab: 2,
    why: 'Small, tested, analyzed, reversible. Making easy changes hard teaches people to stop bringing them to the board.' },
  { id: 'CR-230', sum: 'Add a column and migrate the track history table', who: 'Database developer', sched: '4 hours of downtime',
    test: 'lab', sia: 'done', rb: false, urg: 'medium', note: 'The migration rewrites 9 million rows in place.',
    best: ['defer:rollback'], part: ['reject'], risk: 22, hit: 'The migration failed halfway. With no rollback plan, the history table was down for two days.',
    why: 'Good tests, but a one-way change to real data needs a way back: a verified backup and a down-migration someone has actually run.' },
  { id: 'CR-233', sum: 'Turn off account lockout to cut help desk tickets', who: 'Operations', sched: 'none',
    test: 'none', sia: 'none', rb: true, urg: 'medium: “users are annoyed”', note: 'Account lockout is a required security control on this system.',
    best: ['reject'], part: ['defer:sia'], risk: 20, hit: 'Password guessing now gets unlimited tries.',
    why: 'This removes a required control to fix a support problem. Reject it, and fix the real problem another way, like self-service unlock.' },
  { id: 'CR-236', sum: 'Apply 12 new hardening settings from the updated baseline', who: 'Cyber team', sched: '1 day',
    test: 'lab', sia: 'done', rb: true, urg: 'high: due before the quarterly scan', note: 'Two settings broke a lab tool. Both have approved exceptions on file.',
    best: ['approve'], part: [], stab: 6,
    why: 'Tested, problems found in the lab instead of the field, exceptions written down. That’s how a baseline change should arrive.' },
];

export default {
  id: 'ccb', title: 'Change Board', icon: '🗳️',
  tagline: 'You chair the change control board. Everyone’s change is small, urgent and definitely fine.',
  howto: [
    'Change requests arrive one at a time for a system that’s already fielded. Each card shows the test evidence, the security impact analysis, the rollback plan and the schedule.',
    'Approve it, defer it (and say what’s missing), or reject it.',
    'Three meters keep you honest. Approve everything and stability drops. Defer everything and the schedule and the team’s trust drop.',
    'Read the notes. The summary is written by the person who wants the change.',
  ],
  learned: [
    'Configuration management means knowing exactly what’s in the baseline, and changing it only on purpose, with a record of why.',
    'A change control board exists to make changes safe, not to stop them. Its job is to ask the questions the requester was too close to ask.',
    'A security impact analysis comes before the change. “No impact” is a conclusion, and it needs reasoning, especially when the change touches a firewall.',
    'Test evidence and a rollback plan are what turn a risky change into a boring one. Boring is the goal.',
    '“Not yet, because we need X” keeps people coming back to the board. A bare “no” teaches them to go around it.',
  ],
  start(root, finish) {
    const order = [...CARDS].sort(() => Math.random() - 0.5);
    const m = { stability: 70, schedule: 70, trust: 70 };
    let i = 0, score = 0, choosing = false, fb = null, shipped = 0, blockedGood = 0;
    const clamp = (v) => Math.max(0, Math.min(100, v));
    const lvl = (v) => (v >= 60 ? 'good' : v >= 35 ? 'warn' : 'bad');
    const sgn = (v) => (v > 0 ? `+${v}` : `${v}`);
    const testCls = { none: 'bad', unit: 'warn', regression: 'good', lab: 'good' };
    const siaCls = { done: 'good', none: 'bad', claimed: 'warn' };
    const field = (k, v, cls) => html`<div class="small"><span class="muted">${k}:</span> <b class="${cls}">${v}</b></div>`;

    function render() {
      const c = order[i];
      root.innerHTML = toHTML(html`
        <div class="meter"><span>request <b>${i + 1}/${order.length}</b></span><span>score <b>${score}</b></span></div>
        <div class="meter">${Object.entries(m).map(([k, v]) => html`<span>${k} <b class="${lvl(v)}">${v}</b></span>`)}</div>
        <div class="box stack">
          <div class="row"><b class="mono">${c.id}</b><span class="tag ${c.urg.startsWith('high') ? 'bad' : c.urg.startsWith('medium') ? 'warn' : ''}">urgency: ${c.urg}</span></div>
          <b style="font-size:17px">${c.sum}</b>
          <span class="small muted">requested by ${c.who}</span>
          <div class="stack" style="gap:4px">
            ${field('schedule impact', c.sched, '')}
            ${field('test evidence', TESTS[c.test], testCls[c.test])}
            ${field('security impact analysis', SIA[c.sia], siaCls[c.sia])}
            ${field('rollback plan', c.rb ? 'yes' : 'no', c.rb ? 'good' : 'bad')}
          </div>
          <p class="small mono" style="margin:0;border-left:2px solid var(--line);padding-left:8px">${c.note}</p>
        </div>
        <div class="row" style="margin-top:14px">
          ${fb ? html`<button type="button" class="btn primary" data-next>${i + 1 < order.length ? 'Next request →' : 'Close the meeting →'}</button>`
          : choosing ? html`<span class="small">Not yet. Bring it back with:</span>${Object.entries(DEFER).map(([k, v]) => html`<button type="button" class="chip" data-choice="defer:${k}">${v}</button>`)}<button type="button" class="btn btn-sm" data-back>back</button>`
          : html`<button type="button" class="btn primary" data-choice="approve">✓ Approve</button><button type="button" class="btn" data-defer>⏸ Defer…</button><button type="button" class="btn" data-choice="reject">✗ Reject</button>`}
        </div>
        ${fb ? html`<div class="box feedback ${fb.good ? '' : 'badfb'}" style="margin-top:12px">
          <b class="${fb.good ? 'good' : 'bad'}">${fb.head}</b> +${fb.pts}
          <p class="small" style="margin:6px 0 0">${c.why}</p>
          <p class="small mono muted" style="margin:6px 0 0">stability ${sgn(fb.d[0])} · schedule ${sgn(fb.d[1])} · trust ${sgn(fb.d[2])}</p>
        </div>` : ''}`);
    }

    function decide(choice) {
      const c = order[i], ready = c.best.includes('approve');
      const grade = c.best.includes(choice) ? 'best' : c.part.includes(choice) ? 'part' : 'wrong';
      const pts = grade === 'best' ? 10 : grade === 'part' ? 4 : 0;
      let head, d;
      if (choice === 'approve') {
        shipped++;
        if (ready) { head = 'Approved. Good call.'; d = [c.stab, 3, 4]; }
        else { head = `Approved. ${c.hit}`; d = [-c.risk, -6, -3]; }
      } else if (ready) {
        blockedGood++;
        head = choice === 'reject' ? 'Rejected a change that was ready.' : 'Sent back a change that was ready.';
        d = [c.stab >= 6 ? -c.stab : 0, -6, choice === 'reject' ? -14 : -9];
      } else if (grade === 'best') {
        head = choice === 'reject' ? 'Rejected. Right call.' : `Deferred ${choice === 'defer:timing' ? 'until after the test event' : `for ${DEFER[choice.slice(6)]}`}. Right call.`; d = [2, 0, 3];
      } else if (grade === 'part') {
        head = choice === 'reject' ? 'Blocked, but “no” is heavier than this needs. “Not yet, because…” works better.' : 'Right to hold it, but that’s not the main gap.';
        d = [2, -2, -3];
      } else { head = 'Held it, but for the wrong reason. The requester fixes the wrong thing and comes back.'; d = [0, -4, -6]; }
      ['stability', 'schedule', 'trust'].forEach((k, j) => (m[k] = clamp(m[k] + d[j])));
      score += pts; choosing = false;
      fb = { good: grade !== 'wrong', head, pts, d };
      render();
    }

    root.addEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.choice) decide(b.dataset.choice);
      else if (b.dataset.defer !== undefined) { choosing = true; render(); }
      else if (b.dataset.back !== undefined) { choosing = false; render(); }
      else if (b.dataset.next !== undefined) {
        if (++i < order.length) { fb = null; render(); return; }
        const low = Math.min(m.stability, m.schedule, m.trust);
        const verdict = low >= 60 ? 'Stable baseline. The team still brings you their changes.'
          : m.stability === low && low < 40 ? 'The baseline is now more of a suggestion.'
          : m.trust === low && low < 40 ? 'The board is where changes go to wait.'
          : m.schedule === low && low < 40 ? 'Safe, careful, and late.'
          : 'The system held. Mostly.';
        finish({
          score: Math.max(0, score), max: CARDS.length * 10, verdict,
          notes: [
            `Final meters: stability ${m.stability}, schedule ${m.schedule}, trust ${m.trust}.`,
            `You approved ${shipped} of ${order.length} requests and held back ${blockedGood} that were ready to go.`,
          ],
        });
      }
    }
    render();
    return () => root.removeEventListener('click', onClick);
  },
};
