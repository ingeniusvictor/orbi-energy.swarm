import test from "node:test";
import assert from "node:assert/strict";
import { ANATOMY_ENERGIES, createAnatomy, REWIRE_MS } from "../src/game/swarmAnatomy.ts";
import {
  buildablePlants, createPlant, findPlant, litPlant, plantOnBlow, plantOnHit, plantOnKill,
  plantOnSpareShield, POWER_PLANTS, stepPlant, wirePlant, TANK_MAX, STAR_MS, EBB_MS,
  MAGMA_DELAY_MS, MIRROR_CHARGE_MS, SAIL_GRAZES, type PlantId,
} from "../src/game/powerPlants.ts";

const foe = (x: number, y: number, over = {}): any => ({
  id: `foe-${x}-${y}`, x, y, size: 14, maxHealth: 40, isDead: false, isBoss: false, shootCooldown: 100, ...over,
});
const bolt = (x: number, y: number): any => ({ x, y, vx: 1, vy: 0, damage: 6, life: 900, fromPlayer: false, color: "#f00" });

/** A swarm already wired as one plant, and a clock to drive it. */
const plant = (id: PlantId) => {
  const { trio } = POWER_PLANTS.find((item) => item.id === id)!;
  const anatomy = createAnatomy();
  anatomy.places = { CORE: trio[0], HALO: trio[1], TRAIL: trio[2] };
  anatomy.levels = { CORE: 1, HALO: 1, TRAIL: 1 };
  const state = createPlant();
  let nowMs = 0;
  const run = (ms: number, over: any = {}) => {
    const total = { strikes: [] as any[], impacts: [] as any[], shots: [] as any[], heal: 0, leak: 0, lit: null as any, boosted: false };
    for (let left = ms; left > 0; left -= 20) {
      nowMs += 20;
      const step = stepPlant(state, anatomy, {
        deltaMs: 20, nowMs, x: 800, y: 480, movedX: 0, movedY: 0, dashing: false,
        shield: 100, shieldMax: 100, enemies: [], shots: [], items: [], ...over,
      });
      total.strikes.push(...step.strikes); total.impacts.push(...step.impacts); total.shots.push(...step.shots);
      total.heal += step.heal; total.leak += step.leak; total.lit ??= step.lit; total.boosted ||= step.boosted;
    }
    return total;
  };
  run(20);
  return { state, anatomy, run };
};

test("twelve different trios, and every energy belongs to exactly four", () => {
  assert.equal(POWER_PLANTS.length, 12);
  assert.equal(new Set(POWER_PLANTS.map(({ trio }) => [...trio].sort().join())).size, 12);
  for (const energy of ANATOMY_ENERGIES) {
    assert.equal(POWER_PLANTS.filter(({ trio }) => trio.includes(energy)).length, 4, energy);
  }
  for (const { rule, name } of POWER_PLANTS) {
    for (const language of ["es", "en"] as const) {
      assert.ok(name[language].length > 3 && rule[language].length <= 90, rule[language]);
      // A rule says what happens, never a plain bonus.
      assert.doesNotMatch(rule[language], /\d+ ?%/);
    }
  }
});

test("a plant lights in any order, only when wired, and wiring keeps who already works", () => {
  assert.equal(findPlant(["TERMO", "ATON", "HYDRO"])?.id, "NUCLEAR");
  assert.equal(findPlant(["TERMO", "ATON", null]), null);
  const anatomy = createAnatomy();
  anatomy.places = { CORE: "FOTON", HALO: "TERMO", TRAIL: "AERO" };
  anatomy.levels = { CORE: 1, HALO: 1, TRAIL: 1 };
  assert.equal(litPlant(anatomy), null);
  assert.equal(wirePlant(anatomy, "NUCLEAR"), true);
  assert.equal(anatomy.places.HALO, "TERMO");
  assert.deepEqual(new Set(Object.values(anatomy.places)), new Set(["ATON", "HYDRO", "TERMO"]));
  assert.equal(anatomy.rewireMs, REWIRE_MS);
  assert.equal(litPlant(anatomy), null);
  anatomy.rewireMs = 0;
  assert.equal(litPlant(anatomy)?.id, "NUCLEAR");
  anatomy.levels.CORE = 0; // stolen
  assert.equal(litPlant(anatomy), null);
  assert.equal(wirePlant(anatomy, "NUCLEAR"), false);
  assert.deepEqual(buildablePlants(new Set(["ATON", "HYDRO", "TERMO", "FOTON"])).map(({ id }) => id), ["NUCLEAR"]);
});

test("without a plant nothing in the game changes", () => {
  const state = createPlant();
  const enemy = foe(820, 480), shot = bolt(810, 480);
  const step = stepPlant(state, createAnatomy(), {
    deltaMs: 20, nowMs: 20, x: 800, y: 480, movedX: 4, movedY: 0, dashing: true, shield: 10, shieldMax: 100,
    enemies: [enemy], shots: [shot], items: [],
  });
  assert.deepEqual([step.strikes, step.impacts, step.shots, step.heal, step.leak, step.boosted], [[], [], [], 0, 0, false]);
  assert.deepEqual([enemy.x, shot.life], [820, 900]);
  assert.equal(plantOnHit(state, enemy, 10), null);
  assert.equal(plantOnBlow(state, 0, 0), null);
});

test("Green hydrogen: spare shield is stored and returns only in danger", () => {
  const { state, run } = plant("GREEN_HYDROGEN");
  plantOnSpareShield(state, 25);
  assert.equal(run(200, { shield: 80 }).heal, 0);
  const saved = run(20, { shield: 30 });
  assert.equal(saved.heal, 25);
  assert.equal(saved.strikes.length, 1);
  assert.equal(run(200, { shield: 30 }).heal, 0);
  plantOnSpareShield(state, 900);
  assert.equal(state.charge * TANK_MAX, TANK_MAX);
});

test("Nuclear: hits heat it, the Dash vents it, and neglect burns ENERGY", () => {
  const vented = plant("NUCLEAR");
  for (let hit = 0; hit < 60; hit += 1) plantOnHit(vented.state, foe(0, 0), 5);
  assert.equal(vented.run(500).strikes.length, 0);
  assert.ok(vented.state.criticalMs > 0);
  const blast = vented.run(20, { dashing: true });
  assert.equal(blast.strikes[0].halfWidth, 235);
  assert.equal(blast.leak, 0);
  const neglected = plant("NUCLEAR");
  for (let hit = 0; hit < 60; hit += 1) plantOnHit(neglected.state, foe(0, 0), 5);
  const leak = neglected.run(4_200);
  assert.equal(leak.leak, 7);
  assert.ok(leak.strikes[0].halfWidth < 235);
  // A pilot already in danger is spared: the reactor never finishes anyone off.
  for (let hit = 0; hit < 60; hit += 1) plantOnHit(neglected.state, foe(0, 0), 5);
  assert.equal(neglected.run(4_200, { shield: 30 }).leak, 0);
});

test("Combined cycle: five fall and a galaxy travels, dragging whoever it meets", () => {
  const { state, run } = plant("COMBINED");
  for (let kill = 0; kill < 4; kill += 1) plantOnKill(state);
  assert.equal(run(100).strikes.length, 0);
  plantOnKill(state);
  const enemy = foe(980, 480);
  const from = enemy.x;
  assert.ok(run(3_000, { enemies: [enemy] }).strikes.length >= 5);
  assert.notEqual(enemy.x, from);
  assert.ok(enemy.displacedUntilMs > 0);
});

test("Fusion ring: shots are caught and only the Dash or a full ring returns them", () => {
  const { state, run } = plant("FUSION");
  const shots = [bolt(820, 480), bolt(850, 490), bolt(1_100, 480)];
  const enemies = [foe(1_000, 480)];
  assert.equal(run(100, { shots, enemies }).shots.length, 0);
  assert.deepEqual(shots.map(({ life }) => life > 0), [false, false, true]);
  const thrown = run(20, { shots, enemies, dashing: true }).shots;
  assert.equal(thrown.length, 2);
  assert.ok(thrown[0].vx > 0);
  assert.equal(state.count, 0);
  // It rests afterwards: a new shot gets through.
  const late = bolt(820, 480);
  run(200, { shots: [late] });
  assert.ok(late.life > 0);
});

test("Stellar wind: enemies go where ENERGY goes, and stay when it stays", () => {
  const { run } = plant("OFFSHORE");
  const near = foe(900, 480), far = foe(1_300, 480), boss = foe(860, 480, { isBoss: true });
  run(200, { enemies: [near, far, boss] });
  assert.equal(near.x, 900);
  run(200, { enemies: [near, far, boss], movedX: 0, movedY: -4 });
  assert.ok(near.y < 470);
  assert.deepEqual([far.y, boss.y], [480, 480]);
});

test("Solar mirror: only standing still, and it picks the strongest", () => {
  const { run } = plant("SOLAR_DISH");
  const weak = foe(850, 480), strong = foe(1_000, 480, { maxHealth: 200 });
  assert.equal(run(3_000, { enemies: [weak, strong], movedX: 4 }).impacts.length, 0);
  const beam = run(MIRROR_CHARGE_MS + 1_000, { enemies: [weak, strong] }).impacts;
  assert.ok(beam.length >= 4);
  assert.ok(beam.every(({ enemy }: any) => enemy === strong));
});

test("Gravity tide: draws in, then hurls away", () => {
  const { run } = plant("TIDAL");
  const enemy = foe(1_000, 480);
  assert.equal(run(EBB_MS - 100, { enemies: [enemy] }).strikes.length, 0);
  assert.ok(enemy.x < 1_000);
  const closestX = enemy.x;
  assert.equal(run(200, { enemies: [enemy] }).strikes.length, 1);
  assert.ok(enemy.x > closestX + 60);
});

test("Magma heart: after four fall, it warns and bursts under the three strongest", () => {
  const { state, run } = plant("GEOTHERMAL");
  const enemies = [foe(900, 480), foe(1_000, 480, { maxHealth: 90 }), foe(700, 480, { maxHealth: 80 }), foe(600, 480, { maxHealth: 70 })];
  for (let kill = 0; kill < 4; kill += 1) plantOnKill(state);
  assert.equal(run(MAGMA_DELAY_MS - 100, { enemies }).strikes.length, 0);
  const strikes = run(300, { enemies }).strikes;
  assert.deepEqual(strikes.map(({ x }: any) => x), [1_000, 700, 600]);
});

test("Solar sail: grazes speed ENERGY up and the fourth erases the shots around", () => {
  const { run } = plant("SOLAR_SAIL");
  const shots = Array.from({ length: SAIL_GRAZES - 1 }, (_, index) => bolt(840 + index, 480));
  const first = run(40, { shots });
  assert.equal(first.strikes.length, 0);
  assert.equal(first.boosted, true);
  const outside = bolt(960, 480);
  const last = run(20, { shots: [...shots, bolt(845, 500), outside] });
  assert.equal(last.strikes.length, 1);
  assert.equal(outside.life, 0);
});

test("Flywheel: movement stores spin and braking lets it out", () => {
  const { state, run } = plant("FLYWHEEL");
  assert.equal(run(2_400, { movedX: 5 }).strikes.length, 0);
  assert.ok(state.charge > 0.99);
  const wave = run(200).strikes;
  assert.equal(wave.length, 1);
  assert.equal(run(1_000).strikes.length, 0);
});

test("Entangled grid: two enemies share every hit, and only they do", () => {
  const { state, run } = plant("ENTANGLED");
  const one = foe(900, 480, { maxHealth: 90 }), two = foe(1_000, 480), alone = foe(800, 200, { maxHealth: 20 });
  run(400, { enemies: [one, two, alone] });
  assert.equal(plantOnHit(state, one, 10)?.enemy, two);
  assert.equal(plantOnHit(state, two, 10)?.enemy, one);
  assert.equal(plantOnHit(state, alone, 10), null);
  two.isDead = true;
  assert.equal(plantOnHit(state, one, 10), null);
});

test("Star cell: a star takes one whole blow and goes out", () => {
  const { state, run } = plant("STAR_CELL");
  assert.equal(plantOnBlow(state, 0, 0), null);
  run(STAR_MS + 100);
  assert.ok(plantOnBlow(state, 800, 480));
  assert.equal(plantOnBlow(state, 800, 480), null);
  run(STAR_MS * 6);
  assert.equal(state.count, 3);
});

test("changing the trio starts the plant from cold", () => {
  const { state, anatomy, run } = plant("STAR_CELL");
  run(STAR_MS * 2);
  assert.ok(state.count > 0);
  anatomy.places = { CORE: "ATON", HALO: "HYDRO", TRAIL: "TERMO" };
  assert.equal(run(20).lit.id, "NUCLEAR");
  assert.deepEqual([state.id, state.count, state.charge], ["NUCLEAR", 0, 0]);
});
