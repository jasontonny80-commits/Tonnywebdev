// Small tab on the top bar that hides / shows the bar. The tab itself stays visible.
import { $ } from './ui.js';

// Normally the button is in index.html; build it if an older cached page lacks it.
let btn = $('barToggle');
if (!btn) {
  btn = document.createElement('button');
  btn.id = 'barToggle'; btn.type = 'button'; btn.title = 'Hide top bar';
  btn.setAttribute('aria-expanded', 'true');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>';
  ($('cmds') || $('topbar') || document.body).appendChild(btn);
}

btn.onclick = () => {
  const hidden = document.body.classList.toggle('bar-hidden');
  btn.setAttribute('aria-expanded', String(!hidden));
  btn.title = hidden ? 'Show top bar' : 'Hide top bar';
  // panels positioned under the bar (multimeter, tray, ...) re-fit themselves on resize
  dispatchEvent(new Event('resize'));
};
