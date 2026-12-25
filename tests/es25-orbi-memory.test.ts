import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  anyWith, createSwarmMemory, deedsOf, forget, GUARDIAN_REACH, GUARDIAN_REST_MS, hasTrait, heroesOf, readyGuardian, remember,
  threatens, TRAIT_CROWD, TRAIT_ORDER, TRAITS, traitOf, traitNoticeText, type OrbiDeed, type SwarmMemory,
} from "../src/game/orbiMemory";
import type { OrbiEnergyId } from "../src/game/types";

const ENERGIES: OrbiEnergyId[] = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM"];
const DEEDS = [...new Set(TRAIT_ORDER.map((trait) => TRAITS[trait].deed))] as OrbiDeed[];
const dice = (seed: number) => () => (seed = Math.imul(seed ^ seed >>> 15, 2_246_822_519) + 1 >>> 0) / 4_294_967_296;
type Entry = [who: number, deed: OrbiDeed, amount: number];
const orbi = (index: number) => ({ id: `orbi-${index}`, energyId: ENERGIES[index % 9], level: 1 + index % 8 });
/** A whole run written down, as the engine would write it. */
const story = (seed: number, length = 600): Entry[] => {
  const roll = dice(seed);
  return Array.from({ length }, () => [Math.floor(roll() * 14), DEEDS[Math.floor(roll() * DEEDS.length)], roll() < .2 ? .25 : 1]);
};
const live = (log: readonly Entry[]): { memory: SwarmMemory; given: string[] } => {
  const memory = createSwarmMemory(), given: string[] = [];
  for (const [who, deed, amount] of log) {
    const trait = remember(memory, orbi(who), deed, amount);
    if (trait) given.push(`${who}:${trait}`);
  }
  return { memory, given };
};

test("the same deeds always make the same swarm", () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const log = story(seed), once = live(log), again = live(log);
    assert.deepEqual(once.given, again.given);
    for (let index = 0; index < 14; index += 1) assert.equal(traitOf(once.memory, `orbi-${index}`), traitOf(again.memory, `orbi-${index}`));
  }
});

test("each ORBI earns one trait in its life, by doing what the trait says, and no trait fills the swarm", () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const { memory, given } = live(story(seed));
    assert.equal(new Set(given.map((one) => one.split(":")[0])).size, given.length, "nobody becomes two things");
    for (const trait of TRAIT_ORDER) assert.ok(given.filter((one) => one.endsWith(`:${trait}`)).length <= TRAIT_CROWD);
    for (const { id, trait, count } of heroesOf(memory, Array.from({ length: 14 }, (_, index) => orbi(index)))) {
      assert.ok(count >= Math.floor(TRAITS[trait].needs), `${id} did it`);
      assert.equal(count, deedsOf(memory, id, TRAITS[trait].deed));
    }
  }
});

test("a trait arrives exactly on the deed that completes it", () => {
  for (const trait of TRAIT_ORDER) {
    const { deed, needs } = TRAITS[trait], memory = createSwarmMemory(), who = orbi(0);
    for (let done = 1; done < needs; done += 1) assert.equal(remember(memory, who, deed), null);
    assert.equal(remember(memory, who, deed), trait);
    assert.ok(hasTrait(memory, who.id, trait) && anyWith(memory, trait));
    assert.equal(remember(memory, who, deed), null, "it is told only once");
  }
});

test("GAIA, strangers and empty deeds write nothing; whoever leaves frees the place", () => {
  const memory = createSwarmMemory();
  assert.equal(remember(memory, { id: "g", energyId: "GAIA" as OrbiEnergyId }, "RESCUED"), null);
  assert.equal(remember(memory, undefined, "RESCUED"), null);
  assert.equal(remember(memory, orbi(1), "RESCUED", 0), null);
  assert.equal(memory.byId.size, 0);
  for (let index = 0; index < TRAIT_CROWD; index += 1) assert.equal(remember(memory, orbi(index), "RESCUED"), "SURVIVOR");
  assert.equal(remember(memory, orbi(7), "RESCUED"), null, "there are enough survivors");
  forget(memory, "orbi-0");
  assert.equal(traitOf(memory, "orbi-0"), null);
  assert.equal(remember(memory, orbi(8), "RESCUED"), "SURVIVOR");
});

test("the Guardian leaps in front of what would really hit, and then rests", () => {
  const memory = createSwarmMemory(), who = orbi(2);
  for (let block = 0; block < TRAITS.GUARDIAN.needs; block += 1) remember(memory, who, "BLOCK");
  const guardian = readyGuardian(memory, [orbi(1), who], 1_000);
  assert.equal(guardian?.id, who.id);
  memory.byId.get(who.id)!.readyAtMs = 1_000 + GUARDIAN_REST_MS;
  assert.equal(readyGuardian(memory, [who], 1_001), null);
  assert.ok(readyGuardian(memory, [who], 1_001 + GUARDIAN_REST_MS));
  assert.ok(GUARDIAN_REACH > 0);
  assert.equal(readyGuardian(createSwarmMemory(), [who], 0), null);
  assert.ok(threatens({ x: 60, y: 0, vx: -4, vy: 0, size: 5 }, { x: 0, y: 0 }), "it comes straight at you");
  assert.ok(!threatens({ x: 60, y: 0, vx: 4, vy: 0, size: 5 }, { x: 0, y: 0 }), "it is leaving");
  assert.ok(!threatens({ x: 60, y: 60, vx: -4, vy: 0, size: 5 }, { x: 0, y: 0 }), "it passes by");
});

test("every trait tells what it did and what it does, in both languages", () => {
  for (const trait of TRAIT_ORDER) for (const language of ["es", "en"] as const) {
    const { title, text } = traitNoticeText({ energy: "HYDRO", trait, count: 31, ageMs: 0 }, language);
    assert.ok(title.includes("HYDRO") && title.length < 48 && text.length > 10);
    assert.doesNotMatch(title + text, /undefined|\{|_/);
  }
  for (const trait of TRAIT_ORDER) assert.notEqual(TRAITS[trait].does.es, TRAITS[trait].does.en);
});

test("the engine writes the deeds down where they happen and lets the traits act", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  for (const deed of DEEDS) assert.match(engine, new RegExp(`"${deed}"`), deed);
  for (const [trait, rule] of [["SURVIVOR", /SURVIVOR/], ["BRAVE", /BRAVE_PACE/], ["GUARDIAN", /tryGuardian\(/], ["HUNTER", /HUNTER_WOUND/], ["VETERAN", /TAUGHT_LEVEL/], ["SENTINEL", /"SENTINEL"/], ["ALCHEMIST", /"ALCHEMIST"/], ["SLAYER", /"SLAYER"/]] as const) assert.match(engine, rule, trait);
  assert.match(engine, /memoryRef\.current = createSwarmMemory\(\)/, "a new run starts with nobody known");
  // The spark that marks them is drawn only close by, and says the same without colour: the pause lists them.
  assert.match(readFileSync(new URL("../src/game/EnergySwarmCanvas.tsx", import.meta.url), "utf8"), /isNear && heroes\?\.\(member\.id\)\) drawMemorySpark/);
  assert.match(readFileSync(new URL("../src/components/PauseMenu.tsx", import.meta.url), "utf8"), /orbi-pause-heroes/);
});
