import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { isAnchoredWorldBoss } from "../src/game/bossChassis";
import { EnemyType } from "../src/game/types";

test("stationary world bosses can never be displaced by ORBI knockback", () => {
  for (const type of [EnemyType.BOSS_ARCHON, EnemyType.BOSS_OMEGA, EnemyType.BOSS_SOLFERNAX]) {
    assert.equal(isAnchoredWorldBoss(type), true, type);
  }
});

test("mobile bosses and regular enemies keep their knockback", () => {
  for (const type of [EnemyType.BOSS_DEVOURER, EnemyType.BOSS_TITAN,
    EnemyType.BOSS_WORM, EnemyType.CRAWLER, EnemyType.RAILCUTTER]) {
    assert.equal(isAnchoredWorldBoss(type), false, type);
  }
});

test("the live impact resolver asks the anchored-boss rule", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /const pushFactor =\s*isAnchoredWorldBoss\(enemy\.type\) \? 0 :/);
});
