/**
 * ES-29A — MAREA, EL MAR QUE RESPIRA.
 *
 * A moon far too large pulls a sea of light over a field of rocks and lets it
 * go again. The clock is always on screen: with the tide out, the bed shows its
 * nests, its wrecks and its fire; with the tide in only the islands are left,
 * the fire goes out and what swims comes looking for you.
 *
 * Nobody is ever trapped: every island has another within reach, the sea slows
 * the pilot but never stops it, and a Dash goes over the water. Simulation
 * only: no DOM and no Math.random.
 */
import { dice, gap, giveWay, inside, walk, wild, type Arena, type Blast, type Point, type WildBirth, type WildFoe } from "./wild";

export type TidePhase = "LOW" | "RISING" | "HIGH" | "FALLING";
export const TIDE_ORDER: readonly TidePhase[] = ["LOW", "RISING", "HIGH", "FALLING"];
export const TIDE_MS: Readonly<Record<TidePhase, number>> = { LOW: 18_000, RISING: 5_000, HIGH: 12_000, FALLING: 4_000 };
export const TIDE_STAGES = 4;
export type TideKind = "TIDE_PINCER" | "TIDE_REMORA" | "TIDE_NEST" | "TIDE_UNDERTOW";
export interface Island extends Point { r: number; look: number }
export interface Nest extends Point { depth: number; up: boolean; broken: boolean; health: number; layMs: number; ageMs: number; foe: string | null }
export type Loot = "CRYSTALS" | "ORBI" | "SHIELD" | "CREDITS";
export interface Wreck extends Point { depth: number; open: boolean; loot: Loot; ageMs: number }
export interface Vent extends Point { leftMs: number; stage: "IDLE" | "WARN" | "BURN" }
export interface TideState {
  readonly seed: number;
  stage: number;
  ageMs: number;
  phase: TidePhase;
  leftMs: number;
  /** Tides since the run began. */
  tides: number;
  islands: Island[];
  nests: Nest[];
  wrecks: Wreck[];
  vents: Vent[];
  /** Where the current of this archipelago goes. */
  current: number;
  sendMs: number;
  sent: number;
  /** Rings of water that are about to fall. */
  blasts: Blast[];
  passes: number;
  /** How many times La Resaca has called the sea back. */
  calls: number;
  broken: number;
  opened: number;
  wonMs: number;
}
export const VENT_REACH = 62;
export const WRECK_REACH = 52;
export const SWIM_DRAG = 0.3;
export const SWIM_DRIFT = 0.45;
export const LUNGE_AIM_MS = 700;
export const PASS_AIM_MS = 1_050;
export const SPLASH_REACH = 175;
export const SPLASH_MS = 1_150;
/** After the sea leaves, the fire takes this long to come back. */
export const WET_MS = 6_000;
const NESTS: readonly number[] = [2, 3, 4, 0];
const ISLANDS: readonly number[] = [4, 5, 5, 5];
/** From shore to shore, never farther than this. */
export const FAR_SHORE = 330;
const NEAR_SHORE = 96;
const PINCERS: readonly number[] = [4, 5, 6, 3];
const SCHOOL: readonly number[] = [4, 6, 8, 3];
const LAY_MS = 5_200;

export const createTide = (seed: number): TideState => ({
  seed, stage: 0, ageMs: 0, phase: "LOW", leftMs: TIDE_MS.LOW, tides: 0, islands: [], nests: [], wrecks: [], vents: [], current: 0, sendMs: 0, sent: 0,
  blasts: [], passes: 0, calls: 0, broken: 0, opened: 0, wonMs: -1,
});
const ease = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** 0 with the bed in the open, 1 with only the islands left. */
export const seaLevel = ({ phase, leftMs }: Pick<TideState, "phase" | "leftMs">): number =>
  phase === "LOW" ? 0 : phase === "HIGH" ? 1 : phase === "RISING" ? ease(1 - leftMs / TIDE_MS.RISING) : ease(leftMs / TIDE_MS.FALLING);
/** The whole tide as one turn, for the clock that is always on screen. */
export const tideShare = ({ phase, leftMs }: Pick<TideState, "phase" | "leftMs">): number => {
  const total = TIDE_ORDER.reduce((sum, one) => sum + TIDE_MS[one], 0), before = TIDE_ORDER.slice(0, TIDE_ORDER.indexOf(phase)).reduce((sum, one) => sum + TIDE_MS[one], 0);
  return (before + TIDE_MS[phase] - leftMs) / total;
};
/** Until the sea covers everything, or until it leaves. */
export const tideTurnsIn = ({ phase, leftMs }: Pick<TideState, "phase" | "leftMs">): number =>
  phase === "LOW" ? leftMs + TIDE_MS.RISING : phase === "RISING" ? leftMs : phase === "HIGH" ? leftMs + TIDE_MS.FALLING : leftMs;
export const islandAt = (state: Pick<TideState, "islands">, at: Point, extra = 0): Island | null => state.islands.find((one) => gap(one, at) <= one.r + extra) ?? null;
export const nearestIsland = (state: Pick<TideState, "islands">, at: Point): Island =>
  state.islands.reduce((best, one) => gap(one, at) - one.r < gap(best, at) - best.r ? one : best);
export const isSwimming = (state: TideState, at: Point): boolean => seaLevel(state) > 0.45 && !islandAt(state, at);
/** What the sea does to whoever crosses it. A Dash goes over the water. */
export const seaPull = (state: TideState, at: Point, moved: Point, dashing: boolean, deltaMs: number): Point => {
  if (dashing || !isSwimming(state, at)) return { x: 0, y: 0 };
  const level = seaLevel(state), drift = SWIM_DRIFT * level * deltaMs / 16.6;
  return { x: -moved.x * SWIM_DRAG * level + Math.cos(state.current) * drift, y: -moved.y * SWIM_DRAG * level + Math.sin(state.current) * drift };
};

const edgeOf = (arena: Arena, angle: number, margin = 30): Point => {
  const c = Math.cos(angle), s = Math.sin(angle);
  const reach = Math.min((arena.width / 2 - margin) / Math.max(1e-3, Math.abs(c)), (arena.height / 2 - margin) / Math.max(1e-3, Math.abs(s)));
  return { x: arena.width / 2 + c * reach, y: arena.height / 2 + s * reach };
};
/** A new archipelago, always with an island under the pilot. */
export const enterTideStage = (state: TideState, stage: number, pilot: Point, arena: Arena): WildBirth<TideKind>[] => {
  const roll = dice(state.seed * 37 + stage * 911), first = stage === 1;
  Object.assign(state, { stage, ageMs: 0, phase: first ? "LOW" : "HIGH", leftMs: first ? TIDE_MS.LOW + 3_000 : 5_000, sendMs: 0, sent: 0, blasts: [], passes: 0, current: roll() * Math.PI * 2 });
  const margin = 150, home = { x: Math.max(margin, Math.min(arena.width - margin, pilot.x)), y: Math.max(margin, Math.min(arena.height - margin, pilot.y)) };
  const islands: Island[] = [{ ...home, r: Math.max(122, gap(home, pilot) + 60), look: 0 }];
  // Each island grows from one that is already there, so there is always a way from any to any other.
  while (islands.length < ISLANDS[stage - 1]) {
    let best: Island | null = null, open = 0;
    for (let tries = 0; tries < 120; tries += 1) {
      const from = islands[Math.floor(roll() * islands.length)], r = 92 + roll() * 34, angle = roll() * Math.PI * 2;
      const away = from.r + r + NEAR_SHORE + roll() * (FAR_SHORE - NEAR_SHORE), spot = { x: from.x + Math.cos(angle) * away, y: from.y + Math.sin(angle) * away, r, look: 1 + islands.length % 3 };
      if (spot.x < margin || spot.y < margin || spot.x > arena.width - margin || spot.y > arena.height - margin) continue;
      const shore = Math.min(...islands.map((one) => gap(one, spot) - one.r - r));
      // Of all the places it could be, the one that leaves less open sea.
      if (shore >= NEAR_SHORE && shore > open) { best = spot; open = shore; }
    }
    if (!best) break;
    islands.push(best);
  }
  state.islands = islands;
  const taken: Point[] = [];
  /** On the bed, never far from a shore. */
  const onTheBed = (clear: number, apart: number): Point => {
    for (let need = apart, tries = 0; ; tries += 1) {
      if (tries > 90) { need *= 0.8; tries = 0; }
      const from = islands[Math.floor(roll() * islands.length)], angle = roll() * Math.PI * 2, away = from.r + clear + roll() * 150;
      const spot = { x: from.x + Math.cos(angle) * away, y: from.y + Math.sin(angle) * away };
      if (spot.x < 70 || spot.y < 90 || spot.x > arena.width - 70 || spot.y > arena.height - 90) continue;
      if (islands.some((one) => gap(one, spot) < one.r + clear - 1) || taken.some((one) => gap(one, spot) < need) || gap(pilot, spot) < 170 * need / apart) continue;
      taken.push(spot);
      return spot;
    }
  };
  const count = NESTS[stage - 1];
  // The first ones show as soon as the sea moves; the deepest only when it is all gone.
  state.nests = Array.from({ length: count }, (_, index) => ({ ...onTheBed(64, 230), depth: 0.62 - 0.5 * (count > 1 ? index / (count - 1) : 0), up: false, broken: false, health: 1, layMs: 900 + index * 500, ageMs: 0, foe: null }));
  const loot: readonly Loot[] = ["ORBI", "CRYSTALS", "SHIELD", "CREDITS"];
  state.wrecks = Array.from({ length: stage === TIDE_STAGES ? 2 : 3 }, (_, index) => ({ ...onTheBed(50, 150), depth: 0.4, open: false, loot: loot[(index + stage - 1) % loot.length], ageMs: 0 }));
  state.vents = [];
  for (const near of [...state.wrecks, ...state.nests].slice(0, 2 + stage)) for (let tries = 0; tries < 24; tries += 1) {
    const angle = roll() * Math.PI * 2, spot = { x: near.x + Math.cos(angle) * 104, y: near.y + Math.sin(angle) * 104 };
    if (spot.x < 60 || spot.y < 60 || spot.x > arena.width - 60 || spot.y > arena.height - 60 || islandAt(state, spot, VENT_REACH + 12) || state.vents.some((one) => gap(one, spot) < VENT_REACH * 2.1)) continue;
    state.vents.push({ ...spot, stage: "IDLE", leftMs: WET_MS * 0.6 + state.vents.length * 700 });
    break;
  }
  const births: WildBirth<TideKind>[] = [];
  if (stage === TIDE_STAGES) births.push({ kind: "TIDE_UNDERTOW", ...edgeOf(arena, state.current, 90), wild: wild("ROAM", state.current, { leftMs: 1_400, guard: 0.35 }) });
  return births;
};

export interface TideInput<F extends WildFoe> { deltaMs: number; pilot: Point; foes: readonly F[]; arena: Arena; room: number }
export interface TideStep<F> {
  began: TidePhase | null;
  births: WildBirth<TideKind>[];
  /** Nests that the sea covers again: they keep their wounds. */
  sunk: F[];
  broken: Nest | null;
  opened: Wreck | null;
  /** Fire of the bed and water that falls: they hurt whoever is there. */
  strikes: { kind: "FIRE" | "WATER"; x: number; y: number; r: number }[];
  aimed: F | null;
  grounded: F | null;
  /** La Resaca has just called the sea. */
  called: F | null;
  cleared: boolean;
}
/** With this much of its life left it calls the sea. It never goes from one to the next in a single tide. */
const CALLS: readonly number[] = [0.66, 0.33];
const swims = (state: TideState, at: Point): boolean => seaLevel(state) > 0.3 && !islandAt(state, at, -6);

const stepRemora = <F extends WildFoe>(state: TideState, foe: F, pilot: Point, deltaMs: number): boolean => {
  const mind = foe.wild!;
  mind.leftMs -= deltaMs;
  if (!swims(state, foe)) {
    // Out of the water it can only jump about, and everything hurts it twice.
    if (mind.mind !== "GROUND") { mind.mind = "GROUND"; mind.leftMs = 0; }
    mind.guard = 2;
    const land = seaLevel(state) > 0.3 ? islandAt(state, foe) : null;
    if (land) {
      // It leapt too far and the shore holds it: it drags itself back to the sea.
      const out = gap(land, foe) || 1;
      walk(foe, { x: land.x + (foe.x - land.x) / out * (land.r + 20), y: land.y + (foe.y - land.y) / out * (land.r + 20) }, 0.9, deltaMs);
      return false;
    }
    mind.lap += deltaMs * 0.006;
    walk(foe, { x: pilot.x + Math.cos(mind.lap) * 60, y: pilot.y + Math.sin(mind.lap) * 60 }, 0.55, deltaMs);
    return false;
  }
  mind.guard = 1;
  if (mind.mind === "GROUND") { mind.mind = "ROAM"; mind.leftMs = 700; }
  if (mind.mind === "AIM") {
    if (mind.leftMs <= 0) { mind.mind = "LUNGE"; mind.gone = 0; }
    return false;
  }
  if (mind.mind === "LUNGE") {
    const step = Math.min(mind.length - mind.gone, 8.4 * deltaMs / 16.6);
    mind.gone += step;
    foe.vx = Math.cos(mind.angle); foe.vy = Math.sin(mind.angle);
    const next = { x: foe.x + foe.vx * step, y: foe.y + foe.vy * step }, shore = islandAt(state, next, -34);
    // The shore stops it: whoever is well inside an island is safe from it.
    if (shore || mind.gone >= mind.length - 0.5) { mind.mind = "REST"; mind.leftMs = 1_300; return false; }
    foe.x = next.x; foe.y = next.y;
    return false;
  }
  if (mind.mind === "REST") { if (mind.leftMs <= 0) { mind.mind = "ROAM"; mind.leftMs = 500; } return false; }
  mind.lap += deltaMs * 0.0011;
  const land = islandAt(state, pilot, 24), ring = land ? land.r + 30 : 150, middle = land ?? pilot;
  const goal = { x: middle.x + Math.cos(mind.lap) * ring, y: middle.y + Math.sin(mind.lap) * ring };
  walk(foe, goal, gap(foe, middle) > ring + 140 ? 2.7 : 1.9, deltaMs);
  // Around the islands, never through them.
  const wall = islandAt(state, foe, 6);
  if (wall && gap(wall, foe) < wall.r - 8) { const far = gap(wall, foe) || 1; foe.x = wall.x + (foe.x - wall.x) / far * (wall.r - 6); foe.y = wall.y + (foe.y - wall.y) / far * (wall.r - 6); }
  if (mind.leftMs > 0 || gap(foe, pilot) > 270) return false;
  mind.mind = "AIM";
  mind.leftMs = LUNGE_AIM_MS;
  mind.angle = Math.atan2(pilot.y - foe.y, pilot.x - foe.x);
  mind.length = Math.min(330, gap(foe, pilot) + 90);
  return true;
};
const stepPincer = <F extends WildFoe>(state: TideState, foe: F, pilot: Point, deltaMs: number): void => {
  const mind = foe.wild!;
  if (swims(state, foe)) {
    // It holds on to the bed and closes. It waits for the sea to leave.
    if (mind.mind !== "SHELL") mind.mind = "SHELL";
    mind.guard = 0.25;
    return;
  }
  mind.mind = "ROAM";
  mind.guard = 1;
  mind.lap += deltaMs * 0.0016;
  const far = gap(foe, pilot), side = Math.sin(mind.lap) * Math.min(90, far * 0.5), a = Math.atan2(pilot.y - foe.y, pilot.x - foe.x) + Math.PI / 2;
  walk(foe, { x: pilot.x + Math.cos(a) * side, y: pilot.y + Math.sin(a) * side }, 1.35, deltaMs);
};
/** La Resaca. With the tide in it crosses the whole archipelago; with the tide out it is only a very large fish out of the water. */
const stepUndertow = <F extends WildFoe>(state: TideState, foe: F, pilot: Point, deltaMs: number, arena: Arena, step: TideStep<F>): void => {
  const mind = foe.wild!, level = seaLevel(state), floor = (CALLS[state.calls] ?? (mind.mind === "GROUND" ? 0 : 0.05)) * foe.maxHealth;
  mind.leftMs -= deltaMs;
  if (foe.health <= floor) {
    // Hurt enough, it calls the sea: the tide comes back before its time.
    foe.health = floor;
    if (mind.mind === "GROUND" && state.phase === "LOW") {
      state.calls += 1;
      state.leftMs = Math.min(state.leftMs, 700);
      state.blasts = [{ x: foe.x, y: foe.y, r: 260, leftMs: SPLASH_MS, wholeMs: SPLASH_MS, damage: 18 }];
      mind.mind = "SHELL";
      step.called = foe;
    }
  }
  if (mind.mind === "SHELL") {
    mind.guard = 0.12;
    if (level > 0.55) { mind.mind = "ROAM"; mind.leftMs = 900; }
    return;
  }
  if (mind.mind === "GROUND") {
    mind.guard = 1.9;
    if (level > 0.55) { mind.mind = "ROAM"; mind.leftMs = 900; return; }
    // Beached, it still beats the ground with its tail: the ring is drawn first.
    if (mind.leftMs <= 0) {
      mind.leftMs = 3_600;
      state.blasts.push({ x: pilot.x, y: pilot.y, r: 88, leftMs: SPLASH_MS, wholeMs: SPLASH_MS, damage: 14 }, { x: foe.x, y: foe.y, r: SPLASH_REACH, leftMs: SPLASH_MS + 350, wholeMs: SPLASH_MS + 350, damage: 18 });
    }
    return;
  }
  mind.guard = 0.35;
  if (level < 0.3 && mind.mind !== "LUNGE") {
    mind.mind = "GROUND";
    mind.leftMs = 2_200;
    mind.length = 0;
    // The sea left it on the bed, never on top of an island.
    const wall = islandAt(state, foe, foe.size * 0.6);
    if (wall) { const a = Math.atan2(foe.y - wall.y, foe.x - wall.x); foe.x = wall.x + Math.cos(a) * (wall.r + foe.size * 0.7); foe.y = wall.y + Math.sin(a) * (wall.r + foe.size * 0.7); }
    inside(foe, arena, 110);
    step.grounded = foe;
    return;
  }
  if (mind.mind === "AIM") { if (mind.leftMs <= 0) { mind.mind = "LUNGE"; mind.gone = 0; } return; }
  if (mind.mind === "LUNGE") {
    const pace = Math.min(mind.length - mind.gone, 13 * deltaMs / 16.6);
    mind.gone += pace;
    foe.vx = Math.cos(mind.angle); foe.vy = Math.sin(mind.angle);
    foe.x += foe.vx * pace; foe.y += foe.vy * pace;
    inside(foe, arena, 60);
    if (mind.gone >= mind.length - 0.5) { mind.mind = "ROAM"; mind.leftMs = 1_500; state.passes += 1; }
    return;
  }
  // It goes round the edge of the world until it finds its line.
  mind.lap += deltaMs * 0.00052;
  const goal = edgeOf(arena, mind.lap, 95);
  walk(foe, goal, 4.4, deltaMs);
  if (mind.leftMs > 0 || level < 0.75) return;
  mind.mind = "AIM";
  mind.leftMs = PASS_AIM_MS;
  mind.angle = Math.atan2(pilot.y - foe.y, pilot.x - foe.x);
  mind.length = Math.min(Math.hypot(arena.width, arena.height) * 0.72, gap(foe, pilot) + 420);
  step.aimed = foe;
};

export const stepTide = <F extends WildFoe>(state: TideState, input: TideInput<F>): TideStep<F> => {
  const { deltaMs, pilot, foes, arena } = input, step: TideStep<F> = { began: null, births: [], sunk: [], broken: null, opened: null, strikes: [], aimed: null, grounded: null, called: null, cleared: false };
  state.ageMs += deltaMs;
  if (state.wonMs >= 0) { state.wonMs += deltaMs; return step; }
  state.leftMs -= deltaMs;
  if (state.leftMs <= 0) {
    state.phase = TIDE_ORDER[(TIDE_ORDER.indexOf(state.phase) + 1) % TIDE_ORDER.length];
    state.leftMs += TIDE_MS[state.phase];
    step.began = state.phase;
    if (state.phase === "RISING") Object.assign(state, { sent: 0, sendMs: 1_600 });
    if (state.phase === "LOW") {
      state.tides += 1;
      state.vents.forEach((vent, index) => Object.assign(vent, { stage: "IDLE", leftMs: WET_MS + index * 650 }));
    }
  }
  const level = seaLevel(state), alive = foes.filter(({ isDead }) => !isDead), at = Math.min(state.stage, TIDE_STAGES) - 1;

  // The nests: they come out with the bed, they lay while they are out, and they are broken for good.
  const pincers = alive.filter(({ type }) => type === "TIDE_PINCER").length;
  state.nests.forEach((nest, index) => {
    nest.ageMs += deltaMs;
    if (nest.broken) return;
    const foe = nest.foe ? alive.find(({ id }) => id === nest.foe) : undefined;
    if (nest.up && nest.foe && !foe) {
      Object.assign(nest, { broken: true, up: false, foe: null, ageMs: 0 });
      state.broken += 1;
      step.broken = nest;
      return;
    }
    if (!nest.up && level < nest.depth) {
      nest.up = true;
      step.births.push({ kind: "TIDE_NEST", x: nest.x, y: nest.y, health: nest.health, wild: wild("ROOT", index, { harmless: true, link: index }) });
    } else if (nest.up && foe && level >= nest.depth) {
      nest.health = Math.max(0.05, foe.health / foe.maxHealth);
      Object.assign(nest, { up: false, foe: null });
      step.sunk.push(foe);
    } else if (nest.up && foe && (nest.layMs -= deltaMs) <= 0) {
      nest.layMs = LAY_MS;
      const angle = index * 1.9 + state.ageMs * 0.001;
      if (pincers + step.births.length < PINCERS[at] && input.room > step.births.length) step.births.push({ kind: "TIDE_PINCER", x: nest.x + Math.cos(angle) * 40, y: nest.y + Math.sin(angle) * 40, wild: wild("ROAM", angle) });
    }
  });

  // What swims comes in with the sea.
  if ((state.phase === "RISING" || state.phase === "HIGH") && state.sent < SCHOOL[at]) {
    state.sendMs -= deltaMs;
    if (state.sendMs <= 0 && input.room > step.births.length) {
      state.sendMs = 11_000 / SCHOOL[at];
      const angle = state.current + Math.PI + (state.sent % 2 ? 0.5 : -0.5) + state.sent * 0.21;
      step.births.push({ kind: "TIDE_REMORA", ...edgeOf(arena, angle), wild: wild("ROAM", angle, { leftMs: 1_200 }) });
      state.sent += 1;
    }
  }
  for (const foe of alive) {
    if (!foe.wild) continue;
    if (foe.type === "TIDE_NEST") { const nest = state.nests[foe.wild.link ?? 0]; if (nest) { foe.x = nest.x; foe.y = nest.y; } }
    else if (foe.type === "TIDE_REMORA") { if (stepRemora(state, foe, pilot, deltaMs)) step.aimed ??= foe; }
    else if (foe.type === "TIDE_PINCER") stepPincer(state, foe, pilot, deltaMs);
    else if (foe.type === "TIDE_UNDERTOW") stepUndertow(state, foe, pilot, deltaMs, arena, step);
  }
  giveWay(alive.filter(({ type }) => type === "TIDE_REMORA" || type === "TIDE_PINCER"), deltaMs);
  for (const foe of alive) if (foe.wild && foe.wild.mind !== "ROOT") inside(foe, arena);

  for (const wreck of state.wrecks) {
    if (wreck.open) { wreck.ageMs += deltaMs; continue; }
    if (level >= wreck.depth || gap(wreck, pilot) > WRECK_REACH) continue;
    wreck.open = true;
    wreck.ageMs = 0;
    state.opened += 1;
    step.opened = wreck;
  }
  // The fire of the bed only burns in the open.
  for (const vent of state.vents) {
    if (level > 0.08) { vent.stage = "IDLE"; vent.leftMs = Math.max(vent.leftMs, 900); continue; }
    vent.leftMs -= deltaMs;
    if (vent.leftMs > 0) continue;
    if (vent.stage === "IDLE") { vent.stage = "WARN"; vent.leftMs = 1_250; }
    else if (vent.stage === "WARN") { vent.stage = "BURN"; vent.leftMs = 620; step.strikes.push({ kind: "FIRE", x: vent.x, y: vent.y, r: VENT_REACH }); }
    else { vent.stage = "IDLE"; vent.leftMs = 2_900; }
  }
  for (const blast of state.blasts) if ((blast.leftMs -= deltaMs) <= 0) step.strikes.push({ kind: "WATER", x: blast.x, y: blast.y, r: blast.r });
  state.blasts = state.blasts.filter(({ leftMs }) => leftMs > 0);
  step.cleared = state.stage < TIDE_STAGES && state.nests.length > 0 && state.nests.every(({ broken }) => broken);
  return step;
};
/** Nests that are still whole, the ones in the open first and then the nearest. */
export const nextNest = (state: TideState, at: Point): Nest | null =>
  state.nests.filter(({ broken }) => !broken).sort((a, b) => Number(b.up) - Number(a.up) || gap(a, at) - gap(b, at))[0] ?? null;
