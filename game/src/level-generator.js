// Level generator: one level index (0..383) becomes a playable carriage. The 8 cover slots get
// 8 kinds from the 20-kind catalogue (the centre slot always shows the level's featured kind,
// (index*7) mod 20, so every kind appears across the campaign), and the 4 conductors get
// stop-specific routes, speeds, cone ranges and a start offset that leaves the thief a fair
// opening window at the start mark.
import { GUARD, GUARD_STYLE, GUARD_ORDER, CLOCK } from './config.js';
import { COVER_KINDS, COVER_KIND_COUNT } from './cover-kinds.js';
import { levelMeta, STOP_COUNT } from './campaign.js';
import { createRandom, hash01 } from './random.js';
import { createPatrol, patrolAt } from './patrol.js';
import { guardSeesPoint } from './vision-cone.js';
import { dist } from './geometry.js';

export const START = { x: 56, y: 300 };
export const EXIT_RECT = { x: 622, y: 432, w: 92, h: 52 };
export const EXIT_CENTER = { x: 668, y: 458 };
export const CASE_POS = { x: 676, y: 172 };
export const CASE_RADIUS = 28;

// Guard lines: Ivo walks the left aisle (x=140), Sana the right aisle (x=620), Mara the top
// aisle (y=174) and Petr the bottom aisle (y=420). Their turnarounds sweep inward, so the
// cones fan across the cover field.
export const GUARD_LINES = {
  ivo: { x: 140, y0: 140, y1: 448 },
  sana: { x: 700, y0: 140, y1: 448 },
  mara: { y: 174, x0: 180, x1: 440 },
  petr: { y: 420, x0: 180, x1: 560 },
};

// Eight cover slots: six 84x84 blocks in a 3x2 field (66 px aisles between columns, a 44 px
// aisle between rows) plus two outer hides (top-left corner, right-strip hide). Every slot is
// clear of the guard lines and of the start, case and exit.
export const COVER_SLOTS = [
  { x: 180, y: 192, maxW: 84, maxH: 84 },
  { x: 330, y: 192, maxW: 84, maxH: 84 },
  { x: 480, y: 150, maxW: 84, maxH: 96 },
  { x: 180, y: 320, maxW: 84, maxH: 84 },
  { x: 330, y: 320, maxW: 84, maxH: 84 },
  { x: 480, y: 320, maxW: 84, maxH: 84 },
  { x: 40, y: 104, maxW: 72, maxH: 56 },
  { x: 644, y: 318, maxW: 52, maxH: 56 },
  { x: 104, y: 416, maxW: 72, maxH: 40 },
];

export const FEATURE_SLOT = 4;

// Per stop: [nearEnd, farEnd, flipped] for each conductor's corridor.
const STOP_ROUTES = [
  { mara: [200, 440, 0], ivo: [160, 430, 0], petr: [200, 540, 0], sana: [160, 430, 0] },
  { mara: [200, 440, 0], ivo: [160, 430, 0], petr: [200, 540, 1], sana: [160, 430, 1] },
  { mara: [220, 440, 1], ivo: [150, 440, 0], petr: [220, 520, 0], sana: [150, 440, 0] },
  { mara: [200, 440, 0], ivo: [160, 440, 1], petr: [200, 540, 1], sana: [160, 430, 0] },
  { mara: [190, 440, 0], ivo: [160, 440, 0], petr: [190, 550, 0], sana: [150, 440, 1] },
  { mara: [200, 440, 1], ivo: [150, 430, 0], petr: [200, 540, 0], sana: [160, 430, 1] },
  { mara: [210, 440, 0], ivo: [170, 430, 1], petr: [210, 530, 0], sana: [160, 440, 0] },
  { mara: [190, 440, 1], ivo: [150, 440, 0], petr: [180, 550, 1], sana: [150, 440, 0] },
];

const GUARD_BASE = {
  mara: { speed: 54, range: 220, detectRate: 140 },
  ivo: { speed: 48, range: 216, detectRate: 140 },
  petr: { speed: 50, range: 218, detectRate: 140 },
  sana: { speed: 52, range: 232, detectRate: 140 },
};

function guardWaypoints(id, route) {
  const [a, b, flip] = route;
  // turnDir is chosen so each turnaround sweeps inward across the carriage: top corridor
  // (mara) left end -1 / right end +1; bottom (petr) left +1 / right -1; left wall (ivo)
  // top +1 / bottom -1; right wall (sana) top -1 / bottom +1.
  const L = GUARD_LINES;
  if (id === 'mara') {
    const A = { x: a, y: L.mara.y, hold: 0.4, turnDir: -1 };
    const B = { x: b, y: L.mara.y, hold: 1.8, quirk: 'doze', turnDir: -1 };
    return flip ? [B, A] : [A, B];
  }
  if (id === 'ivo') {
    const A = { x: L.ivo.x, y: a, hold: 0.4, quirk: 'away', awayFacing: -Math.PI / 2, turnDir: 1 };
    const B = { x: L.ivo.x, y: b, hold: 1.4, quirk: 'away', awayFacing: Math.PI, turnDir: -1 };
    return flip ? [B, A] : [A, B];
  }
  if (id === 'petr') {
    const A = { x: a, y: L.petr.y, hold: 0.4, turnDir: -1 };
    const B = { x: b, y: L.petr.y, hold: 1.4, quirk: 'turn', turnSign: 1, turnDir: 1 };
    return flip ? [B, A] : [A, B];
  }
  // Sana turns toward the wall (outward) at both ends, so her turnarounds do not fan
  // across the carriage; her threat is the walk itself, along the right-hand aisle.
  const A = { x: L.sana.x, y: a, hold: 0.4, quirk: 'away', awayFacing: -Math.PI / 2, turnDir: 1 };
  const B = { x: L.sana.x, y: b, hold: 1.4, quirk: 'away', awayFacing: 0, turnDir: -1 };
  return flip ? [B, A] : [A, B];
}

function fits(kind, slot) {
  return kind.w <= slot.maxW && kind.h <= slot.maxH;
}

function placeCover(slot, kind, slotIndex) {
  const x = slot.x + Math.floor((slot.maxW - kind.w) / 2);
  const y = slot.y + Math.floor((slot.maxH - kind.h) / 2);
  return {
    x,
    y,
    w: kind.w,
    h: kind.h,
    kindId: kind.id,
    label: kind.label,
    color: kind.color,
    trim: kind.trim,
    motif: kind.motif,
    slot: slotIndex,
  };
}

export function featuredKindFor(index) {
  return COVER_KINDS[(((index * 7) % COVER_KIND_COUNT) + COVER_KIND_COUNT) % COVER_KIND_COUNT];
}

export function buildCovers(index) {
  const covers = [];
  const used = new Set();
  const featured = featuredKindFor(index);
  for (let s = 0; s < COVER_SLOTS.length; s += 1) {
    const slot = COVER_SLOTS[s];
    let kind;
    if (s === FEATURE_SLOT) {
      kind = featured;
    } else {
      const pool = COVER_KINDS.filter((k) => fits(k, slot));
      const rnd = createRandom((Math.imul(index + 1, 2654435761) ^ Math.imul(s + 3, 40503)) >>> 0);
      kind = null;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const pick = pool[Math.floor(rnd() * pool.length) % pool.length];
        if (!used.has(pick.id)) {
          kind = pick;
          break;
        }
      }
      if (!kind) kind = pool[Math.floor(rnd() * pool.length) % pool.length];
    }
    used.add(kind.id);
    covers.push(placeCover(slot, kind, s));
  }
  return covers;
}

function chooseOffset(index, guardIndex, patrol, probe, covers) {
  // Try seeded offsets until the start mark stays unseen and clear for the first 2.5 s.
  const base = hash01(index + 1, guardIndex + 1, 101);
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const off = ((base + attempt / 48) % 1) * patrol.period;
    let ok = true;
    // Sample finely and use the station-lit reach so turn sweeps cannot clip the start mark.
    const range = probe.range * CLOCK.stationRangeMul;
    const halfAngle = probe.halfAngle + CLOCK.stationAngleAdd;
    for (let t = 0; t <= 2.5 + 1e-6; t += 0.05) {
      const p = patrolAt(patrol, off + t);
      const g = { x: p.x, y: p.y, facing: p.facing, range, halfAngle, visionOff: p.visionOff };
      const look = guardSeesPoint(g, START.x, START.y, covers);
      if (look.seen || look.dist < 96) {
        ok = false;
        break;
      }
    }
    if (ok) return off;
  }
  return 0;
}

export function createLevel(index) {
  const meta = levelMeta(index);
  const { carriage, stop } = meta;
  const covers = buildCovers(index);
  const routes = STOP_ROUTES[(stop - 1) % STOP_ROUTES.length];
  const stopScale = 1 + (stop - 1) * 0.012;
  const carScale = 1 + (carriage - 1) * 0.001;

  const guards = GUARD_ORDER.map((id, gi) => {
    const base = GUARD_BASE[id];
    const style = GUARD_STYLE[id];
    const waypoints = guardWaypoints(id, routes[id]);
    const speed = base.speed * stopScale * carScale;
    const range = base.range + stop * 1.5 + (carriage % 6) * 1.2;
    const detectRate = base.detectRate + stop * 0.9 + (carriage % 8) * 0.35;
    const halfAngle = GUARD.halfAngle + (stop >= 5 ? 1.5 * (Math.PI / 180) : 0);
    const patrol = createPatrol({ waypoints, speed });
    const startOffset = chooseOffset(index, gi, patrol, { range, halfAngle }, covers);
    return {
      id,
      name: style.name,
      style,
      patrol,
      waypoints,
      speed,
      range,
      halfAngle,
      detectRate,
      startOffset,
      corridor: id === 'mara' ? 'top' : id === 'ivo' ? 'left' : id === 'petr' ? 'bottom' : 'right',
    };
  });

  return {
    index,
    meta,
    id: meta.id,
    carriage,
    stop,
    carriageName: meta.carriageName,
    stopName: meta.stopName,
    name: meta.name,
    code: meta.code,
    par: 20 + stop * 1.5,
    covers,
    guards,
    start: START,
    exitRect: EXIT_RECT,
    exitCenter: EXIT_CENTER,
    casePos: CASE_POS,
    caseRadius: CASE_RADIUS,
    coverSlots: COVER_SLOTS.length,
    coverKindCount: COVER_KIND_COUNT,
    stopCount: STOP_COUNT,
  };
}

export function levelCoverKinds(level) {
  return [...new Set(level.covers.map((c) => c.kindId))];
}
