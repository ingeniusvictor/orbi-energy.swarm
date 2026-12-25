import { FULL_VIEW_UNITS, viewUnits } from "./closeUp";
import { CANVAS_HEIGHT, CANVAS_WIDTH } from "./constants";

/**
 * UX02: horizontal expansion of the actual world, not a CSS stretch.
 * One world unit measures the same on both axes; the *additional* side of the
 * window exposes more world.
 * ES-20D: held upright, the short side is the width.
 * ES-24A: the battlefield takes the whole window and the indicators float over
 * it. In the hand the short side shows fewer units, so everyone is larger.
 */
export const projectPanoramicCanvasViewport = ({
  width,
  height,
  immersive,
  inHand = false,
}: {
  width: number;
  height: number;
  immersive: boolean;
  inHand?: boolean;
}): { width: number; height: number } => {
  if (!immersive || !Number.isFinite(width) || !Number.isFinite(height) ||
      width <= 0 || height <= 0) {
    return { width: CANVAS_WIDTH, height: FULL_VIEW_UNITS };
  }
  const units = viewUnits(Math.min(width, height), inHand);
  return height > width
    ? { width: units, height: Math.round(units * height / width) }
    : { width: Math.max(1, Math.round(units * width / height)), height: units };
};

const BACKDROP_MIN_WIDTH = 800;
const BACKDROP_MAX_WIDTH = 2400;

/**
 * ES-17C: the painted worlds exist between 800 and 2400 units wide. An almost
 * square window (tablet, game beside another panel) shows less than that and
 * an ultra-wide one more: the first sees the middle, the second a closer look.
 */
export const projectBackdropFrame = (viewWidth: number, viewHeight = CANVAS_HEIGHT): {
  width: number; scale: number; x: number; y: number;
} => {
  const view = Number.isFinite(viewWidth) && viewWidth > 0 ? viewWidth : CANVAS_WIDTH;
  const width = Math.min(BACKDROP_MAX_WIDTH, Math.max(BACKDROP_MIN_WIDTH, view));
  const tall = Number.isFinite(viewHeight) && viewHeight > 0 ? viewHeight : CANVAS_HEIGHT;
  const scale = Math.max(1, view / width, tall / CANVAS_HEIGHT);
  return {
    width, scale,
    x: (view - width * scale) / 2,
    y: (tall - CANVAS_HEIGHT * scale) / 2,
  };
};
