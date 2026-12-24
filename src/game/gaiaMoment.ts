import { drawGlow } from "./forgedArt";
import { drawForgedOrbi } from "./forgedOrbis";
import { getOrbiEnergyDefinition, ORBI_COLLECTIBLE_ENERGY_IDS } from "./orbiEnergyCanon";

/**
 * ES-14E — the milestone of a run deserves two seconds of its own. Nine
 * energies spiral into ENERGY, GAIA opens and its light clears the field.
 */
export const GAIA_MOMENT_MS = 2_600;
/** Share of the scene spent gathering; the rest is the bloom. */
export const GAIA_GATHER = 0.66;
export const GAIA_TIME_SCALE = 0.1;

export interface GaiaMomentFrame {
  progress: number;
  gather: number;
  bloom: number;
}
export const projectGaiaMoment = (remainingMs: number): GaiaMomentFrame => {
  const progress = Math.max(0, Math.min(1, 1 - remainingMs / GAIA_MOMENT_MS));
  return {
    progress,
    gather: Math.min(1, progress / GAIA_GATHER),
    bloom: Math.max(0, (progress - GAIA_GATHER) / (1 - GAIA_GATHER)),
  };
};

export const drawGaiaMoment = (
  ctx: CanvasRenderingContext2D, remainingMs: number, x: number, y: number,
  timeMs: number, title: string, softFlash: boolean, viewTop: number,
): void => {
  if (remainingMs <= 0) return;
  const { progress, gather, bloom } = projectGaiaMoment(remainingMs);
  const fade = Math.min(1, progress * 6) * (1 - bloom * 0.9);
  ctx.save();
  ctx.shadowBlur = 0;
  // The world steps back so the nine energies own the stage.
  ctx.fillStyle = `rgba(2,10,14,${0.62 * fade})`;
  ctx.fillRect(x - 1400, y - 1000, 2800, 2000);
  const eased = gather * gather * (3 - 2 * gather);
  const radius = 215 * (1 - eased) + 10;
  const turn = eased * Math.PI * 2.6 + progress * 1.2;
  const gaia = getOrbiEnergyDefinition("GAIA");
  if (bloom < 1) {
    ORBI_COLLECTIBLE_ENERGY_IDS.forEach((energyId, index) => {
      const energy = getOrbiEnergyDefinition(energyId);
      const angle = turn + index * (Math.PI * 2 / ORBI_COLLECTIBLE_ENERGY_IDS.length);
      ctx.globalAlpha = 1 - bloom;
      for (let trail = 5; trail > 0; trail -= 1) {
        const back = angle - trail * 0.13 * (0.4 + eased);
        const wide = radius + trail * 7;
        drawGlow(ctx, x + Math.cos(back) * wide, y + Math.sin(back) * wide * 0.82,
          22 - trail * 2.6, energy.color, 0.5 - trail * 0.07);
      }
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius * 0.82;
      ctx.save();
      ctx.translate(px, py);
      const scale = 1.75 - eased * 0.95;
      ctx.scale(scale, scale);
      drawGlow(ctx, 0, 0, 30, energy.color, 0.7);
      drawForgedOrbi(ctx, { energyId, color: energy.color, evolutionStage: 4, flashTicks: 0,
        x: 0, y: 0, targetX: 0, targetY: 0 }, index, timeMs, 0);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    drawGlow(ctx, x, y, 60 + eased * 150, gaia.color, 0.25 + eased * 0.6);
  }
  if (bloom > 0) {
    const open = 1 - (1 - bloom) ** 3;
    const power = softFlash ? 0.4 : 0.85;
    drawGlow(ctx, x, y, 200 + open * 620, "#d9f99d", (1 - bloom) * power);
    drawGlow(ctx, x, y, 90 + open * 120, "#ffffff", (1 - bloom) * power);
    ctx.globalCompositeOperation = "lighter";
    for (let ring = 0; ring < 3; ring += 1) {
      const local = Math.max(0, Math.min(1, open * 1.25 - ring * 0.14));
      if (local <= 0) continue;
      ctx.globalAlpha = (1 - local) * 0.9;
      ctx.lineWidth = 16 * (1 - local) + 1;
      ctx.strokeStyle = ring === 1 ? "#fef9c3" : gaia.color;
      ctx.beginPath();
      ctx.arc(x, y, 40 + local * 560, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  const words = Math.min(1, progress * 3) * (1 - Math.max(0, bloom - 0.55) / 0.45);
  ctx.globalAlpha = Math.max(0, words);
  ctx.font = "900 34px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(2,20,14,0.9)";
  const titleY = y - 128 < viewTop + 58 ? y + 170 : y - 128;
  ctx.strokeText(title, x, titleY);
  ctx.fillStyle = "#ecfccb";
  ctx.fillText(title, x, titleY);
  ctx.restore();
};
