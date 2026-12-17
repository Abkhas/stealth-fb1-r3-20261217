// Playfield renderer: carriage walls and windows, floor and aisle, the moving dark band, the 20
// cover kinds, solid red vision cones, the glowing jewel case, the green EXIT badge, the four
// conductors with their state pills, the thief, coins, noise rings and the safe dashed ghost.
import { LAYOUT, PALETTE, GUARD_STYLE, CLOCK, PLAYER } from './config.js';
import { conePolygon } from './vision-cone.js';
import { fillRR, rr, text, pill, money, secs, hexA, measure } from './render-core.js';

const FLOOR = LAYOUT.floor;

function inPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function drawWalls(ctx, state) {
  const clock = state.clock;
  // Carriage shell around the floor.
  ctx.fillStyle = PALETTE.wall;
  ctx.fillRect(0, 48, 736, 48);
  ctx.fillRect(0, 48, 20, 452);
  ctx.fillRect(716, 48, 20, 452);
  ctx.fillRect(0, 488, 736, 12);
  // Wall trim lines.
  ctx.fillStyle = PALETTE.wallTrim;
  ctx.fillRect(0, 92, 736, 4);
  ctx.fillRect(16, 48, 4, 452);
  ctx.fillRect(716, 48, 4, 452);
  ctx.fillRect(0, 488, 736, 3);

  // Four carriage windows: tunnel-dark with streaks, or station-lit with platform glow.
  const lit = clock.mode === 'station';
  const wins = [[58, 130], [214, 286], [370, 442], [526, 598]];
  for (let i = 0; i < wins.length; i += 1) {
    const [x0, x1] = wins[i];
    const w = x1 - x0;
    const y = 58;
    const h = 28;
    fillRR(ctx, x0, y, w, h, 5, lit ? '#ffb347' : '#0a0c1c', lit ? '#ffe2a8' : '#2b3456', 2);
    if (lit) {
      // Station platform: pillars and a warm floor line.
      ctx.fillStyle = '#8a5a1c';
      ctx.fillRect(x0 + 6, y + h - 7, w - 12, 5);
      ctx.fillStyle = '#5a3a12';
      for (let k = 0; k < 3; k += 1) ctx.fillRect(x0 + 16 + k * 30, y + 4, 5, h - 11);
    } else {
      // Tunnel: speed streaks sliding with the clock.
      ctx.fillStyle = '#3a4680';
      const shift = (clock.u * 60) % 24;
      for (let k = 0; k < 5; k += 1) {
        const sx = x0 + ((k * 26 + shift) % (w - 18)) + 4;
        ctx.fillRect(sx, y + 5 + (k % 3) * 7, 12, 2);
      }
    }
    // Curtain edges.
    ctx.fillStyle = '#3a2a22';
    ctx.fillRect(x0 - 4, y - 3, 6, h + 6);
    ctx.fillRect(x1 - 2, y - 3, 6, h + 6);
  }
  // Brass carriage plate between windows.
  fillRR(ctx, 306, 62, 60, 20, 4, '#3a2a18', '#d9a441', 1.5);
  text(ctx, 'CAR ' + String(state.level.carriage).padStart(2, '0'), 336, 76.5, { size: 12, weight: 700, color: '#ffd24a', align: 'center' });
  fillRR(ctx, 462, 62, 60, 20, 4, '#3a2a18', '#d9a441', 1.5);
  text(ctx, 'STOP ' + state.level.stop + '/8', 492, 76.5, { size: 12, weight: 700, color: '#ffd24a', align: 'center' });

  // Wall lamps.
  for (const lx of [30, 368, 706]) {
    ctx.fillStyle = hexA(PALETTE.gold, 0.18);
    ctx.beginPath();
    ctx.arc(lx, 70, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe6a8';
    ctx.beginPath();
    ctx.arc(lx, 70, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bottom wall rivets.
  ctx.fillStyle = PALETTE.wallLight;
  for (let x = 24; x < 716; x += 32) ctx.fillRect(x, 493, 4, 3);
}

function drawFloor(ctx, state) {
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(FLOOR.x, FLOOR.y, FLOOR.w, FLOOR.h);
  // Plank seams.
  ctx.fillStyle = PALETTE.floorDark;
  for (let y = FLOOR.y + 22; y < FLOOR.y + FLOOR.h; y += 26) {
    ctx.fillRect(FLOOR.x, y, FLOOR.w, 2);
  }
  ctx.fillStyle = PALETTE.floorLine;
  for (let x = FLOOR.x + 18; x < FLOOR.x + FLOOR.w; x += 58) {
    for (let y = FLOOR.y; y < FLOOR.y + FLOOR.h; y += 52) {
      ctx.fillRect(x + ((y / 52) % 2) * 28, y + 2, 2, 24);
    }
  }
  // Aisle runner: one horizontal spine at the bot's travel line and one vertical spine to the case.
  ctx.fillStyle = PALETTE.aisle;
  ctx.fillRect(FLOOR.x, 286, FLOOR.w, 24);
  ctx.fillRect(582, FLOOR.y, 24, FLOOR.h);
  ctx.fillStyle = '#8d6a4d';
  ctx.fillRect(FLOOR.x, 286, FLOOR.w, 2);
  ctx.fillRect(FLOOR.x, 308, FLOOR.w, 2);
  ctx.fillRect(582, FLOOR.y, 2, FLOOR.h);
  ctx.fillRect(604, FLOOR.y, 2, FLOOR.h);
  // Stitch marks on the runner.
  ctx.fillStyle = '#c9a24a';
  for (let x = FLOOR.x + 8; x < FLOOR.x + FLOOR.w; x += 16) ctx.fillRect(x, 296, 6, 2);
  for (let y = FLOOR.y + 8; y < FLOOR.y + FLOOR.h; y += 16) ctx.fillRect(592, y, 2, 6);
  // Floor edge shadow.
  ctx.strokeStyle = '#1a120c';
  ctx.lineWidth = 2;
  ctx.strokeRect(FLOOR.x + 1, FLOOR.y + 1, FLOOR.w - 2, FLOOR.h - 2);
}

function drawBand(ctx, state) {
  const clock = state.clock;
  const x = Math.max(FLOOR.x, clock.x);
  const x2 = Math.min(FLOOR.x + FLOOR.w, clock.x2);
  const w = Math.max(0, x2 - x);
  ctx.fillStyle = hexA(PALETTE.band, 0.88);
  ctx.fillRect(x, FLOOR.y, w, FLOOR.h);
  ctx.fillStyle = hexA(PALETTE.bandInner, 0.55);
  ctx.fillRect(x + 4, FLOOR.y, Math.max(0, w - 8), FLOOR.h);
  // Bright edges.
  ctx.fillStyle = PALETTE.bandEdge;
  ctx.fillRect(x - 2, FLOOR.y, 4, FLOOR.h);
  ctx.fillRect(x2 - 2, FLOOR.y, 4, FLOOR.h);
}

// Band label pill at the top of the band; drawn last so cones and guards never hide it.
function drawBandLabel(ctx, state) {
  const clock = state.clock;
  const x = Math.max(FLOOR.x, clock.x);
  const x2 = Math.min(FLOOR.x + FLOOR.w, clock.x2);
  const w = Math.max(0, x2 - x);
  const label = `DARK BAND ${Math.round(clock.width)}px`;
  const lw = Math.ceil(measure(ctx, label, 12, 700) + 16);
  const lx = Math.max(FLOOR.x + 4, Math.min(FLOOR.x + FLOOR.w - lw - 4, x + w / 2 - lw / 2));
  pill(ctx, label, lx, FLOOR.y + 6, { fill: '#23276a', stroke: PALETTE.bandEdge, color: '#dfe4ff', size: 12, h: 22 });
}

function drawCoverMotif(ctx, c, x, y, w, h) {
  const trim = c.trim;
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.save();
  ctx.strokeStyle = trim;
  ctx.fillStyle = trim;
  ctx.lineWidth = 2;
  switch (c.motif) {
    case 'seat':
      fillRR(ctx, x + 6, y + 6, w - 12, 12, 4, hexA(trim, 0.35), trim, 1.5);
      ctx.fillStyle = '#c9a24a';
      ctx.fillRect(x + 6, y + 22, w - 12, 3);
      ctx.fillRect(x + 6, y + 28, w - 12, 3);
      break;
    case 'trunk':
      ctx.fillRect(x + 3, y + 14, w - 6, 4);
      fillRR(ctx, cx - 14, y + 10, 8, 12, 2, trim, null);
      fillRR(ctx, cx + 6, y + 10, 8, 12, 2, trim, null);
      break;
    case 'crate':
      ctx.beginPath();
      ctx.moveTo(x + 5, y + 5);
      ctx.lineTo(x + w - 5, y + h - 18);
      ctx.moveTo(x + w - 5, y + 5);
      ctx.lineTo(x + 5, y + h - 18);
      ctx.stroke();
      ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
      break;
    case 'trolley':
      ctx.fillRect(x + 5, y + 10, w - 10, 3);
      ctx.fillRect(x + 5, y + 26, w - 10, 3);
      ctx.beginPath();
      ctx.arc(x + 12, y + h - 12, 5, 0, Math.PI * 2);
      ctx.arc(x + w - 12, y + h - 12, 5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'bags':
      fillRR(ctx, x + 6, y + 12, w * 0.42, h - 30, 6, hexA(trim, 0.3), trim, 1.5);
      fillRR(ctx, x + w * 0.5, y + 8, w * 0.4, h - 26, 6, hexA(trim, 0.3), trim, 1.5);
      ctx.beginPath();
      ctx.arc(cx - 8, y + 12, 5, Math.PI, 0);
      ctx.stroke();
      break;
    case 'mail':
      ctx.beginPath();
      ctx.moveTo(x + 5, y + 8);
      ctx.lineTo(cx, cy - 4);
      ctx.lineTo(x + w - 5, y + 8);
      ctx.stroke();
      ctx.fillRect(x + 5, y + 8, w - 10, 2);
      break;
    case 'bench':
      for (let k = 0; k < 3; k += 1) ctx.fillRect(x + 5, y + 7 + k * 6, w - 10, 3);
      ctx.fillRect(x + 8, y + 26, 4, h - 34);
      ctx.fillRect(x + w - 12, y + 26, 4, h - 34);
      break;
    case 'barrel':
      ctx.beginPath();
      ctx.arc(cx, cy - 6, w * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(x + 4, y + 10, w - 8, 3);
      ctx.fillRect(x + 4, y + h - 26, w - 8, 3);
      break;
    case 'cabinet':
      ctx.strokeRect(x + 6, y + 6, w - 12, h - 30);
      ctx.beginPath();
      ctx.moveTo(cx, y + 6);
      ctx.lineTo(cx, y + h - 24);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 6, 2, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 6, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'table':
      ctx.fillRect(x + 4, y + 8, w - 8, 4);
      ctx.fillRect(x + 8, y + 12, 4, h - 30);
      ctx.fillRect(x + w - 12, y + 12, 4, h - 30);
      break;
    case 'piano':
      ctx.fillStyle = '#f4efe2';
      ctx.fillRect(x + 6, cy - 2, w - 12, 10);
      ctx.fillStyle = '#1a1622';
      for (let k = 0; k < 6; k += 1) ctx.fillRect(x + 11 + k * ((w - 22) / 6), cy - 2, 3, 6);
      break;
    case 'safe':
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx + 5, cy - 11);
      ctx.stroke();
      break;
    case 'rack':
      ctx.fillRect(x + 6, y + 12, w - 12, 3);
      ctx.fillRect(x + 6, y + 22, w - 12, 3);
      for (let k = 0; k < 4; k += 1) fillRR(ctx, x + 10 + k * ((w - 24) / 4), y + 4, 6, 9, 2, trim, null);
      break;
    case 'cot':
      fillRR(ctx, x + 6, y + 8, w * 0.3, h - 28, 5, '#e8dcc0', null);
      ctx.fillStyle = hexA('#2f6b5a', 0.85);
      ctx.fillRect(x + w * 0.4, y + 8, w * 0.5, h - 28);
      break;
    case 'stove':
      ctx.beginPath();
      ctx.arc(cx - 9, cy - 4, 6, 0, Math.PI * 2);
      ctx.arc(cx + 9, cy - 4, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff8a2a';
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'locker':
      ctx.fillRect(x + 8, y + 6, w - 16, 3);
      ctx.fillRect(x + 8, y + 12, w - 16, 3);
      ctx.fillRect(x + 8, y + 18, w - 16, 3);
      ctx.beginPath();
      ctx.arc(x + w - 12, y + 30, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'parcel':
      ctx.fillRect(cx - 2, y + 4, 4, h - 26);
      ctx.fillRect(x + 4, cy - 8, w - 8, 4);
      break;
    case 'drape':
      for (let k = 0; k < 3; k += 1) {
        ctx.beginPath();
        ctx.moveTo(x + 8 + k * ((w - 16) / 2), y + 4);
        ctx.quadraticCurveTo(x + 4 + k * ((w - 16) / 2) + (k % 2 ? 6 : -2), cy - 6, x + 8 + k * ((w - 16) / 2), y + h - 22);
        ctx.stroke();
      }
      break;
    case 'screen':
      for (let k = 0; k < 3; k += 1) {
        ctx.strokeRect(x + 4 + k * ((w - 8) / 3), y + 5, (w - 8) / 3, h - 27);
      }
      break;
    case 'cart':
      ctx.fillRect(x + 5, y + 10, w - 10, 4);
      ctx.fillRect(x + 5, y + 22, w - 10, 4);
      ctx.beginPath();
      ctx.arc(x + 12, y + h - 12, 5, 0, Math.PI * 2);
      ctx.arc(x + w - 12, y + h - 12, 5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    default:
      ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  }
  ctx.restore();
}

function drawCover(ctx, c) {
  const { x, y, w, h } = c;
  // Drop shadow.
  fillRR(ctx, x + 3, y + 4, w, h, 6, 'rgba(0,0,0,0.38)', null);
  // Body.
  fillRR(ctx, x, y, w, h, 6, c.color, c.trim, 2);
  // Top bevel.
  fillRR(ctx, x + 3, y + 3, w - 6, 4, 2, hexA('#ffffff', 0.14), null);
  drawCoverMotif(ctx, c, x, y, w, h);
  // In-world label plate at the bottom edge.
  const label = c.label;
  const lw = Math.ceil(measure(ctx, label, 12, 700) + 10);
  const lx = x + (w - lw) / 2;
  const ly = y + h - 19;
  fillRR(ctx, lx, ly, lw, 16, 4, 'rgba(8,10,20,0.82)', hexA(c.trim, 0.7), 1);
  text(ctx, label, x + w / 2, ly + 12.5, { size: 12, weight: 700, color: '#fff4d8', align: 'center' });
}

function drawCase(ctx, state) {
  const c = state.level.casePos;
  const cs = state.player.caseState;
  // Pedestal cushion.
  fillRR(ctx, c.x - 34, c.y - 26, 68, 52, 8, '#3a2418', '#d9a441', 2);
  if (cs === 'none') {
    // Gold glow.
    const g = ctx.createRadialGradient(c.x, c.y, 6, c.x, c.y, 62);
    g.addColorStop(0, hexA(PALETTE.gold, 0.55));
    g.addColorStop(1, hexA(PALETTE.gold, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 62, 0, Math.PI * 2);
    ctx.fill();
    // The jewel case: 56x38 body with handle and lock.
    fillRR(ctx, c.x - 28, c.y - 19, 56, 38, 7, '#c98a16', '#ffe9a0', 2);
    fillRR(ctx, c.x - 22, c.y - 13, 44, 26, 5, PALETTE.gold, null);
    ctx.strokeStyle = '#9a6a12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y - 19, 9, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#7a4a10';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 2, 0, Math.PI * 2);
    ctx.fill();
    // $ tag above the case.
    pill(ctx, '$1,710 CARRY', c.x - 52, c.y - 58, { fill: '#3a2a10', stroke: PALETTE.gold, color: PALETTE.gold, size: 12, w: 104, h: 22 });
  } else {
    // Empty cushion after the case has gone.
    fillRR(ctx, c.x - 26, c.y - 16, 52, 32, 6, '#241710', '#7a5a2a', 1.5);
    pill(ctx, cs === 'banked' ? 'BANKED $1,140' : 'CASE TAKEN', c.x - 52, c.y - 58, {
      fill: '#10241a',
      stroke: PALETTE.green,
      color: PALETTE.green,
      size: 12,
      w: 104,
      h: 22,
    });
  }
}

function drawExit(ctx, state) {
  const r = state.level.exitRect;
  const armed = state.player.caseState !== 'none';
  // Glow halo.
  const g = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h / 2, 10, r.x + r.w / 2, r.y + r.h / 2, 74);
  g.addColorStop(0, hexA(PALETTE.exit, 0.42));
  g.addColorStop(1, hexA(PALETTE.exit, 0));
  ctx.fillStyle = g;
  ctx.fillRect(r.x - 30, r.y - 24, r.w + 60, r.h + 48);
  fillRR(ctx, r.x, r.y, r.w, r.h, 9, PALETTE.exit, '#b6ffd4', 3);
  fillRR(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 6, null, hexA(PALETTE.exitText, 0.35), 2);
  text(ctx, 'EXIT', r.x + r.w / 2, r.y + 26, { size: 20, weight: 800, color: PALETTE.exitText, align: 'center' });
  text(ctx, armed ? 'REAR DOOR · OPEN' : 'REAR DOOR', r.x + r.w / 2, r.y + 43, { size: 12, weight: 700, color: '#0a3a1c', align: 'center' });
  // Arrow chevrons on the right edge.
  ctx.fillStyle = PALETTE.exitText;
  ctx.beginPath();
  ctx.moveTo(r.x + r.w - 8, r.y + r.h / 2);
  ctx.lineTo(r.x + r.w - 16, r.y + r.h / 2 - 6);
  ctx.lineTo(r.x + r.w - 16, r.y + r.h / 2 + 6);
  ctx.closePath();
  ctx.fill();
}

function drawCones(ctx, state) {
  const covers = state.level.covers;
  for (let i = 0; i < state.guards.length; i += 1) {
    const g = state.guards[i];
    if (g.visionOff) continue;
    const poly = conePolygon(g, covers, 24);
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let k = 1; k < poly.length; k += 1) ctx.lineTo(poly[k][0], poly[k][1]);
    ctx.closePath();
    ctx.fillStyle = PALETTE.cone;
    ctx.fill();
    ctx.strokeStyle = PALETTE.coneEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawNoisesAndCoins(ctx, state) {
  for (let i = 0; i < state.noises.length; i += 1) {
    const n = state.noises[i];
    const t = Math.max(0, Math.min(1, n.dur / (n.kind === 'brake' ? 2.4 : 2.2)));
    const r = n.radius * (1 - t * 0.55);
    ctx.strokeStyle = hexA('#ffe08a', 0.35 + 0.5 * t);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(n.x, n.y, r * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < state.coins.length; i += 1) {
    const c = state.coins[i];
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a10';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, '$', c.x, c.y + 4, { size: 12, weight: 800, color: '#5a3408', align: 'center' });
  }
}

function stateLabel(g) {
  const left = Math.max(0, g.stateLeft);
  switch (g.displayState) {
    case 'doze':
      return `DOZING ${secs(left)}`;
    case 'waking':
      return `WAKING ${secs(left)}`;
    case 'away':
      return `LOOKING AWAY ${secs(left)}`;
    case 'turning':
      return `TURNING ${secs(left)}`;
    case 'pause':
      return `PAUSED ${secs(left)}`;
    case 'distract':
      return `DISTRACTED ${secs(left)}`;
    case 'investigate':
      return `STARING ${secs(left)}`;
    case 'losing':
      return `LOSING INTEREST ${secs(left)}`;
    default:
      return 'PATROL';
  }
}

function drawGuardBody(ctx, g) {
  const st = GUARD_STYLE[g.id] || GUARD_STYLE.mara;
  const shape = st.shape;
  const r = shape === 'broad' ? 13 : shape === 'tall' ? 12 : shape === 'hunched' ? 12 : 11;
  const fx = Math.cos(g.facing);
  const fy = Math.sin(g.facing);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(g.x + 2, g.y + r * 0.8, r * 1.05, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Coat body.
  ctx.fillStyle = st.coat;
  ctx.beginPath();
  if (shape === 'broad') ctx.ellipse(g.x, g.y, r * 1.18, r * 0.95, 0, 0, Math.PI * 2);
  else if (shape === 'tall') ctx.ellipse(g.x, g.y, r * 0.86, r * 1.12, 0, 0, Math.PI * 2);
  else if (shape === 'hunched') ctx.ellipse(g.x - fx * 2, g.y - fy * 2, r * 1.08, r * 0.86, g.facing, 0, Math.PI * 2);
  else ctx.ellipse(g.x, g.y, r * 0.8, r * 1.02, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = st.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Belt / buttons.
  ctx.fillStyle = st.trim;
  ctx.fillRect(g.x - r * 0.55, g.y + r * 0.28, r * 1.1, 2.5);
  // Head, pushed toward the facing direction.
  const hx = g.x + fx * r * 0.42;
  const hy = g.y + fy * r * 0.42;
  ctx.fillStyle = st.skin;
  ctx.beginPath();
  ctx.arc(hx, hy, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
  // Hat per silhouette.
  ctx.fillStyle = '#14182b';
  if (g.id === 'mara') {
    // Tall conductor hat with gold band.
    ctx.fillRect(hx - 6, hy - 10, 12, 7);
    ctx.fillRect(hx - 8, hy - 4, 16, 3);
    ctx.fillStyle = st.trim;
    ctx.fillRect(hx - 6, hy - 5, 12, 2);
  } else if (g.id === 'ivo') {
    // Broad peaked cap.
    ctx.beginPath();
    ctx.ellipse(hx, hy - 4, 9, 4.5, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(hx - 2 + fx * 6, hy - 4, 8, 2.5);
  } else if (g.id === 'petr') {
    // Flat cap and a lantern hand.
    ctx.beginPath();
    ctx.ellipse(hx - fx * 1, hy - 4, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const lx = g.x + fx * 16;
    const ly = g.y + fy * 16;
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a10';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    // Sana: pillbox hat with a gold stripe.
    ctx.fillRect(hx - 5, hy - 9, 10, 5);
    ctx.fillStyle = st.trim;
    ctx.fillRect(hx - 5, hy - 5, 10, 2);
  }
  // Facing visor wedge so the cone direction reads even without the cone.
  ctx.fillStyle = '#fff4d8';
  ctx.beginPath();
  ctx.arc(g.x + fx * (r + 3), g.y + fy * (r + 3), 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawGuards(ctx, state) {
  for (let i = 0; i < state.guards.length; i += 1) {
    const g = state.guards[i];
    // Suspicion ring around the guard.
    if (g.suspicion > 0.5) {
      const frac = Math.min(1, g.suspicion / 100);
      ctx.strokeStyle = frac >= 0.8 ? PALETTE.red : frac >= 0.55 ? PALETTE.amber : '#ffd24a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
    }
    drawGuardBody(ctx, g);
    // State pill above the guard.
    const pct = g.displayPct > 0 ? ` ?${g.displayPct}%` : '';
    const label = `${g.name} ${stateLabel(g)}${pct}`;
    const lw = Math.ceil(measure(ctx, label, 12, 700) + 14);
    let lx = g.x - lw / 2;
    lx = Math.max(FLOOR.x + 4, Math.min(FLOOR.x + FLOOR.w - lw - 4, lx));
    let ly = g.y - 46;
    if (ly < FLOOR.y + 34) ly = g.y + 24;
    const hot = g.suspicion >= 55;
    const off = g.visionOff || g.displayState === 'losing';
    pill(ctx, label, lx, ly, {
      fill: hot ? '#4a1016' : off ? '#2a2a12' : '#101426',
      stroke: hot ? PALETTE.red : off ? PALETTE.amber : PALETTE.cardLine,
      color: hot ? '#ffd9d9' : off ? '#ffe2a8' : PALETTE.text,
      size: 12,
      h: 22,
      w: lw,
    });
    // A dozing or looking-away conductor gets a small "no cone" marker under the pill.
    if (g.displayState === 'doze' || g.displayState === 'away') {
      text(ctx, g.displayState === 'doze' ? 'z z' : '· · ·', g.x + 18, g.y - 10, { size: 12, weight: 800, color: '#ffe2a8', align: 'left' });
    }
  }
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const r = PLAYER.radius;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 8, r, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Teal scarf trailing behind the facing direction.
  const bx = -Math.cos(p.facing);
  const by = -Math.sin(p.facing);
  ctx.strokeStyle = PALETTE.scarf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x + bx * 6, p.y + by * 6);
  const wob = Math.sin(state.time * 9 + p.stepPhase) * 4;
  ctx.quadraticCurveTo(p.x + bx * 14 - by * wob, p.y + by * 14 + bx * wob, p.x + bx * 20 - by * wob * 0.4, p.y + by * 20 + bx * wob * 0.4);
  ctx.stroke();
  // Body.
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.playerDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Hood.
  ctx.fillStyle = '#e0a35a';
  ctx.beginPath();
  ctx.arc(p.x - Math.cos(p.facing) * 2, p.y - Math.sin(p.facing) * 2, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  // Eyes toward facing.
  ctx.fillStyle = PALETTE.playerDark;
  const ex = Math.cos(p.facing) * 5;
  const ey = Math.sin(p.facing) * 5;
  const px = -Math.sin(p.facing) * 3;
  const py = Math.cos(p.facing) * 3;
  ctx.beginPath();
  ctx.arc(p.x + ex + px, p.y + ey + py, 1.8, 0, Math.PI * 2);
  ctx.arc(p.x + ex - px, p.y + ey - py, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Carried case.
  if (p.caseState === 'carried') {
    fillRR(ctx, p.x + bx * 12 - 9, p.y + by * 12 - 7, 18, 14, 3, PALETTE.gold, '#ffe9a0', 1.5);
    text(ctx, '$', p.x + bx * 12, p.y + by * 12 + 3.5, { size: 12, weight: 800, color: '#5a3408', align: 'center' });
  }
  // Dash streaks.
  if (p.dashLeft > 0) {
    ctx.strokeStyle = hexA(PALETTE.scarf, 0.8);
    ctx.lineWidth = 2;
    for (let k = -1; k <= 1; k += 1) {
      ctx.beginPath();
      ctx.moveTo(p.x + bx * 12 - by * k * 6, p.y + by * 12 + bx * k * 6);
      ctx.lineTo(p.x + bx * 26 - by * k * 6, p.y + by * 26 + bx * k * 6);
      ctx.stroke();
    }
  }
  // Wait pill.
  if (p.waitLeft > 0) {
    const label = `WAIT ${secs(p.waitLeft)} · -$${44}`;
    const lw = Math.ceil(measure(ctx, label, 12, 700) + 14);
    pill(ctx, label, p.x - lw / 2, p.y - 44, { fill: '#1a2038', stroke: PALETTE.teal, color: '#c8fffb', size: 12, h: 22, w: lw });
  }
  // Interact prompt when near the case.
  if (p.caseState === 'none' && state.canBank) {
    pill(ctx, 'E BANK $1,140  ·  C CARRY $1,710', p.x - 104, p.y + 18, { fill: '#2a2010', stroke: PALETTE.gold, color: '#ffe9a0', size: 12, h: 22, w: 208 });
  }
}

function drawGhost(ctx, state, ghost) {
  if (!ghost || ghost.length < 2) return;
  const covers = state.level.covers;
  const cones = [];
  for (let i = 0; i < state.guards.length; i += 1) {
    const g = state.guards[i];
    if (!g.visionOff) cones.push(conePolygon(g, covers, 20));
  }
  const cs = state.level.casePos;
  const er = state.level.exitRect;
  const caseLive = state.player.caseState === 'none';
  const safeAt = (x, y) => {
    if (x < FLOOR.x + 4 || x > FLOOR.x + FLOOR.w - 4 || y < FLOOR.y + 4 || y > FLOOR.y + FLOOR.h - 4) return false;
    for (let i = 0; i < state.guards.length; i += 1) {
      const g = state.guards[i];
      if (Math.hypot(g.x - x, g.y - y) < 30) return false;
    }
    for (let i = 0; i < cones.length; i += 1) {
      if (inPoly(x, y, cones[i])) return false;
    }
    if (caseLive && Math.hypot(cs.x - x, cs.y - y) < 48) return false;
    if (x > er.x - 10 && x < er.x + er.w + 10 && y > er.y - 10 && y < er.y + er.h + 10) return false;
    return true;
  };
  ctx.save();
  ctx.strokeStyle = 'rgba(244,239,226,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  let pen = false;
  for (let s = 0; s < ghost.length - 1; s += 1) {
    const a = ghost[s];
    const b = ghost[s + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(len / 7));
    for (let k = 0; k <= steps; k += 1) {
      const t = k / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      if (safeAt(x, y)) {
        if (!pen) {
          ctx.moveTo(x, y);
          pen = true;
        } else {
          ctx.lineTo(x, y);
        }
      } else {
        pen = false;
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawPlayfield(ctx, state, opts = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 48, 736, 452);
  ctx.clip();
  drawWalls(ctx, state);
  drawFloor(ctx, state);
  drawBand(ctx, state);
  for (let i = 0; i < state.level.covers.length; i += 1) drawCover(ctx, state.level.covers[i]);
  // Re-stroke the band edges over the covers so the safe strip stays readable.
  const clock = state.clock;
  const bx = Math.max(FLOOR.x, clock.x);
  const bx2 = Math.min(FLOOR.x + FLOOR.w, clock.x2);
  ctx.fillStyle = hexA(PALETTE.bandEdge, 0.55);
  ctx.fillRect(bx - 1, FLOOR.y, 2, FLOOR.h);
  ctx.fillRect(bx2 - 1, FLOOR.y, 2, FLOOR.h);
  drawExit(ctx, state);
  drawCase(ctx, state);
  drawCones(ctx, state);
  drawNoisesAndCoins(ctx, state);
  if (opts.ghost) drawGhost(ctx, state, opts.ghost);
  drawGuards(ctx, state);
  drawPlayer(ctx, state);
  drawBandLabel(ctx, state);
  ctx.restore();
}
