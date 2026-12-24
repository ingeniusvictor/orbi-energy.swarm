import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FOTON_GAMEPLAY_COMPOSITE_SIZE as LIGHT_SIZE } from "../src/game/energyLive3D";
import { createGaze, easeGaze, pickPose, POSE_CELL, POSE_COLUMNS, POSE_ROWS } from "../src/game/energyPoses";
import { FOTON_GAMEPLAY_COMPOSITE_SIZE } from "../src/game/fotonGameplay3DRenderer";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("every look has its picture, and the sheet has exactly those pictures", () => {
  const seen = new Set<string>();
  for (let x = -1; x <= 1; x += 0.02) for (let y = -1; y <= 1; y += 0.05) {
    const { column, next, blend, row } = pickPose(x, y);
    assert.ok(column >= 0 && next < POSE_COLUMNS && row >= 0 && row < POSE_ROWS && blend >= 0 && blend < 1);
    seen.add(`${column}/${row}`);
  }
  assert.equal(seen.size, POSE_COLUMNS * POSE_ROWS - POSE_ROWS + (seen.has(`${POSE_COLUMNS - 1}/0`) ? POSE_ROWS : 0));
  assert.deepEqual(pickPose(NaN, Infinity), { column: 6, next: 7, blend: 0, row: 3 });
  assert.deepEqual([pickPose(-5, -5).column, pickPose(5, 5).column], [0, POSE_COLUMNS - 1]);
  const sheet = readFileSync(new URL("../public/assets/forged/energy-poses.webp", import.meta.url));
  const at = sheet.indexOf("VP8X") + 12;
  assert.equal(sheet.readUIntLE(at, 3) + 1, POSE_COLUMNS * POSE_CELL);
  assert.equal(sheet.readUIntLE(at + 3, 3) + 1, POSE_ROWS * POSE_CELL);
  const maker = read("art/blender/energy_poses.mjs");
  assert.match(maker, new RegExp(`COLUMNS = ${POSE_COLUMNS}, ROWS = ${POSE_ROWS}, CELL = ${POSE_CELL}`));
});

test("ENERGY turns its head little by little, and never while paused", () => {
  const gaze = createGaze();
  easeGaze(gaze, 1, 0, 1_000, false);
  assert.equal(gaze.x, 0, "the first frame has no time in it");
  easeGaze(gaze, 1, 0, 1_016, false);
  assert.ok(gaze.x > 0.05 && gaze.x < 0.2);
  const held = gaze.x;
  easeGaze(gaze, 1, 0, 1_400, true);
  assert.equal(gaze.x, held);
  easeGaze(gaze, 1, 0, 9_000, false);
  assert.ok(gaze.x < 0.7, "a long absence is not a jump");
});

test("Three.js is not on the way into a run", () => {
  assert.equal(LIGHT_SIZE, FOTON_GAMEPLAY_COMPOSITE_SIZE);
  const door = read("src/game/energyLive3D.ts");
  assert.match(door, /void import\("\.\/fotonGameplay3DRenderer"\)/);
  assert.doesNotMatch(door, /^import \{/m);
  const canvas = read("src/game/EnergySwarmCanvas.tsx");
  assert.match(canvas, /orElse\("energyPoses", \(\) => prewarmFotonGameplay3D\(qualityPreset\)\)/);
  assert.match(read("src/components/GameHud.tsx"), /from "\.\/presentation\/EnergyPortrait"/);
  assert.match(read("src/components/presentation/EnergyPortrait.tsx"), /React\.lazy\(\(\) => import\("\.\/EnergyStatus3D"\)/);
});
