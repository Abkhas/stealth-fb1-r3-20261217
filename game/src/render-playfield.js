// Playfield renderer: the walled carriage maze, dark band, jewel case, EXIT gate, cover pieces,
// raycast vision cones, conductor figures with attached chips, the outlined thief and the route
// arrow to the rear door. One coordinate system (the 1024x640 sheet) for shots and live play.
import { LAYOUT, PALETTE, GUARD, GUARD_STYLE } from './config.js';
import { ROOMS, CORRIDORS, DOORS, WALLS, FLOOR, BOARD } from './maze.js';
import { conePolygon } from './vision-cone.js';
import { playerCoverState } from './player.js';
import { findRoute } from './route.js';
import { clamp } from './geometry.js';
import { fillRR, fontStr, text, measure, secs, hexA, pill } from './render-core.js';

const ROOM_LABEL_POS = {
  sleeperA: { x: 262, y: 226, align: 'right' },
  sleeperB: { x: 564, y: 226, align: 'right' },
  dining: { x: 856, y: 226, align: 'right' },
  mail: { x: 262, y: 472, align: 'right' },
  luggage: { x: 564, y: 472, align: 'right' },
  cabin: { x: 780, y: 472, align: 'right' },
};

const GUARD_HEIGHT = { tall: 46, broad: 42, hunched: 38, slim: 38 };

function strokeLine(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawFloor(ctx) {
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(FLOOR.x, FLOOR.y, FLOOR.w, FLOOR.h);
  for (const r of ROOMS) {
    ctx.fillStyle = r.tint;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  for (const c of CORRIDORS) {
    ctx.fillStyle = PALETTE.aisle;
    ctx.fillRect(c.x, c.y, c.w, c.h);
  }
  // Plank seams: horizontal boards with staggered vertical joints.
  ctx.strokeStyle = 'rgba(30,18,10,0.30)';
  ctx.lineWidth = 1;
  for (let y = FLOOR.y + 10; y < FLOOR.y + FLOOR.h; y += 12) {
    ctx.beginPath();
    ctx.moveTo(FLOOR.x, y + 0.5);
    ctx.lineTo(FLOOR.x + FLOOR.w, y + 0.5);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(30,18,10,0.22)';
  for (let row = 0; row < 36; row += 1) {
    const y = FLOOR.y + row * 12;
    const off = (row * 37) % 61;
    for (let x = FLOOR.x + off; x < FLOOR.x + FLOOR.w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, y);
      ctx.lineTo(x + 0.5, y + 12);
      ctx.stroke();
    }
  }
  // Carpet runners down the central passage and both vertical passages.
  ctx.fillStyle = '#6d3f3a';
  ctx.fillRect(18, 250, 844, 22);
  ctx.fillRect(287, 44, 22, 432);
  ctx.fillRect(589, 44, 22, 432);
  ctx.strokeStyle = 'rgba(255,210,74,0.38)';
  ctx.lineWidth = 1.5;
  for (const [x1, y1, x2, y2] of [
    [18, 251, 862, 251], [18, 271, 862, 271],
    [288, 44, 288, 476], [308, 44, 308, 476],
    [590, 44, 590, 476], [610, 44, 610, 476],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,210,74,0.30)';
  for (let x = 30; x < 860; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, 261);
    ctx.lineTo(x + 4, 257);
    ctx.lineTo(x + 8, 261);
    ctx.lineTo(x + 4, 265);
    ctx.closePath();
    ctx.fill();
  }
  for (const cx of [298, 600]) {
    for (let y = 54; y < 474; y += 18) {
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(cx + 4, y + 4);
      ctx.lineTo(cx, y + 8);
      ctx.lineTo(cx - 4, y + 4);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Warm carriage windows along the top rooms.
  for (const r of ROOMS) {
    if (r.y > 100) continue;
    const total = 3 * 46 + 2 * 18;
    const start = r.x + (r.w - total) / 2;
    for (let i = 0; i < 3; i += 1) {
      const wx = start + i * 64;
      ctx.fillStyle = 'rgba(255,225,160,0.22)';
      ctx.fillRect(wx - 4, 44, 54, 10);
      ctx.fillStyle = 'rgba(255,232,176,0.72)';
      ctx.fillRect(wx, 45, 46, 5);
    }
  }
  // Soft inner shadow around the carriage floor.
  const top = ctx.createLinearGradient(0, FLOOR.y, 0, FLOOR.y + 16);
  top.addColorStop(0, 'rgba(0,0,0,0.38)');
  top.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = top;
  ctx.fillRect(FLOOR.x, FLOOR.y, FLOOR.w, 16);
  const bottom = ctx.createLinearGradient(0, FLOOR.y + FLOOR.h - 16, 0, FLOOR.y + FLOOR.h);
  bottom.addColorStop(0, 'rgba(0,0,0,0)');
  bottom.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = bottom;
  ctx.fillRect(FLOOR.x, FLOOR.y + FLOOR.h - 16, FLOOR.w, 16);
  const left = ctx.createLinearGradient(FLOOR.x, 0, FLOOR.x + 14, 0);
  left.addColorStop(0, 'rgba(0,0,0,0.32)');
  left.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = left;
  ctx.fillRect(FLOOR.x, FLOOR.y, 14, FLOOR.h);
  const right = ctx.createLinearGradient(FLOOR.x + FLOOR.w - 14, 0, FLOOR.x + FLOOR.w, 0);
  right.addColorStop(0, 'rgba(0,0,0,0)');
  right.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = right;
  ctx.fillRect(FLOOR.x + FLOOR.w - 14, FLOOR.y, 14, FLOOR.h);
}

function drawBand(ctx, state) {
  const c = state.clock;
  const x = Math.max(FLOOR.x, c.x);
  const x2 = Math.min(FLOOR.x + FLOOR.w, c.x2);
  if (x2 <= x) return;
  ctx.fillStyle = c.tunnel ? 'rgba(20,24,74,0.44)' : 'rgba(20,24,74,0.34)';
  ctx.fillRect(x, FLOOR.y, x2 - x, FLOOR.h);
  const grad = ctx.createLinearGradient(x, 0, x2, 0);
  grad.addColorStop(0, 'rgba(127,140,255,0.20)');
  grad.addColorStop(0.15, 'rgba(127,140,255,0)');
  grad.addColorStop(0.85, 'rgba(127,140,255,0)');
  grad.addColorStop(1, 'rgba(127,140,255,0.20)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, FLOOR.y, x2 - x, FLOOR.h);
  ctx.strokeStyle = 'rgba(127,140,255,0.32)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, FLOOR.y);
  ctx.lineTo(x, FLOOR.y + FLOOR.h);
  ctx.moveTo(x2, FLOOR.y);
  ctx.lineTo(x2, FLOOR.y + FLOOR.h);
  ctx.stroke();
  ctx.strokeStyle = '#b4beff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, FLOOR.y);
  ctx.lineTo(x, FLOOR.y + FLOOR.h);
  ctx.moveTo(x2, FLOOR.y);
  ctx.lineTo(x2, FLOOR.y + FLOOR.h);
  ctx.stroke();
}

function bandLabelRect(ctx, state) {
  const c = state.clock;
  const x = Math.max(FLOOR.x, c.x);
  const x2 = Math.min(FLOOR.x + FLOOR.w, c.x2);
  if (x2 - x < 150) return null;
  const label = 'DARK BAND · HIDES YOU';
  const w = Math.ceil(measure(ctx, label, 12, 800) + 20);
  const cx = (x + x2) / 2;
  return { label, x: cx - w / 2, y: FLOOR.y + 5, w, h: 20 };
}

function drawBandLabel(ctx, state) {
  const r = bandLabelRect(ctx, state);
  if (!r) return;
  pill(ctx, r.label, r.x, r.y, {
    size: 12, weight: 800, h: r.h, w: r.w, fill: '#1a1f5e', stroke: '#8f9bff', color: '#e6e9ff', lineWidth: 1.5,
  });
}

function drawDoors(ctx) {
  for (const d of DOORS) {
    if (d.orient === 'h') {
      fillRR(ctx, d.x - 2, d.y - 1, d.w + 4, 8, 2, PALETTE.wallBrass, '#3a2a12', 1.5);
      ctx.fillStyle = '#ffe8b0';
      ctx.fillRect(d.x, d.y + 1.5, d.w, 1.5);
    } else {
      fillRR(ctx, d.x - 1, d.y - 2, 8, d.h + 4, 2, PALETTE.wallBrass, '#3a2a12', 1.5);
      ctx.fillStyle = '#ffe8b0';
      ctx.fillRect(d.x + 1.5, d.y, 1.5, d.h);
    }
  }
}

function drawWalls(ctx) {
  for (const w of WALLS) {
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(w.x + 2, w.y + 3, w.w, w.h);
  }
  for (const w of WALLS) {
    if (w.post) {
      ctx.fillStyle = PALETTE.wallTrim;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = PALETTE.wallBrass;
      ctx.beginPath();
      ctx.arc(w.x + 3, w.y + 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.fillStyle = PALETTE.wall;
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = PALETTE.wallDark;
    ctx.lineWidth = 1;
    ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
    if (w.w >= w.h) {
      ctx.fillStyle = w.outer ? '#5a6ca0' : PALETTE.wallLight;
      ctx.fillRect(w.x + 1, w.y + 0.5, w.w - 2, 1.5);
      if (w.outer) {
        const innerY = w.y < 100 ? w.y + w.h - 2 : w.y;
        ctx.fillStyle = PALETTE.wallBrass;
        ctx.fillRect(w.x + 1, innerY, w.w - 2, 2);
      }
    } else {
      ctx.fillStyle = w.outer ? '#5a6ca0' : PALETTE.wallLight;
      ctx.fillRect(w.x + 0.5, w.y + 1, 1.5, w.h - 2);
      if (w.outer) {
        const innerX = w.x < 100 ? w.x + w.w - 2 : w.x;
        ctx.fillStyle = PALETTE.wallBrass;
        ctx.fillRect(innerX, w.y + 1, 2, w.h - 2);
      }
    }
  }
}

function drawRoomLabels(ctx, skipRect) {
  for (const r of ROOMS) {
    const pos = ROOM_LABEL_POS[r.id];
    if (!pos) continue;
    const w = measure(ctx, r.name, 12, 800);
    const x = pos.align === 'right' ? pos.x - w : pos.x;
    fillRR(ctx, x - 6, pos.y - 12, w + 12, 17, 4, 'rgba(9,11,22,0.74)', null);
    text(ctx, r.name, x, pos.y, { size: 12, weight: 800, color: '#f4efe2' });
  }
  for (const [label, cx] of [['V1', 298], ['V2', 600]]) {
    const w = measure(ctx, label, 12, 800);
    const rx = cx - w / 2 - 6;
    if (skipRect && rx < skipRect.x + skipRect.w && rx + w + 12 > skipRect.x && 48 < skipRect.y + skipRect.h && 65 > skipRect.y) continue;
    fillRR(ctx, rx, 48, w + 12, 17, 4, 'rgba(9,11,22,0.74)', null);
    text(ctx, label, cx, 60, { size: 12, weight: 800, color: '#f4efe2', align: 'center' });
  }
}

function drawCoverMotif(ctx, c) {
  const x = c.x;
  const y = c.y + 4;
  const w = c.w;
  const h = c.h - 20;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const trim = c.trim;
  const dark = 'rgba(0,0,0,0.32)';
  const soft = 'rgba(255,255,255,0.16)';
  const tA = hexA(trim, 0.55);
  switch (c.motif) {
    case 'seat':
      fillRR(ctx, x + 6, y + 2, w - 12, 11, 3, dark, null);
      fillRR(ctx, x + 6, y + 13, w - 12, h - 15, 3, tA, null);
      ctx.fillStyle = trim;
      ctx.beginPath(); ctx.arc(cx - 9, y + 17, 1.8, 0, Math.PI * 2); ctx.arc(cx + 9, y + 17, 1.8, 0, Math.PI * 2); ctx.fill();
      fillRR(ctx, x + 2, y + 10, 5, h - 13, 2, dark, null);
      fillRR(ctx, x + w - 7, y + 10, 5, h - 13, 2, dark, null);
      break;
    case 'trunk':
      ctx.fillStyle = dark; ctx.fillRect(x + 4, y + 10, w - 8, 2);
      ctx.fillStyle = trim; ctx.fillRect(x + 4, y + 9, w - 8, 2);
      ctx.fillRect(x + 10, y + 2, 4, h - 4);
      ctx.fillRect(x + w - 14, y + 2, 4, h - 4);
      fillRR(ctx, cx - 5, y + 12, 10, 9, 2, '#ffd24a', '#3a2a10', 1);
      break;
    case 'crate':
      strokeLine(ctx, x + 6, y + 2, x + w - 6, y + h - 2, trim, 2.5);
      strokeLine(ctx, x + w - 6, y + 2, x + 6, y + h - 2, trim, 2.5);
      ctx.strokeStyle = trim; ctx.lineWidth = 2;
      ctx.strokeRect(x + 4.5, y + 1.5, w - 9, h - 3);
      break;
    case 'trolley':
      ctx.fillStyle = trim; ctx.fillRect(x + 6, y + 2, w - 12, 3);
      ctx.fillRect(x + 8, y + 2, 3, h - 8);
      ctx.fillRect(x + w - 11, y + 2, 3, h - 8);
      ctx.fillRect(x + 5, y + 12, w - 10, 3);
      ctx.fillRect(x + 5, y + h - 8, w - 10, 3);
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(x + 13, y + h, 4, 0, Math.PI * 2); ctx.arc(x + w - 13, y + h, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = trim;
      ctx.beginPath(); ctx.arc(x + 13, y + h, 1.6, 0, Math.PI * 2); ctx.arc(x + w - 13, y + h, 1.6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'bags':
      fillRR(ctx, x + 5, y + 10, 19, h - 10, 4, tA, null);
      fillRR(ctx, x + w - 24, y + 8, 19, h - 8, 4, dark, null);
      fillRR(ctx, cx - 10, y + 4, 20, h - 6, 4, tA, null);
      ctx.strokeStyle = trim; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x + 14, y + 10, 5, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + w - 14, y + 8, 5, Math.PI, 0); ctx.stroke();
      break;
    case 'mail':
      fillRR(ctx, x + 7, y + 5, w - 14, h - 10, 2, tA, null);
      strokeLine(ctx, x + 8, y + 6, cx, y + h / 2 + 2, trim, 2);
      strokeLine(ctx, x + w - 8, y + 6, cx, y + h / 2 + 2, trim, 2);
      ctx.fillStyle = trim; ctx.fillRect(x + w - 17, y + 8, 7, 7);
      break;
    case 'bench':
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = trim; ctx.fillRect(x + 6, y + 4 + i * 6, w - 12, 2.5);
      }
      ctx.fillStyle = dark; ctx.fillRect(x + 8, y + h - 8, 4, 8); ctx.fillRect(x + w - 12, y + h - 8, 4, 8);
      break;
    case 'barrel':
      ctx.strokeStyle = dark; ctx.lineWidth = 2;
      for (let i = 1; i < 4; i += 1) {
        const bx = x + 5 + ((w - 10) * i) / 4;
        ctx.beginPath(); ctx.moveTo(bx, y + 3); ctx.lineTo(bx, y + h - 3); ctx.stroke();
      }
      ctx.fillStyle = trim; ctx.fillRect(x + 4, y + 6, w - 8, 3); ctx.fillRect(x + 4, y + h - 10, w - 8, 3);
      break;
    case 'cabinet':
      ctx.fillStyle = trim; ctx.fillRect(x + 4, y + 2, w - 8, 3);
      ctx.fillStyle = dark; ctx.fillRect(cx - 1, y + 7, 2, h - 8);
      ctx.fillStyle = trim;
      ctx.beginPath(); ctx.arc(cx - 5, cy + 2, 2, 0, Math.PI * 2); ctx.arc(cx + 5, cy + 2, 2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'table':
      fillRR(ctx, x + 4, y + 4, w - 8, 10, 2, tA, null);
      ctx.fillStyle = dark; ctx.fillRect(x + 8, y + 14, 4, h - 14); ctx.fillRect(x + w - 12, y + 14, 4, h - 14);
      ctx.strokeStyle = trim; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, y + 9, 3.5, 0, Math.PI * 2); ctx.stroke();
      break;
    case 'piano':
      ctx.fillStyle = trim; ctx.fillRect(x + 5, y + 2, w - 10, 2);
      fillRR(ctx, x + 5, y + h - 12, w - 10, 10, 2, '#f4efe2', null);
      ctx.fillStyle = '#141826';
      for (let i = 0; i < 9; i += 1) ctx.fillRect(x + 10 + i * 7, y + h - 12, 3, 6);
      break;
    case 'safe':
      ctx.strokeStyle = trim; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, Math.min(w, h) / 2 - 8, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = trim;
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
      strokeLine(ctx, cx - 8, cy, cx + 8, cy, trim, 2.5);
      break;
    case 'rack':
      ctx.fillStyle = trim; ctx.fillRect(x + 4, y + 3, w - 8, 3);
      for (let i = 0; i < 3; i += 1) {
        fillRR(ctx, x + 7 + i * ((w - 14) / 3), y + 8, (w - 20) / 3, h - 10, 3, i % 2 ? tA : dark, null);
      }
      break;
    case 'cot':
      fillRR(ctx, x + 5, y + 3, 16, 10, 3, '#f4efe2', null);
      fillRR(ctx, x + 22, y + 3, w - 27, h - 6, 3, tA, null);
      ctx.fillStyle = trim; ctx.fillRect(x + 22, y + 8, w - 27, 2);
      break;
    case 'stove':
      fillRR(ctx, x + 7, y + 6, w - 14, h - 12, 3, dark, null);
      ctx.fillStyle = trim;
      for (let i = 0; i < 3; i += 1) ctx.fillRect(x + 12, y + 10 + i * 5, w - 24, 2);
      ctx.beginPath(); ctx.arc(x + w - 12, y + 6, 4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'locker':
      ctx.fillStyle = dark; ctx.fillRect(cx - 1, y + 3, 2, h - 4);
      ctx.fillStyle = trim;
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(x + 7, y + 6 + i * 4, 10, 2);
        ctx.fillRect(x + w - 17, y + 6 + i * 4, 10, 2);
      }
      ctx.fillRect(cx - 6, cy + 2, 3, 6); ctx.fillRect(cx + 3, cy + 2, 3, 6);
      break;
    case 'parcel':
      ctx.fillStyle = trim;
      ctx.fillRect(cx - 1.5, y + 2, 3, h - 4);
      ctx.fillRect(x + 5, cy - 1.5, w - 10, 3);
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'drape':
      ctx.strokeStyle = trim; ctx.lineWidth = 2;
      for (let i = 1; i < 4; i += 1) {
        const dx = x + 4 + ((w - 8) * i) / 4;
        ctx.beginPath(); ctx.moveTo(dx, y + 2); ctx.quadraticCurveTo(dx + (i % 2 ? 4 : -4), cy, dx, y + h - 2); ctx.stroke();
      }
      ctx.fillStyle = trim; ctx.fillRect(x + 3, y + h * 0.55, w - 6, 4);
      break;
    case 'screen':
      ctx.fillStyle = tA; ctx.fillRect(x + 5, y + 2, w - 10, h - 4);
      ctx.strokeStyle = trim; ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i += 1) {
        const dx = x + 5 + ((w - 10) * i) / 3;
        ctx.beginPath(); ctx.moveTo(dx, y + 2); ctx.lineTo(dx, y + h - 2); ctx.stroke();
      }
      break;
    case 'cart':
      fillRR(ctx, x + 5, y + 5, w - 16, h - 14, 3, tA, null);
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(x + 14, y + h - 4, 4.5, 0, Math.PI * 2); ctx.arc(x + w - 16, y + h - 4, 4.5, 0, Math.PI * 2); ctx.fill();
      strokeLine(ctx, x + w - 11, y + 8, x + w - 4, y + 2, trim, 3);
      break;
    default:
      ctx.fillStyle = soft; ctx.fillRect(x + 6, y + 4, w - 12, h - 8);
  }
}

function drawCover(ctx, c) {
  fillRR(ctx, c.x + 2, c.y + 3, c.w, c.h, 5, 'rgba(0,0,0,0.36)', null);
  fillRR(ctx, c.x, c.y, c.w, c.h, 5, c.color, '#0e0a08', 2);
  fillRR(ctx, c.x + 2, c.y + 2, c.w - 4, 4, 2, 'rgba(255,255,255,0.16)', null);
  fillRR(ctx, c.x + 3, c.y + 3, c.w - 6, c.h - 6, 3, null, hexA(c.trim, 0.35), 1);
  drawCoverMotif(ctx, c);
  // Label strip along the bottom edge.
  fillRR(ctx, c.x + 2, c.y + c.h - 16, c.w - 4, 14, 3, 'rgba(9,8,7,0.66)', null);
  ctx.font = fontStr(12, 700);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(c.label, c.x + c.w / 2, c.y + c.h - 5);
}

function drawCase(ctx, state) {
  if (state.player.caseState !== 'none') return;
  const pos = state.level.casePos;
  const R = state.level.caseRadius || 28;
  ctx.fillStyle = 'rgba(255,210,74,0.16)';
  ctx.beginPath(); ctx.arc(pos.x, pos.y, R + 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,74,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath(); ctx.arc(pos.x, pos.y, R + 2, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Case body
  fillRR(ctx, pos.x - 21, pos.y - 10, 42, 30, 5, '#3a2410', null);
  fillRR(ctx, pos.x - 19, pos.y - 12, 38, 28, 5, '#c99a4a', '#3a2410', 2);
  fillRR(ctx, pos.x - 15, pos.y - 8, 30, 20, 3, '#8a5a1e', null);
  ctx.fillStyle = '#ffd24a';
  ctx.fillRect(pos.x - 5, pos.y - 12, 10, 28);
  ctx.fillStyle = '#5ff2ff';
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y - 7);
  ctx.lineTo(pos.x + 7, pos.y + 2);
  ctx.lineTo(pos.x, pos.y + 11);
  ctx.lineTo(pos.x - 7, pos.y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
  // Handle
  ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(pos.x, pos.y - 12, 7, Math.PI, 0); ctx.stroke();
  // Sparkles
  ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 1.5;
  for (const [sx, sy] of [[-23, -16], [23, -14], [22, 16]]) {
    ctx.beginPath();
    ctx.moveTo(pos.x + sx - 4, pos.y + sy); ctx.lineTo(pos.x + sx + 4, pos.y + sy);
    ctx.moveTo(pos.x + sx, pos.y + sy - 4); ctx.lineTo(pos.x + sx, pos.y + sy + 4);
    ctx.stroke();
  }
  const label = 'JEWEL CASE';
  const w = Math.ceil(measure(ctx, label, 12, 800) + 16);
  pill(ctx, label, pos.x - w / 2, pos.y - 34, {
    size: 12, weight: 800, h: 18, w, fill: '#ffd24a', stroke: '#3a2410', color: '#2a1c04', lineWidth: 1.5,
  });
}

function drawExit(ctx, state) {
  const r = state.level.exitRect;
  fillRR(ctx, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 11, 'rgba(28,242,176,0.24)', null);
  fillRR(ctx, r.x, r.y, r.w, r.h, 8, PALETTE.exit, '#ffffff', 4);
  fillRR(ctx, r.x + 5, r.y + 5, r.w - 10, r.h - 10, 5, null, PALETTE.exitDark, 2);
  // Chevrons pointing through the door
  ctx.strokeStyle = 'rgba(4,52,38,0.55)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i += 1) {
    const cx = r.x + 22 + i * 12;
    ctx.beginPath();
    ctx.moveTo(cx, r.y + 18);
    ctx.lineTo(cx + 8, r.y + 27);
    ctx.lineTo(cx, r.y + 36);
    ctx.stroke();
  }
  text(ctx, 'EXIT', r.x + r.w / 2, r.y + 82, { size: 26, weight: 900, color: PALETTE.exitText, align: 'center' });
  text(ctx, 'REAR DOOR', r.x + r.w / 2, r.y + 102, { size: 12, weight: 800, color: '#063a2a', align: 'center' });
  ctx.fillStyle = 'rgba(4,52,38,0.35)';
  ctx.fillRect(r.x + 10, r.y + 112, r.w - 20, 8);
}

function drawCones(ctx, state, mini = false) {
  const rays = mini ? 20 : 28;
  for (const g of state.guards) {
    if (g.visionOff) continue;
    const poly = conePolygon(g, state.level.covers, state.level.walls, rays);
    const red = g.seen || g.state === 'investigate' || g.displayState === 'investigate';
    const fill = red ? 'rgba(255,42,42,0.36)' : 'rgba(255,176,32,0.30)';
    const outline = red ? '#3a0a0a' : '#3a2408';
    const edge = red ? '#ffe8e0' : '#fff6e0';
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i += 1) ctx.lineTo(poly[i][0], poly[i][1]);
    ctx.closePath();
    ctx.strokeStyle = outline;
    ctx.lineWidth = mini ? 4.5 : 6;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = mini ? 1.2 : 1.6;
    ctx.stroke();
  }
}

function drawRoute(ctx, route) {
  if (!route || route.length < 2) return;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(route[0].x, route[0].y);
    for (let i = 1; i < route.length; i += 1) ctx.lineTo(route[i].x, route[i].y);
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(16,11,4,0.88)';
  ctx.lineWidth = 13;
  trace();
  ctx.stroke();
  ctx.strokeStyle = '#ffd24a';
  ctx.lineWidth = 7.5;
  trace();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,208,0.55)';
  ctx.lineWidth = 2;
  trace();
  ctx.stroke();

  // Chevrons along the shaft.
  let carry = 24;
  let segIdx = 0;
  let segLen = Math.hypot(route[1].x - route[0].x, route[1].y - route[0].y);
  for (let d = 24; d < 1e6; d += 38) {
    while (segIdx < route.length - 2 && d > carry + segLen) {
      carry += segLen;
      segIdx += 1;
      segLen = Math.hypot(route[segIdx + 1].x - route[segIdx].x, route[segIdx + 1].y - route[segIdx].y);
    }
    const remain = d - carry;
    if (segIdx >= route.length - 1 || remain > segLen) break;
    const a = route[segIdx];
    const b = route[segIdx + 1];
    const ux = (b.x - a.x) / (segLen || 1);
    const uy = (b.y - a.y) / (segLen || 1);
    const px = a.x + ux * remain;
    const py = a.y + uy * remain;
    // Skip chevrons too close to the arrowhead.
    const tail = route[route.length - 1];
    if (Math.hypot(tail.x - px, tail.y - py) < 24) continue;
    ctx.strokeStyle = '#2a1c04';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(px - ux * 6 - uy * 6, py - uy * 6 + ux * 6);
    ctx.lineTo(px + ux * 4, py + uy * 4);
    ctx.lineTo(px - ux * 6 + uy * 6, py - uy * 6 - ux * 6);
    ctx.stroke();
  }

  // Arrowhead
  const tail = route[route.length - 1];
  const prev = route[route.length - 2];
  const ang = Math.atan2(tail.y - prev.y, tail.x - prev.x);
  ctx.translate(tail.x, tail.y);
  ctx.rotate(ang);
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-16, -13);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-16, 13);
    ctx.closePath();
  };
  ctx.strokeStyle = 'rgba(16,11,4,0.92)';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  head();
  ctx.stroke();
  ctx.fillStyle = '#ffd24a';
  head();
  ctx.fill();
  ctx.strokeStyle = '#fff6d0';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Start dot
  ctx.fillStyle = 'rgba(16,11,4,0.9)';
  ctx.beginPath(); ctx.arc(route[0].x, route[0].y, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath(); ctx.arc(route[0].x, route[0].y, 4.5, 0, Math.PI * 2); ctx.fill();
}

function guardStateInfo(g) {
  const s = g.displayState || g.state;
  switch (s) {
    case 'doze': return { label: 'DOZING', color: PALETTE.amber };
    case 'waking': return { label: 'WAKING', color: PALETTE.amber };
    case 'away': return { label: 'AWAY', color: PALETTE.amber };
    case 'turning': return { label: 'TURNING', color: PALETTE.amber };
    case 'turn': return { label: 'TURNING', color: PALETTE.amber };
    case 'pause': return { label: 'PAUSED', color: PALETTE.amber };
    case 'investigate': return { label: 'STARING', color: PALETTE.red };
    case 'losing': return { label: 'LOSING', color: PALETTE.green };
    case 'distract': return { label: 'DISTRACTED', color: PALETTE.teal };
    default: return { label: 'PATROL', color: PALETTE.muted };
  }
}

function pctColor(pct) {
  if (pct >= 70) return '#ff6b5e';
  if (pct >= 35) return '#ffb347';
  if (pct > 0) return '#ffe08a';
  return PALETTE.muted;
}

function drawGuardFigure(ctx, g) {
  const st = GUARD_STYLE[g.id];
  const H = GUARD_HEIGHT[st.shape] || 40;
  const feetY = g.y + 5;
  const topY = feetY - H;
  const cx = g.x;
  const fx = Math.cos(g.facing);
  const fy = Math.sin(g.facing);
  const broad = st.shape === 'broad';
  const slim = st.shape === 'slim';
  const hunched = st.shape === 'hunched';

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.40)';
  ctx.beginPath();
  ctx.ellipse(cx, feetY, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Facing chevron on the floor
  ctx.save();
  ctx.translate(cx + fx * 21, feetY - 2 + fy * 10);
  ctx.rotate(g.facing);
  ctx.fillStyle = '#0c0a14';
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -6.5); ctx.lineTo(-4, 6.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = st.trim;
  ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-2.5, -3.8); ctx.lineTo(-2.5, 3.8); ctx.closePath(); ctx.fill();
  ctx.restore();

  const bw = broad ? 28 : slim ? 18 : 22;
  const bx = cx - bw / 2;
  const bodyTop = topY + 15;
  const bodyH = feetY - 11 - bodyTop;

  // Legs
  fillRR(ctx, cx - 8, feetY - 12, 6, 12, 2, st.coatDark, '#0c0a14', 2);
  fillRR(ctx, cx + 2, feetY - 12, 6, 12, 2, st.coatDark, '#0c0a14', 2);
  // Coat
  fillRR(ctx, bx, bodyTop, bw, bodyH, 6, st.coat, '#0c0a14', 2.2);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(bx + 2, bodyTop + 3, 3, bodyH - 7);
  ctx.fillStyle = st.trim;
  ctx.fillRect(bx + 2, bodyTop + bodyH * 0.52, bw - 4, 2.5);
  ctx.beginPath(); ctx.arc(cx, bodyTop + 6, 1.6, 0, Math.PI * 2); ctx.fill();
  // Arms
  fillRR(ctx, bx - 5, bodyTop + 3, 5, 14, 2.5, st.coatDark, '#0c0a14', 1.8);
  fillRR(ctx, bx + bw, bodyTop + 3, 5, 14, 2.5, st.coatDark, '#0c0a14', 1.8);
  // Head
  const headX = cx + (hunched ? fx * 3 : 0);
  const headY = topY + 7 + (hunched ? 1 : 0);
  ctx.fillStyle = '#0c0a14';
  ctx.beginPath(); ctx.arc(headX, headY, 8.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = st.skin;
  ctx.beginPath(); ctx.arc(headX, headY, 6.2, 0, Math.PI * 2); ctx.fill();
  // Cap
  fillRR(ctx, headX - 7.5, headY - 9, 15, 7, 3, st.coatDark, '#0c0a14', 1.8);
  fillRR(ctx, headX - 8.5, headY - 4.5, 17, 2.6, 1.3, st.coatDark, '#0c0a14', 1.2);
  ctx.fillStyle = st.trim;
  ctx.fillRect(headX - 6, headY - 5.8, 12, 1.6);
  ctx.beginPath(); ctx.arc(headX, headY - 6.6, 1.7, 0, Math.PI * 2); ctx.fill();

  // State marks
  if (g.visionOff && g.state === 'doze') {
    ctx.font = fontStr(12, 900);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0c0a14';
    ctx.fillStyle = '#dfe3ff';
    ctx.strokeText('z', headX + 11, headY - 6);
    ctx.fillText('z', headX + 11, headY - 6);
    ctx.strokeText('Z', headX + 18, headY - 16);
    ctx.fillText('Z', headX + 18, headY - 16);
  }
  if (g.state === 'investigate') {
    ctx.fillStyle = '#2a0606';
    ctx.beginPath(); ctx.arc(headX + 15, headY + 10, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff3b3b';
    ctx.beginPath(); ctx.arc(headX + 15, headY + 10, 7.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, '!', headX + 15, headY + 10.8, { size: 14, weight: 900, color: '#ffffff', align: 'center', baseline: 'middle' });
  }
}

function guardChipRect(g) {
  const w = 124;
  const h = 36;
  const H = GUARD_HEIGHT[GUARD_STYLE[g.id].shape] || 40;
  let x;
  let y;
  if (g.id === 'mara') {
    x = g.x - w - 20;
    y = g.y - h / 2;
  } else if (g.id === 'ivo') {
    x = g.x + 20;
    y = g.y - H - 2;
  } else {
    x = g.x - w / 2;
    y = g.y + 16;
  }
  x = clamp(x, 12, 860 - w);
  y = clamp(y, 38, 480 - h);
  return { x, y, w, h };
}

function drawGuardChip(ctx, g) {
  const info = guardStateInfo(g);
  const r = guardChipRect(g);
  const H = GUARD_HEIGHT[GUARD_STYLE[g.id].shape] || 40;
  const nx = clamp(g.x, r.x, r.x + r.w);
  const ny = clamp(g.y, r.y, r.y + r.h);
  strokeLine(ctx, nx, ny, g.x, g.y - H * 0.45, 'rgba(8,10,20,0.85)', 3.5);
  strokeLine(ctx, nx, ny, g.x, g.y - H * 0.45, info.color, 1.6);
  fillRR(ctx, r.x, r.y, r.w, r.h, 6, 'rgba(10,12,24,0.95)', info.color, 2);
  text(ctx, `${g.name} · ${info.label}`, r.x + 8, r.y + 15, { size: 13, weight: 800, color: info.color });
  const pct = g.displayPct ?? Math.round(g.suspicion || 0);
  text(ctx, `${pct}%`, r.x + 8, r.y + 30, { size: 13, weight: 800, mono: true, color: pctColor(pct) });
  text(ctx, secs(g.displayLeft ?? g.stateLeft ?? 0), r.x + r.w - 8, r.y + 30, { size: 13, weight: 800, mono: true, color: '#f4efe2', align: 'right' });
}

function outRR(ctx, x, y, w, h, r, fill, lw = 2.8, outline = PALETTE.playerOutline) {
  fillRR(ctx, x - lw, y - lw, w + lw * 2, h + lw * 2, r + lw, outline, null);
  fillRR(ctx, x, y, w, h, r, fill, null);
}

function outCircle(ctx, x, y, r, fill, lw = 2.8, outline = PALETTE.playerOutline) {
  ctx.fillStyle = outline;
  ctx.beginPath(); ctx.arc(x, y, r + lw, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

function limb(ctx, pts, color, width, lw = 2.8, outline = PALETTE.playerOutline) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = outline;
  ctx.lineWidth = width + lw * 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

function drawThief(ctx, state) {
  const p = state.player;
  const cov = playerCoverState(state);
  const caught = state.status === 'caught';
  const escaped = state.status === 'escaped';
  const H = 46;
  const feetY = p.y + 7;
  const topY = feetY - H;
  const fx = Math.cos(p.facing);
  const lean = fx * 3;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(p.x, feetY, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cover ring
  const ring = caught ? PALETTE.red : escaped ? PALETTE.green : cov.inCover ? PALETTE.green : '#ff6b5e';
  ctx.strokeStyle = 'rgba(8,10,20,0.78)';
  ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.ellipse(p.x, feetY, 19, 8, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = ring;
  ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.ellipse(p.x, feetY, 19, 8, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = hexA(ring, 0.16);
  ctx.beginPath(); ctx.ellipse(p.x, feetY, 18, 7.5, 0, 0, Math.PI * 2); ctx.fill();

  // Mid-slip legs
  limb(ctx, [[p.x - 3, feetY - 17], [p.x - 9, feetY - 8], [p.x - 15, feetY - 1]], '#1b2238', 5.5);
  limb(ctx, [[p.x + 3, feetY - 17], [p.x + 8, feetY - 8], [p.x + 13, feetY - 2]], '#1b2238', 5.5);
  // Back arm
  limb(ctx, [[p.x - 8 + lean * 0.5, topY + 19], [p.x - 16, topY + 27], [p.x - 19, topY + 34]], '#2a3358', 5);
  // Torso
  outRR(ctx, p.x - 10 + lean * 0.5, topY + 14, 20, 22, 7, '#2f3a66');
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(p.x - 8 + lean * 0.5, topY + 29, 16, 3);
  ctx.fillStyle = '#4a5a9a';
  ctx.beginPath();
  ctx.moveTo(p.x - 4 + lean, topY + 14);
  ctx.lineTo(p.x + 4 + lean, topY + 14);
  ctx.lineTo(p.x + lean, topY + 20);
  ctx.closePath();
  ctx.fill();
  // Scarf tails
  limb(ctx, [[p.x - 5 + lean, topY + 13], [p.x - 15, topY + 11], [p.x - 24, topY + 16]], PALETTE.scarf, 4.5);
  limb(ctx, [[p.x - 5 + lean, topY + 14], [p.x - 14, topY + 17], [p.x - 21, topY + 23]], '#19b8aa', 3.5);
  // Reaching arm
  limb(ctx, [[p.x + 8 + lean * 0.5, topY + 19], [p.x + 15 + lean, topY + 25], [p.x + 20 + lean, topY + 22]], '#2f3a66', 5.5);
  // Carried case
  if (p.caseState === 'carried') {
    const hx = p.x + 20 + lean;
    const hy = topY + 21;
    fillRR(ctx, hx - 3, hy - 2, 18, 15, 3, PALETTE.playerOutline, null);
    fillRR(ctx, hx, hy + 1, 12, 9, 2, PALETTE.gold, '#2a1c04', 1.5);
    ctx.fillStyle = '#5ff2ff';
    ctx.beginPath(); ctx.arc(hx + 6, hy + 5.5, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // Head
  const hx = p.x + lean * 1.3;
  const hy = topY + 7;
  outCircle(ctx, hx, hy, 7.2, PALETTE.player);
  // Beanie
  ctx.beginPath(); ctx.arc(hx, hy - 1, 8.2, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = PALETTE.playerOutline; ctx.fill();
  ctx.beginPath(); ctx.arc(hx, hy - 1, 5.6, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = '#2a3358'; ctx.fill();
  // Mask band + eyes
  fillRR(ctx, hx - 6.5, hy - 2, 13, 4.2, 2, '#141826', null);
  ctx.fillStyle = '#bff8ff';
  ctx.beginPath();
  ctx.arc(hx - 2.4, hy + 0.1, 1.15, 0, Math.PI * 2);
  ctx.arc(hx + 2.4, hy + 0.1, 1.15, 0, Math.PI * 2);
  ctx.fill();
  // Scarf neck
  outRR(ctx, hx - 8, hy + 5, 16, 5, 2.5, PALETTE.scarf, 2.4);

  // Status pill
  const label = caught ? 'YOU · CAUGHT' : escaped ? 'YOU · ESCAPED' : cov.inCover ? 'YOU · IN COVER' : 'YOU · EXPOSED';
  const col = caught ? PALETTE.red : escaped ? PALETTE.green : cov.inCover ? PALETTE.green : '#ff6b5e';
  const pw = Math.ceil(measure(ctx, label, 13, 800) + 20);
  let px;
  let py;
  if (caught) {
    px = p.x - pw / 2;
    py = feetY - H - 32;
  } else if (p.x > 600) {
    px = p.x - pw - 20;
    py = p.y - 12;
  } else {
    px = p.x + 20;
    py = p.y - 12;
  }
  px = clamp(px, 12, 860 - pw);
  py = clamp(py, 38, 480 - 24);
  strokeLine(ctx, clamp(p.x, px, px + pw), clamp(p.y, py, py + 24), p.x, p.y, 'rgba(8,10,20,0.85)', 3);
  fillRR(ctx, px, py, pw, 24, 6, 'rgba(10,12,24,0.95)', col, 2);
  text(ctx, label, px + pw / 2, py + 12.5, { size: 13, weight: 800, color: col, align: 'center', baseline: 'middle' });
}

export function drawPlayfield(ctx, state, opts = {}) {
  const mini = opts.mini === true;
  ctx.fillStyle = '#0c1022';
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  drawFloor(ctx);
  drawBand(ctx, state);
  drawDoors(ctx);
  drawWalls(ctx);
  for (const c of state.level.covers) drawCover(ctx, c);
  const bandLabel = bandLabelRect(ctx, state);
  if (!mini) drawRoomLabels(ctx, bandLabel);
  drawBandLabel(ctx, state);
  drawCase(ctx, state);
  drawCones(ctx, state, mini);
  drawExit(ctx, state);
  const gate = state.level.exitRect;
  const exitMark = { x: gate.x - 10, y: gate.y + gate.h / 2 };
  const route = state.status !== 'play'
    ? []
    : opts.ghost !== undefined && opts.ghost !== null
      ? opts.ghost
      : findRoute(state.level, state.player, exitMark);
  if (opts.showRoute !== false) drawRoute(ctx, route);
  for (const g of state.guards) drawGuardFigure(ctx, g);
  if (!mini) for (const g of state.guards) drawGuardChip(ctx, g);
  drawThief(ctx, state);
  ctx.strokeStyle = '#232a45';
  ctx.lineWidth = 2;
  ctx.strokeRect(BOARD.x + 1, BOARD.y + 1, BOARD.w - 2, BOARD.h - 2);
}

export { GUARD_HEIGHT };
