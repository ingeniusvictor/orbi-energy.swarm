import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { ENERGY_REACTIONS } from "../src/game/energyReactions";
import {
  CHAIN_GAP_MS, CHAIN_REST_MS, CLOUD_BIRTH_MS, CLOUD_LIFE_MS, CLOUD_SHOT_MS, createThirdElement, leaveCloud, MAX_CLOUDS,
  stepThirdElement, THIRD_ELEMENTS, type ThirdElementId, type ThirdStep,
} from "../src/game/thirdElement";

const ALL = new Set(["FOTON", "HYDRO", "TERMO", "MAGNE", "KINETRIX", "AERO", "ATON", "QUANTUM", "H2NOVA"]);
const foe = (x: number, y: number, over = {}): any => ({
  id: `foe-${x}-${y}`, x, y, size: 14, maxHealth: 60, isDead: false, isBoss: false, shootCooldown: 100, ...over,
});
const crowd = () => [foe(860, 480), foe(740, 500), foe(800, 580), foe(820, 380), foe(900, 560, { maxHealth: 200 }), foe(700, 420)];

const world = () => {
  const state = createThirdElement();
  let nowMs = 0;
  const run = (ms: number, over: any = {}) => {
    const total: ThirdStep = { strikes: [], impacts: [], shots: [], heal: 0, started: [] };
    for (let left = ms; left > 0; left -= 20) {
      nowMs += 20;
      const step = stepThirdElement(state, {
        deltaMs: 20, nowMs, x: 400, y: 480, members: [], enemies: [], shots: [], ...over,
      });
      total.strikes.push(...step.strikes); total.impacts.push(...step.impacts); total.shots.push(...step.shots);
      total.heal += step.heal; total.started.push(...step.started);
    }
    return total;
  };
  return { state, run };
};

test("at least eight chains, every one of three different energies and every reaction with a future", () => {
  assert.ok(THIRD_ELEMENTS.length >= 8);
  const recipes = THIRD_ELEMENTS.map((item) => {
    const { pair } = ENERGY_REACTIONS.find(({ id }) => id === item.from)!;
    const energies = [...pair, item.with];
    assert.equal(new Set(energies).size, 3, item.id);
    return `${item.from}+${item.with}`;
  });
  assert.equal(new Set(recipes).size, THIRD_ELEMENTS.length);
  for (const { id } of ENERGY_REACTIONS) assert.ok(THIRD_ELEMENTS.some((item) => item.from === id), id);
  for (const energy of ALL) assert.ok(THIRD_ELEMENTS.some((item) => item.with === energy), energy);
  for (const { name, effect } of THIRD_ELEMENTS) {
    assert.notEqual(name.es, name.en === "Aurora" ? "" : name.en);
    for (const text of [effect.es, effect.en]) assert.ok(text.length <= 62 && !/\d+ ?%/.test(text), text);
  }
});

test("a nebula is only left when someone on board can finish it, and it fades by itself", () => {
  const { state, run } = world();
  assert.equal(leaveCloud(state, "RAIL", 800, 480, new Set(["MAGNE", "KINETRIX"])), false);
  assert.equal(leaveCloud(state, "RAIL", 800, 480, ALL), true);
  assert.equal(leaveCloud(state, "RAIL", 300, 480, ALL), false, "one nebula of each kind at a time");
  assert.equal(leaveCloud(state, "PRISM", 300, 480, ALL), true);
  assert.equal(leaveCloud(state, "SONIC", 500, 480, ALL), false, `never more than ${MAX_CLOUDS}`);
  run(CLOUD_LIFE_MS + 40);
  assert.equal(state.clouds.length, 0);
});

test("an ORBI inside or a shot crossing completes it; the wrong energy does nothing", () => {
  const { state, run } = world();
  leaveCloud(state, "RAIL", 800, 480, ALL);
  assert.equal(run(CLOUD_BIRTH_MS + 400, { members: [{ x: 800, y: 480, energyId: "HYDRO" }] }).started.length, 0);
  assert.equal(run(40, { members: [{ x: 830, y: 480, energyId: "TERMO" }] }).started[0].chain.id, "PLASMA_RAIL");
  assert.equal(state.clouds.length, 0);
  const other = world();
  leaveCloud(other.state, "RAIL", 800, 480, ALL);
  other.run(CLOUD_SHOT_MS - 60);
  const shot = { x: 810, y: 480, vx: 0, vy: 0, damage: 4, life: 500, color: "#fff", energyId: "TERMO" };
  assert.equal(other.run(20, { shots: [{ ...shot, fromPlayer: true }] }).started.length, 0, "the pilot goes first");
  other.run(60);
  assert.equal(other.run(20, { shots: [{ ...shot, fromPlayer: false }] }).started.length, 0);
  assert.equal(other.run(20, { shots: [{ ...shot, fromPlayer: true }] }).started.length, 1);
});

test("one chain every 0.4 s at most, and a recipe rests before it can come back", () => {
  assert.ok(CHAIN_GAP_MS >= 400);
  const { state, run } = world();
  leaveCloud(state, "RAIL", 800, 480, ALL);
  leaveCloud(state, "PRISM", 800, 480, ALL);
  const members = [{ x: 800, y: 480, energyId: "TERMO" }, { x: 800, y: 480, energyId: "KINETRIX" }];
  assert.equal(run(CLOUD_BIRTH_MS + 40, { members }).started.length, 1);
  assert.equal(run(CHAIN_GAP_MS - 80, { members }).started.length, 0);
  assert.equal(run(120, { members }).started.length, 1);
  assert.equal(leaveCloud(state, "RAIL", 800, 480, ALL), false);
  run(CHAIN_REST_MS);
  assert.equal(leaveCloud(state, "RAIL", 800, 480, ALL), true);
});

test("every chain does something of its own and nothing of it hurts ENERGY", () => {
  const felt = new Set<string>();
  for (const { id, from, with: energy, lifeMs } of THIRD_ELEMENTS) {
    const { state, run } = world();
    const enemies = crowd();
    const before = enemies.map(({ x, y }) => `${x},${y}`).join();
    const shots = [{ x: 420, y: 480, vx: 1, vy: 0, damage: 5, life: 900, fromPlayer: false, color: "#f00" }];
    leaveCloud(state, from, 800, 480, ALL);
    run(CLOUD_BIRTH_MS, { enemies, shots });
    const all = run(lifeMs + 80, { enemies, shots, members: [{ x: 800, y: 480, energyId: energy }] });
    const moved = enemies.map(({ x, y }) => `${x},${y}`).join() !== before;
    const slowed = enemies.filter((enemy) => (enemy.slowTimer ?? 0) > 0).length;
    const summary = [all.strikes.length, all.impacts.length, all.shots.length, all.heal, moved, slowed,
      shots[0].life === 0, all.strikes[0]?.halfWidth].join("|");
    assert.notEqual(summary, "0|0|0|0|false|0|false|", id);
    assert.ok(!felt.has(summary), `${id} feels like another one: ${summary}`);
    felt.add(summary);
    assert.ok(all.strikes.every((item) => item.playerDamage === 0), id);
    assert.equal(state.chains.length, 0, `${id} ends`);
  }
});

test("the drifting cloud still waits for MAGNE and becomes the storm", () => {
  const { state, run } = world();
  leaveCloud(state, "STEAM", 800, 480, ALL);
  run(CLOUD_BIRTH_MS);
  const enemies = [foe(1100, 480), foe(1120, 500)];
  assert.equal(run(20, { enemies, members: [{ x: 800, y: 480, energyId: "AERO" }] }).started[0].chain.id, "DRIFTING_CLOUD");
  run(1_500, { enemies });
  const [cloud] = state.clouds;
  assert.ok(cloud.x > 900, "it travels towards the foes");
  assert.deepEqual(cloud.waits, ["MAGNE"]);
  const storm = run(900, { enemies, members: [{ x: cloud.x, y: cloud.y, energyId: "MAGNE" }] });
  assert.equal(storm.started[0].chain.id, "STAR_STORM" satisfies ThirdElementId);
  assert.ok(storm.strikes.length >= 4);
  assert.equal(state.clouds.length, 0);
});

test("the rules stay pure and the nebulae are small original files", () => {
  const rules = readFileSync(new URL("../src/game/thirdElement.ts", import.meta.url), "utf8");
  assert.doesNotMatch(rules, /Math\.random\(|document\.|window\.|\.health\b/);
  const art = new URL("../public/assets/forged/clouds.webp", import.meta.url);
  assert.ok(existsSync(art) && statSync(art).size < 90_000);
  assert.ok(existsSync(new URL("../art/blender/clouds.py", import.meta.url)));
});
