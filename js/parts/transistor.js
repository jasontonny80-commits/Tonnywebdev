// NPN transistor in a TO-92 package (from transistors.html), legs splayed out to the three terminals.
import * as THREE from 'three';
import { canvasTex } from './textures.js';
import { label } from './helpers.js';

let shared;
function materials() {
  if (shared) return shared;
  const tex = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#181a1c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#6a6f76'; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center';
    ctx.fillText('NPN', w / 2, 95);
    ctx.font = '20px monospace'; ctx.fillText('2N3904', w / 2, 132); ctx.fillText('C  B  E', w / 2, 182);
  });
  shared = {
    side: new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.48, metalness: 0.1 }),
    face: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1 }),
    lead: new THREE.MeshStandardMaterial({ color: 0xd0d5dc, roughness: 0.22, metalness: 0.92 }),
  };
  return shared;
}

export function makeTransistor() {
  const m = materials();
  const g = new THREE.Group();

  // package body: flat back, rounded front
  const w = 0.76, h = 0.92, r = w / 2, shape = new THREE.Shape();
  shape.moveTo(-r, 0); shape.lineTo(-r, h - 0.14); shape.quadraticCurveTo(-r, h, 0, h);
  shape.quadraticCurveTo(r, h, r, h - 0.14); shape.lineTo(r, 0); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.62, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 16 });
  geo.center();
  const body = new THREE.Mesh(geo, [m.face, m.side]);
  body.castShadow = body.receiveShadow = true; body.position.y = 0.82; g.add(body);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.58), m.side); rim.position.y = 1.29; g.add(rim);

  // three legs C, B, E: straight out of the body, then bent to the solder points
  const pins = [['coll', -0.24, -0.7, 'C'], ['anode', 0, 0, 'B'], ['cathode', 0.24, 0.7, 'E']];
  const nodes = pins.map(([role, px, fx, text]) => {
    const path = new THREE.CatmullRomCurve3([[px, 0.38, 0], [px, 0.26, 0], [px + (fx - px) * 0.55, 0.15, 0], [fx, 0.1, 0]].map(p => new THREE.Vector3(...p)));
    const leg = new THREE.Mesh(new THREE.TubeGeometry(path, 16, 0.03, 8, false), m.lead); leg.castShadow = true; g.add(leg);
    label(g, text, fx, 0.5, 0.55);
    return { role, color: role === 'anode' ? 0xfbbf24 : role === 'coll' ? 0xef4444 : 0x3b82f6, offset: new THREE.Vector3(fx, 0.12, 0) };
  });

  // ring that lights up while the transistor conducts
  const glow = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 24), new THREE.MeshBasicMaterial({ color: 0x2ecc71 }));
  glow.rotation.x = Math.PI / 2; glow.position.y = 0.3; glow.visible = false; g.add(glow);

  return { group: g, nodes, type: 'npn', closed: false, ring: glow };
}
