import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  canCatchCrossfire, DASH_SHOVE_REACH, displace, DISPLACED_MS, isDisplaced,
  projectCrossfireDamage, projectDashShove,
} from "../src/game/crossfire";
import {
  AIM_FRAMES, isInsideOmen, isRushing, OMEN_LIMIT, projectBossOmens, projectEnemyOmens,
  rankOmens, RIFT_LOCK_MS, SHOOTER_RANGE, type Omen,
} from "../src/game/omens";
import { EnemyType, type Enemy } from "../src/game/types";
import { BLACKOUT_DEVOURER_CANON } from "../src/game/waveDirector";

const enemy = (over: Partial<Enemy>): Enemy => ({
  id: "e", type: EnemyType.CRAWLER, x: 400, y: 400, vx: 0, vy: 0, health: 40, maxHealth: 40,
  speed: 1, size: 12, color: "#fff", shootCooldown: 999, pulseCooldown: 0,
  contactDamageCooldown: 0, isDead: false, isBoss: false, flashTicks: 0, ...over,
});
const player = { x: 600, y: 400 };

/** Every native attack that announces itself, in the state where it does. */
const WARNINGS: readonly [string, Partial<Enemy>, number][] = [
  ["railcutter", { type: EnemyType.RAILCUTTER, railcutterAttack: { phase: "AIM", remainingMs: 425, directionX: 1, directionY: 0 } as never }, 1],
  ["specter", { type: EnemyType.SKY_SPECTER, skySpecterAttack: { phase: "LOCK", remainingMs: 390, dirX: 1, dirY: 0, flankSide: 1 } as never }, 1],
  ["sail", { type: EnemyType.ION_SAIL, ionSailAttack: { phase: "WARN", remainingMs: 360, dirX: 1, dirY: 0 } as never }, 1],
  ["prism", { type: EnemyType.BEACON_PRISM, beaconPrismAttack: { phase: "MARK", remainingMs: 450, targetX: 600, targetY: 400 } as never }, 3],
  ["warden", { type: EnemyType.SPAN_WARDEN, spanWardenAttack: { phase: "WINDUP", remainingMs: 475, facingX: 1, facingY: 0, strikeSide: 1 } as never }, 2],
  ["gear", { type: EnemyType.SHADE_GEAR, shadeGearAttack: { phase: "SPARK", remainingMs: 420, dx: 1, dy: 0, side: 1 } }, 1],
  ["welder", { type: EnemyType.M9_WELDER, m9WelderAttack: { phase: "WARN", remainingMs: 550, lockedX: 600, lockedY: 400 } }, 1],
  ["claw", { type: EnemyType.FOUNDRY_CLAW, foundryClawAttack: { phase: "ANCHOR", remainingMs: 525, targetX: 600, targetY: 400 } as never }, 1],
  ["foreman", { type: EnemyType.FERRITE_FOREMAN, ferriteForemanAttack: { stage: "WARNING", remainingMs: 575, facingX: 1, facingY: 0, sector: 0 } as never }, 1],
  ["seraph", { type: EnemyType.CALDERA_SERAPH, calderaSeraphAttack: { stage: "WARNING", remainingMs: 620, lockedAngle: 0, cycle: 0 } as never }, 3],
  ["cinder", { type: EnemyType.CINDERLING, cinderlingAttack: { stage: "MARK", remainingMs: 520, targetX: 600, targetY: 400, lockedAngle: 0, cycles: 0 } as never }, 1],
  ["dredger", { type: EnemyType.LAVA_DREDGER, lavaDredgerAttack: { stage: "WARN", remainingMs: 560, facingAngle: 0, cycle: 0, emittedTrails: 0 } as never }, 1],
  ["spear", { type: EnemyType.SLAG_SPEAR, slagSpearAttack: { stage: "WARN", remainingMs: 575, lockedX: 600, lockedY: 400, lockedAngle: 0, cycle: 0 } as never }, 1],
  ["skater", { type: EnemyType.EMBER_SKATER, emberSkaterAttack: { stage: "WARNING", remainingMs: 540, lockedX: 600, lockedY: 400, side: 1, cycle: 0 } as never }, 1],
  ["elite", { type: EnemyType.BLACKOUT_ELITE, chargeTimer: 42, vx: 6, vy: 0 }, 1],
  ["rift", { type: EnemyType.RIFT_HUNTER, lockMs: RIFT_LOCK_MS / 2, lockAngle: 0, speed: 1.8 }, 1],
];

test("sixteen different enemies announce their attack in the same few shapes", () => {
  for (const [name, state, count] of WARNINGS) {
    const omens = projectEnemyOmens(enemy(state), player);
    assert.equal(omens.length, count, name);
    for (const omen of omens) {
      assert.ok(Math.abs(omen.progress - 0.5) < 0.03, `${name} counts down: ${omen.progress}`);
      assert.ok(!omen.active && !omen.soft);
      assert.equal(omen.sourceId, "e");
    }
    assert.ok(omens.some((omen) => isInsideOmen(omen, 600, 400, 60) || omen.reach >= 150 || (omen.points?.length ?? 0) > 5), name);
  }
});

test("nobody announces an attack that is not coming", () => {
  for (const type of Object.values(EnemyType)) {
    assert.deepEqual(projectEnemyOmens(enemy({ type }), player), [], type);
  }
  assert.deepEqual(projectEnemyOmens(enemy({ type: EnemyType.DRONE, shootCooldown: 10, isDead: true }), player), []);
});

test("a shooter shows its aim more than half a second before, and only within range", () => {
  const drone = enemy({ type: EnemyType.DRONE, shootCooldown: AIM_FRAMES - 1 });
  const [aim] = projectEnemyOmens(drone, player);
  assert.ok(aim.soft && AIM_FRAMES * 16.6 > 560);
  assert.ok(isInsideOmen(aim, player.x, player.y, 14));
  assert.deepEqual(projectEnemyOmens(drone, { x: 400 + SHOOTER_RANGE + 1, y: 400 }), []);
});

test("every boss attack is announced for at least 0.9 s and shown while it hurts", () => {
  const boss = { id: "b", x: 800, y: 300, size: 40 };
  for (const attack of BLACKOUT_DEVOURER_CANON.attacks) {
    assert.ok(attack.telegraphDuration >= 900, attack.id);
    const input = { attackId: attack.id, telegraphTotalMs: attack.telegraphDuration, angle: 1.2,
      target: { x: 700, y: 500 }, boss };
    const warning = projectBossOmens({ ...input, telegraphMs: attack.telegraphDuration / 2 });
    assert.ok(warning.length > 0 && warning.every((omen) => !omen.active), attack.id);
    const hurting = projectBossOmens({ ...input, telegraphMs: 0 });
    // Its shards are ordinary shots, visible by themselves.
    assert.equal(hurting.length > 0, attack.id !== "orbital_shards", attack.id);
    assert.ok(hurting.every((omen) => omen.active), attack.id);
  }
  assert.deepEqual(projectBossOmens({ attackId: null, telegraphMs: 0, telegraphTotalMs: 1, angle: 0, target: player, boss }), []);
});

test("the shelter is the only safe place of a sweep", () => {
  const [sweep] = projectBossOmens({ attackId: "blackout_sweep", telegraphMs: 0, telegraphTotalMs: 1600,
    angle: 0, target: player, boss: { id: "b", x: 0, y: 0, size: 40 } });
  assert.equal(isInsideOmen(sweep, 300, 0), false);
  assert.equal(isInsideOmen(sweep, 0, 300), true);
});

test("a crowded field keeps what threatens ENERGY and never shows more than twelve", () => {
  const lane = (y: number, soft = false): Omen => ({ shape: "LANE", x: 0, y, angle: 0, reach: 900,
    half: 10, progress: 0.3, active: false, soft, sourceId: String(y) });
  const crowd = Array.from({ length: 40 }, (_, index) => lane(index * 40 + 460, index % 2 === 0));
  const ranked = rankOmens([...crowd, lane(400)], player);
  assert.equal(ranked.length, OMEN_LIMIT);
  assert.equal(ranked[0].omen.y, 400);
  assert.equal(ranked[0].threatens, true);
  assert.ok(ranked.slice(1).every((item) => !item.threatens));
});

test("an enemy attack only hurts an enemy the pilot has just displaced", () => {
  const victim = enemy({});
  assert.equal(isDisplaced(victim, 5_000), false);
  assert.equal(canCatchCrossfire(victim, 5_000), false);
  displace(victim, 5_000);
  assert.equal(canCatchCrossfire(victim, 5_000 + DISPLACED_MS - 1), true);
  assert.equal(canCatchCrossfire(victim, 5_000 + DISPLACED_MS), false);
  victim.crossfireReadyAtMs = 5_400;
  assert.equal(canCatchCrossfire(victim, 5_300), false, "one crossfire at a time");
  const boss = enemy({ isBoss: true });
  displace(boss, 5_000);
  assert.equal(isDisplaced(boss, 5_001), false, "bosses keep their own rules");
  assert.ok(projectCrossfireDamage(enemy({ size: 30, maxHealth: 400 }), 12) < 400 / 3);
  assert.ok(projectCrossfireDamage(enemy({}), 12) >= 40);
});

test("the Dash throws enemies out of its way, once each and to their own side", () => {
  const right = projectDashShove(enemy({ x: 110, y: 120 }), 100, 100, 1, 0)!;
  const left = projectDashShove(enemy({ x: 110, y: 80 }), 100, 100, 1, 0)!;
  assert.ok(right.y > 40 && left.y < -40 && right.x > 0 && left.x > 0);
  assert.equal(projectDashShove(enemy({ x: 100 + DASH_SHOVE_REACH + 40, y: 100 }), 100, 100, 1, 0), null);
  assert.ok(Math.hypot(...Object.values(projectDashShove(enemy({ x: 110, y: 120, size: 30 }), 100, 100, 1, 0)!)) <
    Math.hypot(right.x, right.y));
});

test("crossfire hands the engine an ordinary impact and never kills on its own", () => {
  const engine = readFileSync("src/game/EnergySwarmGame.tsx", "utf8");
  const start = engine.indexOf("const strikeWithCrossfire");
  const body = engine.slice(start, engine.indexOf("/** Presses, vents and heat rings", start));
  assert.ok(start > 0 && body.length > 500);
  assert.doesNotMatch(body, /isDead\s*=|\.health\s*-?=/);
  assert.match(body, /fromPlayer: true/);
  assert.equal(isRushing(enemy({ type: EnemyType.RIFT_HUNTER, chargeTimer: 100 })), true);
  assert.equal(isRushing(enemy({})), false);
});
