import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  canPlan, createDuo, DUO_ANNOUNCE_MS, DUO_ORDER, DUO_PLANS, DUO_REST_MS, projectDuoOmens, ramHolder, stepDuo, type DuoInput,
  type DuoPlanId, type DuoState,
} from "../src/game/duoPlans";
import { EnemyType, type Enemy } from "../src/game/types";

const foe = (id: string, x: number, y: number, over: Partial<Enemy> = {}): Enemy => ({
  id, type: EnemyType.CRAWLER, x, y, vx: 0, vy: 0, size: 14, health: 60, maxHealth: 60, speed: 1, isDead: false, isBoss: false,
  shootCooldown: 100, flashTicks: 0, color: "#fff", ...over,
} as Enemy);
const input = (enemies: Enemy[], over: Partial<DuoInput> = {}): DuoInput => ({
  deltaMs: 16, open: true, sector: 5, pilot: { x: 800, y: 480, dashing: false }, enemies, isBusy: () => false, ...over,
});
/** A state that will open with the plan asked for. */
const opened = (id: DuoPlanId, enemies = [foe("a", 620, 480, { maxHealth: 90, health: 90 }), foe("b", 620, 560)]) => {
  const state: DuoState = { ...createDuo(), restMs: 0, given: DUO_ORDER.indexOf(id) };
  const step = stepDuo(state, input(enemies, { sector: 5 }));
  assert.equal(step.started?.id, id);
  return { state, enemies, holder: state.plan!.holder, partner: state.plan!.partner };
};

test("ES-22A there are five plans, each with its name, and all of them come up", () => {
  assert.equal(new Set(DUO_ORDER).size, 5);
  const seen = new Set<string>();
  const state = createDuo(), enemies = [foe("a", 640, 480), foe("b", 640, 560)];
  for (let ms = 0; ms < 90_000; ms += 16) {
    const { started } = stepDuo(state, input(enemies));
    if (started) seen.add(started.id);
    // Between plans they come back to the pilot, as the wave would bring them.
    if (!state.plan) enemies.forEach((enemy, index) => Object.assign(enemy, { x: 640, y: 480 + index * 80 }));
  }
  assert.equal(seen.size, 5);
  for (const id of DUO_ORDER) assert.ok(DUO_PLANS[id].name.es && DUO_PLANS[id].name.en);
});

test("ES-22A hurting the holder ends the plan in that same step, well under a second", () => {
  for (const id of DUO_ORDER) {
    const { state, enemies, holder, partner } = opened(id);
    for (let ms = 0; ms < DUO_ANNOUNCE_MS + 400; ms += 16) stepDuo(state, input(enemies));
    holder.health -= holder.maxHealth * 0.45;
    const step = stepDuo(state, input(enemies));
    assert.equal(step.brokenAt?.id, id);
    assert.equal(state.plan, null);
    assert.equal(state.dazed.length, 2);
    const { x, y } = partner;
    for (let ms = 0; ms < 1_300; ms += 16) stepDuo(state, input(enemies));
    assert.deepEqual([partner.x, partner.y], [x, y], "dazed, it does not move");
    for (let ms = 0; ms < 300; ms += 16) stepDuo(state, input(enemies));
    assert.equal(partner.duoRole, undefined);
    assert.equal(projectDuoOmens(state).length, 0);
  }
});

test("ES-22A the Dash through the holder breaks it too, through the partner it does not", () => {
  const ram = (who: "holder" | "partner") => {
    const set = opened("BULWARK");
    const { x, y } = set[who];
    return stepDuo(set.state, input(set.enemies, { pilot: { x, y, dashing: true } })).brokenAt;
  };
  assert.ok(ram("holder"));
  const far = opened("BULWARK", [foe("a", 560, 300, { maxHealth: 90, health: 90 }), foe("b", 620, 580)]);
  assert.equal(stepDuo(far.state, input(far.enemies, { pilot: { x: 620, y: 580, dashing: true } })).brokenAt, null);
  // The Dash throws aside whoever it crosses, so the engine says who it was before they are far apart.
  const thrown = opened("BULWARK");
  ramHolder(thrown.state, thrown.partner);
  assert.equal(stepDuo(thrown.state, input(thrown.enemies)).brokenAt, null);
  ramHolder(thrown.state, thrown.holder);
  thrown.holder.x += 300;
  assert.ok(stepDuo(thrown.state, input(thrown.enemies)).brokenAt);
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine.slice(engine.indexOf("const shoveWithDash"), engine.indexOf("const strikeWithCrossfire")), /ramHolder\(duoRef\.current, enemy\)/);
});

test("ES-22A every charge is announced on a fixed line at least 600 ms before it leaves", () => {
  for (const id of ["AMBUSH", "SLING"] as const) {
    const { state, enemies, partner } = opened(id);
    let warned = 0, line = "";
    for (let ms = 0; ms < 6_000 && state.plan; ms += 16) {
      const angle = ms * 0.002;
      stepDuo(state, input(enemies, { pilot: { x: 800 + Math.cos(angle) * 60, y: 480 + Math.sin(angle) * 60, dashing: false } }));
      const [lane] = projectDuoOmens(state);
      if (!lane) continue;
      const now = `${lane.x.toFixed(2)},${lane.y.toFixed(2)},${lane.angle.toFixed(4)}`;
      if (line) assert.equal(now, line, "the aim never corrects itself");
      line = now;
      if (!lane.active) warned += 16;
    }
    assert.ok(warned >= 600, `${id}: ${warned} ms`);
    assert.ok(partner.x > 20 && partner.x < 1_580 && partner.y > 20 && partner.y < 940);
  }
});

test("ES-22A the net only bites once it is lit, and never through a Dash", () => {
  const bites = (dashing: boolean) => {
    const { state, enemies } = opened("NET");
    let first = -1, count = 0;
    for (let ms = 0; ms < 6_000 && state.plan; ms += 16) {
      // The holder is never rammed: the pilot stays where the net has to pass.
      if (stepDuo(state, input(enemies, { pilot: { x: 800, y: 480, dashing } })).bite) { count += 1; if (first < 0) first = ms; }
    }
    return { first, count };
  };
  const still = bites(false);
  assert.ok(still.count >= 1 && still.first > DUO_ANNOUNCE_MS + 1_100, JSON.stringify(still));
  assert.equal(bites(true).count, 0);
});

test("ES-22A the strength is lent: once over, nobody keeps it", () => {
  for (const hurt of [true, false]) {
    const { state, enemies, holder, partner } = opened("OVERLOAD");
    assert.ok(holder.maxHealth > 90 && partner.maxHealth > 60);
    if (hurt) holder.health *= 0.5;
    for (let ms = 0; ms < 8_000 && state.plan; ms += 16) stepDuo(state, input(enemies));
    assert.equal(holder.maxHealth, 90);
    assert.equal(partner.maxHealth, 60);
    assert.ok(holder.health <= 90 && partner.health <= 60);
  }
});

test("ES-22A one plan at a time, with a rest between them and none out of a wave", () => {
  const enemies = Array.from({ length: 12 }, (_, index) => foe(`f${index}`, 600 + index * 12, 420 + (index % 4) * 40));
  const state = createDuo();
  let running = 0, lastEnd = -Infinity, before = false;
  for (let ms = 0; ms < 60_000; ms += 16) {
    const step = stepDuo(state, input(enemies));
    if (step.started) { running += 1; assert.ok(ms - lastEnd >= DUO_REST_MS - 40); }
    if (before && !state.plan) lastEnd = ms;
    before = Boolean(state.plan);
    assert.ok(enemies.filter(({ duoRole }) => duoRole).length <= 4);
  }
  assert.ok(running >= 4);
  stepDuo(state, input(enemies, { open: false }));
  assert.equal(state.plan, null);
  assert.equal(stepDuo({ ...createDuo(), restMs: 0 }, input(enemies, { open: false })).started, null);
});

test("ES-22A bosses, raiders and whoever is already attacking stay out", () => {
  assert.equal(canPlan(foe("x", 0, 0, { isBoss: true })), false);
  assert.equal(canPlan(foe("x", 0, 0, { type: EnemyType.ENERGY_THIEF })), false);
  const state = { ...createDuo(), restMs: 0 };
  assert.equal(stepDuo(state, input([foe("a", 640, 480), foe("b", 640, 540)], { isBusy: () => true })).started, null);
});
