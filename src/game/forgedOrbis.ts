import { drawGlow, getForgedArt } from "./forgedArt";
import type { OrbiEnergyId, OrbiMember } from "./types";

/**
 * ES-14C — the ORBI of the cover, in combat: gear body per evolution stage
 * plus a dark glass core with the emblem of its energy.
 */
const CELL = 160;
/** The render frames 1.5 body radii to each side; the rest is baked glow. */
const FRAME_RADII = 1.5;
/** Atlas row of each energy; columns are the four bodies and the core. */
export const FORGED_ORBI_ROWS: Readonly<Record<OrbiEnergyId, number>> = {
  FOTON: 0, HYDRO: 1, AERO: 2, TERMO: 3, MAGNE: 4,
  ATON: 5, KINETRIX: 6, H2NOVA: 7, QUANTUM: 8, GAIA: 9,
};
/** Solid radius in world units. Never above 14: 75% of ENERGY's silhouette. */
export const FORGED_ORBI_RADIUS = [10.8, 12, 13.2, 14] as const;

export const getForgedOrbiStage = (stage: number | undefined): 0 | 1 | 2 | 3 =>
  Math.max(0, Math.min(3, Math.floor(stage ?? 1) - 1)) as 0 | 1 | 2 | 3;

export const isForgedOrbiReady = (energyId: OrbiEnergyId | undefined): boolean =>
  energyId !== undefined && FORGED_ORBI_ROWS[energyId] !== undefined && getForgedArt("orbis") !== null;

export const drawForgedOrbi = (
  ctx: CanvasRenderingContext2D,
  member: Pick<OrbiMember, "energyId" | "evolutionStage" | "color" | "flashTicks" |
    "x" | "y" | "targetX" | "targetY">,
  index: number,
  time: number,
  flashStrength: number,
): boolean => {
  const row = member.energyId ? FORGED_ORBI_ROWS[member.energyId] : undefined;
  if (row === undefined) return false;
  const atlas = getForgedArt("orbis");
  if (!atlas) return false;
  const stage = getForgedOrbiStage(member.evolutionStage);
  const beat = Math.sin(time * 0.005 + index * 0.7);
  const radius = FORGED_ORBI_RADIUS[stage] * (0.985 + beat * 0.015);
  const half = radius * FRAME_RADII;
  ctx.shadowBlur = 0;
  if (stage >= 1) drawGlow(ctx, 0, 0, radius * (1.9 + stage * 0.16), member.color, 0.2 + stage * 0.05);
  ctx.save();
  // Bodies turn, slowly and in alternating directions; emblems stay upright.
  ctx.rotate(time * (0.00028 + stage * 0.00012) * (index % 2 ? -1 : 1) + index);
  ctx.drawImage(atlas, stage * CELL, row * CELL, CELL, CELL, -half, -half, half * 2, half * 2);
  ctx.restore();
  // The core looks where the ORBI is heading.
  const dx = member.targetX - member.x;
  const dy = member.targetY - member.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const lean = distance > 1 ? Math.min(1, distance / 40) * radius * 0.07 / distance : 0;
  ctx.drawImage(atlas, 4 * CELL, row * CELL, CELL, CELL,
    -half + dx * lean, -half + dy * lean, half * 2, half * 2);
  if ((member.flashTicks ?? 0) > 0) {
    drawGlow(ctx, 0, 0, radius * 1.5, "#ffffff", 0.25 + 0.4 * flashStrength);
  }
  return true;
};

/** Wild cores show the same emblem the pilot is about to recruit. */
export const drawForgedOrbiCore = (
  ctx: CanvasRenderingContext2D, energyId: OrbiEnergyId | undefined,
  radius: number,
): boolean => {
  const row = energyId ? FORGED_ORBI_ROWS[energyId] : undefined;
  const atlas = row === undefined ? null : getForgedArt("orbis");
  if (!atlas || row === undefined) return false;
  const half = (radius / 0.56) * FRAME_RADII;
  ctx.drawImage(atlas, 4 * CELL, row * CELL, CELL, CELL, -half, -half, half * 2, half * 2);
  return true;
};
