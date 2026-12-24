import { createClient } from 'npm:@supabase/supabase-js@2';
import { evaluate, WEIGHT } from '../js/score.js';
import { allNodes, sim, state } from '../js/state.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// Rebuild the circuit from what the app sent, using only the fields the solver needs
function load({ parts, wires }) {
  if (!Array.isArray(parts) || !Array.isArray(wires) || parts.length > 40 || wires.length > 120) throw new Error('Build is too large to score.');
  allNodes.length = 0; sim.probes = []; sim.pwmT = 0;
  state.placed = parts.map(p => {
    const c = { type: String(p.type), closed: !!p.closed, on: p.type === 'arduino' ? !!p.on : undefined, v: 0, d: [], mode: Math.max(0, Math.floor(+p.mode) || 0) % (p.type === 'transformer' ? 3 : 6),
      volt: Math.min(12, Math.max(0, +p.volt || 9)), ohm: Math.max(1, +p.ohm || 220),
      turn: Math.min(1, Math.max(0, +p.turn || 0)), sun: Math.min(1, Math.max(0, +p.sun || 0)),
      sw: Array.isArray(p.sw) ? p.sw.map(Boolean) : [], modes: p.modes || {}, out: p.out || {} };
    for (const role of p.roles.slice(0, 24)) allNodes.push({ component: c, role: String(role) });
    return c;
  });
  state.wires = wires.map(w => {
    const [a, b] = w.map(([i, role]) => allNodes.find(n => n.component === state.placed[i] && n.role === role));
    if (!a || !b) throw new Error('Bad wire.');
    return { a, b };
  });
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
    const { data: auth } = await db.auth.getUser((req.headers.get('Authorization') || '').replace('Bearer ', ''));
    if (!auth?.user) return reply({ error: 'Sign in first.' }, 401);
    load(await req.json());
    const { marks, problems, print } = evaluate();     // no await between load and evaluate: they share state
    if (problems.length || !marks) return reply({ gain: 0, problems });
    const cnt = Object.fromEntries(print.split(',').map(x => [x.slice(0, -1), +x.slice(-1)]));
    const { data, error } = await db.rpc('award_points', { uid: auth.user.id, cnt, weights: WEIGHT, marks });
    if (error) throw error;
    return reply({ ...data[0], problems });
  } catch (e) { return reply({ error: e.message || 'Could not score this build.' }, 400); }
});
