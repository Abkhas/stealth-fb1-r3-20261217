// Right rail: the priced NEXT MOVE triple (BANK / CARRY / WAIT), the FORECAST strip for the
// night clock and the WATCH card with one row per conductor: portrait, state, ?percent, meter
// and the live gain or cooling number.
import { LAYOUT, PALETTE, PRICES, GUARD, GUARD_STYLE } from './config.js';
import { card, fillRR, text, measure, meter, money, secs, hexA } from './render-core.js';
import { forecastPhases } from './train-clock.js';

const RAIL = LAYOUT.rail;
const CARD_X = RAIL.x + 6;
const CARD_W = RAIL.w - 12;
const X = CARD_X + 10;
const W = CARD_W - 20;

export function drawGuardPortrait(ctx, id, x, y, size) {
  const st = GUARD_STYLE[id] || GUARD_STYLE.mara;
  const shape = st.shape;
  fillRR(ctx, x, y, size, size, 6, '#0c1022', hexA(st.trim, 0.6), 1.5);
  const cx = x + size / 2;
  const shoulder = shape === 'broad' ? 0.34 : shape === 'slim' ? 0.24 : shape === 'hunched' ? 0.29 : 0.27;
  // Coat shoulders.
  ctx.fillStyle = st.coat;
  ctx.beginPath();
  ctx.ellipse(cx, y + size * 0.84, size * shoulder, size * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trim collar.
  ctx.fillStyle = st.trim;
  const cw = size * (shape === 'broad' ? 0.3 : 0.22);
  ctx.fillRect(cx - cw / 2, y + size * 0.6, cw, size * 0.07);
  // Head.
  const hy = y + size * (shape === 'hunched' ? 0.48 : 0.42);
  ctx.fillStyle = st.skin;
  ctx.beginPath();
  ctx.arc(cx + (shape === 'hunched' ? size * 0.06 : 0), hy, size * 0.17, 0, Math.PI * 2);
  ctx.fill();
  // Cap and brim.
  ctx.fillStyle = st.trim;
  ctx.beginPath();
  ctx.arc(cx + (shape === 'hunched' ? size * 0.06 : 0), hy - size * 0.05, size * 0.18, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(cx - size * 0.2 + (shape === 'hunched' ? size * 0.06 : 0), hy - size * 0.07, size * 0.4, size * 0.05);
}

function stateText(g, cool) {
  const left = Math.max(0, g.displayLeft);
  switch (g.displayState) {
    case 'doze':
      return { label: `DOZING ${secs(left)}`, color: PALETTE.amber };
    case 'waking':
      return { label: `WAKING ${secs(left)}`, color: PALETTE.amber };
    case 'away':
      return { label: `LOOKING AWAY ${secs(left)}`, color: PALETTE.amber };
    case 'turning':
      return { label: `TURNING ${secs(left)}`, color: PALETTE.amber };
    case 'pause':
      return { label: `PAUSED ${secs(left)}`, color: PALETTE.amber };
    case 'distract':
      return { label: `DISTRACTED ${secs(left)}`, color: PALETTE.teal };
    case 'investigate':
      return { label: `STARING ${secs(left)}`, color: PALETTE.red };
    case 'losing':
      return { label: `LOSING INTEREST ${secs(left)}`, color: PALETTE.green };
    default:
      return { label: 'PATROL', color: PALETTE.muted };
  }
}

function drawNextMove(ctx, state) {
  const y0 = 52;
  card(ctx, CARD_X, y0, CARD_W, 140);
  text(ctx, 'NEXT MOVE', X, y0 + 19, { size: 13, weight: 800, color: PALETTE.gold });
  text(ctx, 'PRICED', X + W, y0 + 19, { size: 12, weight: 700, color: PALETTE.dim, align: 'right' });
  const rows = [
    { key: 'BANK', label: 'BANK', price: PRICES.bank, note: 'clears WARY · must exit', hot: state.canBank },
    { key: 'CARRY', label: 'CARRY', price: PRICES.carry, note: 'slower · +2%/s heat', hot: state.canBank },
    { key: 'WAIT', label: 'WAIT', price: PRICES.wait, note: '3.2s hold · resets WARY', hot: state.player.waitLeft > 0 },
  ];
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    const y = y0 + 26 + i * 36;
    const fill = r.hot ? '#2a2410' : '#141a30';
    const stroke = r.hot ? PALETTE.gold : PALETTE.cardLine;
    fillRR(ctx, X, y, W, 34, 7, fill, stroke, r.hot ? 2 : 1);
    text(ctx, r.label, X + 9, y + 15, { size: 13, weight: 800, color: r.hot ? PALETTE.gold : PALETTE.text });
    text(ctx, r.note, X + 9, y + 29, { size: 12, weight: 600, color: PALETTE.muted });
    text(ctx, money(r.price), X + W - 9, y + 22, { size: 15, weight: 800, mono: true, color: PALETTE.gold, align: 'right' });
  }
}

function windowPhases(clock) {
  // The next 8.0 s (one full cycle) starting now, clipped from forecastPhases(clock).
  const seq = forecastPhases(clock);
  const out = [];
  let t = 0;
  for (let i = 0; i < seq.length && t < 8 - 1e-6; i += 1) {
    const p = seq[i];
    const take = Math.min(p.seconds, 8 - t);
    out.push({ mode: p.mode, seconds: take, current: p.current });
    t += take;
  }
  return out;
}

function drawForecast(ctx, state) {
  const y0 = 198;
  card(ctx, CARD_X, y0, CARD_W, 118);
  text(ctx, 'FORECAST', X, y0 + 19, { size: 13, weight: 800, color: PALETTE.gold });
  text(ctx, 'NEXT 8.0s', X + W, y0 + 19, { size: 12, weight: 700, color: PALETTE.dim, align: 'right' });
  const phases = windowPhases(state.clock);
  const total = phases.reduce((a, p) => a + p.seconds, 0);
  const sx = X;
  const sy = y0 + 27;
  const sh = 24;
  let cx = sx;
  for (let i = 0; i < phases.length; i += 1) {
    const p = phases[i];
    const w = (W * p.seconds) / total;
    const tunnel = p.mode === 'tunnel';
    const fill = tunnel ? (p.current ? '#2f3590' : '#23276a') : p.current ? '#8a5a1c' : '#5f3f14';
    const stroke = p.current ? PALETTE.text : tunnel ? PALETTE.bandEdge : PALETTE.amber;
    fillRR(ctx, cx + 0.5, sy, Math.max(2, w - 1), sh, 4, fill, stroke, p.current ? 2 : 1);
    const label = `${p.seconds.toFixed(1)}s`;
    if (w >= measure(ctx, label, 12, 700, true) + 4) {
      text(ctx, label, cx + w / 2, sy + 16, { size: 12, weight: 700, mono: true, color: PALETTE.text, align: 'center' });
    }
    cx += w;
  }
  // Mode captions under the strip, one per phase segment.
  let lx = sx;
  for (let i = 0; i < phases.length; i += 1) {
    const p = phases[i];
    const w = (W * p.seconds) / total;
    const name = p.mode === 'tunnel' ? 'TUNNEL' : 'STATION';
    const col = p.mode === 'tunnel' ? '#aab4ff' : PALETTE.amber;
    if (w >= measure(ctx, name, 12, 700) + 2) {
      text(ctx, name, lx + w / 2, sy + sh + 14, { size: 12, weight: 700, color: col, align: 'center' });
    }
    lx += w;
  }
  const clk = state.clock;
  const bandW = clk.width;
  const light = clk.tunnel ? 0.3 : 1.8;
  text(ctx, `BAND ${Math.round(bandW)}px · light ${light.toFixed(1)}×`, X, y0 + 80, { size: 12, weight: 700, color: PALETTE.text });
  const nextName = clk.nextMode === 'tunnel' ? 'TUNNEL' : 'STATION';
  const nextBand = clk.nextMode === 'tunnel' ? 168 : 64;
  text(ctx, `NEXT ${nextName} in ${secs(clk.nextLeft)} → band ${nextBand}px`, X, y0 + 96, { size: 12, weight: 600, color: PALETTE.muted });
  const cool = GUARD.coolRate * (state.inBand ? 1.25 : 1);
  text(ctx, `WARY cools ${Math.round(cool)}%/s ${state.inBand ? 'in band' : 'outside'}`, X, y0 + 111, { size: 12, weight: 600, color: state.inBand ? '#aab4ff' : PALETTE.muted });
}

function drawWatch(ctx, state) {
  const y0 = 322;
  card(ctx, CARD_X, y0, CARD_W, 174);
  text(ctx, 'WATCH', X, y0 + 19, { size: 13, weight: 800, color: PALETTE.gold });
  text(ctx, '? = est. WARY', X + W, y0 + 19, { size: 12, weight: 700, color: PALETTE.dim, align: 'right' });
  const coolRate = GUARD.coolRate * (state.inBand ? 1.25 : 1);
  for (let i = 0; i < state.guards.length; i += 1) {
    const g = state.guards[i];
    const y = y0 + 26 + i * 37;
    fillRR(ctx, X, y, W, 35, 6, i % 2 === 0 ? '#141a30' : '#12172b', null);
    drawGuardPortrait(ctx, g.id, X + 3, y + 3, 29);
    const tx = X + 38;
    text(ctx, g.name, tx, y + 14, { size: 13, weight: 800, color: PALETTE.text });
    const st = stateText(g, coolRate);
    text(ctx, st.label, tx, y + 27, { size: 12, weight: 700, color: st.color });
    const pct = g.displayPct;
    const pctCol = pct >= 70 ? PALETTE.red : pct >= 35 ? PALETTE.amber : pct > 0 ? PALETTE.teal : PALETTE.dim;
    text(ctx, `?${pct}%`, X + W - 4, y + 14, { size: 13, weight: 800, mono: true, color: pctCol, align: 'right' });
    let rate;
    let rateCol;
    if (g.seen) {
      rate = `+${Math.round(g.gain)}%/s`;
      rateCol = PALETTE.red;
    } else if (g.cooling && pct > 0) {
      rate = `−${Math.round(coolRate)}%/s`;
      rateCol = PALETTE.teal;
    } else {
      rate = '0%/s';
      rateCol = PALETTE.dim;
    }
    text(ctx, rate, X + W - 4, y + 27, { size: 12, weight: 700, mono: true, color: rateCol, align: 'right' });
    meter(ctx, tx, y + 30, W - 42, 3, pct / 100, {
      fill: pct >= 70 ? PALETTE.red : pct >= 35 ? PALETTE.amber : PALETTE.teal,
      marker: GUARD.suspiciousAt / 100,
      markerColor: hexA(PALETTE.text, 0.7),
    });
  }
}

export function drawRail(ctx, state) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(RAIL.x, RAIL.y, RAIL.w, RAIL.h);
  drawNextMove(ctx, state);
  drawForecast(ctx, state);
  drawWatch(ctx, state);
}
