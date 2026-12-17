// E27 bulb in a porcelain batten holder (from bulb.html), with two terminal tabs for the circuit.
import * as THREE from 'three';
import { canvasTex } from './textures.js';

const S = 0.42;                 // drawing is ~4 units tall; the board wants ~1.8
const BASE = 1.91;              // distance from the model origin down to the bottom of the base plate
const shared = {};

function neckTexture(volts, watts) {
  return canvasTex(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ebe9dc'); g.addColorStop(0.5, '#e2e0d2'); g.addColorStop(1, '#d4d2c4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const badge = (cx, cy, r, t1, t2) => {
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = '#f5f5f0'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#3a3a38'; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#2c2c2a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `bold ${Math.floor(r * 0.42)}px Arial`; ctx.fillText(t1, cx, cy - r * 0.14);
      ctx.font = `bold ${Math.floor(r * 0.26)}px Arial`; ctx.fillText(t2, cx, cy + r * 0.3); ctx.restore();
    };
    badge(345, 128, 40, 'CE', 'ROHS'); badge(150, 132, 38, watts, '6500K');
    ctx.fillStyle = '#4a4a46'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'left';
    ctx.fillText(volts, 195, 206); ctx.fillText('LED BULB  E27', 220, 230);
  });
}

function materials(type) {
  if (!shared.porcelain) {
    const bump = canvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 300; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(165,165,165,0.08)' : 'rgba(95,95,95,0.08)';
        ctx.beginPath(); ctx.arc((i * 97) % w, (i * 53) % h, (i % 13) + 2, 0, Math.PI * 2); ctx.fill();
      }
    });
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    shared.porcelain = new THREE.MeshPhysicalMaterial({ color: 0xe9eef3, roughness: 0.16, metalness: 0.02, clearcoat: 0.8, clearcoatRoughness: 0.12, bumpMap: bump, bumpScale: 0.01, side: THREE.DoubleSide });
    shared.chrome = new THREE.MeshStandardMaterial({ color: 0xcbd0d6, roughness: 0.2, metalness: 0.9 });
    shared.brass = new THREE.MeshStandardMaterial({ color: 0xc9a646, roughness: 0.3, metalness: 0.85 });
    shared.seam = new THREE.MeshStandardMaterial({ color: 0xd8d5c5, roughness: 0.4 });
    shared.socket = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.8 });
  }
  if (!shared[type]) {
    const ac = type === 'acbulb';
    shared[type] = new THREE.MeshPhysicalMaterial({ map: neckTexture(ac ? 'AC 220-240V  50/60Hz' : 'DC 9V', ac ? '9W' : '1W'), roughness: 0.3, metalness: 0.02, clearcoat: 0.4, clearcoatRoughness: 0.25 });
  }
  return { ...shared, neck: shared[type] };
}

export function makeBulb(type, color) {
  const m = materials(type);
  const g = new THREE.Group();
  const model = new THREE.Group(); model.scale.setScalar(S); model.position.y = BASE * S - 0.08; g.add(model);   // plate bottom sits on the board
  const add = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; model.add(o); return o; };

  // batten holder: base plate + bell-shaped skirt
  add(new THREE.CylinderGeometry(1.35, 1.35, 0.12, 48), m.porcelain).position.y = -1.85;
  const holder = [[0, -1.79], [1.35, -1.79], [1.42, -1.68], [1.46, -1.5], [1.42, -1.28], [1.3, -1.05], [1.1, -0.82], [0.86, -0.62], [0.68, -0.48], [0.58, -0.3], [0.55, -0.1], [0.5, -0.1], [0.48, -0.35]];
  add(new THREE.LatheGeometry(holder.map(p => new THREE.Vector2(...p)), 64), m.porcelain);
  const ring = add(new THREE.TorusGeometry(0.55, 0.04, 14, 48), type === 'acbulb' ? m.chrome : m.brass);
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.1;
  add(new THREE.CylinderGeometry(0.44, 0.44, 0.14, 32), m.socket).position.y = -0.14;

  // two terminal tabs with brass screws
  const terms = [['a', -1], ['b', 1]];
  const nodes = terms.map(([role, side]) => {
    add(new THREE.BoxGeometry(0.62, 0.12, 0.5), m.porcelain).position.set(side * 1.6, -1.85, 0);
    const screw = add(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 16), m.brass); screw.position.set(side * 1.66, -1.72, 0);
    const slot = add(new THREE.BoxGeometry(0.2, 0.03, 0.04), m.socket); slot.position.set(side * 1.66, -1.64, 0);
    return { role, color: 0xfbbf24, offset: new THREE.Vector3(side * 1.66 * S, 0.1, 0) };
  });

  // cream neck and opal globe
  const neckGeo = new THREE.LatheGeometry([[0.44, -0.22], [0.45, 0], [0.47, 0.22], [0.55, 0.52], [0.68, 0.8], [0.76, 0.98]].map(p => new THREE.Vector2(...p)), 64);
  const pos = neckGeo.attributes.position, uv = neckGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, Math.atan2(pos.getX(i), pos.getZ(i)) / (Math.PI * 2) + 0.5, (pos.getY(i) + 0.22) / 1.2);
  uv.needsUpdate = true;
  add(neckGeo, m.neck);

  const prof = [], baseY = 0.96, R = 0.76, H = 1.38;
  for (let i = 0; i <= 32; i++) { const a = (i / 32) * Math.PI * 0.54; prof.push(new THREE.Vector2(Math.max(Math.cos(a) * R, 0.002), baseY + Math.sin(a) * H)); }
  const dome = add(new THREE.LatheGeometry(prof, 64), new THREE.MeshPhysicalMaterial({ color: color ?? 0xf1f3ef, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.25, metalness: 0, clearcoat: 0.95, clearcoatRoughness: 0.08 }));
  const seam = add(new THREE.TorusGeometry(0.765, 0.018, 10, 48), m.seam); seam.rotation.x = Math.PI / 2; seam.position.y = baseY + 0.01;

  const light = new THREE.PointLight(color ?? 0xfff2cc, 0, 18, 2);
  light.position.set(0, (baseY + 0.65 + BASE) * S - 0.08, 0); g.add(light);

  return { group: g, nodes, type, closed: false, dome, light };
}
