// registry.js: everything in the lab, in one list. /lab renders its cards from this, so adding an
// experiment or tool is one entry here plus its page. `live: false` entries show up as "on the bench".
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
  {
    id: 'neural', href: '/neural', icon: '🧠', live: true, kind: 'experiment',
    title: 'A neural network you can watch learn',
    desc: 'Shape a small network, train it live on a toy problem, and watch the decision boundary, the loss curves and every weight change. See why XOR needs a hidden layer and what overfitting looks like.',
    tags: ['backpropagation', 'overfitting', 'features', 'from scratch'],
  },
  {
    id: 'evolution', href: '/evolution', icon: '🧬', live: true, kind: 'experiment',
    title: 'Evolution simulator',
    desc: 'Creatures with three genes, food, predators and mutation. Add predators and they get bigger; starve them and they see farther. Seeded, so you can share a run.',
    tags: ['natural selection', 'trade-offs', 'simulation'],
  },
  {
    id: 'alignment', href: '/alignment', icon: '🏺', live: true, kind: 'experiment',
    title: 'Be careful what you reward',
    desc: 'Write a reward, train a learning agent on it in your browser, and watch it find the loophole: it smashes the vase, knocks over the bin to clean it again, and drives in circles instead of finishing.',
    tags: ['reinforcement learning', 'specification gaming', 'AI alignment'],
  },
  {
    id: 'memory', href: '/memory', icon: '🔎', live: true, kind: 'experiment',
    title: 'How AI “memory” works',
    desc: 'Every step of retrieval on a made-up handbook: chunks, embeddings, nearest neighbors and the context window, plus a prompt injection hiding in the team wiki.',
    tags: ['embeddings', 'RAG', 'context window', 'prompt injection'],
  },
  {
    id: 'json', href: '/json', icon: '{ }', live: true, kind: 'tool',
    title: 'JSON Workbench',
    desc: 'Format, validate, diff and query JSON. Errors that say what’s actually wrong, a schema guessed from a sample, and a diff that ignores key order.',
    tags: ['validation', 'JSON Schema', 'diff', 'JSONPath'],
  },
  {
    id: 'regex', href: '/regex', icon: '.*', live: true, kind: 'tool',
    title: 'Regex Laboratory',
    desc: 'Live matching with highlighted groups, the pattern read back in plain English, and a check for patterns that can freeze a server, with a safe, measured demo.',
    tags: ['regex', 'ReDoS', 'backtracking'],
  },
  {
    id: 'tech-debt', href: '/tech-debt', icon: '💸', live: true, kind: 'tool',
    title: 'Technical Debt Calculator',
    desc: 'Treat shortcuts like loans: principal, interest per sprint, compounding. Compare five ways to handle them, then share the scenario by link.',
    tags: ['tech debt', 'planning', 'trade-offs'],
  },
  {
    id: 'sbom', href: '/sbom', icon: '🧾', live: true, kind: 'tool',
    title: 'SBOM Explorer',
    desc: 'Open a CycloneDX or SPDX SBOM: dependency tree, “why is this here?”, licenses by obligation, a quality check, and VEX statements checked for missing reasons.',
    tags: ['SBOM', 'CycloneDX', 'SPDX', 'VEX', 'licenses'],
  },
  {
    id: 'deps', href: '/deps', icon: '🌳', live: true, kind: 'tool',
    title: 'Dependency Explorer',
    desc: 'Open package-lock.json, requirements.txt, poetry.lock or go.sum: the whole tree, duplicate versions, install scripts, unpinned and off-registry packages, and blast radius.',
    tags: ['npm', 'Python', 'Go', 'supply chain'],
  },
  {
    id: 'pipeline', href: '/pipeline', icon: '🏭', live: true, kind: 'tool',
    title: 'Pipeline Designer',
    desc: 'Arrange CI/CD stages as a graph. It flags deploying before signing, scans nobody waits for and loops, shows the critical path, and exports GitHub Actions or GitLab CI YAML.',
    tags: ['CI/CD', 'signing', 'GitHub Actions', 'GitLab CI'],
  },
  {
    id: 'threat-model', href: '/threat-model', icon: '🛡️', live: true, kind: 'tool',
    title: 'Threat Modeler',
    desc: 'Draw a data-flow diagram with trust boundaries and get STRIDE questions for every flow that crosses one. Answer them, then export Markdown for the design doc.',
    tags: ['threat modeling', 'STRIDE', 'trust boundaries'],
  },
  {
    id: 'decisions', href: '/decisions', icon: '⚖️', live: true, kind: 'tool',
    title: 'Architecture Decision Simulator',
    desc: 'Monolith or microservices, SQL or NoSQL, queues or calls: weigh what matters, see exactly where the choice flips and how robust it is, and export an ADR.',
    tags: ['architecture', 'trade-offs', 'ADR'],
  },
  { id: 'games-next', title: 'Games: Incident Commander, Pipeline Factory, Data Center Tycoon', kind: 'game', live: false },
  { id: 'civ', title: 'A civilization simulator that runs while you’re away', kind: 'experiment', live: false },
];
