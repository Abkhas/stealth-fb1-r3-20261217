import {
  LAYOUT, PALETTE, GUARD, CLOCK, GUARD_STYLE, GUARD_ORDER,
} from './config.js';
import { card, fillRR, text, measure, secs, hexA } from './render-core.js';
import { forecastPhases } from './train-clock.js';

const RAIL = LAYOUT.rail;
const CX = RAIL.x + 3;
const CW = RAIL.w - 6;
const IX = RAIL.x + 8;
const IW = RAIL.w - 16;

export function guardRailState(g) {
  const st = g.displayState ?? g.state;
  const left = Math.max(0, g.displayLeft ?? g.stateLeft ?? 0);
  const pct = Math.round(g.displayPct ?? g.suspicion);
  if (st === 'investigate') return { label: 'STARING', color: PALETTE.red, pct, left };
  if (st === 'losing') return { label: 'LOSING', color: PALETTE.amber, pct, left };
  if (st === 'distract') return { label: 'LURED', color: PALETTE.teal, pct, left };
  if (st === 'doze') return { label: 'DOZING', color: PALETTE.teal, pct, left };
  if (st === 'waking') return { label: 'WAKING', color: PALETTE.amber, pct, left };
  if (st === 'away') return { label: 'AWAY', color: PALETTE.teal, pct, left };
  if (st === 'turn' || st === 'turning') return { label: 'TURNING', color: PALETTE.amber, pct, left };
  if (st === 'pause' || st === 'paused') return { label: 'PAUSED', color: PALETTE.teal, pct, left };
  return { label: 'PATROL', color: PALETTE.muted, pct, left };
}

export function drawGuardPortrait(ctx, id, x, y, size = 28) {
  const st = GUARD_STYLE[id];
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size / 2;
  fillRR(ctx, x, y, size, size, Math.round(size * 0.2), hexA(st.coat, 0.28), st.coat, 1.5);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.clip();
  // shoulders
  ctx.fillStyle = st.coat;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.95, r * 0.78, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  // head
  ctx.fillStyle = st.skin;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.08, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  // cap
  ctx.fillStyle = st.trim || '#0d1226';
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.42, r * 0.5, r * 0.3, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - r * 0.58, cy - r * 0.44, r * 1.16, r * 0.16);
  ctx.restore();
}

function drawForecast(ctx, state) {
  const y0 = 38;
  const h = 146;
  card(ctx, CX, y0, CW, h, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 1.5 });
  text(ctx, 'FORECAST', IX, y0 + 18, { size: 13, weight: 800, color: PALETTE.gold });
  text(ctx, '8.0s', IX + IW, y0 + 18, { size: 12, weight: 700, color: PALETTE.dim, align: 'right' });

  const phases = forecastPhases(state.clock);
  const sx = IX;
  const sy = y0 + 26;
  const sw = IW;
  const sh = 24;
  fillRR(ctx, sx, sy, sw, sh, 5, '#0a0e1c', '#2b3558', 1);
  const total = phases.reduce((s, p) => s + p.seconds, 0) || 1;
  let px = sx;
  for (const p of phases) {
    const w = (p.seconds / total) * sw;
    const col = p.mode === 'station' ? '#ffc247' : '#3c46a8';
    ctx.fillStyle = col;
    ctx.fillRect(px, sy + 1, Math.max(1, w - 1), sh - 2);
    if (p.mode === 'tunnel') {
      ctx.fillStyle = 'rgba(16,20,44,0.45)';
      ctx.fillRect(px, sy + 1, Math.max(1, w - 1), sh - 2);
    }
    const label = `${secs(p.seconds)}`;
    if (w >= measure(ctx, label, 12, 700, true) + 6) {
      text(ctx, label, px + w / 2, sy + 16, {
        size: 12, weight: 700, mono: true, align: 'center',
        color: p.mode === 'station' ? '#2a1500' : '#e8ecff',
      });
    }
    px += w;
  }
  ctx.fillStyle = '#7f8cff';
  ctx.fillRect(sx, sy, 2, sh);

  const now = phases[0];
  const next = phases.find((p) => p.mode !== now.mode);
  const band = state.clock;
  const modeCol = now.mode === 'station' ? PALETTE.amber : '#9aa8ff';
  text(ctx, `${now.mode === 'station' ? 'STATION' : 'TUNNEL'} ${secs(now.seconds)}`, IX, y0 + 66, {
    size: 13, weight: 800, color: modeCol,
  });
  text(ctx, `band ${Math.round(band.width)}px · ${now.mode === 'station' ? '1.8×' : '0.3×'}`, IX, y0 + 82, {
    size: 12, weight: 700, color: now.mode === 'station' ? PALETTE.amber : '#9aa8ff',
  });
  if (next) {
    text(ctx, `NEXT ${next.mode === 'station' ? 'STATION' : 'TUNNEL'}`, IX, y0 + 100, {
      size: 12, weight: 700, color: next.mode === 'station' ? PALETTE.amber : '#9aa8ff',
    });
    text(ctx, secs(next.seconds), IX + IW, y0 + 100, {
      size: 12, weight: 700, mono: true, color: PALETTE.text, align: 'right',
    });
  }
  const cool = Math.round(GUARD.coolRate * (state.inBand ? 1.25 : 1));
  text(ctx, `cools ${cool}%/s ${state.inBand ? 'in band' : 'in light'}`, IX, y0 + 118, {
    size: 12, weight: 700, color: state.inBand ? PALETTE.teal : PALETTE.muted,
  });
  text(ctx, '55%+ = near miss', IX, y0 + 134, {
    size: 12, weight: 600, color: PALETTE.dim,
  });
}

function drawWatch(ctx, state) {
  const y0 = 190;
  const h = 250;
  card(ctx, CX, y0, CW, h, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 1.5 });
  text(ctx, 'WATCH', IX, y0 + 18, { size: 13, weight: 800, color: PALETTE.gold });
  const hot = state.guards.some((g) => g.suspicion >= GUARD.suspiciousAt || g.state === 'investigate');
  text(ctx, hot ? 'ALERT' : 'LIVE', IX + IW, y0 + 18, {
    size: 12, weight: 800, align: 'right', color: hot ? PALETTE.red : PALETTE.dim,
  });
  const order = GUARD_ORDER;
  for (let i = 0; i < order.length; i += 1) {
    const g = state.guards.find((q) => q.id === order[i]);
    if (!g) continue;
    const info = guardRailState(g);
    const rx = RAIL.x + 6;
    const rw = RAIL.w - 12;
    const ry = y0 + 26 + i * 54;
    const rh = 50;
    fillRR(ctx, rx, ry, rw, rh, 6, i % 2 ? '#141a30' : '#111629', '#222a48', 1);
    drawGuardPortrait(ctx, g.id, rx + 3, ry + 4, 28);
    const tx = rx + 34;
    text(ctx, g.name, tx, ry + 17, { size: 13, weight: 800, color: PALETTE.text });
    text(ctx, `${info.pct}%`, rx + rw - 4, ry + 17, {
      size: 13, weight: 800, mono: true, color: info.color, align: 'right',
    });
    text(ctx, info.label, tx, ry + 33, { size: 12, weight: 700, color: info.color });
    text(ctx, `${secs(info.left)}`, rx + rw - 4, ry + 33, {
      size: 12, weight: 700, mono: true, color: PALETTE.text, align: 'right',
    });
    const mw = rx + rw - 4 - tx;
    fillRR(ctx, tx, ry + 39, mw, 5, 3, '#0a0e1c', null);
    const fillW = Math.max(0, Math.min(1, g.suspicion / 100)) * mw;
    if (fillW > 0.5) fillRR(ctx, tx, ry + 39, fillW, 5, 3, info.color, null);
    const mx = tx + (GUARD.suspiciousAt / 100) * mw;
    ctx.fillStyle = hexA(PALETTE.text, 0.85);
    ctx.fillRect(mx - 1, ry + 37, 2, 9);
  }
}

function drawLegend(ctx) {
  const y0 = 446;
  const h = 148;
  card(ctx, CX, y0, CW, h, { fill: '#101426', stroke: PALETTE.cardLine, lineWidth: 1.5 });
  text(ctx, 'LEGEND', IX, y0 + 18, { size: 13, weight: 800, color: PALETTE.gold });
  text(ctx, 'MAP KEY', IX + IW, y0 + 18, { size: 12, weight: 700, color: PALETTE.dim, align: 'right' });
  const rows = [
    ['SEARCHING', PALETTE.amber, 'cone'],
    ['SEEN YOU', PALETTE.red, 'cone'],
    ['DARK BAND', '#7f8cff', 'band'],
    ['EXIT DOOR', PALETTE.exit, 'exit'],
    ['JEWEL CASE', PALETTE.gold, 'case'],
    ['YOU · IN COVER', PALETTE.green, 'cover'],
    ['YOU · EXPOSED', PALETTE.red, 'exposed'],
  ];
  for (let i = 0; i < rows.length; i += 1) {
    const [label, col, kind] = rows[i];
    const y = y0 + 32 + i * 17;
    const sx = IX;
    if (kind === 'cone') {
      ctx.beginPath();
      ctx.moveTo(sx + 1, y - 4);
      ctx.lineTo(sx + 16, y - 11);
      ctx.lineTo(sx + 16, y + 3);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = kind === 'cone' && i === 1 ? '#fff6e0' : '#3a0a0a';
      ctx.stroke();
    } else if (kind === 'band') {
      fillRR(ctx, sx, y - 10, 16, 12, 2, '#23276a', col, 1.5);
    } else if (kind === 'exit') {
      fillRR(ctx, sx + 3, y - 11, 10, 12, 2, PALETTE.exit, '#ffffff', 1.5);
    } else if (kind === 'case') {
      ctx.beginPath();
      ctx.moveTo(sx + 8, y - 11);
      ctx.lineTo(sx + 16, y - 4);
      ctx.lineTo(sx + 8, y + 3);
      ctx.lineTo(sx, y - 4);
      ctx.closePath();
      ctx.fillStyle = PALETTE.gold;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fff6e0';
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(sx + 8, y - 4, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx + 8, y - 4, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    text(ctx, label, IX + 22, y, { size: 12, weight: 700, color: PALETTE.muted });
  }
}

export function drawRail(ctx, state) {
  drawForecast(ctx, state);
  drawWatch(ctx, state);
  drawLegend(ctx);
}
