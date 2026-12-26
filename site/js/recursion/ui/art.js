// art.js: the chip and the icons, as SVG strings. UI only.
import { GI } from './icons.js';
// the chip grows up with the lab: more cores, a new label, and (Age III) rings that orbit it
export const STAGES = [
  { g: 3, label: 'i3 · 2013' }, { g: 4, label: 'GPU' }, { g: 5, label: 'ACCELERATOR' },
  { g: 6, label: 'AGI CORE' }, { g: 8, label: 'SELF-DESIGNED' },
  // Ages IV–X: a stage each, so the chip keeps changing all the way out (render.js chipStage)
  { g: 8, label: 'ORBITAL MIND' }, { g: 9, label: 'LIGHT-LAG MESH' }, { g: 9, label: 'STELLAR ENGINE' },
  { g: 10, label: 'GALACTIC MIND' }, { g: 10, label: 'SEED MIND' }, { g: 11, label: 'COSMIC WEB' }, { g: 12, label: 'LAST LIGHT' },
];
// the die's surface (art pack 15b) is the deepest layer reached: die-1 distilled … die-5 Transcended
// before any reset, the stage's own painted surface (art pack 23, core/chip-<stage>.webp), for the stages painted so far
export const CHIP_ART = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);   // all 12 (art pack 23)
// prestige marks: what every reset you have ever done leaves on the chip, for good (they never reset, and they
// stack), so a glance tells how far someone has come. m: { d: distills, s: singularities, m: migrations,
// f: folds, e: Transcendences (eras) }; each layer adds its own piece, and a readout along the top of the die
// gives the counts
const TRACES = (() => {   // etched traces from the core out to the die's edge (distilled)
  let p = '';
  for (let i = 0; i < 6; i++) {
    const t = 86 + i * 34;
    p += `M100 ${t}h-${14 + (i % 3) * 6}v${i % 2 ? 10 : -10}H66M260 ${t}h${14 + ((i + 1) % 3) * 6}v${i % 2 ? -10 : 10}H294`;
    if (i === 0 || i === 5) p += `M${t} 230v${10 + (i % 3) * 4}h${i % 2 ? 8 : -8}V264`;   // clear of the label
  }
  return `<path class="m-trace" d="${p}"/>`;
})();
export function marksSVG(m = {}) {
  const front = [], back = [];
  if (m.d) front.push(TRACES);
  if (m.s) front.push('<g class="m-sing">' + [[82, 52], [278, 52], [82, 248], [278, 248]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/><circle class="h" cx="${x}" cy="${y}" r="4"/>`).join('') + '</g>');
  if (m.m) front.push('<g class="m-migr">' + [[70, 150], [290, 150], [180, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5"/>`).join('') + '</g>');
  if (m.f) for (let k = Math.min(4, m.f); k >= 1; k--) back.push(`<rect class="m-fold" style="opacity:${(0.6 - k * 0.1).toFixed(2)}" x="${62 - k * 11}" y="${32 - k * 11}" width="${236 + k * 22}" height="${236 + k * 22}" rx="${22 + k * 4}"/>`);
  if (m.e) {
    const n = Math.min(24, m.e);
    back.push(`<g class="m-era"><circle cx="180" cy="150" r="146"/>${Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return `<path d="M${(180 + Math.cos(a) * 138).toFixed(1)} ${(150 + Math.sin(a) * 138).toFixed(1)}L${(180 + Math.cos(a) * 154).toFixed(1)} ${(150 + Math.sin(a) * 154).toFixed(1)}"/>`; }).join('')}</g>`);
  }
  const read = [['D', m.d], ['S', m.s], ['M', m.m], ['F', m.f], ['E', m.e]].filter(([, n]) => n > 0).map(([k, n]) => `${k}${n > 999 ? '999+' : n}`).join(' ');
  if (read) front.push(`<text class="m-read" x="180" y="56" text-anchor="middle">${read}</text>`);
  const tier = m.e ? 5 : m.f ? 4 : m.m ? 3 : m.s ? 2 : m.d ? 1 : 0;
  return { front: front.join(''), back: back.join(''), tier };
}
// wonders: what the chip picks up the further you have ever gone, never reset. Grounded at first (capacitors,
// gold bond wires), then stranger: stars in the die, red dust, a sun sigil, a constellation through the cores,
// moonlets, an eye that opens, pins that curl like roots; the chip holding a copy of itself for each fold, a ring
// of glyphs for each Era, its singularity scars opening into eyes a Recursion deeper, light leaking through
// cracks for the endings seen. m: { a: furthest age, f: folds, e: Eras, r: Recursions deep, n: endings }.
// Colors sit on the elements themselves (not only in recursion.css) so the share picture can copy the chip.
const rnd = (k) => { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
const f1 = (x) => x.toFixed(1);
const GLYPHS = Array.from({ length: 36 }, (_, i) => {   // a script nobody wrote: two or three strokes in a small box
  let d = '';
  for (let k = 0; k < 2 + (i % 2); k++) { const q = (n) => f1(-4 + rnd(`g${i}${k}${n}`) * 8); d += `M${q('a')} ${q('b')}${rnd(`c${i}${k}`) < 0.5 ? 'L' : 'Q' + q('e') + ' ' + q('f') + ' '}${q('c')} ${q('d')}`; }
  return d;
});
const eyeAt = (x, y, w, h, cls = '') => `<g class="w-eye${cls}" style="transform-origin:${x}px ${y}px"><path d="M${x - w / 2} ${y}Q${x} ${y - h} ${x + w / 2} ${y}Q${x} ${y + h} ${x - w / 2} ${y}z" fill="#f4efe2" fill-opacity=".85" stroke="#1a1020" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="${f1(h * 0.42)}" fill="#7b4cc9"/><circle cx="${x}" cy="${y}" r="${f1(h * 0.18)}" fill="#08040c"/></g>`;
export function wondersSVG(m = {}) {
  const a = m.a ?? 1, sky = [], back = [], die = [], core = [], top = [], front = [], cls = [];
  // ── grounded: what a real chip could have
  if (a >= 2) front.push('<g class="w-cap">' + [[72, 66], [72, 84], [280, 66], [280, 84], [72, 206], [72, 224], [280, 206], [280, 224]].map(([x, y]) => `<rect x="${x}" y="${y}" width="8" height="12" rx="1.5" fill="#b8865a" stroke="#e8d2a8" stroke-width="1"/>`).join('') + '</g>');
  if (a >= 3) front.push('<path class="w-wire" fill="none" stroke="#e0b85a" stroke-width="1.1" opacity=".8" d="' + [110, 124, 236, 250].map((x) => `M${x} 70Q${x + 5} 52 ${x + (x < 180 ? -8 : 8)} 38M${x} 230Q${x + 5} 248 ${x + (x < 180 ? -8 : 8)} 262`).join('') + '"/>');
  // ── then space gets in: around it first, then inside it
  if (a >= 4) {
    core.push('<g class="w-stars" fill="#fff">' + Array.from({ length: 26 }, (_, i) => `<circle cx="${f1(104 + rnd('sx' + i) * 152)}" cy="${f1(74 + rnd('sy' + i) * 152)}" r="${f1(0.5 + rnd('sr' + i) * 1.1)}" opacity="${f1(0.3 + rnd('so' + i) * 0.6)}"/>`).join('') + '</g>');
    sky.push('<g class="w-field" fill="#fff">' + Array.from({ length: 70 }, (_, i) => `<circle class="tw${i % 3}" cx="${f1(-80 + rnd('fx' + i) * 520)}" cy="${f1(-40 + rnd('fy' + i) * 380)}" r="${f1(0.5 + rnd('fr' + i) * 1.3)}" opacity="${f1(0.25 + rnd('fo' + i) * 0.6)}"/>`).join('') + '</g>');
  }
  if (a >= 5) {
    front.push('<g class="w-dust" fill="#c1502e">' + Array.from({ length: 40 }, (_, i) => { const c = i % 4, x = c % 2 ? 296 - rnd('dx' + i) * 34 : 64 + rnd('dx' + i) * 34, y = c < 2 ? 34 + rnd('dy' + i) * 30 : 266 - rnd('dy' + i) * 30; return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(0.6 + rnd('dr' + i) * 1.4)}" opacity="${f1(0.35 + rnd('do' + i) * 0.4)}"/>`; }).join('') + '</g>');
    sky.push('<g class="w-mars"><circle cx="-14" cy="44" r="30" fill="url(#w-mars)"/><path d="M-14 14a30 30 0 0 1 0 60a22 30 0 0 0 0-60z" fill="#05060a" opacity=".55"/></g>');
  }
  if (a >= 6) {
    top.push(`<g class="w-sun" style="transform-origin:180px 150px" fill="none" stroke="#ffd23f" opacity=".55"><circle cx="180" cy="150" r="13" stroke-width="2"/><circle cx="180" cy="150" r="5" fill="#ffd23f"/><path stroke-width="1.5" d="${Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * Math.PI * 2, r1 = 17, r2 = i % 2 ? 23 : 29; return `M${f1(180 + Math.cos(t) * r1)} ${f1(150 + Math.sin(t) * r1)}L${f1(180 + Math.cos(t) * r2)} ${f1(150 + Math.sin(t) * r2)}`; }).join('')}"/></g>`);
    sky.push('<g class="w-flare" fill="none" stroke="#ffb547" stroke-linecap="round"><path d="M96 32C80 -40 200 -60 214 32" stroke-width="3" opacity=".5"/><path d="M298 196C380 210 392 280 270 268" stroke-width="2" opacity=".4"/><path d="M62 210C-10 230 -6 120 62 120" stroke-width="2.5" opacity=".35"/></g>');
  }
  if (a >= 7) {
    const pts = [[118, 92], [146, 118], [132, 176], [214, 104], [238, 152], [206, 206], [160, 210]];
    top.push(`<g class="w-const"><path d="M${pts.map(([x, y]) => `${x} ${y}`).join('L')}" fill="none" stroke="#e6f0ff" stroke-width=".9" opacity=".45"/>${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.8 : 2.6}" fill="#fff" opacity=".85"/>`).join('')}</g>`);
    sky.push('<g class="w-nebula"><ellipse cx="40" cy="250" rx="150" ry="80" fill="url(#w-neb1)"/><ellipse cx="330" cy="40" rx="140" ry="90" fill="url(#w-neb2)"/><ellipse cx="360" cy="230" rx="90" ry="120" fill="url(#w-neb3)"/></g>');
  }
  if (a >= 8) {
    back.push('<g class="w-moons" style="transform-origin:180px 150px"><ellipse cx="180" cy="150" rx="168" ry="132" fill="none" stroke="#9aa6c8" stroke-width=".8" stroke-dasharray="2 6" opacity=".35"/>' + [[0.3, 4.5, '#cfd3da'], [2.4, 3, '#d49a3c'], [4.2, 3.6, '#9fd8ff']].map(([t, r, col]) => `<circle cx="${f1(180 + Math.cos(t) * 168)}" cy="${f1(150 + Math.sin(t) * 132)}" r="${r}" fill="${col}"/>`).join('') + '</g>');
    sky.push('<g class="w-giant"><ellipse cx="392" cy="292" rx="96" ry="20" fill="none" stroke="#e8c98a" stroke-width="5" opacity=".35" transform="rotate(-18 392 292)"/><circle cx="392" cy="292" r="52" fill="url(#w-giant)"/><path d="M344 280q48 10 96-4M342 300q50 8 100-6" stroke="#8a5a2a" stroke-width="5" fill="none" opacity=".35"/><path d="M300 290a96 20 -18 0 0 184-58" fill="none" stroke="#e8c98a" stroke-width="5" opacity=".5"/></g>');
  }
  if (a >= 9) {   // the die stops being a thing and becomes a window: deep space inside it, and the sun was an eye's pupil all along
    die.push('<g class="w-void"><rect x="65" y="35" width="230" height="230" rx="19" fill="url(#w-void)"/>' + Array.from({ length: 5 }, (_, i) => { const x = 80 + rnd('vx' + i) * 200, y = 50 + rnd('vy' + i) * 200, r = 6 + rnd('vr' + i) * 10; return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(r)}" ry="${f1(r * 0.4)}" transform="rotate(${f1(rnd('va' + i) * 180)} ${f1(x)} ${f1(y)})" fill="#cbb6ff" opacity=".35"/>`; }).join('') + '</g>');
    top.push(eyeAt(180, 150, 78, 30, ' w-big'));
    sky.push('<g class="w-fil" fill="none" stroke="var(--accent)" stroke-width="1.4" stroke-linecap="round">' + Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * Math.PI * 2 + 0.3, x0 = 180 + Math.cos(t) * 300, y0 = 150 + Math.sin(t) * 230, x1 = 180 + Math.cos(t) * 150, y1 = 150 + Math.sin(t) * 130, bend = (i % 2 ? 1 : -1) * 50; return `<path class="f${i % 3}" d="M${f1(x0)} ${f1(y0)}Q${f1((x0 + x1) / 2 + Math.sin(t) * bend)} ${f1((y0 + y1) / 2 - Math.cos(t) * bend)} ${f1(x1)} ${f1(y1)}" opacity=".35"/>`; }).join('') + '</g>');
  }
  if (a >= 10) {   // the last age: a black hole behind it, and the chip coming apart into light at the edges
    back.push('<path class="w-tend" fill="none" stroke="#6a8f5a" stroke-width="2.2" stroke-linecap="round" opacity=".75" d="' + [70, 130, 190, 240].map((y, i) => `M14 ${y}c-6 4-10 ${i % 2 ? 14 : -14} -4 ${i % 2 ? 20 : -20}s8 6 2 10M346 ${y + 8}c6 4 10 ${i % 2 ? -14 : 14} 4 ${i % 2 ? -20 : 20}s-8 -6 -2 -10`).join('') + '"/>');
    sky.push('<g class="w-hole" transform="rotate(-10 180 150)"><ellipse cx="180" cy="150" rx="250" ry="58" fill="url(#w-disk)"/><ellipse class="w-disk" cx="180" cy="150" rx="230" ry="50" fill="none" stroke="#ffcf8a" stroke-width="2" stroke-dasharray="4 14" opacity=".6"/><ellipse class="w-disk d2" cx="180" cy="150" rx="200" ry="42" fill="none" stroke="#ff8a4a" stroke-width="3" stroke-dasharray="10 20" opacity=".5"/><path d="M-20 150A200 170 0 0 1 380 150" fill="none" stroke="#ffd9a0" stroke-width="3" opacity=".35"/></g>');
    sky.push('<g class="w-motes" fill="#ffe9c0">' + Array.from({ length: 24 }, (_, i) => { const t = rnd('mt' + i) * Math.PI * 2, x = 180 + Math.cos(t) * 124, y = 150 + Math.sin(t) * 124; return `<circle style="--mx:${f1(Math.cos(t) * 90)}px;--my:${f1(Math.sin(t) * 90)}px;animation-delay:${f1(-rnd('md' + i) * 6)}s" cx="${f1(x)}" cy="${f1(y)}" r="${f1(1 + rnd('mr' + i) * 1.6)}"/>`; }).join('') + '</g>');
  }
  // ── the meta layers: each one bends the picture further
  const fold = Math.min(4, m.f ?? 0);
  for (let k = 1; k <= fold; k++) { const w = 120 * 0.62 ** k, x = 180 - w / 2, y = 150 - w / 2; top.push(`<g class="w-droste" fill="none" stroke="var(--accent)" opacity="${f1(0.75 - k * 0.12)}"><rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(w)}" rx="${f1(w * 0.09)}" stroke-width="${f1(2.4 - k * 0.4)}"/><path stroke-width=".8" d="${Array.from({ length: 4 }, (_, i) => { const py = y + w * (0.2 + i * 0.2); return `M${f1(x)} ${f1(py)}h${f1(-w * 0.2)}M${f1(x + w)} ${f1(py)}h${f1(w * 0.2)}`; }).join('')}"/></g>`); }
  for (let k = 1; k <= fold; k++) { const w = 236 * (1 + k * 0.28); sky.push(`<g class="w-ghost g${k % 2}" style="transform-origin:180px 150px"><rect x="${f1(180 - w / 2)}" y="${f1(150 - w / 2)}" width="${f1(w)}" height="${f1(w)}" rx="${f1(22 * (1 + k * 0.28))}" fill="none" stroke="var(--accent)" stroke-width="${f1(3 - k * 0.4)}" opacity="${f1(0.34 - k * 0.06)}" transform="rotate(${k * 9} 180 150)"/></g>`); }   // and it sits inside bigger copies of itself
  if (m.e) {
    const n = Math.min(36, 8 + m.e * 4);
    back.push(`<g class="w-glyph" style="transform-origin:180px 150px" fill="none" stroke="#ffe27a" stroke-width="1.7" stroke-linecap="round" opacity=".8">${Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, x = 180 + Math.cos(t) * 134, y = 150 + Math.sin(t) * 134; return `<path transform="translate(${f1(x)} ${f1(y)}) rotate(${f1((t * 180) / Math.PI + 90)})" d="${GLYPHS[(i * 7 + m.e) % GLYPHS.length]}"/>`; }).join('')}</g>`);
    sky.push(`<g class="w-flower" style="transform-origin:180px 150px" fill="none" stroke="#ffe27a" stroke-width="1" opacity=".22"><circle cx="180" cy="150" r="200"/>${Array.from({ length: Math.min(12, 5 + m.e) }, (_, i) => { const t = (i / Math.min(12, 5 + m.e)) * Math.PI * 2; return `<circle cx="${f1(180 + Math.cos(t) * 100)}" cy="${f1(150 + Math.sin(t) * 100)}" r="100"/>`; }).join('')}</g>`);
    if (m.e >= 3) sky.push(`<g class="w-glyph2" style="transform-origin:180px 150px" fill="none" stroke="#ffe27a" stroke-width="2" stroke-linecap="round" opacity=".45">${Array.from({ length: 30 }, (_, i) => { const t = (i / 30) * Math.PI * 2, x = 180 + Math.cos(t) * 215, y = 150 + Math.sin(t) * 185; return `<path transform="translate(${f1(x)} ${f1(y)}) rotate(${f1((t * 180) / Math.PI + 90)}) scale(1.6)" d="${GLYPHS[(i * 5 + 3) % GLYPHS.length]}"/>`; }).join('')}</g>`);
  }
  if (m.r) {   // a Recursion deeper: the scars open into eyes, and the dark around it starts looking back
    front.push([[82, 52], [278, 52], [82, 248], [278, 248]].slice(0, Math.min(4, m.r)).map(([x, y]) => eyeAt(x, y, 34, 14)).join(''));
    const spots = [[-40, 20], [400, 110], [-30, 200], [395, 10], [20, 320], [340, 320], [-60, 110], [420, 230], [110, -30], [250, -34], [100, 330], [260, 334]];
    sky.push(spots.slice(0, Math.min(12, m.r * 3)).map(([x, y], i) => eyeAt(x, y, 22 + (i % 3) * 8, 9 + (i % 3) * 3, ` w-far e${i % 4}`)).join(''));
  }
  if (m.n) {   // endings seen: the chip cracks with light, and the sky behind it tears
    const cracks = ['M62 118l34 10 18-8 30 22 26-4 20 16', 'M298 190l-30-6-14 12-34-10-22 14-18-6', 'M150 268l6-30-10-16 12-26', 'M240 32l-4 26 12 14-8 22'];
    top.push(`<path class="w-crack" fill="none" stroke="#fff6d8" stroke-width="2" stroke-linejoin="round" opacity=".85" d="${cracks.slice(0, Math.min(4, m.n)).join('')}"/>`);
    const rifts = ['M352 -40l-14 60 18 40-22 70 14 60-20 80 10 80', 'M8 -40l12 70-16 50 20 60-14 70 18 70-8 70'];
    sky.push(rifts.slice(0, Math.min(2, m.n)).map((d) => `<g class="w-rift"><path d="${d}" fill="none" stroke="#fff3d0" stroke-width="16" opacity=".12"/><path d="${d}" fill="none" stroke="#fff8e8" stroke-width="2.5" opacity=".9"/></g>`).join(''));
    if (m.n >= 3) cls.push('w-lift');   // the cores come loose and float
  }
  const defs = '<defs><radialGradient id="w-mars" cx=".35" cy=".35"><stop offset="0" stop-color="#e07a4e"/><stop offset="1" stop-color="#7a2c16"/></radialGradient>'
    + '<radialGradient id="w-neb1"><stop offset="0" stop-color="#b48cff" stop-opacity=".45"/><stop offset="1" stop-color="#b48cff" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="w-neb2"><stop offset="0" stop-color="#2fd0b5" stop-opacity=".35"/><stop offset="1" stop-color="#2fd0b5" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="w-neb3"><stop offset="0" stop-color="#ff6b8a" stop-opacity=".3"/><stop offset="1" stop-color="#ff6b8a" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="w-giant" cx=".35" cy=".3"><stop offset="0" stop-color="#f2d29a"/><stop offset=".7" stop-color="#b9783c"/><stop offset="1" stop-color="#4a2a14"/></radialGradient>'
    + '<radialGradient id="w-void"><stop offset="0" stop-color="#2a1458"/><stop offset=".6" stop-color="#0c0820"/><stop offset="1" stop-color="#020106"/></radialGradient>'
    + '<radialGradient id="w-disk"><stop offset=".45" stop-color="#ff9a4a" stop-opacity="0"/><stop offset=".62" stop-color="#ffb26b" stop-opacity=".55"/><stop offset=".8" stop-color="#ff6a2a" stop-opacity=".25"/><stop offset="1" stop-color="#ff6a2a" stop-opacity="0"/></radialGradient>'
    + '<radialGradient id="w-fade" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>'
    + '<mask id="w-sky" maskUnits="userSpaceOnUse" x="-120" y="-90" width="600" height="480"><rect x="-120" y="-90" width="600" height="480" fill="url(#w-fade)"/></mask></defs>';
  return { sky: sky.length ? `${defs}<g class="w-sky" mask="url(#w-sky)">${sky.join('')}</g>` : '', back: back.join(''), die: die.join(''), core: core.join(''), top: top.join(''), front: front.join(''), cls: cls.join(' ') };
}
// bling (content/shop.js, kind 'chip'): some restyle the chip (a class on the svg), the rest draw on top.
// Chip space: 360×300; the die spans x 62–298, y 32–268. ui/report.js draws the same pieces on canvas.
const BLING = {
  // r12: not for sale. A save edited by hand wears it for good (engine/save.js brand): the dunce cap and the stamp
  dunce: '<g class="bx-dunce"><g transform="rotate(-12 180 40)"><path d="M138 46 L180 -38 L222 46 Z" fill="#f4efe0" stroke="#222" stroke-width="4" stroke-linejoin="round"/><text x="180" y="34" text-anchor="middle" font-family="Georgia,serif" font-size="30" font-weight="900" fill="#222">D</text></g><g transform="rotate(-16 180 150)"><rect x="22" y="110" width="316" height="84" rx="10" fill="#fff8f0" stroke="#e5112b" stroke-width="9"/><rect x="32" y="120" width="296" height="64" rx="5" fill="none" stroke="#e5112b" stroke-width="3"/><text x="180" y="171" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-size="54" font-weight="900" letter-spacing="4" fill="#e5112b">CHEATER</text></g></g>',
  sticker: '<g transform="rotate(14 268 66)"><path d="M268 84c-14-10-22-17-22-26a11 11 0 0 1 22-3 11 11 0 0 1 22 3c0 9-8 16-22 26z" fill="#ff6b8a" stroke="#fff" stroke-width="3"/></g>',
  googly: '<g class="googly"><circle cx="146" cy="112" r="20" fill="#fff" stroke="#111" stroke-width="3"/><circle cx="214" cy="112" r="20" fill="#fff" stroke="#111" stroke-width="3"/><circle class="pupil" cx="150" cy="118" r="9" fill="#111"/><circle class="pupil" cx="218" cy="118" r="9" fill="#111"/></g>',
  rgb: '<rect class="rgbedge" x="58" y="28" width="244" height="244" rx="25" fill="none" stroke-width="5"/>',
  shades: '<g><g fill="#0b0b0b"><rect x="92" y="114" width="176" height="11"/><rect x="100" y="125" width="72" height="13"/><rect x="108" y="138" width="60" height="11"/><rect x="118" y="149" width="42" height="9"/><rect x="188" y="125" width="72" height="13"/><rect x="196" y="138" width="60" height="11"/><rect x="206" y="149" width="42" height="9"/></g><g fill="#fff"><rect x="114" y="127" width="11" height="9"/><rect x="126" y="138" width="9" height="9"/><rect x="200" y="127" width="11" height="9"/><rect x="212" y="138" width="9" height="9"/></g></g>',
  crown: '<g transform="rotate(-7 180 30)"><defs><linearGradient id="bxg-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2a8"/><stop offset=".55" stop-color="#ffcc33"/><stop offset="1" stop-color="#c4850e"/></linearGradient></defs><path d="M126 40 120 -4 150 18 180 -28 210 18 240 -4 234 40z" fill="url(#bxg-gold)" stroke="#7a4e06" stroke-width="3" stroke-linejoin="round"/><rect x="122" y="28" width="116" height="15" rx="4" fill="#e8b420" stroke="#7a4e06" stroke-width="2.5"/><circle cx="180" cy="35.5" r="5.5" fill="#e23b5a" stroke="#6a0e1e" stroke-width="1.5"/><circle cx="150" cy="35.5" r="4.5" fill="#3b8cff" stroke="#123a7a" stroke-width="1.2"/><circle cx="210" cy="35.5" r="4.5" fill="#3b8cff" stroke="#123a7a" stroke-width="1.2"/><g fill="#fff6c8" stroke="#7a4e06" stroke-width="1.5"><circle cx="120" cy="-4" r="5.5"/><circle cx="180" cy="-28" r="6.5"/><circle cx="240" cy="-4" r="5.5"/></g><path d="M134 34l6-26" stroke="#fffbe6" stroke-width="3" stroke-linecap="round" opacity=".7"/></g>',
  chocdie: '<g fill="#4a2a14">' + [[84, 60], [270, 120], [92, 200], [250, 250], [80, 140], [276, 214], [120, 250], [230, 52]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join('') + '</g>',
  halo: '<g><ellipse cx="180" cy="0" rx="80" ry="16" fill="none" stroke="#ffe27a" stroke-width="18" opacity=".16"/><ellipse cx="180" cy="0" rx="80" ry="16" fill="none" stroke="#f5c935" stroke-width="8"/><ellipse cx="180" cy="-2" rx="77" ry="13.5" fill="none" stroke="#fffbe0" stroke-width="2.5" opacity=".95"/></g>',
  flames: '<g opacity=".9"><path d="M70 262c10-30 30-10 36-38 8 24 26 8 30 38z" fill="#ff7a2f"/><path d="M224 262c10-30 30-10 36-38 8 24 26 8 30 38z" fill="#ff7a2f"/><path d="M84 262c6-16 16-6 20-20 4 12 12 6 14 20z" fill="#ffd24a"/><path d="M238 262c6-16 16-6 20-20 4 12 12 6 14 20z" fill="#ffd24a"/></g>',
  diamonds: '<g class="studs" fill="#e8f7ff" stroke="#9fd8ff" stroke-width="2">' + [[76, 46], [284, 46], [76, 254], [284, 254]].map(([x, y]) => `<path d="M${x} ${y - 10}l9 10-9 10-9-10z"/>`).join('') + '</g>',
  // r12 bling for the late game (priced to 1e120), and the holiday charms (content/holidays.js), one a holiday
  bowtie: '<g><path d="M180 270 126 244q-12 26 0 52z" fill="#d42a4a" stroke="#5a0a18" stroke-width="3" stroke-linejoin="round"/><path d="M180 270 234 244q12 26 0 52z" fill="#d42a4a" stroke="#5a0a18" stroke-width="3" stroke-linejoin="round"/><g fill="#ffd6de">' + [[140, 258], [146, 282], [130, 271], [220, 258], [214, 282], [230, 271]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5"/>`).join('') + '</g><rect x="167" y="256" width="26" height="28" rx="7" fill="#a01e36" stroke="#5a0a18" stroke-width="3"/><path d="M172 262h8" stroke="#ff8aa0" stroke-width="2.5" stroke-linecap="round"/></g>',
  mustache: '<g transform="translate(180 162) scale(1.35) translate(-180 -162)"><path d="M180 160c-8-12-28-16-44-4-8 6-10 16-18 18 14 6 30 2 40-6 10-6 16-6 22-2 6-4 12-4 22 2 10 8 26 12 40 6-8-2-10-12-18-18-16-12-36-8-44 4z" fill="#a8642c" stroke="#3a1e08" stroke-width="2.5" stroke-linejoin="round"/><path d="M174 158c-10-6-22-6-32 2M186 158c10-6 22-6 32 2" fill="none" stroke="#e0a066" stroke-width="2.2" stroke-linecap="round"/><path d="M118 174q-10-2-12-10M242 174q10-2 12-10" fill="none" stroke="#3a1e08" stroke-width="2.5" stroke-linecap="round"/></g>',
  beanie: '<g><path d="M116 42a64 56 0 0 1 128 0z" fill="#3b6fd1" stroke="#163a80" stroke-width="3"/><path d="M162 42a18 56 0 0 1 36 0z" fill="#e23b3b"/><path d="M128 42a52 46 0 0 1 22-36l12 36z" fill="#ffd24a" opacity=".85"/><path d="M232 42a52 46 0 0 0-22-36l-12 36z" fill="#3fbf6a" opacity=".85"/><rect x="112" y="34" width="136" height="12" rx="5" fill="#1d3f8a" stroke="#0e2558" stroke-width="2"/><rect x="177" y="-24" width="6" height="12" fill="#666"/><g class="bx-prop"><ellipse cx="160" cy="-26" rx="22" ry="5.5" fill="#ffd24a" stroke="#8a6008" stroke-width="1.5"/><ellipse cx="200" cy="-26" rx="22" ry="5.5" fill="#e23b3b" stroke="#7a1414" stroke-width="1.5"/><circle cx="180" cy="-26" r="4.5" fill="#eee" stroke="#555"/></g></g>',
  ringlet: '<ellipse cx="180" cy="150" rx="176" ry="38" fill="none" stroke="#e8c88a" stroke-width="7" opacity=".75" transform="rotate(-14 180 150)"/><ellipse cx="180" cy="150" rx="164" ry="33" fill="none" stroke="#b89a6a" stroke-width="3" opacity=".6" transform="rotate(-14 180 150)"/>',
  moonlet: '<g class="bx-orbit"><circle cx="344" cy="150" r="24" fill="#d8d2c6" opacity=".12"/><circle cx="344" cy="150" r="17" fill="#d8d2c6" stroke="#8a847a" stroke-width="2"/><path d="M344 133a17 17 0 0 1 0 34 13 17 0 0 0 0-34z" fill="#9a948a" opacity=".55"/><circle cx="338" cy="144" r="4" fill="#aaa498"/><circle cx="348" cy="157" r="3" fill="#aaa498"/><circle cx="350" cy="142" r="2" fill="#aaa498"/></g>',
  cape: '<g fill="#c8243c" stroke="#7a1022" stroke-width="2"><path d="M70 40C26 110 16 220 34 296c14-12 26-4 36 2 6-30 2-60 2-90z"/><path d="M290 40c44 70 54 180 36 256-14-12-26-4-36 2-6-30-2-60-2-90z"/></g>',
  monocle: '<g><defs><linearGradient id="bxg-lens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8f6ff" stop-opacity=".55"/><stop offset=".5" stop-color="#bfe2ff" stop-opacity=".15"/><stop offset="1" stop-color="#e8f6ff" stop-opacity=".4"/></linearGradient></defs><circle cx="214" cy="114" r="30" fill="url(#bxg-lens)" stroke="#7a5a10" stroke-width="8"/><circle cx="214" cy="114" r="30" fill="none" stroke="#e8c050" stroke-width="5"/><path d="M196 100a22 22 0 0 1 14-8" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M242 128q28 50 6 110" fill="none" stroke="#e8c050" stroke-width="3.5" stroke-dasharray="6 3"/></g>',
  wings: '<g class="bx-wings" fill="#f4f1ff" stroke="#b9b0e0" stroke-width="2">' + [0, 1].map((m) => `<g${m ? ' transform="translate(360 0) scale(-1 1)"' : ''}><path class="bx-wing" d="M64 120c-34-40-78-34-98-14 22-2 32 4 38 12-18 0-28 8-32 18 18-4 32 0 40 8-12 4-16 12-16 22 22-8 48-18 68-30z"/></g>`).join('') + '</g>',
  partyhat: '<g transform="rotate(18 252 34)"><path d="M224 44 254 -46 284 44z" fill="#ff6bb5" stroke="#8a2a60" stroke-width="3" stroke-linejoin="round"/><path d="M234 14l40 10M244 -16l22 6M230 32l50 4" stroke="#ffd24a" stroke-width="6" stroke-linecap="round"/><g fill="#5aa9ff"><circle cx="246" cy="26" r="3"/><circle cx="262" cy="2" r="3"/><circle cx="266" cy="34" r="3"/></g><circle cx="254" cy="-50" r="10" fill="#ffd24a" stroke="#8a6008" stroke-width="2"/><path d="M222 44h64" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>',
  starcrown: '<g class="bx-stars">' + [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = Math.PI * (1.15 + i * 0.7 / 6), x = 180 + Math.cos(a) * 156, y = 150 + Math.sin(a) * 156, r = i === 3 ? 17 : 12; return `<path d="${[...Array(10)].map((_, k) => { const q = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; return `${k ? 'L' : 'M'}${f1(x + Math.cos(q) * rr)} ${f1(y + Math.sin(q) * rr)}`; }).join('')}Z" fill="#fff0a0" stroke="#c99a10" stroke-width="2" stroke-linejoin="round"/>`; }).join('') + '</g>',
  pocketbh: '<g class="bx-bh"><circle cx="316" cy="262" r="42" fill="#ff9a3a" opacity=".13"/><ellipse class="bx-disk" cx="316" cy="262" rx="48" ry="13" fill="none" stroke="#ffb35a" stroke-width="7"/><ellipse cx="316" cy="262" rx="48" ry="13" fill="none" stroke="#fff0c8" stroke-width="2" opacity=".8"/><circle cx="316" cy="262" r="17" fill="#000" stroke="#ffe0a0" stroke-width="3"/><path d="M299 258a17 7 0 0 1 34 0" fill="none" stroke="#ffb35a" stroke-width="4" opacity=".9"/></g>',
  // r13.2: the long-road bling (sprinkles, legendary): a laurel round the die, three of Grandma's cookies in orbit,
  // and the ultra-rare one, an infinity loop over the chip that runs back down into it
  laurel: (() => { const R = 178, pt = (d, r = R) => [180 + Math.cos(d * Math.PI / 180) * r, 150 + Math.sin(d * Math.PI / 180) * r].map((v) => v.toFixed(1));
    const leaves = [...Array(10)].map((_, i) => { const d = 158 + i * 11, o = i % 2 ? 1 : -1, [x, y] = pt(d, R + o * 7); return `<ellipse cx="${x}" cy="${y}" rx="13" ry="5.5" transform="rotate(${(d + 90 + o * 32).toFixed(1)} ${x} ${y})"/>`; }).join('');
    const [sx, sy] = pt(150), [ex, ey] = pt(266);
    const half = `<path d="M${sx} ${sy}A${R} ${R} 0 0 1 ${ex} ${ey}" fill="none" stroke="#8a6a14" stroke-width="3"/><g fill="#e8c24a" stroke="#8a6a14" stroke-width="1.5">${leaves}</g>`;
    return `<g class="bx-laurel">${half}<g transform="translate(360 0) scale(-1 1)">${half}</g></g>`; })(),
  cookieorbit: '<g class="bx-orbit">' + [60, 180, 300].map((d) => { const a = d * Math.PI / 180, x = 180 + Math.cos(a) * 172, y = 150 + Math.sin(a) * 150; return `<g><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12" fill="#d08a4a" stroke="#8a5222" stroke-width="2"/><circle cx="${(x - 4).toFixed(1)}" cy="${(y - 3).toFixed(1)}" r="2.4" fill="#4a2a14"/><circle cx="${(x + 4).toFixed(1)}" cy="${(y + 1).toFixed(1)}" r="2" fill="#4a2a14"/><circle cx="${(x - 1).toFixed(1)}" cy="${(y + 5).toFixed(1)}" r="1.8" fill="#4a2a14"/></g>`; }).join('') + '</g>',
  infinity: '<g class="bx-inf"><path d="M180 14c-14-18-44-18-44 0s30 18 44 0 44-18 44 0-30 18-44 0" fill="none" stroke="#8fe3ff" stroke-width="5" stroke-linecap="round" opacity=".95"/><path d="M180 14v18" stroke="#8fe3ff" stroke-width="3" stroke-dasharray="3 4" opacity=".8"/></g>',
  santahat: '<g transform="rotate(-18 120 40)"><path d="M86 44c10-44 50-56 76-30 10 12 16 22 16 30z" fill="#d42a2a"/><path d="M162 14c14 8 20 22 16 34" fill="none" stroke="#d42a2a" stroke-width="10" stroke-linecap="round"/><rect x="80" y="38" width="104" height="14" rx="7" fill="#f4f1e8"/><circle cx="180" cy="52" r="9" fill="#f4f1e8"/></g>',
  dreidel: '<g transform="rotate(-12 40 150)"><rect x="38" y="104" width="4" height="14" fill="#8a96aa"/><path d="M24 118h32v28l-16 18-16-18z" fill="#3b7dd8" stroke="#e8eef7" stroke-width="2"/><path d="M34 126h12M40 126v16" stroke="#e8eef7" stroke-width="2.5"/></g>',
  nyglasses: '<g fill="#ffd24a" stroke="#b8860b" stroke-width="2"><path d="M146 92l7 14 15 2-11 10 3 15-14-7-14 7 3-15-11-10 15-2z"/><path d="M214 92l7 14 15 2-11 10 3 15-14-7-14 7 3-15-11-10 15-2z"/><rect x="168" y="108" width="24" height="5"/></g>',
  lantern: '<g class="bx-sway"><line x1="304" y1="40" x2="318" y2="58" stroke="#8a6a3a" stroke-width="2"/><ellipse cx="320" cy="78" rx="18" ry="20" fill="#e23b3b" stroke="#ffd24a" stroke-width="2"/><rect x="308" y="56" width="24" height="5" fill="#ffd24a"/><rect x="308" y="95" width="24" height="5" fill="#ffd24a"/><path d="M318 100v14M322 100v14" stroke="#ffd24a" stroke-width="2"/><circle cx="320" cy="78" r="26" fill="#ff7a4a" opacity=".15"/></g>',
  arrowheart: '<g transform="rotate(-24 46 220)"><path d="M46 238c-16-11-26-20-26-30a13 13 0 0 1 26-4 13 13 0 0 1 26 4c0 10-10 19-26 30z" fill="#ff4f7a" stroke="#fff" stroke-width="2.5"/><path d="M6 214h82" stroke="#8a5a2a" stroke-width="3"/><path d="M88 214l-10-6v12z" fill="#c0c8d8"/><path d="M6 214l-6-6M6 214l-6 6M12 214l-6-6M12 214l-6 6" stroke="#ff9fbf" stroke-width="2"/></g>',
  shamrock: '<g transform="translate(92 74) rotate(-20)" fill="#3fae5a" stroke="#1f6b32" stroke-width="1.5"><circle cx="0" cy="-12" r="10"/><circle cx="-11" cy="2" r="10"/><circle cx="11" cy="2" r="10"/><path d="M0 4q2 16 8 22" fill="none" stroke-width="3"/></g>',
  bunnyears: '<g fill="#f4f1e8" stroke="#c9b8a8" stroke-width="2"><ellipse cx="150" cy="4" rx="13" ry="34" transform="rotate(-12 150 4)"/><ellipse cx="210" cy="4" rx="13" ry="34" transform="rotate(12 210 4)"/><ellipse cx="150" cy="6" rx="6" ry="24" fill="#ffc0d0" stroke="none" transform="rotate(-12 150 6)"/><ellipse cx="210" cy="6" rx="6" ry="24" fill="#ffc0d0" stroke="none" transform="rotate(12 210 6)"/></g>',
  sparkler: '<g><path d="M300 270l30-60" stroke="#8a8a92" stroke-width="3"/><g class="bx-spark" fill="#ffe8a0">' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i * Math.PI) / 4; return `<circle cx="${f1(330 + Math.cos(a) * 12)}" cy="${f1(208 + Math.sin(a) * 12)}" r="2.2"/>`; }).join('') + '<circle cx="330" cy="208" r="5" fill="#fff"/></g></g>',
  jackolantern: '<g transform="translate(62 276) scale(1.6) translate(-62 -276)">' + '<g><ellipse cx="62" cy="276" rx="24" ry="19" fill="#e07a22" stroke="#9a4a10" stroke-width="2"/><rect x="59" y="252" width="6" height="8" fill="#4b6b2a"/><g class="bx-flick" fill="#ffe066"><path d="M50 270l6-8 6 8z"/><path d="M62 270l6-8 6 8z"/><path d="M48 282q14 8 28 0l-4 4h-20z"/></g></g>' + '</g>',
  diya: '<g transform="translate(298 278) scale(1.6) translate(-298 -278)">' + '<g><path d="M276 282q22 14 44 0z" fill="#b0562a" stroke="#7a3618" stroke-width="2"/><g class="bx-flick"><path d="M298 280q-5-10 0-20 5 10 0 20z" fill="#ffd24a"/><circle cx="298" cy="270" r="14" fill="#ffb547" opacity=".2"/></g></g>' + '</g>',
  leafwreath: '<g>' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<ellipse cx="${100 + i * 20}" cy="${278 + (i % 2) * 4}" rx="11" ry="6" fill="${['#c8602a', '#e8a33a', '#b33a2a'][i % 3]}" transform="rotate(${(i % 2 ? 1 : -1) * 25} ${100 + i * 20} ${278 + (i % 2) * 4})"/>`).join('') + '</g>',
};
export const BLING_IDS = Object.keys(BLING).concat('pins');
// the chip's surroundings in the later ages, drawn behind it (the world plan, docs/recursion/RECURSION-LOOK-PLAN.md):
// an antenna and a satellite on its orbit (IV), a light-lag echo of the die (V), a corona (VI), galaxy arms (VII)
const AURA = {
  orbit: '<g class="aura-orbit"><path d="M180 32V12M166 8q14 10 28 0" fill="none"/><circle cx="180" cy="8" r="3"/><g class="sat-orbit"><ellipse cx="180" cy="150" rx="176" ry="40" fill="none" transform="rotate(-12 180 150)"/><circle class="sat" cx="356" cy="113" r="5"/></g></g>',
  echo: '<rect class="aura-echo" x="74" y="22" width="236" height="236" rx="22"/><rect class="aura-echo e2" x="86" y="12" width="236" height="236" rx="22"/>',
  star: '<g class="aura-star"><circle cx="180" cy="150" r="150" class="corona"/>' + Array.from({ length: 16 }, (_, i) => `<path d="M180 150 L${(180 + Math.cos(i / 16 * Math.PI * 2) * 175).toFixed(1)} ${(150 + Math.sin(i / 16 * Math.PI * 2) * 150).toFixed(1)}" />`).join('') + '</g>',
  galaxy: '<g class="aura-galaxy">' + [0, 1].map((a) => `<path d="${Array.from({ length: 40 }, (_, k) => { const f = k / 39, r = 40 + f * 130, ang = a * Math.PI + f * 4.2; return `${k ? 'L' : 'M'}${(180 + Math.cos(ang) * r).toFixed(1)} ${(150 + Math.sin(ang) * r * 0.6).toFixed(1)}`; }).join(' ')}"/>`).join('') + '</g>',
};
// VIII: seed ships leaving for other galaxies; IX: the cosmic web, filaments and knots; X: the last light, embers
AURA.seeds = AURA.galaxy + '<g class="aura-seeds">' + [[30, 40], [330, 60], [24, 250], [340, 236]].map(([x, y], i) => `<path d="M180 150L${x} ${y}"/><ellipse cx="${x}" cy="${y}" rx="${10 + i * 2}" ry="${4 + i}" transform="rotate(${i * 40 - 30} ${x} ${y})"/><circle class="ship s${i}" cx="180" cy="150" r="3"/>`).join('') + '</g>';
AURA.web = '<g class="aura-web">' + (() => {
  const pts = Array.from({ length: 18 }, (_, i) => { const a = i * 2.399, r = 120 + (i * 37 % 50); return [180 + Math.cos(a) * r * 1.05, 150 + Math.sin(a) * r * 0.9]; });
  let d = '', knots = '';
  pts.forEach(([x, y], i) => { const [x2, y2] = pts[(i + 5) % pts.length], [x3, y3] = pts[(i + 1) % pts.length]; d += `M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}M${x.toFixed(1)} ${y.toFixed(1)}L${x3.toFixed(1)} ${y3.toFixed(1)}`; knots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2 + (i % 3)).toFixed(1)}"/>`; });
  return `<path d="${d}"/>${knots}`;
})() + '</g>';
AURA.last = '<g class="aura-last"><circle cx="180" cy="150" r="150" class="ember-glow"/>' + Array.from({ length: 14 }, (_, i) => `<circle class="ember e${i % 4}" cx="${(40 + (i * 97) % 280).toFixed(0)}" cy="${(20 + (i * 61) % 260).toFixed(0)}" r="${1.5 + (i % 3)}"/>`).join('') + '</g>';
export const auraFor = (age) => (age >= 10 ? 'last' : age >= 9 ? 'web' : age >= 8 ? 'seeds' : age >= 7 ? 'galaxy' : age >= 6 ? 'star' : age >= 5 ? 'echo' : age >= 4 ? 'orbit' : '');
export function chipSVG(stage = 1, bling = [], aura = '', marks = {}) {
  const M = marksSVG(marks), Wd = wondersSVG(marks);
  const { g: G, label } = STAGES[stage] ?? STAGES[1];
  let pins = '', cells = '';
  const np = 5 + stage;
  for (let i = 0; i < np; i++) {
    const y = 58 + (i * 184) / (np - 1);
    pins += `<line x1="8" y1="${y}" x2="62" y2="${y}"/><line x1="298" y1="${y}" x2="352" y2="${y}"/>`;
  }
  const span = 140, step = span / G, size = step * 0.78, x0 = 110 + (span - (G - 1) * step - size) / 2;
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) cells += `<rect class="cell" data-c="${y * G + x}" x="${(x0 + x * step).toFixed(1)}" y="${(x0 + y * step).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" rx="${(size / 7).toFixed(1)}"/>`;
  const rings = stage >= 4 ? '<g class="rings"><ellipse cx="180" cy="150" rx="172" ry="56"/><ellipse cx="180" cy="150" rx="172" ry="56" transform="rotate(60 180 150)"/><ellipse cx="180" cy="150" rx="172" ry="56" transform="rotate(120 180 150)"/></g>' : '';
  return `<svg viewBox="0 0 360 300" aria-hidden="true" focusable="false" class="stage${stage} tier${M.tier}${Wd.cls ? ` ${Wd.cls}` : ''}${bling.map((b) => ` bl-${b}`).join('')}">
    <defs><radialGradient id="glow"><stop offset="0" stop-color="var(--accent)" stop-opacity=".22"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></radialGradient></defs>
    ${Wd.sky}
    <circle cx="180" cy="150" r="150" fill="url(#glow)" class="glow"/>
    ${AURA[aura] ?? ''}
    ${Wd.back}
    ${M.back}
    ${rings}
    <g class="pins">${pins}</g>
    <rect class="die" x="62" y="32" width="236" height="236" rx="22"/>
    ${M.tier || CHIP_ART.has(stage) ? `<clipPath id="dieclip"><rect x="65" y="35" width="230" height="230" rx="19"/></clipPath><image class="die-tex${M.tier ? '' : ' die-age'}" href="/assets/recursion/core/${M.tier ? `die-${M.tier}` : `chip-${stage}`}.webp" x="65" y="35" width="230" height="230" preserveAspectRatio="xMidYMid slice" clip-path="url(#dieclip)"/>` : ''}
    ${Wd.die}
    ${M.front}
    ${Wd.front}
    <rect class="core" x="100" y="70" width="160" height="160" rx="10"/>
    ${Wd.core}
    <g transform="translate(0,-30)">${cells}</g>
    ${Wd.top}
    <text class="lbl" x="180" y="254" text-anchor="middle">${label}</text>
    ${bling.map((b) => BLING[b] ?? '').join('')}
  </svg>`;
}
const P = {
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1"/><path d="M3 18h18"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
  rack: '<rect x="4" y="4" width="16" height="7" rx="1.5"/><rect x="4" y="13" width="16" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  dc: '<path d="M4 20V8l8-4 8 4v12M4 20h16M9 20v-5h6v5"/>',
  campus: '<path d="M3 20V10l5-3v13M8 20V5l6 3v12M14 20V11l7 2v7M3 20h18"/>',
  agents: '<circle cx="12" cy="7" r="3"/><circle cx="5" cy="17" r="2.5"/><circle cx="19" cy="17" r="2.5"/><path d="M10 9.5 6.5 15M14 9.5l3.5 5.5M7.5 17h9"/>',
  lab: '<path d="M9 3h6M10 3v6l-5 10a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2l-5-10V3"/><path d="M7.5 15h9"/>',
  factory: '<path d="M3 20V10l5 3v-3l5 3v-3l5 3V4h3v16z"/>',
  cloud: '<path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/>',
  fab: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M12 12 4 7.5M12 12l8-4.5M12 12v9"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
  flame: '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-3-2 2-3 4-3 7a6 6 0 0 0 6 6z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  atom: '<circle cx="12" cy="12" r="1.5"/><ellipse cx="12" cy="12" rx="9" ry="3.5"/><ellipse cx="12" cy="12" rx="9" ry="3.5" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.5" transform="rotate(120 12 12)"/>',
  model: '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="12" r="2"/><path d="M8 6.5 16 11.5M8 17.5l8-5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  oldlaptop: '<path d="M6 6h12v9H6z"/><path d="M4 18h16M8 9h3M8 12h5"/><circle cx="16" cy="9" r=".6"/>',
  sigma: '<path d="M18 5H6l6 7-6 7h12"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  spiral: '<path d="M12 12a2 2 0 1 1 2-2 4 4 0 1 1-4-4 6 6 0 1 1-6 6 8 8 0 0 1 8-8"/>',
  cursor: '<path d="M5 3l14 8-6 2-2 6z"/>',
  spark: '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
};
// a building's painted sprite, small (the Build tab's rows; the same pictures as the map's plots)
// kinds whose painting hasn't been made yet keep their icon (docs/recursion/done/RECURSION-ART-RUN.md has the prompts)
export const UNPAINTED = new Set([]);   // buildings shown as icons until their paintings come (Ages IX–X came in pack 13; the wind farm, pack 16)
export const sprite = (id, ic) => UNPAINTED.has(id) ? icon(ic).replace('class="ic', 'class="ic spr unp') :`<img class="ic spr" src="/assets/recursion/sprites/${id}.webp" alt="" width="44" height="44" loading="lazy" decoding="async">`;
// game-icons.net silhouettes where there is one; the older line drawings otherwise
export const icon = (k) => (GI[k]
  ? `<svg class="ic gi" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><path d="${GI[k]}"/></svg>`
  : `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[k] ?? P.chip}</svg>`);
