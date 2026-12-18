// Arduino sketch compiler, runtime and code editor.
import { allNodes, sim, state, termOf } from './state.js';

export const PWM = [3,5,6,9,10,11];

export function resetBoard(b) { b.modes = {}; b.out = {}; b.run = null; b.wake = 0; }

// Turns a small subset of Arduino C++ into a JavaScript generator
function compile(src) {
  let js = src.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
  const names = [...js.matchAll(/\bvoid\s+(\w+)\s*\(\s*\)/g)].map(m => m[1]);
  if (!names.includes('setup') || !names.includes('loop')) throw Error('You need void setup() and void loop().');
  js = js.replace(/\bvoid\s+(\w+)\s*\(\s*\)/g, 'function* $1()')
    .replace(/\b(?:const\s+)?(?:unsigned\s+)?(?:int|long|float|bool|boolean|byte)\s+(?=\w)/g, 'let ')
    .replace(/\bdelay\s*\(/g, 'yield (');
  names.forEach(n => js = js.replace(new RegExp(`(?<!function\\* )\\b${n}\\s*\\(\\s*\\)`, 'g'), `yield* ${n}()`));
  const loops = (js.match(/\b(for|while|do)\b/g) || []).length;
  let braced = 0;
  js = js.replace(/\b((?:for|while)\s*\(.*\))\s*\{/g, (m, head) => { braced++; return head + ' { yield 0;'; });
  if (loops !== braced) throw Error('Put { } after every for and while. do-while is not supported.');
  return new Function('pinMode','digitalWrite','digitalRead','millis','HIGH','LOW','OUTPUT','INPUT','INPUT_PULLUP','analogWrite','analogRead','Serial','map','A0',
    js + '\nreturn function*(){ yield* setup(); while (true) { yield* loop(); yield 0; } };');
}

function serial(text) {
  const out = document.getElementById('serial');
  out.textContent = (out.textContent + text).slice(-600);
  out.scrollTop = out.scrollHeight;
}

export function runBoards() {
  const now = performance.now();
  state.placed.filter(b => b.type === 'arduino').forEach(b => {
    const v = role => sim.volts[allNodes.indexOf(termOf(b, role))] || 0;
    b.on = v('vin') - v('gnd') > 6.5;
    b.setLeds?.(b.on, b.on && b.out?.[13] > 0);
    if (!b.on) return resetBoard(b);
    if (!sim.sketch) return;
    const pin = p => { if (!(p >= 2 && p <= 13)) throw Error('Use pins 2 to 13.'); return p; };
    try {
      b.run ||= sim.sketch(
        (p, m) => b.modes[pin(p)] = m,
        (p, x) => b.out[pin(p)] = x,
        p => v('d' + pin(p)) - v('gnd') > 2.5 ? 1 : 0,
        () => Math.round(performance.now()), 1, 0, 'OUTPUT', 'INPUT', 'INPUT_PULLUP',
        (p, x) => { if (!PWM.includes(p)) throw Error('analogWrite needs a ~ pin: 3, 5, 6, 9, 10 or 11.'); b.out[p] = Math.max(0, Math.min(255, x)) / 255; },
        p => { if (p !== 14) throw Error('analogRead works on A0.'); return Math.max(0, Math.min(1023, Math.round((v('a0') - v('gnd')) / 5 * 1023))); },
        { begin() {}, print: x => serial(String(x)), println: (x = '') => serial(x + '\n') },
        (x, a, b2, c, d) => Math.trunc((x-a) * (d-c) / (b2-a) + c), 14)();
      for (let i = 0; i < 50 && now >= b.wake; i++) {
        const wait = b.run.next().value;
        if (wait > 0) b.wake = now + wait;
      }
    } catch (e) { sim.sketch = null; document.getElementById('msg').textContent = e.message; }
  });
}

document.getElementById('codeBtn').onclick = () => document.getElementById('editor').classList.toggle('hidden');
document.getElementById('upload').onclick = () => {
  const msg = document.getElementById('msg');
  state.placed.filter(b => b.type === 'arduino').forEach(resetBoard);
  document.getElementById('serial').textContent = '';
  try {
    sim.sketch = compile(document.getElementById('code').value);
    sim.sketch(...Array(14))();   // check it builds
    msg.textContent = 'Uploaded. Power VIN and GND to run.';
  } catch (e) { sim.sketch = null; msg.textContent = 'Error: ' + e.message; }
};
