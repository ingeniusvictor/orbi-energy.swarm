import assert from "node:assert/strict";
import test from "node:test";

import {
  INFINITE_WORLD_ROTATION, getInfiniteNativeWorld, getInfiniteWorld, getNativeTypeCap,
  grantsInfiniteUpgrade, selectInfiniteWorldBoss,
} from "../src/game/infiniteWorldDirector";
import { generateInfiniteSectorRecipe } from "../src/game/infiniteSectorDirector";

test("Infinite visits all three worlds and the Rift every eight sectors", () => {
  for (let start = 11; start < 200; start += 8) {
    const seen = new Set(Array.from({ length: 8 }, (_, i) => getInfiniteWorld(start + i)));
    assert.equal(seen.size, INFINITE_WORLD_ROTATION.length);
  }
  assert.throws(() => getInfiniteWorld(10), RangeError);
});

test("Rifts mix natives of every world, worlds only use their own", () => {
  const rift = [17, 18].map(getInfiniteWorld);
  assert.deepEqual(rift, ["RIFT", "RIFT"]);
  assert.equal(new Set(Array.from({ length: 15 }, (_, i) => getInfiniteNativeWorld(17, i))).size, 3);
  assert.equal(new Set(Array.from({ length: 15 }, (_, i) => getInfiniteNativeWorld(11, i))).size, 1);
});

test("the tenth-sector boss belongs to the world being crossed", () => {
  assert.equal(selectInfiniteWorldBoss(20), "ASTERIA_ARCHON");
  assert.equal(selectInfiniteWorldBoss(30), "FERRUM_OMEGA");
  assert.equal(selectInfiniteWorldBoss(40), "PYRA_SOLFERNAX");
  assert.equal(selectInfiniteWorldBoss(25), null);
  assert.equal(selectInfiniteWorldBoss(50), null);
  for (const sector of [20, 25, 30, 40, 50]) {
    assert.equal(generateInfiniteSectorRecipe(sector).milestone?.kind, "BOSS_REMATCH");
  }
});

test("Infinite keeps rewarding: one upgrade on every world crossing", () => {
  const granted = Array.from({ length: 20 }, (_, i) => 11 + i).filter(grantsInfiniteUpgrade);
  assert.deepEqual(granted, [13, 15, 17, 19, 21, 23, 25, 27, 29]);
});

test("native crowds grow with the campaign and stay bounded", () => {
  assert.deepEqual([1, 4, 5, 7, 8, 9].map((sector) => getNativeTypeCap(false, sector)), [1, 1, 2, 2, 3, 3]);
  assert.equal(getNativeTypeCap(true, 1), 3);
});
