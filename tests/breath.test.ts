import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BREATH_MAX, BREATH_MS, BREATH_SCALE, breathPilotGain, createBreath, earnBreath, releaseBreath, stepBreath,
} from "../src/game/breath.ts";

const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");

test("a breath is earned only with a Perfect Shift, and never piles up", () => {
  const breath = createBreath();
  assert.equal(releaseBreath(breath), false);
  for (let minute = 0; minute < 100; minute += 1) stepBreath(breath, 60_000);
  assert.equal(breath.charges, 0);
  for (let shift = 0; shift < 9; shift += 1) earnBreath(breath);
  assert.equal(breath.charges, BREATH_MAX);
  // The single place that gives one is the branch that cancels the blow.
  assert.equal(engine.match(/earnBreath\(/g)?.length, 1);
  assert.equal(engine.match(/gainBreath\(\)/g)?.length, 1);
  assert.match(engine, /if \(isPerfectShift\([\s\S]{0,420}?gainBreath\(\);/);
});

test("while it lasts one slow clock rules everything, and time comes back exact", () => {
  const breath = createBreath();
  earnBreath(breath);
  assert.equal(stepBreath(breath, 16), 16);
  assert.equal(releaseBreath(breath), true);
  assert.equal(releaseBreath(breath), false);
  let game = 0;
  for (let ms = 0; ms < BREATH_MS; ms += 16) game += stepBreath(breath, 16);
  assert.ok(Math.abs(game - BREATH_MS * BREATH_SCALE) < 16);
  assert.equal(stepBreath(breath, 16), 16);
  assert.equal(breathPilotGain(breath), 0);
});

test("the clock is slowed before anything reads it, laws and timers included", () => {
  const slow = engine.indexOf("delta = stepBreath(breathRef.current, delta);");
  const clock = engine.indexOf("timeElapsedRef.current += delta;");
  assert.ok(slow > 0 && clock > slow);
  assert.ok(engine.indexOf("updateWorldLaw(\n      delta,") > 0);
});

test("the pilot is faster than the slow world and slower than usual", () => {
  const breath = createBreath();
  earnBreath(breath);
  releaseBreath(breath);
  const share = BREATH_SCALE * (1 + breathPilotGain(breath));
  assert.ok(share > BREATH_SCALE * 2 && share < 0.8, String(share));
});
