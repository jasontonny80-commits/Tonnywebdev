// Oak plank with PCB, wooden table, hand tools and the grid of solder pads.
import * as THREE from 'three';
import { scene } from './core.js';

// ==================== Board: oak plank carrying a green PCB (like the home-screen picture) ====================
const plankCv = document.createElement('canvas'); plankCv.width = 1024; plankCv.height = 704;
const pcx = plankCv.getContext('2d');
pcx.fillStyle = '#cf9250'; pcx.fillRect(0,0,1024,704);
for (let i = 0; i < 320; i++) {
  pcx.strokeStyle = `rgba(${Math.random()<0.6?'120,68,24':'245,200,135'},${0.12+Math.random()*0.22})`;
  pcx.lineWidth = 0.6 + Math.random()*2.4;
  const y = Math.random()*704;
  pcx.beginPath(); pcx.moveTo(0,y); pcx.bezierCurveTo(300,y+6,700,y-6,1024,y+2); pcx.stroke();
}
const plankWood = new THREE.CanvasTexture(plankCv); plankWood.colorSpace = THREE.SRGBColorSpace;

const PCB_W = 31, PCB_D = 20.4;
const pcbCv = document.createElement('canvas'); pcbCv.width = 1240; pcbCv.height = 816;
const gx = pcbCv.getContext('2d');
gx.fillStyle = '#1b6a3b'; gx.fillRect(0,0,1240,816);
for (let i = 0; i < 2500; i++) { gx.fillStyle = `rgba(${Math.random()<0.5?'8,50,25':'60,140,90'},0.07)`; gx.fillRect(Math.random()*1240, Math.random()*816, 3, 3); }
// copper traces: random 45°/90° runs with a via at each end
gx.lineCap = 'round'; gx.lineJoin = 'round';
for (let i = 0; i < 70; i++) {
  let x = 60 + Math.random()*1120, y = 60 + Math.random()*700;
  gx.strokeStyle = `rgba(212,170,70,${0.35+Math.random()*0.3})`; gx.lineWidth = 2 + Math.random()*2;
  gx.beginPath(); gx.moveTo(x,y);
  for (let k = 0; k < 4; k++) {
    const d = 30 + Math.random()*110, t = Math.floor(Math.random()*4);
    if (t === 0) x += d; else if (t === 1) y += d; else { x += d*0.7; y += (t === 2 ? 1 : -1)*d*0.7; }
    x = Math.max(40, Math.min(1200, x)); y = Math.max(40, Math.min(776, y)); gx.lineTo(x,y);
  }
  gx.stroke(); gx.fillStyle = 'rgba(224,184,80,0.8)'; gx.beginPath(); gx.arc(x,y,5,0,Math.PI*2); gx.fill();
}
// gold-ringed mounting holes in the corners
for (const [hx,hy] of [[38,38],[1202,38],[38,778],[1202,778]]) {
  gx.fillStyle = '#e2b94e'; gx.beginPath(); gx.arc(hx,hy,18,0,Math.PI*2); gx.fill();
  gx.fillStyle = '#0c2216'; gx.beginPath(); gx.arc(hx,hy,9,0,Math.PI*2); gx.fill();
}
const pcbTex = new THREE.CanvasTexture(pcbCv); pcbTex.colorSpace = THREE.SRGBColorSpace;

// plank: top face sits 0.12 below the board surface, the PCB fills that gap so parts still rest at y = 0
const board = new THREE.Mesh(
  new THREE.BoxGeometry(33.6, 0.38, 22.4),
  new THREE.MeshStandardMaterial({ map: plankWood, roughness: 0.6 })
);
board.position.y = -0.31;
board.receiveShadow = true; board.castShadow = true;
scene.add(board);
const pcb = new THREE.Mesh(
  new THREE.BoxGeometry(PCB_W, 0.12, PCB_D),
  [0,1,2,3,4,5].map(i => i === 2 ? new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.45, metalness: 0.1 }) : new THREE.MeshStandardMaterial({ color: 0x14502c, roughness: 0.5 }))
);
pcb.position.y = -0.06;
pcb.receiveShadow = true; pcb.castShadow = true;
scene.add(pcb);

// ---------- wooden table ----------
const cv = document.createElement('canvas'); cv.width = cv.height = 1024;
const cx = cv.getContext('2d');
cx.fillStyle = '#b07a45'; cx.fillRect(0,0,1024,1024);
for (let i = 0; i < 700; i++) {
  cx.strokeStyle = `rgba(${Math.random()<0.5?'80,45,20':'215,165,105'},0.25)`;
  cx.lineWidth = 1 + Math.random()*3;
  const y = Math.random()*1024;
  cx.beginPath(); cx.moveTo(0,y); cx.bezierCurveTo(300,y+12,700,y-12,1024,y+4); cx.stroke();
}
cx.fillStyle = '#6b4424'; for (let y = 0; y < 1024; y += 170) cx.fillRect(0,y,1024,3);
const wood = new THREE.CanvasTexture(cv); wood.colorSpace = THREE.SRGBColorSpace;

const mat = (color, metalness = 0, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
function mesh(geo, m, x, y, z, parent = scene) {
  const o = new THREE.Mesh(geo, m); o.position.set(x,y,z);
  o.castShadow = o.receiveShadow = true; parent.add(o); return o;
}
const box = (w,h,d) => new THREE.BoxGeometry(w,h,d);
const cyl = (r,h) => new THREE.CylinderGeometry(r,r,h,24);

mesh(box(46,0.8,30), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }), 0,-0.9,0);
for (const x of [-21,21]) for (const z of [-13,13]) mesh(box(1,9,1), mat(0x7a4e2a), x,-5.8,z);
mesh(new THREE.PlaneGeometry(120,120), mat(0x0d1a33), 0,-10.3,0).rotation.x = -Math.PI/2;

const steel = mat(0xc8ced6, 0.9, 0.25), black = mat(0x22252a);
function tool(x, z, turn) { const g = new THREE.Group(); g.position.set(x,-0.5,z); g.rotation.y = turn; scene.add(g); return g; }
// screwdrivers
[[0xd62828,2],[0xf2b705,3.4]].forEach(([c,z]) => {
  const g = tool(-19, z, 0.3);
  mesh(cyl(0.25,1.4), mat(c,0,0.3), -0.7,0.25,0, g).rotation.z = Math.PI/2;
  mesh(cyl(0.08,1.8), steel, 0.9,0.25,0, g).rotation.z = Math.PI/2;
});
// pliers
const pl = tool(-19,-1.5,0.2);
for (const d of [-1,1]) {
  mesh(box(1.8,0.16,0.2), mat(0x1d4ed8), -0.8,0.12,d*0.28, pl).rotation.y = d*0.18;
  mesh(box(1,0.14,0.13), steel, 0.55,0.12,-d*0.09, pl).rotation.y = d*0.1;
}
mesh(cyl(0.17,0.24), black, 0.05,0.14,0, pl);
// solder spool
const sp = tool(19,0.8,0);
mesh(cyl(0.55,0.7), steel, 0,0.45,0, sp);
for (const y of [0.06,0.84]) mesh(cyl(0.85,0.12), black, 0,y,0, sp);
// iron stand with sponge
const st = tool(18.8,4,0);
mesh(box(2.4,0.25,1.8), black, 0,0.13,0, st);
mesh(box(0.8,0.2,1.2), mat(0xe9c46a,0,1), -0.6,0.35,0, st);
mesh(new THREE.TorusGeometry(0.3,0.06,8,24), steel, 0.6,0.9,0, st).rotation.y = Math.PI/2;
mesh(box(0.1,0.6,0.1), steel, 0.6,0.45,-0.28, st);

// solder pads grid
const padGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.04, 16);
const padMat = new THREE.MeshStandardMaterial({ color: 0xc0c8d4, metalness: 0.9, roughness: 0.25 });
const PAD_COLS = 44, PAD_ROWS = 29, PAD_SPACING = 0.7;
export const pads = [];
const padInst = new THREE.InstancedMesh(padGeo, padMat, PAD_COLS * PAD_ROWS), dummy = new THREE.Object3D();
for (let r = 0; r < PAD_ROWS; r++) {
  for (let c = 0; c < PAD_COLS; c++) {
    const x = (c - (PAD_COLS-1)/2) * PAD_SPACING;
    const z = (r - (PAD_ROWS-1)/2) * PAD_SPACING;
    dummy.position.set(x, 0.02, z); dummy.updateMatrix();
    padInst.setMatrixAt(pads.length, dummy.matrix);
    pads.push({ pos: new THREE.Vector3(x, 0.02, z) });
  }
}
scene.add(padInst);
