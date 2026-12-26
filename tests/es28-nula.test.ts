import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HushButton, RealmHeading, RealmHud } from "../src/components/RealmHud";
import { CREATURES } from "../src/game/bestiary";
import { createNight } from "../src/game/centralNight";
import { foeName } from "../src/game/nexusTalk";
import type { RealmRun } from "../src/game/realm";
import { EnemyType } from "../src/game/types";
import {
  createNula, enterNulaStage, GATE_REACH, GONG_REACH, hearShot, hollowDamage, nulaLamps, NULA_STAGES, sing, SONG_MS, stepNula, VOICE_REACH, type NulaFoe, type NulaState,
} from "../src/game/nula";

const WIDE = { width: 1600, height: 960 }, TALL = { width: 960, height: 1600 };
const settle = (state: NulaState, stage: number, pilot: { x: number; y: number }, arena = WIDE): NulaFoe[] =>
  enterNulaStage(state, stage, pilot, arena).map((birth, index) => ({ id: `f${index}`, type: birth.kind, x: birth.x, y: birth.y, vx: 0, vy: 0,
    size: birth.kind === "NULA_LISTENER" ? 80 : birth.kind === "NULA_STALKER" ? 22 : 16, isDead: false, health: 1_000, maxHealth: 1_000, ear: birth.ear, hollow: birth.hollow }));
/** It looks at what is near, steps around it and goes on. It never fires. */
const sneak = (me: { x: number; y: number }, goal: { x: number; y: number }, foes: readonly NulaFoe[], arena = WIDE): void => {
  const pace = 5 * 16 / 16.6;
  let best = { ...me }, score = Infinity;
  for (let turn = 0; turn <= 16; turn += 1) {
    const reach = turn === 16 ? 0 : pace, x = me.x + Math.cos(turn / 8 * Math.PI) * reach, y = me.y + Math.sin(turn / 8 * Math.PI) * reach;
    if (x < 20 || y < 20 || x > arena.width - 20 || y > arena.height - 20) continue;
    const danger = foes.reduce((sum, foe) => sum + Math.max(0, foe.size + 44 - Math.hypot(foe.x - x, foe.y - y)) * 6, 0);
    const cost = danger + Math.hypot(goal.x - x, goal.y - y);
    if (cost < score) { score = cost; best = { x, y }; }
  }
  me.x = best.x; me.y = best.y;
};

test("every sector is laid out with room, in any seed and with the arena lying down or standing up", () => {
  for (let seed = 1; seed <= 200; seed += 1) for (const arena of [WIDE, TALL]) for (let stage = 1; stage <= NULA_STAGES; stage += 1) {
    const state = createNula(seed), pilot = { x: arena.width / 2, y: arena.height * 0.6 }, foes = settle(state, stage, pilot, arena);
    for (const { x, y } of [...state.voices, ...state.gongs, state.gate, ...foes]) assert.ok(x > 0 && y > 0 && x < arena.width && y < arena.height);
    for (const foe of foes) assert.ok(Math.hypot(foe.x - pilot.x, foe.y - pilot.y) > 90, "nobody is born on top of the pilot");
    for (const [index, voice] of state.voices.entries()) for (const other of state.voices.slice(index + 1)) assert.ok(Math.hypot(voice.x - other.x, voice.y - other.y) > VOICE_REACH * 1.4);
    assert.equal(state.voices.length, [3, 4, 5, 0][stage - 1]);
    assert.equal(state.gongs.length, stage === NULA_STAGES ? 5 : 0);
  }
  const again = (seed: number) => { const state = createNula(seed); settle(state, 2, { x: 800, y: 500 }); return JSON.stringify([state.voices, state.gate]); };
  assert.equal(again(9), again(9));
  assert.notEqual(again(9), again(10));
});

test("with the swarm hushed nobody finds you, wherever you go", () => {
  for (let seed = 1; seed <= 30; seed += 1) for (let stage = 1; stage <= NULA_STAGES; stage += 1) {
    const state = createNula(seed), me = { x: 800, y: 560 }, foes = settle(state, stage, me);
    for (let ms = 0; ms < 40_000; ms += 16) {
      me.x = 800 + Math.cos(ms / 2_300 + seed) * 640; me.y = 480 + Math.sin(ms / 1_700) * 380;
      const step = stepNula(state, { deltaMs: 16, pilot: me, foes, arena: WIDE });
      assert.equal(step.startled, 0);
      for (const foe of foes) assert.ok(foe.ear!.mind === "DRIFT" || foe.ear!.mind === "SLEEP");
    }
    assert.equal(state.heard, 0);
  }
});

test("the first three sectors can be crossed without a shot, and it is remembered", () => {
  let touched = 0;
  for (let seed = 1; seed <= 25; seed += 1) for (const arena of [WIDE, TALL]) {
    const state = createNula(seed), me = { x: arena.width / 2, y: arena.height * 0.6 };
    for (let stage = 1; stage < NULA_STAGES; stage += 1) {
      const foes = settle(state, stage, me, arena);
      let ms = 0, done = false, safe = 0, detour = 0;
      const was = { ...me };
      for (; ms < 150_000 && !done; ms += 16) {
        const voice = state.voices.filter(({ free }) => !free).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
        const goal = voice ?? state.gate, foe = foes.find((one) => one.ear!.mind !== "HUNT" && Math.hypot(one.x - goal.x, one.y - goal.y) < 130);
        // Whoever sleeps around a voice is called somewhere else by an ORBI that sings.
        if (voice && foe && Math.hypot(goal.x - me.x, goal.y - me.y) < 330) sing(state, "a", "FOTON", goal.x + (goal.x > arena.width / 2 ? -330 : 330), goal.y);
        // Nobody insists forever against a wall of sleepers: it goes around.
        if (ms % 2_000 < 16) { detour = Math.hypot(me.x - was.x, me.y - was.y) < 40 ? ms + 900 : 0; Object.assign(was, me); }
        sneak(me, ms < detour ? { x: arena.width / 2 + Math.cos(ms / 2_000 * 2.4) * 300, y: arena.height / 2 + Math.sin(ms / 2_000 * 2.4) * 300 } : goal, foes, arena);
        done = stepNula(state, { deltaMs: 16, pilot: me, foes, arena }).left;
        if (ms >= safe && foes.some((one) => Math.hypot(one.x - me.x, one.y - me.y) < one.size + 16)) { touched += 1; safe = ms + 900; }
      }
      assert.ok(done, `seed ${seed}, sector ${stage}: still there after ${ms} ms`);
    }
    assert.equal(state.silent, 3);
  }
  assert.ok(touched / 150 < 1.2, `${touched} touches in 150 sectors`);
});

test("whoever fires is heard: they come to where it sounded, look for it, and go home", () => {
  const state = createNula(4), me = { x: 800, y: 560 }, foes = settle(state, 1, me);
  const near = foes.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
  Object.assign(near, { x: 800, y: 300 });
  hearShot(state, me.x, me.y);
  hearShot(state, me.x, me.y);
  assert.equal(state.noises.length, 1, "a burst is one sound");
  assert.equal(state.quiet, false);
  assert.ok(stepNula(state, { deltaMs: 16, pilot: me, foes, arena: WIDE }).startled >= 1);
  assert.equal(near.ear!.mind, "HUNT");
  const seen = new Set<string>();
  let closest = Infinity;
  for (let ms = 0; ms < 16_000; ms += 16) {
    // The pilot leaves in silence: what was heard is a place, not a person.
    stepNula(state, { deltaMs: 16, pilot: { x: 200, y: 150 }, foes, arena: WIDE });
    seen.add(near.ear!.mind);
    closest = Math.min(closest, Math.hypot(near.x - me.x, near.y - me.y));
  }
  assert.ok(closest < 30);
  assert.ok(seen.has("SEARCH") && seen.has("DRIFT"));
  assert.equal(near.ear!.mind, "DRIFT");
});

test("an ORBI that sings takes them away from where you are, one at a time, and always comes back", () => {
  const state = createNula(4), me = { x: 300, y: 800 }, foes = settle(state, 2, me);
  assert.ok(sing(state, "m1", "HYDRO", 1_100, 300));
  assert.equal(sing(state, "m2", "AERO", 500, 300), false);
  let returned = null as string | null, drawn = 0;
  for (let ms = 0; ms < SONG_MS + 200; ms += 16) {
    const step = stepNula(state, { deltaMs: 16, pilot: me, foes, arena: WIDE });
    if (step.returned) returned = step.returned.id;
    drawn = Math.max(drawn, foes.filter((foe) => foe.ear!.mind === "HUNT").length);
  }
  assert.equal(returned, "m1");
  assert.ok(drawn >= 3);
  assert.equal(state.quiet, true, "the swarm itself never sounded");
  assert.equal(sing(state, "m2", "AERO", 500, 300), false, "it has to catch its breath");
  for (let ms = 0; ms < 3_200; ms += 16) stepNula(state, { deltaMs: 16, pilot: me, foes, arena: WIDE });
  assert.ok(sing(state, "m2", "AERO", 500, 300));
});

test("El Gran Oído falls by sound alone: it is called next to a bell and it runs into it", () => {
  for (let seed = 1; seed <= 40; seed += 1) for (const arena of [WIDE, TALL]) {
    const state = createNula(seed), me = { x: arena.width / 2, y: arena.height * 0.62 }, foes = settle(state, NULA_STAGES, me, arena);
    const great = foes.find(({ hollow }) => hollow)!;
    let ms = 0, aimedMs = -1;
    for (; ms < 240_000 && great.hollow!.crashes < 3; ms += 16) {
      const bell = state.gongs.filter(({ broken }) => !broken).sort((a, b) => Math.hypot(b.x - great.x, b.y - great.y) - Math.hypot(a.x - great.x, a.y - great.y))[0];
      assert.ok(bell, "there are more bells than it needs");
      if (great.hollow!.mind === "WANDER") sing(state, "a", "FOTON", bell.x, bell.y);
      const step = stepNula(state, { deltaMs: 16, pilot: me, foes, arena });
      if (step.aimed) aimedMs = ms;
      if (step.crashed) {
        assert.ok(ms - aimedMs > 900, "there is time to see where it is going to run");
        assert.equal(hollowDamage(great.hollow!), 2);
        assert.ok(Math.hypot(step.crashed.gong.x - great.x, step.crashed.gong.y - great.y) < GONG_REACH);
      }
    }
    assert.equal(great.hollow!.crashes, 3, `seed ${seed}: ${ms} ms`);
  }
});

test("sound is the light that reaches farthest, and freed voices leave the dark a little smaller", () => {
  const state = createNula(2), me = { x: 800, y: 500 };
  settle(state, 1, me);
  state.hushed = true;
  const hushed = nulaLamps(state, me)[0].r;
  state.hushed = false;
  assert.ok(nulaLamps(state, me)[0].r > hushed);
  hearShot(state, me.x, me.y);
  state.noises[0].ageMs = 400;
  assert.ok(Math.max(...nulaLamps(state, me).map(({ r }) => r)) > hushed);
  state.voices[0].free = true;
  assert.ok(nulaLamps(state, me)[0].r > hushed);
  assert.ok(GATE_REACH > 40);
});

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
test("the engine keeps one swarm, one warning and one way of holding a point", () => {
  const engine = read("src/game/EnergySwarmGame.tsx");
  assert.match(engine, /if \(isHushed\(realmRef\.current\)\) return;/);
  assert.match(engine, /if \(realmRef\.current\?\.id === "NULA"\) hearShot\(/);
  assert.match(engine, /if \(enemy\.ear\) \{ enemy\.speed = originalSpeed; return; \}/, "nobody chases the pilot by sight");
  assert.match(engine, /if \(realmRef\.current\?\.id === "NULA"\) \{ singHere\(realmRef\.current\.nula, x, y\); return; \}/);
  assert.match(engine, /if \(realmRef\.current\?\.id === "NULA"\) return toggleHush\(realmRef\.current\.nula\);/, "the only new button takes the place of the pact");
  assert.match(engine, /const omens: Omen\[\] = realmRef\.current \? realmOmens\(realmRef\.current, enemiesRef\.current\) : \[\];/);
  assert.match(engine, /!labRef\.current && !realmRef\.current\) \{/, "no ordinary waves in a realm");
  assert.match(engine, /if \(realm\) commitStats\(false, scoreRef\.current\);\s*else commitStats\(won && !climb, scoreRef\.current\);/, "it never counts as the Campaign");
});

test("the panel, the button and the ending speak both languages", () => {
  const nula = createNula(3);
  settle(nula, 2, { x: 800, y: 500 });
  const run: RealmRun = { id: "NULA", nula, endMs: -1 };
  for (const language of ["es", "en"] as const) {
    const es = language === "es", hud = () => renderToStaticMarkup(createElement(RealmHud, { run, language }));
    assert.match(hud(), es ? /Voces libres: 0 de 4/ : /Voices freed: 0 of 4/);
    nula.hushed = true;
    assert.match(hud(), es ? /Nadie te oye/ : /Nobody hears you/);
    const button = renderToStaticMarkup(createElement(HushButton, { run, language, touch: true, onHush: () => {} }));
    assert.match(button, /aria-pressed="true"/);
    assert.match(button, es ? /Sonar/ : /Sound/);
    nula.hushed = false;
    assert.match(renderToStaticMarkup(createElement(HushButton, { run, language, touch: false, onHush: () => {} })), es ? /Callar/ : /Hush/);
    const end = (won: boolean) => renderToStaticMarkup(createElement(RealmHeading, { run, won, record: null, ms: 95_000, language }));
    assert.match(end(false), es ? /Llegaste al sector 2 de 4/ : /You reached sector 2 of 4/);
    assert.match(end(true), es ? /El Gran Oído cayó en 1:35/ : /The Great Ear fell in 1:35/);
    const night = renderToStaticMarkup(createElement(RealmHud, { run: { id: "NIGHT", night: createNight(1, { x: 1, y: 1 }), endMs: -1 }, language }));
    assert.match(night, es ? /Día 1: anochece en 0:38/ : /Day 1: nightfall in 0:38/);
  }
  assert.equal(CREATURES.filter(({ type }) => type.startsWith("NULA")).length, 3);
  assert.equal(foeName(EnemyType.NULA_LISTENER).es, "el Gran Oído");
});
