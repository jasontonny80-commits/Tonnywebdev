// First-run tutorial: a floating hint in the middle of the screen that asks for one action at a time
// and disappears when the person does it. Gestures pass straight through the hint to the scene.
import { camera, controls, renderer } from './core.js';
import { state } from './state.js';
import { $ } from './ui.js';
import { clearSelection } from './workbench.js';

const KEY = 'wb_tutorial_done_v1';
const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const remember = () => { try { localStorage.setItem(KEY, '1'); } catch {} };

const wrap = document.createElement('div');
wrap.id = 'tutorial'; wrap.className = 'hidden';
wrap.innerHTML = '<div class="tut-card" role="status" aria-live="polite">' +
  '<div class="tut-hand"></div><div class="tut-text"></div>' +
  '<div class="tut-row"><span class="tut-dots"></span><button type="button" class="tut-next hidden"></button><button type="button" class="tut-skip">Skip</button></div></div>';
($('stage') || document.body).appendChild(wrap);
const card = wrap.querySelector('.tut-card'), hand = wrap.querySelector('.tut-hand'), text = wrap.querySelector('.tut-text');
const dots = wrap.querySelector('.tut-dots'), nextBtn = wrap.querySelector('.tut-next'), skipBtn = wrap.querySelector('.tut-skip');

const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// Each step: what to say, an animation for the hand, where to put the hint, what to highlight,
// and init() which returns a function that says true once the person has done it.
// The flat 2D view cannot rotate or tilt, so it teaches moving and zooming instead.
const MOVE_2D = { text: 'Drag to move the board. Pinch with two fingers to zoom in and out.', anim: 'swipe-x', hl: null,
  init() { const t = controls.target.clone(), d = camera.position.distanceTo(controls.target); return () => controls.target.distanceTo(t) > 1 || Math.abs(camera.position.distanceTo(controls.target) - d) > d * 0.15; } };
const STEPS = [
  { get text() { return renderer.is2D ? MOVE_2D.text : 'Drag left or right to rotate the scene.'; }, anim: 'swipe-x', hl: null,
    init() { if (renderer.is2D) return MOVE_2D.init(); const a = controls.getAzimuthalAngle(); return () => turn(controls.getAzimuthalAngle(), a) > 0.35; } },
  { text: 'Now drag up or down to tilt the view and move up and down the scene.', anim: 'swipe-y', hl: null,
    init() { if (renderer.is2D) return false; const p = controls.getPolarAngle(); return () => Math.abs(controls.getPolarAngle() - p) > 0.12; } },
  { text: 'Press and drag the joystick to walk across the table.', anim: 'swipe-joy', hl: 'joy',
    init() { const t = controls.target.clone(); return () => controls.target.distanceTo(t) > 1.2; } },
  { text: 'The top bar holds your tools: Save, Parts, Multimeter, Code and View project. Slide it sideways to see them all, or use the arrow at its end to hide it.',
    anim: 'tap', hl: 'cmds', button: 'Got it', init() { return null; } },
  { text: 'Tap Parts to open the parts tray.', anim: 'tap', hl: 'toggle',
    init() { if (document.body.classList.contains('bar-hidden')) $('barToggle')?.click(); return () => $('tray').classList.contains('open'); } },
  { text: 'Pick a category, then tap a part to pick it up.', anim: 'tap', pos: 'low', hl: null,
    init() { return () => !!state.selectedPart; } },
  { text: 'Tap an empty spot on the board to place it.', anim: 'tap', pos: 'high', hl: null,
    init() { const n = state.placed.length; return () => state.placed.length > n; } },
  { text: 'To remove something, press and hold your finger on it until it disappears.', anim: 'hold', pos: 'high', hl: null,
    init() {
      clearSelection();                       // put the tool down so a tap does not place another part
      const n = state.placed.length;
      return n ? () => state.placed.length < n : false;   // false = nothing to remove, skip this step
    } },
  { text: 'You are ready. Place parts, solder wires between their terminals, then tap View project to try your circuit. Tap the ? button any time to see this again.',
    anim: 'done', button: 'Start building', init() { return null; } },
];

let idx = -1, timer = 0, token = 0, active = false, litEl = null;

function light(id) {
  litEl?.classList.remove('tut-hl'); litEl = id ? $(id) : null; litEl?.classList.add('tut-hl');
}
function stop() {
  clearInterval(timer); timer = 0; token++; active = false; idx = -1;
  light(null); wrap.classList.add('hidden');
}
function finish() { remember(); stop(); }

function show(i) {
  clearInterval(timer);
  idx = i;
  const s = STEPS[i], mine = ++token;
  const test = s.init();
  if (test === false) return show(i + 1);                 // nothing to do for this step
  light(s.hl);
  text.textContent = s.text;
  card.className = 'tut-card' + (s.pos ? ' ' + s.pos : '');
  hand.className = 'tut-hand ' + s.anim;
  hand.textContent = s.anim === 'done' ? '✔' : '👆';
  dots.innerHTML = STEPS.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'was' : ''}"></i>`).join('');
  nextBtn.classList.toggle('hidden', !s.button);
  nextBtn.textContent = s.button || '';
  skipBtn.classList.toggle('hidden', i === STEPS.length - 1);
  wrap.classList.remove('hidden');
  if (test) timer = setInterval(() => {
    if (mine !== token) return;
    if (test()) {
      clearInterval(timer);
      card.classList.add('ok'); hand.textContent = '✔'; text.textContent = 'Nice!';
      nextBtn.classList.add('hidden');
      setTimeout(() => { if (mine === token) next(); }, 750);
    }
  }, 120);
}
function next() { return idx + 1 >= STEPS.length ? finish() : show(idx + 1); }

nextBtn.onclick = () => (idx >= STEPS.length - 1 ? finish() : next());
skipBtn.onclick = finish;

// hide the hint while the home pages are on screen (the person went back to the menu)
setInterval(() => { if (active) wrap.classList.toggle('hidden', !$('home').classList.contains('hidden')); }, 200);

export function startTutorial() {
  stop(); active = true;
  if (document.body.classList.contains('bar-hidden')) $('barToggle')?.click();
  show(0);
}
window.WBTutorial = startTutorial;

// New people see it the first time a board opens; the ? button replays it.
document.addEventListener('board-opened', () => {
  if (seen() || active) return;
  setTimeout(() => { if ($('home').classList.contains('hidden') && !seen() && !active) startTutorial(); }, 1300);
});
$('helpBtn')?.addEventListener('click', startTutorial);
