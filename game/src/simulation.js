// The simulation: owns a level's live state and advances it in fixed steps. Order in a step:
// actions (wait, dash, coin, brake, bank, carry), player movement, conductor patrols and
// distractions, detection and WARY, timers, then the exit check and the result ledger.
import { STEP, PLAYER, GUARD, CLOCK } from './config.js';
import { clockStateAt } from './train-clock.js';
import { createPlayer, updatePlayer } from './player.js';
import { patrolAt } from './patrol.js';
import { updateDetection } from './detection.js';
import { startDash, startWait, throwCoin, pullBrake, takeCase, nearCase } from './tricks.js';
import { buildLedger } from './scoring.js';
import { dist } from './geometry.js';

export function createSimulation(level) {
  const state = {
    level,
    time: 0,
    clockTime: CLOCK.tunnel,
    clockPause: 0,
    clock: clockStateAt(CLOCK.tunnel),
    status: 'play',
    caughtBy: null,
    player: createPlayer(level),
    guards: level.guards.map((def) => ({
      ...def,
      x: 0,
      y: 0,
      facing: 0,
      state: 'patrol',
      stateLeft: 0,
      stateTotal: 1,
      visionOff: false,
      suspicion: 0,
      seen: false,
      seenPrev: false,
      wasSeen: false,
      patrolTime: def.startOffset,
      distract: null,
      distractFacing: 0,
      investigateLeft: 0,
      investigateFacing: 0,
      gain: 0,
      cooling: false,
      displayState: 'patrol',
      displayLeft: 0,
      displayPct: 0,
    })),
    wary: 0,
    waryPct: 0,
    peak: 0,
    cooling: 0,
    inBand: false,
    tolls: 0,
    coins: [],
    noises: [],
    messages: [],
    nearMiss: null,
    brakeUsed: false,
    canBank: false,
    canCarry: false,
    events: [],
    routeLog: [],
    routeSample: 0,
    result: null,
  };
  syncGuards(state, 0);
  state.clock = clockStateAt(state.clockTime);
  applyClock(state);
  return state;
}

function applyClock(state) {
  // Station lights widen and lengthen every cone; the dark tunnel keeps them short.
  for (let i = 0; i < state.guards.length; i += 1) {
    const g = state.guards[i];
    g.rangeNow = g.range * state.clock.rangeMul;
    g.halfAngleNow = g.halfAngle + state.clock.angleAdd;
  }
}

export function refreshClock(state) {
  state.clock = clockStateAt(state.clockTime);
  applyClock(state);
}

function syncGuards(state, dt) {
  for (let i = 0; i < state.guards.length; i += 1) {
    const g = state.guards[i];
    if (g.distract) {
      g.distract.left -= dt;
      if (g.distract.left > 0) {
        g.state = 'distract';
        g.facing = g.distractFacing;
        g.visionOff = false;
        g.stateLeft = g.distract.left;
        g.stateTotal = g.distract.total;
        continue;
      }
      g.distract = null;
    }
    if (g.investigateLeft > 0) {
      // A conductor who glimpsed the thief stops, turns toward the thief and stares.
      g.investigateLeft -= dt;
      if (g.investigateLeft > 0) {
        g.state = 'investigate';
        g.facing = g.investigateFacing;
        g.visionOff = false;
        g.stateLeft = g.investigateLeft;
        g.stateTotal = GUARD.investigateTime;
        continue;
      }
      g.investigateLeft = 0;
    }
    g.patrolTime += dt;
    const p = patrolAt(g.patrol, g.patrolTime);
    g.x = p.x;
    g.y = p.y;
    g.facing = p.facing;
    g.state = p.state;
    g.stateLeft = p.stateLeft;
    g.stateTotal = p.stateTotal;
    g.visionOff = p.visionOff;
  }
}

function updateTimers(state, dt) {
  for (let i = state.coins.length - 1; i >= 0; i -= 1) {
    state.coins[i].left -= dt;
    if (state.coins[i].left <= 0) state.coins.splice(i, 1);
  }
  for (let i = state.noises.length - 1; i >= 0; i -= 1) {
    state.noises[i].dur -= dt;
    if (state.noises[i].dur <= 0) state.noises.splice(i, 1);
  }
  for (let i = state.messages.length - 1; i >= 0; i -= 1) {
    state.messages[i].ttl -= dt;
    if (state.messages[i].ttl <= 0) state.messages.splice(i, 1);
  }
  if (state.nearMiss && state.time - state.nearMiss.time > 6) state.nearMiss = null;
}

export function stepSimulation(state, input, dt = STEP) {
  if (state.status !== 'play') return state;
  state.events.length = 0;
  state.time += dt;
  if (state.clockPause > 0) state.clockPause = Math.max(0, state.clockPause - dt);
  else state.clockTime += dt;
  state.clock = clockStateAt(state.clockTime);
  applyClock(state);

  const actions = input.actions || {};
  if (actions.wait) startWait(state);
  if (actions.dash) startDash(state, input.mx, input.my);
  if (actions.coin) throwCoin(state);
  if (actions.brake) pullBrake(state);
  if (actions.bank) takeCase(state, 'bank');
  if (actions.carry) takeCase(state, 'carry');

  updatePlayer(state, input, dt);
  syncGuards(state, dt);
  updateDetection(state, dt);
  updateTimers(state, dt);

  if (state.time - state.routeSample >= 0.5) {
    state.routeSample = state.time;
    state.routeLog.push({ x: state.player.x, y: state.player.y, t: state.time });
  }

  state.canBank = nearCase(state);
  state.canCarry = state.canBank;

  if (state.status === 'play') {
    const p = state.player;
    const ec = state.level.exitCenter;
    if (p.caseState !== 'none' && dist(p.x, p.y, ec.x, ec.y) <= PLAYER.exitRange) {
      state.status = 'escaped';
      state.events.push('exit');
      state.routeLog.push({ x: p.x, y: p.y, t: state.time });
    }
  }
  if (state.status !== 'play' && !state.result) {
    state.result = buildLedger(state, state.level);
  }
  return state;
}

export function clearActions(input) {
  input.actions = {};
}
