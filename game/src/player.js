// The thief: movement with cover sliding, carrying slowdown, dash, wait and the facing used
// for coin throws. All collision is axis-separated circle-against-rectangle against the
// carriage covers and the floor bounds.
import { LAYOUT, PLAYER } from './config.js';
import { circleRectOverlap } from './geometry.js';
import { resetGuardSuspicion } from './detection.js';

const FLOOR = LAYOUT.floor;

export function createPlayer(level) {
  return {
    x: level.start.x,
    y: level.start.y,
    facing: -Math.PI / 2,
    caseState: 'none',
    waitLeft: 0,
    waitTotal: 0,
    dashLeft: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirY: 0,
    moving: false,
    stepPhase: 0,
  };
}

export function playerBlocked(x, y, covers) {
  const r = PLAYER.radius;
  if (x < FLOOR.x + r || x > FLOOR.x + FLOOR.w - r || y < FLOOR.y + r || y > FLOOR.y + FLOOR.h - r) return true;
  for (let i = 0; i < covers.length; i += 1) {
    if (circleRectOverlap(x, y, r, covers[i])) return true;
  }
  return false;
}

export function movePlayer(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx;
  if (!playerBlocked(nx, p.y, state.level.covers)) p.x = nx;
  const ny = p.y + dy;
  if (!playerBlocked(p.x, ny, state.level.covers)) p.y = ny;
}

export function updatePlayer(state, input, dt) {
  const p = state.player;
  if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  if (p.waitLeft > 0) {
    p.waitLeft -= dt;
    p.moving = false;
    if (p.waitLeft <= 0) {
      p.waitLeft = 0;
      state.events.push('waitDone');
      resetGuardSuspicion(state);
      state.messages.push({ text: 'WAIT done: conductors calmed, WARY reset', ttl: 2.6, tone: 'good' });
    }
    return;
  }
  let mx = input.mx || 0;
  let my = input.my || 0;
  const len = Math.hypot(mx, my);
  if (len > 1e-6) {
    mx /= len;
    my /= len;
    p.facing = Math.atan2(my, mx);
  }
  if (p.dashLeft > 0) {
    p.dashLeft -= dt;
    movePlayer(state, p.dashDirX * PLAYER.dashSpeed * dt, p.dashDirY * PLAYER.dashSpeed * dt);
    p.moving = true;
    if (p.dashLeft <= 0) p.dashLeft = 0;
    return;
  }
  if (len > 1e-6) {
    const speed = p.caseState === 'carried' ? PLAYER.carrySpeed : PLAYER.speed;
    movePlayer(state, mx * speed * dt, my * speed * dt);
    p.moving = true;
    p.stepPhase += dt * 9;
  } else {
    p.moving = false;
  }
}
