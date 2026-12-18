// Scene, camera, renderer, orbit controls and lights.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ==================== Setup ====================
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a1226);      // dark navy, like the hero picture
scene.fog = new THREE.Fog(0x0a1226, 45, 110);

export const camera = new THREE.PerspectiveCamera(50, innerWidth/innerHeight, 0.1, 200);
camera.position.set(13, 15, 19);

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
(document.getElementById('stage') || document.body).appendChild(renderer.domElement);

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
