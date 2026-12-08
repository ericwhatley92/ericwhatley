// stages.js: the CI/CD stage model behind /pipeline (and, later, the Pipeline Factory game).
// A pipeline is a set of stages with "needs" edges. This file knows what each stage is for,
// checks a design against supply-chain rules, schedules it, and writes it out as CI YAML.

export const STAGES = {
  checkout: { name: 'Checkout', icon: '⬇', kind: 'source', mins: 1, desc: 'Get the code at a specific commit.', needs: [] },
  secrets: { name: 'Secrets scan', icon: '🔑', kind: 'scan', mins: 1, desc: 'Look for passwords and keys committed by mistake.', needs: ['checkout'], blocking: true },
  lint: { name: 'Lint', icon: '🧹', kind: 'test', mins: 2, desc: 'Style and obvious-bug checks.', needs: ['checkout'] },
  build: { name: 'Build', icon: '🔨', kind: 'build', mins: 6, desc: 'Compile and package the artifact.', needs: ['checkout'] },
  unit: { name: 'Unit tests', icon: '✅', kind: 'test', mins: 5, desc: 'Fast tests of individual pieces.', needs: ['build'] },
  sast: { name: 'SAST', icon: '🔍', kind: 'scan', mins: 6, desc: 'Static analysis of your own code for security bugs.', needs: ['checkout'], blocking: true },
  sca: { name: 'Dependency scan', icon: '📦', kind: 'scan', mins: 3, desc: 'Known vulnerabilities in third-party packages.', needs: ['checkout'], blocking: true },
  sbom: { name: 'SBOM', icon: '🧾', kind: 'release', mins: 1, desc: 'List every component in what you built.', needs: ['build'] },
  image: { name: 'Container build', icon: '🐳', kind: 'build', mins: 4, desc: 'Package the build into a container image.', needs: ['build'] },
  imagescan: { name: 'Image scan', icon: '🔬', kind: 'scan', mins: 3, desc: 'Vulnerabilities in the OS packages inside the image.', needs: ['image'], blocking: true },
  sign: { name: 'Sign', icon: '✍', kind: 'release', mins: 1, desc: 'Sign the artifact so anyone can verify it came from this pipeline.', needs: ['build'] },
  provenance: { name: 'Provenance', icon: '📜', kind: 'release', mins: 1, desc: 'A signed record of how, where and from what it was built.', needs: ['build'] },
  staging: { name: 'Deploy to staging', icon: '🧪', kind: 'deploy', mins: 3, desc: 'Ship to a production-like test environment.', needs: ['sign'] },
  integration: { name: 'Integration tests', icon: '🔗', kind: 'test', mins: 10, desc: 'Test the deployed system end to end.', needs: ['staging'] },
  approve: { name: 'Approval', icon: '🙋', kind: 'gate', mins: 0, desc: 'A person signs off before production.', needs: ['integration'] },
  prod: { name: 'Deploy to production', icon: '🚀', kind: 'deploy', mins: 4, desc: 'Ship it.', needs: ['approve'] },
  smoke: { name: 'Smoke test', icon: '💨', kind: 'test', mins: 2, desc: 'Is production actually up?', needs: ['prod'] },
};
export const ORDER = Object.keys(STAGES);

export const TEMPLATES = {
  loose: { name: 'Ship it fast', p: { checkout: [], build: ['checkout'], prod: ['build'] } },
  typical: { name: 'Typical', p: { checkout: [], lint: ['checkout'], build: ['checkout'], unit: ['build'], sca: ['checkout'], staging: ['unit'], prod: ['staging'] }, report: ['sca'] },
  locked: { name: 'Locked down', p: { checkout: [], secrets: ['checkout'], lint: ['checkout'], build: ['checkout'], unit: ['build'], sast: ['checkout'], sca: ['checkout'], image: ['build'], imagescan: ['image'], sbom: ['image'], provenance: ['image'], sign: ['unit', 'sast', 'sca', 'imagescan', 'secrets'], staging: ['sign', 'sbom', 'provenance'], integration: ['staging'], approve: ['integration'], prod: ['approve'], smoke: ['prod'] } },
  empty: { name: 'Blank', p: { checkout: [] } },
};
export function fromTemplate(key) {
  const t = TEMPLATES[key];
  return { stages: Object.fromEntries(Object.entries(t.p).map(([id, needs]) => [id, { needs: [...needs], blocking: STAGES[id].kind === 'scan' ? !(t.report ?? []).includes(id) : undefined }])) };
}
// when adding a stage, connect it to whichever of its usual needs exist (falling back to checkout)
export function addStage(p, id) {
  const want = STAGES[id].needs.filter((n) => p.stages[n]);
  p.stages[id] = { needs: want.length ? want : p.stages.checkout && id !== 'checkout' ? ['checkout'] : [], blocking: STAGES[id].kind === 'scan' ? true : undefined };
}
export function removeStage(p, id) {
  const lost = p.stages[id].needs;
  delete p.stages[id];
  // keep the chain intact: whoever needed it now needs what it needed
  for (const s of Object.values(p.stages)) if (s.needs.includes(id)) s.needs = [...new Set([...s.needs.filter((n) => n !== id), ...lost.filter((n) => p.stages[n])])];
}

// ── graph helpers
const ids = (p) => ORDER.filter((id) => p.stages[id]);
export function ancestors(p, id, seen = new Set()) {
  for (const n of p.stages[id]?.needs ?? []) if (!seen.has(n)) { seen.add(n); ancestors(p, n, seen); }
  return seen;
}
export function findCycle(p) {
  const state = new Map();
  let cycle = null;
  const visit = (id, path) => {
    if (cycle) return;
    if (state.get(id) === 1) { cycle = path.slice(path.indexOf(id)); return; }
    if (state.get(id) === 2) return;
    state.set(id, 1);
    for (const n of p.stages[id]?.needs ?? []) visit(n, [...path, id]);
    state.set(id, 2);
  };
  for (const id of ids(p)) visit(id, []);
  return cycle;
}

// columns for drawing, and start/end minutes when everything that can run in parallel does
export function schedule(p) {
  const out = {}, all = ids(p);
  // depth-first; a need that's still on the stack closes a loop, so it's skipped for layout
  const level = (id, stack = new Set()) => {
    if (out[id]) return out[id].level;
    stack.add(id);
    const ns = p.stages[id].needs.filter((n) => p.stages[n] && !stack.has(n));
    ns.forEach((n) => level(n, stack));
    stack.delete(id);
    const lv = ns.length ? 1 + Math.max(...ns.map((n) => out[n].level)) : 0;
    const start = ns.length ? Math.max(...ns.map((n) => out[n].end)) : 0;
    out[id] = { level: lv, start, end: start + STAGES[id].mins };
    return lv;
  };
  all.forEach((id) => level(id));
  const wall = Math.max(0, ...Object.values(out).map((x) => x.end));
  const serial = all.reduce((s, id) => s + STAGES[id].mins, 0);
  const critical = new Set();
  // walk back from the last-finishing stage along needs that finish exactly when it starts
  let cur = all.find((id) => out[id]?.end === wall);
  while (cur) { critical.add(cur); const st = out[cur].start; cur = p.stages[cur].needs.find((n) => out[n]?.end === st && !critical.has(n)); }
  return { at: out, wall, serial, critical };
}

// ── rules. Each finding: { level: 'error'|'warn'|'info', msg, why, stages }
export function validate(p) {
  const has = (id) => !!p.stages[id], before = (a, b) => has(a) && has(b) && ancestors(p, b).has(a);
  const f = [];
  const add = (level, msg, why, stages = []) => f.push({ level, msg, why, stages });
  const cyc = findCycle(p);
  if (cyc) { add('error', `Loop: ${cyc.map((id) => STAGES[id].name).join(' → ')} → ${STAGES[cyc[0]].name}.`, 'Each of these waits for the next, so none of them can ever start.', cyc); return f; }
  for (const id of ids(p)) if (id !== 'checkout' && has('checkout') && !before('checkout', id)) add('warn', `${STAGES[id].name} runs without checking out the code.`, 'Every job starts on a clean machine. Without checkout, there’s nothing to work on.', [id]);
  const deploys = ['staging', 'prod'].filter(has);
  const artifact = (id) => before('build', id) || before('image', id);
  for (const id of ['unit', 'sbom', 'sign', 'provenance', 'imagescan', ...deploys]) if (has(id) && !artifact(id) && !(id === 'imagescan' && before('image', id))) add('error', `${STAGES[id].name} runs before anything is built.`, `${STAGES[id].desc} That needs a build to work on.`, [id]);
  if (has('imagescan') && !before('image', 'imagescan')) add('error', 'Image scan runs before the container is built.', 'There’s no image to scan yet.', ['imagescan']);
  for (const d of deploys) {
    if (has('sign') && !before('sign', d)) add(d === 'prod' ? 'error' : 'warn', `${STAGES[d].name} doesn’t wait for signing.`, 'You deploy something nobody signed, so nothing downstream can check it came from this pipeline.', [d, 'sign']);
    if (!has('sign') && d === 'prod') add('warn', 'Production gets unsigned artifacts.', 'Without a signature, the cluster can’t tell your build from one an attacker pushed to the registry.', ['prod']);
  }
  if (has('prod')) {
    if (!['unit', 'integration'].some((t) => before(t, 'prod'))) add('error', 'Untested code goes to production.', 'No test stage runs before the production deploy.', ['prod']);
    if (!has('approve')) add('info', 'Nobody approves production deploys.', 'Fine for teams with strong automated checks (continuous deployment). Otherwise, add an approval.', ['prod']);
    else if (!before('approve', 'prod')) add('warn', 'Approval doesn’t gate production.', 'The approval stage exists, but the production deploy doesn’t wait for it.', ['approve', 'prod']);
    if (!before('staging', 'prod') && has('staging')) add('warn', 'Production doesn’t wait for staging.', 'Staging only helps if production waits to see whether it worked.', ['staging', 'prod']);
    for (const s of ['secrets', 'sast', 'sca', 'imagescan']) if (has(s) && !before(s, 'prod')) add('warn', `Nothing waits for the ${/^[A-Z]{2,}/.test(STAGES[s].name) ? STAGES[s].name : STAGES[s].name.toLowerCase()}.`, 'Production can deploy before the scan finishes, so its findings arrive after the fact.', [s, 'prod']);
    if (has('provenance') && !before('provenance', 'prod')) add('info', 'Provenance isn’t produced before production.', 'Generate it before deploying so the deploy can be checked against it.', ['provenance']);
  }
  if (has('approve') && has('staging') && !before('staging', 'approve')) add('info', 'Approval comes before staging.', 'Approving before anything has run in staging means approving blind.', ['approve']);
  if (has('smoke') && !before('prod', 'smoke')) add('warn', 'Smoke test runs before production exists.', 'A smoke test checks the live deploy, so it has to come after it.', ['smoke']);
  for (const id of ids(p)) if (STAGES[id].kind === 'scan' && p.stages[id].blocking === false) add('info', `${STAGES[id].name} is report-only.`, 'It finds problems but never stops anything. Useful while tuning out false positives; risky as a permanent state.', [id]);
  if (has('sign') && ['sast', 'sca', 'imagescan'].some((s) => has(s) && p.stages[s].blocking !== false && !before(s, 'sign'))) add('info', 'Signing doesn’t wait for the scans.', 'Signing after the scans pass means a valid signature also says “this passed our checks.”', ['sign']);
  return f;
}

// the supply-chain checklist shown beside the diagram
export function checklist(p) {
  const has = (id) => !!p.stages[id], before = (a, b) => has(a) && has(b) && ancestors(p, b).has(a);
  const gatesProd = (s) => has(s) && p.stages[s].blocking !== false && (!has('prod') || before(s, 'prod'));
  return [
    ['Tests run before production', has('prod') ? ['unit', 'integration'].some((t) => before(t, 'prod')) : has('unit')],
    ['Your own code is scanned (SAST)', gatesProd('sast')],
    ['Dependencies are scanned', gatesProd('sca')],
    ['Committed secrets are caught', gatesProd('secrets')],
    ['An SBOM is produced', has('sbom')],
    ['Artifacts are signed', has('sign')],
    ['Deploys only use signed artifacts', has('sign') && ['staging', 'prod'].filter(has).every((d) => before('sign', d)) && ['staging', 'prod'].some(has)],
    ['Build provenance is recorded', has('provenance')],
    ['Production waits for staging', before('staging', 'prod')],
    ['A person approves production', before('approve', 'prod')],
  ];
}

// ── YAML export. Placeholder commands use make targets so they read as "your command here".
const CMD = {
  secrets: 'make secrets-scan', lint: 'make lint', build: 'make build', unit: 'make test', sast: 'make sast', sca: 'make dependency-scan',
  sbom: 'make sbom', image: 'make image', imagescan: 'make image-scan', sign: 'make sign', provenance: 'make provenance',
  staging: 'make deploy ENV=staging', integration: 'make integration-test', prod: 'make deploy ENV=production', smoke: 'make smoke-test',
};
const q = (s) => (/^[\w./ =-]+$/.test(s) && !/^(true|false|yes|no|on|off|null)$/i.test(s) ? s : JSON.stringify(s));

export function githubYAML(p) {
  // checkout is a step in every job, not a job; approval is an environment protection rule
  const skip = new Set(['checkout', 'approve']);
  const real = (id) => {
    const out = new Set();
    for (const n of p.stages[id].needs) { if (!p.stages[n]) continue; if (skip.has(n)) real(n).forEach((x) => out.add(x)); else out.add(n); }
    return out;
  };
  const L = ['name: pipeline', 'on:', '  push:', '    branches: [main]', 'permissions:', '  contents: read', 'jobs:'];
  for (const id of ids(p)) {
    if (skip.has(id)) continue;
    const s = STAGES[id], needs = [...real(id)];
    L.push(`  ${id}:`, `    name: ${q(s.name)}`, '    runs-on: ubuntu-latest');
    if (needs.length) L.push(`    needs: [${needs.join(', ')}]`);
    if (id === 'prod' && p.stages.approve) L.push('    environment:', '      name: production   # add required reviewers to this environment for the approval');
    else if (id === 'staging' || id === 'prod') L.push(`    environment: ${id === 'prod' ? 'production' : 'staging'}`);
    if (id === 'sign' || id === 'provenance') L.push('    permissions:', '      contents: read', '      id-token: write   # keyless signing with the workflow identity');
    if (s.kind === 'scan' && p.stages[id].blocking === false) L.push('    continue-on-error: true   # report-only: findings never fail the pipeline');
    L.push('    steps:');
    if (p.stages.checkout && ancestors(p, id).has('checkout')) L.push('      - uses: actions/checkout@v4');
    L.push(`      - name: ${q(s.name)}`, `        run: ${CMD[id]}`);
  }
  return `${L.join('\n')}\n`;
}

export function gitlabYAML(p) {
  const { at } = schedule(p);
  const jobs = ids(p).filter((id) => id !== 'checkout'); // GitLab checks out the repo in every job by itself
  const levels = [...new Set(jobs.map((id) => at[id].level))].sort((a, b) => a - b);
  const stageName = (lv) => `step-${levels.indexOf(lv) + 1}`;
  const L = ['# GitLab clones the repository in every job, so there is no checkout job.', '# With "needs", jobs start as soon as their dependencies finish, whatever their stage.', `stages: [${levels.map(stageName).join(', ')}]`, ''];
  for (const id of jobs) {
    const s = STAGES[id], needs = p.stages[id].needs.filter((n) => n !== 'checkout' && p.stages[n]);
    L.push(`${id}:`, `  stage: ${stageName(at[id].level)}`, `  needs: [${needs.join(', ')}]`);
    if (id === 'approve') L.push('  when: manual', '  allow_failure: false   # the pipeline waits here until someone clicks Run', '  script:', '    - echo "Approved by $GITLAB_USER_LOGIN"');
    else {
      if (id === 'staging' || id === 'prod') L.push(`  environment: ${id === 'prod' ? 'production' : 'staging'}`);
      if (s.kind === 'scan' && p.stages[id].blocking === false) L.push('  allow_failure: true   # report-only');
      if (id === 'sign' || id === 'provenance') L.push('  id_tokens:', '    SIGSTORE_ID_TOKEN:', '      aud: sigstore');
      L.push('  script:', `    - ${CMD[id]}`);
    }
    L.push('');
  }
  return L.join('\n');
}

// ── share links: the design in the URL fragment
export function encode(p) {
  return ids(p).map((id) => `${id}${p.stages[id].blocking === false ? '!' : ''}:${p.stages[id].needs.join('+')}`).join(',');
}
export function decode(str) {
  const p = { stages: {} };
  for (const part of decodeURIComponent(str).split(',')) {
    const m = /^([a-z]+)(!?):([a-z+]*)$/.exec(part);
    if (!m || !STAGES[m[1]]) continue;
    p.stages[m[1]] = { needs: m[3] ? m[3].split('+').filter((n) => STAGES[n]) : [], blocking: STAGES[m[1]].kind === 'scan' ? m[2] !== '!' : undefined };
  }
  for (const s of Object.values(p.stages)) s.needs = s.needs.filter((n) => p.stages[n]);
  return Object.keys(p.stages).length ? p : null;
}
