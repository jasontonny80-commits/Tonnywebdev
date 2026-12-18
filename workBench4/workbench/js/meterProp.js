// The 3D multimeter sitting on the bench. Its face is drawn to match the CSS panel
// (UNI-T UT33D+): seven-segment LCD with units and DC/AC flags, bar graph, buttons,
// dial, jacks. A small floating readout above it makes the value legible from afar.
import * as THREE from 'three';
import { scene } from './core.js';

export const DIAL_LABELS = ['OFF','2V⎓','20V⎓','750⎓','1000⎓','1000~','750~','20V~','2V~','10A~','200m~','200m⎓','10A⎓','200Ω','2kΩ','🔊'];
const MH = 612, MW = 1.9, ML = MW * MH / 310, S = 3;   // design size 310 x 612, drawn at 3x
const INK = '#1c2418';

// Everything the face shows. Other modules change it only through setMeterProp().
export const meterState = {
  digits: '', unit: '', flag: '', ind: '', off: true,   // LCD
  k: 0,                                                 // dial position
  lit: false, held: false,                              // backlight, hold button
  red: false, black: false,                             // probes plugged in
};

const canvas = document.createElement('canvas');
canvas.width = 310 * S; canvas.height = MH * S;
const tex = new THREE.CanvasTexture(canvas);
tex.colorSpace = THREE.SRGBColorSpace;
tex.anisotropy = 8;

function rrect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

const SEGS = { '0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg','O':'abcdef','L':'def','-':'g' };
// segment boxes inside a 28 x 58 digit (same numbers as the CSS .seg rules)
const SEG_BOX = { a:[4,0,19,5], g:[4,26.5,19,5], d:[4,53,19,5], f:[1,4,5,22], b:[22,4,5,22], e:[1,32,5,22], c:[22,32,5,22] };

function drawDigits(c, digits, right, top) {
  const items = [...digits].map(ch => ch === '.' ? { w: 6, ch } : ch === '-' && digits !== '---' ? { w: 14, ch: 'minus' } : { w: 28, ch });
  let x = right - (items.reduce((s, i) => s + i.w, 0) + 3 * (items.length - 1));
  c.fillStyle = INK;
  items.forEach(it => {
    if (it.ch === '.') { rrect(c, x, top + 58 - 8, 6, 6, 1); c.fill(); }
    else if (it.ch === 'minus') { c.fillRect(x, top + 26, 14, 6); }
    else for (const k of SEGS[it.ch] || '') { const [sx, sy, w, h] = SEG_BOX[k]; rrect(c, x + sx, top + sy, w, h, 2); c.fill(); }
    x += it.w + 3;
  });
}

export function drawMeterFace() {
  const m = meterState, c = canvas.getContext('2d');
  c.setTransform(S, 0, 0, S, 0, 0); c.clearRect(0, 0, 310, MH);
  c.textBaseline = 'middle';
  const lin = (x0, y0, x1, y1, stops) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([o, col]) => g.addColorStop(o, col)); return g;
  };
  // case + faceplate
  rrect(c, 0, 0, 310, MH, 44); c.fillStyle = lin(0, 0, 310, MH, [[0, '#ff3b30'], [.55, '#e62218'], [1, '#b8120a']]); c.fill();
  rrect(c, 16, 18, 278, MH - 38, 32); c.fillStyle = lin(0, 0, 100, MH, [[0, '#3c3e42'], [.45, '#28292c'], [1, '#1c1d1f']]); c.fill();
  // LCD frame + header
  rrect(c, 30, 30, 250, 151, 8); c.fillStyle = '#1a1a1c'; c.fill(); c.strokeStyle = '#47494e'; c.lineWidth = 2; c.stroke();
  rrect(c, 36, 36, 46, 15, 2); c.fillStyle = '#d62828'; c.fill();
  c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = 'italic 800 11px Arial'; c.fillText('UNI-T', 40, 44);
  c.fillStyle = '#f0f0f0'; c.textAlign = 'right'; c.fillText('UT33D+', 270, 44);
  c.textAlign = 'center'; c.font = '800 9px Arial'; c.fillText('▲', 155, 40); c.fillText('NCV', 155, 49);
  // LCD screen
  rrect(c, 36, 58, 238, 118, 3);
  c.fillStyle = m.lit ? lin(36, 58, 274, 176, [[0, '#e3f2d0'], [.5, '#d4e6bd'], [1, '#c4d8aa']])
                      : lin(36, 58, 274, 176, [[0, '#c9d6ba'], [.5, '#bccba9'], [1, '#aebd99']]);
  c.fill(); c.strokeStyle = '#101110'; c.lineWidth = 2; c.stroke();
  c.fillStyle = INK; c.font = '800 11px "Courier New", monospace';
  c.textAlign = 'left';  c.fillText(m.off ? '' : m.flag, 46, 70);
  c.textAlign = 'right'; c.fillText(m.unit, 264, 70);
  c.textAlign = 'left';  c.fillText(m.ind, 46, 94);
  drawDigits(c, m.digits, 262, 85);
  // bar graph (decorative, like the CSS one)
  [[3, 4], [4, 6], [4, 10], [4, 10], [4, 10], [4, 6], [3, 4]].reduceRight((x, [w, h]) => {
    c.fillRect(x - w, 168 - h, w, h); return x - w - 3;
  }, 264);
  // buttons
  c.textAlign = 'left'; c.fillStyle = '#f2f2f2'; c.font = '800 9px Arial'; c.fillText('HOLD/SELECT', 38, 202);
  c.textAlign = 'center'; c.fillText('PROBES', 155, 202); c.font = '12px Arial'; c.fillText('☀', 247, 202);
  const button = (x, w, top, bot) => { rrect(c, x, 212, w, 24, 6); c.fillStyle = lin(0, 212, 0, 236, [[0, top], [1, bot]]); c.fill(); c.strokeStyle = '#1b1b1b'; c.lineWidth = 1.5; c.stroke(); };
  m.held ? button(40, 46, '#d9a21d', '#a87800') : button(40, 46, '#ffc82c', '#e6a800');
  button(127, 56, '#ff8f84', '#d62828');
  button(224, 46, '#79c2ff', '#3a8ee6');
  // dial
  const cx = 155, cy = 357;
  c.font = '800 9.5px Arial';
  DIAL_LABELS.forEach((t, i) => {
    const a = i * Math.PI * 2 / 16; c.fillStyle = i === m.k ? '#ffc82c' : '#f4f4f4';
    c.fillText(t, cx + 108 * Math.sin(a), cy - 99 * Math.cos(a));
  });
  c.beginPath(); c.arc(cx, cy, 86, 0, 7); c.fillStyle = '#121315'; c.fill();
  c.beginPath(); c.arc(cx, cy, 81, 0, 7);
  const rg = c.createRadialGradient(cx, cy - 8, 0, cx, cy, 81);
  rg.addColorStop(0, '#2b2d30'); rg.addColorStop(.68, '#191a1c'); rg.addColorStop(1, '#0d0e0f');
  c.fillStyle = rg; c.fill();
  c.save(); c.translate(cx, cy); c.rotate(m.k * Math.PI * 2 / 16);
  rrect(c, -13, -68, 26, 136, 12); c.fillStyle = lin(-13, 0, 13, 0, [[0, '#18191b'], [.5, '#3a3d42'], [1, '#161719']]); c.fill();
  rrect(c, -2, -62, 4, 18, 2); c.fillStyle = '#e8e8e8'; c.fill(); c.restore();
  c.beginPath(); c.arc(cx, cy, 28, 0, 7); c.fillStyle = '#25272a'; c.fill();
  // jacks
  const jack = (x, y, title, kind, titleColor = '#f2f2f2') => {
    c.fillStyle = titleColor; c.font = '900 10px Arial'; c.textAlign = 'center'; c.fillText(title, x, y - 32);
    c.beginPath(); c.arc(x, y, 21, 0, 7); c.fillStyle = '#44474c'; c.fill();
    c.beginPath(); c.arc(x, y, 18, 0, 7);
    if (kind) { const g = c.createRadialGradient(x - 5, y - 6, 0, x, y, 18); g.addColorStop(0, kind === 'red' ? '#ff7a6e' : '#6b6e74'); g.addColorStop(.7, kind === 'red' ? '#b3140c' : '#101113'); c.fillStyle = g; }
    else c.fillStyle = '#0b0b0c';
    c.fill();
    c.beginPath(); c.arc(x, y, kind ? 6 : 7, 0, 7); c.fillStyle = kind ? '#c9ccd1' : '#000'; c.fill();
  };
  const note = (x, y, lines) => {
    c.fillStyle = '#f39c12'; c.font = '10px Arial'; c.fillText('▲', x, y);
    c.fillStyle = '#d8d8d8'; c.font = '700 6.5px Arial'; lines.forEach((t, i) => c.fillText(t, x, y + 10 + i * 7.5));
  };
  jack(70, 512, '10A MAX', null);   note(70, 546, ['FUSED', '250V Max', '10 sec Max']);
  jack(155, 546, 'COM', m.black ? 'black' : null, '#f39c12');
  jack(240, 512, 'VΩmA', m.red ? 'red' : null);   note(240, 546, ['FUSED', '250mA Max', 'CAT II 600V']);
  c.textAlign = 'left';
  tex.needsUpdate = true;
  drawReadout();
}

// ---------- floating readout ----------
const rc = document.createElement('canvas'); rc.width = 512; rc.height = 160;
const rtex = new THREE.CanvasTexture(rc); rtex.colorSpace = THREE.SRGBColorSpace;
const readout = new THREE.Sprite(new THREE.SpriteMaterial({ map: rtex, transparent: true, depthTest: false, fog: false }));
readout.scale.set(3.2, 1, 1); readout.renderOrder = 20; readout.visible = false;
readout.position.set(19, 2.9, -3);
scene.add(readout);

function drawReadout() {
  const m = meterState;
  readout.visible = !m.off;
  if (m.off) return;
  const c = rc.getContext('2d');
  c.clearRect(0, 0, 512, 160);
  rrect(c, 6, 6, 500, 148, 26); c.fillStyle = 'rgba(15,18,14,.88)'; c.fill();
  rrect(c, 18, 18, 476, 124, 14); c.fillStyle = m.lit ? '#d4e6bd' : '#bccba9'; c.fill();
  c.fillStyle = INK; c.textBaseline = 'middle';
  c.font = '800 26px "Courier New", monospace';
  c.textAlign = 'left'; c.fillText(m.flag || 'APO', 34, 42); c.fillText(m.ind, 34, 112);
  c.textAlign = 'right'; c.font = '800 80px "Courier New", monospace';
  const unit = m.unit;
  c.fillText(m.digits === '---' ? '- - -' : m.digits, unit ? 360 : 478, 84);
  c.font = '800 44px "Courier New", monospace'; c.fillText(unit, 478, 100);
  rtex.needsUpdate = true;
}

// ---------- the prop ----------
const group = new THREE.Group();
const mat = (color, metalness = 0, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
{
  const s = new THREE.Shape(), w = MW, d = ML, r = 0.3, x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(geo, mat(0xc41a10, 0, 0.5));
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(MW, ML), new THREE.MeshStandardMaterial({
    map: tex, transparent: true, alphaTest: 0.5, roughness: 0.45, metalness: 0.1,
  }));
  face.rotation.x = -Math.PI / 2; face.position.y = 0.505; face.receiveShadow = true;
  group.add(face);
}
group.position.set(19, -0.5, -3);
group.rotation.y = -0.3;
scene.add(group);
drawMeterFace();

// Change any part of the face; redraws only when something actually changed.
export function setMeterProp(patch) {
  let changed = false;
  for (const key in patch) if (meterState[key] !== patch[key]) { meterState[key] = patch[key]; changed = true; }
  if (changed) drawMeterFace();
}

// World position of the red (0) or black (1) jack, where the probe leads plug in.
export function jackWorld(i) {
  const [x, y] = i ? [155, 546] : [240, 512];
  group.updateMatrixWorld(true);
  return group.localToWorld(new THREE.Vector3((x / 310 - 0.5) * MW, 0.52, (y / MH - 0.5) * ML));
}
