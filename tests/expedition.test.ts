import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CAMP_STOP, canDefend, canReturn, chooseNode, closesStop, createExpedition, createExpeditionMap, defenceCost,
  defendWorld, doomedNode, EXPEDITION_STOPS, hoardOf, HUNGER_HEALTH, hungerHealth, missionOfSector, nodeAt,
  reachableNodes, SECTORS_PER_STOP, settleExpedition, stopOfSector, unloadStop,
} from "../src/game/expedition";

const travel = (seed: number, stops: number, missions = true) => {
  const trip = createExpedition(seed);
  for (let stop = 1; stop <= stops; stop += 1) {
    assert.ok(chooseNode(trip, reachableNodes(trip)[0].lane));
    if (stop < stops || stop < EXPEDITION_STOPS) unloadStop(trip, missions);
  }
  return trip;
};

test("the same seed draws the same map, and every map can be finished", () => {
  assert.deepEqual(createExpeditionMap(77), createExpeditionMap(77));
  assert.notDeepEqual(createExpeditionMap(77), createExpeditionMap(78));
  for (let seed = 0; seed < 400; seed += 1) {
    const map = createExpeditionMap(seed);
    assert.equal(map.length, EXPEDITION_STOPS);
    assert.deepEqual(map.map((nodes) => nodes.length), [3, 3, 3, 3, 1]);
    for (const nodes of map.slice(0, -1)) {
      const next = map[nodes[0].stop];
      const reached = new Set(nodes.flatMap((node) => node.links));
      assert.equal(reached.size, next.length, "no stop is out of reach");
      for (const node of nodes) assert.ok(node.links.length > 0 && node.cargo > 0);
      // Three ways that really differ: three worlds, one of them quiet.
      assert.equal(new Set(nodes.map((node) => node.world)).size, 3);
      assert.ok(nodes.some((node) => node.route === "CALM"));
      assert.equal(new Set(nodes.map((node) => node.mission)).size, 3);
    }
    assert.ok(map[4][0].boss);
  }
});

test("a risky way always carries more than the quiet way of the same stop", () => {
  for (let seed = 0; seed < 100; seed += 1) {
    for (const nodes of createExpeditionMap(seed).slice(0, -1)) {
      const calm = nodes.find((node) => node.route === "CALM");
      for (const node of nodes) if (node.route !== "CALM") assert.ok(node.cargo > (calm?.cargo ?? 0));
    }
  }
});

test("only linked stops can be chosen, one at a time", () => {
  const trip = createExpedition(5);
  assert.equal(reachableNodes(trip).length, 3);
  assert.ok(chooseNode(trip, 0));
  assert.equal(chooseNode(trip, 0), null, "already travelling");
  assert.equal(reachableNodes(trip).length, 0);
  unloadStop(trip, false);
  const gone = trip.eaten.map((node) => node.lane);
  assert.deepEqual(reachableNodes(trip).map((node) => node.lane), [0, 1].filter((lane) => !gone.includes(lane)));
  assert.equal(chooseNode(trip, 2), null, "two lanes away");
});

test("the first sector of a stop is a clean fight and the second asks for its mission", () => {
  const trip = travel(9, 5);
  for (let sector = 1; sector <= EXPEDITION_STOPS * SECTORS_PER_STOP; sector += 1) {
    const node = nodeAt(trip, stopOfSector(sector));
    assert.ok(node);
    const expected = sector === 10 ? null : sector === 9 ? "ZONES" : closesStop(sector) ? node.mission : null;
    assert.equal(missionOfSector(trip, sector), expected, `sector ${sector}`);
  }
});

test("a mission fills the hold better, and the same stop never pays twice", () => {
  const done = travel(12, 1, true), missed = travel(12, 1, false);
  assert.equal(done.cargo, Math.round(missed.cargo * 1.5));
  const before = done.cargo;
  assert.equal(unloadStop(done, true), 0);
  assert.equal(done.cargo, before);
});

test("the camp secures half, and the way home opens there and never before", () => {
  const trip = createExpedition(31);
  for (let stop = 1; stop <= 4; stop += 1) {
    assert.equal(canReturn(trip), stop > CAMP_STOP);
    chooseNode(trip, reachableNodes(trip)[0].lane);
    const carried = trip.cargo + (nodeAt(trip, stop)?.cargo ?? 0);
    const safe = unloadStop(trip, false);
    assert.equal(safe, stop === CAMP_STOP ? Math.round(carried * 0.5) : 0);
    assert.equal(trip.cargo + trip.secured, stop <= CAMP_STOP ? carried : carried + trip.secured);
  }
});

test("going home pays everything, falling a fifth, and the boss one and a half", () => {
  const home = travel(44, 4), lost = travel(44, 4), won = travel(44, 4);
  const { cargo, secured } = home;
  assert.equal(settleExpedition(home, "RETURNED"), cargo);
  assert.equal(home.secured, secured + cargo);
  chooseNode(lost, 0);
  assert.equal(settleExpedition(lost, "LOST"), Math.round(cargo * 0.2));
  assert.ok(lost.secured > 0 && lost.secured < home.secured, "the camp is never lost");
  const boss = chooseNode(won, 0);
  assert.ok(boss?.boss);
  assert.equal(settleExpedition(won, "COMPLETE"), Math.round((cargo + boss.cargo + hoardOf(won)) * 1.5));
  assert.equal(settleExpedition(won, "COMPLETE"), 0, "a trip is paid once");
  assert.ok(won.secured > home.secured * 1.5, "risk is worth it");
});

test("the Devourer eats what the map said, one world per jump, and never closes the way", () => {
  for (let seed = 0; seed < 10_000; seed += 1) {
    const trip = createExpedition(seed);
    for (let stop = 1; stop <= EXPEDITION_STOPS; stop += 1) {
      const open = reachableNodes(trip), doomed = doomedNode(trip);
      assert.ok(open.length > 0, `seed ${seed} stop ${stop}`);
      assert.equal(doomed === null, stop + 1 >= EXPEDITION_STOPS);
      if (doomed) assert.equal(doomed.stop, stop + 1, "it is announced a whole stop before");
      chooseNode(trip, open[(seed >> stop) % open.length].lane);
      if (doomed) assert.equal(trip.eaten.at(-1), doomed);
      if (stop < EXPEDITION_STOPS) unloadStop(trip, false);
    }
    assert.equal(trip.eaten.length, 3);
  }
});

test("cargo thrown overboard saves that world and only that one", () => {
  const trip = createExpedition(44);
  assert.equal(canDefend(trip), false, "an empty hold buys nothing");
  assert.equal(defendWorld(trip), 0);
  chooseNode(trip, reachableNodes(trip)[0].lane);
  unloadStop(trip, true);
  const doomed = doomedNode(trip), before = trip.cargo, cost = defenceCost(trip);
  assert.ok(doomed && canDefend(trip) && cost >= 20 && cost <= before);
  assert.equal(defendWorld(trip), cost);
  assert.equal(trip.cargo, before - cost);
  assert.equal(doomedNode(trip), null);
  assert.equal(defendWorld(trip), 0, "paid once");
  chooseNode(trip, reachableNodes(trip)[0].lane);
  assert.ok(!trip.eaten.includes(doomed));
  assert.equal(trip.eaten.length, 1, "the first world was already gone");
  unloadStop(trip, false);
  assert.ok(doomedNode(trip), "he comes back for the next stop");
});

test("what he ate makes the last boss harder and richer, and only the last boss", () => {
  const fed = createExpedition(9), kept = createExpedition(9);
  for (let stop = 1; stop < EXPEDITION_STOPS; stop += 1) {
    for (const trip of [fed, kept]) {
      if (trip === kept) { trip.cargo += 1_000; defendWorld(trip); }
      chooseNode(trip, reachableNodes(trip)[0].lane);
      assert.equal(hungerHealth(trip), 1);
      unloadStop(trip, false);
    }
  }
  chooseNode(fed, 0); chooseNode(kept, 0);
  assert.ok(Math.abs(hungerHealth(fed) - (1 + 3 * HUNGER_HEALTH)) < 1e-9);
  assert.equal(hungerHealth(kept), 1);
  assert.equal(hungerHealth(null), 1);
  assert.ok(hoardOf(fed) > 60);
  assert.equal(hoardOf(kept), 0);
});

test("the engine applies what the map promises and leaves the other modes alone", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /arriveInWorld\(node\.world, /);
  assert.match(engine, /routeRef\.current = \{ kind: node\.route, sector: currentWaveRef\.current, hordeMs: 0 \}/);
  assert.match(engine, /expeditionRef\.current \? missionOfSector\(expeditionRef\.current, sector\)/);
  assert.match(engine, /expeditionRef\.current = expedition\s*(?:\/\/[^\n]*\s*)?\? dailyRef\.current \? createExpedition\(dailyRef\.current\.seed\)\s*: createExpedition\([\s\S]{0,160}\) : null;/);
  assert.match(engine, /raidProfile\?\.healthMultiplier[\s\S]{0,200}hungerHealth\(expeditionRef\.current\)/);
  // Camp credits reach the disk immediately: closing the app cannot lose them.
  assert.match(engine, /const bankCargo = [\s\S]{0,400}updateStatsAndSave\(\{ \.\.\.loadGameStats\(\), totalNanoCredits/);
});
