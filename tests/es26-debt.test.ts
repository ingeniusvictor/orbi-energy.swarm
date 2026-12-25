import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../src/game/constants";
import {
  ALLY_MS, createDebt, DEBT_WORDS, finishDebt, FORGIVE_MS, KIN_REACH, kinPlace, mayPlead, plead, PLEA_MS, RETURN_WITHIN, settleDebt, stepDebt, type Debt, type DebtEvent,
} from "../src/game/theDebt";
import { EnemyType } from "../src/game/types";

const ELITE = { type: EnemyType.BLACKOUT_ELITE, color: "#f0f", size: 20, x: 400, y: 200 };
const SECTOR_MS = 40_000, FRAME = 1_000 / 60;
/** Lives a run sector by sector. `stay` and `help` are the two decisions, and nothing else changes. */
const live = (since: number, last: number, stay: boolean, help: boolean, boss: (sector: number) => boolean = () => false) => {
  const debt = createDebt(), events: { event: DebtEvent; sector: number; ms: number }[] = [];
  assert.ok(mayPlead(debt, since, last));
  plead(debt, ELITE, since);
  for (let sector = since; sector <= last + 1; sector += 1) for (let ms = 0; ms < SECTOR_MS; ms += FRAME) {
    const goes = debt.phase === "PLEA" ? stay : debt.phase === "KIN" ? help : false;
    const pilot = goes ? { x: debt.x, y: debt.y } : { x: 90, y: 90 };
    const { event } = stepDebt(debt, { deltaMs: FRAME, sector, fightMs: ms, boss: boss(sector), pilot, foes: [] });
    if (event) events.push({ event, sector, ms });
    if (debt.phase === "TRAITOR") settleDebt(debt);
  }
  return { debt, events, names: events.map(({ event }) => event) };
};

test("whoever is forgiven and sees its young one saved comes back to help, before five sectors", () => {
  for (let since = 2; since <= 40; since += 1) {
    const { debt, events, names } = live(since, since + 6, true, true);
    assert.deepEqual(names, ["FORGIVEN", "KIN", "SAVED", "ALLY", "FAREWELL"]);
    const back = events.find(({ event }) => event === "ALLY")!;
    assert.ok(back.sector - since < RETURN_WITHIN, `${back.sector - since} sectors later`);
    assert.equal(debt.outcome, "PAID");
  }
});

test("whoever saw its young one left behind comes back to collect, before five sectors", () => {
  for (let since = 2; since <= 40; since += 1) {
    const { debt, events, names } = live(since, since + 6, true, false);
    assert.deepEqual(names, ["FORGIVEN", "KIN", "LOST", "TRAITOR"]);
    assert.ok(events.at(-1)!.sector - since < RETURN_WITHIN);
    assert.equal(debt.outcome, "BETRAYED");
  }
});

test("the ending hangs on what the pilot did in plain sight, never on luck", () => {
  for (const [stay, help] of [[true, true], [true, false], [false, true], [false, false]] as const) {
    const once = live(3, 9, stay, help), again = live(3, 9, stay, help);
    assert.deepEqual(once.events, again.events);
  }
  assert.doesNotMatch(readFileSync(new URL("../src/game/theDebt.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), /Math\.random|Date\.now/);
});

test("not staying is not forgiving, and nobody owes anything", () => {
  const { names, debt } = live(3, 9, false, true);
  assert.deepEqual(names, ["FLED"]);
  assert.equal(debt.phase, "SETTLED");
  assert.ok(!mayPlead(debt, 4, 9), "it is asked once in a run");
  const ended = createDebt();
  plead(ended, ELITE, 3);
  finishDebt(ended);
  assert.equal(ended.outcome, "FINISHED");
  assert.equal(stepDebt(ended, { deltaMs: 16, sector: 4, fightMs: 9_999, boss: false, pilot: ELITE, foes: [] }).event, null);
});

test("it only asks when the whole story fits in the run", () => {
  const debt = createDebt();
  assert.ok(!mayPlead(debt, 1, 9) && mayPlead(debt, 2, 9) && mayPlead(debt, 7, 9) && !mayPlead(debt, 8, 9));
  // The last sector in which it may ask still tells the ending.
  for (const help of [true, false]) assert.match(live(7, 9, true, help).names.join(), help ? /ALLY/ : /TRAITOR/);
});

test("forgiving takes a moment of standing there, and there is time to arrive", () => {
  const debt: Debt = createDebt();
  plead(debt, ELITE, 3);
  let ms = 0;
  while (debt.phase === "PLEA" && ms < 20_000) { stepDebt(debt, { deltaMs: FRAME, sector: 3, fightMs: 9_000, boss: false, pilot: { x: 410, y: 210 }, foes: [] }); ms += FRAME; }
  assert.ok(Math.abs(ms - FORGIVE_MS) < 40);
  assert.ok(PLEA_MS > FORGIVE_MS * 4);
});

test("the young one is always reachable, never against an edge or on top of the pilot", () => {
  for (const [width, height] of [[WORLD_WIDTH, WORLD_HEIGHT], [800, 480], [640, 1386]]) {
    for (let x = 16; x <= width - 16; x += 24) for (let y = 16; y <= height - 16; y += 24) {
      const place = kinPlace({ x, y }, width, height);
      assert.ok(place.x >= 70 && place.x <= width - 70 && place.y >= 70 && place.y <= height - 70);
      const far = Math.hypot(place.x - x, place.y - y);
      assert.ok(far > KIN_REACH && far < 460, `${far} from ${x},${y} in ${width}x${height}`);
    }
  }
});

test("the friend fights beside ENERGY for a while and leaves", () => {
  const debt = createDebt();
  plead(debt, ELITE, 3);
  Object.assign(debt, { phase: "KEPT", sector: 4 });
  const foe = { id: "a", x: 500, y: 240, size: 14, maxHealth: 100, isDead: false, isBoss: false };
  let blows = 0, ms = 0, last: DebtEvent | null = null;
  while (last !== "FAREWELL" && ms < 90_000) {
    const { event, impact } = stepDebt(debt, { deltaMs: FRAME, sector: 5, fightMs: 7_000 + ms, boss: false, pilot: { x: 400, y: 240 }, foes: [foe] });
    if (impact) { blows += 1; assert.ok(impact.damage > 10 && impact.damage < 100); }
    if (event) last = event;
    ms += FRAME;
  }
  assert.ok(blows > 25 && Math.abs(ms - ALLY_MS) < 100);
});

test("everything it says is short and in both languages", () => {
  for (const { title, text } of Object.values(DEBT_WORDS)) for (const words of [title, text]) {
    assert.ok(words.es !== words.en && words.es.length <= 62 && words.en.length <= 62, words.es);
  }
});

test("nobody aims at whoever pleads, and a Dash ends it through the usual road", () => {
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /if \(asksTruce\(enemy\)\) return;/);
  assert.match(engine, /enemiesRef\.current\.filter\(\(enemy\) => enemy !== foe\)/);
  assert.match(engine, /pushSwarmImpact\("debt", foe, foe\.maxHealth \* 4/);
  for (const never of ["labRef.current", "summitRef.current", "firstNightRef.current", "scoreAttackActivationRef.current !== null"]) {
    assert.ok(engine.slice(engine.indexOf("const asksTruce"), engine.indexOf("const tellDebt")).includes(never), never);
  }
});
