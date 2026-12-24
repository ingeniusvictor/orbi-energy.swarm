import test from "node:test";
import assert from "node:assert/strict";
import { resizeKeepingPicture } from "../src/game/canvasResolution.ts";

/** Minimal canvas that forgets its picture when its size changes, as browsers do. */
const fakeCanvas = (w: number, h: number): any => {
  let width = w, height = h;
  const canvas: any = { picture: "", drawn: [] as number[][] };
  Object.defineProperty(canvas, "width", { get: () => width, set: (v) => { width = v; canvas.picture = ""; } });
  Object.defineProperty(canvas, "height", { get: () => height, set: (v) => { height = v; canvas.picture = ""; } });
  canvas.getContext = () => ({
    drawImage: (from: any, ...box: number[]) => { canvas.picture = from.picture; canvas.drawn.push(box); },
  });
  canvas.ownerDocument = { createElement: () => fakeCanvas(300, 150) };
  return canvas;
};

test("a size change keeps the fight on screen while nothing is drawing", () => {
  const canvas = fakeCanvas(910, 480);
  canvas.picture = "fight";
  assert.equal(resizeKeepingPicture(canvas, 1820, 960), true);
  assert.deepEqual([canvas.width, canvas.height, canvas.picture], [1820, 960, "fight"]);
  assert.deepEqual(canvas.drawn.at(-1), [0, 0, 1820, 960]);
});

test("another shape covers the whole canvas, centred, and the same size does nothing", () => {
  const canvas = fakeCanvas(800, 400);
  canvas.picture = "fight";
  resizeKeepingPicture(canvas, 1000, 400);
  assert.deepEqual(canvas.drawn.at(-1), [0, -50, 1000, 500]);
  const before = canvas.drawn.length;
  assert.equal(resizeKeepingPicture(canvas, 1000, 400), false);
  assert.equal(canvas.drawn.length, before);
});
