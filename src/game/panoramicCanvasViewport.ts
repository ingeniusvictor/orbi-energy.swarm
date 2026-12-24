import { CANVAS_HEIGHT, CANVAS_WIDTH } from "./constants";

/**
 * UX02: horizontal expansion of the actual world, not a CSS stretch.
 * Height remains the original 480 world-view pixels, preserving ship,
 * projectile and hazard sizes. The *additional* width exposes more world.
 * The compact HUD is outside the stage and consumes 42/45 visual CSS pixels.
 * Sizing follows the same visual viewport as UX01's fullscreen stage.
 * ES-20D: held upright, the short side is the width, and it is the one that
 * shows 480 units; the extra height shows more world.
 */
export const projectPanoramicCanvasViewport = ({
  width,
  height,
  immersive,
}: {
  width: number;
  height: number;
  immersive: boolean;
}): { width: number; height: number } => {
  if (!immersive || !Number.isFinite(width) || !Number.isFinite(height) ||
      width <= 0 || height <= 0) {
    return { width: CANVAS_WIDTH, height: CANVAS_HEIGHT };
  }
  const hud = height <= 390 ? 42 : 45;
  const stageHeight = Math.max(1, height - hud);
  if (stageHeight > width) {
    return { width: CANVAS_HEIGHT, height: Math.round(CANVAS_HEIGHT * stageHeight / width) };
  }
  return {
    // A wider viewport draws more *world*, never scales one world unit
    // differently on X/Y; keep a fixed 480-unit vertical field of view.
    width: Math.max(1, Math.round(CANVAS_HEIGHT * width / stageHeight)),
    height: CANVAS_HEIGHT,
  };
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
