// Every tuning number, layout rectangle and colour for THE NIGHT TRAIN. The game is drawn on a
// fixed 1024x640 logical sheet and scaled to the window, so the cover layout and the play rules
// share one coordinate system.

export const STEP = 1 / 60;
export const VIEW = { width: 1024, height: 640 };

export const LAYOUT = {
  header: { x: 0, y: 0, w: 1024, h: 34 },
  playfield: { x: 8, y: 34, w: 864, h: 452 },
  floor: { x: 18, y: 44, w: 844, h: 432 },
  rail: { x: 888, y: 34, w: 132, h: 566 },
  nearMiss: { x: 8, y: 486, w: 864, h: 60 },
  nextMove: { x: 8, y: 546, w: 864, h: 54 },
  footer: { x: 0, y: 600, w: 1024, h: 40 },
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
  halfAngle: 21 * (Math.PI / 180),
  range: 156,
  detectRate: 140,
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
  { id: 'ghost', name: 'GHOST', rule: 'peak WARY <= 60%' },
  { id: 'swift', name: 'SWIFT', rule: 'time <= par' },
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
  wallDark: '#101424',
  wallTrim: '#2b3456',
  wallLight: '#4a5a8a',
  wallBrass: '#c99a4a',
  floor: '#7a5a42',
  floorDark: '#5b4231',
  floorLight: '#8d6a4d',
  floorLine: '#4c3628',
  aisle: '#8a6a4e',
  band: '#14184a',
  bandInner: '#23276a',
  bandEdge: '#7f8cff',
  coneAmber: '#ffb020',
  coneRed: '#ff2a2a',
  coneEdge: '#fff6e0',
  coneOutline: '#3a0a0a',
  exit: '#1cf2b0',
  exitBright: '#8affdd',
  exitDark: '#063a2a',
  exitText: '#04231a',
  gold: '#ffd24a',
  goldDark: '#9a6a12',
  goldSoft: '#f2c14e',
  text: '#f4efe2',
  muted: '#b8bfd6',
  dim: '#8a94b4',
  teal: '#2fd6c9',
  red: '#ff4d4d',
  green: '#35e07f',
  amber: '#ffb347',
  nearMiss: '#3a1a22',
  nearMissLine: '#ff6b5e',
  footer: '#0f1324',
  player: '#ffd08a',
  playerDark: '#2a1a12',
  playerOutline: '#ffffff',
  scarf: '#22e0d0',
  ink: '#0b0d18',
  white: '#ffffff',
  alarm: '#ff3b3b',
};

export const FONT = 'system-ui, "Segoe UI", Arial, sans-serif';
export const MONO = '"Cascadia Mono", "Consolas", "Courier New", monospace';
export const SERIF = 'Georgia, "Times New Roman", serif';

export const GUARD_STYLE = {
  mara: { name: 'MARA', coat: '#2b3f8f', coatDark: '#1a2760', trim: '#ffd24a', skin: '#e0b58c', shape: 'tall', quirk: 'doze' },
  ivo: { name: 'IVO', coat: '#1f6b5e', coatDark: '#12443b', trim: '#ffd24a', skin: '#d2a47c', shape: 'broad', quirk: 'away' },
  petr: { name: 'PETR', coat: '#8a4f2a', coatDark: '#58301a', trim: '#ffcf6a', skin: '#d8ac84', shape: 'hunched', quirk: 'turn' },
  sana: { name: 'SANA', coat: '#6a2f7a', coatDark: '#421b4d', trim: '#ffd24a', skin: '#e2b692', shape: 'slim', quirk: 'away' },
};

export const GUARD_ORDER = ['mara', 'ivo', 'petr', 'sana'];

export const SAVE_KEY = 'night-train.save.v2';
