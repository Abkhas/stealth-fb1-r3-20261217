// Keyboard input: a tiny edge-triggered tracker. Held keys drive movement; pressed keys are
// consumed once per frame by the app for discrete actions (bank, carry, wait, coin, dash,
// brake, pause, confirm, screen switches).
const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

export function createInput(target) {
  const held = new Set();
  const pressed = new Set();
  const el = target ?? window;

  function onKeyDown(e) {
    if (PREVENT.has(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
  }
  function onKeyUp(e) {
    held.delete(e.code);
  }
  function onBlur() {
    held.clear();
  }
  el.addEventListener('keydown', onKeyDown);
  el.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    down(code) {
      return held.has(code);
    },
    wasPressed(code) {
      return pressed.has(code);
    },
    axis() {
      let mx = 0;
      let my = 0;
      for (const code of held) {
        const v = MOVE_KEYS[code];
        if (v) {
          mx += v[0];
          my += v[1];
        }
      }
      const len = Math.hypot(mx, my);
      if (len > 1e-6) {
        mx /= len;
        my /= len;
      }
      return { mx, my };
    },
    endFrame() {
      pressed.clear();
    },
    destroy() {
      el.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
