import assert from "node:assert/strict";
import test from "node:test";

import {
  ENERGY_REACTIONS, REACTION_WINDOW_MS, findEnergyReaction, resolveEnergyReaction,
} from "../src/game/energyReactions";
import { EVO8_COLLECTIBLE_ENERGIES } from "../src/game/orbiEvolution";

const base = {
  mark: { energyId: "HYDRO" as const, atMs: 1000 },
  energyId: "TERMO" as const, nowMs: 1200,
  enemyReadyAtMs: 0, fieldReadyAtMs: 0, overload: false,
};

test("twelve unique reactions, and every energy takes part in at least two", () => {
  assert.equal(ENERGY_REACTIONS.length, 12);
  assert.equal(new Set(ENERGY_REACTIONS.map((r) => r.id)).size, 12);
  assert.equal(new Set(ENERGY_REACTIONS.map((r) => [...r.pair].sort().join())).size, 12);
  for (const energy of EVO8_COLLECTIBLE_ENERGIES) {
    const count = ENERGY_REACTIONS.filter((r) => r.pair.includes(energy)).length;
    assert.ok(count >= 2, `${energy} only reacts ${count} times`);
  }
});

test("order does not matter and an energy never reacts with itself", () => {
  assert.equal(findEnergyReaction("HYDRO", "TERMO")?.id, "STEAM");
  assert.equal(findEnergyReaction("TERMO", "HYDRO")?.id, "STEAM");
  assert.equal(findEnergyReaction("HYDRO", "HYDRO"), null);
  assert.equal(findEnergyReaction("GAIA", "HYDRO"), null);
});

test("reactions need a recent mark and respect both cooldowns", () => {
  assert.equal(resolveEnergyReaction(base)?.id, "STEAM");
  assert.equal(resolveEnergyReaction({ ...base, mark: undefined }), null);
  assert.equal(resolveEnergyReaction({ ...base, nowMs: 1001 + REACTION_WINDOW_MS }), null);
  assert.equal(resolveEnergyReaction({ ...base, enemyReadyAtMs: 1300 }), null);
  assert.equal(resolveEnergyReaction({ ...base, fieldReadyAtMs: 1300 }), null);
});

test("overload lifts the field limit but never the per-enemy one", () => {
  assert.equal(resolveEnergyReaction({ ...base, fieldReadyAtMs: 1300, overload: true })?.id, "STEAM");
  assert.equal(resolveEnergyReaction({ ...base, enemyReadyAtMs: 1300, overload: true }), null);
});

test("every reaction amplifies the shot and names itself in both languages", () => {
  for (const reaction of ENERGY_REACTIONS) {
    assert.ok(reaction.damageMultiplier > 1, reaction.id);
    assert.ok(reaction.name.es && reaction.name.en);
    assert.ok(reaction.radius <= 130 && reaction.damageMultiplier <= 3);
  }
});
