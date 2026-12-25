import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  closeMission, createMission, holdsSectorOpen, huntsReactor, MISSION_TEXT, planMission,
  projectMissionGoal, projectMissionHint, projectMissionProgress, stepMission,
  type MissionInput, type MissionKind, type MissionScene, type MissionState,
} from "../src/game/sectorMissions";
import { getWaveConfig } from "../src/game/waveDirector";

const FRAME = 1000 / 60;
const KINDS = Object.keys(MISSION_TEXT) as MissionKind[];
const SCENES = ["CAMPAIGN", "ASTERIA", "FERRUM", "PYRA"] as const satisfies readonly MissionScene[];
type Enemies = MissionInput["enemies"];

/** Walks to the goal at a careful pace; Dash every 18 seconds, like the game. */
const pilot = (state: MissionState, limitMs: number, enemies: Enemies = [], hitEvery = Infinity) => {
  const player = { x: 800, y: 480 };
  let ms = 0, dashReady = 0, dashLeft = 0, nextHit = hitEvery;
  while (state.outcome === "ACTIVE" && ms < limitMs) {
    const goal = projectMissionGoal(state, player.x, player.y);
    if (goal) {
      const dx = goal.x - player.x, dy = goal.y - player.y, distance = Math.hypot(dx, dy) || 1;
      if (dashReady <= ms && distance < 150 && (state.kind === "CAGES" || state.kind === "SPARKS")) {
        dashReady = ms + 18_000; dashLeft = 220;
      }
      const speed = dashLeft > 0 ? 11 : 4.6;
      const step = Math.min(distance, speed);
      player.x += dx / distance * step;
      player.y += dy / distance * step;
    }
    const wasHit = ms >= nextHit;
    if (wasHit) nextHit += hitEvery;
    for (const event of stepMission(state, { deltaMs: FRAME, ...player, dashing: dashLeft > 0, wasHit, enemies })) {
      if (event.type === "NODE_DONE" && (state.kind === "CAGES" || state.kind === "SPARKS")) dashReady = ms;
    }
    dashLeft -= FRAME;
    ms += FRAME;
  }
  return ms;
};

test("every world asks for the eight missions, each in its own order", () => {
  const orders = SCENES.map((scene) => {
    const order = Array.from({ length: 8 }, (_, index) => planMission(scene, index + 2, false));
    assert.deepEqual([...order].sort(), [...KINDS].sort(), scene);
    assert.equal(planMission(scene, 1, false), null);
    assert.equal(planMission(scene, 10, false), null, "the boss is mission enough");
    return order.join();
  });
  assert.equal(new Set(orders).size, SCENES.length);
});

test("Infinite alternates missions with pure fights and leaves milestones alone", () => {
  const seen = new Set<string>();
  for (let sector = 11; sector < 60; sector += 1) {
    const kind = planMission("RIFT", sector, true);
    if (sector % 5 === 0 || sector % 2 === 0) assert.equal(kind, null);
    else { assert.ok(kind); seen.add(kind); }
  }
  assert.ok(seen.size >= 6);
});

test("an ordinary pilot can finish each mission inside its sector", () => {
  for (const scene of SCENES) for (let sector = 2; sector <= 9; sector += 1) {
    const kind = planMission(scene, sector, false)!;
    if (kind === "REACTOR") continue;
    const state = createMission(kind, sector, "k", { x: 800, y: 480 });
    const ms = pilot(state, 90_000);
    assert.equal(state.outcome, "DONE", `${scene} ${sector} ${kind}`);
    assert.ok(ms < getWaveConfig(sector).duration, `${scene} ${sector} ${kind}: ${Math.round(ms)} ms`);
    assert.equal(projectMissionProgress(state), 1);
  }
});

test("doing nothing never finishes nor fails anything but an attacked reactor", () => {
  for (const kind of KINDS) {
    const state = createMission(kind, 5, "k", { x: 800, y: 480 });
    for (let ms = 0; ms < 60_000; ms += FRAME) {
      stepMission(state, { deltaMs: FRAME, x: 60, y: 60, dashing: false, wasHit: false, enemies: [] });
    }
    assert.equal(state.outcome, "ACTIVE", kind);
    assert.equal(closeMission(state), kind === "REACTOR" ? "DONE" : "MISSED");
    assert.equal(holdsSectorOpen(state), false);
  }
});

test("the reactor falls if nobody clears its attackers, and repairs with company", () => {
  const attackers = [0, 1, 2].map((index) => ({ x: 800 + index * 8, y: 540, size: 14, isDead: false }));
  const state = createMission("REACTOR", 5, "k", { x: 100, y: 100 });
  let ms = 0;
  while (state.outcome === "ACTIVE" && ms < 60_000) {
    stepMission(state, { deltaMs: FRAME, x: 100, y: 100, dashing: false, wasHit: false, enemies: attackers });
    ms += FRAME;
  }
  assert.equal(state.outcome, "FAILED");
  assert.ok(ms > 6_000, "there is time to react");
  const healing = createMission("REACTOR", 5, "k", { x: 800, y: 480 });
  healing.integrity = 50;
  for (let i = 0; i < 300; i += 1) {
    stepMission(healing, { deltaMs: FRAME, x: 800, y: 560, dashing: false, wasHit: false, enemies: [] });
  }
  assert.ok(healing.integrity > 60);
});

test("part of the crowd goes for the reactor, never the one already on top of ENERGY", () => {
  const state = createMission("REACTOR", 5, "k", { x: 800, y: 480 });
  const ids = Array.from({ length: 400 }, (_, index) => (index * 0.7310585).toString());
  const share = ids.filter((id) => huntsReactor(state, id, 500)).length / ids.length;
  assert.ok(share > 0.35 && share < 0.62, String(share));
  assert.equal(ids.some((id) => huntsReactor(state, id, 60)), false);
  assert.equal(huntsReactor(null, "x", 500), false);
});

test("a hit drops one crystal and it can be picked up again", () => {
  const state = createMission("HAUL", 6, "k", { x: 800, y: 480 });
  pilot(state, 60_000, [], 7_000);
  assert.equal(state.outcome, "DONE");
  const again = createMission("HAUL", 6, "k", { x: 800, y: 480 });
  again.nodes[0].carried = true;
  const events = stepMission(again, { deltaMs: FRAME, x: 300, y: 300, dashing: false, wasHit: true, enemies: [] });
  assert.equal(events[0].type, "DROPPED");
  assert.equal(again.nodes.some((item) => item.carried), false);
});

test("the capsule waits for ENERGY and only slows down when it is surrounded", () => {
  const travel = (x: number, enemies: Enemies) => {
    const state = createMission("ESCORT", 8, "k", { x: 800, y: 480 });
    for (let i = 0; i < 120; i += 1) {
      stepMission(state, { deltaMs: FRAME, x, y: 480, dashing: false, wasHit: false, enemies });
    }
    return projectMissionProgress(state);
  };
  const free = travel(800, []);
  assert.equal(travel(60, []), 0);
  const blocked = travel(800, [{ x: 740, y: 430, size: 12, isDead: false }]);
  assert.ok(blocked > 0 && blocked < free);
});

test("ES-19A: the line under the mission follows what the pilot is doing", () => {
  const state = createMission("TOWERS", 3, "k", { x: 800, y: 480 });
  const star = state.nodes[0];
  const at = (x: number, y: number) => projectMissionHint(state, x, y);
  assert.match(at(star.x + 60, star.y)?.text.es ?? "", /No te alejes/);
  assert.equal(at(star.x + 60, star.y)?.working, true);
  assert.equal(at(star.x + 200, star.y)?.cue?.es, "Entra aquí");
  star.progress = 0.4;
  assert.equal(at(star.x + 150, star.y)?.cue?.es, "Vuelve");
  assert.equal(at(star.x + 60, star.y)?.cue?.es, "40 %");
  for (const kind of KINDS) {
    const mission = createMission(kind, 5, "k", { x: 800, y: 480 });
    for (const [x, y] of [[800, 480], [60, 60], [1500, 900]]) {
      const hint = projectMissionHint(mission, x, y);
      if (!hint) continue;
      assert.ok(hint.text.es.length <= 52 && hint.text.en.length <= 52, hint.text.es);
      assert.ok(!hint.cue || hint.cue.es.length <= 14, hint.cue?.es);
    }
    mission.outcome = "DONE";
    assert.equal(projectMissionHint(mission, 800, 480), null);
  }
});

test("orders are short, bilingual and the rules stay pure", () => {
  for (const { title, how } of Object.values(MISSION_TEXT)) {
    assert.notEqual(title.es, title.en);
    assert.ok(title.es.length <= 30 && how.es.length <= 62, `${title.es} / ${how.es}`);
  }
  const rules = readFileSync(new URL("../src/game/sectorMissions.ts", import.meta.url), "utf8");
  assert.doesNotMatch(rules, /Math\.random\(|document\.|window\.|\.health/);
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /if \(scoreAttackActivationRef\.current \|\| bossActiveRef\.current \|\| !waveActiveRef\.current\) return;\s+const sector/);
});
