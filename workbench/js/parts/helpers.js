// Small helpers shared by the part builders (materials, labels, base plates).
import * as THREE from 'three';

// ---------- new parts ----------
export const M = (color, metalness = 0.2) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.45 });
export function label(g, text, x, y, z) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const d = c.getContext('2d'); d.fillStyle = '#fff'; d.fillRect(0,0,128,64);
  d.fillStyle = '#111'; d.font = 'bold 40px sans-serif'; d.textAlign = 'center'; d.fillText(text,64,46);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  sp.scale.set(0.5,0.25,1); sp.position.set(x,y,z); g.add(sp);
}
export function part(type, w, d, color, terms) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(w,0.16,d), M(color)); base.castShadow = true; g.add(base);
  const nodes = terms.map(([role,x,z,text]) => {
    label(g, text, x, 0.6, z);
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.13,0.1,16), M(0xd4a017, 0.9)); screw.position.set(x,0.12,z); g.add(screw);
    return { role, offset: new THREE.Vector3(x,0.25,z), color: role === 'com' ? 0xef4444 : 0xfbbf24 };
  });
  return { group: g, nodes, type, closed: false };
}
export function rocker(c) {
  c.pivot = new THREE.Group(); c.pivot.position.y = 0.15; c.group.add(c.pivot);
  const r = new THREE.Mesh(new THREE.BoxGeometry(0.5,0.18,0.35), M(0xf8fafc)); c.pivot.add(r);
  c.pivot.rotation.z = 0.3;
  return c;
}
export function tube(c, r, len, color, upright) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,24), M(color, 0.6));
  if (upright) m.position.y = len/2; else { m.rotation.z = Math.PI/2; m.position.y = 0.25; }
  m.castShadow = true; c.group.add(m); return m;
}
