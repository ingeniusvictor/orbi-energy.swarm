import test from "node:test";
import assert from "node:assert/strict";
import { clearOfRadar, radarReach } from "../src/game/hudClearance.ts";

const view = (width: number) => ({ left: 100, top: 50, right: 100 + width, bottom: 530 });

test("a centred sentence goes under the radar only when it would touch it", () => {
  const radar = radarReach("COMPACT");
  assert.equal(radar, 102);
  // Wide window: room besides the radar, the sentence stays where it was.
  assert.equal(clearOfRadar(view(910), radar, 555, 146, 240, 24, 32), 146);
  // Square window: it moves below, never into the corner.
  const moved = clearOfRadar(view(505), radar, 352, 146, 240, 24, 32);
  assert.ok(moved - 24 >= 50 + radar);
  // Already below: untouched.
  assert.equal(clearOfRadar(view(505), radar, 352, 300, 240, 24, 32), 300);
});

test("without radar nothing moves, and the full one asks for more room", () => {
  assert.equal(clearOfRadar(view(505), radarReach("OFF"), 352, 146, 240, 24), 146);
  assert.ok(radarReach("FULL") > radarReach("COMPACT"));
});
