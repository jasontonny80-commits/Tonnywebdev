// Ranking, stage 1: finds which parts really work and awards provisional points on this device.
// The server must re-check every build before points count on a leaderboard.
import { MOTOR, SEGS, latch } from './parts/advanced-core.js';
import { links } from './parts/extras.js';
import { solve } from './simulation.js';
import { allNodes, sim, state } from './state.js';
import { setStatus } from './ui.js';

export const WEIGHT = { battery: 2, resistor: 2, diode: 2, cap: 2, dcbulb: 3, acbulb: 3, led: 3, buzzer: 3, socket: 3,
  switch: 4, switch2: 4, button: 4, motor: 4, zener: 4, fuse: 2, transformer: 7, gate: 6, seg7: 6, ne555: 10, pot: 4, ldr: 4, inter: 6, npn: 6, inverter: 7, solar: 7, cc: 7, cu: 7, arduino: 10 };
const TOGGLES = ['switch', 'switch2', 'button', 'inter', 'ne555'];   // flipping a 555 tries its output high and low
const KEY = 'wb-score2';   // new key: clears points earned under the old repeat rule

// One instant of the circuit: how hard each load is driven, and any safety problem
function measure() {
  const of = t => state.placed.filter(c => c.type === t);
  const run = () => [1, -1].map(p => solve(true, null, null, 1000, p));
  of('inverter').forEach(c => c.running = true);
  let PQ = run();
  const across = (V, c, a, b) => V[allNodes.findIndex(n => n.component === c && n.role === a)] - V[allNodes.findIndex(n => n.component === c && n.role === b)];
  of('inverter').forEach(c => c.running = PQ.reduce((t, V) => t + across(V, c, 'plus', 'minus') / 2, 0) > 7);
  PQ = run();
  // let transformers, gates, 555s and motors respond to the solved voltages
  const dc = (c, a, b) => (across(PQ[0], c, a, b) + across(PQ[1], c, a, b)) / 2;
  const ac = (c, a, b) => (across(PQ[0], c, a, b) - across(PQ[1], c, a, b)) / 2;
  for (let k = 0; k < 3; k++) {
    latch(of, dc, ac);
    of('ne555').forEach(c => c.q = !!c.closed && dc(c, 'vcc', 'gnd') >= 4 && dc(c, 'rst', 'gnd') >= 0.7);
    of('motor').forEach(c => { const v = dc(c, 'a', 'b'); c.w = Math.abs(v) > 1 ? (v - Math.sign(v) * MOTOR.R * MOTOR.Tf / MOTOR.K) / MOTOR.K : 0; });
    PQ = run();
  }
  const mean = (c, a, b, f) => PQ.reduce((t, V) => t + f(across(V, c, a, b)) / 2, 0);
  const rms = (c, a = 'a', b = 'b') => Math.sqrt(mean(c, a, b, v => v * v));
  const loads = new Map(), problems = new Set();
  state.placed.forEach(c => {
    let x = null;
    if (c.type === 'led') { x = mean(c, 'anode', 'cathode', v => Math.max(0, v - 2)); if (x < 0.002) x = 0; if (rms(c, 'anode', 'cathode') > 20) problems.add('LED voltage too high'); }
    if (c.type === 'dcbulb') { x = rms(c); if (x > 20) problems.add('DC bulb voltage too high'); if (x < 3.5) x = 0; }
    if (c.type === 'acbulb') { x = rms(c); if (x < 89) x = 0; }
    if (c.type === 'seg7') x = SEGS.filter(s => mean(c, s, 'com', v => v) > 1.9).length;
    if (c.type === 'motor') { x = rms(c); if (x < 1) x = 0; }
    if (c.type === 'buzzer') { x = rms(c); if (x < 3) x = 0; }
    if (c.type === 'socket') { x = c.closed ? rms(c, 'l', 'n') : 0; if (x < 89) x = 0; }
    if (c.type === 'resistor' && mean(c, 'a', 'b', v => v * v) / (c.ohm || 220) > 0.5) problems.add('Resistor overheating');
    if (c.type === 'cap' && mean(c, 'anode', 'cathode', v => v) < -1) problems.add('Capacitor reversed');
    if (c.type === 'battery' && (c.volt || 9) - mean(c, 'plus', 'minus', v => v) > 1) problems.add('Battery overloaded or shorted');
    if (x !== null) loads.set(c, x);
  });
  return { loads, problems };
}
const differs = (a, b) => [...a.loads].some(([c, x]) => b.loads.has(c) && Math.abs(x - b.loads.get(c)) > 0.1 * Math.max(x, b.loads.get(c)));

// Try every switch position (first 6 switches), then flip or remove each part and see if any load changes
export function evaluate() {
  const placed = state.placed, saved = placed.map(c => [c, c.closed, c.on, c.running, c.live, c.out, c.q, c.w]);
  const toggles = placed.filter(c => TOGGLES.includes(c.type)).slice(0, 6);
  const proven = new Set(), problems = new Set();
  try {
    for (let mask = 0; mask < 1 << toggles.length; mask++) {
      toggles.forEach((c, i) => c.closed = !!(mask >> i & 1));
      const base = measure();
      base.problems.forEach(p => problems.add(p));
      if (![...base.loads.values()].some(x => x > 0)) continue;
      base.loads.forEach((x, c) => { if (x > 0) proven.add(c); });
      placed.forEach(c => {
        if (proven.has(c) || !WEIGHT[c.type] || base.loads.has(c)) return;
        let other;
        if (TOGGLES.includes(c.type)) { c.closed = !c.closed; other = measure(); c.closed = !c.closed; }
        else {
          state.placed = placed.filter(p => p !== c);
          try { other = measure(); } finally { state.placed = placed; }
        }
        if (differs(base, other)) proven.add(c);
      });
    }
  } finally {
    state.placed = placed;
    saved.forEach(([c, closed, on, running, live, out, q, w]) => Object.assign(c, { closed, on, running, live, out, q, w }));
  }
  const count = {};
  proven.forEach(c => count[c.type] = Math.min(3, (count[c.type] || 0) + 1));
  const marks = Object.entries(count).reduce((t, [type, n]) => t + WEIGHT[type] * n, 0);
  return { marks, problems: [...problems], print: Object.keys(count).sort().map(t => t + count[t]).join(',') };
}

const levelOf = p => p >= 300 ? 'Master' : p >= 100 ? 'Intermediate' : 'Beginner';
export function getScore() {
  let s = { points: 10, paid: [] };
  try { s = JSON.parse(localStorage.getItem(KEY)) || s; } catch (e) { console.warn(e); }
  return { ...s, level: levelOf(s.points) };
}
// Marks this build shares with an already paid one
const shared = (print, old) => {
  const read = s => Object.fromEntries(s.split(',').map(x => [x.slice(0, -1), +x.slice(-1)]));
  const a = read(print), b = read(old);
  return Object.entries(a).reduce((t, [type, n]) => t + WEIGHT[type] * Math.min(n, b[type] || 0), 0);
};
export function awardView() {
  if (sim.fromSave) return setStatus('Opened from a saved build: no rank points. Clear the board to start from scratch.', 'warn');
  const { marks, problems, print } = evaluate();
  if (problems.length) return setStatus(`No points: ${problems.join(', ')}.`, 'err');
  if (!marks) return;
  const s = getScore();
  // Pay only for what is new compared with the closest build already paid
  const gain = marks - Math.max(0, ...s.paid.map(old => shared(print, old)));
  if (gain <= 0) return setStatus(`Nothing new to score. ${s.points} points (${levelOf(s.points)}).`, 'ok');
  s.points += gain; s.paid.push(print);
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn(e); }
  setStatus(`+${gain} points! Total ${s.points} (${levelOf(s.points)}), pending check.`, 'ok');
}
