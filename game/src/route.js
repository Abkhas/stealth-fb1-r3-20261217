// Route arrow: BFS over a 10 px grid of the carriage floor, keeping clear of walls and covers,
// then string-pulled into a short list of waypoints from the thief to the rear EXIT.
import { LAYOUT } from './config.js';
import { circleRectOverlap } from './maze.js';

const FLOOR = LAYOUT.floor;
const CELL = 10;
const CLEAR = 13;
const SMOOTH_CLEAR = 11;

function blocked(level, x, y, clear) {
  if (x < FLOOR.x + clear || x > FLOOR.x + FLOOR.w - clear) return true;
  if (y < FLOOR.y + clear || y > FLOOR.y + FLOOR.h - clear) return true;
  const walls = level.walls || [];
  for (let i = 0; i < walls.length; i += 1) {
    if (circleRectOverlap(x, y, clear, walls[i])) return true;
  }
  const covers = level.covers || [];
  for (let i = 0; i < covers.length; i += 1) {
    if (circleRectOverlap(x, y, clear, covers[i])) return true;
  }
  return false;
}

function segmentClear(level, ax, ay, bx, by, clear) {
  const d = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(d / 4));
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    if (blocked(level, ax + (bx - ax) * t, ay + (by - ay) * t, clear)) return false;
  }
  return true;
}

function nearestFreeCell(level, gx, gy, cols, rows) {
  const cx = Math.round((gx - FLOOR.x - CELL / 2) / CELL);
  const cy = Math.round((gy - FLOOR.y - CELL / 2) / CELL);
  let best = null;
  let bestD = Infinity;
  for (let r = 0; r <= 6; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const px = FLOOR.x + CELL / 2 + x * CELL;
        const py = FLOOR.y + CELL / 2 + y * CELL;
        if (blocked(level, px, py, CLEAR)) continue;
        const d = Math.hypot(px - gx, py - gy);
        if (d < bestD) { bestD = d; best = { x, y, px, py }; }
      }
    }
    if (best) return best;
  }
  return null;
}

export function findRoute(level, from, to) {
  const cols = Math.floor(FLOOR.w / CELL);
  const rows = Math.floor(FLOOR.h / CELL);
  const start = nearestFreeCell(level, from.x, from.y, cols, rows);
  const goal = nearestFreeCell(level, to.x, to.y, cols, rows);
  if (!start || !goal) return null;

  const total = cols * rows;
  const prev = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  const startIdx = start.y * cols + start.x;
  const goalIdx = goal.y * cols + goal.x;
  queue[tail++] = startIdx;
  prev[startIdx] = startIdx;

  while (head < tail) {
    const cur = queue[head++];
    if (cur === goalIdx) break;
    const cx = cur % cols;
    const cy = (cur - cx) / cols;
    const neighbors = [
      [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1],
    ];
    for (let i = 0; i < 4; i += 1) {
      const nx = neighbors[i][0];
      const ny = neighbors[i][1];
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (prev[ni] !== -1) continue;
      const px = FLOOR.x + CELL / 2 + nx * CELL;
      const py = FLOOR.y + CELL / 2 + ny * CELL;
      if (blocked(level, px, py, CLEAR)) continue;
      prev[ni] = cur;
      queue[tail++] = ni;
    }
  }
  if (prev[goalIdx] === -1) return null;

  const cells = [];
  let cur = goalIdx;
  while (cur !== startIdx) {
    const cx = cur % cols;
    const cy = (cur - cx) / cols;
    cells.push({ x: FLOOR.x + CELL / 2 + cx * CELL, y: FLOOR.y + CELL / 2 + cy * CELL });
    cur = prev[cur];
  }
  cells.push({ x: start.px, y: start.py });
  cells.reverse();

  const pts = [{ x: from.x, y: from.y }];
  for (let i = 0; i < cells.length; i += 1) {
    const prevPt = pts[pts.length - 1];
    if (Math.hypot(cells[i].x - prevPt.x, cells[i].y - prevPt.y) > 1.5) pts.push(cells[i]);
  }
  if (Math.hypot(to.x - pts[pts.length - 1].x, to.y - pts[pts.length - 1].y) > 1.5) pts.push({ x: to.x, y: to.y });

  // String-pull: skip intermediate grid points when the straight segment stays clear.
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let far = i + 1;
    for (let j = pts.length - 1; j > i + 1; j -= 1) {
      if (segmentClear(level, pts[i].x, pts[i].y, pts[j].x, pts[j].y, SMOOTH_CLEAR)) {
        far = j;
        break;
      }
    }
    out.push(pts[far]);
    i = far;
  }
  return out;
}
