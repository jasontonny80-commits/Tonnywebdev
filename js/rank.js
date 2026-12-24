// Ranking: signed-in users are scored by the server; signed-out users see a provisional score on this device.
import { cloudOffline, cloudState, cloudUser, onCloudChange, submitBuild } from './cloud.js';
import { awardView, evaluate } from './score.js';
import { allNodes, sim, state } from './state.js';
import { setStatus } from './ui.js';

// Builds viewed while offline wait here and are sent when the connection returns
const KEY = 'wb-pending';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const write = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { console.warn(e); return false; } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// A build the server refused (400) would fail forever; anything else is worth another try
const retryable = e => e?.context?.status !== 400;
function keep(build) {
  const list = read(), item = { user: cloudUser().id, build };
  if (!list.some(x => same(x, item)) && !write([...list, item].slice(-20))) return setStatus('No room to keep this build. Score it when online.', 'warn');
  setStatus('Offline: build kept. Points are added when you reconnect.', 'warn');
}

let sending = false;
export async function sendPending() {
  const user = cloudUser();
  if (sending || !user?.username || cloudState() !== 'ready' || !navigator.onLine) return;
  sending = true;
  let gain = 0, total;
  try {
    for (const item of read().filter(x => x.user === user.id)) {
      try { const r = await submitBuild(item.build); if (r.gain) { gain += r.gain; total = r.total; } }
      catch (e) { console.warn(e); if (retryable(e)) break; }
      write(read().filter(x => !same(x, item)));
    }
  } finally { sending = false; }
  if (gain) setStatus(`Offline builds scored: +${gain}. Rank ${total}.`, 'ok');
}
onCloudChange(sendPending);
addEventListener('online', () => setTimeout(sendPending, 2000));
document.addEventListener('visibilitychange', () => { if (!document.hidden) sendPending(); });

export async function scoreView() {
  if (sim.fromSave || !cloudUser()?.username || evaluate().problems.length) return awardView();
  const build = {
    parts: state.placed.map(c => ({ type: c.type, roles: allNodes.filter(n => n.component === c).map(n => n.role),
      mode: c.mode, volt: c.volt, ohm: c.ohm, closed: c.closed, turn: c.turn, sun: c.sun, sw: c.sw, on: c.on, modes: c.modes, out: c.out })),
    wires: state.wires.map(w => [w.a, w.b].map(n => [state.placed.indexOf(n.component), n.role])),
  };
  const { marks } = evaluate();
  if (!marks) return;
  if (cloudOffline()) return keep(build);
  try {
    const r = await submitBuild(build);
    if (r.problems?.length) setStatus(`No points: ${r.problems.join(', ')}.`, 'err');
    else if (r.gain) setStatus(`+${r.gain} points! Rank ${r.total}.`, 'ok');
    else setStatus('Nothing new to score.', 'ok');
    sendPending();
  } catch (e) {
    console.warn(e);
    if (retryable(e)) keep(build); else setStatus('This build could not be scored.', 'warn');
  }
}
