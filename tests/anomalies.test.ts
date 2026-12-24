import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  ANOMALIES, anomalyClock, anomalyFireRate, anomalyHeals, ALTERNATE_MS, createAnomaly, holdsAnomaly,
  isCompatible, KINETIC_PATIENCE_MS, lastBreath, offerAnomaly, stepAnomaly, TIDE_PERIOD_MS, type AnomalyId,
} from "../src/game/anomalies";
import { createCampaignPlan } from "./helpers/anomaly-scenes";
import { gateOffer, openPortals, PORTAL_OPEN_MS, stepPortals } from "../src/game/sectorPortals";

const pilot = { x: 800, y: 480 };
const foe = (x = 1100, y = 480): any => ({
  id: "f", x, y, size: 14, health: 40, maxHealth: 40, speed: 1.4, isDead: false, isBoss: false,
});
const shot = (fromPlayer = true): any => ({
  id: "s", x: 500, y: 300, vx: 6, vy: 0, damage: 10, life: 1000, maxLife: 1000, fromPlayer,
});
const live = (id: AnomalyId, ms: number, over: any = {}) => {
  const state = createAnomaly(id, 3);
  const total = { impacts: 0, shifts: 0 };
  for (let left = ms; left > 0; left -= 16.6) {
    const step = stepAnomaly(state, {
      deltaMs: 16.6, nowMs: 1000, pilot, moved: 3, members: [], enemies: [], shots: [], items: [], ...over,
    });
    total.impacts += step.impacts.length;
    total.shifts += Number(step.shift);
  }
  return { state, ...total };
};

test("twelve rules, each with its clause, its pay and both languages", () => {
  assert.equal(ANOMALIES.length, 12);
  assert.equal(new Set(ANOMALIES.map(({ id }) => id)).size, 12);
  for (const item of ANOMALIES) {
    assert.ok(item.avoids.length > 0, `${item.id} says what it cannot meet`);
    assert.ok(item.short.es.length <= 28 && item.short.en.length <= 28, item.short.es);
    assert.ok(item.rule.es.length <= 72 && item.rule.en.length <= 72, item.rule.es);
    assert.notEqual(item.name.es, item.name.en);
  }
  for (const reward of ["UPGRADES", "CORES", "CREDITS"]) {
    assert.equal(ANOMALIES.filter((item) => item.reward === reward).length, 4);
  }
});

test("10,000 sectors: an anomaly never meets what it cannot live with", () => {
  const met = new Map<string, number>();
  let offered = 0;
  for (const { sector, scene, seed } of createCampaignPlan(10_000)) {
    const item = offerAnomaly(sector, seed, scene);
    assert.equal(Boolean(item), holdsAnomaly(sector), `sector ${sector} always finds one`);
    if (!item) continue;
    offered += 1;
    met.set(item.id, (met.get(item.id) ?? 0) + 1);
    assert.ok(isCompatible(item, scene));
    for (const mutator of scene.mutators) assert.ok(!(item.avoids as readonly string[]).includes(mutator), `${item.id} + ${mutator}`);
    assert.ok(!(item.avoids as readonly string[]).includes(scene.law), `${item.id} + ${scene.law}`);
  }
  assert.ok(offered > 4_000);
  assert.equal(met.size, 12, "all of them appear");
});

test("a run sees different anomalies, and the same seed sees the same ones", () => {
  const scene = { mutators: [], law: "NONE" as const, mission: null };
  for (let seed = 0; seed < 12; seed += 1) {
    const run = [3, 5, 7, 9].map((sector) => offerAnomaly(sector, seed, scene)!.id);
    assert.equal(new Set(run).size, 4);
    assert.deepEqual(run, [3, 5, 7, 9].map((sector) => offerAnomaly(sector, seed, scene)!.id));
  }
});

test("each rule changes what it says, and nothing else is needed to feel it", () => {
  const still = live("KINETIC", KINETIC_PATIENCE_MS + 100, { moved: 0 });
  assert.equal(anomalyFireRate(still.state), 0);
  assert.ok(anomalyFireRate(live("KINETIC", 100).state) > 1);

  const heavy = [shot(), shot(false), { ...shot(false), vx: 0, vy: 0 }];
  live("HEAVY_LIGHT", 500, { shots: heavy });
  assert.ok(heavy[0].vy > heavy[1].vy && heavy[1].vy > 0.5);
  assert.equal(heavy[2].vy, 0, "a mine on the ground does not fall");

  const slow = [shot()];
  live("SLOW_LIGHT", 200, { shots: slow });
  assert.equal(slow[0].vx, 3, "once, not every frame");
  assert.ok(slow[0].vx * slow[0].life > 6 * 1000 * 0.9, "and it still reaches as far");

  const short = [shot(), shot(false)];
  live("SHORT_LIGHT", 200, { shots: short });
  assert.ok(short[0].damage > 18 && short[0].life < 450);
  assert.equal(short[1].damage, 10);

  const spin = live("SPIN", 1_000, { enemies: [foe(830)], members: [{ x: 826, y: 480, size: 12 }] });
  assert.ok(spin.state.angle > 2 && spin.impacts >= 3);

  const [near, crystal] = [foe(), { x: 1000, y: 480 }];
  live("CENTRE", 1_000, { enemies: [near], items: [crystal] });
  assert.ok(near.x < 1_080 && crystal.x < 860);

  assert.equal(live("ALTERNATING", ALTERNATE_MS * 2 + 200).shifts, 2);
  const [giant, tiny, boss] = [foe(), foe(), { ...foe(), isBoss: true }];
  live("GIANTS", 300, { enemies: [giant, boss] });
  live("MINIATURE", 300, { enemies: [tiny] });
  assert.ok(giant.size > 20 && giant.health > 60 && giant.speed < 1.1);
  assert.ok(tiny.size < 10 && tiny.health < 30 && tiny.speed > 1.6);
  assert.equal(boss.size, 14, "bosses keep their own size");

  const tide = live("TIDE_CLOCK", 16).state;
  let sum = 0;
  for (let ms = 0; ms < TIDE_PERIOD_MS; ms += 10) sum += anomalyClock({ ...tide, ageMs: ms });
  assert.ok(Math.abs(sum / (TIDE_PERIOD_MS / 10) - 1) < 0.01, "time is lent, not given");

  assert.equal(anomalyHeals(createAnomaly("HARVEST", 3)), false);
  assert.equal(anomalyHeals(createAnomaly("SPIN", 3)), true);
  const breath = live("LAST_BREATH", 1_000).state;
  assert.equal(lastBreath(breath, { x: 830, y: 480 }, pilot), null, "never at point-blank range");
  assert.ok(lastBreath(breath, { x: 1200, y: 480 }, pilot)!.vx < 0);
  assert.equal(lastBreath(breath, { x: 1200, y: 480 }, pilot), null, "not all at once");
});

test("the gate says the rule and the pay, and flying in signs it", () => {
  const view = { left: 360, top: 240, right: 1250, bottom: 720 };
  const item = ANOMALIES[1];
  const state = openPortals(5, 800, 480, view, item);
  const gate = state.portals[2];
  assert.equal(gate.kind, "ANOMALY");
  assert.equal(state.portals[1].kind, "CALM", "there is always a quiet way");
  assert.equal(gateOffer(gate).threat.es, item.short.es);
  assert.equal(stepPortals(state, gate.x, gate.y, PORTAL_OPEN_MS + 1), "ANOMALY");
  assert.equal(state.anomaly, item);
  assert.ok(openPortals(5, 800, 480, view).portals.every(({ kind }) => kind !== "ANOMALY"));
  const rules = readFileSync(new URL("../src/game/anomalies.ts", import.meta.url), "utf8");
  assert.doesNotMatch(rules, /Math\.random\(|document\.|window\./);
});
