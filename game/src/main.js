// App shell: canvas fit, input, save, sound, the screen state machine (title, almanac, play,
// grade, pause) and the optional ?shot= capture mode used for the delivered screenshots.
import { STEP, VIEW } from './config.js';
import { fitCanvas, beginSheet } from './render-core.js';
import { drawFrame } from './render.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { loadSave, writeSave, recordResult } from './save.js';
import { createLevel } from './level-generator.js';
import { createSimulation, stepSimulation } from './simulation.js';
import { buildShots } from './shots.js';
import { almanacCellAt } from './render-screens.js';
import { LEVEL_COUNT, STOP_COUNT, nextLevelIndex } from './campaign.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(window);
const sound = createSound();

let save = loadSave();
sound.setMuted(save.muted);

let screen = 'title';
let levelIndex = save.lastLevel;
let state = null;
let paused = false;
let helpOpen = false;
let almanacIndex = save.lastLevel;
let almanacState = null;
let lastCue = null;
let endDelay = 0;
let recorded = false;
let acc = 0;
let demoState = null;
let demoIndex = -1;
let shotView = null;

const SOUND_FOR = { caught: 'alarm', spotted: 'click', waitDone: null };

function layout() {
  const dpr = window.devicePixelRatio || 1;
  const ratio = fitCanvas(canvas, dpr);
  const winW = window.innerWidth;
  const winH = window.innerHeight;
  const scale = Math.min(winW / VIEW.width, winH / VIEW.height);
  const w = Math.round(VIEW.width * scale);
  const h = Math.round(VIEW.height * scale);
  canvas.style.position = 'fixed';
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.style.left = `${Math.round((winW - w) / 2)}px`;
  canvas.style.top = `${Math.round((winH - h) / 2)}px`;
  return ratio;
}

function startLevel(idx) {
  levelIndex = Math.max(0, Math.min(LEVEL_COUNT - 1, idx));
  state = createSimulation(createLevel(levelIndex));
  paused = false;
  endDelay = 0;
  recorded = false;
  acc = 0;
  lastCue = null;
  screen = 'play';
}

function syncAlmanacState() {
  const idx = Math.max(0, Math.min(LEVEL_COUNT - 1, almanacIndex));
  const st = createSimulation(createLevel(idx));
  const steps = Math.round(8.0 / STEP);
  for (let i = 0; i < steps; i += 1) stepSimulation(st, { mx: 0, my: 0, actions: {} }, STEP);
  almanacState = st;
}

function openAlmanac() {
  almanacIndex = levelIndex;
  syncAlmanacState();
  screen = 'almanac';
}

function finishRun() {
  if (!recorded && state && state.result) {
    recorded = true;
    recordResult(save, state.result);
    save.lastLevel = levelIndex;
    writeSave(save);
  }
  screen = 'grade';
}

function toggleMute() {
  save.muted = !save.muted;
  sound.setMuted(save.muted);
  writeSave(save);
}

function handleEvents() {
  for (let i = 0; i < state.events.length; i += 1) {
    const ev = state.events[i];
    const cue = SOUND_FOR[ev] !== undefined ? SOUND_FOR[ev] : ev;
    if (cue) sound.play(cue);
    lastCue = ev;
  }
}

function updateDemo(dt) {
  const idx = Math.max(0, Math.min(LEVEL_COUNT - 1, levelIndex));
  if (!demoState || demoIndex !== idx || demoState.time > 26) {
    demoIndex = idx;
    demoState = createSimulation(createLevel(idx));
  }
  const steps = Math.min(6, Math.max(1, Math.round(dt / STEP)));
  for (let i = 0; i < steps && demoState.status === 'play'; i += 1) {
    stepSimulation(demoState, { mx: 0, my: 0, actions: {} }, STEP);
  }
}

function updatePlay(dt) {
  if (paused) {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) paused = false;
    else if (input.wasPressed('KeyR')) startLevel(levelIndex);
    else if (input.wasPressed('KeyA')) openAlmanac();
    else if (input.wasPressed('KeyT')) screen = 'title';
    return;
  }
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
    paused = true;
    return;
  }
  if (state.status !== 'play') {
    endDelay -= dt;
    if (endDelay <= 0) finishRun();
    return;
  }
  const ax = input.axis();
  const actions = {
    wait: input.wasPressed('Space'),
    dash: input.wasPressed('ShiftLeft') || input.wasPressed('ShiftRight'),
    coin: input.wasPressed('KeyQ'),
    brake: input.wasPressed('KeyR'),
    bank: input.wasPressed('KeyE'),
    carry: input.wasPressed('KeyC'),
  };
  acc += dt;
  let first = true;
  while (acc >= STEP && state.status === 'play') {
    stepSimulation(state, { mx: ax.mx, my: ax.my, actions: first ? actions : {} }, STEP);
    first = false;
    acc -= STEP;
    handleEvents();
    if (state.status !== 'play') {
      endDelay = 0.5;
      break;
    }
  }
  if (acc > STEP * 4) acc = 0;
}

function update(dt) {
  if (input.wasPressed('KeyM')) toggleMute();
  if (screen === 'title') {
    if (input.wasPressed('KeyH')) helpOpen = !helpOpen;
    else if (helpOpen && input.wasPressed('Escape')) helpOpen = false;
    else if (!helpOpen && input.wasPressed('KeyA')) openAlmanac();
    else if (input.wasPressed('Enter') || input.wasPressed('NumpadEnter')) startLevel(levelIndex);
    updateDemo(dt);
    return;
  }
  if (screen === 'almanac') {
    if (input.wasPressed('Escape')) screen = 'title';
    else if (input.wasPressed('Enter') || input.wasPressed('NumpadEnter')) startLevel(almanacIndex);
    else if (input.wasPressed('ArrowLeft') || input.wasPressed('KeyA')) { almanacIndex = Math.max(0, almanacIndex - STOP_COUNT); syncAlmanacState(); }
    else if (input.wasPressed('ArrowRight') || input.wasPressed('KeyD')) { almanacIndex = Math.min(LEVEL_COUNT - 1, almanacIndex + STOP_COUNT); syncAlmanacState(); }
    else if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) { almanacIndex = Math.max(0, almanacIndex - 1); syncAlmanacState(); }
    else if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS')) { almanacIndex = Math.min(LEVEL_COUNT - 1, almanacIndex + 1); syncAlmanacState(); }
    return;
  }
  if (screen === 'play') {
    updatePlay(dt);
    return;
  }
  if (screen === 'grade') {
    if (input.wasPressed('Enter') || input.wasPressed('NumpadEnter')) {
      const next = nextLevelIndex(levelIndex);
      if (next === levelIndex) screen = 'title';
      else startLevel(next);
    } else if (input.wasPressed('KeyR')) startLevel(levelIndex);
    else if (input.wasPressed('KeyA')) openAlmanac();
    else if (input.wasPressed('Escape')) screen = 'title';
  }
}

function currentView() {
  if (shotView) return shotView;
  if (screen === 'title') return { screen: 'title', demoState, lastLevel: levelIndex, helpOpen };
  if (screen === 'almanac') return { screen: 'almanac', save, almanacIndex, state: almanacState };
  if (screen === 'play') return { screen: 'play', state, save, ghost: null, lastCue, paused };
  return { screen: 'grade', state, ledger: state ? state.result : null, save, lastLevel: levelIndex };
}

function render() {
  beginSheet(ctx, canvas);
  drawFrame(ctx, currentView());
}

function onPointer(e) {
  if (shotView || screen !== 'almanac') return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const px = ((e.clientX - rect.left) / rect.width) * VIEW.width;
  const py = ((e.clientY - rect.top) / rect.height) * VIEW.height;
  const idx = almanacCellAt(px, py);
  if (idx < 0) return;
  if (idx === almanacIndex) startLevel(idx);
  else {
    almanacIndex = idx;
    syncAlmanacState();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (!shotView) update(dt);
  render();
  input.endFrame();
  window.requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
canvas.addEventListener('pointerdown', onPointer);

layout();
if (shotName) {
  const shots = buildShots();
  shotView = shots[shotName] || null;
}
window.requestAnimationFrame(frame);
if (shotView) {
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      window.__shotReady = true;
    });
  });
}
