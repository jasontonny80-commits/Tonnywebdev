// Placing parts, soldering wires, the soldering iron and node highlighting.
import * as THREE from 'three';
import { checkCircuit } from './circuit.js';
import { scene } from './core.js';
import { buildBattery, buildLED, buildResistor, buildSwitch, nodeSphere, skinBattery } from './parts/basic.js';
import { extra } from './parts/extras.js';
import { label } from './parts/helpers.js';
import { allNodes, sim, state } from './state.js';
import { pads } from './table.js';
import { log } from './ui.js';
import { getPending } from './valuePicker.js';

// ==================== Ghost trail for wire ====================
let wireGhost = null;

// ==================== Place / solder logic ====================
export function clearSelection() {
  state.selectedPart = null;
  document.querySelectorAll('#ui button').forEach(b => b.classList.remove('active'));
  if (state.ghost) { scene.remove(state.ghost); state.ghost = null; }
  if (wireGhost) { scene.remove(wireGhost); wireGhost = null; }
  state.solderFirst = null;
  highlightFirst(null);
  if (state.iron) { state.iron.group.position.set(19.4, 0.45, 4); state.iron.group.rotation.set(0, 0, -1.2); }
}

// Place a component at a board position

export function placeComponent(type, pos) {
  let built;
  if (type === 'battery') built = buildBattery();
  else if (type === 'led') built = buildLED();
  else if (type === 'switch') built = buildSwitch();
  else if (type === 'resistor') built = buildResistor();
  else if (extra[type]) built = extra[type]();
  else return;
  built.kind = type;
  const vals = getPending(type);
  if (type === 'battery') {
    built.volt = vals.volt != null ? vals.volt : 9;
    skinBattery(built);
  }
  if (type === 'resistor') {
    built.ohm = vals.ohm != null ? vals.ohm : 220;
    label(built.group, built.ohm < 1000 ? built.ohm + 'Ω' : built.ohm / 1000 + 'k', 0, 0.55, 0);
  }
  if (type === 'cap') {
    built.uf = vals.uf != null ? vals.uf : 4700;
    built.farad = built.uf * 1e-6;
    label(built.group, built.uf >= 1000 ? (built.uf / 1000) + 'mF' : built.uf + 'µF', 0, 0.55, 0);
  }
  if (type === 'fuse') {
    built.amp = vals.amp != null ? vals.amp : 0.5;
    built.blown = false;
    built.heat = 0;
    label(built.group, built.amp + 'A', 0, 0.4, 0);
  }
  if (type === 'transformer') {
    built.primary = vals.primary != null ? vals.primary : 100;
    built.secondary = vals.secondary != null ? vals.secondary : 20;
    // turns ratio Ns/Np used by the solver
    built.ratio = built.secondary / built.primary;
    label(built.group, `${built.primary}:${built.secondary}`, 0, 1.2, 0);
  }
  if (type === 'pot') {
    built.ohm = vals.ohm != null ? vals.ohm : 10000;
  }
  if (type === 'zener') {
    built.vz = vals.vz != null ? vals.vz : 5.1;
    label(built.group, built.vz + 'V', 0, 0.4, 0);
  }
  if (type === 'led') { built.dome.material.color.setHex(sim.bulbColor); built.light.color.setHex(sim.bulbColor); }

  const body = built.dome || built.group.getObjectByProperty('isMesh', true);
  const alpha = +document.getElementById('alpha').value;
  if (body && (sim.paint !== null || alpha < 1)) {
    // Some parts (the Arduino board) use a list of materials, so handle one or many.
    const restyle = m => {
      const copy = m.clone();
      if (sim.paint !== null && copy.color && !copy.map) copy.color.setHex(sim.paint);
      if (alpha < 1) { copy.transparent = true; copy.opacity = alpha; }
      return copy;
    };
    body.material = Array.isArray(body.material) ? body.material.map(restyle) : restyle(body.material);
  }
  // snap to nearest pad
  const snapped = nearestPad(pos);
  const h = { battery: 0.52, led: 0.75, switch: 0.08, resistor: 0.18 }[type] ?? 0.08;
  built.group.position.set(snapped.x, h, snapped.z);
  scene.add(built.group);

  // register nodes
  built.nodes.forEach(n => {
    const worldPos = snapped.clone().add(n.offset).setY(h + n.offset.y);
    const sphere = nodeSphere(worldPos, n.color);
    allNodes.push({ pos: worldPos, mesh: sphere, component: built, role: n.role });
  });

  state.placed.push(built);
  log(`Placed ${type} at (${snapped.x.toFixed(1)}, ${snapped.z.toFixed(1)})`, 'ok');
}

export function nearestPad(v) {
  let best = pads[0], bestD = Infinity;
  for (const p of pads) {
    const d = p.pos.distanceToSquared(v);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best.pos.clone();
}

export function wireGeometry(nodeA, nodeB) {
  const curve = new THREE.CatmullRomCurve3([
    nodeA.pos.clone(),
    nodeA.pos.clone().add(new THREE.Vector3(0, 0.4, 0)),
    nodeB.pos.clone().add(new THREE.Vector3(0, 0.4, 0)),
    nodeB.pos.clone()
  ]);
  return new THREE.TubeGeometry(curve, 48, 0.06, 10, false);
}

// Solder a wire between two nodes
export function solderWire(nodeA, nodeB) {
  const geo = wireGeometry(nodeA, nodeB);
  const mat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.6, emissive: 0x331100 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  scene.add(mesh);

  state.wires.push({ mesh, a: nodeA, b: nodeB });
  log('Soldered a wire', 'ok');
  checkCircuit();
}

// ==================== Soldering iron ====================
function buildIron() {
  const g = new THREE.Group();

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 1.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.5 })
  );
  handle.position.y = 0.8;
  g.add(handle);

  const tip = new THREE.Mesh(
    new THREE.ConeGeometry(0.07, 0.5, 12),
    new THREE.MeshStandardMaterial({ color: 0xc0c8d4, metalness: 0.9, roughness: 0.2, emissive: 0x330000 })
  );
  tip.position.y = 0.05;
  tip.rotation.x = Math.PI;
  g.add(tip);

  const glow = new THREE.PointLight(0xff5500, 0.6, 3, 2);
  glow.position.y = -0.15;
  g.add(glow);

  return { group: g, tip };
}

if (!state.iron) {
  const iron = buildIron();
  iron.group.position.set(19.4, 0.45, 4);
  iron.group.rotation.z = -1.2;
  scene.add(iron.group);
  state.iron = iron;
}

export function highlightFirst(n) {
  allNodes.forEach(nn => {
    if (nn !== n) nn.mesh.material.emissive.setHex(0x000000);
  });
  if (n) n.mesh.material.emissive.setHex(0xff5500);
}
