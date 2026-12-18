// Guard memory forecast: reads the live patrol schedule and the real line-of-sight test to
// predict, for the nearest conductor that can see the thief next, which way they will turn,
// how long they look away first, and how high WARY climbs after one brief glimpse.
import { CLOCK, GUARD } from './config.js';
import { clamp } from './geometry.js';
import { guardSeesPoint } from './vision-cone.js';
import { patrolNextFacing } from './patrol.js';

const DIR_NAMES = ['EAST', 'SOUTH', 'WEST', 'NORTH'];
const GLIMPSE = 0.075;

export function dirName(angle) {
  const a = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  return DIR_NAMES[Math.round(a / (Math.PI / 2)) % 4];
}

export function guardMemoryForecast(state) {
  const player = state.player;
  const covers = state.level.covers;
  const walls = state.level.walls || [];
  const inBand = player.x >= state.clock.x && player.x <= state.clock.x2;
  const carrying = player.caseState === 'carried';
  const light = inBand ? CLOCK.lightInBand : CLOCK.lightOut;
  const carryMul = carrying ? 1.25 : 1;
  let best = null;

  for (let i = 0; i < state.guards.length; i += 1) {
    const g = state.guards[i];
    let looksAway = 0;
    let nextFacing;
    if (g.state === 'away' || g.state === 'doze') {
      const turnSpan = Math.min(0.4, g.stateTotal);
      looksAway = Math.max(0, g.stateLeft - turnSpan);
      nextFacing = patrolNextFacing(g.patrol, g.patrolTime + g.stateLeft + 0.01);
    } else if (g.state === 'turning' || g.state === 'waking' || g.state === 'turn' || g.state === 'pause') {
      nextFacing = patrolNextFacing(g.patrol, g.patrolTime + g.stateLeft + 0.01);
    } else {
      nextFacing = g.facing;
    }
    const probe = {
      x: g.x,
      y: g.y,
      facing: nextFacing,
      rangeNow: g.rangeNow,
      halfAngleNow: g.halfAngleNow,
      visionOff: false,
    };
    const look = guardSeesPoint(probe, player.x, player.y, covers, walls);
    let seenAfter = 0;
    if (look.seen) {
      const prox = 1.5 - 0.9 * clamp(look.dist / g.rangeNow, 0, 1);
      const gain = g.detectRate * prox * light * carryMul * (look.bump ? 2.2 : 1);
      seenAfter = Math.min(100, Math.round(gain * GLIMPSE));
    }
    const cand = {
      guardId: g.id,
      name: g.name,
      nextFacing,
      dir: dirName(nextFacing),
      looksAway,
      seenAfter,
      willSee: look.seen,
      dist: look.dist,
      state: g.state,
      stateLeft: g.stateLeft,
    };
    if (!best) {
      best = cand;
      continue;
    }
    const better = cand.willSee && !best.willSee
      ? true
      : cand.willSee === best.willSee
        ? cand.looksAway < best.looksAway || (cand.looksAway === best.looksAway && cand.seenAfter > best.seenAfter)
        : false;
    if (better) best = cand;
  }
  return best;
}

export const FORECAST_GLIMPSE = GLIMPSE;
export const FORECAST_THRESHOLD = GUARD.suspiciousAt;
