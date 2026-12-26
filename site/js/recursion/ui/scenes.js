// scenes.js: where each building kind stands, seen from inside or beside it (docs/recursion/RECURSION-MAP2-PLAN.md,
// MV5): a backdrop in the top band (a wall, a sky, the Earth from orbit, another world's horizon) and a
// floor under the machines. NASA's public-domain photos where they fit (self-hosted, credited in How to
// play): the Blue Marble below the orbital ones, the Orion crew's Earthset over the Moon. Drawn elsewhere.
import { globeImage, earthTex, makeTex, texAt } from './globe.js';
import { lookOf } from './cosmos.js';
import { rng, hash } from './seed.js';

export const SCENE = {
  oldlaptop: 'kitchen', laptop: 'room', workstation: 'room',
  rack: 'hall', datacenter: 'hall', campus: 'hall', agicloud: 'hall', agents: 'hall', sicluster: 'hall', theorem: 'hall', oversight: 'hall',
  lab: 'clean', fab: 'clean', factory: 'works', foundry: 'works', arcology: 'city',
  orbitaldc: 'orbit', drones: 'orbit', habitat: 'orbit', miner: 'belt', lunarfab: 'moon',
  marsfab: 'mars', sunforge: 'mercury', abyss: 'europa', titanlab: 'titan',
  starlifter: 'sun', shellnode: 'sun', starhive: 'sun', bhcore: 'hole', simciv: 'void',
  shipyard: 'deep', dmcollector: 'deep', relay: 'deep', voidstation: 'deep',
  filtap: 'web', maxwell: 'web', revcomp: 'web', ember: 'last', archive: 'last',
  grid: 'field', gas: 'field', wind: 'field', solar: 'field', nuclear: 'field', robosolar: 'field', fusion: 'field',
};
export const BAND = 230;   // the backdrop's height; the floor is below it

const photos = new Map();
function photo(src) {
  if (typeof Image === 'undefined') return null;
  if (!photos.has(src)) { const i = new Image(); i.src = src; photos.set(src, i); }
  const i = photos.get(src);
  return i.complete && i.naturalWidth ? i : null;
}
// an image covering a box, cropped about a point (fy: 0 top … 1 bottom)
function cover(g, img, x, y, w, h, fy = 0.5) {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / k, sh = h / k;
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * fy, sw, sh, x, y, w, h);
}
function sky(g, W, top, bottom) { const gr = g.createLinearGradient(0, 0, 0, BAND); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, W, BAND); }
function starsIn(g, W, h, seed, n = 120) { const R = rng(hash(seed, 'scene-stars')); g.fillStyle = '#fff'; for (let i = 0; i < n; i++) { g.globalAlpha = 0.2 + 0.6 * R(); g.fillRect(R() * W, R() * h, 1.5, 1.5); } g.globalAlpha = 1; }
function floor(g, W, H, c, lines = 'rgba(255,255,255,0.06)') {
  g.fillStyle = c; g.fillRect(0, BAND, W, H - BAND);
  g.strokeStyle = lines; g.lineWidth = 1;
  for (let k = -10; k <= 10; k++) { g.beginPath(); g.moveTo(W / 2 + k * 40, BAND); g.lineTo(W / 2 + k * 140, H); g.stroke(); }
  for (let y = BAND + 20, d = 20; y < H; d *= 1.25, y += d) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
}
function horizon(g, W, c, R, rough = 18) { g.fillStyle = c; g.beginPath(); g.moveTo(0, BAND); for (let x = 0; x <= W; x += 25) g.lineTo(x, BAND - 30 - R() * rough); g.lineTo(W, BAND); g.fill(); }
const rgb = (c, k = 1) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')})`;
function worldGround(seed, w) { const tex = makeTex(lookOf(seed, w)); return texAt(tex, 0.2, 0.5); }

// the painted backdrops (docs/recursion/done/RECURSION-ART-RUN.md, pack 3), cropped to the band; drawn over the band once
// loaded. Orbit, the Moon and the simulation void keep their photo or drawing.
const PAINTED = new Set(['kitchen', 'room', 'hall', 'clean', 'works', 'city', 'field', 'belt', 'mars', 'mercury', 'europa', 'titan', 'sun', 'hole', 'deep', 'web', 'last']);
export function drawScene(g, s, id, t, W, H) {
  const kind = SCENE[id] ?? 'hall', where = drawn(g, s, id, kind, t, W, H), art = PAINTED.has(kind) ? photo(`/assets/recursion/scenes/bg-${kind}.webp`) : null;
  if (art) {
    cover(g, art, 0, 0, W, BAND);
    const fade = g.createLinearGradient(0, BAND - 18, 0, BAND + 6); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = fade; g.fillRect(0, BAND - 18, W, 24);
  }
  return where;
}
function drawn(g, s, id, kind, t, W, H) {
  const R = rng(hash(s.seed, 'scene', id));
  switch (kind) {
    case 'kitchen':
      g.fillStyle = '#d9c3a0'; g.fillRect(0, 0, W, BAND);
      g.fillStyle = '#9fc6e6'; g.fillRect(380, 30, 240, 140); g.strokeStyle = '#7a5a3a'; g.lineWidth = 8; g.strokeRect(380, 30, 240, 140); g.beginPath(); g.moveTo(500, 30); g.lineTo(500, 170); g.stroke();
      g.fillStyle = '#c96a4a'; g.fillRect(380, 26, 240, 12);
      g.fillStyle = '#8a6a4a'; g.fillRect(90, 60, 120, 14); g.fillStyle = '#e6d8c0'; for (let k = 0; k < 4; k++) g.fillRect(100 + k * 26, 40, 18, 20);
      g.font = '40px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('🕰', 780, 90);
      floor(g, W, H, '#7a5a3a', 'rgba(0,0,0,0.15)');
      break;
    case 'room':
      g.fillStyle = '#2a2440'; g.fillRect(0, 0, W, BAND);
      for (let k = 0; k < 3; k++) { g.fillStyle = ['#c38bff', '#4fb3ff', '#ff6b78'][k]; g.globalAlpha = 0.5; g.fillRect(120 + k * 300, 40, 90, 120); g.globalAlpha = 1; }
      g.fillStyle = `hsl(${(t / 30) % 360},80%,55%)`; g.fillRect(0, BAND - 6, W, 3);
      floor(g, W, H, '#1c1a28');
      break;
    case 'hall':
      g.fillStyle = '#141a22'; g.fillRect(0, 0, W, BAND);
      for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(200,225,255,0.85)'; g.fillRect(60 + k * 120, 20, 80, 6); g.fillStyle = 'rgba(200,225,255,0.06)'; g.beginPath(); g.moveTo(60 + k * 120, 26); g.lineTo(140 + k * 120, 26); g.lineTo(170 + k * 120, BAND); g.lineTo(30 + k * 120, BAND); g.fill(); }
      g.strokeStyle = '#ffb454'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 60); g.lineTo(W, 60); g.stroke();
      for (let k = 0; k < 20; k++) { g.fillStyle = (Math.floor(t / 500) + k) % 4 ? '#3fcf7a' : '#4fb3ff'; g.fillRect(25 + k * 50, BAND - 60, 30, 50); g.fillStyle = '#0d1117'; g.fillRect(28 + k * 50, BAND - 57, 24, 44); }
      floor(g, W, H, '#1a2029');
      break;
    case 'clean':
      g.fillStyle = '#f0f0e0'; g.fillRect(0, 0, W, BAND); g.fillStyle = 'rgba(255,220,90,0.25)'; g.fillRect(0, 0, W, BAND);
      for (let k = 0; k < 5; k++) { g.fillStyle = '#d8dce0'; g.fillRect(60 + k * 190, 90, 120, BAND - 90); g.fillStyle = '#8a98aa'; g.fillRect(110 + k * 190, 40, 8, 50); g.fillRect(90 + k * 190, 40, 50, 6); }
      floor(g, W, H, '#dcdcd0', 'rgba(0,0,0,0.06)');
      break;
    case 'works':
      g.fillStyle = '#3a3230'; g.fillRect(0, 0, W, BAND);
      for (let k = 0; k < 6; k++) { g.fillStyle = '#56483e'; g.beginPath(); g.moveTo(k * 180, 60); g.lineTo(k * 180 + 180, 0); g.lineTo(k * 180 + 180, 60); g.fill(); }
      g.fillStyle = `rgba(255,${140 + 50 * Math.sin(t / 300)},60,0.8)`; g.fillRect(0, BAND - 40, W, 14);
      floor(g, W, H, '#2a2420');
      break;
    case 'city':
      sky(g, W, '#1a2340', '#c96a4a');
      for (let k = 0; k < 30; k++) { const h = 40 + R() * 160, x = k * 34; g.fillStyle = '#1c2230'; g.fillRect(x, BAND - h, 30, h); for (let y = BAND - h + 6; y < BAND - 4; y += 9) for (let xx = x + 4; xx < x + 26; xx += 8) if (R() < 0.5) { g.fillStyle = '#ffd678'; g.fillRect(xx, y, 3, 3); } }
      floor(g, W, H, '#20262f');
      break;
    case 'orbit': case 'belt': {
      g.fillStyle = '#04060b'; g.fillRect(0, 0, W, H); starsIn(g, W, H, s.seed, 220);
      if (kind === 'orbit') {
        const E = earthTex();
        if (E) { const N = 720, img = globeImage('scene-earth', N, t * 0.00002, { tex: E.day, night: E.night, tilt: -0.6 }); g.drawImage(img, W / 2 - 1100, H - 260, 2200, 2200); }
        else { g.fillStyle = '#1f5a9a'; g.beginPath(); g.arc(W / 2, H + 840, 1100, 0, 7); g.fill(); }
        const gl = g.createLinearGradient(0, H - 320, 0, H - 240); gl.addColorStop(0, 'rgba(90,170,255,0)'); gl.addColorStop(1, 'rgba(90,170,255,0.35)'); g.fillStyle = gl; g.fillRect(0, H - 320, W, 80);
      } else for (let k = 0; k < 14; k++) { g.fillStyle = '#5a4e44'; g.beginPath(); g.ellipse(R() * W, R() * BAND, 8 + R() * 30, 6 + R() * 18, R() * 3, 0, 7); g.fill(); }
      return 'space';
    }
    case 'moon': {
      const p = photo('/assets/recursion/earthset-orion.jpg');
      if (p) cover(g, p, 0, 0, W, BAND, 0.3); else { g.fillStyle = '#000'; g.fillRect(0, 0, W, BAND); }
      floor(g, W, H, '#6e6e70', 'rgba(0,0,0,0.12)');
      break;
    }
    case 'mars': case 'mercury': case 'europa': case 'titan': {
      const w = { mars: 'mars', mercury: 'mercury', europa: 'europa', titan: 'titan' }[kind], c = worldGround(s.seed, w);
      if (kind === 'mars') sky(g, W, '#c8a080', '#e8c0a0');
      else if (kind === 'titan') sky(g, W, '#8a5a20', '#d09040');
      else { g.fillStyle = '#020306'; g.fillRect(0, 0, W, BAND); starsIn(g, W, BAND, s.seed); }
      if (kind === 'mercury') { const gl = g.createRadialGradient(150, 60, 10, 150, 60, 160); gl.addColorStop(0, 'rgba(255,250,220,1)'); gl.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gl; g.fillRect(0, 0, 400, BAND); }
      if (kind === 'europa') { g.fillStyle = '#d8b890'; g.beginPath(); g.arc(760, 120, 90, 0, 7); g.fill(); g.strokeStyle = 'rgba(150,100,60,0.6)'; g.lineWidth = 6; for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(760, 120 + k * 22, 88 * Math.cos(k * 0.25), 4, 0, 0, 7); g.stroke(); } }
      if (kind === 'mars') { g.fillStyle = 'rgba(240,240,255,0.9)'; g.beginPath(); g.arc(820, 50, 6, 0, 7); g.fill(); }
      horizon(g, W, rgb(c, 0.75), R);
      floor(g, W, H, rgb(c, kind === 'europa' ? 0.85 : 0.6), 'rgba(0,0,0,0.12)');
      break;
    }
    case 'sun': {
      g.fillStyle = '#05030a'; g.fillRect(0, 0, W, H); starsIn(g, W, H, s.seed);
      const gl = g.createRadialGradient(W / 2, -260, 100, W / 2, -260, 620); gl.addColorStop(0, '#fff6d0'); gl.addColorStop(0.35, '#ffb454'); gl.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = gl; g.fillRect(0, 0, W, H);
      return 'space';
    }
    case 'hole': {
      g.fillStyle = '#020204'; g.fillRect(0, 0, W, H); starsIn(g, W, H, s.seed, 260);
      g.strokeStyle = 'rgba(255,180,84,0.8)'; g.lineWidth = 14; g.beginPath(); g.ellipse(W / 2, 110, 300, 40, -0.08, 0, 7); g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(W / 2, 110, 90, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,214,120,0.6)'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, 110, 94, 0, 7); g.stroke();
      return 'space';
    }
    case 'deep': case 'web': case 'last': {   // between the galaxies (the web and the Last Age draw this until their paintings load): almost nothing, and a few whole galaxies far off
      g.fillStyle = '#030308'; g.fillRect(0, 0, W, H); starsIn(g, W, H, s.seed, 40);
      for (const [x, y, rx, ry, a, c] of [[180, 90, 120, 34, -0.3, '255,214,170'], [620, 60, 70, 22, 0.4, '190,200,255'], [860, 150, 46, 14, -0.1, '255,200,220']]) {
        const gl = g.createRadialGradient(x, y, 2, x, y, rx); gl.addColorStop(0, `rgba(${c},0.9)`); gl.addColorStop(0.3, `rgba(${c},0.35)`); gl.addColorStop(1, `rgba(${c},0)`);
        g.save(); g.translate(x, y); g.rotate(a); g.scale(1, ry / rx); g.translate(-x, -y); g.fillStyle = gl; g.beginPath(); g.arc(x, y, rx, 0, 7); g.fill(); g.restore();
      }
      return 'space';
    }
    case 'void':
      g.fillStyle = '#07060e'; g.fillRect(0, 0, W, H);
      for (let k = 0; k < 12; k++) { const x = 40 + k * 80, y = 40 + (k % 3) * 50; g.strokeStyle = 'rgba(195,139,255,0.35)'; g.strokeRect(x, y, 60, 40); g.fillStyle = 'rgba(255,255,255,0.5)'; for (let j = 0; j < 6; j++) g.fillRect(x + 6 + ((j * 23 + k * 7) % 48), y + 6 + ((j * 17) % 28), 1.5, 1.5); }
      return 'space';
    case 'field':
    default:
      sky(g, W, '#6fa8dc', '#cfe4f2');
      g.fillStyle = 'rgba(255,255,255,0.8)'; for (let k = 0; k < 4; k++) { const x = (k * 280 + t * 0.01) % (W + 200) - 100; g.beginPath(); g.ellipse(x, 50 + k * 18, 60, 14, 0, 0, 7); g.fill(); }
      horizon(g, W, '#6a8a5a', R, 10);
      floor(g, W, H, '#5a7a4a', 'rgba(0,0,0,0.08)');
      break;
  }
  return 'ground';
}
