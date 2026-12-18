// Staged views for the four delivered screenshots. Every play state comes from the real
// simulation (stepped with zero input, then the thief is placed at a chosen mark); nothing on
// the sheet is painted by hand.
import { STEP } from './config.js';
import { createLevel } from './level-generator.js';
import { createSimulation, stepSimulation, refreshClock } from './simulation.js';
import { demoProgress } from './save.js';
import { dist } from './geometry.js';
import { guardMemoryForecast } from './forecast.js';
import { playerCoverState } from './player.js';

const IDLE = { mx: 0, my: 0, actions: {} };

function advance(state, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepSimulation(state, IDLE, STEP);
  return state;
}

function guardOf(state, id) {
  return state.guards.find((g) => g.id === id);
}

function place(state, x, y, facing) {
  state.player.x = x;
  state.player.y = y;
  if (facing !== undefined) state.player.facing = facing;
}

// Cover: level 9 (Brass Sleeper, par 21.5s). Petr has just lost the thief at 76% (near-miss
// plate + cooling readout), Ivo is cooling at 15% after a brief glimpse, Mara is dozing and
// Sana is patrolling. The thief stands in cover beside the cot in the Dining Car, in the dark
// band, one step from the jewel case.
export function buildCoverView() {
  const level = createLevel(8);
  const state = createSimulation(level);
  advance(state, 20.5);
  state.clockTime = 32.0;
  refreshClock(state);

  const petr = guardOf(state, 'petr');
  place(state, 415, 378, Math.PI);
  let guard = 0;
  while (petr.suspicion < 76 && guard < 60) {
    stepSimulation(state, IDLE, STEP);
    guard += 1;
  }
  const caseFacing = Math.atan2(level.casePos.y - 152, level.casePos.x - 722);
  place(state, 722, 152, caseFacing);
  stepSimulation(state, IDLE, STEP);

  const ivo = guardOf(state, 'ivo');
  place(state, 298, ivo.y + 52, -Math.PI / 2);
  let glimpse = 0;
  while (ivo.suspicion < 15 && glimpse < 20) {
    stepSimulation(state, IDLE, STEP);
    glimpse += 1;
  }
  place(state, 722, 152, caseFacing);
  stepSimulation(state, IDLE, STEP);

  return { screen: 'play', state, save: demoProgress(), ghost: null, lastCue: 'nearmiss', paused: false };
}

// Almanac proof: level 23 (Cinder Sleeper, par 30.5s). At t=8.0s the thief stands in the left
// passage just north of Ivo while Ivo looks away at the south end; the forecast plate reads
// Ivo's next turn (NORTH), the seconds he looks away and the WARY after one 0.08s glimpse.
export function buildAlmanacView() {
  const level = createLevel(22);
  const state = createSimulation(level);
  advance(state, 8.0 - STEP);
  place(state, 298, 360, -Math.PI / 2);
  stepSimulation(state, IDLE, STEP);
  return { screen: 'almanac', save: demoProgress(), almanacIndex: 22, state };
}

// Alarm proof: level 30 (Dusk Sleeper, par 29.0s). The thief carries the case toward the rear
// door and Sana, pausing at the Cabin end of her loop, sees the thief at 100%: alarm, loss
// $1,710, tolls $18 already paid, net -$18.
export function buildAlarmView() {
  const level = createLevel(29);
  const state = createSimulation(level);
  advance(state, 6.5);
  state.player.caseState = 'carried';
  state.tolls = 18;
  place(state, 744, 378, Math.PI);
  let steps = 0;
  while (state.status === 'play' && steps < 60) {
    stepSimulation(state, IDLE, STEP);
    steps += 1;
  }
  return { screen: 'play', state, save: demoProgress(), ghost: null, lastCue: 'caught', paused: false };
}

export function buildTitleView(coverState) {
  return { screen: 'title', demoState: coverState || buildCoverView().state, lastLevel: 8, helpOpen: false };
}

export function buildShots() {
  const cover = buildCoverView();
  return {
    cover,
    recovery: buildAlmanacView(),
    alarm: buildAlarmView(),
    title: buildTitleView(cover.state),
  };
}

export function shotFacts(view) {
  if (view.screen === 'almanac') {
    const s = view.state;
    const fc = s ? guardMemoryForecast(s) : null;
    return {
      screen: 'almanac',
      level: s ? s.level.index + 1 : null,
      t: s ? +s.time.toFixed(2) : null,
      forecast: fc ? { name: fc.name, dir: fc.dir, looksAway: +fc.looksAway.toFixed(2), seenAfter: fc.seenAfter, willSee: fc.willSee } : null,
      cover: s ? playerCoverState(s).inCover : null,
      guards: s ? s.guards.map((g) => `${g.id}:${g.state}@${Math.round(g.x)},${Math.round(g.y)}:${g.facing.toFixed(2)}:${g.displayPct}%`) : [],
    };
  }
  if (view.screen !== 'play') return { screen: view.screen };
  const s = view.state;
  return {
    screen: view.screen,
    level: s.level.index + 1,
    t: +s.time.toFixed(2),
    status: s.status,
    clock: s.clock.mode,
    band: [Math.round(s.clock.x), Math.round(s.clock.x2)],
    player: [Math.round(s.player.x), Math.round(s.player.y)],
    caseState: s.player.caseState,
    inBand: s.inBand,
    inCover: playerCoverState(s).inCover,
    canBank: s.canBank,
    caseDist: +dist(s.player.x, s.player.y, s.level.casePos.x, s.level.casePos.y).toFixed(1),
    wary: s.waryPct,
    peak: s.peak,
    tolls: s.tolls,
    cooling: +s.cooling.toFixed(1),
    nearMiss: s.nearMiss ? s.nearMiss.text : null,
    caughtBy: s.caughtBy,
    guards: s.guards.map((g) => `${g.id}:${g.displayState}@${Math.round(g.x)},${Math.round(g.y)}:${g.facing.toFixed(2)}:${g.displayPct}%:left=${g.displayLeft.toFixed(2)}:seen=${g.seen}`),
  };
}
