// Detection: each conductor has a suspicion value 0..100. Seeing the thief raises it (faster
// when close, outside the dark band, carrying the case, or bumped into); losing sight cools it
// at a fixed rate. WARY is the highest suspicion, peak is the run's highest WARY, and 100 is
// the alarm. A conductor that had the thief and lost them enters the losing-interest state.
import { CLOCK, GUARD, PLAYER, PRICES } from './config.js';
import { clamp } from './geometry.js';
import { guardSeesPoint } from './vision-cone.js';

export function updateDetection(state, dt) {
  const { player, guards, clock } = state;
  const covers = state.level.covers;
  const walls = state.level.walls || [];
  const inBand = player.x >= clock.x && player.x <= clock.x2;
  const carrying = player.caseState === 'carried';
  const cool = GUARD.coolRate * (inBand ? 1.25 : 1);
  let maxSusp = 0;

  for (let i = 0; i < guards.length; i += 1) {
    const g = guards[i];
    const look = guardSeesPoint(g, player.x, player.y, covers, walls);
    g.seen = look.seen;
    g.seenDist = look.dist;
    g.wasSeen = g.seenPrev === true;
    g.seenPrev = look.seen;

    if (look.seen) {
      const prox = 1.5 - 0.9 * clamp(look.dist / g.rangeNow, 0, 1);
      const light = inBand ? CLOCK.lightInBand : CLOCK.lightOut;
      const carryMul = carrying ? 1.25 : 1;
      const bumpMul = look.bump ? 2.2 : 1;
      const gain = g.detectRate * prox * light * carryMul * bumpMul;
      g.suspicion = Math.min(100, g.suspicion + gain * dt);
      g.gain = gain;
      g.cooling = false;
      // A glimpse (18%+) makes a patrolling conductor stop and stare at the spot where it
      // glimpsed the thief. The stare is latched: it does not track, so moving sideways out
      // of the cone breaks it.
      if (g.suspicion >= GUARD.suspiciousAt) {
        const canTurn = g.state !== 'distract' && g.state !== 'doze' && g.state !== 'away';
        if (canTurn) {
          if (g.investigateLeft <= 0) {
            state.events.push('spotted');
            g.investigateFacing = Math.atan2(player.y - g.y, player.x - g.x);
          }
          g.investigateLeft = GUARD.investigateTime;
        }
      }
      if (g.suspicion >= 100 && state.status === 'play') {
        state.status = 'caught';
        state.caughtBy = g.id;
        state.events.push('caught');
        g.investigateLeft = GUARD.investigateTime;
        g.investigateFacing = Math.atan2(player.y - g.y, player.x - g.x);
        g.state = 'investigate';
        g.stateLeft = GUARD.investigateTime;
        g.stateTotal = GUARD.investigateTime;
      }
    } else {
      if (carrying && g.suspicion < 40) g.suspicion = Math.min(40, g.suspicion + PLAYER.carryHeatPerSecond * dt);
      g.suspicion = Math.max(0, g.suspicion - cool * dt);
      g.gain = 0;
      g.cooling = g.suspicion > 0;
    }

    // A near miss: the conductor had a real look (55%+) and then lost the thief.
    if (g.wasSeen && !look.seen && g.suspicion >= 55) {
      state.nearMiss = {
        guard: g.id,
        name: g.name,
        pct: Math.round(g.suspicion),
        suspicion: g.suspicion,
        cool,
        text: `${g.name} lost you at ${Math.round(g.suspicion)}%`,
        time: state.time,
      };
      state.events.push('nearmiss');
    }

    if (g.suspicion > maxSusp) maxSusp = g.suspicion;

    // What the WATCH card shows: losing interest overrides an idle patrol, not a quirk.
    const idle = g.state === 'patrol' || g.state === 'pause';
    if (idle && !look.seen && g.suspicion > 0.5) {
      g.displayState = 'losing';
      g.displayLeft = g.suspicion / cool;
    } else {
      g.displayState = g.state;
      g.displayLeft = g.stateLeft;
    }
    g.displayPct = Math.round(g.suspicion);
  }

  state.cooling = maxSusp < state.wary - 1e-6 ? cool : 0;
  state.wary = maxSusp;
  state.waryPct = Math.round(maxSusp);
  if (state.waryPct > state.peak) state.peak = state.waryPct;
  state.inBand = inBand;
}

export function calmGuard(g) {
  g.suspicion = 0;
  g.investigateLeft = 0;
}

export function resetGuardSuspicion(state) {
  for (let i = 0; i < state.guards.length; i += 1) {
    calmGuard(state.guards[i]);
  }
}

export function brakeHeat(state) {
  for (let i = 0; i < state.guards.length; i += 1) {
    const g = state.guards[i];
    g.suspicion = Math.min(100, g.suspicion + PRICES.brakeWary);
    if (g.suspicion >= 100 && state.status === 'play') {
      state.status = 'caught';
      state.caughtBy = g.id;
      state.events.push('caught');
    }
  }
}
