import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CREATURES } from "../src/game/bestiary";
import { comeHome, createNexus, NEXUS_ENERGIES, nexusLights, SILENCE, type NexusBook } from "../src/game/nexus";
import { ALL_TOPICS, foeName, markHeard, planTalks, TALKS_ABOUT_VOYAGE, type Conversation } from "../src/game/nexusTalk";
import { PACTS } from "../src/game/orbiPact";
import { createSwarmMemory, remember, TRAIT_ORDER, TRAITS, type OrbiDeed } from "../src/game/orbiMemory";
import { EnemyType, type OrbiEnergyId } from "../src/game/types";
import { closeVoyage, createVoyageLog, type Voyage, type VoyageMode, type VoyageOutcome } from "../src/game/voyage";

const dice = (seed: number) => () => (seed = Math.imul(seed ^ seed >>> 15, 2_246_822_519) + 1 >>> 0) / 4_294_967_296;
const BOSSES = [EnemyType.BOSS_ARCHON, EnemyType.BOSS_OMEGA, EnemyType.BOSS_SOLFERNAX, EnemyType.BOSS_DEVOURER ?? EnemyType.BOSS_ARCHON];
const FOES = CREATURES.filter(({ boss }) => !boss).map(({ type }) => type);
const DEEDS: OrbiDeed[] = ["KILL", "BLOCK", "RESCUED", "REACTION", "SIGNAL", "POST", "BOSS", "BRINK", "SECTOR"];

/** A whole voyage, written the way the engine writes it. */
const fly = (book: NexusBook, seed: number): Voyage => {
  const roll = dice(seed * 7_919 + 13), pick = <T,>(list: readonly T[]): T => list[Math.floor(roll() * list.length)];
  const memory = createSwarmMemory(), log = createVoyageLog();
  const swarm = Array.from({ length: Math.floor(roll() * 9) }, (_, index) => ({ id: `m${index}`, energyId: pick(NEXUS_ENERGIES) as OrbiEnergyId, level: 1 + Math.floor(roll() * 8) }));
  const outcome = pick<VoyageOutcome>(["WON", "HOME", "LOST", "LOST"]), sector = 1 + Math.floor(roll() * 12);
  log.ms = roll() * 900_000;
  log.sectors = sector - 1;
  log.lowest = Math.floor(roll() * 100);
  log.blows = roll() < .2 ? 0 : Math.floor(roll() * 30);
  log.hurtBy = roll() < .8 ? pick(FOES) : null;
  // Some voyages are full of stories and in others almost nothing happens.
  const busy = roll() * .5;
  for (const member of swarm) for (const deed of DEEDS) if (roll() < busy) {
    const trait = remember(memory, member, deed, 1 + Math.floor(roll() * 60));
    if (trait) log.traits.push({ energy: member.energyId, trait });
  }
  for (const list of [log.rescued, log.purified, log.taken]) if (roll() < .3) list.push(pick(NEXUS_ENERGIES));
  if (roll() < .15) log.echo = pick(NEXUS_ENERGIES);
  if (roll() < .3) log.pacts.push([...pick(PACTS).pair]);
  log.debt = pick([null, null, null, "PAID", "BETRAYED"] as const);
  if (roll() < .5) log.bosses.push({ type: pick(BOSSES), by: roll() < .7 && swarm.length > 0 ? pick(swarm).energyId : null });
  const { voyage, crew } = closeVoyage(log, memory, swarm, {
    n: book.voyages + 1, mode: pick<VoyageMode>(["CAMPAIGN", "WORLD", "INFINITE", "EXPEDITION", "DAILY", "SUMMIT"]), world: roll() < .5 ? "PYRA" : null,
    outcome, sector, missions: Math.floor(roll() * 9), record: roll() < .3, gone: log.taken,
  }, (trait) => TRAITS[trait].deed);
  comeHome(book, voyage, crew);
  return voyage;
};
const lightsOf = (book: NexusBook) => nexusLights({ book, runs: book.voyages, bestSector: 4, puzzles: 1, findings: 4, plants: 1, devourer: false, summit: false, beaten: {} });

/** What must be true for a topic to be said. Written apart from the game, on purpose. */
const happened: Record<string, (voyage: Voyage) => boolean> = {
  FIRST: (v) => v.n === 1, WON: (v) => v.outcome === "WON", HOME: (v) => v.outcome === "HOME",
  LOST_KILLER: (v) => v.outcome === "LOST" && v.killer !== null, LOST_LATE: (v) => v.outcome === "LOST" && v.sector >= 8,
  LOST_EARLY: (v) => v.outcome === "LOST" && v.sector <= 3, LOST_CREW: (v) => v.lost.length > 0 && v.back.length === 1,
  ACE: (v) => v.back.includes(v.ace!.energy), ACE_TOLD: (v) => !v.back.includes(v.ace!.energy), SHIELD: (v) => v.back.includes(v.shield!.energy),
  SHIELD_TOLD: (v) => !v.back.includes(v.shield!.energy), MIXER: (v) => v.back.includes(v.mixer!.energy),
  BOSS_SELF: (v) => v.bosses.some(({ by }) => by && v.back.includes(by)), BOSS: (v) => v.bosses.length > 0,
  RESCUED: (v) => v.rescued.some((one) => v.back.includes(one)), PURIFIED: (v) => v.purified.some((one) => v.back.includes(one)),
  ECHO: (v) => v.echo !== null && v.back.includes(v.echo), GONE: (v) => v.gone.some((one) => !v.back.includes(one)),
  NARROW: (v) => v.lowest <= 20 && v.outcome !== "LOST", UNTOUCHED: (v) => v.blows === 0, RECORD: (v) => v.record,
  PACT: (v) => v.pacts!.some((pair) => pair.some((one) => v.back.includes(one))), DEBT_PAID: (v) => v.debt === "PAID", DEBT_BROKEN: (v) => v.debt === "BETRAYED",
  MISSIONS: (v) => v.missions >= 4, LONG: (v) => v.minutes >= 9, MILESTONE: (v) => v.n % 10 === 0,
};
const checkTruth = (talk: Conversation, voyage: Voyage, book: NexusBook): void => {
  const home = book.residents.map(({ energy }) => energy);
  for (const { voice, energy, es, en } of talk.lines) {
    if (voice === "A" || voice === "B") assert.ok(energy && home.includes(energy), `${talk.id}: whoever speaks lives here`);
    for (const text of [es, en]) assert.doesNotMatch(text, /\{|\}|undefined|null|NaN/, talk.id);
  }
  if (["QUIET", "EMPTY"].includes(talk.topic)) return;
  const told = talk.lines.map(({ es }) => es).join(" ");
  const figures = [...CREATURES.map(({ name }) => name.es), "H2NOVA"].reduce((text, name) => text.replaceAll(name, ""), told);
  if (talk.topic.startsWith("TRAIT_")) {
    assert.ok(voyage.traits.some(({ energy, trait }) => `TRAIT_${trait}` === talk.topic && energy === talk.lines[0].energy && voyage.back.includes(energy)), talk.id);
  } else assert.ok(happened[talk.topic]?.(voyage), `${talk.id} did not happen`);
  // Any number and any name that is heard comes from the record.
  const numbers = [voyage.n, voyage.sector, voyage.minutes, voyage.missions, voyage.lowest, voyage.ace?.count, voyage.shield?.count, voyage.mixer?.count];
  for (const number of figures.match(/\d+/g) ?? []) assert.ok(numbers.includes(Number(number)), `${talk.id} says ${number}`);
  const named = [voyage.ace?.energy, voyage.shield?.energy, voyage.mixer?.energy, ...voyage.lost, ...voyage.gone, ...voyage.back, ...voyage.pacts!.flat()];
  for (const energy of NEXUS_ENERGIES) if (told.includes(energy)) assert.ok(named.includes(energy), `${talk.id} names ${energy}`);
  const met = [voyage.killer, ...voyage.bosses.map(({ type }) => type)].filter((type): type is EnemyType => type !== null);
  for (const { type, name } of CREATURES) {
    if (told.includes(` ${name.es}`) && !met.some((one) => foeName(one).es.includes(name.es))) assert.fail(`${talk.id} names ${type}`);
  }
};

test("nobody ever talks about something that did not happen", () => {
  const seen = new Set<string>();
  let talks = 0;
  for (let player = 1; player <= 140; player += 1) {
    const book = createNexus();
    for (let trip = 1; trip <= 14; trip += 1) {
      const voyage = fly(book, player * 100 + trip);
      const plan = planTalks(book, lightsOf(book));
      assert.ok(plan.filter(({ topic }) => topic !== "QUIET").length <= TALKS_ABOUT_VOYAGE);
      for (const talk of plan) { checkTruth(talk, voyage, book); seen.add(talk.topic); markHeard(book, talk.id); talks += 1; }
    }
  }
  assert.ok(talks > 3_000);
  // The proof is worth little if the topics never come up.
  const missing = ALL_TOPICS.map(({ id }) => id).filter((id) => !seen.has(id));
  assert.deepEqual(missing, [], "every topic was heard at least once");
});

test("no conversation is repeated in ten voyages in a row, even with a single ORBI at home", () => {
  const listen = (book: NexusBook, rounds: number, before: (trip: number) => void): void => {
    const last = new Map<string, number>();
    for (let trip = 1; trip <= rounds; trip += 1) {
      before(trip);
      const plan = planTalks(book, lightsOf(book));
      assert.equal(new Set(plan.map(({ id }) => id)).size, plan.length);
      for (const { id } of plan) {
        const at = last.get(id);
        assert.ok(at === undefined || trip - at >= SILENCE, `${id} again after ${trip - (at ?? 0)}`);
        last.set(id, trip);
        markHeard(book, id);
      }
    }
  };
  for (let player = 1; player <= 40; player += 1) {
    const many = createNexus(), one = createNexus();
    listen(many, 45, (trip) => { fly(many, player * 1_000 + trip); });
    // The same voyage over and over, with the same ORBI: the worst case.
    const voyage = fly(createNexus(), player);
    const energy = NEXUS_ENERGIES[player % 9];
    listen(one, 45, (trip) => comeHome(one, { ...voyage, n: trip, back: [energy], lost: [], gone: [] }, [{ energy, level: 3, trait: null, count: 0 }]));
  }
});

test("each return has its share: opening the door again and again wastes no words", () => {
  for (let seed = 1; seed <= 60; seed += 1) {
    const book = createNexus();
    fly(book, seed);
    const first = planTalks(book, lightsOf(book)).length, heard: string[] = [];
    for (let visit = 0; visit < 12; visit += 1) {
      const next = planTalks(book, lightsOf(book))[0];
      if (!next) break;
      heard.push(next.id);
      markHeard(book, next.id);
    }
    assert.equal(heard.length, new Set(heard).size);
    assert.ok(heard.length <= Math.max(first, TALKS_ABOUT_VOYAGE + 1), `${heard.length}`);
    assert.deepEqual(planTalks(book, lightsOf(book)), []);
  }
});

test("before anyone lives there only LUX-8 speaks", () => {
  const [talk, ...rest] = planTalks(createNexus(), lightsOf(createNexus()));
  assert.equal(rest.length, 0);
  assert.ok(talk.lines.every(({ voice }) => voice === "L"));
});

test("everything is said in both languages, briefly, and without leftovers", () => {
  const texts = ALL_TOPICS.flatMap(({ id, talks }) => talks.flatMap((lines) => lines.map(([, es, en]) => ({ id, es, en }))));
  assert.ok(texts.length > 90);
  for (const { id, es, en } of texts) {
    assert.ok(es.length > 1 && en.length > 1 && es.length <= 96 && en.length <= 96, `${id}: ${es}`);
    if (!/^[{}\w.]+$/.test(es)) assert.notEqual(es, en, id);
    assert.deepEqual((es.match(/\{\w+\}/g) ?? []).sort(), (en.match(/\{\w+\}/g) ?? []).sort(), id);
  }
  for (const trait of TRAIT_ORDER) assert.ok(ALL_TOPICS.some(({ id }) => id === `TRAIT_${trait}`), trait);
});

test("the voyage is written by the engine and closed once, when it really ends", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.equal(engine.match(/closeVoyage\(/g)?.length, 1);
  assert.match(engine, /comeHome\(book, voyage, crew\)/);
  assert.match(engine, /voyageRef\.current = createVoyageLog\(\)/);
});
