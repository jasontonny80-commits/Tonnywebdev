// Parts tray, grouped tool box, colour picker and the Stop button.
import { scene } from './core.js';
import { makeGhost } from './ghost.js';
import { allNodes, sim, state } from './state.js';
import { $, log, setStatus } from './ui.js';
import { clearSelection } from './workbench.js';

const tray = $('tray'), toggle = $('toggle'), ui = $('ui');
const partButtons = document.querySelectorAll('#ui button[data-part]');

partButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const same = state.selectedPart === btn.dataset.part;
    clearSelection();
    if (same) return setStatus('Tool put down.');
    state.selectedPart = btn.dataset.part;
    btn.classList.add('active');
    if (btn.dataset.part !== 'wire' && btn.dataset.part !== 'iron') {
      state.ghost = makeGhost(btn.dataset.part);
      scene.add(state.ghost);
    }
    if (btn.dataset.part === 'wire') {
      setStatus('Wire mode: click two nodes on the board to solder them together.', '');
    } else {
      setStatus(`Placing ${btn.dataset.part}. Move mouse over the board and click to place.`, '');
    }
  });
});

$('solderBtn').addEventListener('click', (e) => {
  clearSelection();
  state.selectedPart = 'iron';
  e.currentTarget.classList.add('active');
  setStatus('Iron active: click a node, then another node to solder a wire.', '');
  log('Soldering iron picked up', 'warn');
});

$('clearBtn').addEventListener('click', () => {
  sim.fromSave = false;
  state.placed.forEach(c => scene.remove(c.group));
  state.wires.forEach(w => scene.remove(w.mesh));
  allNodes.forEach(n => scene.remove(n.mesh));
  state.placed = [];
  state.wires = [];
  allNodes.length = 0;
  state.solderFirst = null;
  clearSelection();
  setStatus('Board cleared.', '');
  log('Cleared board', 'warn');
});

export function showBox(show) {
  tray.classList.toggle('open', show);
  tray.inert = !show;
  tray.setAttribute('aria-hidden', String(!show));
  toggle.classList.toggle('on', show);
  toggle.setAttribute('aria-pressed', String(show));
}
toggle.addEventListener('click', () => showBox(!tray.classList.contains('open')));
$('trayClose').addEventListener('click', () => showBox(false));
addEventListener('keydown', e => { if (e.key === 'Escape') showBox(false); });
// close after picking, so the board stays clear
ui.addEventListener('click', e => { if (e.target.closest('button')) showBox(false); });

// ---------- colour dots for new LEDs and bulbs ----------
function setPaint(hex, el) {
  sim.paint = hex;
  sim.bulbColor = hex !== null ? hex : 0xef4444;
  $('colors').querySelectorAll('span').forEach(x => x.classList.toggle('on', x === el));
}
[null, 0xef4444, 0x22c55e, 0x3b82f6, 0xfacc15, 0xffffff, 0x111111].forEach(hex => {
  const dot = document.createElement('span');
  dot.style.background = hex === null ? 'linear-gradient(135deg,#999 45%,#fff 55%)' : '#' + hex.toString(16).padStart(6, '0');
  dot.title = hex === null ? 'Default' : '';
  if (hex === null) dot.className = 'on';
  dot.onclick = () => setPaint(hex, dot);
  $('colors').appendChild(dot);
});
$('colors').insertAdjacentHTML('beforeend',
  '<br><label>Custom <input type="color" id="custom" value="#ff8800"></label> ' +
  '<label>Opacity <input type="range" id="alpha" min="0.2" max="1" step="0.05" value="1"></label>');
$('custom').oninput = e => setPaint(parseInt(e.target.value.slice(1), 16));

// ---------- grouped tool box ----------
const groups = {
  '☀️ Solar':   ['solar','cc','sla'],
  '🏠 Wiring':  ['cu','jbox','socket'],
  '🔋 Power':   ['battery','inverter'],
  '💡 Lights':  ['led','dcbulb','acbulb'],
  '🔀 Switches':['switch','switch2','inter','button','ldr'],
  '🧩 Parts':   ['resistor','diode','cap','pot','motor','node','npn','buzzer'],
  '🟦 Boards':  ['arduino'],
};
const partBtn = p => ui.querySelector(`button[data-part="${p}"]`);
const make = (text, onclick) => {
  const b = document.createElement('button'); b.textContent = text; b.onclick = onclick; ui.appendChild(b); return b;
};
const stay = f => e => { e.stopPropagation(); f(); };
const pages = {}, cats = [];

for (const [name, parts] of Object.entries(groups)) {
  pages[name] = [make('⬅ Back', stay(() => open()))];
  for (const p of parts) {
    const select = p === 'battery' ? $('volt') : p === 'resistor' ? $('ohm') : null;
    if (!select) { pages[name].push(partBtn(p)); ui.appendChild(partBtn(p)); continue; }
    partBtn(p).style.display = 'none';
    [...select.options].forEach(o => pages[name].push(make(
      p === 'battery' ? `🔋 ${o.value}V` : `▭ ${o.value}Ω`,
      () => {
        select.value = o.value;
        clearSelection();
        partBtn(p === 'battery' && o.value === '12' ? 'sla' : p).click();
      }
    )));
    select.parentElement.style.display = 'none';
  }
  cats.push(make(name, stay(() => open(name))));
}
function open(name) {
  Object.values(pages).flat().forEach(b => b.style.display = 'none');
  cats.forEach(b => b.style.display = name ? 'none' : '');
  if (name) pages[name].forEach(b => b.style.display = '');
}
open();

// move the wire/colour/solder/clear controls to the end of the tray
ui.append(partBtn('wire'), $('colors'), ui.querySelector('hr'), $('solderBtn'), $('clearBtn'));

// icon + label spans, matching the single-file look
ui.querySelectorAll('button').forEach(b => {
  const m = /^(\S+)\s+([\s\S]*)$/.exec(b.textContent);
  if (!m) return;
  b.textContent = '';
  b.append(
    Object.assign(document.createElement('span'), { className: 'ico', textContent: m[1] }),
    Object.assign(document.createElement('span'), { className: 'lbl', textContent: m[2] }),
  );
  if (m[2] === 'Back') { b.classList.add('back'); b.querySelector('.ico').textContent = '←'; }
});

// ---------- Stop button ----------
const done = $('done');
done.onclick = () => { clearSelection(); setStatus('Tool put down.'); };
setInterval(() => {
  const tool = state.selectedPart;
  done.classList.toggle('hidden', !tool || tool === 'probe');
  if (tool) done.querySelector('span').textContent = `Stop ${tool}`;
}, 150);