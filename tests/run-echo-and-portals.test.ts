import assert from "node:assert/strict";
import test from "node:test";
import {
  createEcho, createEchoRecord, ECHO_DASH_MS, ECHO_DASH_SPEED, ECHO_WINDUP_MS, echoSectorFor,
  parseEchoRecord, shedEchoOrbs, stepEcho,
} from "../src/game/runEcho";
import {
  keepPortalsInView, offerPortals, openPortals, opensPortals, PORTAL_OFFERS, PORTAL_OPEN_MS, PORTAL_REACH, stepPortals,
} from "../src/game/sectorPortals";
import { FormationType, type OrbiMember } from "../src/game/types";

const FRAME = 1000 / 60;
const swarm = (["FOTON", "HYDRO", "AERO", "GAIA", "ATON"] as const).map((energyId, index) => ({
  energyId, level: index + 1 })) as unknown as OrbiMember[];
const record = () => createEchoRecord(swarm, FormationType.DELTA, 7, 12_345)!;

test("an echo is the swarm you lost, strongest first and without GAIA", () => {
  const echo = record();
  assert.deepEqual(echo.orbs.map((orb) => orb.energyId), ["ATON", "AERO", "HYDRO", "FOTON"]);
  assert.equal(echo.formation, FormationType.DELTA);
  assert.equal(createEchoRecord(swarm.slice(0, 2), FormationType.LINE, 7, 0), null, "too small to haunt");
  assert.equal(createEchoRecord(swarm, FormationType.LINE, 1, 0), null);
});

test("a saved echo survives a round trip and damaged storage is ignored", () => {
  const echo = record();
  assert.deepEqual(parseEchoRecord(JSON.stringify(echo)), echo);
  for (const raw of [null, "", "{", "[]", "7", JSON.stringify({ ...echo, version: 2 }),
    JSON.stringify({ ...echo, formation: "CUBE" }), JSON.stringify({ ...echo, orbs: "x" }),
    JSON.stringify({ ...echo, orbs: [null, { energyId: "NOPE", level: 3 }] })]) {
    assert.equal(parseEchoRecord(raw), null, String(raw));
  }
});

test("it waits near the place of the defeat and never on a boss sector", () => {
  for (let sector = 2; sector < 60; sector += 1) {
    const echo = { ...record(), sector };
    const campaign = echoSectorFor(echo, false);
    assert.ok(campaign >= 3 && campaign <= 9);
    const infinite = echoSectorFor(echo, true);
    assert.ok(infinite >= 12 && infinite <= 14);
  }
});

test("its charge is announced and can be sidestepped", () => {
  const state = createEcho(record());
  const self = { x: 600, y: 480 };
  const player = { x: 780, y: 480 };
  let windupAt = -1, dashAt = -1, closest = Infinity;
  for (let t = 0; t < 7_000 && state.phase !== "REEL"; t += FRAME) {
    const step = stepEcho(state, self, player, FRAME, 1.55);
    self.x = step.x; self.y = step.y;
    if (step.windup) windupAt = t;
    if (step.dashed) dashAt = t;
    // From the warning on, ENERGY simply walks sideways to the drawn path.
    if (windupAt >= 0) { player.x -= state.dashY * 2.8; player.y += state.dashX * 2.8; }
    if (dashAt >= 0) closest = Math.min(closest, Math.hypot(self.x - player.x, self.y - player.y));
  }
  assert.ok(windupAt > 0 && dashAt - windupAt >= ECHO_WINDUP_MS - FRAME * 2);
  assert.ok(closest > 41, `dodged by ${closest}`);
  assert.ok(ECHO_DASH_SPEED * ECHO_DASH_MS / 16.6 < 240);
  assert.equal(state.phase, "REEL", "a missed charge leaves it exposed");
});

test("its orbs fall away with its health, each one exactly once", () => {
  const state = createEcho(record());
  assert.deepEqual(shedEchoOrbs(state, 1), []);
  const freed = [0.8, 0.74, 0.5, 0.5, 0.1, 0].flatMap((ratio) => shedEchoOrbs(state, ratio));
  assert.equal(freed.length, 4);
  assert.equal(new Set(freed.map((orb) => orb.energyId)).size, 4);
  assert.equal(state.alive, 0);
  assert.equal(stepEcho(state, { x: 1, y: 1 }, { x: 300, y: 1 }, 5_000, 1).fire, null);
});

test("gates always offer a rest and two different risks, on screen and out of reach", () => {
  const pairs = new Set<string>();
  for (let sector = 3; sector < 60; sector += 1) {
    const kinds = offerPortals(sector);
    assert.equal(kinds[1], "CALM");
    assert.equal(new Set(kinds).size, 3, String(sector));
    pairs.add([kinds[0], kinds[2]].sort().join());
    for (const [x, y] of [[20, 20], [1580, 940], [800, 480], [800, 90], [60, 900]] as const) {
      // A phone view around a camera that lags behind ENERGY.
      const left = Math.max(0, Math.min(1600 - 1040, x - 420)), top = Math.max(0, Math.min(960 - 445, y - 130));
      const view = { left, top, right: left + 1040, bottom: top + 445 };
      const state = openPortals(sector, x, y, view);
      for (const portal of state.portals) {
        assert.ok(portal.x - 60 >= view.left && portal.x + 60 <= view.right, `${x},${y}`);
        assert.ok(portal.y - 60 >= view.top && portal.y + 95 <= view.bottom, `${x},${y}`);
        assert.ok(Math.hypot(portal.x - x, portal.y - y) > PORTAL_REACH + 8, `${x},${y} too close`);
      }
    }
  }
  // The camera moves on: the row follows it whole.
  const state = openPortals(4, 500, 480, { left: 0, top: 240, right: 1000, bottom: 700 });
  const gap = state.portals[2].x - state.portals[0].x;
  for (let i = 0; i < 90; i += 1) {
    keepPortalsInView(state, { left: 600, top: 400, right: 1600, bottom: 860 }, FRAME);
  }
  assert.ok(state.portals.every((gate) => gate.x > 684 && gate.x < 1516 && gate.y > 477 && gate.y < 757));
  assert.ok(Math.abs(state.portals[2].x - state.portals[0].x - gap) < 1e-6);
  assert.ok(pairs.size >= 5, "routes vary along a run");
  assert.equal(opensPortals(2, false), false);
  assert.equal(opensPortals(3, false), true);
  assert.equal(opensPortals(10, true), false);
});

test("a gate is chosen by flying into it, once, and ignoring them is valid", () => {
  const view = { left: 360, top: 240, right: 1250, bottom: 720 };
  const state = openPortals(5, 800, 480, view);
  const gate = state.portals[2];
  assert.equal(stepPortals(state, gate.x, gate.y, PORTAL_OPEN_MS / 2), null, "still opening");
  assert.equal(stepPortals(state, 800, 480, PORTAL_OPEN_MS), null);
  assert.equal(stepPortals(state, gate.x + 10, gate.y, FRAME), gate.kind);
  assert.equal(stepPortals(state, gate.x, gate.y, FRAME), null);
  for (const offer of Object.values(PORTAL_OFFERS)) {
    assert.notEqual(offer.threat.es, offer.threat.en);
    assert.ok(offer.reward.es.length <= 18 && offer.threat.es.length <= 22);
  }
});
