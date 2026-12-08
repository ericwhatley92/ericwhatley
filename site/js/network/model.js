// model.js: the network sandbox's rules, with no DOM. Devices live in zones (network segments).
// Inside a zone the switch forwards everything; between zones, every new connection passes the
// firewall, which checks its rules top to bottom and uses the first match (else the default policy).
// The breach model is deliberately simple: an attacker on one machine can take over any machine
// whose open port it can reach. That makes "what can reach what" the whole game.

export const ZONES = [
  { id: 'internet', name: 'Internet', fixed: true },
  { id: 'dmz', name: 'DMZ' },
  { id: 'office', name: 'Office' },
  { id: 'servers', name: 'Servers' },
  { id: 'iot', name: 'IoT' },
  { id: 'guest', name: 'Guest Wi-Fi' },
];

export const PORTS = { 443: 'HTTPS', 445: 'file sharing (SMB)', 554: 'video stream (RTSP)', 5432: 'database', 7000: 'phone sync', 8000: 'recorder admin', 9100: 'printing' };

export const DEVICES = [
  { id: 'customers', name: 'Customers', icon: '🌍', zone: 'internet', fixed: true, ports: [] },
  { id: 'sites', name: 'Websites', icon: '☁️', zone: 'internet', fixed: true, ports: [443], external: true },
  { id: 'web', name: 'Web server', icon: '🖥️', ports: [443] },
  { id: 'db', name: 'Database', icon: '🗄️', ports: [5432], jewel: true },
  { id: 'files', name: 'File server', icon: '📁', ports: [445] },
  { id: 'ana', name: 'Ana’s laptop', icon: '💻', ports: [445] },
  { id: 'ben', name: 'Ben’s laptop', icon: '💻', ports: [445] },
  { id: 'printer', name: 'Printer', icon: '🖨️', ports: [9100] },
  { id: 'camera', name: 'IP camera', icon: '📷', ports: [554] },
  { id: 'nvr', name: 'Video recorder', icon: '📼', ports: [8000] },
  { id: 'phone', name: 'Visitor’s phone', icon: '📱', ports: [7000] },
  { id: 'tablet', name: 'Visitor’s tablet', icon: '📲', ports: [7000] },
];
export const dev = (id) => DEVICES.find((d) => d.id === id);

// the traffic the business needs. If any of these is blocked, something stopped working.
export const FLOWS = [
  { from: 'customers', to: 'web', port: 443, what: 'Customers load the website' },
  { from: 'web', to: 'db', port: 5432, what: 'The website reads the database' },
  { from: 'ana', to: 'web', port: 443, what: 'Ana uses the internal app' },
  { from: 'ben', to: 'web', port: 443, what: 'Ben uses the internal app' },
  { from: 'ana', to: 'files', port: 445, what: 'Ana opens shared files' },
  { from: 'ben', to: 'files', port: 445, what: 'Ben opens shared files' },
  { from: 'ana', to: 'printer', port: 9100, what: 'Ana prints' },
  { from: 'nvr', to: 'camera', port: 554, what: 'The recorder pulls video from the camera' },
  { from: 'ana', to: 'sites', port: 443, what: 'Staff browse the web' },
  { from: 'phone', to: 'sites', port: 443, what: 'Visitors browse the web' },
  { from: 'tablet', to: 'sites', port: 443, what: 'Visitors browse the web (tablet)' },
];

const where = (state, id) => state.zoneOf[id] ?? dev(id).zone;
const matches = (sel, id, state) => sel === 'any' || sel === id || sel === where(state, id);

// can `a` open a connection to `b` on `port`? Returns { ok, why, rule } where rule is the index
// of the deciding firewall rule, 'switch' for same-zone traffic, or 'default'.
export function reach(state, a, b, port) {
  const za = where(state, a), zb = where(state, b);
  if (za === zb) {
    if (state.isolate[za] && a !== b) return { ok: false, rule: 'isolation', why: `client isolation in ${zoneName(za)} stops devices talking to each other` };
    return { ok: true, rule: 'switch', why: `same segment (${zoneName(za)}): the switch forwards it, the firewall never sees it` };
  }
  for (let i = 0; i < state.rules.length; i++) {
    const r = state.rules[i];
    if (matches(r.src, a, state) && matches(r.dst, b, state) && (r.port === 'any' || +r.port === port)) {
      return { ok: r.action === 'allow', rule: i, why: `rule ${i + 1} (${r.action})` };
    }
  }
  return { ok: state.policy === 'allow', rule: 'default', why: `no rule matched: default ${state.policy}` };
}
export const zoneName = (z) => ZONES.find((x) => x.id === z)?.name ?? z;

export const checkFlows = (state) => FLOWS.map((f) => ({ ...f, ...reach(state, f.from, f.to, f.port) }));

// breadth-first spread from the first compromised machine. Each step records who took over whom, and how.
export function breach(state, entry) {
  const owned = new Map([[entry, { step: 0, from: null }]]);
  let frontier = [entry], step = 0;
  while (frontier.length) {
    step++;
    const next = [];
    for (const src of frontier) {
      for (const d of DEVICES) {
        if (owned.has(d.id) || d.external || d.id === 'customers' || !d.ports.length) continue;
        for (const port of d.ports) {
          const r = reach(state, src, d.id, port);
          if (r.ok) { owned.set(d.id, { step, from: src, port, why: r.why }); next.push(d.id); break; }
        }
      }
    }
    frontier = next;
  }
  return owned;
}

// ── scenarios: a starting network, a breach entry point, and goals
const flat = () => Object.fromEntries(DEVICES.filter((d) => !d.fixed).map((d) => [d.id, 'office']));
export const SCENARIOS = [
  {
    id: 'flat', title: 'The flat network',
    brief: 'Every device is plugged into one office network, and the firewall lets everything through. Then the IP camera, which still has its factory password, gets taken over. Segment the network so the database and the laptops survive, without breaking anything people need.',
    entry: 'camera',
    protect: ['db', 'files', 'ana', 'ben'],
    state: () => ({ zoneOf: { ...flat(), web: 'dmz' }, isolate: {}, policy: 'allow', rules: [] }),
    hint: 'Move the camera and recorder into IoT, the database and file server into Servers. Then switch the default policy to deny and add allow rules only for the traffic in the checklist.',
  },
  {
    id: 'dmz', title: 'The website got hacked',
    brief: 'The web server faces the internet, so assume it will be compromised one day. Today’s the day. Someone wrote a lazy rule letting the DMZ reach anything. Keep the breach out of the office and away from the file server, while the website keeps working.',
    entry: 'web',
    protect: ['ana', 'ben', 'files', 'printer'],
    state: () => ({
      zoneOf: { web: 'dmz', db: 'servers', files: 'servers', ana: 'office', ben: 'office', printer: 'office', camera: 'iot', nvr: 'iot', phone: 'guest', tablet: 'guest' },
      isolate: {}, policy: 'deny',
      rules: [
        { src: 'internet', dst: 'web', port: 443, action: 'allow' },
        { src: 'dmz', dst: 'any', port: 'any', action: 'allow' },
        { src: 'office', dst: 'any', port: 'any', action: 'allow' },
        { src: 'iot', dst: 'iot', port: 'any', action: 'allow' },
        { src: 'guest', dst: 'internet', port: 443, action: 'allow' },
      ],
    }),
    hint: 'Replace “DMZ → any” with exactly what the web server needs: Web server → Database on 5432. Then look at who shares a segment with the database: once the attacker reaches it, its neighbors are next. Move the file server, or turn on isolation for Servers. The database itself stays reachable from the web server, and that’s the honest lesson: rules shrink the blast radius, they don’t make a compromised app harmless.',
  },
  {
    id: 'guest', title: 'Guest Wi-Fi',
    brief: 'Visitors get Wi-Fi. A visitor’s phone is infected and starts scanning everything it can reach. Make sure guests can browse the web and nothing else: not the office, not the servers, and not each other.',
    entry: 'phone',
    protect: ['tablet', 'db', 'files', 'ana', 'ben', 'printer', 'web'],
    state: () => ({
      zoneOf: { web: 'dmz', db: 'servers', files: 'servers', ana: 'office', ben: 'office', printer: 'office', camera: 'iot', nvr: 'iot', phone: 'guest', tablet: 'guest' },
      isolate: {}, policy: 'deny',
      rules: [
        { src: 'internet', dst: 'web', port: 443, action: 'allow' },
        { src: 'dmz', dst: 'db', port: 5432, action: 'allow' },
        { src: 'office', dst: 'any', port: 'any', action: 'allow' },
        { src: 'iot', dst: 'iot', port: 'any', action: 'allow' },
        { src: 'guest', dst: 'any', port: 'any', action: 'allow' },
      ],
    }),
    hint: 'Change the guest rule to Guest Wi-Fi → Internet on 443 only, and turn on client isolation for Guest Wi-Fi so visitors can’t reach each other.',
  },
  {
    id: 'sandbox', title: 'Sandbox',
    brief: 'No goals. Build any network you like, then pick any device and see how far a breach spreads from it.',
    entry: 'camera', protect: [],
    state: () => ({ zoneOf: { web: 'dmz', db: 'servers', files: 'servers', ana: 'office', ben: 'office', printer: 'office', camera: 'iot', nvr: 'iot', phone: 'guest', tablet: 'guest' }, isolate: { guest: true }, policy: 'deny', rules: [] }),
  },
];

// goals: every needed flow works, and nothing on the protect list falls
export function evaluate(state, sc) {
  const flows = checkFlows(state);
  const owned = breach(state, sc.entry);
  const lost = sc.protect.filter((id) => owned.has(id));
  return { flows, owned, lost, flowsOk: flows.every((f) => f.ok), safe: !lost.length };
}
