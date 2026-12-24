// Value selector panel for parts that have configurable ratings
// (battery volts, resistor ohms, capacitor µF, fuse amps, transformer turns, …).

import { state } from './state.js';
import { $, setStatus } from './ui.js';

/** @typedef {{ key: string, label: string, type: 'choice'|'slider'|'pair', options?: number[], unit?: string, min?: number, max?: number, step?: number, default: any, format?: (v:any)=>string }} Field */

/** @type {Record<string, { title: string, fields: Field[] }>} */
export const VALUE_DEFS = {
  battery: {
    title: 'Battery voltage',
    fields: [{
      key: 'volt', label: 'Voltage', type: 'choice',
      options: [1.5, 3, 6, 9, 12], unit: 'V', default: 9,
      format: v => `${v} V`,
    }],
  },
  resistor: {
    title: 'Resistor value',
    fields: [{
      key: 'ohm', label: 'Resistance', type: 'choice',
      options: [10, 47, 100, 220, 470, 1000, 2200, 4700, 10000, 100000],
      unit: 'Ω', default: 220,
      format: v => v >= 1000 ? `${v / 1000} kΩ` : `${v} Ω`,
    }],
  },
  cap: {
    title: 'Capacitor value',
    fields: [{
      key: 'uf', label: 'Capacitance', type: 'choice',
      options: [10, 47, 100, 220, 470, 1000, 2200, 4700, 10000],
      unit: 'µF', default: 4700,
      format: v => v >= 1000 ? `${v / 1000} mF` : `${v} µF`,
    }],
  },
  fuse: {
    title: 'Fuse rating',
    fields: [{
      key: 'amp', label: 'Current rating', type: 'choice',
      options: [0.5, 1, 2, 3, 5, 10], unit: 'A', default: 0.5,
      format: v => `${v} A`,
    }],
  },
  transformer: {
    title: 'Transformer turns',
    fields: [
      {
        key: 'primary', label: 'Primary turns', type: 'slider',
        min: 10, max: 200, step: 1, default: 100,
        format: v => `${v} turns`,
      },
      {
        key: 'secondary', label: 'Secondary turns', type: 'slider',
        min: 10, max: 200, step: 1, default: 20,
        format: v => `${v} turns`,
      },
    ],
  },
  pot: {
    title: 'Potentiometer',
    fields: [{
      key: 'ohm', label: 'Total resistance', type: 'choice',
      options: [1000, 5000, 10000, 50000, 100000],
      unit: 'Ω', default: 10000,
      format: v => v >= 1000 ? `${v / 1000} kΩ` : `${v} Ω`,
    }],
  },
  zener: {
    title: 'Zener diode',
    fields: [{
      key: 'vz', label: 'Zener voltage', type: 'choice',
      options: [3.3, 5.1, 6.2, 9.1, 12, 15],
      unit: 'V', default: 5.1,
      format: v => `${v} V`,
    }],
  },
};

// Hold chosen values until the part is placed
state.pendingValues = state.pendingValues || {};

let panel = null;
let currentPart = null;
let onConfirm = null;
let draft = {};

function ensurePanel() {
  if (panel) return panel;
  panel = document.createElement('div');
  panel.id = 'valuePicker';
  panel.className = 'value-picker hidden';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.innerHTML = `
    <div class="vp-card">
      <div class="vp-head">
        <b id="vpTitle">Select value</b>
        <button type="button" class="vp-close" id="vpClose" aria-label="Close">×</button>
      </div>
      <div class="vp-body" id="vpBody"></div>
      <div class="vp-foot">
        <button type="button" class="vp-cancel" id="vpCancel">Cancel</button>
        <button type="button" class="vp-ok" id="vpOk">Place part</button>
      </div>
    </div>`;
  ($('stage') || document.body).appendChild(panel);   // inside the stage, so it rotates with the bench
  panel.querySelector('#vpClose').onclick = hide;
  panel.querySelector('#vpCancel').onclick = hide;
  panel.querySelector('#vpOk').onclick = () => {
    if (!currentPart) return;
    state.pendingValues[currentPart] = { ...draft };
    // keep legacy selects in sync
    if (currentPart === 'battery' && $('volt')) $('volt').value = String(draft.volt);
    if (currentPart === 'resistor' && $('ohm')) $('ohm').value = String(draft.ohm);
    const part = currentPart, confirm = onConfirm, values = { ...draft };
    hide();                                 // clears currentPart / onConfirm, so keep copies
    if (typeof confirm === 'function') confirm(part, values);
  };
  panel.addEventListener('click', e => { if (e.target === panel) hide(); });
  return panel;
}

function fieldHtml(f, val) {
  if (f.type === 'choice') {
    const opts = f.options.map(o => {
      const selected = o === val ? ' selected' : '';
      const label = f.format ? f.format(o) : `${o}${f.unit ? ' ' + f.unit : ''}`;
      return `<button type="button" class="vp-chip${selected}" data-key="${f.key}" data-val="${o}">${label}</button>`;
    }).join('');
    return `<div class="vp-field" data-key="${f.key}">
      <div class="vp-label">${f.label}</div>
      <div class="vp-chips">${opts}</div>
    </div>`;
  }
  if (f.type === 'slider') {
    const shown = f.format ? f.format(val) : `${val}${f.unit ? ' ' + f.unit : ''}`;
    return `<div class="vp-field" data-key="${f.key}">
      <div class="vp-label">${f.label} <span class="vp-val" id="vpVal_${f.key}">${shown}</span></div>
      <input type="range" class="vp-slider" data-key="${f.key}"
        min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${val}">
      <div class="vp-range"><span>${f.min}</span><span>${f.max}</span></div>
    </div>`;
  }
  return '';
}

function bindBody(def) {
  const body = panel.querySelector('#vpBody');
  body.querySelectorAll('.vp-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.key;
      const val = Number(btn.dataset.val);
      draft[key] = val;
      body.querySelectorAll(`.vp-chip[data-key="${key}"]`).forEach(b => b.classList.toggle('selected', b === btn));
      updateRatioHint(def);
    });
  });
  body.querySelectorAll('.vp-slider').forEach(sl => {
    sl.addEventListener('input', () => {
      const key = sl.dataset.key;
      const f = def.fields.find(x => x.key === key);
      const val = Number(sl.value);
      draft[key] = val;
      const el = panel.querySelector(`#vpVal_${key}`);
      if (el && f) el.textContent = f.format ? f.format(val) : String(val);
      updateRatioHint(def);
    });
  });
}

function updateRatioHint(def) {
  if (!def.fields.some(f => f.key === 'primary')) return;
  let hint = panel.querySelector('#vpRatioHint');
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'vpRatioHint';
    hint.className = 'vp-hint';
    panel.querySelector('#vpBody').appendChild(hint);
  }
  const p = draft.primary || 100, s = draft.secondary || 20;
  const ratio = (s / p).toFixed(3);
  const dir = s >= p ? 'step-up' : 'step-down';
  hint.textContent = `Ratio N = Ns/Np = ${ratio} (${dir}) · e.g. 230 V → ${(230 * s / p).toFixed(1)} V`;
}

/**
 * Show the value picker for a part type.
 * @param {string} partType
 * @param {(type: string, values: object) => void} confirmCb called after user confirms
 * @returns {boolean} true if a picker was shown
 */
export function showValuePicker(partType, confirmCb) {
  const def = VALUE_DEFS[partType];
  if (!def) return false;
  ensurePanel();
  currentPart = partType;
  onConfirm = confirmCb;
  // seed draft from previous choice or defaults
  const prev = state.pendingValues[partType] || {};
  draft = {};
  def.fields.forEach(f => {
    draft[f.key] = prev[f.key] != null ? prev[f.key] : f.default;
  });
  panel.querySelector('#vpTitle').textContent = def.title;
  const body = panel.querySelector('#vpBody');
  body.innerHTML = def.fields.map(f => fieldHtml(f, draft[f.key])).join('');
  bindBody(def);
  updateRatioHint(def);
  panel.classList.remove('hidden');
  return true;
}

export function hide() {
  if (panel) panel.classList.add('hidden');
  currentPart = null;
  onConfirm = null;
}

/** Read the pending value for a part, falling back to defaults / legacy selects. */
export function getPending(partType) {
  const def = VALUE_DEFS[partType];
  const prev = state.pendingValues[partType] || {};
  const out = {};
  if (!def) return out;
  def.fields.forEach(f => {
    if (prev[f.key] != null) out[f.key] = prev[f.key];
    else if (partType === 'battery' && f.key === 'volt' && $('volt')) out.volt = +$('volt').value;
    else if (partType === 'resistor' && f.key === 'ohm' && $('ohm')) out.ohm = +$('ohm').value;
    else out[f.key] = f.default;
  });
  return out;
}

export function hasValues(partType) {
  return !!VALUE_DEFS[partType];
}
