import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BREAK_HEALTH, createBossBreakState, stepBossBreakage, woundMask } from "../src/game/bossBreakage";
import { chooseNode, createExpedition, doomedNode, EXPEDITION_STOPS, prowlsAt, quarryWaits, reachableNodes, unloadStop } from "../src/game/expedition";
import {
  createMeeting, createQuarry, fellQuarry, fleesAt, HUNT_MS, HUNT_STOPS, huntLine, keepWounds, loadHunt, lostPieces, MEETING_POWER, parseHunt,
  PIECES, quarryHealth, quarryPace, quarryPower, stepMeeting, type Quarry,
} from "../src/game/theHunt";
import { EnemyType, type Enemy } from "../src/game/types";

const shelf = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (key: string) => shelf.get(key) ?? null, setItem: (key: string, value: string) => { shelf.set(key, value); },
} });
const bossOf = (quarry: Quarry, id: string): Enemy => ({
  id, type: EnemyType.BOSS_OMEGA, x: 800, y: 200, vx: 0, vy: 0, health: 1_000 * quarryHealth(quarry.broken), maxHealth: 1_000, speed: 0, size: 90,
  color: "#ffffff", shootCooldown: 0, pulseCooldown: 0, contactDamageCooldown: 0, isDead: false, isBoss: true, flashTicks: 0, bornBroken: quarry.broken,
} as Enemy);
/** One meeting with a pilot who takes `share` of its whole health every second. */
const meet = (quarry: Quarry, stop: number, share: number) => {
  const boss = bossOf(quarry, `b${stop}`), pieces = createBossBreakState(), meeting = createMeeting(stop, quarry);
  let fled = false;
  while (!fled) {
    boss.health = Math.max(boss.health - share * 1_000 * 0.05, 1_000 * fleesAt(meeting.before));
    stepBossBreakage(pieces, boss, 0, null, 50);
    assert.ok((boss.brokenPlates ?? 0) >= quarry.broken, "nothing grows back");
    quarry.broken = boss.brokenPlates ?? 0;
    fled = stepMeeting(meeting, boss.health / boss.maxHealth, true, 50);
    assert.ok(boss.health > 0);
  }
  return meeting;
};

test("ES-23C the boss of the trip prowls one world of two stops, never the one about to be eaten", () => {
  for (let seed = 0; seed < 400; seed += 1) {
    const trip = createExpedition(seed);
    assert.equal(trip.quarry.world, trip.map[EXPEDITION_STOPS - 1][0].world);
    const prowled = trip.map.flat().filter((node) => prowlsAt(trip, node));
    assert.deepEqual(prowled.map(({ stop }) => stop), [...HUNT_STOPS]);
    for (let stop = 1; stop < EXPEDITION_STOPS - 1; stop += 1) {
      assert.ok(chooseNode(trip, reachableNodes(trip)[0].lane));
      const doomed = doomedNode(trip);
      assert.ok(!doomed || !prowlsAt(trip, doomed), "nobody is sent to a world that will not be there");
      unloadStop(trip, false);
    }
  }
});

test("ES-23C it shows itself when the stop closes, once, and not when it has nothing left to lose", () => {
  let met = 0;
  for (let seed = 0; seed < 200; seed += 1) {
    const trip = createExpedition(seed);
    chooseNode(trip, reachableNodes(trip)[0].lane);
    unloadStop(trip, false);
    const wanted = reachableNodes(trip).find((node) => prowlsAt(trip, node));
    if (!wanted) continue;
    chooseNode(trip, wanted.lane);
    assert.equal(quarryWaits(trip, 3), false);
    assert.equal(quarryWaits(trip, 4), true);
    const cornered = { ...trip, quarry: { ...trip.quarry, broken: PIECES } };
    assert.equal(quarryWaits(cornered, 4), false);
    trip.met.push(createMeeting(2, trip.quarry));
    assert.equal(quarryWaits(trip, 4), false);
    met += 1;
  }
  assert.ok(met > 60, `${met} of 200 roads cross it`);
});

test("ES-23C what broke stays broken in the three meetings and after closing the game", () => {
  shelf.clear();
  const first = createExpedition(12, loadHunt().quarry);
  const early = meet(first.quarry, 2, 0.03);
  assert.equal(first.quarry.broken, 2);
  assert.ok(early.ageMs < HUNT_MS);
  keepWounds(first.quarry);
  // The game is closed here. Another day, another map: the same one, with the same holes.
  const second = createExpedition(99, loadHunt().quarry);
  assert.equal(second.quarry.name, first.quarry.name);
  assert.equal(second.quarry.broken, 2);
  assert.equal(second.map[EXPEDITION_STOPS - 1][0].world, first.quarry.world, "the chart ends in its den");
  meet(second.quarry, 4, 0.03);
  assert.equal(second.quarry.broken, 3);
  keepWounds(second.quarry);
  const last = bossOf(loadHunt().quarry as Quarry, "final"), pieces = createBossBreakState();
  stepBossBreakage(pieces, last, 0, null, 16);
  assert.equal(last.brokenPlates, 3);
  assert.equal(pieces.chunks.length, 0, "an old wound does not tear off again");
  assert.ok(last.health < last.maxHealth * 0.56);
  const book = fellQuarry(second.quarry, "2026-12-25");
  assert.deepEqual(loadHunt(), book);
  assert.equal(book.quarry, null);
  assert.deepEqual(book.trophies.map(({ name }) => name), [first.quarry.name]);
  for (let seed = 0; seed < 40; seed += 1) assert.notEqual(createExpedition(seed, null, [first.quarry.name]).quarry.name, first.quarry.name);
});

test("ES-23C every meeting can tear the next piece, none can kill it, and a slow pilot sees it leave", () => {
  for (let broken = 0; broken <= PIECES; broken += 1) {
    assert.ok(fleesAt(broken) > 0 && fleesAt(broken) < quarryHealth(broken));
    if (broken < PIECES) assert.ok(fleesAt(broken) <= BREAK_HEALTH[broken], "the next piece is within reach");
    if (broken > 0) assert.ok(quarryHealth(broken) < quarryHealth(broken - 1) && quarryPower(broken) < quarryPower(broken - 1) && quarryPace(broken) < quarryPace(broken - 1));
  }
  assert.ok(MEETING_POWER[2] < MEETING_POWER[4] && MEETING_POWER[4] < 1);
  const quarry = createQuarry(4, "FERRUM_INDUSTRIAL" as Quarry["world"]);
  const slow = meet(quarry, 2, 0.001);
  assert.ok(slow.ageMs >= HUNT_MS && quarry.broken === 0);
  const waiting = createMeeting(2, quarry);
  assert.equal(stepMeeting(waiting, 0.1, false, 16), false, "its entrance does not count");
});

test("ES-23C a damaged save never stops an expedition", () => {
  const empty = { quarry: null, trophies: [] };
  for (const raw of [null, "", "{", "7", "null", '{"quarry":{"name":"X","world":"PYRA"}}', '{"trophies":[null,{"name":4}]}']) assert.deepEqual(parseHunt(raw), empty);
  const world = createExpedition(1).quarry.world;
  assert.deepEqual(parseHunt(JSON.stringify({ quarry: { name: "KHAROS", world, broken: 99, escapes: -4 }, trophies: [] })).quarry, { name: "KHAROS", world, broken: PIECES, escapes: 0 });
});

test("ES-23C words in both languages and the same holes in the portrait", () => {
  assert.equal(lostPieces(0, "es"), null);
  assert.equal(lostPieces(1, "es"), "una pieza menos");
  assert.equal(lostPieces(2, "en"), "missing 2 pieces");
  const world = createExpedition(1).quarry.world;
  assert.equal(huntLine({ quarry: { name: "NIXAR", world, broken: 2, escapes: 1 }, trophies: [] }, "es"), "NIXAR se te escapó con 2 piezas menos y te espera.");
  assert.equal(huntLine({ quarry: null, trophies: ["A", "B", "C", "D"].map((name) => ({ name, world, day: "" })) }, "es"), "Tus trofeos: D, C, B y 1 más.");
  assert.equal(huntLine({ quarry: null, trophies: [] }, "en"), null);
  assert.equal((woundMask(2).match(/transparent \d+deg/g) ?? []).length, 2);
});

test("ES-23C the engine keeps one combat: a meeting is its own boss, spared before falling", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /if \(enemy\.fleesAt !== undefined\) enemy\.health = Math\.max\(enemy\.health, enemy\.fleesAt\);/);
  assert.match(engine, /if \(waveComplete && expeditionRef\.current && quarryWaits\(expeditionRef\.current, currentWaveRef\.current\)\)/);
  assert.match(engine, /woundQuarry\(boss\?\.brokenPlates \?\? 0\);/);
  assert.match(engine, /if \(!isRematch && !meeting\) \{\s*bossSessionStartTimeRef/, "a meeting is not an attempt at the boss");
  assert.match(engine, /dailyRef\.current \? createExpedition\(dailyRef\.current\.seed\)/, "today's universe is the same for everyone");
  assert.equal((engine.match(/if \(!dailyRef\.current\) keepWounds\(quarry\);/g) ?? []).length, 2);
});
