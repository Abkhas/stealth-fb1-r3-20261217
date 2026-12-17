// Staged views for the four delivered screenshots. Every play state comes from the real
// simulation (stepped with zero input, then the thief is placed at a chosen mark); nothing on
// the sheet is painted by hand.
import { STEP } from './config.js';
import { createLevel } from './level-generator.js';
import { createSimulation, stepSimulation } from './simulation.js';
import { runBot } from './bot-solver.js';
import { demoProgress, recordResult } from './save.js';
import { dist } from './geometry.js';

const IDLE = { mx: 0, my: 0, actions: {} };

function advance(state, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepSimulation(state, IDLE, STEP);
  return state;
}

// Cover: level 9 at t=3.25s. Tunnel band [536,704] covers the thief at (630,164) and the case
// at (676,172); Mara dozes at (440,174); Sana's up-cone is clipped by the right cover.
export function buildCoverView() {
  const level = createLevel(8);
  const state = createSimulation(level);
  advance(state, 3.25);
  state.player.x = 630;
  state.player.y = 164;
  state.player.facing = 0.35;
  advance(state, 3 * STEP);
  const ghost = [
    { x: 622, y: 206 },
    { x: 612, y: 270 },
    { x: 604, y: 340 },
    { x: 604, y: 400 },
    { x: 630, y: 452 },
  ];
  return { screen: 'play', state, save: demoProgress(), ghost, lastCue: 'click', paused: false };
}

// Recovery: level 1. Wait for Petr to walk left along the bottom aisle, stand 104px in front of
// him until WARY reaches 58%, then step back to the start mark so he loses the thief and the
// near-miss strip fires while his suspicion cools.
export function buildRecoveryView() {
  const level = createLevel(0);
  const state = createSimulation(level);
  let placed = false;
  for (let i = 0; i < 60 * 30 && !placed; i += 1) {
    stepSimulation(state, IDLE, STEP);
    const g = state.guards.find((q) => q.id === 'petr');
    if (g.state === 'patrol' && g.facing > 2.5 && g.x > 410 && g.x < 445) {
      state.player.x = g.x - 104;
      state.player.y = g.y;
      state.player.facing = 0;
      placed = true;
    }
  }
  for (let i = 0; i < 60 * 10 && state.waryPct < 58; i += 1) stepSimulation(state, IDLE, STEP);
  state.player.x = level.start.x;
  state.player.y = level.start.y;
  state.player.facing = 0;
  for (let i = 0; i < 3; i += 1) stepSimulation(state, IDLE, STEP);
  return { screen: 'play', state, save: demoProgress(), ghost: null, lastCue: 'nearmiss', paused: false };
}

export function buildAlmanacView() {
  return { screen: 'almanac', save: demoProgress(), almanacIndex: 23 };
}

// Grade: level 2, beaten by the real bot (S grade, 15.8s against a 23.0s par, peak ?0%).
export function buildGradeView() {
  const level = createLevel(1);
  const run = runBot(level);
  const save = demoProgress();
  recordResult(save, run.result);
  return { screen: 'grade', state: run.state, ledger: run.result, save, lastLevel: 1 };
}

export function buildShots() {
  return {
    cover: buildCoverView(),
    recovery: buildRecoveryView(),
    almanac: buildAlmanacView(),
    grade: buildGradeView(),
  };
}

export function shotFacts(view) {
  if (view.screen !== 'play') return { screen: view.screen };
  const s = view.state;
  return {
    screen: view.screen,
    level: s.level.index + 1,
    t: +s.time.toFixed(2),
    clock: s.clock.mode,
    band: [Math.round(s.clock.x), Math.round(s.clock.x2)],
    player: [Math.round(s.player.x), Math.round(s.player.y)],
    inBand: s.inBand,
    canBank: s.canBank,
    caseDist: +dist(s.player.x, s.player.y, s.level.casePos.x, s.level.casePos.y).toFixed(1),
    wary: s.waryPct,
    peak: s.peak,
    cooling: +s.cooling.toFixed(1),
    nearMiss: s.nearMiss ? s.nearMiss.text : null,
    guards: s.guards.map((g) => `${g.id}:${g.displayState}@${Math.round(g.x)},${Math.round(g.y)}:${g.facing.toFixed(2)}:${g.displayPct}%:seen=${g.seen}`),
  };
}
