/**
 * ES-20D: the battlefield on a screen held upright.
 *
 * Seen that way the arena is nearly as tall as the view, so three things that
 * a wide screen never needed have to be decided: how far the camera may look
 * past the border (the thumbs cover the bottom of the screen, and ENERGY must
 * be able to stand above them), where an enemy can enter without appearing in
 * plain sight, and which part of the view is really free to look at.
 */
export interface Reach { min: number; max: number }

/** Where the camera may stand along one axis. A view larger than the world is centered. */
export const cameraReach = (world: number, shown: number, before = 0, after = 0): Reach => {
  const min = 0 - before, max = world - shown + after;
  if (max >= min) return { min, max };
  const middle = (min + max) / 2;
  return { min: middle, max: middle };
};

export const clampTo = (value: number, reach: Reach): number =>
  Math.max(reach.min, Math.min(reach.max, value));

/** View units an upright screen covers: the cards above, the thumb controls below. */
export const TALL_TOP = 92;
export const TALL_THUMBS = 184;
/** From the bottom of the screen to the line a notice is written on, just above the first button. */
const NOTICE_RISE = 252;
/** Part of the view a notice leaves under itself. */
export const noticeShare = (compact: boolean): number => compact ? 0.17 : 0.12;
/**
 * Where the free part of an upright screen ends for whoever writes a notice:
 * its words fall between the swarm, which flies above, and the thumbs.
 */
export const noticeFloor = (height: number, top: number, compact: boolean): number => {
  const share = noticeShare(compact);
  return (height - NOTICE_RISE - share * top) / (1 - share);
};
/** A tall window with a mouse has nothing below, only a little air. */
export const TALL_AIR = 34;

export type SpawnSide = 0 | 1 | 2 | 3;

/**
 * Top, right, bottom or left, but only among those that still have world
 * beyond the view. With all four free the roll means what it always meant.
 */
export const pickSpawnSide = (
  roll: number, view: { left: number; top: number; right: number; bottom: number },
  world: { width: number; height: number }, room = 40,
): SpawnSide => {
  const open: SpawnSide[] = [];
  if (view.top >= room) open.push(0);
  if (world.width - view.right >= room) open.push(1);
  if (world.height - view.bottom >= room) open.push(2);
  if (view.left >= room) open.push(3);
  const sides: readonly SpawnSide[] = open.length > 0 ? open : [0, 1, 2, 3];
  return sides[Math.min(sides.length - 1, Math.max(0, Math.floor(roll * sides.length)))];
};
