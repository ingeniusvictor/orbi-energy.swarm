import type { OrbiEnergyId } from "./types";

/**
 * ES-14B — reactions between energies.
 *
 * When two DIFFERENT energies strike the same enemy within a short window,
 * their real-world pairing reacts. Which ORBI you bring now matters, not only
 * how many. A reaction only amplifies the shot that caused it, so damage,
 * deaths, loot and boss rules stay in the engine's single impact pipeline.
 */
export type EnergyReactionId =
  | "STEAM" | "RAIL" | "FIRESTORM" | "FUEL_CELL" | "FISSION" | "ELECTROLYSIS"
  | "PRISM" | "COLLAPSE" | "TEMPEST" | "METEOR" | "SONIC" | "SUPERCONDUCTOR";

export interface EnergyReaction {
  id: EnergyReactionId;
  pair: readonly [OrbiEnergyId, OrbiEnergyId];
  name: { es: string; en: string };
  color: string;
  /** Multiplies the direct hit. */
  damageMultiplier: number;
  /** Area around the impact and the share of the hit it receives. */
  radius: number;
  areaDamage: number;
  /** Applied to every enemy inside the area. */
  slowMs: number;
  pull: number;
  push: number;
  shieldRestore: number;
}

const reaction = (
  id: EnergyReactionId,
  pair: readonly [OrbiEnergyId, OrbiEnergyId],
  es: string, en: string, color: string,
  effects: Partial<Omit<EnergyReaction, "id" | "pair" | "name" | "color">>,
): EnergyReaction => ({
  id, pair, name: { es, en }, color,
  damageMultiplier: 1, radius: 0, areaDamage: 0,
  slowMs: 0, pull: 0, push: 0, shieldRestore: 0,
  ...effects,
});

export const ENERGY_REACTIONS: readonly EnergyReaction[] = [
  reaction("STEAM", ["HYDRO", "TERMO"], "VAPOR", "STEAM BURST", "#dbeafe",
    { damageMultiplier: 1.3, radius: 82, areaDamage: 0.6, slowMs: 1800 }),
  reaction("RAIL", ["MAGNE", "KINETRIX"], "DISPARO DE RIEL", "RAIL SHOT", "#fde047",
    { damageMultiplier: 2.8 }),
  reaction("FIRESTORM", ["AERO", "TERMO"], "TORMENTA ÍGNEA", "FIRESTORM", "#fb923c",
    { damageMultiplier: 1.1, radius: 112, areaDamage: 0.6 }),
  reaction("FUEL_CELL", ["FOTON", "H2NOVA"], "CELDA SOLAR", "SOLAR CELL", "#86efac",
    { damageMultiplier: 1.4, shieldRestore: 3 }),
  reaction("FISSION", ["ATON", "QUANTUM"], "FISIÓN CUÁNTICA", "QUANTUM FISSION", "#f0abfc",
    { damageMultiplier: 2.1, radius: 62, areaDamage: 0.5 }),
  reaction("ELECTROLYSIS", ["HYDRO", "H2NOVA"], "ELECTRÓLISIS", "ELECTROLYSIS", "#67e8f9",
    { damageMultiplier: 1.2, radius: 66, areaDamage: 0.4, shieldRestore: 2 }),
  reaction("PRISM", ["FOTON", "QUANTUM"], "PRISMA", "PRISM", "#c4b5fd",
    { damageMultiplier: 1.2, radius: 128, areaDamage: 0.45 }),
  reaction("COLLAPSE", ["MAGNE", "ATON"], "COLAPSO", "COLLAPSE", "#f472b6",
    { damageMultiplier: 1.4, radius: 124, areaDamage: 0.45, pull: 34 }),
  reaction("TEMPEST", ["AERO", "HYDRO"], "TEMPESTAD", "TEMPEST", "#bae6fd",
    { damageMultiplier: 1.1, radius: 104, areaDamage: 0.35, slowMs: 2600 }),
  reaction("METEOR", ["KINETRIX", "TERMO"], "METEORO", "METEOR", "#fdba74",
    { damageMultiplier: 1.8, radius: 70, areaDamage: 0.6 }),
  reaction("SONIC", ["AERO", "KINETRIX"], "RÁFAGA SÓNICA", "SONIC BLAST", "#fef9c3",
    { damageMultiplier: 1.3, radius: 92, areaDamage: 0.35, push: 38 }),
  reaction("SUPERCONDUCTOR", ["HYDRO", "MAGNE"], "SUPERCONDUCTOR", "SUPERCONDUCTOR", "#a5f3fc",
    { damageMultiplier: 1.5, radius: 78, areaDamage: 0.4, slowMs: 1200, pull: 16 }),
];

export const REACTION_WINDOW_MS = 1100;
/** One reaction per enemy, and one in the whole field, in this time. */
export const REACTION_ENEMY_COOLDOWN_MS = 1400;
export const REACTION_FIELD_COOLDOWN_MS = 420;

const keyOf = (a: OrbiEnergyId, b: OrbiEnergyId) => a < b ? `${a}+${b}` : `${b}+${a}`;
const BY_PAIR = new Map(ENERGY_REACTIONS.map((entry) =>
  [keyOf(entry.pair[0], entry.pair[1]), entry] as const));

export const findEnergyReaction = (
  a: OrbiEnergyId | undefined, b: OrbiEnergyId | undefined,
): EnergyReaction | null =>
  a && b && a !== b ? BY_PAIR.get(keyOf(a, b)) ?? null : null;

export interface ReactionMark {
  energyId: OrbiEnergyId;
  atMs: number;
}

export interface ReactionInput {
  mark: ReactionMark | undefined;
  energyId: OrbiEnergyId | undefined;
  nowMs: number;
  enemyReadyAtMs: number;
  fieldReadyAtMs: number;
  overload: boolean;
}

/** Overload lifts the field limit and halves the per-enemy one. */
export const resolveEnergyReaction = (input: ReactionInput): EnergyReaction | null => {
  const { mark, energyId, nowMs } = input;
  if (!mark || nowMs - mark.atMs > REACTION_WINDOW_MS || nowMs < mark.atMs) return null;
  if (nowMs < input.enemyReadyAtMs) return null;
  if (!input.overload && nowMs < input.fieldReadyAtMs) return null;
  return findEnergyReaction(mark.energyId, energyId);
};

/** ENERGY crystals fill the meter; at 100 the swarm enters Overload. */
export const OVERLOAD_DURATION_MS = 8000;
export const OVERLOAD_POWER = 1.35;
