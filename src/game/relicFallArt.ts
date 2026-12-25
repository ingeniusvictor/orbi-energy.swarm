import { drawGlow, getForgedArt } from "./forgedArt";
import {
  ABSORB_MS, projectRelicFall, RELIC_CELL, RELIC_COLUMNS, RELIC_TONES, UPGRADE_RELICS,
} from "./upgradeRelics";
import type { UpgradeCategory } from "./upgrades";

/** The body chosen on the upgrade screen falls into ENERGY. False once it is inside. */
export const drawRelicFall = (
  ctx: CanvasRenderingContext2D, fall: { id: string; category: UpgradeCategory; startedMs: number },
  player: { x: number; y: number }, timeMs: number,
): boolean => {
  const age = timeMs - fall.startedMs;
  const relic = UPGRADE_RELICS[fall.id];
  if (!relic || age < 0 || age >= ABSORB_MS) return false;
  const { x, y, scale, alpha, turn } = projectRelicFall(age);
  const tone = RELIC_TONES[fall.category];
  const size = 150 * scale;
  drawGlow(ctx, player.x, player.y, 40 + (1 - scale) * 70, tone, 0.35 + (1 - scale) * 0.5);
  for (let index = 1; index <= 5; index += 1) {
    const past = projectRelicFall(age - index * 34);
    drawGlow(ctx, player.x + past.x, player.y + past.y, size * (0.42 - index * 0.05), tone, alpha * (0.5 - index * 0.08));
  }
  const art = getForgedArt("relics");
  if (!art) return true;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(player.x + x, player.y + y);
  ctx.rotate(turn);
  ctx.drawImage(art, relic.cell % RELIC_COLUMNS * RELIC_CELL, Math.floor(relic.cell / RELIC_COLUMNS) * RELIC_CELL,
    RELIC_CELL, RELIC_CELL, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
};
