import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { projectBackdropFrame, projectPanoramicCanvasViewport } from "../src/game/panoramicCanvasViewport.ts";
import { drawFerrumWorld } from "../src/game/ferrumWorld.ts";
import { drawPyraWorld } from "../src/game/pyraWorld.ts";

const WINDOWS = [[900, 900], [1024, 768], [1280, 900], [844, 390], [600, 1000], [1920, 1080], [3840, 700], [320, 900]];

/** Accepts every Canvas2D call; gradients and patterns included. */
const anyContext = (): any => new Proxy({}, {
  get: (_t, key) => key === "createLinearGradient" || key === "createRadialGradient"
    ? () => ({ addColorStop() {} }) : () => undefined,
  set: () => true,
});

test("every window shape gives the worlds a width they can draw", () => {
  for (const [width, height] of WINDOWS) {
    const view = projectPanoramicCanvasViewport({ width, height, immersive: true });
    const frame = projectBackdropFrame(view.width);
    assert.ok(frame.width >= 800 && frame.width <= 2400, `${width}x${height}`);
    assert.doesNotThrow(() => drawFerrumWorld(anyContext(), 1200, frame.width, 1));
    assert.doesNotThrow(() => drawPyraWorld(anyContext(), 1200, frame.width, 1));
    // Nothing of the view is left without background.
    assert.ok(frame.x <= 0 && frame.x + frame.width * frame.scale >= view.width - 1e-6);
    assert.ok(frame.y <= 0 && frame.y + 480 * frame.scale >= 480 - 1e-6);
  }
});

test("a usual window keeps the exact backdrop it had", () => {
  for (const width of [800, 859, 1168, 2400])
    assert.deepEqual(projectBackdropFrame(width), { width, scale: 1, x: 0, y: 0 });
});

test("a picture that fails never stops the game loop", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /const renderCanvasScene = \(\) => \{\s*try \{\s*paintCanvasScene\(\);\s*\} catch/);
  assert.equal(engine.match(/paintCanvasScene\(\)/g)?.length, 1);
  assert.doesNotMatch(engine, /draw(Ferrum|Pyra)World\([^;]*panoramicViewport\.width/);
});
