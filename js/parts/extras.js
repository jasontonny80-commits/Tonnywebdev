// Every other part type (the `extra` factory table) and the terminal-link rules.
import * as THREE from 'three';
import { advanced } from './advanced.js';
import { resetBoard } from '../arduino.js';
import { makeArduinoBoard } from './arduinoBoard.js';
import { makeBulb } from './bulbModel.js';
import { makeTransistor } from './transistor.js';
import { makeConsumerUnit } from './consumerUnit.js';
import { makeController } from './controller.js';
import { M, label, part, rocker, tube } from './helpers.js';
import { makeJointBox } from './jointBox.js';
import { sim } from '../state.js';

const bulb = type => makeBulb(type, sim.paint !== null ? sim.bulbColor : undefined);

export const extra = {
  ...advanced,
  npn: () => makeTransistor(),
  buzzer: () => {
    const c = part('buzzer', 1.6, 1, 0x334155, [['a',-0.7,0,'+'],['b',0.7,0,'−']]);
    tube(c, 0.45, 0.4, 0x111111, true);
    return c;
  },
  ldr: () => {
    const c = part('ldr', 1.6, 0.9, 0xb45309, [['a',-0.7,0,'A'],['b',0.7,0,'B']]);
    c.pivot = tube(c, 0.3, 0.2, 0xfde68a, true);
    return c;
  },
  pot: () => {
    const c = part('pot', 1.6, 1.3, 0x7c3aed, [['a',-0.7,0.45,'1'],['w',0,-0.55,'OUT'],['b',0.7,0.45,'3']]);
    c.pivot = new THREE.Group(); c.group.add(c.pivot);
    tube(c, 0.32, 0.4, 0xd1d5db, true);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.08,0.05,0.3), M(0x111111)); mark.position.set(0,0.43,-0.16); c.pivot.add(mark);
    c.turn = 0.5; c.pivot.rotation.y = 0;
    return c;
  },
  arduino: () => { const c = makeArduinoBoard(); resetBoard(c); return c; },
  button: () => {
    const c = part('button', 1.6, 0.9, 0x334155, [['a',-0.7,0,'A'],['b',0.7,0,'B']]);
    c.pivot = tube(c, 0.3, 0.35, 0xdc2626, true);
    return c;
  },
  dcbulb: () => bulb('dcbulb'),
  acbulb: () => bulb('acbulb'),
  inverter: () => {
    const c = part('inverter', 2.4, 1.6, 0x475569, [['plus',-1.1,-0.5,'+'],['minus',-1.1,0.5,'−'],['l',1.1,-0.5,'L'],['n',1.1,0.5,'N']]);
    label(c.group, 'DC→AC', 0, 0.45, 0); c.running = false;
    return c;
  },
  node: () => {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.25,0.14,24), M(0xd4a017, 0.8)));
    return { group, type: 'node', nodes: [{ role: 'a', color: 0xfbbf24, offset: new THREE.Vector3(0,0.18,0) }] };
  },
  switch2: () => rocker(part('switch2', 1.6, 1.3, 0xe2e8f0, [['com',-0.7,0,'COM'],['l1',0.7,-0.45,'L1'],['l2',0.7,0.45,'L2']])),
  inter: () => rocker(part('inter', 1.6, 1.3, 0x94a3b8, [['a',-0.7,-0.45,'A'],['b',-0.7,0.45,'B'],['c',0.7,-0.45,'C'],['d',0.7,0.45,'D']])),
  motor: () => {
    const c = part('motor', 1.6, 1, 0x334155, [['a',-0.9,0,'M+'],['b',0.9,0,'M−']]);
    tube(c, 0.45, 1, 0xc0c8d4, true);
    c.fan = new THREE.Group(); c.fan.position.y = 1.2; c.group.add(c.fan);
    for (let i = 0; i < 3; i++) {   // one red blade, so the direction is always readable
      const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / 3; c.fan.add(arm);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.7,0.05,0.22), M(i ? 0x2563eb : 0xdc2626)); blade.position.x = 0.35; arm.add(blade);
    }
    return c;
  },
  diode: () => {
    const c = part('diode', 1.6, 0.4, 0x1f6b45, [['anode',-0.7,0,'A+'],['cathode',0.7,0,'K−']]);
    tube(c, 0.17, 0.8, 0x111111);
    tube(c, 0.18, 0.1, 0xd1d5db).position.x = 0.25;
    return c;
  },
  cap: () => {
    const c = part('cap', 1.4, 0.9, 0x1e293b, [['anode',-0.7,0,'+'],['cathode',0.7,0,'−']]);
    tube(c, 0.4, 1.1, 0x1d4ed8, true); c.v = 0;
    return c;
  },
};

const texPlane = (c, w, d, y, draw) => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512*d/w);
  draw(cv.getContext('2d'), cv.width, cv.height);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w,d), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), roughness: 0.4 }));
  m.rotation.x = -Math.PI/2; m.position.y = y; c.group.add(m); return m;
};
const blockOf = (c, w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), M(color)); m.position.set(x,y,z); m.castShadow = true; c.group.add(m); return m; };
export function leversUpdate(c) {
  c.model.main.rotation.x = c.sw[0] ? -0.65 : 0.65;
  c.model.light.forEach(t => t.rotation.x = c.sw[1] ? -0.65 : 0.65);
  c.model.socket.forEach(t => t.rotation.x = c.sw[2] ? -0.65 : 0.65);
}
Object.assign(extra, {
  solar: () => {
    const c = part('solar', 5.6, 3.6, 0xb8c2cc, [['plus',-0.7,1.5,'+'],['minus',0.7,1.5,'−']]);
    texPlane(c, 5.2, 2.9, 0.1, (g, w, h) => {
      g.fillStyle = '#10286b'; g.fillRect(0,0,w,h); g.strokeStyle = '#cbd5e1'; g.lineWidth = 2;
      for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i*w/6,0); g.lineTo(i*w/6,h); g.stroke(); }
      for (let j = 0; j <= 4; j++) { g.beginPath(); g.moveTo(0,j*h/4); g.lineTo(w,j*h/4); g.stroke(); }
      g.lineWidth = 1; for (let i = 0; i < 6; i++) for (const f of [.33,.66]) { g.beginPath(); g.moveTo((i+f)*w/6,0); g.lineTo((i+f)*w/6,h); g.stroke(); }
    }).position.z = -0.25;
    c.sun = 1; return c;
  },
  cc: () => {
    const S = 0.6, g = new THREE.Group(), model = makeController();
    model.group.scale.setScalar(S); model.group.rotation.x = -Math.PI / 2; model.group.position.y = S * 0.5; g.add(model.group);
    const info = [['anode','PV+',0xdc2626],['pvm','PV−',0x111111],['cathode','BAT+',0xdc2626],['bm','BAT−',0x111111],['lp','LD+',0xdc2626],['lm','LD−',0x111111]];
    const nodes = info.map(([role, text, color], i) => {
      const offset = new THREE.Vector3(S * (-2.2 + i * 0.88), S * 0.5, S * 2.35);
      label(g, text, offset.x, offset.y + 0.45, offset.z); return { role, offset, color: color === 0x111111 ? 0x3b82f6 : 0xef4444 };
    });
    return { group: g, type: 'cc', closed: false, model, nodes };
  },
  sla: () => {
    const c = part('battery', 3.4, 2, 0x111827, [['plus',-1.2,-0.55,'+'],['minus',1.2,-0.55,'−']]);
    c.nodes.forEach(n => n.offset.y = 1.45);
    blockOf(c, 3.4, 1.1, 2, 0x1f2937, 0, 0.7, 0);
    texPlane(c, 2.8, 0.9, 1.26, (g, w, h) => { g.fillStyle = '#f8fafc'; g.fillRect(0,0,w,h); g.fillStyle = '#111'; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.fillText('12V 7Ah', w/2, h*.5); g.font = '30px sans-serif'; g.fillText('SEALED LEAD ACID', w/2, h*.85); }).position.z = 0.4;
    [[-1.2,0xdc2626],[1.2,0x111111]].forEach(([x,col]) => { const post = tube(c, 0.17, 0.5, col, true); post.position.set(x, 1.25, -0.55); });
    c.volt = 12; return c;
  },
  cu: () => {
    const S = 0.55, g = new THREE.Group(), model = makeConsumerUnit();
    model.group.scale.setScalar(S); model.group.rotation.x = -Math.PI / 2; model.group.position.y = 0.32; g.add(model.group);
    const spot = (role, x, y, text, color) => { const offset = new THREE.Vector3(S * x, 0.32 + S * 0.85, -S * y); label(g, text, offset.x, offset.y + 0.4, offset.z); return { role, offset, color }; };
    const c = { group: g, type: 'cu', closed: false, sw: [true, true, true], model, nodes: [
      spot('lin', -2.2, -2.15, 'L IN', 0xdc2626), spot('nin', -1.35, -2.15, 'N IN', 0x3b82f6), spot('ein', -0.5, -2.15, 'E IN', 0x22c55e),
      spot('l1', 1.25, 2.3, 'L1', 0xdc2626), spot('l2', 1.25, -2.1, 'L2', 0xdc2626),
      spot('nb', 0.9, -2.85, 'N', 0x3b82f6), spot('eb', 2.0, -2.85, 'E', 0x22c55e)] };
    [[0.9,0x1d63b8],[2.0,0x2e8b57]].forEach(([x, col]) => { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9,0.35,0.5), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })); bar.position.set(x,-2.85,0.2); model.group.add(bar); });
    leversUpdate(c); return c;
  },
  jbox: () => {
    const S = 0.6, g = new THREE.Group(), model = makeJointBox();
    model.group.scale.setScalar(S); model.group.rotation.x = -Math.PI / 2; model.group.position.y = 0.4; g.add(model.group);
    const roles = { live1: 'L1', live2: 'L2', neutral: 'N', earth: 'E' };
    const nodes = model.terminals.map(t => ({ role: t.td.id, color: t.td.accent, offset: new THREE.Vector3(S * t.td.x, 0.4 + S * 0.75, -S * t.td.y) }));
    return { group: g, type: 'jbox', closed: false, model, nodes };
  },
  socket: () => {
    const c = part('socket', 2.4, 2.4, 0xf1f5f9, [['l',-0.7,0.9,'L'],['n',0.7,0.9,'N'],['e',0,-0.95,'E']]);
    texPlane(c, 2.2, 2.2, 0.1, (g, w, h) => { g.fillStyle = '#f8fafc'; g.fillRect(0,0,w,h); g.fillStyle = '#1f2937';
      g.fillRect(w*.2,h*.62,w*.14,h*.22); g.fillRect(w*.66,h*.62,w*.14,h*.22); g.fillRect(w*.43,h*.1,w*.14,h*.24); });
    c.lamp = new THREE.Group(); c.lamp.visible = false; c.lamp.position.set(0,0,-2.2); c.group.add(c.lamp);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.6,0.25,20), M(0x7c2d12)); base.position.y = 0.2; c.lamp.add(base);
    c.glow = new THREE.Mesh(new THREE.SphereGeometry(0.45,20,20), new THREE.MeshStandardMaterial({ color: 0xfff4c2, emissive: 0xfff4c2, emissiveIntensity: 0 }));
    c.glow.position.y = 0.9; c.lamp.add(c.glow); return c;
  },
});

Object.assign(extra, {
  inverter: () => {
    const c = part('inverter', 3.6, 2.4, 0x1d5fbf, [['plus',-1.5,-0.55,'+'],['minus',-1.5,0.55,'−'],['l',1.5,-0.55,'L'],['n',1.5,0.55,'N']]);
    blockOf(c, 3.6, 0.8, 2.4, 0x1d5fbf, 0, 0.5, 0);
    texPlane(c, 3.0, 2.2, 0.92, (g, w, h) => {
      g.fillStyle = '#dbe7f7'; g.fillRect(0,0,w,h);
      g.fillStyle = '#f5ecd0'; g.fillRect(25,25,170,110); g.strokeStyle = '#333'; g.lineWidth = 2; g.strokeRect(25,25,170,110);
      g.beginPath(); g.arc(110,115,70,Math.PI*1.15,Math.PI*1.85); g.stroke(); g.beginPath(); g.moveTo(110,115); g.lineTo(150,50); g.stroke();
      g.fillStyle = '#111'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText('V', 110, 100);
      g.fillStyle = '#111'; g.fillRect(30,185,60,70); g.fillStyle = '#fff'; g.font = 'bold 16px sans-serif'; g.fillText('I', 60, 205); g.fillStyle = '#111'; g.fillText('OFF', 60, 280);
      g.fillStyle = '#16a34a'; g.beginPath(); g.arc(125,215,12,0,7); g.fill(); g.fillStyle = '#dc2626'; g.beginPath(); g.arc(185,215,12,0,7); g.fill();
      g.fillStyle = '#111'; g.font = '14px sans-serif'; g.fillText('ON', 125, 245); g.fillText('OVERLOAD', 185, 245);
      g.fillRect(250,30,230,170); g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText('TV + BULB', 365, 62);
      g.fillStyle = '#333'; g.fillRect(310,90,35,45); g.fillRect(385,90,35,45); g.fillRect(347,140,35,40);
      g.fillStyle = '#0b2a5c'; g.font = 'bold 26px sans-serif'; g.fillText('POWER INVERTER', 256, 300); g.font = '18px sans-serif'; g.fillText('12V DC  to  230V AC  ·  300W', 256, 330);
    });
    c.nodes.forEach(n => n.offset.y = 1.15);
    [[-1.5,-0.55,0xdc2626],[-1.5,0.55,0x111111],[1.5,-0.55,0xdc2626],[1.5,0.55,0x111111]].forEach(([x,z,col]) => tube(c, 0.16, 0.35, col, true).position.set(x, 0.9, z));
    c.led = new THREE.Mesh(new THREE.SphereGeometry(0.1,16,16), new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0 }));
    c.led.position.set(-0.32, 0.98, 0.31); c.group.add(c.led); c.running = false; return c;
  },
});
// Which terminals each switch joins in its current position
export function links(c) {
  if (c.type === 'cu') return [...(c.sw[0] ? [['nin','nb']] : []), ['ein','eb'], ...(c.sw[0] && c.sw[1] ? [['lin','l1']] : []), ...(c.sw[0] && c.sw[2] ? [['lin','l2']] : [])];
  if (c.type === 'jbox') return [['live1','live2']];
  if (c.type === 'arduino') return [['gnd','gnd2'],['gnd','gnd3']];   // the board's three GND pins are one net
  if (c.type === 'button') return c.closed ? [['a','b']] : [];
  if (c.type === 'switch') return c.closed ? [['a','b']] : [];
  if (c.type === 'switch2') return [['com', c.closed ? 'l2' : 'l1']];
  if (c.type === 'inter') return c.closed ? [['a','d'],['b','c']] : [['a','c'],['b','d']];
  return [];
}
