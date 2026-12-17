// Small 2D geometry helpers shared by movement, vision cones and the renderer.

export const TAU = Math.PI * 2;

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function dist2(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function normalizeAngle(a) {
  let out = a;
  while (out > Math.PI) out -= TAU;
  while (out < -Math.PI) out += TAU;
  return out;
}

export function angleDiff(a, b) {
  return normalizeAngle(a - b);
}

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function circleRectOverlap(cx, cy, radius, rect) {
  const nx = clamp(cx, rect.x, rect.x + rect.w);
  const ny = clamp(cy, rect.y, rect.y + rect.h);
  return dist2(cx, cy, nx, ny) < radius * radius;
}

export function segmentRectHit(x1, y1, x2, y2, rect) {
  // Liang-Barsky clip of the segment against the rectangle.
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - rect.x, rect.x + rect.w - x1, y1 - rect.y, rect.y + rect.h - y1];
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

export function rayRectDistance(ox, oy, dx, dy, rect, maxDist) {
  // Distance along a unit ray to the first hit on a rectangle, or maxDist when it misses.
  let t0 = 0;
  let t1 = maxDist;
  const p = [-dx, dx, -dy, dy];
  const q = [ox - rect.x, rect.x + rect.w - ox, oy - rect.y, rect.y + rect.h - oy];
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return maxDist;
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t1) return maxDist;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return maxDist;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 >= 0 && t0 <= maxDist ? t0 : maxDist;
}

export function triWave(u) {
  const m = ((u % 2) + 2) % 2;
  return 1 - Math.abs(m - 1);
}

export function rectsOverlap(a, b, pad = 0) {
  return a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
}
