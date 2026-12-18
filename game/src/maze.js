// Walled carriage maze: six rooms joined by a central passage and two vertical passages.
// All collision, line-of-sight and cone clipping read the same wall rectangles.

import { LAYOUT } from './config.js';

export const BOARD = LAYOUT.playfield;
export const FLOOR = LAYOUT.floor;

export const ROOMS = [
  { id: 'sleeperA', name: 'SLEEPER BAY A', short: 'SLEEPER A', x: 18, y: 44, w: 252, h: 186, tint: '#7b5a3f', label: { x: 213, y: 230 } },
  { id: 'sleeperB', name: 'SLEEPER BAY B', short: 'SLEEPER B', x: 326, y: 44, w: 246, h: 186, tint: '#765740', label: { x: 518, y: 230 } },
  { id: 'dining', name: 'DINING CAR', short: 'DINING', x: 628, y: 44, w: 234, h: 186, tint: '#7d5148', label: { x: 809, y: 230 } },
  { id: 'mail', name: 'MAIL CAR', short: 'MAIL', x: 18, y: 292, w: 252, h: 184, tint: '#6d5b3d', label: { x: 213, y: 286 } },
  { id: 'luggage', name: 'LUGGAGE CAGE', short: 'LUGGAGE', x: 326, y: 292, w: 246, h: 184, tint: '#70593a', label: { x: 518, y: 286 } },
  { id: 'cabin', name: 'CONDUCTOR CABIN', short: 'CABIN', x: 628, y: 292, w: 234, h: 184, tint: '#5b536f', label: { x: 809, y: 286 } },
];

export const ROOM_BY_ID = Object.fromEntries(ROOMS.map((r) => [r.id, r]));

export const CORRIDORS = [
  { id: 'hall', name: 'CENTRAL PASSAGE', x: 18, y: 236, w: 844, h: 50 },
  { id: 'v1', name: 'V1 PASSAGE', x: 276, y: 44, w: 44, h: 432 },
  { id: 'v2', name: 'V2 PASSAGE', x: 578, y: 44, w: 44, h: 432 },
];

export const DOORS = [
  { id: 'sleeperA-south', x: 120, y: 230, w: 36, h: 6, orient: 'h', room: 'sleeperA' },
  { id: 'sleeperB-south', x: 430, y: 230, w: 36, h: 6, orient: 'h', room: 'sleeperB' },
  { id: 'dining-south', x: 720, y: 230, w: 36, h: 6, orient: 'h', room: 'dining' },
  { id: 'mail-north', x: 120, y: 286, w: 36, h: 6, orient: 'h', room: 'mail' },
  { id: 'luggage-north', x: 430, y: 286, w: 36, h: 6, orient: 'h', room: 'luggage' },
  { id: 'cabin-north', x: 720, y: 286, w: 36, h: 6, orient: 'h', room: 'cabin' },
  { id: 'sleeperA-east', x: 270, y: 110, w: 6, h: 36, orient: 'v', room: 'sleeperA' },
  { id: 'mail-east', x: 270, y: 360, w: 6, h: 36, orient: 'v', room: 'mail' },
  { id: 'sleeperB-west', x: 320, y: 110, w: 6, h: 36, orient: 'v', room: 'sleeperB' },
  { id: 'luggage-west', x: 320, y: 360, w: 6, h: 36, orient: 'v', room: 'luggage' },
  { id: 'sleeperB-east', x: 572, y: 110, w: 6, h: 36, orient: 'v', room: 'sleeperB' },
  { id: 'luggage-east', x: 572, y: 360, w: 6, h: 36, orient: 'v', room: 'luggage' },
  { id: 'dining-west', x: 622, y: 130, w: 6, h: 36, orient: 'v', room: 'dining' },
  { id: 'cabin-west', x: 622, y: 360, w: 6, h: 36, orient: 'v', room: 'cabin' },
];

function hWall(x, y, w) { return { x, y, w, h: 6, axis: 'h' }; }
function vWall(x, y, h) { return { x, y, w: 6, h, axis: 'v' }; }

export const WALLS = [
  // outer carriage shell
  { x: 8, y: 34, w: 864, h: 10, outer: true },
  { x: 8, y: 476, w: 864, h: 10, outer: true },
  { x: 8, y: 34, w: 10, h: 452, outer: true },
  { x: 862, y: 34, w: 10, h: 452, outer: true },

  // top rooms -> central passage (door gaps left open)
  hWall(18, 230, 102), hWall(156, 230, 114),
  hWall(326, 230, 104), hWall(466, 230, 106),
  hWall(628, 230, 92), hWall(756, 230, 106),

  // bottom rooms -> central passage
  hWall(18, 286, 102), hWall(156, 286, 114),
  hWall(326, 286, 104), hWall(466, 286, 106),
  hWall(628, 286, 92), hWall(756, 286, 106),

  // left rooms <-> V1
  vWall(270, 44, 66), vWall(270, 146, 84),
  vWall(270, 292, 68), vWall(270, 396, 80),

  // V1 <-> middle rooms
  vWall(320, 44, 66), vWall(320, 146, 84),
  vWall(320, 292, 68), vWall(320, 396, 80),

  // middle rooms <-> V2
  vWall(572, 44, 66), vWall(572, 146, 84),
  vWall(572, 292, 68), vWall(572, 396, 80),

  // V2 <-> right rooms
  vWall(622, 44, 86), vWall(622, 166, 64),
  vWall(622, 292, 68), vWall(622, 396, 80),

  // corner posts close the six wall junctions
  { x: 270, y: 230, w: 6, h: 6, post: true }, { x: 270, y: 286, w: 6, h: 6, post: true },
  { x: 320, y: 230, w: 6, h: 6, post: true }, { x: 320, y: 286, w: 6, h: 6, post: true },
  { x: 572, y: 230, w: 6, h: 6, post: true }, { x: 572, y: 286, w: 6, h: 6, post: true },
  { x: 622, y: 230, w: 6, h: 6, post: true }, { x: 622, y: 286, w: 6, h: 6, post: true },
];

export const COVER_SLOTS = [
  // Sleeper Bay A
  { x: 36, y: 50, w: 84, h: 84, room: 'sleeperA' },
  { x: 156, y: 52, w: 84, h: 58, room: 'sleeperA' },
  { x: 36, y: 154, w: 72, h: 60, room: 'sleeperA' },
  { x: 168, y: 154, w: 72, h: 60, room: 'sleeperA' },
  // Sleeper Bay B
  { x: 338, y: 50, w: 84, h: 64, room: 'sleeperB' },
  { x: 456, y: 52, w: 84, h: 58, room: 'sleeperB' },
  { x: 338, y: 154, w: 72, h: 60, room: 'sleeperB' },
  { x: 470, y: 154, w: 72, h: 60, room: 'sleeperB' },
  // Dining Car
  { x: 640, y: 56, w: 76, h: 54, room: 'dining' },
  { x: 640, y: 176, w: 76, h: 46, room: 'dining' },
  { x: 780, y: 56, w: 68, h: 44, room: 'dining' },
  // Mail Car
  { x: 36, y: 300, w: 76, h: 52, room: 'mail' },
  { x: 160, y: 300, w: 76, h: 52, room: 'mail' },
  { x: 176, y: 404, w: 72, h: 44, room: 'mail' },
  // Luggage Cage
  { x: 338, y: 300, w: 76, h: 52, room: 'luggage' },
  { x: 470, y: 300, w: 76, h: 52, room: 'luggage' },
  { x: 338, y: 408, w: 76, h: 52, room: 'luggage' },
  { x: 470, y: 408, w: 76, h: 52, room: 'luggage' },
  // Conductor Cabin
  { x: 640, y: 300, w: 72, h: 48, room: 'cabin' },
  { x: 640, y: 410, w: 72, h: 48, room: 'cabin' },
];

export function pointInRect(x, y, r, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

export function circleRectOverlap(cx, cy, radius, r) {
  const nx = Math.max(r.x, Math.min(cx, r.x + r.w));
  const ny = Math.max(r.y, Math.min(cy, r.y + r.h));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < radius * radius;
}

export function rectsOverlap(a, b, pad = 0) {
  return a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
}

export function roomAt(x, y) {
  for (const r of ROOMS) {
    if (pointInRect(x, y, r)) return r.id;
  }
  return 'passage';
}

export function roomNameAt(x, y) {
  const id = roomAt(x, y);
  return ROOM_BY_ID[id]?.name || 'PASSAGE';
}

// Liang-Barsky segment/rectangle test. True when the segment touches the rectangle.
export function segmentIntersectsRect(ax, ay, bx, by, r) {
  const dx = bx - ax;
  const dy = by - ay;
  let t0 = 0;
  let t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [ax - r.x, r.x + r.w - ax, ay - r.y, r.y + r.h - ay];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return true;
}

export function wallBlocks(ax, ay, bx, by, walls = WALLS) {
  for (const w of walls) {
    if (segmentIntersectsRect(ax, ay, bx, by, w)) return true;
  }
  return false;
}

// Distance along a ray to the first wall hit, clamped to maxDist.
export function rayWallDistance(ox, oy, dx, dy, maxDist, walls = WALLS) {
  let best = maxDist;
  for (const w of walls) {
    let tmin = 0;
    let tmax = best;
    let hit = true;
    const axes = [
      [ox, dx, w.x, w.x + w.w],
      [oy, dy, w.y, w.y + w.h],
    ];
    for (const [o, d, lo, hi] of axes) {
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) { hit = false; break; }
      } else {
        let t1 = (lo - o) / d;
        let t2 = (hi - o) / d;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) { hit = false; break; }
      }
    }
    if (hit && tmin < best) best = Math.max(0, tmin);
  }
  return best;
}

export function wallArea() {
  let area = 0;
  for (const w of WALLS) area += w.w * w.h;
  return area;
}
