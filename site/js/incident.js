// incident.js: the /incident page. Host cards, response actions, the alert feed and the debrief.
import { $, html, toHTML, store } from './utils.js';
import { themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { HOSTS, ACTIONS, C2, START, LIMIT, newGame, act, can, clock, score } from './incident/sim.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
let G = newGame();

const STATE = { unknown: ['?', 'not checked'], clean: ['✓', 'clean'], compromised: ['☠', 'compromised'], isolated: ['⛔', 'isolated, not checked'], rebuilt: ['♻', 'rebuilt'] };
function render() {
  const known = (id) => G.hosts[id].known;
  const zones = [...new Set(HOSTS.map((h) => h.zone))];
  const brief = G.alerts.some((a) => /db-01/.test(a.text)) || G.hosts.db.known === 'compromised';
  put($('#status'), html`
    <span class="mono big">${clock(G.t)}</span>
    <span>${G.t - START} min in · shift ends ${clock(LIMIT)}</span>
    <span class="chip ${G.c2Blocked ? 'good' : G.c2Known ? 'warn' : ''}">C2 ${G.c2Blocked ? 'blocked' : G.c2Known ? `found: ${C2}` : 'unknown'}</span>
    <span class="chip ${G.credsReset ? 'good' : ''}">passwords ${G.credsReset ? 'reset' : 'not reset'}</span>
    <span class="chip ${G.briefedAt != null ? 'good' : brief ? 'bad' : ''}">legal ${G.briefedAt != null ? 'briefed' : brief ? 'needs a briefing' : 'not briefed'}</span>`);
  put($('#hosts'), html`${zones.map((z) => html`<div class="zone"><h3 class="mono">${z}</h3><div class="zcards">${HOSTS.filter((h) => h.zone === z).map((h) => {
    const s = G.hosts[h.id], k = known(h.id), [ic, word] = STATE[k] ?? STATE.unknown;
    return html`<div class="host k-${k} ${s.isolated ? 'iso' : ''} ${s.encrypted && G.over ? 'enc' : ''}">
      <div class="hh"><b class="mono">${h.name}</b><span class="hstate" title="${word}">${ic}</span></div>
      <p class="small muted">${h.role}${h.critical ? html` · <span class="warn">${'★'.repeat(Math.min(3, Math.ceil(h.critical / 2)))} business-critical</span>` : ''}</p>
      <p class="small tags">${s.imaged ? html`<span class="chip good">evidence captured</span>` : ''}${s.evidenceLost ? html`<span class="chip bad">evidence destroyed</span>` : ''}${s.isolated ? html`<span class="chip warn">offline</span>` : ''}${G.over && s.comp ? html`<span class="chip bad">was compromised</span>` : ''}</p>
      <div class="hacts">${['investigate', 'image', 'isolate', 'rebuild'].map((a) => html`<button type="button" class="btn btn-sm" data-act="${a}" data-host="${h.id}" ${can(G, a, h.id) ? '' : 'disabled'} title="${ACTIONS[a].d}">${ACTIONS[a].name} <span class="mins">${ACTIONS[a].mins}m</span></button>`)}</div>
    </div>`;
  })}</div></div>`)}`);
  put($('#globals'), html`${['block', 'creds', 'brief', 'wait', 'declare'].map((a) => html`<button type="button" class="btn btn-sm ${a === 'declare' ? 'primary' : ''}" data-act="${a}" ${can(G, a) ? '' : 'disabled'} title="${ACTIONS[a].d}">${ACTIONS[a].name}${ACTIONS[a].mins ? html` <span class="mins">${ACTIONS[a].mins}m</span>` : ''}</button>`)}`);
  const feed = [...G.alerts.map((a) => ({ ...a, kind: 'alert' })), ...G.mine.map((m) => ({ ...m, kind: 'me' }))].sort((a, b) => b.t - a.t);
  put($('#feed'), html`${feed.map((f) => html`<li class="${f.kind} ${f.sev ?? ''}"><span class="mono when">${clock(f.t)}</span><span>${f.kind === 'alert' ? html`<b>${f.sev === 'high' ? '🔴' : '🟡'} ${f.text}</b>` : html`<b>You: ${f.what}.</b>${f.note ? html` <span class="muted">${f.note}</span>` : ''}`}</span></li>`)}`);
  if (G.over) showResult();
}

function showResult() {
  const s = score(G), best = Math.max(store.get('incident:best', 0), s.total);
  store.set('incident:best', best);
  $('#board').classList.add('done');
  const verdict = s.ransomed ? ['💀 Ransomware.', 'The attacker reached the domain controller and pushed ransomware everywhere it could. The business is down, and recovery takes weeks.']
    : s.inside ? ['🕳 They’re still in.', `You declared the incident over, but the attacker still had a way in through ${s.left.join(', ') || 'stolen credentials'}. They’ll be back next week.`]
    : s.total >= 85 ? ['🏅 Textbook response.', 'Fast scoping, the control channel cut early, evidence kept, and the business mostly kept running.']
    : s.total >= 65 ? ['✅ Contained.', 'The attacker is out. Some of it cost more than it needed to; the scores show where.']
    : ['⚠ Contained, expensively.', 'The attacker is out, but they got further, or took more, than they should have.'];
  const story = [...G.theirs.map((x) => ({ ...x, who: 'them' })), ...G.mine.map((x) => ({ ...x, who: 'you' }))].sort((a, b) => a.t - b.t || (a.who === 'them' ? -1 : 1));
  const bar = (label, v, why) => html`<div class="sbar"><span>${label}</span><span class="track"><span style="width:${v}%" class="${v >= 80 ? 'q-good' : v >= 50 ? 'q-warn' : 'q-bad'}"></span></span><b class="mono">${v}</b><span class="small muted">${why}</span></div>`;
  $('#result').hidden = false;
  put($('#result'), html`<h2><span class="num mono">03</span>Debrief</h2>
    <p class="verdict2"><b>${verdict[0]}</b> ${verdict[1]}</p>
    <p class="mono">Score <b class="big">${s.total}</b> / 100 <span class="muted">· best ${best}</span></p>
    <div class="sbars">
      ${bar('Data protected', s.data, `${100 - s.data}% of the customer table left the network`)}
      ${bar('Spread', s.spread, `${s.compromised.length} of ${HOSTS.length} machines compromised: ${s.compromised.join(', ')}`)}
      ${bar('Evidence', s.evidence, 'compromised machines captured before they were changed')}
      ${bar('Uptime', s.uptime, 'business-critical systems kept running')}
      ${bar('Notification', s.notify, 'legal briefed within two hours of customer data being touched')}
    </div>
    <h3 class="h3">What really happened</h3>
    <ol class="story">${story.map((x) => html`<li class="${x.who}"><span class="mono when">${clock(x.t)}</span><span><b>${x.who === 'them' ? 'Attacker' : 'You'}:</b> ${x.what}${x.note && x.who === 'you' ? html` <span class="muted">${x.note}</span>` : ''}</span></li>`)}</ol>
    <div class="row"><button type="button" class="btn primary" id="again">New incident</button><button type="button" class="btn" id="replay">Replay this one</button></div>`);
  $('#again').addEventListener('click', () => restart());
  $('#replay').addEventListener('click', () => restart(G.seed));
  $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function restart(seed) {
  G = newGame(seed); $('#result').hidden = true; $('#board').classList.remove('done'); render();
  scrollTo({ top: 0, behavior: 'smooth' });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  act(G, b.dataset.act, b.dataset.host);
  render();
});

put($('#lede'), html`It’s 09:12 at a made-up company. An alert just fired on a finance laptop, and you’re the ${T('ic', 'incident commander')}. Every action costs time, and the attacker uses it. Balance ${T('contain', 'containment')}, ${T('evidence', 'evidence')} and keeping the business running.`);
render();

function GLOSSARY() {
  return {
    ic: { g: 'Roles', t: 'Incident commander', d: 'The person who runs the response: decides what happens next, keeps everyone coordinated, and doesn’t get lost in one machine’s logs.' },
    contain: { g: 'Phases', t: 'Containment', d: 'Stopping the attacker doing more damage: isolating machines, blocking their command channel, disabling stolen accounts. Comes before eradication (removing them) and recovery.' },
    evidence: { g: 'Phases', t: 'Evidence preservation', d: 'Capturing memory and disk before anything changes. Memory disappears when a machine is powered off; disks are overwritten by rebuilds. Without evidence, you can’t say what was taken.' },
    c2: { g: 'Attacker', t: 'Command and control (C2)', d: 'The channel infected machines use to take orders from the attacker, often disguised as normal web traffic. Cutting it leaves the implants waiting for instructions that never come.' },
    lateral: { g: 'Attacker', t: 'Lateral movement', d: 'Using one compromised machine and the credentials stolen from it to log in to others, working toward the valuable ones: identity servers, databases, backups.' },
    tipoff: { g: 'Response', t: 'Tipping off the attacker', d: 'Visible responses (a machine going offline, a password reset) tell an attacker they’ve been found. If they still have access elsewhere, they speed up or destroy things. Hence: scope, then contain everything at once.' },
    da: { g: 'Attacker', t: 'Domain Admin', d: 'Control of the Windows domain: the attacker can log in anywhere and create their own accounts. Resetting a few passwords doesn’t undo it; the domain controller itself has to be dealt with.' },
  };
}
