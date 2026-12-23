import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  cartographerDamageMultiplier, CARTOGRAPHER_HOLOGRAMS, CORRUPT_PURIFY_MS, createCartographer,
  createCorrupt, createThief, kneelCorrupt, planRaiderVisits, projectHolograms, purifiedLevel,
  stepCartographer, stepCorrupt, stepThief, THIEF_FLEE_MS, THIEF_LATCH_MS, THIEF_MIN_SWARM,
} from "../src/game/swarmRaiders";
import { FormationType, type OrbiMember } from "../src/game/types";

const FRAME = 1000 / 60;
const swarmAt = (x: number, y: number, count = 6) => Array.from({ length: count }, (_, index) => ({
  id: `o${index}`, x: x + index * 9, y })) as unknown as OrbiMember[];

test("the thief warns before it takes an ORBI, and takes only one", () => {
  const state = createThief();
  let self = { x: 300, y: 300 };
  const swarm = swarmAt(500, 300);
  let latchedAt = -1, grabbedAt = -1;
  for (let t = 0; t < 12_000 && grabbedAt < 0; t += FRAME) {
    const step = stepThief(state, self, { x: 520, y: 300 }, swarm, FRAME, false);
    self = step;
    if (step.latched) latchedAt = t;
    if (step.grabbed) grabbedAt = t;
  }
  assert.ok(latchedAt > 0 && grabbedAt - latchedAt >= THIEF_LATCH_MS - FRAME * 2);
  assert.equal(state.phase, "FLEE");
});

test("a small swarm is never robbed", () => {
  const state = createThief();
  let self = { x: 480, y: 300 };
  const swarm = swarmAt(500, 300, THIEF_MIN_SWARM - 1);
  for (let t = 0; t < 6_000; t += FRAME) {
    const step = stepThief(state, self, { x: 520, y: 300 }, swarm, FRAME, false);
    assert.equal(step.grabbed, null);
    self = step;
  }
});

test("ENERGY always catches a fleeing thief before its time runs out", () => {
  for (let start = 0; start < 12; start += 1) {
    const state = createThief();
    state.phase = "FLEE";
    state.timerMs = THIEF_FLEE_MS;
    const angle = start * Math.PI / 6;
    let self = { x: 800 + Math.cos(angle) * 40, y: 480 + Math.sin(angle) * 40 };
    const player = { x: 800, y: 480 };
    let inRange = 0;
    for (let t = 0; t < THIEF_FLEE_MS; t += FRAME) {
      const step = stepThief(state, self, player, [], FRAME, false);
      if (step.escaped) break;
      self = step;
      const dx = self.x - player.x, dy = self.y - player.y, d = Math.hypot(dx, dy) || 1;
      // Half a second of human reaction before giving chase at full speed.
      if (t > 500) { player.x += dx / d * 2.8; player.y += dy / d * 2.8; }
      if (d < 260) inRange += FRAME;
      assert.ok(self.x >= 26 && self.x <= 1574 && self.y >= 26 && self.y <= 934);
    }
    assert.ok(inRange > THIEF_FLEE_MS * 0.8, `heading ${start}: ${inRange}`);
  }
});

test("a beaten ORBI kneels, is saved by staying close, and returns stronger", () => {
  const state = createCorrupt("HYDRO", 3, null, 1);
  kneelCorrupt(state);
  let purifiedAt = -1;
  for (let t = 0; t < 4_000 && purifiedAt < 0; t += FRAME) {
    if (stepCorrupt(state, { x: 100, y: 100 }, { x: 130, y: 100 }, FRAME, 1).purified) purifiedAt = t;
  }
  assert.ok(purifiedAt > 0 && purifiedAt <= CORRUPT_PURIFY_MS + FRAME);
  assert.equal(purifiedLevel(state), 4);
  assert.equal(purifiedLevel(createCorrupt("HYDRO", 8, null, 1)), 8);
});

test("left alone it rises once and then fades, never while being helped", () => {
  const state = createCorrupt("AERO", 1, null, 1);
  kneelCorrupt(state);
  const far = { x: 900, y: 900 };
  const events: string[] = [];
  for (let t = 0; t < 30_000 && !events.includes("faded"); t += FRAME) {
    const step = stepCorrupt(state, { x: 100, y: 100 }, far, FRAME, 1);
    if (step.relapsed) { events.push("relapsed"); kneelCorrupt(state); }
    if (step.faded) events.push("faded");
  }
  assert.deepEqual(events, ["relapsed", "faded"]);
  const helped = createCorrupt("AERO", 1, null, 1);
  kneelCorrupt(helped);
  helped.timerMs = 1;
  const step = stepCorrupt(helped, { x: 100, y: 100 }, { x: 110, y: 100 }, FRAME, 1);
  assert.ok(!step.relapsed && !step.faded);
});

test("the cartographer is only as strong as your habit", () => {
  const state = createCartographer();
  const self = { x: 600, y: 480 }, player = { x: 800, y: 480 };
  const run = (formation: FormationType, ms: number) => {
    const seen = { copied: 0, broken: 0, volley: 0 };
    for (let t = 0; t < ms; t += FRAME) {
      const step = stepCartographer(state, self, player, formation, FRAME, 0.9);
      for (const key of ["copied", "broken", "volley"] as const) if (step[key]) seen[key] += 1;
    }
    return seen;
  };
  assert.equal(run(FormationType.DELTA, 2_000).copied, 1);
  assert.ok(cartographerDamageMultiplier(state) < 0.2);
  assert.equal(projectHolograms(state, self, player, 0).length, CARTOGRAPHER_HOLOGRAMS);
  assert.ok(run(FormationType.DELTA, 6_000).volley >= 2);
  assert.equal(run(FormationType.CIRCLE, FRAME * 2).broken, 1);
  assert.ok(cartographerDamageMultiplier(state) > 1.5);
  assert.deepEqual(projectHolograms(state, self, player, 0), []);
  assert.equal(run(FormationType.CIRCLE, 9_000).copied, 1, "it learns the new one later");
});

test("visits introduce one idea at a time and bring stolen ORBI back", () => {
  assert.deepEqual(planRaiderVisits(1, false), []);
  assert.deepEqual(planRaiderVisits(2, false), []);
  assert.deepEqual(planRaiderVisits(3, false).map((v) => v.kind), ["THIEF"]);
  assert.deepEqual(planRaiderVisits(4, false).map((v) => v.kind), ["CORRUPT"]);
  assert.deepEqual(planRaiderVisits(6, false).map((v) => v.kind), ["CARTOGRAPHER"]);
  assert.ok(planRaiderVisits(6, true).some((v) => v.kind === "CORRUPT"));
  assert.deepEqual(planRaiderVisits(10, true), [], "the boss fights alone");
  for (let sector = 1; sector < 10; sector += 1) {
    // Whatever is stolen in the Campaign can still be recovered in it.
    if (planRaiderVisits(sector, false).some((v) => v.kind === "THIEF")) assert.ok(sector < 9);
  }
  for (let sector = 11; sector <= 60; sector += 1) {
    assert.ok(planRaiderVisits(sector, true).some((v) => v.kind === "CORRUPT"));
  }
});

test("the engine protects kneeling ORBI and never loses a captive on scene changes", () => {
  const game = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.equal(game.match(/corrupt\?\.phase !== "KNEEL"/g)?.length, 2);
  assert.equal(game.match(/\n    returnEveryCaptive\(\);/g)?.length, 2);
  assert.equal(game.match(/spareCorrupted\((otherEnemy|enemy)\);/g)?.length, 2);
});
