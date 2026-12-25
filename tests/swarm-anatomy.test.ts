import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  absorbHaloBlow, activeIn, ANATOMY_ENERGIES, ANATOMY_PLACES, ANATOMY_TEXT, burstCoreKill,
  createAnatomy, landCoreHit, MINE_LIMIT, nextSeatEnergy, PLACE_TEXT, REWIRE_MS, seatEnergy,
  shapeCoreShot, stepAnatomy, syncAnatomy, TRAIL_LIMIT,
  type AnatomyEnemy, type AnatomyEnergy, type AnatomyHostileShot, type AnatomyInput,
  type AnatomyPlace, type AnatomyShot, type AnatomyState,
} from "../src/game/swarmAnatomy";

const FRAME = 1000 / 60;
const enemy = (over: Partial<AnatomyEnemy> = {}): AnatomyEnemy => ({
  id: "e", x: 500, y: 400, size: 12, maxHealth: 60, isDead: false, isBoss: false, shootCooldown: 60, ...over,
});
const hostile = (over: Partial<AnatomyHostileShot> = {}): AnatomyHostileShot => ({
  x: 460, y: 402, vx: -2.2, vy: 0, damage: 12, life: 2000, fromPlayer: false, color: "#f43f5e", ...over,
});
const input = (over: Partial<AnatomyInput> = {}): AnatomyInput => ({
  deltaMs: FRAME, nowMs: 1_000, x: 400, y: 400, moved: 0, dashing: false, enemies: [], shots: [], items: [], ...over,
});
const only = (place: AnatomyPlace, energy: AnatomyEnergy | null): AnatomyState => {
  const state = createAnatomy();
  state.places[place] = energy;
  state.levels[place] = energy ? 1 : 0;
  return state;
};

/** The same story told to every anatomy: shots, kills, blows, a walk and a return. */
const portrait = (state: AnatomyState): string => {
  const out: unknown[] = [];
  const shot: AnatomyShot = { x: 0, y: 0, vx: 5, vy: 0, damage: 10, pierceRemaining: 0, pushMultiplier: 1 };
  out.push(Array.from({ length: 5 }, () => shapeCoreShot(state, { ...shot }, true)), (shapeCoreShot(state, shot, true), shot));
  const target = enemy();
  out.push(Array.from({ length: 12 }, () => landCoreHit(state, target)), target.burnMs ?? 0);
  out.push(burstCoreKill(state, enemy()));
  state.reserve = state.places.HALO === "H2NOVA" ? 10 : 0;
  out.push(Array.from({ length: 4 }, () => absorbHaloBlow(state, 12, 400, 400)));
  const foes = [enemy({ id: "near", x: 452, y: 404 }), enemy({ id: "behind", x: 300, y: 418 }), enemy({ id: "far", x: 640, y: 402, size: 8 })];
  const shots = [hostile(), hostile({ x: 480, y: 380 })];
  const items = [{ x: 430, y: 470 }];
  const totals = { strikes: 0, impacts: 0, ghosts: 0, heal: 0, dash: 0, boosted: 0, guards: 0 };
  let x = 400;
  for (let frame = 0; frame < 420; frame += 1) {
    const way = frame < 210 ? 4 : -4;
    x += way;
    const step = stepAnatomy(state, input({ x, moved: 4, dashing: frame > 60 && frame < 90,
      enemies: foes, shots, items, nowMs: 1_000 + frame * FRAME }));
    totals.strikes += step.strikes.length; totals.impacts += step.impacts.length;
    totals.ghosts += step.ghosts.length; totals.heal += step.heal;
    totals.dash += step.dashRecoveryMs; totals.boosted += Number(step.boosted);
    totals.guards += step.guards.length;
  }
  out.push(totals, foes, shots, items);
  return JSON.stringify(out);
};

test("the twenty-seven seats behave in twenty-seven different ways", () => {
  const seen = new Map<string, string>([[portrait(createAnatomy()), "empty"]]);
  for (const place of ANATOMY_PLACES) for (const energy of ANATOMY_ENERGIES) {
    const look = portrait(only(place, energy));
    assert.ok(!seen.has(look), `${place} ${energy} looks like ${seen.get(look)}`);
    seen.set(look, `${place} ${energy}`);
  }
  assert.equal(seen.size, 28);
});

test("the first three different energies take the three places, in order", () => {
  const state = createAnatomy();
  assert.deepEqual(syncAnatomy(state, [{ energyId: "HYDRO", level: 1 }, { energyId: "HYDRO", level: 3 }]),
    [{ place: "CORE", energy: "HYDRO" }]);
  assert.equal(state.levels.CORE, 3);
  const swarm = [{ energyId: "HYDRO", level: 3 }, { energyId: "GAIA", level: 1 }, { energyId: "ATON", level: 2 },
    { energyId: "AERO", level: 1 }, { energyId: "FOTON", level: 1 }] as const;
  assert.deepEqual(syncAnatomy(state, swarm).map((item) => `${item.place}:${item.energy}`), ["HALO:ATON", "TRAIL:AERO"]);
  assert.deepEqual(syncAnatomy(state, swarm), []);
});

test("a stolen energy leaves its place asleep until it comes back", () => {
  const state = createAnatomy();
  syncAnatomy(state, [{ energyId: "HYDRO", level: 2 }]);
  syncAnatomy(state, []);
  assert.equal(state.places.CORE, "HYDRO");
  assert.equal(activeIn(state, "CORE"), null);
  syncAnatomy(state, [{ energyId: "HYDRO", level: 2 }]);
  assert.equal(activeIn(state, "CORE"), "HYDRO");
});

test("seating an energy that already works elsewhere swaps both, after a breath", () => {
  const state = createAnatomy();
  const swarm = [{ energyId: "HYDRO", level: 1 }, { energyId: "ATON", level: 1 }, { energyId: "AERO", level: 1 }, { energyId: "TERMO", level: 1 }] as const;
  syncAnatomy(state, swarm);
  assert.equal(seatEnergy(state, "CORE", "AERO"), true);
  assert.deepEqual(state.places, { CORE: "AERO", HALO: "ATON", TRAIL: "HYDRO" });
  syncAnatomy(state, swarm);
  assert.equal(activeIn(state, "CORE"), null, "it is reconnecting");
  stepAnatomy(state, input({ deltaMs: REWIRE_MS }));
  assert.equal(activeIn(state, "CORE"), "AERO");
  assert.equal(seatEnergy(state, "CORE", "AERO"), false);
  // One tap at a time walks through everything the pilot owns.
  const tour = new Set<string>();
  for (let tap = 0; tap < 4; tap += 1) {
    const next = nextSeatEnergy(state, "CORE", swarm)!;
    tour.add(next);
    seatEnergy(state, "CORE", next);
  }
  assert.deepEqual([...tour].sort(), ["AERO", "ATON", "HYDRO", "TERMO"]);
  assert.equal(new Set(Object.values(state.places)).size, 3, "never the same energy twice");
});

test("nothing it leaves behind grows without limit", () => {
  for (const energy of ANATOMY_ENERGIES) {
    const state = only("TRAIL", energy);
    let x = 0;
    for (let frame = 0; frame < 6_000; frame += 1) {
      x += 9;
      stepAnatomy(state, input({ x, moved: 9 }));
      assert.ok(state.nodes.length <= (energy === "ATON" || energy === "H2NOVA" ? MINE_LIMIT : TRAIL_LIMIT));
      assert.ok(state.past.length < 120);
    }
  }
});

test("bosses are never dragged, slowed or silenced by the swarm's anatomy", () => {
  for (const place of ["HALO", "TRAIL"] as const) for (const energy of ANATOMY_ENERGIES) {
    const state = only(place, energy);
    const boss = enemy({ isBoss: true, x: 430, y: 400, size: 40, maxHealth: 3_600 });
    let burned = 0;
    for (let frame = 0; frame < 300; frame += 1) {
      const step = stepAnatomy(state, input({ x: 400 + (frame % 60), moved: 1, enemies: [boss] }));
      burned += step.impacts.reduce((sum, item) => sum + item.damage, 0);
    }
    assert.deepEqual([boss.x, boss.y, boss.slowTimer, boss.shootCooldown], [430, 400, undefined, 60], `${place} ${energy}`);
    assert.ok(burned < 3_600 * 0.03, `${burned}`);
  }
});

test("every place and behaviour is written in both languages, short enough to read in play", () => {
  for (const place of ANATOMY_PLACES) {
    assert.ok(PLACE_TEXT[place].name.es && PLACE_TEXT[place].name.en);
    for (const energy of ANATOMY_ENERGIES) for (const language of ["es", "en"] as const) {
      const text = ANATOMY_TEXT[place][energy][language];
      assert.ok(text.length > 12 && text.length <= 72, `${place} ${energy} ${language}: ${text.length}`);
      assert.doesNotMatch(text, /%/, "a behaviour, not a number");
    }
  }
});

test("fire and leaps never start another reaction of the Heart", () => {
  const engine = readFileSync("src/game/EnergySwarmGame.tsx", "utf8");
  assert.match(engine, /!proj\.secondary && !proj\.crossfire && !proj\.convergenceTargetId/);
  assert.match(engine, /proj\.secondary \? null : burstCoreKill/);
  const pure = readFileSync("src/game/swarmAnatomy.ts", "utf8").replace(/\/\*\*?[\s\S]*?\*\//g, "");
  assert.doesNotMatch(pure, /Math\.random|document|window\.|isDead\s*=[^=]|\.health/);
});
