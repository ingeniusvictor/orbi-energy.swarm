import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { drawCombatTexts } from "../src/game/combatText";
import { figureOf, FULL_VIEW_UNITS, HAND_MIN_ZOOM, projectFigures, setFigures, viewUnits } from "../src/game/closeUp";
import { projectPanoramicCanvasViewport } from "../src/game/panoramicCanvasViewport";

const PHONES = [[640, 360], [740, 360], [844, 390], [915, 412], [932, 430]] as const;
/** CSS pixels an ORBI of ten units takes on screen. */
const orbiPixels = (short: number, units: number, zoom: number, figure: number) => 20 * figure * zoom * short / units;

test("ES-24A in the hand everyone is seen at least one and a half times larger than before", () => {
  for (const [long, short] of PHONES) {
    for (const [width, height] of [[long, short], [short, long]]) {
      const view = projectPanoramicCanvasViewport({ width, height, immersive: true, inHand: true });
      const units = Math.min(view.width, view.height);
      assert.ok(Math.abs(view.width / view.height - width / height) < 0.004, "one unit measures the same on both axes");
      const before = orbiPixels(short - 42, FULL_VIEW_UNITS, 0.92, 1);
      const now = orbiPixels(short, units, HAND_MIN_ZOOM, projectFigures(units, true).orbi);
      assert.ok(now / before >= 1.5, `${width}x${height}: ${before.toFixed(1)} -> ${now.toFixed(1)}`);
      assert.ok(now >= 20, "never less than twenty pixels");
    }
  }
});

test("ES-24A a computer and a large tablet keep the view they had", () => {
  for (const [width, height] of [[1280, 720], [1920, 1080], [2560, 1440]]) {
    assert.equal(projectPanoramicCanvasViewport({ width, height, immersive: true }).height, FULL_VIEW_UNITS);
  }
  assert.equal(viewUnits(768, true), FULL_VIEW_UNITS);
  assert.deepEqual(projectFigures(FULL_VIEW_UNITS, true), projectFigures(360, false));
  assert.equal(viewUnits(200, true), 360, "a tiny window still shows a fight");
});

test("ES-24A only the picture grows: painters read it, bodies and physics do not", () => {
  setFigures(projectFigures(400, true));
  assert.ok(figureOf("orbi") > 1.2 && figureOf("foe") > 1.1 && figureOf("boss") < 1.1);
  setFigures(projectFigures(480, true));
  assert.equal(figureOf("orbi"), 1);
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(engine, /figureOf\(/, "the engine never asks how large someone looks");
  const styles = readFileSync(new URL("../src/styles/es24Close.css", import.meta.url), "utf8");
  assert.match(styles, /\.orbi-battlefield > div:has\(> \.orbi-game-stage\) \{ inset: 0; \}/);
  assert.match(styles, /\.orbi-game-hud \{[^}]*pointer-events: none/, "the strip lets touches through");
});

test("ES-24A combat words stay below the indicators and inside the screen", () => {
  const written: { text: string; x: number; y: number }[] = [];
  const ctx = new Proxy({}, { get: (_, key) => key === "fillText"
    ? (text: string, x: number, y: number) => written.push({ text, x, y }) : () => undefined, set: () => true }) as unknown as CanvasRenderingContext2D;
  const word = (text: string, x: number) => ({ id: text, text, x, y: 10, color: "#fff", life: 500, maxLife: 1_000 });
  drawCombatTexts(ctx, [word("CRITICO", 395), word("MISION CUMPLIDA", 390), word("GAIA: 3 DE 9", 392)] as never, 60, { left: 0, right: 400 });
  assert.equal(written.length, 3);
  for (const { text, x, y } of written) {
    assert.ok(y >= 60, `${text} at ${y}`);
    assert.ok(x + text.length * 2.9 <= 400.001, `${text} is cut at ${x}`);
  }
  assert.equal(new Set(written.map(({ y }) => y)).size, 3, "none on top of another");
});
