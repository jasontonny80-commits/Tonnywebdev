import { GATES, RATIOS } from './parts/advanced.js';
// View-project mode: flipping switches and moving the camera.
import * as THREE from 'three';
import { checkCircuit } from './circuit.js';
import { camera, controls, frame2D, renderer, scene } from './core.js';
import { sceneBounds } from './canvas2d.js';
import { resetBoard } from './arduino.js';
import { leversUpdate } from './parts/extras.js';
import { state } from './state.js';
import { showBox } from './toolbox.js';
import { $, setStatus } from './ui.js';
import { scoreView } from './rank.js';
import { clearSelection } from './workbench.js';

export const view = { active: false };
let savedCam;

export const switches = () => state.placed.filter(c =>
  c.type === 'solar' || c.type === 'arduino' || c.type === 'socket' || c.type === 'cu' ||
  c.type === 'ldr' || c.type === 'pot' || c.type === 'button' ||
  c.type === 'switch' || c.type === 'switch2' || c.type === 'inter' ||
  c.type === 'fuse' || c.type === 'transformer' || c.type === 'gate');

export function flip(list, point) {
  list.forEach(c => {
    if (c.type === 'fuse') { c.blown = false; c.heat = 0; setTimeout(() => setStatus('Fuse replaced.'), 0); return; }
    if (c.type === 'transformer' || c.type === 'gate') {
      const names = c.type === 'gate' ? Object.keys(GATES) : RATIOS.map(r => r[0]);
      c.mode = (c.mode + 1) % names.length; setTimeout(() => setStatus(names[c.mode]), 0); return;
    }
    if (c.type === 'solar') { c.sun = c.sun >= 1 ? 0.5 : c.sun > 0 ? 0 : 1; setTimeout(() => setStatus(`Sunlight ${c.sun * 100}%`), 0); return; }
    if (c.type === 'arduino') { resetBoard(c); setTimeout(() => setStatus('Arduino reset.'), 0); return; }
    if (c.type === 'socket') { c.closed = !c.closed; c.lamp.visible = c.closed; return; }
    if (c.type === 'cu') {
      // flat 2D mode never updates the 3D matrices, so work out the spot on the unit from the part's own position
      const p = renderer.is2D ? { x: (point.x - c.group.position.x) / 0.55, y: (c.group.position.z - point.z) / 0.55 } : c.model.group.worldToLocal(point.clone());
      const i = p.x < -0.1 ? 0 : p.y > 0.05 ? 1 : 2;
      c.sw[i] = !c.sw[i];
      leversUpdate(c);
      return;
    }
    if (c.type === 'ldr') { c.closed = !c.closed; c.pivot.material.color.setHex(c.closed ? 0x111111 : 0xfde68a); return; }
    if (c.type === 'pot') {
      c.turn = c.turn >= 1 ? 0 : c.turn + 0.25;
      c.pivot.rotation.y = (0.5 - c.turn) * 4.7;
      setTimeout(() => setStatus(`Knob at ${c.turn * 100}%`), 0);
      return;
    }
    if (c.type === 'button') {
      c.closed = true; c.pivot.position.y = 0.08;
      setTimeout(() => { c.closed = false; c.pivot.position.y = 0.175; checkCircuit(); }, 700);
      return;
    }
    c.closed = !c.closed;
    c.pivot.rotation.z = c.type === 'switch' ? (c.closed ? 0 : Math.PI / 4.5) : (c.closed ? -0.3 : 0.3);
  });
  checkCircuit();
}

const ICONS = {
  eye:    '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0 4.9 4.9l-9.4 9.4a2.1 2.1 0 0 1-3-3z"/><path d="m16 5 3 3"/>',
};
function setCmd(btn, icon, text) {
  btn.querySelector('svg').innerHTML = ICONS[icon];
  btn.querySelector('span').textContent = text;
}

$('viewBtn').onclick = () => {
  if (!view.active && !state.placed.length) return setStatus('Build something first, then view it.', 'warn');
  view.active = !view.active;
  clearSelection();
  showBox(false);
  setCmd($('viewBtn'), view.active ? 'wrench' : 'eye', view.active ? 'Back to building' : 'View project');
  $('viewBtn').classList.toggle('on', view.active);
  ['toggle', 'meterBtn'].forEach(i => $(i).classList.toggle('hidden', view.active));
  $('meterBtn').style.display = view.active ? 'none' : '';
  $('meter').classList.add('hidden');
  if (view.active) {
    savedCam = [camera.position.clone(), controls.target.clone()];
    setTimeout(() => view.active && scoreView(), 1500);
    if (renderer.is2D) {
      const b = sceneBounds();
      frame2D(b.x0 - 1.5, b.z0 - 1.5, b.x1 + 1.5, b.z1 + 1.5);
      checkCircuit();
      return setStatus(switches().length ? 'Tap a switch to turn it on or off.' : 'No switch in this project.');
    }
    const bounds = new THREE.Box3();
    state.placed.forEach(c => bounds.expandByObject(c.group));
    const mid = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3()).length();
    const d = Math.max(5, size) / Math.min(1, camera.aspect);
    controls.target.copy(mid);
    camera.position.copy(mid).add(new THREE.Vector3(0, 0.8 * d, 0.9 * d));
    checkCircuit();
    setStatus(switches().length ? 'Tap a switch to turn it on or off.' : 'No switch in this project.');
  } else {
    camera.position.copy(savedCam[0]);
    controls.target.copy(savedCam[1]);
  }
};
// A small screenshot of the whole project, framed like View project mode. Returns a canvas, or null if there is nothing to shoot.
// The board's own camera and canvas size are put back afterwards, so the person sees no change.
export function captureCanvas(w = 480, h = 270) {
  if (!state.placed.length) return null;
  if (renderer.is2D) return renderer.snapshot(w, h);      // the flat view draws its own picture
  const size0 = renderer.getSize(new THREE.Vector2()), ratio0 = renderer.getPixelRatio();
  const pos0 = camera.position.clone(), target0 = controls.target.clone(), aspect0 = camera.aspect;
  try {
    clearSelection(); showBox(false);
    const bounds = new THREE.Box3();
    state.placed.forEach(c => bounds.expandByObject(c.group));
    const mid = bounds.getCenter(new THREE.Vector3());
    const d = Math.max(6, bounds.getSize(new THREE.Vector3()).length() * 0.62);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.position.copy(mid).add(new THREE.Vector3(0, 0.8 * d, 0.9 * d));
    camera.lookAt(mid);
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    out.getContext('2d').drawImage(renderer.getOutputCanvas(), 0, 0);
    return out;
  } catch (e) { console.warn('Screenshot failed:', e); return null; }
  finally {
    renderer.setPixelRatio(ratio0); renderer.setSize(size0.x, size0.y, false);
    camera.aspect = aspect0; camera.updateProjectionMatrix();
    camera.position.copy(pos0); controls.target.copy(target0);
  }
}
