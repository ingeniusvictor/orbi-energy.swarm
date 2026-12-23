import { drawGlow, getForgedArt } from "./forgedArt";
import { projectFotonIntegrityVisual } from "./fotonTacticalRenderer";

/** Same visual footprint as the GLB body, so nothing jumps when it arrives. */
export const FORGED_ENERGY_SIZE = 40;
const RING_RADIUS = 22.5;

/**
 * ENERGY rendered from its own GLB, for the seconds the model takes to load and
 * for devices without WebGL. Returns false until the sprite itself is ready.
 */
export const drawForgedEnergy = (
  ctx: CanvasRenderingContext2D,
  options: {
    x: number; y: number; time: number; shieldRatio: number;
    damageHighlightStrength: number; movementBankRadians: number;
  },
): boolean => {
  const sprite = getForgedArt("energy");
  if (!sprite) return false;
  const integrity = projectFotonIntegrityVisual(options.shieldRatio);
  const half = FORGED_ENERGY_SIZE / 2;
  ctx.save();
  ctx.translate(options.x, options.y);
  drawGlow(ctx, 0, 0, 30, integrity.color, 0.3);
  // The integrity ring says what the Dyson halo says when the GLB is present.
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "rgba(30,41,59,0.75)";
  ctx.beginPath();
  ctx.arc(0, 0, RING_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  if (integrity.ratio > 0) {
    ctx.strokeStyle = integrity.color;
    ctx.beginPath();
    ctx.arc(0, 0, RING_RADIUS, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * integrity.ratio);
    ctx.stroke();
  }
  ctx.rotate(Math.max(-.16, Math.min(.16, options.movementBankRadians)));
  const hover = Math.sin(options.time * 0.004) * 0.6;
  ctx.drawImage(sprite, -half, -half + hover, FORGED_ENERGY_SIZE, FORGED_ENERGY_SIZE);
  if (options.damageHighlightStrength > 0) {
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = Math.min(1, options.damageHighlightStrength) * 0.4;
    ctx.drawImage(sprite, -half, -half + hover, FORGED_ENERGY_SIZE, FORGED_ENERGY_SIZE);
  }
  ctx.restore();
  return true;
};
