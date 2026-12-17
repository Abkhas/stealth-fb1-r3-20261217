// Full-sheet screens: title / how-to, the almanac (count tiles, night-clock schedule strip, four
// conductor portraits, the 384-cell level grid), the grade ledger and the pause card.
import { LAYOUT, PALETTE, PRICES, GUARD, GRADE, MEDALS, CLOCK } from './config.js';
import { card, fillRR, rr, text, measure, wrapText, pill, money, secs, hexA } from './render-core.js';
import { drawGuardPortrait } from './render-rail.js';
import { drawPlayfield } from './render-playfield.js';
import {
  LEVEL_COUNT,
  MEDAL_COUNT,
  CARRIAGE_COUNT,
  STOP_COUNT,
  STOP_NAMES,
  levelMeta,
  nextLevelIndex,
} from './campaign.js';
import { countCleared, countMedals } from './save.js';
import { medalCount } from './scoring.js';

// ---- shared small helpers -------------------------------------------------------------------

function para(ctx, str, x, y, w, opts = {}) {
  const size = opts.size || 12;
  const lh = opts.lh || 16;
  const lines = wrapText(ctx, str, w, size, opts.weight ?? 600);
  let cy = y;
  for (let i = 0; i < lines.length; i += 1) {
    if (opts.maxY !== undefined && cy > opts.maxY) break;
    text(ctx, lines[i], x, cy, { size, weight: opts.weight ?? 600, color: opts.color || PALETTE.muted });
    cy += lh;
  }
  return cy;
}

function keyRow(ctx, key, label, x, y, w, opts = {}) {
  const kw = Math.ceil(measure(ctx, key, 12, 800) + 12);
  fillRR(ctx, x, y - 13, kw, 19, 4, opts.hot ? PALETTE.gold : '#2c3354', opts.hot ? '#ffe9a0' : '#46538a', 1);
  text(ctx, key, x + kw / 2, y + 1, { size: 12, weight: 800, color: opts.hot ? '#2a1c04' : PALETTE.text, align: 'center' });
  text(ctx, label, x + kw + 8, y + 1, { size: 12, weight: 600, color: opts.color || PALETTE.text });
  return kw + 8 + measure(ctx, label, 12, 600);
}

// ---- title / how-to -------------------------------------------------------------------------

export function drawTitle(ctx, view) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, 1024, 640);
  if (view.demoState) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    drawPlayfield(ctx, view.demoState);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(11,13,24,0.74)';
  ctx.fillRect(0, 0, 1024, 640);

  text(ctx, 'THE NIGHT TRAIN', 48, 112, { size: 50, weight: 800, color: PALETTE.gold });
  text(ctx, `A top-down stealth heist across ${CARRIAGE_COUNT} night carriages · ${LEVEL_COUNT} stops · ${MEDAL_COUNT.toLocaleString('en-US')} medals`, 50, 142, {
    size: 15,
    weight: 600,
    color: PALETTE.text,
  });

  // Left card: the job, the decision, the clock.
  card(ctx, 48, 164, 448, 252, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 1.5 });
  text(ctx, 'THE JOB', 64, 188, { size: 13, weight: 800, color: PALETTE.amber });
  let y = para(
    ctx,
    'Slip from the front vestibule to the rear door of a night train. Take the jewel case, choose BANK or CARRY, and reach the green EXIT unseen.',
    64,
    210,
    416,
    { size: 13, lh: 18, color: PALETTE.text },
  );
  const dy = Math.max(y + 6, 262);
  fillRR(ctx, 64, dy, 204, 62, 8, '#2a2410', PALETTE.gold, 1.5);
  text(ctx, `BANK ${money(PRICES.bank)}`, 74, dy + 20, { size: 14, weight: 800, color: PALETTE.gold });
  text(ctx, 'clears every WARY', 74, dy + 36, { size: 12, weight: 600, color: PALETTE.text });
  text(ctx, 'still must reach EXIT', 74, dy + 51, { size: 12, weight: 600, color: PALETTE.muted });
  fillRR(ctx, 276, dy, 204, 62, 8, '#2a2010', PALETTE.amber, 1.5);
  text(ctx, `CARRY ${money(PRICES.carry)}`, 286, dy + 20, { size: 14, weight: 800, color: PALETTE.gold });
  text(ctx, `+${money(PRICES.risk)} risk · slower`, 286, dy + 36, { size: 12, weight: 600, color: PALETTE.text });
  text(ctx, '+2%/s heat · alarm loses it', 286, dy + 51, { size: 12, weight: 600, color: PALETTE.muted });

  const cy = dy + 84;
  text(ctx, 'TUNNEL 4.8s', 64, cy, { size: 12, weight: 800, color: '#aab4ff' });
  text(ctx, `— dark band ${CLOCK.tunnelBand}px wide, cones dim (0.3× light)`, 150, cy, { size: 12, weight: 600, color: PALETTE.muted });
  text(ctx, 'STATION 3.2s', 64, cy + 18, { size: 12, weight: 800, color: PALETTE.amber });
  text(ctx, `— band ${CLOCK.stationBand}px wide, cones longer +4° and bright (1.8×)`, 150, cy + 18, { size: 12, weight: 600, color: PALETTE.muted });

  // Right card: controls.
  card(ctx, 512, 164, 464, 252, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 1.5 });
  text(ctx, 'HOW TO PLAY', 528, 188, { size: 13, weight: 800, color: PALETTE.amber });
  const rows = [
    ['WASD', 'Move (arrows work too)'],
    ['E', `Bank the jewel case ${money(PRICES.bank)} · exit at the green door`],
    ['C', `Carry the jewel case ${money(PRICES.carry)} — slower, +2%/s heat`],
    ['SPACE', `Wait 3.2s — ${money(PRICES.wait)}, resets every conductor's WARY`],
    ['Q', `Coin lure — ${money(PRICES.coin)}, noise 150px, distracts 2.2s`],
    ['SHIFT', `Dash 0.2s — ${money(PRICES.dash)}, noise 150px, 2.0s cooldown`],
    ['R', 'Brake cord (once) — clock frozen 6.0s, all four +28% WARY'],
    ['P', 'Pause · M mute · A almanac from the title'],
    ['ENTER', 'Confirm · next level · retry after a failed run'],
  ];
  for (let i = 0; i < rows.length; i += 1) {
    keyRow(ctx, rows[i][0], rows[i][1], 528, 212 + i * 22, 432);
  }

  // Buttons.
  const meta = levelMeta(view.lastLevel ?? 0);
  const label = `ENTER — PLAY L${meta.id} · ${meta.name.toUpperCase()}`;
  const bw = Math.ceil(measure(ctx, label, 15, 800) + 36);
  fillRR(ctx, 48, 436, bw, 42, 21, PALETTE.gold, '#fff0b8', 2);
  text(ctx, label, 48 + bw / 2, 462.5, { size: 15, weight: 800, color: '#2a1c04', align: 'center' });
  pill(ctx, 'A — ALMANAC', 48 + bw + 12, 439, { fill: PALETTE.card, stroke: PALETTE.cardLine, size: 13, h: 36, padX: 16, color: PALETTE.text });
  pill(ctx, 'H — HOW TO PLAY', 48 + bw + 12 + 152, 439, { fill: PALETTE.card, stroke: PALETTE.cardLine, size: 13, h: 36, padX: 16, color: PALETTE.text });

  text(
    ctx,
    `GRADE  S: escape at/under par, peak WARY ≤${GRADE.ghostPeak}%, tolls ≤${money(GRADE.sTollMax)} · A: ≤1.25× par, peak ≤${GRADE.aPeak}% · B: escape · F: caught`,
    48,
    508,
    { size: 12, weight: 600, color: PALETTE.muted },
  );
  text(
    ctx,
    `MEDALS  ${MEDALS.map((m) => `${m.name}: ${m.rule}`).join(' · ')} · 3 per level × ${LEVEL_COUNT} = ${MEDAL_COUNT.toLocaleString('en-US')}`,
    48,
    528,
    { size: 12, weight: 600, color: PALETTE.muted },
  );

  ctx.fillStyle = '#1c2340';
  ctx.fillRect(0, 580, 1024, 1);
  text(
    ctx,
    `Progress saves automatically · ${CARRIAGE_COUNT} carriages × ${STOP_COUNT} stops = ${LEVEL_COUNT} levels · 20 cover kinds · 4 conductors`,
    48,
    608,
    { size: 12, weight: 600, color: PALETTE.dim },
  );
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(6,8,16,0.82)';
  ctx.fillRect(0, 0, 1024, 640);
  card(ctx, 92, 48, 840, 544, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 2, r: 12 });
  text(ctx, 'HOW TO PLAY — THE NIGHT TRAIN', 116, 86, { size: 20, weight: 800, color: PALETTE.gold });
  let y = 116;
  const sec = (title, body) => {
    text(ctx, title, 116, y, { size: 13, weight: 800, color: PALETTE.amber });
    y += 8;
    y = para(ctx, body, 116, y + 12, 792, { size: 13, lh: 18, color: PALETTE.text, maxY: 548 });
    y += 12;
  };
  sec(
    'THE LOOP',
    'Move with WASD or the arrow keys. Reach the gold jewel case and press E to BANK it ($1,140, clears every conductor\'s WARY, but you still must reach the EXIT) or C to CARRY it ($1,710, slower, +2%/s carry heat). Touch the green EXIT badge at the rear door to escape.',
  );
  sec(
    'BEING SEEN',
    'Every conductor sweeps a solid red vision cone. Inside a cone WARY climbs fast in station light (1.8×) and 6× slower inside the dark indigo band (0.3×). At 18% a conductor stops and stares at the spot where it glimpsed you; step out of the cone and it loses interest and cools 24%/s (30%/s in the band). 100% = alarm and the run ends. Breaking a stare at 55% or more is a near miss, shown in the strip under the playfield.',
  );
  sec(
    'PRICED TRICKS',
    'SPACE WAIT $44 — 3.2s hold, resets every conductor\'s WARY at the end. Q COIN $18 — noise 150px, distracts 2.2s. SHIFT DASH $28 — 0.2s burst, noise 150px, 2.0s cooldown. R BRAKE CORD is free once per level — freezes the train clock 6.0s, noise 260px, +28% WARY to all four. Every toll comes out of the payout.',
  );
  sec(
    'GRADES & MEDALS',
    'S: escape at or under par, peak WARY ≤60%, tolls ≤$44. A: ≤1.25× par and peak ≤85%. B: escape. F: caught. Medals: GHOST (peak ≤60%), SWIFT (at or under par), CARRY (exit carrying the case) — 3 per level, 1,152 in all.',
  );
  pill(ctx, 'H / ESC — CLOSE · ENTER — PLAY', 116, 542, { fill: PALETTE.gold, stroke: '#fff0b8', color: '#2a1c04', size: 13, h: 30, padX: 16 });
}

// ---- almanac --------------------------------------------------------------------------------

const GRID = { x0: 120, x1: 1004, y0: 336, cellH: 24, pitch: 26, cols: CARRIAGE_COUNT };
GRID.cellW = (GRID.x1 - GRID.x0) / GRID.cols;

export function almanacCellAt(px, py) {
  if (px < GRID.x0 || px >= GRID.x1) return -1;
  const col = Math.floor((px - GRID.x0) / GRID.cellW);
  const row = Math.floor((py - GRID.y0) / GRID.pitch);
  if (col < 0 || col >= GRID.cols || row < 0 || row >= STOP_COUNT) return -1;
  if (py - GRID.y0 - row * GRID.pitch > GRID.cellH) return -1;
  return col * STOP_COUNT + row;
}

export function almanacCellRect(index) {
  const col = Math.floor(index / STOP_COUNT);
  const row = index % STOP_COUNT;
  return {
    x: GRID.x0 + col * GRID.cellW,
    y: GRID.y0 + row * GRID.pitch,
    w: GRID.cellW,
    h: GRID.cellH,
  };
}

function gradeStyle(grade) {
  if (grade === 'S') return { fill: '#5a4410', stroke: PALETTE.gold, ink: '#ffe9a0' };
  if (grade === 'A') return { fill: '#12402a', stroke: PALETTE.green, ink: '#b8ffd6' };
  if (grade === 'B') return { fill: '#4a3410', stroke: PALETTE.amber, ink: '#ffe0b0' };
  if (grade === 'F') return { fill: '#3a1a22', stroke: '#ff6b5e', ink: '#ffb0a8' };
  return { fill: '#141a30', stroke: '#232a45', ink: '#5b668c' };
}

export function drawAlmanac(ctx, view) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, 1024, 640);
  ctx.fillStyle = PALETTE.header;
  ctx.fillRect(0, 0, 1024, 44);
  ctx.fillStyle = PALETTE.headerLine;
  ctx.fillRect(0, 43, 1024, 1);
  text(ctx, 'ALMANAC', 16, 29, { size: 18, weight: 800, color: PALETTE.gold });
  text(ctx, 'THE NIGHT TRAIN · 48 CARRIAGES × 8 STOPS', 122, 29, { size: 12, weight: 700, color: PALETTE.muted });
  text(ctx, 'ESC — BACK · ARROWS — SELECT · ENTER — PLAY · CLICK A CELL', 1010, 29, { size: 12, weight: 700, color: PALETTE.dim, align: 'right' });

  const save = view.save;
  const cleared = save ? countCleared(save) : 0;
  const medals = save ? countMedals(save) : 0;
  const tiles = [
    [`${LEVEL_COUNT}`, 'LEVELS'],
    [`${MEDAL_COUNT.toLocaleString('en-US')}`, 'MEDALS'],
    ['20', 'COVER KINDS'],
    ['4', 'CONDUCTORS'],
    [`${CARRIAGE_COUNT}`, 'CARRIAGES'],
    [`${STOP_COUNT}`, 'STOPS'],
  ];
  for (let i = 0; i < tiles.length; i += 1) {
    const x = 16 + i * 166;
    card(ctx, x, 52, 158, 54, { fill: PALETTE.card, stroke: PALETTE.cardLine });
    text(ctx, tiles[i][0], x + 12, 80, { size: 21, weight: 800, color: PALETTE.gold });
    text(ctx, tiles[i][1], x + 12, 97, { size: 12, weight: 700, color: PALETTE.muted });
  }

  // Night clock schedule strip.
  card(ctx, 16, 114, 488, 176, { fill: '#101426', stroke: PALETTE.cardLine });
  text(ctx, 'NIGHT CLOCK — 8.0s CYCLE', 28, 134, { size: 13, weight: 800, color: PALETTE.amber });
  const bx = 28;
  const bw = 464;
  const tw = (bw * CLOCK.tunnel) / CLOCK.cycle;
  fillRR(ctx, bx, 144, tw - 2, 42, 6, '#23276a', PALETTE.bandEdge, 1.5);
  text(ctx, `TUNNEL ${CLOCK.tunnel.toFixed(1)}s`, bx + (tw - 2) / 2, 163, { size: 13, weight: 800, color: '#dfe3ff', align: 'center' });
  text(ctx, `BAND ${CLOCK.tunnelBand}px · light 0.3×`, bx + (tw - 2) / 2, 179, { size: 12, weight: 600, color: '#aab4ff', align: 'center' });
  const sx = bx + tw;
  fillRR(ctx, sx, 144, bw - tw, 42, 6, '#6a4412', PALETTE.amber, 1.5);
  text(ctx, `STATION ${CLOCK.station.toFixed(1)}s`, sx + (bw - tw) / 2, 163, { size: 13, weight: 800, color: '#ffe9c4', align: 'center' });
  text(ctx, `BAND ${CLOCK.stationBand}px · light 1.8×`, sx + (bw - tw) / 2, 179, { size: 12, weight: 600, color: '#ffd9a0', align: 'center' });
  const notes = [
    'Dark band = safe strip: in a cone, WARY climbs 6× slower (0.3× vs 1.8×).',
    'Band swings on a 12s wave: 168px wide in tunnel, 64px at stations.',
    'At stations cones grow 1.25× longer and +4° wider; the band shrinks.',
    'WARY cools 24%/s (30%/s in band) · 100% = alarm · near miss at 55%+.',
    'Brake cord: freezes the clock 6.0s, +28% WARY to all four, noise 260px.',
  ];
  for (let i = 0; i < notes.length; i += 1) {
    text(ctx, notes[i], 28, 206 + i * 16, { size: 12, weight: 600, color: PALETTE.muted });
  }

  // Four conductor portraits.
  card(ctx, 512, 114, 496, 176, { fill: '#101426', stroke: PALETTE.cardLine });
  text(ctx, '4 CONDUCTORS — LEARNABLE PATROLS', 524, 134, { size: 13, weight: 800, color: PALETTE.amber });
  const guards = [
    ['mara', 'MARA', 'tall · top aisle', 'y=174, x 180–440', 'dozes at an end', 'range 220 · 54px/s'],
    ['ivo', 'IVO', 'broad · left column', 'x=140, y 140–448', 'looks away at ends', 'range 216 · 48px/s'],
    ['petr', 'PETR', 'hunched · bottom', 'y=420, x 180–560', 'turns at east end', 'range 218 · 50px/s'],
    ['sana', 'SANA', 'slim · right column', 'x=700, y 140–448', 'looks away at ends', 'range 232 · 52px/s'],
  ];
  for (let i = 0; i < guards.length; i += 1) {
    const [id, name, l1, l2, l3, l4] = guards[i];
    const gx = 524 + i * 118;
    drawGuardPortrait(ctx, id, gx, 144, 52);
    text(ctx, name, gx, 212, { size: 13, weight: 800, color: PALETTE.text });
    text(ctx, l1, gx, 227, { size: 12, weight: 600, color: PALETTE.muted });
    text(ctx, l2, gx, 242, { size: 12, weight: 600, color: PALETTE.muted });
    text(ctx, l3, gx, 257, { size: 12, weight: 700, color: PALETTE.amber });
    text(ctx, l4, gx, 272, { size: 12, weight: 600, color: PALETTE.dim });
  }

  // Level grid: 48 columns (carriages) x 8 rows (stops).
  card(ctx, 16, 298, 992, 300, { fill: '#101426', stroke: PALETTE.cardLine });
  text(ctx, `LEVEL GRID — ${CARRIAGE_COUNT} CARRIAGES × ${STOP_COUNT} STOPS = ${LEVEL_COUNT} LEVELS`, 28, 317, { size: 13, weight: 800, color: PALETTE.amber });
  text(ctx, `CLEARED ${cleared}/${LEVEL_COUNT} · MEDALS ${medals}/${MEDAL_COUNT.toLocaleString('en-US')}`, 996, 317, { size: 12, weight: 700, color: PALETTE.muted, align: 'right' });
  for (let c = 0; c < GRID.cols; c += 1) {
    text(ctx, String(c + 1), GRID.x0 + c * GRID.cellW + GRID.cellW / 2, GRID.y0 - 5, { size: 12, weight: 600, color: PALETTE.dim, align: 'center' });
  }
  for (let s = 0; s < STOP_COUNT; s += 1) {
    const ry = GRID.y0 + s * GRID.pitch;
    text(ctx, STOP_NAMES[s], GRID.x0 - 8, ry + 16, { size: 12, weight: 600, color: PALETTE.muted, align: 'right' });
    for (let c = 0; c < GRID.cols; c += 1) {
      const idx = c * STOP_COUNT + s;
      const rec = save && save.levels ? save.levels[idx] : null;
      const st = gradeStyle(rec ? rec.grade : null);
      const cx = GRID.x0 + c * GRID.cellW;
      const selected = idx === view.almanacIndex;
      fillRR(ctx, cx + 1, ry + 1, GRID.cellW - 2, GRID.cellH - 2, 3, st.fill, selected ? '#ffffff' : st.stroke, selected ? 2 : 1);
      text(ctx, rec ? rec.grade : '·', cx + GRID.cellW / 2, ry + 17, { size: 12, weight: 800, color: st.ink, align: 'center' });
    }
  }
  // Legend.
  let lx = 28;
  const legend = [['S', 'gold'], ['A', 'green'], ['B', 'amber'], ['F', 'caught'], ['·', 'unplayed']];
  for (let i = 0; i < legend.length; i += 1) {
    const st = i < 4 ? gradeStyle(legend[i][0]) : gradeStyle(null);
    fillRR(ctx, lx, 560, 18, 18, 4, st.fill, st.stroke, 1);
    text(ctx, legend[i][0], lx + 9, 574, { size: 12, weight: 800, color: st.ink, align: 'center' });
    const lw = text(ctx, legend[i][1], lx + 24, 574, { size: 12, weight: 600, color: PALETTE.muted });
    lx += 24 + lw + 18;
  }
  const sel = levelMeta(view.almanacIndex ?? 0);
  const rec = save && save.levels ? save.levels[sel.index] : null;
  const mc = rec ? medalCount(rec.medals) : 0;
  text(
    ctx,
    `SELECTED  L${sel.id} · ${sel.name.toUpperCase()} · PAR ${secs(20 + sel.stop * 1.5)} · BEST ${rec ? rec.grade : '—'}${rec && rec.bestTime !== null ? ` ${secs(rec.bestTime)}` : ''} · MEDALS ${mc}/3`,
    28,
    590,
    { size: 12, weight: 700, color: PALETTE.text },
  );
  text(ctx, 'ENTER — PLAY SELECTED LEVEL · ESC — BACK TO TITLE', 996, 590, { size: 12, weight: 700, color: PALETTE.gold, align: 'right' });
  text(
    ctx,
    'S = escape at/under par, peak WARY ≤60%, tolls ≤$44 · A = ≤1.25× par, peak ≤85% · B = escape · F = caught',
    16,
    624,
    { size: 12, weight: 600, color: PALETTE.dim },
  );
}

// ---- grade ledger ---------------------------------------------------------------------------

function drawRouteMap(ctx, ledger, x, y, w, h) {
  const FLOOR = LAYOUT.floor;
  const sx = w / FLOOR.w;
  const sy = h / FLOOR.h;
  const fx = (px) => x + (px - FLOOR.x) * sx;
  const fy = (py) => y + (py - FLOOR.y) * sy;
  ctx.save();
  rr(ctx, x, y, w, h, 6);
  ctx.clip();
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(x, y, w, h);
  // Covers from the level that produced the ledger (route map is drawn from the same level).
  const covers = ledger.covers || [];
  for (let i = 0; i < covers.length; i += 1) {
    const c = covers[i];
    fillRR(ctx, fx(c.x), fy(c.y), c.w * sx, c.h * sy, 3, PALETTE.wall, c.trim || PALETTE.wallTrim, 1.5);
  }
  // Route line.
  const route = ledger.route || [];
  if (route.length > 1) {
    ctx.strokeStyle = '#f4efe2';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx(route[0].x), fy(route[0].y));
    for (let i = 1; i < route.length; i += 1) ctx.lineTo(fx(route[i].x), fy(route[i].y));
    ctx.stroke();
  }
  // Start, case, exit, end.
  const start = ledger.start || { x: 56, y: 300 };
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.arc(fx(start.x), fy(start.y), 4.5, 0, Math.PI * 2);
  ctx.fill();
  const cp = ledger.casePos || { x: 676, y: 172 };
  const cx = fx(cp.x);
  const cy = fy(cp.y);
  ctx.fillStyle = ledger.caseState === 'none' ? '#101426' : PALETTE.gold;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 7);
  ctx.lineTo(cx + 7, cy);
  ctx.lineTo(cx, cy + 7);
  ctx.lineTo(cx - 7, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const er = ledger.exitRect || { x: 622, y: 432, w: 92, h: 52 };
  fillRR(ctx, fx(er.x), fy(er.y), er.w * sx, er.h * sy, 3, PALETTE.exit, '#b6ffd4', 1.5);
  text(ctx, 'EXIT', fx(er.x + er.w / 2), fy(er.y + er.h / 2) + 4, { size: 12, weight: 800, color: PALETTE.exitText, align: 'center' });
  if (route.length > 0) {
    const end = route[route.length - 1];
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(fx(end.x), fy(end.y), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  fillRR(ctx, x, y, w, h, 6, null, PALETTE.wallTrim, 2);
}

export function drawGrade(ctx, view) {
  const state = view.state;
  const ledger = view.ledger || state.result;
  if (state) drawPlayfield(ctx, state);
  ctx.fillStyle = 'rgba(6,8,16,0.76)';
  ctx.fillRect(0, 0, 1024, 640);

  const X = 84;
  const Y = 44;
  const W = 856;
  const H = 560;
  card(ctx, X, Y, W, H, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 2, r: 12 });

  // Header strip.
  fillRR(ctx, X + 12, Y + 12, W - 24, 44, 8, '#1a2038', PALETTE.cardLine, 1);
  const meta = ledger.meta;
  text(ctx, `LEDGER · CAR ${String(meta.carriage).padStart(2, '0')} · STOP ${meta.stop}/8 · ${meta.name.toUpperCase()}`, X + 26, Y + 40, {
    size: 14,
    weight: 800,
    color: PALETTE.gold,
  });
  const escaped = ledger.status === 'escaped';
  const statusText = escaped
    ? `ESCAPED · ${ledger.caseState === 'carried' ? 'CARRIED' : 'BANKED'} ${money(ledger.payout.gross)}`
    : `CAUGHT BY ${String(ledger.caughtBy || 'A CONDUCTOR').toUpperCase()} · ALARM`;
  text(ctx, statusText, X + W - 26, Y + 40, { size: 13, weight: 800, color: escaped ? PALETTE.green : PALETTE.red, align: 'right' });

  // Grade badge.
  const gcol = ledger.grade === 'S' ? PALETTE.gold : ledger.grade === 'A' ? PALETTE.green : ledger.grade === 'B' ? PALETTE.amber : PALETTE.red;
  const gcx = X + 78;
  const gcy = Y + 118;
  ctx.fillStyle = hexA(gcol, 0.18);
  ctx.beginPath();
  ctx.arc(gcx, gcy, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = gcol;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(gcx, gcy, 44, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, ledger.grade, gcx, gcy + 19, { size: 54, weight: 800, color: gcol, align: 'center' });
  text(ctx, 'GRADE', gcx, gcy + 66, { size: 12, weight: 700, color: PALETTE.muted, align: 'center' });

  // Payout block.
  const px = X + 148;
  text(ctx, `NET ${money(ledger.payout.net)}`, px, Y + 108, { size: 32, weight: 800, color: ledger.payout.net > 0 ? PALETTE.gold : PALETTE.red });
  text(ctx, `GROSS ${money(ledger.payout.gross)} − TOLLS ${money(ledger.payout.tolls)}`, px, Y + 132, { size: 14, weight: 700, mono: true, color: PALETTE.text });
  const caseLine =
    ledger.caseState === 'banked'
      ? `BANKED ${money(PRICES.bank)} · heat cleared · still had to exit`
      : ledger.caseState === 'carried'
        ? `CARRIED ${money(PRICES.carry)} · +${money(PRICES.risk)} risk taken`
        : 'CASE LEFT ON THE TABLE · $0 gross';
  text(ctx, caseLine, px, Y + 152, { size: 12, weight: 600, color: PALETTE.muted });

  // Time vs par.
  const tx = X + 26;
  let ty = Y + 212;
  text(ctx, 'TIME vs PAR', tx, ty, { size: 12, weight: 800, color: PALETTE.amber });
  const diff = ledger.time - ledger.par;
  const diffText = diff <= 0 ? `${secs(-diff)} UNDER PAR` : `${secs(diff)} OVER PAR`;
  const diffCol = diff <= 0 ? PALETTE.green : PALETTE.amber;
  pill(ctx, diffText, tx + 92, ty - 11, { fill: hexA(diffCol, 0.16), stroke: diffCol, color: diffCol, size: 12, h: 20, padX: 8 });
  text(ctx, `${secs(ledger.time)} / ${secs(ledger.par)}`, X + 438, ty, { size: 13, weight: 800, mono: true, color: ledger.time <= ledger.par ? PALETTE.green : PALETTE.amber, align: 'right' });
  const scale = ledger.par * 1.5;
  const barW = 412;
  fillRR(ctx, tx, ty + 8, barW, 10, 5, '#0c1022', null);
  const tFrac = Math.max(0.02, Math.min(1, ledger.time / scale));
  fillRR(ctx, tx, ty + 8, barW * tFrac, 10, 5, ledger.time <= ledger.par ? PALETTE.green : PALETTE.amber, null);
  const parX = tx + barW * (ledger.par / scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(parX - 1, ty + 5, 2, 16);
  text(ctx, '0s', tx, ty + 34, { size: 12, weight: 600, color: PALETTE.dim });
  text(ctx, `par ${secs(ledger.par)}`, parX, ty + 34, { size: 12, weight: 700, color: PALETTE.text, align: 'center' });
  text(ctx, `${secs(scale)} = 1.5× par`, tx + barW, ty + 34, { size: 12, weight: 600, color: PALETTE.dim, align: 'right' });

  // Peak seen.
  ty = Y + 266;
  text(ctx, 'PEAK SEEN', tx, ty, { size: 12, weight: 800, color: PALETTE.amber });
  text(ctx, `?${ledger.peak}%`, X + 438, ty, { size: 13, weight: 800, mono: true, color: ledger.peak <= GRADE.ghostPeak ? PALETTE.green : ledger.peak <= GRADE.aPeak ? PALETTE.amber : PALETTE.red, align: 'right' });
  fillRR(ctx, tx, ty + 8, barW, 10, 5, '#0c1022', null);
  fillRR(ctx, tx, ty + 8, Math.max(6, barW * (ledger.peak / 100)), 10, 5, ledger.peak <= GRADE.ghostPeak ? PALETTE.green : ledger.peak <= GRADE.aPeak ? PALETTE.amber : PALETTE.red, null);
  const ghostX = tx + barW * (GRADE.ghostPeak / 100);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ghostX - 1, ty + 5, 2, 16);
  text(ctx, `GHOST line ${GRADE.ghostPeak}%`, ghostX, ty + 34, { size: 12, weight: 700, color: PALETTE.text, align: 'center' });
  text(ctx, '100% = alarm', tx + barW, ty + 34, { size: 12, weight: 600, color: PALETTE.dim, align: 'right' });

  // Tolls.
  ty = Y + 328;
  text(ctx, 'TOLLS', tx, ty, { size: 12, weight: 800, color: PALETTE.amber });
  text(ctx, money(ledger.tolls), X + 438, ty, { size: 13, weight: 800, mono: true, color: ledger.tolls > 0 ? PALETTE.amber : PALETTE.muted, align: 'right' });
  text(ctx, `prices: WAIT ${money(PRICES.wait)} · DASH ${money(PRICES.dash)} · COIN ${money(PRICES.coin)} · BRAKE free once`, tx, ty + 18, { size: 12, weight: 600, color: PALETTE.muted });
  text(ctx, `brake cord ${ledger.brakeUsed ? 'pulled' : 'unused'} · near miss ${ledger.nearMiss ? ledger.nearMiss.text : 'none'}`, tx, ty + 34, { size: 12, weight: 600, color: PALETTE.muted });

  // Medals.
  ty = Y + 388;
  for (let i = 0; i < MEDALS.length; i += 1) {
    const m = MEDALS[i];
    const earned = Boolean(ledger.medals[m.id]);
    const mx = tx + i * 140;
    fillRR(ctx, mx, ty, 132, 48, 8, earned ? '#2a2410' : '#141a30', earned ? PALETTE.gold : PALETTE.cardLine, earned ? 2 : 1);
    text(ctx, `${earned ? '✓ ' : ''}${m.name}`, mx + 9, ty + 19, { size: 13, weight: 800, color: earned ? PALETTE.gold : PALETTE.dim });
    text(ctx, m.rule, mx + 9, ty + 36, { size: 12, weight: 600, color: earned ? PALETTE.text : PALETTE.dim });
  }

  // Next level + buttons.
  const nextMeta = levelMeta(nextLevelIndex(ledger.levelIndex));
  text(ctx, `NEXT  L${nextMeta.id} · ${nextMeta.name.toUpperCase()}`, tx, Y + 466, { size: 13, weight: 800, color: PALETTE.text });
  pill(ctx, 'ENTER — NEXT LEVEL', tx, Y + 480, { fill: PALETTE.gold, stroke: '#fff0b8', color: '#2a1c04', size: 13, h: 32, padX: 16 });
  pill(ctx, 'R — RETRY', tx + 176, Y + 480, { fill: PALETTE.card, stroke: PALETTE.cardLine, color: PALETTE.text, size: 13, h: 32, padX: 14 });
  pill(ctx, 'A — ALMANAC', tx + 288, Y + 480, { fill: PALETTE.card, stroke: PALETTE.cardLine, color: PALETTE.text, size: 13, h: 32, padX: 14 });
  text(ctx, `SAVE  cleared ${view.save ? countCleared(view.save) : 0}/${LEVEL_COUNT} · medals ${view.save ? countMedals(view.save) : 0}/${MEDAL_COUNT.toLocaleString('en-US')}`, tx, Y + 536, { size: 12, weight: 600, color: PALETTE.dim });

  // Right column: route map + notes.
  const mx = X + 462;
  const mw = 368;
  text(ctx, 'ROUTE MAP', mx, Y + 84, { size: 12, weight: 800, color: PALETTE.amber });
  text(ctx, '● start  ◆ case  ■ EXIT  — route', mx + mw, Y + 84, { size: 12, weight: 600, color: PALETTE.dim, align: 'right' });
  drawRouteMap(ctx, ledger, mx, Y + 92, mw, 208);
  text(ctx, 'RUN NOTES', mx, Y + 330, { size: 12, weight: 800, color: PALETTE.amber });
  const notes = [
    `Time ${secs(ledger.time)} vs par ${secs(ledger.par)} — ${diff <= 0 ? `${secs(-diff)} under` : `${secs(diff)} over`}.`,
    `Peak WARY ?${ledger.peak}% against the GHOST line of ${GRADE.ghostPeak}%.`,
    `Tolls ${money(ledger.tolls)} paid out of ${money(ledger.payout.gross)} gross.`,
    `Case: ${ledger.caseState === 'banked' ? 'banked, heat cleared' : ledger.caseState === 'carried' ? 'carried to the exit' : 'left on the table'}.`,
    `Brake cord ${ledger.brakeUsed ? 'pulled' : 'unused'}. Near miss: ${ledger.nearMiss ? ledger.nearMiss.text : 'none'}.`,
  ];
  for (let i = 0; i < notes.length; i += 1) {
    text(ctx, notes[i], mx, Y + 350 + i * 17, { size: 12, weight: 600, color: PALETTE.text });
  }
  card(ctx, mx, Y + 444, mw, 92, { fill: '#1a2038', stroke: PALETTE.cardLine });
  text(ctx, 'NEXT LEVEL', mx + 12, Y + 464, { size: 12, weight: 800, color: PALETTE.amber });
  text(ctx, `L${nextMeta.id} · ${nextMeta.name}`, mx + 12, Y + 484, { size: 14, weight: 800, color: PALETTE.text });
  text(ctx, `${nextMeta.code} · par ${secs(20 + nextMeta.stop * 1.5)}`, mx + 12, Y + 502, { size: 12, weight: 600, color: PALETTE.muted });
  text(ctx, 'ENTER to board the next carriage', mx + 12, Y + 520, { size: 12, weight: 600, color: PALETTE.dim });
}

// ---- pause ----------------------------------------------------------------------------------

export function drawPause(ctx, view) {
  const state = view.state;
  if (state) drawPlayfield(ctx, state);
  ctx.fillStyle = 'rgba(6,8,16,0.72)';
  ctx.fillRect(0, 0, 1024, 640);
  const x = 272;
  const y = 150;
  const w = 480;
  const h = 320;
  card(ctx, x, y, w, h, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 2, r: 12 });
  text(ctx, 'PAUSED', x + w / 2, y + 52, { size: 30, weight: 800, color: PALETTE.gold, align: 'center' });
  const meta = state ? state.level.meta : levelMeta(0);
  text(ctx, `L${meta.id} · ${meta.name} · CAR ${String(meta.carriage).padStart(2, '0')} · STOP ${meta.stop}/8`, x + w / 2, y + 78, { size: 13, weight: 700, color: PALETTE.muted, align: 'center' });
  const rows = [
    ['P / ESC', 'Resume the run'],
    ['R', 'Restart this level'],
    ['A', 'Open the almanac'],
    ['T', 'Quit to the title screen'],
    ['M', 'Mute or unmute sound'],
  ];
  for (let i = 0; i < rows.length; i += 1) {
    keyRow(ctx, rows[i][0], rows[i][1], x + 96, y + 122 + i * 28, w - 192);
  }
  text(ctx, 'The train clock, patrols and WARY are frozen while paused.', x + w / 2, y + 286, { size: 12, weight: 600, color: PALETTE.dim, align: 'center' });
}
