import test from "node:test";
import assert from "node:assert/strict";
import {
  chordOf, climbLadder, lengthOf, SHOTS, SOUNDS, type SoundRecipe,
} from "../src/game/soundRecipes.ts";
import { MAX_VOICES, playRecipe, type SoundStage } from "../src/game/soundStage.ts";
import { FORGED_ORBI_ROWS } from "../src/game/forgedOrbis.ts";

const ALL: [string, SoundRecipe][] = [
  ...Object.entries(SHOTS).map(([id, recipe]): [string, SoundRecipe] => [`SHOT_${id}`, recipe]),
  ...Object.entries(SOUNDS) as [string, SoundRecipe][], ["CHORD", chordOf(440, [1, 1.5, 2, 2.5], 0.06, 0.8, 0.07)],
];

test("every sound can be played: positive times, audible pitches, and air always has its filter", () => {
  for (const [name, recipe] of ALL) {
    assert.ok(recipe.layers.length >= 2, `${name} has a body and an edge`);
    assert.ok(recipe.gapMs >= 30, name);
    for (const layer of recipe.layers) {
      assert.ok(layer.decay > 0 && layer.gain > 0 && (layer.at ?? 0) >= 0, name);
      if (layer.wave === "noise") assert.ok(layer.filter, name);
      else for (const pitch of [layer.from, layer.to]) assert.ok(pitch! >= 20 && pitch! <= 9000, `${name} ${pitch}`);
      if (layer.filter) assert.ok(layer.filter.from >= 20 && (layer.filter.to ?? 20) >= 20 && (layer.filter.to ?? 0) <= 12000, name);
    }
  }
});

test("nothing is loud on its own, and what happens often is the quietest", () => {
  const level = (recipe: SoundRecipe) => recipe.layers.filter(({ at = 0 }) => at < 0.05)
    .reduce((sum, layer) => sum + layer.gain * (layer.detune?.length ?? 1) * (recipe.trim ?? 1), 0);
  for (const [name, recipe] of ALL) assert.ok(level(recipe) <= 0.72, `${name} ${level(recipe)}`);
  for (const shot of Object.values(SHOTS)) {
    assert.ok(level(shot) < level(SOUNDS.KILL));
    assert.ok(lengthOf(shot) <= 0.24);
  }
  assert.ok(level(SOUNDS.KILL) < level(SOUNDS.KILL_ELITE));
});

test("each energy has a voice of its own", () => {
  assert.deepEqual(Object.keys(SHOTS).sort(), Object.keys(FORGED_ORBI_ROWS).sort());
  const faces = Object.values(SHOTS).map(({ layers }) => layers.map((l) => `${l.wave}${l.from ?? l.filter?.from}`).join("+"));
  assert.equal(new Set(faces).size, faces.length);
});

test("a row of pickups climbs and stays on its last step", () => {
  const steps = Array.from({ length: 12 }, (_, step) => climbLadder(step));
  for (let i = 1; i < steps.length; i += 1) assert.ok(steps[i] >= steps[i - 1]);
  assert.equal(steps[0], 0);
  assert.equal(steps[11], steps[7]);
});

/** Counts what would sound, without a sound card. */
const deafStage = () => {
  const starts: number[] = [];
  const ended: (() => void)[] = [];
  const parameter = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = () => ({ connect() {}, disconnect() {}, gain: parameter() });
  const source = () => {
    const it = { ...node(), frequency: parameter(), detune: parameter(), type: "", buffer: null, loop: false,
      start: (at: number) => { starts.push(at); }, stop() {}, set onended(done: () => void) { ended.push(done); } };
    return it;
  };
  const ctx = { currentTime: 0, sampleRate: 48_000, createGain: node, createOscillator: source, createBufferSource: source,
    createBiquadFilter: () => ({ ...node(), type: "", Q: parameter(), frequency: parameter() }), createStereoPanner: () => ({ ...node(), pan: parameter() }) };
  const stage = { ctx, near: node(), far: node(), music: node(), noise: {}, voices: 0, last: new Map() } as unknown as SoundStage;
  return { stage, ctx, starts, ended };
};

test("the same sound never piles up on itself, and a crowd keeps a ceiling", () => {
  const { stage, ctx, ended } = deafStage();
  assert.equal(playRecipe(stage, SOUNDS.KILL), true);
  assert.equal(playRecipe(stage, SOUNDS.KILL), false);
  ctx.currentTime = SOUNDS.KILL.gapMs / 1000 + 0.001;
  assert.equal(playRecipe(stage, SOUNDS.KILL, { pan: 0.4 }), true);
  for (let i = 0; i < 200; i += 1) { ctx.currentTime += 0.05; playRecipe(stage, SOUNDS.KILL); }
  assert.equal(stage.voices, MAX_VOICES);
  // Something that matters is heard anyway.
  assert.equal(playRecipe(stage, SOUNDS.BOSS_ARRIVAL), true);
  for (const done of ended) done();
  assert.equal(stage.voices, 0);
});
