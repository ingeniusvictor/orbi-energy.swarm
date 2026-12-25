import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import {
  countStars, FINDINGS, loadLogbook, LOGBOOK, nextStar, noteFinding, opensTrail, parseLogbook, trailNeeds, wearTrail,
  type FindingId,
} from "../src/game/logbook";

const KEY = "orbi_energy_swarm_logbook_v1";
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); },
  removeItem: (key: string) => { store.delete(key); },
};

test("63 findings in seven constellations, all told in both languages", () => {
  assert.deepEqual(LOGBOOK.map(({ findings }) => findings.length), [12, 13, 12, 3, 12, 5, 6]);
  assert.equal(new Set(FINDINGS.map(({ id }) => id)).size, 63);
  for (const { name, effect, hint, id } of FINDINGS) {
    for (const language of ["es", "en"] as const) {
      assert.ok(name[language].length > 2 && effect[language].length > 10 && hint[language].length > 10, id);
      assert.ok(hint[language].length <= 96, `${id}: ${hint[language]}`);
      assert.doesNotMatch(hint[language], /undefined|NaN/);
    }
    assert.notEqual(hint.es, hint.en);
  }
});

test("a hint points the way without telling the whole recipe", () => {
  const [reactions, chains, plants] = LOGBOOK;
  for (const { hint, energies } of reactions.findings) assert.ok(!hint.es.includes(energies[1]), hint.es);
  for (const { hint, energies } of [...chains.findings, ...plants.findings]) {
    assert.ok(hint.es.includes(energies[0]) && !hint.es.includes(energies[2]), hint.es);
  }
});

test("each finding is written once and survives closing the game", () => {
  store.clear();
  const book = loadLogbook();
  assert.equal(noteFinding(book, "REACTIONS/STEAM", "2026-12-24")?.name.es, "Vapor");
  assert.equal(noteFinding(book, "REACTIONS/STEAM", "2026-12-25"), null, "only once");
  assert.equal(noteFinding(book, "REACTIONS/NOTHING" as FindingId, "2026-12-25"), null);
  const again = loadLogbook();
  assert.deepEqual(again.found, { "REACTIONS/STEAM": "2026-12-24" });
  assert.equal(noteFinding(again, "REACTIONS/STEAM", "2027-01-01"), null, "nor in the next run");
  assert.equal(nextStar(again, LOGBOOK[0])?.id, "REACTIONS/RAIL", "and the hint moves on");
});

test("a damaged or foreign save never breaks the game", () => {
  for (const raw of [null, "", "{", "[]", "7", '{"found":null}', '{"found":{"X/Y":"2026-01-01","LAWS/HEAT":4}}']) {
    assert.deepEqual(parseLogbook(raw), { found: {}, trail: null }, String(raw));
  }
});

test("half a constellation opens a trail of light, and only the pilot puts it on", () => {
  store.clear();
  const book = loadLogbook();
  const sky = LOGBOOK[3];
  assert.equal(trailNeeds(sky), 2);
  assert.equal(wearTrail(book, "LAWS"), false);
  noteFinding(book, "LAWS/GRAVITY", "2026-12-24");
  noteFinding(book, "LAWS/HEAT", "2026-12-24");
  assert.equal(countStars(book, sky), 2);
  assert.ok(opensTrail(book, sky));
  assert.equal(book.trail, null);
  assert.equal(wearTrail(book, "LAWS"), true);
  assert.equal(loadLogbook().trail, "LAWS");
  store.set(KEY, JSON.stringify({ found: {}, trail: "LAWS" }));
  assert.equal(loadLogbook().trail, null, "a trail that was not earned is not worn");
});

test("it gives no strength: nothing that fights reads the logbook", () => {
  const game = new URL("../src/game/", import.meta.url);
  const readers = readdirSync(game).filter((name) => /\.tsx?$/.test(name) &&
    /from "\.\/logbook(Art)?"/.test(readFileSync(new URL(name, game), "utf8")));
  assert.deepEqual(readers.sort(), ["EnergySwarmGame.tsx", "logbookArt.ts"]);
  const engine = readFileSync(new URL("EnergySwarmGame.tsx", game), "utf8");
  const uses = engine.split("\n").filter((line) => line.includes("logbookRef")).map((line) => line.trim());
  for (const line of uses) {
    assert.match(line, /useRef\(loadLogbook|= loadLogbook\(\)|noteFinding\(|drawTrail\(|startsWith\("CHAINS\/"\)|logbookRef, runFindingsRef/, line);
  }
  assert.match(engine, /const note = \(id: FindingId\): boolean => \{(?:\s*if \(labRef\.current\) \{[^}]*\})?[^}]*\}[^}]*addFloatingText/s);
});
