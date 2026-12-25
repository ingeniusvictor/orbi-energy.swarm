import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BOSS_WEDGES, CORE_BURST_MS, createBossBreakState, DEATH_BREAK_MS, isWedgeBroken,
  projectBrokenWedges, stepBossBreakage,
} from "../src/game/bossBreakage";
import { EnemyType, type Enemy } from "../src/game/types";

const boss = (health: number, id = "boss-1"): Enemy => ({
  id, type: EnemyType.BOSS_DEVOURER, x: 800, y: 300, vx: 0, vy: 0, size: 60,
  health, maxHealth: 1_000, color: "#f43f5e", isBoss: true, flashTicks: 0,
}) as unknown as Enemy;

test("three pieces in combat, the other five at the end", () => {
  assert.deepEqual([1, 0.76, 0.75, 0.5, 0.26, 0.01].map((r) => projectBrokenWedges(r * 100, 100, null)),
    [0, 0, 1, 2, 2, 3]);
  assert.equal(projectBrokenWedges(0, 100, 5_000), 3);
  assert.equal(projectBrokenWedges(0, 100, 0), BOSS_WEDGES);
  assert.ok(CORE_BURST_MS < Math.min(...DEATH_BREAK_MS), "the core goes last");
  const order = Array.from({ length: BOSS_WEDGES + 1 }, (_, broken) =>
    Array.from({ length: BOSS_WEDGES }, (_, wedge) => isWedgeBroken(broken, wedge)).filter(Boolean).length);
  assert.deepEqual(order, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
});

test("each piece tears off once, flies outwards and disappears", () => {
  const state = createBossBreakState();
  const enemy = boss(1_000);
  assert.equal(stepBossBreakage(state, enemy, 0, null, 16).length, 0);
  enemy.health = 480;
  const torn = stepBossBreakage(state, enemy, 0.4, null, 16);
  assert.equal(torn.length, 2);
  assert.equal(stepBossBreakage(state, enemy, 0.4, null, 16).length, 0, "never twice");
  const start = Math.hypot(torn[0].x - enemy.x, torn[0].y - enemy.y);
  for (let i = 0; i < 60; i += 1) stepBossBreakage(state, enemy, 0.4, null, 16.6);
  assert.ok(Math.hypot(torn[0].x - enemy.x, torn[0].y - enemy.y) > start + 50);
  // A boss that heals does not grow its plates back.
  enemy.health = 900;
  assert.equal(stepBossBreakage(state, enemy, 0.4, null, 16).length, 0);
  assert.equal(enemy.brokenPlates, 2);
  for (let i = 0; i < 400; i += 1) stepBossBreakage(state, null, 0, null, 16.6);
  assert.equal(state.chunks.length, 0);
});

test("the next boss starts whole", () => {
  const state = createBossBreakState();
  stepBossBreakage(state, boss(100), 0, null, 16);
  const next = boss(1_000, "boss-2");
  next.brokenPlates = 3;
  assert.equal(stepBossBreakage(state, next, 0, null, 16).length, 0);
  assert.equal(next.brokenPlates, 0);
});

test("breaking apart is only a look and a reward: rules stay in the engine", () => {
  const source = readFileSync(new URL("../src/game/bossBreakage.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /\.health\s*[-+]?=(?!=)|\.size\s*=(?!=)|\.vx\s*=(?!=).*boss|Math\.random/);
});
