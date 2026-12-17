// Top-level frame painter: clears the sheet and dispatches to the active screen. One job: pick
// which renderer draws the current view.
import { VIEW, PALETTE } from './config.js';
import { drawPlayfield } from './render-playfield.js';
import { drawRail } from './render-rail.js';
import { drawHeader, drawNearMiss, drawArithmetic, drawControls, drawRouteStrip } from './render-chrome.js';
import { drawTitle, drawHelp, drawAlmanac, drawGrade, drawPause } from './render-screens.js';

export function drawFrame(ctx, view) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const screen = view.screen || 'title';
  if (screen === 'title') {
    drawTitle(ctx, view);
    if (view.helpOpen) drawHelp(ctx, view);
    return;
  }
  if (screen === 'almanac') {
    drawAlmanac(ctx, view);
    return;
  }
  if (screen === 'play') {
    drawPlayfield(ctx, view.state, { ghost: view.ghost || null });
    drawRail(ctx, view.state);
    drawHeader(ctx, view.state);
    drawNearMiss(ctx, view.state, view);
    drawArithmetic(ctx, view.state);
    drawControls(ctx, view.state);
    drawRouteStrip(ctx, view.save, view.state.level.index);
    if (view.paused) drawPause(ctx, view);
    return;
  }
  if (screen === 'grade') {
    drawGrade(ctx, view);
    return;
  }
  drawTitle(ctx, view);
}
