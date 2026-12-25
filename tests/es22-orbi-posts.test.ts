import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createPosts, holdPoint, isPosted, LINE_REACH, LINE_TICK_MS, MAX_POSTS, POSTS, projectLines, recallPosts, stepPosts, TANK_FULL,
  TANK_SHIELD, type PostFoe, type PostMember, type PostShot, type PostsState,
} from "../src/game/orbiPosts";
import { ANATOMY_ENERGIES, type AnatomyEnergy } from "../src/game/swarmAnatomy";
import type { OrbiEnergyId } from "../src/game/types";

const crew = (energies: readonly OrbiEnergyId[] = ANATOMY_ENERGIES): PostMember[] =>
  energies.map((energyId, index) => ({ id: `o${index}`, energyId, x: 800 + index, y: 480 }));
const foe = (x: number, y: number, over: Partial<PostFoe> = {}): PostFoe =>
  ({ id: `${x},${y}`, x, y, size: 14, maxHealth: 100, isDead: false, isBoss: false, ...over });
const run = (state: PostsState, ms: number, over: Partial<Parameters<typeof stepPosts<PostFoe>>[1]> = {}) => {
  const sum = { damage: 0, strikes: 0, shield: 0, dash: 0, back: 0 };
  for (let at = 0; at < ms; at += 16) {
    const step = stepPosts<PostFoe>(state, { deltaMs: 16, pilot: { x: 200, y: 200 }, members: crew(), foes: [], shots: [], items: [], fallen: [], ...over });
    sum.damage += step.impacts.reduce((total, { damage }) => total + damage, 0);
    sum.strikes += step.strikes.length;
    sum.shield += step.shield;
    sum.dash += step.dash ? 1 : 0;
    sum.back += step.back.length;
  }
  return sum;
};
const only = (energy: AnatomyEnergy) => {
  const state = createPosts();
  const answer = holdPoint(state, 800, 480, crew([energy, "GAIA", "GAIA"]));
  assert.equal(answer.kind, "PLANTED");
  return state;
};
const with3 = (energy: AnatomyEnergy) => ({ members: crew([energy, "GAIA", "GAIA"]) });

test("ES-22B nine energies are nine machines, each with its name and its words", () => {
  assert.deepEqual(Object.keys(POSTS).sort(), [...ANATOMY_ENERGIES].sort());
  const names = new Set(ANATOMY_ENERGIES.map((energy) => POSTS[energy].name.es));
  assert.equal(names.size, 9);
  const art = readFileSync(new URL("../src/game/orbiPostsArt.ts", import.meta.url), "utf8");
  for (const energy of ANATOMY_ENERGIES) {
    assert.match(art, new RegExp(`case "${energy}"`));
    assert.ok(POSTS[energy].does.es.length > 20 && POSTS[energy].does.en.length > 20);
  }
});

test("ES-22B never more than four, a new kind first, and somebody always stays with ENERGY", () => {
  const state = createPosts();
  for (let index = 0; index < 9; index += 1) holdPoint(state, 200 + index * 120, 300, crew());
  assert.equal(state.posts.length, MAX_POSTS);
  assert.equal(new Set(state.posts.map(({ energy }) => energy)).size, 4);
  assert.equal(holdPoint(state, 1_200, 700, crew()).kind, "FULL");
  assert.equal(holdPoint(createPosts(), 400, 400, crew(["FOTON", "HYDRO"])).kind, "NOBODY");
});

test("ES-22B none is lost: held again, touched or recalled, all of them come back", () => {
  const state = createPosts();
  for (const x of [300, 600, 900]) holdPoint(state, x, 400, crew());
  assert.equal(holdPoint(state, 610, 405, crew()).kind, "RETURNED");
  assert.equal(state.posts.length, 2);
  // Standing on it when it was left does not pick it up; coming back does.
  const mine = createPosts();
  holdPoint(mine, 800, 480, crew());
  assert.equal(run(mine, 3_000, { pilot: { x: 800, y: 480 } }).back, 0);
  run(mine, 100, { pilot: { x: 900, y: 480 } });
  assert.equal(run(mine, 100, { pilot: { x: 800, y: 480 } }).back, 1);
  assert.equal(recallPosts(state).length, 2);
  assert.equal(state.posts.length, 0);
  assert.equal(isPosted(state, "o0"), null);
  // An ORBI taken by a thief takes its machine with it.
  const stolen = only("FOTON");
  run(stolen, 16, { members: [] });
  assert.equal(stolen.posts.length, 0);
});

test("ES-22B every machine does what it says", () => {
  const near = () => [foe(860, 480)];
  assert.ok(run(only("FOTON"), 4_000, { ...with3("FOTON"), foes: near() }).damage > 60);
  const wet = near();
  assert.ok(run(only("HYDRO"), 3_000, { ...with3("HYDRO"), foes: wet, pilot: { x: 830, y: 480 } }).shield > 2);
  assert.ok((wet[0].slowTimer ?? 0) > 0);
  const blown = near(), shot: PostShot = { x: 870, y: 480, vx: -3, vy: 0, fromPlayer: false, life: 1_000 };
  run(only("AERO"), 1_500, { ...with3("AERO"), foes: blown, shots: [shot] });
  assert.ok(blown[0].x > 900);
  assert.ok(shot.vx > 0 && Math.abs(Math.hypot(shot.vx, shot.vy) - 3) < 1e-6, "bent, not slowed");
  assert.equal(run(only("TERMO"), 6_000, with3("TERMO")).strikes, 3);
  const drawn = [foe(980, 480)], crystal = { x: 1_000, y: 480 };
  run(only("MAGNE"), 2_500, { ...with3("MAGNE"), foes: drawn, items: [crystal] });
  assert.ok(drawn[0].x < 900 && crystal.x < 840);
  assert.equal(run(only("ATON"), 5_000, { ...with3("ATON"), foes: near() }).strikes, 1);
  assert.equal(run(only("ATON"), 5_000, with3("ATON")).strikes, 0);
  const spring = only("KINETRIX");
  run(spring, 700, { ...with3("KINETRIX"), pilot: { x: 1_000, y: 480 } });
  assert.equal(run(spring, 400, { ...with3("KINETRIX"), pilot: { x: 845, y: 480 } }).dash, 1);
  const sent = near();
  run(only("QUANTUM"), 1_200, { ...with3("QUANTUM"), foes: sent });
  assert.ok(sent[0].x > 1_100);
  assert.equal(run(only("H2NOVA"), 600, with3("H2NOVA")).shield, 0);
  const tank = only("H2NOVA");
  run(tank, 600, with3("H2NOVA"));
  const step = stepPosts<PostFoe>(tank, { deltaMs: 16, pilot: { x: 0, y: 0 }, members: crew(["H2NOVA", "GAIA", "GAIA"]), foes: [], shots: [], items: [],
    fallen: Array.from({ length: TANK_FULL }, () => ({ x: 820, y: 500 })) });
  assert.equal(step.shield, TANK_SHIELD);
});

test("ES-22B two close together form a line, and a pair that reacts burns more", () => {
  const joined = (a: AnatomyEnergy, b: AnatomyEnergy, gap: number) => {
    const state = createPosts(), members = crew([a, b, "GAIA", "GAIA", "GAIA"]);
    holdPoint(state, 600, 480, members);
    holdPoint(state, 600 + gap, 480, members);
    for (const post of state.posts) post.ageMs = 1_000;
    return state;
  };
  assert.equal(projectLines(joined("AERO", "KINETRIX", LINE_REACH + 10)).length, 0);
  const plain = joined("AERO", "MAGNE", 240), hot = joined("HYDRO", "TERMO", 240);
  assert.equal(projectLines(plain).length, 1);
  assert.equal(projectLines(hot)[0].reacts, true);
  assert.ok(projectLines(hot)[0].color);
  const crossing = (state: PostsState, energies: OrbiEnergyId[]) => {
    state.lineMs = LINE_TICK_MS;
    return stepPosts<PostFoe>(state, { deltaMs: 1, pilot: { x: 0, y: 0 }, members: crew(energies), foes: [foe(720, 484)], shots: [], items: [], fallen: [] })
      .impacts.filter(({ post }) => post === null).reduce((sum, { damage }) => sum + damage, 0);
  };
  const wire = crossing(hot, ["HYDRO", "TERMO", "GAIA", "GAIA", "GAIA"]);
  assert.ok(wire > 25, `${wire}`);
  assert.ok(crossing(joined("HYDRO", "TERMO", 240), ["GAIA"]) === 0, "without its ORBI there is no line");
});

test("ES-22B the engine keeps them safe between sectors and out of the shooting", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /guards\.posts\.length > 0 && \(!fighting \|\| bossDefeatedSequenceActiveRef\.current/);
  // ES-25A: only a Sentinel also shoots while on guard.
  assert.match(engine, /if \(\(guard && !hasTrait\(memoryRef\.current, member\.id, "SENTINEL"\)\) \|\| labRef\.current\?\.puzzle\?\.unarmed\) return;/);
  assert.match(engine, /onPointerCancel=\{\(\) => \{ holdRef\.current = null; \}\}/);
});

test("a hit that is already on its target reaches the collision of its own frame", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  // It is born with one millisecond of life, before the step that ages every shot.
  assert.match(engine, /if \(proj\.instant\) proj\.instant = false;\s*else proj\.life -= delta;/);
  const push = engine.slice(engine.indexOf("const pushSwarmImpact"), engine.indexOf("const updatePlant"));
  assert.match(push, /life: 1, maxLife: 1, instant: true/);
});
