// Seven-segment LCD of the multimeter drawing: rebuilt on change, like the
// single-file original. Also mirrors every change onto the 3D meter prop.
import { setMeterProp } from './meterProp.js';
import { $ } from './ui.js';

const SEGS = { '0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg','O':'abcdef','L':'def','-':'g' };

let lcdKey = '', holdOn = false;

export function setHold(on) {
  holdOn = on;
  $('holdBtn').classList.toggle('held', on);
  setMeterProp({ held: on });
}
export const isHeld = () => holdOn;

// text is what the meter would print, e.g. "9.00 V", "12.3 mA", "OL", "- - -"; mode is the dial position
export function showLcd(text, mode) {
  if (holdOn) return;
  let digits = '', unit = '', flag = '';
  if (mode === 'off') text = '';
  const num = /^(-?[\d.]+)\s*(.*)$/.exec(text);
  if (text === '- - -') digits = '---';
  else if (text === 'OL') digits = 'OL';
  else if (text === 'LIVE!') { digits = 'OL'; flag = 'LIVE'; }
  else if (num) {
    digits = num[1]; unit = { k: 'kΩ', 'V~': 'V' }[num[2]] ?? num[2];
    if (text.startsWith('♪')) flag = '♪';
  } else if (text.startsWith('♪')) { digits = '---'; flag = '♪'; }

  const side = mode.slice(0, 2);
  const ind = mode === 'off' ? '' : side === 'dv' || side === 'da' ? 'DC' : side === 'av' || side === 'aa' ? 'AC' : '';
  const key = [digits, unit, flag, ind, mode === 'off'].join('|');
  if (key === lcdKey) return;
  lcdKey = key;

  $('lcdFlag').textContent = mode === 'off' ? '' : flag || 'APO';
  $('lcdUnit').textContent = unit;
  $('lcdMode').textContent = ind;
  $('lcd').replaceChildren(...[...digits].map(ch => {
    const e = document.createElement('div');
    if (ch === '.') e.className = 'decimal';
    else if (ch === '-' && digits !== '---') e.className = 'minus-sign';
    else {
      e.className = 'digit';
      for (const s of ['a','g','d','f','b','e','c']) {
        const sp = document.createElement('span');
        sp.className = 'seg ' + (['a','g','d'].includes(s) ? 'h ' : 'v ') + s + ((SEGS[ch] || '').includes(s) ? '' : ' off');
        e.appendChild(sp);
      }
    }
    return e;
  }));
  // the 3D prop shows exactly what the panel shows
  setMeterProp({ digits, unit, ind, off: mode === 'off', flag: mode === 'off' ? '' : flag || 'APO' });
}