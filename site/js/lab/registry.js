// registry.js: everything in the lab, in one list. /lab renders its cards from this, so adding an
// experiment is one entry here plus its page. `live: false` entries show up as "on the bench".
export const LAB = [
  {
    id: 'crypto', href: '/crypto', icon: '🔐', live: true, kind: 'experiment',
    title: 'Cryptography playground',
    desc: 'Hash something and flip one bit. Sign a message, then tamper with it. Break a certificate chain three ways, reuse a nonce, and see why ECB mode leaks the picture.',
    tags: ['SHA-256', 'signatures', 'Merkle trees', 'TLS certificates', 'AES'],
  },
  {
    id: 'os', href: '/os', icon: '>_', live: true, kind: 'experiment',
    title: 'ewnix: a computer in your browser',
    desc: 'A small Unix-like server with real users, file permissions, processes, cron and a package manager. You’re the admin: fix a broken website, stop a runaway process, set up a team folder.',
    tags: ['permissions', 'processes', 'cron', 'sudo', 'packages'],
  },
  {
    id: 'network', href: '/network', icon: '🧱', live: true, kind: 'experiment',
    title: 'Network sandbox',
    desc: 'Drag devices between network segments, write firewall rules, and send the business’s traffic through. Then hack one device and watch how far the breach spreads.',
    tags: ['segmentation', 'firewalls', 'default deny', 'lateral movement'],
  },
  {
    id: 'distributed', href: '/distributed', icon: '🕸️', live: true, kind: 'experiment',
    title: 'Distributed systems playground',
    desc: 'Crash servers in a live Raft cluster and split the network. Merge offline edits with a CRDT. Watch a 10-second database slowdown turn into an outage that won’t end, then fix it.',
    tags: ['Raft', 'consensus', 'CRDTs', 'retries', 'circuit breakers'],
  },
  {
    id: 'mission-control', href: '/mission-control', icon: '🛰️', live: true, kind: 'experiment',
    title: 'Mission control',
    desc: 'Fly a small satellite through eclipses and short ground passes. Ship flight software without bricking it, then survive Failure Cascade as subsystems break one after another.',
    tags: ['spacecraft ops', 'telemetry', 'secure boot', 'game'],
  },
  { id: 'neural', title: 'A neural network you can watch learn', kind: 'experiment', live: false },
  { id: 'evolution', title: 'Evolution simulator', kind: 'experiment', live: false },
  { id: 'tools', title: 'Privacy-first engineering tools', kind: 'tool', live: false },
];
