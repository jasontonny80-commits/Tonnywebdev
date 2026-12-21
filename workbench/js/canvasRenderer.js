// The drawing surface. It is either the 3D (WebGL) view or the flat 2D view from canvas2d.js.
//
//  - A transparent 2D canvas always sits on top and receives every pointer event, so tapping and
//    dragging work the same in both modes.
//  - In 3D mode a WebGL canvas sits underneath it.
//  - In 2D mode the top canvas is drawn with the flat painter and the WebGL canvas is removed.
//
// Which mode starts: the person's last choice, otherwise 2D when this device cannot do 3D well
// (no WebGL, software rendering, or 2 GB of memory or less). If 3D later fails or runs under
// 10 frames per second, the view switches to 2D by itself and remembers it.
import * as THREE from 'three';
import { paint, paintSnapshot } from './canvas2d.js';

const PREF = 'wbRenderMode';           // '2d' | '3d'
const read = () => { try { return localStorage.getItem(PREF); } catch { return null; } };
const save = mode => { try { localStorage.setItem(PREF, mode); } catch {} };

// Returns a sentence saying why 3D is a poor choice here, or null when 3D looks fine.
function whyNot3D() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return '3D is not available on this device, so the flat 2D view is used.';
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'This device draws 3D in software, which is too slow, so the flat 2D view is used.';
  } catch { return '3D could not start on this device, so the flat 2D view is used.'; }
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return 'This device has little memory, so the lighter 2D view is used.';
  return null;
}

export function createCanvasRenderer() {
  const stage = document.getElementById('stage') || document.body;
  const input = document.createElement('canvas');
  input.className = 'canvas-input';
  const ctx = input.getContext('2d', { alpha: true });
  if (!ctx) throw new Error('2D canvas drawing is unavailable.');
  stage.appendChild(input);

  let webgl = null, glCanvas = null, mode = '3d', note = null, failed = false;
  let pixelRatio = 1, width = innerWidth, height = innerHeight;
  let sceneRef = null, cameraRef = null, loop = null, frame = null;
  let last2D = 0, pxPerUnit = 20;
  let winStart = 0, winFrames = 0, winLast = 0;           // slow-3D detector
  const extras = {};                                      // data the 2D view needs, set by main.js
  const v = new THREE.Vector3();

  const emit = error => window.dispatchEvent(new CustomEvent('wb-render-mode-changed', { detail: { mode, error: error?.message || null } }));
  const field = id => +(document.getElementById(id)?.value);

  function applySize() {
    input.style.width = `${width}px`; input.style.height = `${height}px`;
    // 3D mode only needs the top canvas to catch touches, so keep its bitmap tiny and save memory.
    input.width = mode === '2d' ? Math.max(1, Math.round(width * pixelRatio)) : 1;
    input.height = mode === '2d' ? Math.max(1, Math.round(height * pixelRatio)) : 1;
    if (webgl) webgl.setSize(width, height, true);
  }

  // ---------- 2D ----------
  function use2D(error, notify = true) {
    if (webgl) { webgl.dispose(); webgl = null; }
    glCanvas?.remove(); glCanvas = null;
    mode = '2d'; failed = !!error; if (error) note = '3D could not run smoothly on this device, so the flat 2D view is used.';
    applySize();
    if (error) console.warn('Using the flat 2D view:', error);
    if (notify) emit(error);
  }
  function draw2D(camera, force) {
    const now = performance.now();
    if (!force && now - last2D < 30) return;                 // about 30 frames a second is plenty for a flat view
    const dt = last2D ? (now - last2D) / 1000 : 0.033; last2D = now;
    camera.updateMatrixWorld();
    const at = (x, z) => { v.set(x, 0, z).project(camera); return [(v.x + 1) * width / 2, (1 - v.y) * height / 2]; };
    const o = at(0, 0), a = at(1, 0), b = at(0, 1);
    pxPerUnit = Math.hypot(a[0] - o[0], a[1] - o[1]) || pxPerUnit;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.fillStyle = '#0a1226'; ctx.fillRect(0, 0, width, height);
    // one affine transform maps board units (x, z) straight to screen pixels
    ctx.setTransform(pixelRatio * (a[0] - o[0]), pixelRatio * (a[1] - o[1]), pixelRatio * (b[0] - o[0]), pixelRatio * (b[1] - o[1]), pixelRatio * o[0], pixelRatio * o[1]);
    paint(ctx, { k: pxPerUnit, t: now / 1000, dt, volt: field('volt') || 9, ohm: field('ohm') || 220, meter: extras.meter });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------- 3D ----------
  function initWebGL(scene, camera) {
    const out = document.createElement('canvas'); out.className = 'canvas-webgl';
    stage.insertBefore(out, input);
    try {
      const gl3d = new THREE.WebGLRenderer({ canvas: out, antialias: true });
      gl3d.setPixelRatio(pixelRatio); gl3d.setSize(width, height, true);
      gl3d.shadowMap.enabled = true; gl3d.toneMapping = THREE.ACESFilmicToneMapping;
      gl3d.toneMappingExposure = 1.25; gl3d.shadowMap.type = THREE.PCFSoftShadowMap;
      if (scene?.isScene && camera) checkShaders(gl3d, scene, camera);
      glCanvas = out; webgl = gl3d; mode = '3d'; note = null; failed = false;
      winStart = winFrames = winLast = 0;
      out.addEventListener('webglcontextlost', e => { e.preventDefault(); if (glCanvas === out) { save('2d'); use2D(new Error('The WebGL graphics context was lost.')); } });
      applySize(); emit(null);
    } catch (error) { out.remove(); throw error; }
  }
  function checkShaders(gl3d, scene, camera) {
    gl3d.compile(scene, camera);
    const gl = gl3d.getContext();
    if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL reported a graphics error while compiling shaders.');
    if (gl3d.info.programs?.some(p => p.diagnostics?.runnable === false)) throw new Error('A WebGL shader could not be compiled.');
  }
  // Counts only frames that follow each other closely, so time spent on the Home screen never looks like slowness.
  function watchSpeed(now) {
    if (document.visibilityState !== 'visible') { winStart = winFrames = winLast = 0; return; }
    if (!winLast || now - winLast > 500) { winLast = now; winStart = now; winFrames = 0; return; }
    winLast = now; winFrames++;
    if (now - winStart >= 2500) {
      const fps = winFrames * 1000 / (now - winStart); winStart = now; winFrames = 0;
      if (fps < 10) throw new Error('3D drawing is too slow on this device.');
    }
  }

  const renderer = {
    domElement: input,
    extras,
    get is2D() { return mode === '2d'; },
    get hasRenderFailure() { return failed; },
    get renderNote() { return note; },
    get pxPerUnit() { return pxPerUnit; },
    setPixelRatio(value) { pixelRatio = value; webgl?.setPixelRatio(value); applySize(); },
    setSize(w, h) { width = w; height = h; applySize(); },
    getSize(target) { return target.set(width, height); },
    getPixelRatio() { return pixelRatio; },
    getOutputCanvas() { return mode === '3d' ? glCanvas : input; },
    snapshot(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return paintSnapshot(c.getContext('2d'), w, h) ? c : null; },
    validate(scene, camera) {
      sceneRef = scene; cameraRef = camera;
      if (mode === '2d') return false;
      try { checkShaders(webgl, scene, camera); return true; }
      catch (error) { save('2d'); use2D(error); return false; }
    },
    render(scene, camera, force = false) {
      sceneRef = scene; cameraRef = camera;
      if (mode === '2d') { draw2D(camera, force); return; }
      try {
        const gl = webgl.getContext();
        if (gl.isContextLost()) throw new Error('The WebGL graphics context was lost.');
        webgl.render(scene, camera);
        if (webgl.info.programs?.some(p => p.diagnostics?.runnable === false)) throw new Error('A WebGL shader could not be drawn.');
        if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL reported a graphics error while drawing.');
        watchSpeed(performance.now());
      } catch (error) { save('2d'); use2D(error); draw2D(camera, true); }
    },
    setAnimationLoop(callback) {
      loop = callback;
      if (!callback) { cancelAnimationFrame(frame); frame = null; } else schedule();
    },
    // The person's choice from the top bar: remembered for next time.
    switchTo(next) {
      save(next);
      if (next === '2d') { note = null; use2D(null); return true; }
      try { initWebGL(sceneRef, cameraRef); return true; } catch (error) { save('2d'); use2D(error); return false; }
    },
  };
  function schedule() {
    if (frame !== null || !loop) return;
    frame = requestAnimationFrame(time => { frame = null; loop?.(time); schedule(); });
  }

  // ---------- starting mode ----------
  const wanted = read(), reason = wanted ? null : whyNot3D();
  if (wanted === '2d' || reason) { note = reason; mode = '2d'; applySize(); }
  else {
    try { initWebGL(null, null); }
    catch (error) { save('2d'); mode = '2d'; failed = true; note = '3D could not start on this device, so the flat 2D view is used.'; applySize(); }
  }
  return renderer;
}
