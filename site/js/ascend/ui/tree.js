// tree.js: the Calling tree as a constellation. What you've walked is bright, where you are glows,
// the next steps show as silhouettes with a hint, forks you passed stay dim, and the rest is dark.
// Hybrids appear only once both paths are strong enough to glimpse them; the Triune stays secret.
import { CALLINGS, PATHS } from '../content/callings.js';

const COL = { founder: 3, hand: 1, veil: 3, ash: 5, 'hand+veil': 2, 'hand+ash': 3, 'veil+ash': 4, 'hand+veil+ash': 3 };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function layout() {
  const pos = {}, rows = {};
  for (const [id, c] of Object.entries(CALLINGS)) {
    const row = c.tier;
    (rows[row] ??= []).push(id);
  }
  for (const [row, ids] of Object.entries(rows)) {
    // spread siblings that share a column
    const byCol = {};
    for (const id of ids) (byCol[COL[CALLINGS[id].path]] ??= []).push(id);
    for (const [col, list] of Object.entries(byCol)) list.forEach((id, i) => { pos[id] = { x: 80 + (+col - 1) * 125 + (i - (list.length - 1) / 2) * 92, y: 50 + +row * 86 }; });
  }
  return pos;
}

export function stateOf(s, id) {
  const st = s.story, c = CALLINGS[id];
  if (st.calling === id) return 'current';
  if (st.path.includes(id)) return 'walked';
  const near = c.parents.some((p) => st.path.includes(p));
  if (c.secret) return st.path.some((p) => CALLINGS[p].tier >= 3) && near ? 'glimpsed' : 'unknown';
  if (c.need) return near && Object.entries(c.need).every(([k, v]) => st.aff[k] >= v * 0.7) ? 'glimpsed' : 'unknown';
  if (near) return c.parents.includes(st.calling) || c.tier <= CALLINGS[st.calling].tier ? 'glimpsed' : 'passed';
  return 'unknown';
}

export function renderTree(el, s) {
  const pos = layout(), st = s.story;
  const W = 660, H = 60 + 4 * 86;
  const lines = [], nodes = [];
  for (const [id, c] of Object.entries(CALLINGS)) {
    const me = stateOf(s, id);
    for (const p of c.parents) {
      if (!pos[p]) continue;
      const lit = st.path.includes(p) && st.path.includes(id), seen = me !== 'unknown' && stateOf(s, p) !== 'unknown';
      if (!seen) continue;
      lines.push(`<line x1="${pos[p].x}" y1="${pos[p].y}" x2="${pos[id].x}" y2="${pos[id].y}" class="tl ${lit ? 'lit' : ''}"/>`);
    }
    if (me === 'unknown') { nodes.push(`<circle cx="${pos[id].x}" cy="${pos[id].y}" r="3" class="tn-dark"/>`); continue; }
    const color = PATHS[c.path.split('+')[0]]?.color ?? '#f2b544';
    const label = me === 'glimpsed' || me === 'passed' ? (c.age > s.age ? `${c.name} · Age ${c.age === 2 ? 'II' : c.age}` : '?') : c.name;
    const sub = me === 'glimpsed' ? (c.age > s.age ? 'a later Age' : 'could open') : me === 'current' ? 'you are here' : me === 'walked' ? 'walked' : 'not taken';
    nodes.push(`<g class="tn ${me}" tabindex="0"><title>${esc(me === 'glimpsed' ? `${c.hint}${c.age > s.age ? ' (opens in a later Age)' : ''}` : `${c.name}: ${c.desc}`)}</title>
      <circle cx="${pos[id].x}" cy="${pos[id].y}" r="${me === 'current' ? 15 : 11}" style="--c:${color}"/>
      <text x="${pos[id].x}" y="${pos[id].y + 28}" text-anchor="middle" class="tn-name">${esc(label)}</text>
      <text x="${pos[id].x}" y="${pos[id].y + 41}" text-anchor="middle" class="tn-sub">${esc(sub ?? '')}</text></g>`);
  }
  const shown = Object.keys(CALLINGS).filter((id) => stateOf(s, id) !== 'unknown').length;
  el.innerHTML = `<h2 id="tree-h">✧ The Calling tree</h2>
    <p class="small muted">${esc(s.founder.name)} is a <b>${esc(CALLINGS[st.calling].name)}</b>. Bright: walked. Glowing: now. Silhouettes: what your choices could open next. Dark: not yet seen. ${shown} of ${Object.keys(CALLINGS).length} revealed.</p>
    <div class="tree-wrap"><svg viewBox="0 0 ${W} ${H}" class="tree" role="img" aria-label="The Calling tree">
      ${['hand', 'veil', 'ash'].map((p) => `<text x="${80 + (COL[p] - 1) * 125}" y="22" text-anchor="middle" class="tp" style="fill:${PATHS[p].color}">${PATHS[p].name}</text>`).join('')}
      ${lines.join('')}${nodes.join('')}</svg></div>
    ${(() => { const next = Object.keys(CALLINGS).filter((id) => stateOf(s, id) === 'glimpsed'); return next.length ? `<h3>What your choices could open</h3><ul class="small tree-next">${next.map((id) => `<li><span style="color:${PATHS[CALLINGS[id].path.split('+')[0]]?.color}">${esc(CALLINGS[id].age > s.age ? CALLINGS[id].name : '?')}</span> · “${esc(CALLINGS[id].hint)}”${CALLINGS[id].age > s.age ? ' (Age II)' : ''}</li>`).join('')}</ul>` : ''; })()}
    <p class="small"><b>Hand</b> ${Math.round(st.aff.hand)} · <b>Veil</b> ${Math.round(st.aff.veil)} · <b>Ash</b> ${Math.round(st.aff.ash)}. Your choices and what you build move these; strong enough, and new branches show.</p>
    <div class="row"><button class="btn primary" type="button" data-tree="close">Close</button></div>`;
}
