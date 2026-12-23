import assert from "node:assert/strict";
import test from "node:test";
import {
  ATTUNED_CHARGE, CALDERA_REACH, LAW_AFFINITY, projectTamingGoal, TAMED_MS,
  TAME_CHARGE_MS, TAME_REST_MS, WELL_BURST_RADIUS,
} from "../src/game/lawTaming";
import {
  createWorldLaw, isInsideStrike, projectLawDrift, stepWellGrip, stepWorldLaw, WORLD_LAW_TEXT,
  type GroundStrike, type WorldLawInput, type WorldLawSignal, type WorldLawState,
} from "../src/game/worldLaws";

const FRAME = 1000 / 60;
const at = (over: Partial<WorldLawInput> = {}): WorldLawInput => ({
  deltaMs: FRAME, playerX: 800, playerY: 480, inputX: 0, inputY: 0,
  dashing: false, bossActive: false, ...over,
});
const run = (law: WorldLawState, ms: number, over: Partial<WorldLawInput> = {}) => {
  const signals: WorldLawSignal[] = [];
  const strikes: GroundStrike[] = [];
  for (let t = 0; t < ms; t += FRAME) {
    const step = stepWorldLaw(law, at(over));
    signals.push(...step.signals);
    strikes.push(...step.strikes);
  }
  return { signals, strikes };
};
const tame = (law: WorldLawState, over: Partial<WorldLawInput>) => {
  for (let t = 0; t < 20_000; t += FRAME) {
    if (stepWorldLaw(law, at(over)).signals.includes("TAMED")) return t;
  }
  return Infinity;
};

test("without charging anything the three laws behave as before", () => {
  // Same sector, one pilot far from every object: nothing is ever tamed.
  for (const law of ["GRAVITY", "CONVEYOR", "HEAT"] as const) {
    const state = createWorldLaw(law, 4);
    const { signals } = run(state, 30_000, { playerX: 800, playerY: 480, inputX: 3 });
    assert.ok(!signals.includes("TAMED"), law);
    assert.equal(state.taming.times, 0);
  }
  assert.equal(projectTamingGoal(createWorldLaw("NONE", 4), 800, 480), null);
});

test("ASTERIA: orbiting a well tames it; it then hunts, collapses and rests", () => {
  const law = createWorldLaw("GRAVITY", 3);
  const well = law.wells[0];
  const before = { ...well };
  const took = tame(law, { playerX: well.x + 90, playerY: well.y });
  assert.ok(Math.abs(took - TAME_CHARGE_MS) < 60, `${took}`);
  // The pilot floats free inside; an enemy far beyond the old reach falls in.
  assert.deepEqual(projectLawDrift(law, well.x + 60, well.y, true), { x: 0, y: 0 });
  let x = well.x + well.radius * 1.9, y = well.y;
  for (let t = 0; t < 4_000; t += FRAME) {
    const drift = projectLawDrift(law, x, y, false);
    x += drift.x; y += drift.y;
  }
  assert.ok(Math.hypot(x - well.x, y - well.y) < 60, "the crowd is gathered in the core");
  const { signals, strikes } = run(law, TAMED_MS + 100, { playerX: well.x + 90, playerY: well.y });
  assert.deepEqual(strikes.map((strike) => strike.kind), ["WELL_BURST"]);
  assert.equal(strikes[0].playerDamage, 0);
  assert.equal(strikes[0].halfWidth, WELL_BURST_RADIUS);
  assert.ok(isInsideStrike(strikes[0], x, y, 12));
  assert.ok(signals.includes("TAME_ENDED"));
  assert.deepEqual(law.wells[0], before);
  assert.equal(projectTamingGoal(law, well.x, well.y), null, "it needs a rest");
  run(law, TAME_REST_MS, {});
  assert.ok(projectTamingGoal(law, well.x, well.y));
});

test("an energy that understands the law charges it faster, in every world", () => {
  for (const law of ["GRAVITY", "CONVEYOR", "HEAT"] as const) {
    assert.ok(LAW_AFFINITY[law].length >= 2);
    assert.ok(WORLD_LAW_TEXT[law].tame.es && WORLD_LAW_TEXT[law].tame.en);
    const goal = projectTamingGoal(createWorldLaw(law, 4), 800, 480)!;
    const over = { playerX: goal.x + 1, playerY: goal.y };
    const plain = tame(createWorldLaw(law, 4), over);
    const attuned = tame(createWorldLaw(law, 4), { ...over, attuned: true });
    assert.ok(plain < 8_000 && plain / attuned > 1.4 && plain / attuned < ATTUNED_CHARGE + 0.1, `${law} ${plain} ${attuned}`);
  }
});

test("FERRUM: the tamed belt obeys the pilot and then resumes where it was", () => {
  const law = createWorldLaw("CONVEYOR", 5);
  run(law, 3_000, { playerY: 480 });
  const belt = law.belts[0];
  tame(law, { playerY: belt.y });
  const saved = law.taming.active!;
  const clock = law.beltClockMs;
  const otherPress = { ...law.presses[1] };
  run(law, 400, { playerY: belt.y, inputX: 4 });
  assert.equal(belt.direction, 1);
  assert.ok(projectLawDrift(law, 600, belt.y, false).x > 4);
  run(law, 400, { playerY: belt.y, inputX: -4 });
  assert.equal(belt.direction, -1);
  assert.ok(projectLawDrift(law, 600, belt.y, false).x < -4);
  assert.deepEqual(projectLawDrift(law, 600, belt.y, true), { x: 0, y: 0 });
  // Whoever walks beside it falls in.
  assert.ok(projectLawDrift(law, 600, belt.y + belt.half * 2, false).y < 0);
  const { strikes, signals } = run(law, TAMED_MS - 850, { playerX: 700, playerY: belt.y, inputX: 4 });
  const presses = strikes.filter((strike) => strike.kind === "PRESS");
  assert.ok(presses.length >= 3, `${presses.length}`);
  assert.ok(presses.every((strike) => strike.playerDamage === 0));
  assert.ok(!signals.includes("BELT_REVERSED"));
  while (law.taming.active) stepWorldLaw(law, at({ playerY: 480 }));
  assert.equal(belt.direction, saved.savedDirection);
  assert.ok(Math.abs(law.beltClockMs - clock) < FRAME * 2, "its own clock waited");
  assert.deepEqual({ ...law.presses[0], remainingMs: 0 }, { ...saved.savedPress!, remainingMs: 0 });
  assert.equal(law.presses[1].x, otherPress.x);
});

test("PYRA: the caldera drinks heat, then every eruption opens under an enemy", () => {
  assert.equal(createWorldLaw("HEAT", 1).taming.caldera, null);
  const law = createWorldLaw("HEAT", 4);
  const { caldera } = law.taming;
  assert.ok(caldera && Math.hypot(caldera.x - 800, caldera.y - 480) > CALDERA_REACH * 2);
  law.heat = 95;
  const here = { playerX: caldera.x, playerY: caldera.y };
  const took = tame(law, here);
  assert.ok(took < 3_600, `arriving hot is fast: ${took}`);
  assert.ok(law.heat < 10, "and it cools ENERGY down");
  law.vents.length = 0;
  const prey = [{ x: caldera.x + 200, y: caldera.y }, { x: caldera.x, y: caldera.y + 220 }];
  const { strikes, signals } = run(law, TAMED_MS - 50, { ...here, prey });
  const hits = strikes.filter((strike) => strike.kind === "VENT");
  assert.ok(hits.length >= 7, `${hits.length}`);
  assert.ok(hits.every((strike) => strike.playerDamage === 0 &&
    prey.some((enemy) => isInsideStrike(strike, enemy.x, enemy.y, 10))));
  assert.ok(!signals.includes("OVERHEAT_BURN"));
});

test("a Dash through an object never tames it, and leaving it forgets the charge", () => {
  const law = createWorldLaw("GRAVITY", 2);
  const well = law.wells[0];
  run(law, 6_000, { playerX: well.x + 90, playerY: well.y, dashing: true });
  assert.equal(law.taming.times, 0);
  run(law, 2_000, { playerX: well.x + 90, playerY: well.y });
  const charged = law.taming.charge[0];
  run(law, 2_000, { playerX: 800, playerY: 480 });
  assert.ok(law.taming.charge[0] < charged);
});

test("a wild well holds a body for a while, never for the whole sector", () => {
  for (const sector of [5, 11, 12, 17]) {
    const law = createWorldLaw("GRAVITY", sector);
    for (const well of law.wells) {
      // A slow enemy that only wants to reach the pilot in the middle.
      const arrives = (loosens: boolean) => {
        const body = { x: well.x + 60, y: well.y + 40 }, grip = { heldMs: 0, freeMs: 0 };
        for (let ms = 0; ms < 60_000; ms += FRAME) {
          const dx = 800 - body.x, dy = 480 - body.y, d = Math.hypot(dx, dy);
          if (d < 60) return ms;
          body.x += dx / d * 0.9; body.y += dy / d * 0.9;
          const drift = projectLawDrift(law, body.x, body.y, false);
          if (loosens && !stepWellGrip(grip, drift.x !== 0 || drift.y !== 0, FRAME)) continue;
          body.x += drift.x; body.y += drift.y;
        }
        return Infinity;
      };
      assert.equal(arrives(false), Infinity, "this is the trap the rule opens");
      const ms = arrives(true);
      assert.ok(ms > 5_000 && ms < 30_000, `sector ${sector}: ${Math.round(ms / 1000)} s`);
    }
  }
});
