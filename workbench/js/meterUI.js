// Multimeter panel: dial labels, knob, hold/light/probe buttons, fit-to-screen.
import { checkCircuit } from './circuit.js';
import { setHold, isHeld, showLcd } from './lcd.js';
import { drawLeads, updateMeter } from './meter.js';
import { sim, state } from './state.js';
import { setMeterProp } from './meterProp.js';
import { showBox } from './toolbox.js';
import { $, setStatus } from './ui.js';
import { clearSelection } from './workbench.js';

const meter = $('meter');
const positions = [
  ['off','OFF'],['dv2','2V⎓'],['dv20','20V⎓'],['dv750','750⎓'],['dv1000','1000⎓'],
  ['av1000','1000~'],['av750','750~'],['av20','20V~'],['av2','2V~'],
  ['aa10','10A~'],['aa0.2','200m~'],['da0.2','200m⎓'],['da10','10A⎓'],
  ['r200','200Ω'],['r2000','2kΩ'],['beep','🔊'],
];
const labels = [];

function select(k) {
  sim.meterMode = positions[k][0];
  $('needle').style.transform = `rotate(${k * 360 / positions.length}deg)`;
  labels.forEach((b, i) => b.classList.toggle('on', i === k));
  showLcd('', sim.meterMode);
  checkCircuit();
}

// dial labels around the knob, positioned like the single-file version
positions.forEach(([, text], k) => {
  const b = document.createElement('button');
  const a = k * 2 * Math.PI / positions.length;
  b.textContent = text;
  b.className = 'dial-lbl';
  b.style.left = 123 + 108 * Math.sin(a) + 'px';
  b.style.top  = 113 - 99 * Math.cos(a) + 'px';
  b.onclick = () => select(k);
  $('dial').appendChild(b);
  labels.push(b);
});

$('knob').onclick = () => select((positions.findIndex(p => p[0] === sim.meterMode) + 1) % positions.length);
$('holdBtn').onclick = () => setHold(!isHeld());
$('lightBtn').onclick = () => {
  $('lcdScreen').classList.toggle('lit');
  $('lightBtn').classList.toggle('held');
  setMeterProp({ lit: $('lcdScreen').classList.contains('lit') });
};

$('meterBtn').onclick = () => {
  meter.classList.toggle('hidden');
  $('meterBtn').classList.toggle('on', !meter.classList.contains('hidden'));
  showBox(false);
  setTimeout(fitMeter, 0);
};
$('closeMeter').onclick = () => {
  meter.classList.add('hidden');
  $('meterBtn').classList.remove('on');
};

$('probe').onclick = () => {
  clearSelection();
  sim.probes = [];
  drawLeads();
  updateMeter();
  state.selectedPart = 'probe';
  setStatus('Tap a terminal for the RED probe, then one for the BLACK probe.');
};
document.querySelectorAll('[data-jack]').forEach(j => j.onclick = () => $('probe').click());

// Scale the panel so all of it fits inside the stage, below the top bar. Measured in stage space
// (clientWidth/Height and the computed `top` ignore the CSS rotation), not in screen space.
function fitMeter() {
  const m = $('meter'), stage = $('stage');
  m.style.zoom = 1;
  if (m.classList.contains('hidden') || !stage) return;
  const cs = getComputedStyle(m);
  const top = parseFloat(cs.top) || 0, right = parseFloat(cs.right) || 0;
  const ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1;
  const reserve = 26 * ui + 6;                                     // keep clear of the status line
  const byHeight = (stage.clientHeight - reserve) / (top + m.offsetHeight);
  const byWidth = stage.clientWidth / (m.offsetWidth + right + 6);
  m.style.zoom = Math.min(ui, byHeight, byWidth);   // never bigger than the UI scale (1 on normal mobile)
}
addEventListener('resize', fitMeter);
addEventListener('orientationchange', () => setTimeout(fitMeter, 100));
document.addEventListener('rotated-change', () => setTimeout(fitMeter, 0));
setTimeout(fitMeter, 0);

// start in the OFF position
select(0);