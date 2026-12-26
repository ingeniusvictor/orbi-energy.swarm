import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RealmHeading, RealmHud } from "../src/components/RealmHud";
import { SYMBIA_CELLS, TIDE_CELLS } from "../src/game/livingArt";
import { createLivingSpace, floodSpace, gasAt, quenchFire } from "../src/game/livingSpace";
import { createPosts, recallNear } from "../src/game/orbiPosts";
import { createRealm, loadRealmRecord, realmOmens, realmPosts, realmPrize, REALMS, realmSteps, realmWon, saveRealmRun, type RealmRun } from "../src/game/realm";
import { EnemyType, type Enemy } from "../src/game/types";
import {
  createTide, enterTideStage, FAR_SHORE, isSwimming, islandAt, nearestIsland, nextNest, seaLevel, seaPull, stepTide, tideShare, TIDE_MS, TIDE_STAGES, VENT_REACH, WRECK_REACH, type TideState,
} from "../src/game/tide";
import {
  createSymbia, GUARD_REACH, HEARTS, lifeAround, lifeAt, LIVING, scorch, stepSymbia, symbiaEnding, type SymbiaState,
} from "../src/game/symbia";
import type { Point, WildBirth, WildFoe } from "../src/game/wild";

const WIDE = { width: 1600, height: 960 }, TALL = { width: 960, height: 1600 }, PACE = 2.8;
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
let born = 0;
const BODY: Readonly<Record<string, readonly [number, number]>> = {
  TIDE_PINCER: [96, 17], TIDE_REMORA: [62, 15], TIDE_NEST: [300, 30], TIDE_UNDERTOW: [4_200, 66],
  SYMBIA_HEART: [440, 34], SYMBIA_MOTHER: [1_300, 58], SYMBIA_SPROUT: [70, 14], SYMBIA_BLIGHT: [84, 16], SYMBIA_TIZON: [3_600, 48], CRAWLER: [60, 14], PARASITE: [50, 12], DRONE: [80, 16], SPLITTER: [120, 20],
};
const body = (birth: WildBirth<string> | (Point & { kind: string; health?: number; wild?: undefined })): WildFoe => {
  const [life, size] = BODY[birth.kind];
  return { id: `f${born += 1}`, type: birth.kind, x: birth.x, y: birth.y, vx: 1, vy: 0, size, isDead: false, health: life * (birth.health ?? 1), maxHealth: life, wild: birth.wild };
};
const fly = (me: Point, goal: Point, ms: number, pace = PACE, stop = 0) => {
  const gone = far(me, goal), step = Math.min(Math.max(0, gone - stop), pace * ms / 16.6);
  const moved = gone > 0.1 ? { x: (goal.x - me.x) / gone * step, y: (goal.y - me.y) / gone * step } : { x: 0, y: 0 };
  me.x += moved.x; me.y += moved.y;
  return moved;
};

test("MAREA: in a thousand tides nobody is ever trapped", () => {
  for (let seed = 1; seed <= 125; seed += 1) for (const arena of [WIDE, TALL]) for (let stage = 1; stage <= TIDE_STAGES; stage += 1) {
    const state = createTide(seed), pilot = { x: arena.width * (0.1 + (seed % 9) * 0.1), y: arena.height * (0.15 + (seed % 7) * 0.12) };
    enterTideStage(state, stage, pilot, arena);
    assert.ok(islandAt(state, pilot), "it always begins on dry ground");
    assert.ok(state.islands.length >= 3, `seed ${seed} stage ${stage}: ${state.islands.length} islands`);
    // Every island can be reached from any other, going from shore to shore.
    const reached = new Set([0]);
    for (let grew = true; grew;) {
      grew = false;
      state.islands.forEach((one, index) => {
        if (reached.has(index) || ![...reached].some((from) => far(state.islands[from], one) - state.islands[from].r - one.r <= FAR_SHORE)) return;
        reached.add(index); grew = true;
      });
    }
    assert.equal(reached.size, state.islands.length);
    // With the sea at its highest and against the current, the nearest shore is still seconds away.
    state.phase = "HIGH"; state.leftMs = TIDE_MS.HIGH;
    for (let x = 20; x < arena.width; x += 156) for (let y = 20; y < arena.height; y += 156) {
      const me = { x, y }, goal = nearestIsland(state, me);
      let ms = 0;
      for (; ms < 12_000 && isSwimming(state, me); ms += 32) {
        const moved = fly(me, goal, 32), pull = seaPull(state, me, moved, false, 32);
        me.x += pull.x; me.y += pull.y;
      }
      assert.ok(ms < 9_500, `seed ${seed}, stage ${stage}: ${ms} ms from ${x},${y}`);
    }
    for (const thing of [...state.nests, ...state.wrecks]) {
      assert.ok(!islandAt(state, thing), "what the sea hides is on the bed");
      assert.ok(far(nearestIsland(state, thing), thing) / PACE * 16.6 < TIDE_MS.LOW * 0.4, "there is time to go and come back");
      assert.ok(thing.x > 40 && thing.y > 40 && thing.x < arena.width - 40 && thing.y < arena.height - 40);
    }
    for (const vent of state.vents) assert.ok(!islandAt(state, vent, VENT_REACH), "no fire reaches an island");
  }
});

test("MAREA: the clock never jumps, and the sea does what the clock says", () => {
  const state = createTide(7);
  enterTideStage(state, 1, { x: 800, y: 480 }, WIDE);
  const seen: string[] = [];
  let last = seaLevel(state);
  for (let ms = 0; ms < 120_000; ms += 16) {
    const step = stepTide(state, { deltaMs: 16, pilot: { x: 800, y: 480 }, foes: [], arena: WIDE, room: 0 });
    if (step.began) seen.push(step.began);
    const level = seaLevel(state), share = tideShare(state);
    assert.ok(Math.abs(level - last) < 0.02, "it rises, it does not appear");
    assert.ok(share >= -0.1 && share <= 1.001);
    last = level;
    if (level > 0.1) assert.ok(state.vents.every(({ stage }) => stage === "IDLE"), "the sea puts the fire out");
  }
  assert.deepEqual(seen.slice(0, 5), ["RISING", "HIGH", "FALLING", "LOW", "RISING"]);
  const twice = [1, 2].map(() => { const one = createTide(3); enterTideStage(one, 2, { x: 500, y: 500 }, WIDE); return JSON.stringify(one); });
  assert.equal(twice[0], twice[1]);
});

/** Goes for the nests with the tide out and for an island with the tide in. Its swarm fires by itself. */
const playTide = (seed: number, arena: typeof WIDE, power = 58) => {
  const state: TideState = createTide(seed), me = { x: arena.width / 2, y: arena.height / 2 };
  let foes = enterTideStage(state, 1, me, arena).map(body), ms = 0, hits = 0, safe = 0;
  for (; ms < 900_000 && state.wonMs < 0; ms += 32) {
    const nest = nextNest(state, me), boss = foes.find(({ type }) => type === "TIDE_UNDERTOW"), level = seaLevel(state);
    const dry = level < 0.3 || state.phase === "FALLING";
    const wreck = dry ? state.wrecks.find((one) => !one.open && far(one, me) < 260) : undefined;
    const goal = wreck ?? (dry ? boss?.wild!.mind === "GROUND" ? boss : nest ?? state.wrecks.find(({ open }) => !open) ?? nearestIsland(state, me) : nearestIsland(state, nest ?? me));
    const danger = state.blasts.find((one) => far(one, me) < one.r + 20) ?? state.vents.find((one) => one.stage !== "IDLE" && far(one, me) < VENT_REACH + 20);
    const push = foes.find((one) => !one.wild!.harmless && far(one, me) < one.size + 60);
    const moved = push && !danger ? fly(me, { x: me.x + (me.x - push.x || 1) * 9 + (goal.x - me.x) * 0.2, y: me.y + (me.y - push.y) * 9 + (goal.y - me.y) * 0.2 }, 32) : danger ? fly(me, { x: me.x + (me.x - danger.x || 1), y: me.y + (me.y - danger.y) }, 32) : fly(me, goal, 32, PACE, goal === boss ? 210 : goal === nest ? 120 : 0);
    const pull = seaPull(state, me, moved, false, 32);
    me.x = Math.max(16, Math.min(arena.width - 16, me.x + pull.x)); me.y = Math.max(16, Math.min(arena.height - 16, me.y + pull.y));
    const prey = foes.filter((one) => !one.isDead && far(one, me) < 330).sort((a, b) => far(a, me) - far(b, me))[0];
    if (prey) { prey.health -= power * 0.032 * prey.wild!.guard; if (prey.health <= 0) prey.isDead = true; }
    foes = foes.filter(({ isDead }) => !isDead);
    const step = stepTide(state, { deltaMs: 32, pilot: me, foes, arena, room: 40 });
    foes = foes.filter((one) => !step.sunk.includes(one));
    for (const birth of step.births) { const one = body(birth); if (birth.wild.link !== undefined) state.nests[birth.wild.link].foe = one.id; foes.push(one); }
    if (ms > safe && (step.strikes.some((one) => far(one, me) < one.r + 12) || foes.some((one) => !one.wild!.harmless && far(one, me) < one.size + 16))) { hits += 1; safe = ms + 900; }
    if (step.cleared) foes = enterTideStage(state, state.stage + 1, me, arena).map(body);
    if (state.stage === TIDE_STAGES && !foes.some(({ type }) => type === "TIDE_UNDERTOW")) state.wonMs = 0;
  }
  return { state, ms, hits };
};
test("MAREA: a pilot that reads the clock wins it, standing up and lying down", () => {
  for (let seed = 1; seed <= 12; seed += 1) for (const arena of [WIDE, TALL]) {
    const { state, ms, hits } = playTide(seed, arena);
    if (process.env.TALK) console.log("MAREA", arena.width, seed, Math.round(ms / 1_000), "s", hits, "hits", state.tides, "tides", state.opened, "wrecks", "stage", state.stage, state.broken);
    assert.ok(state.wonMs >= 0, `seed ${seed}: stage ${state.stage} after ${ms} ms`);
    assert.equal(state.broken, 9);
  }
});

type Way = "HEAL" | "BREAK";
/** HEAL leaves an ORBI by each heart and defends it; BREAK only flies up to them. */
const playSymbia = (seed: number, arena: typeof WIDE, way: Way, power = 62) => {
  const state: SymbiaState = createSymbia(seed, arena), me = { x: arena.width / 2, y: arena.height / 2 + 120 };
  let foes: WildFoe[] = [], ms = 0, hits = 0, safe = 0, fallen: Point[] = [], guards: Point[] = [], swap = 0;
  for (; ms < 900_000 && state.wonMs < 0; ms += 32) {
    const heart = state.hearts.filter((one) => one.open && one.state === "SICK").sort((a, b) => Number(b.guarded) - Number(a.guarded) || far(a, me) - far(b, me))[0];
    const tizon = foes.find(({ type }) => type === "SYMBIA_TIZON"), near = foes.filter((one) => !one.wild?.harmless && heart && far(one, heart) < 260).sort((a, b) => far(a, me) - far(b, me))[0];
    if (way === "HEAL" && heart && !heart.guarded && far(heart, me) < 300 && ms > swap) { guards = [{ x: heart.x + 60, y: heart.y + 40 }]; swap = ms + 1_000; }
    const danger = state.blasts.find((one) => far(one, me) < one.r + 20), push = foes.find((one) => !one.wild?.harmless && far(one, me) < one.size + 70);
    const goal = heart?.guarded ? tizon ?? near ?? heart : heart ?? me;
    if (danger) fly(me, { x: me.x + (me.x - danger.x || 1) * 9, y: me.y + (me.y - danger.y) * 9 }, 32);
    else if (push) fly(me, { x: me.x + (me.x - push.x || 1) * 9 + (goal.x - me.x) * 0.2, y: me.y + (me.y - push.y) * 9 + (goal.y - me.y) * 0.2 }, 32);
    else fly(me, goal, 32, PACE, 150);
    me.x = Math.max(16, Math.min(arena.width - 16, me.x)); me.y = Math.max(16, Math.min(arena.height - 16, me.y));
    const prey = foes.filter((one) => !one.isDead && far(one, me) < 330).sort((a, b) => far(a, me) - far(b, me))[0];
    if (prey) prey.health -= power * 0.032 * (prey.wild?.guard ?? 1);
    // Those that the engine moves: two of three to the heart under care, the rest to the pilot.
    for (const one of foes) if (!one.wild) fly(one, heart?.guarded && one.id.charCodeAt(one.id.length - 1) % 3 ? heart : me, 32, 1.4, 50);
    const step = stepSymbia(state, { deltaMs: 32, pilot: me, foes, arena, room: 40, guards, fallen });
    for (const { foe, damage } of step.bites) foe.health -= damage;
    fallen = [];
    for (const one of foes) if (one.health <= 0) { one.isDead = true; if (!one.wild?.harmless) fallen.push(one); }
    foes = foes.filter((one) => !one.isDead && !step.calmed.includes(one));
    for (const birth of step.births) {
      const one = body(birth as WildBirth<string>);
      if (one.wild?.link !== undefined) state.hearts[one.wild.link].foe = one.id;
      if (one.type === "SYMBIA_TIZON") state.tizon = one.id;
      foes.push(one);
    }
    if (step.healed) guards = [];
    if (ms > safe && (step.strikes.some((one) => far(one, me) < one.r + 12) || foes.some((one) => !one.wild?.harmless && far(one, me) < one.size + 16))) { hits += 1; safe = ms + 900; }
  }
  return { state, ms, hits };
};
test("SIMBIA: it can be won by healing and by breaking, and breaking is the quick way", () => {
  let heal = 0, crush = 0;
  for (let seed = 1; seed <= 12; seed += 1) for (const arena of [WIDE, TALL]) {
    const healed = playSymbia(seed, arena, "HEAL"), broken = playSymbia(seed, arena, "BREAK");
    if (process.env.TALK) for (const [way, { state, ms, hits }] of [["HEAL", healed], ["BREAK", broken]] as const)
      console.log("SIMBIA", way, arena.width, seed, Math.round(ms / 1_000), "s", hits, "hits", state.healed, "healed", state.broken, "broken", symbiaEnding(state), "life", (state.life.reduce((a, b) => a + b, 0) / state.life.length).toFixed(2));
    assert.ok(healed.state.wonMs >= 0 && broken.state.wonMs >= 0, `seed ${seed}`);
    assert.equal(healed.state.healed, HEARTS);
    assert.equal(broken.state.broken, HEARTS);
    assert.equal(symbiaEnding(healed.state), "BLOOM");
    assert.equal(symbiaEnding(broken.state), "SILENCE");
    heal += healed.ms; crush += broken.ms;
  }
  assert.ok(crush < heal, "destroying is easier");
});

test("SIMBIA: it grows where nobody fights, and a heart heals faster on living ground", () => {
  const state = createSymbia(5, WIDE), quiet = { x: 240, y: 240 }, war = { x: 1_300, y: 700 };
  const before = lifeAround(state, quiet);
  for (let ms = 0; ms < 20_000; ms += 50) stepSymbia(state, { deltaMs: 50, pilot: { x: 800, y: 480 }, foes: [], arena: WIDE, room: 0, guards: [], fallen: ms % 1_000 < 50 ? [war] : [] });
  assert.ok(lifeAround(state, quiet) > before + 0.2);
  assert.ok(lifeAround(state, war, 100) < 0.05);
  const time = (life: number) => {
    const one = createSymbia(9, WIDE), [heart] = one.hearts;
    let ms = 0;
    for (; heart.state === "SICK" && ms < 90_000; ms += 50) {
      one.life.fill(life);
      const step = stepSymbia(one, { deltaMs: 50, pilot: { x: 800, y: 480 }, foes: [], arena: WIDE, room: 0, guards: [{ x: heart.x + 50, y: heart.y }], fallen: [] });
      if (step.births.length) one.hearts.forEach((other, index) => { if (index) other.foe = null; });
    }
    return ms;
  };
  assert.ok(time(1) < time(0) * 0.6);
  scorch(state, quiet, 200, 1);
  assert.ok(lifeAt(state, quiet) < LIVING);
  assert.ok(GUARD_REACH > 100 && WRECK_REACH > 30);
});

test("La Resaca takes at least three tides, and says everything before it does it", () => {
  for (let seed = 1; seed <= 6; seed += 1) {
    const state = createTide(seed), me = { x: 800, y: 480 }, foes = enterTideStage(state, TIDE_STAGES, me, WIDE).map(body), [boss] = foes;
    let calls = 0, aimed = 0, aground = 0, last = "";
    for (let ms = 0; ms < 400_000 && boss.health > 0; ms += 16) {
      boss.health -= 60 * boss.wild!.guard;
      if (boss.wild!.mind === "LUNGE" && last !== "LUNGE") assert.equal(last, "AIM", "the line is drawn first");
      last = boss.wild!.mind;
      const step = stepTide(state, { deltaMs: 16, pilot: me, foes, arena: WIDE, room: 20 });
      if (step.called) { calls += 1; assert.ok(boss.health > 0); }
      if (step.aimed === boss) aimed += 1;
      if (boss.wild!.mind === "AIM") assert.ok(realmOmens({ id: "MAREA", tide: state, endMs: -1 }, foes as unknown as Enemy[]).some(({ shape }) => shape === "LANE"));
      assert.ok(boss.x > 0 && boss.y > 0 && boss.x < WIDE.width && boss.y < WIDE.height);
      if (step.grounded) { aground += 1; assert.ok(!islandAt(state, boss), "it runs aground on the bed, never on an island"); }
    }
    assert.ok(boss.health <= 0);
    assert.equal(calls, 2);
    assert.ok(aground >= 3 && aimed > 0, `${aground} times aground, ${aimed} passes`);
  }
});

test("a remora never reaches whoever waits in the middle of an island", () => {
  for (let seed = 1; seed <= 40; seed += 1) for (const arena of [WIDE, TALL]) {
    const state = createTide(seed), start = { x: arena.width / 2, y: arena.height / 2 };
    enterTideStage(state, 3, start, arena);
    const me = { x: state.islands[0].x, y: state.islands[0].y };
    let foes: WildFoe[] = [];
    state.nests.forEach((nest) => { nest.broken = false; });
    for (let ms = 0; ms < 5_000 + TIDE_MS.FALLING; ms += 16) {
      const step = stepTide(state, { deltaMs: 16, pilot: me, foes, arena, room: 30 });
      foes = [...foes, ...step.births.filter(({ kind }) => kind === "TIDE_REMORA").map(body)];
      for (const foe of foes) if (seaLevel(state) > 0.3) assert.ok(far(foe, me) > foe.size + 16, `seed ${seed}: touched at ${ms}`);
    }
  }
});

test("both worlds share one framework: goals, warnings, guards, records and endings", () => {
  const stored = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) };
  const sea = createRealm("MAREA", 4, { x: 800, y: 480 }) as Extract<RealmRun, { id: "MAREA" }>, live = createRealm("SIMBIA", 4, { x: 480, y: 800 }) as Extract<RealmRun, { id: "SIMBIA" }>;
  assert.equal(live.symbia.cols, 12);
  assert.equal(live.symbia.rows, 20);
  enterTideStage(sea.tide, 3, { x: 800, y: 480 }, WIDE);
  assert.equal(realmSteps(sea), 2);
  assert.equal(realmWon(sea), false);
  assert.equal(realmPosts(sea, 4), 4);
  const [heart] = live.symbia.hearts, foe = { id: "enemy_a", x: 480, y: 800, size: 14 };
  assert.equal(realmPrize(live, foe, { x: 20, y: 20 }), null, "nobody wants a heart that nobody heals");
  heart.guarded = true;
  assert.deepEqual([realmPrize(live, foe, { x: 20, y: 20 })?.x, realmPrize(sea, foe, { x: 20, y: 20 })], [heart.x, null]);
  live.symbia.healed = 6; live.symbia.hearts.forEach((one) => { one.state = "HEALED"; }); live.symbia.wonMs = 0;
  assert.ok(realmWon(live));
  saveRealmRun(live, true, 240_000);
  assert.deepEqual(loadRealmRecord("SIMBIA"), { best: 6, wins: 1, bestMs: 240_000, silent: 6 });
  for (const language of ["es", "en"] as const) {
    const es = language === "es", hud = (run: RealmRun) => renderToStaticMarkup(createElement(RealmHud, { run, language }));
    const end = (run: RealmRun, won: boolean) => renderToStaticMarkup(createElement(RealmHeading, { run, won, record: null, ms: 185_000, language }));
    assert.match(hud(sea), es ? /Marea alta: baja en 0:09/ : /High tide: it leaves in 0:09/);
    assert.match(hud(sea), es ? /Quedan 4 nidos/ : /4 nests left/);
    assert.match(hud(live), es ? /6 sanados, 0 rotos/ : /6 healed, 0 broken/);
    assert.match(end(live, true), es ? /SIMBIA florece/ : /SIMBIA blooms/);
    assert.match(end(sea, true), es ? /La Resaca cayó en 3:05/ : /The Undertow fell in 3:05/);
    assert.match(end(sea, false), es ? /archipiélago 3 de 4/ : /archipelago 3 of 4/);
    for (const id of ["MAREA", "SIMBIA"] as const) assert.ok(REALMS[id].rule[language].length < 95);
  }
  // The sea puts out the fire of the living space too, and only the fire.
  const space = createLivingSpace();
  floodSpace(space, "FIRE", 300, 300, 60);
  floodSpace(space, "FROST", 900, 300, 60);
  assert.ok(quenchFire(space) > 0);
  assert.equal(gasAt(space, 300, 300), null);
  assert.equal(gasAt(space, 900, 300), "FROST");
  // Only the ORBI that healed a heart comes back by itself.
  const posts = createPosts();
  posts.posts.push({ id: "a", x: 100, y: 100 } as never, { id: "b", x: 700, y: 100 } as never);
  assert.deepEqual(recallNear(posts, { x: 120, y: 100 }, 170).map(({ id }) => id), ["a"]);
  assert.deepEqual(posts.posts.map(({ id }) => id), ["b"]);
});

test("the engine does the fighting and the worlds only move what is theirs", () => {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8"), engine = read("src/game/EnergySwarmGame.tsx");
  assert.match(engine, /if \(enemy\.wild\) \{ enemy\.speed = originalSpeed; return; \}/);
  assert.match(engine, /if \(enemy\.wild\?\.harmless\) return;/, "a nest or a heart hurts nobody");
  assert.match(engine, /if \(run\?\.id !== "MAREA"\) return;\s*const pull = seaPull\(/, "no sea anywhere else");
  assert.match(engine, /triggerGameOver\(realmWon\(run\)\)/);
  for (const file of ["tide", "symbia", "wild"]) assert.doesNotMatch(read(`src/game/${file}.ts`).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ""), /Math\.random|document|window|localStorage/);
  const pack = read("art/blender/pack_realms.py");
  for (const [x, y, side] of [...Object.values(TIDE_CELLS), ...Object.values(SYMBIA_CELLS)]) assert.ok(pack.includes(`(${x}, ${y}, ${side})`), `${x}, ${y}, ${side}`);
  for (const world of ["marea", "simbia"]) assert.ok(existsSync(new URL(`../public/assets/forged/menu/world-${world}.webp`, import.meta.url)));
  assert.equal(Object.values(EnemyType).filter((type) => /^(TIDE|SYMBIA)_/.test(type)).length, 9);
});
