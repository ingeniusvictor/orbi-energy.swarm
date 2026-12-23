import assert from "node:assert/strict";
import { getRecruitPityDrops, isWildCoreGuaranteed, LATE_COMPANION_DROPS } from "../src/game/recruitmentPity";
import { readFileSync } from "node:fs";
import test from "node:test";

import { BiomeType, FormationType } from "../src/game/types";
import { MID_RUN_UPGRADES } from "../src/game/upgrades";
import {
  projectCommandUpgradeEffects,
  projectShotUpgradeEffects,
} from "../src/game/runUpgradeEffects";
import { getEvo8CombatScale, getWildCoreDensity } from "../src/game/evo8CombatScale";
import { EVO8_COLLECTIBLE_ENERGIES } from "../src/game/orbiEvolution";
import { FORMATIONS } from "../src/game/formations";
import {
  FORMATION_VERBS, isPerfectShift, PERFECT_SHIFT_WINDOW_MS, projectFormationShotEffects,
} from "../src/game/formationEffects";
import { projectBiomeEffects } from "../src/game/biomeEffects";
import {
  createEvo8SwarmDoctrine, getEvo8SwarmCapacity, shouldRecruitEnergyCopy,
} from "../src/game/evo8SwarmDoctrine";

const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");

/** Upgrades the engine reads directly instead of through runUpgradeEffects. */
const ENGINE_OWNED = ["foton_integrity", "formation_synchronizer", "mitotic_mitosis", "swarm_overscale"];

const fingerprint = (upgrades: Record<string, number>) => JSON.stringify([
  projectCommandUpgradeEffects(upgrades),
  ...EVO8_COLLECTIBLE_ENERGIES.map((id) => projectShotUpgradeEffects(upgrades, id)),
]);

test("every one of the 14 upgrades changes a real number on every stack", () => {
  assert.equal(MID_RUN_UPGRADES.length, 14);
  for (const upgrade of MID_RUN_UPGRADES) {
    if (ENGINE_OWNED.includes(upgrade.id)) {
      assert.match(engine, new RegExp(`activeRunUpgradesRef\\.current\\.${upgrade.id}`), upgrade.id);
      continue;
    }
    for (let stack = 1; stack <= upgrade.maxStacks; stack += 1) {
      assert.notEqual(
        fingerprint({ [upgrade.id]: stack }),
        fingerprint({ [upgrade.id]: stack - 1 }),
        `${upgrade.id} does nothing at stack ${stack}`,
      );
    }
  }
});

test("the engine no longer reads upgrade ids that cannot be obtained", () => {
  const ids = new Set(MID_RUN_UPGRADES.map((upgrade) => upgrade.id));
  for (const [, id] of engine.matchAll(/activeRunUpgradesRef\.current\.([a-z_]+)/g)) {
    assert.ok(ids.has(id), `${id} is read but never offered`);
  }
});

test("EVO8 levels raise damage and cadence at every step", () => {
  for (let level = 2; level <= 8; level += 1) {
    const now = getEvo8CombatScale(level), before = getEvo8CombatScale(level - 1);
    assert.ok(now.damageMultiplier > before.damageMultiplier);
    assert.ok(now.cooldownMultiplier < before.cooldownMultiplier);
  }
  assert.equal(getEvo8CombatScale(1).damageMultiplier, 1);
  assert.deepEqual([4, 5, 8].map((level) => getEvo8CombatScale(level).sideShots), [0, 1, 2]);
  assert.deepEqual(getEvo8CombatScale(99), getEvo8CombatScale(8));
  assert.deepEqual(getEvo8CombatScale(undefined), getEvo8CombatScale(1));
});

test("wild cores get denser with the run and never lose value", () => {
  let previous = 0;
  for (let sector = 1; sector <= 60; sector += 1) {
    const density = getWildCoreDensity(sector);
    assert.ok(density >= previous && density <= 4);
    previous = density;
  }
  assert.equal(getWildCoreDensity(1), 1);
});

test("the slots earned at E5 and E8 can be used", () => {
  assert.equal(getEvo8SwarmCapacity(createEvo8SwarmDoctrine()), 10);
  assert.equal(shouldRecruitEnergyCopy({ copies: 0, topLevel: 0, freeSlots: 1 }), true);
  assert.equal(shouldRecruitEnergyCopy({ copies: 1, topLevel: 4, freeSlots: 5 }), false);
  assert.equal(shouldRecruitEnergyCopy({ copies: 1, topLevel: 5, freeSlots: 1 }), true);
  assert.equal(shouldRecruitEnergyCopy({ copies: 2, topLevel: 7, freeSlots: 5 }), false);
  assert.equal(shouldRecruitEnergyCopy({ copies: 2, topLevel: 8, freeSlots: 1 }), true);
  assert.equal(shouldRecruitEnergyCopy({ copies: 3, topLevel: 8, freeSlots: 9 }), false);
  assert.equal(shouldRecruitEnergyCopy({ copies: 0, topLevel: 0, freeSlots: 0 }), false);
});

test("formations apply what they announce and none dominates another", () => {
  const all = Object.values(FormationType);
  assert.equal(new Set(all.map((formation) => FORMATION_VERBS[formation])).size, all.length);
  const profile = (formation: FormationType) => {
    const shot = projectFormationShotEffects(formation), config = FORMATIONS[formation];
    assert.equal(shot.damageMultiplier, 1 + config.damageMod);
    assert.equal(shot.critChanceBonus, config.critChanceMod);
    return [shot.damageMultiplier, shot.critChanceBonus, shot.rangeBonus,
      config.shieldMod, config.speedMod, config.projSpeedMod];
  };
  for (const a of all) for (const b of all) {
    if (a === b) continue;
    const left = profile(a), right = profile(b);
    assert.ok(!left.every((value, index) => value >= right[index]) ||
      left.every((value, index) => value === right[index]) ||
      FORMATION_VERBS[b] === "REPEL" || FORMATION_VERBS[b] === "INTERCEPT",
      `${a} strictly dominates ${b}`);
  }
});

test("a perfect shift only rewards a change made right before the hit", () => {
  assert.equal(isPerfectShift(1000, null), false);
  assert.equal(isPerfectShift(1000, 1000), true);
  assert.equal(isPerfectShift(1000 + PERFECT_SHIFT_WINDOW_MS, 1000), true);
  assert.equal(isPerfectShift(1001 + PERFECT_SHIFT_WINDOW_MS, 1000), false);
  assert.equal(isPerfectShift(900, 1000), false);
});

test("every biome keeps the promise written on its card", () => {
  assert.equal(projectBiomeEffects(BiomeType.DEEP_WATER).shieldRecoveryMultiplier, 2);
  assert.equal(projectBiomeEffects(BiomeType.CYBER_VOID).cooldownMultiplier, 0.8);
  assert.ok(projectBiomeEffects(BiomeType.ACID_SWAMP).damageMultiplier > 1);
  assert.ok(projectBiomeEffects(BiomeType.MAGMA_CHAMBER).scoreMultiplier > 1);
  assert.ok(projectBiomeEffects(BiomeType.QUANTUM_NEXUS).critChanceBonus > 0);
  assert.equal(projectBiomeEffects(BiomeType.SOLAR_PLAINS).crystalValueMultiplier, 2);
});

test("a stale animation frame hands over to the latest render", () => {
  assert.match(engine, /if \(liveGameLoopRef\.current !== gameLoop\) \{\s*liveGameLoopRef\.current\(timestamp\);\s*return;/);
  assert.match(engine, /liveGameLoopRef\.current = gameLoop;/);
});

test("a run always becomes a swarm: wild cores have a bounded worst case", () => {
  // Worst possible luck: the 12% roll never succeeds and pity does all of it.
  let swarm = 1, dropsWithoutCore = 0, drops = 0;
  const arrivals: number[] = [];
  while (swarm < 5) {
    drops += 1; dropsWithoutCore += 1;
    if (isWildCoreGuaranteed(dropsWithoutCore, swarm)) {
      swarm += 1; dropsWithoutCore = 0; arrivals.push(drops);
    }
  }
  assert.deepEqual(arrivals, [3, 8, 14, 22]);
  assert.equal(getRecruitPityDrops(10), LATE_COMPANION_DROPS);
  assert.equal(getRecruitPityDrops(0), 3);
  assert.equal(isWildCoreGuaranteed(1, 1), false);
});
