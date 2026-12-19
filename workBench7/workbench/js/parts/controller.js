// ADH water charge controller model (from controller.html).
import * as THREE from 'three';
import { canvasTex } from './textures.js';

export function makeController() {
// LCD Screen Texture (drawn dynamically)
const lcdCanvas = document.createElement('canvas');
lcdCanvas.width = 512;
lcdCanvas.height = 320;
const lcdCtx = lcdCanvas.getContext('2d');
const lcdTexture = new THREE.CanvasTexture(lcdCanvas);
lcdTexture.anisotropy = 8;

function drawLCD(reading = '--.-', charging = false) {
  const w = 512, h = 320, c = lcdCtx;
  c.fillStyle = '#c8d8a8'; c.fillRect(0, 0, w, h);
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#b8cc92'); grad.addColorStop(0.5, '#d2e0b4'); grad.addColorStop(1, '#b4c88c');
  c.fillStyle = grad; c.fillRect(0, 0, w, h);

  // big digits and the unit (the sim shows battery volts)
  c.fillStyle = '#1d2718'; c.strokeStyle = '#1d2718';
  c.font = '900 150px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(reading, w * 0.44, h * 0.42);
  c.font = '700 56px Arial'; c.textAlign = 'left'; c.fillText('V', w * 0.84, h * 0.5);

  // battery icon, filled according to the reading
  const level = reading === '--.-' ? 0 : Math.max(0, Math.min(3, Math.round((parseFloat(reading) - 11.5) / 0.7)));
  c.lineWidth = 6; c.strokeRect(70, 225, 50, 26); c.fillRect(120, 232, 6, 12);
  for (let i = 0; i < level; i++) c.fillRect(76 + i * 14, 231, 10, 14);

  if (charging) {
    for (let i = 0; i < 4; i++) { const bh = 8 + i * 6; c.fillRect(170 + i * 14, 251 - bh, 9, bh); }   // signal bars
    c.beginPath(); c.arc(250, 238, 8, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(295, 238, 8, 0, Math.PI * 2); c.fill();
    c.fillRect(335, 228, 26, 20); c.fillRect(330, 224, 36, 6);
  }
  lcdTexture.needsUpdate = true;
}
drawLCD('--.-', false);

// ADH Logo Texture
const logoTexture = canvasTex(512, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#f2f2f2';
  ctx.font = '900 120px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ADH', 20, 105);

  ctx.font = '700 34px Arial';
  ctx.fillStyle = '#d8d8d8';
  ctx.fillText('water', 230, 62);
  ctx.fillText('charge', 230, 104);
  ctx.fillText('controller', 230, 146);
});

// Bottom 6-terminal dots texture for label strip
const terminalStripTex = canvasTex(1024, 128, (ctx, w, h) => {
  ctx.fillStyle = '#222326';
  ctx.fillRect(0, 0, w, h);
  // 6 white circles evenly spaced
  const count = 6;
  const margin = 240;
  const span = w - margin * 2;
  for (let i = 0; i < count; i++) {
    const cx = margin + (span / (count - 1)) * i;
    const cy = h / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#f0f0f0';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#222326';
    ctx.fill();
  }
});

// --- Materials ---
const bodyMat = new THREE.MeshStandardMaterial({
  color: 0x282a2e,
  roughness: 0.55,
  metalness: 0.15
});

const matteDarkMat = new THREE.MeshStandardMaterial({
  color: 0x1c1e21,
  roughness: 0.7,
  metalness: 0.08
});

const bezelMat = new THREE.MeshStandardMaterial({
  color: 0x3a3d42,
  roughness: 0.4,
  metalness: 0.25
});

const usbMat = new THREE.MeshStandardMaterial({
  color: 0x111214,
  roughness: 0.35,
  metalness: 0.4
});

const metalPinMat = new THREE.MeshStandardMaterial({
  color: 0xc0c4c8,
  roughness: 0.25,
  metalness: 0.9
});

// --- Main Controller Group ---
const controller = new THREE.Group();

// Main Chassis (rounded-looking box)
const bodyW = 6.4, bodyH = 4.1, bodyD = 1.0;
const mainBody = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), bodyMat);
mainBody.castShadow = true;
mainBody.receiveShadow = true;
controller.add(mainBody);

// Side Mounting Ears (left and right with screw slots)
function addMountingEar(side) {
  const earW = 0.48, earH = 3.6, earD = 0.85;
  const ear = new THREE.Mesh(new THREE.BoxGeometry(earW, earH, earD), bodyMat);
  ear.position.set(side * (bodyW / 2 + earW / 2 - 0.02), 0, 0);
  ear.castShadow = true;
  ear.receiveShadow = true;
  controller.add(ear);

  // Two notches / screw slots per ear
  [1.2, -1.2].forEach(sy => {
    const slot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, earD + 0.05, 14),
      new THREE.MeshStandardMaterial({ color: 0xd8dae0, roughness: 0.8 })
    );
    slot.rotation.x = Math.PI / 2;
    slot.position.set(side * (bodyW / 2 + earW / 2 - 0.02), sy, 0);
    controller.add(slot);
  });
}
addMountingEar(-1);
addMountingEar(1);

// Slight stepped top/bottom molding accents
const topStep = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.4, 0.18, bodyD + 0.06), bezelMat);
topStep.position.set(0, bodyH / 2 - 0.05, 0.02);
controller.add(topStep);

const bottomStep = new THREE.Mesh(new THREE.BoxGeometry(bodyW - 0.4, 0.18, bodyD + 0.06), bezelMat);
bottomStep.position.set(0, -bodyH / 2 + 0.05, 0.02);
controller.add(bottomStep);

// --- Front Faceplate Elements ---
const frontZ = bodyD / 2;

// 1. Recessed LCD Bezel Area (upper left/center)
const lcdBezel = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.38, 0.12), matteDarkMat);
lcdBezel.position.set(-0.15, 0.72, frontZ + 0.02);
controller.add(lcdBezel);

// LCD Screen
const lcdPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(1.42, 1.02),
  new THREE.MeshStandardMaterial({
    map: lcdTexture,
    emissive: 0x8fa870,
    emissiveMap: lcdTexture,
    emissiveIntensity: 0.45,
    roughness: 0.3
  })
);
lcdPlane.position.set(0.08, 0.72, frontZ + 0.09);
controller.add(lcdPlane);

// Screen glass reflection pane
const glassPane = new THREE.Mesh(
  new THREE.PlaneGeometry(1.42, 1.02),
  new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.12,
    roughness: 0.08,
    metalness: 0.1
  })
);
glassPane.position.set(0.08, 0.72, frontZ + 0.095);
controller.add(glassPane);

// 2. Dual USB Ports (upper right)
const usbBezel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.18, 0.12), bezelMat);
usbBezel.position.set(1.82, 0.72, frontZ + 0.02);
controller.add(usbBezel);

const usbPorts = [];
[0.25, -0.25].forEach(uy => {
  const portGroup = new THREE.Group();
  portGroup.position.set(1.82, 0.72 + uy, frontZ + 0.08);
  controller.add(portGroup);

  const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 0.12), usbMat);
  portGroup.add(cavity);

  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.1), new THREE.MeshStandardMaterial({ color: 0x888c92, roughness: 0.5 }));
  tongue.position.z = 0.04;
  portGroup.add(tongue);

  // Glow indicator inside USB
  const usbGlowMat = new THREE.MeshBasicMaterial({ color: 0x39d98a });
  const usbGlow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.04), usbGlowMat);
  usbGlow.position.set(0, 0.14, 0.02);
  portGroup.add(usbGlow);

  usbPorts.push({ group: portGroup, glowMat: usbGlowMat });
});

// 3. ADH Logo & Text (middle left)
const logoPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(2.15, 1.05),
  new THREE.MeshBasicMaterial({ map: logoTexture, transparent: true })
);
logoPlane.position.set(-1.15, -0.52, frontZ + 0.03);
controller.add(logoPlane);

// "water charge controller" text on right
const waterTextTex = canvasTex(256, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#e8e8e8';
  ctx.font = '700 26px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('water charge', 10, 42);
  ctx.fillText('controller', 10, 78);
});
const waterText = new THREE.Mesh(
  new THREE.PlaneGeometry(1.15, 0.56),
  new THREE.MeshBasicMaterial({ map: waterTextTex, transparent: true })
);
waterText.position.set(1.95, -0.52, frontZ + 0.03);
controller.add(waterText);

// 4. Two Oval Control Buttons (center)
const buttons = [];
[-0.08, 0.85].forEach((bx) => {
  const btnGroup = new THREE.Group();
  btnGroup.position.set(bx, -0.42, frontZ + 0.06);
  controller.add(btnGroup);

  const oval = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.16, 24), matteDarkMat);
  oval.rotation.x = Math.PI / 2;
  oval.scale.set(1.35, 1.0, 0.72);
  oval.castShadow = true;
  btnGroup.add(oval);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 24), bezelMat);
  cap.rotation.x = Math.PI / 2;
  cap.scale.set(1.35, 1.0, 0.72);
  cap.position.z = 0.08;
  btnGroup.add(cap);

  buttons.push(btnGroup);
});

// 5. Bottom Terminal Indicator Strip (6 dots)
const stripPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(3.4, 0.42),
  new THREE.MeshStandardMaterial({ map: terminalStripTex, roughness: 0.6 })
);
stripPlane.position.set(-0.15, -1.48, frontZ + 0.02);
controller.add(stripPlane);

// 3D white indicator dots slightly protruding
const dotGroup = [];
const dotCount = 6;
for (let i = 0; i < dotCount; i++) {
  const dx = -1.55 + (3.1 / (dotCount - 1)) * i;
  const dotMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f4,
    emissive: 0xffffff,
    emissiveIntensity: 0.15,
    roughness: 0.3
  });
  const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 16), dotMat);
  dot.rotation.x = Math.PI / 2;
  dot.position.set(dx, -1.48, frontZ + 0.04);
  controller.add(dot);
  dotGroup.push({ mesh: dot, mat: dotMat });
}

// Back / Side detail: 6 terminal screws on top/bottom edge
for (let i = 0; i < 6; i++) {
  const tx = -2.2 + i * 0.88;
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.25, 12), metalPinMat);
  screw.position.set(tx, -bodyH / 2 - 0.08, 0);
  controller.add(screw);
}


let lastKey = '';
return { group: controller, show(text, charging) {
  const key = text + charging; if (key === lastKey) return; lastKey = key;
  drawLCD(text, charging); dotGroup.forEach(d => d.mat.emissiveIntensity = charging ? 0.7 : 0.1);
} };
}
