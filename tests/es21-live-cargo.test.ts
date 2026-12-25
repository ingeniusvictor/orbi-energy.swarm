import assert from "node:assert/strict";
import test from "node:test";
import {
  burstCargo, CARGO, CARGO_KINDS, cargoOf, cargoPace, cargoPower, createCargoHold, EMBER_PATIENCE_MS, stepCargo, tellCargo,
  THROW_DISTANCE, type CargoFoe, type CargoKind,
} from "../src/game/liveCargo";
import { createMission, PAD_REACH, stepMission, type MissionEvent } from "../src/game/sectorMissions";

const foe = (x: number, y = 0): CargoFoe => ({ x, y, size: 12, maxHealth: 100, isDead: false });
/** Carries one kind for a while next to an enemy and a far crystal. */
const carry = (cargo: CargoKind, ms: number) => {
  const hold = createCargoHold(), enemy = foe(120), item = { x: 0, y: 380 };
  let damage = 0, harm = 0;
  for (let at = 0; at < ms; at += 16) {
    const step = stepCargo(hold, { deltaMs: 16, carried: [{ x: 10, y: 10, cargo }], pilot: { x: 0, y: 0 }, foes: [enemy], items: [item] });
    damage += step.impacts.reduce((sum, hit) => sum + hit.damage, 0);
    harm += step.harm;
  }
  return { damage, harm, enemy, item, hold };
};

test("ES-21D every kind helps and gets in the way, and says so in both languages", () => {
  const storm = carry("STORM", 13_000);
  assert.ok(storm.damage > 100 && storm.harm === 6, `${storm.damage} / ${storm.harm}`);
  const frost = carry("FROST", 500);
  assert.ok((frost.enemy.slowTimer ?? 0) > 0);
  assert.ok(cargoPace([{ cargo: "FROST" }]) < 1);
  const hole = carry("VOID", 900);
  assert.ok(hole.item.y < 200, "crystals come from far");
  assert.ok(hole.enemy.x < 120, "and enemies too");
  assert.equal(cargoPower([{ cargo: "EMBER" }]), 1.25);
  assert.equal(carry("EMBER", EMBER_PATIENCE_MS - 100).harm, 0);
  assert.ok(carry("EMBER", EMBER_PATIENCE_MS + 3_200).harm >= 3);
  for (const kind of CARGO_KINDS) for (const language of ["es", "en"] as const) {
    assert.ok(CARGO[kind].name[language].length > 4 && CARGO[kind].rule[language].length > 25);
  }
  assert.equal(new Set(CARGO_KINDS.map((kind) => CARGO[kind].color)).size, 4);
});

test("ES-21D with empty hands nothing happens", () => {
  const hold = createCargoHold(), enemy = foe(60);
  const step = stepCargo(hold, { deltaMs: 5_000, carried: [], pilot: { x: 0, y: 0 }, foes: [enemy], items: [] });
  assert.deepEqual(step, { impacts: [], harm: 0, bolted: false });
  assert.equal(cargoPace([]), 1);
  assert.equal(cargoPower([]), 1);
});

test("ES-21D five fragments carry the four kinds in every sector", () => {
  for (let sector = 1; sector <= 40; sector += 1) {
    const kinds = createMission("HAUL", sector, "k", { x: 800, y: 480 }).nodes.map(({ cargo }) => cargo);
    assert.equal(kinds.length, 5);
    assert.equal(new Set(kinds).size, 4);
    assert.equal(kinds[0], cargoOf(sector, 0));
  }
  assert.ok(createMission("CAGES", 4, "k", { x: 800, y: 480 }).nodes.every(({ cargo }) => cargo === undefined));
});

test("ES-21D the Dash throws only the last one, once, and it can be picked up again or scored", () => {
  const mission = createMission("HAUL", 6, "k", { x: 800, y: 480 });
  const step = (x: number, y: number, dashing = false, movedX = 0): MissionEvent[] =>
    stepMission(mission, { deltaMs: 16, x, y, dashing, movedX, movedY: 0, wasHit: false, enemies: [] });
  for (const index of [0, 1]) step(mission.nodes[index].x, mission.nodes[index].y);
  assert.equal(mission.nodes.filter(({ carried }) => carried).length, 2);
  const thrown = step(800, 200, true, 12).filter(({ type }) => type === "THROWN");
  assert.equal(thrown.length, 1);
  assert.equal(thrown[0].x, 800 + THROW_DISTANCE);
  assert.equal(step(812, 200, true, 12).filter(({ type }) => type === "THROWN").length, 0, "one throw for each Dash");
  assert.equal(mission.nodes.filter(({ carried }) => carried).length, 1);
  // On the ground for a moment, and then it can be carried again.
  for (let ms = 0; ms < 1_600; ms += 16) step(300, 200);
  const lying = mission.nodes[1].carried ? mission.nodes[0] : mission.nodes[1];
  assert.equal(step(lying.x, lying.y).filter(({ type }) => type === "PICKED").length, 1);
  // Thrown at the portal from outside, it counts.
  const { x, y } = mission.anchor;
  const events = step(x - PAD_REACH - 60, y, true, 12);
  assert.ok(events.some((event) => event.type === "THROWN" && "delivered" in event && event.delivered));
  assert.equal(mission.nodes.filter(({ done }) => done).length, 1);
});

test("ES-21D the whole mission can be finished with each kind", () => {
  for (const cargo of CARGO_KINDS) {
    const mission = createMission("HAUL", 5, "k", { x: 800, y: 480 });
    mission.nodes.forEach((item) => { item.cargo = cargo; });
    for (let guard = 0; guard < 40 && mission.outcome === "ACTIVE"; guard += 1) {
      const next = mission.nodes.find(({ carried, done }) => !carried && !done) ?? mission.anchor;
      stepMission(mission, { deltaMs: 16, x: next.x, y: next.y, dashing: false, wasHit: false, enemies: [] });
    }
    assert.equal(mission.outcome, "DONE", cargo);
  }
});

test("ES-21D thrown, each kind goes off, and a boss only feels the floor of it", () => {
  for (const kind of CARGO_KINDS) {
    const near = foe(80), away = foe(900), boss = { ...foe(40), isBoss: true, maxHealth: 5_000 };
    const step = burstCargo(createCargoHold(), kind, { x: 0, y: 0 }, [near, away, boss]);
    assert.ok(step.impacts.some((hit) => hit.foe === near && hit.damage > 25));
    assert.ok(!step.impacts.some((hit) => hit.foe === away));
    assert.equal(step.impacts.find((hit) => hit.foe === boss)?.damage, 18);
  }
});

test("ES-21D each kind is explained once", () => {
  const hold = createCargoHold();
  tellCargo(hold, "VOID");
  assert.equal(hold.notice?.kind, "VOID");
  hold.notice = null;
  tellCargo(hold, "VOID");
  assert.equal(hold.notice, null);
});
