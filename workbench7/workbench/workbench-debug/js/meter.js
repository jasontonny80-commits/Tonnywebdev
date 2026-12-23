// Multimeter reading, LCD update, probe leads and the 3D meter prop.
import * as THREE from 'three';
import { scene } from './core.js';
import { solve } from './simulation.js';
import { showLcd } from './lcd.js';
import { jackWorld, setMeterProp } from './meterProp.js';
import { allNodes, sim } from './state.js';

const DIAL_INDEX = {
  off: 0, dv2: 1, dv20: 2, dv750: 3, dv1000: 4, av1000: 5, av750: 6, av20: 7, av2: 8,
  aa10: 9, 'aa0.2': 10, 'da0.2': 11, da10: 12, r200: 13, r2000: 14, beep: 15,
};

export function updateMeter() {
  let text = sim.meterMode === 'off' ? '' : '- - -', beep = false;
  if (sim.meterMode !== 'off' && sim.probes.length === 2) {
    const i = allNodes.indexOf(sim.probes[0]), j = allNodes.indexOf(sim.probes[1]);
    const dc = sim.volts[i] - sim.volts[j] || 0, ac = Math.abs(sim.acVolts[i] - sim.acVolts[j]) || 0;
    const kind = sim.meterMode.slice(0, 2), max = Number(sim.meterMode.slice(2));
    const fmt = (x, unit) => Math.abs(x) > max ? 'OL' : x.toFixed(max <= 2 ? 3 : max <= 20 ? 2 : 0) + unit;
    if (kind === 'dv') text = fmt(dc, ' V');
    else if (kind === 'av') text = fmt(ac, ' V~');
    else if (kind === 'da' || kind === 'aa') {
      const amps = (kind === 'da' ? dc : ac) / 0.1;
      text = Math.abs(amps) > max ? 'OL' : max < 1 ? (amps * 1000).toFixed(1) + ' mA' : amps.toFixed(2) + ' A';
    } else if (Math.abs(dc) > 0.01 || ac > 0.01) text = 'LIVE!';
    else {
      const V = solve(false, sim.probes[0], sim.probes[1]), ohms = Math.abs(V[i] - V[j]);
      if (sim.meterMode === 'beep') { beep = ohms < 30; text = beep ? '♪ ' + ohms.toFixed(1) : 'OL'; }
      else text = ohms > max ? 'OL' : max > 200 ? (ohms / 1000).toFixed(3) + ' k' : ohms.toFixed(1) + ' Ω';
    }
  }
  showLcd(text, sim.meterMode);
  // the bench prop mirrors the panel's dial; the LCD is mirrored from showLcd()
  setMeterProp({ k: DIAL_INDEX[sim.meterMode] ?? 0 });

  if (beep && !updateMeter.beeping) {
    sim.audio = sim.audio || new AudioContext();
    const o = sim.audio.createOscillator(), g = sim.audio.createGain();
    o.frequency.value = 2000; g.gain.value = 0.05;
    o.connect(g).connect(sim.audio.destination);
    o.start(); o.stop(sim.audio.currentTime + 0.2);
  }
  updateMeter.beeping = beep;
}

export function drawLeads() {
  sim.leads.forEach(m => scene.remove(m));
  sim.leads = sim.probes.map((node, i) => {
    // leads plug into the red (VΩmA) and black (COM) jacks drawn on the 3D meter
    const from = jackWorld(i);
    const mid = from.clone().lerp(node.pos, 0.5).setY(2.5);
    const curve = new THREE.QuadraticBezierCurve3(from, mid, node.pos.clone());
    const m = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 40, 0.05, 8),
      new THREE.MeshStandardMaterial({ color: i ? 0x111111 : 0xd62828 })
    );
    scene.add(m);
    return m;
  });
  setMeterProp({ red: sim.probes.length > 0, black: sim.probes.length > 1 });
  document.querySelector('[data-jack="red"]')?.classList.toggle('red', sim.probes.length > 0);
  document.querySelector('[data-jack="black"]')?.classList.toggle('black', sim.probes.length > 1);
}