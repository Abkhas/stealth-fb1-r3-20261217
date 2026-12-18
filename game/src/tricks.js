// Priced tricks: BANK or CARRY the jewel case, WAIT ($44), coin lure ($18), dash ($28) and the
// one-shot brake cord (free, freezes the train clock 6 s, raises every conductor 28% WARY).
import { LAYOUT, PLAYER, PRICES } from './config.js';
import { clamp, dist } from './geometry.js';
import { pointInRect } from './maze.js';
import { emitNoise } from './noise.js';
import { brakeHeat, resetGuardSuspicion } from './detection.js';

const FLOOR = LAYOUT.floor;

export function nearCase(state) {
  const p = state.player;
  const c = state.level.casePos;
  return p.caseState === 'none' && dist(p.x, p.y, c.x, c.y) <= PLAYER.interactRange;
}

export function takeCase(state, mode) {
  if (state.status !== 'play' || !nearCase(state)) return false;
  const p = state.player;
  if (mode === 'carry') {
    p.caseState = 'carried';
    state.events.push('carry');
    state.messages.push({ text: 'CARRY: +$570 risk, slower, +2% carry heat/s', ttl: 3.2, tone: 'warn' });
  } else {
    p.caseState = 'banked';
    resetGuardSuspicion(state);
    state.caseBankedAt = state.time;
    state.events.push('bank');
    state.messages.push({ text: 'BANK: $1,140 secured, heat cleared, reach EXIT', ttl: 3.2, tone: 'good' });
  }
  return true;
}

export function startWait(state) {
  const p = state.player;
  if (state.status !== 'play' || p.waitLeft > 0 || p.dashLeft > 0) return false;
  state.tolls += PRICES.wait;
  p.waitLeft = PRICES.waitTime;
  p.waitTotal = PRICES.waitTime;
  state.events.push('wait');
  state.messages.push({ text: `WAIT 3.2s (-$${PRICES.wait}): guards calm at the end`, ttl: 2.4, tone: 'info' });
  return true;
}

export function startDash(state, mx, my) {
  const p = state.player;
  if (state.status !== 'play' || p.dashCooldown > 0 || p.dashLeft > 0 || p.waitLeft > 0) return false;
  let dx = mx || 0;
  let dy = my || 0;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) {
    dx = Math.cos(p.facing);
    dy = Math.sin(p.facing);
  } else {
    dx /= len;
    dy /= len;
  }
  state.tolls += PRICES.dash;
  p.dashDirX = dx;
  p.dashDirY = dy;
  p.dashLeft = PLAYER.dashTime;
  p.dashCooldown = PLAYER.dashCooldown;
  emitNoise(state, p.x, p.y, PRICES.coinNoise, 'dash', 0.8);
  state.events.push('dash');
  state.messages.push({ text: `DASH (-$${PRICES.dash}): 0.2s burst, noise 2 tiles`, ttl: 2.0, tone: 'info' });
  return true;
}

function coinBlocked(state, x, y) {
  if (x < FLOOR.x + 8 || x > FLOOR.x + FLOOR.w - 8 || y < FLOOR.y + 8 || y > FLOOR.y + FLOOR.h - 8) return true;
  const walls = state.level.walls || [];
  for (let i = 0; i < walls.length; i += 1) {
    if (pointInRect(x, y, walls[i], 6)) return true;
  }
  for (let i = 0; i < state.level.covers.length; i += 1) {
    if (pointInRect(x, y, state.level.covers[i], 6)) return true;
  }
  return false;
}

function coinLanding(state) {
  const p = state.player;
  const tries = [PRICES.coinRange, 64, 34];
  for (let i = 0; i < tries.length; i += 1) {
    const d = tries[i];
    const lx = clamp(p.x + Math.cos(p.facing) * d, FLOOR.x + 14, FLOOR.x + FLOOR.w - 14);
    const ly = clamp(p.y + Math.sin(p.facing) * d, FLOOR.y + 14, FLOOR.y + FLOOR.h - 14);
    if (!coinBlocked(state, lx, ly)) return { x: lx, y: ly };
  }
  return { x: p.x, y: p.y };
}

export function throwCoin(state) {
  if (state.status !== 'play' || state.player.waitLeft > 0) return false;
  state.tolls += PRICES.coin;
  const land = coinLanding(state);
  state.coins.push({ x: land.x, y: land.y, left: PRICES.coinDistract, total: PRICES.coinDistract });
  emitNoise(state, land.x, land.y, PRICES.coinNoise, 'coin', PRICES.coinDistract);
  state.events.push('coin');
  state.messages.push({ text: `COIN (-$${PRICES.coin}): noise 2 tiles, distracts 2.2s`, ttl: 2.2, tone: 'info' });
  return true;
}

export function pullBrake(state) {
  if (state.status !== 'play' || state.brakeUsed) return false;
  state.brakeUsed = true;
  state.clockPause = PRICES.brakePause;
  const p = state.player;
  emitNoise(state, p.x, p.y, PRICES.brakeNoise, 'brake', PRICES.brakeDistract);
  brakeHeat(state);
  state.events.push('brake');
  state.messages.push({ text: 'BRAKE CORD: clock frozen 6.0s, every conductor +28% WARY', ttl: 3.2, tone: 'warn' });
  return true;
}
