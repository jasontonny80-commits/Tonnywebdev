// checkCircuit: recolour wires, run one simulation step, refresh the meter.
import { updateMeter } from './meter.js';
import { colorWires, simulate } from './simulation.js';
import { sim } from './state.js';

export function checkCircuit() {
  colorWires(); sim.lastState = ''; simulate(0.02); updateMeter(); }
