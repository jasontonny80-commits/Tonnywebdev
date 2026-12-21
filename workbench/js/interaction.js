// Pointer handling: placing, dragging, long-press removal, soldering, probes.
import * as THREE from 'three';
import { checkCircuit } from './circuit.js';
import { camera, controls, renderer, scene } from './core.js';
import { nodeNear, partHit, wireHit } from './canvas2d.js';
import { drawLeads } from './meter.js';
import { allNodes, sim, state } from './state.js';
import { setStatus } from './ui.js';
import { flip, switches, view } from './view.js';
import { highlightFirst, nearestPad, placeComponent, solderWire, wireGeometry } from './workbench.js';

// ==================== Interaction ====================
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function updateMouse(e) {
  const el = renderer.domElement;
  if (document.body.classList.contains('rotated')) {
    // core.js already turned the pointer position into stage space (origin at the canvas corner)
    mouse.x = (e.clientX / el.clientWidth) * 2 - 1;
    mouse.y = -(e.clientY / el.clientHeight) * 2 + 1;
  } else {
    const rect = el.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }
  raycaster.setFromCamera(mouse, camera);
}

function boardPoint() {
  const p = new THREE.Vector3();
  boardPoint.hit = !!raycaster.ray.intersectPlane(boardPlane, p);   // false when the tap is above the horizon
  return p;
}

// Flat 2D mode has no 3D shapes to hit, so taps are tested against the drawn parts and wires instead.
const unit = () => 1 / Math.max(1e-6, renderer.pxPerUnit || 20);                  // board units per screen pixel
function hits(c) {
  if (!renderer.is2D) return raycaster.intersectObject(c.group, true).length > 0;
  const p = boardPoint(); return partHit(c, p.x, p.z, 8 * unit());
}
function nodeAt() {
  if (renderer.is2D) { const p = boardPoint(); return nodeNear(p.x, p.z, Math.max(0.6, 22 * unit())); }
  // find closest node to ray
  let best = null, bestD = 0.6;
  for (const n of allNodes) {
    const d = raycaster.ray.distanceToPoint(n.pos);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

renderer.domElement.addEventListener('pointermove', (e) => {
  updateMouse(e);
  if (state.selectedPart && state.selectedPart !== 'wire' && state.selectedPart !== 'iron' && state.ghost) {
    const p = boardPoint();
    if (p) {
      const snapped = nearestPad(p);
      state.ghost.position.set(snapped.x, 0.3, snapped.z);
    }
  }
  if (state.selectedPart === 'iron') {
    // move iron tip to hover over mouse
    const p = boardPoint();
    if (p) {
      state.iron.group.position.set(p.x + 0.5, 1.5, p.z + 0.3);
      state.iron.group.rotation.z = -0.6;
      state.iron.group.rotation.x = 0.3;
    }
  }
});

let down = null, holdTimer;

// ---------- drag to move ----------
let drag = null;
const isPlacing = () => state.selectedPart && !['wire','iron','probe'].includes(state.selectedPart);
function movePart(c, to) {
  const delta = to.clone().sub(c.group.position).setY(0);
  if (!delta.lengthSq()) return;
  c.group.position.add(delta);
  const moved = allNodes.filter(n => n.component === c);
  moved.forEach(n => { n.pos.add(delta); n.mesh.position.copy(n.pos); });
  state.wires.filter(w => moved.includes(w.a) || moved.includes(w.b)).forEach(w => {
    w.mesh.geometry.dispose();
    w.mesh.geometry = wireGeometry(w.a, w.b);
  });
  drawLeads();
}
renderer.domElement.addEventListener('pointerdown', e => {
  drag = null;
  if (!e.isPrimary) { controls.enabled = true; return; }
  updateMouse(e);
  if (isPlacing()) { controls.enabled = false; return; }
  if (view.active || state.selectedPart) return;
  const c = state.placed.find(hits);
  if (c) { controls.enabled = false; drag = { c, grab: c.group.position.clone().sub(boardPoint()) }; }
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag || !down || Math.hypot(e.clientX-down[0], e.clientY-down[1]) <= 8) return;
  updateMouse(e);
  movePart(drag.c, nearestPad(boardPoint().add(drag.grab)));
});
['pointerup','pointercancel','pointerleave'].forEach(t => window.addEventListener(t, () => { drag = null; controls.enabled = true; }));

// ---------- long press to remove ----------
function removeAt() {
  const flat = renderer.is2D, bp = flat ? boardPoint() : null;
  const near = w => flat ? wireHit(w, bp.x, bp.z, Math.max(0.3, 12 * unit()))
    : w.mesh.geometry.parameters.path.getPoints(40).slice(4,-4).some(p => raycaster.ray.distanceToPoint(p) < 0.25);
  const wire = state.wires.find(near);
  const part = !wire && state.placed.find(c => hits(c) ||
    allNodes.some(n => n.component === c && (flat ? Math.hypot(n.pos.x - bp.x, n.pos.z - bp.z) < 0.35 : raycaster.ray.distanceToPoint(n.pos) < 0.2)));
  if (!wire && !part) return false;

  const gone = allNodes.filter(n => n.component === part);
  const dead = state.wires.filter(w => w === wire || gone.includes(w.a) || gone.includes(w.b));
  dead.forEach(w => scene.remove(w.mesh));
  state.wires = state.wires.filter(w => !dead.includes(w));
  if (part) {
    scene.remove(part.group);
    state.placed = state.placed.filter(c => c !== part);
    gone.forEach(n => { scene.remove(n.mesh); allNodes.splice(allNodes.indexOf(n), 1); });
    if (sim.probes.some(n => gone.includes(n))) { sim.probes = []; drawLeads(); }
  }
  state.solderFirst = null; highlightFirst(null);
  checkCircuit();
  setStatus(`Removed ${part ? part.type : 'wire'}.`, 'ok');
  if (navigator.vibrate) navigator.vibrate(40);
  return true;
}
function cancelHold() { clearTimeout(holdTimer); }
renderer.domElement.addEventListener('pointerdown', e => {
  cancelHold();
  if (!e.isPrimary) { down = null; return; }   // second finger: zooming, not tapping
  if (view.active || e.button !== 0) return;
  holdTimer = setTimeout(() => { updateMouse(e); if (removeAt()) down = null; }, 600);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (down && Math.hypot(e.clientX-down[0], e.clientY-down[1]) > 8) cancelHold();
});
['pointerup','pointercancel','pointerleave'].forEach(t => renderer.domElement.addEventListener(t, cancelHold));
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
renderer.domElement.addEventListener('pointerdown', e => { down = e.isPrimary ? [e.clientX, e.clientY] : null; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down || (!isPlacing() && Math.hypot(e.clientX-down[0], e.clientY-down[1]) > 8)) return; // was a drag
  updateMouse(e);
  if (state.selectedPart === 'probe') {
    const n = nodeAt();
    if (n && n !== sim.probes[0]) {
      sim.probes.push(n); drawLeads(); checkCircuit();
      if (sim.probes.length === 2) { state.selectedPart = null; setStatus('Probes connected. Turn the selector to read.', 'ok'); }
      else setStatus('Now tap a terminal for the BLACK probe.');
    }
    return;
  }
  if (!state.selectedPart) {
    const sw = switches().find(hits);
    if (sw) flip([sw], renderer.is2D ? boardPoint().setY(0.3) : raycaster.intersectObject(sw.group, true)[0].point);
    return;
  }

  // Ghost placement
  if (state.selectedPart && state.selectedPart !== 'wire' && state.selectedPart !== 'iron') {
    const p = boardPoint();
    // Any pad on the board is fair game (the old fixed 15 x 10 box rejected most of the table)
    const spot = boardPoint.hit && nearestPad(p);
    if (!spot || Math.hypot(spot.x - p.x, spot.z - p.z) > 1.2) setStatus('Tap on the board to place the part.', 'warn');
    else if (state.placed.some(c => Math.hypot(c.group.position.x - spot.x, c.group.position.z - spot.z) < 0.9))
      setStatus('That spot is taken. Tap an empty space.', 'warn');
    else placeComponent(state.selectedPart, p);
    return;
  }

  // Iron soldering
  if (state.selectedPart === 'iron') {
    const n = nodeAt();
    if (n) {
      if (!state.solderFirst) {
        state.solderFirst = n;
        n.mesh.material.emissive.setHex(0xff5500);
        highlightFirst(n);
        setStatus('First node selected. Click another node to solder.', 'warn');
      } else if (state.solderFirst === n) {
        setStatus('Pick a different node.', 'warn');
      } else {
        // solder
        state.solderFirst.mesh.material.emissive.setHex(0x000000);
        solderWire(state.solderFirst, n);
        state.solderFirst = null;
        highlightFirst(null);
        setStatus('Wire soldered. Pick another pair or switch tools.', 'ok');
      }
    } else {
      setStatus('No node under cursor — hover closer to a component terminal.', 'warn');
    }
    return;
  }

  // Wire-mode alternative (click nodes directly)
  if (state.selectedPart === 'wire') {
    const n = nodeAt();
    if (n) {
      if (!state.solderFirst) {
        state.solderFirst = n;
        n.mesh.material.emissive.setHex(0xff5500);
        setStatus('First node selected. Click another node to connect.', 'warn');
      } else if (state.solderFirst !== n) {
        state.solderFirst.mesh.material.emissive.setHex(0x000000);
        solderWire(state.solderFirst, n);
        state.solderFirst = null;
        setStatus('Wire added. Click two more nodes or switch tools.', 'ok');
      }
    }
  }
});
