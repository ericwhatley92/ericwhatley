// instruments.js: the scope, the phasor diagram, the power analyzer and the shock readout. All of them read
// the solved circuit; none of them computes physics of its own beyond turning phasors into pictures.
import { abs, argDeg, add, neg, C } from '../engine/complex.js';
import { SHOCK_BANDS } from '../content/reference.js';
import { fmt } from '../engine/board.js';

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888';
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function prep(canvas) {
  const dpr = window.devicePixelRatio || 1, w = canvas.clientWidth || 320, h = canvas.clientHeight || 180;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}

// Element ids that make up a part (a motor or inductor adds its winding resistance as id:r).
const partPower = (sol, id) => add(sol.power(id), sol.has(id + ':r') ? sol.power(id + ':r') : C(0));
const partCurrent = (sol, id) => sol.current(id);

export function scope(canvas, out, lab) {
  const { g, w, h } = prep(canvas);
  const m = lab.board.meter, sol = lab.sol, om = lab.board.omega;
  const V = m.red && m.black && om > 0 ? sol.vab(m.red, m.black) : null;
  const Iid = lab.step.scope?.current, I = Iid && om > 0 ? partCurrent(sol, Iid) : null;
  g.strokeStyle = css('--grid'); g.lineWidth = 1;
  for (let i = 0; i <= 10; i++) { g.beginPath(); g.moveTo((i * w) / 10, 0); g.lineTo((i * w) / 10, h); g.stroke(); }
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, (i * h) / 8); g.lineTo(w, (i * h) / 8); g.stroke(); }
  g.strokeStyle = css('--line2'); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  const T = 2 / 60; // two cycles across the screen
  const trace = (z, color, peakScale) => {
    if (!z) return;
    const pk = Math.SQRT2 * abs(z), ph = Math.atan2(z.im, z.re), wv = 2 * Math.PI * 60;
    g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= w; x += 2) { const t = (x / w) * T, y = h / 2 - ((pk * Math.cos(wv * t + ph)) / peakScale) * (h * 0.42); x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  };
  trace(V, css('--ch1'), V ? Math.SQRT2 * abs(V) || 1 : 1);
  trace(I, css('--ch2'), I ? Math.SQRT2 * abs(I) || 1 : 1);
  const rows = [];
  if (V) rows.push(`<span class="ch1">CH1 V: ${fmt(Math.SQRT2 * abs(V), 'V')} peak · ${fmt(abs(V), 'V')} RMS · 60 Hz · period 16.67 ms</span>`);
  else rows.push('<span class="muted">CH1: place both probes on an AC circuit.</span>');
  if (I) rows.push(`<span class="ch2">CH2 I: ${fmt(Math.SQRT2 * abs(I), 'A')} peak · ${fmt(abs(I), 'A')} RMS${V && abs(I) > 1e-9 ? ` · ${phaseWords(argDeg(I) - argDeg(V))}` : ''}</span>`);
  out.innerHTML = rows.join('<br>') + '<br><span class="muted small">Each trace is scaled to fill the screen; read values from the text.</span>';
}

function phaseWords(d) {
  d = ((d + 540) % 360) - 180;
  if (Math.abs(d) < 0.5) return 'in phase with CH1';
  return d < 0 ? `lags CH1 by ${(-d).toFixed(1)}°` : `leads CH1 by ${d.toFixed(1)}°`;
}

export function phasor(canvas, out, lab) {
  const { g, w, h } = prep(canvas);
  const src = lab.step.phasor?.source, part = lab.part(src), sol = lab.sol;
  if (!part || lab.board.omega === 0) { out.textContent = 'Phasors need an AC circuit.'; return; }
  const V = sol.vab(`${src}.L`, `${src}.N`), I = neg(sol.current(src));
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.42;
  g.strokeStyle = css('--grid'); g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.stroke();
  g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
  const vScale = R / (abs(V) || 1);
  const arrow = (z, scale, color, name) => {
    const x = cx + z.re * scale, y = cy - z.im * scale;
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke();
    const a = Math.atan2(y - cy, x - cx); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 9 * Math.cos(a - 0.4), y - 9 * Math.sin(a - 0.4)); g.lineTo(x - 9 * Math.cos(a + 0.4), y - 9 * Math.sin(a + 0.4)); g.fill();
    g.font = '12px JetBrains Mono, monospace'; g.fillText(name, x + 6, y - 6);
  };
  for (const [name, a, b] of lab.step.phasor?.extra ?? []) arrow(sol.vab(a, b), vScale, css('--muted'), name);
  arrow(V, vScale, css('--ch1'), 'V');
  if (abs(I) > 1e-9) arrow(I, (R * 0.75) / abs(I), css('--ch2'), 'I');
  const d = argDeg(I) - argDeg(V);
  out.innerHTML = `<span class="ch1">V = ${fmt(abs(V), 'V')} ∠ ${argDeg(V).toFixed(1)}°</span> · <span class="ch2">I = ${fmt(abs(I), 'A')} ∠ ${argDeg(I).toFixed(1)}°</span><br>Current ${phaseWords(d).replace('CH1', 'the voltage')}. Arrows turn counterclockwise at 60 rev/s; the picture is a snapshot.`;
}

export function power(el, lab) {
  const sol = lab.sol, rows = [];
  for (const id of lab.step.power ?? []) {
    const p = lab.part(id), s = partPower(sol, id), S = abs(s);
    rows.push(`<tr><td>${esc(p.label ?? id)}</td><td>${fmt(s.re, 'W')}</td><td>${lab.board.omega ? fmt(s.im, 'var') : '—'}</td><td>${lab.board.omega ? fmt(S, 'VA') : '—'}</td><td>${fmt(abs(partCurrent(sol, id)), 'A')}</td></tr>`);
  }
  const src = lab.source();
  let foot = '';
  if (src && lab.board.omega) foot = `<p class="small">Source: ${fmt(src.I, 'A')}, ${fmt(src.P, 'W')}, ${fmt(src.Q, 'var')}, ${fmt(src.S, 'VA')} · <b>power factor ${src.pf.toFixed(3)} ${Math.abs(src.Q) < 1e-6 * Math.max(1, src.S) ? '' : src.lagging ? 'lagging' : 'leading'}</b></p>`;
  el.innerHTML = `<table class="pw"><thead><tr><th>Part</th><th>P</th><th>Q</th><th>S</th><th>I</th></tr></thead><tbody>${rows.join('')}</tbody></table>${foot}`;
}

export function shock(el, lab) {
  const id = lab.step.shock, p = lab.part(id);
  const amps = p?.touching ? abs(lab.sol.current(id)) : 0;
  const band = SHOCK_BANDS.find((b) => amps <= b.upTo);
  el.innerHTML = p?.touching
    ? `<div class="shock-amps ${amps > 0.03 ? 'bad' : amps > 0.005 ? 'warn' : ''}">${fmt(amps, 'A')}</div><b>${esc(band.label)}</b><p class="small">${esc(band.note)}</p>`
    : '<p class="muted small">Not touching anything. Body current: 0.</p>';
}
