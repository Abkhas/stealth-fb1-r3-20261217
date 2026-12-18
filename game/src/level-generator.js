// Level generator: one level index (0..383) becomes a playable walled carriage. The 20 cover
// slots get 20 kinds from the catalogue (the feature slot always shows the level's featured
// kind, (index*7) mod 20, so every kind appears across the campaign), and the 4 conductors get
// stop-specific routes, speeds, cone ranges and a start offset that leaves the thief a fair
// opening window at the start mark in the Mail Car.
import { GUARD, GUARD_STYLE, GUARD_ORDER, CLOCK } from './config.js';
import { COVER_KINDS, COVER_KIND_COUNT } from './cover-kinds.js';
import { levelMeta, STOP_COUNT, CARRIAGE_COUNT } from './campaign.js';
import { createRandom, hash01 } from './random.js';
import { createPatrol, patrolAt } from './patrol.js';
import { guardSeesPoint } from './vision-cone.js';
import { WALLS, ROOMS, DOORS, COVER_SLOTS as MAZE_COVER_SLOTS } from './maze.js';

export const START = { x: 56, y: 436 };
export const EXIT_RECT = { x: 774, y: 332, w: 84, h: 132 };
export const EXIT_CENTER = { x: 816, y: 398 };
export const CASE_POS = { x: 760, y: 128 };
export const CASE_RADIUS = 28;

export const COVER_SLOTS = MAZE_COVER_SLOTS;
export const FEATURE_SLOT = 0;

export const GUARD_LINES = {
  mara: { y: 261 },
  ivo: { x: 298 },
  petr: { y: 378 },
  sana: { x: 600, a: { x: 700, y: 148 }, d: { x: 700, y: 378 } },
};

function guardWaypoints(id, stop, flip) {
  const k = (stop - 1) % 4;
  if (id === 'mara') {
    const A = { x: 88 + k * 4, y: 261, hold: 0.4, turnDir: -1 };
    const B = { x: 692 + (k % 3) * 4, y: 261, hold: 1.8, quirk: 'doze', turnDir: -1 };
    return flip ? [B, A] : [A, B];
  }
  if (id === 'ivo') {
    const A = { x: 298, y: 92 + k * 4, hold: 0.4, quirk: 'away', awayFacing: -Math.PI / 2, turnDir: 1 };
    const B = { x: 298, y: 416 + k * 4, hold: 1.4, quirk: 'away', awayFacing: Math.PI / 2, turnDir: -1 };
    return flip ? [B, A] : [A, B];
  }
  if (id === 'petr') {
    const A = { x: 80 + k * 4, y: 378, hold: 0.4, turnDir: -1 };
    const B = { x: 528 + k * 4, y: 378, hold: 1.4, quirk: 'turn', turnSign: 1, turnDir: 1 };
    return flip ? [B, A] : [A, B];
  }
  // Sana loops Dining Car -> V2 -> Conductor Cabin -> V2 -> Dining Car. At A she faces east
  // over the jewel case; at D she faces east over the EXIT gate.
  const ax = 696 + (k % 3) * 2;
  const dx = 696 + ((k + 1) % 3) * 2;
  const bx = 598 + (k % 3) * 2;
  const holdA = 1.0 + (k % 3) * 0.1;
  const holdD = 1.2 + ((k + 1) % 3) * 0.1;
  const A = { x: ax, y: 148, hold: holdA, turnDir: 1 };
  const B = { x: bx, y: 148, hold: 0.25, turnDir: -1 };
  const C = { x: bx, y: 378, hold: 0.25, turnDir: -1 };
  const D = { x: dx, y: 378, hold: holdD, turnDir: 1 };
  const C2 = { x: bx, y: 378, hold: 0.25, turnDir: 1 };
  const B2 = { x: bx, y: 148, hold: 0.25, turnDir: 1 };
  return [A, B, C, D, C2, B2];
}

const GUARD_BASE = {
  mara: { speed: 54, range: 152, detectRate: 140 },
  ivo: { speed: 48, range: 150, detectRate: 140 },
  petr: { speed: 50, range: 152, detectRate: 140 },
  sana: { speed: 52, range: 156, detectRate: 140 },
};

function fits(kind, slot) {
  return kind.w <= slot.w && kind.h <= slot.h;
}

function placeCover(slot, kind, slotIndex) {
  // Scale the furniture to fill its slot (1 px inset) so the carriage reads dense.
  const scale = Math.max(1, Math.min((slot.w - 2) / kind.w, (slot.h - 2) / kind.h));
  const w = Math.round(kind.w * scale);
  const h = Math.round(kind.h * scale);
  const x = slot.x + Math.floor((slot.w - w) / 2);
  const y = slot.y + Math.floor((slot.h - h) / 2);
  return {
    x,
    y,
    w,
    h,
    kindId: kind.id,
    label: kind.label,
    color: kind.color,
    trim: kind.trim,
    motif: kind.motif,
    slot: slotIndex,
    room: slot.room,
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
      for (let attempt = 0; attempt < 16; attempt += 1) {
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
  for (let attempt = 0; attempt < 96; attempt += 1) {
    const off = ((base + attempt / 96) % 1) * patrol.period;
    let ok = true;
    // Sample finely and use the station-lit reach so turn sweeps cannot clip the start mark.
    const range = probe.range * CLOCK.stationRangeMul;
    const halfAngle = probe.halfAngle + CLOCK.stationAngleAdd;
    for (let t = 0; t <= 2.5 + 1e-6; t += 0.04) {
      const p = patrolAt(patrol, off + t);
      const g = { x: p.x, y: p.y, facing: p.facing, range, halfAngle, visionOff: p.visionOff };
      const look = guardSeesPoint(g, START.x, START.y, covers, WALLS);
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
  const stopScale = 1 + (stop - 1) * 0.008;
  const carScale = 1 + (carriage - 1) * 0.0005;

  const guards = GUARD_ORDER.map((id, gi) => {
    const base = GUARD_BASE[id];
    const style = GUARD_STYLE[id];
    const flip = id === 'sana' ? false : ((stop + gi + carriage) % 2 === 1);
    const waypoints = guardWaypoints(id, stop, flip);
    const speed = base.speed * stopScale * carScale;
    const range = base.range + stop * 0.8 + (carriage % 6) * 0.5;
    const detectRate = base.detectRate + stop * 0.8 + (carriage % 8) * 0.3;
    const halfAngle = GUARD.halfAngle + (stop >= 5 ? 1.2 * (Math.PI / 180) : 0);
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
      corridor: id === 'mara' ? 'central' : id === 'ivo' ? 'v1' : id === 'petr' ? 'bottom' : 'dining-cabin',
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
    walls: WALLS,
    rooms: ROOMS,
    doors: DOORS,
    guards,
    start: START,
    exitRect: EXIT_RECT,
    exitCenter: EXIT_CENTER,
    casePos: CASE_POS,
    caseRadius: CASE_RADIUS,
    coverSlots: COVER_SLOTS.length,
    coverKindCount: COVER_KIND_COUNT,
    stopCount: STOP_COUNT,
    carriageCount: CARRIAGE_COUNT,
  };
}

export function levelCoverKinds(level) {
  return [...new Set(level.covers.map((c) => c.kindId))];
}
