// Full-sheet screens: title campaign card, how-to, the patrol almanac (live preview, guard
// memory forecast, patrol cards, 48x8 route map), the grade ledger and the pause card.
import {
  LAYOUT, PALETTE, PRICES, GUARD, GRADE, MEDALS, CLOCK,
} from './config.js';
import {
  card, fillRR, rr, text, measure, wrapText, pill, money, secs, hexA, fontStr,
} from './render-core.js';
import { drawGuardPortrait, guardRailState } from './render-rail.js';
import { drawPlayfield } from './render-playfield.js';
import { guardMemoryForecast } from './forecast.js';
import { playerCoverState } from './player.js';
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

function keyRow(ctx, key, label, x, y, opts = {}) {
  const kw = Math.ceil(measure(ctx, key, 12, 800) + 12);
  fillRR(ctx, x, y - 13, kw, 19, 4, opts.hot ? PALETTE.gold : '#2c3354', opts.hot ? '#ffe9a0' : '#46538a', 1);
  text(ctx, key, x + kw / 2, y - 2, {
    size: 12, weight: 800, color: opts.hot ? '#2a1c04' : PALETTE.text, align: 'center', baseline: 'middle',
  });
  text(ctx, label, x + kw + 8, y, { size: 12, weight: 600, color: opts.color || PALETTE.text });
  return kw + 8 + measure(ctx, label, 12, 600);
}

// ---- title campaign card --------------------------------------------------------------------

export function drawTitle(ctx, view) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, 1024, 640);
  const g = ctx.createRadialGradient(512, 240, 40, 512, 240, 620);
  g.addColorStop(0, 'rgba(62,56,138,0.46)');
  g.addColorStop(0.55, 'rgba(28,30,74,0.22)');
  g.addColorStop(1, 'rgba(11,13,24,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 640);
  text(ctx, `A STEALTH HEIST ACROSS ${CARRIAGE_COUNT} NIGHT CARRIAGES`, 512, 30, {
    size: 13, weight: 800, color: PALETTE.muted, align: 'center',
  });

  // Giant serif title with gold gradient, dark outline and drop shadow.
  const title = 'THE NIGHT TRAIN';
  let size = 88;
  ctx.font = fontStr(size, 800, false, true);
  let tw = ctx.measureText(title).width;
  if (tw > 950) {
    size = Math.floor(size * 950 / tw);
    ctx.font = fontStr(size, 800, false, true);
    tw = ctx.measureText(title).width;
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText(title, 514, 128);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#241804';
  ctx.strokeText(title, 512, 123);
  const grad = ctx.createLinearGradient(0, 50, 0, 132);
  grad.addColorStop(0, '#fff5cc');
  grad.addColorStop(0.5, '#ffd24a');
  grad.addColorStop(1, '#c98a1e');
  ctx.fillStyle = grad;
  ctx.fillText(title, 512, 123);
  ctx.restore();

  text(ctx, `BANK ${money(PRICES.bank)} or CARRY ${money(PRICES.carry)} — ${money(PRICES.risk)} AT RISK.`, 512, 164, {
    size: 24, weight: 800, color: PALETTE.text, align: 'center',
  });
  text(ctx, 'Slip through walled night carriages, take the jewel case, and reach the green EXIT unseen.', 512, 188, {
    size: 14, weight: 600, color: PALETTE.muted, align: 'center',
  });

  // Left panel: the 8 rounds with par and STEALTH / HEIST badges.
  card(ctx, 24, 206, 212, 334, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 1.5 });
  text(ctx, 'ROUNDS', 38, 230, { size: 14, weight: 800, color: PALETTE.gold });
  text(ctx, '8 stops · par by stop', 38, 247, { size: 12, weight: 600, color: PALETTE.dim });
  for (let s = 0; s < STOP_COUNT; s += 1) {
    const ry = 262 + s * 34;
    const par = 20 + (s + 1) * 1.5;
    text(ctx, STOP_NAMES[s], 38, ry + 12, { size: 13, weight: 700, color: PALETTE.text });
    text(ctx, `par ${secs(par)}`, 222, ry + 12, { size: 12, weight: 700, mono: true, color: PALETTE.muted, align: 'right' });
    const heist = s >= 4;
    const col = heist ? PALETTE.amber : PALETTE.teal;
    pill(ctx, heist ? 'HEIST' : 'STEALTH', 38, ry + 17, {
      size: 12, weight: 800, h: 16, padX: 6, fill: hexA(col, 0.16), stroke: col, color: col, r: 4,
    });
  }

  // Right panel: hands and prices.
  card(ctx, 788, 206, 212, 334, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 1.5 });
  text(ctx, 'YOUR HANDS', 802, 230, { size: 14, weight: 800, color: PALETTE.gold });
  text(ctx, 'keys and prices', 802, 247, { size: 12, weight: 600, color: PALETTE.dim });
  const keys = [
    ['WASD', 'Move (or arrows)'],
    ['E', `Bank ${money(PRICES.bank)} or exit`],
    ['C', `Carry ${money(PRICES.carry)}, slower`],
    ['SPACE', `Wait ${money(PRICES.wait)} · 3.2s`],
    ['Q', `Coin ${money(PRICES.coin)} · lure`],
    ['SHIFT', `Dash ${money(PRICES.dash)} · 0.2s`],
    ['R', 'Brake cord · free'],
    ['P', 'Pause · M mute'],
    ['ENTER', 'Start · retry'],
  ];
  for (let i = 0; i < keys.length; i += 1) {
    const ry = 262 + i * 32;
    const kw = Math.ceil(measure(ctx, keys[i][0], 12, 800) + 12);
    fillRR(ctx, 802, ry, kw, 19, 4, '#2c3354', '#46538a', 1);
    text(ctx, keys[i][0], 802 + kw / 2, ry + 10, {
      size: 12, weight: 800, color: PALETTE.text, align: 'center', baseline: 'middle',
    });
    text(ctx, keys[i][1], 802 + kw + 8, ry + 13, { size: 12, weight: 600, color: PALETTE.text });
  }

  // Centre hero: live walled carriage preview.
  card(ctx, 248, 206, 528, 334, { fill: '#0c1022', stroke: PALETTE.cardLine, lineWidth: 2 });
  text(ctx, 'L9 · BRASS SLEEPER · HOLLOW MILE', 262, 228, { size: 13, weight: 800, color: PALETTE.gold });
  text(ctx, 'LIVE CARRIAGE PREVIEW', 762, 228, { size: 12, weight: 700, color: PALETTE.dim, align: 'right' });
  if (view.demoState) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(250, 234, 524, 276);
    ctx.clip();
    ctx.translate(253, 236);
    ctx.scale(0.6, 0.6);
    ctx.translate(-8, -34);
    drawPlayfield(ctx, view.demoState, { mini: true });
    ctx.restore();
  }
  text(ctx, 'CONDUCTORS: MARA · IVO · PETR · SANA · 8.0s TUNNEL / STATION CLOCK', 512, 526, {
    size: 12, weight: 700, color: PALETTE.muted, align: 'center',
  });

  // Footer scale strip.
  ctx.fillStyle = '#1c2340';
  ctx.fillRect(0, 552, 1024, 1);
  text(ctx, `${CARRIAGE_COUNT} carriages × ${STOP_COUNT} stops = ${LEVEL_COUNT} levels`, 512, 588, {
    size: 24, weight: 800, color: PALETTE.gold, align: 'center',
  });
  text(ctx, `${MEDAL_COUNT.toLocaleString('en-US')} medals · 20 cover kinds · 4 conductors · 8.0s tunnel/station clock`, 512, 612, {
    size: 14, weight: 700, color: PALETTE.muted, align: 'center',
  });
  text(ctx, 'ENTER START · A ALMANAC · H HOW TO PLAY', 512, 634, {
    size: 13, weight: 800, color: PALETTE.text, align: 'center',
  });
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
    'Move with WASD or the arrow keys through walled carriages and door gaps. Reach the gold jewel case and press E to BANK it ($1,140, clears every conductor\'s WARY, but you still must reach the EXIT) or C to CARRY it ($1,710, slower, +2%/s carry heat). Touch the cyan EXIT gate at the rear door to escape.',
  );
  sec(
    'BEING SEEN',
    'Amber cones are searching; a red cone means a conductor sees you. Walls and covers clip every cone. WARY climbs fast in station light (1.8×) and 6× slower inside the dark indigo band (0.3×). At 18% a conductor stops and stares (red) at the spot where it glimpsed you; break line of sight and it cools 24%/s (30%/s in the band). 100% = alarm and the run ends. Breaking a stare at 55% or more is a near miss, shown in the strip under the playfield.',
  );
  sec(
    'PRICED TRICKS',
    'SPACE WAIT $44 — 3.2s hold, resets every conductor\'s WARY at the end. Q COIN $18 — noise 150px, distracts 2.2s. SHIFT DASH $28 — 0.2s burst, noise 150px, 2.0s cooldown. R BRAKE CORD is free once per level — freezes the train clock 6.0s, noise 260px, +28% WARY to all four. Every toll comes out of the payout.',
  );
  sec(
    'GRADES & MEDALS',
    'S: escape at or under par, peak WARY ≤60%, tolls ≤$44. A: ≤1.25× par and peak ≤85%. B: escape. F: caught. Medals: GHOST (peak ≤60%), SWIFT (at or under par), CARRY (exit carrying the case) — 3 per level, 1,152 in all.',
  );
  pill(ctx, 'H / ESC — CLOSE · ENTER — PLAY', 116, 542, {
    fill: PALETTE.gold, stroke: '#fff0b8', color: '#2a1c04', size: 13, h: 30, padX: 16,
  });
}

// ---- almanac --------------------------------------------------------------------------------

const GRID = {
  x0: 96, y0: 438, pitchX: 19, pitchY: 16, cellW: 15.5, cellH: 11, cols: CARRIAGE_COUNT, rows: STOP_COUNT,
};

export function almanacCellAt(px, py) {
  if (px < GRID.x0 || py < GRID.y0) return -1;
  const col = Math.floor((px - GRID.x0) / GRID.pitchX);
  const row = Math.floor((py - GRID.y0) / GRID.pitchY);
  if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
  if (px - GRID.x0 - col * GRID.pitchX > GRID.cellW) return -1;
  if (py - GRID.y0 - row * GRID.pitchY > GRID.cellH) return -1;
  return col * STOP_COUNT + row;
}

export function almanacCellRect(index) {
  const col = Math.floor(index / STOP_COUNT);
  const row = index % STOP_COUNT;
  return {
    x: GRID.x0 + col * GRID.pitchX,
    y: GRID.y0 + row * GRID.pitchY,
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

const PATROL_CARDS = [
  { id: 'mara', quirk: 'DOZES 1.8s', l1: 'Top corridor · 54px/s', l2: 'sleeps 1.8s at east end' },
  { id: 'ivo', quirk: 'LOOKS AWAY 1.4s', l1: 'Left passage · 48px/s', l2: 'turns away 1.4s at ends' },
  { id: 'petr', quirk: 'SLOW TURN 1.4s', l1: 'Bottom corridor · 50px/s', l2: 'slow sweep at east end' },
  { id: 'sana', quirk: 'DOOR LOOP', l1: 'Dining–Cabin · 52px/s', l2: 'pauses 1.0–1.4s at ends' },
];

function drawForecastPlate(ctx, state, x, y, w, h) {
  const fc = state ? guardMemoryForecast(state) : null;
  card(ctx, x, y, w, h, { fill: '#141a30', stroke: '#7f8cff', lineWidth: 1.5 });
  text(ctx, `GUARD MEMORY · ${fc ? fc.name : '—'}`, x + 12, y + 22, { size: 14, weight: 800, color: PALETTE.gold });
  text(ctx, 'FORECAST', x + w - 12, y + 22, { size: 12, weight: 700, color: PALETTE.dim, align: 'right' });
  const blocks = [
    {
      label: 'NEXT TURN',
      value: fc ? fc.dir : '—',
      sub: fc ? `turns in ${secs(fc.looksAway)}` : '',
      color: PALETTE.text,
    },
    {
      label: 'LOOKS AWAY',
      value: fc ? secs(fc.looksAway) : '—',
      sub: 'before turning',
      color: PALETTE.amber,
    },
    {
      label: 'SEEN AFTER',
      value: fc ? `${fc.seenAfter}%` : '—',
      sub: 'one 0.08s glimpse',
      color: fc && fc.seenAfter >= GUARD.suspiciousAt ? PALETTE.red : PALETTE.green,
    },
  ];
  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i];
    const bx = x + 12 + i * 114;
    text(ctx, b.label, bx, y + 48, { size: 12, weight: 700, color: PALETTE.dim });
    text(ctx, b.value, bx, y + 74, { size: 20, weight: 800, color: b.color });
    text(ctx, b.sub, bx, y + 94, { size: 12, weight: 600, color: PALETTE.muted });
    if (i === 0 && fc) {
      ctx.save();
      ctx.translate(bx + 98, y + 66);
      ctx.rotate(fc.nextFacing);
      ctx.strokeStyle = PALETTE.gold;
      ctx.fillStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(7, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(3, -6);
      ctx.lineTo(3, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

export function drawAlmanac(ctx, view) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, 1024, 640);
  ctx.fillStyle = PALETTE.header;
  ctx.fillRect(0, 0, 1024, 44);
  ctx.fillStyle = PALETTE.headerLine;
  ctx.fillRect(0, 43, 1024, 1);

  const save = view.save;
  const cleared = save ? countCleared(save) : 0;
  const medals = save ? countMedals(save) : 0;
  const state = view.state || null;
  const idx = view.almanacIndex ?? 22;
  const meta = levelMeta(idx);
  const par = state ? state.level.par : 20 + meta.stop * 1.5;

  text(ctx, 'PATROL ALMANAC', 14, 30, { size: 22, weight: 800, color: PALETTE.gold });
  const almanacTitleW = measure(ctx, 'PATROL ALMANAC', 22, 800);
  text(ctx, `THE NIGHT TRAIN · ${CARRIAGE_COUNT} CARRIAGES × ${STOP_COUNT} STOPS`, 14 + almanacTitleW + 16, 29, {
    size: 12, weight: 700, color: PALETTE.muted,
  });
  text(ctx, `L${meta.id} · ${meta.carriageName} · ${meta.stopName} · par ${secs(par)}`.toUpperCase(), 1010, 29, {
    size: 13, weight: 800, color: PALETTE.text, align: 'right',
  });

  // Left: live carriage preview.
  card(ctx, 10, 50, 640, 335, { fill: '#0c1022', stroke: PALETTE.cardLine, lineWidth: 2 });
  if (state) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(12, 52, 636, 331);
    ctx.clip();
    ctx.translate(10, 50);
    ctx.scale(640 / 864, 640 / 864);
    ctx.translate(-8, -34);
    drawPlayfield(ctx, state, { mini: true });
    ctx.restore();
  }
  text(ctx, `LIVE PREVIEW · L${meta.id} ${meta.carriageName} · ${meta.stopName} · par ${secs(par)}`.toUpperCase(), 14, 400, {
    size: 12, weight: 700, color: PALETTE.muted,
  });
  if (state) {
    const cov = playerCoverState(state);
    const inCover = Boolean(cov.inCover);
    text(ctx, inCover ? 'YOU · IN COVER' : 'YOU · EXPOSED', 646, 400, {
      size: 12, weight: 800, color: inCover ? PALETTE.green : PALETTE.red, align: 'right',
    });
  }

  // Right top: guard memory forecast plate.
  drawForecastPlate(ctx, state, 660, 50, 354, 112);

  // Right middle: 2x2 patrol cards.
  for (let i = 0; i < PATROL_CARDS.length; i += 1) {
    const c = PATROL_CARDS[i];
    const cx = 660 + (i % 2) * 181;
    const cy = 170 + Math.floor(i / 2) * 118;
    const cw = 173;
    const ch = 110;
    card(ctx, cx, cy, cw, ch, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 1.5 });
    drawGuardPortrait(ctx, c.id, cx + 10, cy + 10, 38);
    const g = state ? state.guards.find((q) => q.id === c.id) : null;
    text(ctx, g ? g.name : c.id.toUpperCase(), cx + 56, cy + 26, { size: 15, weight: 800, color: PALETTE.text });
    text(ctx, c.quirk, cx + 56, cy + 42, { size: 12, weight: 800, color: PALETTE.amber });
    text(ctx, c.l1, cx + 10, cy + 64, { size: 12, weight: 600, color: PALETTE.muted });
    text(ctx, c.l2, cx + 10, cy + 80, { size: 12, weight: 600, color: PALETTE.muted });
    if (g) {
      const info = guardRailState(g);
      text(ctx, `NOW · ${info.label} ${secs(info.left)}`, cx + 10, cy + 100, {
        size: 12, weight: 700, color: info.color,
      });
    }
  }

  // Route map: 48 carriages x 8 stops.
  text(ctx, `ROUTE MAP · ${CARRIAGE_COUNT} CARRIAGES × ${STOP_COUNT} STOPS = ${LEVEL_COUNT} LEVELS`, 14, 420, {
    size: 14, weight: 800, color: PALETTE.gold,
  });
  const legend = [['S', 'S'], ['A', 'A'], ['B', 'B'], ['F', 'F']];
  for (let i = 0; i < legend.length; i += 1) {
    const st = gradeStyle(legend[i][0]);
    const lx = 880 + i * 32;
    fillRR(ctx, lx, 406, 18, 14, 3, st.fill, st.stroke, 1);
    text(ctx, legend[i][0], lx + 9, 417, { size: 12, weight: 800, color: st.ink, align: 'center' });
  }
  for (let c = 0; c < GRID.cols; c += 1) {
    text(ctx, String(c + 1), GRID.x0 + c * GRID.pitchX + GRID.cellW / 2, 434, {
      size: 12, weight: 600, color: PALETTE.dim, align: 'center',
    });
  }
  for (let s = 0; s < STOP_COUNT; s += 1) {
    const ry = GRID.y0 + s * GRID.pitchY;
    text(ctx, STOP_NAMES[s], 90, ry + 10, { size: 12, weight: 600, color: PALETTE.muted, align: 'right' });
    for (let c = 0; c < GRID.cols; c += 1) {
      const cellIdx = c * STOP_COUNT + s;
      const rec = save && save.levels ? save.levels[cellIdx] : null;
      const st = gradeStyle(rec ? rec.grade : null);
      const cx = GRID.x0 + c * GRID.pitchX;
      const selected = cellIdx === idx;
      fillRR(ctx, cx + 0.5, ry + 0.5, GRID.cellW, GRID.cellH, 2, st.fill, selected ? '#ffffff' : st.stroke, selected ? 2 : 1);
      if (rec) {
        text(ctx, rec.grade, cx + GRID.cellW / 2 + 0.5, ry + 9.5, {
          size: 12, weight: 800, color: st.ink, align: 'center', baseline: 'middle',
        });
      }
    }
  }

  text(ctx, `${CARRIAGE_COUNT} carriages × ${STOP_COUNT} stops = ${LEVEL_COUNT} levels`, 14, 584, {
    size: 18, weight: 800, color: PALETTE.gold,
  });
  text(ctx, `CLEARED ${cleared}/${LEVEL_COUNT} · MEDALS ${medals}/${MEDAL_COUNT.toLocaleString('en-US')}`, 1010, 582, {
    size: 13, weight: 700, color: PALETTE.muted, align: 'right',
  });
  text(ctx, `${MEDAL_COUNT.toLocaleString('en-US')} medals · 20 cover kinds · 4 conductors · every level is one walled carriage maze`, 14, 604, {
    size: 13, weight: 600, color: PALETTE.muted,
  });
  text(ctx, '3 medals per level: GHOST peak ≤60% · SWIFT ≤ par · CARRY exit with the case', 14, 626, {
    size: 13, weight: 600, color: PALETTE.dim,
  });
  text(ctx, `ENTER — PLAY L${meta.id} · ESC — BACK`, 1010, 626, {
    size: 13, weight: 800, color: PALETTE.gold, align: 'right',
  });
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
  const walls = ledger.walls || [];
  for (let i = 0; i < walls.length; i += 1) {
    const wl = walls[i];
    ctx.fillStyle = PALETTE.wall;
    ctx.fillRect(fx(wl.x), fy(wl.y), Math.max(1, wl.w * sx), Math.max(1, wl.h * sy));
    ctx.strokeStyle = PALETTE.wallLight;
    ctx.lineWidth = 1;
    ctx.strokeRect(fx(wl.x), fy(wl.y), Math.max(1, wl.w * sx), Math.max(1, wl.h * sy));
  }
  const covers = ledger.covers || [];
  for (let i = 0; i < covers.length; i += 1) {
    const c = covers[i];
    fillRR(ctx, fx(c.x), fy(c.y), c.w * sx, c.h * sy, 3, PALETTE.wall, c.trim || PALETTE.wallTrim, 1.5);
  }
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
  const start = ledger.start || { x: 56, y: 436 };
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.arc(fx(start.x), fy(start.y), 4.5, 0, Math.PI * 2);
  ctx.fill();
  const cp = ledger.casePos || { x: 760, y: 128 };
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
  const er = ledger.exitRect || { x: 774, y: 332, w: 84, h: 132 };
  fillRR(ctx, fx(er.x), fy(er.y), er.w * sx, er.h * sy, 3, PALETTE.exit, '#b6ffd4', 1.5);
  text(ctx, 'EXIT', fx(er.x + er.w / 2), fy(er.y + er.h / 2) + 4, {
    size: 12, weight: 800, color: PALETTE.exitText, align: 'center',
  });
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

  fillRR(ctx, X + 12, Y + 12, W - 24, 44, 8, '#1a2038', PALETTE.cardLine, 1);
  const meta = ledger.meta;
  text(ctx, `LEDGER · CAR ${String(meta.carriage).padStart(2, '0')} · STOP ${meta.stop}/8 · ${meta.name.toUpperCase()}`, X + 26, Y + 40, {
    size: 14, weight: 800, color: PALETTE.gold,
  });
  const escaped = ledger.status === 'escaped';
  const statusText = escaped
    ? `ESCAPED · ${ledger.caseState === 'carried' ? 'CARRIED' : 'BANKED'} ${money(ledger.payout.gross)} · NET ${money(ledger.payout.net)}`
    : `CAUGHT BY ${String(ledger.caughtBy || 'A CONDUCTOR').toUpperCase()} · LOST ${money(ledger.payout.lost)}`;
  text(ctx, statusText, X + W - 26, Y + 40, {
    size: 13, weight: 800, color: escaped ? PALETTE.green : PALETTE.red, align: 'right',
  });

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

  const px = X + 148;
  text(ctx, `NET ${money(ledger.payout.net)}`, px, Y + 108, {
    size: 32, weight: 800, color: ledger.payout.net > 0 ? PALETTE.gold : PALETTE.red,
  });
  text(ctx, `GROSS ${money(ledger.payout.gross)} − TOLLS ${money(ledger.payout.tolls)}`, px, Y + 132, {
    size: 14, weight: 700, mono: true, color: PALETTE.text,
  });
  const caseLine =
    ledger.caseState === 'banked'
      ? `BANKED ${money(PRICES.bank)} · heat cleared · still had to exit`
      : ledger.caseState === 'carried'
        ? `CARRIED ${money(PRICES.carry)} · +${money(PRICES.risk)} risk taken`
        : 'CASE LEFT ON THE TABLE · $0 gross';
  text(ctx, caseLine, px, Y + 152, { size: 12, weight: 600, color: PALETTE.muted });

  const tx = X + 26;
  let ty = Y + 212;
  text(ctx, 'TIME vs PAR', tx, ty, { size: 12, weight: 800, color: PALETTE.amber });
  const diff = ledger.time - ledger.par;
  const diffText = diff <= 0 ? `${secs(-diff)} UNDER PAR` : `${secs(diff)} OVER PAR`;
  const diffCol = diff <= 0 ? PALETTE.green : PALETTE.amber;
  pill(ctx, diffText, tx + 92, ty - 11, {
    fill: hexA(diffCol, 0.16), stroke: diffCol, color: diffCol, size: 12, h: 20, padX: 8,
  });
  text(ctx, `${secs(ledger.time)} / ${secs(ledger.par)}`, X + 438, ty, {
    size: 13, weight: 800, mono: true, color: ledger.time <= ledger.par ? PALETTE.green : PALETTE.amber, align: 'right',
  });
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

  ty = Y + 266;
  text(ctx, 'PEAK SEEN', tx, ty, { size: 12, weight: 800, color: PALETTE.amber });
  text(ctx, `${ledger.peak}%`, X + 438, ty, {
    size: 13, weight: 800, mono: true,
    color: ledger.peak <= GRADE.ghostPeak ? PALETTE.green : ledger.peak <= GRADE.aPeak ? PALETTE.amber : PALETTE.red,
    align: 'right',
  });
  fillRR(ctx, tx, ty + 8, barW, 10, 5, '#0c1022', null);
  fillRR(ctx, tx, ty + 8, Math.max(6, barW * (ledger.peak / 100)), 10, 5, ledger.peak <= GRADE.ghostPeak ? PALETTE.green : ledger.peak <= GRADE.aPeak ? PALETTE.amber : PALETTE.red, null);
  const ghostX = tx + barW * (GRADE.ghostPeak / 100);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ghostX - 1, ty + 5, 2, 16);
  text(ctx, `GHOST line ${GRADE.ghostPeak}%`, ghostX, ty + 34, { size: 12, weight: 700, color: PALETTE.text, align: 'center' });
  text(ctx, '100% = alarm', tx + barW, ty + 34, { size: 12, weight: 600, color: PALETTE.dim, align: 'right' });

  ty = Y + 328;
  text(ctx, 'TOLLS', tx, ty, { size: 12, weight: 800, color: PALETTE.amber });
  text(ctx, money(ledger.tolls), X + 438, ty, {
    size: 13, weight: 800, mono: true, color: ledger.tolls > 0 ? PALETTE.amber : PALETTE.muted, align: 'right',
  });
  text(ctx, `prices: WAIT ${money(PRICES.wait)} · DASH ${money(PRICES.dash)} · COIN ${money(PRICES.coin)} · BRAKE free once`, tx, ty + 18, {
    size: 12, weight: 600, color: PALETTE.muted,
  });
  text(ctx, `brake cord ${ledger.brakeUsed ? 'pulled' : 'unused'} · near miss ${ledger.nearMiss ? ledger.nearMiss.text : 'none'}`, tx, ty + 34, {
    size: 12, weight: 600, color: PALETTE.muted,
  });

  ty = Y + 388;
  for (let i = 0; i < MEDALS.length; i += 1) {
    const m = MEDALS[i];
    const earned = Boolean(ledger.medals[m.id]);
    const mx = tx + i * 140;
    fillRR(ctx, mx, ty, 132, 48, 8, earned ? '#2a2410' : '#141a30', earned ? PALETTE.gold : PALETTE.cardLine, earned ? 2 : 1);
    text(ctx, `${earned ? '✓ ' : ''}${m.name}`, mx + 9, ty + 19, { size: 13, weight: 800, color: earned ? PALETTE.gold : PALETTE.dim });
    text(ctx, m.rule, mx + 9, ty + 36, { size: 12, weight: 600, color: earned ? PALETTE.text : PALETTE.dim });
  }

  const nextMeta = levelMeta(nextLevelIndex(ledger.levelIndex));
  text(ctx, `NEXT  L${nextMeta.id} · ${nextMeta.name.toUpperCase()}`, tx, Y + 466, { size: 13, weight: 800, color: PALETTE.text });
  pill(ctx, 'ENTER — NEXT LEVEL', tx, Y + 480, { fill: PALETTE.gold, stroke: '#fff0b8', color: '#2a1c04', size: 13, h: 32, padX: 16 });
  pill(ctx, 'R — RETRY', tx + 176, Y + 480, { fill: PALETTE.card, stroke: PALETTE.cardLine, color: PALETTE.text, size: 13, h: 32, padX: 14 });
  pill(ctx, 'A — ALMANAC', tx + 288, Y + 480, { fill: PALETTE.card, stroke: PALETTE.cardLine, color: PALETTE.text, size: 13, h: 32, padX: 14 });
  text(ctx, `SAVE  cleared ${view.save ? countCleared(view.save) : 0}/${LEVEL_COUNT} · medals ${view.save ? countMedals(view.save) : 0}/${MEDAL_COUNT.toLocaleString('en-US')}`, tx, Y + 536, {
    size: 12, weight: 600, color: PALETTE.dim,
  });

  const mx = X + 462;
  const mw = 368;
  text(ctx, 'ROUTE MAP', mx, Y + 84, { size: 12, weight: 800, color: PALETTE.amber });
  text(ctx, '● start  ◆ case  ■ EXIT  — route', mx + mw, Y + 84, { size: 12, weight: 600, color: PALETTE.dim, align: 'right' });
  drawRouteMap(ctx, ledger, mx, Y + 92, mw, 208);
  text(ctx, 'RUN NOTES', mx, Y + 330, { size: 12, weight: 800, color: PALETTE.amber });
  const notes = [
    `Time ${secs(ledger.time)} vs par ${secs(ledger.par)} — ${diff <= 0 ? `${secs(-diff)} under` : `${secs(diff)} over`}.`,
    `Peak WARY ${ledger.peak}% against the GHOST line of ${GRADE.ghostPeak}%.`,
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
  text(ctx, `L${meta.id} · ${meta.name} · CAR ${String(meta.carriage).padStart(2, '0')} · STOP ${meta.stop}/8`, x + w / 2, y + 78, {
    size: 13, weight: 700, color: PALETTE.muted, align: 'center',
  });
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
  text(ctx, 'The train clock, patrols and WARY are frozen while paused.', x + w / 2, y + 286, {
    size: 12, weight: 600, color: PALETTE.dim, align: 'center',
  });
}
