// Bot solver: a deterministic route follower with a local safety lookahead. It walks the same
// simulation the player does, predicts each conductor from the pure patrol schedule, and picks
// the direction (or a short wait) that keeps it out of cones, bumps and lit floor. The same
// route with safety off is the "rush bot" used to show that blind rushing gets caught.
import { CLOCK, STEP, PLAYER, GUARD } from './config.js';
import { createSimulation, stepSimulation } from './simulation.js';
import { clockStateAt } from './train-clock.js';
import { patrolAt } from './patrol.js';
import { guardSeesPoint } from './vision-cone.js';
import { playerBlocked } from './player.js';
import { dist, clamp } from './geometry.js';

// Patrol windows the route waits for. Sana (east line) sweeps the right-hand pockets: the
// case pocket is safe while she walks south (away from it) or holds at the top, and the exit
// pocket is safe while she walks north (away from it) or holds at the bottom.
function sanaPhase(state) {
  const g = state.guards[3];
  const p = patrolAt(g.patrol, g.patrolTime);
  if (p.state === 'patrol') return Math.sin(p.facing) > 0.5 ? 'south' : 'north';
  return p.y < 300 ? 'top' : 'bottom';
}

function sanaPocketOpen(state) {
  const g = state.guards[3];
  return sanaPhase(state) === 'south' && g.y <= 230;
}

// Ivo's line crosses the first leg. Cross behind him once he is in the south half walking
// south, or while he holds and turns at his bottom end.
function ivoCrossOpen(state) {
  const g = state.guards[1];
  if (g.state === 'patrol') return Math.sin(g.facing) > 0.5 && g.y > 300;
  return g.y > 400;
}

// The exit run is a 2.6 s dash from the waiting pocket at (447,298) to the exit strip.
// Sana must be walking north (away), holding at the bottom, at the top with a full climb
// ahead, or still low on a southward walk. Petr must be walking west, or still near his
// west end: his east-end hold and southward sweep both cover the exit strip.
function exitRunOpen(state) {
  const s = state.guards[3];
  if (s.state === 'patrol') {
    const north = Math.sin(s.facing) < -0.3;
    if (!north && s.y < 385) return false;
  } else if (s.y > 175 && s.y < 420) {
    return false;
  }
  const p = state.guards[2];
  if (p.state === 'patrol') return Math.cos(p.facing) < -0.3 || p.x < 235;
  return p.x < 235;
}

export const BOT_ROUTE = [
  { x: 56, y: 300 },
  { x: 200, y: 298, gate: ivoCrossOpen },
  { x: 297, y: 298 },
  { x: 447, y: 298, gate: sanaPocketOpen },
  { x: 560, y: 298 },
  { x: 594, y: 298 },
  { x: 594, y: 180 },
  { x: 640, y: 160 },
  { x: 676, y: 172, act: 'bank' },
  { x: 594, y: 190 },
  { x: 594, y: 298 },
  { x: 447, y: 298 },
  { x: 560, y: 298, gate: exitRunOpen },
  { x: 594, y: 340 },
  { x: 594, y: 390 },
  { x: 668, y: 458, exit: true },
];

// The lookahead judges cones a little wider than they really are, so a plan never rides the
// exact edge of a cone where a fraction of a second of drift would get the bot glimpsed.
const LOOK_MARGIN = 6;
const LOOK_ANGLE_MARGIN = (2.5 * Math.PI) / 180;

const DIRS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];

function walk(x, y, ux, uy, speed, covers, seconds, substeps = 2) {
  const dt = seconds / substeps;
  let px = x;
  let py = y;
  for (let i = 0; i < substeps; i += 1) {
    const nx = px + ux * speed * dt;
    if (!playerBlocked(nx, py, covers)) px = nx;
    const ny = py + uy * speed * dt;
    if (!playerBlocked(px, ny, covers)) py = ny;
  }
  return { x: px, y: py };
}

// Where a conductor will be at t seconds from now, given its current frozen windows
// (distraction, investigate stare) and any glimpse the lookahead has already predicted.
function poseAt(g, t, alerted) {
  let frozen = 0;
  if (g.distract) {
    if (t <= g.distract.left) return { x: g.x, y: g.y, facing: g.distractFacing, visionOff: false };
    frozen += g.distract.left;
  }
  if (g.investigateLeft > 0) {
    if (t <= frozen + g.investigateLeft) return { x: g.x, y: g.y, facing: g.investigateFacing, visionOff: false };
    frozen += g.investigateLeft;
  }
  if (alerted) {
    if (t <= alerted.until) return { x: alerted.x, y: alerted.y, facing: alerted.facing, visionOff: false };
    const p = patrolAt(g.patrol, alerted.patrolTime + (t - alerted.until));
    return { x: p.x, y: p.y, facing: p.facing, visionOff: p.visionOff };
  }
  const pt = g.patrolTime + Math.max(0, t - frozen);
  const p = patrolAt(g.patrol, pt);
  return { x: p.x, y: p.y, facing: p.facing, visionOff: p.visionOff };
}

// After reaching a pass-through waypoint the bot keeps walking toward the next ungated
// waypoint, so the lookahead judges the real route instead of a bot frozen at the waypoint.
function rolloutTargets(route, wpIndex, target) {
  const list = [{ x: target.x, y: target.y, exit: Boolean(target.exit) }];
  if (!route || wpIndex < 0) return list;
  for (let j = wpIndex + 1; j < route.length; j += 1) {
    const wp = route[j];
    if (wp.gate) break;
    list.push({ x: wp.x, y: wp.y, exit: Boolean(wp.exit) });
    if (wp.exit) break;
  }
  return list;
}

function evaluate(state, ux, uy, speed, horizon, covers, target, targets) {
  let x = state.player.x;
  let y = state.player.y;
  let closest = Infinity;
  const alerted = new Array(state.guards.length).fill(null);
  const sus = state.guards.map((g) => g.suspicion);
  const carrying = state.player.caseState === 'carried';
  const steps = Math.max(1, Math.round(horizon / 0.15));
  const dt = horizon / steps;
  let maxSus = 0;
  let seenSamples = 0;
  let arrived = false;
  let ti = 0;
  let cur = targets[0];
  let dirX = ux;
  let dirY = uy;
  // A self-target means "wait here": the bot is already there, so it must not count as
  // arrived (that would end the lookahead before any risk is evaluated).
  const waiting = dist(state.player.x, state.player.y, cur.x, cur.y) < 1.5;
  for (let i = 1; i <= steps; i += 1) {
    const t = i * dt;
    const px = x;
    const py = y;
    const moved = walk(x, y, dirX, dirY, speed, covers, dt, 2);
    x = moved.x;
    y = moved.y;
    // Sample along the 0.15 s stride too: a 20 px step can jump clean over a waypoint.
    for (let k = 1; k <= 2; k += 1) {
      const f = k / 3;
      const sd = dist(px + (x - px) * f, py + (y - py) * f, target.x, target.y);
      if (sd < closest) closest = sd;
    }
    const dOrig = dist(x, y, target.x, target.y);
    if (dOrig < closest) closest = dOrig;
    // Same 10 px arrival radius as the waypoint advance in runBot, so a 20 px stride that
    // passes just beside a waypoint still counts as reaching it.
    let reached = false;
    if (!(waiting && ti === 0) && dist(x, y, cur.x, cur.y) <= 10) {
      if (ti === 0) closest = 0;
      if (cur.exit || ti + 1 >= targets.length) {
        arrived = true;
        reached = true;
      } else {
        ti += 1;
        cur = targets[ti];
        const len = dist(x, y, cur.x, cur.y) || 1;
        dirX = (cur.x - x) / len;
        dirY = (cur.y - y) / len;
      }
    }
    const clock = clockStateAt(state.clockPause > 0 ? state.clockTime : state.clockTime + t);
    const inBand = x >= clock.x && x <= clock.x2;
    const light = inBand ? CLOCK.lightInBand : CLOCK.lightOut;
    for (let gi = 0; gi < state.guards.length; gi += 1) {
      const g = state.guards[gi];
      const pp = poseAt(g, t, alerted[gi]);
      const rangeNow = g.range * clock.rangeMul;
      const look = guardSeesPoint(
        { x: pp.x, y: pp.y, facing: pp.facing, rangeNow: rangeNow + LOOK_MARGIN, halfAngleNow: g.halfAngle + clock.angleAdd + LOOK_ANGLE_MARGIN, visionOff: pp.visionOff },
        x,
        y,
        covers,
      );
      if (look.seen) {
        const prox = 1.5 - 0.9 * clamp(look.dist / rangeNow, 0, 1);
        const gain = g.detectRate * prox * light * (carrying ? 1.25 : 1) * (look.bump ? 2.2 : 1);
        sus[gi] = Math.min(100, sus[gi] + gain * dt);
        seenSamples += 1;
        // A glimpsed conductor stops and stares at the spot where it glimpsed the thief.
        if (sus[gi] >= GUARD.suspiciousAt) {
          if (alerted[gi] === null) {
            alerted[gi] = {
              x: pp.x,
              y: pp.y,
              facing: Math.atan2(y - pp.y, x - pp.x),
              until: t + GUARD.investigateTime,
              patrolTime: g.patrolTime + Math.max(0, t - (g.distract ? g.distract.left : 0) - g.investigateLeft),
            };
          } else {
            alerted[gi].until = t + GUARD.investigateTime;
          }
        }
      } else {
        sus[gi] = Math.max(0, sus[gi] - GUARD.coolRate * dt * (inBand ? 1.25 : 1));
      }
      if (sus[gi] > maxSus) maxSus = sus[gi];
    }
    // The arrival sample is judged too: standing on the target can still be in a cone.
    if (reached) break;
  }
  const finalMax = sus.length ? Math.max(...sus) : 0;
  const risk = maxSus + 0.35 * finalMax + 0.4 * seenSamples;
  const closestDist = closest === Infinity ? dist(x, y, target.x, target.y) : closest;
  // Progress is measured at the end of the horizon, so drifting sideways or backwards scores
  // worse than standing still and the bot waits out a passing cone instead of wandering.
  const endDist = arrived ? 0 : dist(x, y, target.x, target.y);
  return { risk, closest: Math.min(closestDist, dist(state.player.x, state.player.y, target.x, target.y)), endDist };
}

export function botCandidates(state, target, memory, safety, route = null, wpIndex = -1) {
  const targets = rolloutTargets(route, wpIndex, target);
  const p = state.player;
  const covers = state.level.covers;
  const speed = p.caseState === 'carried' ? PLAYER.carrySpeed : PLAYER.speed;
  const horizon = memory.impatient ? 1.5 : 2.1;
  const riskWeight = !safety ? 0 : memory.impatient ? 1.5 : 4;
  const dNow = dist(p.x, p.y, target.x, target.y);
  const list = [];
  for (let i = 0; i < DIRS.length; i += 1) {
    const dx = DIRS[i][0];
    const dy = DIRS[i][1];
    const len = Math.hypot(dx, dy);
    const ux = len > 0 ? dx / len : 0;
    const uy = len > 0 ? dy / len : 0;
    if (len > 0 && playerBlocked(p.x + ux * 4, p.y + uy * 4, covers)) continue;
    const ev = evaluate(state, ux, uy, speed, horizon, covers, target, targets);
    const progress = dNow - ev.closest;
    let score = ev.risk * riskWeight - progress * 1.5;
    if (len === 0) {
      score += safety ? 0.15 : 50;
    } else if (progress <= 0.01) {
      // Moving without getting closer costs a little, so the bot waits out a passing cone
      // instead of drifting sideways into a corner.
      score += 0.3;
    } else if (memory.lastUx === ux && memory.lastUy === uy) {
      score -= 0.02;
    }
    list.push({ score, ux, uy, risk: ev.risk, progress, dx, dy });
  }
  return list;
}

function decide(state, target, memory, safety, route = null, wpIndex = -1) {
  const list = botCandidates(state, target, memory, safety, route, wpIndex);
  let best = null;
  for (let i = 0; i < list.length; i += 1) {
    if (best === null || list[i].score < best.score) best = list[i];
  }
  if (!best) return { ux: 0, uy: 0, risk: 0, progress: 0 };
  return best;
}

export function runBot(level, options = {}) {
  const safety = options.safety !== false;
  const route = options.route ?? BOT_ROUTE;
  const maxTime = options.maxTime ?? 75;
  const state = createSimulation(level);
  const input = { mx: 0, my: 0, actions: {} };
  const memory = {
    lastUx: 0,
    lastUy: 0,
    impatient: false,
    anchorX: state.player.x,
    anchorY: state.player.y,
    anchorT: 0,
    bestDist: Infinity,
    bestT: 0,
    retreat: false,
    safeX: state.player.x,
    safeY: state.player.y,
  };
  let wp = 0;
  let steps = 0;
  const maxSteps = Math.ceil(maxTime / STEP);
  let bankedAt = null;

  while (state.status === 'play' && steps < maxSteps) {
    const p = state.player;
    while (wp < route.length) {
      const def = route[wp];
      if (def.act === 'bank' || def.act === 'carry') {
        if (p.caseState !== 'none') {
          wp += 1;
          continue;
        }
        break;
      }
      if (safety && def.gate && !def.gate(state)) break;
      if (dist(p.x, p.y, def.x, def.y) < (def.gate ? 14 : 10)) {
        wp += 1;
        continue;
      }
      break;
    }
    if (wp >= route.length) break;
    const def = route[wp];
    const gated = safety && Boolean(def.gate) && !def.gate(state);
    // While a gate is closed, wait in place: the target is the current spot, so moving
    // costs a little and only a real risk of being seen makes the bot step aside.
    let target = gated ? { x: p.x, y: p.y } : def;
    if (gated) {
      memory.retreat = false;
      memory.bestDist = Infinity;
      memory.bestT = state.time;
    }
    if (memory.retreat) target = route[Math.max(0, wp - 1)];
    input.actions = {};
    if ((def.act === 'bank' || def.act === 'carry') && p.caseState === 'none' && !gated) {
      target = level.casePos;
      if (dist(p.x, p.y, level.casePos.x, level.casePos.y) <= 52) {
        input.actions[def.act] = true;
        wp += 1;
      }
    }
    const choice = decide(state, target, memory, safety, route, gated || memory.retreat ? -1 : wp);
    input.mx = choice.ux;
    input.my = choice.uy;
    memory.lastUx = choice.ux;
    memory.lastUy = choice.uy;

    if (options.trace && steps % 30 === 0) {
      const sg = state.guards.find((g) => g.id === 'sana');
      const pg = state.guards.find((g) => g.id === 'petr');
      options.trace({ t: state.time, wp, x: state.player.x, y: state.player.y, ux: choice.ux, uy: choice.uy, risk: choice.risk, progress: choice.progress, impatient: memory.impatient, sana: sg ? { state: sg.state, y: sg.y, facing: sg.facing } : null, petr: pg ? { state: pg.state, x: pg.x, facing: pg.facing } : null });
    }
    if (options.onDecision) options.onDecision(state, wp, target, memory, safety, choice);
    stepSimulation(state, input, STEP);
    steps += 1;

    // Retreat: if the bot stops making progress toward the current target, fall back to the
    // last spot where it was completely unseen, then try again.
    const dTarget = dist(state.player.x, state.player.y, target.x, target.y);
    if (memory.retreat) {
      if (dTarget < 12) {
        memory.retreat = false;
        memory.bestDist = Infinity;
        memory.bestT = state.time;
      }
    } else if (dTarget < memory.bestDist - 4) {
      memory.bestDist = dTarget;
      memory.bestT = state.time;
    } else if (state.time - memory.bestT > 1.3 && dTarget > 30 && (choice.ux !== 0 || choice.uy !== 0)) {
      memory.retreat = true;
    }
    if (wp !== memory.lastWp) {
      memory.lastWp = wp;
      memory.bestDist = Infinity;
      memory.bestT = state.time;
      memory.retreat = false;
    }

    if (state.player.caseState === 'banked' && bankedAt === null) bankedAt = state.time;

    // Impatience: if the bot has not left a small circle for 2.5 s, lower the safety weight.
    const moved = dist(state.player.x, state.player.y, memory.anchorX, memory.anchorY);
    if (moved > 22) {
      memory.anchorX = state.player.x;
      memory.anchorY = state.player.y;
      memory.anchorT = state.time;
      memory.impatient = false;
    } else if (state.time - memory.anchorT > 2.5) {
      memory.impatient = true;
    }
  }

  const result = state.result ?? null;
  return {
    levelIndex: level.index,
    status: state.status,
    escaped: state.status === 'escaped',
    time: state.time,
    peak: state.peak,
    tolls: state.tolls,
    wary: state.waryPct,
    caseState: state.player.caseState,
    wp,
    steps,
    bankedAt,
    result,
    state,
  };
}

// A blind rusher: no route, no gates and no lookahead. It walks straight at the jewel case,
// banks it, then walks straight at the EXIT, sliding around whatever cover is in the way.
export const RUSH_ROUTE = Object.freeze([
  Object.freeze({ x: 676, y: 172, act: 'bank' }),
  Object.freeze({ x: 668, y: 458, exit: true }),
]);

export function runRushBot(level, options = {}) {
  return runBot(level, { ...options, safety: false, route: RUSH_ROUTE });
}
