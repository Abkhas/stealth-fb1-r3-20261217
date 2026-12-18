// Scoring: payout arithmetic, S/A/B/F grade, the three medals (GHOST, SWIFT, CARRY) and the
// ledger the grade screen reads.
import { GRADE, MEDALS, PRICES } from './config.js';
import { nextLevelIndex } from './campaign.js';

export function payoutFor(state) {
  const potential =
    state.player.caseState === 'banked' ? PRICES.bank : state.player.caseState === 'carried' ? PRICES.carry : 0;
  const escaped = state.status === 'escaped';
  const gross = escaped ? potential : 0;
  const lost = escaped ? 0 : potential;
  return { gross, potential, lost, tolls: state.tolls, net: gross - state.tolls };
}

export function gradeFor(state, level) {
  if (state.status !== 'escaped') return 'F';
  return paceGrade(state, level);
}

// The grade the run is on pace for right now: same thresholds as gradeFor, before escaping.
export function paceGrade(state, level) {
  if (state.time <= level.par && state.peak <= GRADE.ghostPeak && state.tolls <= GRADE.sTollMax) return 'S';
  if (state.time <= level.par * GRADE.aTimeFactor && state.peak <= GRADE.aPeak) return 'A';
  return 'B';
}

export function medalsFor(state, level) {
  const escaped = state.status === 'escaped';
  return {
    ghost: escaped && state.peak <= GRADE.ghostPeak,
    swift: escaped && state.time <= level.par,
    carry: escaped && state.player.caseState === 'carried',
  };
}

export function medalCount(medals) {
  return (medals.ghost ? 1 : 0) + (medals.swift ? 1 : 0) + (medals.carry ? 1 : 0);
}

export function buildLedger(state, level) {
  return {
    levelIndex: level.index,
    meta: level.meta,
    status: state.status,
    caughtBy: state.caughtBy ?? null,
    grade: gradeFor(state, level),
    time: state.time,
    par: level.par,
    peak: state.peak,
    tolls: state.tolls,
    payout: payoutFor(state),
    medals: medalsFor(state, level),
    medalDefs: MEDALS,
    caseState: state.player.caseState,
    brakeUsed: state.brakeUsed,
    nextIndex: nextLevelIndex(level.index),
    route: state.routeLog.slice(),
    nearMiss: state.nearMiss,
    covers: level.covers,
    start: level.start,
    casePos: level.casePos,
    exitRect: level.exitRect,
  };
}
