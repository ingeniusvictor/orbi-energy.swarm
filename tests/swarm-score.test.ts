import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { GAIA_MOMENT_MS, projectGaiaMoment } from "../src/game/gaiaMoment";
import { HAPTIC_PATTERNS, pulseHaptic } from "../src/game/haptics";
import {
  composeStep, degreeToMidi, ENERGY_INSTRUMENTS, ORBI_THEME, SCORE_STEPS, stepSeconds,
  WORLD_SCORES, type Ensemble, type Instrument, type ScoreWorld,
} from "../src/game/swarmScore";
import type { OrbiEnergyId } from "../src/game/types";

const WORLDS = Object.keys(WORLD_SCORES) as ScoreWorld[];
const ALL: Ensemble = { FOTON: 5, HYDRO: 5, AERO: 5, TERMO: 5, MAGNE: 5, ATON: 5, KINETRIX: 5, H2NOVA: 5, QUANTUM: 5, GAIA: 5 };
const loop = (world: ScoreWorld, intensity: "EXPLORATION" | "HIGH_INTENSITY" | "BOSS", ensemble: Ensemble) =>
  Array.from({ length: SCORE_STEPS }, (_, step) => composeStep(world, intensity, ensemble, step)).flat();

test("every energy adds a voice that is silent without it", () => {
  const signature: Record<OrbiEnergyId, Instrument> = {
    FOTON: "ARP", HYDRO: "PAD", AERO: "BREATH", TERMO: "STAB", MAGNE: "SUB", ATON: "BOOM",
    KINETRIX: "HAT", H2NOVA: "BELL", QUANTUM: "GLITCH", GAIA: "CHOIR",
  };
  const base = loop("CAMPAIGN", "HIGH_INTENSITY", {});
  assert.ok(base.length > 0, "there is music before the first recruit");
  for (const [energy, instrument] of Object.entries(signature)) {
    const count = (notes: typeof base) => notes.filter((note) => note.instrument === instrument).length;
    assert.ok(count(loop("CAMPAIGN", "HIGH_INTENSITY", { [energy]: 5 })) > count(base), energy);
    const text = ENERGY_INSTRUMENTS[energy as OrbiEnergyId];
    assert.notEqual(text.es, text.en);
  }
});

test("the music gets fuller as the swarm grows and calmer between sectors", () => {
  const alone = loop("PYRA", "HIGH_INTENSITY", { FOTON: 1 }).length;
  const team = loop("PYRA", "HIGH_INTENSITY", ALL).length;
  assert.ok(team > alone * 2.5);
  assert.ok(loop("PYRA", "EXPLORATION", ALL).length < team * 0.6);
  assert.ok(loop("PYRA", "BOSS", ALL).length > team);
});

test("no step asks for more voices than a phone can play", () => {
  for (const world of WORLDS) for (const intensity of ["EXPLORATION", "HIGH_INTENSITY", "BOSS"] as const) {
    for (let step = 0; step < SCORE_STEPS * 2; step += 1) {
      const notes = composeStep(world, intensity, ALL, step);
      assert.ok(notes.length <= 24, `${world} ${intensity} ${step}: ${notes.length}`);
      for (const note of notes) {
        assert.ok(note.midi >= 24 && note.midi <= 120 && note.steps > 0, JSON.stringify(note));
        assert.ok(note.velocity > 0 && note.velocity <= 1.1 && Math.abs(note.pan) <= 1);
      }
    }
  }
});

test("worlds share one theme but never one sound", () => {
  assert.equal(ORBI_THEME.length * 2, SCORE_STEPS);
  const melodies = WORLDS.map((world) => loop(world, "HIGH_INTENSITY", { GAIA: 8 })
    .filter((note) => note.instrument === "CHOIR")
    .map((note) => note.midi - WORLD_SCORES[world].root).join());
  assert.equal(new Set(melodies).size, WORLDS.length);
  assert.equal(new Set(WORLDS.map((world) => stepSeconds(world, "BOSS"))).size, WORLDS.length);
  for (const world of WORLDS) assert.ok(stepSeconds(world, "BOSS") < stepSeconds(world, "HIGH_INTENSITY"));
});

test("the score repeats exactly and resolves outside the scale only on its leading tone", () => {
  assert.deepEqual(loop("RIFT", "HIGH_INTENSITY", ALL), loop("RIFT", "HIGH_INTENSITY", ALL));
  const score = WORLD_SCORES.CAMPAIGN;
  assert.equal(degreeToMidi(score, 6, 1, true) - degreeToMidi(score, 6, 1), 1);
  assert.equal(degreeToMidi(score, 7, 1) - degreeToMidi(score, 0, 1), 12);
  assert.equal(degreeToMidi(score, -1, 1), degreeToMidi(score, 6, 0));
});

test("changing mood never restarts the band and warnings still duck it", () => {
  const audio = readFileSync(new URL("../src/game/audio.ts", import.meta.url), "utf8");
  const start = audio.slice(audio.indexOf("export const startBgm"), audio.indexOf("export const setMusicWorld"));
  assert.match(start, /if \(orchestra\) \{\s*orchestra\.setScene\(musicWorld, intensity\);\s*return;/);
  assert.match(start, /laneGain\(ctx, 1, "BGM"\)/);
  const player = readFileSync(new URL("../src/game/swarmOrchestra.ts", import.meta.url), "utf8");
  assert.doesNotMatch(player, /fetch\(|new Audio\(|\.mp3|\.ogg|\.wav\b/);
});

test("the GAIA scene gathers, blooms and ends", () => {
  assert.deepEqual(projectGaiaMoment(GAIA_MOMENT_MS), { progress: 0, gather: 0, bloom: 0 });
  const middle = projectGaiaMoment(GAIA_MOMENT_MS * 0.5);
  assert.ok(middle.gather > 0.7 && middle.bloom === 0);
  const end = projectGaiaMoment(0);
  assert.equal(end.gather, 1);
  assert.ok(end.bloom > 0.999);
});

test("haptics stay short, respect the setting and never pile up", () => {
  for (const pattern of Object.values(HAPTIC_PATTERNS)) {
    assert.ok(pattern.reduce((sum, part) => sum + part, 0) <= 300);
  }
  const calls: unknown[] = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true, value: { vibrate: (pattern: unknown) => { calls.push(pattern); return true; } } });
  try {
    assert.equal(pulseHaptic("HIT", false, 1_000), false);
    assert.equal(pulseHaptic("HIT", true, 1_000), true);
    assert.equal(pulseHaptic("IMPACT", true, 1_010), false);
    assert.equal(pulseHaptic("TRIUMPH", true, 1_020), true, "a stronger cue may interrupt");
    assert.equal(calls.length, 2);
  } finally {
    if (original) Object.defineProperty(globalThis, "navigator", original);
  }
  const manifest = readFileSync(new URL("../android/app/src/main/AndroidManifest.xml", import.meta.url), "utf8");
  assert.match(manifest, /android\.permission\.VIBRATE/);
});
