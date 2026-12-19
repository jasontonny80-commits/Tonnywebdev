// Battery, LED, switch and resistor models, plus the battery skins.
import * as THREE from 'three';
import { scene } from '../core.js';
import { label } from './helpers.js';

// ==================== Component factories ====================
export function nodeSphere(pos, color = 0x94a3b8) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 16, 16),
    new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.3, emissive: 0x000000 })
  );
  m.position.copy(pos);
  m.castShadow = true;
  scene.add(m);
  return m;
}

// ---------- Battery ----------
export function buildBattery() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 2.0, 32),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 })
  );
  body.rotation.z = Math.PI/2;
  body.castShadow = true;
  g.add(body);

  const posT = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.22, 20),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x330000 })
  );
  posT.rotation.z = Math.PI/2; posT.position.x = 1.11;
  g.add(posT);

  const negT = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.22, 20),
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x001133 })
  );
  negT.rotation.z = Math.PI/2; negT.position.x = -1.11;
  g.add(negT);

  const nodes = [
    { offset: new THREE.Vector3(1.25, 0, 0), color: 0xef4444, role: 'plus' },
    { offset: new THREE.Vector3(-1.25, 0, 0), color: 0x3b82f6, role: 'minus' },
  ];
  return { group: g, nodes, type: 'battery' };
}

// ---------- LED ----------
export function buildLED() {
  const g = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.13, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
  );
  base.castShadow = true;
  g.add(base);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 24, 24, 0, Math.PI*2, 0, Math.PI/2),
    new THREE.MeshStandardMaterial({
      color: 0xef4444, emissive: 0x000000, emissiveIntensity: 0,
      transparent: true, opacity: 0.9, roughness: 0.2
    })
  );
  dome.position.y = 0.065;
  dome.castShadow = true;
  g.add(dome);

  const legMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.3 });
  const legGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.6, 10);
  const legA = new THREE.Mesh(legGeo, legMat);
  legA.position.set(0.16, -0.36, 0); g.add(legA);
  const legC = new THREE.Mesh(legGeo, legMat);
  legC.position.set(-0.16, -0.36, 0); g.add(legC);

  const light = new THREE.PointLight(0xff3333, 0, 14, 2);
  light.position.set(0, 0.22, 0);
  g.add(light);

  const nodes = [
    { offset: new THREE.Vector3(0.16, -0.66, 0), color: 0xef4444, role: 'anode' },
    { offset: new THREE.Vector3(-0.16, -0.66, 0), color: 0x3b82f6, role: 'cathode' },
  ];
  return { group: g, nodes, type: 'led', dome, light, lit: false };
}

// ---------- Switch ----------
export function buildSwitch() {
  const g = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.12, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
  );
  base.castShadow = true; base.receiveShadow = true;
  g.add(base);

  const postMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
  const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.3, 14);
  const postL = new THREE.Mesh(postGeo, postMat);
  postL.position.set(-0.5, 0.2, 0); g.add(postL);
  const postR = new THREE.Mesh(postGeo, postMat);
  postR.position.set(0.5, 0.2, 0); g.add(postR);

  const pivot = new THREE.Group();
  pivot.position.set(-0.5, 0.36, 0);
  g.add(pivot);

  const lever = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.09, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.4 })
  );
  lever.position.x = 0.55;
  lever.castShadow = true;
  pivot.add(lever);

  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xef4444 })
  );
  knob.position.x = 1.1;
  pivot.add(knob);

  pivot.rotation.z = Math.PI / 4.5;

  const nodes = [
    { offset: new THREE.Vector3(-0.5, 0.38, 0), color: 0xfbbf24, role: 'a' },
    { offset: new THREE.Vector3(0.5, 0.38, 0), color: 0xfbbf24, role: 'b' },
  ];
  return { group: g, nodes, type: 'switch', pivot, closed: false };
}

// ---------- Resistor ----------
export function buildResistor() {
  const g = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.8, 20),
    new THREE.MeshStandardMaterial({ color: 0xd6c8a8, roughness: 0.8 })
  );
  body.rotation.z = Math.PI/2;
  body.castShadow = true;
  g.add(body);

  // color bands
  const bands = [0x8b0000, 0x000000, 0x8b4513];
  bands.forEach((c, i) => {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, 0.08, 20),
      new THREE.MeshStandardMaterial({ color: c })
    );
    band.rotation.z = Math.PI/2;
    band.position.x = -0.2 + i * 0.2;
    g.add(band);
  });

  const legMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.3 });
  const legGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.4, 10);
  const legL = new THREE.Mesh(legGeo, legMat);
  legL.rotation.z = Math.PI/2; legL.position.x = -0.6; g.add(legL);
  const legR = new THREE.Mesh(legGeo, legMat);
  legR.rotation.z = Math.PI/2; legR.position.x = 0.6; g.add(legR);

  const nodes = [
    { offset: new THREE.Vector3(-0.8, 0, 0), color: 0x94a3b8, role: 'a' },
    { offset: new THREE.Vector3(0.8, 0, 0), color: 0x94a3b8, role: 'b' },
  ];
  return { group: g, nodes, type: 'resistor' };
}

export function skinBattery(b) {
  const g = b.group, base = -0.52, v = b.volt, at = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const mat = (c, metal = 0.3) => new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: 0.4 });
  const pos = b.nodes.find(n => n.role === 'plus'), neg = b.nodes.find(n => n.role === 'minus');
  g.clear();
  if (v >= 9) {                                   // 9V block
    at(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.7, 1.0), mat(0x1e40af)), 0, base + 0.85, 0);
    at(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 1.0), mat(0x38bdf8)), 0, base + 2.05, 0);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), new THREE.MeshStandardMaterial({ map: (() => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 300; const d = c.getContext('2d');
      d.fillStyle = '#1e40af'; d.fillRect(0,0,256,300); d.fillStyle = '#fff'; d.save(); d.translate(190,150); d.rotate(-Math.PI/2);
      d.textAlign = 'center'; d.font = 'bold 54px sans-serif'; d.fillText('ALKALINE', 0, 0); d.font = '26px sans-serif'; d.fillText('HIGH ENERGY 9V', 0, 34); d.restore();
      d.fillStyle = '#dc2626'; d.beginPath(); d.arc(70,150,44,0,7); d.fill(); d.fillStyle = '#fff'; d.font = 'bold 60px sans-serif'; d.textAlign = 'center'; d.fillText('⚡', 70, 172);
      return new THREE.CanvasTexture(c); })() }));
    at(front, 0, base + 0.95, 0.51);
    at(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 6), mat(0xc0c8d4, 0.9)), -0.35, base + 2.55, 0);
    at(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 24), mat(0xc0c8d4, 0.9)), 0.35, base + 2.55, 0);
    pos.offset.set(-0.35, 2.25, 0); neg.offset.set(0.35, 2.25, 0);
  } else {                                        // 1.5V, 3V, 6V: round cells in a holder
    const n = Math.round(v / 1.5), gap = 1.15, x0 = -(n - 1) * gap / 2;
    at(new THREE.Mesh(new THREE.BoxGeometry(n * gap + 0.3, 0.12, 1.3), mat(0x1f2937)), 0, base + 0.06, 0);
    for (let i = 0; i < n; i++) {
      const x = x0 + i * gap;
      at(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.9, 28), mat(0xb45309, 0.7)), x, base + 0.57, 0);
      at(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.4, 28), mat(0x16130f, 0.3)), x, base + 1.7, 0);
      at(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.15, 20), mat(0xc0c8d4, 0.9)), x, base + 2.45, 0);
    }
    pos.offset.set(x0, 2.1, 0); neg.offset.set(n === 1 ? 0.85 : x0 + (n - 1) * gap, n === 1 ? 0.5 : 2.1, 0);
    if (n === 1) at(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 20), mat(0xc0c8d4, 0.9)), 0.85, base + 0.18, 0);
  }
  label(g, '+', pos.offset.x, pos.offset.y + 0.45, 0); label(g, '−', neg.offset.x, neg.offset.y + 0.45, 0);
  label(g, v + 'V', 0, v >= 9 ? 3.1 : 3.0, 0);
}
