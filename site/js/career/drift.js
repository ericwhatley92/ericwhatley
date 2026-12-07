// Drift: the nightly drift report found resources where AWS no longer matches the Terraform code.
// For each one, read the backstory and decide: revert, codify, or escalate.
import { html, toHTML } from '../utils.js';

const CHOICES = [
  { id: 'revert', label: '↩ Revert', sub: 'terraform apply. Code wins.' },
  { id: 'codify', label: '✎ Codify', sub: 'Update the code to match live.' },
  { id: 'escalate', label: '🚨 Escalate', sub: 'Possible incident. Investigate.' },
];
// pts: score for each choice. bad: what happens on the worst choice.
const ITEMS = [
  { res: 'aws_instance.worker', attr: 'instance_type', code: '"t3.large"', live: '"m5.2xlarge"',
    src: '#ops-oncall · 01:14 last night', log: 'Bumped the worker to m5.2xlarge, queue is 40k deep. Incident still open. Please nobody touch it.',
    pts: { codify: 10, revert: -15, escalate: -3 },
    bad: { revert: 'Terraform shrank the worker mid-incident. The queue backs up, the pager goes off, and the on-call learns your name.' },
    why: 'A legit emergency fix during a live incident. Reverting it now recreates the outage. Codify it, then right-size after the postmortem.' },
  { res: 'aws_security_group.bastion', attr: 'ingress 22 cidr_blocks', code: '["10.20.0.0/16"]', live: '["10.20.0.0/16", "0.0.0.0/0"]',
    src: '#platform-chat · 3 weeks ago', log: 'Opening 22 to everywhere for a sec, the VPN is being weird. Will close it after.',
    pts: { revert: 10, escalate: 6, codify: -20 },
    bad: { codify: 'SSH open to the whole internet is now the documented design. Every scanner on earth agrees.' },
    why: '“For a sec” was three weeks ago. Known person, known reason: code wins, close it. A look at the bastion’s login logs for those three weeks wouldn’t hurt either.' },
  { res: 'aws_s3_bucket_public_access_block.logs', attr: 'block_public_acls', code: 'true', live: 'false',
    src: 'CloudTrail · Sunday 03:12', log: 'PutPublicAccessBlock by role ci-deployer-old. No pipeline ran at that time. No ticket. No commit.',
    pts: { escalate: 10, revert: 3, codify: -20 },
    bad: { codify: 'You made a public log bucket official. Logs are where secrets go to be found.' },
    why: 'A risky change nobody can explain, made by an automation role at 3 a.m. while no automation ran. That’s a security signal. Lock it down, rotate the role’s credentials, find out who.' },
  { res: 'aws_instance.api', attr: 'tags', code: '{ Owner = "platform" }', live: '{ Owner = "platform", CostCenter = "4410" }',
    src: 'Email from Finance', log: 'We added CostCenter tags in the console so the quarterly cost report works. Hope that’s ok!',
    pts: { codify: 10, revert: -5, escalate: -3 },
    why: 'Harmless and useful. Put the tag in code, or the next apply strips it and Finance’s report quietly breaks.' },
  { res: 'aws_autoscaling_group.web', attr: 'max_size', code: '6', live: '24',
    src: 'Change log', log: 'Raised web max to 24 for the spring sale. Change approved. (The sale ended five weeks ago.)',
    pts: { revert: 10, codify: -5, escalate: -3 },
    why: 'It was legit, and it’s over. Revert it. Codifying turns a one-week exception into the permanent budget.' },
  { res: 'aws_iam_role_policy.reporting', attr: 'policy', code: 'Action: s3:GetObject  Resource: reports/*', live: 'Action: *  Resource: *',
    src: 'CloudTrail', log: 'PutRolePolicy by user admin-legacy-07. That account belongs to someone who left in March. Last login: 4 days ago.',
    pts: { escalate: 10, revert: 3, codify: -20 },
    bad: { codify: 'Admin-on-everything is now in the code, reviewed and approved. By you.' },
    why: 'Full admin, granted by an account that should be disabled. Reverting the policy leaves whoever did it with the keys. Disable the account and investigate.' },
  { res: 'aws_db_instance.orders', attr: 'backup_retention_period', code: '7', live: '1',
    src: '#dev-chat', log: 'Dropped backup retention to 1 day to save money, it’s just staging. (The resource is in the prod account.)',
    pts: { revert: 10, codify: -15, escalate: -3 },
    bad: { codify: 'Prod now keeps one day of backups, on purpose, in writing. The auditor would like a word.' },
    why: 'An honest mistake in the wrong account. Revert it. Backup retention is audit evidence, and one day of it isn’t much of a recovery plan.' },
  { res: 'aws_security_group.db', attr: 'ingress 5432 cidr_blocks', code: '["10.10.0.0/16"]', live: '["10.10.0.0/16", "10.30.0.0/16"]',
    src: 'Change ticket CHG-1182 · approved', log: 'Peer the new analytics network and let it reach the database. Applied in the console during the maintenance window. The PR is still open.',
    pts: { codify: 10, revert: -10, escalate: -3 },
    bad: { revert: 'Analytics lost database access. They followed the process and got punished for it.' },
    why: 'Approved, scoped and documented. Merge the PR so the code matches. The only thing missing was the last step.' },
  { res: 'aws_launch_template.batch', attr: 'image_id', code: 'ami-0a11 (January image)', live: 'ami-0c42 (March image, patched)',
    src: 'Patch automation log', log: 'Patch window: rebuilt batch hosts on the March image. 14 critical CVEs closed. Terraform PR opened, waiting on review.',
    pts: { codify: 10, revert: -10, escalate: -3 },
    bad: { revert: 'Terraform rolled the hosts back to January. Fourteen critical CVEs, back by popular demand.' },
    why: 'Patching changed it, on schedule, on purpose. Merge the PR. Reverting reinstalls known critical vulnerabilities.' },
  { res: 'aws_cloudtrail.main', attr: 'enable_logging', code: 'true', live: 'false',
    src: 'CloudTrail · last event before it went quiet', log: 'StopLogging called at 02:47 by an access key last used from a network range nobody recognizes.',
    pts: { escalate: 10, revert: 3, codify: -20 },
    bad: { codify: 'Audit logging is now officially off. Whoever did this thanks you.' },
    why: 'Turning off the audit trail is an attacker’s first move. This is an incident, not drift. Re-enable it, revoke the key, and work out what happened in the dark.' },
];
const best = (it) => Object.keys(it.pts).reduce((a, k) => (it.pts[k] > it.pts[a] ? k : a));
const label = (id) => CHOICES.find((c) => c.id === id).label;

export default {
  id: 'drift', title: 'Drift', icon: '🌊',
  tagline: 'The nightly drift report is in. Ten things in AWS no longer match the code. Some are fine. Some are not.',
  howto: [
    'Each card shows a resource where the live value in AWS differs from the Terraform code, plus whatever backstory exists.',
    'Revert puts the code’s value back. Codify updates the code to match what’s live. Escalate treats it as a possible security incident.',
    'Reverting a real emergency fix causes an outage. Codifying a security hole makes it permanent. Those cost the most.',
    'Ten items. The audit is next month, so this is the cheap time to find them.',
  ],
  learned: [
    'Drift is when the real infrastructure no longer matches the code that’s supposed to describe it, usually because someone changed it by hand.',
    'Code should be the source of truth. It’s reviewed, versioned, and repeatable. The console is none of those things.',
    'Console changes during an incident are fine. Codify them afterward, or the next apply quietly undoes the fix.',
    'Some drift is a security signal: a risky change with no ticket, no owner, or a strange time of night deserves an investigation, not a revert.',
    'Running drift detection in CI every day catches these while the story is fresh, instead of during an audit months later.',
  ],
  start(root, finish) {
    const order = [...ITEMS].sort(() => Math.random() - 0.5);
    let i = 0, score = 0, right = 0, outages = 0, holes = 0, answered = false;
    const val = (v) => html`<code class="mono" style="word-break:break-all;font-size:13px">${v}</code>`;

    function render(fb = null) {
      const it = order[i];
      root.innerHTML = toHTML(html`
        <div class="meter"><span>drift <b>${i + 1}/${order.length}</b></span><span>score <b>${score}</b></span><span>outages <b>${outages}</b></span><span>holes <b>${holes}</b></span></div>
        <div class="box"><span class="warn mono">~</span> <b class="mono" style="word-break:break-all">${it.res}</b> <span class="muted small">· ${it.attr}</span></div>
        <div class="grid2" style="margin-top:12px">
          <div class="box stack"><span class="muted small mono">in code (main.tf)</span>${val(it.code)}</div>
          <div class="box stack"><span class="muted small mono">live in AWS</span>${val(it.live)}</div>
        </div>
        <div class="box stack" style="margin-top:12px"><span class="muted small mono">${it.src}</span><p style="margin:0">“${it.log}”</p></div>
        <div class="row" style="margin-top:14px">
          ${answered ? html`<button type="button" class="btn primary" data-next>${i + 1 < order.length ? 'Next drift →' : 'See results →'}</button>`
          : CHOICES.map((c) => html`<button type="button" class="btn" data-pick="${c.id}">${c.label} <span class="small muted">${c.sub}</span></button>`)}
        </div>
        ${fb ? html`<div class="box feedback ${fb.pts > 0 ? '' : 'badfb'}" style="margin-top:12px"><b class="${fb.pts >= 10 ? 'good' : fb.pts > 0 ? 'warn' : 'bad'}">${fb.head}</b> ${fb.pts >= 0 ? '+' : ''}${fb.pts}
          ${fb.bad ? html`<p class="small bad" style="margin:6px 0 0">${fb.bad}</p>` : ''}
          <p class="small" style="margin:6px 0 0">${it.why}</p></div>` : ''}`);
    }
    function decide(pick) {
      const it = order[i], pts = it.pts[pick], want = best(it);
      let head;
      if (pick === want) { right++; head = 'Right call.'; }
      else if (pts > 0) head = `Partly. The better call was ${label(want)}.`;
      else if (pick === 'revert' && pts <= -10) { outages++; head = 'Outage.'; }
      else if (pick === 'codify' && pts <= -15) { holes++; head = 'You codified a security hole.'; }
      else head = `Not this one. The right call was ${label(want)}.`;
      score += pts; answered = true;
      render({ pts, head, bad: it.bad?.[pick] });
    }
    root.addEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.pick) decide(b.dataset.pick);
      else if (b.dataset.next !== undefined) {
        if (++i < order.length) { answered = false; render(); return; }
        finish({
          score: Math.max(0, score), max: ITEMS.reduce((a, x) => a + x.pts[best(x)], 0),
          verdict: holes ? `${holes} security hole${holes === 1 ? '' : 's'} made official.`
            : outages ? `${outages} outage${outages === 1 ? '' : 's'} by terraform apply.`
            : right === order.length ? 'Code is the truth again.' : 'Nothing broke. A few calls could be sharper.',
          notes: [`You made ${right} of ${order.length} calls right, caused ${outages} outage${outages === 1 ? '' : 's'} and codified ${holes} hole${holes === 1 ? '' : 's'}.`],
        });
      }
    }
    render();
    return () => root.removeEventListener('click', onClick);
  },
};
