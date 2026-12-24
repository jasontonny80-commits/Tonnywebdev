// Pure circuit maths for the newer parts (shared by the app and the server score check).
export const MOTOR = { R: 20, K: 0.018, J: 6e-6, Tf: 0.0009 };
export const RATIOS = [['230→12V', 12/230], ['Down 2:1', 0.5], ['Up 1:2', 2]];
export const GATES = { AND:(a,b)=>a&&b, OR:(a,b)=>a||b, NOT:a=>!a, NAND:(a,b)=>!(a&&b), NOR:(a,b)=>!(a||b), XOR:(a,b)=>a!==b };
export const SEGS = ['a','b','c','d','e','f','g'];
// Circuit stamps for one solver pass. R(a,b,ohms), I(into,out,amps), t(c,role) = node index.
export function stamp(of, R, I, t) {
  const load = (c, a, b, r) => R(t(c,a), t(c,b), r);
  of('fuse').forEach(c => {
    const r = c.blown ? 1e9 : 0.05; // low resistance when intact
    load(c, 'a', 'b', r);
  });
  of('gate').forEach(c => { load(c,'a','gnd',1e5); load(c,'b','gnd',1e5); load(c,'vcc','gnd',1e4); load(c, c.out ? 'vcc' : 'gnd', 'y', 50); });
  of('ne555').forEach(c => {
    load(c,'vcc','gnd',15000); load(c,'vcc','rst',1e5); load(c,'vcc','trig',1e6); load(c,'thr','gnd',1e6); load(c,'dis','gnd', c.q ? 1e8 : 20);
    load(c, c.q ? 'vcc' : 'gnd', 'out', 20);
  });
  of('zener').forEach(c => {
    const a = t(c,'anode'), k = t(c,'cathode');
    const vz = c.vz != null ? c.vz : 5.1;
    if (c.z === 1) { R(a,k,5); I(a,k,.7/5); }
    if (c.z === -1) { R(a,k,5); I(k,a,vz/5); }
  });
  of('seg7').forEach(c => SEGS.forEach((s,i) => { const a = t(c,s), k = t(c,'com'); if (c.d[i]) { R(a,k,150); I(a,k,2/150); } }));
}
// Re-decide which zeners and segments conduct; returns true if anything flipped.
export function settle(of, V, t) {
  let changed = false;
  of('zener').forEach(c => {
    const v = V[t(c,'anode')] - V[t(c,'cathode')];
    const vz = c.vz != null ? c.vz : 5.1;
    const z = v > (c.z === 1 ? .699 : .7) ? 1 : v < -(c.z === -1 ? (vz - 0.001) : vz) ? -1 : 0;
    if (z !== (c.z || 0)) { c.z = z; changed = true; }
  });
  of('seg7').forEach(c => SEGS.forEach((s,i) => {
    const on = V[t(c,s)] - V[t(c,'com')] > (c.d[i] ? 1.999 : 2);
    if (on !== !!c.d[i]) { c.d[i] = on; changed = true; }
  }));
  return changed;
}
// Transformer coupling and gate outputs, decided from the last solved voltages.
export function latch(of, dc, ac) {
  of('transformer').forEach(c => { c.live = Math.abs(ac(c,'p1','p2')) > (c.live ? .2 : 1); });
  of('gate').forEach(c => {
    const vcc = dc(c,'vcc','gnd'), high = r => dc(c,r,'gnd') > vcc / 2;
    c.out = vcc > 3 && !!GATES[Object.keys(GATES)[c.mode || 0]](high('a'), high('b'));
  });
}
