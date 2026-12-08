// registry.js: everything in the lab, in one list. /lab renders its cards from this, so adding an
// experiment is one entry here plus its page. `live: false` entries show up as "on the bench".
export const LAB = [
  {
    id: 'crypto', href: '/crypto', icon: '🔐', live: true, kind: 'experiment',
    title: 'Cryptography playground',
    desc: 'Hash something and flip one bit. Sign a message, then tamper with it. Break a certificate chain three ways, reuse a nonce, and see why ECB mode leaks the picture.',
    tags: ['SHA-256', 'signatures', 'Merkle trees', 'TLS certificates', 'AES'],
  },
  { id: 'os', title: 'A whole operating system, in your browser', kind: 'experiment', live: false },
  { id: 'network', title: 'Network sandbox', kind: 'experiment', live: false },
  { id: 'distributed', title: 'Distributed systems playground', kind: 'experiment', live: false },
  { id: 'mission-control', title: 'Mission control', kind: 'experiment', live: false },
  { id: 'neural', title: 'A neural network you can watch learn', kind: 'experiment', live: false },
  { id: 'evolution', title: 'Evolution simulator', kind: 'experiment', live: false },
  { id: 'tools', title: 'Privacy-first engineering tools', kind: 'tool', live: false },
];
