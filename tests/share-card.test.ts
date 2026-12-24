import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  composeShareText, layoutShareSwarm, SHARE_HEIGHT, SHARE_MAX_ORBS, SHARE_WIDTH, type ShareRun,
} from "../src/game/shareCard";
import { FormationType } from "../src/game/types";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("every formation fits in the picture without hiding ENERGY or the text", () => {
  for (const formation of Object.values(FormationType)) {
    for (const count of [0, 1, 5, 10, 20, 64]) {
      const spots = layoutShareSwarm(formation, count);
      assert.equal(spots.length, Math.min(SHARE_MAX_ORBS, count));
      for (const { x, y } of spots) {
        assert.ok(x > 540 && x < SHARE_WIDTH - 50, `${formation} ${count} x=${x}`);
        assert.ok(y > 50 && y < SHARE_HEIGHT - 50, `${formation} ${count} y=${y}`);
        assert.ok(Math.hypot(x - 850, y - 330) > 150, `${formation} covers ENERGY`);
      }
    }
  }
});

test("the message says where the swarm got to, in the player's language", () => {
  const run = { sector: 7, score: 48_210.4 } as ShareRun;
  assert.match(composeShareText(run, "es"), /sector 7 .*48\.210 puntos/);
  assert.match(composeShareText(run, "en"), /sector 7 .*48,210 points/);
});

test("the picture is made on the device and Android opens its own share sheet", () => {
  const card = read("src/game/shareCard.ts");
  const share = read("src/game/shareImage.ts");
  assert.doesNotMatch(card + share, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  const plugin = read("android/app/src/main/java/com/orbiecosystem/energyswarm/OrbiSharePlugin.java");
  assert.match(plugin, /@CapacitorPlugin\(name = "OrbiShare"\)/);
  assert.match(plugin, /FLAG_GRANT_READ_URI_PERMISSION/);
  assert.match(plugin, /getCacheDir\(\)/);
  assert.match(read("android/app/src/main/java/com/orbiecosystem/energyswarm/MainActivity.java"),
    /registerPlugin\(OrbiSharePlugin\.class\);\s+super\.onCreate/);
  assert.match(share, /Plugins\?\.OrbiShare/);
});

test("playing again is always one tap away on the result screen", () => {
  const screen = read("src/components/ResultScreen.tsx");
  const campaign = screen.slice(screen.indexOf('data-run-result="true"'));
  // ES-20B: both ways out stand under the score, before the picture and the details.
  assert.match(screen.slice(screen.indexOf("const choices"), screen.indexOf("if (isScoreAttack)")), /autoFocus[\s\S]{0,120}onRestart\(\)/);
  assert.ok(campaign.indexOf("{choices}") < campaign.indexOf("STATISTICS BOARD"));
  // Centring a tall card with justify-center made its top unreachable.
  assert.doesNotMatch(screen.slice(screen.indexOf("run-result-title") - 400, screen.indexOf("run-result-title")),
    /justify-center/);
});
