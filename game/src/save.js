// Saved progress in localStorage: best grade, best time, best peak, medals and tolls for every
// level, plus the last level played and mute flag. Falls back to memory when storage is off.
import { LEVEL_COUNT, MEDALS_PER_LEVEL } from './campaign.js';
import { SAVE_KEY } from './config.js';

const GRADE_RANK = { F: 0, B: 1, A: 2, S: 3 };

export function emptySave() {
  return {
    version: 1,
    lastLevel: 0,
    muted: false,
    levels: {},
  };
}

export function loadSave(storage) {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return emptySave();
    const raw = store.getItem(SAVE_KEY);
    if (!raw) return emptySave();
    const data = JSON.parse(raw);
    const save = emptySave();
    if (typeof data.lastLevel === 'number') save.lastLevel = Math.max(0, Math.min(LEVEL_COUNT - 1, Math.floor(data.lastLevel)));
    save.muted = Boolean(data.muted);
    if (data.levels && typeof data.levels === 'object') {
      for (const key of Object.keys(data.levels)) {
        const idx = Number(key);
        if (!Number.isInteger(idx) || idx < 0 || idx >= LEVEL_COUNT) continue;
        const rec = data.levels[key];
        if (!rec || typeof rec !== 'object') continue;
        save.levels[idx] = {
          grade: GRADE_RANK[rec.grade] !== undefined ? rec.grade : 'F',
          bestTime: typeof rec.bestTime === 'number' ? rec.bestTime : null,
          bestPeak: typeof rec.bestPeak === 'number' ? rec.bestPeak : null,
          bestNet: typeof rec.bestNet === 'number' ? rec.bestNet : null,
          medals: {
            ghost: Boolean(rec.medals && rec.medals.ghost),
            swift: Boolean(rec.medals && rec.medals.swift),
            carry: Boolean(rec.medals && rec.medals.carry),
          },
        };
      }
    }
    return save;
  } catch (err) {
    return emptySave();
  }
}

export function writeSave(save, storage) {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return false;
    store.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch (err) {
    return false;
  }
}

export function recordResult(save, ledger) {
  const idx = ledger.levelIndex;
  const prev = save.levels[idx] || { grade: 'F', bestTime: null, bestPeak: null, bestNet: null, medals: { ghost: false, swift: false, carry: false } };
  const next = {
    grade: GRADE_RANK[ledger.grade] > GRADE_RANK[prev.grade] ? ledger.grade : prev.grade,
    bestTime: prev.bestTime === null || ledger.time < prev.bestTime ? ledger.time : prev.bestTime,
    bestPeak: prev.bestPeak === null || ledger.peak < prev.bestPeak ? ledger.peak : prev.bestPeak,
    bestNet: ledger.payout.net > (prev.bestNet ?? -Infinity) ? ledger.payout.net : prev.bestNet,
    medals: {
      ghost: prev.medals.ghost || ledger.medals.ghost,
      swift: prev.medals.swift || ledger.medals.swift,
      carry: prev.medals.carry || ledger.medals.carry,
    },
  };
  save.levels[idx] = next;
  save.lastLevel = idx;
  return next;
}

export function countMedals(save) {
  let n = 0;
  for (const key of Object.keys(save.levels)) {
    const m = save.levels[key].medals;
    n += (m.ghost ? 1 : 0) + (m.swift ? 1 : 0) + (m.carry ? 1 : 0);
  }
  return n;
}

export function countCleared(save) {
  let n = 0;
  for (const key of Object.keys(save.levels)) {
    if (save.levels[key].grade !== 'F') n += 1;
  }
  return n;
}

export function hasMedal(save, index, medalId) {
  const rec = save.levels[index];
  return Boolean(rec && rec.medals && rec.medals[medalId]);
}

export function medalTotalSlots() {
  return LEVEL_COUNT * MEDALS_PER_LEVEL;
}

// A small seeded demo save for the almanac screenshot and for first-time visitors who want to
// see the ledger populated. It never overwrites real progress: only used when save is empty.
export function demoProgress() {
  const save = emptySave();
  const grades = ['S', 'S', 'A', 'S', 'B', 'A', 'S', 'A', 'S', 'B', 'A', 'S', 'S', 'A', 'B', 'S', 'A', 'S', 'B', 'A', 'S', 'S', 'A', 'B', 'S', 'A', 'S', 'A', 'B', 'S'];
  for (let i = 0; i < grades.length; i += 1) {
    const g = grades[i];
    save.levels[i] = {
      grade: g,
      bestTime: 21 + (i % 7) * 0.9,
      bestPeak: g === 'S' ? 28 + (i % 5) * 5 : 62 + (i % 4) * 6,
      bestNet: 1140 - 44 + (i % 3) * 18,
      medals: { ghost: g === 'S', swift: g === 'S' || g === 'A', carry: i % 4 === 3 },
    };
  }
  save.lastLevel = grades.length;
  return save;
}
