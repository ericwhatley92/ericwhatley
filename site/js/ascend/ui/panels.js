// panels.js: the Build, Research, Insights and Civ panels, the resource bar, the goal card and the
// event log. Each render reads the state and writes markup; clicks come back through data-act
// attributes, handled by main.js. Nothing here changes the state directly.
import { html, toHTML, raw } from '../../utils.js';
import { BUILDINGS, CATS } from '../content/buildings.js';
import { RESOURCES, RESOURCE_IDS } from '../content/resources.js';
import { TECH } from '../content/tech.js';
import { AGES } from '../content/ages.js';
import * as S from '../engine/sim.js';
import { flows, winterForecast, whyChain, problems } from '../systems/insights.js';
import { WORK_SHARE, prioOf } from '../systems/economy.js';
import { iconURL } from './art.js';
import { RAID_LEVELS, UNITS } from '../content/units.js';
import { enemies } from '../systems/combat.js';
import { CALLINGS, PATHS, FAITHS } from '../content/callings.js';
import { CHAPTERS } from '../content/story.js';
import { portraitURL } from './portrait.js';
import { perk } from '../systems/story.js';

const SITE_NAMES = { stones: 'The Standing Stones', barrow: 'The Barrow', machine: 'The Broken Machine' };
const PERK_TEXT = { toolWear: (v) => `tools wear ${Math.round((1 - v) * 100)}% slower`, research: (v) => `research +${Math.round((v - 1) * 100)}%`, iron: (v) => `iron work +${Math.round((v - 1) * 100)}%`, woodcut: (v) => `wood and stone +${Math.round((v - 1) * 100)}%`, farm: (v) => `farms +${Math.round((v - 1) * 100)}%`, spear: (v) => `spearmen +${Math.round((v - 1) * 100)}% damage`, regrow: (v) => `forests regrow ${v}× as fast`, reach: (v) => `storage reaches +${v} tiles`, health: (v) => `health +${v}`, stability: (v) => `stability +${v}`, deathGuard: (v) => `${Math.round((1 - v) * 100)}% fewer deaths in hard times`, feverShield: (v) => `sickness hurts ${Math.round((1 - v) * 100)}% less` };
const perkList = (p) => Object.entries(p ?? {}).map(([k, v]) => PERK_TEXT[k]?.(v)).filter(Boolean).join(', ');

export function founderPane(s) {
  const f = s.founder, st = s.story, c = CALLINGS[st.calling], faith = FAITHS[st.faith];
  return toHTML(html`
    <div class="fd-head"><img class="fd-portrait" src="${portraitURL(f, c.path, 160)}" alt="${`Portrait of ${f.name}`}" width="96" height="96">
      <div><b class="fd-name">${f.name}</b><br>
      <span class="fd-calling" style="${`color:${PATHS[c.path.split('+')[0]]?.color ?? 'var(--accent)'}`}">${c.name}</span>${c.path !== 'founder' ? html` <span class="small muted">· ${c.path.split('+').map((p) => PATHS[p].name).join(' + ')}</span>` : ''}
      <div class="row" style="margin-top:6px"><button class="btn btn-sm" data-act="founder-edit" type="button">✎ Look and name</button><button class="btn btn-sm" data-act="tree" type="button">✧ Calling tree</button></div></div></div>
    <p class="small">${c.desc}${perkList(c.perks) ? html` <span class="muted">(${perkList(c.perks)})</span>` : ''}</p>
    <h3>Affinity</h3>
    ${['hand', 'veil', 'ash'].map((p) => html`<div class="aff"><span>${PATHS[p].name}</span><span class="pbar"><i style="${`width:${st.aff[p]}%;background:${PATHS[p].color}`}"></i></span><span class="mono small">${Math.round(st.aff[p])}</span></div>`)}
    <p class="small muted">Story choices move these most; what you build nudges them too (workshops and forges for the Hand, scholars and farms for the Veil, every death for the Ash).</p>
    <h3>Faith</h3>
    <p class="small">${faith ? html`${faith.icon} <b>${faith.name}</b>. ${faith.desc}` : 'Not chosen yet. The settlers will ask in the second spring.'}</p>
    <h3>The three signs</h3>
    <ul class="mods">${st.sites.map((o) => html`<li>${o.visited ? '✓' : o.seen ? '?' : '·'} ${o.seen ? SITE_NAMES[o.kind] : 'Something old, not yet found'}${o.seen && !o.visited ? html` <button class="btn btn-sm" data-act="goto" data-x="${o.x}" data-y="${o.y}" type="button">Show me</button>` : ''}</li>`)}</ul>
    ${st.sites.some((o) => !o.seen) ? html`<p class="small muted">${st.done.includes('wayfarer') ? '' : 'A stranger may know where they are. Or look for odd shapes on the map.'}</p>` : ''}
    <h3>The story so far</h3>
    <ol class="small story-list">${st.done.map((id) => html`<li>${CHAPTERS[id].icon} ${CHAPTERS[id].title}</li>`)}</ol>
    <h3>Gear</h3>
    <p class="small muted">Head, body, hands, trinket and banner slots arrive in a later story phase. Gear will change its look with your calling.</p>`);
}

export const raidSelectHTML = (s) => toHTML(raidSelect(s));
export const raidSelect = (s) => html`<select data-opt="raids" aria-label="Raids and wolves">${Object.entries(RAID_LEVELS).map(([k, v]) => html`<option value="${k}" ${s.options.raids === k ? raw('selected') : ''}>${v.label}</option>`)}</select>`;

export const num = (v) => (Math.abs(v) < 10 ? (Math.round(v * 10) / 10).toString() : Math.round(v).toLocaleString());
const sw = (type, season = 1) => html`<img class="sw" src="${iconURL(type, season)}" alt="" width="24" height="24">`;
const cap1 = (t) => t[0].toUpperCase() + t.slice(1);

export function clock(s) {
  const d = S.dayOf(s) % S.DAYS_PER_SEASON + 1;
  const icon = { spring: '🌱', summer: '☀️', autumn: '🍂', winter: '❄️' }[S.season(s)];
  return `${icon} ${cap1(S.season(s))} ${d}, year ${S.yearOf(s)} · ${String(S.hourOf(s)).padStart(2, '0')}:00`;
}

export function resbar(s) {
  const f = flows(s), P = s.pop, home = S.housing(s);
  const shown = RESOURCE_IDS.filter((r) => r === 'food' || r === 'wood' || r === 'stone' || s.res[r] > 0.01 || (s.made[r] ?? 0) > 0);
  const cap = S.storageCap(s);
  return toHTML(html`
    <span class="res pop" title="${`Population ${P.n} of ${home} housing. Health ${Math.round(P.health)}%, stability ${Math.round(P.stability)}%. ${P.idle ?? 0} idle.`}">👥 <span class="n">${P.n}</span><span class="d muted">/${home}</span>
      <span class="meter" title="Health"><i style="${`width:${P.health}%;background:${P.health < 50 ? 'var(--bad)' : P.health < 75 ? 'var(--warn)' : 'var(--good)'}`}"></i></span>
      <span class="meter" title="Stability"><i style="${`width:${P.stability}%;background:${P.stability < 35 ? 'var(--bad)' : P.stability < 60 ? 'var(--warn)' : 'var(--info)'}`}"></i></span></span>
    ${shown.map((r) => {
      const x = f[r], low = x.days < 4 || (r === 'food' && P.hungry > 0.05) || (r === 'wood' && P.cold > 0.05);
      const c = r === 'food' ? cap.food : cap.cap;
      return html`<span class="${`res${low ? ' low' : ''}`}" title="${`${RESOURCES[r].name}: ${num(s.res[r])} of ${c} storage. Per day: +${num(x.prod)} made, −${num(x.use)} used${r === 'food' ? ' (eaten and spoiled)' : ''}.${x.days < Infinity ? ` Runs out in about ${Math.max(1, Math.round(x.days))} days.` : ''}`}">${RESOURCES[r].icon} <span class="n">${num(s.res[r])}</span><span class="${`d ${x.net >= 0.05 ? 'good' : x.net <= -0.05 ? 'bad' : 'muted'}`}">${x.net >= 0.05 ? '+' : ''}${Math.abs(x.net) < 0.05 ? '±0' : num(x.net)}</span></span>`;
    })}
    <span class="res" title="Research points per day">🔬 <span class="n">${num(f.research?.prod ?? researchRate(s))}</span><span class="d muted">/day</span></span>`);
}
const researchRate = (s) => (s.flowDay.prod.research ?? 0);

// ── the next thing to do: a gentle tutorial that falls away once the basics are in place
export function nextStep(s) {
  const has = (t) => s.b.some((b) => b.type === t);
  const P = s.pop;
  if (!has('forager') && !has('farm')) return ['Food first', 'Build a <b>Forager’s camp</b>. It gathers food anywhere, no research needed.', 'forager'];
  if (!has('well')) return ['Water', 'Build a <b>Well</b>. Homes within 5 tiles of it get water; place it where the houses will go.', 'well'];
  if (S.housing(s) < P.n) return ['Shelter', `${P.n - S.housing(s)} people have no home. Build a <b>Hut</b> near the well.`, 'hut'];
  if (!has('woodcutter')) return ['Wood', 'Build a <b>Woodcutter</b> next to the forest. Everything is built from wood, and winter burns it.', 'woodcutter'];
  if (!has('scholar')) return ['Knowledge', 'Build a <b>Scholar’s hut</b>, then choose something to research.', 'scholar'];
  if (!s.research.current && !s.research.done.length) return ['Research', 'Open <b>Research</b> and pick <b>Agriculture</b>: farms feed far more people than foragers.', null, 'research'];
  if (S.known(s, 'agriculture') && !has('farm')) return ['Farms', 'Build a <b>Farm</b> on open grass. It needs 3 workers and grows nothing in winter.', 'farm'];
  if (!has('quarry')) return ['Stone', 'Build a <b>Quarry</b> right next to rock. Stone builds wells, kilns and, later, houses that don’t burn.', 'quarry'];
  const wf = winterForecast(s);
  if (S.season(s) !== 'winter' && wf.short > 0) return ['Winter is coming', `At today’s rates you’ll be about <b>${wf.short} food short</b> this winter. More farms now, a granary, or fewer mouths.`, null, 'insights'];
  if (!S.known(s, 'records') && s.research.done.length >= 3) return ['Automation', 'Research <b>Record keeping</b> to unlock rules that run the settlement for you.', null, 'research'];
  return null;
}

// ── Build
export function buildPane(s, view) {
  const nx = view.tutorial === false ? null : nextStep(s);
  const sel = view.sel && s.b.find((b) => b.id === view.sel);
  const cats = {};
  for (const [id, d] of Object.entries(BUILDINGS)) if (id !== 'hall') (cats[d.cat] ??= []).push(id);
  return toHTML(html`
    ${nx ? html`<div class="next"><b>Next: ${nx[0]}.</b> <span>${rawHtml(nx[1])}</span>
      ${nx[2] ? html` <button class="btn btn-sm" data-act="place" data-type="${nx[2]}" type="button">Place it</button>` : nx[3] ? html` <button class="btn btn-sm" data-act="tab" data-tab="${nx[3]}" type="button">Open ${cap1(nx[3])}</button>` : ''}</div>` : ''}
    ${sel ? selCard(s, sel, view) : html`<p class="small muted">Click a building on the map to inspect it.</p>`}
    ${Object.entries(cats).map(([cat, ids]) => html`<div class="cat">${CATS[cat]}</div><div class="bgrid">${ids.map((id) => card(s, id, view))}</div>`)}`);
}
// trusted, static strings written in this file only
const rawHtml = raw;

function card(s, id, view) {
  const d = BUILDINGS[id], locked = !S.known(s, d.tech);
  const tip = `${d.name}. ${d.desc}${d.workers ? ` Jobs: ${d.workers}.` : ''}${d.site?.on ? ` Must be on ${d.site.on.join(' or ')}.` : ''}${d.site?.near ? ` Needs ${Object.keys(d.site.near).filter((k) => k !== 'radius').join(', ')} within ${d.site.near.radius}.` : ''}${locked ? ` Research ${TECH[d.tech].name} to unlock.` : ''}`;
  return html`<button class="${`card-b${view.placing === id ? ' sel' : ''}`}" data-act="place" data-type="${id}" type="button" title="${tip}" ${locked ? rawHtml('disabled') : ''}>
    <span class="nm">${sw(id)} ${d.name}</span>
    <span class="cost">${locked ? `🔒 ${TECH[d.tech].name}` : Object.entries(d.cost).map(([r, n], i) => html`${i ? ' · ' : ''}<span class="${s.res[r] >= n ? '' : 'no'}">${RESOURCES[r].icon}${n}</span>`)}${!locked && !Object.keys(d.cost).length ? 'free' : ''}</span>
  </button>`;
}

function selCard(s, b, view) {
  const d = BUILDINGS[b.type], ok = b.status === 'working';
  const status = b.fire ? 'on fire' : b.status || (d.housing ? `houses ${d.housing}` : d.storage || d.foodStorage ? 'storage' : d.water ? 'supplies water' : '');
  let why = [];
  if (b.status === 'no workers') why = [{ depth: 0, text: s.pop.idle > 0 ? 'There are idle people, but this building’s priority is lower than others with open jobs. Raise its priority.' : `Every worker is busy: ${s.pop.jobs} jobs for ${Math.round(s.pop.n * WORK_SHARE * s.pop.health / 100)} able workers. Raise this priority to pull workers from elsewhere, or grow the population (more housing, food and water).` }];
  else if (b.short) why = whyChain(s, b.short);
  else if (/reach/.test(b.status)) why = [{ depth: 0, text: 'It’s too far from the town hall or a storehouse, so goods are carried a long way. Build a storehouse nearby.' }];
  else if (/forest/.test(b.status)) why = [{ depth: 0, text: 'The trees within 2 tiles are cut down. They regrow slowly; move the woodcutter to fresh forest, or give it time.' }];
  else if (/storage full/.test(b.status)) why = [{ depth: 0, text: 'Storage is full, so output is wasted. Build a storehouse (or a granary for food), or use it up.' }];
  const p = prioOf(s, b.type);
  return html`<div class="sel-card">
    <div class="hd">${sw(b.type)}<b>${d.name}</b> <span class="${`status ${ok ? 'ok' : b.fire || (d.workers && b.status && !ok) ? 'bad' : ''}`}">${status}</span>
      <span class="grow"></span><button class="btn btn-sm" data-act="unselect" type="button" aria-label="Close">✕</button></div>
    <p class="small muted">${d.desc}</p>
    ${d.workers ? html`<div class="row small">Workers ${b.workers}/${d.workers}
      <span class="muted">· priority for all ${d.name.toLowerCase()}s</span>
      <span class="prio" role="group" aria-label="Priority">${[1, 2, 3, 4, 5].map((n) => html`<button class="${`btn${n === p ? ' on' : ''}`}" data-act="prio" data-type="${b.type}" data-p="${n}" type="button" title="${n === 5 ? 'Highest' : n === 1 ? 'Lowest' : `Priority ${n}`}">${n}</button>`)}</span></div>
      <div class="row small" style="margin-top:6px">
        ${d.makes ? html`<span class="muted">Makes ${Object.entries(d.makes).map(([r, v]) => `${RESOURCES[r]?.name.toLowerCase() ?? r} ${num(v * 24 * d.workers)}/day`).join(', ')}${d.uses ? ` from ${Object.entries(d.uses).map(([r, v]) => `${RESOURCES[r].name.toLowerCase()} ${num(v * 24 * d.workers)}`).join(', ')}` : ''} at full staff.</span>` : ''}
      </div>` : ''}
    ${why.length ? html`<h3>Why?</h3><ul class="why">${why.map((w) => html`<li style="${`--d:${w.depth}`}">${w.text}</li>`)}</ul>` : ''}
    ${d.guard === 'spearman' ? html`<div class="row small" style="margin-top:6px">Rally point: ${s.combat.rally ? `tile ${Math.floor(s.combat.rally.x)}, ${Math.floor(s.combat.rally.y)}` : 'at the barracks'}
      <button class="btn btn-sm" data-act="rally-set" type="button">🚩 Set on map</button>${s.combat.rally ? html`<button class="btn btn-sm" data-act="rally-clear" type="button">Clear</button>` : ''}</div>
      <p class="small muted">Spearmen form up here when raiders come and fight anything within 7 tiles of it. Put it where raiders will pass: a ford, a gap in your walls, in front of a tower.</p>` : ''}
    ${d.guard === 'archer' ? html`<p class="small muted">Archers shoot ${UNITS.archer.range} tiles (one more from rock). Raiders in forest take less damage from arrows.</p>` : ''}
    <div class="row" style="margin-top:8px">
      ${d.workers ? html`<button class="btn btn-sm" data-act="toggle" data-id="${b.id}" type="button">${b.on ? 'Switch off' : 'Switch on'}</button>` : ''}
      ${b.type !== 'hall' ? html`<button class="btn btn-sm danger" data-act="demolish" data-id="${b.id}" type="button">${view.confirmDemolish === b.id ? 'Really? Click again' : 'Demolish (refund half)'}</button>` : ''}
    </div>
  </div>`;
}

// ── Research
export function researchPane(s) {
  const R = s.research, rate = researchRate(s);
  const avail = (id) => TECH[id].needs.every((n) => R.done.includes(n));
  const order = Object.keys(TECH).sort((a, b) => (R.done.includes(a) - R.done.includes(b)) || (avail(b) - avail(a)) || TECH[a].cost - TECH[b].cost);
  const cur = R.current && TECH[R.current];
  return toHTML(html`
    ${cur ? html`<div class="tech cur"><div class="hd"><b>Researching ${cur.name}</b><span class="small mono">${Math.floor(R.progress)}/${cur.cost}</span></div>
      <div class="pbar"><i style="${`width:${Math.min(100, (R.progress / cur.cost) * 100)}%`}"></i></div>
      <p>${rate > 0 ? `About ${Math.ceil((cur.cost - R.progress) / rate)} days at ${num(rate)} points a day.` : 'No research points yet: staff a scholar’s hut.'}</p></div>`
    : html`<p class="next"><b>Pick a technology.</b> Scholars’ work is banked until you choose.${R.banked ? ` ${num(R.banked)} points waiting.` : ''}</p>`}
    <p class="small muted">${num(rate)} research points a day. More scholars research faster.</p>
    ${order.map((id) => {
      const t = TECH[id], done = R.done.includes(id), ok = avail(id), unlocks = Object.entries(BUILDINGS).filter(([, d]) => d.tech === id).map(([, d]) => d.name);
      return html`<div class="${`tech${done ? ' done' : ''}${R.current === id ? ' cur' : ''}`}">
        <div class="hd"><b>${done ? '✓ ' : ok ? '' : '🔒 '}${t.name}</b><span class="small mono muted">${t.cost} pts</span></div>
        <p>${t.desc}${unlocks.length ? ` Unlocks: ${unlocks.join(', ')}.` : ''}${!ok ? ` Needs ${t.needs.map((n) => TECH[n].name).join(' and ')}.` : ''}</p>
        ${!done && ok && R.current !== id ? html`<button class="btn btn-sm" data-act="research" data-id="${id}" type="button">Research this</button>` : ''}
      </div>`;
    })}`);
}

// ── Insights
function defense(s) {
  const sp = s.b.filter((b) => b.type === 'barracks').reduce((a, b) => a + b.workers, 0), ar = s.b.filter((b) => b.type === 'watchtower').reduce((a, b) => a + b.workers, 0);
  const walls = s.b.filter((b) => b.type === 'palisade').length, h = s.combat.history ?? [], foes = enemies(s);
  if (s.options.raids === 'off') return html`<h3>Defense</h3><p class="small muted">Peaceful valley: no raids or wolves. Change it in the Civ tab.</p>`;
  return html`<h3>Defense</h3>
    ${s.combat.raid ? html`<p class="small bad">⚔️ ${s.combat.raid.wolves ? 'Wolves' : 'Raiders'} in the valley: ${foes.length} left. ${s.combat.raid.fell} down so far.</p>` : ''}
    <p class="small">${sp} spearmen, ${ar} archers, ${walls} wall section${walls === 1 ? '' : 's'}. ${sp + ar ? '' : 'Research Warfare, then build a barracks or watchtowers.'}${s.res.irontools >= 1 ? ' Iron in store: spearmen hit harder.' : s.res.tools >= 1 ? ' Tools in store: spearmen hit a little harder.' : ''}</p>
    ${h.length ? html`<ul class="mods">${h.slice(-4).reverse().map((r) => html`<li>Day ${Math.floor(r.at / 24)}: ${r.wolves ? 'wolves' : `${r.size} raiders`}. ${r.fell} fell, ${r.fled} got away, you lost ${r.lost}.</li>`)}</ul>` : html`<p class="small muted">No raids yet.</p>`}`;
}
const MODS = { farm: 'farm output', work: 'all work', health: 'health target' };
export function insightsPane(s, view) {
  const f = flows(s), wf = winterForecast(s), probs = problems(s), P = s.pop;
  return toHTML(html`
    <h3>Problems</h3>
    ${probs.length ? html`<ul class="problems">${probs.map((p, i) => html`<li class="${`s${p.sev}`}">${p.text}
      ${p.res ? html`<br><button class="btn btn-sm" data-act="trace" data-res="${p.res}" type="button">${view.trace === p.res ? 'Hide cause' : 'Trace the cause'}</button>` : ''}
      ${view.trace === p.res && p.res && probs.findIndex((q) => q.res === p.res) === i ? html`<ul class="why">${whyChain(s, p.res).map((w) => html`<li style="${`--d:${w.depth}`}">${w.text}${w.ids ? html` <button class="btn btn-sm" data-act="select" data-id="${w.ids[0]}" type="button">Show</button>` : ''}</li>`)}</ul>` : ''}
    </li>`)}</ul>` : html`<p class="small good">Nothing urgent. A good time to plan ahead.</p>`}
    ${s.mods?.length ? html`<h3>In effect</h3><ul class="mods">${s.mods.map((m) => html`<li>${cap1(m.why ?? m.key)}: ${MODS[m.key] ?? m.key} ${m.mul != null ? `×${m.mul}` : `${m.add > 0 ? '+' : ''}${m.add}`} · ${Math.max(1, Math.ceil((m.until - s.t) / 24))} more day${Math.ceil((m.until - s.t) / 24) > 1 ? 's' : ''}</li>`)}</ul>` : ''}
    ${defense(s)}
    <h3>Winter forecast</h3>
    <div class="forecast">${S.season(s) === 'winter' ? html`<span class="big">Winter now.</span> ${num(s.res.food)} food for ${P.n} people: about ${Math.floor(s.res.food / Math.max(1, P.n))} days, with ${wf.winterDays} days of winter left.`
      : html`<span class="${`big ${wf.short ? 'bad' : 'good'}`}">${wf.short ? `${wf.short} short` : 'On track'}</span><br>
      In ${wf.daysToWinter} days you’ll have about ${wf.atWinter} food (storage holds ${wf.cap}). Winter needs about ${wf.need} for ${P.n} people.`}</div>
    <h3>Flows per day</h3>
    <table class="flows"><thead><tr><th>Resource</th><th>Made</th><th>Used</th><th>Net</th><th>Lasts</th></tr></thead><tbody>
    ${RESOURCE_IDS.filter((r) => s.res[r] > 0.01 || f[r].prod || f[r].use).map((r) => html`<tr><td>${RESOURCES[r].icon} ${RESOURCES[r].name}</td><td>${num(f[r].prod)}</td><td>${num(f[r].use)}</td><td class="${f[r].net >= 0 ? 'good' : 'bad'}">${f[r].net >= 0 ? '+' : ''}${num(f[r].net)}</td><td>${f[r].days === Infinity ? '∞' : `${Math.round(f[r].days)}d`}</td></tr>`)}
    </tbody></table>
    <h3>People</h3>
    <p class="small">${P.n} people, ${S.housing(s)} beds. ${Math.round(P.n * WORK_SHARE * P.health / 100)} can work; ${P.jobs ?? 0} jobs; ${P.idle ?? 0} idle.
      Health ${Math.round(P.health)}%, stability ${Math.round(P.stability)}%.
      ${P.homeless > 0.01 ? `${Math.round(P.homeless * P.n)} homeless. ` : ''}${P.thirsty > 0.01 ? `${Math.round(P.thirsty * 100)}% without water. ` : ''}${P.cold > 0.01 ? `${Math.round(P.cold * 100)}% cold. ` : ''}</p>
    ${spark(s)}
    <h3>Map overlays</h3>
    <div class="row"><button class="${`btn btn-sm${view.overlay === 'reach' ? ' on' : ''}`}" data-act="overlay" data-o="reach" type="button">Logistics reach</button>
      <button class="${`btn btn-sm${view.overlay === 'water' ? ' on' : ''}`}" data-act="overlay" data-o="water" type="button">Well coverage</button></div>`);
}
function spark(s) {
  const st = s.stats.slice(-240);
  if (st.length < 3) return html`<p class="small muted">Charts appear after a few days.</p>`;
  const W = 340, H = 70, maxP = Math.max(10, ...st.map((x) => x.pop)), maxF = Math.max(50, ...st.map((x) => x.food));
  const line = (k, max) => st.map((x, i) => `${i ? 'L' : 'M'}${((i / (st.length - 1)) * W).toFixed(1)},${(H - 2 - (x[k] / max) * (H - 6)).toFixed(1)}`).join('');
  return html`<svg class="spark" viewBox="${`0 0 ${W} ${H}`}" role="img" aria-label="${`Population (now ${s.pop.n}) and food (now ${Math.round(s.res.food)}) over the last ${st.length} days`}">
    <path d="${line('food', maxF)}" fill="none" stroke="var(--accent)" stroke-width="1.5"/><path d="${line('pop', maxP)}" fill="none" stroke="var(--info)" stroke-width="1.5"/></svg>
    <p class="small muted"><span style="color:var(--info)">━</span> population (max ${maxP}) <span style="color:var(--accent)">━</span> food (max ${maxF}), last ${st.length} days</p>`;
}

// ── Civ: goal, saves, export
export function civPane(s, view) {
  const age = AGES[s.age - 1];
  return toHTML(html`
    <h3>Age ${age.n}: ${age.name}</h3>
    <p class="small">${age.goalText}</p>
    ${goalList(s)}
    ${s.won[1] ? html`<p class="small good">Completed on day ${Math.floor(s.won[1] / 24)}. Age II is being built; your save will carry over.</p>` : ''}
    <h3>Raids and wolves</h3>
    <div class="row small">${raidSelect(s)}</div>
    <p class="small muted">Change it anytime. Peaceful means no raids and no wolves; everything else plays the same.</p>
    <h3>Save</h3>
    <p class="small muted">Saved automatically in this browser every minute and when you leave. ${view.savedAt ? `Last saved ${new Date(view.savedAt).toLocaleTimeString()}.` : ''}</p>
    <div class="row"><button class="btn btn-sm" data-act="save" type="button">💾 Save now</button>
      <button class="btn btn-sm" data-act="export" type="button">⬇ Export file</button>
      <button class="btn btn-sm" data-act="home" type="button">↩ Title screen</button></div>
    <p class="small muted" style="margin-top:6px">Exports are gzipped and checksummed (.ascend.json.gz). Import them from the title screen, on any browser.</p>
    <h3>Recovery points</h3>
    ${view.snaps?.length ? html`<div class="templates">${view.snaps.map((x, i) => html`<div class="row between small"><span>${new Date(x.savedAt).toLocaleString()} · day ${Math.floor(x.t / 24)} · pop ${x.pop}</span><button class="btn btn-sm" data-act="restore" data-i="${i}" type="button">Restore</button></div>`).reverse()}</div>` : html`<p class="small muted">Up to five, at least ten minutes apart, kept automatically.</p>`}
    <h3>This civilization</h3>
    <p class="small">${s.name} · valley seed <span class="mono">${s.seed}</span> · day ${S.dayOf(s)} · played ${Math.round(s.playMs / 60000)} min · ${s.b.length} buildings · ${s.research.done.length} technologies</p>
    <p class="small muted">The simulation is deterministic: the same save and the same choices always produce the same future.</p>`);
}
export function goalList(s) {
  const g = AGES[s.age - 1].goal;
  const it = Math.floor(s.made.irontools ?? 0);
  return html`<ul>
    <li class="${s.pop.n >= g.pop ? 'ok' : ''}">Population ${s.pop.n}/${g.pop}</li>
    <li class="${S.known(s, g.tech) ? 'ok' : ''}">Learn ${TECH[g.tech].name}</li>
    <li class="${it >= g.made.irontools ? 'ok' : ''}">Forge iron tools ${Math.min(it, g.made.irontools)}/${g.made.irontools}</li></ul>`;
}
export function goalCard(s) {
  return toHTML(html`<b>Age I · Survival</b> <span class="muted">${s.won[1] ? 'complete ✓' : 'goal'}</span>${goalList(s)}`);
}

export function logView(s) {
  return toHTML(s.log.slice(-80).reverse().map((l) => html`<p class="${l.cls}"><span class="t mono">${`d${Math.floor(l.t / 24)}`}</span>${l.msg}</p>`));
}
