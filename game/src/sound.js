// Sound: tiny Web Audio synth for the handful of cues (steal, bank, carry, alarm, near miss,
// coin, dash, brake, exit, click). Created lazily on the first user gesture; mute is respected.
export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (err) {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, start, dur, type, gain) {
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') ac.resume();
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime + start);
      g.gain.setValueAtTime(0.0001, ac.currentTime + start);
      g.gain.exponentialRampToValueAtTime(gain || 0.08, ac.currentTime + start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(ac.currentTime + start);
      osc.stop(ac.currentTime + start + dur + 0.03);
    } catch (err) {
      // audio is optional
    }
  }

  const cues = {
    click: () => tone(520, 0, 0.06, 'triangle', 0.05),
    bank: () => {
      tone(660, 0, 0.12, 'triangle', 0.08);
      tone(990, 0.09, 0.16, 'triangle', 0.08);
    },
    carry: () => {
      tone(440, 0, 0.1, 'sawtooth', 0.05);
      tone(330, 0.08, 0.16, 'sawtooth', 0.05);
    },
    coin: () => {
      tone(1320, 0, 0.07, 'square', 0.035);
      tone(1760, 0.06, 0.1, 'square', 0.03);
    },
    dash: () => tone(220, 0, 0.14, 'sawtooth', 0.05),
    wait: () => tone(392, 0, 0.2, 'sine', 0.05),
    brake: () => {
      tone(180, 0, 0.3, 'sawtooth', 0.07);
      tone(120, 0.12, 0.4, 'sawtooth', 0.06);
    },
    nearmiss: () => tone(740, 0, 0.1, 'square', 0.04),
    alarm: () => {
      tone(880, 0, 0.16, 'square', 0.07);
      tone(660, 0.16, 0.2, 'square', 0.07);
      tone(440, 0.36, 0.3, 'square', 0.07);
    },
    exit: () => {
      tone(523, 0, 0.12, 'triangle', 0.08);
      tone(659, 0.1, 0.12, 'triangle', 0.08);
      tone(784, 0.2, 0.24, 'triangle', 0.08);
    },
  };

  return {
    play(name) {
      if (muted) return;
      const fn = cues[name];
      if (fn) fn();
    },
    setMuted(v) {
      muted = Boolean(v);
    },
    isMuted() {
      return muted;
    },
  };
}
