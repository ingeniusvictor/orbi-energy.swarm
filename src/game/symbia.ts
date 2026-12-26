/**
 * ES-29B — SIMBIA, EL MUNDO VIVO.
 *
 * A world that is one single body. It grows where nobody fights and it heals
 * where somebody plants energy. The Blackout made its hearts sick: the swarm
 * fires at them by itself, and that is the easy way; an ORBI left beside one
 * heals it, if it is defended while it does. Both ways win. Healing pays more,
 * and what is healed fights on the side of whoever healed it.
 *
 * Simulation only: no DOM and no Math.random.
 */
import { dice, gap, giveWay, inside, walk, wild, type Arena, type Blast, type Point, type WildBirth, type WildFoe } from "./wild";

export type SymbiaKind = "SYMBIA_HEART" | "SYMBIA_MOTHER" | "SYMBIA_SPROUT" | "SYMBIA_BLIGHT" | "SYMBIA_TIZON";
export type SymbiaSend = SymbiaKind | "CRAWLER" | "PARASITE" | "DRONE" | "SPLITTER";
export type HeartState = "SICK" | "HEALED" | "BROKEN";
export interface Heart extends Point {
  mother: boolean;
  state: HeartState;
  /** The Mother sleeps closed until the other five have an answer. */
  open: boolean;
  progress: number;
  health: number;
  foe: string | null;
  guarded: boolean;
  gnawed: boolean;
  ageMs: number;
}
/** A creature of SIMBIA that is on your side. */
export interface Sprout extends Point { id: number; vx: number; vy: number; lap: number; biteMs: number; ageMs: number }
export interface SymbiaState {
  readonly seed: number;
  readonly cols: number;
  readonly rows: number;
  /** How alive every piece of the world is, from 0 to 1, and how long ago somebody fought there. */
  life: Float32Array;
  calmMs: Float32Array;
  hearts: Heart[];
  sprouts: Sprout[];
  born: number;
  ageMs: number;
  sendMs: number;
  sent: number;
  blasts: Blast[];
  tizon: string | null;
  tizonFell: boolean;
  healed: number;
  broken: number;
  wonMs: number;
}
export const LIFE_CELL = 80;
export const HEARTS = 6;
export const GUARD_REACH = 135;
export const HEAL_MS = 27_000;
export const LIVING = 0.6;
export const GNAW_REACH = 96;
export const SPROUTS_MOST = 10;
export const SPIT_MS = 1_200;
export const TIZON_AIM_MS = 900;
const QUIET_MS = 3_500;
const ORDER: readonly SymbiaSend[] = ["SYMBIA_BLIGHT", "CRAWLER", "SYMBIA_BLIGHT", "PARASITE", "SYMBIA_BLIGHT", "DRONE", "CRAWLER", "SYMBIA_BLIGHT", "SPLITTER"];

export const createSymbia = (seed: number, arena: Arena): SymbiaState => {
  const roll = dice(seed * 53 + 17), cols = Math.round(arena.width / LIFE_CELL), rows = Math.round(arena.height / LIFE_CELL), middle = { x: arena.width / 2, y: arena.height / 2 };
  const turn = roll() * Math.PI * 2, hearts: Heart[] = Array.from({ length: HEARTS }, (_, index) => {
    const mother = index === HEARTS - 1, angle = turn + index / (HEARTS - 1) * Math.PI * 2 + (roll() - 0.5) * 0.3, out = 0.78 + roll() * 0.14;
    return {
      x: mother ? middle.x : middle.x + Math.cos(angle) * (arena.width / 2 - 130) * out, y: mother ? middle.y : middle.y + Math.sin(angle) * (arena.height / 2 - 130) * out,
      mother, state: "SICK", open: !mother, progress: 0, health: 1, foe: null, guarded: false, gnawed: false, ageMs: 0,
    };
  });
  // It is alive already, in patches: thinner around the sick hearts.
  const life = new Float32Array(cols * rows).map((_, cell) => {
    const at = { x: (cell % cols + 0.5) * LIFE_CELL, y: (Math.floor(cell / cols) + 0.5) * LIFE_CELL }, near = Math.min(...hearts.map((one) => gap(one, at)));
    return Math.max(0, Math.min(0.75, (roll() * 0.8 - 0.1) * Math.min(1, near / 260)));
  });
  return {
    seed, cols, rows, life, calmMs: new Float32Array(cols * rows).fill(QUIET_MS), hearts, sprouts: [], born: 0, ageMs: 0, sendMs: 5_500, sent: 0, blasts: [], tizon: null, tizonFell: false,
    healed: 0, broken: 0, wonMs: -1,
  };
};
const cellOf = (state: SymbiaState, { x, y }: Point): number =>
  Math.max(0, Math.min(state.rows - 1, Math.floor(y / LIFE_CELL))) * state.cols + Math.max(0, Math.min(state.cols - 1, Math.floor(x / LIFE_CELL)));
export const lifeAt = (state: SymbiaState, at: Point): number => state.life[cellOf(state, at)];
const eachNear = (state: SymbiaState, at: Point, r: number, visit: (cell: number, share: number) => void): void => {
  const x0 = Math.max(0, Math.floor((at.x - r) / LIFE_CELL)), x1 = Math.min(state.cols - 1, Math.floor((at.x + r) / LIFE_CELL));
  const y0 = Math.max(0, Math.floor((at.y - r) / LIFE_CELL)), y1 = Math.min(state.rows - 1, Math.floor((at.y + r) / LIFE_CELL));
  for (let row = y0; row <= y1; row += 1) for (let col = x0; col <= x1; col += 1) {
    const far = Math.hypot((col + 0.5) * LIFE_CELL - at.x, (row + 0.5) * LIFE_CELL - at.y);
    if (far < r) visit(row * state.cols + col, 1 - far / r);
  }
};
export const lifeAround = (state: SymbiaState, at: Point, r = 190): number => {
  let sum = 0, count = 0;
  eachNear(state, at, r, (cell) => { sum += state.life[cell]; count += 1; });
  return count ? sum / count : lifeAt(state, at);
};
/** A fight leaves its mark: nothing grows there for a while. */
export const scorch = (state: SymbiaState, at: Point, r = 125, force = 0.5): void =>
  eachNear(state, at, r, (cell, share) => { state.life[cell] = Math.max(0, state.life[cell] - force * (0.4 + share)); state.calmMs[cell] = 0; });
export const solved = (state: SymbiaState): number => state.healed + state.broken;
/** How long a heart takes with the ground around it as it is now. */
export const healingPace = (state: SymbiaState, heart: Heart): number => (0.55 + 0.75 * lifeAround(state, heart)) / HEAL_MS;
/** What most of the Blackout wants: the heart that somebody is healing. */
export const symbiaPrey = (state: SymbiaState, foe: Point): Heart | null =>
  state.hearts.filter(({ open, state: how, guarded }) => open && how === "SICK" && guarded).sort((a, b) => gap(a, foe) - gap(b, foe))[0] ?? null;

export interface SymbiaInput<F extends WildFoe> {
  deltaMs: number; pilot: Point; foes: readonly F[]; arena: Arena; room: number;
  /** ORBI left on guard, and where somebody fell since the last step. */
  guards: readonly Point[];
  fallen: readonly Point[];
}
export interface SymbiaStep<F> {
  births: (WildBirth<SymbiaKind> | (Point & { kind: Exclude<SymbiaSend, SymbiaKind> }))[];
  /** Hearts under care, and creatures that are not angry any more: they leave the fight without falling. */
  calmed: F[];
  healed: Heart | null;
  broken: Heart | null;
  bites: { foe: F; damage: number }[];
  strikes: { x: number; y: number; r: number }[];
  /** What the living ground gives back. */
  shield: number;
  opened: boolean;
  aimed: F | null;
  won: boolean;
}

const stepBlight = <F extends WildFoe>(state: SymbiaState, foe: F, pilot: Point, deltaMs: number): void => {
  const mind = foe.wild!, prey = gap(foe, pilot) < 150 ? null : symbiaPrey(state, foe);
  mind.lap += deltaMs * 0.0022;
  if (prey) {
    const at = { x: prey.x + Math.cos(mind.lap) * 58, y: prey.y + Math.sin(mind.lap) * 58 };
    mind.mind = gap(foe, prey) < GNAW_REACH ? "GNAW" : "ROAM";
    walk(foe, at, mind.mind === "GNAW" ? 0.8 : 1.5, deltaMs);
  } else {
    mind.mind = "ROAM";
    const far = gap(foe, pilot), side = Math.sin(mind.lap) * Math.min(70, far * 0.4), a = Math.atan2(pilot.y - foe.y, pilot.x - foe.x) + Math.PI / 2;
    walk(foe, { x: pilot.x + Math.cos(a) * side, y: pilot.y + Math.sin(a) * side }, 1.35, deltaMs);
  }
  // It eats what is under it as it goes.
  state.life[cellOf(state, foe)] = Math.max(0, lifeAt(state, foe) - deltaMs * 0.00032);
};
const stepTizon = <F extends WildFoe>(state: SymbiaState, foe: F, pilot: Point, deltaMs: number, arena: Arena, step: SymbiaStep<F>): void => {
  const mind = foe.wild!, mother = state.hearts[HEARTS - 1];
  mind.leftMs -= deltaMs;
  mind.guard = mind.mind === "REST" ? 1.7 : 1;
  if (mind.mind === "AIM") { if (mind.leftMs <= 0) { mind.mind = "LUNGE"; mind.gone = 0; } return; }
  if (mind.mind === "LUNGE") {
    const pace = Math.min(mind.length - mind.gone, 10.5 * deltaMs / 16.6);
    mind.gone += pace;
    foe.vx = Math.cos(mind.angle); foe.vy = Math.sin(mind.angle);
    foe.x += foe.vx * pace; foe.y += foe.vy * pace;
    inside(foe, arena, 60);
    if (mind.gone >= mind.length - 0.5) { mind.mind = "REST"; mind.leftMs = 2_300; }
    return;
  }
  if (mind.mind === "REST" || mind.mind === "SPIT") { if (mind.leftMs <= 0) { mind.mind = "ROAM"; mind.leftMs = 1_500; } return; }
  mind.lap += deltaMs * 0.0006;
  walk(foe, { x: mother.x + Math.cos(mind.lap) * 190, y: mother.y + Math.sin(mind.lap) * 150 }, 1.7, deltaMs);
  if (mind.leftMs > 0) return;
  mind.length += 1;
  if (Math.floor(mind.length) % 2) {
    // Spores: where you are, and four more around. The ring says when.
    mind.mind = "SPIT";
    mind.leftMs = SPIT_MS + 300;
    for (let spore = 0; spore < 5; spore += 1) {
      const angle = mind.lap * 9 + spore / 4 * Math.PI * 2, out = spore ? 150 : 0, left = SPIT_MS + spore * 90;
      state.blasts.push({ x: pilot.x + Math.cos(angle) * out, y: pilot.y + Math.sin(angle) * out, r: 62, leftMs: left, wholeMs: left, damage: 14 });
    }
    return;
  }
  mind.mind = "AIM";
  mind.leftMs = TIZON_AIM_MS;
  mind.angle = Math.atan2(pilot.y - foe.y, pilot.x - foe.x);
  mind.length = Math.floor(gap(foe, pilot) / 2 + 70) * 2;
  step.aimed = foe;
};

export const stepSymbia = <F extends WildFoe>(state: SymbiaState, input: SymbiaInput<F>): SymbiaStep<F> => {
  const { deltaMs, pilot, foes, arena, guards } = input;
  const step: SymbiaStep<F> = { births: [], calmed: [], healed: null, broken: null, bites: [], strikes: [], shield: 0, opened: false, aimed: null, won: false };
  state.ageMs += deltaMs;
  if (state.wonMs >= 0) { state.wonMs += deltaMs; return step; }
  const alive = foes.filter(({ isDead }) => !isDead), mother = state.hearts[HEARTS - 1], seconds = deltaMs / 1_000;

  for (const at of input.fallen) scorch(state, at);
  for (let cell = 0; cell < state.life.length; cell += 1) {
    if ((state.calmMs[cell] += deltaMs) < QUIET_MS) continue;
    state.life[cell] = Math.min(1, state.life[cell] + 0.022 * seconds);
  }
  for (const heart of state.hearts) {
    heart.ageMs += deltaMs;
    if (heart.state === "HEALED") eachNear(state, heart, 330, (cell, share) => { state.life[cell] = Math.min(1, state.life[cell] + 0.24 * share * seconds); });
    else if (heart.state === "BROKEN" && heart.ageMs < 12_000) eachNear(state, heart, 250, (cell, share) => { state.life[cell] = Math.max(0, state.life[cell] - 0.4 * share * seconds); });
  }
  if (lifeAt(state, pilot) >= LIVING) step.shield = 1.1 * seconds;

  const bearers = alive.filter(({ type }) => type !== "SYMBIA_HEART" && type !== "SYMBIA_MOTHER" && type !== "SYMBIA_SPROUT");
  const tizon = state.tizon ? alive.find(({ id }) => id === state.tizon) : undefined;
  if (state.tizon && !tizon) { state.tizon = null; state.tizonFell = true; }
  // Whoever cares for one heart spares the others: the swarm does not fire at them meanwhile.
  const caring = state.hearts.some((heart) => heart.open && heart.state === "SICK" && guards.some((one) => gap(one, heart) < GUARD_REACH));
  state.hearts.forEach((heart, index) => {
    if (!heart.open || heart.state !== "SICK") return;
    const foe = heart.foe ? alive.find(({ id }) => id === heart.foe) : undefined;
    if (heart.foe && !foe) {
      Object.assign(heart, { state: "BROKEN", foe: null, guarded: false, ageMs: 0 });
      state.broken += 1;
      step.broken = heart;
      return;
    }
    const guarded = guards.some((one) => gap(one, heart) < GUARD_REACH);
    if (caring && foe) {
      // Whoever is being healed is not a target any more.
      heart.health = Math.max(0.05, foe.health / foe.maxHealth);
      heart.foe = null;
      step.calmed.push(foe);
    } else if (!caring && !foe && !heart.foe) {
      step.births.push({ kind: heart.mother ? "SYMBIA_MOTHER" : "SYMBIA_HEART", x: heart.x, y: heart.y, health: heart.health, wild: wild("ROOT", index, { harmless: true, link: index }) });
    }
    heart.guarded = guarded;
    heart.gnawed = guarded && (heart.mother && state.tizon !== null || bearers.some((one) => gap(one, heart) < GNAW_REACH + one.size));
    if (!guarded) return;
    heart.health = Math.min(1, heart.health + 0.05 * seconds);
    heart.progress = Math.max(0, heart.progress + (heart.gnawed ? -(0.007 + 0.003 * state.healed) * seconds : healingPace(state, heart) * (heart.mother ? 0.8 : 1) * deltaMs));
    if (heart.progress < 1) return;
    Object.assign(heart, { state: "HEALED", progress: 1, guarded: false, gnawed: false, ageMs: 0 });
    state.healed += 1;
    step.healed = heart;
  });

  // What the world does with whoever helped it, and with whoever hurt it.
  const sprout = (x: number, y: number) => { if (state.sprouts.length < SPROUTS_MOST) state.sprouts.push({ id: state.born += 1, x, y, vx: 1, vy: 0, lap: state.born * 2.4, biteMs: 0, ageMs: 0 }); };
  if (step.healed) {
    const { x, y } = step.healed;
    for (const foe of alive) if (foe.type === "SYMBIA_SPROUT") { step.calmed.push(foe); sprout(foe.x, foe.y); }
    for (let one = 0; one < 2; one += 1) sprout(x + Math.cos(one * 3) * 40, y + Math.sin(one * 3) * 40);
  }
  if (step.broken) {
    const { x, y } = step.broken, angry = state.sprouts.filter((one) => gap(one, step.broken!) < 460);
    state.sprouts = state.sprouts.filter((one) => !angry.includes(one));
    scorch(state, step.broken, 260, 1);
    const all = [...angry, ...Array.from({ length: step.broken.mother ? 0 : 3 }, (_, one) => ({ x: x + Math.cos(one * 2.1) * 46, y: y + Math.sin(one * 2.1) * 46 }))];
    for (const [one, at] of all.entries()) if (input.room > step.births.length) step.births.push({ kind: "SYMBIA_SPROUT", x: at.x, y: at.y, wild: wild("ROAM", one * 1.7) });
  }
  if (mother.state !== "SICK") {
    // With its heart gone or well again, there is nothing left to feed on.
    state.wonMs = 0;
    step.won = true;
    return step;
  }
  if (!mother.open && solved(state) >= HEARTS - 1) {
    Object.assign(mother, { open: true, ageMs: 0 });
    step.opened = true;
    // It arrives as strong as what is left for it to eat.
    step.births.push({ kind: "SYMBIA_TIZON", x: mother.x + 210, y: mother.y - 40, health: 0.5 + 0.1 * state.healed, wild: wild("ROAM", 0, { leftMs: 2_600 }) });
  }

  // The Blackout comes from every side, and more often the more it is losing: nobody fights for a heart that is broken.
  state.sendMs -= deltaMs;
  if (state.sendMs <= 0) {
    state.sendMs = Math.max(1_250, 3_500 - state.healed * 400 - state.broken * 90);
    if (bearers.length < 5 + state.healed * 2 && input.room > step.births.length) {
      const angle = state.seed % 7 + state.sent * 2.399, c = Math.cos(angle), s = Math.sin(angle);
      const reach = Math.min((arena.width / 2 - 30) / Math.max(1e-3, Math.abs(c)), (arena.height / 2 - 30) / Math.max(1e-3, Math.abs(s)));
      const kind = ORDER[state.sent % ORDER.length], at = { x: arena.width / 2 + c * reach, y: arena.height / 2 + s * reach };
      step.births.push(kind.startsWith("SYMBIA") ? { kind: kind as SymbiaKind, ...at, wild: wild("ROAM", angle) } : { kind: kind as "CRAWLER", ...at });
      state.sent += 1;
    }
  }
  for (const foe of alive) {
    if (!foe.wild) continue;
    if (foe.wild.mind === "ROOT") { const heart = state.hearts[foe.wild.link ?? 0]; if (heart) { foe.x = heart.x; foe.y = heart.y; } }
    else if (foe.type === "SYMBIA_BLIGHT") stepBlight(state, foe, pilot, deltaMs);
    else if (foe.type === "SYMBIA_TIZON") stepTizon(state, foe, pilot, deltaMs, arena, step);
    else if (foe.type === "SYMBIA_SPROUT") { foe.wild.lap += deltaMs * 0.004; walk(foe, pilot, 1.5 + Math.max(0, Math.sin(foe.wild.lap)) * 1.4, deltaMs); }
  }
  giveWay(alive.filter(({ type }) => type === "SYMBIA_BLIGHT" || type === "SYMBIA_SPROUT"), deltaMs);
  for (const foe of alive) if (foe.wild && foe.wild.mind !== "ROOT") inside(foe, arena);

  // Whoever was healed fights beside you: it follows, and it bites what is sick.
  for (const one of state.sprouts) {
    one.ageMs += deltaMs;
    one.biteMs = Math.max(0, one.biteMs - deltaMs);
    one.lap += deltaMs * 0.0012;
    let prey: F | null = null, best = 270;
    for (const foe of bearers) { const far = gap(foe, one) - foe.size; if (far < best) { best = far; prey = foe; } }
    const goal = prey ?? { x: pilot.x + Math.cos(one.lap + one.id) * (92 + one.id % 3 * 26), y: pilot.y + Math.sin(one.lap + one.id) * (92 + one.id % 3 * 26) };
    const far = gap(one, goal), pace = Math.min(far, (prey ? 3.1 : far > 260 ? 4.4 : 2.2) * deltaMs / 16.6);
    if (far > 1) { one.vx = (goal.x - one.x) / far; one.vy = (goal.y - one.y) / far; one.x += one.vx * pace; one.y += one.vy * pace; }
    if (prey && far < prey.size + 18 && one.biteMs <= 0) { one.biteMs = 620; step.bites.push({ foe: prey, damage: 13 }); }
  }
  for (const blast of state.blasts) if ((blast.leftMs -= deltaMs) <= 0) step.strikes.push({ x: blast.x, y: blast.y, r: blast.r });
  state.blasts = state.blasts.filter(({ leftMs }) => leftMs > 0);
  return step;
};
/** Six out of six, or more broken than healed: how the world ends up. */
export const symbiaEnding = (state: SymbiaState): "BLOOM" | "SCAR" | "SILENCE" =>
  state.hearts[HEARTS - 1].state === "HEALED" ? state.broken === 0 ? "BLOOM" : "SCAR" : state.healed > state.broken ? "SCAR" : "SILENCE";
