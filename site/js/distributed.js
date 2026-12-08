// distributed.js: the /distributed page. Three demos: a Raft cluster you can crash and partition,
// last-writer-wins vs a CRDT counter, and a retry storm with its cures.
import { $, html, toHTML, reducedMotion } from './utils.js';
import { svg, loop, themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { Cluster, N, MAJORITY } from './distributed/raft.js';
import { Cascade } from './distributed/cascade.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };

// ═══════════════════════════ 1. Raft ═══════════════════════════
{
  const sec = $('#raft');
  put(sec, html`
    <h2 id="h-raft"><span class="num mono">01</span>Five servers agree on one log</h2>
    <p class="sub">This is ${T('raft', 'Raft')}, the ${T('consensus', 'consensus')} algorithm behind etcd, Consul and many databases. One server is the ${T('leader', 'leader')}; it copies every write to the others and only ${T('commit', 'commits')} it once a ${T('majority', 'majority')} (3 of 5) has it. Crash servers, split the network, and watch it cope.</p>
    <div class="raft-grid">
      <div class="stack">
        <svg id="ring" viewBox="0 0 520 380" role="img" aria-label="Five servers in a ring, with messages moving between them"></svg>
        <div class="row">
          <button type="button" class="btn primary" id="r-write">✍ Client write</button>
          <span id="r-leaders" class="small"></span>
        </div>
        <div class="row small">
          <span class="muted">Network:</span>
          <button type="button" class="btn btn-sm" data-split="leader">Cut off the leader</button>
          <button type="button" class="btn btn-sm" data-split="23">Split 2 | 3</button>
          <button type="button" class="btn btn-sm" data-split="heal">Heal</button>
        </div>
        <div class="row small">
          <label class="f inline">Speed <select id="r-speed"><option value="0.5">½×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select></label>
          <label class="f inline">Packet loss <input type="range" id="r-loss" min="0" max="0.6" step="0.05" value="0"> <span id="r-loss-v" class="mono">0%</span></label>
          <button type="button" class="btn btn-sm" id="r-pause">⏸ Pause</button>
        </div>
        <p class="small muted" style="margin:0">Click a server to crash it; click again to restart it.</p>
      </div>
      <div class="stack">
        <div class="box"><b class="small">Each server’s log</b> <span class="small muted">(filled = committed, outlined = not yet; color = term)</span><div id="logs" class="logs"></div></div>
        <div class="box"><b class="small">What just happened</b><ol id="events" class="events small" reversed></ol></div>
      </div>
    </div>
    <div class="take"><b>What to take away</b><ul>
      <li>A write counts once a majority has it. That’s why 5 servers survive 2 failures, and why a 3 | 2 split keeps working on the 3 side only.</li>
      <li>Cut off the leader: it keeps thinking it’s in charge, but it can’t reach a majority, so its writes never commit. When the network heals, those writes are thrown away. Nothing that was committed is ever lost.</li>
      <li>Elections use random timeouts so servers rarely run for leader at the same moment. A server won’t vote for a candidate whose log is missing committed entries.</li>
    </ul></div>`);

  const c = new Cluster();
  const CX = 260, CY = 190, R = 140;
  const pos = (i) => ({ x: CX + R * Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / N), y: CY + R * Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / N) });
  const ring = $('#ring');
  let writes = 0, shownEvents = -1;
  const termColor = (t) => `hsl(${(t * 67) % 360} 70% 55%)`;

  function draw() {
    ring.replaceChildren();
    // partition: shade each group
    const groups = [...new Set(c.group)];
    if (groups.length > 1) {
      const a = c.nodes.filter((n) => c.group[n.id] === groups[0]).map((n) => pos(n.id));
      const cx = a.reduce((s, p) => s + p.x, 0) / a.length, cy = a.reduce((s, p) => s + p.y, 0) / a.length;
      const nx = cx - CX, ny = cy - CY, len = Math.hypot(nx, ny) || 1;
      const mx = CX + (nx / len) * 30, my = CY + (ny / len) * 30;
      svg('line', { x1: mx - (ny / len) * 260, y1: my + (nx / len) * 260, x2: mx + (ny / len) * 260, y2: my - (nx / len) * 260, class: 'cut' }, ring);
    }
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = pos(i), b = pos(j);
      svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: c.group[i] === c.group[j] ? 'mesh' : 'mesh cutoff' }, ring);
    }
    for (const m of c.msgs) {
      const a = pos(m.from), b = pos(m.to), k = Math.min(1, (c.now - m.sent) / (m.at - m.sent));
      const blocked = c.group[m.from] !== c.group[m.to];
      const kk = blocked ? Math.min(k, 0.5) : k;
      svg('circle', { cx: a.x + (b.x - a.x) * kk, cy: a.y + (b.y - a.y) * kk, r: m.type === 'append' ? 6 : 4.5, class: `msg m-${m.type}${m.dropped || blocked ? ' lost' : ''}` }, ring);
    }
    for (const n of c.nodes) {
      const p = pos(n.id);
      const g = svg('g', { class: `srv ${n.alive ? n.role : 'dead'}`, transform: `translate(${p.x} ${p.y})`, 'data-id': n.id, tabindex: 0, role: 'button', 'aria-label': `S${n.id + 1}: ${n.alive ? n.role : 'crashed'}, term ${n.term}. Activate to ${n.alive ? 'crash' : 'restart'}.` }, ring);
      if (n.alive && n.role !== 'leader') {
        const left = Math.max(0, Math.min(1, (n.deadline - c.now) / 5000)), r = 36;
        const a1 = -Math.PI / 2, a2 = a1 + left * 2 * Math.PI;
        if (left > 0.001) svg('path', { d: `M ${r * Math.cos(a1)} ${r * Math.sin(a1)} A ${r} ${r} 0 ${left > 0.5 ? 1 : 0} 1 ${r * Math.cos(a2)} ${r * Math.sin(a2)}`, class: 'timer' }, g);
      }
      svg('circle', { r: 30 }, g);
      const t1 = svg('text', { y: -4, 'text-anchor': 'middle', class: 'sn' }, g); t1.textContent = `S${n.id + 1}`;
      const t2 = svg('text', { y: 13, 'text-anchor': 'middle', class: 'st' }, g); t2.textContent = n.alive ? `${n.role === 'leader' ? '★ ' : ''}term ${n.term}` : 'crashed';
    }
    // logs
    const maxLen = Math.max(1, ...c.nodes.map((n) => n.log.length));
    put($('#logs'), html`${c.nodes.map((n) => html`<div class="logrow ${n.alive ? '' : 'dead'}"><span class="mono">S${n.id + 1}</span><span class="cells">${Array.from({ length: Math.min(maxLen, 14) }, (_, k) => {
      const e = n.log[k];
      return e ? html`<i class="${k < n.commit ? 'done' : ''}" style="--c:${termColor(e.term)}" title="${e.cmd} (term ${e.term})">${e.cmd.split('=')[0]}</i>` : html`<i class="empty"></i>`;
    })}</span></div>`)}`);
    const ls = c.leaders();
    $('#r-leaders').innerHTML = toHTML(ls.length > 1
      ? html`<span class="warn">${ls.map((l) => `S${l.id + 1} (term ${l.term})`).join(' and ')} both think they lead. Only one can reach a majority.</span>`
      : ls.length ? html`Leader: <b>S${ls[0].id + 1}</b>, term ${ls[0].term}` : html`<span class="muted">No leader yet: waiting for an election…</span>`);
    if (c.events.length !== shownEvents) {
      shownEvents = c.events.length;
      put($('#events'), html`${c.events.slice(-9).reverse().map((e) => html`<li class="ev-${e.kind}"><span class="mono muted">${(e.t / 1000).toFixed(1)}s</span> ${e.text}</li>`)}`);
    }
  }
  const sim = loop({ step: (dt) => c.step(dt * 1000), draw, hz: 50 });
  sim.play();
  let speed = 1;
  $('#r-speed').addEventListener('change', (e) => { speed = +e.target.value; sim.speed = speed; });
  $('#r-loss').addEventListener('input', (e) => { c.loss = +e.target.value; $('#r-loss-v').textContent = `${Math.round(c.loss * 100)}%`; });
  $('#r-pause').addEventListener('click', (e) => { if (sim.running) { sim.pause(); e.target.textContent = '▶ Resume'; } else { sim.play(); e.target.textContent = '⏸ Pause'; } });
  $('#r-write').addEventListener('click', () => { c.write(`${'xyzwvuts'[writes % 8]}=${++writes}`); draw(); });
  const toggle = (id) => { const n = c.nodes[id]; n.alive ? c.crash(id) : c.restart(id); draw(); };
  ring.addEventListener('click', (e) => { const g = e.target.closest('.srv'); if (g) toggle(+g.dataset.id); });
  ring.addEventListener('keydown', (e) => { const g = e.target.closest('.srv'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(+g.dataset.id); } });
  sec.addEventListener('click', (e) => {
    const b = e.target.closest('[data-split]'); if (!b) return;
    if (b.dataset.split === 'heal') c.partition([0, 0, 0, 0, 0]);
    else if (b.dataset.split === '23') c.partition([0, 0, 1, 1, 1]);
    else {
      const L = c.leader() ?? c.leaders()[0];
      if (!L) { c.say('There’s no leader to cut off yet.', 'fail'); return; }
      c.partition(c.nodes.map((n) => (n.id === L.id ? 0 : 1)));
    }
    draw();
  });
  // only animate while the section is on screen
  new IntersectionObserver(([en]) => { if (en.isIntersecting && $('#r-pause').textContent.startsWith('⏸')) sim.play(); else sim.pause(); }).observe(ring);
  if (reducedMotion()) sim.speed = 2;
}

// ═══════════════════════════ 2. eventual consistency ═══════════════════════════
{
  const sec = $('#crdt');
  put(sec, html`
    <h2 id="h-crdt"><span class="num mono">02</span>Two copies, no network</h2>
    <p class="sub">Not everything can wait for a majority. Phones go offline and edits happen anyway. When the copies meet again, how do they merge? Count “likes” on a phone and a laptop while they’re disconnected, then sync.</p>
    <div class="row" role="group" aria-label="Merge strategy">
      <button type="button" class="btn btn-sm" data-mode="lww" aria-pressed="true">Last writer wins</button>
      <button type="button" class="btn btn-sm" data-mode="crdt" aria-pressed="false">CRDT counter</button>
      <label class="chk"><input type="checkbox" id="c-online"> online (sync on every change)</label>
    </div>
    <div class="grid2" id="replicas" style="margin-top:12px"></div>
    <div class="row" style="margin-top:10px"><button type="button" class="btn primary" id="c-sync">⇄ Sync now</button><button type="button" class="btn btn-sm" id="c-reset">Reset</button></div>
    <p id="c-verdict" class="small" aria-live="polite"></p>
    <div class="take"><b>What to take away</b><ul>
      <li>${T('lww', 'Last writer wins')} is simple and silently loses data: both sides counted, but one side’s number replaces the other’s.</li>
      <li>A ${T('crdt', 'CRDT')} is designed to merge. This counter keeps a tally per device and adds them, so every like survives, in any order, with no coordination.</li>
      <li>Raft gives you one truth at the cost of needing a majority online. CRDTs keep working offline at the cost of what they can express. Pick per feature.</li>
    </ul></div>`);
  let mode = 'lww', online = false, R, clock = 0;
  const fresh = () => ({ phone: { lww: { v: 0, ts: 0 }, crdt: { phone: 0, laptop: 0 }, clicks: 0 }, laptop: { lww: { v: 0, ts: 0 }, crdt: { phone: 0, laptop: 0 }, clicks: 0 } });
  R = fresh();
  const value = (r) => (mode === 'lww' ? r.lww.v : r.crdt.phone + r.crdt.laptop);
  function merge() {
    const a = R.phone, b = R.laptop;
    const w = a.lww.ts >= b.lww.ts ? a.lww : b.lww;
    a.lww = { ...w }; b.lww = { ...w };
    const m = { phone: Math.max(a.crdt.phone, b.crdt.phone), laptop: Math.max(a.crdt.laptop, b.crdt.laptop) };
    a.crdt = { ...m }; b.crdt = { ...m };
  }
  function draw(msg = '') {
    put($('#replicas'), html`${['phone', 'laptop'].map((k) => {
      const r = R[k];
      return html`<div class="box stack replica"><div class="row" style="justify-content:space-between"><b>${k === 'phone' ? '📱 Phone' : '💻 Laptop'}</b><span class="tag mono">${online ? 'online' : 'offline'}</span></div>
        <div class="big">❤ ${value(r)}</div>
        <button type="button" class="btn" data-like="${k}">+1 like</button>
        <span class="small muted mono">${mode === 'lww' ? `stores: value ${r.lww.v}, written at t=${r.lww.ts}` : `stores: {phone: ${r.crdt.phone}, laptop: ${r.crdt.laptop}}`}</span>
        <span class="small muted">liked here: ${r.clicks}</span></div>`;
    })}`);
    const total = R.phone.clicks + R.laptop.clicks;
    $('#c-verdict').innerHTML = toHTML(msg ? html`${msg}` : html`<span class="muted">Total likes actually given: ${total}.</span>`);
  }
  sec.addEventListener('click', (e) => {
    const like = e.target.closest('[data-like]')?.dataset.like, m = e.target.closest('button[data-mode]')?.dataset.mode;
    if (like) {
      const r = R[like]; clock++;
      r.lww = { v: r.lww.v + 1, ts: clock };            // LWW: read local value, add one, write with a timestamp
      r.crdt[like]++;                                    // CRDT: only ever bump your own slot
      r.clicks++;
      if (online) merge();
      draw();
    } else if (m) {
      mode = m; sec.querySelectorAll('button[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m)); draw();
    }
  });
  $('#c-online').addEventListener('change', (e) => { online = e.target.checked; if (online) merge(); draw(); });
  $('#c-sync').addEventListener('click', () => {
    merge();
    const total = R.phone.clicks + R.laptop.clicks, v = value(R.phone);
    const likes = (x) => `${x} like${x === 1 ? '' : 's'}`;
    draw(v === total ? html`<span class="good"><b>Synced: ${likes(v)}, all ${total} kept.</b></span>`
      : html`<span class="bad"><b>Synced: ${likes(v)}, but ${total} ${total === 1 ? 'was' : 'were'} given. ${total - v} vanished.</b> The newer write replaced the older one; nobody added them.</span>`);
  });
  $('#c-reset').addEventListener('click', () => { R = fresh(); clock = 0; draw(); });
  draw();
}

// ═══════════════════════════ 3. retry storms ═══════════════════════════
{
  const sec = $('#cascade');
  put(sec, html`
    <h2 id="h-cascade"><span class="num mono">03</span>The retry storm</h2>
    <p class="sub">80 requests a second hit a service whose database handles 100. Slow the database down for 10 seconds and watch. Requests queue, clients ${T('timeout', 'time out')} and retry, and the database keeps working on requests nobody is waiting for. Sometimes it never recovers, even after the slowdown ends: a ${T('metastable', 'metastable failure')}.</p>
    <div class="row">
      <button type="button" class="btn primary" id="k-slow">🐢 Slow the database for 10 s</button>
      <button type="button" class="btn btn-sm" id="k-reset">↺ Reset</button>
    </div>
    <div class="row small" style="margin-top:8px">
      <span class="muted">Clients retry:</span>
      <label class="chk"><input type="radio" name="retry" value="none"> never</label>
      <label class="chk"><input type="radio" name="retry" value="immediate" checked> immediately, up to 3×</label>
      <label class="chk"><input type="radio" name="retry" value="backoff"> with ${T('backoff', 'backoff and jitter')}</label>
    </div>
    <div class="row small"><span class="muted">Defenses:</span>
      <label class="chk"><input type="checkbox" id="k-breaker"> ${T('breaker', 'circuit breaker')}</label>
      <label class="chk"><input type="checkbox" id="k-deadlines"> ${T('deadline', 'deadlines')} (drop work nobody is waiting for)</label>
    </div>
    <canvas id="chart" width="900" height="260" role="img" aria-label="Chart of requests per second over time"></canvas>
    <div class="legend small"><span class="l-off">offered load</span><span class="l-good">successful</span><span class="l-fail">failed</span><span class="l-q">queue length</span><span class="l-slow">database slow</span><span class="l-open">breaker open</span></div>
    <p class="small" id="k-status" aria-live="polite"></p>
    <div class="take"><b>What to take away</b><ul>
      <li>Retries multiply load exactly when the system is weakest. Immediate retries turn a 10-second blip into an outage that outlives its cause.</li>
      <li>Backoff and jitter spread retries out, which stops synchronized spikes, but on their own they don’t remove the extra load. Here they still don’t recover.</li>
      <li>What fixes it is shedding work: a circuit breaker fails fast so the queue can drain, and deadlines stop the database doing work for clients that already gave up.</li>
    </ul></div>`);
  let k = new Cascade();
  const cv = $('#chart'), ctx = cv.getContext('2d');
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  function chart() {
    const W = cv.width, H = cv.height, P = 30, h = k.history, n = 300;
    ctx.clearRect(0, 0, W, H);
    const data = h.slice(-n), x = (i) => P + (i / (n - 1)) * (W - P - 10), y = (v) => H - 20 - Math.min(1, v / 400) * (H - 40);
    data.forEach((d, i) => {
      const bw = Math.ceil(x(i + 1) - x(i)) + 1;
      if (d.slow) { ctx.fillStyle = 'rgba(255,180,84,0.12)'; ctx.fillRect(Math.floor(x(i)), 10, bw, H - 30); }
      if (d.open) { ctx.fillStyle = 'rgba(90,169,255,0.14)'; ctx.fillRect(Math.floor(x(i)), 10, bw, H - 30); }
    });
    ctx.strokeStyle = css('--line'); ctx.fillStyle = css('--dim'); ctx.font = '11px JetBrains Mono, monospace'; ctx.lineWidth = 1;
    for (const v of [0, 100, 200, 300, 400]) { ctx.beginPath(); ctx.moveTo(P, y(v)); ctx.lineTo(W - 10, y(v)); ctx.stroke(); ctx.fillText(v, 2, y(v) + 4); }
    const line = (key, color, scale = 1, dash = []) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash); ctx.beginPath();
      data.forEach((d, i) => { const v = d[key] * scale; i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v)); });
      ctx.stroke(); ctx.setLineDash([]);
    };
    line('offered', css('--dim'));
    line('failed', css('--bad'));
    line('good', css('--good'));
    line('queue', css('--warn'), 0.1, [5, 4]);
    ctx.fillStyle = css('--dim'); ctx.fillText('requests per second (queue ÷ 10)', P + 4, 22);
  }
  function status() {
    const h = k.history, last = h.at(-1); if (!last) return;
    const after = k.slowUntil && k.t > k.slowUntil ? k.t - k.slowUntil : null;
    const healthy = h.slice(-20).every((d) => d.good > 70);
    $('#k-status').innerHTML = toHTML(
      last.slow ? html`<span class="warn">The database is slow (${Math.ceil(k.slowUntil - k.t)} s left).</span> Queue: ${last.queue}.`
        : after == null ? html`<span class="muted">Steady: ${Math.round(last.good)} successful requests a second.</span>`
        : healthy ? html`<span class="good">Recovered.</span> Queue: ${last.queue}.`
        : html`<span class="bad">Still failing ${after.toFixed(0)} s after the database went back to full speed.</span> Queue: ${last.queue}${after > 20 ? '. This is the metastable state: it won’t fix itself.' : '.'}`);
  }
  const apply = () => { k.retry = sec.querySelector('[name=retry]:checked').value; k.breaker = $('#k-breaker').checked; k.deadlines = $('#k-deadlines').checked; };
  const sim = loop({ step: () => k.step(), draw: () => { chart(); status(); }, hz: 10 });
  sec.addEventListener('change', apply);
  $('#k-slow').addEventListener('click', () => k.slowDown(10));
  $('#k-reset').addEventListener('click', () => { k = new Cascade(); apply(); chart(); status(); });
  apply();
  new IntersectionObserver(([en]) => (en.isIntersecting ? sim.play() : sim.pause())).observe(cv);
}

function GLOSSARY() {
  return {
    raft: { g: 'Consensus', t: 'Raft', d: 'A consensus algorithm designed to be understandable: elect a leader, have it replicate a log, commit entries a majority holds. Used in etcd (Kubernetes), Consul, CockroachDB and more.' },
    consensus: { g: 'Consensus', t: 'Consensus', d: 'Getting several machines to agree on the same sequence of values even when some crash or the network splits.' },
    leader: { g: 'Consensus', t: 'Leader', d: 'The one server that accepts writes in a term. It sends heartbeats; if they stop, followers time out and elect a new one.' },
    majority: { g: 'Consensus', t: 'Majority (quorum)', d: 'More than half the servers. Any two majorities overlap in at least one server, which is why two sides of a split can’t both commit.' },
    commit: { g: 'Consensus', t: 'Committed', d: 'An entry stored on a majority. Committed entries survive any minority of failures and are never undone.' },
    term: { g: 'Consensus', t: 'Term', d: 'Raft’s election counter. Every election starts a new term; a message from a newer term makes an old leader step down.' },
    lww: { g: 'Consistency', t: 'Last writer wins', d: 'Keep whichever value has the newest timestamp. Simple, and it loses concurrent updates silently.' },
    crdt: { g: 'Consistency', t: 'CRDT', d: 'Conflict-free replicated data type: a structure whose copies can be edited independently and always merge to the same result, like a counter that keeps one tally per device.' },
    timeout: { g: 'Failure', t: 'Timeout', d: 'How long a client waits before giving up. The server doesn’t know the client left and may keep working on the request.' },
    metastable: { g: 'Failure', t: 'Metastable failure', d: 'A failure that sustains itself after its trigger is gone, usually because recovery work (retries) adds more load than the system can shed.' },
    backoff: { g: 'Failure', t: 'Exponential backoff with jitter', d: 'Wait longer after each failed attempt (0.5 s, 1 s, 2 s…) plus randomness so clients don’t retry in lockstep.' },
    breaker: { g: 'Failure', t: 'Circuit breaker', d: 'When most recent calls fail, stop calling for a while and fail fast. Gives the struggling service room to recover, then lets traffic back in gradually.' },
    deadline: { g: 'Failure', t: 'Deadline propagation', d: 'Pass the client’s deadline along with the request, so servers skip work whose answer nobody will read.' },
  };
}
