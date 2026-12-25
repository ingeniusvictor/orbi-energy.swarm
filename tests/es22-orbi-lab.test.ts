import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../src/game/constants";
import { DUO_ORDER } from "../src/game/duoPlans";
import { findEnergyReaction } from "../src/game/energyReactions";
import {
  LAB_CENTRE, LAB_CREW_MAX, LAB_PUZZLES, LAB_SHIELD_FLOOR, LAB_VISITORS, labPlace, labProgress, loadLab, nextPuzzle, noteLab,
  openLab, saveLab, settleFoes, visitorsOf, type LabVisitors,
} from "../src/game/orbiLab";
import { POWER_PLANTS } from "../src/game/powerPlants";
import { planCircuit } from "../src/game/swarmCircuit";
import { FormationType } from "../src/game/types";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const engine = read("src/game/EnergySwarmGame.tsx");

test("ES-22C twenty different puzzles, in two languages, each with its stored solution", () => {
  assert.equal(LAB_PUZZLES.length, 20);
  assert.equal(new Set(LAB_PUZZLES.map(({ id }) => id)).size, 20);
  assert.equal(new Set(LAB_PUZZLES.map(({ title }) => title.es)).size, 20);
  for (const { id, title, goal, hint, crew, solution, need } of LAB_PUZZLES) {
    for (const words of [title, goal, hint]) {
      assert.ok(words.es.length > 3 && words.en.length > 3 && words.es !== words.en, id);
      assert.doesNotMatch(words.es, /\b(the|your|with|enemy)\b/i, id);
    }
    assert.ok(goal.es.length <= 62, `${id}: the goal has to be read during a fight`);
    assert.ok(crew.length >= 1 && crew.length <= LAB_CREW_MAX && need.times >= 1, id);
    assert.ok(solution.length > 0, id);
  }
});

test("ES-22C the player of the simulator knows every step the solutions use", () => {
  const solver = read("scripts/lab-solver.mjs");
  for (const step of new Set(LAB_PUZZLES.flatMap(({ solution }) => solution.map((move) => move.do)))) {
    assert.ok(solver.includes(`"${step}"`), step);
  }
  assert.match(read("scripts/sim-campaign.mjs"), /solveLab\(page/);
});

test("ES-22C everybody is inside the world and in sight, also on a screen held upright", () => {
  const all = [...LAB_PUZZLES.map(({ foes }) => foes), ...(Object.keys(LAB_VISITORS) as LabVisitors[]).map(visitorsOf)];
  for (const foe of all.flat()) for (const upright of [false, true]) {
    const { x, y } = labPlace(foe, upright);
    assert.ok(x > 30 && x < WORLD_WIDTH - 30 && y > 30 && y < WORLD_HEIGHT - 30, JSON.stringify(foe));
    assert.ok(Math.hypot(x - LAB_CENTRE.x, y - LAB_CENTRE.y) > 110, "nobody waits on top of ENERGY");
  }
  // What was to the right is below: the narrow side of a phone shows 240 units each way.
  assert.deepEqual(labPlace({ x: 200, y: 30 }, true), { x: LAB_CENTRE.x - 30, y: LAB_CENTRE.y + 200 });
});

test("ES-22C the puzzles of the threads are about one formation, and it is not the one they start in", () => {
  const wired = LAB_PUZZLES.filter(({ need }) => need.event.startsWith("WIRE/"));
  assert.equal(wired.length, 2);
  for (const { id, crew, formation, need, solution } of wired) {
    const good = Object.values(FormationType).filter((shape) => planCircuit(crew, shape).some(({ reaction }) => `WIRE/${reaction.id}` === need.event));
    assert.equal(good.length, 1, id);
    assert.notEqual(good[0], formation, id);
    assert.ok(solution.some((move) => move.do === "FORM" && move.formation === good[0]), id);
  }
});

test("ES-22C each puzzle brings the energies it asks for", () => {
  for (const { id, crew, need } of LAB_PUZZLES) {
    const [kind, what] = need.event.split("/");
    if (kind === "REACTIONS" && what) assert.ok(crew.some((a) => crew.some((b) => findEnergyReaction(a, b)?.id === what)), id);
    if (kind === "PLANTS") {
      const { trio } = POWER_PLANTS.find((plant) => plant.id === what)!;
      assert.ok(trio.every((energy) => crew.includes(energy)), id);
      // Lit by the pilot, and not by itself: the first three to arrive are not the trio.
      assert.ok(!trio.every((energy) => crew.slice(0, 3).includes(energy)), id);
    }
  }
  for (const { plan } of LAB_PUZZLES) if (plan) assert.ok(DUO_ORDER.includes(plan));
  // A guard only leaves when three are left with ENERGY.
  for (const { crew, solution, id } of LAB_PUZZLES) {
    const guards = solution.filter((move) => move.do === "GUARD").length;
    assert.ok(guards === 0 || crew.length - guards >= 2, id);
  }
});

test("ES-22C a session counts what happened, once, and remembers the solved ones", () => {
  const steam = openLab(LAB_PUZZLES[0]);
  assert.equal(noteLab(steam, "REACTIONS/PRISM"), false);
  assert.equal(noteLab(steam, "REACTIONS/STEAM"), false);
  assert.equal(labProgress(steam), 1);
  assert.equal(noteLab(steam, "REACTIONS/STEAM"), true);
  assert.equal(noteLab(steam, "REACTIONS/STEAM"), false);
  const exam = openLab(LAB_PUZZLES.find(({ id }) => id === "exam")!);
  for (let n = 0; n < 30; n += 1) assert.equal(noteLab(exam, "REACTIONS/STEAM"), false);
  assert.equal(labProgress(exam), 1);
  const free = openLab(null, ["ATON"], "SHOOT");
  assert.equal(noteLab(free, "DEFEAT"), false);

  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) };
  assert.equal(loadLab().size, 0);
  saveLab("steam"); saveLab("steam"); saveLab("rail");
  assert.deepEqual([...loadLab()], ["steam", "rail"]);
  store.set("orbi_energy_swarm_lab_v1", '["steam","nobody",7]');
  assert.deepEqual([...loadLab()], ["steam"]);
  store.set("orbi_energy_swarm_lab_v1", "{broken");
  assert.equal(loadLab().size, 0);
  assert.equal(nextPuzzle(0, new Set(["steam", "storm"])), 2);
  assert.equal(nextPuzzle(19, new Set(LAB_PUZZLES.map(({ id }) => id))), null);
});

test("ES-22C whoever stays still comes back to its place", () => {
  const foe = { id: "a", x: 400, y: 100 }, homes = new Map([["a", { x: 200, y: 100 }]]);
  for (let n = 0; n < 180; n += 1) settleFoes(homes, [foe, { id: "b", x: 0, y: 0 }], 16);
  assert.ok(Math.abs(foe.x - 200) < 2);
});

test("ES-22C nobody falls there and nothing is earned", () => {
  assert.ok(LAB_SHIELD_FLOOR > 0);
  assert.match(engine, /shieldRef\.current = Math\.max\(labRef\.current \? LAB_SHIELD_FLOOR : 0, shieldRef\.current - finalDamage\)/);
  assert.match(engine, /const note = \(id: FindingId\): boolean => \{\s*if \(labRef\.current\) \{ labNote\(id\); return false; \}/);
  assert.match(engine, /const spawnResource = [^\n]+\n\s*if \(labRef\.current\) return;/);
  assert.match(engine, /if \(!labRef\.current\) keepCreatures\(creaturesRef\.current\);/);
  const lab = engine.slice(engine.indexOf("// --- THE LABORATORY (ES-22C) ---"), engine.indexOf("const handleWaveTransitions"));
  assert.doesNotMatch(lab, /commitStats|setNanoCredits|saveGameStats|triggerGameOver/);
});

test("ES-22C the laboratory has two doors and a way out", () => {
  const menu = read("src/components/PremiumNativeNavigation.tsx"), map = read("src/components/LabMap.tsx"), hud = read("src/components/LabHud.tsx");
  assert.match(menu, /orbi-mobile-lab/);
  assert.match(menu, /orbi-tactics-lab/);
  assert.match(map, /"Escape"/);
  for (const id of ["orbi-lab-hint", "orbi-lab-again", "orbi-lab-exit", "orbi-lab-next"]) assert.ok(hud.includes(id), id);
  const names = [...map.matchAll(/es \? "([^"]+)" : "([^"]+)"/g)];
  assert.ok(names.length >= 6 && names.every(([, es, en]) => es !== en));
});
