// Conductor patrols. A patrol is a closed loop of stops; each stop holds the conductor and
// turns them toward the next leg. The turn always sweeps through the carriage interior, so
// every turnaround fans the cone across the floor: pause (0.4 s quick turn), doze (asleep,
// wakes and turns in the last 0.4 s), away (looks at the wall, turns back in the last 0.4 s)
// and turn (slow full sweep across the hold). patrolAt is pure in time, so the renderer, the
// bot's lookahead and the cover staging all read the same schedule.
import { clamp, dist, lerp } from './geometry.js';

const TAU = Math.PI * 2;

function sweepTotal(start, target, dir) {
  let d = (dir * (target - start)) % TAU;
  if (d < 0) d += TAU;
  return d;
}

export function createPatrol(route) {
  const stops = route.waypoints;
  const n = stops.length;
  const legs = [];
  let period = 0;
  for (let i = 0; i < n; i += 1) {
    const s = stops[i];
    const prev = stops[(i - 1 + n) % n];
    const next = stops[(i + 1) % n];
    const incomingFacing = Math.atan2(s.y - prev.y, s.x - prev.x);
    const outgoingFacing = Math.atan2(next.y - s.y, next.x - s.x);
    const hold = s.hold ?? 0;
    if (hold > 0) {
      legs.push({
        type: 'hold',
        stop: s,
        incomingFacing,
        outgoingFacing,
        turnDir: s.turnDir ?? 1,
        start: period,
        dur: hold,
      });
      period += hold;
    }
    const d = dist(s.x, s.y, next.x, next.y);
    const dur = d / route.speed;
    if (dur > 0) {
      legs.push({
        type: 'move',
        from: s,
        to: next,
        facing: Math.atan2(next.y - s.y, next.x - s.x),
        start: period,
        dur,
      });
      period += dur;
    }
  }
  return { legs, period, speed: route.speed };
}

function holdPose(leg, p, left) {
  const s = leg.stop;
  const base = {
    x: s.x,
    y: s.y,
    stateLeft: left,
    stateTotal: leg.dur,
    quirk: s.quirk ?? null,
    moving: false,
  };
  const turnSpan = Math.min(0.4, leg.dur);
  const turnStart = 1 - turnSpan / leg.dur;
  const sweep = (from, to) => from + leg.turnDir * sweepTotal(from, to, leg.turnDir) * clamp((p - turnStart) / (1 - turnStart), 0, 1);

  if (s.quirk === 'doze') {
    if (p < turnStart) return { ...base, facing: leg.incomingFacing, state: 'doze', visionOff: true };
    return { ...base, facing: sweep(leg.incomingFacing, leg.outgoingFacing), state: 'waking', visionOff: false };
  }
  if (s.quirk === 'away') {
    const away = s.awayFacing ?? leg.incomingFacing + Math.PI;
    if (p < turnStart) return { ...base, facing: away, state: 'away', visionOff: true };
    return { ...base, facing: sweep(away, leg.outgoingFacing), state: 'turning', visionOff: false };
  }
  if (s.quirk === 'turn') {
    const dir = s.turnSign ?? leg.turnDir ?? 1;
    const total = sweepTotal(leg.incomingFacing, leg.outgoingFacing, dir);
    const facing = leg.incomingFacing + dir * total * p;
    return { ...base, facing, state: 'turn', visionOff: false };
  }
  return { ...base, facing: sweep(leg.incomingFacing, leg.outgoingFacing), state: 'pause', visionOff: false };
}

// The facing of the next walking leg after the current hold or move. Used by the guard memory
// forecast plate to name the direction the conductor will look next.
export function patrolNextFacing(patrol, time) {
  const t = ((time % patrol.period) + patrol.period) % patrol.period;
  const legs = patrol.legs;
  let idx = legs.length - 1;
  for (let i = 0; i < legs.length; i += 1) {
    if (t < legs[i].start + legs[i].dur) { idx = i; break; }
  }
  for (let step = 0; step < legs.length; step += 1) {
    const leg = legs[(idx + step) % legs.length];
    if (leg.type === 'move') return leg.facing;
  }
  return 0;
}

export function patrolAt(patrol, time) {
  const t = ((time % patrol.period) + patrol.period) % patrol.period;
  const legs = patrol.legs;
  for (let i = 0; i < legs.length; i += 1) {
    const leg = legs[i];
    const end = leg.start + leg.dur;
    if (t < end || i === legs.length - 1) {
      const p = clamp((t - leg.start) / leg.dur, 0, 1);
      const left = Math.max(0, end - t);
      if (leg.type === 'move') {
        return {
          x: lerp(leg.from.x, leg.to.x, p),
          y: lerp(leg.from.y, leg.to.y, p),
          facing: leg.facing,
          state: 'patrol',
          stateLeft: left,
          stateTotal: leg.dur,
          quirk: null,
          visionOff: false,
          moving: true,
        };
      }
      return holdPose(leg, p, left);
    }
  }
  return { x: legs[0].from.x, y: legs[0].from.y, facing: 0, state: 'patrol', stateLeft: 0, stateTotal: 1, quirk: null, visionOff: false, moving: false };
}
