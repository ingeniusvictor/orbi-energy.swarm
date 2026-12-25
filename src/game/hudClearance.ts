/**
 * ES-17D — the radar lives in the top right corner and is drawn last. In a
 * narrow window a centred sentence reaches it, so the sentence goes below.
 */
export interface HudView { left: number; top: number; right: number; bottom: number }

/** Space the radar takes from the top right corner, in view units; 0 when off. */
export type RadarReach = number;
export const RADAR_PAD = 12;
export const radarSize = (mode: string, inHand = false): number =>
  mode === "FULL" ? (inHand ? 108 : 130) : (inHand ? 74 : 90);
export const radarReach = (mode: string, inHand = false): RadarReach =>
  mode === "OFF" ? 0 : radarSize(mode, inHand) + RADAR_PAD;

/**
 * Baseline for a centred text of `halfWidth` whose lines go from `rise` above
 * the baseline to `drop` below it.
 */
export const clearOfRadar = (
  view: HudView, radar: RadarReach, x: number, y: number,
  halfWidth: number, rise: number, drop = 0,
): number => {
  if (radar <= 0) return y;
  const besides = x + halfWidth <= view.right - radar - 6;
  const below = y - rise >= view.top + radar + 4;
  const above = y + drop < view.top + RADAR_PAD;
  return besides || below || above ? y : view.top + radar + 6 + rise;
};
