import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createFoodChain, endFeast, FEAST_MS, FOODS, FOOD_OPENS_MS, GUESTS, HUNGER, hungerOf, isFeasting, openFoodChain, placeFood, seatGuest,
  servesFood, stepFoodChain, weighEnemies, type FoodEvent, type FoodState,
} from "../src/game/foodChain";
import { EnemyType, type Enemy } from "../src/game/types";
import { createWorldLaw } from "../src/game/worldLaws";

const enemy = (id: string, extra: Partial<Enemy> = {}): Enemy => ({
  id, type: EnemyType.CRAWLER, x: 0, y: 0, vx: 0, vy: 0, health: 100, maxHealth: 100, speed: 1, size: 14, color: "#fff",
  shootCooldown: 0, pulseCooldown: 0, contactDamageCooldown: 0, isDead: false, flashTicks: 0, ...extra,
} as Enemy);
const still = { x: 800, y: 480, movedX: 0, movedY: 0, dashing: false };
const run = (state: FoodState, enemies: Enemy[], ms: number, pilot = still): FoodEvent[] => {
  const all: FoodEvent[] = [];
  for (let at = 0; at < ms; at += 16) {
    const events = stepFoodChain(state, { deltaMs: 16, pilot, enemies, avoid: [] });
    all.push(...events);
    if (events.some(({ type }) => type === "OPEN")) enemies.forEach((guest, index) => seatGuest(state, guest, index));
  }
  return all;
};
const table = (law: "GRAVITY" | "CONVEYOR" | "HEAT" = "GRAVITY", sector = 3) => {
  const state = createFoodChain(), guests = [0, 1, 2].map((index) => enemy(`g${index}`, { type: FOODS[law].guest }));
  openFoodChain(state, law, sector);
  run(state, guests, FOOD_OPENS_MS + 3_600);
  assert.ok(isFeasting(state) && state.guests.every((guest) => guest.state === "EATING"));
  return { state, guests };
};

test("ES-23B only the three worlds, only when there is a next wave to weaken", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((sector) => servesFood("HEAT", sector)), [3, 5, 7]);
  assert.equal(servesFood("NONE", 3), false);
  assert.equal(new Set(Object.values(FOODS).map(({ guest }) => guest)).size, 3);
  for (const { name, from } of Object.values(FOODS)) assert.ok(name.es !== name.en && /^de/.test(from.es) && /^from/.test(from.en));
});

test("ES-23B cutting the food weakens the next wave between 20 and 35 %", () => {
  assert.deepEqual([...HUNGER], [0, 0.2, 0.28, 0.35]);
  for (const law of ["GRAVITY", "CONVEYOR", "HEAT"] as const) for (const cuts of [1, 2, 3]) {
    const { state, guests } = table(law, 5);
    guests.slice(0, cuts).forEach((guest) => { guest.isDead = true; });
    const events = run(state, guests, FEAST_MS + 3_000);
    assert.equal(events.filter(({ type }) => type === "CUT").length, cuts);
    assert.equal(events.filter(({ type }) => type === "FED").length, GUESTS - cuts);
    assert.equal(hungerOf(state, 6), HUNGER[cuts]);
    assert.equal(hungerOf(state, 7), 0, "one wave, not the rest of the run");
    const wave = Array.from({ length: 20 }, (_, index) => enemy(`w${index}`, { health: 80 + index * 9, maxHealth: 80 + index * 9 }));
    const before = wave.reduce((sum, { health }) => sum + health, 0);
    openFoodChain(state, law, 6);
    assert.equal(weighEnemies(state, 6, wave), 20);
    weighEnemies(state, 6, wave);
    const lost = 1 - wave.reduce((sum, { health }) => sum + health, 0) / before;
    assert.ok(lost > 0.199 && lost < 0.351 && Math.abs(lost - HUNGER[cuts]) < 1e-9, `${law} ${cuts}: ${lost}`);
  }
});

test("ES-23B whoever eats in peace changes nothing, and a boss never goes hungry", () => {
  const { state, guests } = table();
  const events = run(state, guests, FEAST_MS + 3_000);
  assert.equal(events.filter(({ type }) => type === "FED").length, 3);
  assert.deepEqual(events.at(-1), { type: "CLOSED", cut: 0 });
  assert.equal(hungerOf(state, 4), 0);
  state.hungry = { sector: 4, share: 0.35 };
  const boss = enemy("boss", { isBoss: true }), late = enemy("late", { feeding: true });
  assert.equal(weighEnemies(state, 4, [boss, late]), 0);
  assert.equal(boss.health, 100);
});

test("ES-23B the Dash cuts the thread it crosses, and flying slowly does not", () => {
  const { state, guests } = table(), guest = state.guests[0];
  const mx = (state.x + guest.x) / 2, my = (state.y + guest.y) / 2, far = Math.hypot(guest.x - state.x, guest.y - state.y);
  const nx = -(guest.y - state.y) / far * 40, ny = (guest.x - state.x) / far * 40;
  const across = { x: mx + nx, y: my + ny, movedX: nx * 2, movedY: ny * 2, dashing: false };
  assert.equal(run(state, guests, 16, across).length, 0);
  const [event] = run(state, guests, 16, { ...across, dashing: true });
  assert.ok(event?.type === "CUT" && event.by === "DASH" && event.enemy === guests[0]);
  assert.equal(guests[0].feeding, false, "it goes back to being an enemy like any other");
  assert.equal(state.guests.filter(({ state: now }) => now === "EATING").length, 2);
});

test("ES-23B a sector that ends early keeps what was already cut", () => {
  const { state, guests } = table("HEAT", 7);
  guests[0].isDead = true;
  run(state, guests, 16);
  assert.deepEqual(endFeast(state), { type: "CLOSED", cut: 1 });
  assert.equal(hungerOf(state, 8), 0.2);
  assert.equal(endFeast(state), null);
});

test("ES-23B the table is a decision: not next to the pilot, never outside, away from what the law put there", () => {
  for (const law of ["GRAVITY", "CONVEYOR", "HEAT"] as const) for (const sector of [3, 5, 7]) {
    const world = createWorldLaw(law, sector), avoid = [...world.wells, ...world.presses];
    for (const [x, y] of [[800, 480], [120, 120], [1_500, 860], [400, 800]]) {
      const at = placeFood({ x, y }, avoid, sector), gap = Math.hypot(at.x - x, at.y - y);
      assert.ok(gap > 200 && gap < 1_000, `${law} ${sector}: ${gap}`);
      assert.ok(at.x > 150 && at.x < 1_450 && at.y > 150 && at.y < 810);
    }
  }
});

test("ES-23B the engine gives the table its guests and lets nothing else move them", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /if \(enemy\.duoRole \|\| enemy\.feeding\)/);
  assert.match(engine, /weighEnemies\(food, sector, enemiesRef\.current\)/);
  assert.match(engine, /enemiesRef\.current = enemiesRef\.current\.filter\(\(enemy\) => !enemy\.feeding\)/);
});
