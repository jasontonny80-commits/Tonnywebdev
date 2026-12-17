// On-screen joystick that pans the camera over the table.
import * as THREE from 'three';
import { camera, controls } from './core.js';
import { $ } from './ui.js';

const joy = { x: 0, y: 0 };
const ui = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;

const joyBase = $('joy'), joyKnob = $('joyKnob');

function joyMove(e) {
  const r = joyBase.getBoundingClientRect(), max = r.width / 2 - 20 * ui();
  // screen-space delta from the joystick centre
  let dx = e.clientX - (r.left + r.width / 2);
  let dy = e.clientY - (r.top + r.height / 2);
  // rotate the input into the app's frame when the stage is CSS-rotated 90° clockwise
  if (document.body.classList.contains('rotated')) [dx, dy] = [dy, -dx];
  const len = Math.hypot(dx, dy); if (len > max) { dx *= max / len; dy *= max / len; }
  joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
  joy.x = dx / max; joy.y = dy / max;
}

joyBase.addEventListener('pointerdown', e => { joyBase.setPointerCapture(e.pointerId); joyMove(e); e.preventDefault(); });
joyBase.addEventListener('pointermove', e => { if (joyBase.hasPointerCapture(e.pointerId)) joyMove(e); });
['pointerup', 'pointercancel'].forEach(t => joyBase.addEventListener(t, () => {
  joy.x = joy.y = 0; joyKnob.style.transform = '';
}));

export function moveJoy(dt) {
  if (!joy.x && !joy.y) return;
  const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
  const step = fwd.multiplyScalar(-joy.y * 10 * dt).add(right.multiplyScalar(joy.x * 10 * dt));
  const before = controls.target.clone();
  controls.target.add(step);
  controls.target.x = Math.max(-22, Math.min(22, controls.target.x));
  controls.target.z = Math.max(-14, Math.min(14, controls.target.z));
  camera.position.add(controls.target.clone().sub(before));
}