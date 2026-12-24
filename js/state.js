// Shared application state: placed parts, wires, nodes, and simulation values.

// ==================== State ====================
export const state = {
  selectedPart: null,   // 'battery' | 'led' | 'switch' | 'resistor' | 'wire' | 'iron'
  placed: [],           // { type, group, nodes: [{mesh,pos}], data }
  wires: [],            // { mesh, a, b }
  solderFirst: null,    // first node clicked with iron
  ghost: null,          // preview mesh
  iron: null,           // iron mesh
  ironActive: false,
  pendingValues: {},    // last chosen values per part type { battery: { volt: 9 }, ... }
};

// ==================== Node registry ====================
export const allNodes = []; // {pos, mesh, component, role}

export const termOf = (c, role) => allNodes.find(n => n.component === c && n.role === role);

// Values that get reassigned while the app runs. ES module imports are read-only,
// so anything shared *and* reassigned lives on this one object.
export const sim = {
  lastState: '', volts: [], acVolts: [],
  sketch: null, pwmT: 0,
  paint: null, bulbColor: 0xef4444,
  meterMode: 'off', probes: [], leads: [],
  audio: null,
};
