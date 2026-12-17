// Sheet chrome around the playfield: header (title, level, headline decision pill, clock badge,
// WARY meter), the near-miss strip with the audio cue pill, the payout arithmetic footer, the
// controls legend and the 384-tick route strip with 8 stop pips.
import { LAYOUT, PALETTE, PRICES, GUARD, GRADE } from './config.js';
import { fillRR, text, measure, pill, meter, money, secs, hexA } from './render-core.js';
import { gradeFor, paceGrade } from './scoring.js';
import { countCleared, countMedals } from './save.js';
import { LEVEL_COUNT, MEDAL_COUNT, CARRIAGE_COUNT, STOP_COUNT } from './campaign.js';

const CUE_LABELS = {
  click: 'click',
  bank: 'bank',
  carry: 'carry',
  coin: 'coin',
  dash: 'dash',
  wait: 'wait',
  brake: 'brake',
  nearmiss: 'near-miss',
  spotted: 'spotted',
  caught: 'alarm',
  exit: 'exit',
};

export function cueLabel(event) {
  return CUE_LABELS[event] || event || '';
}

function gradeColors(grade) {
  if (grade === 'S') return { fill: '#ffd24a', ink: '#2a1c04' };
  if (grade === 'A') return { fill: '#35e07f', ink: '#06240f' };
  if (grade === 'B') return { fill: '#ffb347', ink: '#2a1a04' };
  return { fill: '#ff4d4d', ink: '#2a0606' };
}

export function drawHeader(ctx, state) {
  const level = state.level;
  ctx.fillStyle = PALETTE.header;
  ctx.fillRect(0, 0, 1024, 44);
  ctx.fillStyle = PALETTE.headerLine;
  ctx.fillRect(0, 43, 1024, 1);

  const tw = text(ctx, 'THE NIGHT TRAIN', 14, 28, { size: 16, weight: 800, color: PALETTE.gold });
  const nameX = 14 + tw + 12;
  const nw = text(ctx, `${level.carriageName} · ${level.stopName}`, nameX, 28, { size: 12, weight: 700, color: PALETTE.muted });

  const pillX = nameX + nw + 12;
  const headline = `BANK ${money(PRICES.bank)} or CARRY ${money(PRICES.carry)} · ${money(PRICES.risk)} AT RISK · par ${secs(level.par)}`;
  const pw = pill(ctx, headline, pillX, 10, { fill: '#2a2010', stroke: PALETTE.gold, color: '#ffe9a0', size: 12, h: 24, padX: 9 });

  const clk = state.clock;
  const badgeX = pillX + pw + 8;
  const badgeW = 98;
  const tunnel = clk.mode === 'tunnel';
  fillRR(ctx, badgeX, 10, badgeW, 24, 12, tunnel ? '#23276a' : '#7a4a12', tunnel ? PALETTE.bandEdge : PALETTE.amber, 1.5);
  text(ctx, `${clk.mode.toUpperCase()} ${secs(clk.modeLeft)}`, badgeX + badgeW / 2, 26.5, {
    size: 12,
    weight: 800,
    color: tunnel ? '#dfe3ff' : '#ffe9c4',
    align: 'center',
  });

  const wx = badgeX + badgeW + 10;
  const ww = 1014 - wx;
  const pct = state.waryPct;
  const col = pct >= 70 ? PALETTE.red : pct >= 35 ? PALETTE.amber : pct > 0 ? PALETTE.teal : PALETTE.green;
  text(ctx, `WARY ?${pct}%`, wx, 19, { size: 13, weight: 800, color: col });
  if (state.cooling > 0) {
    text(ctx, `▼ ${Math.round(state.cooling)}%/s`, wx + 82, 19, { size: 12, weight: 700, mono: true, color: PALETTE.teal });
  }
  text(ctx, `PEAK ?${state.peak}%`, 1014, 19, { size: 12, weight: 700, color: PALETTE.muted, align: 'right' });
  meter(ctx, wx, 26, ww, 9, pct / 100, {
    fill: col,
    marker: GUARD.suspiciousAt / 100,
    markerColor: hexA(PALETTE.text, 0.75),
  });
}

export function drawNearMiss(ctx, state, view = {}) {
  const r = LAYOUT.nearMiss;
  const nm = state.nearMiss;
  fillRR(ctx, r.x, r.y, r.w, r.h, 6, nm ? PALETTE.nearMiss : PALETTE.panel, nm ? PALETTE.nearMissLine : '#232a45', nm ? 2 : 1);
  if (nm) {
    pill(ctx, 'NEAR MISS', 18, 506, { fill: PALETTE.nearMissLine, stroke: '#ffd0c8', color: '#2a0a10', size: 12, h: 20, padX: 8 });
    text(ctx, nm.text, 104, 521, { size: 13, weight: 800, color: '#ffd8d2' });
  } else {
    text(ctx, 'NO NEAR MISS YET — stay out of the red cones', 20, 521, { size: 12, weight: 600, color: PALETTE.muted });
  }

  // Audio cue pill on the far right, then the newest message just left of it.
  let rightEdge = 1012;
  const cue = view.lastCue;
  if (cue) {
    const label = `♪ ${cueLabel(cue)}`;
    const cw = Math.ceil(measure(ctx, label, 12, 800) + 18);
    pill(ctx, label, rightEdge - cw, 506, { fill: '#141a30', stroke: PALETTE.teal, color: PALETTE.teal, size: 12, h: 20, padX: 9, w: cw });
    rightEdge -= cw + 8;
  }
  const msgs = state.messages || [];
  if (msgs.length > 0) {
    const m = msgs[msgs.length - 1];
    const col = m.tone === 'good' ? PALETTE.green : m.tone === 'warn' ? PALETTE.amber : PALETTE.teal;
    text(ctx, m.text, rightEdge, 521, { size: 12, weight: 700, color: col, align: 'right' });
  }
}

export function drawArithmetic(ctx, state) {
  const r = LAYOUT.arithmetic;
  const level = state.level;
  fillRR(ctx, r.x, r.y, r.w, r.h, 6, PALETTE.footer, '#232a45', 1);
  const cs = state.player.caseState;
  const gross = cs === 'banked' ? PRICES.bank : cs === 'carried' ? PRICES.carry : 0;
  const net = gross - state.tolls;
  text(ctx, 'PAYOUT', 20, 555, { size: 12, weight: 700, color: PALETTE.dim });
  const sum = `GROSS ${money(gross)} − TOLLS ${money(state.tolls)} = NET ${money(net)}`;
  text(ctx, sum, 78, 556, { size: 14, weight: 800, mono: true, color: net > 0 ? PALETTE.gold : PALETTE.text });

  const onPar = state.time <= level.par;
  text(ctx, `TIME ${secs(state.time)} / PAR ${secs(level.par)}`, 398, 556, {
    size: 13,
    weight: 700,
    mono: true,
    color: onPar ? PALETTE.green : PALETTE.amber,
  });
  const pk = state.peak;
  const pkCol = pk <= GRADE.ghostPeak ? PALETTE.green : pk <= GRADE.aPeak ? PALETTE.amber : PALETTE.red;
  text(ctx, `PEAK ?${pk}%`, 588, 556, { size: 13, weight: 800, mono: true, color: pkCol });

  const caseLabel = cs === 'banked' ? `BANKED ${money(PRICES.bank)}` : cs === 'carried' ? `CARRYING ${money(PRICES.carry)}` : 'CASE ON TABLE';
  const caseCol = cs === 'none' ? PALETTE.muted : PALETTE.gold;
  pill(ctx, caseLabel, 738, 539, { fill: '#141a30', stroke: caseCol, color: caseCol, size: 12, h: 22, w: 142 });

  const done = state.status !== 'play';
  const grade = done ? gradeFor(state, level) : paceGrade(state, level);
  const gc = gradeColors(grade);
  pill(ctx, `${done ? 'GRADE' : 'ON PACE'} ${grade}`, 898, 538, { fill: gc.fill, stroke: '#ffffff', color: gc.ink, size: 13, h: 24, w: 114 });
}

export function drawControls(ctx, state) {
  const r = LAYOUT.controls;
  fillRR(ctx, r.x, r.y, r.w, r.h, 6, '#0c1020', '#1c2340', 1);
  const items = [
    ['WASD', 'MOVE', false],
    ['E', 'BANK / EXIT', state.canBank],
    ['C', 'CARRY', state.canBank],
    ['SPACE', `WAIT ${money(PRICES.wait)}`, state.player.waitLeft > 0],
    ['Q', `COIN ${money(PRICES.coin)}`, false],
    ['SHIFT', `DASH ${money(PRICES.dash)}`, state.player.dashCooldown > 0],
    ['R', state.brakeUsed ? 'BRAKE USED' : 'BRAKE CORD', false],
    ['P', 'PAUSE', false],
    ['M', 'MUTE', false],
  ];
  let x = 18;
  const y = 575;
  for (let i = 0; i < items.length; i += 1) {
    const [key, label, hot] = items[i];
    const kw = Math.ceil(measure(ctx, key, 12, 800) + 10);
    const lw = Math.ceil(measure(ctx, label, 12, 700) + 1);
    if (x + kw + 5 + lw > 1010) break;
    fillRR(ctx, x, y, kw, 18, 4, hot ? PALETTE.gold : '#2c3354', hot ? '#ffe9a0' : '#46538a', 1);
    text(ctx, key, x + kw / 2, y + 13.5, { size: 12, weight: 800, color: hot ? '#2a1c04' : PALETTE.text, align: 'center' });
    text(ctx, label, x + kw + 5, y + 13.5, { size: 12, weight: 700, color: hot ? PALETTE.gold : PALETTE.muted });
    x += kw + 5 + lw + 13;
  }
}

export function drawRouteStrip(ctx, save, levelIndex) {
  const r = LAYOUT.route;
  ctx.fillStyle = PALETTE.route;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = '#232a45';
  ctx.fillRect(0, r.y, 1024, 1);

  const x0 = 12;
  const span = 1000;
  const step = span / LEVEL_COUNT;
  const base = Math.floor(levelIndex / STOP_COUNT) * STOP_COUNT;
  for (let i = 0; i < LEVEL_COUNT; i += 1) {
    const rec = save && save.levels ? save.levels[i] : null;
    let col = '#26304f';
    if (rec) {
      col = rec.grade === 'S' ? PALETTE.gold : rec.grade === 'A' ? PALETTE.green : rec.grade === 'B' ? PALETTE.amber : '#7a2a30';
    }
    ctx.fillStyle = col;
    const tx = x0 + i * step;
    if (i === levelIndex) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(tx - 0.5, 602, Math.max(3, step), 16);
    } else {
      ctx.fillRect(tx, 605, Math.max(2, step - 0.6), 10);
    }
  }
  // Carriage separators.
  ctx.fillStyle = hexA(PALETTE.route, 0.9);
  for (let c = 1; c < CARRIAGE_COUNT; c += 1) {
    ctx.fillRect(x0 + c * STOP_COUNT * step - 0.5, 605, 1, 10);
  }

  text(ctx, `ROUTE · ${CARRIAGE_COUNT} CARRIAGES × ${STOP_COUNT} STOPS = ${LEVEL_COUNT} LEVELS`, 12, 631, { size: 12, weight: 700, color: PALETTE.muted });
  text(ctx, 'STOP', 298, 631, { size: 12, weight: 700, color: PALETTE.dim });
  const curStop = levelIndex % STOP_COUNT;
  for (let s = 0; s < STOP_COUNT; s += 1) {
    const px = 342 + s * 16;
    const rec = save && save.levels ? save.levels[base + s] : null;
    const cleared = rec && rec.grade !== 'F';
    ctx.beginPath();
    ctx.arc(px, 626, 4, 0, Math.PI * 2);
    ctx.fillStyle = s === curStop ? PALETTE.gold : cleared ? PALETTE.green : '#2c3354';
    ctx.fill();
    ctx.strokeStyle = s === curStop ? '#ffffff' : '#46538a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const clearedN = save ? countCleared(save) : 0;
  const medalsN = save ? countMedals(save) : 0;
  text(ctx, `CLEARED ${clearedN}/${LEVEL_COUNT} · MEDALS ${medalsN}/${MEDAL_COUNT}`, 1012, 631, {
    size: 12,
    weight: 700,
    color: PALETTE.muted,
    align: 'right',
  });
}
