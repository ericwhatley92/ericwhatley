// network.js: the /network sandbox. Drag devices between zones, write firewall rules, send the
// business's traffic through, then pick a compromised device and watch how far the breach spreads.
import { $, html, toHTML, reducedMotion } from './utils.js';
import { svg, themeToggle } from './lab/kit.js';
import { learning } from './learn.js';
import { ZONES, DEVICES, PORTS, FLOWS, SCENARIOS, dev, reach, checkFlows, breach, evaluate, zoneName } from './network/model.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());

// ── layout (SVG units)
const BOX = {
  internet: { x: 20, y: 20, w: 340, h: 170 }, dmz: { x: 640, y: 20, w: 340, h: 170 },
  office: { x: 20, y: 225, w: 340, h: 170 }, servers: { x: 640, y: 225, w: 340, h: 170 },
  iot: { x: 20, y: 430, w: 340, h: 170 }, guest: { x: 640, y: 430, w: 340, h: 170 },
};
const FW = { x: 500, y: 310 };
const SHORT = { customers: 'Customers', sites: 'Websites', web: 'Web', db: 'Database', files: 'Files', ana: 'Ana', ben: 'Ben', printer: 'Printer', camera: 'Camera', nvr: 'Recorder', phone: 'Phone', tablet: 'Tablet' };
const door = (z) => { const b = BOX[z]; return { x: b.x < FW.x ? b.x + b.w : b.x, y: b.y + b.h / 2 }; };

let sc = SCENARIOS[0], st = sc.state(), selected = null, owned = new Map(), animating = false;
const zoneOf = (id) => st.zoneOf[id] ?? dev(id).zone;

function positions() {
  const pos = {};
  for (const z of ZONES) {
    const inside = DEVICES.filter((d) => zoneOf(d.id) === z.id), b = BOX[z.id];
    inside.forEach((d, i) => { pos[d.id] = { x: b.x + 40 + (i % 5) * 65, y: b.y + 66 + Math.floor(i / 5) * 66 }; });
  }
  return pos;
}

// ── the diagram
const map = $('#map');
function drawMap() {
  map.replaceChildren();
  const pos = positions();
  const links = svg('g', { class: 'links' }, map);
  for (const z of ZONES) {
    const d = door(z.id);
    svg('line', { x1: d.x, y1: d.y, x2: FW.x, y2: FW.y, class: 'link' }, links);
  }
  for (const z of ZONES) {
    const b = BOX[z.id], g = svg('g', { class: `zone z-${z.id}${st.isolate[z.id] ? ' isolated' : ''}`, 'data-zone': z.id }, map);
    svg('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 14 }, g);
    const t = svg('text', { x: b.x + 14, y: b.y + 24, class: 'zone-name' }, g); t.textContent = z.name + (st.isolate[z.id] ? '  · isolated' : '');
  }
  // firewall
  const fw = svg('g', { class: 'fw' }, map);
  const hex = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i + Math.PI / 6; return `${FW.x + 50 * Math.cos(a)},${FW.y + 50 * Math.sin(a)}`; }).join(' ');
  svg('polygon', { points: hex }, fw);
  const ft = svg('text', { x: FW.x, y: FW.y - 4, 'text-anchor': 'middle', class: 'fw-t' }, fw); ft.textContent = '🧱';
  const fl = svg('text', { x: FW.x, y: FW.y + 20, 'text-anchor': 'middle', class: 'fw-l' }, fw); fl.textContent = `default ${st.policy}`;
  // devices
  for (const d of DEVICES) {
    const p = pos[d.id], o = owned.get(d.id);
    const g = svg('g', { class: `dev${d.fixed ? ' fixed' : ''}${selected === d.id ? ' sel' : ''}${o ? ' owned' : ''}${o && o.step === 0 ? ' entry' : ''}${d.jewel ? ' jewel' : ''}`, 'data-id': d.id, transform: `translate(${p.x} ${p.y})`, tabindex: d.fixed ? -1 : 0, role: 'button', 'aria-label': `${d.name}, in ${zoneName(zoneOf(d.id))}${o ? ', compromised' : ''}` }, map);
    svg('circle', { r: 22 }, g);
    const ic = svg('text', { y: 7, 'text-anchor': 'middle', class: 'ic' }, g); ic.textContent = d.icon;
    const lb = svg('text', { y: 38, 'text-anchor': 'middle', class: 'lb' }, g); lb.textContent = SHORT[d.id];
    if (d.jewel) { const j = svg('text', { x: 16, y: -14, class: 'crown' }, g); j.textContent = '★'; }
  }
  svg('g', { id: 'fx' }, map);
}

// ── dragging devices between zones (click without moving selects)
let drag = null;
const toSvg = (e) => { const pt = map.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(map.getScreenCTM().inverse()); };
map.addEventListener('pointerdown', (e) => {
  const g = e.target.closest('.dev'); if (!g || animating) return;
  const p = toSvg(e);
  drag = { id: g.dataset.id, g, x0: p.x, y0: p.y, moved: false, fixed: dev(g.dataset.id).fixed };
  g.setPointerCapture(e.pointerId);
});
map.addEventListener('pointermove', (e) => {
  if (!drag || drag.fixed) return;
  const p = toSvg(e);
  if (Math.hypot(p.x - drag.x0, p.y - drag.y0) > 6) drag.moved = true;
  if (drag.moved) { drag.g.setAttribute('transform', `translate(${p.x} ${p.y})`); drag.g.classList.add('dragging'); }
});
map.addEventListener('pointerup', (e) => {
  if (!drag) return;
  const { id, moved } = drag; drag = null;
  if (moved) {
    const p = toSvg(e);
    const z = ZONES.find((zz) => { const b = BOX[zz.id]; return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; });
    if (z && !z.fixed) moveTo(id, z.id); else drawMap();
  } else { selected = selected === id ? null : id; update(false); }
});
map.addEventListener('keydown', (e) => {
  const g = e.target.closest('.dev'); if (!g || !(e.key === 'Enter' || e.key === ' ')) return;
  e.preventDefault(); selected = g.dataset.id; update(false); $('#insp-zone')?.focus();
});
function moveTo(id, z) { st.zoneOf[id] = z; owned = new Map(); update(); }

// ── side panels
function zoneOpts(sel, includeAny) {
  return html`${includeAny ? html`<option value="any" ${sel === 'any' ? 'selected' : ''}>any</option>` : ''}
    <optgroup label="Zones">${ZONES.map((z) => html`<option value="${z.id}" ${sel === z.id ? 'selected' : ''}>${z.name}</option>`)}</optgroup>
    <optgroup label="Devices">${DEVICES.filter((d) => !d.fixed || d.id === 'sites' || d.id === 'customers').map((d) => html`<option value="${d.id}" ${sel === d.id ? 'selected' : ''}>${d.name}</option>`)}</optgroup>`;
}
function drawRules() {
  $('#rules').innerHTML = toHTML(html`
    ${st.rules.length ? '' : html`<p class="small muted">No rules yet. Everything between zones gets the default policy.</p>`}
    <ol class="rule-list">${st.rules.map((r, i) => html`<li class="rule ${r.action}">
      <span class="rn mono">${i + 1}</span>
      <select data-r="${i}" data-k="src" aria-label="Rule ${i + 1} from">${zoneOpts(r.src, true)}</select>
      <span class="arrow" aria-hidden="true">→</span>
      <select data-r="${i}" data-k="dst" aria-label="Rule ${i + 1} to">${zoneOpts(r.dst, true)}</select>
      <select data-r="${i}" data-k="port" aria-label="Rule ${i + 1} port"><option value="any" ${r.port === 'any' ? 'selected' : ''}>any port</option>${Object.entries(PORTS).map(([p, n]) => html`<option value="${p}" ${String(r.port) === p ? 'selected' : ''}>${p} ${n}</option>`)}</select>
      <select data-r="${i}" data-k="action" aria-label="Rule ${i + 1} action" class="act"><option value="allow" ${r.action === 'allow' ? 'selected' : ''}>allow</option><option value="deny" ${r.action === 'deny' ? 'selected' : ''}>deny</option></select>
      <span class="rbtns"><button type="button" class="btn btn-sm" data-up="${i}" aria-label="Move rule ${i + 1} up" ${i ? '' : 'disabled'}>↑</button><button type="button" class="btn btn-sm" data-del="${i}" aria-label="Delete rule ${i + 1}">✕</button></span>
    </li>`)}</ol>`);
  $('#policy').value = st.policy;
  $('#isolation').innerHTML = toHTML(ZONES.filter((z) => !z.fixed).map((z) => html`<label class="chk"><input type="checkbox" data-iso="${z.id}" ${st.isolate[z.id] ? 'checked' : ''}> ${z.name}</label>`));
}
function drawInspector() {
  const d = selected && dev(selected);
  if (!d) { $('#insp').innerHTML = toHTML(html`<p class="small muted">Click a device to inspect or move it. Or drag it into another zone.</p>`); return; }
  $('#insp').innerHTML = toHTML(html`
    <div class="row" style="justify-content:space-between"><b>${d.icon} ${d.name}</b>${d.jewel ? html`<span class="tag warn">★ crown jewel</span>` : ''}</div>
    <p class="small muted" style="margin:6px 0">Open ports: ${d.ports.length ? d.ports.map((p) => `${p} (${PORTS[p]})`).join(', ') : 'none'}</p>
    ${d.fixed ? html`<p class="small muted">This one lives on the internet. You can’t move it.</p>`
      : html`<label class="f">Zone <select id="insp-zone">${ZONES.filter((z) => !z.fixed).map((z) => html`<option value="${z.id}" ${zoneOf(d.id) === z.id ? 'selected' : ''}>${z.name}</option>`)}</select></label>`}
    ${d.ports.length || d.id === 'customers' ? '' : ''}
    ${!d.fixed ? html`<button type="button" class="btn btn-sm" id="insp-breach" style="margin-top:8px">☣ Start a breach here</button>` : ''}`);
}

function drawStatus() {
  const ev = evaluate(st, sc);
  const ok = ev.flows.filter((f) => f.ok).length;
  $('#flows').innerHTML = toHTML(ev.flows.map((f) => html`<li class="${f.ok ? 'good' : 'bad'}"><span>${f.ok ? '✓' : '✗'}</span> <span>${f.what} <span class="muted small mono">${SHORT[f.from]} → ${SHORT[f.to]}:${f.port}</span><br><span class="muted small">${f.ok ? 'allowed' : 'blocked'}: ${f.why}</span></span></li>`));
  $('#flow-count').textContent = `${ok}/${FLOWS.length}`;
  $('#flow-count').className = ok === FLOWS.length ? 'good' : 'bad';
  if (sc.protect.length) {
    const goal = ev.flowsOk && ev.safe;
    $('#goal').innerHTML = toHTML(html`
      <span class="${ev.flowsOk ? 'good' : 'bad'}">${ev.flowsOk ? '✓' : '✗'} everything people need still works</span><br>
      <span class="${ev.safe ? 'good' : 'bad'}">${ev.safe ? '✓' : '✗'} a breach that starts at the ${dev(sc.entry).name.replace(/^(?!IP)\w/, (c) => c.toLowerCase())} stays away from ${sc.protect.map((p) => SHORT[p]).join(', ')}</span>
      ${ev.safe ? '' : html`<br><span class="small muted">Right now it would reach: ${ev.lost.map((p) => SHORT[p]).join(', ')}</span>`}
      ${goal ? html`<p class="good" style="margin:8px 0 0"><b>Goal met.</b> Run the breach to watch it stall.</p>` : ''}`);
  } else $('#goal').innerHTML = toHTML(html`<span class="muted">Sandbox: no goals. Pick any device and start a breach there.</span>`);
}

function drawBreachLog() {
  if (!owned.size) { $('#breach-log').innerHTML = ''; return; }
  const rows = [...owned.entries()].sort((a, b) => a[1].step - b[1].step);
  $('#breach-log').innerHTML = toHTML(html`<b class="bad">${owned.size} device${owned.size === 1 ? '' : 's'} compromised</b>
    <ol class="small">${rows.map(([id, o]) => html`<li>${o.step === 0 ? html`<b>${dev(id).name}</b> is compromised (the starting point)` : html`step ${o.step}: ${SHORT[o.from]} → <b>${dev(id).name}</b> on port ${o.port} <span class="muted">(${o.why})</span>`}</li>`)}</ol>`);
}

function update(resetBreach = true) {
  if (resetBreach) owned = new Map();
  drawMap(); drawRules(); drawInspector(); drawStatus(); drawBreachLog();
}

// ── animation: packets along a path
const FX = () => $('#fx');
function route(a, b, ok, stopAtFw) {
  const pos = positions(), A = pos[a], B = pos[b], za = zoneOf(a), zb = zoneOf(b);
  if (za === zb) return stopAtFw ? [A, { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }] : [A, B];
  const pts = [A, door(za), FW];
  return ok ? [...pts, door(zb), B] : pts;
}
function packet(points, cls, ms = 900) {
  return new Promise((done) => {
    const c = svg('circle', { r: 6, class: `pkt ${cls}`, cx: points[0].x, cy: points[0].y }, FX());
    const lens = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y)), total = lens.reduce((a, b) => a + b, 0) || 1;
    const t0 = performance.now();
    const frame = (t) => {
      let d = Math.min(1, (t - t0) / ms) * total, i = 0;
      while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
      const k = lens[i] ? d / lens[i] : 1, p = points[i], q = points[i + 1];
      c.setAttribute('cx', p.x + (q.x - p.x) * k); c.setAttribute('cy', p.y + (q.y - p.y) * k);
      if (t - t0 < ms) requestAnimationFrame(frame); else { if (cls === 'blocked') { const x = svg('text', { x: q.x, y: q.y + 5, 'text-anchor': 'middle', class: 'xmark' }, FX()); x.textContent = '✕'; setTimeout(() => x.remove(), 1400); } setTimeout(() => c.remove(), 200); done(); }
    };
    requestAnimationFrame(frame);
  });
}
async function sendTraffic() {
  if (animating) return;
  animating = true; owned = new Map(); drawMap(); drawBreachLog();
  const rm = reducedMotion();
  await Promise.all(checkFlows(st).map((f, i) => new Promise((r) => setTimeout(r, rm ? 0 : i * 140)).then(() => rm ? null : packet(route(f.from, f.to, f.ok, !f.ok), f.ok ? 'ok' : 'blocked'))));
  animating = false;
}
async function runBreach(entry = sc.entry) {
  if (animating) return;
  animating = true;
  const result = breach(st, entry);
  owned = new Map([[entry, result.get(entry)]]);
  drawMap(); drawBreachLog();
  const maxStep = Math.max(...[...result.values()].map((o) => o.step));
  for (let s = 1; s <= maxStep; s++) {
    const wave = [...result.entries()].filter(([, o]) => o.step === s);
    if (!reducedMotion()) await Promise.all(wave.map(([id, o]) => packet(route(o.from, id, true, false), 'attack', 700)));
    for (const [id, o] of wave) owned.set(id, o);
    drawMap(); drawBreachLog();
  }
  if (maxStep === 0) $('#breach-log').insertAdjacentHTML('beforeend', toHTML(html`<p class="small good">Nothing else is reachable from here. The breach stops at one device.</p>`));
  animating = false;
}

// ── events
$('#rules').addEventListener('change', (e) => {
  const s = e.target.closest('[data-r]'); if (!s) return;
  st.rules[+s.dataset.r][s.dataset.k] = s.dataset.k === 'port' && s.value !== 'any' ? +s.value : s.value;
  update();
});
$('#rules').addEventListener('click', (e) => {
  const up = e.target.closest('[data-up]'), del = e.target.closest('[data-del]');
  if (up) { const i = +up.dataset.up; [st.rules[i - 1], st.rules[i]] = [st.rules[i], st.rules[i - 1]]; update(); }
  if (del) { st.rules.splice(+del.dataset.del, 1); update(); }
});
$('#add-rule').addEventListener('click', () => { st.rules.push({ src: 'office', dst: 'servers', port: 'any', action: 'allow' }); update(); });
$('#policy').addEventListener('change', (e) => { st.policy = e.target.value; update(); });
$('#isolation').addEventListener('change', (e) => { const z = e.target.dataset.iso; if (z) { st.isolate[z] = e.target.checked; update(); } });
$('#insp').addEventListener('change', (e) => { if (e.target.id === 'insp-zone') moveTo(selected, e.target.value); });
$('#insp').addEventListener('click', (e) => { if (e.target.closest('#insp-breach')) runBreach(selected); });
$('#b-traffic').addEventListener('click', sendTraffic);
$('#b-breach').addEventListener('click', () => runBreach());
$('#b-hint').addEventListener('click', () => { $('#hint').hidden = !$('#hint').hidden; });
$('#b-reset').addEventListener('click', () => loadScenario(sc.id));

function loadScenario(id) {
  sc = SCENARIOS.find((s) => s.id === id); st = sc.state(); selected = null;
  $('#scenarios').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sc === id));
  $('#brief').textContent = sc.brief;
  $('#hint').textContent = sc.hint ?? ''; $('#hint').hidden = true; $('#b-hint').hidden = !sc.hint;
  $('#b-breach').textContent = `☣ Breach the ${SHORT[sc.entry].toLowerCase()}`;
  update();
}
$('#scenarios').innerHTML = toHTML(SCENARIOS.map((s) => html`<button type="button" class="btn btn-sm" data-sc="${s.id}" aria-pressed="false">${s.title}</button>`));
$('#scenarios').addEventListener('click', (e) => { const b = e.target.closest('[data-sc]'); if (b) loadScenario(b.dataset.sc); });
$('#lede-terms').innerHTML = toHTML(html`Drag devices between ${T('segment', 'network segments')}, write ${T('firewall', 'firewall rules')}, and send the business’s traffic through. Then assume one device gets hacked and watch the ${T('lateral', 'lateral movement')}. The goal is a small ${T('blast', 'blast radius')} without breaking anything people need.`);
loadScenario('flat');

function GLOSSARY() {
  return {
    segment: { g: 'Concepts', t: 'Network segment', d: 'A group of devices on the same switch or VLAN. Inside a segment, traffic goes straight from device to device and never passes the firewall.' },
    firewall: { g: 'Concepts', t: 'Firewall rule', d: 'A line like “Office → Servers on 445: allow.” The firewall checks rules top to bottom and the first match wins, so order matters.' },
    deny: { g: 'Concepts', t: 'Default deny', d: 'Block everything that no rule explicitly allows. You then list exactly the traffic the business needs. Safer than default allow, where you have to guess everything bad.' },
    lateral: { g: 'Concepts', t: 'Lateral movement', d: 'After getting into one machine, an attacker uses it to reach the next. Most breaches spread this way, which is why one weak device on a flat network is so dangerous.' },
    blast: { g: 'Concepts', t: 'Blast radius', d: 'How much an attacker can reach from one compromised machine. Segmentation doesn’t stop the first compromise; it limits what follows.' },
    dmz: { g: 'Zones', t: 'DMZ', d: 'A segment for servers the internet can reach, like a public website. Assume they’ll be compromised one day, and only let them reach what they truly need.' },
    iso: { g: 'Zones', t: 'Client isolation', d: 'A Wi-Fi or switch setting that stops devices in the same segment from talking to each other. Standard for guest networks.' },
    port: { g: 'Concepts', t: 'Port', d: 'A numbered door on a machine for one service: 443 for HTTPS, 445 for Windows file sharing, 5432 for PostgreSQL. A firewall rule can open one door without opening the rest.' },
    stateful: { g: 'Concepts', t: 'Stateful firewall', d: 'Rules here describe who may start a connection. Replies are allowed back automatically, so the database can answer the web server without its own rule.' },
    crown: { g: 'Concepts', t: 'Crown jewels', d: 'The data or systems that would hurt most to lose. Here, the database. Design segmentation around keeping a path from anywhere weak to them closed.' },
  };
}
