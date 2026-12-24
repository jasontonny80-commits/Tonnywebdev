// Project list, saving/restoring builds and the on-screen guide.
import * as THREE from 'three';
import { checkCircuit } from './circuit.js';
import { drawLeads } from './meter.js';
import { leversUpdate } from './parts/extras.js';
import { allNodes, sim, state } from './state.js';
import { $, el, setStatus } from './ui.js';
import { blobToDataURL, canvasToBlob, PICTURE } from './images.js';
import { captureCanvas, flip } from './view.js';
import { placeComponent, solderWire } from './workbench.js';

// ==================== Home, projects and saving ====================
export const PROJECTS = [
  ['First light', ['battery','switch','resistor','led'], 'Battery + → switch → 220Ω → LED → battery −. Close the switch.'],
  ['Parallel lamps', ['battery','dcbulb','dcbulb'], 'Give each bulb its own wires to battery + and −. Remove one: the other stays lit.'],
  ['Staircase light', ['battery','switch2','switch2','dcbulb'], 'Battery + → COM. Join L1–L1 and L2–L2. Second COM → bulb → battery −.'],
  ['Transistor switch', ['battery','npn','button','resistor','led'], 'Battery + → LED → C, E → battery −. Battery + → button → 1kΩ → B.'],
  ['Door bell', ['battery','button','buzzer'], 'Battery + → button → buzzer → battery −. Tap the button.'],
  ['Solar lamp', ['solar','cc','sla','dcbulb'], 'Panel → PV+/PV−. Battery → BAT+/BAT−. Lamp → LD+/LD−. Tap the panel to change the sunlight. Never connect the panel straight to the lamp.'],
  ['Solar with inverter', ['solar','cc','sla','inverter','acbulb'], 'Wire the solar lamp, then connect the inverter to the battery and the AC bulb to L and N.'],
  ['Consumer unit & socket', ['sla','inverter','cu','jbox','socket'], 'Inverter L/N/earth → consumer unit L IN, N IN. Circuit L1 and N bar → joint box → socket L, N and E. Tap the socket to plug in a lamp.'],
  ['Arduino blink', ['battery','arduino','resistor','led'], 'Battery → VIN and GND. D13 → 220Ω → LED → GND. Open Code and Upload.'],
];
export const KEY = 'workbench-projects';
export const newId = () => crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(16).slice(2);
export const writeSaves = saves => localStorage.setItem(KEY, JSON.stringify(saves));
export const readSaves = () => {
  let saves; try { saves = JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  if (saves.some(s => !s.id)) { saves.forEach(s => { s.id ||= newId(); }); try { writeSaves(saves); } catch {} }   // older saves get an id
  return saves;
};
let current = null;

function snapshot() {
  return {
    parts: state.placed.map(c => ({ t: c.kind || c.type, sun: c.sun, sw: c.sw, x: c.group.position.x, z: c.group.position.z, closed: c.closed, turn: c.turn, mode: c.mode, volt: c.volt, ohm: c.ohm,
      uf: c.uf, amp: c.amp, primary: c.primary, secondary: c.secondary, ratio: c.ratio, vz: c.vz,
      color: (m => (Array.isArray(m) ? m[0] : m)?.color?.getHex())((c.dome || c.group.getObjectByProperty('isMesh', true))?.material) })),
    wires: state.wires.map(w => [w.a, w.b].map(n => [state.placed.indexOf(n.component), n.role])),
    code: $('code').value,
  };
}
export function restore(data) {
  $('clearBtn').click(); sim.probes = []; drawLeads();
  sim.fromSave = true;   // saved, shared and community builds earn no rank points
  sim.paint = null; $('alpha').value = 1;
  data.parts.forEach(p => {
    if (p.volt) $('volt').value = p.volt;
    if (p.ohm) $('ohm').value = p.ohm;
    // restore configurable values so placeComponent picks them up
    const pv = {};
    if (p.volt != null) pv.volt = p.volt;
    if (p.ohm != null) pv.ohm = p.ohm;
    if (p.uf != null) pv.uf = p.uf;
    if (p.amp != null) pv.amp = p.amp;
    if (p.primary != null) pv.primary = p.primary;
    if (p.secondary != null) pv.secondary = p.secondary;
    if (p.vz != null) pv.vz = p.vz;
    if (Object.keys(pv).length) state.pendingValues[p.t] = { ...(state.pendingValues[p.t] || {}), ...pv };
    placeComponent(p.t, new THREE.Vector3(p.x, 0, p.z));
    const c = state.placed.at(-1);
    // Some parts use several materials or one without a colour: skip those instead of failing the whole build.
    const mesh = c.dome || c.group.getObjectByProperty('isMesh', true);
    const mat = Array.isArray(mesh?.material) ? mesh.material[0] : mesh?.material;
    if (Number.isFinite(p.color)) { mat?.color?.setHex(p.color); c.light?.color?.setHex(p.color); }
    if (p.sun !== undefined) c.sun = p.sun;
    if (p.mode !== undefined) c.mode = p.mode;
    if (p.sw) { c.sw = p.sw; leversUpdate(c); }
    if (p.turn !== undefined && c.type === 'pot') { c.turn = p.turn; c.pivot.rotation.y = (0.5 - p.turn) * 4.7; }
    if (p.closed && c.type !== 'button') flip([c]);
  });
  data.wires.forEach(([a, b]) => {
    const find = ([i, role]) => allNodes.find(n => n.component === state.placed[i] && n.role === role);
    solderWire(find(a), find(b));
  });
  $('code').value = data.code; sim.sketch = null;
  checkCircuit();
}

export function guide(project) {
  current = project;
  return;   // the on-screen guide banner is retired; the cards carry the steps
  const [name, need, steps] = project;
  $('guide').replaceChildren();
  el('summary', name, $('guide'));
  el('p', `Parts: ${need.join(', ')}. ${steps}`, $('guide'));
  el('button', 'Check my work', $('guide'), () => {
    const left = state.placed.map(c => c.type);
    const missing = need.filter(t => { const i = left.indexOf(t); if (i < 0) return true; left.splice(i, 1); });
    checkCircuit();
    const working = state.placed.some(c => c.lit || c.sounding);
    setStatus(missing.length ? 'Still missing: ' + missing.join(', ') : working ? `🎉 ${name} is working! Save it.` : 'All parts are there. Check wires and switches.', working && !missing.length ? 'ok' : 'warn');
  });
}

$('saveBtn').onclick = async () => {
  if (!state.placed.length) return setStatus('Nothing to save yet.', 'warn');
  let thumb;
  try { const c = captureCanvas(PICTURE.w, PICTURE.h); if (c) thumb = await blobToDataURL(await canvasToBlob(c, PICTURE.maxBytes)); }
  catch (e) { console.warn('No picture for this save:', e); }
  const saves = readSaves(), name = `${current ? current[0] : 'My build'} – ${new Date().toLocaleString()}`;
  saves.unshift({ id: newId(), name, data: snapshot(), thumb });
  try { writeSaves(saves); setStatus('Saved: ' + name, 'ok'); }
  catch {
    delete saves[0].thumb;                                   // device storage is nearly full: keep the build, drop the picture
    try { writeSaves(saves); setStatus('Saved without a picture: ' + name, 'warn'); }
    catch { setStatus('Could not save on this device.', 'err'); }
  }
};
