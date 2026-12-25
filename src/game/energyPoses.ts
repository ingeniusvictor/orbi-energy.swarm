/**
 * ES-20A — ENERGY seen from every side it can look to.
 *
 * Its 3D model used to be rendered live and copied from a WebGL canvas into the
 * battlefield on every frame: the one step where a phone has to stop and wait
 * for its graphics card. The pose depends only on where ENERGY looks, so the
 * same model, lights and camera were photographed once (art/blender/
 * energy_poses.mjs) and the battlefield just picks the picture.
 */
import { getForgedArt } from "./forgedArt";

export const POSE_COLUMNS = 13;
export const POSE_ROWS = 7;
export const POSE_CELL = 144;
/** The sheet was taken with a wider view than the live one, so nothing is cut. */
export const POSE_MARGIN = 1.2;
/** The live renderer eased towards the threat at this pace. */
const EASE_PER_SECOND = 6.5;

const unit = (value: number) => Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;

/** The two neighbouring pictures and how much of the second one shows. */
export const pickPose = (lookX: number, lookY: number): { column: number; next: number; blend: number; row: number } => {
  const across = (unit(lookX) + 1) / 2 * (POSE_COLUMNS - 1);
  const column = Math.min(POSE_COLUMNS - 1, Math.floor(across));
  return {
    column, next: Math.min(POSE_COLUMNS - 1, column + 1), blend: across - column,
    row: Math.round((unit(lookY) + 1) / 2 * (POSE_ROWS - 1)),
  };
};

export interface Gaze { x: number; y: number; atMs: number }
export const createGaze = (): Gaze => ({ x: 0, y: 0, atMs: 0 });
/** Turns the head gradually; a pause or a new run never makes it jump. */
export const easeGaze = (gaze: Gaze, lookX: number, lookY: number, nowMs: number, paused: boolean): void => {
  const elapsed = gaze.atMs > 0 ? Math.min(0.1, Math.max(0, nowMs - gaze.atMs) / 1000) : 0;
  gaze.atMs = nowMs;
  if (paused) return;
  const share = 1 - Math.exp(-elapsed * EASE_PER_SECOND);
  gaze.x += (unit(lookX) - gaze.x) * share;
  gaze.y += (unit(lookY) - gaze.y) * share;
};

const gaze = createGaze();

export const drawEnergyPose = (
  ctx: CanvasRenderingContext2D,
  options: {
    x: number; y: number; time: number; paused: boolean; lookX: number; lookY: number;
    bankRadians: number; damageHighlightStrength: number; size: number;
  },
): boolean => {
  const sheet = getForgedArt("energyPoses");
  if (!sheet) return false;
  easeGaze(gaze, options.lookX, options.lookY, options.time, options.paused);
  const { column, next, blend, row } = pickPose(gaze.x, gaze.y);
  const size = options.size * POSE_MARGIN, half = size / 2;
  const hover = -Math.sin(options.time * 0.00081) * size * 0.0094;
  const paint = (cell: number) => ctx.drawImage(
    sheet, cell * POSE_CELL, row * POSE_CELL, POSE_CELL, POSE_CELL, -half, -half + hover, size, size);
  ctx.save();
  ctx.translate(options.x, options.y);
  ctx.rotate(Math.max(-0.16, Math.min(0.16, options.bankRadians)));
  paint(column);
  if (blend > 0.04 && next !== column) {
    ctx.globalAlpha = blend;
    paint(next);
    ctx.globalAlpha = 1;
  }
  if (options.damageHighlightStrength > 0) {
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = options.damageHighlightStrength * 0.28;
    paint(blend > 0.5 ? next : column);
  }
  ctx.restore();
  return true;
};
