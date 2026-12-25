/**
 * ES-16A — taming the law of a world.
 *
 * The law that troubles the pilot can work for the pilot for a few seconds,
 * and it is charged by living with it instead of touching a switch:
 *
 *  GRAVITY   orbit a well        → it hunts enemies, then collapses on them
 *  CONVEYOR  ride a belt         → it carries enemies wherever you go
 *  HEAT      feed the caldera    → every eruption opens under an enemy
 *
 * When it ends the law resumes exactly where it was. Pure simulation: no DOM,
 * no Math.random, no damage of its own; it only reports ground strikes.
 */
import { standing, WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import type { OrbiEnergyId } from "./types";
import type {
  GroundStrike, IndustrialPress, LawDrift, WorldLawId, WorldLawInput, WorldLawSignal, WorldLawState,
} from "./worldLaws";

export const TAMED_MS = 6_000;
/** After a tamed law, everything needs a breath before it can be charged. */
export const TAME_REST_MS = 9_000;
export const TAME_CHARGE_MS = 3_400;
export const TAME_FORGET_MS = 7_000;
/** An energy that understands the law charges it almost twice as fast. */
export const ATTUNED_CHARGE = 1.8;
export const TAMED_WELL_REACH = 2.1;
export const TAMED_BELT_REACH = 2.6;
export const TAMED_BELT_SPEED = 5.4;
export const TAMED_PRESS_CYCLE_MS = 1_450;
export const TAMED_PRESS_LEAD = 165;
export const WELL_BURST_RADIUS = 150;
export const CALDERA_REACH = 92;
export const CALDERA_HEAT = 90;
export const TAMED_VENT_EVERY_MS = 620;
export const TAMED_VENT_WARNING_MS = 420;

export const LAW_AFFINITY: Readonly<Record<WorldLawId, readonly OrbiEnergyId[]>> = {
  NONE: [],
  GRAVITY: ["MAGNE", "QUANTUM"],
  CONVEYOR: ["KINETRIX", "MAGNE"],
  HEAT: ["TERMO", "ATON"],
};

export interface LawTaming {
  /** 0 to 1 for each well or belt, or for the only caldera. */
  charge: number[];
  active: {
    index: number;
    remainingMs: number;
    /** Tamed presses and eruptions keep their own beat. */
    beatMs: number;
    beats: number;
    savedDirection: 1 | -1;
    savedPress: IndustrialPress | null;
  } | null;
  restMs: number;
  caldera: LawDrift | null;
  /** How many times this sector's law was tamed. */
  times: number;
}

const CALDERAS = [[420, 300], [1180, 300], [420, 690], [1180, 690]] as const;

export const createLawTaming = (law: WorldLawId, sector: number): LawTaming => {
  // The first PYRA sector only teaches heat.
  const [x, y] = CALDERAS[(sector * 3 + 1) % CALDERAS.length], place = standing(x, y);
  return {
    charge: [], active: null, restMs: 0, times: 0,
    caldera: law === "HEAT" && sector >= 2 ? { x: place[0], y: place[1] } : null,
  };
};

/** Which object the pilot is living with right now, or -1. */
export const findTamingSubject = (state: WorldLawState, x: number, y: number): number => {
  if (state.law === "GRAVITY") {
    return state.wells.findIndex((well) => Math.hypot(well.x - x, well.y - y) < well.radius);
  }
  if (state.law === "CONVEYOR") {
    return state.belts.findIndex((belt) => Math.abs(belt.y - y) < belt.half);
  }
  const { caldera } = state.taming;
  return caldera && Math.hypot(caldera.x - x, caldera.y - y) < CALDERA_REACH ? 0 : -1;
};

/** Where to go to tame the law: feeds the simulator's pilot. */
export const projectTamingGoal = (state: WorldLawState, x: number, y: number): LawDrift | null => {
  const { taming } = state;
  if (state.law === "NONE" || taming.active || taming.restMs > 0) return null;
  if (state.law === "HEAT") return taming.caldera;
  if (state.law === "CONVEYOR") {
    const belt = state.belts.reduce((best, item) =>
      Math.abs(item.y - y) < Math.abs(best.y - y) ? item : best, state.belts[0]);
    return belt ? { x, y: belt.y } : null;
  }
  const well = state.wells.reduce((best, item) =>
    Math.hypot(item.x - x, item.y - y) < Math.hypot(best.x - x, best.y - y) ? item : best, state.wells[0]);
  return well ? { x: well.x, y: well.y } : null;
};

/** The drift of a tamed object, or null when the ordinary law applies. */
export const projectTamedDrift = (
  state: WorldLawState, x: number, y: number, isPlayer: boolean,
): LawDrift | null => {
  const { active } = state.taming;
  if (!active) return null;
  if (state.law === "GRAVITY") {
    const well = state.wells[active.index];
    const dx = well.x - x;
    const dy = well.y - y;
    const distance = Math.hypot(dx, dy);
    if (isPlayer) return distance < well.radius ? { x: 0, y: 0 } : null;
    const reach = well.radius * TAMED_WELL_REACH;
    if (distance >= reach || distance < 1) return null;
    const grip = 1 - distance / reach;
    const inward = Math.max(-1, Math.min(1, (distance - 34) / 40)) * (2.6 + 2.4 * grip);
    const swing = 1.5 * (0.4 + grip) * well.spin;
    return {
      x: dx / distance * inward - dy / distance * swing,
      y: dy / distance * inward + dx / distance * swing,
    };
  }
  if (state.law === "CONVEYOR") {
    const belt = state.belts[active.index];
    const offset = y - belt.y;
    if (isPlayer) return Math.abs(offset) < belt.half ? { x: 0, y: 0 } : null;
    if (Math.abs(offset) >= belt.half * TAMED_BELT_REACH) return null;
    // The belt also leans, so whoever walks near it falls in.
    const lean = Math.max(-1, Math.min(1, -offset / 26)) * 2.4;
    const grip = Math.abs(offset) < belt.half ? 1 : 0.35;
    return { x: TAMED_BELT_SPEED * belt.direction * grip, y: lean };
  }
  return null;
};

const clampPressX = (x: number) => Math.max(110, Math.min(WORLD_WIDTH - 110, x));

const begin = (state: WorldLawState, index: number, input: WorldLawInput): void => {
  const { taming } = state;
  const belt = state.law === "CONVEYOR" ? state.belts[index] : null;
  const press = belt ? state.presses[index] ?? null : null;
  taming.active = {
    index, remainingMs: TAMED_MS, beatMs: 0, beats: 0,
    savedDirection: belt?.direction ?? 1,
    savedPress: press ? { ...press } : null,
  };
  taming.times += 1;
  taming.charge = taming.charge.map(() => 0);
  if (belt && Math.abs(input.inputX) > 0.3) belt.direction = input.inputX > 0 ? 1 : -1;
  if (press && belt) {
    press.phase = "WARN";
    press.remainingMs = TAMED_PRESS_CYCLE_MS * 0.5;
    press.x = clampPressX(input.playerX + belt.direction * TAMED_PRESS_LEAD);
  }
};

const end = (state: WorldLawState, strikes: GroundStrike[]): void => {
  const { taming } = state;
  const active = taming.active;
  if (!active) return;
  if (state.law === "GRAVITY") {
    const well = state.wells[active.index];
    strikes.push({
      kind: "WELL_BURST", x: well.x, y: well.y,
      halfWidth: WELL_BURST_RADIUS, halfHeight: WELL_BURST_RADIUS,
      damage: 40, healthShare: 0.6, playerDamage: 0,
    });
  }
  if (state.law === "CONVEYOR") {
    state.belts[active.index].direction = active.savedDirection;
    const press = state.presses[active.index];
    if (press && active.savedPress) Object.assign(press, active.savedPress);
  }
  taming.active = null;
  taming.restMs = TAME_REST_MS;
};

export const stepLawTaming = (
  state: WorldLawState, input: WorldLawInput,
  strikes: GroundStrike[], signals: WorldLawSignal[],
): void => {
  const { taming } = state;
  const { deltaMs } = input;
  const { active } = taming;
  if (active) {
    active.remainingMs -= deltaMs;
    if (active.remainingMs <= 0) {
      end(state, strikes);
      signals.push("TAME_ENDED");
      return;
    }
    active.beatMs += deltaMs;
    if (state.law === "CONVEYOR") {
      const belt = state.belts[active.index];
      const press = state.presses[active.index];
      if (Math.abs(input.inputX) > 0.6 * deltaMs / 16.6) belt.direction = input.inputX > 0 ? 1 : -1;
      if (!press) return;
      press.remainingMs -= deltaMs;
      if (press.remainingMs > 0) return;
      if (press.phase === "WARN") {
        press.phase = "SLAM";
        press.remainingMs = TAMED_PRESS_CYCLE_MS * 0.28;
        signals.push("PRESS_SLAM");
        strikes.push({
          kind: "PRESS", x: press.x, y: press.y, halfWidth: 72, halfHeight: 52,
          damage: 38, healthShare: 0.55, playerDamage: 0,
        });
      } else {
        press.phase = "WARN";
        press.remainingMs = TAMED_PRESS_CYCLE_MS * 0.72;
        press.x = clampPressX(input.playerX + belt.direction * TAMED_PRESS_LEAD);
      }
    }
    if (state.law === "HEAT" && active.beatMs >= TAMED_VENT_EVERY_MS) {
      active.beatMs -= TAMED_VENT_EVERY_MS;
      const near = [...input.prey ?? []]
        .map((item) => ({ item, gap: Math.hypot(item.x - input.playerX, item.y - input.playerY) }))
        .filter((entry) => entry.gap < 560)
        .sort((a, b) => a.gap - b.gap).slice(0, 5);
      if (near.length === 0) return;
      const { item } = near[active.beats % near.length];
      active.beats += 1;
      state.vents.push({
        x: Math.max(60, Math.min(WORLD_WIDTH - 60, item.x)),
        y: Math.max(60, Math.min(WORLD_HEIGHT - 60, item.y)),
        phase: "WARN", remainingMs: TAMED_VENT_WARNING_MS, tamed: true,
      });
    }
    return;
  }
  taming.restMs = Math.max(0, taming.restMs - deltaMs);
  if (taming.restMs > 0) return;
  const subject = input.dashing ? -1 : findTamingSubject(state, input.playerX, input.playerY);
  const count = state.law === "GRAVITY" ? state.wells.length
    : state.law === "CONVEYOR" ? state.belts.length : taming.caldera ? 1 : 0;
  while (taming.charge.length < count) taming.charge.push(0);
  for (let index = 0; index < count; index += 1) {
    if (index !== subject) {
      taming.charge[index] = Math.max(0, taming.charge[index] - deltaMs / TAME_FORGET_MS);
      continue;
    }
    // The caldera drinks heat: arriving hot is what charges it fast.
    const rate = (state.law === "HEAT"
      ? (state.heat > 1 ? 34 : 13) / CALDERA_HEAT / 1000 : 1 / TAME_CHARGE_MS)
      * (input.attuned ? ATTUNED_CHARGE : 1);
    taming.charge[index] += rate * deltaMs;
    if (taming.charge[index] >= 1) {
      begin(state, index, input);
      signals.push("TAMED");
      return;
    }
  }
};
