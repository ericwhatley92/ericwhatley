// catalog.js: every component a visitor can drag into a homelab. Numbers are typical, not quotes:
// power is [idle, peak] watts, cost is US dollars for a used-or-modest new part, cpu is cores,
// ram is GB, disk is TB for hardware and GB for VMs. Visitors can override any of them per item.
//
// role decides where an item lives:
//   host     physical machine that can run things    net      router / switch / firewall / AP / ISP
//   storage  NAS or SAN (a NAS can also run apps)     rack     a rack frame (holds rack units)
//   ups      battery backup                           passive  patch panel, PDU, fans
//   hv       hypervisor installed on a host           vm       virtual machine on a hypervisor
//   lxc      Proxmox system container                 rt       Docker / Kubernetes runtime
//   pool     ZFS pool on a host                       svc      a service (app)

export const CATS = [
  { id: 'compute', name: 'Compute', icon: '🖥️' },
  { id: 'network', name: 'Networking', icon: '🔀' },
  { id: 'storage', name: 'Storage', icon: '💽' },
  { id: 'virt', name: 'Virtualization', icon: '🧊' },
  { id: 'containers', name: 'Containers', icon: '📦' },
  { id: 'services', name: 'Services', icon: '🧩' },
  { id: 'security', name: 'Cybersecurity', icon: '🛡️' },
  { id: 'physical', name: 'Physical', icon: '🗄️' },
];

const C = (o) => o;
export const CATALOG = {
  // ── compute
  'server-1u': C({ cat: 'compute', role: 'host', name: '1U rack server', short: 'Server', icon: '🖥️', ru: 1, w: [90, 350], cost: 900, cpu: 24, ram: 128, disk: 4, nics: 2, speed: 10, desc: 'Dual-socket pizza box. Lots of cores and RAM, loud, and hungry at idle.' }),
  'server-2u': C({ cat: 'compute', role: 'host', name: '2U rack server', short: 'Server', icon: '🖥️', ru: 2, w: [120, 500], cost: 1400, cpu: 32, ram: 256, disk: 12, nics: 4, speed: 10, desc: 'Room for drive bays and GPUs. Quieter fans than 1U, more of everything.' }),
  'mini-pc': C({ cat: 'compute', role: 'host', name: 'Mini PC', short: 'Mini PC', icon: '▪️', ru: 1, desk: true, w: [8, 45], cost: 350, cpu: 8, ram: 32, disk: 1, nics: 1, speed: 2.5, desc: 'The modern homelab favorite: silent, sips power, runs a surprising amount.' }),
  sff: C({ cat: 'compute', role: 'host', name: 'Small form factor PC', short: 'SFF PC', icon: '🗃️', ru: 2, desk: true, w: [15, 90], cost: 250, cpu: 6, ram: 32, disk: 2, nics: 1, speed: 1, desc: 'An off-lease office PC. Cheap, reliable, takes a PCIe card.' }),
  rpi: C({ cat: 'compute', role: 'host', name: 'Raspberry Pi 5', short: 'Pi', icon: '🍓', ru: 1, desk: true, w: [3, 10], cost: 120, cpu: 4, ram: 8, disk: 0.25, nics: 1, speed: 1, desc: 'ARM single-board computer. Perfect for DNS, Home Assistant and small always-on jobs.' }),
  workstation: C({ cat: 'compute', role: 'host', name: 'Tower workstation', short: 'Workstation', icon: '🖥️', ru: 4, desk: true, w: [60, 400], cost: 1600, cpu: 16, ram: 64, disk: 4, nics: 1, speed: 2.5, desc: 'A desktop tower doing double duty. Room for a GPU for transcoding or AI.' }),

  // ── networking
  wan: C({ cat: 'network', role: 'net', net: 'wan', name: 'Internet (ISP modem)', short: 'Internet', icon: '🌐', ru: 1, desk: true, w: [8, 12], cost: 0, nics: 1, speed: 1, desc: 'Where the internet comes in. Cable it to your router or firewall.' }),
  router: C({ cat: 'network', role: 'net', net: 'router', name: 'Router', short: 'Router', icon: '🧭', ru: 1, w: [10, 20], cost: 200, nics: 5, speed: 2.5, desc: 'Routes between your network and the internet, and between VLANs.' }),
  firewall: C({ cat: 'network', role: 'net', net: 'firewall', name: 'Firewall appliance', short: 'Firewall', icon: '🧱', ru: 1, w: [15, 35], cost: 450, nics: 6, speed: 10, desc: 'An OPNsense or pfSense box. Routes, filters between VLANs, runs VPN.' }),
  'switch-8': C({ cat: 'network', role: 'net', net: 'switch', name: '8-port switch', short: 'Switch', icon: '🔀', ru: 1, desk: true, w: [5, 10], cost: 60, nics: 8, speed: 1, desc: 'Small managed switch. VLAN-aware, fanless.' }),
  'switch-24': C({ cat: 'network', role: 'net', net: 'switch', name: '24-port managed switch', short: 'Switch', icon: '🔀', ru: 1, w: [20, 40], cost: 250, nics: 24, speed: 1, desc: 'The core of most racks. Gigabit, VLANs, maybe PoE.' }),
  'switch-10g': C({ cat: 'network', role: 'net', net: 'switch', name: '10G aggregation switch', short: '10G switch', icon: '⚡', ru: 1, w: [25, 50], cost: 600, nics: 8, speed: 10, desc: 'SFP+ ports for servers and storage that move a lot of data.' }),
  ap: C({ cat: 'network', role: 'net', net: 'ap', name: 'Wi-Fi access point', short: 'AP', icon: '📶', ru: 1, desk: true, w: [6, 14], cost: 150, nics: 1, speed: 2.5, desc: 'Wireless for phones, laptops and smart-home gear. Can map SSIDs to VLANs.' }),

  // ── storage
  'nas-4': C({ cat: 'storage', role: 'storage', name: '4-bay NAS', short: 'NAS', icon: '💽', ru: 2, desk: true, w: [12, 30], cost: 600, cpu: 4, ram: 8, bays: 4, diskTB: 8, raid: 'raid5', nics: 2, speed: 2.5, hosts: true, desc: 'Network storage for media, files and backups. Can run a few containers too.' }),
  'nas-rack': C({ cat: 'storage', role: 'storage', name: '8-bay rack NAS', short: 'NAS', icon: '💽', ru: 2, w: [45, 110], cost: 1500, cpu: 8, ram: 32, bays: 8, diskTB: 12, raid: 'raidz2', nics: 2, speed: 10, hosts: true, desc: 'TrueNAS-style storage server. ZFS, snapshots, 10G.' }),
  san: C({ cat: 'storage', role: 'storage', name: 'SAN (iSCSI array)', short: 'SAN', icon: '🧮', ru: 2, w: [80, 200], cost: 2500, bays: 12, diskTB: 4, raid: 'raid10', nics: 2, speed: 10, desc: 'Block storage shared by hypervisors. What makes live migration and HA possible.' }),
  pool: C({ cat: 'storage', role: 'pool', name: 'ZFS storage pool', short: 'Pool', icon: '🫙', bays: 2, diskTB: 4, raid: 'mirror', desc: 'Disks inside a host, pooled with ZFS. Drop it onto a host in the Virtual view.' }),

  // ── virtualization
  proxmox: C({ cat: 'virt', role: 'hv', hv: 'proxmox', name: 'Proxmox VE', short: 'Proxmox', icon: '🟧', ram: 2, lxc: true, desc: 'Open-source hypervisor with VMs, LXC containers, clustering and HA.' }),
  esxi: C({ cat: 'virt', role: 'hv', hv: 'esxi', name: 'VMware ESXi', short: 'ESXi', icon: '🟦', ram: 4, desc: 'Enterprise hypervisor. Many labs run it to practice for work.' }),
  hyperv: C({ cat: 'virt', role: 'hv', hv: 'hyperv', name: 'Hyper-V', short: 'Hyper-V', icon: '🟪', ram: 4, desc: 'Microsoft’s hypervisor, built into Windows Server.' }),
  'vm-linux': C({ cat: 'virt', role: 'vm', name: 'Linux VM', short: 'VM', icon: '🐧', vcpu: 2, ram: 4, disk: 32, os: 'linux', desc: 'A full virtual machine. Strong isolation, its own kernel.' }),
  'vm-windows': C({ cat: 'virt', role: 'vm', name: 'Windows VM', short: 'Win VM', icon: '🪟', vcpu: 4, ram: 8, disk: 80, os: 'windows', desc: 'For Active Directory practice, game servers, or that one Windows-only app.' }),

  // ── containers
  docker: C({ cat: 'containers', role: 'rt', rt: 'docker', name: 'Docker', short: 'Docker', icon: '🐳', ram: 0.5, desc: 'Container engine. Drop it on a VM, LXC, host or NAS, then drop services into it.' }),
  k8s: C({ cat: 'containers', role: 'rt', rt: 'k8s', name: 'Kubernetes (k3s)', short: 'k3s', icon: '☸️', ram: 1.5, desc: 'Lightweight Kubernetes. Overkill for most labs, which is the point.' }),
  lxc: C({ cat: 'containers', role: 'lxc', name: 'LXC container', short: 'LXC', icon: '📦', vcpu: 1, ram: 1, disk: 8, os: 'linux', desc: 'A Proxmox system container: almost a VM, at a fraction of the overhead.' }),

  // ── services
  plex: C({ cat: 'services', role: 'svc', cap: 'media', name: 'Plex', short: 'Plex', icon: '🎬', cpu: 1, ram: 2, bw: 40, data: 4000, port: 32400, image: 'plexinc/pms-docker', needs: 'storage', wan: 'soft', desc: 'Media server with polished apps. Remote streaming goes through the internet.' }),
  jellyfin: C({ cat: 'services', role: 'svc', cap: 'media', name: 'Jellyfin', short: 'Jellyfin', icon: '🎞️', cpu: 1, ram: 2, bw: 40, data: 4000, port: 8096, image: 'jellyfin/jellyfin', needs: 'storage', desc: 'Free, open-source media server.' }),
  pihole: C({ cat: 'services', role: 'svc', cap: 'dns', name: 'Pi-hole', short: 'Pi-hole', icon: '🕳️', cpu: 0.1, ram: 0.25, bw: 1, data: 1, port: 53, ui: 8053, image: 'pihole/pihole', desc: 'Network-wide ad blocking and local DNS. If it’s down, nothing resolves.' }),
  homeassistant: C({ cat: 'services', role: 'svc', cap: 'automation', name: 'Home Assistant', short: 'Home Assistant', icon: '🏠', cpu: 0.5, ram: 2, bw: 2, data: 20, port: 8123, image: 'ghcr.io/home-assistant/home-assistant:stable', desc: 'Runs the smart home locally: lights, sensors, automations.' }),
  nextcloud: C({ cat: 'services', role: 'svc', cap: 'files', name: 'Nextcloud', short: 'Nextcloud', icon: '☁️', cpu: 0.5, ram: 2, bw: 10, data: 500, port: 8080, image: 'nextcloud', needs: 'storage', wan: 'soft', desc: 'Your own file sync, calendar and contacts.' }),
  vaultwarden: C({ cat: 'services', role: 'svc', cap: 'passwords', name: 'Vaultwarden', short: 'Vaultwarden', icon: '🔑', cpu: 0.05, ram: 0.2, bw: 1, data: 1, port: 8081, image: 'vaultwarden/server', desc: 'Self-hosted password manager server (Bitwarden-compatible).' }),
  proxy: C({ cat: 'services', role: 'svc', cap: 'proxy', name: 'Nginx Proxy Manager', short: 'Reverse proxy', icon: '🚪', cpu: 0.1, ram: 0.3, bw: 20, data: 1, port: 443, ui: 81, image: 'jc21/nginx-proxy-manager', desc: 'Reverse proxy with TLS certificates for everything else.' }),
  uptime: C({ cat: 'services', role: 'svc', cap: 'monitoring', name: 'Uptime Kuma', short: 'Uptime Kuma', icon: '📈', cpu: 0.1, ram: 0.3, bw: 1, data: 1, port: 3001, image: 'louislam/uptime-kuma:1', desc: 'Pings everything and tells you what’s down.' }),
  metrics: C({ cat: 'services', role: 'svc', cap: 'metrics', name: 'Prometheus + Grafana', short: 'Grafana', icon: '📊', cpu: 0.5, ram: 2, bw: 3, data: 50, port: 3000, image: 'grafana/grafana', extra: [{ name: 'prometheus', image: 'prom/prometheus', port: 9090 }], desc: 'Metrics and dashboards for the whole lab.' }),
  gitea: C({ cat: 'services', role: 'svc', cap: 'git', name: 'Gitea', short: 'Gitea', icon: '🍵', cpu: 0.2, ram: 0.5, bw: 2, data: 20, port: 3002, image: 'gitea/gitea', desc: 'Self-hosted Git with issues and CI.' }),
  backup: C({ cat: 'services', role: 'svc', cap: 'backup', name: 'Backup server (restic)', short: 'Backups', icon: '🗂️', cpu: 0.5, ram: 1, bw: 100, data: 0, port: 8000, image: 'restic/rest-server', needs: 'storage', desc: 'Receives backups from everything else. Put it on different hardware from what it protects.' }),

  // ── cybersecurity
  wazuh: C({ cat: 'security', role: 'svc', cap: 'siem', name: 'Wazuh SIEM', short: 'Wazuh', icon: '👁️', cpu: 2, ram: 8, bw: 5, data: 200, port: 443, desc: 'Collects logs from every machine and alerts on suspicious activity.' }),
  suricata: C({ cat: 'security', role: 'svc', cap: 'ids', name: 'Suricata IDS/IPS', short: 'Suricata', icon: '🦈', cpu: 1, ram: 2, bw: 0, data: 20, image: 'jasonish/suricata', hostnet: true, desc: 'Inspects traffic for attacks. Needs a mirror port or to sit inline.' }),
  wireguard: C({ cat: 'security', role: 'svc', cap: 'vpn', name: 'WireGuard VPN', short: 'WireGuard', icon: '🔐', cpu: 0.1, ram: 0.1, bw: 20, data: 1, port: 51820, udp: true, image: 'lscr.io/linuxserver/wireguard', wan: 'hard', desc: 'Reach your lab from anywhere without opening it to the internet.' }),
  openvas: C({ cat: 'security', role: 'svc', cap: 'scan', name: 'OpenVAS scanner', short: 'OpenVAS', icon: '🔬', cpu: 1, ram: 4, bw: 5, data: 30, port: 9392, image: 'immauss/openvas', desc: 'Scans your own machines for known vulnerabilities.' }),
  kali: C({ cat: 'security', role: 'vm', name: 'Attack box VM', short: 'Attack box', icon: '🐉', vcpu: 2, ram: 4, disk: 60, os: 'linux', desc: 'A Kali-style VM for practicing attacks against your own isolated lab VLAN.' }),

  // ── physical
  'rack-12': C({ cat: 'physical', role: 'rack', name: '12U wall rack', short: 'Rack', icon: '🗄️', units: 12, cost: 150, desc: 'Wall-mount or tabletop. Fits a switch, a patch panel, a couple of servers.' }),
  'rack-25': C({ cat: 'physical', role: 'rack', name: '25U open-frame rack', short: 'Rack', icon: '🗄️', units: 25, cost: 300, desc: 'Plenty of room to grow, easy cable access.' }),
  'rack-42': C({ cat: 'physical', role: 'rack', name: '42U server rack', short: 'Rack', icon: '🗄️', units: 42, cost: 900, desc: 'Full-height enclosed rack. You have committed.' }),
  'ups-1500': C({ cat: 'physical', role: 'ups', name: 'UPS 1500VA', short: 'UPS', icon: '🔋', ru: 2, w: [10, 15], cost: 450, wh: 260, watts: 900, desc: 'Rides through blips and gives you minutes to shut down cleanly.' }),
  'ups-3000': C({ cat: 'physical', role: 'ups', name: 'UPS 3000VA', short: 'UPS', icon: '🔋', ru: 2, w: [20, 30], cost: 1300, wh: 650, watts: 2700, desc: 'Bigger battery for a full rack.' }),
  patch: C({ cat: 'physical', role: 'passive', name: '24-port patch panel', short: 'Patch panel', icon: '🎛️', ru: 1, w: [0, 0], cost: 40, desc: 'Keeps cabling tidy. Draws no power.' }),
  pdu: C({ cat: 'physical', role: 'passive', name: 'Rack PDU', short: 'PDU', icon: '🔌', ru: 1, w: [1, 2], cost: 120, desc: 'A power strip for the rack, ideally with per-outlet metering.' }),
  fans: C({ cat: 'physical', role: 'passive', name: 'Rack fan tray', short: 'Fans', icon: '🌀', ru: 1, w: [15, 30], cost: 90, desc: 'Moves hot air out of an enclosed rack.' }),
};

export const CAPS = {
  dns: 'DNS resolution', media: 'Media streaming', automation: 'Home automation', files: 'File sync', passwords: 'Password vault',
  proxy: 'Reverse proxy', monitoring: 'Uptime monitoring', metrics: 'Metrics and dashboards', git: 'Git hosting', backup: 'Backups',
  siem: 'Security monitoring (SIEM)', ids: 'Intrusion detection', vpn: 'Remote access (VPN)', scan: 'Vulnerability scanning',
};

// disks failures each RAID level is guaranteed to survive
export const RAID = {
  none: { name: 'No redundancy (JBOD / RAID 0)', tol: 0, eff: () => 1 },
  mirror: { name: 'Mirror (RAID 1)', tol: 1, eff: (n) => 1 / Math.max(1, n) },
  raid5: { name: 'RAID 5 / RAIDZ1', tol: 1, eff: (n) => (n - 1) / n },
  raidz2: { name: 'RAID 6 / RAIDZ2', tol: 2, eff: (n) => (n - 2) / n },
  raid10: { name: 'RAID 10 (striped mirrors)', tol: 1, eff: () => 0.5 },
};
export const DISK_W = [5, 8]; // watts per spinning disk, idle and busy
