// Transformer, zener, fuse, logic gate, seven-segment display, 555 timer and motor physics.
import * as THREE from 'three';
import { M, label, part, tube } from './helpers.js';

import { GATES, MOTOR, RATIOS, SEGS, latch } from './advanced-core.js';
export { GATES, MOTOR, RATIOS, SEGS };
const SEGPOS = [[0,-.75,.6,.14],[.4,-.38,.14,.6],[.4,.38,.14,.6],[0,.75,.6,.14],[-.4,.38,.14,.6],[-.4,-.38,.14,.6],[0,0,.6,.14]];
const PINS555 = [['gnd','GND'],['trig','TRG'],['out','OUT'],['rst','RST'],['thr','THR'],['dis','DIS'],['vcc','VCC']];
const PINXY = [[-1.3,-.8],[-1.3,0],[-1.3,.8],[1.3,.8],[1.3,0],[1.3,-.8],[0,-1]];

const box = (c, w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), M(color)); m.position.set(x,y,z); c.group.add(m); return m; };

export const advanced = {
  zener: () => { const c = part('zener', 1.6, .5, 0x7c2d12, [['anode',-.7,0,'A'],['cathode',.7,0,'K']]); tube(c,.17,.8,0xea580c); tube(c,.19,.1,0x111111).position.x = .25; label(c.group,'5V1',0,.8,0); return c; },
  fuse: () => { const c = part('fuse', 1.6, .6, 0x334155, [['a',-.7,0,'F'],['b',.7,0,'F']]); c.body = tube(c,.17,.9,0xe2e8f0); c.blown = false; c.heat = 0; return c; },
  transformer: () => {
    const c = part('transformer', 3, 2.2, 0x1f2937, [['p1',-1.3,-.7,'P1'],['p2',-1.3,.7,'P2'],['s1',1.3,-.7,'S1'],['s2',1.3,.7,'S2']]);
    box(c,1.4,.9,1.2,0x9ca3af,0,.55,0); box(c,.35,1,1.4,0xc8742f,-.5,.55,0); box(c,.35,1,1.4,0xc8742f,.5,.55,0);
    c.mode = 0; c.live = false; return c;
  },
  gate: () => { const c = part('gate', 2.6, 2.2, 0x1e3a5f, [['vcc',0,-.85,'+'],['gnd',0,.85,'−'],['a',-1.1,-.45,'A'],['b',-1.1,.45,'B'],['y',1.1,0,'Y']]); box(c,1.1,.3,.9,0x111111,0,.23,0); c.mode = 0; c.out = false; return c; },
  seg7: () => {
    const c = part('seg7', 4.4, 3, 0x0f172a, [...SEGS.map((s,i) => i < 4 ? [s,-1.8,-1.05 + i*.7,s] : [s,1.8,-1.05 + (i-4)*.7,s]), ['com',1.8,1.05,'C']]);
    c.segs = SEGPOS.map(([x,z,w,d]) => { const m = box(c,w,.1,d,0x3f1d1d,x,.14,z); m.material.emissive.setHex(0xff2222); m.material.emissiveIntensity = 0; return m; });
    c.d = []; c.lit = []; return c;
  },
  ne555: () => {
    const c = part('ne555', 3, 2.4, 0x14532d, PINS555.map(([r,t],i) => [r, ...PINXY[i], t]));
    box(c,1.4,.35,1,0x111111,0,.26,0); label(c.group,'555',0,.75,.2); c.q = false; return c;
  },
};

// Once per frame: across(volts, part, roleA, roleB) gives a voltage.
export function update(of, across, sim, dt) {
  const dc = (c,a,b) => across(sim.volts,c,a,b), ac = (c,a,b) => across(sim.acVolts,c,a,b);
  of('fuse').forEach(c => {
    const rating = c.amp != null ? c.amp : 0.5;
    const amps = Math.hypot(dc(c,'a','b'), ac(c,'a','b')) / 0.05;
    c.heat = !c.blown && amps > rating ? (c.heat || 0) + dt * (amps / rating) ** 2 : Math.max(0, (c.heat || 0) - dt * 0.5);
    if (c.heat > .25) c.blown = true;
    if (c.body) c.body.material.color.setHex(c.blown ? 0x292524 : 0xe2e8f0);
  });
  latch(of, dc, ac);
  of('ne555').forEach(c => {
    const vcc = dc(c,'vcc','gnd'), v = r => dc(c,r,'gnd');
    if (vcc < 4 || v('rst') < .7) c.q = false;
    else if (v('trig') < vcc / 3) c.q = true;
    else if (v('thr') > vcc * 2 / 3) c.q = false;
  });
  of('seg7').forEach(c => SEGS.forEach((s,i) => { c.lit[i] = !!c.d[i]; c.segs[i].material.emissiveIntensity = c.lit[i] ? 3 : 0; }));
}
// DC motor: speed follows back-EMF, friction and inertia.
export function spinMotor(m, volts, dt) {
  const { R, K, J, Tf } = MOTOR, w = m.w || 0, drive = K * (volts - K * w) / R;
  if (!w && Math.abs(drive) <= Tf) return (m.w = 0);
  const dir = Math.sign(w || drive), next = w + (drive - dir * Tf) / J * dt;
  return (m.w = w && Math.sign(next) !== Math.sign(w) ? 0 : next);
}

// ---------- flat 2D drawings ----------
const rect = (g,x,z,w,h,f) => { g.fillStyle = f; g.fillRect(x - w/2, z - h/2, w, h); };
const text = (g,s,x,z,size=.3,col='#e2e8f0') => { g.save(); g.translate(x,z); g.scale(.01,.01); g.font = `700 ${size*100}px system-ui`; g.textAlign = 'center'; g.fillStyle = col; g.fillText(s,0,size*35); g.restore(); };
const pins = (g, list) => list.forEach(([t,x,z]) => text(g, t, x * .7, z * .72, .22, '#94a3b8'));
export const draw2d = {
  zener: g => { rect(g,0,0,1.4,.08,'#cbd5e1'); rect(g,0,0,.8,.36,'#ea580c'); rect(g,.25,0,.1,.36,'#111'); text(g,'5V1',0,-.4,.24); },
  fuse: (g,c) => {
    const rating = c.amp != null ? c.amp : 0.5;
    rect(g,0,0,1.4,.08,'#cbd5e1'); rect(g,0,0,.9,.36,c.blown ? '#44403c' : '#e2e8f0');
    text(g, c.blown ? 'BLOWN' : rating + 'A', 0, -.42, .24, c.blown ? '#f87171' : '#e2e8f0');
  },
  transformer: (g,c) => {
    rect(g,0,0,3,2.2,'#1f2937'); rect(g,0,0,1.5,1.5,'#9ca3af'); rect(g,0,0,.45,.9,'#1f2937');
    for (let i = -3; i <= 3; i++) { rect(g,-.5,i*.19,.55,.1,'#c8742f'); rect(g,.5,i*.19,.55,.1,'#c8742f'); }
    const label = (c.primary != null && c.secondary != null)
      ? `${c.primary}:${c.secondary}`
      : RATIOS[c.mode || 0][0];
    text(g, label, 0, -.9, .26);
    pins(g, [['P1',-1.4,-.95],['P2',-1.4,.95],['S1',1.4,-.95],['S2',1.4,.95]]);
  },
  gate: (g,c) => { rect(g,0,0,2.6,2.2,'#1e3a5f'); rect(g,0,0,1.3,.8,'#0b1220'); text(g, Object.keys(GATES)[c.mode || 0], 0, 0, .34, c.out ? '#4ade80' : '#e2e8f0'); pins(g, [['+',.5,-.95],['−',.5,.95],['A',-1.15,-.45],['B',-1.15,.45],['Y',1.15,0]]); },
  seg7: (g,c) => { rect(g,0,0,4.4,3,'#0f172a'); SEGPOS.forEach(([x,z,w,h],i) => rect(g,x,z,w,h,c.lit?.[i] ? '#ff3b3b' : '#3f1d1d')); pins(g, [...SEGS.map((s,i) => [s, i < 4 ? -1.8 : 1.8, -1.05 + (i % 4)*.7]), ['C',1.8,1.05]]); },
  ne555: (g,c) => { rect(g,0,0,3,2.4,'#14532d'); rect(g,0,.1,1.3,.9,'#111'); text(g,'555',0,.1,.42, c.q ? '#4ade80' : '#e2e8f0'); pins(g, PINS555.map(([,t],i) => [t, ...PINXY[i]])); },
};
export const bounds2d = { zener: () => [-.9,-.6,.9,.35], fuse: () => [-.9,-.6,.9,.35], transformer: () => [-1.5,-1.1,1.5,1.1], gate: () => [-1.3,-1.1,1.3,1.1], seg7: () => [-2.2,-1.5,2.2,1.5], ne555: () => [-1.5,-1.2,1.5,1.2] };
