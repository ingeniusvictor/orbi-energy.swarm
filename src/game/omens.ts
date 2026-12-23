/**
 * ES-16B — PRESAGIO: one language for every dangerous attack.
 *
 * Each enemy already knew when and where it was going to strike; every one of
 * them said it with its own colour. This file reads those states and answers
 * with the same few shapes, so the pilot learns the language only once.
 *
 * Read-only projection: it never moves an enemy nor decides an attack.
 */
import { BEACON_PRISM_FAN_RADIANS, BEACON_PRISM_WARNING_MS, ION_SAIL_WARNING_MS, SKY_SPECTER_WARNING_MS } from "./asteriaOriginalFoes";
import { RAILCUTTER_AIM_MS, RAILCUTTER_TELEGRAPH_LENGTH } from "./asteriaRailcutter";
import { SPAN_WARDEN_PROJECTILE_SPREAD, SPAN_WARDEN_WARNING_MS } from "./asteriaSpanWarden";
import { FOUNDRY_CLAW_WARNING_MS } from "./ferrumAdvancedFoes";
import { FOREMAN_SECTOR_HALF_ANGLE, FOREMAN_SHOCK_RADIUS, FOREMAN_WARNING_MS } from "./ferrumForeman";
import { M9_WELDER_WARN_MS, SHADE_GEAR_BRAKE_MS, SHADE_GEAR_SPARK_MS } from "./ferrumOriginalFoes";
import { SERAPH_WARNING_MS, traceCalderaMeteor } from "./pyraCalderaSeraph";
import { CINDERLING_WARN_MS } from "./pyraCinderling";
import { EMBER_PATCH_RADIUS, EMBER_WARN_MS } from "./pyraEmberSkater";
import { DREDGER_CHARGE_RADIUS, DREDGER_WARNING_MS } from "./pyraLavaDredger";
import { SLAG_WARNING_MS } from "./pyraSlagSpear";
import { projectLiveSiegeVolleyTelegraph } from "./liveSiegeVolleyIntegration";
import { EnemyType, type Enemy } from "./types";

export type OmenShape = "LANE" | "SPOT" | "CONE" | "RING" | "PATH" | "SHELTER";
export interface OmenPoint { x: number; y: number }
export interface Omen {
  shape: OmenShape;
  x: number;
  y: number;
  /** Direction of a lane or a cone. */
  angle: number;
  /** Length of a lane, radius of everything else. */
  reach: number;
  /** Half width of a lane or ring, in world units; half opening of a cone, in radians. */
  half: number;
  points?: readonly OmenPoint[];
  /** 0 when announced, 1 when it lands. */
  progress: number;
  /** It hurts right now. */
  active: boolean;
  /** The aim of a slow shot: the shot itself is still avoidable in flight. */
  soft: boolean;
  sourceId: string;
}

/** More than this at once and nobody reads any of them. */
export const OMEN_LIMIT = 12;
export const AIM_FRAMES = 35;
export const RIFT_LOCK_MS = 620;
export const SHOOTER_RANGE = 320;

const ratio = (remainingMs: number, totalMs: number) =>
  Math.max(0, Math.min(1, 1 - remainingMs / totalMs));

const omen = (
  shape: OmenShape, source: { id: string; x: number; y: number },
  over: Partial<Omen>,
): Omen => ({
  shape, x: source.x, y: source.y, angle: 0, reach: 0, half: 0,
  progress: 0, active: false, soft: false, sourceId: source.id, ...over,
});

const SHOOTERS: readonly EnemyType[] = [
  EnemyType.DRONE, EnemyType.MINE_WEAVER, EnemyType.MIRROR_WARDEN, EnemyType.VOID_ANCHOR,
];

/** What one enemy is about to do. Most of the time, nothing. */
export const projectEnemyOmens = (enemy: Enemy, player: OmenPoint): Omen[] => {
  if (enemy.isDead || enemy.isBoss) return [];
  const body = enemy.size + 8;
  switch (enemy.type) {
    case EnemyType.RAILCUTTER: {
      const a = enemy.railcutterAttack;
      return a?.phase === "AIM" ? [omen("LANE", enemy, {
        angle: Math.atan2(a.directionY, a.directionX), reach: RAILCUTTER_TELEGRAPH_LENGTH,
        half: body, progress: ratio(a.remainingMs, RAILCUTTER_AIM_MS) })] : [];
    }
    case EnemyType.SKY_SPECTER: {
      const a = enemy.skySpecterAttack;
      return a?.phase === "LOCK" ? [omen("LANE", enemy, {
        angle: Math.atan2(a.dirY, a.dirX), reach: 260, half: body,
        progress: ratio(a.remainingMs, SKY_SPECTER_WARNING_MS) })] : [];
    }
    case EnemyType.ION_SAIL: {
      const a = enemy.ionSailAttack;
      return a?.phase === "WARN" ? [omen("LANE", enemy, {
        angle: Math.atan2(a.dirY, a.dirX), reach: 240, half: 12,
        progress: ratio(a.remainingMs, ION_SAIL_WARNING_MS) })] : [];
    }
    case EnemyType.BEACON_PRISM: {
      const a = enemy.beaconPrismAttack;
      if (a?.phase !== "MARK") return [];
      const angle = Math.atan2(a.targetY - enemy.y, a.targetX - enemy.x);
      return [-1, 0, 1].map((side) => omen("LANE", enemy, {
        angle: angle + side * BEACON_PRISM_FAN_RADIANS, reach: 350, half: 8,
        progress: ratio(a.remainingMs, BEACON_PRISM_WARNING_MS) }));
    }
    case EnemyType.SPAN_WARDEN: {
      const a = enemy.spanWardenAttack;
      if (a?.phase !== "WINDUP") return [];
      const angle = Math.atan2(a.facingY, a.facingX);
      return [-0.5, 0.5].map((side) => omen("LANE", enemy, {
        angle: angle + side * SPAN_WARDEN_PROJECTILE_SPREAD, reach: 330, half: 8,
        progress: ratio(a.remainingMs, SPAN_WARDEN_WARNING_MS) }));
    }
    case EnemyType.SHADE_GEAR: {
      const a = enemy.shadeGearAttack;
      if (a?.phase !== "SPARK" && a?.phase !== "BRAKE") return [];
      return [omen("LANE", enemy, {
        angle: Math.atan2(a.dy, a.dx), reach: 260, half: body,
        progress: ratio(a.remainingMs, a.phase === "SPARK" ? SHADE_GEAR_SPARK_MS : SHADE_GEAR_BRAKE_MS) })];
    }
    case EnemyType.M9_WELDER: {
      const a = enemy.m9WelderAttack;
      if (a?.phase !== "WARN") return [];
      const dx = a.lockedX - enemy.x, dy = a.lockedY - enemy.y;
      return [omen("LANE", enemy, {
        angle: Math.atan2(dy, dx), reach: Math.min(420, Math.hypot(dx, dy) + 40), half: 9,
        progress: ratio(a.remainingMs, M9_WELDER_WARN_MS) })];
    }
    case EnemyType.FOUNDRY_CLAW: {
      const a = enemy.foundryClawAttack;
      return a?.phase === "ANCHOR" ? [omen("SPOT", { ...enemy, x: a.targetX, y: a.targetY }, {
        reach: 26, progress: ratio(a.remainingMs, FOUNDRY_CLAW_WARNING_MS) })] : [];
    }
    case EnemyType.FERRITE_FOREMAN: {
      const a = enemy.ferriteForemanAttack;
      return a?.stage === "WARNING" ? [omen("CONE", enemy, {
        angle: Math.atan2(a.facingY, a.facingX) + a.sector * 0.78,
        reach: FOREMAN_SHOCK_RADIUS, half: FOREMAN_SECTOR_HALF_ANGLE,
        progress: ratio(a.remainingMs, FOREMAN_WARNING_MS) })] : [];
    }
    case EnemyType.CALDERA_SERAPH: {
      const a = enemy.calderaSeraphAttack;
      if (a?.stage !== "WARNING") return [];
      return ([0, 1, 2] as const).map((lane) => omen("PATH", enemy, {
        half: 10, points: traceCalderaMeteor(enemy, a.lockedAngle, lane, 14),
        progress: ratio(a.remainingMs, SERAPH_WARNING_MS) }));
    }
    case EnemyType.CINDERLING: {
      const a = enemy.cinderlingAttack;
      return a?.stage === "MARK" ? [omen("SPOT", { ...enemy, x: a.targetX, y: a.targetY }, {
        reach: 28, progress: ratio(a.remainingMs, CINDERLING_WARN_MS) })] : [];
    }
    case EnemyType.LAVA_DREDGER: {
      const a = enemy.lavaDredgerAttack;
      return a?.stage === "WARN" ? [omen("LANE", enemy, {
        angle: a.facingAngle, reach: 340, half: DREDGER_CHARGE_RADIUS,
        progress: ratio(a.remainingMs, DREDGER_WARNING_MS) })] : [];
    }
    case EnemyType.SLAG_SPEAR: {
      const a = enemy.slagSpearAttack;
      return a?.stage === "WARN" ? [omen("LANE", enemy, {
        angle: a.lockedAngle, reach: 320, half: 10,
        progress: ratio(a.remainingMs, SLAG_WARNING_MS) })] : [];
    }
    case EnemyType.EMBER_SKATER: {
      const a = enemy.emberSkaterAttack;
      return a?.stage === "WARNING" ? [omen("SPOT", { ...enemy, x: a.lockedX, y: a.lockedY }, {
        reach: EMBER_PATCH_RADIUS + 14, progress: ratio(a.remainingMs, EMBER_WARN_MS) })] : [];
    }
    case EnemyType.BLACKOUT_ELITE: {
      const timer = enemy.chargeTimer ?? 0;
      return timer > 24 ? [omen("LANE", enemy, {
        angle: Math.atan2(enemy.vy, enemy.vx), reach: 24 * Math.hypot(enemy.vx, enemy.vy) + enemy.size,
        half: body, progress: ratio(timer - 24, 36) })] : [];
    }
    case EnemyType.RIFT_HUNTER:
      return (enemy.lockMs ?? 0) > 0 ? [omen("LANE", enemy, {
        angle: enemy.lockAngle ?? 0, reach: enemy.speed * 4.8 * (420 / 16.6) + enemy.size,
        half: body, progress: ratio(enemy.lockMs ?? 0, RIFT_LOCK_MS) })] : [];
    case EnemyType.SIEGE_PRISM: {
      const volley = enemy.siegeVolleyTelegraph
        ? projectLiveSiegeVolleyTelegraph(enemy.siegeVolleyTelegraph) : null;
      if (!volley || !(volley.telegraphActive || volley.commitReady) ||
          volley.targetX === null || volley.targetY === null) return [];
      const angle = Math.atan2(volley.targetY - enemy.y, volley.targetX - enemy.x);
      return [-0.5, 0, 0.5].map((side) => omen("LANE", enemy, {
        angle: angle + side * 0.12, reach: 400, half: 8,
        progress: volley.commitReady ? 1 : volley.progress }));
    }
    default: {
      if (!SHOOTERS.includes(enemy.type)) return [];
      const dx = player.x - enemy.x, dy = player.y - enemy.y;
      const distance = Math.hypot(dx, dy);
      if (enemy.shootCooldown > AIM_FRAMES || enemy.shootCooldown <= 0 ||
          distance >= SHOOTER_RANGE || distance < 1) return [];
      return [omen("LANE", enemy, {
        angle: Math.atan2(dy, dx), reach: distance + 50, half: 5, soft: true,
        progress: ratio(enemy.shootCooldown, AIM_FRAMES) })];
    }
  }
};

export interface BossOmenInput {
  attackId: string | null;
  /** Time left before it lands; zero or less while it is hurting. */
  telegraphMs: number;
  telegraphTotalMs: number;
  /** The engine's own angle, which doubles as the radius of the pulse. */
  angle: number;
  target: OmenPoint;
  boss: { id: string; x: number; y: number; size: number };
}

/** The shared seven attacks of the Devourer, Titan and Worm families. */
export const projectBossOmens = (input: BossOmenInput): Omen[] => {
  const { attackId, boss, angle, target } = input;
  if (!attackId) return [];
  const active = input.telegraphMs <= 0;
  const progress = active ? 1 : ratio(input.telegraphMs, Math.max(1, input.telegraphTotalMs));
  const base = { active, progress };
  switch (attackId) {
    case "devourer_beam":
      return [omen("LANE", boss, { ...base, angle, reach: 1200, half: 25 })];
    case "devourer_charge":
      return active ? [omen("SPOT", boss, { ...base, reach: boss.size + 10 })]
        : [omen("LANE", boss, { ...base, angle, reach: 760, half: boss.size + 10 })];
    case "gravity_well":
      return [
        omen("SPOT", { ...boss, ...target }, { ...base, reach: 240, soft: true }),
        omen("SPOT", { ...boss, ...target }, { ...base, reach: 34 }),
      ];
    case "orbital_shards":
      return active ? [] : [omen("CONE", boss, { ...base, angle, reach: 430, half: 0.3 })];
    case "blackout_sweep":
      return [omen("SHELTER", boss, { ...base, angle, reach: 640, half: 0.35 })];
    case "singularity_pulse":
      return [omen("RING", boss, { ...base, reach: active ? Math.max(0, angle) : boss.size + 30, half: 18 })];
    case "rotating_eclipse_lanes":
      return [0, 1, 2].map((lane) => omen("CONE", boss, {
        ...base, angle: angle + lane * Math.PI * 2 / 3, reach: 500, half: 0.12 }));
    default: return [];
  }
};

const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export const isInsideOmen = (item: Omen, x: number, y: number, radius = 0): boolean => {
  const dx = x - item.x, dy = y - item.y;
  const distance = Math.hypot(dx, dy);
  switch (item.shape) {
    case "SPOT": return distance < item.reach + radius;
    case "RING": return Math.abs(distance - item.reach) < item.half + radius;
    case "CONE": return distance < item.reach + radius &&
      (distance < 1 || turn(Math.atan2(dy, dx), item.angle) < item.half + Math.min(0.6, radius / distance));
    // Everything outside the cone hurts.
    case "SHELTER": return turn(Math.atan2(dy, dx), item.angle) > item.half;
    case "PATH": return (item.points ?? []).some((point) =>
      Math.hypot(point.x - x, point.y - y) < item.half + radius + 8);
    default: {
      const along = dx * Math.cos(item.angle) + dy * Math.sin(item.angle);
      const aside = Math.abs(-dx * Math.sin(item.angle) + dy * Math.cos(item.angle));
      return along > -radius && along < item.reach + radius && aside < item.half + radius;
    }
  }
};

export interface RankedOmen { omen: Omen; threatens: boolean }

/** What is about to hit ENERGY comes first; the rest yields when it is crowded. */
export const rankOmens = (
  list: readonly Omen[], player: OmenPoint, limit = OMEN_LIMIT,
): RankedOmen[] =>
  list.map((item) => ({ omen: item, threatens: isInsideOmen(item, player.x, player.y, 14) }))
    .sort((a, b) =>
      Number(b.omen.active) - Number(a.omen.active) ||
      Number(b.threatens && !b.omen.soft) - Number(a.threatens && !a.omen.soft) ||
      Number(a.omen.soft) - Number(b.omen.soft) ||
      Math.hypot(a.omen.x - player.x, a.omen.y - player.y) -
        Math.hypot(b.omen.x - player.x, b.omen.y - player.y))
    .slice(0, limit);

/** Enemies whose own body is the weapon while they rush. */
export const isRushing = (enemy: Enemy): boolean =>
  enemy.railcutterAttack?.phase === "CHARGE" || enemy.skySpecterAttack?.phase === "DIVE" ||
  enemy.shadeGearAttack?.phase === "ROLL" || enemy.shadeGearAttack?.phase === "SECOND_ROLL" ||
  enemy.lavaDredgerAttack?.stage === "CHARGE" || enemy.echo?.phase === "DASH" ||
  (enemy.type === EnemyType.RIFT_HUNTER && (enemy.chargeTimer ?? 0) > 0) ||
  (enemy.type === EnemyType.BLACKOUT_ELITE && (enemy.chargeTimer ?? 0) > 0 && (enemy.chargeTimer ?? 0) <= 24);
