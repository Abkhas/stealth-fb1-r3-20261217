// The train clock: an 8 s cycle of 4.8 s tunnel (broad dark safe band, 168 px) and 3.2 s
// station (narrow band, 64 px). The band swings across the carriage on a 12 s triangle wave.
import { CLOCK, LAYOUT } from './config.js';
import { lerp, triWave } from './geometry.js';

export function clockStateAt(clockTime) {
  const cycle = CLOCK.cycle;
  const pos = ((clockTime % cycle) + cycle) % cycle;
  const tunnel = pos < CLOCK.tunnel;
  const mode = tunnel ? 'tunnel' : 'station';
  const modeLeft = tunnel ? CLOCK.tunnel - pos : cycle - pos;
  const width = tunnel ? CLOCK.tunnelBand : CLOCK.stationBand;
  const u = triWave((clockTime + CLOCK.bandPhase) / CLOCK.bandSwing);
  const floor = LAYOUT.floor;
  const maxHalf = CLOCK.tunnelBand / 2;
  const minCenter = floor.x + 8 + maxHalf;
  const maxCenter = floor.x + floor.w - 8 - maxHalf;
  const center = lerp(minCenter, maxCenter, u);
  const x = center - width / 2;
  const lit = tunnel ? 0 : 1;
  return {
    mode,
    tunnel,
    lit,
    rangeMul: 1 + (CLOCK.stationRangeMul - 1) * lit,
    angleAdd: CLOCK.stationAngleAdd * lit,
    modeLeft,
    width,
    center,
    x,
    x2: x + width,
    u,
    pos,
    nextMode: tunnel ? 'station' : 'tunnel',
    nextWidth: tunnel ? CLOCK.stationBand : CLOCK.tunnelBand,
    nextLeft: tunnel ? CLOCK.station : CLOCK.tunnel,
  };
}

export function bandContains(clock, x, y) {
  return x >= clock.x && x <= clock.x2 && y >= LAYOUT.floor.y && y <= LAYOUT.floor.y + LAYOUT.floor.h;
}

export function forecastPhases(clock) {
  // The current phase and the next three, each as { mode, seconds, width }.
  const seq = [];
  let mode = clock.mode;
  let left = clock.modeLeft;
  for (let i = 0; i < 4; i += 1) {
    seq.push({
      mode,
      seconds: left,
      width: mode === 'tunnel' ? CLOCK.tunnelBand : CLOCK.stationBand,
      current: i === 0,
    });
    mode = mode === 'tunnel' ? 'station' : 'tunnel';
    left = mode === 'tunnel' ? CLOCK.tunnel : CLOCK.station;
  }
  return seq;
}
