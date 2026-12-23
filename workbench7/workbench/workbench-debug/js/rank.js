// Ranking: signed-in users are scored by the server; signed-out users see a provisional score on this device.
import { cloudUser, submitBuild } from './cloud.js';
import { awardView, evaluate } from './score.js';
import { allNodes, sim, state } from './state.js';
import { setStatus } from './ui.js';

export async function scoreView() {
  if (sim.fromSave || !cloudUser()?.username || evaluate().problems.length) return awardView();
  const build = {
    parts: state.placed.map(c => ({ type: c.type, roles: allNodes.filter(n => n.component === c).map(n => n.role),
      volt: c.volt, ohm: c.ohm, closed: c.closed, turn: c.turn, sun: c.sun, sw: c.sw, on: c.on, modes: c.modes, out: c.out })),
    wires: state.wires.map(w => [w.a, w.b].map(n => [state.placed.indexOf(n.component), n.role])),
  };
  try {
    const r = await submitBuild(build);
    if (r.problems?.length) setStatus(`No points: ${r.problems.join(', ')}.`, 'err');
    else if (r.gain) setStatus(`+${r.gain} points! Rank ${r.total}.`, 'ok');
    else setStatus('Nothing new to score.', 'ok');
  } catch (e) {
    console.warn(e);
    setStatus('Could not score online. Open View project again when connected.', 'warn');
  }
}
