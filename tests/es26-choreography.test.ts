import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  canPerform, createChoreography, fitPlay, noteDash, noteFormation, parsePlay, performPlay, PLAY_MARGIN_MS, PLAY_WINDOW_MS, stepPlay, stopPlay, type Play,
} from "../src/game/choreography";
import { FormationType } from "../src/game/types";

const READY = { changeInMs: 0, changeCooldownMs: 1_500, dashInMs: 0 };
const learn = (gaps: [number, number], first = FormationType.LINE, second = FormationType.SHIELD) => {
  const state = createChoreography();
  noteFormation(state, first, 5_000);
  noteFormation(state, second, 5_000 + gaps[0]);
  return { state, play: noteDash(state, 5_000 + gaps[0] + gaps[1]) };
};
const FRAMES = [1_000 / 144, 1_000 / 60, 1_000 / 30, 1_000 / 20];

test("formation, change and Dash in one gesture are learned with their rhythm", () => {
  const { state, play } = learn([1_800, 640]);
  assert.deepEqual(play, { first: "LINE", second: "SHIELD", gaps: [1_800, 640] });
  assert.equal(state.play, play);
});

test("three separate decisions are not a play", () => {
  assert.equal(learn([4_000, 2_500]).play, null);
  assert.equal(learn([1_600, 300], FormationType.LINE, FormationType.LINE).play, null);
  const alone = createChoreography();
  noteFormation(alone, FormationType.LINE, 100);
  assert.equal(noteDash(alone, 400), null);
  assert.equal(alone.play, null);
});

test("it is repeated with the pilot's own times, within a tenth of a second, at any frame rate", () => {
  for (const delta of FRAMES) for (const gaps of [[1_500, 200], [1_733, 911], [2_800, 40], [4_900, 1_050]] as [number, number][]) {
    const { state } = learn(gaps);
    assert.ok(performPlay(state, READY));
    const heard: { at: number; kind: string }[] = [];
    for (let ms = delta; ms < 8_000; ms += delta) for (const order of stepPlay(state, delta)) heard.push({ at: ms, kind: order.kind === "DASH" ? "DASH" : order.formation });
    assert.deepEqual(heard.map(({ kind }) => kind), ["LINE", "SHIELD", "DASH"]);
    const wanted = [0, Math.max(gaps[0], 1_517), Math.max(gaps[0], 1_517) + gaps[1]];
    heard.forEach(({ at }, index) => assert.ok(Math.abs(at - wanted[index]) <= PLAY_MARGIN_MS, `${heard[index].kind} at ${at}, not ${wanted[index]}`));
    assert.equal(state.run, null);
    assert.equal(state.done, 1);
  }
});

test("it waits for the recharge of the Dash and of the change", () => {
  const { state } = learn([1_600, 400]);
  assert.ok(canPerform(state, READY));
  assert.ok(canPerform(state, { ...READY, dashInMs: 1_900 }), "the Dash will be ready when its moment comes");
  assert.ok(!canPerform(state, { ...READY, dashInMs: 2_001 }));
  assert.ok(!canPerform(state, { ...READY, changeInMs: 1 }));
  assert.ok(!performPlay(createChoreography(), READY), "nothing learned, nothing to repeat");
  assert.ok(performPlay(state, READY));
  assert.ok(!performPlay(state, READY), "not twice at once");
  // A rhythm learned with a faster swarm never asks for what this one cannot do.
  const quick: Play = { first: FormationType.LINE, second: FormationType.CIRCLE, gaps: [520, 100] };
  assert.ok(fitPlay(quick, 1_500).gaps[0] > 1_500);
});

test("the hand always comes before the memory", () => {
  const { state } = learn([1_600, 400]);
  performPlay(state, READY);
  stepPlay(state, 16);
  stopPlay(state);
  assert.deepEqual(stepPlay(state, 9_000), []);
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /if \(!dancingRef\.current\) \{ stopPlay\(danceRef\.current\); noteFormation\(/);
  // The play gives the same orders the pilot gives: there is no second Dash and no second change.
  assert.match(engine, /else if \(handleDashActivation\(\)\)/);
  assert.match(engine, /triggerFormationChange\(order\.formation\)/);
});

test("the style of a pilot survives closing the game, and a broken note is no note", () => {
  const play: Play = { first: FormationType.DELTA, second: FormationType.V_SHAPE, gaps: [1_700, 350] };
  assert.deepEqual(parsePlay(JSON.stringify(play)), play);
  for (const raw of [null, "", "{", "[]", "3", '{"first":"LINE"}', '{"first":"LINE","second":"LINE","gaps":[1,2]}', '{"first":"LINE","second":"MOON","gaps":[1,2]}',
    '{"first":"LINE","second":"DELTA","gaps":[1]}', '{"first":"LINE","second":"DELTA","gaps":[-1,2]}', `{"first":"LINE","second":"DELTA","gaps":[${PLAY_WINDOW_MS},2]}`]) assert.equal(parsePlay(raw), null, String(raw));
});
