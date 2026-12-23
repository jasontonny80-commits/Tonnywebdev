// Translucent placement preview.
import * as THREE from 'three';

// ==================== Ghost previews ====================
export function makeGhost(type) {
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.4, wireframe: false });
  let mesh;
  if (type === 'battery') {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.0, 16), ghostMat);
    mesh.rotation.z = Math.PI/2;
  } else if (type === 'led') {
    mesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16, 0, Math.PI*2, 0, Math.PI/2), ghostMat);
    mesh.position.y = 0.1;
  } else if (type === 'switch') {
    mesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 0.7), ghostMat);
  } else if (type === 'resistor') {
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.8, 16), ghostMat);
    mesh.rotation.z = Math.PI/2;
  } else {
    mesh = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), ghostMat);
  }
  return mesh;
}
