// Verification: builds every level from the real generator, recomputes the printed counts from
// the level data, runs the safety bot on all 384 levels and the rush bot as a control, and
// prints one JSON summary. Exits non-zero if any level is not escaped unseen or a count is off.
import { createLevel, COVER_SLOTS } from '../game/src/level-generator.js';
import { runBot, runRushBot } from '../game/src/bot-solver.js';
import { LEVEL_COUNT, MEDAL_COUNT, MEDALS_PER_LEVEL, CARRIAGE_COUNT, STOP_COUNT } from '../game/src/campaign.js';
import { COVER_KIND_COUNT, COVER_KINDS } from '../game/src/cover-kinds.js';
import { GUARD_ORDER, CLOCK, LAYOUT } from '../game/src/config.js';
import { patrolAt } from '../game/src/patrol.js';
import { clockStateAt } from '../game/src/train-clock.js';
import { conePolygon, coneArea } from '../game/src/vision-cone.js';
import { wallArea } from '../game/src/maze.js';

const levels = [];
for (let i = 0; i < LEVEL_COUNT; i += 1) levels.push(createLevel(i));

// Recompute every printed count from the built level data.
const actualLevels = levels.length;
const actualMedals = levels.reduce((sum, lv) => sum + MEDALS_PER_LEVEL, 0);
const kindIds = new Set();
let minCoversPerLevel = Infinity;
let minCoverSide = Infinity;
let minKindsPerLevel = Infinity;
let guardCountOk = true;
let mazeOk = true;
let minWalls = Infinity;
let minDoors = Infinity;
let minRooms = Infinity;
let minFill = Infinity;
let worstConeArea = 0;
let worstConeLevel = -1;
const boardArea = LAYOUT.playfield.w * LAYOUT.playfield.h;
const coneLimit = boardArea / 5;
const wallsArea = wallArea();
for (const lv of levels) {
  const kindsHere = new Set();
  let coverArea = 0;
  for (const c of lv.covers) {
    kindIds.add(c.kindId);
    kindsHere.add(c.kindId);
    minCoverSide = Math.min(minCoverSide, c.w, c.h);
    coverArea += c.w * c.h;
  }
  minCoversPerLevel = Math.min(minCoversPerLevel, lv.covers.length);
  minKindsPerLevel = Math.min(minKindsPerLevel, kindsHere.size);
  if (lv.guards.length !== GUARD_ORDER.length) guardCountOk = false;
  minWalls = Math.min(minWalls, lv.walls.length);
  minDoors = Math.min(minDoors, lv.doors.length);
  minRooms = Math.min(minRooms, lv.rooms.length);
  if (lv.walls.length < 20 || lv.doors.length !== 14 || lv.rooms.length !== 6) mazeOk = false;
  minFill = Math.min(minFill, (wallsArea + coverArea) / boardArea);
  for (let t = 0; t < 16; t += 0.4) {
    const clock = clockStateAt(CLOCK.tunnel + t);
    let area = 0;
    for (const g of lv.guards) {
      const pose = patrolAt(g.patrol, g.startOffset + t);
      if (pose.visionOff) continue;
      const probe = {
        x: pose.x,
        y: pose.y,
        facing: pose.facing,
        rangeNow: g.range * clock.rangeMul,
        halfAngleNow: g.halfAngle + clock.angleAdd,
      };
      area += coneArea(conePolygon(probe, lv.covers, lv.walls));
    }
    if (area > worstConeArea) {
      worstConeArea = area;
      worstConeLevel = lv.index + 1;
    }
  }
}
const actualKinds = kindIds.size;
const actualCarriages = new Set(levels.map((l) => l.carriage)).size;
const actualStops = new Set(levels.map((l) => l.stop)).size;

const counts = {
  levels: actualLevels,
  medals: actualMedals,
  coverKinds: actualKinds,
  carriages: actualCarriages,
  stops: actualStops,
  guards: GUARD_ORDER.length,
  coversPerLevel: minCoversPerLevel,
  minKindsPerLevel,
  minCoverSide,
  slotsPerLevel: COVER_SLOTS.length,
  catalogueKinds: COVER_KINDS.length,
  catalogueCount: COVER_KIND_COUNT,
  maze: { walls: minWalls, doors: minDoors, rooms: minRooms, ok: mazeOk },
  structureFillPct: Number((minFill * 100).toFixed(1)),
  worstConeArea: Math.round(worstConeArea),
  worstConeLevel,
  coneLimit: Math.round(coneLimit),
  coneOk: worstConeArea < coneLimit,
};
const countsOk =
  actualLevels === LEVEL_COUNT &&
  actualLevels === 384 &&
  actualMedals === MEDAL_COUNT &&
  actualMedals === 1152 &&
  actualKinds === 20 &&
  actualCarriages === CARRIAGE_COUNT &&
  actualStops === STOP_COUNT &&
  guardCountOk &&
  minCoversPerLevel === COVER_SLOTS.length &&
  minCoversPerLevel >= 20 &&
  minKindsPerLevel >= 7 &&
  minCoverSide >= 36 &&
  mazeOk &&
  minFill >= 0.25 &&
  worstConeArea < coneLimit;

const t0 = performance.now();
const results = [];
let worstPeak = 0;
let worstPeakLevel = -1;
let worstTime = 0;
let slowestLevel = -1;
let escapedCount = 0;
const gradeCounts = { S: 0, A: 0, B: 0, F: 0 };
let medalTotal = 0;
let tollTotal = 0;
let netTotal = 0;
const failures = [];

for (const lv of levels) {
  const run = runBot(lv);
  const grade = run.result ? run.result.grade : 'F';
  gradeCounts[grade] += 1;
  if (run.escaped) escapedCount += 1;
  if (run.peak > worstPeak) {
    worstPeak = run.peak;
    worstPeakLevel = lv.index;
  }
  if (run.time > worstTime) {
    worstTime = run.time;
    slowestLevel = lv.index;
  }
  if (run.result) {
    const m = run.result.medals;
    medalTotal += (m.ghost ? 1 : 0) + (m.swift ? 1 : 0) + (m.carry ? 1 : 0);
    tollTotal += run.result.tolls;
    netTotal += run.result.payout.net;
  }
  if (!run.escaped || run.peak >= 100) {
    failures.push({ level: lv.index + 1, status: run.status, peak: run.peak, time: Number(run.time.toFixed(2)), wp: run.wp });
  }
  results.push({
    level: lv.index + 1,
    escaped: run.escaped,
    time: Number(run.time.toFixed(2)),
    par: lv.par,
    peak: run.peak,
    grade,
    tolls: run.tolls,
    net: run.result ? run.result.payout.net : 0,
    wp: run.wp,
  });
}
const botMs = performance.now() - t0;

// Control: the same route with safety off (blind rushing).
let rushCaught = 0;
let rushEscaped = 0;
let rushPeakSum = 0;
for (const lv of levels) {
  const run = runRushBot(lv, { maxTime: 40 });
  if (run.escaped) rushEscaped += 1;
  else rushCaught += 1;
  rushPeakSum += run.peak;
}

const summary = {
  counts,
  countsOk,
  bot: {
    levels: results.length,
    escaped: escapedCount,
    failed: failures.length,
    failures: failures.slice(0, 12),
    worstPeak,
    worstPeakLevel: worstPeakLevel + 1,
    worstTime: Number(worstTime.toFixed(2)),
    slowestLevel: slowestLevel + 1,
    gradeCounts,
    medalsEarnedByBot: medalTotal,
    medalSlots: actualMedals,
    tollTotal,
    netTotal,
    ms: Math.round(botMs),
  },
  rushBot: {
    escaped: rushEscaped,
    caught: rushCaught,
    avgPeak: Number((rushPeakSum / levels.length).toFixed(1)),
  },
  worstLevels: results
    .slice()
    .sort((a, b) => b.peak - a.peak || b.time - a.time)
    .slice(0, 8),
};

console.log(JSON.stringify(summary, null, 2));
if (!countsOk || failures.length > 0) process.exitCode = 1;
