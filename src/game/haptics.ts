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
/** The same cues on a controller: how strong, and for how long. */
const RUMBLE: Readonly<Record<HapticCue, readonly [strong: number, weak: number, ms: number]>> = {
  HIT: [0.7, 0.4, 160], LOSS: [0.4, 0.7, 240], GAIN: [0, 0.45, 110], IMPACT: [0.55, 0.2, 110], TRIUMPH: [0.5, 0.8, 420],
};
interface RumblePad { vibrationActuator?: { playEffect?(kind: "dual-rumble", how: object): Promise<unknown> } | null }
const rumblePads = (cue: HapticCue): void => {
  if (typeof navigator.getGamepads !== "function") return;
  const [strongMagnitude, weakMagnitude, duration] = RUMBLE[cue];
  for (const pad of navigator.getGamepads() as readonly (RumblePad | null)[]) {
    pad?.vibrationActuator?.playEffect?.("dual-rumble", { duration, strongMagnitude, weakMagnitude })?.catch(() => {});
  }
};
let busyUntil = 0;
let busyRank = 0;

export const pulseHaptic = (
  cue: HapticCue, enabled: boolean, nowMs = typeof performance === "undefined" ? 0 : performance.now(),
): boolean => {
  if (!enabled || typeof navigator === "undefined") return false;
  if (nowMs >= busyUntil || RANK[cue] > busyRank) rumblePads(cue);
  if (typeof navigator.vibrate !== "function") return false;
  // A stronger cue may interrupt a weaker one, never the other way around.
  if (nowMs < busyUntil && RANK[cue] <= busyRank) return false;
  const pattern = HAPTIC_PATTERNS[cue];
  busyUntil = nowMs + pattern.reduce((sum, part) => sum + part, 0) + MIN_GAP_MS;
  busyRank = RANK[cue];
  try { return navigator.vibrate([...pattern]); } catch { return false; }
};
