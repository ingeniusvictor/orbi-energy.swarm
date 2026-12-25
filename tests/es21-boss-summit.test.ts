import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SummitClimb, SummitHeading } from "../src/components/SummitClimb";
import { nameOfAttack, PHASED_ATTACKS } from "../src/game/bossContract";
import {
  beatSummitBoss, borrowAttack, choosesLoan, createLoan, createSummit, loadSummitRecord, loanDamage, LOANS, saveSummitRun,
  stepLoan, SUMMIT_CREDITS, SUMMIT_DUELS, SUMMIT_HEALTH, type LoanFoe, type LoanShot, type SummitState,
} from "../src/game/bossSummit";

const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
const boss = (x: number, y: number): LoanFoe => ({ id: "boss", x, y, size: 60, maxHealth: 4_000, isBoss: true });
const shot = (x: number, y: number): LoanShot => ({ x, y, vx: -2, vy: 0, fromPlayer: false, life: 900, size: 5 });
/** Runs a loan against a boss that stands still, and adds up what it did. */
const run = (id: string, ms: number, foe = boss(260, 0), shots: LoanShot[] = []) => {
  const loan = createLoan(id);
  let casts = 0, share = 0, erased = 0, turned = 0;
  for (let at = 0; at < ms; at += 16) {
    const step = stepLoan(loan, { deltaMs: 16, pilot: { x: 0, y: 0 }, boss: foe, foes: [foe], shots });
    casts += step.cast ? 1 : 0;
    for (const hit of step.impacts) share += hit.share;
    for (const gone of step.erased) { gone.life = 0; erased += 1; }
    for (const back of step.turned) { back.fromPlayer = true; turned += 1; }
  }
  return { casts, share, erased, turned, loan };
};

test("ES-21C the climb always has six different bosses, with the Devourer at the top", () => {
  const orders = new Set<string>();
  for (let seed = 0; seed < 500; seed += 1) {
    const { duels } = createSummit(seed);
    // ES-27: the three worlds and the Devourer are still there, and two more wait between them.
    assert.equal(duels.length, 6);
    assert.equal(duels.length, SUMMIT_DUELS);
    assert.equal(new Set(duels.map((duel) => duel.boss)).size, 6);
    assert.equal(duels[5].boss, "DEVOURER");
    assert.deepEqual([duels[1].boss, duels[3].boss], ["REVERSE", "CACOPHONY"]);
    assert.ok([0, 2, 4].every((index) => duels[index].world !== null && duels[index].boss in PHASED_ATTACKS));
    orders.add(duels.map((duel) => duel.boss).join());
  }
  assert.equal(orders.size, 6);
  assert.ok(SUMMIT_HEALTH.every((value, index) => index === 0 || value > SUMMIT_HEALTH[index - 1]));
});

test("ES-21C what is borrowed serves only in the next duel", () => {
  const climb = createSummit(7);
  assert.equal(borrowAttack(climb, 0), null);
  assert.equal(beatSummitBoss(climb), SUMMIT_CREDITS[0]);
  assert.equal(beatSummitBoss(climb), 0, "a boss pays once");
  assert.ok(choosesLoan(climb));
  assert.deepEqual(climb.offers, PHASED_ATTACKS[climb.duels[0].boss]);
  const taken = borrowAttack(climb, 1)!;
  assert.equal(climb.duel, 1);
  assert.equal(climb.loan?.id, taken.id);
  assert.equal(choosesLoan(climb), false);
  beatSummitBoss(climb);
  assert.equal(climb.loan, null, "it goes out with the boss it was used on");
  // ES-27: the two without attacks of their own give back what was let go, so nobody climbs empty-handed.
  assert.equal(climb.offers.length, 3);
  assert.ok(!climb.offers.some(({ id }) => id === taken.id), "never the one already used");
  assert.deepEqual(climb.offers.slice(0, 2).map(({ id }) => id), PHASED_ATTACKS[climb.duels[0].boss]!.map(({ id }) => id).filter((id) => id !== taken.id));
  for (const pick of [0, 2, 1, 0]) {
    assert.ok(borrowAttack(climb, pick));
    beatSummitBoss(climb);
    if (climb.outcome === "CLIMBING") assert.equal(new Set(climb.offers.map(({ id }) => id)).size, 3);
  }
  assert.equal(climb.outcome, "TOP");
  assert.equal(choosesLoan(climb), false);
  assert.equal(climb.paid, SUMMIT_CREDITS.reduce((sum, value) => sum + value, 0));
  assert.equal(borrowAttack(climb, 0), null);
});

test("ES-21C every attack a world boss can leave has a use, a drawing and words in both languages", () => {
  const art = readFileSync(new URL("../src/game/bossSummitArt.ts", import.meta.url), "utf8");
  const all = Object.values(PHASED_ATTACKS).flat().map((attack) => attack!.id);
  assert.deepEqual([...all].sort(), Object.keys(LOANS).sort());
  for (const id of all) {
    assert.match(art, new RegExp(`case "${id}"`));
    assert.ok(LOANS[id].does.es.length > 20 && LOANS[id].does.en.length > 20);
    assert.notEqual(nameOfAttack(id, "es"), id);
    assert.ok(LOANS[id].everyMs > LOANS[id].lastsMs);
  }
});

test("ES-21C each one hurts a boss at hand, without deciding the duel alone", () => {
  for (const id of Object.keys(LOANS)) {
    // The grinding rocks ask to come close.
    const near = id === "omega_gear_assembly" ? boss(120, 0) : id === "solfernax_thermal_gates" ? boss(150, 0) : boss(260, 0);
    const { casts, share } = run(id, 30_000, near);
    assert.ok(casts >= 3, `${id}: ${casts} casts`);
    assert.ok(share > 0.1 && share < 0.45, `${id}: ${share.toFixed(3)} of its health in 30 s`);
  }
  assert.equal(loanDamage(boss(0, 0), 0.05), 200);
  assert.ok(loanDamage({ ...boss(0, 0), isBoss: false, maxHealth: 40 }, 0.05) <= 40);
});

test("ES-21C four of them also answer the shots, and never touch the pilot's own", () => {
  const at = (id: string, x: number) => run(id, 4_000, boss(300, 0), [shot(x, 0)]);
  assert.equal(at("archon_ring_overload", 150).erased, 1);
  assert.equal(at("omega_gear_assembly", 86).erased, 1);
  assert.equal(at("solfernax_thermal_gates", 130).erased, 1);
  assert.equal(at("omega_conveyor_sweep", 150).turned, 1);
  const own = { ...shot(130, 0), fromPlayer: true };
  assert.equal(run("solfernax_thermal_gates", 4_000, boss(300, 0), [own]).erased, 0);
  const mine = { ...shot(130, 0), vx: 0, vy: 0 };
  assert.equal(run("solfernax_thermal_gates", 4_000, boss(300, 0), [mine]).erased, 0, "a mine on the ground is not a shot");
});

test("ES-21C without a boss in the arena nothing is fired", () => {
  const loan = createLoan("archon_rail_sweep");
  for (let ms = 0; ms < 20_000; ms += 16) {
    const step = stepLoan(loan, { deltaMs: 16, pilot: { x: 0, y: 0 }, boss: null, foes: [], shots: [] });
    assert.equal(step.cast, false);
  }
});

test("ES-21C the record keeps the best climb and the best time", () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); },
  };
  const state = (beaten: number, outcome: SummitState["outcome"]) => ({ ...createSummit(1), beaten, outcome });
  assert.deepEqual(loadSummitRecord(), { best: 0, wins: 0, bestMs: 0 });
  saveSummitRun(state(2, "FALLEN"), 90_000);
  assert.deepEqual(loadSummitRecord(), { best: 2, wins: 0, bestMs: 0 });
  saveSummitRun(state(6, "TOP"), 200_000);
  saveSummitRun(state(6, "TOP"), 260_000);
  saveSummitRun(state(1, "FALLEN"), 9_000);
  assert.deepEqual(loadSummitRecord(), { best: 6, wins: 2, bestMs: 200_000 });
  // ES-27: whoever reached the top when it had four bosses keeps the victories, not a time nobody can match.
  store.set("orbi_energy_swarm_summit_v1", JSON.stringify({ best: 4, wins: 3, bestMs: 95_000 }));
  assert.deepEqual(loadSummitRecord(), { best: 4, wins: 3, bestMs: 0 });
  saveSummitRun(state(6, "TOP"), 300_000);
  assert.deepEqual(loadSummitRecord(), { best: 6, wins: 4, bestMs: 300_000 });
  store.set("orbi_energy_swarm_summit_v1", "{broken");
  assert.deepEqual(loadSummitRecord(), { best: 0, wins: 0, bestMs: 0 });
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

test("ES-21C the screens speak both languages and name who waits", () => {
  const climb = createSummit(3);
  beatSummitBoss(climb);
  for (const language of ["es", "en"] as const) {
    const html = renderToStaticMarkup(createElement(SummitClimb, { summit: climb, language, onTake: () => {} }));
    assert.equal((html.match(/data-testid="orbi-loan-/g) ?? []).length, 3);
    assert.equal((html.match(/data-state="beaten"/g) ?? []).length, 1);
    assert.equal((html.match(/data-state="next"/g) ?? []).length, 1);
    assert.match(html, language === "es" ? /Llévate uno de sus ataques/ : /Take one of its attacks/);
    const end = renderToStaticMarkup(createElement(SummitHeading, {
      summit: { ...climb, outcome: "FALLEN" }, record: null, ms: 61_000, language }));
    assert.match(end, language === "es" ? /1 de 6 jefes/ : /1 of 6 bosses/);
  }
});

test("ES-21C the engine keeps one boss pipeline and the Campaign untouched", () => {
  assert.match(engine, /if \(summitRef\.current\) climbSummit\(\);\s*else if \(expeditionRef\.current\) completeExpedition\(\);\s*else enterInfiniteAfterCampaignVictory\(\);/);
  assert.match(engine, /commitStats\(won && !climb, scoreRef\.current\)/);
  assert.match(engine, /pushSwarmImpact\("loan"/);
  assert.equal((engine.match(/const spawnBoss = /g) ?? []).length, 1);
});
