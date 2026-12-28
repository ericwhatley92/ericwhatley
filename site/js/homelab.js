// homelab.js: the /homelab page. One lab model (homelab/model.js), five views of it (rack, network,
// virtual, power and capacity, simulate), an inspector, and exports. Saved to this browser only.
import { $, $$, html, raw, toHTML, store, toast } from './utils.js';
import { themeToggle, svg } from './lab/kit.js';
import { learning } from './learn.js';
import { tabs, readFile, download } from './lab/tabs.js';
import { CATS, CATALOG, RAID } from './homelab/catalog.js';
import * as M from './homelab/model.js';
import { FORMATS, fromJSON, toJSON, toMarkdown, slug } from './homelab/export.js';

themeToggle($('#theme'));
const { T } = learning(GLOSSARY());
const put = (el, m) => { el.innerHTML = toHTML(m); };
const KEY = 'homelab:v1';
const money = (n, d = 0) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
const W = (n) => `${Math.round(n)} W`;
const num = (n) => +(+n).toFixed(2);

// ── state
let lab = loadLab();
let sim = M.emptySim(), sel = null, view = 'rack', ev = null, cableFrom = null, cabling = false;
let dragging = null; // what an HTML drag carries: { type } from the library or { id } for an existing part
const hist = [], fut = [];
let saveT = 0;
function loadLab() {
  const s = store.get(KEY);
  if (s) try { return fromJSON(JSON.stringify(s)); } catch { /* fall through to the template */ }
  return M.TEMPLATES.classic.build();
}
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => store.set(KEY, lab), 250); };
function change(fn) {
  hist.push(JSON.stringify(lab)); if (hist.length > 80) hist.shift(); fut.length = 0;
  fn(); pruneSim(); render(); save();
}
function pushHistory(snapshot) { hist.push(snapshot); if (hist.length > 80) hist.shift(); fut.length = 0; save(); }
function undo() { if (!hist.length) return; fut.push(JSON.stringify(lab)); lab = JSON.parse(hist.pop()); after(); }
function redo() { if (!fut.length) return; hist.push(JSON.stringify(lab)); lab = JSON.parse(fut.pop()); after(); }
function after() { if (sel && !(sel.kind === 'link' ? lab.links : lab.items).some((x) => x.id === sel.id)) sel = null; pruneSim(); render(); save(); }
function pruneSim() {
  const ids = new Set(lab.items.map((i) => i.id));
  sim.failed = sim.failed.filter((id) => ids.has(id));
  for (const k of Object.keys(sim.disks)) if (!ids.has(k)) delete sim.disks[k];
  if (sim.fw && !ids.has(sim.fw)) sim.fw = null;
  if (sim.backup && !ids.has(sim.backup)) sim.backup = null;
}
const item = (id) => M.byId(lab, id);
const stOf = (id) => ev?.st.get(id) ?? { s: 'up', why: '' };
const stCls = (id) => `st-${stOf(id).s}`;
const icon = (it) => CATALOG[it.type].icon;

// ── adding parts: sensible defaults so a new server shows up racked, cabled and powered
function fits(rackId, u, ru, exclude) {
  const r = item(rackId);
  if (!r || u < 1 || u + ru - 1 > M.spec(r).units) return false;
  return !lab.items.some((i) => i.rack === rackId && i.id !== exclude && i.u <= u + ru - 1 && i.u + (M.spec(i).ru || 1) - 1 >= u);
}
function firstFree(ru, exclude) {
  for (const r of lab.items.filter((i) => M.role(i) === 'rack')) for (let u = M.spec(r).units - ru + 1; u >= 1; u--) if (fits(r.id, u, ru, exclude)) return { rack: r.id, u };
  return null;
}
const portsFree = (n) => lab.links.filter((l) => l.a === n.id || l.b === n.id).length < (M.spec(n).nics || 0);
const linked = (a, b) => lab.links.some((l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id));
function cable(a, b) { if (!a || !b || a.id === b.id || linked(a, b)) return false; lab.links.push({ id: M.uid('l'), a: a.id, b: b.id }); return true; }
function autoCable(it, notes) {
  const s = M.spec(it), gw = M.gateway(lab), nets = lab.items.filter((i) => M.role(i) === 'net' && i.id !== it.id);
  const switches = nets.filter((n) => M.spec(n).net === 'switch' && portsFree(n)).sort((a, b) => M.spec(b).speed - M.spec(a).speed);
  const wan = nets.find((n) => M.spec(n).net === 'wan');
  let peer = null;
  if (s.net === 'wan') { const g = nets.find((n) => ['firewall', 'router'].includes(M.spec(n).net) && !lab.links.some((l) => [l.a, l.b].includes(n.id) && M.spec(item(l.a === n.id ? l.b : l.a)).net === 'wan')); peer = g; }
  else if (s.net === 'router' || s.net === 'firewall') {
    if (wan && !lab.links.some((l) => [l.a, l.b].includes(wan.id))) { cable(it, wan); notes.push(`cabled to ${wan.name}`); }
    peer = switches[0];
  } else if (s.net === 'switch') peer = gw && gw.id !== it.id && portsFree(gw) ? gw : switches[0];
  else peer = switches[0] || (gw && portsFree(gw) ? gw : null);
  if (peer && cable(it, peer)) notes.push(`cabled to ${peer.name}`);
  if (!it.xy) {
    const p = lab.links.filter((l) => [l.a, l.b].includes(it.id)).map((l) => item(l.a === it.id ? l.b : l.a)).find((x) => x?.xy);
    it.xy = p ? [Math.max(70, Math.min(930, p.xy[0] + Math.round((Math.random() - 0.5) * 300))), Math.min(560, p.xy[1] + 110)] : [500, 300];
  }
}
function pickUps(it) {
  const est = M.power(lab, it).est;
  return lab.items.filter((u) => M.role(u) === 'ups' && u.id !== it.id).find((u) => M.upsLoad(lab, u) + est <= (M.spec(u).watts || 0));
}
function storageFor(it) {
  const r = M.root(lab, it), pools = lab.items.filter((i) => M.role(i) === 'pool');
  return pools.find((p) => r && p.on === r.id) || lab.items.find((i) => M.role(i) === 'storage') || pools[0] || null;
}
function preferParent(list, r) {
  const rank = (p) => { const pr = M.role(p); if (r === 'svc') return pr === 'rt' ? 0 : pr === 'lxc' || pr === 'vm' ? 1 : 2; if (r === 'rt') return pr === 'vm' ? 0 : pr === 'lxc' ? 1 : 2; if (r === 'hv') return M.kids(lab, p.id).length; return 0; };
  return [...list].sort((a, b) => rank(a) - rank(b))[0];
}
function dropCheck(type, onId) {
  const tmp = M.makeItem(lab, type, { id: '__tmp' }), p = item(onId);
  return M.parentsFor(lab, tmp).some((x) => x.id === onId) ? '' : M.whyNot(lab, tmp, p);
}
function addItem(type, target = {}) {
  const c = CATALOG[type], r = c.role;
  if (target.on) { const why = dropCheck(type, target.on); if (why) { toast(why, { icon: '⛔' }); return; } }
  if (target.rack && !fits(target.rack, target.u, c.ru || 1)) { toast('That slot is taken.', { icon: '⛔' }); return; }
  const it = M.makeItem(lab, type), notes = [];
  change(() => {
    lab.items.push(it);
    if (M.isPhys(it) && r !== 'rack') {
      if (target.rack) { it.rack = target.rack; it.u = target.u; }
      else if (!c.desk && !target.shelf) { const spot = firstFree(c.ru || 1); if (spot) { Object.assign(it, spot); notes.push(`racked in ${item(spot.rack).name} at U${spot.u}`); } else if (lab.items.some((i) => M.role(i) === 'rack')) notes.push(`no ${c.ru || 1}U gap in your racks, so it’s on the shelf`); }
      if (target.xy) it.xy = target.xy;
      if (r === 'host' || r === 'storage') it.vlan = (lab.vlans.find((v) => /server/i.test(v.name)) || lab.vlans[0])?.id ?? null;
      if (M.isNetNode(it)) autoCable(it, notes);
      if (r !== 'ups' && (c.w?.[0] ?? 0) > 0 && c.net !== 'wan') { const u = pickUps(it); if (u) { it.ups = u.id; notes.push(`plugged into ${u.name}`); } }
    } else if (!M.isPhys(it)) {
      const parents = M.parentsFor(lab, it);
      const p = (target.on && item(target.on)) || (sel?.kind === 'item' && parents.find((x) => x.id === sel.id)) || preferParent(parents, r);
      if (p) { it.on = p.id; notes.push(`on ${p.name}`); } else notes.push('unplaced until there’s something to run it on');
      if (r === 'vm' || r === 'lxc') it.vlan = p ? M.vlanOf(lab, p) : null;
      if (c.needs === 'storage') { const s = storageFor(it); if (s) { it.deps = [s.id]; notes.push(`storing data on ${s.name}`); } }
    }
    sel = { kind: 'item', id: it.id };
  });
  toast(`Added ${it.name}${notes.length ? `: ${notes.join(', ')}` : ''}.`, { icon: c.icon, ms: 4200 });
}
function removeItem(id) {
  const gone = new Set([id]);
  for (let grew = true; grew;) { grew = false; for (const i of lab.items) if (i.on && gone.has(i.on) && !gone.has(i.id)) { gone.add(i.id); grew = true; } }
  const it = item(id);
  change(() => {
    lab.items = lab.items.filter((i) => !gone.has(i.id));
    lab.links = lab.links.filter((l) => !gone.has(l.a) && !gone.has(l.b));
    for (const i of lab.items) { if (gone.has(i.ups)) i.ups = null; if (gone.has(i.rack)) { i.rack = null; i.u = null; } i.deps = (i.deps || []).filter((d) => !gone.has(d)); }
    sel = null;
  });
  toast(`Deleted ${it.name}${gone.size > 1 ? ` and ${gone.size - 1} thing${gone.size > 2 ? 's' : ''} on it` : ''}. Ctrl+Z brings ${gone.size > 1 ? 'them' : 'it'} back.`, { icon: '🗑' });
}
function duplicate(id) {
  const src = item(id), copy = { ...JSON.parse(JSON.stringify(src)), id: M.uid(), name: `${src.name} copy` };
  change(() => {
    if (copy.rack) { const s = firstFree(M.spec(copy).ru || 1); Object.assign(copy, s || { rack: null, u: null }); }
    if (copy.xy) copy.xy = [Math.min(930, copy.xy[0] + 40), Math.min(560, copy.xy[1] + 40)];
    lab.items.push(copy);
    if (M.isNetNode(copy)) { const peer = lab.links.find((l) => l.a === id || l.b === id); const p = peer && item(peer.a === id ? peer.b : peer.a); if (p && portsFree(p)) cable(copy, p); }
    sel = { kind: 'item', id: copy.id };
  });
}

// ── rendering
function render() {
  ev = M.evaluate(lab, sim);
  $('#lab-name').value = lab.name;
  $('#b-undo').disabled = !hist.length; $('#b-redo').disabled = !fut.length;
  const t = M.totals(lab);
  $('#sum').textContent = `${lab.items.filter(M.isRackable).length} devices · ${W(t.est)} · ${money(t.perMonth, 2)}/mo · ${money(t.cost)} hardware`;
  const on = M.simActive(sim);
  $('#simbar').hidden = !on || view === 'sim';
  if (on) $('#simbar-t').textContent = `💥 Simulating: ${M.narrate(lab, sim, ev).split('. ')[0]}.`;
  renderView(); renderInsp(); renderFindings();
}
function renderView() {
  ({ rack: renderRack, net: renderNet, virt: renderVirt, mon: renderMon, sim: renderSim })[view]();
}

// ── library
const openCats = new Set(['compute', 'services']);
function libSpec(x) {
  switch (x.role) {
    case 'host': return `${x.cpu} cores · ${x.ram} GB · ${x.w[0]}–${x.w[1]} W`;
    case 'net': return x.net === 'wan' ? 'the internet' : `${x.nics} port${x.nics > 1 ? 's' : ''} · ${x.speed}G`;
    case 'storage': return `${x.bays} × ${x.diskTB} TB · ${RAID[x.raid].name.split(' ')[0]}`;
    case 'pool': return `${x.bays} × ${x.diskTB} TB in a host`;
    case 'vm': case 'lxc': return `${x.vcpu} vCPU · ${x.ram} GB`;
    case 'svc': return `${x.ram} GB RAM${x.port ? ` · :${x.port}` : ''}`;
    case 'rack': return `${x.units}U`;
    case 'ups': return `${x.watts} W · ${x.wh} Wh`;
    case 'hv': return 'goes on a host';
    case 'rt': return 'goes on a VM, LXC or host';
    default: return `${x.ru}U`;
  }
}
function renderLib() {
  const q = $('#lib-q').value.trim().toLowerCase();
  put($('#lib'), CATS.map((c) => {
    const list = Object.entries(CATALOG).filter(([, x]) => x.cat === c.id && (!q || `${x.name} ${x.desc} ${c.name}`.toLowerCase().includes(q)));
    if (!list.length) return '';
    return html`<details class="lib-cat" data-cat="${c.id}" ${raw(q || openCats.has(c.id) ? 'open' : '')}><summary>${c.icon} ${c.name} <span class="muted small">${list.length}</span></summary>
      ${list.map(([id, x]) => html`<div class="lib-item" draggable="true" data-type="${id}" title="${x.desc}"><span class="li-ic" aria-hidden="true">${x.icon}</span><span class="li-t">${x.name}<small>${libSpec(x)}</small></span><button type="button" class="li-add" data-add="${id}" aria-label="Add ${x.name}">+</button></div>`)}</details>`;
  }));
}
$('#lib-q').addEventListener('input', renderLib);
$('#lib').addEventListener('toggle', (e) => { const c = e.target.dataset?.cat; if (c && !$('#lib-q').value) e.target.open ? openCats.add(c) : openCats.delete(c); }, true);
$('#lib').addEventListener('click', (e) => { const b = e.target.closest('[data-add]'); if (b) addItem(b.dataset.add); });
document.addEventListener('dragstart', (e) => {
  const t = e.target.closest?.('[data-type]'), c = e.target.closest?.('[data-drag]');
  if (t) dragging = { type: t.dataset.type }; else if (c) dragging = { id: c.dataset.drag }; else return;
  e.dataTransfer.setData('text/plain', t ? CATALOG[t.dataset.type].name : item(c.dataset.drag)?.name ?? '');
  e.dataTransfer.effectAllowed = 'copyMove';
});
document.addEventListener('dragend', () => { dragging = null; clearGhost(); $$('.drop-ok,.drop-bad').forEach((x) => x.classList.remove('drop-ok', 'drop-bad')); });

// ── rack view
const UH = 24, RW = 250, RX = 34, GAP = 96, TOP = 46;
function rackGeom() {
  const racks = lab.items.filter((i) => M.role(i) === 'rack'), maxU = Math.max(12, ...racks.map((r) => M.spec(r).units));
  return { racks, maxU, w: 24 + racks.length * (RX + RW + GAP), h: TOP + maxU * UH + 56, x0: (i) => 24 + i * (RX + RW + GAP) };
}
function drawRack(s, { exp = false, evx = ev } = {}) {
  const g = rackGeom();
  s.replaceChildren();
  s.setAttribute('viewBox', `0 0 ${Math.max(g.w, 300)} ${g.h}`);
  if (!exp) s.style.width = `${Math.max(g.w, 300)}px`;
  const st = (id) => evx?.st.get(id)?.s ?? 'up';
  g.racks.forEach((r, i) => {
    const units = M.spec(r).units, x = g.x0(i) + RX, y0 = TOP + (g.maxU - units) * UH;
    const rg = svg('g', { class: `rk ${!exp && sel?.id === r.id ? 'sel' : ''}` }, s);
    const name = svg('text', { x: x + RW / 2, y: y0 - 16, 'text-anchor': 'middle', class: 'rk-name', 'data-id': r.id, tabindex: exp ? -1 : 0, role: 'button' }, rg);
    name.textContent = `${r.name} · ${units}U`;
    svg('rect', { x: x - 10, y: y0 - 6, width: RW + 20, height: units * UH + 12, rx: 6, class: 'rk-frame' }, rg);
    svg('rect', { x, y: y0, width: RW, height: units * UH, class: 'rk-bay' }, rg);
    for (let u = 1; u <= units; u++) {
      const y = y0 + (units - u) * UH;
      svg('line', { x1: x, x2: x + RW, y1: y, y2: y, class: 'rk-u' }, rg);
      svg('text', { x: x - 16, y: y + 14, 'text-anchor': 'end', class: 'rk-num' }, rg).textContent = u;
    }
    const inRack = lab.items.filter((d) => d.rack === r.id);
    let w = 0, used = 0;
    for (const d of inRack) {
      const sp = M.spec(d), ru = sp.ru || 1, y = y0 + (units - (d.u + ru - 1)) * UH, p = M.power(lab, d);
      w += p.est; used += ru;
      const dg = svg('g', { class: `dev cat-${sp.cat} st-${st(d.id)} ${!exp && sel?.id === d.id ? 'sel' : ''}`, 'data-id': d.id, tabindex: exp ? -1 : 0, role: 'button', 'aria-label': `${d.name}, U${d.u}${ru > 1 ? ` to ${d.u + ru - 1}` : ''}, ${stOf(d.id).s}` }, s);
      svg('rect', { x: x + 2, y: y + 1.5, width: RW - 4, height: ru * UH - 3, rx: 3, class: 'dev-body' }, dg);
      svg('rect', { x: x + 2, y: y + 1.5, width: 5, height: ru * UH - 3, class: 'dev-ear' }, dg);
      svg('circle', { cx: x + RW - 12, cy: y + ru * UH / 2, r: 3.2, class: 'led' }, dg);
      svg('text', { x: x + 14, y: y + ru * UH / 2 + 4.5, class: 'dev-t' }, dg).textContent = `${sp.icon} ${short(d.name, ru > 1 ? 24 : 22)}`;
      if (p.est >= 1) svg('text', { x: x + RW - 22, y: y + ru * UH / 2 + 4, 'text-anchor': 'end', class: 'dev-w' }, dg).textContent = W(p.est);
    }
    const peak = inRack.reduce((a, d) => a + M.power(lab, d).peak, 0);
    svg('text', { x: x + RW / 2, y: y0 + units * UH + 26, 'text-anchor': 'middle', class: 'rk-foot' }, rg).textContent = `${used}/${units}U used · ${W(w)} (peak ${W(peak)})`;
  });
  if (!g.racks.length) svg('text', { x: 150, y: 60, 'text-anchor': 'middle', class: 'rk-foot' }, s).textContent = 'No rack';
}
const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
function renderRack() {
  const s = $('#rack'), racks = lab.items.filter((i) => M.role(i) === 'rack');
  s.parentElement.classList.toggle('empty', !racks.length);
  drawRack(s);
  if (!racks.length) put($('#rack').parentElement.querySelector('.empty-msg') || $('#rack').parentElement.appendChild(Object.assign(document.createElement('div'), { className: 'empty-msg' })), html`<p>No rack yet.</p><button type="button" class="btn btn-sm" data-add="rack-12">＋ 12U wall rack</button> <button type="button" class="btn btn-sm" data-add="rack-25">＋ 25U open-frame rack</button><p class="small muted">Or skip the rack: desk-sized gear lives on the shelf below.</p>`);
  else $('#rack').parentElement.querySelector('.empty-msg')?.remove();
  const shelf = lab.items.filter((i) => M.isRackable(i) && !i.rack);
  put($('#shelf'), shelf.length ? shelf.map((d) => html`<button type="button" class="shelf-chip ${stCls(d.id)} ${sel?.id === d.id ? 'sel' : ''}" draggable="true" data-drag="${d.id}" data-id="${d.id}"><span aria-hidden="true">${icon(d)}</span> ${d.name} <small>${M.spec(d).ru || 1}U${M.power(lab, d).est >= 1 ? ` · ${W(M.power(lab, d).est)}` : ''}</small></button>`) : html`<p class="small muted">Nothing on the shelf. Mini PCs, Pis, modems and other desk gear land here; drag one into a rack slot to rack it.</p>`);
}
$('.rackwrap').addEventListener('click', (e) => { const b = e.target.closest('[data-add]'); if (b) addItem(b.dataset.add); });
const toSvgPt = (s, e) => { const pt = s.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(s.getScreenCTM().inverse()); };
function rackSlotAt(p, ru) {
  const g = rackGeom();
  for (const [i, r] of g.racks.entries()) {
    const units = M.spec(r).units, x = g.x0(i) + RX, y0 = TOP + (g.maxU - units) * UH;
    if (p.x < x - 20 || p.x > x + RW + 20) continue;
    const top = units - Math.floor((p.y - y0) / UH);
    return { rack: r.id, u: Math.max(1, Math.min(units - ru + 1, top - ru + 1)), x, y0, units };
  }
  return null;
}
let ghost = null;
function showGhost(slot, ru, ok) {
  clearGhost();
  if (!slot) return;
  ghost = svg('rect', { x: slot.x + 1, y: slot.y0 + (slot.units - (slot.u + ru - 1)) * UH + 1, width: RW - 2, height: ru * UH - 2, rx: 3, class: `ghost ${ok ? 'ok' : 'bad'}` }, $('#rack'));
}
function clearGhost() { ghost?.remove(); ghost = null; }
const dragRu = () => (dragging?.type ? CATALOG[dragging.type].ru : M.spec(item(dragging?.id) || {}).ru) || 1;
const rackable = () => (dragging?.type ? ['host', 'net', 'storage', 'ups', 'passive'].includes(CATALOG[dragging.type].role) : M.isRackable(item(dragging?.id) || {}));
$('#rack').addEventListener('dragover', (e) => {
  if (!dragging || !rackable()) return;
  e.preventDefault();
  const ru = dragRu(), slot = rackSlotAt(toSvgPt($('#rack'), e), ru);
  showGhost(slot, ru, slot && fits(slot.rack, slot.u, ru, dragging.id));
});
$('#rack').addEventListener('dragleave', clearGhost);
$('#rack').addEventListener('drop', (e) => {
  e.preventDefault(); clearGhost();
  if (!dragging) return;
  const ru = dragRu(), slot = rackSlotAt(toSvgPt($('#rack'), e), ru);
  if (!slot) return;
  if (dragging.type && M.role({ type: dragging.type }) === 'rack') return;
  if (dragging.type) addItem(dragging.type, { rack: slot.rack, u: slot.u });
  else if (fits(slot.rack, slot.u, ru, dragging.id)) { const id = dragging.id; change(() => { Object.assign(item(id), { rack: slot.rack, u: slot.u }); sel = { kind: 'item', id }; }); }
  else toast('That slot is taken.', { icon: '⛔' });
});
// shelf accepts library parts (and is where unracked gear lives)
$('#shelf').addEventListener('dragover', (e) => { if (dragging?.type && rackable()) e.preventDefault(); });
$('#shelf').addEventListener('drop', (e) => { e.preventDefault(); if (dragging?.type) addItem(dragging.type, { shelf: true }); });
// moving racked gear with the pointer
let rdrag = null;
$('#rack').addEventListener('pointerdown', (e) => {
  const g = e.target.closest('[data-id]'); if (!g) { sel = null; render(); return; }
  const it = item(g.dataset.id); sel = { kind: 'item', id: it.id };
  if (M.role(it) !== 'rack') { rdrag = { id: it.id, ru: M.spec(it).ru || 1, moved: false, slot: null }; $('#rack').setPointerCapture(e.pointerId); }
  renderInsp(); $$('#rack .sel').forEach((x) => x.classList.remove('sel')); g.closest('.dev,.rk')?.classList.add('sel');
});
$('#rack').addEventListener('pointermove', (e) => {
  if (!rdrag) return;
  const slot = rackSlotAt(toSvgPt($('#rack'), e), rdrag.ru), it = item(rdrag.id);
  if (!slot || (slot.rack === it.rack && slot.u === it.u)) { clearGhost(); rdrag.slot = null; return; }
  rdrag.moved = true; rdrag.slot = slot;
  showGhost(slot, rdrag.ru, fits(slot.rack, slot.u, rdrag.ru, rdrag.id));
});
const endRack = () => {
  if (!rdrag) return;
  const { id, slot, ru } = rdrag; rdrag = null; clearGhost();
  if (slot && fits(slot.rack, slot.u, ru, id)) change(() => Object.assign(item(id), { rack: slot.rack, u: slot.u }));
  else render();
};
$('#rack').addEventListener('pointerup', endRack);
$('#rack').addEventListener('pointercancel', () => { rdrag = null; clearGhost(); });
$('#rack').addEventListener('keydown', (e) => {
  const g = e.target.closest('[data-id]'); if (!g) return;
  const it = item(g.dataset.id);
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = { kind: 'item', id: it.id }; render(); refocus('#rack', it.id); }
  const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (d && it.rack) { e.preventDefault(); const ru = M.spec(it).ru || 1; if (fits(it.rack, it.u + d, ru, it.id)) { change(() => { it.u += d; sel = { kind: 'item', id: it.id }; }); refocus('#rack', it.id); } }
});
const refocus = (root, id) => $(`${root} [data-id="${CSS.escape(id)}"]`)?.focus();
$('#shelf').addEventListener('click', (e) => { const c = e.target.closest('[data-id]'); if (c) { sel = { kind: 'item', id: c.dataset.id }; render(); } });

// ── network view
const NW = 172, NH = 56;
let netH = 600;
function drawNet(s, { exp = false, evx = ev } = {}) {
  s.replaceChildren();
  const nodes = lab.items.filter(M.isNetNode);
  if (nodes.some((n) => !n.xy)) M.autoLayout(lab);
  netH = Math.max(600, ...nodes.map((n) => n.xy[1] + NH / 2 + 30));
  s.setAttribute('viewBox', `0 0 1000 ${netH}`);
  const ip = M.ipPlan(lab), st = (id) => evx?.st.get(id)?.s ?? 'up', showT = !exp && $('#c-traffic').checked;
  const gw = M.gateway(lab);
  const vcol = (id) => M.VLAN_COLORS[Math.max(0, lab.vlans.findIndex((v) => v.id === id)) % M.VLAN_COLORS.length];
  for (const l of lab.links) {
    const a = item(l.a), b = item(l.b);
    if (!a?.xy || !b?.xy) continue;
    const sp = M.linkSpeed(lab, l), info = evx?.links.get(l.id), dead = st(a.id) === 'down' || st(b.id) === 'down';
    const hot = info && info.util > 1 ? 'hot' : info && info.util > 0.7 ? 'warm' : '';
    const g = svg('g', { class: `ln ${dead ? 'dead' : ''} ${hot} ${!exp && sel?.id === l.id ? 'sel' : ''}`, 'data-link': l.id }, s);
    svg('line', { x1: a.xy[0], y1: a.xy[1], x2: b.xy[0], y2: b.xy[1], class: 'ln-hit' }, g);
    svg('line', { x1: a.xy[0], y1: a.xy[1], x2: b.xy[0], y2: b.xy[1], class: 'ln-line', 'stroke-width': sp >= 10 ? 5 : sp >= 2.5 ? 3.2 : 2 }, g);
    const mx = (a.xy[0] + b.xy[0]) / 2, my = (a.xy[1] + b.xy[1]) / 2;
    const txt = showT && info ? `${Math.round(info.util * 100)}% of ${sp}G` : `${sp}G`;
    svg('rect', { x: mx - txt.length * 4 - 6, y: my - 10, width: txt.length * 8 + 12, height: 20, rx: 8, class: 'ln-tag' }, g);
    svg('text', { x: mx, y: my + 4.5, 'text-anchor': 'middle', class: 'ln-t' }, g).textContent = txt;
  }
  for (const n of nodes) {
    const sp = M.spec(n), [x, y] = n.xy, r = M.role(n);
    const g = svg('g', { class: `nd role-${r} net-${sp.net || ''} st-${st(n.id)} ${!exp && sel?.id === n.id ? 'sel' : ''} ${!exp && cableFrom === n.id ? 'from' : ''}`, 'data-id': n.id, tabindex: exp ? -1 : 0, role: 'button', 'aria-label': `${n.name}${ip.get(n.id) ? `, ${ip.get(n.id)}` : ''}, ${st(n.id)}` }, s);
    svg('rect', { x: x - NW / 2, y: y - NH / 2, width: NW, height: NH, rx: r === 'net' ? 23 : 8, class: 'nd-body' }, g);
    if (r !== 'net') svg('rect', { x: x - NW / 2, y: y - NH / 2, width: 6, height: NH, rx: 2, fill: vcol(n.vlan ?? lab.vlans[0]?.id), class: 'nd-vlan' }, g);
    svg('text', { x: x - NW / 2 + 16, y: y - 4, class: 'nd-t' }, g).textContent = `${sp.icon} ${short(n.name, 17)}`;
    const sub = sp.net === 'wan' ? 'internet' : `${ip.get(n.id) || sp.short}${n.id === gw?.id ? ' · gateway' : ''}`;
    svg('text', { x: x - NW / 2 + 16, y: y + 17, class: 'nd-s' }, g).textContent = sub;
    const vk = M.kids(lab, n.id).length;
    if (vk && !exp) svg('text', { x: x + NW / 2 - 8, y: y - NH / 2 + 13, 'text-anchor': 'end', class: 'nd-s' }, g).textContent = `${countTree(n.id)}▾`;
  }
  if (!nodes.length) svg('text', { x: 500, y: 300, 'text-anchor': 'middle', class: 'rk-foot' }, s).textContent = 'No network gear or hosts yet. Drag a router, a switch and a server in here.';
}
const countTree = (id) => M.kids(lab, id).reduce((a, k) => a + 1 + countTree(k.id), 0);
function renderNet() {
  drawNet($('#net'));
  $('#b-cable').setAttribute('aria-pressed', cabling);
  $('#net-hint').textContent = cabling ? (cableFrom ? `From ${item(cableFrom)?.name}: click where the cable goes. Esc cancels.` : 'Click the first device.') : '';
  const used = (v) => lab.items.filter((i) => (M.isNetNode(i) || ['vm', 'lxc'].includes(M.role(i))) && (i.vlan ?? lab.vlans[0].id) === v.id).length;
  put($('#vlans'), html`<h3 class="mono">${T('vlan', 'VLANs')} <span class="small muted">the first is where your phones and laptops live</span></h3>
    <table class="vt"><thead><tr><th></th><th>ID</th><th>Name</th><th>${T('subnet', 'Subnet')}</th><th>Devices</th><th></th></tr></thead><tbody>
    ${lab.vlans.map((v, i) => html`<tr><td><i class="sw" style="${raw(`background:${M.VLAN_COLORS[i % M.VLAN_COLORS.length]}`)}"></i></td>
      <td><input class="t" type="number" min="1" max="4094" value="${v.id}" data-vlan="${i}" data-k="id" aria-label="VLAN ID"></td>
      <td><input class="t" value="${v.name}" data-vlan="${i}" data-k="name" aria-label="VLAN name" maxlength="40"></td>
      <td><input class="t" value="${v.subnet}" data-vlan="${i}" data-k="subnet" aria-label="Subnet" maxlength="20"></td>
      <td class="mono small">${used(v)}</td>
      <td>${lab.vlans.length > 1 ? html`<button type="button" class="btn btn-sm" data-vdel="${i}" aria-label="Remove VLAN ${v.id}">✕</button>` : ''}</td></tr>`)}
    </tbody></table><button type="button" class="btn btn-sm" id="b-vadd">＋ Add VLAN</button>`);
}
$('#vlans').addEventListener('change', (e) => {
  const i = e.target.dataset.vlan; if (i == null) return;
  const v = lab.vlans[+i], k = e.target.dataset.k, val = k === 'id' ? Math.round(+e.target.value) : e.target.value.trim();
  if (k === 'id' && (!(val >= 1 && val <= 4094) || lab.vlans.some((x, j) => j !== +i && x.id === val))) { toast('VLAN IDs run 1–4094 and must be unique.', { icon: '⛔' }); render(); return; }
  change(() => { if (k === 'id') for (const it of lab.items) if (it.vlan === v.id) it.vlan = val; v[k] = val; });
});
$('#vlans').addEventListener('click', (e) => {
  if (e.target.id === 'b-vadd') { const id = Math.max(...lab.vlans.map((v) => v.id)) + 10; change(() => lab.vlans.push({ id, name: `VLAN ${id}`, subnet: `10.0.${id % 256}.0/24` })); }
  const d = e.target.closest('[data-vdel]');
  if (d) { const v = lab.vlans[+d.dataset.vdel]; change(() => { lab.vlans.splice(+d.dataset.vdel, 1); for (const it of lab.items) if (it.vlan === v.id) it.vlan = lab.vlans[0].id; }); }
});
$('#b-layout').addEventListener('click', () => change(() => M.autoLayout(lab)));
$('#c-traffic').addEventListener('change', renderNet);
$('#b-cable').addEventListener('click', () => { cabling = !cabling; cableFrom = null; renderNet(); });
let ndrag = null;
$('#net').addEventListener('pointerdown', (e) => {
  const n = e.target.closest('[data-id]'), l = e.target.closest('[data-link]');
  if (n && cabling) {
    if (!cableFrom) { cableFrom = n.dataset.id; renderNet(); return; }
    const a = item(cableFrom), b = item(n.dataset.id);
    if (a.id !== b.id) {
      if (linked(a, b)) toast('Those two are already cabled.', { icon: '⛔' });
      else { change(() => { cable(a, b); sel = { kind: 'link', id: lab.links.at(-1).id }; }); if (!portsFree(a) || !portsFree(b)) { /* over capacity shows in findings */ } }
    }
    cabling = false; cableFrom = null; render(); return;
  }
  if (n) { const it = item(n.dataset.id), p = toSvgPt($('#net'), e); ndrag = { id: it.id, dx: it.xy[0] - p.x, dy: it.xy[1] - p.y, before: JSON.stringify(lab), moved: false }; sel = { kind: 'item', id: it.id }; $('#net').setPointerCapture(e.pointerId); }
  else if (l) sel = { kind: 'link', id: l.dataset.link };
  else sel = null;
  renderNet(); renderInsp();
});
$('#net').addEventListener('pointermove', (e) => {
  if (!ndrag) return;
  const p = toSvgPt($('#net'), e), it = item(ndrag.id);
  it.xy = [Math.round(Math.max(NW / 2, Math.min(1000 - NW / 2, p.x + ndrag.dx))), Math.round(Math.max(NH / 2, Math.min(netH - NH / 2, p.y + ndrag.dy)))];
  ndrag.moved = true; drawNet($('#net'));
});
$('#net').addEventListener('pointerup', () => { if (ndrag?.moved) pushHistory(ndrag.before); ndrag = null; render(); });
$('#net').addEventListener('pointercancel', () => { ndrag = null; });
$('#net').addEventListener('keydown', (e) => {
  const g = e.target.closest('[data-id]'); if (!g) return;
  const it = item(g.dataset.id), step = e.shiftKey ? 40 : 10, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (mv) { e.preventDefault(); change(() => { it.xy = [it.xy[0] + mv[0], it.xy[1] + mv[1]]; sel = { kind: 'item', id: it.id }; }); refocus('#net', it.id); }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = { kind: 'item', id: it.id }; render(); refocus('#net', it.id); }
});
$('#net').addEventListener('dragover', (e) => { if (dragging?.type && ['host', 'net', 'storage'].includes(CATALOG[dragging.type].role)) e.preventDefault(); });
$('#net').addEventListener('drop', (e) => { e.preventDefault(); if (!dragging?.type) return; const p = toSvgPt($('#net'), e); addItem(dragging.type, { xy: [Math.round(p.x), Math.round(p.y)] }); });

// ── virtual view
function bar(label, used, cap, unit, extra = '') {
  const pct = cap ? used / cap : 0, cls = pct > 1 ? 'bad' : pct > 0.85 ? 'warn' : '';
  return html`<div class="hlbar ${cls}"><div class="hlbar-l small"><span>${label}</span><span class="mono">${num(used)} / ${num(cap)} ${unit}${extra}</span></div><div class="hlbar-t"><span style="${raw(`width:${Math.min(100, pct * 100).toFixed(1)}%`)}"></span></div></div>`;
}
function hostBars(h) {
  const c = M.capacity(lab, h), u = M.usage(lab, h), l = M.load(lab, h);
  const vm = ['vm', 'lxc'].includes(M.role(h));
  return html`${bar(vm ? 'vCPU' : 'CPU allocated', u.cpu, c.cpu, vm ? 'vCPU' : 'cores', u.cpu > c.cpu && !vm ? ` (${(u.cpu / c.cpu).toFixed(1)}:1)` : '')}
    ${bar('Est. CPU busy', l, c.cpu, 'cores')}${bar('RAM', u.ram, c.ram, 'GB')}${bar('Disk', u.disk / (vm ? 1 : 1000), c.disk / (vm ? 1 : 1000), vm ? 'GB' : 'TB')}`;
}
function chip(it) {
  const s = M.spec(it), r = M.role(it), k = M.kids(lab, it.id), st = stOf(it.id);
  const meta = r === 'vm' || r === 'lxc' ? `${s.vcpu} vCPU · ${s.ram} GB${it.ha ? ' · HA' : ''}` : r === 'svc' ? `${s.ram} GB${(it.deps || []).length ? ` · needs ${it.deps.map((d) => item(d)?.name).join(', ')}` : ''}` : r === 'pool' ? `${M.usableTB(s).toFixed(1)} TB ${RAID[s.raid].name.split(' ')[0]}` : CATALOG[it.type].name;
  const host = r !== 'svc' && r !== 'pool';
  return html`<li><div class="vchip role-${r} st-${st.s} ${sel?.id === it.id ? 'sel' : ''}" draggable="true" data-drag="${it.id}" data-id="${it.id}" ${raw(host ? `data-drop="${it.id}"` : '')} tabindex="0" role="button" aria-label="${it.name}, ${CATALOG[it.type].name}, ${st.s}">
    <span aria-hidden="true">${s.icon}</span><b>${it.name}</b><small>${meta}</small>${st.s !== 'up' ? html`<em class="why">${st.why}</em>` : ''}</div>
    ${k.length ? html`<ul class="vtree">${k.map(chip)}</ul>` : ''}</li>`;
}
function renderVirt() {
  const hosts = lab.items.filter(M.appHost), ip = M.ipPlan(lab), unplaced = lab.items.filter((i) => !M.isPhys(i) && !i.on);
  put($('#virt'), html`${hosts.length ? '' : html`<p class="muted">No hosts yet. Add a server, mini PC, Pi or NAS from the library first.</p>`}
    <div class="vhosts">${hosts.map((h) => { const k = M.kids(lab, h.id), st = stOf(h.id); return html`<section class="vhost ${stCls(h.id)} ${sel?.id === h.id ? 'sel' : ''}" data-drop="${h.id}">
      <header data-id="${h.id}" tabindex="0" role="button"><span aria-hidden="true">${icon(h)}</span><b>${h.name}</b><small class="mono">${CATALOG[h.type].name}${ip.get(h.id) ? ` · ${ip.get(h.id)}` : ''}</small>${st.s !== 'up' ? html`<em class="why">${st.why}</em>` : ''}</header>
      ${hostBars(h)}
      ${k.length ? html`<ul class="vtree top">${k.map(chip)}</ul>` : html`<p class="small muted drop-hint">Bare metal. Drop Proxmox here for VMs, or Docker and services to run them directly.</p>`}
    </section>`; })}</div>
    ${unplaced.length ? html`<section class="vhost unplaced"><header><b>Unplaced</b><small class="muted">drag onto a host</small></header><ul class="vtree top">${unplaced.map(chip)}</ul></section>` : ''}`);
}
const virt = $('#virt');
virt.addEventListener('dragover', (e) => {
  const t = e.target.closest('[data-drop]'); if (!t || !dragging) return;
  const ok = dragging.type ? !dropCheck(dragging.type, t.dataset.drop) : M.parentsFor(lab, item(dragging.id)).some((p) => p.id === t.dataset.drop);
  $$('.drop-ok,.drop-bad', virt).forEach((x) => x !== t && x.classList.remove('drop-ok', 'drop-bad'));
  t.classList.toggle('drop-ok', ok); t.classList.toggle('drop-bad', !ok);
  if (ok) e.preventDefault();
});
virt.addEventListener('drop', (e) => {
  e.preventDefault();
  const t = e.target.closest('[data-drop]'); if (!t || !dragging) return;
  if (dragging.type) addItem(dragging.type, { on: t.dataset.drop });
  else { const it = item(dragging.id), p = item(t.dataset.drop); if (it.on !== p.id) change(() => { it.on = p.id; if (['vm', 'lxc'].includes(M.role(it)) && !it.vlan) it.vlan = M.vlanOf(lab, p); sel = { kind: 'item', id: it.id }; }); }
});
virt.addEventListener('click', (e) => { const c = e.target.closest('[data-id]'); if (c) { sel = { kind: 'item', id: c.dataset.id }; render(); } });
virt.addEventListener('keydown', (e) => { const c = e.target.closest('[data-id]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); sel = { kind: 'item', id: c.dataset.id }; render(); refocus('#virt', c.dataset.id); } });

// ── power and capacity
function renderMon() {
  const basis = lab.basis || 'est', t = M.totals(lab, basis), hours = lab.hours ?? 24;
  const ups = lab.items.filter((i) => M.role(i) === 'ups');
  const devs = lab.items.filter((i) => M.isRackable(i)).map((d) => ({ d, p: M.power(lab, d) })).sort((a, b) => b.p.est - a.p.est);
  const mo = (w) => (w * hours * 365) / 12 / 1000 * lab.rate;
  const hosts = lab.items.filter((i) => M.capacity(lab, i) && M.isPhys(i)), base = M.evaluate(lab);
  put($('#mon'), html`
    <div class="tiles">
      <div class="tile"><small>Monthly electricity</small><b>${money(t.perMonth, 2)}</b></div>
      <div class="tile"><small>Annual electricity</small><b>${money(t.perYear, 2)}</b></div>
      <div class="tile"><small>${basis === 'idle' ? 'Idle' : basis === 'peak' ? 'Peak' : 'Average'} power draw</small><b>${W(t.w)}</b></div>
      <div class="tile"><small>Electricity rate</small><b>${money(lab.rate, 2)}/kWh</b></div>
      <div class="tile"><small>${T('btu', 'Heat output')}</small><b>${Math.round(t.btu).toLocaleString('en-US')} BTU/h</b></div>
      <div class="tile"><small>Hardware cost</small><b>${money(t.cost)}</b></div>
    </div>
    <div class="row calc">
      <label class="f">Rate ($/kWh) <input class="t" type="number" step="0.01" min="0" max="2" id="m-rate" value="${lab.rate}"></label>
      <label class="f">Hours a day <input class="t" type="number" step="1" min="1" max="24" id="m-hours" value="${hours}"></label>
      <label class="f">Draw to assume <select class="t" id="m-basis">${[['idle', 'Idle (everything sitting there)'], ['est', 'Estimated (from your services)'], ['peak', 'Peak (everything flat out)']].map(([v, n]) => html`<option value="${v}" ${raw(v === basis ? 'selected' : '')}>${n}</option>`)}</select></label>
    </div>
    <p class="small muted">Estimated annual consumption: ${Math.round(t.kwhYear).toLocaleString('en-US')} ${T('kwh', 'kWh')}, assuming ${hours >= 24 ? 'continuous operation' : `${hours} hours a day`}. Idle ${W(t.idle)}, estimated ${W(t.est)}, peak ${W(t.peak)}. Each 10 W running all year costs about ${money(mo(10) * 12, 2)}.</p>
    ${ups.length ? html`<h3 class="mono">${T('ups', 'UPS')} runtime</h3>${ups.map((u) => { const l = M.upsLoad(lab, u), rt = M.runtime(lab, u); return html`<div class="ups-row">${bar(`${u.name}: about ${M.fmtMin(rt)} on battery`, Math.round(l), M.spec(u).watts, 'W')}</div>`; })}` : ''}
    <h3 class="mono">Every device</h3>
    <div class="tbl"><table class="dt"><thead><tr><th>Device</th><th>Idle</th><th>Peak</th><th>Est.</th><th>Busy</th><th>Per month</th><th>Bought for</th></tr></thead><tbody>
      ${devs.map(({ d, p }) => html`<tr data-id="${d.id}" class="${sel?.id === d.id ? 'sel' : ''}"><td>${icon(d)} ${d.name}</td><td class="mono">${W(p.idle)}</td><td class="mono">${W(p.peak)}</td><td class="mono">${W(p.est)}</td><td class="mono">${['host', 'storage'].includes(M.role(d)) ? `${Math.round(p.util * 100)}%` : ''}</td><td class="mono">${money(mo(p[basis] ?? p.est), 2)}</td><td class="mono">${money(M.itemCost(lab, d))}</td></tr>`)}
    </tbody></table></div>
    <h3 class="mono">Capacity</h3>
    <div class="caps-grid">${hosts.map((h) => html`<div class="box" data-id="${h.id}"><b>${icon(h)} ${h.name}</b>${hostBars(h)}</div>`)}</div>
    ${lab.links.length ? html`<h3 class="mono">Links at normal load</h3><div class="tbl"><table class="dt"><thead><tr><th>Cable</th><th>Speed</th><th>Est. traffic</th><th>Use</th></tr></thead><tbody>
      ${lab.links.map((l) => { const i = base.links.get(l.id); return html`<tr data-link="${l.id}"><td>${item(l.a)?.name} ↔ ${item(l.b)?.name}</td><td class="mono">${M.linkSpeed(lab, l)} Gb/s</td><td class="mono">${Math.round(i.load)} Mb/s</td><td class="mono ${i.util > 0.7 ? 'warn' : ''}">${Math.round(i.util * 100)}%</td></tr>`; })}
    </tbody></table></div>` : ''}`);
}
$('#mon').addEventListener('change', (e) => {
  if (e.target.id === 'm-rate') { const v = +e.target.value; if (v >= 0 && v <= 2) change(() => { lab.rate = v; }); }
  if (e.target.id === 'm-hours') { const v = Math.round(+e.target.value); if (v >= 1 && v <= 24) change(() => { lab.hours = v; }); }
  if (e.target.id === 'm-basis') change(() => { lab.basis = e.target.value; });
});
$('#mon').addEventListener('click', (e) => { const r = e.target.closest('[data-id],[data-link]'); if (r) { sel = r.dataset.id ? { kind: 'item', id: r.dataset.id } : { kind: 'link', id: r.dataset.link }; render(); } });

// ── simulate
const PILL = { up: '● Online', degraded: '◐ Degraded', down: '○ Offline' };
function renderSim() {
  const on = M.simActive(sim), opts = (list, cur) => list.map((i) => html`<option value="${i.id}" ${raw(i.id === cur ? 'selected' : '')}>${i.name}</option>`);
  const hw = lab.items.filter(M.isRackable), virt = lab.items.filter((i) => !M.isPhys(i));
  const stores = lab.items.filter((i) => ['storage', 'pool'].includes(M.role(i))), fws = lab.items.filter((i) => ['router', 'firewall'].includes(M.spec(i).net));
  const anyDown = ev.caps.some((c) => c.s === 'down'), anyDeg = ev.caps.some((c) => c.s === 'degraded') || [...ev.st.values()].some((x) => x.s !== 'up');
  const overall = anyDown ? ['down', 'Outage'] : anyDeg ? ['degraded', 'Degraded'] : ['up', 'Healthy'];
  const hurt = lab.items.filter((i) => stOf(i.id).s !== 'up' && M.role(i) !== 'rack');
  const ups = lab.items.filter((i) => M.role(i) === 'ups');
  put($('#sim'), html`
    <div class="sim-grid">
      <div class="box"><h3>Fail a component</h3>
        <div class="row"><select class="t" id="s-pick" aria-label="Component to fail"><optgroup label="Hardware">${opts(hw.filter((i) => !sim.failed.includes(i.id)))}</optgroup><optgroup label="Virtual and services">${opts(virt.filter((i) => !sim.failed.includes(i.id)))}</optgroup></select><button type="button" class="btn btn-sm" id="s-fail">💥 Fail it</button></div>
        ${sim.failed.length ? html`<div class="row failed">${sim.failed.map((id) => html`<button type="button" class="btn btn-sm" data-restore="${id}">↺ ${item(id)?.name}</button>`)}</div>` : ''}</div>
      <div class="box"><h3>Power outage</h3>
        <label class="f">Lasts <span class="mono" id="s-mins-v">${sim.power ?? lab.simMins ?? 15} min</span><input type="range" min="1" max="240" step="1" id="s-mins" value="${sim.power ?? lab.simMins ?? 15}"></label>
        <button type="button" class="btn btn-sm" id="s-power" aria-pressed="${sim.power != null}">${sim.power != null ? '🔌 Power’s back' : '⚡ Cut the power'}</button>
        <p class="small muted">${ups.length ? ups.map((u) => `${u.name}: ${M.fmtMin(M.runtime(lab, u))}`).join(' · ') : 'No UPS: everything goes dark at once.'}</p></div>
      <div class="box"><h3>Disk failure</h3>
        ${stores.length ? html`<div class="row"><select class="t" id="s-store" aria-label="Storage">${opts(stores)}</select><input class="t num-in" type="number" min="1" max="24" value="1" id="s-ndisk" aria-label="Disks to fail"><button type="button" class="btn btn-sm" id="s-disk">💽 Fail disks</button></div>
          ${Object.keys(sim.disks).length ? html`<div class="row failed">${Object.entries(sim.disks).map(([id, n]) => html`<button type="button" class="btn btn-sm" data-undisk="${id}">↺ ${n} in ${item(id)?.name}</button>`)}</div>` : ''}<p class="small muted">${T('raid', 'RAID')} decides how many it survives.</p>` : html`<p class="small muted">No NAS, SAN or pool to fail.</p>`}</div>
      <div class="box"><h3>Internet outage</h3><button type="button" class="btn btn-sm" id="s-net" aria-pressed="${sim.internet}">${sim.internet ? '🌐 Bring it back' : '🌐 Cut the internet'}</button><p class="small muted">Local services should keep working. Do they?</p></div>
      <div class="box"><h3>Firewall misconfiguration</h3>
        ${fws.length ? html`<div class="row"><select class="t" id="s-fwpick" aria-label="Router or firewall">${opts(fws, sim.fw)}</select><button type="button" class="btn btn-sm" id="s-fw" aria-pressed="${!!sim.fw}">${sim.fw ? '↺ Fix the rules' : '🧱 Break the rules'}</button></div><p class="small muted">It stops forwarding: no internet, no traffic between ${T('vlan', 'VLANs')}.</p>` : html`<p class="small muted">No router or firewall in the lab.</p>`}</div>
      <div class="box"><h3>Network congestion</h3>
        <select class="t" id="s-load" aria-label="Traffic level">${[[1, 'Normal traffic'], [3, '3× (movie night)'], [10, '10× (4K everywhere plus backups)'], [30, '30× (someone runs a torrent seedbox)']].map(([v, n]) => html`<option value="${v}" ${raw(+v === sim.load ? 'selected' : '')}>${n}</option>`)}</select>
        <p class="small muted">Services whose traffic crosses a saturated cable slow down.</p></div>
      <div class="box"><h3>Backup recovery test</h3>
        ${stores.length ? html`<div class="row"><select class="t" id="s-bpick" aria-label="Storage to lose">${opts(stores, sim.backup)}</select><button type="button" class="btn btn-sm" id="s-backup" aria-pressed="${!!sim.backup}">${sim.backup ? '↺ Undo' : '🔥 Lose it all'}</button></div><p class="small muted">Is there a copy on other hardware, and how long would a restore take?</p>` : html`<p class="small muted">No storage to lose.</p>`}</div>
    </div>
    <div class="board st-${overall[0]}">
      <div class="board-h"><b>Infrastructure ${on ? 'simulation' : 'status'}</b><span class="pill st-${overall[0]}">${overall[1]}</span>${on ? html`<button type="button" class="btn btn-sm" id="s-reset">↺ Restore everything</button>` : ''}</div>
      <p class="story">${on ? M.narrate(lab, sim, ev) : 'Everything is running normally. Break something above and watch what follows.'}</p>
      <div class="capgrid">${ev.caps.map((c) => html`<div class="cap st-${c.s}"><b>${c.name}</b><small>${c.inst.length > 1 ? `${c.up} of ${c.inst.length} running · ` : ''}${c.where.join(', ') || 'unplaced'}</small><span class="pill st-${c.s}">${PILL[c.s]}</span></div>`)}</div>
      ${hurt.length ? html`<h3 class="mono">Affected</h3><ul class="hurt">${hurt.map((i) => html`<li data-id="${i.id}" class="st-${stOf(i.id).s}"><span class="pill st-${stOf(i.id).s}">${PILL[stOf(i.id).s]}</span> ${icon(i)} <b>${i.name}</b> <span class="muted">${stOf(i.id).why}</span></li>`)}</ul>` : ''}
    </div>`);
}
const simChange = (fn) => { fn(); render(); };
$('#sim').addEventListener('click', (e) => {
  const id = e.target.id, r = e.target.closest('[data-restore]'), ud = e.target.closest('[data-undisk]'), li = e.target.closest('[data-id]');
  if (id === 's-fail') { const v = $('#s-pick').value; if (v) simChange(() => sim.failed.push(v)); }
  else if (r) simChange(() => { sim.failed = sim.failed.filter((x) => x !== r.dataset.restore); });
  else if (id === 's-power') simChange(() => { sim.power = sim.power != null ? null : +$('#s-mins').value; });
  else if (id === 's-disk') { const s = $('#s-store').value, n = Math.max(1, Math.min(M.spec(item(s)).bays || 1, Math.round(+$('#s-ndisk').value))); simChange(() => { sim.disks[s] = n; }); }
  else if (ud) simChange(() => { delete sim.disks[ud.dataset.undisk]; });
  else if (id === 's-net') simChange(() => { sim.internet = !sim.internet; });
  else if (id === 's-fw') simChange(() => { sim.fw = sim.fw ? null : $('#s-fwpick').value; });
  else if (id === 's-backup') simChange(() => { sim.backup = sim.backup ? null : $('#s-bpick').value; });
  else if (id === 's-reset') simChange(() => { sim = M.emptySim(); });
  else if (li) { sel = { kind: 'item', id: li.dataset.id }; renderInsp(); }
});
$('#sim').addEventListener('input', (e) => {
  if (e.target.id !== 's-mins') return;
  $('#s-mins-v').textContent = `${e.target.value} min`; lab.simMins = +e.target.value;
  if (sim.power != null) { sim.power = +e.target.value; ev = M.evaluate(lab, sim); const keep = document.activeElement?.id; renderSim(); renderInsp(); if (keep) $(`#${keep}`)?.focus(); }
});
$('#sim').addEventListener('change', (e) => { if (e.target.id === 's-load') simChange(() => { sim.load = +e.target.value; }); });
$('#simbar-x').addEventListener('click', () => simChange(() => { sim = M.emptySim(); }));

// ── inspector
const field = (label, k, v, attrs = '') => html`<label class="f">${label}<input class="t" type="number" data-cfg="${k}" value="${v}" ${raw(attrs)}></label>`;
function renderInsp() {
  const box = $('#insp');
  if (sel?.kind === 'link') {
    const l = lab.links.find((x) => x.id === sel.id); if (!l) { sel = null; return renderInsp(); }
    const a = item(l.a), b = item(l.b), i = ev.links.get(l.id);
    return put(box, html`<h2 class="mono">Cable</h2><p><b>${a.name}</b> ↔ <b>${b.name}</b></p>
      <label class="f">Speed <select class="t" id="i-speed"><option value="">Auto (${Math.min(M.spec(a).speed || 1, M.spec(b).speed || 1)} Gb/s, the slower port)</option>${[1, 2.5, 10, 25].map((s) => html`<option value="${s}" ${raw(l.speed === s ? 'selected' : '')}>${s} Gb/s</option>`)}</select></label>
      <p class="small muted">Estimated traffic ${Math.round(i.load)} Mb/s (${Math.round(i.util * 100)}%).</p>
      <div class="row"><button type="button" class="btn btn-sm" id="i-unlink">🗑 Unplug</button></div>`);
  }
  const it = sel && item(sel.id);
  if (!it) {
    const t = M.totals(lab), n = (r) => lab.items.filter((i) => M.role(i) === r).length;
    return put(box, html`<h2 class="mono">${lab.name}</h2>
      <ul class="hl-kv small"><li><span>Hosts</span><b>${n('host') + n('storage')}</b></li><li><span>VMs and containers</span><b>${n('vm') + n('lxc')}</b></li><li><span>Services</span><b>${n('svc')}</b></li><li><span>Cables</span><b>${lab.links.length}</b></li><li><span>Power</span><b>${W(t.est)}</b></li><li><span>Electricity</span><b>${money(t.perMonth, 2)}/mo</b></li><li><span>Hardware</span><b>${money(t.cost)}</b></li></ul>
      <p class="small muted">Select anything in a view to edit it here. Each part’s numbers are typical values; change them to match yours.</p>`);
  }
  const s = M.spec(it), r = M.role(it), st = stOf(it.id), c = CATALOG[it.type];
  const racks = lab.items.filter((i) => M.role(i) === 'rack'), upss = lab.items.filter((i) => M.role(i) === 'ups' && i.id !== it.id);
  const netNodes = lab.items.filter((i) => M.isNetNode(i) && i.id !== it.id && !linked(i, it));
  const peers = lab.links.filter((l) => l.a === it.id || l.b === it.id);
  const parents = M.isPhys(it) ? [] : M.parentsFor(lab, it);
  const depOpts = lab.items.filter((i) => i.id !== it.id && (['storage', 'pool'].includes(M.role(i)) || (M.role(i) === 'svc' && i.on)));
  const vsel = (cur) => html`<select class="t" id="i-vlan">${lab.vlans.map((v) => html`<option value="${v.id}" ${raw(v.id === (cur ?? lab.vlans[0].id) ? 'selected' : '')}>${v.id} · ${v.name}</option>`)}</select>`;
  const failedNow = sim.failed.includes(it.id);
  put(box, html`
    <div class="insp-h"><span class="big" aria-hidden="true">${s.icon}</span><input class="t" id="i-name" value="${it.name}" aria-label="Name" maxlength="80"></div>
    <p class="small muted">${c.name} · ${CATS.find((x) => x.id === c.cat).name}${M.ipOf(lab, it) && r !== 'svc' && r !== 'rt' ? html` · <span class="mono">${M.ipOf(lab, it)}</span>` : ''}</p>
    ${st.s !== 'up' || st.why ? html`<p class="small st-line st-${st.s}"><span class="pill st-${st.s}">${PILL[st.s]}</span> ${st.why}</p>` : ''}
    <p class="small">${c.desc}</p>
    <div class="fields">
      ${r === 'host' || (r === 'storage' && s.cpu) ? html`${field('CPU cores', 'cpu', s.cpu, 'min="1" max="512"')}${field('RAM (GB)', 'ram', s.ram, 'min="1" max="8192"')}${r === 'host' ? field('Disk (TB)', 'disk', s.disk, 'min="0" max="1000" step="0.25"') : ''}` : ''}
      ${['storage', 'pool'].includes(r) ? html`${field('Disks', 'bays', s.bays, 'min="1" max="60"')}${field('TB each', 'diskTB', s.diskTB, 'min="0.5" max="40" step="0.5"')}<label class="f">${T('raid', 'Redundancy')}<select class="t" data-cfgs="raid">${Object.entries(RAID).map(([k, v]) => html`<option value="${k}" ${raw(k === s.raid ? 'selected' : '')}>${v.name}</option>`)}</select></label><p class="small muted span2">${M.usableTB(s).toFixed(1)} TB usable of ${s.bays * s.diskTB} TB raw.</p>` : ''}
      ${r === 'vm' || r === 'lxc' ? html`${field('vCPUs', 'vcpu', s.vcpu, 'min="1" max="128"')}${field('RAM (GB)', 'ram', s.ram, 'min="0.25" max="1024" step="0.25"')}${field('Disk (GB)', 'disk', s.disk, 'min="1" max="100000"')}` : ''}
      ${r === 'svc' ? html`${field('CPU (cores, typical)', 'cpu', s.cpu, 'min="0" max="64" step="0.05"')}${field('RAM (GB)', 'ram', s.ram, 'min="0" max="512" step="0.05"')}${field('Bandwidth (Mb/s)', 'bw', s.bw, 'min="0" max="100000"')}${field('Data (GB)', 'data', s.data, 'min="0" max="1000000"')}` : ''}
      ${r === 'hv' || r === 'rt' ? field('Overhead RAM (GB)', 'ram', s.ram, 'min="0" max="64" step="0.25"') : ''}
      ${r === 'net' && s.net !== 'wan' ? html`${field('Ports', 'nics', s.nics, 'min="1" max="96"')}${field('Port speed (Gb/s)', 'speed', s.speed, 'min="0.1" max="400" step="0.1"')}` : ''}
      ${r === 'ups' ? html`${field('Battery (Wh)', 'wh', s.wh, 'min="10" max="100000"')}${field('Rated output (W)', 'watts', s.watts, 'min="100" max="100000"')}<p class="small muted span2">Load ${W(M.upsLoad(lab, it))} · about ${M.fmtMin(M.runtime(lab, it))} on battery.</p>` : ''}
      ${r === 'rack' ? field('Height (U)', 'units', s.units, 'min="4" max="52"') : ''}
      ${M.isRackable(it) ? html`${field('Idle W', 'w0', s.w[0], 'min="0" max="5000"')}${field('Peak W', 'w1', s.w[1], 'min="0" max="5000"')}` : ''}
      ${M.isPhys(it) || r === 'pool' ? field('Cost ($)', 'cost', s.cost ?? 0, 'min="0" max="1000000"') : ''}
    </div>
    ${M.isRackable(it) ? html`<h3 class="mono">Placement</h3><div class="fields">
      <label class="f">Rack <select class="t" id="i-rack"><option value="">Shelf / desk</option>${racks.map((x) => html`<option value="${x.id}" ${raw(x.id === it.rack ? 'selected' : '')}>${x.name}</option>`)}</select></label>
      ${it.rack ? html`<label class="f">Bottom U <input class="t" type="number" id="i-u" min="1" max="${M.spec(item(it.rack)).units}" value="${it.u}"></label>` : ''}
      ${r !== 'ups' && (s.w?.[0] ?? 0) > 0 ? html`<label class="f">Power from <select class="t" id="i-ups"><option value="">Wall outlet</option>${upss.map((u) => html`<option value="${u.id}" ${raw(u.id === it.ups ? 'selected' : '')}>${u.name}</option>`)}</select></label>` : ''}
      ${M.isNetNode(it) && s.net !== 'wan' ? html`<label class="f">${T('vlan', 'VLAN')} ${vsel(it.vlan)}</label>` : ''}
    </div>` : ''}
    ${M.isNetNode(it) ? html`<h3 class="mono">Cables <span class="small muted">${peers.length}/${s.nics} ports</span></h3>
      <ul class="peers">${peers.map((l) => { const p = item(l.a === it.id ? l.b : l.a); return html`<li><span>${M.spec(p).icon} ${p.name} <small class="mono muted">${M.linkSpeed(lab, l)}G</small></span><button type="button" class="btn btn-sm" data-unlink="${l.id}" aria-label="Unplug from ${p.name}">✕</button></li>`; })}</ul>
      ${netNodes.length ? html`<div class="row"><select class="t" id="i-peer" aria-label="Cable to">${netNodes.map((n) => html`<option value="${n.id}">${n.name}</option>`)}</select><button type="button" class="btn btn-sm" id="i-link">🔌 Cable</button></div>` : ''}` : ''}
    ${!M.isPhys(it) ? html`<h3 class="mono">Runs on</h3><div class="fields">
      <label class="f span2">Parent <select class="t" id="i-on"><option value="">Unplaced</option>${parents.map((p) => html`<option value="${p.id}" ${raw(p.id === it.on ? 'selected' : '')}>${p.name} (${CATALOG[p.type].short})</option>`)}</select></label>
      ${r === 'vm' || r === 'lxc' ? html`<label class="f">${T('vlan', 'VLAN')} ${vsel(it.vlan)}</label><label class="chk small"><input type="checkbox" id="i-ha" ${raw(it.ha ? 'checked' : '')}> ${T('ha', 'High availability')}</label>` : ''}
    </div>` : ''}
    ${r === 'svc' ? html`<h3 class="mono">Depends on</h3>${depOpts.length ? html`<div class="deps">${depOpts.map((d) => html`<label class="chk small"><input type="checkbox" data-dep="${d.id}" ${raw((it.deps || []).includes(d.id) ? 'checked' : '')}> ${M.spec(d).icon} ${d.name}</label>`)}</div>` : html`<p class="small muted">Nothing to depend on yet.</p>`}` : ''}
    <label class="f notes">Notes <textarea class="t" id="i-notes" rows="2" maxlength="2000">${it.notes || ''}</textarea></label>
    <div class="row acts">
      ${r !== 'rack' ? html`<button type="button" class="btn btn-sm" id="i-fail">${failedNow ? '↺ Restore' : '💥 Simulate failure'}</button>` : ''}
      <button type="button" class="btn btn-sm" id="i-dup">⧉ Duplicate</button>
      <button type="button" class="btn btn-sm" id="i-del">🗑 Delete</button>
    </div>`);
}
const insp = $('#insp');
insp.addEventListener('change', (e) => {
  const t = e.target, it = sel?.kind === 'item' && item(sel.id), l = sel?.kind === 'link' && lab.links.find((x) => x.id === sel.id);
  if (l && t.id === 'i-speed') return change(() => { if (t.value) l.speed = +t.value; else delete l.speed; });
  if (!it) return;
  if (t.dataset.cfg) {
    const v = +t.value; if (!Number.isFinite(v) || v < 0) return render();
    return change(() => {
      const k = t.dataset.cfg;
      if (k === 'w0' || k === 'w1') { const w = [...M.spec(it).w]; w[k === 'w0' ? 0 : 1] = v; it.cfg.w = w; }
      else it.cfg[k] = v;
      if (k === 'units') for (const d of lab.items.filter((x) => x.rack === it.id && x.u + (M.spec(x).ru || 1) - 1 > v)) { d.rack = null; d.u = null; }
    });
  }
  if (t.dataset.cfgs) return change(() => { it.cfg[t.dataset.cfgs] = t.value; });
  if (t.dataset.dep) return change(() => { it.deps = t.checked ? [...new Set([...(it.deps || []), t.dataset.dep])] : it.deps.filter((d) => d !== t.dataset.dep); });
  switch (t.id) {
    case 'i-name': { const v = t.value.trim(); if (v) change(() => { it.name = v; }); break; }
    case 'i-notes': change(() => { it.notes = t.value; }); break;
    case 'i-rack': {
      if (!t.value) change(() => { it.rack = null; it.u = null; });
      else { const ru = M.spec(it).ru || 1, r = item(t.value); let u = null; for (let x = M.spec(r).units - ru + 1; x >= 1; x--) if (fits(r.id, x, ru, it.id)) { u = x; break; } if (u) change(() => { it.rack = r.id; it.u = u; }); else { toast(`${r.name} has no ${ru}U gap.`, { icon: '⛔' }); render(); } }
      break;
    }
    case 'i-u': { const u = Math.round(+t.value); if (fits(it.rack, u, M.spec(it).ru || 1, it.id)) change(() => { it.u = u; }); else { toast('That slot is taken or off the end of the rack.', { icon: '⛔' }); render(); } break; }
    case 'i-ups': change(() => { it.ups = t.value || null; }); break;
    case 'i-vlan': change(() => { it.vlan = +t.value; }); break;
    case 'i-on': change(() => { it.on = t.value || null; }); break;
    case 'i-ha': change(() => { it.ha = t.checked; }); break;
  }
});
insp.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  const it = sel?.kind === 'item' && item(sel.id);
  if (t.id === 'i-unlink') return change(() => { lab.links = lab.links.filter((x) => x.id !== sel.id); sel = null; });
  if (t.dataset.unlink) return change(() => { lab.links = lab.links.filter((x) => x.id !== t.dataset.unlink); });
  if (!it) return;
  if (t.id === 'i-link') change(() => cable(it, item($('#i-peer').value)));
  if (t.id === 'i-fail') { sim.failed = sim.failed.includes(it.id) ? sim.failed.filter((x) => x !== it.id) : [...sim.failed, it.id]; render(); }
  if (t.id === 'i-dup') duplicate(it.id);
  if (t.id === 'i-del') removeItem(it.id);
});

function renderFindings() {
  const f = M.insights(lab), ic = { bad: '❌', warn: '⚠️', info: 'ℹ️', good: '✅' };
  put($('#findings'), f.map((x) => html`<li class="f-${x.lvl}">${x.id ? html`<button type="button" class="linkish" data-id="${x.id}">${ic[x.lvl]} ${x.text}</button>` : html`${ic[x.lvl]} ${x.text}`}</li>`));
}
$('#findings').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) { sel = { kind: 'item', id: b.dataset.id }; render(); $('#insp').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } });

// ── toolbar
$('#lab-name').addEventListener('change', (e) => { const v = e.target.value.trim(); if (v) change(() => { lab.name = v; }); });
$('#b-undo').addEventListener('click', undo);
$('#b-redo').addEventListener('click', redo);
$('#b-import').addEventListener('click', () => $('#f-import').click());
$('#f-import').addEventListener('change', async (e) => {
  const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
  try { const next = fromJSON(await readFile(f, 5_000_000)); change(() => { lab = next; sel = null; }); sim = M.emptySim(); render(); toast(`Imported ${lab.name}.`, { icon: '⇪' }); }
  catch (err) { toast(`Couldn’t import: ${err.message}`, { icon: '⛔', ms: 6000 }); }
});
$('#b-new').addEventListener('click', () => {
  put($('#tpls'), Object.entries(M.TEMPLATES).map(([k, t]) => html`<button type="button" class="tpl" data-tpl="${k}"><b>${t.name}</b><span class="small muted">${t.desc}</span></button>`));
  $('#templates').showModal();
});
$('#tpls').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tpl]'); if (!b) return;
  $('#templates').close();
  change(() => { lab = M.TEMPLATES[b.dataset.tpl].build(); sel = null; });
  sim = M.emptySim(); render();
});
$('#tpl-close').addEventListener('click', () => $('#templates').close());
document.addEventListener('keydown', (e) => {
  const typing = e.target.closest?.('input,textarea,select,[contenteditable]');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); redo(); }
  else if (e.key === 'Escape' && cabling) { cabling = false; cableFrom = null; renderNet(); }
  else if ((e.key === 'Delete' || (e.key === 'Backspace' && !typing)) && !typing && sel && !$('dialog[open]')) {
    e.preventDefault();
    if (sel.kind === 'link') change(() => { lab.links = lab.links.filter((x) => x.id !== sel.id); sel = null; }); else removeItem(sel.id);
  }
});

// ── tabs
tabs($('.views'), (id) => { view = id; if (view !== 'net') { cabling = false; cableFrom = null; } store.set('homelab:view', id); render(); });
const modes = tabs($('.modes'));
$('#b-go-build').addEventListener('click', () => modes.select('build'));

// ── exports
let exFmt = 'json', exFiles = [], exIdx = 0;
async function diagram(kind) {
  const hostEl = Object.assign(document.createElement('div'), { className: 'offstage' });
  document.body.append(hostEl);
  const s = svg('svg', { xmlns: 'http://www.w3.org/2000/svg', class: kind === 'rack' ? 'rack-svg' : 'net-svg' }, hostEl);
  const base = M.evaluate(lab);
  if (kind === 'rack') drawRack(s, { exp: true, evx: base }); else drawNet(s, { exp: true, evx: base });
  const [, , vw, vh] = s.getAttribute('viewBox').split(' ').map(Number);
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--card').trim() || '#0f1612';
  s.insertBefore(Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'rect'), {}), s.firstChild).setAttribute('style', `fill:${bg}`);
  s.firstChild.setAttribute('width', vw); s.firstChild.setAttribute('height', vh);
  const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-family', 'font-size', 'font-weight'];
  const els = [...s.querySelectorAll('*')].filter((el) => el !== s.firstChild);
  const styles = els.map((el) => { const cs = getComputedStyle(el); return PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';'); });
  els.forEach((el, i) => { el.setAttribute('style', styles[i]); for (const a of ['class', 'tabindex', 'role', 'data-id', 'data-link', 'aria-label']) el.removeAttribute(a); });
  s.setAttribute('width', vw); s.setAttribute('height', vh);
  const title = document.createElementNS('http://www.w3.org/2000/svg', 'title'); title.textContent = `${lab.name}: ${kind === 'rack' ? 'rack elevation' : 'network topology'}`; s.prepend(title);
  const text = new XMLSerializer().serializeToString(s);
  hostEl.remove();
  return { text, w: vw, h: vh };
}
const svgURL = (text) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
async function toPNG({ text, w, h }) {
  const img = new Image(); img.src = svgURL(text); await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: w * 2, height: h * 2 });
  const ctx = c.getContext('2d'); ctx.scale(2, 2); ctx.drawImage(img, 0, 0, w, h);
  return new Promise((res) => c.toBlob((b) => res({ blob: b, url: c.toDataURL('image/png') }), 'image/png'));
}
function dlBlob(name, blob) {
  const url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function selectFormat(id) {
  exFmt = id; exIdx = 0;
  $$('#ex-list [data-fmt]').forEach((b) => b.setAttribute('aria-selected', b.dataset.fmt === id));
  const f = FORMATS.find((x) => x.id === id), base = slug(lab.name);
  $('#ex-note').textContent = '';
  if (id === 'svg' || id === 'png') {
    const hasRack = lab.items.some((i) => M.role(i) === 'rack'), ds = [];
    if (hasRack) ds.push(['rack', await diagram('rack')]);
    ds.push(['network', await diagram('net')]);
    exFiles = await Promise.all(ds.map(async ([k, d]) => (id === 'svg' ? { name: `${base}-${k}.svg`, text: d.text, type: 'image/svg+xml', url: svgURL(d.text) } : { name: `${base}-${k}.png`, ...(await toPNG(d)) })));
  } else if (id === 'pdf') exFiles = [];
  else exFiles = f.files(lab);
  showFile();
}
function showFile() {
  const f = exFiles[exIdx];
  put($('#ex-files'), exFiles.length > 1 ? exFiles.map((x, i) => html`<button type="button" class="btn btn-sm" data-exf="${i}" aria-pressed="${i === exIdx}">${x.name}</button>`) : '');
  $('#ex-copy').hidden = !f || !!f.blob || exFmt === 'svg';
  $('#ex-dl').textContent = exFmt === 'pdf' ? '🖨 Open print dialog' : `⇩ Download${f ? ` ${f.name}` : ''}`;
  if (exFmt === 'pdf') return put($('#ex-preview'), html`<div class="pdf-note"><p>Builds a printable document of the whole lab: summary, power and cost, rack and network diagrams, hardware, VLANs, cabling, virtual infrastructure, services and findings.</p><p class="small muted">In the print dialog, choose <b>Save as PDF</b> as the destination.</p></div>`);
  if (!f) return put($('#ex-preview'), '');
  if (f.url) return put($('#ex-preview'), html`<div class="img-prev"><img src="${f.url}" alt="${f.name}"></div>`);
  put($('#ex-preview'), html`<pre class="code-out ex-pre">${f.text.length > 200000 ? `${f.text.slice(0, 200000)}\n…` : f.text}</pre>`);
}
$('#b-export').addEventListener('click', () => {
  put($('#ex-list'), FORMATS.map((f) => html`<button type="button" role="option" data-fmt="${f.id}" aria-selected="false"><b>${f.name}</b><small>${f.desc}</small></button>`));
  $('#export').showModal(); selectFormat(exFmt);
});
$('#ex-list').addEventListener('click', (e) => { const b = e.target.closest('[data-fmt]'); if (b) selectFormat(b.dataset.fmt); });
$('#ex-files').addEventListener('click', (e) => { const b = e.target.closest('[data-exf]'); if (b) { exIdx = +b.dataset.exf; showFile(); } });
$('#ex-dl').addEventListener('click', () => {
  if (exFmt === 'pdf') { $('#export').close(); printDoc(); return; }
  const f = exFiles[exIdx]; if (!f) return;
  if (f.blob) dlBlob(f.name, f.blob); else download(f.name, f.text, f.type || 'text/plain');
});
$('#ex-copy').addEventListener('click', async () => { const f = exFiles[exIdx]; try { await navigator.clipboard.writeText(f.text); $('#ex-note').textContent = 'Copied.'; } catch { $('#ex-note').textContent = 'Copy failed: select the text and copy it yourself.'; } });
$('#export-close').addEventListener('click', () => $('#export').close());

// PDF: a print-only document, rendered from the Markdown export's content plus the two diagrams
async function printDoc() {
  const md = toMarkdown(lab).replace(/```mermaid[\s\S]*?```\n?/, '').replace(/^## Diagram\n\n/m, '');
  const rack = lab.items.some((i) => M.role(i) === 'rack') ? await diagram('rack') : null, net = await diagram('net');
  const doc = $('#print-doc');
  doc.innerHTML = toHTML(html`${raw(mdToHTML(md.replace(/^(## Hardware)/m, '%%DIAGRAMS%%\n\n$1')).replace('<p>%%DIAGRAMS%%</p>', toHTML(html`<h2>Diagrams</h2>${rack ? html`<figure><img src="${svgURL(rack.text)}" alt="Rack elevation"><figcaption>Rack elevation</figcaption></figure>` : ''}<figure><img src="${svgURL(net.text)}" alt="Network topology"><figcaption>Network topology</figcaption></figure>`)))}`);
  await Promise.all([...doc.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  print();
  setTimeout(done, 1500);
}
// just enough Markdown for our own export: headings, tables, lists, quotes, bold, links
function mdToHTML(md) {
  const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[(.+?)\]\((https?:[^)]+)\)/g, '$1').replace(/\\\|/g, '|');
  const out = [], lines = md.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^#{1,3} /.test(l)) { const n = l.indexOf(' '); out.push(`<h${n}>${inline(l.slice(n + 1))}</h${n}>`); }
    else if (l.startsWith('|')) {
      const rows = []; while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]); i--;
      const cells = (r) => r.slice(1, -1).split(/(?<!\\)\|/).map((c) => inline(c.trim()));
      out.push(`<table><thead><tr>${cells(rows[0]).map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.slice(2).map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    } else if (/^\s*- /.test(l)) {
      const items = []; while (i < lines.length && /^\s*- /.test(lines[i])) items.push(lines[i++]); i--;
      out.push(`<ul class="pl">${items.map((x) => `<li style="margin-left:${(x.match(/^\s*/)[0].length / 2) * 18}px">${inline(x.replace(/^\s*- /, ''))}</li>`).join('')}</ul>`);
    } else if (l.startsWith('> ')) out.push(`<p class="q">${inline(l.slice(2))}</p>`);
    else if (l.trim()) out.push(`<p>${inline(l)}</p>`);
  }
  return out.join('\n');
}

// ── start
renderLib();
const lastView = store.get('homelab:view');
if (lastView && $(`#t-${lastView}`)) $(`#t-${lastView}`).click(); else render();

function GLOSSARY() {
  return {
    ru: { t: 'Rack unit (U)', g: 'Physical', d: '1.75 inches (44.45 mm) of vertical rack space. A “1U server” is one unit tall; a 42U rack holds 42 of them.' },
    ups: { t: 'UPS', g: 'Physical', d: 'Uninterruptible power supply: a battery between the wall and your gear. It rides through blips and buys minutes for a clean shutdown, not hours.' },
    va: { t: 'VA vs watts', g: 'Physical', d: 'UPS boxes advertise volt-amps (VA); what matters is the watt rating, usually 60–90% of the VA figure. Load beyond it trips the UPS.' },
    btu: { t: 'Heat (BTU/h)', g: 'Physical', d: 'Every watt your lab draws becomes heat: 1 W ≈ 3.41 BTU per hour. A 500 W rack heats a small room like a space heater on low.' },
    kwh: { t: 'kWh', g: 'Power', d: 'Kilowatt-hour: 1,000 watts for one hour. Your bill charges per kWh; 100 W running all year is 876 kWh.' },
    vlan: { t: 'VLAN', g: 'Network', d: 'A virtual LAN: one physical switch split into separate networks. Traffic between VLANs has to go through the router or firewall, where you can filter it.' },
    subnet: { t: 'Subnet', g: 'Network', d: 'A range of IP addresses on one network, like 10.0.10.0/24 (10.0.10.1 to 10.0.10.254). Here each VLAN gets one; the gateway takes .1.' },
    gateway: { t: 'Gateway', g: 'Network', d: 'The router or firewall that connects your networks to each other and to the internet. If it’s down, nothing leaves its own VLAN.' },
    trunk: { t: 'Trunk port', g: 'Network', d: 'A switch port that carries several VLANs at once, tagged, usually between switches, routers and hypervisors.' },
    hv: { t: 'Hypervisor', g: 'Virtual', d: 'Software that runs virtual machines on physical hardware: Proxmox, ESXi, Hyper-V. Installed on bare metal, it owns the whole machine.' },
    vm: { t: 'Virtual machine', g: 'Virtual', d: 'A whole computer in software, with its own kernel. Strong isolation, at the cost of reserved RAM and some overhead.' },
    lxc: { t: 'LXC container', g: 'Virtual', d: 'A Linux system container: feels like a VM but shares the host’s kernel, so it uses far less memory. Proxmox runs them natively.' },
    docker: { t: 'Docker container', g: 'Virtual', d: 'An app packaged with everything it needs, run by a container engine inside a VM, LXC or host. Compose files describe a set of them.' },
    overcommit: { t: 'Overcommit', g: 'Virtual', d: 'Handing out more vCPUs (or RAM) than physically exist, betting they won’t all be busy at once. Fine for CPU in moderation; risky for RAM.' },
    ha: { t: 'High availability (HA)', g: 'Virtual', d: 'When a node dies, the cluster restarts its VMs on another node. Needs at least two nodes of the same hypervisor and storage they can all reach.' },
    raid: { t: 'RAID / ZFS redundancy', g: 'Storage', d: 'Spreading data across disks so one (or two) can die without losing anything. A mirror survives one; RAID 6 / RAIDZ2 survives two. Not a backup.' },
    backup: { t: '3-2-1 backups', g: 'Storage', d: 'Three copies of your data, on two kinds of media, one off-site. A backup on the same NAS as the original is a second copy, not a backup.' },
    spof: { t: 'Single point of failure', g: 'Resilience', d: 'One part whose failure takes something important down with it. The Simulate tab is a hunt for these.' },
    blast: { t: 'Blast radius', g: 'Resilience', d: 'How much breaks when one thing does. Separate hardware, VLANs and power circuits each shrink it.' },
    siem: { t: 'SIEM', g: 'Security', d: 'Security information and event management: collects logs from everything and alerts on patterns that look like an attack. Wazuh is a free one.' },
    ids: { t: 'IDS / IPS', g: 'Security', d: 'Intrusion detection (or prevention) system: watches network traffic for known attacks. Suricata needs a mirrored port or to sit inline to see anything.' },
  };
}
