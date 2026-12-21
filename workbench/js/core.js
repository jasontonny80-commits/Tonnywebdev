// Scene, camera, renderer, orbit controls and lights.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCanvasRenderer } from './canvasRenderer.js';
import { sceneBounds } from './canvas2d.js';

// ==================== Setup ====================
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a1226);      // dark navy, like the hero picture
scene.fog = new THREE.Fog(0x0a1226, 45, 110);

export const camera = new THREE.PerspectiveCamera(50, innerWidth/innerHeight, 0.1, 200);
camera.position.set(13, 15, 19);

export const renderer = createCanvasRenderer();
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

// The stage is turned 90° clockwise with CSS in "rotated" mode, so the browser reports pointer
// positions in screen space while the canvas lives in stage space. Rewrite the coordinates on
// every pointer event (this listener is registered first, so OrbitControls and the tap code
// below it all see stage-space positions, origin at the canvas's top-left).
const POINTER_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave', 'pointerenter'];
POINTER_EVENTS.forEach(type => renderer.domElement.addEventListener(type, e => {
  if (!document.body.classList.contains('rotated')) return;
  const r = renderer.domElement.getBoundingClientRect();   // bounding box of the rotated canvas
  const x = e.clientY - r.top, y = r.right - e.clientX;
  for (const [k, v] of [['clientX', x], ['pageX', x], ['x', x], ['clientY', y], ['pageY', y], ['y', y]])
    Object.defineProperty(e, k, { value: v, configurable: true });
}, true));

export const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.rotateSpeed = 0.5;
controls.target.set(0, 0, 0);
controls.maxPolarAngle = Math.PI / 2.05;

// ==================== Lights ====================
// Dark scene, bright bench: strong lights on the board so every part and wire reads clearly.
scene.add(new THREE.HemisphereLight(0xe6f1ff, 0x6a5238, 1.9));
const key = new THREE.DirectionalLight(0xfff1d6, 3.2);
key.position.set(10, 16, 8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -28; key.shadow.camera.right = 28;
key.shadow.camera.top = 28; key.shadow.camera.bottom = -28;
scene.add(key);
const fill = new THREE.DirectionalLight(0xcfe4ff, 1.4);
fill.position.set(-8, 10, 10);
scene.add(fill);
const rim = new THREE.DirectionalLight(0x4aa8ff, 1.2);   // cool blue edge light from behind
rim.position.set(-6, 8, -14);
scene.add(rim);

// ==================== Flat 2D view ====================
// In 2D mode the same camera looks straight down through a very narrow lens, so the board looks flat
// (no perspective) and everything that already works with the camera keeps working: panning, zooming,
// the joystick and converting a tap into a spot on the board. Only turning the view is switched off.
const FOV_2D = 4, TAN_2D = Math.tan(THREE.MathUtils.degToRad(FOV_2D / 2));
const BOARD = [-16.8, -11.2, 16.8, 11.2];
let flat = false, view3D = null;

export function frame2D(x0, z0, x1, z1) {
  const aspect = camera.aspect || innerWidth / innerHeight;
  const half = Math.max(5, (z1 - z0) / 2 * 1.06, (x1 - x0) / 2 * 1.06 / aspect);
  const dist = Math.min(controls.maxDistance, Math.max(controls.minDistance, half / TAN_2D));
  controls.target.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  camera.position.set(controls.target.x, dist, controls.target.z + 0.0001);   // straight above; the top of the screen is -z
  camera.updateProjectionMatrix(); controls.update();
}
// Fit the work in progress, or the whole board when it is empty.
export function fitWork() {
  if (!flat) return;
  const b = sceneBounds();
  if (b) frame2D(b.x0 - 1.5, b.z0 - 1.5, b.x1 + 1.5, b.z1 + 1.5); else frame2D(...BOARD);
}
export function applyViewMode() {
  const want = renderer.is2D;
  if (want === flat) return;
  if (want) {
    view3D = {
      fov: camera.fov, near: camera.near, far: camera.far, pos: camera.position.clone(), target: controls.target.clone(),
      minD: controls.minDistance, maxD: controls.maxDistance, minP: controls.minPolarAngle, maxP: controls.maxPolarAngle,
      minA: controls.minAzimuthAngle, maxA: controls.maxAzimuthAngle, rotate: controls.enableRotate,
      mouse: { ...controls.mouseButtons }, touch: { ...controls.touches },
    };
    camera.fov = FOV_2D; camera.near = 1; camera.far = 3000;
    controls.enableRotate = false;
    controls.minPolarAngle = controls.maxPolarAngle = 0; controls.minAzimuthAngle = controls.maxAzimuthAngle = 0;
    controls.minDistance = 25; controls.maxDistance = 900;
    controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    flat = true; fitWork();
  } else if (view3D) {
    Object.assign(camera, { fov: view3D.fov, near: view3D.near, far: view3D.far });
    Object.assign(controls, { enableRotate: view3D.rotate, minDistance: view3D.minD, maxDistance: view3D.maxD, minPolarAngle: view3D.minP, maxPolarAngle: view3D.maxP, minAzimuthAngle: view3D.minA, maxAzimuthAngle: view3D.maxA, mouseButtons: view3D.mouse, touches: view3D.touch });
    camera.position.copy(view3D.pos); controls.target.copy(view3D.target); flat = false;
  } else flat = false;
  camera.updateProjectionMatrix(); controls.update();
}
addEventListener('wb-render-mode-changed', applyViewMode);
// Opening a board switches the screen to landscape and then fires this event: frame the work for the new shape.
document.addEventListener('rotated-change', () => { if (flat && document.getElementById('home')?.classList.contains('hidden')) fitWork(); });
applyViewMode();
