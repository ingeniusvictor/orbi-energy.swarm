import test from "node:test";
import assert from "node:assert/strict";
import { classifyViewportComposition } from "../src/game/viewportComposition.ts";
import { projectImmersiveBattlefieldMode } from "../src/game/immersiveBattlefieldPolicy.ts";
import { projectBackdropFrame, projectPanoramicCanvasViewport } from "../src/game/panoramicCanvasViewport.ts";
import { cameraReach, clampTo, noticeFloor, noticeShare, pickSpawnSide, TALL_THUMBS, TALL_TOP } from "../src/game/tallView.ts";
import { foldLine } from "../src/game/swarmAnatomyArt.ts";

const PHONES = [[360, 640], [360, 800], [393, 852], [412, 915], [430, 932]] as const;

test("a phone held upright fills its screen with the same size of world unit on both axes", () => {
  for (const [width, height] of PHONES) {
    const mode = projectImmersiveBattlefieldMode(classifyViewportComposition({ width, height, coarsePointer: true }));
    assert.deepEqual(mode, { touchLandscape: false, webLandscape: false, touchPortrait: true, webPortrait: false,
      web: false, immersive: true });
    const view = projectPanoramicCanvasViewport({ width, height, immersive: true });
    assert.equal(view.width, 480);
    assert.ok(Math.abs(view.height / view.width - height / width) < 0.003);
  }
});

test("a tall window with a mouse gets it too, and a sliver of a window does not", () => {
  const mode = (width: number, height: number) =>
    projectImmersiveBattlefieldMode(classifyViewportComposition({ width, height, coarsePointer: false }));
  assert.equal(mode(700, 900).web, true);
  assert.equal(mode(700, 900).immersive, true);
  assert.equal(mode(300, 900).immersive, false);
  assert.equal(mode(1920, 300).immersive, false);
});

test("turning the device keeps the short side at 480 units", () => {
  const wide = projectPanoramicCanvasViewport({ width: 852, height: 393, immersive: true });
  const tall = projectPanoramicCanvasViewport({ width: 393, height: 852, immersive: true });
  assert.equal(wide.height, 480);
  assert.equal(tall.width, 480);
  assert.equal(wide.width, tall.height);
});

test("the painted sky covers a tall view from border to border", () => {
  for (const [width, height] of PHONES) {
    const view = projectPanoramicCanvasViewport({ width, height, immersive: true });
    const sky = projectBackdropFrame(view.width, view.height);
    assert.ok(sky.width >= 800 && sky.width <= 2400);
    assert.ok(sky.x <= 0 && sky.x + sky.width * sky.scale >= view.width - 1e-6);
    assert.ok(sky.y <= 1e-6 && sky.y + 480 * sky.scale >= view.height - 1e-6);
  }
});

test("ENERGY can always stand above the thumbs, wherever it is in the arena", () => {
  for (const [width, height] of PHONES) {
    const { height: tall } = projectPanoramicCanvasViewport({ width, height, immersive: true });
    for (const zoom of [1.08, 1, 0.92, 0.86]) {
      const shown = tall / zoom;
      const reach = cameraReach(960, shown, TALL_TOP, TALL_THUMBS);
      assert.ok(reach.max >= reach.min);
      const bottom = clampTo(9999, reach) + shown;
      // On the largest phones the arena fits whole: the overflow is shared.
      assert.ok(bottom - 960 >= Math.min(TALL_THUMBS, shown - 960) * 0.5, `${width}x${height} at ${zoom}`);
    }
  }
});

test("a wide view keeps the borders it always had, and one larger than the world is centered", () => {
  assert.deepEqual(cameraReach(1600, 800), { min: 0, max: 800 });
  assert.deepEqual(cameraReach(1600, 2000), { min: -200, max: -200 });
});

test("nobody enters through a border that is already in sight", () => {
  const world = { width: 1600, height: 960 };
  const inside = { left: 400, top: 200, right: 1200, bottom: 680 };
  assert.deepEqual([0, 0.25, 0.5, 0.75, 0.999].map((roll) => pickSpawnSide(roll, inside, world)), [0, 1, 2, 3, 3]);
  const upright = { left: 300, top: -40, right: 800, bottom: 990 };
  for (let roll = 0; roll < 1; roll += 0.05) assert.ok([1, 3].includes(pickSpawnSide(roll, upright, world)));
  const corner = { left: 0, top: 0, right: 500, bottom: 1100 };
  for (let roll = 0; roll < 1; roll += 0.05) assert.equal(pickSpawnSide(roll, corner, world), 1);
  assert.ok(pickSpawnSide(0.5, { left: 0, top: 0, right: 1600, bottom: 960 }, world) >= 0);
});

test("a long rule folds near its middle and loses no word", () => {
  const rule = "Un enemigo, una estrella, unos cristales: cada energía sabe qué hacer ahí";
  const lines = foldLine(rule);
  assert.equal(lines.length, 2);
  assert.equal(lines.join(" "), rule);
  assert.ok(Math.abs(lines[0].length - lines[1].length) < 12);
  assert.deepEqual(foldLine("ENERGY"), ["ENERGY"]);
});

test("ES-24B upright a notice is written between the swarm and the first button, on any phone", () => {
  for (const height of [650, 780, 870, 960]) {
    for (const compact of [false, true]) {
      const bottom = noticeFloor(height, 46, compact);
      const line = bottom - (bottom - 46) * noticeShare(compact);
      assert.ok(Math.abs(line - (height - 252)) < 1e-6);
      assert.ok(line + 20 < height - 222, "above the buttons");
    }
  }
});
