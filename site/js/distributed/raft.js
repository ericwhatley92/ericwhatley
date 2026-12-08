// raft.js: a small but faithful Raft (leader election + log replication) on a simulated network.
// Time is simulated milliseconds. Messages take `latency` (± jitter) to arrive, can be dropped,
// and never cross a partition. Indexes in logs are 1-based, as in the Raft paper.
//
// Simplifications: no snapshots, no membership changes, no pre-vote. Everything else follows the
// paper's rules: terms, one vote per term, the up-to-date log check, the log matching check,
// and committing only entries from the leader's current term once a majority has them.

export const N = 5, MAJORITY = 3;
export const HEARTBEAT = 900;
const electionTimeout = (rnd) => 2600 + rnd() * 2400;

export class Cluster {
  constructor(rnd = Math.random) {
    this.rnd = rnd;
    this.now = 0;
    this.latency = 450; this.jitter = 250; this.loss = 0;
    this.group = Array(N).fill(0);             // partition id per node; messages only flow within a group
    this.msgs = [];                            // in flight: { from, to, type, ..., sent, at, dropped }
    this.events = [];                          // human-readable log, newest last
    this.nodes = Array.from({ length: N }, (_, id) => ({
      id, alive: true, role: 'follower', term: 0, votedFor: null, log: [], commit: 0,
      deadline: 700 + rnd() * 1800, votes: new Set(), next: [], match: [], hb: 0, leader: null,   // a quick first election
    }));
    this.seq = 0;
  }

  say(text, kind = '') { this.events.push({ t: this.now, text, kind }); if (this.events.length > 200) this.events.shift(); }
  leader() { return this.nodes.find((n) => n.alive && n.role === 'leader' && this.leaderIsCurrent(n)) ?? null; }
  leaderIsCurrent(n) { return !this.nodes.some((m) => m.alive && m.term > n.term && this.group[m.id] === this.group[n.id]); }
  leaders() { return this.nodes.filter((n) => n.alive && n.role === 'leader'); }

  send(from, to, msg) {
    const lat = Math.max(60, this.latency + (this.rnd() * 2 - 1) * this.jitter);
    const dropped = this.rnd() < this.loss;
    this.msgs.push({ ...msg, from, to, sent: this.now, at: this.now + lat, dropped, id: ++this.seq });
  }

  // ── the clock
  step(dt) {
    this.now += dt;
    // deliver what has arrived
    const due = this.msgs.filter((m) => m.at <= this.now);
    this.msgs = this.msgs.filter((m) => m.at > this.now);
    for (const m of due) {
      const to = this.nodes[m.to];
      if (m.dropped || !to.alive || this.group[m.from] !== this.group[m.to]) continue;   // lost, crashed, or partitioned
      this.receive(to, m);
    }
    // timers
    for (const n of this.nodes) {
      if (!n.alive) continue;
      if (n.role === 'leader') {
        if (this.now >= n.hb) this.broadcastAppend(n);
      } else if (this.now >= n.deadline) this.startElection(n);
    }
  }

  startElection(n) {
    n.role = 'candidate'; n.term++; n.votedFor = n.id; n.votes = new Set([n.id]); n.leader = null;
    n.deadline = this.now + electionTimeout(this.rnd);
    this.say(`S${n.id + 1} heard nothing from a leader, so it starts an election for term ${n.term}`, 'elect');
    const lastIndex = n.log.length, lastTerm = n.log.at(-1)?.term ?? 0;
    for (const p of this.nodes) if (p.id !== n.id) this.send(n.id, p.id, { type: 'vote?', term: n.term, lastIndex, lastTerm });
  }

  becomeLeader(n) {
    n.role = 'leader'; n.leader = n.id;
    n.next = this.nodes.map(() => n.log.length + 1);
    n.match = this.nodes.map((p) => (p.id === n.id ? n.log.length : 0));
    this.say(`S${n.id + 1} won term ${n.term} with ${n.votes.size} votes and is now the leader`, 'leader');
    this.broadcastAppend(n);
  }

  broadcastAppend(n) {
    n.hb = this.now + HEARTBEAT;
    for (const p of this.nodes) if (p.id !== n.id) this.sendAppend(n, p.id);
  }
  sendAppend(n, to) {
    const prevIndex = n.next[to] - 1, prevTerm = prevIndex > 0 ? n.log[prevIndex - 1].term : 0;
    const entries = n.log.slice(prevIndex, prevIndex + 4);
    this.send(n.id, to, { type: entries.length ? 'append' : 'heartbeat', term: n.term, prevIndex, prevTerm, entries, leaderCommit: n.commit });
  }

  stepDownIfStale(n, term) {
    if (term > n.term) {
      if (n.role === 'leader') this.say(`S${n.id + 1} saw term ${term} and steps down: there’s a newer leader`, 'down');
      n.term = term; n.votedFor = null; n.role = 'follower';
    }
  }

  receive(n, m) {
    this.stepDownIfStale(n, m.term);
    if (m.type === 'vote?') {
      const myLastTerm = n.log.at(-1)?.term ?? 0;
      const upToDate = m.lastTerm > myLastTerm || (m.lastTerm === myLastTerm && m.lastIndex >= n.log.length);
      const grant = m.term === n.term && (n.votedFor === null || n.votedFor === m.from) && upToDate;
      if (grant) { n.votedFor = m.from; n.deadline = this.now + electionTimeout(this.rnd); }
      else if (m.term === n.term && !upToDate) this.say(`S${n.id + 1} refuses to vote for S${m.from + 1}: its log is missing committed entries`, 'refuse');
      this.send(n.id, m.from, { type: 'vote', term: n.term, granted: grant });
    } else if (m.type === 'vote') {
      if (n.role === 'candidate' && m.term === n.term && m.granted) {
        n.votes.add(m.from);
        if (n.votes.size >= MAJORITY) this.becomeLeader(n);
      }
    } else if (m.type === 'append' || m.type === 'heartbeat') {
      if (m.term < n.term) { this.send(n.id, m.from, { type: 'ack', term: n.term, ok: false }); return; }
      n.role = 'follower'; n.leader = m.from; n.deadline = this.now + electionTimeout(this.rnd);
      // log matching: our log must contain the leader's previous entry
      if (m.prevIndex > n.log.length || (m.prevIndex > 0 && n.log[m.prevIndex - 1].term !== m.prevTerm)) {
        this.send(n.id, m.from, { type: 'ack', term: n.term, ok: false });
        return;
      }
      let i = m.prevIndex;
      for (const e of m.entries) {
        if (n.log[i] && n.log[i].term !== e.term) {
          const lost = n.log.length - i;
          n.log.length = i;                                       // conflict: the leader's log wins
          this.say(`S${n.id + 1} throws away ${lost} uncommitted entr${lost === 1 ? 'y' : 'ies'} that never reached a majority`, 'rollback');
        }
        if (!n.log[i]) n.log[i] = { ...e };
        i++;
      }
      const before = n.commit;
      n.commit = Math.max(n.commit, Math.min(m.leaderCommit, m.prevIndex + m.entries.length));
      void before;
      this.send(n.id, m.from, { type: 'ack', term: n.term, ok: true, match: m.prevIndex + m.entries.length });
    } else if (m.type === 'ack') {
      if (n.role !== 'leader' || m.term !== n.term) return;
      if (m.ok) {
        n.match[m.from] = Math.max(n.match[m.from], m.match);
        n.next[m.from] = n.match[m.from] + 1;
        // commit: the highest index from this term that a majority holds
        for (let k = n.log.length; k > n.commit; k--) {
          if (n.log[k - 1].term !== n.term) break;
          const have = n.match.filter((x, idx) => idx === n.id ? n.log.length >= k : x >= k).length;
          if (have >= MAJORITY) { this.say(`S${n.id + 1} commits entry ${k} (“${n.log[k - 1].cmd}”): a majority has it`, 'commit'); n.commit = k; break; }
        }
        if (n.next[m.from] <= n.log.length) this.sendAppend(n, m.from);
      } else {
        n.next[m.from] = Math.max(1, n.next[m.from] - 1);           // back up and try an earlier entry
        this.sendAppend(n, m.from);
      }
    }
  }

  // ── controls
  write(cmd) {
    // clients talk to whoever they think the leader is; here, any node that believes it leads
    const ls = this.leaders();
    if (!ls.length) { this.say(`Client write “${cmd}” failed: there’s no leader right now. A real client retries.`, 'fail'); return null; }
    const n = ls.sort((a, b) => b.term - a.term)[0];
    n.log.push({ term: n.term, cmd });
    n.match[n.id] = n.log.length;
    this.say(`Client wrote “${cmd}” to S${n.id + 1} (term ${n.term}). It’s not committed until a majority has it.`, 'write');
    this.broadcastAppend(n);
    return n.id;
  }
  crash(id) {
    const n = this.nodes[id];
    n.alive = false;
    this.say(`S${id + 1} crashed${n.role === 'leader' ? ' (it was the leader)' : ''}`, 'crash');
  }
  restart(id) {
    const n = this.nodes[id];
    n.alive = true; n.role = 'follower'; n.votes = new Set(); n.leader = null;
    n.deadline = this.now + electionTimeout(this.rnd);
    this.say(`S${id + 1} restarted as a follower. Its term, vote and log survived on disk.`, 'restart');
  }
  partition(groups) {
    this.group = groups;
    this.say(groups.every((g) => g === groups[0]) ? 'The network healed. Everyone can talk again.' : `Network partition: ${[...new Set(groups)].map((g) => '{' + groups.map((x, i) => (x === g ? `S${i + 1}` : null)).filter(Boolean).join(', ') + '}').join(' | ')}`, 'net');
  }
}
