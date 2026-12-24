import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FORGED_ART_FILES } from "../src/game/forgedArt";
import { projectCommandUpgradeEffects, projectShotUpgradeEffects } from "../src/game/runUpgradeEffects";
import {
  ABSORB_MS, projectRelicFall, RELIC_CELL, RELIC_COLUMNS, RELIC_ROWS, UPGRADE_RELICS,
} from "../src/game/upgradeRelics";
import { MID_RUN_UPGRADES } from "../src/game/upgrades";
import type { OrbiEnergyId } from "../src/game/types";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("every upgrade is one celestial body of its own, in both languages", () => {
  assert.deepEqual(Object.keys(UPGRADE_RELICS).sort(), MID_RUN_UPGRADES.map(({ id }) => id).sort());
  const relics = Object.values(UPGRADE_RELICS);
  assert.equal(new Set(relics.map(({ cell }) => cell)).size, relics.length);
  assert.equal(new Set(relics.map(({ body }) => body.es)).size, relics.length);
  for (const { cell, metric, extra } of relics) {
    assert.ok(cell >= 0 && cell < RELIC_COLUMNS * RELIC_ROWS);
    // Short enough for a third of a phone.
    for (const text of [metric.es, metric.en]) assert.ok(text.length <= 26, text);
    for (const text of [extra.es, extra.en]) assert.ok(text.length <= 40, text);
  }
});

test("the number on the screen is the number the engine applies", () => {
  const pct = (value: number) => `+${Math.round((value - 1) * 100)}%`;
  const shot = (id: string, energy: OrbiEnergyId, stacks: number) => projectShotUpgradeEffects({ [id]: stacks }, energy);
  const command = (id: string, stacks: number) => projectCommandUpgradeEffects({ [id]: stacks });
  const said = (id: string, stacks: number) => UPGRADE_RELICS[id].value(stacks, "en");
  for (const stacks of [1, 2]) {
    assert.equal(said("solar_overcharge", stacks), pct(shot("solar_overcharge", "FOTON", stacks).damageMultiplier));
    assert.equal(said("nuclear_density", stacks), pct(shot("nuclear_density", "ATON", stacks).damageMultiplier));
    assert.equal(said("wind_acceleration", stacks), pct(1 / shot("wind_acceleration", "AERO", stacks).cooldownMultiplier));
    assert.equal(said("thermal_expansion", stacks), pct(shot("thermal_expansion", "TERMO", stacks).splashRadiusMultiplier));
    assert.equal(said("quantum_fracture", stacks), pct(1 + shot("quantum_fracture", "FOTON", stacks).critChanceBonus));
    assert.equal(said("command_velocity", stacks), pct(command("command_velocity", stacks).moveSpeedMultiplier));
    assert.equal(said("fusion_resonance", stacks), pct(command("fusion_resonance", stacks).overloadGainMultiplier));
    assert.equal(said("swarm_cohesion", stacks), pct(command("swarm_cohesion", stacks).leashMultiplier));
    assert.equal(said("core_magnetism", stacks), `+${command("core_magnetism", stacks).magnetRadiusBonus}`);
    assert.equal(said("hydro_regenesis", stacks), `+${Math.round(command("hydro_regenesis", stacks).shieldRegenPerSecond * 10) / 10}`);
  }
  assert.equal(UPGRADE_RELICS.hydro_regenesis.value(1, "es"), "+0,6");
  const engine = read("src/game/EnergySwarmGame.tsx");
  assert.match(engine, /Math\.max\(500, baseCooldown \* \(1 - 0\.40 \* syncStacks\)\)/);
  assert.equal(said("formation_synchronizer", 0), "1.5 s");
  assert.equal(said("formation_synchronizer", 1), "0.9 s");
  assert.equal(said("formation_synchronizer", 2), "0.5 s");
});

test("the chosen body ends inside ENERGY", () => {
  const start = projectRelicFall(0), end = projectRelicFall(ABSORB_MS);
  assert.ok(Math.hypot(start.x, start.y) > 100 && start.scale === 1);
  assert.ok(Math.hypot(end.x, end.y) < 1e-9 && end.scale < 0.2 && end.alpha === 0);
  let last = Infinity;
  for (let age = 0; age <= ABSORB_MS; age += 50) {
    const { x, y } = projectRelicFall(age);
    assert.ok(Math.hypot(x, y) <= last);
    last = Math.hypot(x, y);
  }
  assert.match(FORGED_ART_FILES.relics, /relics\.webp$/);
  assert.equal(RELIC_CELL * RELIC_COLUMNS, 960);
});

test("nothing in space stands on a floor any more", () => {
  const missions = read("src/game/missionArt.ts"), laws = read("src/game/worldLawArt.ts");
  assert.doesNotMatch(missions, /shadow\(/);
  assert.doesNotMatch(missions, /"tower_|"pad"|"cage"|"reactor"/);
  assert.doesNotMatch(laws, /"belt"|"rail"|"press"/);
  const words = read("src/game/worldLaws.ts") + read("src/game/sectorMissions.ts");
  assert.doesNotMatch(words, /es: "[^"]*(cinta|prensa|torres|cápsula|jaula)/i);
});
