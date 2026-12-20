import * as THREE from 'three';
import { allNodes, state } from './state.js';

const PARTS = {
  battery: ['9V battery', '#334155'], sla: ['12V battery', '#334155'],
  led: ['LED', '#ef4444'], dcbulb: ['DC bulb', '#fbbf24'], acbulb: ['AC bulb', '#fbbf24'],
  switch: ['Switch', '#475569'], switch2: ['2-way switch', '#475569'], inter: ['Intermediate switch', '#475569'],
  resistor: ['Resistor', '#d6a84f'], motor: ['Motor', '#64748b'], diode: ['Diode', '#e2e8f0'],
  cap: ['Capacitor', '#2563eb'], node: ['Node', '#fbbf24'], inverter: ['Inverter', '#334155'],
  arduino: ['Arduino', '#15803d'], pot: ['Potentiometer', '#475569'], npn: ['Transistor', '#334155'],
  buzzer: ['Buzzer', '#334155'], ldr: ['Light sensor', '#334155'], solar: ['Solar panel', '#1d4ed8'],
  cc: ['Charge controller', '#334155'], cu: ['Consumer unit', '#e5e7eb'], jbox: ['Joint box', '#e5e7eb'],
  socket: ['13A socket', '#e5e7eb'], button: ['Push button', '#475569'],
};

const colorHex = color => `#${color.toString(16).padStart(6, '0')}`;

function make2DRenderer(context, camera, getSize) {
  let lastFrame = 0;
  const project = (x, y, z) => {
    const p = new THREE.Vector3(x, y, z).project(camera);
    const { width, height } = getSize();
    return { x: (p.x + 1) * width / 2, y: (1 - p.y) * height / 2 };
  };
  const polygon = points => {
    context.beginPath();
    points.forEach((p, i) => i ? context.lineTo(p.x, p.y) : context.moveTo(p.x, p.y));
    context.closePath();
  };
  const quad = (x, z, width, depth, y, color) => {
    polygon([[x-width/2,z-depth/2],[x+width/2,z-depth/2],[x+width/2,z+depth/2],[x-width/2,z+depth/2]].map(p => project(p[0], y, p[1])));
    context.fillStyle = color; context.fill();
    context.strokeStyle = '#0b1220'; context.lineWidth = 1; context.stroke();
  };
  const drawComponent = component => {
    const { x, y, z } = component.group.position;
    const [label, fallbackColor] = PARTS[component.kind || component.type] || [component.kind || component.type, '#64748b'];
    const mesh = component.dome || component.group.getObjectByProperty('isMesh', true);
    const material = Array.isArray(mesh?.material) ? mesh.material[0] : mesh?.material;
    const color = material?.color ? colorHex(material.color.getHex()) : fallbackColor;
    const center = project(x, y + 0.48, z);
    const across = project(x + 0.8, y + 0.48, z), depth = project(x, y + 0.48, z + 0.8);
    const rx = Math.max(8, Math.min(34, Math.hypot(across.x - center.x, across.y - center.y)));
    const ry = Math.max(6, Math.min(25, Math.hypot(depth.x - center.x, depth.y - center.y)));
    const key = component.kind || component.type;
    context.save(); context.translate(center.x, center.y);
    context.fillStyle = color; context.strokeStyle = '#0b1220'; context.lineWidth = 2;
    if (['led', 'dcbulb', 'acbulb', 'node'].includes(key)) {
      context.beginPath(); context.ellipse(0, 0, rx * 0.72, ry * 0.8, 0, 0, Math.PI * 2); context.fill();
      if (component.lit) {
        context.shadowColor = color; context.shadowBlur = 18; context.fillStyle = '#fff7cc';
        context.beginPath(); context.arc(0, 0, Math.max(3, ry * 0.3), 0, Math.PI * 2); context.fill(); context.shadowBlur = 0;
      }
    } else {
      context.beginPath();
      if (context.roundRect) context.roundRect(-rx, -ry * 0.65, rx * 2, ry * 1.3, Math.min(7, ry * 0.25));
      else context.rect(-rx, -ry * 0.65, rx * 2, ry * 1.3);
      context.fill(); context.stroke();
      if (['switch', 'switch2', 'inter', 'button', 'pot'].includes(key)) {
        context.strokeStyle = component.closed ? '#22c55e' : '#f8fafc';
        context.lineWidth = Math.max(2, ry * 0.2);
        context.beginPath(); context.moveTo(-rx * 0.35, 0); context.lineTo(rx * 0.3, component.closed ? 0 : -ry * 0.55); context.stroke();
      }
      if (key === 'resistor') {
        context.strokeStyle = '#7c2d12'; context.lineWidth = 3;
        for (const stripe of [-0.45, 0, 0.45]) {
          context.beginPath(); context.moveTo(rx * stripe, -ry * 0.55); context.lineTo(rx * stripe, ry * 0.55); context.stroke();
        }
      }
    }
    context.fillStyle = '#f8fafc'; context.font = '11px system-ui, sans-serif';
    context.textAlign = 'center'; context.textBaseline = 'top'; context.fillText(label, 0, ry + 2, 100);
    context.restore();
  };
  return {
    render(force = false) {
      const now = performance.now();
      if (!force && now - lastFrame < 33) return;
      lastFrame = now;
      camera.updateMatrixWorld();
      const { width, height, pixelRatio } = getSize();
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#0a1226'; context.fillRect(0, 0, width, height);
      const table = [[-23,-15],[23,-15],[23,15],[-23,15]].map(([x,z]) => project(x,-0.5,z));
      polygon(table); context.fillStyle = '#9b673b'; context.fill();
      context.strokeStyle = '#d5a56f'; context.lineWidth = 5; context.stroke();
      quad(0, 0, 33.6, 22.4, -0.12, '#cf9250');
      quad(0, 0, 31, 20.4, -0.035, '#1b6a3b');
      context.fillStyle = '#c0c8d4';
      for (let row = 0; row < 29; row++) for (let col = 0; col < 44; col++) {
        const point = project((col - 21.5) * 0.7, 0.02, (row - 14) * 0.7);
        context.fillRect(point.x - 1, point.y - 1, 2, 2);
      }
      context.lineCap = 'round';
      state.wires.forEach(wire => {
        const a = project(wire.a.pos.x, wire.a.pos.y, wire.a.pos.z);
        const b = project(wire.b.pos.x, wire.b.pos.y, wire.b.pos.z);
        const mid = project((wire.a.pos.x + wire.b.pos.x) / 2, Math.max(wire.a.pos.y, wire.b.pos.y) + 0.55, (wire.a.pos.z + wire.b.pos.z) / 2);
        context.beginPath(); context.moveTo(a.x, a.y); context.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
        context.strokeStyle = '#f59e0b'; context.lineWidth = 4; context.stroke();
      });
      [...state.placed].sort((a, b) => a.group.position.z - b.group.position.z).forEach(drawComponent);
      allNodes.forEach(node => {
        const point = project(node.pos.x, node.pos.y, node.pos.z);
        context.beginPath(); context.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
        context.fillStyle = node.mesh.material.color ? colorHex(node.mesh.material.color.getHex()) : '#94a3b8';
        context.fill();
      });
    },
  };
}

export function createCanvasRenderer() {
  const stage = document.getElementById('stage') || document.body;
  const inputCanvas = document.createElement('canvas');
  inputCanvas.className = 'canvas-input';
  const context = inputCanvas.getContext('2d', { alpha: true });
  if (!context) throw new Error('2D canvas rendering is unavailable.');
  stage.appendChild(inputCanvas);
  let webgl = null, webglCanvas = null, mode = '3d', pixelRatio = 1, width = innerWidth, height = innerHeight;
  let activeCamera = null, frame = null, animationLoop = null, drawFallback, fallbackError = null;
  let fpsWindowStart = 0, fpsWindowFrames = 0;
  const getSize = () => ({ width, height, pixelRatio });
  const emitMode = error => window.dispatchEvent(new CustomEvent('wb-render-mode-changed', { detail: { mode, error: error?.message || null } }));
  const applySize = () => {
    inputCanvas.width = Math.max(1, Math.round(width * pixelRatio));
    inputCanvas.height = Math.max(1, Math.round(height * pixelRatio));
    inputCanvas.style.width = `${width}px`; inputCanvas.style.height = `${height}px`;
    if (webgl) webgl.setSize(width, height, true);
  };
  const use2D = (error, notify = true) => {
    if (webgl) { webgl.dispose(); webgl = null; }
    webglCanvas?.remove(); webglCanvas = null; mode = '2d';
    fallbackError = error;
    if (notify) emitMode(error);
    if (error) console.warn('3D rendering unavailable; using the 2D canvas renderer.', error);
    drawFallback = make2DRenderer(context, activeCamera, getSize);
  };
  const initWebGL = (scene, camera) => {
    const output = document.createElement('canvas'); output.className = 'canvas-webgl';
    stage.insertBefore(output, inputCanvas);
    try {
      const instance = new THREE.WebGLRenderer({ canvas: output, antialias: true });
      instance.setPixelRatio(pixelRatio); instance.setSize(width, height, true);
      instance.shadowMap.enabled = true; instance.toneMapping = THREE.ACESFilmicToneMapping;
      instance.toneMappingExposure = 1.25; instance.shadowMap.type = THREE.PCFSoftShadowMap;
      if (scene?.isScene && camera) {
        instance.compile(scene, camera);
        const gl = instance.getContext();
        if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL reported a graphics error while compiling shaders.');
        if (instance.info.programs?.some(program => program.diagnostics?.runnable === false))
          throw new Error('A WebGL shader could not be compiled.');
      }
      webglCanvas = output; webgl = instance; mode = '3d'; fallbackError = null;
      fpsWindowStart = 0; fpsWindowFrames = 0;
      context.clearRect(0, 0, inputCanvas.width, inputCanvas.height);
      output.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        if (webglCanvas === output) use2D(new Error('The WebGL graphics context was lost.'));
      });
      emitMode(null);
      return true;
    } catch (error) { output.remove(); throw error; }
  };
  const renderer = {
    domElement: inputCanvas,
    get is2D() { return mode === '2d'; },
    get hasRenderFailure() { return Boolean(fallbackError); },
    setPixelRatio(value) { pixelRatio = value; webgl?.setPixelRatio(value); applySize(); },
    setSize(w, h) { width = w; height = h; applySize(); },
    getSize(target) { return target.set(width, height); },
    getPixelRatio() { return pixelRatio; },
    getOutputCanvas() { return mode === '3d' ? webglCanvas : inputCanvas; },
    validate(scene, camera) {
      activeCamera = camera;
      if (mode === '2d') { drawFallback = make2DRenderer(context, activeCamera, getSize); return false; }
      try {
        webgl.compile(scene, camera);
        const gl = webgl.getContext();
        if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL reported a graphics error while compiling shaders.');
        if (webgl.info.programs?.some(program => program.diagnostics?.runnable === false))
          throw new Error('A WebGL shader could not be compiled.');
        return true;
      } catch (error) { use2D(error); return false; }
    },
    render(scene, camera, force = false) {
      activeCamera = camera;
      if (mode === '2d') { drawFallback?.render(force); return; }
      try {
        const gl = webgl.getContext();
        if (gl.isContextLost()) throw new Error('The WebGL graphics context was lost.');
        webgl.render(scene, camera);
        if (webgl.info.programs?.some(program => program.diagnostics?.runnable === false))
          throw new Error('A WebGL shader could not be rendered.');
        if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL reported a graphics error while drawing.');
        if (document.visibilityState === 'visible') {
          const now = performance.now();
          if (!fpsWindowStart) fpsWindowStart = now;
          fpsWindowFrames++;
          if (now - fpsWindowStart >= 2500) {
            const fps = fpsWindowFrames * 1000 / (now - fpsWindowStart);
            fpsWindowStart = now; fpsWindowFrames = 0;
            if (fps < 10) throw new Error('3D rendering is too slow for smooth use on this device.');
          }
        } else {
          fpsWindowStart = 0; fpsWindowFrames = 0;
        }
      } catch (error) { use2D(error); drawFallback?.render(true); }
    },
    setAnimationLoop(callback) {
      animationLoop = callback;
      if (!callback) { cancelAnimationFrame(frame); frame = null; }
      else schedule();
    },
    use2D(error = null) { use2D(error); },
    tryWebGL(scene, camera) {
      activeCamera = camera;
      try { return initWebGL(scene, camera); }
      catch (error) { use2D(error); return false; }
    },
  };
  function schedule() {
    if (frame !== null || !animationLoop) return;
    frame = requestAnimationFrame(time => { frame = null; animationLoop?.(time); schedule(); });
  }
  drawFallback = make2DRenderer(context, null, getSize);
  try { initWebGL(null, null); }
  catch (error) { use2D(error, false); }
  return renderer;
}
