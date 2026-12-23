import type { OrbiEnergyId } from "./types";

/**
 * ES-14B — single source of truth for what the 14 run upgrades DO.
 *
 * Ten of them used to be offered, stacked and displayed without any system
 * reading them. Every upgrade must now change at least one number returned
 * here (or in foton_integrity / formation_synchronizer / mitotic_mitosis /
 * swarm_overscale, which the engine already consumed), and
 * tests/run-upgrade-effects.test.ts proves it stack by stack.
 */
export type RunUpgradeStacks = Readonly<Record<string, number>>;

export const QUANTUM_FRACTURE_CRIT_CAP = 0.4;

const stacksOf = (upgrades: RunUpgradeStacks, id: string): number => {
  const value = upgrades[id];
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
};

export interface ShotUpgradeEffects {
  damageMultiplier: number;
  cooldownMultiplier: number;
  projectileSpeedMultiplier: number;
  splashRadiusMultiplier: number;
  splashDamageMultiplier: number;
  slowMultiplier: number;
  critChanceBonus: number;
  /** Enemies the shot goes through before it is spent. */
  pierce: number;
}

const HEAVY_ENERGIES: ReadonlySet<OrbiEnergyId> =
  new Set<OrbiEnergyId>(["ATON", "KINETRIX", "MAGNE"]);

/** Per-shot effects for the energy that fires. Energies never borrow boosts. */
export const projectShotUpgradeEffects = (
  upgrades: RunUpgradeStacks,
  energyId: OrbiEnergyId | undefined,
): ShotUpgradeEffects => {
  const solar = energyId === "FOTON" ? stacksOf(upgrades, "solar_overcharge") : 0;
  const hydro = energyId === "HYDRO" ? stacksOf(upgrades, "hydro_regenesis") : 0;
  const wind = energyId === "AERO" ? stacksOf(upgrades, "wind_acceleration") : 0;
  const thermal = energyId === "TERMO" ? stacksOf(upgrades, "thermal_expansion") : 0;
  const nuclear = energyId && HEAVY_ENERGIES.has(energyId)
    ? stacksOf(upgrades, "nuclear_density") : 0;
  const quantum = stacksOf(upgrades, "quantum_fracture");
  return {
    damageMultiplier: 1 + solar * 0.25 + nuclear * 0.25,
    cooldownMultiplier: 1 / (1 + wind * 0.2),
    projectileSpeedMultiplier: 1 + wind * 0.25,
    splashRadiusMultiplier: 1 + thermal * 0.3,
    splashDamageMultiplier: 1 + thermal * 0.2,
    slowMultiplier: 1 + hydro * 0.2,
    critChanceBonus: Math.min(QUANTUM_FRACTURE_CRIT_CAP, quantum * 0.08),
    pierce: solar,
  };
};

export interface CommandUpgradeEffects {
  moveSpeedMultiplier: number;
  magnetRadiusBonus: number;
  shieldRegenPerSecond: number;
  overloadGainMultiplier: number;
  leashMultiplier: number;
  /** Disruption timers run this many times faster. */
  disruptionRecoveryMultiplier: number;
}

/** Effects on ENERGY and on the swarm as a whole. */
export const projectCommandUpgradeEffects = (
  upgrades: RunUpgradeStacks,
): CommandUpgradeEffects => {
  const cohesion = stacksOf(upgrades, "swarm_cohesion");
  return {
    moveSpeedMultiplier: 1 + stacksOf(upgrades, "command_velocity") * 0.15,
    magnetRadiusBonus: stacksOf(upgrades, "core_magnetism") * 100,
    shieldRegenPerSecond: stacksOf(upgrades, "hydro_regenesis") * 0.6,
    overloadGainMultiplier: 1 + stacksOf(upgrades, "fusion_resonance") * 0.25,
    leashMultiplier: 1 + cohesion * 0.3,
    disruptionRecoveryMultiplier: 2 ** cohesion,
  };
};
