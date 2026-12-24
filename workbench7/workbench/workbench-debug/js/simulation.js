// Circuit solver (nodal analysis), simulation step and wire colouring.
import { runBoards } from './arduino.js';
import { leversUpdate, links } from './parts/extras.js';
import { MOTOR, RATIOS, settle, stamp } from './parts/advanced-core.js';
import { spinMotor, update } from './parts/advanced.js';
import { allNodes, sim, state, termOf } from './state.js';
import { setStatus } from './ui.js';

export function simulate(dt) {
  runBoards();
  // Solve each slice of the PWM cycle, then take the weighted average
  const duties = state.placed.filter(b => b.type === 'arduino').flatMap(b => Object.values(b.out || {})).filter(d => d > 0 && d < 1);
  const cuts = [...new Set([0, ...duties, 1])].sort((a,b) => a-b);
  const slices = cuts.slice(0,-1).map((t,k) => {
    sim.pwmT = t;
    return { w: cuts[k+1] - t, P: solve(true, null, null, dt, 1), Q: solve(true, null, null, dt, -1) };
  });
  sim.pwmT = 0;
  const mix = f => allNodes.map((_,i) => slices.reduce((t,x) => t + x.w * f(x.P[i], x.Q[i]), 0));
  sim.volts = mix((p,q) => (p+q)/2);     // DC part
  sim.acVolts = mix((p,q) => (p-q)/2);   // AC part
  const across = (V, c, a, b) => V[allNodes.indexOf(termOf(c,a))] - V[allNodes.indexOf(termOf(c,b))];
  const of = t => state.placed.filter(c => c.type === t);
  update(of, across, sim, dt);
  of('npn').forEach(c => { c.ring.visible = !!c.on; });     // ring lights while the transistor conducts
  let short = of('battery').some(b => (b.volt || 9) - across(sim.volts,b,'plus','minus') > 1);
  of('inverter').forEach(c => {
    if (c.running && 230 - Math.abs(across(sim.acVolts,c,'l','n')) > 100) short = true;
    c.running = across(sim.volts,c,'plus','minus') > 7;
    if (c.led) c.led.material.emissiveIntensity = c.running ? 5 : 0;
  });
  if (short) of('cu').forEach(c => { c.sw[1] = c.sw[2] = false; leversUpdate(c); });
  of('cc').forEach(c => {
    const vb = across(sim.volts,c,'cathode','bm');
    c.loadOn = vb > (c.loadOn === false ? 11.5 : 10.5);
    c.model.show(Math.abs(vb) < 0.3 ? '--.-' : vb.toFixed(1), !!c.on && across(sim.volts,c,'anode','cathode') > 0.3);
  });
  of('jbox').forEach(c => c.model.terminals.forEach(t => {
    const node = allNodes.find(n => n.component === c && n.role === t.td.id);
    t.ledMat.color.setHex(state.wires.some(w => w.a === node || w.b === node) ? t.td.accent : 0x222222);
  }));
  of('socket').forEach(c => {
    const level = Math.min(1, (across(sim.acVolts,c,'l','n') / 230) ** 2);
    c.lit = c.closed && level > 0.15; c.glow.material.emissiveIntensity = c.lit ? level * 5 : 0;
  });
  let lit = of('socket').filter(c => c.lit).length, spinning = 0, over = false;
  const speeds = [];
  const show = (c, level) => { setLED(c, !short && level > 0.15, level * 0.02); if (c.lit) lit++; };
  of('led').forEach(l => {
    const high = Math.abs(across(sim.acVolts,l,'anode','cathode')) > 20; over ||= high;
    const amps = slices.reduce((t,x) => t + x.w * [x.P,x.Q].reduce((u,V) => u + Math.max(0, across(V,l,'anode','cathode') - 2) / 20, 0), 0);
    setLED(l, !short && !high && amps > 0.0001, amps); if (l.lit) lit++;
  });
  of('dcbulb').forEach(c => {
    const rms = Math.sqrt(slices.reduce((t,x) => t + x.w * (across(x.P,c,'a','b')**2 + across(x.Q,c,'a','b')**2) / 2, 0));
    if (rms > 20) over = true;
    show(c, rms > 20 ? 0 : Math.min(1, (rms/9)**2));
  });
  of('acbulb').forEach(c => show(c, Math.min(1, (across(sim.acVolts,c,'a','b')/230)**2)));
  of('motor').forEach(m => {
    const dcV = short ? 0 : across(sim.volts,m,'a','b'), acV = Math.abs(across(sim.acVolts,m,'a','b'));
    const w = spinMotor(m, dcV, Math.min(dt, 0.05));
    m.fan.rotation.y += w / 50 * Math.min(dt, 0.05);   // drawn 50x slower than real
    if (!short && acV > 1) { m.fan.rotation.y += Math.sin(performance.now() / 15) * 0.02; over ||= acV > 20; }
    if (Math.abs(w) > 5) { spinning++; speeds.push(Math.round(Math.abs(w) * 9.549 / 100) * 100 + ' rpm'); }
  });
  of('buzzer').forEach(c => {
    c.sounding = !short && across(sim.volts,c,'a','b') > 3;
    if (c.sounding && performance.now() - (c.beeped || 0) > 400) {
      c.beeped = performance.now(); sim.audio ||= new AudioContext();
      const o = sim.audio.createOscillator(), g = sim.audio.createGain();
      o.frequency.value = 900; g.gain.value = 0.04; o.connect(g).connect(sim.audio.destination);
      o.start(); o.stop(sim.audio.currentTime + 0.25);
    }
  });
  of('cap').forEach(c => c.v = across(sim.volts,c,'anode','cathode'));
  const key = [short, over, lit, spinning, speeds].join();
  if (key === sim.lastState) return;
  sim.lastState = key;
  if (short) setStatus('⚠️ Short circuit!', 'err');
  else if (over) setStatus('⚠️ 230V AC is too high for an LED, DC bulb or DC motor.', 'err');
  else if (lit || spinning) setStatus(`✅ Working: ${lit} light(s) on, ${spinning} motor(s) turning${speeds.length ? ' at ' + speeds.join(', ') : ''}.`, 'ok');
  else setStatus('Nothing is powered. Check the loop, switches and part type.', 'warn');
}
export function colorWires() {
  const spread = (side, roles, extra = []) => {
    const seen = new Set([...extra, ...allNodes.filter(n => roles.includes(n.component.type + '.' + n.role))]);
    const join = (a, b) => { if (seen.has(a) && !seen.has(b) && !side.has(b)) return seen.add(b); };
    let grew = true;
    while (grew) {
      grew = false;
      state.wires.forEach(w => { if (join(w.a, w.b) || join(w.b, w.a)) grew = true; });
      state.placed.filter(c => /switch|inter|button|fuse/.test(c.type) && c.type !== 'inverter').forEach(c => {
        const t = allNodes.filter(n => n.component === c);
        t.forEach(a => t.forEach(b => { if (join(a, b)) grew = true; }));
      });
      state.placed.filter(c => c.type === 'cu' || c.type === 'jbox' || c.type === 'arduino').forEach(c => links(c).forEach(([a, b]) => {
        const A = allNodes.find(n => n.component === c && n.role === a), B = allNodes.find(n => n.component === c && n.role === b);
        if (join(A, B)) grew = true; if (join(B, A)) grew = true;
      }));
    }
    return seen;
  };
  // Diode bridge outputs: a net joining 2+ cathodes is DC positive, 2+ anodes is DC negative
  const bridge = { anode: [], cathode: [] };
  state.placed.filter(c => c.type === 'diode').forEach(d => allNodes.filter(n => n.component === d).forEach(n => {
    const net = [...spread(new Set(), [], [n])], count = r => net.filter(x => x.component.type === 'diode' && x.role === r).length;
    if (count('cathode') > 1 && !count('anode')) bridge.cathode.push(n);
    if (count('anode') > 1 && !count('cathode')) bridge.anode.push(n);
  }));
  const neg = spread(new Set(), ['battery.minus','arduino.gnd','inverter.n','solar.minus','cc.pvm','cc.bm','cc.lm'], bridge.anode);
  const pos = spread(new Set(), ['battery.plus','arduino.v5','inverter.l','solar.plus','cc.lp',
    ...[2,3,4,5,6,7,8,9,10,11,12,13].map(p => 'arduino.d' + p)], bridge.cathode);
  const earth = spread(new Set(), ['socket.e','cu.ein','cu.eb','jbox.earth']);
  // carry positive on through series resistors and diodes
  for (let k = 0; k < 6; k++) {
    state.placed.filter(c => c.type === 'resistor' || c.type === 'diode').forEach(c => {
      const t = allNodes.filter(n => n.component === c);
      t.forEach((a, i) => { const b = t[1-i]; if (pos.has(a) && !neg.has(b)) pos.add(b); });
    });
    state.wires.forEach(w => [[w.a,w.b],[w.b,w.a]].forEach(([a,b]) => { if (pos.has(a) && !neg.has(b)) pos.add(b); }));
  }
  state.wires.forEach(w => {
    w.mesh.material.color.setHex(earth.has(w.a) || earth.has(w.b) ? 0x16a34a : pos.has(w.a) || pos.has(w.b) ? 0xdc2626 : 0x111111);
    w.mesh.material.emissive?.setHex(0);
  });
}

// Nodal analysis: returns the voltage at every terminal
export function solve(powered, testA, testB, dt, phase = 1) {
  const tx = state.placed.filter(c => c.type === 'transformer');
  const n = allNodes.length, size = n + tx.length, id = x => allNodes.indexOf(x);
  const term = (c, role) => id(allNodes.find(q => q.component === c && q.role === role));
  const of = t => state.placed.filter(c => c.type === t);
  const valves = powered ? [...of('led'), ...of('diode'), ...of('npn'), ...of('cc')] : [];
  valves.forEach(d => d.on ??= d.type !== 'npn');
  let V = [];
  for (let pass = 0; pass < 20; pass++) {
    const G = [...Array(size)].map((_, i) => { const row = Array(size+1).fill(0); row[i] = 1e-9; return row; });
    const R = (a,b,r) => { const g = 1/r; G[a][a]+=g; G[b][b]+=g; G[a][b]-=g; G[b][a]-=g; };
    const I = (into,out,i) => { G[into][size]+=i; G[out][size]-=i; };
    state.wires.forEach(w => R(id(w.a), id(w.b), 0.01));
    state.placed.forEach(c => links(c).forEach(([a,b]) => R(term(c,a), term(c,b), 0.01)));
    of('resistor').forEach(c => R(term(c,'a'), term(c,'b'), c.ohm || 220));
    of('motor').forEach(c => { const a = term(c,'a'), b = term(c,'b'); R(a,b,MOTOR.R); if (powered) I(a,b,MOTOR.K*(c.w || 0)/MOTOR.R); });
    stamp(of, R, I, term);
    // ideal transformer (winding loss), coupled only while the primary sees AC
    tx.forEach((c, k) => {
      const [p1,p2,s1,s2] = ['p1','p2','s1','s2'].map(r => term(c,r)), j = n + k;
      // prefer explicit turns ratio; fall back to legacy mode presets
      const N = c.ratio != null ? c.ratio : (c.primary && c.secondary ? c.secondary / c.primary : RATIOS[c.mode || 0][1]);
      if (!c.live) { R(p1,p2,500); G[j][j] = 1; return; }
      R(p1,p2,2000);
      G[s1][j] += 1; G[s2][j] -= 1; G[p1][j] -= N; G[p2][j] += N;
      G[j][s1] += 1; G[j][s2] -= 1; G[j][p1] -= N; G[j][p2] += N; G[j][j] -= 1;
    });
    if (powered) {
      of('battery').forEach(c => { const p = term(c,'plus'), m = term(c,'minus'); R(p,m,1); I(p,m,c.volt || 9); });
      of('cap').forEach(c => {
        const a = term(c,'anode'), k = term(c,'cathode');
        const C = c.farad != null ? c.farad : (c.uf != null ? c.uf * 1e-6 : 0.0047);
        const g = C / dt;
        R(a, k, 1 / g); I(a, k, g * (c.v || 0));
      });
    }
    const drop = d => d.type === 'led' ? 2 : d.type === 'cc' ? 0.4 : 0.7;
    valves.forEach(d => { if (d.on) { const a = term(d,'anode'), k = term(d,'cathode'); const rd = d.type === 'cc' ? 0.3 : 10; R(a,k,rd); I(a,k,drop(d)/rd); if (d.type === 'npn') R(term(d,'coll'), k, 5); } });
    of('dcbulb').forEach(c => R(term(c,'a'), term(c,'b'), 100));
    of('acbulb').forEach(c => R(term(c,'a'), term(c,'b'), 1000));
    if (powered) of('inverter').forEach(c => {
      R(term(c,'plus'), term(c,'minus'), 100);
      if (c.running) { const l = term(c,'l'), k = term(c,'n'); R(l,k,50); I(l,k,phase*230/50); }
    });
    if (powered && sim.probes.length === 2 && /^(da|aa)/.test(sim.meterMode)) R(id(sim.probes[0]), id(sim.probes[1]), 0.1);
    if (powered) of('arduino').forEach(b => {
      const g = term(b,'gnd'), src = (role, v, r) => { const p = term(b,role); R(p,g,r); if (v) I(p,g,v/r); };
      R(term(b,'vin'), g, 200);
      if (!b.on) return;
      src('v5', 5, 1);
      src('a0', 0, 1e6);
      for (let p = 2; p <= 13; p++) {
        const mode = b.modes[p];
        if (mode === 'OUTPUT') src('d'+p, b.out[p] > sim.pwmT ? 5 : 0, 25);
        else if (mode === 'INPUT_PULLUP') src('d'+p, 5, 20000);
        else src('d'+p, 0, 1e6);
      }
    });
    of('pot').forEach(c => { const r = c.ohm || 10000; R(term(c,'a'), term(c,'w'), r*c.turn + 1); R(term(c,'w'), term(c,'b'), r*(1-c.turn) + 1); });
    of('cc').forEach(c => {
      R(term(c,'pvm'), term(c,'bm'), 0.01); R(term(c,'bm'), term(c,'lm'), 0.01);
      if (c.loadOn !== false) R(term(c,'cathode'), term(c,'lp'), 0.05);
    });
    of('socket').forEach(c => { if (c.closed) R(term(c,'l'), term(c,'n'), 1000); });
    if (powered) of('solar').forEach(c => {
      const p = term(c,'plus'), m = term(c,'minus');
      if (c.sun > 0) { const r = 4 / c.sun; R(p,m,r); I(p,m,21 / r); } else R(p,m,1e6);
    });
    of('buzzer').forEach(c => R(term(c,'a'), term(c,'b'), 200));
    of('ldr').forEach(c => R(term(c,'a'), term(c,'b'), c.closed ? 100000 : 500));
    if (testA) I(id(testA), id(testB), 1);
    for (let c = 0; c < size; c++) for (let r = 0; r < size; r++) if (r !== c && G[r][c]) {
      const f = G[r][c]/G[c][c];
      for (let k = c; k <= size; k++) G[r][k] -= f*G[c][k];
    }
    V = G.map((row,i) => row[size]/row[i]);
    let changed = settle(of, V, term);
    valves.forEach(d => {
      const next = V[term(d,'anode')] - V[term(d,'cathode')] > (d.type === 'led' ? 2 : d.type === 'cc' ? 0.4 : 0.7) + (d.type === 'npn' ? (d.on ? 0.0001 : 0) : d.on ? -0.001 : 0);
      if (next !== d.on) { d.on = next; changed = true; }
    });
    if (!changed) break;
  }
  return V;
}

function setLED(led, on, amps = 0) {
  if (!led) return;
  led.lit = on;
  led.dome.material.emissive.setHex(on ? led.dome.material.color.getHex() : 0x000000);
  const glow = on ? Math.min(1, amps / 0.02) : 0;
  led.dome.material.emissiveIntensity = glow * 6;
  led.light.intensity = glow * (led.type === 'led' ? 30 : 60);   // lit LEDs and bulbs now visibly light up the board
}
