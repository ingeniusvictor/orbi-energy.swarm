import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BAR, BEAT_MARGIN_MS, BEATS_AHEAD, beatShare, cacophonyDamage, createCacophony, heldParts, isMute, loose, ORBIT, PARTS, stepCacophony, type CacophonyState,
} from "../src/game/bossCacophony";
import {
  composeBlow, createReverse, REVERSE_BLOWS, REVERSE_ENERGIES, REVERSE_WARN_MS, reverseDamage, reverseEnergies, stepReverse, type ReverseEnergy,
} from "../src/game/bossReverse";
import { blowOmens, touches, type Blow } from "../src/game/bossShapes";
import { duelBlows, duelDamage, isDuelBoss, stepDuelBoss, birthOf } from "../src/game/duelBosses";
import { CREATURES } from "../src/game/bestiary";
import { getBossChassisProfile, isAnchoredWorldBoss } from "../src/game/bossChassis";
import { localizeBossText } from "../src/game/combatText";
import { describeWaveIntro } from "../src/game/briefingText";
import { getWaveConfig } from "../src/game/waveDirector";
import { DUEL_ORDER } from "../src/game/forgedEnemies";
import { selectInfiniteWorldBoss } from "../src/game/infiniteWorldDirector";
import { foeName } from "../src/game/nexusTalk";
import { OMEN_LIMIT } from "../src/game/omens";
import { EnemyType, type Enemy, type OrbiEnergyId } from "../src/game/types";

const dice = (seed: number) => () => (seed = Math.imul(seed ^ seed >>> 15, 2_246_822_519) + 1 >>> 0) / 4_294_967_296;
const boss = { x: 800, y: 240 }, pilot = { x: 800, y: 520 };

test("El Reverso only uses what you left out; with everything on board, the three you raised the least", () => {
  let missing = 0, full = 0;
  for (let seed = 1; seed <= 100; seed += 1) {
    const roll = dice(seed * 91), size = 1 + Math.floor(roll() * 18);
    const swarm = Array.from({ length: size }, () => ({ energyId: REVERSE_ENERGIES[Math.floor(roll() * 9)] as OrbiEnergyId, level: 1 + Math.floor(roll() * 8) }));
    if (seed % 3 === 0) for (const energyId of REVERSE_ENERGIES) swarm.push({ energyId, level: 1 + Math.floor(roll() * 8) });
    const chosen = reverseEnergies(swarm), carried = new Set(swarm.map(({ energyId }) => energyId));
    assert.deepEqual(chosen, reverseEnergies([...swarm].reverse()), "the order of the swarm does not matter");
    if (carried.size < 9) {
      missing += 1;
      assert.ok(chosen.length >= 1 && chosen.length <= 3 && chosen.every((energy) => !carried.has(energy)));
    } else {
      full += 1;
      const best = (energy: ReverseEnergy) => Math.max(...swarm.filter((one) => one.energyId === energy).map(({ level }) => level));
      assert.equal(chosen.length, 3);
      const worst = Math.max(...chosen.map(best));
      for (const other of REVERSE_ENERGIES) if (!chosen.includes(other)) assert.ok(best(other) >= worst);
    }
    // And in the fight nothing else is ever heard.
    const state = createReverse(chosen);
    for (let ms = 0; ms < 40_000; ms += 1_000 / 30) {
      stepReverse(state, boss, { x: 800 + Math.sin(ms / 900) * 300, y: 500 }, 1_000 / 30, ms < 14_000 ? 1 : ms < 27_000 ? 2 : 3);
      for (const { energy } of state.blows) assert.ok((chosen as readonly string[]).includes(energy));
    }
  }
  assert.ok(missing > 40 && full > 25);
});

test("each of the nine energies strikes in its own way, always announced and never everywhere", () => {
  const drawn = new Set<string>();
  for (const energy of REVERSE_ENERGIES) for (const at of [pilot, { x: 1_100, y: 300 }, { x: 640, y: 200 }]) {
    const blows = composeBlow(energy, boss, at, 1, 12);
    assert.ok(blows.length >= 1 && blows.length <= 9, energy);
    for (const one of blows) assert.ok(one.warnMs >= REVERSE_WARN_MS && one.inMs === one.warnMs, energy);
    if (at === pilot) drawn.add(blows.map(({ shape }) => shape.kind).sort().join());
    // There is always somewhere to be, close enough to reach in time (ENERGY flies about 4 units per frame).
    let safe = false;
    for (let turn = 0; turn < 24 && !safe; turn += 1) for (const reach of [0, 60, 110, 170]) {
      const spot = { x: at.x + Math.cos(turn / 24 * Math.PI * 2) * reach, y: at.y + Math.sin(turn / 24 * Math.PI * 2) * reach };
      if (blows.every((one) => !touches(one, spot, 9))) safe = true;
    }
    assert.ok(safe, `${energy} leaves no way out`);
  }
  assert.ok(drawn.size >= 6);
  for (const { es, en } of Object.values(REVERSE_BLOWS)) assert.notEqual(es, en);
});

test("El Reverso is open after each blow, and to whoever reacts with what it uses", () => {
  const state = createReverse(["HYDRO"]);
  state.speaking = ["HYDRO"];
  assert.ok(reverseDamage(state, "TERMO") > reverseDamage(state, "FOTON"));
  state.stage = "DAZZLED";
  assert.ok(reverseDamage(state, undefined) > 2);
  let dazzled = 0;
  const other = createReverse(["FOTON", "ATON"]);
  for (let ms = 0; ms < 30_000; ms += 1_000 / 60) if (stepReverse(other, boss, pilot, 1_000 / 60, 1).dazzled) dazzled += 1;
  assert.ok(dazzled >= 5, `${dazzled}`);
});

const SWARM = REVERSE_ENERGIES.map((energyId, index) => ({ energyId: energyId as OrbiEnergyId, x: 760 + index * 10, y: 520 }));
const play = (delta: number, seconds: number, over: { beatMs?: number; music?: (ms: number) => number | null; swarm?: typeof SWARM; at?: (state: CacophonyState, ms: number) => { x: number; y: number }; phase?: 1 | 2 | 3 } = {}) => {
  const state = createCacophony(over.beatMs ?? 524), landed: { blow: Blow; offMs: number }[] = [];
  for (let ms = 0; ms < seconds * 1_000; ms += delta) {
    const step = stepCacophony(state, { deltaMs: delta, boss, pilot: over.at?.(state, ms) ?? pilot, phase: over.phase ?? 3, swarm: over.swarm ?? SWARM, musicInMs: over.music?.(ms) ?? null });
    const share = state.songMs % state.beatMs;
    for (const blow of step.landed) landed.push({ blow, offMs: Math.min(share, state.beatMs - share) });
  }
  return { state, landed };
};

test("everything La Cacofonía does lands on the beat, within fifty milliseconds, at any frame rate", () => {
  for (const delta of [1_000 / 144, 1_000 / 60, 1_000 / 30, 1_000 / 21]) for (const beatMs of [454, 480, 524, 589]) {
    const { landed } = play(delta, 40, { beatMs });
    assert.ok(landed.length > 100);
    for (const { offMs, blow } of landed) {
      assert.ok(offMs <= BEAT_MARGIN_MS, `${offMs.toFixed(1)} ms off at ${delta.toFixed(1)} ms per frame`);
      assert.ok(blow.warnMs >= beatMs * BEATS_AHEAD - delta - 1 && blow.warnMs >= 850, "two beats to read it");
    }
  }
});

test("it leans towards the music that is playing, and stays on the beat while it does", () => {
  // The band is a third of a beat ahead, and its clock is not ours.
  const beatMs = 524, music = (ms: number) => beatMs - (ms * 1.0004 + 190) % beatMs;
  const { state, landed } = play(1_000 / 60, 30, { beatMs, music });
  for (const { offMs } of landed) assert.ok(offMs <= BEAT_MARGIN_MS, `${offMs}`);
  const own = beatMs - state.songMs % beatMs, heard = music(30_000), gap = Math.abs(((own - heard) % beatMs + beatMs * 1.5) % beatMs - beatMs / 2);
  assert.ok(gap < BEAT_MARGIN_MS, `${gap.toFixed(1)} ms from what is heard`);
});

test("it steals up to three instruments; touching one brings it back and its attack is never heard again", () => {
  const { state } = play(1_000 / 60, 3);
  assert.equal(heldParts(state).length, 3);
  assert.deepEqual(state.stolen.map(({ part }) => part), PARTS);
  const taken = state.stolen[1];
  assert.ok(isMute(state, taken.energy));
  assert.ok(Math.abs(Math.hypot(taken.x - boss.x, taken.y - boss.y) - ORBIT) < 1);
  const step = stepCacophony(state, { deltaMs: 16, boss, pilot: { x: taken.x, y: taken.y }, phase: 3, swarm: SWARM, musicInMs: null });
  assert.equal(step.took, taken);
  assert.ok(!isMute(state, taken.energy));
  assert.ok(cacophonyDamage(state) > 2, "losing it hurts");
  // The others are clutched until it has played a bar again: they cannot be taken one after another in a breath.
  const [other] = heldParts(state);
  assert.equal(stepCacophony(state, { deltaMs: 16, boss, pilot: { x: other.x, y: other.y }, phase: 3, swarm: SWARM, musicInMs: null }).took, null);
  const heard = new Set<string>();
  for (let ms = 0; ms < 20_000; ms += 16) {
    stepCacophony(state, { deltaMs: 16, boss, pilot, phase: 3, swarm: SWARM, musicInMs: null });
    for (const { shape } of state.blows) heard.add(shape.kind);
  }
  assert.deepEqual([...heard].sort(), ["DISC", "RING"], "no more strings");
  assert.equal(loose(state), 1);
  assert.equal(stepCacophony(state, { deltaMs: 16, boss, pilot: { x: other.x, y: other.y }, phase: 3, swarm: SWARM, musicInMs: null }).took, other);
});

test("without instruments it is silent and open, and then it steals others", () => {
  const state = createCacophony(524), first = new Set<string>();
  let silence = 0, blowsInSilence = 0, seen = 0;
  for (let ms = 0; ms < 60_000 && state.rounds < 3; ms += 16) {
    const goal = heldParts(state).find(({ flyMs }) => flyMs <= 0);
    const step = stepCacophony(state, { deltaMs: 16, boss, pilot: goal ? { x: goal.x, y: goal.y } : pilot, phase: 2, swarm: SWARM, musicInMs: null });
    if (step.silence) silence += 1;
    if (state.stolen.length === 0) { seen += 1; blowsInSilence += state.blows.length; }
    if (step.stole.length && state.rounds === 1) step.stole.forEach(({ energy }) => first.add(energy));
    if (step.stole.length && state.rounds === 2) assert.ok(step.stole.every(({ energy }) => !first.has(energy)), "it takes others");
  }
  assert.ok(silence >= 2 && seen > 300);
  assert.equal(blowsInSilence, 0);
});

test("somebody always keeps an instrument, and a lonely swarm is not robbed", () => {
  assert.equal(play(16, 3, { swarm: SWARM.slice(0, 1) }).state.stolen.length, 0);
  assert.equal(play(16, 3, { swarm: SWARM.slice(0, 2) }).state.stolen.length, 1);
  assert.equal(play(16, 3, { swarm: SWARM.slice(0, 3) }).state.stolen.length, 2);
});

test("the beat can be seen: it moves evenly and never asks to be heard", () => {
  const { state } = play(1_000 / 60, 5);
  const before = beatShare(state);
  stepCacophony(state, { deltaMs: 10, boss, pilot, phase: 1, swarm: SWARM, musicInMs: null });
  assert.ok(Math.abs((beatShare(state) - before + 1) % 1 - 10 / 524) < 1e-6);
  const art = readFileSync(new URL("../src/game/duelBossArt.ts", import.meta.url), "utf8");
  assert.match(art, /beatShare\(/);
  assert.match(art, /beatInBar\(/);
  assert.ok(BAR === 4);
});

test("the warnings are the ones the pilot already knows, and they fit", () => {
  for (const phase of [1, 2, 3] as const) {
    const state = createCacophony(524), other = createReverse(["AERO", "H2NOVA", "ATON"]);
    for (let ms = 0; ms < 30_000; ms += 33) {
      stepCacophony(state, { deltaMs: 33, boss, pilot, phase, swarm: SWARM, musicInMs: null });
      stepReverse(other, boss, pilot, 33, phase);
      for (const blows of [state.blows, other.blows]) {
        const omens = blowOmens(blows, "boss");
        assert.ok(omens.length < OMEN_LIMIT);
        for (const { progress, shape } of omens) assert.ok(progress >= 0 && progress <= 1 && ["SPOT", "RING", "LANE"].includes(shape));
      }
    }
  }
});

const engine = readFileSync(new URL("../src/game/EnergySwarmGame.tsx", import.meta.url), "utf8");
const born = (id: "REVERSE" | "CACOPHONY"): Enemy => {
  const profile = getBossChassisProfile(id);
  return { ...boss, id, type: profile.enemyType, bossChassis: id, health: 1_000, maxHealth: 1_000, bossPhase: 1, ...birthOf(id, SWARM.map((one) => ({ ...one, level: 1 })), "CAMPAIGN") } as unknown as Enemy;
};
const INPUT = { deltaMs: 16, pilot: { ...pilot }, swarm: SWARM, musicInMs: null, mirrorRoom: 250 };

test("a new phase is announced with nothing in the air, and phases end where the life bar is cut", () => {
  for (const id of ["REVERSE", "CACOPHONY"] as const) {
    const foe = born(id);
    for (let ms = 0; ms < 4_000; ms += 16) stepDuelBoss(foe, INPUT);
    foe.health = 701;
    assert.equal(stepDuelBoss(foe, INPUT).phase, null);
    foe.health = 700;
    assert.equal(stepDuelBoss(foe, INPUT).phase, 2);
    assert.equal(duelBlows(foe).length, 0);
    for (let ms = 0; ms < 1_000; ms += 16) assert.equal(stepDuelBoss(foe, INPUT).hits.length, 0);
    foe.health = 350;
    assert.equal(stepDuelBoss(foe, INPUT).phase, 3);
    foe.health = 900;
    assert.equal(stepDuelBoss(foe, INPUT).phase, null, "it never goes back");
  }
});

test("the mirror stands where you would be on the other side, never moves while it strikes and never leaves the picture", () => {
  for (const mirrorRoom of [105, 250]) {
    const foe = born("REVERSE"), at = { x: 1_300, y: 500 };
    for (let ms = 0; ms < 20_000; ms += 16) {
      const x = foe.x, striking = foe.reverse!.stage === "STRIKE";
      if (ms > 10_000) at.x = 300;
      stepDuelBoss(foe, { ...INPUT, pilot: at, mirrorRoom });
      if (striking && foe.reverse!.stage === "STRIKE") assert.equal(foe.x, x);
      assert.ok(Math.abs(foe.x - boss.x) <= mirrorRoom + 1e-6);
      if (ms > 8_000 && ms < 10_000) assert.ok(foe.x < boss.x, "you are on the right, it is on the left");
    }
    assert.ok(foe.x > boss.x);
  }
});

/** How far inside a blow a point is, with a little room to spare; below zero it is out. */
const depth = ({ shape }: Blow, x: number, y: number): number => {
  const dx = x - shape.x, dy = y - shape.y, far = Math.hypot(dx, dy);
  if (shape.kind === "DISC") return shape.reach + 14 - far;
  if (shape.kind === "RING") return shape.half + 14 - Math.abs(far - shape.reach);
  const along = dx * Math.cos(shape.angle) + dy * Math.sin(shape.angle);
  return along < -14 || along > shape.reach + 14 ? -1 : shape.half + 14 - Math.abs(dx * Math.sin(shape.angle) - dy * Math.cos(shape.angle));
};
/** A pilot that only looks at what is drawn: it steps out of whatever is about to fall, by the shortest way, and otherwise goes to its goal. */
const fly = (me: { x: number; y: number }, blows: readonly Blow[], goal: { x: number; y: number }, from = boss): void => {
  const coming = blows.filter(({ inMs, holdMs }) => inMs < 900 && inMs > -holdMs), pace = 5 * 16 / 16.6;
  let best = { ...me }, score = Infinity;
  for (let turn = 0; turn <= 24; turn += 1) {
    const reach = turn === 24 ? 0 : pace, x = me.x + Math.cos(turn / 12 * Math.PI) * reach, y = me.y + Math.sin(turn / 12 * Math.PI) * reach;
    const danger = coming.reduce((sum, one) => sum + Math.max(0, depth(one, x, y)) * (4 + 14 * (1 - Math.max(0, one.inMs) / 900)), 0);
    const cost = danger + Math.max(0, 84 - Math.hypot(x - from.x, y - from.y)) * 40 + Math.hypot(goal.x - x, goal.y - y);
    if (cost < score) { score = cost; best = { x, y }; }
  }
  me.x = best.x; me.y = best.y;
};

test("whatever you left out, even all of it at once can be dodged by looking", () => {
  let hits = 0, blows = 0, worst = 0;
  for (let a = 0; a < 9; a += 1) for (let b = a + 1; b < 9; b += 1) for (let c = b + 1; c < 9; c += 1) {
    const state = createReverse([REVERSE_ENERGIES[a], REVERSE_ENERGIES[b], REVERSE_ENERGIES[c]]), me = { x: 800, y: 500 };
    let own = 0, safe = 0;
    for (let ms = 0; ms < 30_000; ms += 16) {
      const step = stepReverse(state, boss, me, 16, 3);
      if (step.pull) { me.x += step.pull.x; me.y += step.pull.y; }
      // After a hit the shield cannot be hurt again for a moment, as in the game.
      if (step.hits.length > 0 && ms >= safe) { own += 1; safe = ms + 800; }
      blows += step.landed;
      fly(me, state.blows, { x: 800, y: 470 });
    }
    hits += own;
    worst = Math.max(worst, own);
  }
  assert.ok(blows > 84 * 20, `${blows} blows`);
  assert.ok(hits / 84 <= 1.5 && worst <= 5, `${hits} hits in 84 fights of thirty seconds, ${worst} in the worst`);
});

test("a pilot who only looks can beat La Cacofonía: no sound enters its rules", () => {
  const foe = born("CACOPHONY"), me = { x: 800, y: 560 };
  let hits = 0, ms = 0;
  for (; ms < 180_000 && foe.health > 0; ms += 16) {
    const state = foe.cacophony!;
    const goal = heldParts(state).filter(({ flyMs }) => flyMs <= 0).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
    fly(me, state.blows, goal && loose(state) >= 1 ? goal : { x: 800, y: 470 });
    hits += stepDuelBoss(foe, { ...INPUT, pilot: me }).hits.length;
    foe.health -= 0.22 * duelDamage(foe, "FOTON");
  }
  assert.ok(foe.health <= 0 && foe.cacophony!.recovered >= 3, `${ms} ms, ${foe.cacophony!.recovered} recovered`);
  assert.ok(hits <= 6, `${hits} hits`);
  const source = readFileSync(new URL("../src/game/bossCacophony.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /from "\.\/audio"|AudioContext/);
});

test("in Infinite the three worlds go first, and every seventy-fifth sector is still the Devourer's", () => {
  assert.deepEqual([20, 30, 40, 50].map(selectInfiniteWorldBoss), ["ASTERIA_ARCHON", "FERRUM_OMEGA", "PYRA_SOLFERNAX", null]);
  assert.equal(selectInfiniteWorldBoss(60), "REVERSE");
  assert.equal(selectInfiniteWorldBoss(75), null);
  assert.equal(selectInfiniteWorldBoss(90), "CACOPHONY");
  assert.equal(selectInfiniteWorldBoss(120), "REVERSE");
  assert.equal(selectInfiniteWorldBoss(150), null);
});

test("both have a page, a portrait, a name in each language and their own picture", () => {
  for (const type of [EnemyType.BOSS_REVERSE, EnemyType.BOSS_CACOPHONY]) {
    assert.ok(CREATURES.find((one) => one.type === type)?.boss);
    assert.ok((DUEL_ORDER as readonly string[]).includes(type));
    assert.ok(isAnchoredWorldBoss(type));
  }
  assert.equal(foeName(EnemyType.BOSS_REVERSE).es, "el Reverso");
  assert.equal(foeName(EnemyType.BOSS_CACOPHONY).es, "la Cacofonía");
  for (const id of ["REVERSE", "CACOPHONY"] as const) {
    assert.ok(isDuelBoss(id));
    const { displayName } = getBossChassisProfile(id);
    assert.notEqual(localizeBossText(displayName, "es"), displayName);
    for (const language of ["es", "en"] as const) {
      const intro = describeWaveIntro({ ...getWaveConfig(10)!, displayName }, language);
      assert.equal(intro.title, localizeBossText(displayName, language));
      assert.ok(intro.advice.length > 40);
    }
  }
  assert.ok(!isDuelBoss("DEVOURER") && !isDuelBoss(undefined));
});

test("the engine keeps one damage, one warning and one swarm for them", () => {
  assert.match(engine, /if \(isDuelBoss\(boss\.bossChassis\)\) \{ updateDuelBoss\(boss, boss\.bossChassis, delta\); return; \}/);
  assert.match(engine, /damagePlayerFromBoss\(damage, id\.toLowerCase\(\)\)/);
  assert.match(engine, /omens\.push\(\.\.\.blowOmens\(duelBlows\(boss\), boss\.id\)\)/);
  assert.match(engine, /if \(isMute\(bossRef\.current\?\.cacophony, member\.energyId\)\) return;/);
  assert.match(engine, /member\.energyId && !isMute\(bossRef\.current\?\.cacophony, member\.energyId\)/);
  assert.match(engine, /addSwarmMember\(undefined, undefined, freed\)/);
  assert.match(engine, /if \(isDuelBoss\(chassis\)\) return false;/, "no pact is offered for them");
});
