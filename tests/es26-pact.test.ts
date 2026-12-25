import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { NEXUS_ENERGIES } from "../src/game/nexus";
import {
  breakPact, createPact, isPacted, offerPact, OFFER_HOLD_MS, PACT_CREW, PACT_MS, PACT_REST_MS, pactCrew, PACTS, sealPact, stepPact,
  type PactFoe, type PactId, type PactMember, type PactScene,
} from "../src/game/orbiPact";
import type { OrbiEnergyId } from "../src/game/types";

interface Orbi extends PactMember { xp: number; affinity: string; matchingCoresAtLevel: number }
const crew = (levels = 3): Orbi[] => NEXUS_ENERGIES.map((energyId, index) => ({
  id: `m${index}`, energyId: energyId as OrbiEnergyId, level: Math.min(8, levels + index % 3), xp: 11 + index, affinity: `a${index}`, matchingCoresAtLevel: index % 4, x: 300 + index * 9, y: 240 }));
const scene = (over: Partial<PactScene> = {}): PactScene => ({ sector: 4, fighting: true, boss: false, foes: 8, shots: 3, shieldShare: 1, ...over });
const foe = (id: string, x: number, y: number, over: Partial<PactFoe> = {}): PactFoe => ({ id, x, y, size: 12, health: 100, maxHealth: 100, isDead: false, isBoss: false, ...over });
const pilot = { x: 400, y: 240 };
/** Asks for a given pact, whatever the scene would have offered. */
const seal = (id: PactId, members = crew()) => {
  const state = createPact<Orbi>();
  state.offer = id;
  const hero = sealPact(state, members, pilot);
  assert.ok(hero);
  return { state, hero, members };
};

test("six pairs of two different energies, and nobody is left without somebody to join", () => {
  assert.equal(PACTS.length, 6);
  for (const { pair, name, does } of PACTS) {
    assert.notEqual(pair[0], pair[1]);
    assert.ok(name.es !== name.en && does.es !== does.en && does.es.length < 60);
  }
  assert.equal(new Set(PACTS.map(({ pair }) => [...pair].sort().join())).size, 6);
  assert.deepEqual([...new Set(PACTS.flatMap(({ pair }) => pair))].sort(), [...NEXUS_ENERGIES].sort());
});

test("after twenty seconds both come back with the same affinity, level and experience", () => {
  for (const { id } of PACTS) {
    const members = crew(), before = structuredClone(members), { state, hero } = seal(id, members);
    let done = null, ms = 0;
    while (!done && ms < 40_000) {
      done = stepPact(state, { deltaMs: 1_000 / 60, pilot: { x: 400 + Math.sin(ms / 700) * 90, y: 240 }, foes: [foe("a", 520, 300), foe("b", 260, 180), foe("c", 420, 90)], shots: [] }).done;
      ms += 1_000 / 60;
    }
    assert.ok(done && Math.abs(ms - PACT_MS) < 40, `${id} lasted ${ms}`);
    for (const member of done.crew) {
      const was = before.find((one) => one.id === member.id)!;
      const { level, xp, affinity, energyId, matchingCoresAtLevel } = member;
      assert.deepEqual({ level, xp, affinity, energyId, matchingCoresAtLevel }, { level: was.level, xp: was.xp, affinity: was.affinity, energyId: was.energyId, matchingCoresAtLevel: was.matchingCoresAtLevel });
      assert.ok(members.includes(member), "it is the same ORBI, not a copy");
    }
    assert.equal(done, hero);
    assert.equal(state.hero, null);
    assert.equal(state.restMs, PACT_REST_MS);
  }
});

test("a pact needs both energies, a fight and somebody left with ENERGY", () => {
  const all = crew(), offer = (members: Orbi[], over: Partial<PactScene> = {}) => offerPact(createPact(), members, scene(over), 16);
  assert.ok(offer(all));
  assert.equal(offer(all, { fighting: false }), null);
  assert.equal(offer(all, { sector: 1 }), null);
  assert.equal(offer(all, { foes: 0 }), null);
  assert.equal(offer(all.slice(0, PACT_CREW + 1)), null);
  const noPair = Array.from({ length: 9 }, (_, index) => ({ ...all[0], id: `f${index}` }));
  assert.equal(offer(noPair), null);
  const state = createPact<Orbi>();
  offerPact(state, all, scene(), 16);
  assert.ok(sealPact(state, all, pilot));
  assert.equal(offerPact(state, all, scene(), 16), null, "one at a time");
  breakPact(state);
  assert.equal(offerPact(state, all, scene(), 16), null, "and then they rest");
});

test("the offer answers to what is happening, always the same way, and does not dance under the finger", () => {
  const all = crew(), pick = (over: Partial<PactScene>) => offerPact(createPact(), all, scene(over), 16);
  assert.equal(pick({ shieldShare: 0.2 }), "WORLD");
  assert.equal(pick({ shots: 20 }), "STAR");
  assert.equal(pick({ boss: true, foes: 1 }), "METEOR");
  assert.equal(pick({ foes: 14 }), "COMET");
  assert.equal(pick({ foes: 14 }), pick({ foes: 14 }));
  const state = createPact<Orbi>(), first = offerPact(state, all, scene({ foes: 14 }), 16);
  assert.equal(offerPact(state, all, scene({ shieldShare: 0.1 }), 1_000), first);
  assert.equal(offerPact(state, all, scene({ shieldShare: 0.1 }), OFFER_HOLD_MS), "WORLD");
  // Asked again and again, everyone gets a turn.
  const turns = createPact<Orbi>(), seen = new Set<PactId>();
  for (let time = 0; time < 12; time += 1) {
    turns.restMs = 0;
    seen.add(offerPact(turns, all, scene({ foes: 7 }), 16)!);
    sealPact(turns, all, pilot);
    breakPact(turns);
  }
  assert.equal(seen.size, 6);
});

test("the strongest of each energy goes, and what arrives for them waits", () => {
  const members = [...crew(2), { ...crew(2)[0], id: "old", level: 7 }];
  const [first] = pactCrew("STAR", members)!;
  assert.equal(first.id, "old");
  const { state } = seal("STAR", members);
  assert.ok(isPacted(state, "FOTON") && isPacted(state, "H2NOVA") && !isPacted(state, "HYDRO"));
});

const run = (id: PactId, foes: PactFoe[], shots: { x: number; y: number; fromPlayer: boolean; life: number }[] = [], seconds = 8) => {
  const { state } = seal(id), tally = { impacts: 0, strikes: 0, burned: 0, shield: 0 };
  for (let frame = 0; frame < seconds * 60; frame += 1) {
    const step = stepPact(state, { deltaMs: 1_000 / 60, pilot, foes, shots });
    tally.impacts += step.impacts.length; tally.strikes += step.strikes.length; tally.burned += step.burned.length; tally.shield += step.shield;
    for (const { damage } of step.impacts) assert.ok(damage > 0 && damage < 220);
  }
  return tally;
};
test("each one does what it says", () => {
  const shots = [{ x: 420, y: 250, fromPlayer: false, life: 900 }, { x: 410, y: 235, fromPlayer: true, life: 900 }, { x: 900, y: 500, fromPlayer: false, life: 900 }];
  assert.equal(run("STAR", [], shots, 1).burned, 1);
  assert.deepEqual(shots.map(({ life }) => life), [0, 900, 900], "only what comes for you, and only near");
  const chilled = [foe("a", 560, 240), foe("b", 220, 260)];
  assert.ok(run("COMET", chilled).impacts >= 4);
  assert.ok(chilled.every(({ slowTimer }) => (slowTimer ?? 0) > 0));
  assert.ok(run("METEOR", [foe("weak", 420, 200, { health: 10 }), foe("strong", 560, 240, { health: 90 })]).strikes >= 3);
  assert.ok(run("PULSAR", [foe("a", 470, 240), foe("b", 330, 260)]).impacts >= 6);
  const line = run("QUASAR", [foe("near", 480, 240), foe("behind", 560, 240, { health: 99 }), foe("aside", 400, 460, { health: 1 })], [], 4);
  assert.ok(line.impacts >= 4);
  const crowd = [foe("a", 440, 240)], world = run("WORLD", crowd);
  assert.ok(world.shield > 8 && Math.hypot(crowd[0].x - pilot.x, crowd[0].y - pilot.y) > 70);
});

test("the engine takes them out, keeps their cores and never lets a run end without them", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /swarmRef\.current\.filter\(\(member\) => !hero\.crew\.includes\(member\)\)/);
  assert.match(engine, /if \(isPacted\(pactRef\.current, energyDefinition\.id\)\) \{\s*pactRef\.current\.waiting\.push/);
  assert.match(engine, /loopActiveRef\.current = false;\s*endPact\(\);/);
  assert.match(engine, /const rememberSector = \(\) => \{\s*endPact\(\);/);
  assert.match(engine, /if \(state\.hero && \(!fighting \|\| bossDefeatedSequenceActiveRef\.current\)\) endPact\(\);/);
});
