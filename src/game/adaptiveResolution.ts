/**
 * ES-14C — the scene now renders at the size it is shown instead of a fixed
 * 480 lines. If a device cannot hold that, this lowers only the resolution,
 * step by step, and gives it back when pixels were not the bottleneck.
 */
export const RESOLUTION_STEPS = [2, 1.6, 1.3, 1] as const;
export const SAMPLE_FRAMES = 90;
/** Slower than ~50 FPS on average counts as struggling. */
export const SLOW_FRAME_MS = 20;
const MIN_GAIN = 0.92;

export interface AdaptiveResolutionState {
  step: number;
  count: number;
  totalMs: number;
  /** Average before the last step down, to check that it helped. */
  beforeMs: number | null;
  locked: boolean;
}

export const createAdaptiveResolution = (): AdaptiveResolutionState =>
  ({ step: 0, count: 0, totalMs: 0, beforeMs: null, locked: false });

export const getAdaptiveCap = (state: AdaptiveResolutionState): number =>
  RESOLUTION_STEPS[state.step];

/** Feeds one frame interval. Returns true when the cap changed. */
export const sampleFrame = (
  state: AdaptiveResolutionState, frameMs: number, samples: number = SAMPLE_FRAMES,
): boolean => {
  // Hidden tabs and loading hitches say nothing about drawing cost.
  if (state.locked || !(frameMs > 0) || frameMs > 250) return false;
  state.count += 1;
  state.totalMs += frameMs;
  if (state.count < samples) return false;
  const average = state.totalMs / state.count;
  state.count = 0;
  state.totalMs = 0;
  if (state.beforeMs !== null && average > state.beforeMs * MIN_GAIN) {
    // Fewer pixels did not help: the limit is elsewhere (battery saver, CPU).
    state.step -= 1;
    state.beforeMs = null;
    state.locked = true;
    return true;
  }
  state.beforeMs = null;
  if (average <= SLOW_FRAME_MS || state.step >= RESOLUTION_STEPS.length - 1) return false;
  state.beforeMs = average;
  state.step += 1;
  return true;
};

/** Device pixels needed per logical unit at the size actually on screen. */
export const getDisplayDpr = (
  rawDpr: number, shownHeight: number, logicalHeight: number,
): number => {
  const dpr = Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1;
  const zoom = shownHeight > 0 && logicalHeight > 0 ? shownHeight / logicalHeight : 1;
  return dpr * zoom;
};
