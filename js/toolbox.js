// Parts tray, grouped tool box, colour picker and the Stop button.
import { scene } from './core.js';
import { makeGhost } from './ghost.js';
import { allNodes, sim, state } from './state.js';
import { $, log, setStatus } from './ui.js';
import { clearSelection } from './workbench.js';
import { hasValues, showValuePicker, hide as hidePicker } from './valuePicker.js';

const tray = $('tray'), toggle = $('toggle'), ui = $('ui');
const partButtons = document.querySelectorAll('#ui button[data-part]');

function startPlacing(part) {
  clearSelection();
  state.selectedPart = part;
  const btn = ui.querySelector(`button[data-part="${part}"]`);
  if (btn) btn.classList.add('active');
  // also highlight group-page buttons that share the part
  ui.querySelectorAll(`button[data-icon="${part}"]`).forEach(b => b.classList.add('active'));
  if (part !== 'wire' && part !== 'iron') {
    state.ghost = makeGhost(part);
    scene.add(state.ghost);
  }
  if (part === 'wire') {
    setStatus('Wire mode: click two nodes on the board to solder them together.', '');
  } else {
    setStatus(`Placing ${part}. Move mouse over the board and click to place.`, '');
  }
}

function pickPart(part) {
  const same = state.selectedPart === part;
  clearSelection();
  hidePicker();
  if (same) return setStatus('Tool put down.');

  if (hasValues(part)) {
    showValuePicker(part, (type) => {
      startPlacing(type);
    });
    setStatus(`Choose a value for ${part}, then place it on the board.`, '');
    return;
  }
  startPlacing(part);
}

partButtons.forEach(btn => {
  btn.addEventListener('click', () => pickPart(btn.dataset.part));
});

$('solderBtn').addEventListener('click', (e) => {
  clearSelection();
  hidePicker();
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
  hidePicker();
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
addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    showBox(false);
    hidePicker();
  }
});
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
  '🧩 Parts':   ['resistor','diode','cap','pot','motor','node','npn','buzzer','zener','fuse','transformer'],
  '🧠 Logic':   ['gate','seg7','ne555'],
  '🟦 Boards':  ['arduino'],
};
const partBtn = p => ui.querySelector(`button[data-part="${p}"]`);
const make = (text, onclick, icon) => {
  const b = document.createElement('button'); b.textContent = text; b.onclick = onclick; b.dataset.icon = icon || ''; ui.appendChild(b); return b;
};
const stay = f => e => { e.stopPropagation(); f(); };
const pages = {}, cats = [];
const GROUP_ICON = { '☀️ Solar': 'solar', '🏠 Wiring': 'cu', '🔋 Power': 'battery', '💡 Lights': 'lamp', '🔀 Switches': 'switch', '🧩 Parts': 'resistor', '🟦 Boards': 'arduino', '🧠 Logic': 'gate' };
const TRAY = 'transformer pot npn jbox node button ldr socket arduino dcbulb acbulb ne555 gate seg7 led fuse inter wire iron diode zener cap solar cc battery cu lamp resistor motor buzzer switch switch2 inverter clear'.split(' ');
const ALIAS = { sla: 'battery', solderBtn: 'iron', clearBtn: 'clear' };

for (const [name, parts] of Object.entries(groups)) {
  pages[name] = [make('⬅ Back', stay(() => open()))];
  for (const p of parts) {
    // hide the original battery/resistor selects; values come from the picker
    if (p === 'battery' || p === 'resistor') {
      const select = p === 'battery' ? $('volt') : $('ohm');
      if (select && select.parentElement) select.parentElement.style.display = 'none';
    }
    pages[name].push(partBtn(p));
    ui.appendChild(partBtn(p));
  }
  cats.push(make(name, stay(() => open(name)), GROUP_ICON[name]));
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
  const key = b.dataset.icon || b.dataset.part || b.id, icon = ALIAS[key] || key;
  if (m[2] !== 'Back' && TRAY.includes(icon)) {
    b.classList.add('pic');                 // picture fills the button, name sits on top
    b.querySelector('.ico').replaceChildren(
      Object.assign(new Image(), { src: `images/tray/${icon}.png`, alt: '', draggable: false }));
  }
  if (m[2] === 'Back') { b.classList.add('back'); b.querySelector('.ico').textContent = '←'; }
});

// ---------- Stop button ----------
const done = $('done');
done.onclick = () => { clearSelection(); hidePicker(); setStatus('Tool put down.'); };
setInterval(() => {
  const tool = state.selectedPart;
  done.classList.toggle('hidden', !tool || tool === 'probe');
  if (tool) done.querySelector('span').textContent = `Stop ${tool}`;
}, 150);
