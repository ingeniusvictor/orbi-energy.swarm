import assert from "node:assert/strict";
import test from "node:test";
import { FORGED_ART_FILES } from "../src/game/forgedArt";
import { ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID } from "../src/game/ferrumWorld";
import { LAW_CELLS } from "../src/game/worldLawArt";
import {
  BELT_PERIOD_MS, createWorldLaw, findSlingshotWell, HEAT_HOT, HEAT_MAX,
  isInsideStrike, PRESS_WARNING_MS, projectHeatDamage, projectHeatDashRecovery,
  projectLawDrift, projectWorldLaw, stepWorldLaw, VENT_WARNING_MS, WORLD_LAW_TEXT,
  type WorldLawInput, type WorldLawSignal, type WorldLawState,
} from "../src/game/worldLaws";

const FRAME = 1000 / 60;
const at = (over: Partial<WorldLawInput> = {}): WorldLawInput => ({
  deltaMs: FRAME, playerX: 800, playerY: 480, inputX: 0, inputY: 0,
  dashing: false, bossActive: false, ...over,
});
const run = (law: WorldLawState, ms: number, over: Partial<WorldLawInput> = {}) => {
  const signals: { signal: WorldLawSignal; atMs: number }[] = [];
  const strikes = [];
  for (let t = 0; t < ms; t += FRAME) {
    const step = stepWorldLaw(law, at(over));
    signals.push(...step.signals.map((signal) => ({ signal, atMs: t })));
    strikes.push(...step.strikes);
  }
  return { signals, strikes };
};

test("each world has its own law and the Campaign keeps the original rules", () => {
  assert.equal(projectWorldLaw(true, ASTERIA_WORLD_CHOICE), "GRAVITY");
  assert.equal(projectWorldLaw(true, FERRUM_WORLD_ID), "CONVEYOR");
  assert.equal(projectWorldLaw(true, PYRA_WORLD_ID), "HEAT");
  assert.equal(projectWorldLaw(false, PYRA_WORLD_ID), "NONE");
  const none = createWorldLaw("NONE", 5);
  assert.deepEqual(stepWorldLaw(none, at({ inputX: 3 })), { strikes: [], signals: [], shift: { x: 0, y: 0 } });
  assert.equal(projectHeatDamage(none), 1);
});

test("a sector is laid out the same way on every replay", () => {
  for (const law of ["GRAVITY", "CONVEYOR", "HEAT"] as const) {
    assert.deepEqual(createWorldLaw(law, 4), createWorldLaw(law, 4));
  }
  assert.notDeepEqual(createWorldLaw("GRAVITY", 4).wells, createWorldLaw("GRAVITY", 5).wells);
});

test("ASTERIA: wells never open on the starting point and settle bodies into orbit", () => {
  for (let sector = 1; sector <= 40; sector += 1) {
    const law = createWorldLaw("GRAVITY", sector);
    assert.ok(law.wells.length >= 1 && law.wells.length <= 3);
    for (const well of law.wells) {
      assert.ok(Math.hypot(well.x - 800, well.y - 480) > well.radius + 20, `sector ${sector}`);
    }
  }
  const law = createWorldLaw("GRAVITY", 1);
  const well = law.wells[0];
  let x = well.x + 140, y = well.y;
  let turned = 0;
  let previous = 0;
  for (let i = 0; i < 1200; i += 1) {
    const drift = projectLawDrift(law, x, y, false);
    x += drift.x; y += drift.y;
    const angle = Math.atan2(y - well.y, x - well.x);
    let step = angle - previous;
    if (step > Math.PI) step -= Math.PI * 2;
    if (step < -Math.PI) step += Math.PI * 2;
    turned += step; previous = angle;
  }
  const radius = Math.hypot(x - well.x, y - well.y);
  assert.ok(radius > 45 && radius < 130, `orbits instead of piling up: ${radius}`);
  assert.ok(Math.abs(turned) > Math.PI * 2, "at least one full turn");
  assert.equal(findSlingshotWell(law, well.x + 10, well.y)?.x, well.x);
  assert.equal(findSlingshotWell(law, well.x + well.radius * 2, well.y), null);
});

test("ASTERIA: the pilot can always fly out of a well", () => {
  const law = createWorldLaw("GRAVITY", 1);
  const well = law.wells[0];
  for (let heading = 0; heading < 8; heading += 1) {
    const angle = heading * Math.PI / 4;
    let x = well.x + 6, y = well.y, frames = 0;
    law.glideX = law.glideY = 0;
    while (Math.hypot(x - well.x, y - well.y) < well.radius && frames < 400) {
      const inputX = Math.cos(angle) * 2.8, inputY = Math.sin(angle) * 2.8;
      const step = stepWorldLaw(law, at({ playerX: x + inputX, playerY: y + inputY, inputX, inputY }));
      x += inputX + step.shift.x; y += inputY + step.shift.y; frames += 1;
    }
    assert.ok(frames < 130, `heading ${heading} took ${frames} frames`);
  }
});

test("ASTERIA: letting go glides to a stop instead of drifting forever", () => {
  const law = createWorldLaw("GRAVITY", 1);
  law.wells = [];
  for (let i = 0; i < 60; i += 1) stepWorldLaw(law, at({ inputX: 2.8 }));
  let glide = 0;
  for (let i = 0; i < 120; i += 1) glide += stepWorldLaw(law, at()).shift.x;
  assert.ok(glide > 6 && glide < 30, `glide ${glide}`);
  assert.ok(Math.abs(stepWorldLaw(law, at()).shift.x) < 0.01);
});

test("FERRUM: belts announce every turn and never outrun ENERGY", () => {
  const law = createWorldLaw("CONVEYOR", 3);
  assert.equal(law.belts.length, 2);
  const first = law.belts[0].direction;
  const { signals } = run(law, BELT_PERIOD_MS + 200);
  const warned = signals.find((s) => s.signal === "BELT_WARNING")!.atMs;
  const turned = signals.find((s) => s.signal === "BELT_REVERSED")!.atMs;
  assert.ok(turned - warned > 1_300);
  assert.notEqual(law.belts[0].direction, first);
  law.beltClockMs = 3_000;
  const drift = projectLawDrift(law, 800, law.belts[0].y, true);
  assert.ok(Math.abs(drift.x) > 1.2 && Math.abs(drift.x) < 2.8 * 0.75);
  assert.deepEqual(projectLawDrift(law, 800, law.belts[0].y + 200, true), { x: 0, y: 0 });
});

test("FERRUM: a press always warns first, and rests during the boss", () => {
  const law = createWorldLaw("CONVEYOR", 3);
  const { signals, strikes } = run(law, 20_000);
  const slams = signals.filter((s) => s.signal === "PRESS_SLAM");
  assert.ok(slams.length >= 4);
  assert.equal(strikes.length, slams.length);
  const firstWarning = signals.find((s) => s.signal === "PRESS_WARNING")!.atMs;
  assert.ok(slams[0].atMs - firstWarning >= PRESS_WARNING_MS - FRAME * 2);
  assert.ok(isInsideStrike(strikes[0], strikes[0].x + 40, strikes[0].y, 10));
  assert.ok(!isInsideStrike(strikes[0], strikes[0].x + 160, strikes[0].y, 10));
  const calm = run(createWorldLaw("CONVEYOR", 10), 20_000, { bossActive: true });
  assert.equal(calm.strikes.length, 0);
});

test("PYRA: heat pays, then burns, and the Dash turns it into a ring", () => {
  const law = createWorldLaw("HEAT", 1);
  run(law, 2_000);
  assert.ok(law.heat > 30 && law.heat < HEAT_HOT);
  assert.equal(projectHeatDamage(law), 1);
  const hot = run(law, 3_200);
  assert.ok(hot.signals.some((s) => s.signal === "HOT"));
  assert.ok(projectHeatDamage(law) > 1.3);
  assert.ok(projectHeatDashRecovery(law) > 4, "heat recharges the Dash");
  assert.equal(law.heat, HEAT_MAX);
  assert.ok(run(law, 2_500).signals.some((s) => s.signal === "OVERHEAT_BURN"));
  const release = stepWorldLaw(law, at({ dashing: true, inputX: 12 }));
  assert.equal(release.strikes[0].kind, "HEAT_RING");
  assert.equal(release.strikes[0].playerDamage, 0);
  assert.equal(law.heat, 0);
  assert.equal(stepWorldLaw(law, at({ dashing: true, inputX: 12 })).strikes.length, 0);
});

test("PYRA: moving cools ENERGY down and vents always warn first", () => {
  const law = createWorldLaw("HEAT", 5);
  law.heat = 60;
  const { signals, strikes } = run(law, 15_000, { inputX: 2.8 });
  assert.ok(law.heat < 60);
  const warnings = signals.filter((s) => s.signal === "VENT_WARNING");
  const eruptions = signals.filter((s) => s.signal === "VENT_ERUPT");
  assert.ok(warnings.length >= 3 && eruptions.length >= 2);
  assert.ok(eruptions[0].atMs - warnings[0].atMs >= VENT_WARNING_MS - FRAME * 2);
  assert.equal(strikes.length, eruptions.length);
});

test("laws explain themselves in both languages and have their art", () => {
  for (const text of Object.values(WORLD_LAW_TEXT)) {
    assert.notEqual(text.name.es, text.name.en);
    assert.notEqual(text.rule.es, text.rule.en);
    assert.ok(text.rule.es.length < 110 && text.rule.en.length < 110);
  }
  assert.match(FORGED_ART_FILES.laws, /laws\.webp$/);
  for (const [x, y, w, h] of Object.values(LAW_CELLS)) {
    assert.ok(x + w <= 1024 && y + h <= 1056);
  }
});
