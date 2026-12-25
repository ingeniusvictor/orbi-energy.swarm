import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  beatCreature, clearBestiary, createCreatureWatch, CREATURES, HOMES, homeOf, keepCreatures, loadBestiary, lookForCreatures, metIn, parseBestiary,
} from "../src/game/bestiary";
import { CreatureLog } from "../src/components/CreatureLog";
import { foePortraitUrl } from "../src/components/command/FoePortrait";
import { EnemyType } from "../src/game/types";

const memory = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => void memory.set(key, value),
  removeItem: (key: string) => void memory.delete(key),
};
const at = (type: EnemyType, x = 0, y = 0, isDead = false) => ({ type, x, y, isDead });
const PILOT = { x: 0, y: 0 };

test("every creature that can be met has a page, told in both languages", () => {
  const never = new Set([EnemyType.RUN_ECHO, EnemyType.BOSS_ARCHITECT]);
  assert.deepEqual(CREATURES.map(({ type }) => type).sort(), Object.values(EnemyType).filter((type) => !never.has(type)).sort());
  assert.equal(new Set(CREATURES.map(({ name }) => name.es)).size, CREATURES.length);
  for (const { type, name, nature, sign, answer } of CREATURES) {
    for (const text of [name, nature, sign, answer]) {
      assert.ok(text.es.length > 2 && text.en.length > 2, type);
      assert.ok(text.es.length <= 110, `${type}: ${text.es}`);
      assert.doesNotMatch(text.es + text.en, /—|\/\//, type);
    }
  }
  assert.equal(homeOf(EnemyType.LAVA_DREDGER).id, "PYRA");
});

test("each one has its own portrait and each home its own sky", () => {
  for (const { type } of CREATURES) assert.ok(existsSync(new URL(`../public/${foePortraitUrl(type, "")}`, import.meta.url)), type);
  for (const { sky } of HOMES) assert.ok(existsSync(new URL(`../public/assets/forged/${sky}.webp`, import.meta.url)), sky);
});

test("a creature is met when it comes close, once in the pilot's life", () => {
  clearBestiary();
  const watch = createCreatureWatch();
  lookForCreatures(watch, 16, [at(EnemyType.DRONE, 900), at(EnemyType.CRAWLER, 40, 0, true)], PILOT);
  assert.deepEqual(watch.news, []);
  lookForCreatures(watch, 16, [at(EnemyType.DRONE, 200)], PILOT);
  assert.deepEqual(watch.news, [], "it only looks now and then");
  lookForCreatures(watch, 800, [at(EnemyType.DRONE, 200), at(EnemyType.DRONE, 210), at(EnemyType.RUN_ECHO, 10)], PILOT);
  assert.deepEqual(watch.news, [EnemyType.DRONE]);
  assert.deepEqual(loadBestiary(), { DRONE: 0 }, "kept at once");
  assert.deepEqual(createCreatureWatch().news, []);
  const again = createCreatureWatch();
  lookForCreatures(again, 800, [at(EnemyType.DRONE, 5)], PILOT);
  assert.deepEqual(again.news, []);
});

test("defeats are counted and survive the run", () => {
  clearBestiary();
  const watch = createCreatureWatch();
  beatCreature(watch, EnemyType.CRAWLER);
  beatCreature(watch, EnemyType.CRAWLER);
  beatCreature(watch, EnemyType.RUN_ECHO);
  assert.deepEqual(watch.news, [EnemyType.CRAWLER]);
  assert.deepEqual(loadBestiary(), {}, "not written on every hit");
  keepCreatures(watch);
  assert.deepEqual(loadBestiary(), { CRAWLER: 2 });
  assert.equal(metIn(loadBestiary(), HOMES[0]), 1);
});

test("a damaged or foreign save never breaks the log", () => {
  for (const raw of [null, "", "{", "[]", "3", '{"CRAWLER":-1,"NOBODY":4,"DRONE":"x","PARASITE":1.5}'])
    assert.deepEqual(parseBestiary(raw), {}, String(raw));
  assert.deepEqual(parseBestiary('{"DRONE":7,"NOBODY":4}'), { DRONE: 7 });
});

test("whoever has not been met stays a shadow", () => {
  memory.set("orbi_energy_swarm_creatures_v1", '{"DRONE":3}');
  const html = renderToStaticMarkup(createElement(CreatureLog, { language: "es" }));
  assert.match(html, /Dron de Asalto/);
  assert.doesNotMatch(html, /Parásito|Reptador/);
  assert.match(html, /Sin conocer/);
  assert.match(html, /<strong>3<\/strong> vencidas/);
});

test("it only watches: the battle never reads it", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  for (const line of engine.split("\n").filter((text) => text.includes("creaturesRef")))
    assert.match(line, /useRef\(createCreatureWatch|= createCreatureWatch\(\)|(lookFor|keep)Creatures\(|beatCreature\(|creaturesRef\.current\.news/, line.trim());
});
