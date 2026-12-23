import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createFirstNight, FIRST_NIGHT_LIMIT_MS, FIRST_NIGHT_LIGHTS, holdsFirstSector,
  placeFirstLights, projectNewcomerDamage, stepFirstNight, type FirstNightBeat,
} from "../src/game/firstNight";

const FRAME = 1000 / 60;
const play = (sizeAt: (beat: FirstNightBeat, ms: number) => number) => {
  const state = createFirstNight(1);
  const beats: FirstNightBeat[] = [];
  let size = 1, ms = 0;
  while (state.beat !== "OVER" && ms < 120_000) {
    size = sizeAt(state.beat, state.beatMs);
    const beat = stepFirstNight(state, size, FRAME);
    if (beat) beats.push(beat);
    ms += FRAME;
  }
  return { state, beats, ms };
};

test("it is told once, and only in Campaign", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /!worldRouteRunActiveRef\.current &&\s+runtimeProgressionRef\.current\.mode === "CAMPAIGN" &&\s+!hasSeenFirstNight\(\)/);
  assert.match(engine, /beat === "DAWN"[\s\S]{0,700}rememberFirstNight\(\)/);
});

test("each light recruited brings the world back, and then the sector begins", () => {
  const sizes: Partial<Record<FirstNightBeat, number>> = { DARK: 1, SEEK: 1, ONE: 2, TWO: 3 };
  const { beats, state, ms } = play((beat, inBeat) => (sizes[beat] ?? 4) + (inBeat > 1_500 && beat !== "DARK" ? 1 : 0));
  assert.deepEqual(beats, ["SEEK", "ONE", "TWO", "DAWN", "OVER"]);
  assert.equal(state.light, 1);
  assert.ok(ms < 15_000, `${ms}`);
  assert.equal(holdsFirstSector(state), false);
  assert.equal(holdsFirstSector(null), false);
});

test("whoever does nothing is not left in the dark", () => {
  const { beats, ms } = play(() => 1);
  assert.deepEqual(beats, ["SEEK", "DAWN", "OVER"]);
  assert.ok(ms > FIRST_NIGHT_LIMIT_MS && ms < FIRST_NIGHT_LIMIT_MS + 5_000);
});

test("the lights are inside the world and out of the magnet's reach", () => {
  for (const [x, y] of [[800, 480], [600, 400], [1_000, 560]]) {
    const lights = placeFirstLights(x, y);
    assert.equal(lights.length, FIRST_NIGHT_LIGHTS);
    for (const light of lights) assert.ok(Math.hypot(light.x - x, light.y - y) > 120);
  }
});

test("a new pilot is hit softer in the first three sectors; everyone else plays the same game", () => {
  assert.deepEqual([1, 2, 3, 4, 10].map((sector) => projectNewcomerDamage(0, sector)), [0.45, 0.6, 0.8, 1, 1]);
  assert.equal(projectNewcomerDamage(4, 1), 1);
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /scoreAttackActivationRef\.current \|\|\s+runtimeProgressionRef\.current\.mode === "INFINITE" \? 1/);
});
