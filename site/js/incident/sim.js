// sim.js: the model behind /incident. A fictional company, an attacker with a plan, and a clock
// that only moves when you act. Every action costs minutes, and the attacker uses them.
// All of it is deterministic for a given seed, so a run can be replayed and explained.
import { rng } from '../lab/kit.js';

export const HOSTS = [
  { id: 'ana', name: 'ws-ana', role: 'Ana’s laptop (finance)', zone: 'Office', critical: 0 },
  { id: 'ben', name: 'ws-ben', role: 'Ben’s laptop (IT admin)', zone: 'Office', critical: 0 },
  { id: 'cara', name: 'ws-cara', role: 'Cara’s laptop (sales)', zone: 'Office', critical: 0 },
  { id: 'web', name: 'web-01', role: 'Customer website', zone: 'Servers', critical: 3 },
  { id: 'fs', name: 'files-01', role: 'File server', zone: 'Servers', critical: 2 },
  { id: 'db', name: 'db-01', role: 'Customer database', zone: 'Servers', critical: 3 },
  { id: 'dc', name: 'dc-01', role: 'Domain controller (all logins)', zone: 'Identity', critical: 5 },
  { id: 'bk', name: 'backup-01', role: 'Backup server', zone: 'Backup', critical: 1 },
];
export const C2 = 'cdn-update.example.net';
export const START = 30;             // you get the first alert 30 minutes after the phish
export const LIMIT = 8 * 60;         // the shift ends
export const ACTIONS = {
  investigate: { name: 'Investigate', mins: 15, d: 'Pull logs and look at the host. Tells you whether it’s compromised and what the attacker did there.' },
  image: { name: 'Capture evidence', mins: 30, d: 'Copy memory and disk before anything changes. Slow, but it’s the only record of what happened.' },
  isolate: { name: 'Isolate', mins: 5, d: 'Cut the host off the network. Stops the attacker using it, and stops the business using it too.' },
  rebuild: { name: 'Rebuild', mins: 60, d: 'Wipe and reinstall from a clean image. Removes the attacker for good, and any evidence with them.' },
  creds: { name: 'Reset privileged passwords', mins: 20, d: 'Invalidate stolen admin credentials. If the attacker still has a foothold, they watch you do it.' },
  block: { name: 'Block the C2 domain', mins: 10, d: 'Stop infected machines talking to the attacker’s server. Needs the domain from an investigation.' },
  brief: { name: 'Brief legal and leadership', mins: 10, d: 'Start the notification clock properly. Required soon after you learn customer data was touched.' },
  wait: { name: 'Watch for 15 minutes', mins: 15, d: 'Do nothing and see what the alerts say.' },
  declare: { name: 'Declare it contained', mins: 0, d: 'End the response. If the attacker still has a way in, you’ll find out in the debrief.' },
};

export function newGame(seed = (Date.now() % 1e6) | 0) {
  const r = rng(seed);
  const j = (a, b) => Math.round(a + r() * (b - a));
  const g = {
    seed, t: START, over: null, tipped: false, tippedAt: null, credsReset: false, c2Blocked: false, c2Known: false, briefedAt: null,
    exfil: 0, backupsGone: false, domainAdmin: false, ransomAt: null, downtime: 0,
    hosts: Object.fromEntries(HOSTS.map((h) => [h.id, { comp: false, since: null, isolated: false, imaged: false, rebuilt: false, known: 'unknown', investigated: false, evidenceLost: false, encrypted: false }])),
    alerts: [], mine: [], theirs: [], pending: [],
    // the attacker's plan: what, earliest minute, and what it needs
    plan: [
      { id: 'dump', at: 18, from: ['ana'], what: 'Dumped cached passwords on ws-ana, including the svc-backup admin account.' },
      { id: 'ben', at: j(22, 29), from: ['ana'], target: 'ben', what: 'Moved to ws-ben with svc-backup, quietly. No alert fired.', creds: true },
      { id: 'fs', at: j(50, 65), from: ['ana', 'ben'], target: 'fs', what: 'Logged in to files-01 with svc-backup.', creds: true, alert: [12, 'SMB logon to files-01 as svc-backup from an office laptop (unusual).'] },
      { id: 'dc', at: j(75, 95), from: ['ben', 'fs'], target: 'dc', what: 'Reached the domain controller and added itself to Domain Admins.', creds: true, alert: [20, 'Change to the Domain Admins group on dc-01.'], domainAdmin: true },
      { id: 'db', at: j(100, 120), from: ['fs', 'dc', 'ben'], target: 'db', what: 'Logged in to db-01 and started copying the customer table out.', creds: true, exfil: true },
      { id: 'bk', at: j(150, 175), from: ['dc', 'fs'], target: 'bk', what: 'Got into backup-01 and deleted the backup catalog.', creds: true, backups: true, alert: [5, 'Backup job failures on backup-01: catalog not found.'] },
      { id: 'ransom', at: j(235, 260), from: ['dc'], what: 'Pushed ransomware to every machine it could reach.', ransom: true },
    ],
  };
  infect(g, 'ana', 0, 'Ana opened a phishing attachment. A remote-access implant started calling home to ' + C2 + '.');
  alert(g, START, 'EDR: suspicious PowerShell spawned by a spreadsheet on ws-ana (finance).', 'high');
  return g;
}

// a host the attacker can use: compromised, connected, and reachable from their server. Once they're
// Domain Admin they also keep a backup channel on the domain controller that the C2 block doesn't cover.
const active = (g, id) => { const h = g.hosts[id]; return h.comp && !h.isolated && !h.rebuilt && (!g.c2Blocked || (id === 'dc' && g.domainAdmin)); };
const footholds = (g) => HOSTS.filter((h) => active(g, h.id)).map((h) => h.id);
function infect(g, id, t, what) { const h = g.hosts[id]; if (!h.comp) { h.comp = true; h.since = t; } g.theirs.push({ t, what }); }
function alert(g, t, text, sev = 'medium') { g.pending.push({ t, text, sev }); }

// run the attacker forward minute by minute
export function advance(g, mins) {
  for (let i = 0; i < mins && !g.over; i++) {
    g.t++;
    // downtime: business-critical systems that are isolated or being rebuilt
    for (const h of HOSTS) { const s = g.hosts[h.id]; if (h.critical && (s.isolated || s.encrypted) && !s.rebuilt) g.downtime += h.critical; }
    for (const a of g.pending.filter((x) => x.t <= g.t)) g.alerts.push(a);
    g.pending = g.pending.filter((x) => x.t > g.t);
    for (const step of g.plan) {
      if (step.done || g.t < step.at) continue;
      const from = step.from.filter((id) => active(g, id));
      const credsOk = !step.creds || !g.credsReset || g.domainAdmin;
      if (!from.length || !credsOk || (step.id !== 'dump' && !g.plan[0].done)) { step.at = g.t + 10; continue; } // try again later
      step.done = true;
      if (step.target) {
        if (g.hosts[step.target].isolated || g.hosts[step.target].rebuilt) { step.done = false; step.at = g.t + 15; continue; }
        infect(g, step.target, g.t, step.what);
      } else g.theirs.push({ t: g.t, what: step.what });
      if (step.alert) alert(g, g.t + step.alert[0], step.alert[1], step.domainAdmin ? 'high' : 'medium');
      if (step.domainAdmin) g.domainAdmin = true;
      if (step.backups) g.backupsGone = true;
      if (step.ransom) { ransom(g); return; }
    }
    // exfiltration: the database leaks while the attacker controls it
    if (active(g, 'db') && g.plan.find((s) => s.id === 'db').done) {
      const before = g.exfil;
      g.exfil = Math.min(100, g.exfil + 1.25);
      if (before < 15 && g.exfil >= 15) alert(g, g.t + 5, `Firewall: 2 GB uploaded from db-01 to ${C2} in the last 15 minutes.`, 'high');
    }
    if (g.t >= LIMIT) g.over = { why: 'time', t: g.t };
  }
  for (const a of g.pending.filter((x) => x.t <= g.t)) g.alerts.push(a);
  g.pending = g.pending.filter((x) => x.t > g.t);
}

function ransom(g) {
  const hit = HOSTS.filter((h) => !g.hosts[h.id].isolated && !g.hosts[h.id].rebuilt).map((h) => h.id);
  for (const id of hit) { g.hosts[id].encrypted = true; g.hosts[id].comp = true; }
  g.alerts.push({ t: g.t, text: `Ransom notes on ${hit.length} machines. Files encrypted.${g.backupsGone ? ' The backups were deleted first.' : ''}`, sev: 'high' });
  g.over = { why: 'ransom', t: g.t, hit };
}

// containment while the attacker still has another foothold tips them off: they speed up
function maybeTip(g, why) {
  if (g.tipped || g.c2Blocked) return;
  if (!footholds(g).length) return;
  g.tipped = true; g.tippedAt = g.t;
  g.theirs.push({ t: g.t, what: `Noticed ${why}, and sped up while it still had access.` });
  for (const s of g.plan) if (!s.done) s.at = g.t + Math.max(5, Math.round((s.at - g.t) / 2));
  const r = g.plan.find((s) => s.id === 'ransom');
  if (g.domainAdmin && !r.done) r.at = Math.min(r.at, g.t + 30);
}

export function can(g, act, id) {
  const h = id && g.hosts[id];
  if (g.over) return false;
  if (act === 'investigate') return !h.rebuilt;
  if (act === 'image') return !h.imaged && !h.rebuilt;
  if (act === 'isolate') return !h.isolated && !h.rebuilt;
  if (act === 'rebuild') return !h.rebuilt;
  if (act === 'creds') return !g.credsReset;
  if (act === 'block') return g.c2Known && !g.c2Blocked;
  if (act === 'brief') return g.briefedAt == null;
  if (act === 'declare') return true;
  return true;
}

export function act(g, a, id) {
  if (!can(g, a, id)) return;
  const A = ACTIONS[a], h = id && g.hosts[id], name = id && HOSTS.find((x) => x.id === id).name;
  const t0 = g.t;
  if (a === 'declare') { g.mine.push({ t: t0, what: 'Declared the incident contained' }); g.over = { why: 'declared', t: g.t, clean: evicted(g) }; return; }
  if (a === 'rebuild') h.isolated = true; // offline while it's rebuilt
  advance(g, A.mins);
  if (g.over?.why === 'ransom') { g.mine.push({ t: t0, what: `${A.name}${name ? ` ${name}` : ''} (interrupted)` }); return; }
  let note = '';
  if (a === 'investigate') {
    h.investigated = true;
    h.known = h.comp ? 'compromised' : 'clean';
    if (h.comp) {
      g.c2Known = true;
      note = `${name} is compromised (since about ${clock(h.since)}). Implant beaconing to ${C2}.`;
      if (id === 'ana') note += ' Password-dumping tool ran here: svc-backup’s credentials are stolen.';
      if (id === 'dc') note += ' The attacker is a Domain Admin, with a second channel over DNS that a domain block won’t stop.';
      if (id === 'db') note += ` About ${Math.round(g.exfil)}% of the customer table has left the network.`;
      if (id === 'bk' && g.backupsGone) note += ' The backup catalog was deleted.';
    } else note = `${name} looks clean${h.isolated ? ' (it’s isolated)' : ''}.`;
    if (!h.imaged && h.comp && h.since < g.t - 120) note += ' Some older logs have already rolled over.';
  }
  if (a === 'image') { h.imaged = true; note = `Memory and disk of ${name} captured.${h.comp ? ' The attacker’s tools are in it.' : ''}`; }
  if (a === 'isolate') { h.isolated = true; h.known = h.known === 'unknown' ? 'isolated' : h.known; note = `${name} is off the network.`; if (h.comp) maybeTip(g, `${name} going dark`); }
  if (a === 'rebuild') {
    if (h.comp && !h.imaged) { h.evidenceLost = true; note = `${name} rebuilt. Whatever the attacker left there is gone, including the evidence.`; }
    else note = `${name} rebuilt from a clean image.`;
    if (h.comp) maybeTip(g, `${name} being wiped`);
    h.rebuilt = true; h.isolated = false; h.encrypted = false; h.known = 'rebuilt';
  }
  if (a === 'creds') { g.credsReset = true; note = g.domainAdmin ? 'Passwords reset, but the attacker already made its own Domain Admin account. A reset of a few accounts doesn’t remove that.' : 'Privileged passwords reset. Stolen credentials no longer work.'; maybeTip(g, 'its stolen passwords stop working'); }
  if (a === 'block') { g.c2Blocked = true; note = `Outbound traffic to ${C2} blocked. The implants can’t reach their operator.`; }
  if (a === 'brief') { g.briefedAt = g.t; note = 'Legal and leadership are briefed. The notification decisions now have owners.'; }
  if (a === 'wait') note = 'Watched the alerts.';
  g.mine.push({ t: t0, what: `${A.name}${name ? ` ${name}` : ''}`, note });
}

// the attacker is out when nothing they hold can act and their stolen access is gone
export function evicted(g) {
  const holds = HOSTS.filter((h) => g.hosts[h.id].comp && !g.hosts[h.id].rebuilt);
  const rebuiltAll = holds.every((h) => g.hosts[h.id].isolated);
  return g.credsReset && (g.c2Blocked || !footholds(g).length) && rebuiltAll && !(g.domainAdmin && !g.hosts.dc.rebuilt);
}

export const clock = (m) => { const t = 9 * 60 + 12 + m - START; return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

// ── the score: four things a real incident is judged on
export function score(g) {
  const comp = HOSTS.filter((h) => g.hosts[h.id].comp);
  const data = Math.round(100 - g.exfil);
  const spread = Math.round(100 * (1 - (comp.length - 1) / (HOSTS.length - 1)));
  const evidence = comp.length ? Math.round((100 * comp.filter((h) => g.hosts[h.id].imaged).length) / comp.length) : 100;
  const uptime = Math.max(0, Math.round(100 - g.downtime / 12));
  const dataTouchedAt = g.plan.find((s) => s.id === 'db').done ? g.theirs.find((x) => /db-01/.test(x.what))?.t : null;
  const notify = dataTouchedAt == null ? 100 : g.briefedAt == null ? 0 : g.briefedAt - dataTouchedAt <= 120 ? 100 : 50;
  const ransomed = g.over?.why === 'ransom', inside = g.over?.why !== 'declared' || !g.over.clean;
  const left = comp.filter((h) => !g.hosts[h.id].isolated && !g.hosts[h.id].rebuilt).map((h) => h.name);
  let total = Math.round(data * 0.3 + spread * 0.2 + evidence * 0.2 + uptime * 0.15 + notify * 0.15);
  if (ransomed) total = Math.round((data + evidence) / 8);
  else if (inside) total = Math.round(total * 0.6);
  return { data, spread, evidence, uptime, notify, total, ransomed, inside, left, compromised: comp.map((h) => h.name) };
}
