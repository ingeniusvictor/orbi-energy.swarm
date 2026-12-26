import { figureOf } from "./closeUp";
import { clipBrokenPlates, drawBrokenEdges } from "./bossBreakage";
import { drawGlow, getForgedArt } from "./forgedArt";
import { drawWild, isWild } from "./livingArt";
import { drawBlind, isBlind } from "./realmArt";
import { EnemyType, type Enemy } from "./types";

/**
 * ES-14C — modelled bodies for every hostile. Headings, sizes and attack
 * telegraphs are the ones the engine already owned: this only replaces how a
 * body looks. RIFT_HUNTER, SWARM_REAVER, VOID_ANCHOR, MINE_WEAVER and
 * MIRROR_WARDEN had no body at all before: they chased and fired invisible.
 */
const HALF_FRAME = 2.2;
const FOE_CELL = 224;
const FOE_COLUMNS = 5;
const BOSS_CELL = 512;
const BOSS_COLUMNS = 4;

export const FORGED_FOE_ORDER = [
  EnemyType.CRAWLER, EnemyType.PARASITE, EnemyType.DRONE, EnemyType.SPLITTER, EnemyType.SIEGE_PRISM,
  EnemyType.RAILCUTTER, EnemyType.SKY_SPECTER, EnemyType.BEACON_PRISM, EnemyType.ION_SAIL, EnemyType.SPAN_WARDEN,
  EnemyType.SHADE_GEAR, EnemyType.M9_WELDER, EnemyType.FOUNDRY_CLAW, EnemyType.OXIDE_MODULATOR, EnemyType.FERRITE_FOREMAN,
  EnemyType.EMBER_SKATER, EnemyType.SLAG_SPEAR, EnemyType.LAVA_DREDGER, EnemyType.CINDERLING, EnemyType.CALDERA_SERAPH,
  EnemyType.RIFT_HUNTER, EnemyType.SWARM_REAVER, EnemyType.VOID_ANCHOR, EnemyType.MINE_WEAVER, EnemyType.MIRROR_WARDEN,
] as const;
export const FORGED_BOSS_ORDER = [
  "BOSS_WORM", "BOSS_TITAN", "BOSS_ARCHON", "BOSS_OMEGA",
  "BOSS_SOLFERNAX", "SOLFERNAX_RING_OUTER", "SOLFERNAX_RING_INNER", "BOSS_DEVOURER",
] as const;

/** ES-27: they live in a picture of their own. */
export const DUEL_ORDER = ["BOSS_REVERSE", "BOSS_CACOPHONY"] as const;
const DUEL_INDEX = new Map<string, number>(DUEL_ORDER.map((type, index) => [type, index]));

const FOE_INDEX = new Map<EnemyType, number>(FORGED_FOE_ORDER.map((type, index) => [type, index]));
const BOSS_INDEX = new Map<string, number>(FORGED_BOSS_ORDER.map((type, index) => [type, index]));

/** Bodies the original art spun around their own axis. */
const headingOf = (enemy: Enemy, time: number, toPlayer: number): number => {
  switch (enemy.type) {
    case EnemyType.CRAWLER: case EnemyType.SPLITTER: case EnemyType.SWARM_REAVER:
      return enemy.type === EnemyType.SWARM_REAVER ? time * 0.009 : toPlayer;
    case EnemyType.PARASITE: return time * 0.004;
    case EnemyType.SIEGE_PRISM: return time * 0.0015;
    case EnemyType.BEACON_PRISM: return time * 0.0005;
    case EnemyType.OXIDE_MODULATOR: return time * 0.00043;
    case EnemyType.VOID_ANCHOR: return time * 0.0004;
    case EnemyType.MIRROR_WARDEN: return -time * 0.0011;
    case EnemyType.SHADE_GEAR: return time * 0.004 * (enemy.shadeGearAttack?.side ?? 1);
    case EnemyType.EMBER_SKATER: return time * 0.006 * (enemy.emberSkaterAttack?.side ?? 1);
    case EnemyType.CINDERLING: return time * 0.002 + (enemy.cinderlingAttack?.cycles ?? 0) * Math.PI / 4;
    case EnemyType.RAILCUTTER: {
      const a = enemy.railcutterAttack;
      return Math.atan2(a?.directionY ?? 0, a?.directionX ?? -1);
    }
    case EnemyType.SKY_SPECTER: {
      const a = enemy.skySpecterAttack;
      return a?.phase === "DIVE" ? Math.atan2(a.dirY, a.dirX) : Math.atan2(enemy.vy || 0, enemy.vx || -1);
    }
    case EnemyType.ION_SAIL: {
      const a = enemy.ionSailAttack;
      return Math.atan2(a?.dirY ?? 0, a?.dirX ?? -1);
    }
    case EnemyType.SPAN_WARDEN: {
      const a = enemy.spanWardenAttack;
      return Math.atan2(a?.facingY ?? 0, a?.facingX ?? -1);
    }
    case EnemyType.FERRITE_FOREMAN: {
      const a = enemy.ferriteForemanAttack;
      return Math.atan2(a?.facingY ?? 0, a?.facingX ?? -1);
    }
    case EnemyType.SLAG_SPEAR: return enemy.slagSpearAttack?.lockedAngle ?? 0;
    case EnemyType.LAVA_DREDGER: return enemy.lavaDredgerAttack?.facingAngle ?? 0;
    case EnemyType.CALDERA_SERAPH: return enemy.calderaSeraphAttack?.lockedAngle ?? 0;
    case EnemyType.BOSS_WORM: return Math.sin(time * 0.0012) * 0.12;
    case EnemyType.BOSS_TITAN: return Math.sin(time * 0.00045) * 0.05;
    case EnemyType.BOSS_ARCHON: return time * 0.00022;
    case EnemyType.BOSS_OMEGA: return 0;
    case EnemyType.BOSS_SOLFERNAX: return time * 0.0002;
    case EnemyType.BOSS_DEVOURER: return time * 0.0008;
    default: return toPlayer;
  }
};

/** Rotation of a boss body right now, so its torn pieces leave from the same angle. */
export const getBossHeading = (boss: Enemy, time: number): number => headingOf(boss, time, 0);

/** Core light: the same cue colors the vector art used to warn the pilot. */
export const getForgedCoreCue = (enemy: Enemy): string | null => {
  const exposed = "#d9f99d", warning = "#fef08a";
  switch (enemy.type) {
    case EnemyType.SHADE_GEAR: {
      const p = enemy.shadeGearAttack?.phase;
      return p === "SPARK" || p === "BRAKE" ? warning : null;
    }
    case EnemyType.M9_WELDER: {
      const p = enemy.m9WelderAttack?.phase;
      return p === "WARN" || p === "ARC" ? warning : null;
    }
    case EnemyType.FOUNDRY_CLAW: return enemy.foundryClawAttack?.phase === "TETHER" ? warning : null;
    case EnemyType.OXIDE_MODULATOR: return enemy.oxideModulatorAttack?.phase === "ARMOR" ? exposed : null;
    case EnemyType.FERRITE_FOREMAN: return enemy.ferriteForemanAttack?.stage === "EXPOSED" ? exposed : null;
    case EnemyType.SPAN_WARDEN: return enemy.spanWardenAttack?.phase === "EXPOSED" ? warning : null;
    case EnemyType.SKY_SPECTER: return enemy.skySpecterAttack?.phase === "DIVE" ? warning : null;
    case EnemyType.BEACON_PRISM: return enemy.beaconPrismAttack?.phase === "MARK" ? warning : null;
    case EnemyType.ION_SAIL: return enemy.ionSailAttack?.phase === "SWEEP" ? warning : null;
    case EnemyType.RAILCUTTER: return enemy.railcutterAttack?.phase === "AIM" ? warning : null;
    case EnemyType.EMBER_SKATER: return enemy.emberSkaterAttack?.stage === "WARNING" ? warning : null;
    case EnemyType.SLAG_SPEAR: return enemy.slagSpearAttack?.stage === "WARN" ? warning : null;
    case EnemyType.LAVA_DREDGER: return enemy.lavaDredgerAttack?.stage === "EXPOSED" ? warning : null;
    case EnemyType.CALDERA_SERAPH: return enemy.calderaSeraphAttack?.stage === "EXPOSED" ? exposed : null;
    case EnemyType.CINDERLING: {
      const stage = enemy.cinderlingAttack?.stage;
      return stage === "COOL" ? exposed : stage === "MARK" ? warning : null;
    }
    case EnemyType.BOSS_ARCHON: return enemy.archonAttack?.stage === "EXPOSED" ? "#fde047" : null;
    case EnemyType.BOSS_OMEGA: return enemy.omegaAttack?.stage === "EXPOSED" ? "#fde047" : null;
    case EnemyType.BOSS_SOLFERNAX: return enemy.solfernaxAttack?.stage === "EXPOSED" ? "#bef264" : null;
    default: return null;
  }
};

const paintBossCell = (
  ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, id: string, half: number,
): void => {
  const index = BOSS_INDEX.get(id) ?? 0;
  ctx.drawImage(atlas, (index % BOSS_COLUMNS) * BOSS_CELL, Math.floor(index / BOSS_COLUMNS) * BOSS_CELL,
    BOSS_CELL, BOSS_CELL, -half, -half, half * 2, half * 2);
};

/** Only the body, unrotated. Torn pieces are cut from it. */
export const paintForgedBossBody = (
  ctx: CanvasRenderingContext2D, type: EnemyType, size: number,
): boolean => {
  const atlas = BOSS_INDEX.has(type) ? getForgedArt("bosses") : null;
  if (!atlas) return false;
  paintBossCell(ctx, atlas, type, size * HALF_FRAME);
  return true;
};

/** The Devourer keeps its own painter (orbiting eyes); this is its new body. */
export const drawForgedDevourer = (
  ctx: CanvasRenderingContext2D, enemy: Enemy, time: number,
): boolean => {
  const broken = enemy.brokenPlates ?? 0;
  ctx.save();
  ctx.shadowBlur = 0;
  clipBrokenPlates(ctx, broken, enemy.size);
  const painted = paintForgedBossBody(ctx, enemy.type, enemy.size);
  ctx.restore();
  if (!painted) return false;
  drawBrokenEdges(ctx, broken, enemy.size, time, "#d946ef");
  const beat = 0.5 + Math.sin(time * 0.007) * 0.5;
  drawGlow(ctx, 0, 0, enemy.size * (0.62 + beat * 0.16), "#ff5a2a", 0.6);
  if (enemy.flashTicks > 0) drawGlow(ctx, 0, 0, enemy.size * 1.2, "#ffffff", 0.22);
  return true;
};

const drawArchonRings = (ctx: CanvasRenderingContext2D, size: number, time: number): void => {
  const orbit = time * 0.0007;
  for (const [rx, ry, color, tilt, weight] of [
    [2.12, 0.86, "#22d3ee", orbit, 4], [1.56, 0.98, "#fde68a", -orbit * 0.8, 3.2],
  ] as const) {
    ctx.save();
    ctx.rotate(tilt);
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = color;
    for (const [width, alpha] of [[weight * 3.4, 0.14], [weight, 0.9], [weight * 0.3, 1]] as const) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * size, ry * size, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const shift of [0, Math.PI]) {
      drawGlow(ctx, Math.cos(time * 0.0012 + shift) * rx * size,
        Math.sin(time * 0.0012 + shift) * ry * size, size * 0.34, color);
    }
    ctx.restore();
  }
};

const drawOmegaSmoke = (ctx: CanvasRenderingContext2D, size: number, time: number): void => {
  for (const side of [-1, 1]) for (let i = 0; i < 4; i += 1) {
    const rise = ((time * 0.0004 + i * 0.25 + (side > 0 ? 0.12 : 0)) % 1);
    ctx.globalAlpha = (1 - rise) * 0.34;
    ctx.fillStyle = rise < 0.25 ? "#c2713c" : "#5b6172";
    ctx.beginPath();
    ctx.arc(side * size * 0.5 + Math.sin(time * 0.002 + i + side) * size * 0.1 * rise,
      -size * (1.55 + rise * 0.95), size * (0.12 + rise * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

/** SPAN_WARDEN's frontal guard is a rule the pilot must read, not decoration. */
const drawWardenGuard = (ctx: CanvasRenderingContext2D, enemy: Enemy): void => {
  const phase = enemy.spanWardenAttack?.phase;
  if (phase !== "GUARD" && phase !== "WINDUP") return;
  const radius = enemy.size * 1.62;
  ctx.strokeStyle = "#fde68a";
  ctx.fillStyle = "rgba(253,230,138,0.12)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, -Math.PI * 0.38, Math.PI * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, radius, -Math.PI * 0.38, Math.PI * 0.38);
  ctx.stroke();
};

export const isForgedEnemyReady = (type: EnemyType): boolean =>
  FOE_INDEX.has(type) ? getForgedArt("foes") !== null
    : DUEL_INDEX.has(type) ? getForgedArt("duels") !== null
    : BOSS_INDEX.has(type) && getForgedArt("bosses") !== null;

/** The mirror sways as if it were looking for you; the orchestra jumps with its own beat. */
const drawDuelBoss = (ctx: CanvasRenderingContext2D, enemy: Enemy, time: number): boolean => {
  const atlas = getForgedArt("duels"), cell = DUEL_INDEX.get(enemy.type) ?? 0;
  const size = enemy.size * figureOf("boss"), { cacophony, reverse } = enemy;
  const share = cacophony ? cacophony.songMs % cacophony.beatMs / cacophony.beatMs : 1;
  const swell = cacophony ? 1 + 0.075 * Math.max(0, 1 - share * 3.2) : 1 + 0.014 * Math.sin(time * 0.002);
  const open = cacophony ? cacophony.exposedMs > 0 : reverse?.stage === "DAZZLED", half = size * HALF_FRAME * swell;
  ctx.save();
  ctx.shadowBlur = 0;
  drawGlow(ctx, 0, 0, size * 2.4, open ? "#8affc1" : enemy.color, open ? 0.6 : 0.4);
  if (!atlas) {
    // Its picture is still on the way: a dark disc with its light around, never an empty place.
    ctx.fillStyle = "#0b0720";
    ctx.strokeStyle = enemy.color;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    return true;
  }
  ctx.rotate(cacophony ? Math.sin(time * 0.0009) * 0.16 : Math.sin(time * 0.0007) * 0.1);
  ctx.save();
  clipBrokenPlates(ctx, enemy.brokenPlates ?? 0, size);
  ctx.drawImage(atlas, cell * BOSS_CELL, 0, BOSS_CELL, BOSS_CELL, -half, -half, half * 2, half * 2);
  ctx.restore();
  drawBrokenEdges(ctx, enemy.brokenPlates ?? 0, size, time, enemy.color);
  ctx.restore();
  if (open) {
    ctx.strokeStyle = "#8affc1";
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.6 + 0.35 * Math.sin(time * 0.012);
    ctx.beginPath(); ctx.arc(0, 0, size * 1.12, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  return true;
};

/** Paints at the current origin. False keeps the historical vector body. */
export const drawForgedEnemy = (
  ctx: CanvasRenderingContext2D, enemy: Enemy, time: number,
  player: { x: number; y: number },
): boolean => {
  const bossIndex = BOSS_INDEX.get(enemy.type);
  const foeIndex = FOE_INDEX.get(enemy.type);
  if (DUEL_INDEX.has(enemy.type)) return drawDuelBoss(ctx, enemy, time);
  if (isBlind(enemy.type)) return drawBlind(ctx, enemy, time);
  if (isWild(enemy.type)) return drawWild(ctx, enemy, time);
  if (bossIndex === undefined && foeIndex === undefined) return false;
  if (enemy.type === EnemyType.BOSS_DEVOURER) return false;
  const atlas = getForgedArt(bossIndex === undefined ? "foes" : "bosses");
  if (!atlas) return false;
  // ES-24A: seen a little larger in the hand; the body that collides does not change.
  const size = enemy.size * figureOf(enemy.isBoss ? "boss" : "foe");
  const half = size * HALF_FRAME;
  const cue = getForgedCoreCue(enemy);
  ctx.save();
  ctx.shadowBlur = 0;
  if (enemy.type === EnemyType.BOSS_ARCHON) drawArchonRings(ctx, size, time);
  if (enemy.type === EnemyType.BOSS_OMEGA) drawOmegaSmoke(ctx, size, time);
  if (enemy.type === EnemyType.BOSS_SOLFERNAX) {
    const phase = enemy.solfernaxAttack?.phase ?? 1;
    drawGlow(ctx, 0, 0, size * 2.5, "#f97316", 0.35 + phase * 0.08);
    for (const [id, speed] of [["SOLFERNAX_RING_OUTER", 0.0005], ["SOLFERNAX_RING_INNER", -0.0008]] as const) {
      ctx.save();
      ctx.rotate(time * speed * phase);
      paintBossCell(ctx, atlas, id, half);
      ctx.restore();
    }
  }
  ctx.rotate(headingOf(enemy, time, Math.atan2(player.y - enemy.y, player.x - enemy.x)));
  if (enemy.type === EnemyType.RAILCUTTER && enemy.railcutterAttack?.phase === "CHARGE") {
    const shake = 1.08 + 0.09 * Math.sin(time * 0.09);
    ctx.scale(shake, shake);
  }
  if (enemy.type === EnemyType.PARASITE) {
    const twitch = 1 + Math.sin(time * 0.045) * 0.07;
    ctx.scale(twitch, 2 - twitch);
  }
  if (bossIndex !== undefined) {
    const broken = enemy.brokenPlates ?? 0;
    ctx.save();
    clipBrokenPlates(ctx, broken, size);
    paintBossCell(ctx, atlas, enemy.type, half);
    ctx.restore();
    drawBrokenEdges(ctx, broken, size, time, enemy.color);
  } else {
    const index = foeIndex ?? 0;
    ctx.drawImage(atlas, (index % FOE_COLUMNS) * FOE_CELL, Math.floor(index / FOE_COLUMNS) * FOE_CELL,
      FOE_CELL, FOE_CELL, -half, -half, half * 2, half * 2);
  }
  const coreY = enemy.type === EnemyType.BOSS_OMEGA ? -size * 0.68 : 0;
  const beat = 0.5 + Math.sin(time * 0.007 + enemy.x * 0.02) * 0.5;
  if (cue) drawGlow(ctx, 0, coreY, size * ((enemy.isBoss ? 0.85 : 1.1) + beat * 0.2), cue, enemy.isBoss ? 0.6 : 0.95);
  else if (enemy.isBoss) drawGlow(ctx, 0, coreY, size * (0.8 + beat * 0.14), enemy.color, 0.5);
  if (enemy.type === EnemyType.SPAN_WARDEN) drawWardenGuard(ctx, enemy);
  ctx.restore();
  return true;
};
