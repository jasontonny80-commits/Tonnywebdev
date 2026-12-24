import { bounds2d, draw2d } from './parts/advanced.js';
// Flat 2D view of the workbench: a top-down painter, no WebGL needed.
// Everything is drawn in BOARD UNITS (x to the right, z down the screen). The caller sets the canvas
// transform so one unit = K pixels. The 3D scene objects stay the data model: this file only reads them.
import { allNodes, sim, state } from './state.js';

const TAU = Math.PI * 2;
let K = 24, T = 0, DT = 0.016;                 // pixels per unit, clock (s), frame time (s)
let IDX = new Map();                           // node -> index into sim.volts
const GL = [];                                 // glows queued while parts draw, painted on top afterwards
const anim = new WeakMap();
const A = c => anim.get(c) || (anim.set(c, {}), anim.get(c));
const ease = (cur, to, rate) => cur + (to - cur) * (1 - Math.exp(-rate * DT));
const px = n => n / K;                         // pixels -> board units

// ---------- colour helpers ----------
const rgb = n => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const css = (n, a = 1) => { const [r, g, b] = rgb(n); return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`; };
const mix = (n, m, t) => { const a = rgb(n), b = rgb(m); return (Math.round(a[0] + (b[0] - a[0]) * t) << 16) | (Math.round(a[1] + (b[1] - a[1]) * t) << 8) | Math.round(a[2] + (b[2] - a[2]) * t); };
const shade = (n, t) => t < 0 ? mix(n, 0x000000, -t) : mix(n, 0xffffff, t);

// ---------- drawing helpers ----------
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function lg(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c)); return g;
}
function rg(ctx, x, y, r0, r1, stops) {
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c)); return g;
}
function circle(ctx, x, z, r) { ctx.beginPath(); ctx.arc(x, z, r, 0, TAU); }
// Text is drawn scaled up 100x so tiny board-unit font sizes stay crisp on every browser.
function txt(ctx, s, x, z, size, color = '#e2e8f0', align = 'center', weight = '700') {
  ctx.save(); ctx.translate(x, z); ctx.scale(0.01, 0.01);
  ctx.font = `${weight} ${size * 100}px system-ui, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, 0, 0); ctx.restore();
}
function line(ctx, x0, z0, x1, z1, w, color, cap = 'round') {
  ctx.beginPath(); ctx.moveTo(x0, z0); ctx.lineTo(x1, z1);
  ctx.lineWidth = w; ctx.strokeStyle = color; ctx.lineCap = cap; ctx.stroke();
}
// A metal screw terminal (the part's own post; the coloured node ring is drawn on top later).
function screw(ctx, x, z, r = 0.2) {
  circle(ctx, x, z, r); ctx.fillStyle = rg(ctx, x - r * 0.3, z - r * 0.3, 0, r * 1.2, [[0, '#f1f5f9'], [0.6, '#9aa5b4'], [1, '#4b5563']]); ctx.fill();
  ctx.lineWidth = 0.025; ctx.strokeStyle = '#1f2937'; ctx.stroke();
  line(ctx, x - r * 0.55, z, x + r * 0.55, z, 0.04, '#374151', 'butt');
}

// ================= parts =================
// Each drawer runs with the canvas moved to the part's position. (0,0) is where the part sits on the pads,
// and the part's terminals are exactly where the 3D model puts them, so wires always land on them.
const NOW = c => ({ x: c.group.position.x, z: c.group.position.z });
function glow(c, lx, lz, R, col, level, rays, rayR) {
  if (level < 0.02) return;
  const p = NOW(c); GL.push({ x: p.x + lx, z: p.z + lz, R, col, level, rays, rayR });
}
const litLevel = c => { const m = c.dome?.material; return m && m.emissiveIntensity !== undefined ? Math.min(1, m.emissiveIntensity / 6) : (c.lit ? 1 : 0); };

// ---- batteries ----
function battery(ctx, c) {
  if (c.kind === 'sla') return sla(ctx, c);
  if ((c.volt || 9) < 9) return cells(ctx, c);
  // 9V block: dark body, gold snap terminals on top, like the reference picture
  rr(ctx, -0.78, 0.05, 1.56, 2.55, 0.16);
  ctx.fillStyle = lg(ctx, -0.78, 0, 0.78, 0, [[0, '#0b0f16'], [0.22, '#2d3644'], [0.5, '#161c26'], [1, '#080b11']]); ctx.fill();
  ctx.lineWidth = 0.045; ctx.strokeStyle = '#5b6678'; ctx.stroke();
  rr(ctx, -0.78, 0.05, 1.56, 0.34, 0.12); ctx.fillStyle = lg(ctx, 0, 0.05, 0, 0.4, [[0, '#cbd5e1'], [1, '#64748b']]); ctx.fill();
  rr(ctx, -0.78, 2.12, 1.56, 0.48, 0.12); ctx.fillStyle = '#b91c1c'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-0.3, 1.1); ctx.lineTo(0.05, 1.1); ctx.moveTo(-0.3, 1.5); ctx.lineTo(0.25, 1.5);
  ctx.lineWidth = 0.05; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineCap = 'round'; ctx.stroke();
  // snaps: hexagon (+, left) and round (-, right)
  ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; ctx.lineTo(-0.35 + Math.cos(a) * 0.23, Math.sin(a) * 0.23); } ctx.closePath();
  ctx.fillStyle = lg(ctx, -0.6, -0.2, -0.1, 0.2, [[0, '#fde68a'], [1, '#b7791f']]); ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = '#7c5a12'; ctx.stroke();
  circle(ctx, 0.35, 0, 0.19); ctx.fillStyle = lg(ctx, 0.2, -0.2, 0.5, 0.2, [[0, '#f1f5f9'], [1, '#8b95a5']]); ctx.fill(); ctx.stroke();
  txt(ctx, `${c.volt || 9}V`, -0.62, 0.85, 0.46, '#f8fafc', 'left', '800');
  txt(ctx, '+', 0.52, 0.82, 0.5, '#f87171', 'center', '800');
  txt(ctx, 'ALKALINE', 0, 1.9, 0.17, '#94a3b8');
}
function cells(ctx, c) {
  const v = c.volt || 1.5, n = Math.max(1, Math.round(v / 1.5)), gap = 1.15, x0 = -(n - 1) * gap / 2, W = n * gap + 0.3;
  rr(ctx, -W / 2, -0.66, W, 1.32, 0.18); ctx.fillStyle = lg(ctx, 0, -0.66, 0, 0.66, [[0, '#374151'], [1, '#111827']]); ctx.fill();
  ctx.lineWidth = 0.04; ctx.strokeStyle = '#6b7280'; ctx.stroke();
  for (let i = 0; i < n; i++) {
    const x = x0 + i * gap;
    circle(ctx, x, 0, 0.5); ctx.fillStyle = rg(ctx, x - 0.15, -0.15, 0.05, 0.6, [[0, '#f59e0b'], [0.7, '#b45309'], [1, '#78350f']]); ctx.fill();
    circle(ctx, x, 0, 0.34); ctx.fillStyle = '#16130f'; ctx.fill();
    circle(ctx, x, 0, 0.17); ctx.fillStyle = rg(ctx, x - 0.05, -0.05, 0, 0.2, [[0, '#f8fafc'], [1, '#94a3b8']]); ctx.fill();
  }
  txt(ctx, '+', x0, -0.92, 0.42, '#f87171', 'center', '800');
  txt(ctx, `${v}V`, 0, 0.95, 0.4, '#cbd5e1');
  if (n === 1) { circle(ctx, 0.85, 0, 0.15); ctx.fillStyle = '#cbd5e1'; ctx.fill(); txt(ctx, '−', 0.85, -0.5, 0.42, '#93c5fd', 'center', '800'); }
  else txt(ctx, '−', x0 + (n - 1) * gap, -0.92, 0.42, '#93c5fd', 'center', '800');
}
function sla(ctx) {
  rr(ctx, -1.7, -1, 3.4, 2, 0.2); ctx.fillStyle = lg(ctx, 0, -1, 0, 1, [[0, '#374151'], [0.5, '#1f2937'], [1, '#111827']]); ctx.fill();
  ctx.lineWidth = 0.05; ctx.strokeStyle = '#6b7280'; ctx.stroke();
  rr(ctx, -1.4, -0.1, 2.8, 0.95, 0.1); ctx.fillStyle = '#f8fafc'; ctx.fill();
  txt(ctx, '12V  7Ah', 0, 0.22, 0.42, '#111827', 'center', '800'); txt(ctx, 'SEALED LEAD ACID', 0, 0.62, 0.2, '#475569');
  for (const [x, col, t] of [[-1.2, '#dc2626', '+'], [1.2, '#111111', '−']]) {
    circle(ctx, x, -0.55, 0.27); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.04; ctx.strokeStyle = '#d1d5db'; ctx.stroke();
    txt(ctx, t, x, -0.55, 0.36, '#fff', 'center', '800');
  }
}

// ---- lights ----
function ledDome(ctx, c, a) {
  const col = c.dome?.material?.color ? c.dome.material.color.getHex() : 0xef4444;
  const g = a.g = ease(a.g || 0, litLevel(c), 14);
  const lit = mix(shade(col, -0.45), shade(col, 0.55), g);
  // legs and rim
  line(ctx, -0.16, -0.4, -0.16, 0, 0.05, '#cbd5e1'); line(ctx, 0.16, -0.4, 0.16, 0, 0.05, '#cbd5e1');
  rr(ctx, -0.74, -0.55, 1.48, 0.14, 0.05); ctx.fillStyle = css(shade(col, -0.35), 0.95); ctx.fill();
  // dome
  ctx.beginPath(); ctx.moveTo(-0.62, -0.55); ctx.lineTo(-0.62, -1.0); ctx.arc(0, -1.0, 0.62, Math.PI, TAU); ctx.lineTo(0.62, -0.55); ctx.closePath();
  ctx.fillStyle = rg(ctx, -0.12, -1.1, 0.04, 0.9, [[0, css(shade(lit, g > 0.1 ? 0.5 : 0.2))], [0.65, css(lit)], [1, css(shade(lit, -0.35))]]); ctx.fill();
  ctx.lineWidth = 0.04; ctx.strokeStyle = css(shade(col, 0.35), 0.9); ctx.stroke();
  ctx.beginPath(); ctx.arc(-0.2, -1.15, 0.3, Math.PI * 1.05, Math.PI * 1.55); ctx.lineWidth = 0.07; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineCap = 'round'; ctx.stroke();
  glow(c, 0, -1.1, 3.4, g > 0.02 ? shade(col, 0.15) : col, g, 11, 0.62);
}
function bulb(ctx, c, a) {
  const raw = c.dome?.material?.color ? c.dome.material.color.getHex() : 0xf1f3ef;
  const col = raw === 0xf1f3ef ? 0xffc94d : raw;                 // clear glass glows warm yellow
  const g = a.g = ease(a.g || 0, litLevel(c), 12);
  // porcelain holder plate with the two terminal screws
  rr(ctx, -1.15, -0.12, 2.3, 0.4, 0.13); ctx.fillStyle = lg(ctx, 0, -0.12, 0, 0.28, [[0, '#f8fafc'], [1, '#aab4c3']]); ctx.fill();
  ctx.lineWidth = 0.035; ctx.strokeStyle = '#64748b'; ctx.stroke();
  screw(ctx, -0.7, 0, 0.17); screw(ctx, 0.7, 0, 0.17);
  // screw cap
  rr(ctx, -0.42, -0.86, 0.84, 0.78, 0.07); ctx.fillStyle = lg(ctx, -0.42, 0, 0.42, 0, [[0, '#7b8493'], [0.35, '#e5e9ef'], [0.7, '#9aa3b2'], [1, '#5c6573']]); ctx.fill();
  ctx.lineWidth = 0.03; ctx.strokeStyle = '#4b5563'; ctx.stroke();
  for (const z of [-0.72, -0.55, -0.38, -0.21]) line(ctx, -0.4, z, 0.4, z, 0.03, 'rgba(30,41,59,.55)', 'butt');
  // glass
  ctx.beginPath(); ctx.moveTo(-0.4, -0.86); ctx.bezierCurveTo(-0.42, -1.15, -0.95, -1.15, -0.95, -1.8); ctx.arc(0, -1.8, 0.95, Math.PI, TAU);
  ctx.bezierCurveTo(0.95, -1.15, 0.42, -1.15, 0.4, -0.86); ctx.closePath();
  ctx.fillStyle = g > 0.03 ? rg(ctx, 0, -1.75, 0.05, 1.05, [[0, css(0xffffff, 0.95 * g + 0.05)], [0.45, css(shade(col, 0.35), 0.8 * g + 0.1)], [1, css(col, 0.6 * g + 0.12)]]) : 'rgba(186,206,235,0.13)';
  ctx.fill(); ctx.lineWidth = 0.05; ctx.strokeStyle = g > 0.03 ? css(shade(col, 0.4), 0.9) : 'rgba(186,206,235,.6)'; ctx.stroke();
  // filament and supports
  line(ctx, -0.12, -0.86, -0.2, -1.55, 0.03, '#9aa3b2'); line(ctx, 0.12, -0.86, 0.2, -1.55, 0.03, '#9aa3b2');
  ctx.beginPath(); ctx.moveTo(-0.2, -1.55);
  for (let i = 1; i <= 8; i++) ctx.lineTo(-0.2 + i * 0.05, -1.55 + (i % 2 ? -0.13 : 0.02));
  ctx.lineWidth = g > 0.03 ? 0.06 : 0.035; ctx.strokeStyle = g > 0.03 ? css(shade(col, 0.8)) : '#7b8493'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.arc(-0.3, -1.95, 0.42, Math.PI * 1.05, Math.PI * 1.5); ctx.lineWidth = 0.08; ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.stroke();
  if (c.type === 'acbulb') txt(ctx, '230V', 0, 0.12, 0.17, '#475569');
  glow(c, 0, -1.8, 4.2, col, g, 14, 0.95);
}

// ---- switches ----
function lever(ctx, x0, z0, ang, len, w = 0.1) {
  const x1 = x0 + Math.cos(ang) * len, z1 = z0 + Math.sin(ang) * len;
  line(ctx, x0, z0 + 0.05, x1, z1 + 0.05, w + 0.04, 'rgba(0,0,0,.4)');
  line(ctx, x0, z0, x1, z1, w, '#d7dde6'); line(ctx, x0, z0 - 0.015, x1, z1 - 0.015, w * 0.35, '#ffffff');
  circle(ctx, x1, z1, w * 1.25); ctx.fillStyle = rg(ctx, x1 - 0.03, z1 - 0.03, 0, w * 1.5, [[0, '#ffffff'], [1, '#94a3b8']]); ctx.fill();
  ctx.lineWidth = 0.025; ctx.strokeStyle = '#475569'; ctx.stroke();
}
function plate(ctx, w, h, color = '#1f2937') {
  rr(ctx, -w / 2, -h / 2, w, h, 0.12); ctx.fillStyle = lg(ctx, 0, -h / 2, 0, h / 2, [[0, shadeCss(color, 0.18)], [1, color]]); ctx.fill();
  ctx.lineWidth = 0.04; ctx.strokeStyle = '#4b5563'; ctx.stroke();
}
function shadeCss(hex, t) { const n = parseInt(hex.slice(1), 16); return css(shade(n, t)); }
function toggle(ctx, c, a) {
  const open = Math.PI / 4.5;
  a.l = ease(a.l ?? (c.closed ? 0 : -open), c.closed ? 0 : -open, 18);
  plate(ctx, 1.7, 0.86, '#1f2937');
  screw(ctx, -0.5, 0); screw(ctx, 0.5, 0);
  circle(ctx, 0, 0.27, 0.07); ctx.fillStyle = c.closed ? '#4ade80' : '#374151'; ctx.fill();
  lever(ctx, -0.5, 0, a.l, 1.12);
}
function button(ctx, c, a) {
  plate(ctx, 1.7, 0.95, '#1f2937'); screw(ctx, -0.7, 0, 0.17); screw(ctx, 0.7, 0, 0.17);
  const down = ease(a.d || 0, c.closed ? 1 : 0, 25); a.d = down; const r = 0.34 - down * 0.05;
  circle(ctx, 0, 0.03 + down * 0.03, 0.4); ctx.fillStyle = '#0f172a'; ctx.fill();
  circle(ctx, 0, down * 0.03, r); ctx.fillStyle = rg(ctx, -0.08, -0.1, 0.02, 0.4, [[0, '#fca5a5'], [0.5, '#dc2626'], [1, '#7f1d1d']]); ctx.fill();
}
function rocker2(ctx, c, a) {
  plate(ctx, 1.7, 1.4, '#e5e9f0'); ctx.save();
  screw(ctx, -0.7, 0); screw(ctx, 0.7, -0.45); screw(ctx, 0.7, 0.45);
  txt(ctx, 'COM', -0.7, 0.4, 0.18, '#475569'); txt(ctx, 'L1', 0.7, -0.78, 0.18, '#475569'); txt(ctx, 'L2', 0.7, 0.78, 0.18, '#475569');
  const target = Math.atan2(c.closed ? 0.45 : -0.45, 1.4);
  a.l = ease(a.l ?? target, target, 16);
  lever(ctx, -0.7, 0, a.l, Math.hypot(1.4, 0.45), 0.09); ctx.restore();
}
function inter(ctx, c) {
  plate(ctx, 1.7, 1.4, '#cbd5e1');
  for (const [x, z] of [[-0.7, -0.45], [-0.7, 0.45], [0.7, -0.45], [0.7, 0.45]]) screw(ctx, x, z);
  const straight = !c.closed;                       // a-c and b-d, otherwise crossed a-d and b-c
  const pairs = straight ? [[-0.45, -0.45], [0.45, 0.45]] : [[-0.45, 0.45], [0.45, -0.45]];
  pairs.forEach(([z0, z1]) => { line(ctx, -0.7, z0, 0.7, z1, 0.1, '#475569'); line(ctx, -0.7, z0, 0.7, z1, 0.035, '#94a3b8'); });
  txt(ctx, 'A', -0.7, -0.78, 0.17, '#334155'); txt(ctx, 'B', -0.7, 0.78, 0.17, '#334155');
  txt(ctx, 'C', 0.7, -0.78, 0.17, '#334155'); txt(ctx, 'D', 0.7, 0.78, 0.17, '#334155');
}

// ---- small components ----
const BAND = [0x111111, 0x7b3f00, 0xd32f2f, 0xf57c00, 0xfbc02d, 0x388e3c, 0x1976d2, 0x7b1fa2, 0x9e9e9e, 0xffffff];
function resistor(ctx, c) {
  const ohm = c.ohm || 220, e = Math.floor(Math.log10(ohm)), d1 = Math.floor(ohm / 10 ** e), d2 = Math.round((ohm / 10 ** e - d1) * 10), mult = Math.max(0, e - 1);
  line(ctx, -0.8, 0, -0.52, 0, 0.05, '#cbd5e1'); line(ctx, 0.52, 0, 0.8, 0, 0.05, '#cbd5e1');
  rr(ctx, -0.55, -0.2, 1.1, 0.4, 0.2); ctx.fillStyle = lg(ctx, 0, -0.2, 0, 0.2, [[0, '#f0dfbc'], [0.5, '#d6c29a'], [1, '#a8946c']]); ctx.fill();
  ctx.lineWidth = 0.03; ctx.strokeStyle = '#8c7a55'; ctx.stroke();
  [[-0.28, BAND[d1]], [-0.1, BAND[d2]], [0.08, BAND[Math.min(9, mult)]], [0.34, 0xc9a646]].forEach(([x, col]) => { ctx.fillStyle = css(col); ctx.fillRect(x - 0.045, -0.2, 0.09, 0.4); });
  txt(ctx, ohm < 1000 ? ohm + 'Ω' : ohm / 1000 + 'kΩ', 0, -0.48, 0.28, '#e2e8f0');
}
function diode(ctx) {
  line(ctx, -0.8, 0, -0.45, 0, 0.05, '#cbd5e1'); line(ctx, 0.45, 0, 0.8, 0, 0.05, '#cbd5e1');
  rr(ctx, -0.46, -0.19, 0.92, 0.38, 0.1); ctx.fillStyle = lg(ctx, 0, -0.19, 0, 0.19, [[0, '#3b4252'], [1, '#0f1218']]); ctx.fill();
  ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0.2, -0.19, 0.13, 0.38);
  txt(ctx, 'A', -0.7, 0.36, 0.17, '#94a3b8'); txt(ctx, 'K', 0.7, 0.36, 0.17, '#94a3b8');
}
function cap(ctx, c, a) {
  a.v = ease(a.v || 0, Math.max(0, Math.min(1, (c.v || 0) / 12)), 8);
  line(ctx, -0.8, 0, -0.55, 0, 0.05, '#cbd5e1'); line(ctx, 0.55, 0, 0.8, 0, 0.05, '#cbd5e1');
  rr(ctx, -0.56, -0.44, 1.12, 0.88, 0.16); ctx.fillStyle = lg(ctx, 0, -0.44, 0, 0.44, [[0, '#2563eb'], [1, '#1e3a8a']]); ctx.fill();
  ctx.lineWidth = 0.035; ctx.strokeStyle = '#93c5fd'; ctx.stroke();
  ctx.fillStyle = 'rgba(226,232,240,.85)'; ctx.fillRect(0.34, -0.44, 0.2, 0.88);
  txt(ctx, '−', 0.44, 0, 0.3, '#1e3a8a', 'center', '800'); txt(ctx, '+', -0.44, -0.28, 0.24, '#bfdbfe');
  {
    const uf = c.uf != null ? c.uf : 4700;
    const lab = uf >= 1000 ? (uf / 1000) + 'mF' : uf + 'µF';
    txt(ctx, lab, -0.05, 0.1, 0.2, '#dbeafe');
  }
  rr(ctx, -0.5, 0.52, 1.0, 0.1, 0.05); ctx.fillStyle = '#1e293b'; ctx.fill();
  rr(ctx, -0.5, 0.52, Math.max(0.01, 1.0 * a.v), 0.1, 0.05); ctx.fillStyle = '#38bdf8'; ctx.fill();
}
function nodePad(ctx) {
  circle(ctx, 0, 0, 0.3); ctx.fillStyle = rg(ctx, -0.08, -0.08, 0, 0.35, [[0, '#fde68a'], [1, '#a16207']]); ctx.fill();
  ctx.lineWidth = 0.04; ctx.strokeStyle = '#713f12'; ctx.stroke(); circle(ctx, 0, 0, 0.11); ctx.fillStyle = '#422006'; ctx.fill();
}
function motor(ctx, c, a) {
  const spin = c.fan ? -c.fan.rotation.y : 0;
  line(ctx, -0.9, 0, -0.6, 0, 0.05, '#cbd5e1'); line(ctx, 0.6, 0, 0.9, 0, 0.05, '#cbd5e1');
  circle(ctx, 0, 0, 0.78); ctx.fillStyle = rg(ctx, -0.2, -0.25, 0.05, 0.9, [[0, '#e5e7eb'], [0.6, '#9ca3af'], [1, '#4b5563']]); ctx.fill();
  ctx.lineWidth = 0.05; ctx.strokeStyle = '#1f2937'; ctx.stroke();
  circle(ctx, 0, 0, 0.58); ctx.fillStyle = '#111827'; ctx.fill();
  ctx.save(); ctx.rotate(spin);
  for (let i = 0; i < 3; i++) {
    ctx.save(); ctx.rotate(i * TAU / 3); ctx.beginPath(); ctx.ellipse(0.28, 0, 0.28, 0.12, 0, 0, TAU);
    ctx.fillStyle = i ? 'rgba(59,130,246,.92)' : '#ef4444'; ctx.fill(); ctx.lineWidth = 0.025; ctx.strokeStyle = '#bfdbfe'; ctx.stroke(); ctx.restore();
  }
  ctx.restore(); circle(ctx, 0, 0, 0.1); ctx.fillStyle = '#e5e7eb'; ctx.fill();
  txt(ctx, 'M', 0.0, 1.05, 0.28, '#94a3b8');
}
function buzzer(ctx, c, a) {
  const on = a.s = ease(a.s || 0, c.sounding ? 1 : 0, 16);
  line(ctx, -0.7, 0, -0.5, 0, 0.05, '#cbd5e1'); line(ctx, 0.7, 0, 0.5, 0, 0.05, '#cbd5e1');
  circle(ctx, 0, 0, 0.62); ctx.fillStyle = rg(ctx, -0.15, -0.2, 0.05, 0.7, [[0, '#475569'], [1, '#0f172a']]); ctx.fill();
  ctx.lineWidth = 0.04; ctx.strokeStyle = '#64748b'; ctx.stroke(); circle(ctx, 0, 0, 0.12); ctx.fillStyle = '#020617'; ctx.fill();
  txt(ctx, '+', -0.38, -0.36, 0.22, '#f87171');
  if (on > 0.05) for (let i = 0; i < 3; i++) {
    const r = 0.8 + ((T * 1.6 + i / 3) % 1) * 0.7; ctx.beginPath(); ctx.arc(0, 0, r, -0.9, 0.9); ctx.arc(0, 0, r, Math.PI - 0.9, Math.PI + 0.9);
    ctx.lineWidth = 0.06; ctx.strokeStyle = css(0xfbbf24, on * (1 - (r - 0.8) / 0.7)); ctx.stroke();
  }
}
function ldr(ctx, c, a) {
  const dark = a.d = ease(a.d || 0, c.closed ? 1 : 0, 10);
  line(ctx, -0.7, 0, -0.5, 0, 0.05, '#cbd5e1'); line(ctx, 0.7, 0, 0.5, 0, 0.05, '#cbd5e1');
  circle(ctx, 0, 0, 0.55); ctx.fillStyle = css(mix(0xd97706, 0x1c1917, dark * 0.85)); ctx.fill(); ctx.lineWidth = 0.04; ctx.strokeStyle = '#78350f'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.35, -0.25); ctx.lineTo(0.35, -0.25); ctx.lineTo(-0.35, 0); ctx.lineTo(0.35, 0); ctx.lineTo(-0.35, 0.25); ctx.lineTo(0.35, 0.25);
  ctx.lineWidth = 0.06; ctx.strokeStyle = css(mix(0xfde68a, 0x44403c, dark)); ctx.lineJoin = 'round'; ctx.stroke();
  if (dark < 0.5) for (const [x, z] of [[0.6, -0.55], [0.85, -0.2]]) line(ctx, x, z, x - 0.22, z + 0.2, 0.05, 'rgba(253,224,71,.8)');
}
function pot(ctx, c) {
  const ang = -((0.5 - (c.turn ?? 0.5)) * 4.7);
  rr(ctx, -1.0, -0.8, 2.0, 1.55, 0.16); ctx.fillStyle = lg(ctx, 0, -0.8, 0, 0.75, [[0, '#8b5cf6'], [1, '#5b21b6']]); ctx.fill(); ctx.lineWidth = 0.04; ctx.strokeStyle = '#c4b5fd'; ctx.stroke();
  screw(ctx, -0.7, 0.45, 0.14); screw(ctx, 0.7, 0.45, 0.14); screw(ctx, 0, -0.55, 0.14);
  ctx.save(); ctx.translate(0, 0.0);
  for (let i = 0; i <= 8; i++) { const t = -2.35 + i * (4.7 / 8) - Math.PI / 2; line(ctx, Math.cos(t) * 0.55, Math.sin(t) * 0.55, Math.cos(t) * 0.65, Math.sin(t) * 0.65, 0.03, 'rgba(255,255,255,.55)', 'butt'); }
  circle(ctx, 0, 0, 0.42); ctx.fillStyle = rg(ctx, -0.12, -0.12, 0.03, 0.5, [[0, '#f3f4f6'], [1, '#8b95a5']]); ctx.fill(); ctx.lineWidth = 0.035; ctx.strokeStyle = '#374151'; ctx.stroke();
  ctx.rotate(ang); line(ctx, 0, -0.04, 0, -0.38, 0.07, '#111827'); ctx.restore();
  txt(ctx, `${Math.round((c.turn ?? 0.5) * 100)}%`, 0, 0.98, 0.2, '#ddd6fe');
}
function npn(ctx, c) {
  const on = !!c.ring?.visible;
  for (const [x, lx] of [[-0.7, -0.24], [0, 0], [0.7, 0.24]]) { ctx.beginPath(); ctx.moveTo(lx, -0.12); ctx.quadraticCurveTo(lx, -0.02, x, 0); ctx.lineWidth = 0.05; ctx.strokeStyle = '#cbd5e1'; ctx.lineCap = 'round'; ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-0.46, -0.12); ctx.lineTo(-0.46, -0.6); ctx.arc(0, -0.6, 0.46, Math.PI, TAU); ctx.lineTo(0.46, -0.12); ctx.closePath();
  ctx.fillStyle = lg(ctx, -0.46, 0, 0.46, 0, [[0, '#0f1218'], [0.4, '#2e3440'], [1, '#0b0e13']]); ctx.fill();
  ctx.lineWidth = on ? 0.07 : 0.035; ctx.strokeStyle = on ? '#34d399' : '#4b5563'; ctx.stroke();
  txt(ctx, '2N3904', 0, -0.55, 0.14, '#9ca3af'); txt(ctx, 'NPN', 0, -0.72, 0.15, '#cbd5e1');
  txt(ctx, 'C', -0.7, 0.3, 0.2, '#fca5a5'); txt(ctx, 'B', 0, 0.3, 0.2, '#fde68a'); txt(ctx, 'E', 0.7, 0.3, 0.2, '#93c5fd');
  if (on) GL.push({ ...NOW(c), x: c.group.position.x, z: c.group.position.z - 0.5, R: 1.8, col: 0x34d399, level: 0.8, rays: 0, rayR: 0 });
}

// ---- mains parts ----
function inverter(ctx, c, a) {
  const run = a.r = ease(a.r || 0, c.running ? 1 : 0, 10);
  rr(ctx, -1.8, -1.2, 3.6, 2.4, 0.22); ctx.fillStyle = lg(ctx, 0, -1.2, 0, 1.2, [[0, '#2d6fd6'], [1, '#17458f']]); ctx.fill();
  ctx.lineWidth = 0.05; ctx.strokeStyle = '#93c5fd'; ctx.stroke();
  rr(ctx, -1.05, -0.95, 2.1, 1.9, 0.12); ctx.fillStyle = '#dbe7f7'; ctx.fill();
  txt(ctx, 'POWER INVERTER', 0, -0.7, 0.2, '#0b2a5c'); txt(ctx, '12V DC → 230V AC', 0, -0.45, 0.16, '#1e3a6e');
  circle(ctx, -0.5, 0.2, 0.2); ctx.fillStyle = css(mix(0x14532d, 0x22c55e, run)); ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = '#111'; ctx.stroke();
  txt(ctx, 'ON', -0.5, 0.55, 0.15, '#0b2a5c'); circle(ctx, 0.4, 0.2, 0.2); ctx.fillStyle = '#7f1d1d'; ctx.fill(); ctx.stroke(); txt(ctx, 'OVERLOAD', 0.4, 0.55, 0.13, '#0b2a5c');
  txt(ctx, '300W', 0, 0.8, 0.2, '#0b2a5c');
  for (const [x, z, t, col] of [[-1.5, -0.55, '+', '#dc2626'], [-1.5, 0.55, '−', '#111111'], [1.5, -0.55, 'L', '#dc2626'], [1.5, 0.55, 'N', '#2563eb']]) {
    circle(ctx, x, z, 0.26); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.035; ctx.strokeStyle = '#e5e7eb'; ctx.stroke(); txt(ctx, t, x, z, 0.3, '#fff', 'center', '800');
  }
  txt(ctx, 'DC', -1.5, 0, 0.17, '#bfdbfe'); txt(ctx, 'AC', 1.5, 0, 0.17, '#bfdbfe');
  if (run > 0.05) GL.push({ x: c.group.position.x - 0.5, z: c.group.position.z + 0.2, R: 1.1, col: 0x22c55e, level: 0.7 * run, rays: 0, rayR: 0 });
}
function solar(ctx, c, a) {
  const sun = a.s = ease(a.s ?? (c.sun ?? 1), c.sun ?? 1, 8);
  rr(ctx, -2.8, -1.8, 5.6, 3.6, 0.2); ctx.fillStyle = '#aab4c2'; ctx.fill(); ctx.lineWidth = 0.05; ctx.strokeStyle = '#e2e8f0'; ctx.stroke();
  const x0 = -2.55, z0 = -1.55, w = 5.1, h = 2.55;
  rr(ctx, x0, z0, w, h, 0.1); ctx.fillStyle = lg(ctx, x0, z0, x0 + w, z0 + h, [[0, css(mix(0x0b1f5c, 0x2a56c4, sun * 0.7))], [1, css(mix(0x07123a, 0x153a98, sun * 0.7))]]); ctx.fill();
  ctx.strokeStyle = 'rgba(203,213,225,.85)'; ctx.lineWidth = 0.035;
  for (let i = 1; i < 6; i++) line(ctx, x0 + i * w / 6, z0, x0 + i * w / 6, z0 + h, 0.035, 'rgba(203,213,225,.85)', 'butt');
  for (let j = 1; j < 4; j++) line(ctx, x0, z0 + j * h / 4, x0 + w, z0 + j * h / 4, 0.035, 'rgba(203,213,225,.85)', 'butt');
  for (let i = 0; i < 6; i++) for (const f of [0.33, 0.66]) line(ctx, x0 + (i + f) * w / 6, z0, x0 + (i + f) * w / 6, z0 + h, 0.015, 'rgba(148,163,184,.5)', 'butt');
  ctx.beginPath(); ctx.moveTo(x0 + 0.2, z0); ctx.lineTo(x0 + 1.6, z0); ctx.lineTo(x0 + 0.2 + 0.0, z0 + h * 0.8); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fill();
  rr(ctx, -1.2, 1.05, 2.4, 0.7, 0.1); ctx.fillStyle = '#1f2937'; ctx.fill();
  for (const [x, col, t] of [[-0.7, '#dc2626', '+'], [0.7, '#111111', '−']]) { circle(ctx, x, 1.5, 0.22); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = '#e5e7eb'; ctx.stroke(); txt(ctx, t, x, 1.18, 0.22, '#fff', 'center', '800'); }
  // sun badge: shows how much light the panel gets
  const bx = 2.2, bz = -1.2; circle(ctx, bx, bz, 0.34); ctx.fillStyle = css(mix(0x334155, 0xfacc15, sun)); ctx.fill();
  for (let i = 0; i < 8; i++) { const t = i * TAU / 8; line(ctx, bx + Math.cos(t) * 0.46, bz + Math.sin(t) * 0.46, bx + Math.cos(t) * 0.62, bz + Math.sin(t) * 0.62, 0.05, css(mix(0x475569, 0xfde047, sun))); }
  txt(ctx, `${Math.round((c.sun ?? 1) * 100)}%`, bx, bz + 0.9, 0.24, '#fef9c3');
}
function charger(ctx, c) {
  const V = i => sim.volts[i] ?? 0, id = r => allNodes.findIndex(n => n.component === c && n.role === r);
  const vb = V(id('cathode')) - V(id('bm')), charging = !!c.on && V(id('anode')) - V(id('cathode')) > 0.3;
  rr(ctx, -1.92, -1.23, 3.84, 2.46, 0.16); ctx.fillStyle = lg(ctx, 0, -1.23, 0, 1.23, [[0, '#334155'], [1, '#1e293b']]); ctx.fill(); ctx.lineWidth = 0.05; ctx.strokeStyle = '#64748b'; ctx.stroke();
  rr(ctx, -1.45, -1.0, 2.2, 1.15, 0.1); ctx.fillStyle = '#0c1a14'; ctx.fill(); ctx.strokeStyle = '#475569'; ctx.stroke();
  txt(ctx, Math.abs(vb) < 0.3 ? '--.-' : vb.toFixed(1), -0.4, -0.38, 0.62, '#4ade80', 'center', '800'); txt(ctx, 'V', 0.58, -0.2, 0.26, '#4ade80');
  circle(ctx, 1.25, -0.7, 0.16); ctx.fillStyle = charging ? '#4ade80' : '#14532d'; ctx.fill();
  txt(ctx, 'SOLAR CHARGE CONTROLLER', 0, 0.45, 0.18, '#94a3b8'); txt(ctx, 'PWM 12V 10A', 0, 0.75, 0.15, '#64748b');
  rr(ctx, -1.7, 1.2, 3.4, 0.52, 0.08); ctx.fillStyle = '#0f172a'; ctx.fill();
  [['PV+', -1.32, '#dc2626'], ['PV−', -0.79, '#1d4ed8'], ['BAT+', -0.26, '#dc2626'], ['BAT−', 0.26, '#1d4ed8'], ['LD+', 0.79, '#dc2626'], ['LD−', 1.32, '#1d4ed8']].forEach(([t, x, col]) => {
    circle(ctx, x, 1.41, 0.2); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = '#e5e7eb'; ctx.stroke(); txt(ctx, t, x, 1.68, 0.15, '#cbd5e1'); });
}

function consumerUnit(ctx, c) {
  const sw = c.sw || [true, true, true];
  rr(ctx, -1.8, -2.0, 3.6, 4.0, 0.2); ctx.fillStyle = lg(ctx, 0, -2, 0, 2, [[0, '#f8fafc'], [1, '#cfd6e0']]); ctx.fill(); ctx.lineWidth = 0.05; ctx.strokeStyle = '#94a3b8'; ctx.stroke();
  rr(ctx, -1.6, -1.9, 3.2, 0.3, 0.06); ctx.fillStyle = '#1f2937'; ctx.fill(); txt(ctx, 'CONSUMER UNIT', 0, -1.75, 0.17, '#e2e8f0');
  const module = (x, z, w, h, title, on, bx, bz) => {
    rr(ctx, x, z, w, h, 0.1); ctx.fillStyle = '#e2e8f0'; ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = '#94a3b8'; ctx.stroke();
    txt(ctx, title, x + w / 2, z + 0.2, 0.16, '#334155');
    rr(ctx, bx - 0.3, bz - 0.38, 0.6, 0.76, 0.08); ctx.fillStyle = '#111827'; ctx.fill();
    rr(ctx, bx - 0.24, on ? bz - 0.34 : bz + 0.02, 0.48, 0.32, 0.06); ctx.fillStyle = on ? '#22c55e' : '#6b7280'; ctx.fill();
    txt(ctx, on ? 'ON' : 'OFF', bx + 0.6 > x + w ? bx : bx + 0.62, bz, 0.15, on ? '#15803d' : '#64748b');
  };
  module(-1.6, -1.55, 1.4, 2.55, 'MAIN SWITCH', sw[0], -0.95, 0.15);
  module(-0.1, -1.55, 1.7, 1.5, 'LIGHTING 6A', sw[1], 0.55, -0.7);
  module(-0.1, 0.05, 1.7, 0.95, 'SOCKETS 32A', sw[2], 0.55, 0.62);
  rr(ctx, -1.65, 1.05, 3.3, 0.9, 0.1); ctx.fillStyle = '#0f172a'; ctx.fill();
  for (const [t, x] of [['L IN', -1.21], ['N IN', -0.74], ['E IN', -0.275]]) { txt(ctx, t, x, 1.45, 0.14, '#cbd5e1'); }
  txt(ctx, 'L2', 0.69, 1.43, 0.14, '#fca5a5'); txt(ctx, 'L1', 0.69, -1.5, 0.14, '#fca5a5');
  rr(ctx, 0.2, 1.5, 0.6, 0.14, 0.04); ctx.fillStyle = '#1d63b8'; ctx.fill(); rr(ctx, 0.85, 1.5, 0.5, 0.14, 0.04); ctx.fillStyle = '#2e8b57'; ctx.fill();
  txt(ctx, 'N', 0.5, 1.8, 0.15, '#93c5fd'); txt(ctx, 'E', 1.1, 1.8, 0.15, '#86efac');
  for (const [x, z, col] of [[-1.21, 1.18, '#dc2626'], [-0.74, 1.18, '#2563eb'], [-0.275, 1.18, '#16a34a'], [0.69, -1.265, '#dc2626'], [0.69, 1.155, '#dc2626']]) screw(ctx, x, z, 0.14);
}
function jointBox(ctx, c) {
  const R = 1.05, cz = 0.76;                          // a round junction box centred between its four terminals
  circle(ctx, 0, cz, R); ctx.fillStyle = rg(ctx, -0.25, cz - 0.35, 0.1, R * 1.1, [[0, '#ffffff'], [1, '#b9c3d1']]); ctx.fill();
  ctx.lineWidth = 0.06; ctx.strokeStyle = '#94a3b8'; ctx.stroke();
  circle(ctx, 0, cz, R - 0.13); ctx.lineWidth = 0.03; ctx.strokeStyle = '#e2e8f0'; ctx.stroke();
  const defs = [['live1', -0.468, 0.51, '#d2691e', 'L1'], ['live2', 0.468, 0.51, '#b22222', 'L2'], ['neutral', -0.468, 1.008, '#1d63b8', 'N'], ['earth', 0.468, 1.008, '#3a7d2c', 'E']];
  defs.forEach(([id, x, z, col, t]) => {
    rr(ctx, x - 0.3, z - 0.2, 0.6, 0.4, 0.07); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.stroke();
    screw(ctx, x, z, 0.13); txt(ctx, t, x - 0.2, z - 0.13, 0.13, '#fff');
    const led = c.model?.terminals?.find(q => q.td.id === id)?.ledMat?.color?.getHex?.() ?? 0x222222;
    circle(ctx, x + 0.22, z - 0.13, 0.05); ctx.fillStyle = css(led); ctx.fill();
  });
  txt(ctx, 'JOINT BOX', 0, 0.05, 0.15, '#475569');
}
function socket(ctx, c, a) {
  const closed = !!c.closed, g = a.g = ease(a.g || 0, c.lit ? Math.min(1, (c.glow?.material?.emissiveIntensity || 0) / 5 + 0.25) : 0, 10);
  rr(ctx, -1.2, -1.2, 2.4, 2.4, 0.2); ctx.fillStyle = lg(ctx, 0, -1.2, 0, 1.2, [[0, '#ffffff'], [1, '#d4dbe5']]); ctx.fill(); ctx.lineWidth = 0.05; ctx.strokeStyle = '#94a3b8'; ctx.stroke();
  rr(ctx, -0.95, -0.95, 1.9, 1.9, 0.14); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 0.03; ctx.stroke();
  const slot = (x, z, w, h) => { rr(ctx, x - w / 2, z - h / 2, w, h, 0.04); ctx.fillStyle = '#111827'; ctx.fill(); };
  slot(0, -0.95, 0.24, 0.44); slot(-0.7, 0.9, 0.24, 0.4); slot(0.7, 0.9, 0.24, 0.4);
  txt(ctx, 'E', 0.3, -0.95, 0.17, '#334155'); txt(ctx, 'L', -0.7, 0.5, 0.17, '#334155'); txt(ctx, 'N', 0.7, 0.5, 0.17, '#334155'); txt(ctx, '13A', 0, 0.05, 0.3, '#64748b', 'center', '800');
  if (closed) {                                       // a lamp is plugged in
    line(ctx, 0, -1.2, 0, -2.05, 0.1, '#334155');
    rr(ctx, -0.45, -2.35, 0.9, 0.3, 0.08); ctx.fillStyle = '#7c2d12'; ctx.fill();
    circle(ctx, 0, -2.95, 0.55); ctx.fillStyle = g > 0.03 ? rg(ctx, 0, -2.95, 0.05, 0.6, [[0, '#fffbe0'], [1, css(0xffc94d)]]) : 'rgba(186,206,235,.18)'; ctx.fill();
    ctx.lineWidth = 0.04; ctx.strokeStyle = g > 0.03 ? '#fde68a' : 'rgba(186,206,235,.6)'; ctx.stroke();
    glow(c, 0, -2.95, 3.4, 0xffc94d, g, 12, 0.6);
  }
}

// ---- Arduino UNO ----
const AS = 0.76;
const arow = (names, center, z) => names.map((n, i) => [center + (i - (names.length - 1) / 2) * 0.24, z, n]);
const A_DIG_HI = arow(['SCL', 'SDA', 'AREF', 'GND', '13', '12', '~11', '~10', '~9', '8'], -0.45, -1.95);
const A_DIG_LO = arow(['7', '~6', '~5', '4', '~3', '2', 'TX1', 'RX0'], 1.95, -1.95);
const A_PWR = arow(['NC', 'IOREF', 'RST', '3V3', '5V', 'GND', 'GND', 'VIN'], -1.15, 1.95);
const A_ANA = arow(['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], 1.35, 1.95);
function arduino(ctx, c, a) {
  const on = !!c.on, l13 = on && (c.out?.[13] ?? 0) > 0;
  a.l = ease(a.l || 0, l13 ? 1 : 0, 20);
  ctx.save(); ctx.scale(AS, AS);
  rr(ctx, -3.4, -2.2, 6.8, 4.4, 0.22); ctx.fillStyle = lg(ctx, -3.4, -2.2, 3.4, 2.2, [[0, '#0d57b8'], [1, '#093f8a']]); ctx.fill(); ctx.lineWidth = 0.06; ctx.strokeStyle = '#e8f0ff'; ctx.stroke();
  rr(ctx, -3.6, -1.35, 1.7, 1.2, 0.08); ctx.fillStyle = lg(ctx, 0, -1.35, 0, -0.15, [[0, '#e5e7eb'], [1, '#9ca3af']]); ctx.fill(); ctx.lineWidth = 0.04; ctx.strokeStyle = '#4b5563'; ctx.stroke();
  rr(ctx, -3.6, 0.55, 1.4, 1.25, 0.08); ctx.fillStyle = '#16181c'; ctx.fill();
  rr(ctx, -0.5, -0.4, 2.1, 0.8, 0.06); ctx.fillStyle = '#15181d'; ctx.fill(); txt(ctx, 'ATMEGA328P', 0.55, 0, 0.17, '#9ca3af');
  txt(ctx, 'UNO', 1.25, 1.0, 0.5, '#f2f6ff', 'center', '900'); txt(ctx, 'Arduino', -0.6, 1.0, 0.26, '#dbeafe'); txt(ctx, 'R3', 2.1, 0.4, 0.26, '#dbeafe');
  circle(ctx, -2.2, -1.0, 0.2); ctx.fillStyle = '#dc2626'; ctx.fill(); ctx.lineWidth = 0.04; ctx.strokeStyle = '#e5e7eb'; ctx.stroke();
  for (const [x, col, on2, t] of [[1.0, 0xffaa00, a.l, 'L'], [1.5, 0x22ff55, on ? 1 : 0, 'ON']]) {
    rr(ctx, x - 0.14, -0.95, 0.28, 0.18, 0.04); ctx.fillStyle = css(mix(0x2b2b2b, col, on2)); ctx.fill(); txt(ctx, t, x, -0.62, 0.15, '#e0ecff');
  }
  [[A_DIG_HI, 1], [A_DIG_LO, 1], [A_PWR, -1], [A_ANA, -1]].forEach(([r, side]) => {
    const w = r.length * 0.24, cx = r[0][0] + (r.length - 1) * 0.12;
    rr(ctx, cx - w / 2, r[0][1] - 0.17, w, 0.34, 0.03); ctx.fillStyle = '#16181c'; ctx.fill();
    r.forEach(([x, z, n]) => {
      circle(ctx, x, z, 0.06); ctx.fillStyle = '#d8b45a'; ctx.fill();
      if (n !== 'NC') txt(ctx, n, x, z - side * 0.36, n.length > 3 ? 0.11 : 0.14, '#e0ecff');
    });
  });
  ctx.restore();
  if (a.l > 0.05) glow(c, 1.0 * AS, -0.86 * AS, 1.6, 0xffaa00, a.l * 0.7, 0, 0);
}

// ---- multimeter on the bench (right of the board) with the two test leads ----
const METER = { x: 19.5, z: -3, w: 2.3, h: 4.6 };
function meterIcon(ctx, m) {
  const { x, z, w, h } = METER;
  rr(ctx, x - w / 2, z - h / 2, w, h, 0.25); ctx.fillStyle = lg(ctx, 0, z - h / 2, 0, z + h / 2, [[0, '#fbbf24'], [1, '#d97706']]); ctx.fill(); ctx.lineWidth = 0.06; ctx.strokeStyle = '#78350f'; ctx.stroke();
  rr(ctx, x - 0.9, z - 2.0, 1.8, 0.95, 0.1); ctx.fillStyle = '#c8d6a8'; ctx.fill(); ctx.lineWidth = 0.04; ctx.strokeStyle = '#1c2418'; ctx.stroke();
  txt(ctx, m?.off === false && m.digits ? m.digits : (m?.digits || ''), x + 0.78, z - 1.52, 0.44, '#1c2418', 'right', '800');
  txt(ctx, m?.unit || '', x - 0.78, z - 1.82, 0.16, '#1c2418', 'left');
  circle(ctx, x, z - 0.1, 0.72); ctx.fillStyle = '#1f2937'; ctx.fill(); ctx.lineWidth = 0.05; ctx.strokeStyle = '#e5e7eb'; ctx.stroke();
  const ang = -2.3 + ((m?.k || 0) / 15) * 4.6; line(ctx, x, z - 0.1, x + Math.sin(ang) * 0.6, z - 0.1 - Math.cos(ang) * 0.6, 0.07, '#f8fafc');
  txt(ctx, 'UT33D+', x, z + 1.1, 0.2, '#451a03');
  for (const [dx, col, t] of [[-0.55, '#dc2626', 'V'], [0.55, '#111111', 'COM']]) { circle(ctx, x + dx, z + 1.78, 0.2); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.035; ctx.strokeStyle = '#e5e7eb'; ctx.stroke(); }
}
function leads(ctx) {
  sim.probes.forEach((node, i) => {
    const x0 = METER.x + (i ? 0.55 : -0.55), z0 = METER.z + 1.78, x1 = node.pos.x, z1 = node.pos.z;
    const cx = (x0 + x1) / 2, cz = Math.max(z0, z1) + 1.6;
    ctx.beginPath(); ctx.moveTo(x0, z0); ctx.quadraticCurveTo(cx, cz, x1, z1);
    ctx.lineWidth = 0.2; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.lineWidth = 0.12; ctx.strokeStyle = i ? '#1f2937' : '#e11d48'; ctx.stroke();
    ctx.lineWidth = 0.035; ctx.strokeStyle = i ? '#475569' : '#fda4af'; ctx.stroke();
    circle(ctx, x1, z1, 0.18); ctx.fillStyle = i ? '#9ca3af' : '#f8fafc'; ctx.fill();
  });
}

// ================= bounds and hit tests (all in board units) =================
const BOUNDS = {
  battery: c => c.kind === 'sla' ? [-1.7, -1, 1.7, 1] : (c.volt || 9) < 9
    ? (() => { const n = Math.max(1, Math.round((c.volt || 1.5) / 1.5)), W = (n * 1.15 + 0.3) / 2; return [-W - 0.1, -0.7, Math.max(W, 1.0) + 0.1, 0.7]; })()
    : [-0.8, -0.35, 0.8, 2.65],
  led: () => [-0.78, -1.75, 0.78, 0.3], dcbulb: () => [-1.2, -2.85, 1.2, 0.35], acbulb: () => [-1.2, -2.85, 1.2, 0.35],
  switch: () => [-0.85, -0.9, 0.85, 0.45], switch2: () => [-0.85, -0.7, 0.85, 0.7], inter: () => [-0.85, -0.7, 0.85, 0.7], button: () => [-0.85, -0.5, 0.85, 0.5],
  resistor: () => [-0.9, -0.6, 0.9, 0.4], diode: () => [-0.9, -0.4, 0.9, 0.5], cap: () => [-0.9, -0.5, 0.9, 0.7], node: () => [-0.32, -0.32, 0.32, 0.32],
  motor: () => [-1.0, -0.85, 1.0, 1.2], buzzer: () => [-0.85, -0.65, 0.85, 0.65], ldr: () => [-0.85, -0.6, 0.85, 0.6], pot: () => [-1.0, -0.85, 1.0, 1.1],
  npn: () => [-0.9, -1.1, 0.9, 0.5], inverter: () => [-1.85, -1.25, 1.85, 1.25], solar: () => [-2.85, -1.85, 2.85, 1.85], cc: () => [-1.95, -1.3, 1.95, 1.85],
  cu: () => [-1.8, -2.0, 1.8, 2.0], jbox: () => [-1.05, -0.29, 1.05, 1.81], socket: c => [-1.25, c.closed ? -3.6 : -1.25, 1.25, 1.25],
  arduino: () => [-2.65, -1.78, 2.65, 1.78], ...bounds2d,
};
export const boundsOf = c => (BOUNDS[c.kind === 'sla' ? 'battery' : c.type] || (() => [-1, -1, 1, 1]))(c);
export function partHit(c, x, z, m = 0.12) {
  const b = boundsOf(c), p = c.group.position;
  if (c.type === 'jbox') return Math.hypot(x - p.x, z - (p.z + 0.76)) <= 1.05 + m;     // round: test the circle, not its corners
  return x >= p.x + b[0] - m && x <= p.x + b[2] + m && z >= p.z + b[1] - m && z <= p.z + b[3] + m;
}
export function nodeNear(x, z, tol) {
  let best = null, bd = tol;
  for (const n of allNodes) { const d = Math.hypot(n.pos.x - x, n.pos.z - z); if (d < bd) { bd = d; best = n; } }
  return best;
}
export function sceneBounds() {
  if (!state.placed.length) return null;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  state.placed.forEach(c => { const b = boundsOf(c), p = c.group.position; x0 = Math.min(x0, p.x + b[0]); z0 = Math.min(z0, p.z + b[1]); x1 = Math.max(x1, p.x + b[2]); z1 = Math.max(z1, p.z + b[3]); });
  return { x0, z0, x1, z1 };
}

// ================= wires: neat right-angle routes =================
// A wire leaves each terminal outward through the nearest edge of its part, then runs in straight
// horizontal and vertical lines. Several candidate routes are tried and the shortest one that
// avoids crossing parts and doubling back is used.
function leave(n) {
  const c = n.component, b = boundsOf(c), p = c.group.position, lx = n.pos.x - p.x, lz = n.pos.z - p.z;
  const dl = lx - b[0], dr = b[2] - lx, dt = lz - b[1], db = b[3] - lz, m = Math.min(dl, dr, dt, db);
  return m === dt ? [0, -1] : m === db ? [0, 1] : m === dl ? [-1, 0] : [1, 0];
}
const layoutKey = () => {                       // changes whenever a part moves, is added, removed or resized
  let h = state.placed.length;
  for (const c of state.placed) h = (h * 31 + Math.round(c.group.position.x * 10) * 7 + Math.round(c.group.position.z * 10) * 13 + (c.closed ? 1 : 0) + Math.round((c.volt || 0) * 3)) | 0;
  return h;
};
const routes = new WeakMap();
const rect = c => { const b = boundsOf(c), p = c.group.position; return [p.x + b[0], p.z + b[1], p.x + b[2], p.z + b[3]]; };
const EPS = 1e-6;
function tidy(pts, keepCollinear) {
  const out = [];
  for (const q of pts) if (!out.length || Math.hypot(q[0] - out.at(-1)[0], q[1] - out.at(-1)[1]) > EPS) out.push(q);
  if (keepCollinear) return out;
  return out.filter((q, i) => i === 0 || i === out.length - 1 || !((out[i - 1][0] === q[0] && q[0] === out[i + 1][0]) || (out[i - 1][1] === q[1] && q[1] === out[i + 1][1])));
}
function crossings(pts, from, to, rects) {
  let n = 0;
  for (let i = from; i < to; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], sx0 = Math.min(x0, x1), sx1 = Math.max(x0, x1), sz0 = Math.min(z0, z1), sz1 = Math.max(z0, z1);
    for (const r of rects) if (sx1 > r[0] + 0.1 && sx0 < r[2] - 0.1 && sz1 > r[1] + 0.1 && sz0 < r[3] - 0.1) n++;
  }
  return n;
}
function planRoute(w) {
  const a = w.a.pos, b = w.b.pos, da = leave(w.a), db = leave(w.b), S = 0.5;
  const A = [a.x, a.z], B = [b.x, b.z], A1 = [A[0] + da[0] * S, A[1] + da[1] * S], B1 = [B[0] + db[0] * S, B[1] + db[1] * S];
  const rects = state.placed.map(rect), ra = rect(w.a.component), rb = rect(w.b.component);
  const xs = [A1[0], B1[0], (A1[0] + B1[0]) / 2, Math.min(ra[0], rb[0], A1[0], B1[0]) - 0.8, Math.max(ra[2], rb[2], A1[0], B1[0]) + 0.8];
  const zs = [A1[1], B1[1], (A1[1] + B1[1]) / 2, Math.min(ra[1], rb[1], A1[1], B1[1]) - 0.8, Math.max(ra[3], rb[3], A1[1], B1[1]) + 0.8];
  const cands = [];
  xs.forEach(x => cands.push([A, A1, [x, A1[1]], [x, B1[1]], B1, B]));
  zs.forEach(z => cands.push([A, A1, [A1[0], z], [B1[0], z], B1, B]));
  const unit = v => { const l = Math.hypot(v[0], v[1]); return l < EPS ? null : [v[0] / l, v[1] / l]; };
  let best = null, bestScore = Infinity;
  for (const raw of cands) {
    const p = tidy(raw, true), n = p.length; if (n < 3) continue;
    let len = 0; for (let i = 1; i < n - 2; i++) len += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
    let score = len + 0.6 * (tidy(raw).length - 2) + 10 * crossings(p, 1, n - 2, rects);
    const s0 = unit([A1[0] - A[0], A1[1] - A[1]]), d0 = n > 3 ? unit([p[2][0] - p[1][0], p[2][1] - p[1][1]]) : null;
    if (s0 && d0 && s0[0] * d0[0] + s0[1] * d0[1] < -0.5) score += 8;                                   // doubling back at the start
    const s1 = unit([B[0] - B1[0], B[1] - B1[1]]), d1 = n > 3 ? unit([p[n - 2][0] - p[n - 3][0], p[n - 2][1] - p[n - 3][1]]) : null;
    if (s1 && d1 && s1[0] * d1[0] + s1[1] * d1[1] < -0.5) score += 8;                                   // doubling back at the end
    if (score < bestScore) { bestScore = score; best = raw; }
  }
  return tidy(best || [A, B]);
}
export function routeOf(w) {
  const key = `${layoutKey()}|${w.a.pos.x},${w.a.pos.z},${w.b.pos.x},${w.b.pos.z}`, hit = routes.get(w);
  if (hit && hit.key === key) return hit.pts;
  const pts = planRoute(w); routes.set(w, { key, pts }); return pts;
}
function segDist(px_, pz, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((px_ - x0) * dx + (pz - z0) * dz) / l2)) : 0;
  return Math.hypot(px_ - (x0 + t * dx), pz - (z0 + t * dz));
}
export function wireHit(w, x, z, tol) {
  const r = routeOf(w);
  for (let i = 0; i < r.length - 1; i++) if (segDist(x, z, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]) < tol) return true;
  return false;
}
function tracePath(ctx, pts, rad) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const l1 = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), l2 = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    ctx.arcTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], Math.min(rad, l1 / 2, l2 / 2));
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
}
const WIRE = { 0xdc2626: ['#e11d1d', '#7f1111', '#ff8a80'], 0x111111: ['#161b24', '#05070b', '#4b586c'], 0x16a34a: ['#1fa855', '#0b4d26', '#86efac'], 0xf59e0b: ['#f59e0b', '#7c4a03', '#fde68a'] };
function drawWires(ctx) {
  const wt = Math.max(0.15, px(2.2));
  state.wires.forEach(w => {
    const pts = routeOf(w), hex = w.mesh?.material?.color?.getHex?.() ?? 0xf59e0b, [core, edge, hi] = WIRE[hex] || [css(hex), css(shade(hex, -0.6)), css(shade(hex, 0.5))];
    tracePath(ctx, pts, 0.45); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.lineWidth = wt + 0.1; ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.stroke();
    ctx.lineWidth = wt; ctx.strokeStyle = edge; ctx.stroke();
    ctx.lineWidth = wt * 0.72; ctx.strokeStyle = core; ctx.stroke();
    ctx.lineWidth = wt * 0.2; ctx.strokeStyle = hi; ctx.globalAlpha = hex === 0x111111 ? 0.9 : 0.55; ctx.stroke(); ctx.globalAlpha = 1;
    flow(ctx, w, pts, hex);
  });
}
// Moving chevrons show which way current flows: from + to - (conventional current), faster for more current.
function flow(ctx, w, pts, hex) {
  const ia = IDX.get(w.a), ib = IDX.get(w.b); if (ia === undefined || ib === undefined) return;
  const I = ((sim.volts[ia] ?? 0) - (sim.volts[ib] ?? 0)) / 0.01, Iac = Math.abs(((sim.acVolts[ia] ?? 0) - (sim.acVolts[ib] ?? 0)) / 0.01);
  const mag = Math.abs(I); if (mag < 2e-5 && Iac < 2e-5) return;
  const lens = [0]; for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = lens[lens.length - 1], gap = Math.max(0.85, px(22));
  const dir = mag >= 2e-5 ? Math.sign(I) : 0, speed = 2 + 1.4 * Math.log10(1 + Math.max(mag, Iac) * 1000);
  const phase = dir ? ((T * speed * dir) % gap + gap) % gap : 0, wob = dir ? 0 : Math.sin(T * 9) * 0.35;
  const col = hex === 0x111111 ? 'rgba(226,232,240,.9)' : 'rgba(255,255,255,.92)', h = Math.max(0.09, px(2.4));
  ctx.beginPath();
  for (let s = phase; s < total; s += gap) {
    const d = Math.max(0, Math.min(total, s + wob)); let i = 1; while (i < lens.length - 1 && lens[i] < d) i++;
    const seg = lens[i] - lens[i - 1] || 1, t = (d - lens[i - 1]) / seg, x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
    let tx = (pts[i][0] - pts[i - 1][0]) / seg, tz = (pts[i][1] - pts[i - 1][1]) / seg; if (dir < 0) { tx = -tx; tz = -tz; }
    if (!dir) { ctx.moveTo(x - 0.001, z); ctx.lineTo(x + 0.001, z); continue; }
    ctx.moveTo(x - tx * h - tz * h, z - tz * h + tx * h); ctx.lineTo(x + tx * h, z + tz * h); ctx.lineTo(x - tx * h + tz * h, z - tz * h - tx * h);
  }
  ctx.lineWidth = Math.max(0.05, px(1.3)); ctx.strokeStyle = col; ctx.lineCap = dir ? 'round' : 'round'; ctx.lineJoin = 'round'; ctx.stroke();
}

// ================= terminals =================
function drawNodes(ctx) {
  const tool = state.selectedPart, hot = tool === 'wire' || tool === 'iron' || tool === 'probe';
  const R = Math.max(0.19, px(2.2)), pulse = 0.5 + 0.5 * Math.sin(T * 6);   // grows and shrinks with the zoom, never under ~2 px
  allNodes.forEach(n => {
    const x = n.pos.x, z = n.pos.z, col = n.mesh?.material?.color?.getHex?.() ?? 0x94a3b8, picked = (n.mesh?.material?.emissive?.getHex?.() ?? 0) !== 0 || n === state.solderFirst;
    if (hot) { circle(ctx, x, z, R * (1.9 + pulse * 0.3)); ctx.fillStyle = css(col, 0.13 + 0.07 * pulse); ctx.fill(); }
    if (picked) { circle(ctx, x, z, R * (2.1 + pulse * 0.6)); ctx.lineWidth = R * 0.4; ctx.strokeStyle = css(0xff7a1a, 0.95); ctx.stroke(); }
    circle(ctx, x, z, R); ctx.fillStyle = 'rgba(8,14,28,.9)'; ctx.fill();
    ctx.lineWidth = R * 0.38; ctx.strokeStyle = picked ? css(0xff7a1a) : css(shade(col, 0.15)); ctx.stroke();
    circle(ctx, x, z, R * 0.36); ctx.fillStyle = css(shade(col, 0.35)); ctx.fill();
  });
}
function drawGlows(ctx) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  GL.forEach(({ x, z, R, col, level, rays, rayR }) => {
    ctx.fillStyle = rg(ctx, x, z, 0, R, [[0, css(col, 0.5 * level)], [0.3, css(col, 0.22 * level)], [1, css(col, 0)]]);
    circle(ctx, x, z, R); ctx.fill();
    if (rays) for (let i = 0; i < rays; i++) {
      const t = -Math.PI / 2 + (i - (rays - 1) / 2) * (TAU * 0.86 / rays) , r1 = rayR * 1.28, r2 = rayR * (1.55 + (i % 2) * 0.32);
      line(ctx, x + Math.cos(t) * r1, z + Math.sin(t) * r1, x + Math.cos(t) * r2, z + Math.sin(t) * r2, 0.1, css(shade(col, 0.45), 0.9 * level));
    }
  });
  ctx.restore();
}

// ================= the whole frame =================
const DRAW = {
  battery, sla, led: ledDome, dcbulb: bulb, acbulb: bulb, switch: toggle, switch2: rocker2, inter, button, resistor, diode, cap, node: nodePad, motor,
  buzzer, ldr, pot, npn, inverter, solar, cc: charger, cu: consumerUnit, jbox: jointBox, socket, arduino, ...draw2d,
};
const warned = new Set();
function drawPart(ctx, c) {
  const key = c.kind === 'sla' ? 'sla' : c.type, fn = DRAW[key];
  if (!fn) return;
  ctx.save(); ctx.translate(c.group.position.x, c.group.position.z);
  try { fn(ctx, c, A(c)); } catch (e) { if (!warned.has(key)) { warned.add(key); console.warn('2D drawing failed for', key, e); } }
  ctx.restore();
}
function drawBoard(ctx) {
  rr(ctx, -16.8, -11.2, 33.6, 22.4, 0.7); ctx.fillStyle = '#0e1a33'; ctx.fill(); ctx.lineWidth = 0.08; ctx.strokeStyle = '#25365c'; ctx.stroke();
  rr(ctx, -15.5, -10.2, 31, 20.4, 0.45); ctx.fillStyle = '#101f3d'; ctx.fill(); ctx.lineWidth = 0.05; ctx.strokeStyle = '#2d4270'; ctx.stroke();
  const r = Math.max(0.055, px(1.1)); ctx.fillStyle = 'rgba(132,160,214,.3)'; ctx.beginPath();
  for (let row = 0; row < 29; row++) for (let col = 0; col < 44; col++) { const x = (col - 21.5) * 0.7, z = (row - 14) * 0.7; ctx.rect(x - r, z - r, r * 2, r * 2); }
  ctx.fill();
}
function drawIron(ctx) {
  const p = state.iron?.group?.position; if (!p) return;
  const tx = p.x - 0.5, tz = p.z - 0.3;
  line(ctx, tx + 0.15, tz - 0.15, tx + 2.3, tz - 2.3, 0.34, 'rgba(0,0,0,.3)'); line(ctx, tx + 0.8, tz - 0.8, tx + 2.5, tz - 2.5, 0.3, '#1e40af'); line(ctx, tx, tz, tx + 0.85, tz - 0.85, 0.14, '#cbd5e1');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; circle(ctx, tx, tz, 0.5); ctx.fillStyle = rg(ctx, tx, tz, 0, 0.5, [[0, 'rgba(255,110,30,.85)'], [1, 'rgba(255,110,30,0)']]); ctx.fill(); ctx.restore();
}
// o: { k, t, dt, volt, ohm, meter, ghost }  (the caller has already set the canvas transform to board units)
export function paint(ctx, o) {
  K = o.k; T = o.t; DT = Math.min(o.dt || 0.016, 0.1);
  IDX = new Map(); allNodes.forEach((n, i) => IDX.set(n, i)); GL.length = 0;
  drawBoard(ctx);
  [...state.placed].sort((a, b) => a.group.position.z - b.group.position.z).forEach(c => drawPart(ctx, c));
  drawGlows(ctx);
  drawWires(ctx);          // wires sit above every part, then the terminals on top of the wires
  drawNodes(ctx);
  const tool = state.selectedPart;
  if (o.ghost !== false && tool && !['wire', 'iron', 'probe'].includes(tool) && state.ghost) {
    const g = state.ghost.position;
    const fake = { type: tool === 'sla' ? 'battery' : tool, kind: tool, group: { position: { x: g.x, y: 0, z: g.z } }, volt: tool === 'sla' ? 12 : (o.volt || 9), ohm: o.ohm || 220, closed: false, sw: [true, true, true], turn: 0.5, sun: 1 };
    ctx.save(); ctx.globalAlpha = 0.55; drawPart(ctx, fake); ctx.restore(); GL.length = 0;
    const b = boundsOf(fake); ctx.setLineDash([0.18, 0.14]); ctx.lineWidth = Math.max(0.05, px(1.6)); ctx.strokeStyle = 'rgba(74,222,128,.9)';
    rr(ctx, g.x + b[0], g.z + b[1], b[2] - b[0], b[3] - b[1], 0.15); ctx.stroke(); ctx.setLineDash([]);
  }
  if (tool === 'iron') drawIron(ctx);
  if (o.meter !== null) { meterIcon(ctx, o.meter); leads(ctx); }
}
// A picture of the whole project for save thumbnails: fits the parts into w x h.
export function paintSnapshot(ctx, w, h, o = {}) {
  const b = sceneBounds(); if (!b) return false;
  const pad = 1.6, bw = b.x1 - b.x0 + pad * 2, bh = b.z1 - b.z0 + pad * 2, k = Math.min(w / bw, h / bh);
  ctx.save(); ctx.fillStyle = '#0a1226'; ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2 - k * (b.x0 + b.x1) / 2, h / 2 - k * (b.z0 + b.z1) / 2); ctx.scale(k, k);
  const keep = [state.selectedPart, state.ghost]; state.selectedPart = null;
  paint(ctx, { k, t: o.t ?? 0, dt: 0, ghost: false, meter: null, volt: 9, ohm: 220 }); state.selectedPart = keep[0];
  ctx.restore(); return true;
}
