import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FIGHT_KEYS, headingOf, justPressed, nearestInDirection, PAD_DEADZONE, readPad, RESTING_PAD, type PadLike,
} from "../src/game/gamepad.ts";

const pad = (pressed: number[] = [], axes: number[] = [0, 0]): PadLike => ({
  axes, buttons: Array.from({ length: 17 }, (_, index) => ({ pressed: pressed.includes(index), value: pressed.includes(index) ? 1 : 0 })),
});

test("a stick at rest is still, and a full push is a full push", () => {
  assert.deepEqual(readPad(pad([], [PAD_DEADZONE * 0.9, 0])).stick, { x: 0, y: 0 });
  const { stick } = readPad(pad([], [1, 0]));
  assert.ok(Math.abs(stick.x - 1) < 1e-9 && stick.y === 0);
  const slow = readPad(pad([], [0.5, 0])).stick.x;
  assert.ok(slow > 0.2 && slow < 0.6);
  assert.deepEqual(readPad({ axes: [], buttons: [] }).stick, { x: 0, y: 0 });
});

test("the directional pad flies too, and never faster on a diagonal", () => {
  const { stick } = readPad(pad([12, 15]));
  assert.ok(stick.x > 0 && stick.y < 0);
  assert.ok(Math.abs(Math.hypot(stick.x, stick.y) - 1) < 1e-9);
});

test("a button counts once however long it is held", () => {
  const first = readPad(pad([0, 9])), second = readPad(pad([0, 2]));
  assert.deepEqual(justPressed(RESTING_PAD, first).sort(), ["A", "START"]);
  assert.deepEqual(justPressed(first, second), ["X"]);
  assert.deepEqual(justPressed(second, second), []);
});

test("in a fight every button says a key the game already answers", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  for (const key of new Set(Object.values(FIGHT_KEYS))) assert.ok(engine.includes(`key === "${key}"`), key);
});

test("walking a screen goes to the button ahead, not to the closest one beside it", () => {
  const box = (left: number, top: number, width = 100, height = 40) => ({ left, top, right: left + width, bottom: top + height });
  const list = [box(0, 60), box(0, 120), box(130, 50), box(0, -60)];
  assert.equal(nearestInDirection(box(0, 0), list, "DOWN"), 0);
  assert.equal(nearestInDirection(box(0, 0), list, "UP"), 3);
  assert.equal(nearestInDirection(box(0, 0), list, "RIGHT"), 2);
  assert.equal(nearestInDirection(box(0, 0), list, "LEFT"), -1);
  assert.equal(headingOf({ x: 0.1, y: 0.2 }), null);
  assert.equal(headingOf({ x: -0.9, y: 0.2 }), "LEFT");
  assert.equal(headingOf({ x: 0.3, y: 0.9 }), "DOWN");
});

test("R asks before throwing a run away, and Enter on a button stays with that button", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /if \(isGameOver\) rebootGame\(\);\s*else \{\s*setPauseAsksRestart\(true\);/);
  assert.match(engine, /e\.key === "Enter" && !\(e\.target instanceof Element && e\.target\.closest\("button/);
});
