// Arduino UNO R3 model (from arduino.html), with the header holes used as circuit terminals.
import * as THREE from 'three';
import { canvasTex } from './textures.js';

const pcbW = 6.8, pcbH = 0.16, pcbD = 4.4, topY = pcbH / 2;
export const BOARD_SCALE = 0.76;

// Header holes in board coordinates: [x, z, name]
const row = (names, center, z) => names.map((n, i) => [center + (i - (names.length - 1) / 2) * 0.24, z, n]);
const DIG_HI = row(['SCL','SDA','AREF','GND','13','12','~11','~10','~9','8'], -0.45, -1.95);
const DIG_LO = row(['7','~6','~5','4','~3','2','TX1','RX0'], 1.95, -1.95);
const PWR    = row(['NC','IOREF','RST','3V3','5V','GND','GND','VIN'], -1.15, 1.95);
const ANA    = row(['A0','A1','A2','A3','A4','A5'], 1.35, 1.95);

// circuit role -> hole [x, z]
const ROLE_HOLE = {};
DIG_HI.forEach(([x, z, n], i) => { if (i >= 4) ROLE_HOLE['d' + n.replace('~', '')] = [x, z]; else if (n === 'GND') ROLE_HOLE.gnd2 = [x, z]; });
DIG_LO.forEach(([x, z, n]) => { if (/^~?[2-7]$/.test(n)) ROLE_HOLE['d' + n.replace('~', '')] = [x, z]; });
PWR.forEach(([x, z, n], i) => { if (n === '5V') ROLE_HOLE.v5 = [x, z]; if (n === 'VIN') ROLE_HOLE.vin = [x, z]; if (i === 5) ROLE_HOLE.gnd = [x, z]; if (i === 6) ROLE_HOLE.gnd3 = [x, z]; });
ANA.forEach(([x, z, n]) => { if (n === 'A0') ROLE_HOLE.a0 = [x, z]; });

let shared;
function materials() {
  if (shared) return shared;
  const std = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const pcbTopTex = canvasTex(1024, 680, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0b4da6'); grad.addColorStop(0.5, '#0d57b8'); grad.addColorStop(1, '#093f8a');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(70, 160, 255, 0.22)'; ctx.lineWidth = 2;
    for (let i = 0; i < 45; i++) {
      ctx.beginPath(); const x1 = (i * 47) % w, y1 = (i * 29) % h;
      ctx.moveTo(x1, y1); ctx.lineTo(x1 + 80, y1 + 35); ctx.lineTo(x1 + 120, y1 + 35); ctx.stroke();
    }
    ctx.strokeStyle = '#e8f0ff'; ctx.lineWidth = 4; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#f2f6ff';
    ctx.font = '900 44px Arial'; ctx.fillText('UNO', 390, 360);
    ctx.font = '700 20px Arial'; ctx.fillText('Arduino™', 340, 220);
    ctx.font = '900 26px Arial'; ctx.fillText('R3', 520, 315);
    // pin labels, drawn right beside each header hole
    ctx.font = '700 15px Arial'; ctx.fillStyle = '#e0ecff'; ctx.textAlign = 'center';
    const at = (x, z) => [(x / pcbW + 0.5) * w, (z / pcbD + 0.5) * h];
    [[DIG_HI, 1], [DIG_LO, 1], [PWR, -1], [ANA, -1]].forEach(([r, side]) => r.forEach(([x, z, n]) => {
      if (n === 'NC') return;
      const [cx, cy] = at(x, z - side * 0.36);   // labels sit on the board side of each header
      ctx.font = n.length > 3 ? '700 12px Arial' : '700 15px Arial';
      ctx.fillText(n, cx, cy);
    }));
    ctx.font = '700 13px Arial'; ctx.fillText('ICSP', 765, 380);
    ctx.fillText('DIGITAL (PWM~)', 360, 105); ctx.fillText('POWER', 215, 520); ctx.fillText('ANALOG IN', 700, 520);
  });
  const mcuLabelTex = canvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1e2024'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b0b6be'; ctx.font = 'bold 24px monospace'; ctx.fillText('ATMEGA328P-PU', 24, 58);
    ctx.font = '18px monospace'; ctx.fillText('24A 1420', 60, 92);
  });
  shared = {
    pcbSide: std(0x0b4da6, 0.45, 0.12),
    pcbTop: new THREE.MeshStandardMaterial({ map: pcbTopTex, roughness: 0.38, metalness: 0.15 }),
    header: std(0x141618, 0.55, 0.05), metal: std(0xd0d4da, 0.22, 0.92), gold: std(0xd8b45a, 0.25, 0.9),
    chip: std(0x1e2024, 0.4, 0.1), crystal: std(0xcfd4dc, 0.25, 0.82), cap: std(0x2b3038, 0.45, 0.2),
    redBtn: std(0xd93838, 0.35, 0.05), usbMetal: std(0xc8cdd4, 0.22, 0.9), barrel: std(0x1b1d20, 0.5, 0.15),
    dark: std(0x22262c, 0.6, 0), mcuLabel: new THREE.MeshBasicMaterial({ map: mcuLabelTex }),
  };
  return shared;
}

export function makeArduinoBoard() {
  const m = materials();
  const g = new THREE.Group();                       // outer group: what the workbench places
  const board = new THREE.Group();                   // inner group: the drawing, scaled down
  board.scale.setScalar(BOARD_SCALE);
  g.add(board);

  const box = (w, h, d, mat) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.castShadow = true; return o; };

  const pcb = new THREE.Mesh(new THREE.BoxGeometry(pcbW, pcbH, pcbD), [m.pcbSide, m.pcbSide, m.pcbTop, m.pcbSide, m.pcbSide, m.pcbSide]);
  pcb.castShadow = pcb.receiveShadow = true; board.add(pcb);

  // USB Type-B port
  const usb = new THREE.Group(); usb.position.set(-2.25, topY + 0.58, -1.65); board.add(usb);
  usb.add(box(1.18, 1.12, 1.32, m.usbMetal));
  const usbOpening = box(0.86, 0.82, 0.25, m.dark); usbOpening.position.z = -0.58; usb.add(usbOpening);

  // DC barrel jack
  const barrel = new THREE.Group(); barrel.position.set(-2.55, topY + 0.52, -0.45); board.add(barrel);
  barrel.add(box(1.02, 1.04, 1.32, m.barrel));
  const barrelCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 20), new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.6 }));
  barrelCyl.rotation.x = Math.PI / 2; barrelCyl.position.z = -0.62; barrel.add(barrelCyl);
  const barrelPin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 12), m.metal);
  barrelPin.rotation.x = Math.PI / 2; barrelPin.position.z = -0.62; barrel.add(barrelPin);

  // ATmega328P
  const mcu = new THREE.Group(); mcu.position.set(0.65, topY + 0.14, 0.85); board.add(mcu);
  mcu.add(box(2.25, 0.26, 0.88, m.chip));
  for (let i = 0; i < 14; i++) for (const pz of [-0.52, 0.52]) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.08), m.metal); pin.position.set(-1.0 + i * 0.155, -0.02, pz); mcu.add(pin);
  }
  const mcuLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.45), m.mcuLabel);
  mcuLabel.rotation.x = -Math.PI / 2; mcuLabel.position.set(0.1, 0.135, 0); mcu.add(mcuLabel);

  const usbChip = box(0.62, 0.12, 0.62, m.chip); usbChip.position.set(-1.65, topY + 0.07, -0.35); board.add(usbChip);
  const xtal1 = box(0.68, 0.22, 0.28, m.crystal); xtal1.position.set(2.05, topY + 0.12, 1.25); board.add(xtal1);
  const xtal2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.45, 14), m.crystal);
  xtal2.rotation.z = Math.PI / 2; xtal2.position.set(-1.25, topY + 0.14, -0.65); board.add(xtal2);
  for (const cx of [-1.45, -0.85]) {
    const cg = new THREE.Group(); cg.position.set(cx, topY + 0.32, 0.15); board.add(cg);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.62, 18), m.cap); cyl.castShadow = true; cg.add(cyl);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 18), m.crystal); top.position.y = 0.31; cg.add(top);
  }

  // reset button
  const reset = new THREE.Group(); reset.position.set(-1.15, topY + 0.18, -1.82); board.add(reset);
  reset.add(box(0.46, 0.26, 0.46, m.metal));
  const resetCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 14), m.redBtn); resetCap.position.y = 0.2; reset.add(resetCap);

  // female headers (strips follow the hole rows above)
  for (const r of [DIG_HI, DIG_LO, PWR, ANA]) {
    const count = r.length, totalW = count * 0.24, cx = r[0][0] + (count - 1) * 0.12;
    const hg = new THREE.Group(); hg.position.set(cx, topY, r[0][1]); board.add(hg);
    const strip = box(totalW, 0.44, 0.34, m.header); strip.position.y = 0.22; strip.receiveShadow = true; hg.add(strip);
    r.forEach(([x]) => { const hole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.11), m.gold); hole.position.set(x - cx, 0.445, 0); hg.add(hole); });
  }
  const icsp = box(0.42, 0.25, 0.95, m.header); icsp.position.set(2.95, topY + 0.12, 0.65); board.add(icsp);

  // status LEDs
  const led = c => new THREE.MeshBasicMaterial({ color: c });
  const leds = { tx: led(0xffaa00), rx: led(0xffaa00), l13: led(0xffaa00), pwr: led(0x22ff55) };
  [[0.15, -1.25, leds.tx], [0.42, -1.25, leds.rx], [0.72, -1.25, leds.l13], [1.0, -1.25, leds.pwr]].forEach(([x, z, mat]) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.1), mat); l.position.set(x, topY + 0.04, z); board.add(l);
  });

  // small SMD parts (seeded so every board looks the same)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 28; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.09), i % 3 === 0 ? m.cap : m.crystal);
    p.position.set(-2.2 + rnd() * 4.4, topY + 0.03, -1.0 + rnd() * 2.2); board.add(p);
  }
  // mounting holes
  [[-2.95, -1.85], [2.95, -1.75], [-2.85, 1.85], [2.85, 1.85]].forEach(([hx, hz]) => {
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, pcbH + 0.04, 18), m.metal); outer.position.set(hx, topY, hz); board.add(outer);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, pcbH + 0.06, 14), m.dark); inner.position.set(hx, topY, hz); board.add(inner);
  });

  // translucent blue USB cable
  const cable = new THREE.Group(); cable.position.set(-2.3, 0.35, -3.8); cable.rotation.y = 0.35; board.add(cable);
  const blue = new THREE.MeshPhysicalMaterial({ color: 0x2b8cff, roughness: 0.25, metalness: 0.05, transmission: 0.55, transparent: true, opacity: 0.86 });
  const conn = new THREE.MeshStandardMaterial({ color: 0xb8c0ca, roughness: 0.25, metalness: 0.88 });
  const put = (geo, mat, x, y, z, ry) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.y = ry; cable.add(o); return o; };
  put(new THREE.BoxGeometry(0.65, 0.55, 0.85), blue, -0.75, 0.1, 0.25, -0.5);
  put(new THREE.BoxGeometry(0.42, 0.42, 0.55), conn, -0.42, 0.1, 0.65, -0.5);
  put(new THREE.BoxGeometry(0.68, 0.42, 0.95), blue, 1.15, 0.05, -1.15, 0.65);
  put(new THREE.BoxGeometry(0.52, 0.26, 0.62), conn, 0.85, 0.05, -1.55, 0.65);
  const curve = new THREE.CatmullRomCurve3([[-0.5, 0.08, 0.1], [-1.25, -0.05, -0.35], [-0.85, -0.18, -1.15], [0.25, -0.12, -1.35], [0.95, 0.02, -0.85]].map(p => new THREE.Vector3(...p)));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.14, 12, false), blue); tube.castShadow = true; cable.add(tube);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 10, 20), new THREE.MeshStandardMaterial({ color: 0xf0f2f5, roughness: 0.5 }));
  strap.position.set(-0.55, -0.1, -1.05); strap.rotation.set(1.1, 0.4, 0.3); cable.add(strap);

  // circuit terminals
  const colorOf = r => r === 'vin' || r === 'v5' ? 0xef4444 : r.startsWith('gnd') ? 0x3b82f6 : r === 'a0' ? 0x22c55e : 0xfbbf24;
  const nodes = Object.entries(ROLE_HOLE).map(([role, [x, z]]) =>
    ({ role, color: colorOf(role), offset: new THREE.Vector3(x * BOARD_SCALE, (topY + 0.47) * BOARD_SCALE, z * BOARD_SCALE) }));

  return {
    group: g, nodes, type: 'arduino', closed: false, resetCap,
    // power LED and pin-13 LED follow the running sketch
    setLeds(on, l13) {
      leds.pwr.color.setHex(on ? 0x22ff55 : 0x0a2210);
      leds.l13.color.setHex(on && l13 ? 0xffdd22 : 0x442200);
      leds.tx.color.setHex(on ? 0x331800 : 0x221100); leds.rx.color.setHex(on ? 0x331800 : 0x221100);
    },
  };
}
