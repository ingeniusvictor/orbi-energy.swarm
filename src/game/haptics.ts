/**
 * ES-14E — short touches for moments that decide something. Silent on devices
 * without a motor, when the pilot turned vibration off, and in between pulses.
 */
export type HapticCue = "HIT" | "LOSS" | "GAIN" | "IMPACT" | "TRIUMPH";
export const HAPTIC_PATTERNS: Readonly<Record<HapticCue, readonly number[]>> = {
  HIT: [28],
  LOSS: [18, 40, 50],
  GAIN: [14, 34, 22],
  IMPACT: [20],
  TRIUMPH: [30, 50, 30, 50, 90],
};
const RANK: Readonly<Record<HapticCue, number>> = { IMPACT: 0, HIT: 1, GAIN: 2, LOSS: 3, TRIUMPH: 4 };
const MIN_GAP_MS = 120;
let busyUntil = 0;
let busyRank = 0;

export const pulseHaptic = (
  cue: HapticCue, enabled: boolean, nowMs = typeof performance === "undefined" ? 0 : performance.now(),
): boolean => {
  if (!enabled || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return false;
  // A stronger cue may interrupt a weaker one, never the other way around.
  if (nowMs < busyUntil && RANK[cue] <= busyRank) return false;
  const pattern = HAPTIC_PATTERNS[cue];
  busyUntil = nowMs + pattern.reduce((sum, part) => sum + part, 0) + MIN_GAP_MS;
  busyRank = RANK[cue];
  try { return navigator.vibrate([...pattern]); } catch { return false; }
};
