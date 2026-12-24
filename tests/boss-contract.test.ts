import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BLACKOUT_DEVOURER_CANON } from "../src/game/waveDirector.ts";
import {
  chooseBossAttack, contractDamage, contractPattern, CONTRACT_DAMAGE, offerClauses, PHASED_ATTACKS, SHARED_ATTACKS,
  type BossContract,
} from "../src/game/bossContract.ts";

const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
const attacks = BLACKOUT_DEVOURER_CANON.attacks;
const random = (seed: number) => () => (seed = seed * 48_271 % 2_147_483_647) / 2_147_483_647;

/** One duel: thirty attacks while the boss goes through its three phases. */
const duel = (contract: BossContract | null, seed: number) => {
  const roll = random(seed), used: string[] = [];
  for (let turn = 0; turn < 30; turn += 1) {
    const chosen = chooseBossAttack(attacks, 1 + Math.floor(turn / 10), used.slice(-2), contract, (item) => item.weight, roll());
    assert.ok(chosen, "a boss never runs out of attacks");
    assert.notEqual(chosen.id, used.at(-1));
    used.push(chosen.id);
  }
  return used;
};

test("in 200 duels the vetoed attack never appears and the reinforced one always does", () => {
  for (let run = 0; run < 200; run += 1) {
    const { veto, boost } = offerClauses("DEVOURER", run * 7_919)[run % 3];
    const used = duel({ chassis: "DEVOURER", veto: veto.id, boost: boost.id }, run + 11);
    assert.equal(used.includes(veto.id), false, veto.id);
    assert.equal(used[0], boost.id);
    assert.ok(used.filter((id) => id === boost.id).length >= 3, boost.id);
  }
});

test("world bosses use the reinforced pattern where the vetoed one would be", () => {
  for (const [chassis, phased] of Object.entries(PHASED_ATTACKS) as [any, any][]) {
    for (const { veto, boost } of offerClauses(chassis, 5)) {
      const contract = { chassis, veto: veto.id, boost: boost.id };
      const used = ([1, 2, 3] as const).map((phase) => phased[contractPattern(contract, chassis, phase) - 1].id);
      assert.equal(used.includes(veto.id), false);
      assert.equal(used.filter((id: string) => id === boost.id).length, 2);
      // A pact with another boss means nothing here.
      assert.equal(contractPattern({ ...contract, chassis: "DEVOURER" }, chassis, 2), 2);
    }
    assert.deepEqual(([1, 2, 3] as const).map((phase) => contractPattern(null, chassis, phase)), [1, 2, 3]);
  }
});

test("every offer has three different vetoes, none feeds itself, and the ids are the engine's", () => {
  for (let seed = 0; seed < 300; seed += 1) {
    const clauses = offerClauses("DEVOURER", seed);
    assert.equal(new Set(clauses.map(({ veto }) => veto.id)).size, 3);
    assert.ok(clauses.every(({ veto, boost }) => veto.id !== boost.id));
    assert.deepEqual(clauses, offerClauses("DEVOURER", seed));
  }
  assert.deepEqual(SHARED_ATTACKS.map(({ id }) => id).sort(), attacks.map(({ id }) => id).sort());
  for (const phased of Object.values(PHASED_ATTACKS)) {
    for (const { id } of phased!) assert.ok(engine.includes(`"${id}"`), id);
  }
});

test("only the reinforced attack hurts more, and without a pact nothing changes", () => {
  const contract: BossContract = { chassis: "DEVOURER", veto: "devourer_beam", boost: "gravity_well" };
  assert.equal(contractDamage(contract, "gravity_well"), CONTRACT_DAMAGE);
  assert.equal(contractDamage(contract, "orbital_shards"), 1);
  assert.equal(contractDamage(null, "gravity_well"), 1);
  assert.ok(new Set(duel(null, 3)).size >= 6);
});

test("the prize is paid in one place: when the defeat sequence of the boss ends", () => {
  assert.equal(engine.match(/payBossContract\(\);/g)?.length, 1);
  assert.match(engine, /bossDefeatedSequenceActiveRef\.current = false;\s*payBossContract\(\);/);
  // Score Attack is the same for everyone: no pact is offered there.
  assert.match(engine, /if \(scoreAttackActivationRef\.current\) return false;/);
});
