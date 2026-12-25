import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createSwarmFeelings, feelAlone, feelTogether, projectExpression, projectMoodMotion,
} from "../src/game/orbiFeelings";

test("in the middle of the fight most emblems stay visible", () => {
  const state = createSwarmFeelings();
  let calm = 0, total = 0;
  for (let now = 0; now < 60_000; now += 100) for (let index = 0; index < 12; index += 1) {
    total += 1;
    if (projectExpression(state, `o${index}`, index, now).mood === "CALM") calm += 1;
  }
  assert.ok(calm / total > 0.82 && calm / total < 0.96, String(calm / total));
});

test("a feeling opens, travels through the swarm and passes", () => {
  const state = createSwarmFeelings();
  feelTogether(state, "JOY", 10_000, 2_000);
  assert.equal(projectExpression(state, "a", 0, 10_200).mood, "JOY");
  assert.ok(projectExpression(state, "a", 0, 10_020).open < 0.3, "eyes take a moment to open");
  assert.notEqual(projectExpression(state, "b", 6, 10_100).mood, "JOY", "the last one reacts later");
  assert.equal(projectExpression(state, "b", 6, 10_600).mood, "JOY");
  assert.notEqual(projectExpression(state, "a", 0, 12_400).mood, "JOY");
});

test("losing a friend outweighs a small joy, and a personal joy is its own", () => {
  const state = createSwarmFeelings();
  feelTogether(state, "SAD", 5_000, 2_600);
  feelTogether(state, "JOY", 5_200, 900);
  assert.equal(projectExpression(state, "a", 0, 5_600).mood, "SAD");
  const other = createSwarmFeelings();
  feelAlone(other, "new", "JOY", 1_000, 1_500);
  assert.equal(projectExpression(other, "new", 3, 1_500).mood, "JOY");
  assert.notEqual(projectExpression(other, "old", 3, 1_500).mood, "JOY");
});

test("moods answer to the state of the run", () => {
  const state = createSwarmFeelings();
  state.fierce = true;
  assert.equal(projectExpression(state, "a", 1, 3_000).mood, "FIERCE");
  state.fierce = false;
  state.resting = true;
  assert.equal(projectExpression(state, "a", 1, 3_000).mood, "CURIOUS");
  state.idleMs = 30_000;
  assert.equal(projectExpression(state, "a", 1, 3_000).mood, "SLEEPY");
});

test("feelings only move the drawing, little, and not with reduced motion", () => {
  for (let now = 0; now < 3_000; now += 50) {
    const hop = projectMoodMotion({ mood: "JOY", open: 1 }, 2, now, false);
    assert.ok(Math.abs(hop.y) <= 6.5 && hop.x === 0);
    assert.deepEqual(projectMoodMotion({ mood: "JOY", open: 1 }, 2, now, true), { x: 0, y: 0 });
  }
  const source = readFileSync(new URL("../src/game/orbiFeelings.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /Math\.random|\.speed|\.damage\s*[*+-]?=/);
});
