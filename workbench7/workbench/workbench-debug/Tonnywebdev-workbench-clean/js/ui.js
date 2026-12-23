// Tiny DOM helpers: $, el, status line and log.

export const $ = id => document.getElementById(id);

export function el(tag, text, parent, onclick) {
  const e = document.createElement(tag); e.textContent = text; e.onclick = onclick || null; parent.appendChild(e); return e;
}

export function setStatus(msg, cls = '') {
  const el = document.getElementById('status');
  el.innerHTML = msg;
  el.className = cls;
}

export function log(msg, cls = '') {
  const logEl = document.getElementById('log');
  const div = document.createElement('div');
  div.className = cls;
  div.textContent = msg;
  logEl.appendChild(div);
  logEl.scrollTop = logEl.scrollHeight;
}
