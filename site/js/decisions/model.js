// model.js: the logic behind /decisions. Weighted scoring of architecture options, where the
// winner flips as a weight changes, how robust the choice is, and an ADR in Markdown.

export const CRITERIA = {
  cost: { name: 'Cost', d: 'What it costs to build and run: infrastructure, licenses, people.' },
  security: { name: 'Security', d: 'How easy it is to get right and keep right: attack surface, isolation, access control.' },
  performance: { name: 'Performance', d: 'Latency and throughput for the work you actually do.' },
  maintainability: { name: 'Maintainability', d: 'How easy it is to understand, change and debug a year from now.' },
  scalability: { name: 'Scalability', d: 'How well it grows with load, data and teams.' },
  speed: { name: 'Delivery speed', d: 'How soon you can ship something useful.' },
};
export const CRIT = Object.keys(CRITERIA);

// each option: name, summary, and per criterion [score 1–5, reason]
export const DECISIONS = {
  arch: {
    label: 'Monolith or microservices',
    title: 'How should we split the application?',
    context: 'We’re building a new customer-facing product. The team is eight engineers today and may double within a year. Load is modest now, with seasonal peaks.',
    options: [
      { name: 'Monolith', sum: 'One deployable, one codebase, one database.', s: {
        cost: [5, 'One thing to build, deploy and monitor.'], security: [3, 'One perimeter to defend, but a compromise reaches everything.'], performance: [4, 'Calls are in-process; no network hops.'],
        maintainability: [2, 'Without discipline, everything ends up depending on everything.'], scalability: [2, 'Scale the whole thing or nothing; teams collide in one codebase.'], speed: [5, 'Fastest way to ship the first version.'] } },
      { name: 'Modular monolith', sum: 'One deployable, with enforced module boundaries inside.', s: {
        cost: [4, 'Still one deployable; a little extra design work.'], security: [4, 'Module boundaries limit what each part can touch.'], performance: [4, 'In-process calls between modules.'],
        maintainability: [4, 'Clear boundaries, without distributed-systems problems.'], scalability: [3, 'Modules can be split out later when they need to.'], speed: [4, 'Close to a monolith, with some upfront structure.'] } },
      { name: 'Microservices', sum: 'Many small services, each deployed and scaled on its own.', s: {
        cost: [2, 'Many deployables, plus the platform, observability and on-call to run them.'], security: [3, 'Good isolation, but far more network surface and service-to-service auth.'], performance: [3, 'Every call between services crosses the network.'],
        maintainability: [3, 'Each service is simple; the system as a whole is not.'], scalability: [5, 'Scale hot spots independently; teams own services.'], speed: [2, 'A lot of platform work before the first feature.'] } },
    ],
  },
  db: {
    label: 'SQL or NoSQL',
    title: 'Which kind of database should we use?',
    context: 'We store orders, customers and products. Reporting matters, and the data model is still changing.',
    options: [
      { name: 'Relational (SQL)', sum: 'Tables, joins, transactions, a schema.', s: {
        cost: [4, 'Mature, widely hosted, plenty of people know it.'], security: [4, 'Roles, row-level security and decades of hardening.'], performance: [3, 'Excellent for joins and reporting; needs care at very high write volume.'],
        maintainability: [5, 'The schema and constraints document and protect the data.'], scalability: [3, 'Scales up well; scaling out takes work.'], speed: [4, 'Migrations slow changes down a little.'] } },
      { name: 'Document store', sum: 'JSON documents, flexible schema.', s: {
        cost: [4, 'Managed options are common.'], security: [3, 'Fine-grained access is harder; schema-less data hides sensitive fields.'], performance: [4, 'Fast when you read whole documents; joins are awkward.'],
        maintainability: [3, 'Schema drift: every reader has to handle every old shape.'], scalability: [4, 'Built to scale out.'], speed: [5, 'Just store the object.'] } },
      { name: 'Key-value store', sum: 'Get and put by key, very fast.', s: {
        cost: [3, 'Cheap per request; you’ll likely need a second store for queries.'], security: [3, 'Simple model, but access control is coarse.'], performance: [5, 'Predictable, very low latency.'],
        maintainability: [2, 'The application has to do all the data modeling.'], scalability: [5, 'Scales out almost without limit.'], speed: [3, 'Quick to start, slow once you need queries.'] } },
    ],
  },
  comm: {
    label: 'Calls, queues or streams',
    title: 'How should our services talk to each other?',
    context: 'Several services need to react when an order is placed: payment, inventory, email and analytics.',
    options: [
      { name: 'Direct calls (REST/gRPC)', sum: 'A calls B and waits for the answer.', s: {
        cost: [5, 'Nothing extra to run.'], security: [4, 'Easy to authenticate and authorize each call.'], performance: [4, 'Low latency for each request.'],
        maintainability: [3, 'Easy to follow one call, but every service knows about the others, so changes ripple.'], scalability: [2, 'A slow service slows its callers, and failures cascade.'], speed: [5, 'The default; everyone knows it.'] } },
      { name: 'Message queue', sum: 'A drops a message; B picks it up when it can.', s: {
        cost: [4, 'One more system to run, usually managed.'], security: [3, 'Messages need their own access control and sometimes encryption.'], performance: [3, 'Adds delay, but smooths out spikes.'],
        maintainability: [3, 'Retries, poison messages and ordering need handling.'], scalability: [5, 'Absorbs bursts, and consumers scale and fail on their own.'], speed: [3, 'Some new patterns to learn.'] } },
      { name: 'Event streaming', sum: 'A publishes events to a log that anyone can replay.', s: {
        cost: [2, 'A streaming platform is significant infrastructure.'], security: [3, 'Many consumers see the same data; access has to be designed.'], performance: [4, 'Very high throughput.'],
        maintainability: [2, 'Event schemas live forever; replay and ordering are subtle.'], scalability: [5, 'New consumers without touching producers.'], speed: [2, 'The most to learn and set up.'] } },
    ],
  },
  custom: {
    label: 'Your own decision',
    title: 'Our decision',
    context: 'Describe the problem, the constraints, and why it needs deciding now.',
    options: [
      { name: 'Option A', sum: '', s: Object.fromEntries(CRIT.map((c) => [c, [3, '']])) },
      { name: 'Option B', sum: '', s: Object.fromEntries(CRIT.map((c) => [c, [3, '']])) },
    ],
  },
};

export const PROFILES = {
  balanced: { name: 'Balanced', w: { cost: 5, security: 5, performance: 5, maintainability: 5, scalability: 5, speed: 5 } },
  startup: { name: 'Startup finding its market', w: { cost: 8, security: 4, performance: 3, maintainability: 4, scalability: 2, speed: 10 } },
  bigorg: { name: 'Large org, many teams', w: { cost: 3, security: 6, performance: 5, maintainability: 8, scalability: 9, speed: 3 } },
  scale: { name: 'High traffic, spiky load', w: { cost: 4, security: 5, performance: 8, maintainability: 5, scalability: 10, speed: 3 } },
  regulated: { name: 'Regulated, high-assurance', w: { cost: 3, security: 10, performance: 4, maintainability: 8, scalability: 3, speed: 2 } },
};

// weighted average on the 1–5 scale
export function totals(opts, w) {
  const W = CRIT.reduce((s, c) => s + w[c], 0) || 1;
  return opts.map((o) => CRIT.reduce((s, c) => s + w[c] * o.s[c][0], 0) / W);
}
export const best = (t) => t.indexOf(Math.max(...t));

// where the winner changes as one weight moves from 0 to 10, others fixed.
// The common denominator doesn't change the ranking, so each option's numerator is a line in w.
export function flips(opts, w, c) {
  const segs = [];
  const winnerAt = (x) => best(totals(opts, { ...w, [c]: x }));
  const pts = [0];
  for (let i = 0; i < opts.length; i++) for (let j = i + 1; j < opts.length; j++) {
    const A = (o) => CRIT.reduce((s, k) => s + (k === c ? 0 : w[k] * o.s[k][0]), 0);
    const ds = opts[i].s[c][0] - opts[j].s[c][0];
    if (ds) { const x = (A(opts[j]) - A(opts[i])) / ds; if (x > 0 && x < 10) pts.push(x); }
  }
  pts.push(10);
  pts.sort((a, b) => a - b);
  for (let k = 0; k < pts.length - 1; k++) {
    const mid = (pts[k] + pts[k + 1]) / 2, win = winnerAt(mid);
    if (segs.length && segs.at(-1).win === win) segs.at(-1).to = pts[k + 1];
    else segs.push({ from: pts[k], to: pts[k + 1], win });
  }
  return segs;
}

// how often the winner survives when every weight is nudged by up to ±50%
export function robustness(opts, w, n = 2000) {
  const win = best(totals(opts, w));
  let seed = 12345, same = 0;
  const r = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < n; i++) {
    const ww = Object.fromEntries(CRIT.map((c) => [c, w[c] * (0.5 + r())]));
    if (best(totals(opts, ww)) === win) same++;
  }
  return same / n;
}

export function adr(state, opts, w) {
  const t = totals(opts, w), wi = best(t), win = opts[wi];
  const order = t.map((v, i) => i).sort((a, b) => t[b] - t[a]);
  const runner = opts[order[1]];
  const today = new Date().toISOString().slice(0, 10);
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const L = [`# ADR: ${state.title}`, '', '- **Status:** Proposed', `- **Date:** ${today}`, '- **Deciders:** (who)', '', '## Context', '', state.context, '', '## Options considered', ''];
  for (const o of opts) L.push(`- **${o.name}**${o.sum ? `: ${o.sum}` : ''}`);
  L.push('', '## How we compared them', '', 'Each option was scored 1 to 5 per criterion and weighted by how much the criterion matters here.', '',
    `| Criterion | Weight | ${opts.map((o) => esc(o.name)).join(' | ')} |`, `|---|---|${opts.map(() => '---|').join('')}`,
    ...CRIT.map((c) => `| ${CRITERIA[c].name} | ${w[c]} | ${opts.map((o) => o.s[c][0]).join(' | ')} |`),
    `| **Weighted score** | | ${t.map((v) => `**${v.toFixed(2)}**`).join(' | ')} |`, '',
    '## Decision', '', t[order[0]] - t[order[1]] < 0.005 ? `Not yet decided: ${win.name} and ${runner.name} tie at ${t[wi].toFixed(2)}. The weights can’t separate them; better evidence behind the scores can.` : `We will use **${win.name}**. It scores ${t[wi].toFixed(2)} against ${t[order[1]].toFixed(2)} for ${runner.name}.`, '', '## Consequences', '');
  const good = CRIT.filter((c) => win.s[c][0] >= 4), bad = CRIT.filter((c) => win.s[c][0] <= 2);
  if (good.length) { L.push('Good:', ''); good.forEach((c) => L.push(`- ${CRITERIA[c].name}: ${win.s[c][1] || `scored ${win.s[c][0]}`}`)); L.push(''); }
  if (bad.length) { L.push('Costs we accept:', ''); bad.forEach((c) => L.push(`- ${CRITERIA[c].name}: ${win.s[c][1] || `scored ${win.s[c][0]}`}`)); L.push(''); }
  L.push('## What would change this decision', '');
  const fl = CRIT.map((c) => ({ c, segs: flips(opts, w, c) })).filter((x) => x.segs.length > 1);
  if (!fl.length) L.push('No single weight between 0 and 10 changes the outcome.');
  for (const { c, segs } of fl) {
    const here = segs.find((s) => w[c] >= s.from && w[c] <= s.to) ?? segs[0];
    const other = segs.filter((s) => s.win !== here.win).map((s) => `${opts[s.win].name} wins with a ${CRITERIA[c].name.toLowerCase()} weight ${s.from === 0 ? `below ${s.to.toFixed(1)}` : s.to === 10 ? `above ${s.from.toFixed(1)}` : `between ${s.from.toFixed(1)} and ${s.to.toFixed(1)}`}`);
    L.push(`- ${other.join('; ')} (now ${w[c]}).`);
  }
  L.push('', `_Robustness: ${(robustness(opts, w) * 100).toFixed(0)}% of nearby weightings (each weight ±50%) pick the same option._`, '', '_Drafted with the Architecture Decision Simulator at ericwhatley.com/decisions._', '');
  return L.join('\n');
}
