import { drawGlow } from "./forgedArt";
import type { SkyId } from "./logbook";
import { drawNebula } from "./thirdElementArt";

export interface TrailPoint { x: number; y: number; atMs: number }
const TRAIL_MS = 1_200;
const TRAIL_POINTS = 18;

/** The light ENERGY leaves behind. It is only light: it touches nothing. */
export const drawTrail = (
  ctx: CanvasRenderingContext2D, kind: SkyId | null, points: TrailPoint[],
  pilot: { x: number; y: number }, time: number, lite: boolean,
): void => {
  if (!kind) return;
  const last = points[points.length - 1];
  if (!last || Math.hypot(last.x - pilot.x, last.y - pilot.y) > 11) points.push({ x: pilot.x, y: pilot.y, atMs: time });
  while (points.length > TRAIL_POINTS || (points[0] && (time - points[0].atMs > TRAIL_MS || points[0].atMs > time))) points.shift();
  ctx.save();
  points.forEach((point, index) => {
    if (lite && index % 2) return;
    const left = Math.max(0, 1 - (time - point.atMs) / TRAIL_MS);
    const side = Math.sin(point.atMs * 0.7 + index) * 9;
    if (kind === "REACTIONS") {
      drawGlow(ctx, point.x + side, point.y + Math.cos(point.atMs) * 9, 9 + 12 * left, index % 2 ? "#fde68a" : "#fb923c", left);
    } else if (kind === "CHAINS") {
      if (index % 3 === 0) drawNebula(ctx, "loose", "#c4b5fd", point.x, point.y, 84, point.atMs * 0.01, 0.8 * left);
    } else if (kind === "PLANTS") {
      drawGlow(ctx, point.x, point.y, 14 + 18 * left, index % 2 ? "#bbf7d0" : "#fef08a", 0.8 * left);
    } else if (kind === "LAWS") {
      ctx.strokeStyle = "#a5f3fc";
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.55 * left;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 6 + 13 * (1 - left), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (kind === "PACTS") {
      // Two lights turning around each other, as whoever made the pact did.
      const turn = point.atMs * 0.016;
      drawGlow(ctx, point.x + Math.cos(turn) * 13, point.y + Math.sin(turn) * 8, 13 * left + 3, "#ffd166", 0.95 * left);
      drawGlow(ctx, point.x - Math.cos(turn) * 13, point.y - Math.sin(turn) * 8, 13 * left + 3, "#ff9ad0", 0.95 * left);
    } else if (kind === "SPACE") {
      // Little crystals that turn slowly as they go out.
      if (index % 2) return;
      ctx.strokeStyle = "#e6faff";
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.9 * left;
      ctx.beginPath();
      for (let arm = 0; arm < 3; arm += 1) {
        const turn = arm * Math.PI / 3 + point.atMs * 0.01 + left, far = 4 + 6 * left;
        ctx.moveTo(point.x + side - Math.cos(turn) * far, point.y - Math.sin(turn) * far);
        ctx.lineTo(point.x + side + Math.cos(turn) * far, point.y + Math.sin(turn) * far);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      const wave = Math.sin(point.atMs * 0.02) * 11;
      drawGlow(ctx, point.x + wave, point.y - wave, 15 * left + 4, "#f0abfc", 0.9 * left);
      drawGlow(ctx, point.x - wave, point.y + wave, 15 * left + 4, "#67e8f9", 0.9 * left);
    }
  });
  ctx.restore();
};
