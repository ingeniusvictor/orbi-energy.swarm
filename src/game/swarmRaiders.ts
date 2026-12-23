/**
 * ES-14D — three visitors that make the swarm itself the stake.
 *
 *  ENERGY_THIEF  grabs one ORBI and runs. Bring it down in time to get the
 *                ORBI back; if it escapes, that ORBI returns corrupted.
 *  CORRUPTED_ORBI fights with its own energy. Beaten, it kneels: staying close
 *                purifies it and it joins the swarm, stronger than before.
 *  FORMATION_CARTOGRAPHER copies your formation and hides behind it. Changing
 *                formation makes its map useless and breaks its shield.
 *
 * Pure state machines: positions in, positions and events out.
 */
import { calculateSwarmOffset } from "./formations";
import { WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import type { FormationType, OrbiEnergyId, OrbiMember } from "./types";

export interface Point { x: number; y: number }

// --- Energy thief -----------------------------------------------------------
export type ThiefPhase = "STALK" | "LATCH" | "FLEE";
export interface ThiefState {
  phase: ThiefPhase;
  targetId: string | null;
  timerMs: number;
  headingX: number;
  headingY: number;
  captive: OrbiMember | null;
}
export const THIEF_LATCH_MS = 900;
export const THIEF_LATCH_RANGE = 34;
export const THIEF_FLEE_MS = 9_500;
/** Slower than ENERGY (2.8): a determined pilot always catches it. */
export const THIEF_FLEE_SPEED = 2.05;
export const THIEF_STALK_SPEED = 2.25;
/** Never from a swarm that would be left defenceless. */
export const THIEF_MIN_SWARM = 4;

export const createThief = (): ThiefState => ({
  phase: "STALK", targetId: null, timerMs: 0, headingX: 0, headingY: 0, captive: null,
});

export interface ThiefStep extends Point {
  grabbed: string | null;
  latched: boolean;
  escaped: boolean;
}

const clampX = (x: number) => Math.max(26, Math.min(WORLD_WIDTH - 26, x));
const clampY = (y: number) => Math.max(26, Math.min(WORLD_HEIGHT - 26, y));

export const stepThief = (
  state: ThiefState, self: Point, player: Point,
  swarm: readonly Pick<OrbiMember, "id" | "x" | "y">[], deltaMs: number, slowed: boolean,
): ThiefStep => {
  const frames = deltaMs / 16.6 * (slowed ? 0.55 : 1);
  let { x, y } = self;
  const step: ThiefStep = { x, y, grabbed: null, latched: false, escaped: false };

  if (state.phase !== "FLEE") {
    let target = swarm.find((member) => member.id === state.targetId);
    if (!target) {
      let best = Infinity;
      for (const member of swarm) {
        const distance = (member.x - x) ** 2 + (member.y - y) ** 2;
        if (distance < best) { best = distance; target = member; }
      }
      state.targetId = target?.id ?? null;
      state.phase = "STALK";
    }
    if (!target) return step;
    const dx = target.x - x;
    const dy = target.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    state.headingX = dx / distance;
    state.headingY = dy / distance;
    if (state.phase === "STALK") {
      if (distance <= THIEF_LATCH_RANGE && swarm.length >= THIEF_MIN_SWARM) {
        state.phase = "LATCH";
        state.timerMs = THIEF_LATCH_MS;
        step.latched = true;
      } else {
        const sway = Math.sin((x + y) * 0.03) * 0.6;
        x += (state.headingX * THIEF_STALK_SPEED - state.headingY * sway) * frames;
        y += (state.headingY * THIEF_STALK_SPEED + state.headingX * sway) * frames;
      }
    } else {
      // Hooked: it hangs on, and a quick swarm can still shake it off.
      state.timerMs -= deltaMs;
      x += dx * Math.min(1, 0.16 * frames);
      y += dy * Math.min(1, 0.16 * frames);
      if (distance > THIEF_LATCH_RANGE * 3) {
        state.phase = "STALK";
      } else if (state.timerMs <= 0) {
        state.phase = "FLEE";
        state.timerMs = THIEF_FLEE_MS;
        step.grabbed = target.id;
      }
    }
    step.x = clampX(x);
    step.y = clampY(y);
    return step;
  }

  state.timerMs -= deltaMs;
  if (state.timerMs <= 0) {
    step.escaped = true;
    return step;
  }
  // Away from ENERGY, but never cornered: walls push harder the closer it is.
  const awayX = x - player.x;
  const awayY = y - player.y;
  const distance = Math.hypot(awayX, awayY) || 1;
  let hx = awayX / distance + state.headingX * 1.4;
  let hy = awayY / distance + state.headingY * 1.4;
  const wall = (gap: number) => (gap < 190 ? ((190 - gap) / 190) * 3.2 : 0);
  hx += wall(x) - wall(WORLD_WIDTH - x);
  hy += wall(y) - wall(WORLD_HEIGHT - y);
  const length = Math.hypot(hx, hy) || 1;
  state.headingX = hx / length;
  state.headingY = hy / length;
  step.x = clampX(x + state.headingX * THIEF_FLEE_SPEED * frames);
  step.y = clampY(y + state.headingY * THIEF_FLEE_SPEED * frames);
  return step;
};

// --- Corrupted ORBI ---------------------------------------------------------
export type CorruptPhase = "HUNT" | "KNEEL";
export interface CorruptState {
  phase: CorruptPhase;
  energyId: OrbiEnergyId;
  level: number;
  /** The very ORBI a thief took away, when there is one. */
  origin: OrbiMember | null;
  timerMs: number;
  purifyMs: number;
  shotMs: number;
  spin: 1 | -1;
  relapses: number;
}
export const CORRUPT_KNEEL_MS = 8_000;
export const CORRUPT_PURIFY_MS = 1_700;
export const CORRUPT_PURIFY_RANGE = 88;
export const CORRUPT_SHOT_MS = 1_900;
export const CORRUPT_ORBIT = 175;

export const createCorrupt = (
  energyId: OrbiEnergyId, level: number, origin: OrbiMember | null, spin: 1 | -1,
): CorruptState => ({
  phase: "HUNT", energyId, level: Math.max(1, Math.min(8, Math.round(level))), origin,
  timerMs: 0, purifyMs: 0, shotMs: CORRUPT_SHOT_MS, spin, relapses: 0,
});

export interface CorruptStep extends Point {
  fire: boolean;
  purified: boolean;
  /** Left alone too long: it stands up again, or finally fades. */
  relapsed: boolean;
  faded: boolean;
}

export const stepCorrupt = (
  state: CorruptState, self: Point, player: Point, deltaMs: number, speed: number,
): CorruptStep => {
  const step: CorruptStep = {
    x: self.x, y: self.y, fire: false, purified: false, relapsed: false, faded: false,
  };
  const dx = player.x - self.x;
  const dy = player.y - self.y;
  const distance = Math.hypot(dx, dy) || 1;
  if (state.phase === "KNEEL") {
    state.timerMs -= deltaMs;
    const near = distance <= CORRUPT_PURIFY_RANGE;
    state.purifyMs = Math.max(0, state.purifyMs + (near ? deltaMs : -deltaMs * 0.5));
    if (state.purifyMs >= CORRUPT_PURIFY_MS) step.purified = true;
    // Never lost while somebody is already helping it.
    else if (state.timerMs <= 0 && !near) {
      if (state.relapses >= 1) step.faded = true;
      else {
        state.relapses += 1;
        state.phase = "HUNT";
        state.purifyMs = 0;
        step.relapsed = true;
      }
    }
    return step;
  }
  const frames = deltaMs / 16.6;
  const radial = Math.max(-1, Math.min(1, (distance - CORRUPT_ORBIT) / 70));
  step.x = clampX(self.x + ((dx / distance) * radial - (dy / distance) * 0.8 * state.spin) * speed * frames);
  step.y = clampY(self.y + ((dy / distance) * radial + (dx / distance) * 0.8 * state.spin) * speed * frames);
  if (step.x === 26 || step.y === 26 || step.x === WORLD_WIDTH - 26 || step.y === WORLD_HEIGHT - 26) {
    state.spin = state.spin === 1 ? -1 : 1;
  }
  state.shotMs -= deltaMs;
  if (state.shotMs <= 0 && distance < 340) {
    state.shotMs = CORRUPT_SHOT_MS;
    step.fire = true;
  }
  return step;
};

export const kneelCorrupt = (state: CorruptState): void => {
  state.phase = "KNEEL";
  state.timerMs = CORRUPT_KNEEL_MS;
  state.purifyMs = 0;
};

/** A purified ORBI comes back one level stronger. */
export const purifiedLevel = (state: CorruptState): number => Math.min(8, state.level + 1);

// --- Formation cartographer -------------------------------------------------
export type CartographerPhase = "SURVEY" | "MIRROR" | "BROKEN";
export interface CartographerState {
  phase: CartographerPhase;
  copied: FormationType | null;
  timerMs: number;
  volleyMs: number;
}
export const CARTOGRAPHER_SURVEY_MS = 1_800;
export const CARTOGRAPHER_BROKEN_MS = 6_500;
export const CARTOGRAPHER_VOLLEY_MS = 2_600;
export const CARTOGRAPHER_VOLLEY_WARNING_MS = 700;
export const CARTOGRAPHER_HOLOGRAMS = 5;
export const CARTOGRAPHER_GUARDED_DAMAGE = 0.12;
export const CARTOGRAPHER_BROKEN_DAMAGE = 2.2;
const CARTOGRAPHER_RANGE = 235;

export const createCartographer = (): CartographerState => ({
  phase: "SURVEY", copied: null, timerMs: CARTOGRAPHER_SURVEY_MS, volleyMs: CARTOGRAPHER_VOLLEY_MS,
});

export interface CartographerStep extends Point {
  copied: boolean;
  broken: boolean;
  volley: boolean;
}

export const stepCartographer = (
  state: CartographerState, self: Point, player: Point,
  formation: FormationType, deltaMs: number, speed: number,
): CartographerStep => {
  const step: CartographerStep = { x: self.x, y: self.y, copied: false, broken: false, volley: false };
  const dx = player.x - self.x;
  const dy = player.y - self.y;
  const distance = Math.hypot(dx, dy) || 1;
  if (state.phase !== "BROKEN") {
    const frames = deltaMs / 16.6;
    const radial = Math.max(-1, Math.min(1, (distance - CARTOGRAPHER_RANGE) / 60));
    step.x = clampX(self.x + ((dx / distance) * radial - (dy / distance) * 0.35) * speed * frames);
    step.y = clampY(self.y + ((dy / distance) * radial + (dx / distance) * 0.35) * speed * frames);
  }
  state.timerMs -= deltaMs;
  if (state.phase === "SURVEY" && state.timerMs <= 0) {
    state.phase = "MIRROR";
    state.copied = formation;
    state.volleyMs = CARTOGRAPHER_VOLLEY_MS;
    step.copied = true;
  } else if (state.phase === "MIRROR") {
    if (formation !== state.copied) {
      state.phase = "BROKEN";
      state.timerMs = CARTOGRAPHER_BROKEN_MS;
      state.copied = null;
      step.broken = true;
    } else {
      state.volleyMs -= deltaMs;
      if (state.volleyMs <= 0) {
        state.volleyMs = CARTOGRAPHER_VOLLEY_MS;
        step.volley = true;
      }
    }
  } else if (state.phase === "BROKEN" && state.timerMs <= 0) {
    state.phase = "SURVEY";
    state.timerMs = CARTOGRAPHER_SURVEY_MS;
  }
  return step;
};

export const cartographerDamageMultiplier = (state: CartographerState): number =>
  state.phase === "MIRROR" ? CARTOGRAPHER_GUARDED_DAMAGE
    : state.phase === "BROKEN" ? CARTOGRAPHER_BROKEN_DAMAGE : 1;

/** Its holograms stand exactly where your ORBI would. */
export const projectHolograms = (
  state: CartographerState, self: Point, player: Point, timeMs: number,
): Point[] => {
  if (state.phase !== "MIRROR" || !state.copied) return [];
  const facing = Math.atan2(player.y - self.y, player.x - self.x);
  return Array.from({ length: CARTOGRAPHER_HOLOGRAMS }, (_, index) => {
    const offset = calculateSwarmOffset(
      state.copied as FormationType, index, CARTOGRAPHER_HOLOGRAMS, timeMs, facing);
    return { x: self.x + offset.x, y: self.y + offset.y };
  });
};

// --- Schedule ---------------------------------------------------------------
export type RaiderKind = "THIEF" | "CORRUPT" | "CARTOGRAPHER";
export interface RaiderVisit { kind: RaiderKind; atMs: number }

/**
 * One new idea at a time in the Campaign, then a steady rhythm in Infinite.
 * A stolen ORBI always comes back in the next sector.
 */
export const planRaiderVisits = (sector: number, stolenPending: boolean): RaiderVisit[] => {
  if (!Number.isInteger(sector) || sector < 1) return [];
  const visits: RaiderVisit[] = [];
  if (sector < 10) {
    if (sector === 3 || sector === 5 || sector === 7) visits.push({ kind: "THIEF", atMs: 14_000 });
    if (sector === 6 || sector === 9) visits.push({ kind: "CARTOGRAPHER", atMs: sector === 6 ? 11_000 : 26_000 });
    if (sector === 4 || sector === 8 || stolenPending) visits.push({ kind: "CORRUPT", atMs: 7_000 });
    return visits;
  }
  if (sector === 10) return visits;
  if (sector % 2 === 1) visits.push({ kind: "THIEF", atMs: 11_000 });
  if (sector % 3 === 0) visits.push({ kind: "CARTOGRAPHER", atMs: 8_000 });
  if (stolenPending || sector % 4 === 0) visits.push({ kind: "CORRUPT", atMs: 5_000 });
  return visits;
};
