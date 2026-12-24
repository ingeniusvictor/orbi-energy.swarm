import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { offerClauses } from "../src/game/bossContract";
import {
  createDailyUniverse, DAILY_RULES, dailyOffer, dailyRuleAt, dayKey, dayLabel, loadDailyRecord, saveDailyRun,
} from "../src/game/dailyUniverse";
import { createExpedition } from "../src/game/expedition";
import { composeShareText, type ShareRun } from "../src/game/shareCard";
import { FormationType } from "../src/game/types";

const YEAR = Array.from({ length: 365 }, (_, index) => dayKey(new Date(2027, 0, 1 + index)));
/** Everything a day decides, as one text that can be compared. */
const whole = (key: string): string => {
  const day = createDailyUniverse(key);
  return JSON.stringify({
    day: { ...day, rule: day.rule.id }, map: createExpedition(day.seed).map,
    offers: Array.from({ length: 12 }, (_, draw) => dailyOffer(day, draw + 1, 0, {}).map(({ id }) => id)),
    pact: offerClauses("DEVOURER", day.seed + 70).map(({ veto, boost }) => [veto, boost]),
  });
};

test("365 dates: the same date is the same universe, and no two days are alike", () => {
  assert.equal(new Set(YEAR).size, 365);
  const seen = new Set<string>();
  for (const key of YEAR) {
    const once = whole(key);
    assert.equal(whole(key), once, key);
    const { map, offers } = JSON.parse(once);
    seen.add(JSON.stringify([map, offers]));
  }
  assert.equal(seen.size, 365);
  const rules = new Map<string, number>();
  const names = new Set<string>();
  for (const key of YEAR) {
    const day = createDailyUniverse(key);
    rules.set(day.rule.id, (rules.get(day.rule.id) ?? 0) + 1);
    names.add(day.name.es);
    assert.notEqual(day.name.es, day.name.en);
  }
  assert.equal(rules.size, DAILY_RULES.length, "every rule has its days");
  assert.ok(Math.min(...rules.values()) >= 20, JSON.stringify([...rules]));
  assert.ok(names.size > 100);
});

const PINNED = {
  seed: 1852753912, rule: "ALTERNATING", name: "El Faro de Cobalto",
  offer: ["formation_synchronizer", "command_velocity", "solar_overcharge"],
};
test("a known date is pinned, so a change of the recipe cannot go unnoticed", () => {
  const day = createDailyUniverse("2026-12-24");
  assert.equal(day.seed, PINNED.seed);
  assert.equal(day.rule.id, PINNED.rule);
  assert.equal(day.name.es, PINNED.name);
  assert.deepEqual(dailyOffer(day, 1, 0, {}).map(({ id }) => id), PINNED.offer);
});

test("offers are three different ones, never a full one, and a reroll is also the same for all", () => {
  for (const key of YEAR.slice(0, 60)) {
    const day = createDailyUniverse(key);
    for (let draw = 1; draw < 10; draw += 1) {
      const offer = dailyOffer(day, draw, 0, {});
      assert.equal(new Set(offer.map(({ id }) => id)).size, 3);
      assert.notEqual(new Set(offer.map(({ category }) => category)).size, 1);
      const full = { [offer[0].id]: offer[0].maxStacks };
      assert.ok(!dailyOffer(day, draw, 0, full).some(({ id }) => id === offer[0].id));
    }
  }
  const day = createDailyUniverse("2026-12-24");
  assert.notDeepEqual(dailyOffer(day, 1, 1, {}), dailyOffer(day, 1, 0, {}));
  assert.deepEqual(dailyOffer(day, 1, 1, {}), dailyOffer(day, 1, 1, {}));
});

test("the rule of the day visits the second and fourth stops, never the boss", () => {
  const day = createDailyUniverse("2027-03-03");
  const visited = Array.from({ length: 11 }, (_, index) => index + 1).filter((sector) => dailyRuleAt(day, sector));
  assert.deepEqual(visited, [3, 4, 7, 8]);
  assert.equal(dailyRuleAt(null, 3), null);
});

test("today's record belongs to today, and the card says which day it was", () => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value),
  };
  assert.deepEqual(saveDailyRun("2027-01-01", 900), { record: { key: "2027-01-01", best: 900, tries: 1 }, improved: true });
  assert.deepEqual(saveDailyRun("2027-01-01", 500), { record: { key: "2027-01-01", best: 900, tries: 2 }, improved: false });
  assert.equal(loadDailyRecord("2027-01-02").best, 0);
  store.set("orbi_energy_swarm_daily_v1", "{broken");
  assert.equal(loadDailyRecord("2027-01-01").tries, 0);
  delete (globalThis as any).localStorage;
  const run: ShareRun = {
    victory: true, newRecord: false, score: 12340, sector: 10, worldName: "Expedición", formation: FormationType.LINE,
    formationName: "Línea", missions: 3, backdrop: [], swarm: [],
    daily: { key: "2026-12-24", name: createDailyUniverse("2026-12-24").name },
  };
  assert.match(composeShareText(run, "es"), /Universo del 24 dic .*12\.340 puntos/);
  assert.match(composeShareText(run, "en"), /universe of Dec 24.*12,340 points/);
  assert.equal(dayLabel("2027-05-09", "es"), "9 may");
});

test("nothing of the day needs luck or a server", () => {
  const rules = readFileSync(new URL("../src/game/dailyUniverse.ts", import.meta.url), "utf8");
  assert.doesNotMatch(rules, /Math\.random\(|fetch\(|https?:/);
});
