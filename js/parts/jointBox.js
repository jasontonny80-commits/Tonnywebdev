// Circular joint box model.
import * as THREE from 'three';
import { label } from './helpers.js';
import { addWire, brassMat, canvasTex, darkPlasticMat, metalScrewMat, plasticInnerMat, plasticWhiteMat } from './textures.js';

export function makeJointBox() {
const jointGroup = new THREE.Group();

const jbRadius = 2.85;
const jbDepth = 1.15;
const jbInnerRadius = 2.55;

// Circular Back Plate
const jbBack = new THREE.Mesh(
  new THREE.CylinderGeometry(jbRadius, jbRadius, 0.25, 48),
  plasticInnerMat
);
jbBack.rotation.x = Math.PI / 2;
jbBack.position.z = -0.45;
jbBack.castShadow = true;
jbBack.receiveShadow = true;
jointGroup.add(jbBack);

// Circular Outer Rim (Hollow Ring)
const jbRimShape = new THREE.Shape();
jbRimShape.absarc(0, 0, jbRadius, 0, Math.PI * 2, false);
const jbHolePath = new THREE.Path();
jbHolePath.absarc(0, 0, jbInnerRadius, 0, Math.PI * 2, true);
jbRimShape.holes.push(jbHolePath);

const jbRimGeo = new THREE.ExtrudeGeometry(jbRimShape, {
  depth: jbDepth,
  bevelEnabled: true,
  bevelThickness: 0.08,
  bevelSize: 0.08,
  bevelSegments: 4,
  curveSegments: 48
});
const jbRim = new THREE.Mesh(jbRimGeo, plasticWhiteMat);
jbRim.position.z = -jbDepth / 2;
jbRim.castShadow = true;
jbRim.receiveShadow = true;
jointGroup.add(jbRim);

// Back rim lip
const jbBackRim = new THREE.Mesh(
  new THREE.TorusGeometry(jbRadius - 0.12, 0.12, 12, 48),
  plasticWhiteMat
);
jbBackRim.position.z = -0.35;
jointGroup.add(jbBackRim);

// 4 Mounting Screw Bosses around perimeter
for (let i = 0; i < 4; i++) {
  const ang = Math.PI / 4 + i * Math.PI / 2;
  const bx = Math.cos(ang) * (jbInnerRadius - 0.18);
  const by = Math.sin(ang) * (jbInnerRadius - 0.18);
  const boss = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.35, 16),
    plasticWhiteMat
  );
  boss.rotation.x = Math.PI / 2;
  boss.position.set(bx, by, 0.15);
  jointGroup.add(boss);

  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.38, 12),
    new THREE.MeshStandardMaterial({ color: 0x444, roughness: 0.8 })
  );
  hole.rotation.x = Math.PI / 2;
  hole.position.set(bx, by, 0.16);
  jointGroup.add(hole);
}

// Joint Box Label Plate
const jbLabelTex = canvasTex(512, 128, (ctx, w, h) => {
  ctx.fillStyle = '#f5f6f8';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#c8ccd4';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = '#0d2b6b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 42px Arial';
  ctx.fillText('CIRCULAR JOINT BOX', w / 2, 46);
  ctx.font = '700 22px Arial';
  ctx.fillStyle = '#1a2f5c';
  ctx.fillText('4 TERMINAL  |  230V  |  IP65', w / 2, 92);
});
const jbLabelMesh = new THREE.Mesh(
  new THREE.BoxGeometry(2.1, 0.52, 0.08),
  [plasticWhiteMat, plasticWhiteMat, plasticWhiteMat, plasticWhiteMat,
   new THREE.MeshStandardMaterial({ map: jbLabelTex, roughness: 0.4 }), plasticWhiteMat]
);
jbLabelMesh.position.set(0, 1.72, 0.42);
jointGroup.add(jbLabelMesh);

// --- 4 Central Terminals: Live 1, Live 2, Neutral, Earth ---
const terminalData = [
  { id: 'live1',   label: 'LIVE 1',  color: 0x8b4513, accent: 0xd2691e, bg: '#d2691e', text: '#fff', x: -0.78, y: -0.85 },
  { id: 'live2',   label: 'LIVE 2',  color: 0x8b4513, accent: 0xd2691e, bg: '#b22222', text: '#fff', x:  0.78, y: -0.85 },
  { id: 'neutral', label: 'NEUTRAL', color: 0x1d63b8, accent: 0x3b82f6, bg: '#1d63b8', text: '#fff', x: -0.78, y: -1.68 },
  { id: 'earth',   label: 'EARTH',   color: 0x2e8b57, accent: 0x4ade80, bg: '#3a7d2c', text: '#fff', x:  0.78, y: -1.68 }
];

const jbTerminals = [];
const jbIndicators = {};

// Central terminal mounting block
const centerBlock = new THREE.Mesh(
  new THREE.BoxGeometry(2.35, 2.15, 0.45),
  new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 0.55 })
);
centerBlock.position.set(0, -1.26, -0.05);
centerBlock.castShadow = true;
centerBlock.receiveShadow = true;
jointGroup.add(centerBlock);

terminalData.forEach(td => {
  const tGroup = new THREE.Group();
  tGroup.position.set(td.x, td.y, 0.22);
  jointGroup.add(tGroup);

  // Terminal Body (Brass/Insulated Block)
  const bodyMat = new THREE.MeshStandardMaterial({
    color: td.color,
    roughness: 0.4,
    metalness: 0.35
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.52), bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  tGroup.add(body);

  // Top & Bottom Brass Clamp Bars
  const clampTop = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.56), brassMat);
  clampTop.position.y = 0.36;
  tGroup.add(clampTop);

  const clampBot = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.56), brassMat);
  clampBot.position.y = -0.36;
  tGroup.add(clampBot);

  // Label Plate on Terminal
  const tLabelTex = canvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = td.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = td.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 44px Arial';
    ctx.fillText(td.label, w / 2, h / 2 + 2);
  });
  const labelPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.36, 0.08),
    [plasticWhiteMat, plasticWhiteMat, plasticWhiteMat, plasticWhiteMat,
     new THREE.MeshBasicMaterial({ map: tLabelTex }), plasticWhiteMat]
  );
  labelPlate.position.set(0, 0, 0.29);
  tGroup.add(labelPlate);

  // Interactive Screw / Clamp Knob
  const screwGroup = new THREE.Group();
  screwGroup.position.set(0, 0, 0.36);
  tGroup.add(screwGroup);

  const screwHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.14, 20),
    metalScrewMat
  );
  screwHead.rotation.x = Math.PI / 2;
  screwHead.castShadow = true;
  screwGroup.add(screwHead);

  // Slot in screw
  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.06, 0.16),
    darkPlasticMat
  );
  slot.position.z = 0.01;
  screwGroup.add(slot);

  // Status LED on each terminal
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), ledMat);
  led.position.set(0.32, 0.42, 0.32);
  tGroup.add(led);

  jbTerminals.push({ group: tGroup, screwGroup, body, led, ledMat, td });
  jbIndicators[td.id] = { active: false, screwGroup, ledMat };
});

// Wires entering Joint Box from bottom & top
addWire(jointGroup, [[-0.78, -1.68, 0.1], [-0.78, -2.5, 0.0], [-0.78, -3.3, -0.25]], 0x8b4513, 0.085); // Live 1
addWire(jointGroup, [[ 0.78, -1.68, 0.1], [ 0.78, -2.5, 0.0], [ 0.78, -3.3, -0.25]], 0x8b4513, 0.085); // Live 2
addWire(jointGroup, [[-0.78, -1.0, 0.05], [-1.15, -1.6, -0.05], [-1.55, -2.1, -0.2]], 0x1d63b8, 0.085); // Neutral
addWire(jointGroup, [[ 0.78, -1.0, 0.05], [ 1.15, -1.6, -0.05], [ 1.55, -2.1, -0.2]], 0xd4a017, 0.085); // Earth



  return { group: jointGroup, terminals: jbTerminals };
}
