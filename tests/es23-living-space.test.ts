import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  cellAt, createLivingSpace, dragShots, floodSpace, gasAt, GAS_LIFE_MS, GAS_TEXT, SPACE_CELLS, SPACE_MIXES, SPACE_TICK_MS,
  stepLivingSpace, touchSpace, visibleCells, type Gas, type LivingSpace, type SpaceFoe,
} from "../src/game/livingSpace";
import type { OrbiEnergyId } from "../src/game/types";

const foe = (x: number, y: number, maxHealth = 200, isBoss = false): SpaceFoe => ({ id: `${x}/${y}`, x, y, size: 14, health: maxHealth, maxHealth, isBoss });
const run = (space: LivingSpace, ms: number, foes: SpaceFoe[] = [], pilot = { x: 40, y: 40 }) => {
  const impacts: { damage: number; gas: Gas | null; foe: SpaceFoe }[] = [], chilled = new Set<string>();
  for (let at = 0; at < ms; at += 16) {
    const step = stepLivingSpace(space, { deltaMs: 16, pilot, foes });
    impacts.push(...step.impacts);
    step.chilled.forEach(({ id }) => chilled.add(id));
  }
  return { impacts, chilled };
};
const soaked = (energy: OrbiEnergyId, x = 420, y = 420, hits = 3) => {
  const space = createLivingSpace();
  for (let hit = 0; hit < hits; hit += 1) touchSpace(space, energy, x, y);
  return space;
};

test("ES-23A one coarse grid, ten thoughts a second", () => {
  assert.equal(SPACE_CELLS, 960);
  const space = soaked("HYDRO");
  for (let at = 0; at < 1_000; at += 16) stepLivingSpace(space, { deltaMs: 16, pilot: { x: 0, y: 0 }, foes: [] });
  assert.ok(space.tick <= 1_000 / SPACE_TICK_MS && space.tick >= 8, `${space.tick}`);
  assert.equal(cellAt(-1, 20), -1);
  assert.equal(cellAt(1_600, 20), -1);
  assert.equal(cellAt(1_599, 959), 959);
});

test("ES-23A each energy leaves its own gas, after more than one hit", () => {
  const leaves: [OrbiEnergyId, Gas | null][] = [["HYDRO", "MIST"], ["TERMO", "FIRE"], ["ATON", "FIRE"], ["FOTON", "CHARGE"],
    ["MAGNE", "CHARGE"], ["QUANTUM", "CHARGE"], ["AERO", null], ["H2NOVA", null], ["KINETRIX", null], ["GAIA", null]];
  for (const [energy, gas] of leaves) {
    assert.equal(gasAt(soaked(energy, 420, 420, 1), 420, 420), null, `${energy}: a single shot is not enough`);
    assert.equal(gasAt(soaked(energy), 420, 420), gas, energy);
  }
});

test("ES-23A everything is forgotten within eight seconds", () => {
  assert.ok(GAS_LIFE_MS < 8_000);
  for (const energy of ["HYDRO", "TERMO", "FOTON"] as const) {
    const space = soaked(energy, 420, 420, 12);
    floodSpace(space, "FROST", 1_000, 500, 160);
    run(space, 4_000);
    assert.ok(visibleCells(space) > 0, energy);
    run(space, 4_000);
    assert.equal(visibleCells(space), 0, energy);
    assert.ok(space.kind.every((kind) => kind === 0));
  }
  // Also what the wind spreads.
  const fire = soaked("TERMO");
  assert.equal(touchSpace(fire, "AERO", 420, 420)?.id, "WILDFIRE");
  run(fire, 8_000);
  assert.equal(visibleCells(fire), 0);
});

test("ES-23A fire burns, frost slows, mist holds back the shots", () => {
  const inside = foe(420, 420), away = foe(900, 700);
  const fire = run(soaked("TERMO"), 3_000, [inside, away]).impacts;
  assert.ok(fire.length >= 4 && fire.every(({ foe: hit, gas }) => hit === inside && gas === "FIRE"));
  const space = soaked("HYDRO");
  const shots = [true, false].map((fromPlayer) => ({ x: 420, y: 420, vx: 4, vy: 0, life: 900, fromPlayer }));
  run(space, 200);
  dragShots(space, shots, 16.6);
  assert.deepEqual(shots.map(({ x }) => x), [420, 418]);
  assert.equal(touchSpace(space, "AERO", 420, 420)?.id, "FREEZE");
  assert.equal(gasAt(space, 420, 420), "FROST");
  const frost = run(space, 300, [inside, away, foe(420, 420, 900, true)]);
  assert.deepEqual([...frost.chilled], [inside.id], "a boss is not slowed");
});

test("ES-23A the opposite gases undo each other and never strike by themselves", () => {
  const fire = soaked("TERMO", 420, 420, 2);
  for (let hit = 0; hit < 3; hit += 1) touchSpace(fire, "HYDRO", 420, 420);
  assert.notEqual(gasAt(fire, 420, 420), "FIRE", "water puts it out");
  const frost = createLivingSpace();
  floodSpace(frost, "FROST", 420, 420, 60);
  touchSpace(frost, "TERMO", 420, 420);
  assert.equal(gasAt(frost, 420, 420), "MIST", "fire melts it");
  assert.equal(run(frost, 600, [foe(420, 420)]).impacts.length, 0);
});

test("ES-23A the five meetings: who sets them off, how far they reach, and their rest", () => {
  assert.equal(SPACE_MIXES.length, 5);
  for (const mix of SPACE_MIXES) for (const energy of mix.with) {
    const space = createLivingSpace();
    floodSpace(space, mix.gas, 420, 420, 90);
    floodSpace(space, mix.gas, 1_200, 700, 90);
    const near = foe(470, 420), far = foe(1_200, 700), out = foe(700, 420);
    assert.equal(touchSpace(space, energy, 420, 420)?.id, mix.id, `${mix.gas} + ${energy}`);
    const { impacts } = run(space, 40, [near, far, out]);
    if (mix.id === "FREEZE" || mix.id === "WILDFIRE") { assert.equal(impacts.length, 0); continue; }
    assert.deepEqual(impacts.map(({ foe: hit }) => hit), [near], "it runs through one patch, not through the whole field");
    assert.ok(impacts[0].damage > 25 && impacts[0].damage < 90, `${mix.id} ${impacts[0].damage}`);
    assert.equal(gasAt(space, 420, 420), null, "and it uses it up");
    assert.equal(touchSpace(space, energy, 1_200, 700), null, "it rests before the next");
  }
  // It works both ways: water on charged gas is the same lightning.
  const charged = createLivingSpace();
  floodSpace(charged, "CHARGE", 420, 420, 90);
  assert.equal(touchSpace(charged, "HYDRO", 420, 420)?.id, "DISCHARGE");
});

test("ES-23A a boss feels it, but it is not a shortcut", () => {
  const boss = foe(420, 420, 10_000, true), space = createLivingSpace();
  floodSpace(space, "MIST", 420, 420, 260);
  touchSpace(space, "FOTON", 420, 420);
  const [hit] = run(space, 40, [boss]).impacts;
  assert.ok(hit.damage < boss.maxHealth * 0.015, `${hit.damage}`);
});

test("ES-23A told in both languages, painted on one sheet, and only the swarm lays it", () => {
  for (const { name, rule } of Object.values(GAS_TEXT)) assert.ok(name.es !== name.en && rule.es !== rule.en);
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /if \(!proj\.secondary && !isShieldBlock\) touchSpace\(/);
  assert.match(engine, /note\(`SPACE\/\$\{mix\.id\}`\)/);
  const art = readFileSync(new URL("../src/game/livingSpaceArt.ts", import.meta.url), "utf8");
  // The gas is painted again only when the grid has thought: every other frame is a single image.
  assert.match(art, /space\.version - room\.painted >= \(lite \? 2 : 1\)/);
  // And only the part of the sheet that holds gas is copied to the screen.
  assert.match(art, /Math\.max\(room\.left \* SPACE_CELL, view\.left\)/);
  assert.doesNotMatch(art, /Math\.random/);
});
