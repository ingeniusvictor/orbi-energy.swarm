/**
 * ES-27A — EL REVERSO.
 *
 * ENERGY in a broken mirror: a boss made of the energies you left out. It hits
 * with what each of them would have given you, so you already know how to read
 * it, and it shows you what you missed. If you left nobody out, it takes the
 * three that you raised the least.
 *
 * Simulation only: no DOM and no Math.random.
 */
import { findEnergyReaction } from "./energyReactions";
import { blow, stepBlows, type Blow, type Point } from "./bossShapes";
import type { OrbiEnergyId } from "./types";

export const REVERSE_ENERGIES = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM"] as const satisfies readonly OrbiEnergyId[];
export type ReverseEnergy = typeof REVERSE_ENERGIES[number];
type Bilingual = Readonly<Record<"es" | "en", string>>;
const both = (es: string, en: string): Bilingual => ({ es, en });
export const REVERSE_BLOWS: Readonly<Record<ReverseEnergy, Bilingual>> = {
  FOTON: both("Abanico de sombra", "Fan of shadow"), HYDRO: both("Marea vacía", "Hollow tide"), AERO: both("Molino roto", "Broken windmill"),
  TERMO: both("Erupción fría", "Cold eruption"), MAGNE: both("Imán invertido", "Inverted magnet"), ATON: both("Fisión muda", "Mute fission"),
  KINETRIX: both("Rebote", "Rebound"), H2NOVA: both("Cadena apagada", "Dark chain"), QUANTUM: both("Cuatro reflejos", "Four reflections"),
};

/** Only what you do not carry; and if you carry everything, the three you raised the least. */
export const reverseEnergies = (swarm: readonly { energyId?: OrbiEnergyId; level: number }[]): ReverseEnergy[] => {
  const best = new Map<OrbiEnergyId, number>();
  for (const { energyId, level } of swarm) if (energyId) best.set(energyId, Math.max(best.get(energyId) ?? 0, level));
  const missing = REVERSE_ENERGIES.filter((energy) => !best.has(energy));
  if (missing.length > 0) return missing.slice(0, 3);
  return [...REVERSE_ENERGIES].sort((a, b) => best.get(a)! - best.get(b)! || REVERSE_ENERGIES.indexOf(a) - REVERSE_ENERGIES.indexOf(b)).slice(0, 3);
};

export type ReverseStage = "REST" | "STRIKE" | "DAZZLED";
export interface ReverseState {
  readonly energies: readonly ReverseEnergy[];
  stage: ReverseStage;
  leftMs: number;
  turn: number;
  /** Which energies speak in this blow. */
  speaking: ReverseEnergy[];
  blows: Blow[];
  /** MAGNE pulls while its blow is coming. */
  pullMs: number;
  /** Where the glass of the mirror stands; it is set on arrival. */
  glassX: number | null;
}
export const createReverse = (energies: readonly ReverseEnergy[]): ReverseState =>
  ({ energies: energies.length > 0 ? energies : ["QUANTUM"], stage: "REST", leftMs: 1_100, turn: 0, speaking: [], blows: [], pullMs: 0, glassX: null });
export const reversePhase = (health: number, maxHealth: number): 1 | 2 | 3 => health / maxHealth <= 0.35 ? 3 : health / maxHealth <= 0.7 ? 2 : 1;

/** Never less than this between the drawing and the blow. */
export const REVERSE_WARN_MS = 1_000;
const DAZZLED_MS = 2_100;
const REACH = 900;

/** What each energy does, turned against whoever left it out. */
export const composeBlow = (energy: ReverseEnergy, boss: Point, pilot: Point, turn: number, damage: number): Blow[] => {
  const aim = Math.atan2(pilot.y - boss.y, pilot.x - boss.x), far = Math.hypot(pilot.x - boss.x, pilot.y - boss.y), W = REVERSE_WARN_MS;
  const lane = (angle: number, half: number, warn: number, hold = 300, from: Point = boss, reach = REACH) => blow({ kind: "LANE", x: from.x, y: from.y, angle, reach, half }, energy, warn, hold, damage);
  const disc = (x: number, y: number, reach: number, warn: number, hold = 280) => blow({ kind: "DISC", x, y, reach }, energy, warn, hold, damage);
  const side = turn % 2 ? 1 : -1;
  switch (energy) {
    case "FOTON": return [-2, -1, 0, 1, 2].map((step) => lane(aim + step * 0.36, 13, W + 60));
    case "HYDRO": return [115, 205, 295].map((reach, index) => blow({ kind: "RING", x: boss.x, y: boss.y, reach, half: 20 }, energy, W + index * 420, 240, damage));
    case "AERO": return [0, 1, 2].flatMap((beat) => [0, 1, 2].map((arm) => lane(aim + side * beat * 0.42 + arm * Math.PI * 2 / 3, 13, W + beat * 520, 220)));
    case "TERMO": return [disc(pilot.x, pilot.y, 54, W), ...[0, 1, 2, 3].map((leg) => disc(pilot.x + Math.cos(aim + Math.PI / 4 + leg * Math.PI / 2) * 112, pilot.y + Math.sin(aim + Math.PI / 4 + leg * Math.PI / 2) * 112, 46, W + 460))];
    case "MAGNE": return [disc(boss.x, boss.y, 168, W + 700, 340)];
    case "ATON": return [disc(pilot.x, pilot.y, 76, W + 80), ...[0, 1, 2, 3].map((leg) => disc(pilot.x + Math.cos(leg * Math.PI / 2) * 138, pilot.y + Math.sin(leg * Math.PI / 2) * 138, 40, W + 640))];
    case "KINETRIX": {
      // It runs through the pilot, and what it hits sends it back.
      const long = Math.min(560, far + 190), x = boss.x + Math.cos(aim) * long, y = boss.y + Math.sin(aim) * long;
      const back = aim + Math.PI - side * 0.62, x2 = x + Math.cos(back) * 470, y2 = y + Math.sin(back) * 470;
      return [lane(aim, 19, W, 260, boss, long), lane(back, 19, W + 330, 260, { x, y }, 470), lane(back + Math.PI + side * 1.1, 19, W + 660, 260, { x: x2, y: y2 }, 470)];
    }
    case "H2NOVA": return [0, 1, 2, 3, 4, 5].map((link) => disc(boss.x + Math.cos(aim) * (92 + link * 76), boss.y + Math.sin(aim) * (92 + link * 76), 38, W + link * 110, 230));
    case "QUANTUM": {
      const dx = pilot.x - boss.x, dy = pilot.y - boss.y;
      return [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sy], index) => disc(boss.x + dx * sx, boss.y + dy * sy, 58, W + (index === 0 ? 0 : 360)));
    }
  }
};

export interface ReverseStep { announced: ReverseEnergy[] | null; landed: number; hits: Blow[]; dazzled: boolean; pull: Point | null }
const CHAIN_MS = 640, REST_MS = [900, 760, 640] as const, PILOT_RADIUS = 9;
export const stepReverse = (state: ReverseState, boss: Point, pilot: Point, deltaMs: number, phase: 1 | 2 | 3): ReverseStep => {
  const step: ReverseStep = { announced: null, landed: 0, hits: [], dazzled: false, pull: null };
  const { blows, landed, hits } = stepBlows(state.blows, deltaMs, pilot, PILOT_RADIUS);
  state.blows = blows;
  step.landed = landed.length;
  step.hits = hits;
  if (state.pullMs > 0) {
    state.pullMs -= deltaMs;
    const far = Math.hypot(boss.x - pilot.x, boss.y - pilot.y);
    if (far > 60) step.pull = { x: (boss.x - pilot.x) / far, y: (boss.y - pilot.y) / far };
  }
  state.leftMs -= deltaMs;
  if (state.stage === "REST" && state.leftMs <= 0) {
    const { energies } = state;
    // First one speaks, then two, and in the end everyone, always one after another.
    const count = Math.min(energies.length, phase);
    state.speaking = Array.from({ length: count }, (_, index) => energies[(state.turn + index) % energies.length]);
    state.blows = [...state.blows, ...state.speaking.flatMap((energy, index) =>
      composeBlow(energy, boss, pilot, state.turn, phase === 3 ? 13 : 12).map((one) => ({ ...one, inMs: one.inMs + index * CHAIN_MS, warnMs: one.warnMs + index * CHAIN_MS })))];
    if (state.speaking.includes("MAGNE")) state.pullMs = REVERSE_WARN_MS + 500;
    state.stage = "STRIKE";
    state.leftMs = Math.max(...state.blows.map(({ inMs, holdMs }) => inMs + holdMs)) + 60;
    state.turn += count;
    step.announced = state.speaking;
  } else if (state.stage === "STRIKE" && state.leftMs <= 0) {
    state.stage = "DAZZLED";
    state.leftMs = DAZZLED_MS;
    step.dazzled = true;
  } else if (state.stage === "DAZZLED" && state.leftMs <= 0) {
    state.stage = "REST";
    state.leftMs = REST_MS[phase - 1];
    state.speaking = [];
  }
  return step;
};
/** Open after each blow; and any time, to whoever reacts with what it is using. */
export const reverseDamage = (state: ReverseState, energy: OrbiEnergyId | undefined): number => {
  const answers = Boolean(energy && state.speaking.some((one) => findEnergyReaction(one, energy)));
  return (state.stage === "DAZZLED" ? 2.2 : 0.85) * (answers ? 1.4 : 1);
};
