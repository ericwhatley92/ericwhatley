// model.js: one infrastructure model behind every view. A lab is plain JSON:
//   items  every component. Physical ones may sit in a rack (rack, u) and plug into a UPS (ups);
//          virtual ones run on another item (on). Services list what they depend on (deps).
//   links  network cables between physical items.    vlans  networks, each with a /24 subnet.
// Everything else (power, capacity, IPs, what breaks in a simulation) is computed from that.
import { CATALOG, CAPS, RAID, DISK_W } from './catalog.js';

export const VLAN_COLORS = ['#5aa9ff', '#4ef0a0', '#ffb454', '#c58cff', '#ff6b7a', '#5ee0e0', '#e6d35a', '#ff8fc8'];
export const uid = (p = 'i') => `${p}${Math.random().toString(36).slice(2, 9)}`;

export const spec = (it) => ({ ...CATALOG[it.type], ...(it.cfg || {}) });
export const role = (it) => CATALOG[it?.type]?.role;
const PHYS = new Set(['host', 'net', 'storage', 'rack', 'ups', 'passive']);
export const isPhys = (it) => PHYS.has(role(it));
export const isNetNode = (it) => ['host', 'net', 'storage'].includes(role(it));
export const isRackable = (it) => isPhys(it) && role(it) !== 'rack';
export const appHost = (it) => role(it) === 'host' || (role(it) === 'storage' && spec(it).hosts);

export function newLab(name = 'My homelab') {
  return { format: 'homelab', v: 1, name, rate: 0.13, hours: 24, items: [], links: [], vlans: [{ id: 1, name: 'LAN', subnet: '192.168.1.0/24' }] };
}
export const byId = (lab, id) => lab.items.find((i) => i.id === id);
export const kids = (lab, id) => lab.items.filter((i) => i.on === id);
export function root(lab, it) {
  for (let n = 0; it && !isPhys(it) && n < 20; n++) it = byId(lab, it.on);
  return it && isPhys(it) ? it : null;
}
export const hvOf = (lab, host) => kids(lab, host.id).find((k) => role(k) === 'hv');

export function makeItem(lab, type, props = {}) {
  const c = CATALOG[type];
  const same = lab.items.filter((i) => i.type === type).length;
  return { id: uid(), type, name: same ? `${c.name} ${same + 1}` : c.name, rack: null, u: null, on: null, ups: null, vlan: null, xy: null, deps: [], ha: false, cfg: {}, notes: '', ...props };
}

// ── placement: what can run on what
export function parentsFor(lab, it) {
  const r = role(it), s = spec(it);
  const bare = (h) => appHost(h) && !hvOf(lab, h);
  const descends = (p) => { for (let x = p, n = 0; x && n < 20; x = byId(lab, x.on), n++) if (x.id === it.id) return true; return false; };
  let ok;
  if (r === 'hv') ok = (p) => role(p) === 'host' && (!hvOf(lab, p) || hvOf(lab, p).id === it.id) && !kids(lab, p.id).some((k) => k.id !== it.id && role(k) !== 'pool');
  else if (r === 'vm') ok = (p) => role(p) === 'hv';
  else if (r === 'lxc') ok = (p) => role(p) === 'hv' && spec(p).lxc;
  else if (r === 'pool') ok = (p) => role(p) === 'host';
  else if (r === 'rt') ok = (p) => ['vm', 'lxc'].includes(role(p)) || bare(p);
  else if (r === 'svc') ok = (p) => ['vm', 'lxc', 'rt'].includes(role(p)) || bare(p);
  else return [];
  void s;
  return lab.items.filter((p) => p.id !== it.id && ok(p) && !descends(p));
}
export function whyNot(lab, it, parent) {
  const r = role(it), pr = role(parent);
  if (r === 'svc' && appHost(parent) && hvOf(lab, parent)) return `${parent.name} runs a hypervisor: put the service in a VM or container on it.`;
  if (r === 'hv' && pr === 'host' && kids(lab, parent.id).some((k) => role(k) !== 'pool')) return `${parent.name} already has something installed on it. A hypervisor goes on bare metal.`;
  if (r === 'lxc' && pr === 'hv') return 'LXC containers need Proxmox.';
  if (r === 'vm' || r === 'lxc') return 'VMs and LXC containers go on a hypervisor (Proxmox, ESXi or Hyper-V).';
  if (r === 'hv') return 'A hypervisor installs on a physical host.';
  if (r === 'pool') return 'A ZFS pool lives inside a physical host.';
  return `${CATALOG[parent.type].name} can’t run a ${CATALOG[it.type].name}.`;
}

// ── resources. CPU is in cores (vCPUs for VMs), RAM in GB, disk in GB.
export const usableTB = (s) => (s.bays || 0) * (s.diskTB || 0) * (RAID[s.raid] || RAID.none).eff(s.bays || 1);
export function capacity(lab, it) {
  const s = spec(it), r = role(it);
  if (r === 'host' || r === 'storage') {
    const pools = kids(lab, it.id).filter((k) => role(k) === 'pool').reduce((a, p) => a + usableTB(spec(p)), 0);
    return { cpu: s.cpu || 0, ram: s.ram || 0, disk: ((r === 'storage' ? usableTB(s) : s.disk || 0) + pools) * 1000 };
  }
  if (r === 'vm' || r === 'lxc') return { cpu: s.vcpu || 0, ram: s.ram || 0, disk: s.disk || 0 };
  return null;
}
function hasStorageDep(lab, it) { return (it.deps || []).some((d) => ['storage', 'pool'].includes(role(byId(lab, d)))); }
export function footprint(lab, it) {
  const s = spec(it), r = role(it);
  if (r === 'vm' || r === 'lxc') return { cpu: s.vcpu || 0, ram: s.ram || 0, disk: s.disk || 0 };
  if (r === 'svc') return { cpu: s.cpu || 0, ram: s.ram || 0, disk: hasStorageDep(lab, it) ? 2 : s.data || 0 };
  if (r === 'pool') return { cpu: 0, ram: 1, disk: 0 };
  const u = usage(lab, it);
  return { cpu: u.cpu, ram: u.ram + (s.ram || 0), disk: u.disk + (r === 'hv' ? 10 : 5) };
}
export function usage(lab, it) {
  const t = { cpu: 0, ram: 0, disk: 0 };
  for (const k of kids(lab, it.id)) { const f = footprint(lab, k); t.cpu += f.cpu; t.ram += f.ram; t.disk += f.disk; }
  const r = role(it);
  if (r === 'vm' || r === 'lxc') { const win = spec(it).os === 'windows'; t.ram += r === 'lxc' ? 0.1 : win ? 2 : 0.5; t.disk += r === 'lxc' ? 2 : win ? 30 : 8; }
  return t;
}
// cores actually busy on average (services' typical load, plus a little per guest)
export function load(lab, it) {
  const r = role(it);
  if (r === 'svc') return spec(it).cpu || 0;
  return kids(lab, it.id).reduce((a, k) => a + load(lab, k), r === 'vm' ? 0.1 : r === 'lxc' ? 0.02 : r === 'hv' ? 0.2 : 0);
}

// ── power and cost
export const DISK_COST_TB = 15;
export function diskCount(lab, it) {
  const r = role(it);
  if (r === 'storage') return spec(it).bays || 0;
  if (r === 'host') return kids(lab, it.id).filter((k) => role(k) === 'pool').reduce((a, p) => a + (spec(p).bays || 0), 0);
  return 0;
}
export function power(lab, it) {
  if (!isRackable(it)) return { idle: 0, peak: 0, est: 0, util: 0 };
  const s = spec(it), r = role(it), [i0, p0] = s.w || [0, 0], d = diskCount(lab, it);
  const util = r === 'host' || r === 'storage' ? Math.min(1, s.cpu ? load(lab, it) / s.cpu : 0.2) : r === 'net' ? 0.3 : 0.5;
  const idle = i0 + d * DISK_W[0], peak = p0 + d * DISK_W[1];
  return { idle, peak, est: idle + (peak - idle) * (r === 'storage' ? Math.max(0.25, util) : util), util };
}
export function itemCost(lab, it) {
  const s = spec(it), r = role(it);
  const disks = r === 'storage' || r === 'pool' ? (s.bays || 0) * (s.diskTB || 0) * DISK_COST_TB : 0;
  return (s.cost || 0) + disks;
}
export function totals(lab, basis = 'est') {
  let idle = 0, peak = 0, est = 0, cost = 0;
  for (const it of lab.items) { const p = power(lab, it); idle += p.idle; peak += p.peak; est += p.est; cost += itemCost(lab, it); }
  const w = { idle, peak, est }[basis] ?? est, hours = lab.hours ?? 24;
  const kwhYear = (w * hours * 365) / 1000;
  return { idle, peak, est, w, cost, kwhYear, perYear: kwhYear * lab.rate, perMonth: (kwhYear * lab.rate) / 12, btu: w * 3.412 };
}
export const upsLoad = (lab, ups) => lab.items.filter((i) => i.ups === ups.id).reduce((a, i) => a + power(lab, i).est, 0);
// minutes of battery. Only about 60% of a UPS battery's rated energy is usable at typical loads.
export function runtime(lab, ups) {
  const w = upsLoad(lab, ups);
  return w > 0 ? ((spec(ups).wh || 0) * 0.6 * 60) / w : Infinity;
}
export const fmtMin = (m) => (m === Infinity ? '∞' : m >= 120 ? `${(m / 60).toFixed(1)} h` : `${Math.round(m)} min`);

// ── network
// every router or firewall that could be the gateway, best first (one cabled to an ISP beats one that isn't)
export const wansOf = (lab, it) => lab.links.filter((l) => l.a === it.id || l.b === it.id).map((l) => byId(lab, l.a === it.id ? l.b : l.a)).filter((x) => x && spec(x).net === 'wan');
export function gateways(lab) {
  const nets = lab.items.filter((i) => role(i) === 'net'), w = (i) => wansOf(lab, i).length > 0;
  const rank = (i) => (spec(i).net === 'firewall' ? 0 : 1) + (w(i) ? 0 : 2);
  return nets.filter((i) => ['firewall', 'router'].includes(spec(i).net)).sort((a, b) => rank(a) - rank(b));
}
export const gateway = (lab) => gateways(lab)[0] || null;
export function adjacency(lab) {
  const m = new Map(lab.items.map((i) => [i.id, []]));
  for (const l of lab.links) { m.get(l.a)?.push({ to: l.b, link: l }); m.get(l.b)?.push({ to: l.a, link: l }); }
  return m;
}
export function linkSpeed(lab, l) {
  const a = byId(lab, l.a), b = byId(lab, l.b);
  return l.speed || Math.min(spec(a || {}).speed || 1, spec(b || {}).speed || 1);
}
// the item that owns an IP address: a VM/LXC or the physical machine
export function addrOwner(lab, it) {
  for (let x = it, n = 0; x && n < 20; x = byId(lab, x.on), n++) if (['vm', 'lxc'].includes(role(x)) || isPhys(x)) return x;
  return null;
}
export const vlanOf = (lab, it) => { const o = addrOwner(lab, it); return o?.vlan ?? lab.vlans[0]?.id; };
export function ipPlan(lab) {
  const ips = new Map(), next = new Map();
  const owners = lab.items.filter((i) => (isNetNode(i) && spec(i).net !== 'wan') || ['vm', 'lxc'].includes(role(i)));
  owners.sort((a, b) => (role(b) === 'net') - (role(a) === 'net'));
  for (const it of owners) {
    const v = lab.vlans.find((x) => x.id === (it.vlan ?? lab.vlans[0]?.id)) || lab.vlans[0];
    if (!v) continue;
    const base = (v.subnet || '').split('/')[0].split('.').slice(0, 3).join('.');
    if (it.id === gateway(lab)?.id) { ips.set(it.id, `${base}.1`); continue; }
    const n = next.get(v.id) ?? 2, host = role(it) === 'net' ? n : Math.max(10, n);
    next.set(v.id, host + 1);
    ips.set(it.id, `${base}.${host}`);
  }
  return ips;
}
export const ipOf = (lab, it, plan = ipPlan(lab)) => plan.get(addrOwner(lab, it)?.id) ?? '';

// ── simulation: evaluate the dependency graph under a set of faults
export const emptySim = () => ({ failed: [], power: null, disks: {}, internet: false, fw: null, load: 1, backup: null });
export const simActive = (s) => !!(s.failed.length || s.power != null || Object.keys(s.disks).length || s.internet || s.fw || s.load > 1 || s.backup);

export function evaluate(lab, sim = emptySim()) {
  const st = new Map(), set = (id, s, why = '') => { const v = { s, why }; st.set(id, v); return v; };
  const failed = new Set(sim.failed), items = lab.items, get = (id) => byId(lab, id);
  const ha = [];

  // 1. hardware and power
  const upsDown = new Map();
  for (const u of items.filter((i) => role(i) === 'ups')) {
    if (failed.has(u.id)) { set(u.id, 'down', 'Failed (simulated)'); upsDown.set(u.id, 'failed'); continue; }
    const rt = runtime(lab, u);
    if (sim.power != null && sim.power >= rt) { set(u.id, 'down', `Battery ran out after ${fmtMin(rt)}`); upsDown.set(u.id, 'empty'); }
    else if (sim.power != null) set(u.id, 'degraded', `On battery: ${fmtMin(rt - sim.power)} left`);
    else set(u.id, 'up');
  }
  for (const it of items.filter((i) => isPhys(i) && role(i) !== 'ups')) {
    const s = spec(it), ups = it.ups && get(it.ups);
    if (role(it) === 'rack') { set(it.id, 'up'); continue; }
    if (failed.has(it.id)) { set(it.id, 'down', 'Failed (simulated)'); continue; }
    if (sim.backup === it.id) { set(it.id, 'down', 'Destroyed (recovery test)'); continue; }
    if (sim.internet && it.id === items.find((i) => spec(i).net === 'wan')?.id) { set(it.id, 'down', 'ISP outage'); continue; }
    if (role(it) === 'passive' && !s.w?.[0]) { set(it.id, 'up'); continue; }
    if (ups && upsDown.get(ups.id) === 'failed') { set(it.id, 'down', `Plugged into ${ups.name}, which failed`); continue; }
    if (sim.power != null) {
      if (!ups) { set(it.id, 'down', 'Power outage, and it isn’t on a UPS'); continue; }
      if (upsDown.get(ups.id) === 'empty') { set(it.id, 'down', `${ups.name}’s battery ran out`); continue; }
    }
    const d = sim.disks[it.id] || 0, tol = (RAID[s.raid] || RAID.none).tol;
    if (d > tol) { set(it.id, 'down', `${d} disk${d > 1 ? 's' : ''} failed and ${RAID[s.raid]?.name ?? 'the array'} survives ${tol}: the array is lost`); continue; }
    if (d) { set(it.id, 'degraded', `${d} disk${d > 1 ? 's' : ''} failed: running degraded until rebuilt`); continue; }
    set(it.id, 'up', sim.power != null ? 'Running on UPS battery' : '');
  }
  const up = (id) => st.get(id) && st.get(id).s !== 'down';

  // 2. reachability: walk the cables out from the gateway through switches, APs and routers
  // the gateway is the best candidate that's still up and still has a working ISP: HA pairs and dual WAN fail over
  const cands = gateways(lab), primary = cands[0] || null, adj = adjacency(lab), reach = new Set(), via = new Map();
  const upWan = (g) => wansOf(lab, g).some((w) => up(w.id));
  const gw = cands.find((g) => up(g.id) && upWan(g)) || cands.find((g) => up(g.id)) || primary;
  const netNodes = items.filter(isNetNode), hasNetGear = items.some((i) => role(i) === 'net' && spec(i).net !== 'wan');
  const start = gw || items.find((i) => spec(i).net === 'switch');
  const forwards = (it) => role(it) === 'net' && spec(it).net !== 'wan' && up(it.id) && sim.fw !== it.id;
  if (!hasNetGear) netNodes.forEach((n) => reach.add(n.id));
  else if (start && up(start.id)) {
    reach.add(start.id);
    const q = [start];
    while (q.length) {
      const cur = q.shift();
      for (const { to, link } of adj.get(cur.id) || []) {
        const n = get(to);
        if (!n || reach.has(to) || !up(to)) continue;
        reach.add(to); via.set(to, { prev: cur.id, link });
        if (forwards(n)) q.push(n);
      }
    }
  }
  const internet = !!(gw && up(gw.id) && upWan(gw) && sim.fw !== gw.id);
  const failover = gw && primary && gw.id !== primary.id && up(gw.id) ? gw : null;
  const crossBlock = !!(gw && sim.fw === gw.id), clientVlan = lab.vlans[0]?.id;
  if (sim.fw && st.get(sim.fw)?.s === 'up') set(sim.fw, 'degraded', 'Misconfigured: dropping forwarded traffic');
  for (const n of netNodes) if (st.get(n.id)?.s === 'up' && !reach.has(n.id) && spec(n).net !== 'wan') set(n.id, 'degraded', hasNetGear && !gw && !start ? 'No router or switch to connect to' : 'No network path to the router');

  // 3. traffic: each service's bandwidth flows from its machine to the gateway
  const linkLoad = new Map(lab.links.map((l) => [l.id, 0]));
  const pathLinks = (physId) => { const out = []; for (let x = physId, n = 0; via.has(x) && n < 50; x = via.get(x).prev, n++) out.push(via.get(x).link); return out; };
  for (const sv of items.filter((i) => role(i) === 'svc')) {
    const r = root(lab, sv);
    if (r) for (const l of pathLinks(r.id)) linkLoad.set(l.id, linkLoad.get(l.id) + (spec(sv).bw || 0) * sim.load);
  }
  const links = new Map(lab.links.map((l) => { const cap = linkSpeed(lab, l) * 1000, ld = linkLoad.get(l.id); return [l.id, { load: ld, cap, util: ld / cap }]; }));
  const hot = (physId) => pathLinks(physId).find((l) => links.get(l.id).util > 1);

  // 4. everything virtual inherits from what it runs on
  const visiting = new Set(), moved = new Map();
  // the machine something really runs on now: an HA restart moves a VM to another node
  const eroot = (it) => { for (let x = it, n = 0; x && n < 20; x = get(x.on), n++) { if (moved.has(x.id)) return moved.get(x.id); if (isPhys(x)) return x; } return null; };
  const stat = (it) => (isPhys(it) ? st.get(it.id) || { s: 'up', why: '' } : evalV(it));
  function evalV(it) {
    if (st.has(it.id)) return st.get(it.id);
    if (visiting.has(it.id)) return { s: 'up', why: '' };
    visiting.add(it.id);
    const r = role(it), s = spec(it), p = get(it.on);
    let res = { s: 'up', why: '' };
    const worse = (s2, why) => { if (s2 === 'down' || res.s === 'up') res = { s: s2, why }; };
    if (failed.has(it.id)) res = { s: 'down', why: 'Failed (simulated)' };
    else if (!p) res = { s: 'down', why: 'Not placed on anything yet' };
    else {
      const ps = stat(p);
      if (ps.s === 'down') {
        if ((r === 'vm' || r === 'lxc') && it.ha && role(p) === 'hv') {
          const alt = items.find((h) => role(h) === 'hv' && h.id !== p.id && spec(h).hv === spec(p).hv && stat(h).s !== 'down' && reach.has(root(lab, h)?.id));
          const shared = items.some((x) => role(x) === 'storage' && up(x.id) && reach.has(x.id));
          if (alt && shared) { res = { s: 'up', why: `HA restarted it on ${root(lab, alt).name}` }; ha.push({ it, to: root(lab, alt) }); moved.set(it.id, root(lab, alt)); }
          else res = { s: 'down', why: `${p.name} is down${alt && !shared ? '. HA needs shared storage to restart it elsewhere' : ''}` };
        } else res = { s: 'down', why: isPhys(p) ? `Runs on ${p.name}, which is down` : ps.why.startsWith('Runs on') || ps.why.startsWith('Needs') ? ps.why : `Runs on ${p.name}, which is down` };
      } else if (ps.s === 'degraded' && !/network path|dropping/.test(ps.why)) res = { s: 'degraded', why: ps.why };
      if (r === 'pool' && res.s !== 'down') {
        const d = sim.disks[it.id] || 0, tol = (RAID[s.raid] || RAID.none).tol;
        if (d > tol) res = { s: 'down', why: `${d} disks failed and ${RAID[s.raid].name} survives ${tol}: the pool is lost` };
        else if (d) res = { s: 'degraded', why: `${d} disk failed: pool degraded until resilvered` };
      }
      if (r === 'svc' && res.s !== 'down') {
        const host = eroot(it);
        if (host && !reach.has(host.id)) worse('down', `Unreachable: ${host.name} has no network path`);
        else if (crossBlock && vlanOf(lab, it) !== clientVlan) worse('down', `The firewall now blocks clients from reaching VLAN ${vlanOf(lab, it)}`);
        if (s.wan === 'hard' && !internet) worse('down', 'Needs the internet');
        else if (s.wan === 'soft' && !internet) worse('degraded', 'Works at home; remote access needs the internet');
        for (const did of it.deps || []) {
          const d = get(did);
          if (!d) continue;
          let ds = stat(d);
          if (isPhys(d) && !reach.has(d.id) && ds.s !== 'down') ds = { s: 'down', why: 'unreachable' };
          if (ds.s === 'down') {
            const cap = spec(d).cap, alt = cap && items.find((x) => x.id !== d.id && x.id !== it.id && spec(x).cap === cap && evalV(x).s === 'up');
            if (alt) continue;
            worse('down', `Needs ${d.name}, which is ${ds.why === 'unreachable' ? 'unreachable' : 'down'}`);
          } else if (ds.s === 'degraded') worse('degraded', `${d.name} is degraded`);
        }
        const h = host && (s.bw || 0) > 0 && hot(host.id);
        if (h && res.s === 'up') { const a = get(h.a), b = get(h.b); worse('degraded', `Slow: the ${a?.name}–${b?.name} link is at ${Math.round(links.get(h.id).util * 100)}%`); }
      }
    }
    visiting.delete(it.id);
    return set(it.id, res.s, res.why);
  }
  items.filter((i) => !isPhys(i)).forEach(evalV);

  // 5. capabilities: a capability is up while any instance of it is
  const caps = [];
  for (const [cap, name] of Object.entries(CAPS)) {
    const inst = items.filter((i) => role(i) === 'svc' && spec(i).cap === cap);
    if (!inst.length) continue;
    const ups = inst.filter((i) => st.get(i.id).s === 'up').length, degs = inst.filter((i) => st.get(i.id).s === 'degraded').length;
    const s = ups === inst.length ? 'up' : ups + degs ? 'degraded' : 'down';
    const where = [...new Set(inst.map((i) => root(lab, i)?.name).filter(Boolean))];
    caps.push({ cap, name, s, inst, up: ups, where });
  }

  // 6. backup recovery test: is there a copy of the lost data somewhere else?
  let backup = null;
  if (sim.backup) {
    const victim = get(sim.backup), vroot = victim && root(lab, victim);
    if (victim) {
      const affected = items.filter((i) => role(i) === 'svc' && ((i.deps || []).includes(victim.id) || root(lab, i)?.id === vroot?.id) && spec(i).cap !== 'backup');
      const dataGB = affected.reduce((a, i) => a + (spec(i).data || 0), 0);
      const copies = items.filter((i) => spec(i).cap === 'backup' && st.get(i.id)?.s !== 'down' && root(lab, i)?.id !== vroot?.id && !(i.deps || []).includes(victim.id));
      const gbps = Math.min(spec(vroot || {}).speed || 1, spec(root(lab, copies[0] || {}) || {}).speed || 1);
      backup = { victim, affected, dataGB, copy: copies[0] || null, hours: (dataGB * 8) / (gbps * 0.7 * 3600) };
    }
  }
  return { st, reach, via, internet, gw, links, caps, ha, backup, crossBlock, failover };
}

export function narrate(lab, sim, ev) {
  if (!simActive(sim)) return '';
  const n = (id) => byId(lab, id)?.name ?? 'a component';
  const what = [];
  if (sim.failed.length) what.push(`${sim.failed.map(n).join(' and ')} ${sim.failed.length > 1 ? 'failing' : 'failure'}`);
  if (sim.power != null) what.push(`a ${sim.power}-minute power outage`);
  for (const [id, d] of Object.entries(sim.disks)) what.push(`${d} failed disk${d > 1 ? 's' : ''} in ${n(id)}`);
  if (sim.internet) what.push(lab.items.filter((i) => spec(i).net === 'wan').length > 1 ? `an outage at ${lab.items.find((i) => spec(i).net === 'wan').name}` : 'an internet outage');
  if (sim.fw) what.push(`a misconfigured ${n(sim.fw)}`);
  if (sim.load > 1) what.push(`${sim.load}× normal traffic`);
  if (sim.backup) what.push(`losing ${n(sim.backup)} completely`);
  const lead = what.join(', ').replace(/^./, (c) => c.toUpperCase());
  const down = ev.caps.filter((c) => c.s === 'down'), deg = ev.caps.filter((c) => c.s === 'degraded');
  const list = (cs) => { const ns = cs.map((c) => c.name.replace(/ \(.+\)/, '').replace(/^[A-Z](?![A-Z])/, (ch) => ch.toLowerCase())); return ns.length > 1 ? `${ns.slice(0, -1).join(', ')} and ${ns.at(-1)}` : ns[0]; };
  const has = what.length > 1 || /^[2-9]\d* failed disks/.test(what[0]) ? 'have' : 'has';
  let out = down.length ? `${lead} ${has} interrupted ${list(down)}.` : deg.length ? `${lead} ${has} degraded ${list(deg)}, but nothing is fully down.` : `${lead} didn’t take down any service.`;
  if (down.length && deg.length) out += ` ${list(deg).replace(/^./, (c) => c.toUpperCase())} ${deg.length > 1 ? 'are' : 'is'} degraded.`;
  if (ev.failover) out += ` Traffic failed over to ${ev.failover.name}${wansOf(lab, ev.failover).filter((w) => ev.st.get(w.id)?.s !== 'down').length ? ` and ${wansOf(lab, ev.failover).find((w) => ev.st.get(w.id)?.s !== 'down').name}` : ''}.`;
  if (ev.ha.length) out += ` HA restarted ${ev.ha.map((h) => h.it.name).join(', ')} on ${ev.ha[0].to.name}.`;
  if (down.some((c) => c.inst.length === 1)) out += ' No failover is configured for these workloads.';
  else if (down.length) out += ' Even the redundant copies went down: they share something that failed.';
  if (ev.backup) {
    const b = ev.backup;
    out += b.copy ? ` Recoverable: ${b.copy.name} on ${root(lab, b.copy)?.name} has a copy. Restoring about ${fmtGB(b.dataGB)} takes roughly ${b.hours < 1 ? `${Math.max(1, Math.round(b.hours * 60))} minutes` : `${b.hours.toFixed(1)} hours`}.`
      : ` Not recoverable: no backup exists on separate hardware, so about ${fmtGB(b.dataGB)} is gone.`;
  }
  return out;
}
export const fmtGB = (g) => (g >= 1000 ? `${(g / 1000).toFixed(g >= 10000 ? 0 : 1)} TB` : `${Math.round(g)} GB`);

// ── advice: what a seasoned homelabber would point out
export function insights(lab) {
  const out = [], add = (lvl, text, id) => out.push({ lvl, text, id });
  const I = lab.items, has = (r) => I.some((i) => role(i) === r);
  if (!I.length) return [{ lvl: 'info', text: 'Empty lab. Drag something in from the library, or start from a template.' }];
  const gw = gateway(lab), hasNet = I.some((i) => role(i) === 'net' && spec(i).net !== 'wan');
  if (I.filter(isNetNode).length > 1 && !gw) add('bad', 'No router or firewall: nothing can reach the internet or route between VLANs.');
  if (gw && !I.some((i) => spec(i).net === 'wan')) add('info', 'No internet connection in the model. Add “Internet (ISP modem)” and cable it to the router to simulate outages.');
  if (hasNet) for (const n of I.filter(isNetNode)) if (!lab.links.some((l) => l.a === n.id || l.b === n.id)) add('warn', `${n.name} isn’t cabled to anything.`, n.id);
  const adj = adjacency(lab);
  for (const n of I.filter(isNetNode)) { const used = adj.get(n.id).length, ports = spec(n).nics || 0; if (used > ports) add('warn', `${n.name} has ${used} cables but only ${ports} port${ports === 1 ? '' : 's'}.`, n.id); }
  const powered = I.filter((i) => isRackable(i) && (spec(i).w?.[0] ?? 0) > 0 && role(i) !== 'ups');
  if (!has('ups') && powered.length) add('warn', 'No UPS: a one-second power blip reboots everything, and a long one can corrupt a ZFS pool mid-write.');
  for (const u of I.filter((i) => role(i) === 'ups')) {
    const w = upsLoad(lab, u), rt = runtime(lab, u), cap = spec(u).watts || 0;
    if (w > cap) add('bad', `${u.name} is overloaded: ${Math.round(w)} W on a ${cap} W UPS.`, u.id);
    else if (rt < 5) add('warn', `${u.name} lasts only about ${fmtMin(rt)}: barely time for a clean shutdown.`, u.id);
  }
  const notOnUps = powered.filter((i) => !i.ups && role(i) !== 'ups' && ['host', 'storage'].includes(role(i)));
  if (has('ups') && notOnUps.length) add('info', `${notOnUps.map((i) => i.name).join(', ')} ${notOnUps.length > 1 ? 'aren’t' : 'isn’t'} on a UPS.`);
  for (const h of I.filter((i) => capacity(lab, i))) {
    const c = capacity(lab, h), u = usage(lab, h), base = role(h) === 'vm' || role(h) === 'lxc' ? 'allocated inside' : 'allocated on';
    if (u.ram > c.ram) add('bad', `${h.name}: ${+u.ram.toFixed(1)} GB of RAM ${base} it, ${c.ram} GB available. Something gets killed or swaps.`, h.id);
    if (c.cpu && u.cpu > c.cpu * 4) add('warn', `${h.name}: ${+u.cpu.toFixed(1)} vCPUs on ${c.cpu} cores is over 4:1. Fine for idle VMs, slow under load.`, h.id);
    if (u.disk > c.disk && u.disk > 0) add('warn', `${h.name}: ${fmtGB(u.disk)} of data on ${fmtGB(c.disk)} of disk. Point big services at a NAS or pool (a dependency) instead.`, h.id);
  }
  for (const s of I.filter((i) => ['storage', 'pool'].includes(role(i)) && (spec(i).raid ?? 'none') === 'none')) add('warn', `${s.name} has no redundancy: one dead disk loses everything on it.`, s.id);
  const svc = I.filter((i) => role(i) === 'svc');
  const dns = svc.filter((i) => spec(i).cap === 'dns');
  if (dns.length === 1) add('warn', `One DNS server (${dns[0].name}). If it’s down, nothing resolves. Run a second one on different hardware.`, dns[0].id);
  else if (dns.length > 1 && new Set(dns.map((d) => root(lab, d)?.id)).size === 1) add('warn', 'Both DNS servers run on the same machine, so one hardware failure takes out both.');
  const backups = svc.filter((i) => spec(i).cap === 'backup'), dataSvc = svc.filter((i) => (spec(i).data || 0) >= 20 && spec(i).cap !== 'backup');
  if (!backups.length && dataSvc.length) add('warn', 'No backup service. RAID isn’t a backup: it doesn’t protect against deletion, ransomware or a dead NAS.');
  for (const b of backups) {
    const same = dataSvc.filter((d) => root(lab, d)?.id === root(lab, b)?.id || (d.deps || []).some((x) => (b.deps || []).includes(x)));
    if (same.length) add('warn', `${b.name} stores its copies on the same hardware as ${same.map((d) => d.name).join(', ')}. Lose that box and you lose both.`, b.id);
  }
  for (const v of I.filter((i) => i.ha)) if (!I.some((i) => role(i) === 'storage')) add('warn', `${v.name} has HA on, but there’s no shared storage (NAS or SAN) to restart it from.`, v.id);
  else if (I.filter((i) => role(i) === 'hv' && spec(i).hv === spec(byId(lab, v.on) || {}).hv).length < 2) add('info', `${v.name} has HA on, but there’s only one ${spec(byId(lab, v.on) || {}).short ?? 'hypervisor'} node to fail over to.`, v.id);
  for (const r of I.filter((i) => role(i) === 'rack')) {
    const w = I.filter((i) => i.rack === r.id).reduce((a, i) => a + power(lab, i).peak, 0);
    if (w > 1440) add('warn', `${r.name} can peak at ${Math.round(w)} W: over 80% of a 15 A, 120 V circuit.`, r.id);
  }
  const unplaced = I.filter((i) => !isPhys(i) && !i.on);
  if (unplaced.length) add('info', `${unplaced.length} unplaced: ${unplaced.map((i) => i.name).join(', ')}. Drop ${unplaced.length > 1 ? 'them' : 'it'} onto a host in the Virtual view.`);
  const atk = I.filter((i) => i.type === 'kali');
  for (const a of atk) if (I.some((o) => o !== a && ['vm', 'lxc'].includes(role(o)) && o.type !== 'kali' && vlanOf(lab, o) === vlanOf(lab, a) && !/target/i.test(o.name))) add('warn', `${a.name} shares a VLAN with real services. Put it and its targets on an isolated lab VLAN.`, a.id);
  if (lab.vlans.length === 1 && svc.length > 4) add('info', 'Everything is on one VLAN. Splitting servers, IoT and guests limits how far a compromised device can reach.');
  if (!out.length) add('good', 'No obvious problems. Try the Simulate tab to find the less obvious ones.');
  return out;
}

// ── network diagram layout: tiers by cable distance from the internet
export function autoLayout(lab, W = 1000, H = 600) {
  const nodes = lab.items.filter(isNetNode), adj = adjacency(lab), depth = new Map();
  const wans = nodes.filter((n) => spec(n).net === 'wan'), alt = gateway(lab) || nodes.find((n) => spec(n).net === 'switch');
  const starts = wans.length ? wans : alt ? [alt] : [];
  if (starts.length) {
    starts.forEach((n) => depth.set(n.id, 0));
    const q = starts.map((n) => n.id);
    while (q.length) { const c = q.shift(); for (const { to } of adj.get(c)) if (!depth.has(to) && nodes.some((n) => n.id === to)) { depth.set(to, depth.get(c) + 1); q.push(to); } }
  }
  const maxD = Math.max(0, ...depth.values());
  for (const n of nodes) if (!depth.has(n.id)) depth.set(n.id, maxD + 1);
  const tiers = new Map();
  for (const n of nodes) { const d = depth.get(n.id); tiers.set(d, [...(tiers.get(d) || []), n]); }
  // a tier wider than PER nodes wraps onto more rows, and the diagram grows taller to fit
  const PER = 5, rows = [];
  for (const d of [...tiers.keys()].sort((a, b) => a - b)) { const ns = tiers.get(d); for (let i = 0; i < ns.length; i += PER) rows.push(ns.slice(i, i + PER)); }
  const gap = rows.length > 1 ? Math.min(150, Math.max(105, (H - 120) / (rows.length - 1))) : 0;
  rows.forEach((ns, r) => ns.forEach((n, i) => { n.xy = [Math.round(((i + 0.5) / ns.length) * (W - 80) + 40), Math.round(60 + r * gap)]; }));
}

// ── starting points
function builder(name, vlans) {
  const lab = newLab(name);
  if (vlans) lab.vlans = vlans;
  const add = (type, props = {}) => { const it = makeItem(lab, type, props); lab.items.push(it); return it; };
  const cable = (a, b, props = {}) => lab.links.push({ id: uid('l'), a: a.id, b: b.id, ...props });
  return { lab, add, cable };
}
export const TEMPLATES = {
  classic: { name: 'Proxmox pair + NAS', desc: 'Two Proxmox nodes, a NAS, a firewall and a UPS in a 12U rack. A typical first “real” lab, with a few classic mistakes to find.', build() {
    const { lab, add, cable } = builder('Proxmox pair + NAS', [{ id: 1, name: 'LAN', subnet: '192.168.1.0/24' }, { id: 10, name: 'Servers', subnet: '10.0.10.0/24' }, { id: 20, name: 'IoT', subnet: '10.0.20.0/24' }]);
    const rack = add('rack-12', { name: 'Rack A' });
    const ups = add('ups-1500', { name: 'UPS', rack: rack.id, u: 1 });
    const R = (type, u, props) => add(type, { rack: rack.id, u, ups: ups.id, ...props });
    R('patch', 12, { name: 'Patch panel', ups: null });
    const sw = R('switch-24', 11, { name: 'Core switch' });
    const fw = R('firewall', 10, { name: 'Firewall' });
    const n1 = R('server-1u', 8, { name: 'Proxmox Node 01', vlan: 10, cfg: { ram: 64 } });
    const n2 = R('server-1u', 7, { name: 'Proxmox Node 02', vlan: 10, cfg: { ram: 64 } });
    const nas = R('nas-rack', 4, { name: 'TrueNAS', vlan: 10 });
    const wan = add('wan', { name: 'Internet' }), ap = add('ap', { name: 'Wi-Fi AP' });
    cable(wan, fw); cable(fw, sw); cable(sw, n1); cable(sw, n2); cable(sw, nas); cable(sw, ap);
    const p1 = add('proxmox', { name: 'pve-01', on: n1.id }), p2 = add('proxmox', { name: 'pve-02', on: n2.id });
    const d1 = add('vm-linux', { name: 'docker-01', on: p1.id, vlan: 10, cfg: { vcpu: 4, ram: 8, disk: 64 } });
    const dk1 = add('docker', { name: 'Docker (docker-01)', on: d1.id });
    add('jellyfin', { name: 'Jellyfin', on: dk1.id, deps: [nas.id] });
    const lx = add('lxc', { name: 'pihole', on: p1.id, vlan: 10 });
    add('pihole', { name: 'Pi-hole', on: lx.id });
    const hav = add('vm-linux', { name: 'homeassistant', on: p2.id, vlan: 20, ha: true, cfg: { vcpu: 2, ram: 4 } });
    add('homeassistant', { name: 'Home Assistant', on: hav.id });
    const c1 = add('vm-linux', { name: 'cloud-01', on: p2.id, vlan: 10, cfg: { vcpu: 4, ram: 8, disk: 64 } });
    const dk2 = add('docker', { name: 'Docker (cloud-01)', on: c1.id });
    add('nextcloud', { name: 'Nextcloud', on: dk2.id, deps: [nas.id] });
    add('proxy', { name: 'Reverse proxy', on: dk2.id });
    add('uptime', { name: 'Uptime Kuma', on: dk2.id });
    const dk3 = add('docker', { name: 'Docker (TrueNAS apps)', on: nas.id });
    add('backup', { name: 'Backups', on: dk3.id, deps: [nas.id] });
    autoLayout(lab);
    return lab;
  } },
  starter: { name: 'One mini PC', desc: 'A router, a mini PC and Docker. Where most homelabs start, and where plenty stay happily.', build() {
    const { lab, add, cable } = builder('My first homelab');
    const wan = add('wan', { name: 'Internet' }), rt = add('router', { name: 'Home router' }), pc = add('mini-pc', { name: 'Mini PC' });
    cable(wan, rt); cable(rt, pc);
    const pool = add('pool', { name: 'USB mirror', on: pc.id, cfg: { bays: 2, diskTB: 4, raid: 'mirror' } });
    const dk = add('docker', { name: 'Docker', on: pc.id });
    add('pihole', { name: 'Pi-hole', on: dk.id });
    add('jellyfin', { name: 'Jellyfin', on: dk.id, deps: [pool.id] });
    add('homeassistant', { name: 'Home Assistant', on: dk.id });
    autoLayout(lab);
    return lab;
  } },
  security: { name: 'Security practice lab', desc: 'A SIEM, IDS and scanner watching an isolated VLAN of targets and an attack box.', build() {
    const { lab, add, cable } = builder('Security practice lab', [{ id: 1, name: 'LAN', subnet: '192.168.1.0/24' }, { id: 30, name: 'Range (isolated)', subnet: '10.0.30.0/24' }, { id: 99, name: 'Management', subnet: '10.0.99.0/24' }]);
    const rack = add('rack-25', { name: 'Rack A' });
    const ups = add('ups-1500', { name: 'UPS', rack: rack.id, u: 1 });
    const R = (type, u, props) => add(type, { rack: rack.id, u, ups: ups.id, ...props });
    const fw = R('firewall', 24, { name: 'Firewall' }), sw = R('switch-24', 23, { name: 'Core switch' });
    const host = R('server-2u', 18, { name: 'Lab host', vlan: 99 });
    const wan = add('wan', { name: 'Internet' }), pi = add('rpi', { name: 'Pi DNS', vlan: 1 });
    cable(wan, fw); cable(fw, sw); cable(sw, host); cable(sw, pi);
    const pve = add('proxmox', { name: 'pve-lab', on: host.id });
    const vm = (name, type, vlan, cfg, svc) => { const v = add(type, { name, on: pve.id, vlan, cfg }); if (svc) add(svc, { name: CATALOG[svc].name, on: v.id }); return v; };
    vm('siem', 'vm-linux', 99, { vcpu: 4, ram: 12, disk: 250 }, 'wazuh');
    vm('sensor', 'vm-linux', 99, { vcpu: 2, ram: 4 }, 'suricata');
    vm('scanner', 'vm-linux', 99, { vcpu: 2, ram: 6, disk: 60 }, 'openvas');
    vm('attack-box', 'kali', 30);
    vm('target-win', 'vm-windows', 30);
    vm('target-linux', 'vm-linux', 30);
    const vpn = add('lxc', { name: 'vpn', on: pve.id, vlan: 99 });
    add('wireguard', { name: 'WireGuard', on: vpn.id });
    const dk = add('docker', { name: 'Docker (Pi)', on: pi.id });
    add('pihole', { name: 'Pi-hole', on: dk.id });
    autoLayout(lab);
    return lab;
  } },
  hyperscaler: { name: 'Basement Hyperscaler', desc: 'Three full racks, two ISPs, an HA firewall pair, a six-node Proxmox cluster, ESXi and Hyper-V “for practice”, two SANs, a 24-bay NAS, a Pi cluster and a four-GPU rig bought “for work”. Your power company sends a fruit basket.', build() {
    const { lab, add, cable } = builder('Basement Hyperscaler', [
      { id: 1, name: 'LAN', subnet: '192.168.1.0/24' }, { id: 10, name: 'Servers', subnet: '10.0.10.0/24' }, { id: 20, name: 'Storage', subnet: '10.0.20.0/24' },
      { id: 30, name: 'IoT', subnet: '10.0.30.0/24' }, { id: 40, name: 'Range (isolated)', subnet: '10.0.40.0/24' }, { id: 99, name: 'Management', subnet: '10.0.99.0/24' }]);
    const rack = (name) => add('rack-42', { name });
    const rA = rack('Rack A · Network'), rB = rack('Rack B · Compute'), rC = rack('Rack C · Storage');
    // two 3000 VA UPSes per rack; devices alternate between them
    const upsPair = (r, tag) => [add('ups-3000', { name: `UPS ${tag}1`, rack: r.id, u: 1 }), add('ups-3000', { name: `UPS ${tag}2`, rack: r.id, u: 3 })];
    const uA = upsPair(rA, 'A'), uB = upsPair(rB, 'B'), uC = upsPair(rC, 'C');
    let flip = 0;
    const R = (r, ups, type, u, props = {}) => add(type, { rack: r.id, u, ups: ups[flip++ % 2].id, ...props });
    const P = (r, ups, type, u, props = {}) => R(r, ups, type, u, { ups: null, ...props });

    // Rack A: the edge. Everything in pairs.
    P(rA, uA, 'patch', 42, { name: 'Patch panel A1' }); P(rA, uA, 'patch', 41, { name: 'Patch panel A2' });
    const fwA = R(rA, uA, 'firewall', 40, { name: 'Firewall A (primary)', notes: 'HA pair with Firewall B. Config syncs, so a bad rule syncs too.' });
    const fwB = R(rA, uA, 'firewall', 39, { name: 'Firewall B (standby)' });
    const coreA = R(rA, uA, 'switch-10g', 38, { name: 'Core A' }), coreB = R(rA, uA, 'switch-10g', 37, { name: 'Core B' });
    const accA = R(rA, uA, 'switch-24', 36, { name: 'Access A', vlan: 99 }), accB = R(rA, uA, 'switch-24', 35, { name: 'Access B', vlan: 99 });
    R(rA, uA, 'pdu', 34, { name: 'PDU A' }); R(rA, uA, 'fans', 33, { name: 'Fan tray A' });
    const ispA = add('wan', { name: 'ISP A (fiber)' }), ispB = add('wan', { name: 'ISP B (cable)', notes: 'The backup ISP. Costs $90 a month to be used twice a year.' });
    cable(ispA, fwA); cable(ispB, fwB);
    for (const f of [fwA, fwB]) { cable(f, coreA); cable(f, coreB); }
    cable(coreA, coreB);
    for (const a of [accA, accB]) { cable(a, coreA); cable(a, coreB); }

    // Rack B: compute
    P(rB, uB, 'patch', 42, { name: 'Patch panel B' });
    const torB = R(rB, uB, 'switch-10g', 41, { name: 'ToR B', cfg: { nics: 32 } });
    cable(torB, coreA); cable(torB, coreB);
    const host = (type, u, name, cfg) => { const h = R(rB, uB, type, u, { name, vlan: 10, cfg }); cable(h, torB); cable(h, accA); return h; };
    const pve = [39, 37, 35, 33, 31, 29].map((u, i) => {
      const h = host('server-2u', u, `PVE ${String(i + 1).padStart(2, '0')}`, { cpu: 64, ram: 512, cost: 4500 });
      add('pool', { name: `local-zfs ${i + 1}`, on: h.id, cfg: { bays: 2, diskTB: 4, raid: 'mirror' } });
      return add('proxmox', { name: `pve-${String(i + 1).padStart(2, '0')}`, on: h.id });
    });
    const esx = [27, 26].map((u, i) => add('esxi', { name: `esxi-0${i + 1}`, on: host('server-1u', u, `ESXi 0${i + 1}`, { ram: 256 }).id }));
    const hyv = add('hyperv', { name: 'hv-01', on: host('server-1u', 25, 'Hyper-V 01', { ram: 256, notes: 'Nobody knows why this is here.' }).id });
    R(rB, uB, 'fans', 24, { name: 'Fan tray B' }); R(rB, uB, 'pdu', 23, { name: 'PDU B' });

    // Rack C: storage
    P(rC, uC, 'patch', 42, { name: 'Patch panel C' });
    const torC = R(rC, uC, 'switch-10g', 41, { name: 'ToR C' });
    cable(torC, coreA); cable(torC, coreB);
    const store = (type, u, name, props = {}) => { const x = R(rC, uC, type, u, { name, vlan: 20, ...props }); cable(x, torC); cable(x, accB); return x; };
    const sanA = store('san', 39, 'SAN A'), sanB = store('san', 37, 'SAN B');
    const nas = store('nas-rack', 33, 'TrueNAS Primary', { cfg: { ru: 4, bays: 24, diskTB: 22, raid: 'raidz2', cpu: 16, ram: 256, cost: 6000 } });
    const nasB = store('nas-rack', 30, 'TrueNAS Backup', { cfg: { bays: 12, diskTB: 22, raid: 'raidz2' } });
    R(rC, uC, 'fans', 29, { name: 'Fan tray C' });
    const garage = add('nas-4', { name: 'Garage NAS', vlan: 20, ups: uA[0].id, notes: 'The “off-site” backup. It’s in the garage.' });
    cable(garage, accB);
    void sanA; void sanB;

    // the shelf: Wi-Fi, a Pi cluster and the rig
    ['Living room', 'Office', 'Garage', 'Back yard'].forEach((n, i) => { const ap = add('ap', { name: `AP ${n}` }); cable(ap, i % 2 ? accB : accA); });
    const pis = [1, 2, 3, 4, 5, 6].map((i) => { const p = add('rpi', { name: `pi-${i}`, vlan: 10, ups: uA[1].id }); cable(p, accB); return add('k8s', { name: `k3s (pi-${i})`, on: p.id }); });
    const rig = add('workstation', { name: 'AI rig (4× GPU)', vlan: 10, ups: uA[1].id, cfg: { cpu: 32, ram: 256, w: [110, 1700], cost: 14000 }, notes: 'Bought “for work”.' });
    cable(rig, accA);

    // virtual: everything important at least twice, on different nodes
    const vm = (hv, name, vlan, cfg, { type = 'vm-linux', ...props } = {}) => add(type, { name, on: hv.id, vlan, cfg, ha: true, ...props });
    const svc = (on, type, name, props = {}) => add(type, { name: name || CATALOG[type].name, on: on.id, ...props });
    const dock = (v) => svc(v, 'docker', `Docker (${v.name})`);
    const media = (on, type, name) => svc(on, type, name, { deps: [nas.id] });
    [0, 3].forEach((n, i) => { const l = add('lxc', { name: `dns-0${i + 1}`, on: pve[n].id, vlan: 10, ha: true }); svc(l, 'pihole', `Pi-hole ${i + 1}`); });
    svc(pis[0], 'pihole', 'Pi-hole 3 (on the Pis)');
    const m1 = dock(vm(pve[1], 'media-01', 10, { vcpu: 8, ram: 32, disk: 100 })); media(m1, 'plex', 'Plex');
    const m2 = dock(vm(pve[4], 'media-02', 10, { vcpu: 8, ram: 32, disk: 100 })); media(m2, 'jellyfin', 'Jellyfin');
    media(dock(rig), 'jellyfin', 'Jellyfin (GPU transcode)');
    svc(vm(pve[2], 'homeassistant', 30, { vcpu: 4, ram: 8 }), 'homeassistant', 'Home Assistant');
    const c1 = dock(vm(pve[2], 'cloud-01', 10, { vcpu: 8, ram: 32, disk: 200 }));
    media(c1, 'nextcloud', 'Nextcloud'); svc(c1, 'vaultwarden'); svc(c1, 'gitea');
    [0, 3].forEach((n, i) => { const e = dock(vm(pve[n], `edge-0${i + 1}`, 10, { vcpu: 4, ram: 8 })); svc(e, 'proxy', `Reverse proxy ${i + 1}`); svc(e, 'uptime', `Uptime Kuma ${i + 1}`); });
    svc(pis[1], 'uptime', 'Uptime Kuma 3 (on the Pis)');
    svc(dock(vm(pve[5], 'metrics-01', 99, { vcpu: 8, ram: 32, disk: 500 })), 'metrics');
    svc(vm(pve[5], 'siem-01', 99, { vcpu: 16, ram: 64, disk: 2000 }), 'wazuh');
    svc(vm(pve[4], 'ids-01', 99, { vcpu: 8, ram: 16 }), 'suricata');
    svc(vm(pve[5], 'scanner-01', 99, { vcpu: 4, ram: 16, disk: 100 }), 'openvas');
    [1, 4].forEach((n, i) => { const l = add('lxc', { name: `vpn-0${i + 1}`, on: pve[n].id, vlan: 99, ha: true }); svc(l, 'wireguard', `WireGuard ${i + 1}`); });
    svc(dock(nasB), 'backup', 'Backups (TrueNAS Backup)', { deps: [nasB.id] });
    svc(dock(garage), 'backup', 'Backups (garage)', { deps: [garage.id] });
    vm(pve[5], 'attack-box', 40, { vcpu: 4, ram: 8 }, { type: 'kali', ha: false });
    ['target-01', 'target-02', 'target-03'].forEach((n) => vm(pve[5], n, 40, { vcpu: 2, ram: 4 }, { ha: false }));
    vm(esx[0], 'dc-01', 10, { vcpu: 4, ram: 8 }, { type: 'vm-windows' }); vm(esx[1], 'dc-02', 10, { vcpu: 4, ram: 8 }, { type: 'vm-windows' });
    vm(hyv, 'sql-01', 10, { vcpu: 8, ram: 64, disk: 500 }, { type: 'vm-windows', ha: false });
    vm(hyv, 'exchange-why', 10, { vcpu: 8, ram: 32, disk: 300 }, { type: 'vm-windows', ha: false });
    autoLayout(lab);
    return lab;
  } },
  blank: { name: 'Blank', desc: 'Nothing but an empty LAN. Start dragging.', build() { return newLab('My homelab'); } },
};
