// Every tuning number, layout rectangle and colour for THE NIGHT TRAIN. The game is drawn on a
// fixed 1024x640 logical sheet and scaled to the window, so the cover layout and the play rules
// share one coordinate system.

export const STEP = 1 / 60;
export const VIEW = { width: 1024, height: 640 };

export const LAYOUT = {
  header: { x: 0, y: 0, w: 1024, h: 44 },
  playfield: { x: 0, y: 48, w: 736, h: 452 },
  floor: { x: 20, y: 96, w: 696, h: 392 },
  rail: { x: 744, y: 48, w: 280, h: 452 },
  nearMiss: { x: 8, y: 502, w: 1008, h: 28 },
  arithmetic: { x: 8, y: 532, w: 1008, h: 36 },
  controls: { x: 8, y: 568, w: 1008, h: 32 },
  route: { x: 0, y: 600, w: 1024, h: 40 },
};

export const CLOCK = {
  cycle: 8.0,
  tunnel: 4.8,
  station: 3.2,
  tunnelBand: 168,
  stationBand: 64,
  bandSwing: 12.0,
  bandPhase: 4.04,
  edge: 0.25,
  stationRangeMul: 1.25,
  stationAngleAdd: 4 * Math.PI / 180,
  lightInBand: 0.3,
  lightOut: 1.8,
};

export const PLAYER = {
  radius: 10,
  speed: 132,
  carrySpeed: 116,
  dashSpeed: 420,
  dashTime: 0.2,
  dashCooldown: 2.0,
  interactRange: 56,
  exitRange: 62,
  carryHeatPerSecond: 2,
};

export const GUARD = {
  radius: 11,
  coolRate: 24,
  grace: 0.25,
  suspiciousAt: 18,
  losingTime: 1.6,
  dozeTime: 1.8,
  awayTime: 1.4,
  turnTime: 1.4,
  investigateTime: 2.2,
  closeHide: 48,
  bumpRange: 34,
  halfAngle: 34 * (Math.PI / 180),
  range: 160,
  detectRate: 46,
};

export const PRICES = {
  bank: 1140,
  carry: 1710,
  risk: 570,
  wait: 44,
  waitTime: 3.2,
  dash: 28,
  coin: 18,
  coinRange: 96,
  coinNoise: 150,
  coinDistract: 2.2,
  brakePause: 6.0,
  brakeNoise: 260,
  brakeWary: 28,
  brakeDistract: 2.4,
};

export const GRADE = {
  ghostPeak: 60,
  swiftFactor: 1.0,
  aTimeFactor: 1.25,
  aPeak: 85,
  sTollMax: 44,
};

export const MEDALS = [
  { id: 'ghost', name: 'GHOST', rule: 'peak WARY ≤ 60%' },
  { id: 'swift', name: 'SWIFT', rule: 'time ≤ par' },
  { id: 'carry', name: 'CARRY', rule: 'exit carrying the case' },
];

export const PALETTE = {
  backdrop: '#0b0d18',
  header: '#14182b',
  headerLine: '#2c3354',
  panel: '#101426',
  panel2: '#151a31',
  card: '#1a2038',
  cardLine: '#303a63',
  wall: '#1b2138',
  wallTrim: '#2b3456',
  wallLight: '#39456e',
  floor: '#6b4f3a',
  floorDark: '#5b4231',
  floorLight: '#7b5b43',
  floorLine: '#4c3628',
  aisle: '#7a5a42',
  band: '#171a4a',
  bandInner: '#23276a',
  bandEdge: '#6f7cff',
  cone: '#f01e28',
  coneEdge: '#ff6b5e',
  exit: '#18e06a',
  exitDark: '#0a5a2c',
  exitText: '#06240f',
  gold: '#ffd24a',
  goldDark: '#9a6a12',
  goldSoft: '#f2c14e',
  text: '#f4efe2',
  muted: '#a9b0c8',
  dim: '#7f88a8',
  teal: '#2fd6c9',
  red: '#ff4d4d',
  green: '#35e07f',
  amber: '#ffb347',
  nearMiss: '#3a1a22',
  nearMissLine: '#ff6b5e',
  footer: '#0f1324',
  route: '#0b0e1c',
  player: '#f4c27a',
  playerDark: '#2a1a12',
  scarf: '#2fd6c9',
  ink: '#0b0d18',
  white: '#ffffff',
};

export const FONT = 'system-ui, "Segoe UI", Arial, sans-serif';
export const MONO = '"Cascadia Mono", "Consolas", "Courier New", monospace';

export const GUARD_STYLE = {
  mara: { name: 'MARA', coat: '#2b2f6b', trim: '#d9a441', skin: '#d9b08c', shape: 'tall', turnSign: 1, quirk: 'doze' },
  ivo: { name: 'IVO', coat: '#27484a', trim: '#c9a24a', skin: '#c69a76', shape: 'broad', turnSign: 1, quirk: 'away' },
  petr: { name: 'PETR', coat: '#4a3b2a', trim: '#b88a3a', skin: '#d0a57e', shape: 'hunched', turnSign: -1, quirk: 'turn' },
  sana: { name: 'SANA', coat: '#4b2b52', trim: '#e0b04a', skin: '#d8ad8a', shape: 'slim', turnSign: 1, quirk: 'away' },
};

export const GUARD_ORDER = ['mara', 'ivo', 'petr', 'sana'];

export const SAVE_KEY = 'night-train.save.v1';
