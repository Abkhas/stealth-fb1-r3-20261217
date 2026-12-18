import {
  LAYOUT, PALETTE, PRICES, GUARD, GUARD_STYLE,
} from './config.js';
import {
  fillRR, text, measure, money, secs, meter, hexA, pill,
} from './render-core.js';
import { payoutFor } from './scoring.js';

const FOOT_KEYS = [
  ['WASD', 'MOVE', 'move'],
  ['E', 'BANK/EXIT', 'bank'],
  ['C', 'CARRY', 'carry'],
  ['SPACE', `WAIT ${money(PRICES.wait)}`, 'wait'],
  ['Q', `COIN ${money(PRICES.coin)}`, 'coin'],
  ['SHIFT', `DASH ${money(PRICES.dash)}`, 'dash'],
  ['R', 'BRAKE', 'brake'],
  ['P', 'PAUSE', 'pause'],
  ['M', 'MUTE', 'mute'],
];

export function drawHeader(ctx, state) {
  const L = state.level;
  ctx.fillStyle = PALETTE.header;
  ctx.fillRect(0, 0, 1024, 34);
  ctx.fillStyle = PALETTE.headerLine;
  ctx.fillRect(0, 33, 1024, 1);

  text(ctx, `BANK ${money(PRICES.bank)} or CARRY ${money(PRICES.carry)}`, 12, 14, {
    size: 13, weight: 800, color: PALETTE.gold,
  });
  text(ctx, `${money(PRICES.risk)} AT RISK · par ${secs(L.par)}`, 12, 29, {
    size: 12, weight: 700, color: PALETTE.muted,
  });

  const pct = state.waryPct;
  const col = pct >= 75 ? PALETTE.red : pct >= 40 ? PALETTE.amber : PALETTE.green;
  const wx = 226;
  const ww = 420;
  text(ctx, `WARY ${pct}%`, wx, 14, { size: 13, weight: 800, color: col });
  if (state.cooling > 0) {
    text(ctx, `▼ ${Math.round(state.cooling)}%/s`, wx + 92, 14, {
      size: 12, weight: 700, mono: true, color: PALETTE.teal,
    });
  }
  text(ctx, `PEAK ${state.peak}%`, wx + ww, 14, {
    size: 12, weight: 700, color: PALETTE.muted, align: 'right',
  });
  meter(ctx, wx, 20, ww, 9, pct / 100, {
    fill: col,
    marker: GUARD.suspiciousAt / 100,
    markerColor: hexA(PALETTE.text, 0.85),
  });

  const rx = 1012;
  const parOk = state.time <= L.par;
  text(ctx, `TIME ${secs(state.time)} / PAR ${secs(L.par)}`, rx, 14, {
    size: 13, weight: 700, mono: true, color: parOk ? PALETTE.text : PALETTE.amber, align: 'right',
  });
  const pay = payoutFor(state);
  let loot;
  let lootCol;
  if (state.status === 'caught') {
    loot = `CAUGHT · LOST ${money(Math.max(pay.potential, pay.lost))}`;
    lootCol = PALETTE.red;
  } else if (state.status === 'escaped') {
    loot = `ESCAPED · NET ${money(pay.net)}`;
    lootCol = PALETTE.green;
  } else if (state.player.caseState === 'carried') {
    loot = `CARRYING ${money(PRICES.carry)} · NET ${money(PRICES.carry - state.tolls)}`;
    lootCol = PALETTE.gold;
  } else if (state.player.caseState === 'banked') {
    loot = `BANKED ${money(PRICES.bank)} · NET ${money(PRICES.bank - state.tolls)}`;
    lootCol = PALETTE.gold;
  } else {
    loot = `LOOT ${money(PRICES.carry)} ON TABLE`;
    lootCol = PALETTE.muted;
  }
  text(ctx, loot, rx, 29, { size: 12, weight: 700, color: lootCol, align: 'right' });
}

export function drawNearMiss(ctx, state) {
  const R = LAYOUT.nearMiss;
  const caught = state.status === 'caught';
  const nm = state.nearMiss;
  const pay = payoutFor(state);
  if (caught) {
    fillRR(ctx, R.x, R.y, R.w, R.h, 8, '#4a1218', '#ff4d4d', 2);
    pill(ctx, 'ALARM', R.x + 12, R.y + 11, {
      size: 13, weight: 800, h: 22, padX: 8, fill: PALETTE.alarm, stroke: '#ffd0d0', color: '#1a0505', r: 5,
    });
    const who = GUARD_STYLE[state.caughtBy]?.name || 'A CONDUCTOR';
    const lost = Math.max(pay.potential, pay.lost);
    text(ctx, `CAUGHT BY ${who} · LOST ${money(lost)}`, R.x + 100, R.y + 28, {
      size: 20, weight: 800, color: PALETTE.text,
    });
    const cs = state.player.caseState;
    const forfeit = cs === 'banked'
      ? `BANK ${money(PRICES.bank)} forfeited`
      : cs === 'carried'
        ? `CARRY ${money(PRICES.carry)} forfeited`
        : 'no case taken';
    text(ctx, `${forfeit} · tolls ${money(state.tolls)} paid · NET ${money(pay.net)}`, R.x + 100, R.y + 50, {
      size: 14, weight: 700, color: '#ffd7d2',
    });
    text(ctx, 'ALARM AT 100% · RUN ENDED', R.x + R.w - 14, R.y + 28, {
      size: 13, weight: 800, color: '#ffb3ad', align: 'right',
    });
    text(ctx, 'ENTER RETRY · ESC BACK', R.x + R.w - 14, R.y + 50, {
      size: 12, weight: 700, color: '#ffb3ad', align: 'right',
    });
    return;
  }
  if (nm) {
    fillRR(ctx, R.x, R.y, R.w, R.h, 8, PALETTE.nearMiss, PALETTE.nearMissLine, 2);
    pill(ctx, 'NEAR MISS', R.x + 12, R.y + 11, {
      size: 13, weight: 800, h: 22, padX: 8, fill: '#ff6b5e', stroke: '#ffe0d8', color: '#2a0808', r: 5,
    });
    text(ctx, nm.text, R.x + 118, R.y + 28, {
      size: 20, weight: 800, color: PALETTE.text,
    });
    const secsToCool = Math.max(0, (nm.suspicion - GUARD.suspiciousAt) / Math.max(1, nm.cool));
    text(ctx, `cools ${Math.round(nm.suspicion)}% → ${GUARD.suspiciousAt}% in ${secs(secsToCool)}`, R.x + 118, R.y + 50, {
      size: 14, weight: 700, mono: true, color: '#ffd7d2',
    });
    text(ctx, `cool ${Math.round(nm.cool)}%/s · ${state.inBand ? 'in dark band' : 'outside band'}`, R.x + R.w - 14, R.y + 28, {
      size: 13, weight: 700, color: '#ffb3ad', align: 'right',
    });
    text(ctx, 'stare broke · 55%+ counts', R.x + R.w - 14, R.y + 50, {
      size: 12, weight: 600, color: '#ffb3ad', align: 'right',
    });
    return;
  }
  fillRR(ctx, R.x, R.y, R.w, R.h, 8, '#12172b', '#2a3358', 1.5);
  text(ctx, 'NO NEAR MISS YET', R.x + 16, R.y + 26, { size: 15, weight: 800, color: PALETTE.dim });
  text(ctx, 'Break a stare at 55%+ and this plate shows the chase, the cool and the seconds.', R.x + 16, R.y + 46, {
    size: 13, weight: 600, color: PALETTE.dim,
  });
}

export function drawNextMove(ctx, state) {
  const R = LAYOUT.nextMove;
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(R.x, R.y, R.w, R.h);
  const pay = payoutFor(state);
  const over = state.status !== 'play';
  text(ctx, over ? (state.status === 'caught' ? 'RUN OVER' : 'ESCAPED') : 'NEXT MOVE', R.x + 12, R.y + 20, {
    size: 14, weight: 800, color: over ? (state.status === 'caught' ? PALETTE.red : PALETTE.green) : PALETTE.gold,
  });
  text(ctx, `seen ${state.waryPct}% · alarm at 100%`, R.x + 12, R.y + 38, {
    size: 12, weight: 700, color: PALETTE.muted,
  });

  const canAct = state.canBank && state.status === 'play';
  const waiting = state.player.waitLeft > 0;
  let cards;
  if (state.status === 'caught') {
    const cs = state.player.caseState;
    const forfeit = cs === 'banked' ? 'BANK' : cs === 'carried' ? 'CARRY' : 'no case';
    cards = [
      {
        n: '1', label: `LOST ${money(Math.max(pay.potential, pay.lost))}`,
        sub: `${forfeit} forfeited · NET ${money(pay.net)}`, hot: true, col: PALETTE.red,
      },
      {
        n: '2', label: 'RETRY · R', sub: `replay L${state.level.meta.id} · par ${secs(state.level.par)}`,
        hot: false, col: PALETTE.gold,
      },
      {
        n: '3', label: 'ALMANAC · A', sub: 'patrol cards + forecast', hot: false, col: PALETTE.teal,
      },
    ];
  } else if (state.status === 'escaped') {
    cards = [
      {
        n: '1', label: `NET ${money(pay.net)}`, sub: `gross ${money(pay.gross)} · tolls ${money(pay.tolls)}`,
        hot: true, col: PALETTE.green,
      },
      {
        n: '2', label: 'NEXT · ENTER', sub: 'board the next carriage', hot: false, col: PALETTE.gold,
      },
      {
        n: '3', label: 'ALMANAC · A', sub: 'patrol cards + forecast', hot: false, col: PALETTE.teal,
      },
    ];
  } else {
    cards = [
      {
        n: '1', label: `BANK ${money(PRICES.bank)}`, sub: `exit now · lose ${money(PRICES.bank)}`,
        hot: canAct, col: PALETTE.gold,
      },
      {
        n: '2', label: `CARRY ${money(PRICES.carry)}`, sub: `slower · lose ${money(PRICES.carry)}`,
        hot: canAct, col: PALETTE.amber,
      },
      {
        n: '3', label: `WAIT ${money(PRICES.wait)}`, sub: `${secs(PRICES.waitTime)} hold · resets WARY`,
        hot: waiting, col: PALETTE.teal,
      },
    ];
  }
  for (let i = 0; i < cards.length; i += 1) {
    const c = cards[i];
    const x = 178 + i * 230;
    const y = R.y + 6;
    const w = 224;
    const h = 42;
    fillRR(ctx, x, y, w, h, 7, c.hot ? hexA(c.col, 0.16) : '#12172b', c.hot ? c.col : '#2a3358', c.hot ? 2 : 1.5);
    fillRR(ctx, x + 8, y + 10, 22, 22, 5, c.hot ? c.col : '#2a3358', null);
    text(ctx, c.n, x + 19, y + 26, {
      size: 14, weight: 800, align: 'center', color: c.hot ? '#1a1200' : PALETTE.muted,
    });
    text(ctx, c.label, x + 38, y + 19, {
      size: 15, weight: 800, color: c.hot ? PALETTE.text : PALETTE.muted,
    });
    text(ctx, c.sub, x + 38, y + 35, {
      size: 12, weight: 600, color: c.hot ? '#f0e6d2' : PALETTE.dim,
    });
  }
}

export function drawFooter(ctx, state) {
  const R = LAYOUT.footer;
  ctx.fillStyle = PALETTE.footer;
  ctx.fillRect(R.x, R.y, R.w, R.h);
  ctx.fillStyle = PALETTE.headerLine;
  ctx.fillRect(R.x, R.y, R.w, 1);

  let x = 12;
  const y = R.y + 4;
  const h = 18;
  for (const [key, label, kind] of FOOT_KEYS) {
    let hot = false;
    if (kind === 'bank' || kind === 'carry') hot = state.canBank && state.status === 'play';
    else if (kind === 'wait') hot = state.player.waitLeft > 0;
    else if (kind === 'dash') hot = state.player.dashCooldown > 0;
    else if (kind === 'brake') hot = state.brakeUsed;
    const kw = measure(ctx, key, 12, 800) + 12;
    const lw = measure(ctx, label, 12, 600);
    fillRR(ctx, x, y, kw, h, 4, hot ? hexA(PALETTE.gold, 0.2) : '#222a48', hot ? PALETTE.gold : '#3d4a78', 1);
    text(ctx, key, x + kw / 2, y + 13, {
      size: 12, weight: 800, align: 'center', color: hot ? PALETTE.gold : PALETTE.text,
    });
    text(ctx, label, x + kw + 5, y + 13, {
      size: 12, weight: 600, color: hot ? PALETTE.gold : PALETTE.muted,
    });
    x += kw + 5 + lw + 12;
  }

  const L = state.level;
  text(ctx, '48 carriages × 8 stops = 384 levels · 1,152 medals · 20 cover kinds', 12, R.y + 35, {
    size: 13, weight: 700, color: PALETTE.muted,
  });
  text(ctx, `L${L.meta.id} · ${L.carriageName} · ${L.stopName}`.toUpperCase(), 1012, R.y + 35, {
    size: 13, weight: 800, color: PALETTE.gold, align: 'right',
  });
}
