import assert from "node:assert/strict";
import test from "node:test";
import {
  CORE_REACH, createNight, darkness, dayShare, gather, NIGHT_CAST, NIGHTS, PHASE_MS, stepNight, wantsCore, type NightFoe, type NightPhase, type NightState,
} from "../src/game/centralNight";
import { loadRealmRecord, REALMS, realmSteps, saveRealmRun, type RealmRun } from "../src/game/realm";

const WIDE = { width: 1600, height: 960 }, TALL = { width: 960, height: 1600 }, CORE = { x: 800, y: 480 };
/** Everybody walks to the core at a fair pace; `defend` says who falls and when. */
const live = (state: NightState, defend: (foe: NightFoe & { ageMs: number }) => boolean, arena = WIDE, until = 400_000) => {
  let foes: (NightFoe & { ageMs: number })[] = [], id = 0, sent = 0, gifts = 0, burnt = 0, last = 0;
  const phases: NightPhase[] = [], core = state.core;
  for (let ms = 0; ms < until && state.outcome === "HOLDING"; ms += 16) {
    const step = stepNight(state, { deltaMs: 16, pilot: { x: core.x, y: core.y + 150 }, foes, arena, room: 60 - foes.length });
    if (step.began) phases.push(step.began);
    for (const { kind, x, y } of step.sends) { foes.push({ id: `e${id += 1}`, type: kind, x, y, size: 16, isDead: false, ageMs: 0 }); sent += 1; last = state.leftMs; }
    for (const { x, y } of [...step.sends, ...step.gifts]) assert.ok(x >= 0 && y >= 0 && x <= arena.width && y <= arena.height);
    gifts += step.gifts.length;
    burnt += step.burnt.length;
    if (step.burnt.length) foes = [];
    for (const foe of foes) {
      foe.ageMs += 16;
      const far = Math.hypot(core.x - foe.x, core.y - foe.y) || 1;
      if (far > CORE_REACH) { foe.x += (core.x - foe.x) / far * 1.6; foe.y += (core.y - foe.y) / far * 1.6; }
      if (defend(foe)) foe.isDead = true;
    }
    foes = foes.filter(({ isDead }) => !isDead);
  }
  return { phases, sent, gifts, burnt, last };
};

test("three whole nights win, and the clock never lies nor jumps", () => {
  for (const arena of [WIDE, TALL]) {
    const state = createNight(7, { x: arena.width / 2, y: arena.height / 2 });
    let share = 0, night = 1;
    const run = () => {
      const now = dayShare(state);
      assert.ok(now >= 0 && now <= 1.0001);
      if (state.night === night) assert.ok(now >= share - 1e-6, "it only moves forward");
      share = now; night = state.night;
      return false;
    };
    const { phases, sent } = live(state, (foe) => { run(); return foe.ageMs > 4_300; }, arena);
    assert.equal(state.outcome, "WON");
    assert.deepEqual(phases, ["DUSK", "NIGHT", "DAWN", "DAY", "DUSK", "NIGHT", "DAWN", "DAY", "DUSK", "NIGHT", "DAWN"]);
    assert.equal(sent, NIGHT_CAST.reduce((sum, { count }) => sum + count, 0) + 1 + 2 + 3);
    assert.equal(state.night, NIGHTS);
  }
});

test("if nobody defends it, the sun of the station goes out on the first night", () => {
  const state = createNight(3, CORE);
  live(state, () => false);
  assert.equal(state.outcome, "LOST");
  assert.equal(state.night, 1);
  assert.equal(state.phase, "NIGHT");
});

test("what was gathered by day is spent before the station is hurt", () => {
  const foe: NightFoe = { id: "a", type: "SPLITTER", x: CORE.x + 40, y: CORE.y, size: 16, isDead: false };
  const suffer = (pieces: number) => {
    const state = createNight(5, CORE);
    gather(state, pieces);
    for (let ms = 0; ms < 20_000; ms += 16) stepNight(state, { deltaMs: 16, pilot: { x: 0, y: 0 }, foes: [foe], arena: WIDE, room: 0 });
    return state;
  };
  const poor = suffer(0), rich = suffer(40);
  assert.ok(poor.core.integrity < 40);
  assert.equal(rich.core.integrity, 100);
  assert.ok(rich.charge > 0 && rich.charge < 100);
});

test("by day energy and new ORBI drift in; nobody arrives in the last seconds of the night, and the dawn burns whoever is left", () => {
  const state = createNight(11, CORE);
  const { gifts, burnt, last } = live(state, () => { state.core.integrity = 100; return false; }, WIDE, PHASE_MS.DAY[0] + PHASE_MS.DUSK[0] + PHASE_MS.NIGHT[0] + 500);
  assert.ok(gifts >= 40, `${gifts}`);
  assert.ok(burnt >= 25);
  assert.ok(last > 5_000);
  assert.equal(state.phase, "DAWN");
});

test("day is bright, night is dark, and between them the light changes little by little", () => {
  const state = createNight(2, CORE);
  let before = 0, jump = 0;
  for (let ms = 0; ms < 95_000; ms += 16) {
    stepNight(state, { deltaMs: 16, pilot: CORE, foes: [], arena: WIDE, room: 0 });
    const now = darkness(state);
    if (state.phase === "DAY") assert.equal(now, 0);
    if (state.phase === "NIGHT") assert.equal(now, 1);
    jump = Math.max(jump, Math.abs(now - before));
    before = now;
  }
  assert.ok(jump < 0.02, `${jump}`);
  const goes = Array.from({ length: 60 }, (_, index) => wantsCore(`foe-${index}`, { x: 500, y: 480 }, { x: 520, y: 480 }));
  assert.ok(goes.filter(Boolean).length > 30 && goes.includes(false));
  assert.ok(wantsCore("foe-0", { x: 100, y: 100 }, { x: 900, y: 800 }), "from afar everybody goes to the light");
});

test("the best run of each realm is remembered, and a broken memory is only an empty one", () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
  const run: RealmRun = { id: "NIGHT", night: { ...createNight(1, CORE), night: 3, phase: "NIGHT" }, endMs: -1 };
  assert.equal(realmSteps(run), 2);
  assert.deepEqual(saveRealmRun(run, false, 200_000), { best: 2, wins: 0, bestMs: 0, silent: 0 });
  assert.deepEqual(saveRealmRun({ ...run, night: { ...run.night, outcome: "WON" } }, true, 250_000), { best: 3, wins: 1, bestMs: 250_000, silent: 0 });
  assert.deepEqual(loadRealmRecord("NIGHT"), { best: 3, wins: 1, bestMs: 250_000, silent: 0 });
  assert.equal(loadRealmRecord("NULA").best, 0);
  store.set("orbi_energy_swarm_realms_v1", "{nothing");
  assert.equal(loadRealmRecord("NIGHT").best, 0);
  delete (globalThis as { localStorage?: unknown }).localStorage;
  for (const { name, line, rule, unit } of Object.values(REALMS)) for (const text of [line, rule, unit]) assert.ok(text.es && text.en && text.es !== text.en && name.es);
});
