import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createMission, projectMissionHint, stepMission, TOWER_CHARGE_MS } from "../src/game/sectorMissions";
import {
  CALLINGS, createSignal, giveSignal, HELPER_SHARE, readSignal, SIGNAL_CREW, SIGNAL_FOLLOW, SIGNAL_LIFE_MS,
  SIGNAL_MAX_STEP, signalPost, stepSignal, type Calling,
} from "../src/game/swarmSignal";

const ENERGIES = ["FOTON", "HYDRO", "TERMO", "MAGNE", "KINETRIX", "AERO", "ATON", "QUANTUM", "H2NOVA"] as const;
const pilot = { x: 800, y: 480 };
const swarm = () => ENERGIES.map((energyId, index) => ({
  id: `m${index}`, energyId, x: pilot.x + Math.cos(index * 0.7) * 70, y: pilot.y + Math.sin(index * 0.7) * 70,
}));
const foe = (x: number, y: number): any => ({
  id: `foe-${x}`, x, y, size: 14, maxHealth: 60, isDead: false, isBoss: false, shootCooldown: 100,
});
const empty = { mission: null, enemies: [], items: [] };

/** The same walk the engine gives them: towards their post, or back to their place. */
const drive = (members: ReturnType<typeof swarm>, over: any = {}) => {
  const state = createSignal();
  let clock = 0;
  const run = (ms: number) => {
    const total = { strikes: 0, stopped: 0, helped: 0, ended: false };
    for (let left = ms; left > 0; left -= 16) {
      clock += 16;
      members.forEach((member, index) => {
        const post = signalPost(state, member.id, clock) ??
          { x: pilot.x + Math.cos(index * 0.7) * 70, y: pilot.y + Math.sin(index * 0.7) * 70 };
        const far = Math.hypot(post.x - member.x, post.y - member.y);
        const rate = Math.min(SIGNAL_FOLLOW, far > 0 ? SIGNAL_MAX_STEP / far : 0);
        member.x += (post.x - member.x) * rate;
        member.y += (post.y - member.y) * rate;
      });
      const step = stepSignal(state, { deltaMs: 16, pilot, members, enemies: [], shots: [], items: [], ...over });
      total.strikes += step.strikes.length; total.stopped += step.stopped.length;
      total.helped += step.helpers.length; total.ended ||= step.ended;
    }
    return total;
  };
  return { state, run };
};
const covering = (members: ReturnType<typeof swarm>) =>
  members.filter((member) => Math.hypot(member.x - pilot.x, member.y - pilot.y) < 110).length;

test("what lies at the point decides, and every energy has a vocation", () => {
  const callings = Object.values(CALLINGS).flatMap(({ energies }) => energies);
  for (const energy of ENERGIES) assert.ok(callings.includes(energy), energy);
  const mission = createMission("TOWERS", 3, "k", pilot);
  const star = mission.nodes[0];
  assert.equal(readSignal(star.x + 90, star.y, { ...empty, mission }).calling, "LIGHT");
  assert.equal(readSignal(300, 300, { ...empty, enemies: [foe(340, 300)] }).calling, "STRIKE");
  assert.equal(readSignal(300, 300, { ...empty, items: [{ x: 330, y: 300 }] }).calling, "FETCH");
  assert.equal(readSignal(300, 300, empty).calling, "COVER");
  const cages = createMission("CAGES", 3, "k", pilot);
  assert.equal(readSignal(cages.nodes[0].x, cages.nodes[0].y, { ...empty, mission: cages }).calling, "BREAK");
});

test("they leave before half a second, cover less while away and come back alone", () => {
  const members = swarm();
  const enemies = [foe(1200, 480)];
  const { state, run } = drive(members, { enemies });
  const answer = giveSignal(state, 1200, 480, pilot, members, { ...empty, enemies });
  assert.equal(answer.kind, "SENT");
  assert.equal(state.crew.length, SIGNAL_CREW);
  const before = covering(members);
  run(480);
  assert.equal(covering(members), before - SIGNAL_CREW, "all of them are already gone");
  const work = run(2_000);
  assert.ok(work.strikes >= 2);
  enemies[0].isDead = true;
  assert.equal(run(1_200).ended, true);
  assert.equal(state.mark, null);
  run(1_400);
  assert.equal(covering(members), before);
});

test("nobody goes if nobody has that vocation, and marking ENERGY calls everyone back", () => {
  const members = swarm().filter((member) => member.energyId === "AERO");
  const state = createSignal();
  assert.deepEqual(giveSignal(state, 300, 300, pilot, members, empty), { kind: "NOBODY", calling: "COVER" });
  assert.equal(state.mark, null);
  giveSignal(state, 300, 300, pilot, swarm(), empty);
  assert.notEqual(state.mark, null);
  assert.equal(giveSignal(state, pilot.x + 20, pilot.y, pilot, swarm(), empty).kind, "RECALL");
  assert.equal(state.crew.length, 0);
});

test("each vocation does its job", () => {
  const seen = new Set<Calling>();
  { // COVER stops shots, one by one.
    const members = swarm();
    const shots = Array.from({ length: 4 }, (_, index) => ({
      x: 400 + index * 10, y: 480, vx: 0, vy: 0, damage: 4, life: 9e9, fromPlayer: false, color: "#f00",
    }));
    const { state, run } = drive(members, { shots });
    giveSignal(state, 420, 480, pilot, members, empty);
    seen.add(state.mark!.calling);
    assert.equal(run(1_800).stopped, 4);
  }
  { // FETCH brings crystals to ENERGY, and they keep coming after the crew leaves.
    const members = swarm();
    const items = [{ x: 420, y: 500 }, { x: 470, y: 460 }];
    const { state, run } = drive(members, { items });
    giveSignal(state, 430, 490, pilot, members, { ...empty, items });
    seen.add(state.mark!.calling);
    run(2_600);
    for (const item of items) assert.ok(Math.hypot(item.x - pilot.x, item.y - pilot.y) < 40, JSON.stringify(item));
  }
  { // LIGHT wakes a star from afar, slower than ENERGY.
    const members = swarm();
    const mission = createMission("TOWERS", 3, "k", pilot);
    const star = mission.nodes.find((node) => Math.hypot(node.x - pilot.x, node.y - pilot.y) > 200)!;
    const { state, run } = drive(members);
    giveSignal(state, star.x, star.y, pilot, members, { ...empty, mission });
    seen.add(state.mark!.calling);
    let ms = 0;
    for (; !star.done && ms < SIGNAL_LIFE_MS; ms += 16) {
      const helpers = run(16).helped ? [{ x: star.x, y: star.y }] : [];
      stepMission(mission, { deltaMs: 16, ...pilot, dashing: true, wasHit: false, enemies: [], helpers, helperShare: HELPER_SHARE });
      if (star.progress > 0.2 && !star.done) assert.equal(projectMissionHint(mission, pilot.x, pilot.y)?.working, true);
    }
    assert.ok(star.done && ms > TOWER_CHARGE_MS, `${ms}`);
    assert.equal(run(1_000).ended, true);
  }
  assert.equal(seen.size, 3);
});

test("the rules stay pure, and the order needs no new button", () => {
  const rules = readFileSync(new URL("../src/game/swarmSignal.ts", import.meta.url), "utf8");
  assert.doesNotMatch(rules, /Math\.random\(|document\.|window\.|\.health\b/);
  const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
  assert.match(engine, /e\.pointerType === "mouse" && e\.button === 2\) \{ sendSignal\(worldX, worldY\); return; \}/);
  assert.match(engine, /if \(orders\) \{ sendSignal\(worldX, worldY\); return; \}/);
  assert.match(engine, /key === "G"/);
});
