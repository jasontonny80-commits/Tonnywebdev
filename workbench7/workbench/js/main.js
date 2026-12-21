// Entry point: wires everything together and runs the render loop.
import * as THREE from 'three';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { completeAuthCallback } from './cloud.js';
import './uiScale.js';
import { camera, controls, renderer, scene } from './core.js';
import { home, model } from './home.js';
import { moveJoy } from './joystick.js';
import { meterState } from './meterProp.js';
import { updateMeter } from './meter.js';
import { simulate } from './simulation.js';
import { state } from './state.js';
import { $, log, setStatus } from './ui.js';
import './table.js';
import './workbench.js';
import './arduino.js';
import './toolbox.js';
import './meterUI.js';
import './view.js';
import './barToggle.js';
import './interaction.js';
import './projects.js';
import './tutorial.js';

document.documentElement.classList.toggle('native-shell', Capacitor.isNativePlatform());
const NativeWorkbench = registerPlugin('Workbench');
let handlingAuthCallback;
async function handleAuthCallback(url) {
  if (!url || handlingAuthCallback) return;
  handlingAuthCallback = url;
  try {
    await completeAuthCallback(url);
    setStatus('Sign-in successful.', 'ok');
  } catch (error) {
    console.error('Could not complete the email sign-in link:', error);
    setStatus(error.message || 'Could not complete sign-in.', 'err');
  } finally {
    handlingAuthCallback = null;
  }
}
if (Capacitor.isNativePlatform()) {
  NativeWorkbench.addListener('urlOpen', ({ url }) => handleAuthCallback(url))
    .then(() => NativeWorkbench.getPendingUrl())
    .then(({ url }) => handleAuthCallback(url))
    .catch(error => {
      console.error('Could not initialize Android sign-in links:', error);
      setStatus('Could not initialize Android sign-in links.', 'err');
    });
}

// ==================== Resize & animate ====================
function size() {
  const rot = document.body.classList.contains('rotated');
  const w = rot ? innerHeight : innerWidth;
  const h = rot ? innerWidth  : innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, true);   // sets canvas.width/height + style.width/height
}
addEventListener('resize', size);
addEventListener('orientationchange', () => setTimeout(size, 60));
window.visualViewport?.addEventListener('resize', size);
size();
renderer.validate(scene, camera);
renderer.extras.meter = meterState;         // the flat 2D view draws the multimeter from this

// ==================== Screen orientation policy ====================
// Home and all hub pages use portrait. Opening a wiring board switches to landscape.
async function applyOrientation(landscape) {
  const btn = $('rotBtn');
  btn.setAttribute('aria-pressed', String(landscape));
  btn.classList.toggle('on', landscape);
  btn.querySelector('span').textContent = landscape ? 'Landscape' : 'Portrait';

  try {
    if (Capacitor.isNativePlatform()) {
      await NativeWorkbench.lock({ orientation: landscape ? 'landscape' : 'portrait' });
      document.body.classList.remove('rotated');
    } else if (screen.orientation?.lock) {
      if (landscape) await screen.orientation.lock('landscape');
      else await screen.orientation.lock('portrait');
      document.body.classList.remove('rotated');
    } else {
      throw new Error('Orientation lock unavailable');
    }
  } catch (error) {
    console.warn('Screen orientation lock unavailable; using the CSS fallback.', error);
    // CSS fallback for browsers that do not permit orientation locking.
    const shouldRotate = landscape && innerHeight > innerWidth;
    document.body.classList.toggle('rotated', shouldRotate);
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    size();
    document.dispatchEvent(new Event('rotated-change'));
  }));
}
window.WBSetOrientation = applyOrientation;
$('rotBtn').onclick = () => applyOrientation(!$('rotBtn').classList.contains('on'));
// Always start in portrait, including when a previous session left the device in landscape.
applyOrientation(false);

let toast;
new MutationObserver(() => {
  $('status').classList.add('show'); clearTimeout(toast);
  toast = setTimeout(() => $('status').classList.remove('show'), 3500);
}).observe($('status'), { childList: true, characterData: true, subtree: true });

model($('splash').querySelector('.stage'));   // the rotating 3D table lives on the loader only
home();
setTimeout(() => $('splash').remove(), 1800);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

// ==================== Render loop ====================
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!$('home').classList.contains('hidden')) return;   // the Home screen covers the bench, so nothing to draw or simulate
  moveJoy(dt);
  controls.update();
  simulate(dt);
  updateMeter();
  renderer.render(scene, camera);
});

const renderMode = $('renderMode');
function updateRenderMode() {
  renderMode.classList.remove('hidden');
  const fallback = renderer.is2D;
  renderMode.querySelector('span').textContent = fallback ? '3D' : '2D';
  renderMode.title = fallback ? 'Switch to the 3D view' : 'Switch to the flat 2D view';
  renderMode.setAttribute('aria-pressed', String(fallback));
}
renderMode.onclick = () => {
  const ok = renderer.switchTo(renderer.is2D ? '3d' : '2d');
  if (!ok) setStatus('3D could not start here, so the flat 2D view stays on.', 'warn');
  updateRenderMode();
};
window.addEventListener('wb-render-mode-changed', updateRenderMode);
updateRenderMode();
