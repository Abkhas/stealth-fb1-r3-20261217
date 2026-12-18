// Vision cones: narrow raycast wedges clipped by walls, cover and the carriage floor, plus the
// line-of-sight and close-cover hiding tests that decide whether a conductor can see the thief.
import { GUARD, LAYOUT } from './config.js';
import { clamp, dist, segmentRectHit, rayRectDistance, angleDiff } from './geometry.js';
import { WALLS, wallBlocks, rayWallDistance } from './maze.js';

function inflate(rect, pad) {
  return { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 };
}

export function coverBlocks(ax, ay, bx, by, covers, pad = 2) {
  for (let i = 0; i < covers.length; i += 1) {
    if (segmentRectHit(ax, ay, bx, by, inflate(covers[i], pad))) return true;
  }
  return false;
}

export function closestPointOnRect(px, py, rect) {
  return { x: clamp(px, rect.x, rect.x + rect.w), y: clamp(py, rect.y, rect.y + rect.h) };
}

// True when the thief stands within closeHide of a cover that lies nearer the conductor than
// the thief does: the cover hides the thief even when a cone edge slips past it.
export function coverConceals(px, py, gx, gy, covers) {
  const d = dist(gx, gy, px, py);
  for (let i = 0; i < covers.length; i += 1) {
    const c = covers[i];
    const cp = closestPointOnRect(px, py, c);
    if (dist(px, py, cp.x, cp.y) > GUARD.closeHide) continue;
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;
    if (dist(gx, gy, cx, cy) < d - 4) return true;
  }
  return false;
}

export function floorRayExit(ox, oy, dx, dy, floor) {
  let t = Infinity;
  if (dx > 1e-9) t = Math.min(t, (floor.x + floor.w - ox) / dx);
  else if (dx < -1e-9) t = Math.min(t, (floor.x - ox) / dx);
  if (dy > 1e-9) t = Math.min(t, (floor.y + floor.h - oy) / dy);
  else if (dy < -1e-9) t = Math.min(t, (floor.y - oy) / dy);
  return Math.max(0, t);
}

export function conePolygon(guard, covers, walls = WALLS, rays = 28) {
  const half = guard.halfAngleNow ?? guard.halfAngle;
  const range = guard.rangeNow ?? guard.range;
  const floor = LAYOUT.floor;
  const pts = [[guard.x, guard.y]];
  for (let i = 0; i <= rays; i += 1) {
    const a = guard.facing - half + (2 * half * i) / rays;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let t = Math.min(range, floorRayExit(guard.x, guard.y, dx, dy, floor));
    t = Math.min(t, rayWallDistance(guard.x, guard.y, dx, dy, t, walls));
    for (let j = 0; j < covers.length; j += 1) {
      const hit = rayRectDistance(guard.x, guard.y, dx, dy, covers[j], t);
      if (hit < t) t = hit;
    }
    pts.push([guard.x + dx * t, guard.y + dy * t]);
  }
  return pts;
}

export function guardSeesPoint(guard, px, py, covers, walls = WALLS) {
  const d = dist(guard.x, guard.y, px, py);
  if (guard.visionOff) return { seen: false, dist: d, bump: false };
  if (wallBlocks(guard.x, guard.y, px, py, walls)) return { seen: false, dist: d, bump: false };
  const bump = d <= (guard.bumpRange ?? GUARD.bumpRange);
  if (!bump) {
    if (d > (guard.rangeNow ?? guard.range)) return { seen: false, dist: d, bump: false };
    const a = Math.atan2(py - guard.y, px - guard.x);
    if (Math.abs(angleDiff(a, guard.facing)) > (guard.halfAngleNow ?? guard.halfAngle)) return { seen: false, dist: d, bump: false };
    if (coverBlocks(guard.x, guard.y, px, py, covers)) return { seen: false, dist: d, bump: false };
    if (coverConceals(px, py, guard.x, guard.y, covers)) return { seen: false, dist: d, bump: false };
  }
  return { seen: true, dist: d, bump };
}

export function coneArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) * 0.5;
}
