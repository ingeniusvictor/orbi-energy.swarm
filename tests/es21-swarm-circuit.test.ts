import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BattleTactics } from "../src/components/command/BattleTactics";
import { findEnergyReaction } from "../src/game/energyReactions";
import {
  chargeAll, contactsOf, createCircuit, MAX_WIRES, planCircuit, stepCircuit, syncCircuit, takeCharge,
  WIRE_CHARGE_MS, WIRE_GROW_MS, WIRES_PER_ORBI, type CircuitMember,
} from "../src/game/swarmCircuit";
import { calculateSwarmOffset } from "../src/game/formations";
import { FormationType, type OrbiEnergyId } from "../src/game/types";

const FORMATIONS = Object.values(FormationType);
const NINE: OrbiEnergyId[] = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM"];
const shuffled = (seed: number) => {
  const crew = [...NINE];
  let state = seed;
  for (let i = crew.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    const j = (state >>> 8) % (i + 1);
    [crew[i], crew[j]] = [crew[j], crew[i]];
  }
  return crew;
};
const seated = (crew: OrbiEnergyId[], formation: FormationType): CircuitMember[] => crew.map((energyId, index) =>
  ({ id: `o${index}`, energyId, ...calculateSwarmOffset(formation, index, crew.length, 0, 0) }));
const names = (crew: OrbiEnergyId[], formation: FormationType) =>
  planCircuit(crew, formation).map(({ reaction }) => reaction.id).sort().join();

test("ES-21B the same nine ORBI connect differently in the six formations", () => {
  assert.equal(new Set(FORMATIONS.map((formation) => names(NINE, formation))).size, 6);
  let different = 0;
  for (let seed = 1; seed <= 500; seed += 1) {
    if (new Set(FORMATIONS.map((formation) => names(shuffled(seed), formation))).size === 6) different += 1;
  }
  assert.ok(different >= 450, `${different} of 500 crews`);
});

test("ES-21B every wire is a real reaction between two different ORBI, and nobody has three", () => {
  for (const formation of FORMATIONS) {
    for (let total = 0; total <= 48; total += 1) {
      for (const [from, to] of contactsOf(formation, total)) assert.ok(from >= 0 && from < to && to < total);
      const crew = Array.from({ length: total }, (_, index) => NINE[(index * 7 + total) % 9]);
      const plan = planCircuit(crew, formation), sides = new Map<number, number>();
      assert.ok(plan.length <= MAX_WIRES);
      assert.equal(new Set(plan.map(({ reaction }) => reaction.id)).size, plan.length);
      for (const { from, to, reaction } of plan) {
        assert.equal(findEnergyReaction(crew[from], crew[to]), reaction);
        for (const end of [from, to]) sides.set(end, (sides.get(end) ?? 0) + 1);
      }
      assert.ok(Math.max(0, ...sides.values()) <= WIRES_PER_ORBI);
    }
  }
});

test("ES-21B a new formation rewires at once and is alive before 0.3 s", () => {
  const state = createCircuit();
  assert.equal(syncCircuit(state, seated(NINE, FormationType.LINE), FormationType.LINE), true);
  assert.equal(syncCircuit(state, seated(NINE, FormationType.LINE), FormationType.LINE), false);
  const before = state.wires.map(({ a, b }) => a + b).join();
  const next = seated(NINE, FormationType.SHIELD);
  assert.equal(syncCircuit(state, next, FormationType.SHIELD), true);
  assert.notEqual(state.wires.map(({ a, b }) => a + b).join(), before);
  assert.ok(WIRE_GROW_MS < 300);
  for (let ms = 0; ms < 300; ms += 16) stepCircuit(state, next, 16);
  assert.ok(state.wires.every(({ charge }) => charge > 0));
});

test("ES-21B a full wire loads one shot with the energy of the neighbour, then starts again", () => {
  const members = seated(NINE, FormationType.LINE), state = createCircuit();
  syncCircuit(state, members, FormationType.LINE);
  const wire = state.wires[0], own = members.find(({ id }) => id === wire.a)!.energyId!;
  assert.equal(takeCharge(state, wire.a, own), null);
  for (let ms = 0; ms < WIRE_CHARGE_MS + WIRE_GROW_MS + 32; ms += 16) stepCircuit(state, members, 16);
  const other = takeCharge(state, wire.a, own)!;
  assert.equal(findEnergyReaction(own, other), wire.reaction);
  assert.equal(wire.charge, 0);
  assert.equal(state.fired, 1);
});

test("ES-21B far apart they stop touching, and a Perfect Shift closes every contact", () => {
  const members = seated(NINE, FormationType.LINE), state = createCircuit();
  syncCircuit(state, members, FormationType.LINE);
  chargeAll(state);
  assert.ok(state.wires.every(({ charge }) => charge === 1));
  const wire = state.wires[0], end = members.find(({ id }) => id === wire.a)!;
  end.x += 900;
  stepCircuit(state, members, 16);
  assert.equal(wire.touching, false);
  assert.equal(takeCharge(state, wire.a, end.energyId), null);
  end.x -= 900;
  stepCircuit(state, members, 16);
  assert.notEqual(takeCharge(state, wire.a, end.energyId), null);
});

test("ES-21B a wire that survives a new recruit keeps its charge", () => {
  const members = seated(NINE.slice(0, 5), FormationType.LINE), state = createCircuit();
  syncCircuit(state, members, FormationType.LINE);
  chargeAll(state);
  const kept = state.wires[0];
  syncCircuit(state, [...members, { id: "new", energyId: "GAIA", x: 0, y: 0 }], FormationType.LINE);
  const same = state.wires.find(({ a, b }) => a === kept.a && b === kept.b);
  if (same) assert.equal(same.charge, 1);
  assert.ok(state.wires.every(({ a, b }) => a !== "new" && b !== "new"));
});

test("ES-21B the tactics panel draws any crew, GAIA and young ORBI included", () => {
  const crew = [...NINE, "GAIA", undefined] as (OrbiEnergyId | undefined)[];
  for (const language of ["es", "en"] as const) {
    const html = renderToStaticMarkup(createElement(BattleTactics, {
      language, active: FormationType.LINE, onFormation: () => {}, upgrades: {},
      place: { title: "Sector 4", advice: "" }, crew,
    }));
    assert.match(html, language === "es" ? /Conecta: / : /Connects: /);
    assert.doesNotMatch(html, /NaN|undefined/);
  }
});
