// Noise: a dash, a thrown coin or the brake cord makes a noise at a point. Every conductor
// inside its radius stops, turns toward the noise and stares at it for a while.
import { dist } from './geometry.js';

export function emitNoise(state, x, y, radius, kind, dur) {
  state.noises.push({ x, y, radius, kind, t: state.time, dur });
  for (let i = 0; i < state.guards.length; i += 1) {
    const g = state.guards[i];
    if (dist(g.x, g.y, x, y) <= radius) {
      g.distract = { x, y, left: dur, total: dur, kind };
      g.distractFacing = Math.atan2(y - g.y, x - g.x);
      g.investigateLeft = 0;
    }
  }
}
