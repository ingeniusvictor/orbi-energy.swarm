/**
 * ES-18B — RESPIRO.
 *
 * A Perfect Shift earns one breath. Letting it go bends time around ENERGY for
 * a moment: enemies, ORBI, shots and world laws run on the same slow clock, and
 * only the pilot keeps most of its speed. It is never given for waiting.
 */
export const BREATH_MS = 2_800;
export const BREATH_SCALE = 0.3;
export const BREATH_MAX = 2;
/** ENERGY walks at more than half its usual speed while the rest crawls. */
export const BREATH_PILOT_SCALE = 0.66;

export interface BreathState { charges: number; remainingMs: number }
export const createBreath = (): BreathState => ({ charges: 0, remainingMs: 0 });

/** The only way in: a Perfect Shift. */
export const earnBreath = (state: BreathState): void => {
  state.charges = Math.min(BREATH_MAX, state.charges + 1);
};

export const releaseBreath = (state: BreathState): boolean => {
  if (state.charges <= 0 || state.remainingMs > 0) return false;
  state.charges -= 1;
  state.remainingMs = BREATH_MS;
  return true;
};

/** Real time in, game time out. The breath itself is measured in real time. */
export const stepBreath = (state: BreathState, realMs: number): number => {
  if (state.remainingMs <= 0) return realMs;
  const slow = Math.min(realMs, state.remainingMs);
  state.remainingMs -= slow;
  return slow * BREATH_SCALE + (realMs - slow);
};

/** Extra step for the pilot, as a share of what it walked on the slow clock. */
export const breathPilotGain = (state: BreathState): number =>
  state.remainingMs > 0 ? BREATH_PILOT_SCALE / BREATH_SCALE - 1 : 0;
