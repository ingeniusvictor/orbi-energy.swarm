import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach } from "node:test";
import {
  createAscent, CRUISE, DRIFT_SHARE, driftLoot, driftWorldLaw, flightLine, fromAhead, lookAhead, sectorClimb, stepAscent,
} from "../src/game/ascent";
import { drawAscentSky, skyOf, visitDepth, type AscentPlace } from "../src/game/ascentSky";
import { isTallWorld, shapeWorld, WORLD_BOUNDS, WORLD_HEIGHT, WORLD_WIDTH } from "../src/game/constants";
import { GAME_EDITION } from "../src/edition";
import { FORGED_ART_FILES } from "../src/game/forgedArt";
import { cellAt, createLivingSpace, floodSpace, gasAt, SPACE_CELLS, SPACE_COLS, SPACE_ROWS } from "../src/game/livingSpace";
import { createMission, type MissionKind } from "../src/game/sectorMissions";
import { createWorldLaw, WELL_RADIUS } from "../src/game/worldLaws";
import { BiomeType } from "../src/game/types";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const engine = read("src/game/EnergySwarmGame.tsx");
afterEach(() => { shapeWorld(false); });

test("ES-24B the arena stands up with the same area and lies down again untouched", () => {
  assert.deepEqual([WORLD_WIDTH, WORLD_HEIGHT], [1600, 960]);
  assert.equal(shapeWorld(false), false, "nothing to do");
  assert.equal(shapeWorld(true), true);
  assert.deepEqual([WORLD_WIDTH, WORLD_HEIGHT, isTallWorld()], [960, 1600, true]);
  assert.deepEqual(WORLD_BOUNDS, { minX: 8, minY: 8, maxX: 952, maxY: 1592 });
  shapeWorld(false);
  assert.deepEqual(WORLD_BOUNDS, { minX: 8, minY: 8, maxX: 1592, maxY: 952 });
});

test("ES-24B space remembers in both shapes with the same number of cells", () => {
  for (const tall of [true, false]) {
    shapeWorld(tall);
    const space = createLivingSpace();
    assert.equal(SPACE_COLS * SPACE_ROWS, SPACE_CELLS);
    assert.equal(cellAt(WORLD_WIDTH - 1, WORLD_HEIGHT - 1), SPACE_CELLS - 1);
    assert.equal(cellAt(WORLD_WIDTH + 1, 20), -1);
    floodSpace(space, "FIRE", WORLD_WIDTH - 60, WORLD_HEIGHT - 60, 50);
    assert.equal(gasAt(space, WORLD_WIDTH - 60, WORLD_HEIGHT - 60), "FIRE");
    assert.equal(gasAt(space, 60, WORLD_HEIGHT - 60), null, "it does not leak to the other side");
  }
});

test("ES-24B every mission and every law fits inside the arena standing up", () => {
  shapeWorld(true);
  const kinds: MissionKind[] = ["TOWERS", "SPARKS", "CAGES", "ZONES", "HAUL", "LIGHT", "ESCORT"];
  for (let sector = 1; sector <= 12; sector += 1) {
    for (const kind of kinds) {
      for (const x of [120, 480, 860]) {
        const mission = createMission(kind, sector, "t", { x, y: 990 });
        for (const at of [...mission.nodes, ...mission.path, mission.anchor]) {
          assert.ok(at.x >= 40 && at.x <= 920 && at.y >= 40 && at.y <= 1560, `${kind} ${sector}: ${at.x},${at.y}`);
        }
      }
    }
    for (const well of createWorldLaw("GRAVITY", sector).wells) {
      assert.ok(well.x > 60 && well.x < 900 && well.y > 60 && well.y < 1540, `well ${well.x},${well.y}`);
    }
    for (const press of createWorldLaw("CONVEYOR", sector).presses) assert.ok(press.x < 900 && press.y < 1600);
  }
  // What has to be taken somewhere is taken upwards: that is where everyone is going.
  const escort = createMission("ESCORT", 3, "t", { x: 480, y: 990 });
  assert.ok(escort.path.at(-1)!.y < escort.path[0].y - 400);
});

test("ES-24B the climb never stops, races between sectors and never drags the arena along", () => {
  const state = createAscent();
  let moved = 0;
  for (let index = 0; index < 60; index += 1) moved += stepAscent(state, "CRUISE", 1000 / 60);
  assert.ok(Math.abs(state.climbed - CRUISE) < 0.5);
  assert.ok(Math.abs(moved - CRUISE * DRIFT_SHARE) < 0.5);
  for (let index = 0; index < 240; index += 1) {
    const down = stepAscent(state, "ENTRANCE", 1000 / 60);
    assert.ok(down <= CRUISE * 1.3 / 60 * DRIFT_SHARE + 1e-9, "a leap is only seen in the sky");
  }
  assert.ok(state.pace > 4.8);
  for (let index = 0; index < 600; index += 1) stepAscent(state, "STILL", 1000 / 60);
  assert.ok(state.pace < 0.01);
  assert.equal(stepAscent(state, "CRUISE", 0), 0);
  assert.equal(stepAscent(state, "CRUISE", Number.NaN), 0);
});

test("ES-24B ENERGY flies low on the screen, above the thumbs, with the way ahead open", () => {
  const at = flightLine(870, 100, 250);
  assert.ok(at > 870 * 0.45 && at < 870 - 250, `${at}`);
  const short = flightLine(653, 137, 184);
  assert.ok(short + 95 <= 653 - 252 - 20, "on a short phone the swarm still leaves room for a notice");
  assert.equal(flightLine(200, 150, 150), 150, "never outside a tiny screen");
});

test("ES-24C a run opens on ENERGY and flying up never sinks it onto the notices", () => {
  assert.equal(lookAhead(-1, true), -0.4);
  assert.equal(lookAhead(1, true), 1, "flying back shows what is behind");
  assert.equal(lookAhead(-1, false), -1, "lying down nothing changes");
  // Rest, dead zone and the push of flying up: the swarm still ends above the first line of a notice.
  const height = 869, lowest = flightLine(height, 138, 184) + height * (0.045 + 0.12 * 0.4);
  assert.ok(lowest + 32 < height - 252 - 17, `${lowest}`);
  assert.equal(engine.match(/cameraFreshRef\.current = true;/g)?.length, 2, "a run and the Laboratory");
  assert.match(engine, /const follow = fresh \? 1 : 0\.08/);
});

test("ES-24B holes and rivers pass by and come back from above, but wait while they are being tamed", () => {
  shapeWorld(true);
  const law = createWorldLaw("GRAVITY", 6), before = law.wells.map(({ y }) => y);
  driftWorldLaw(law, 12);
  law.wells.forEach((well, index) => assert.equal(well.y, before[index] + 12));
  law.wells[0].y = 1600 + WELL_RADIUS - 1;
  driftWorldLaw(law, 12);
  assert.equal(law.wells[0].y, -WELL_RADIUS);
  assert.ok(law.wells[0].x >= 170 && law.wells[0].x <= 790);
  law.taming.charge[0] = 200;
  const held = law.wells.map(({ y }) => y);
  driftWorldLaw(law, 12);
  assert.deepEqual(law.wells.map(({ y }) => y), held);

  const rivers = createWorldLaw("CONVEYOR", 4);
  for (let index = 0; index < 400; index += 1) {
    driftWorldLaw(rivers, 9);
    rivers.presses.forEach((press, at) => assert.equal(press.y, rivers.belts[at].y, "the stone falls on its river"));
  }
});

test("ES-24B what the fallen drop comes to the pilot and waits there", () => {
  shapeWorld(true);
  let y = 300;
  for (let index = 0; index < 5000; index += 1) y = driftLoot(y, 1000, 0.4);
  assert.ok(y >= 1040 && y < 1042, `${y}`);
  assert.equal(driftLoot(1590, 1550, 1), 1590, "it never leaves the arena");
});

test("ES-24B most attackers come from ahead and nobody appears inside the screen", () => {
  shapeWorld(true);
  const pilot = { x: 480, y: 1000 }, view = { top: 500, bottom: 1300 };
  assert.deepEqual(fromAhead({ x: 20, y: 400 }, pilot, view, 0.9), { x: 20, y: 400 }, "already ahead");
  assert.deepEqual(fromAhead({ x: 20, y: 1590 }, pilot, view, 0.05), { x: 20, y: 1590 }, "a few still come from behind");
  assert.ok(fromAhead({ x: 480, y: 1590 }, pilot, view, 0.9).y < view.top);
});

test("ES-24B the gauge follows the clock of the sector", () => {
  assert.equal(sectorClimb(30_000, 30_000), 0);
  assert.equal(sectorClimb(7_500, 30_000), 0.75);
  assert.equal(sectorClimb(0, 30_000), 1);
  assert.equal(sectorClimb(0, 0), 0);
});

test("ES-24B every place has its own sky and what stands in it never jumps", () => {
  for (const place of [...Object.values(BiomeType), "ASTERIA", "FERRUM", "PYRA"] as AscentPlace[]) {
    assert.ok(FORGED_ART_FILES[skyOf(place)], place);
  }
  const at = (climbed: number) => {
    const seen = new Map<number, number>();
    visitDepth({ climbed, height: 900 }, 0.3, 500, 200, (index, y) => seen.set(index, y));
    return seen;
  };
  let last = at(0);
  for (let climbed = 1; climbed < 20_000; climbed += 1) {
    const now = at(climbed);
    for (const [index, y] of now) {
      if (last.has(index)) assert.ok(Math.abs(y - last.get(index)! - 0.3) < 1e-6);
      else assert.ok(y <= -199, `${index} appeared at ${y}`);
    }
    last = now;
  }
});

test("ES-24B without its sky the game keeps the one it always had", () => {
  const ctx = new Proxy({}, { get: () => () => undefined, set: () => true }) as CanvasRenderingContext2D;
  assert.equal(drawAscentSky(ctx, "PYRA", {
    width: 400, height: 870, panX: 0.5, climbed: 0, pace: 1, time: 0, danger: false, lite: false, planets: true, thumbs: 200,
  }), false);
  assert.match(engine, /if\(!climbedSky\)drawPyraWorld/);
  assert.match(engine, /if\(!climbedSky\)drawFerrumWorld/);
  assert.match(engine, /climbedSky \|\| drawAsteriaPremiumWorld/);
});

test("ES-24B the engine climbs only upright, turns between sectors and keeps the Laboratory lying down", () => {
  assert.match(engine, /shapeWorld\(tallView && !labRef\.current\)/);
  assert.match(engine, /const updateAscent = \(delta: number\) => \{\s*if \(!isTallWorld\(\)\) return;/);
  assert.match(engine, /const climbs = tallView && isTallWorld\(\)/);
  assert.equal(engine.match(/turnWorld\(\);/g)?.length, 1);
  // Nobody writes the size of the arena by hand any more.
  for (const file of ["foodChain", "lawTaming", "worldLaws", "firstNight", "sectorMissions"]) {
    assert.match(read(`src/game/${file}.ts`), /standing|isTallWorld/, file);
  }
});

test("ES-24 both covers say which delivery is being played, the newest of the change notes", () => {
  const newest = read("CHANGELOG.md").match(/^## .*?(ES-\d+(?:\.\d+)?)/m)?.[1];
  assert.equal(GAME_EDITION, newest);
  for (const cover of ["PremiumNativeNavigation", "StartScreen"]) {
    assert.match(read(`src/components/${cover}.tsx`), /v0\.2\.0-beta\.1 · \{GAME_EDITION\}/);
  }
});
