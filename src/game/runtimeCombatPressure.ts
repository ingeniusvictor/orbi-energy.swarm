import type { RuntimeWaveDescriptor } from "./runtimeWaveDescriptor";

export interface RuntimeCombatPressureProjection {
  sourceMode: RuntimeWaveDescriptor["sourceMode"];
  enemyHealthMultiplier: number;
  enemyMovementSpeedMultiplier: number;
  contactDamageMultiplier: number;
  enemyAttackRateMultiplier: number;
  resourceValueMultiplier: number;
  projectileBudget: number | null;
  spawnSafetyRadius: number;
  hazardIntensity: number;
  minTelegraphMs: number | null;
}

const positiveFiniteOr = (
  value: number | null | undefined,
  fallback: number,
) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value > 0
    ? value
    : fallback;

/**
 * ES-14B — the campaign used to scale health and nothing else, which the
 * product vision explicitly rejects. Hostiles now also get bolder with every
 * sector from the fourth on; the first three keep their original tempo.
 */
export const projectCampaignPressure = (waveNumber: number) => {
  const steps = Math.max(0, Math.min(7,
    Math.floor(Number.isFinite(waveNumber) ? waveNumber : 1) - 3));
  return {
    movement: 1 + steps * 0.05,
    contact: 1 + steps * 0.1,
    attackRate: 1 + steps * 0.12,
  };
};

export const projectRuntimeCombatPressure = (
  descriptor: RuntimeWaveDescriptor,
): RuntimeCombatPressureProjection => {
  if (descriptor.sourceMode === "CAMPAIGN") {
    const campaignPressure = projectCampaignPressure(descriptor.waveNumber);
    return {
      sourceMode: "CAMPAIGN",
      enemyHealthMultiplier: positiveFiniteOr(
        descriptor.pressure.legacyDifficultyMultiplier,
        1,
      ),
      enemyMovementSpeedMultiplier: campaignPressure.movement,
      contactDamageMultiplier: campaignPressure.contact,
      enemyAttackRateMultiplier: campaignPressure.attackRate,
      resourceValueMultiplier: 1,
      projectileBudget: null,
      spawnSafetyRadius: 150,
      hazardIntensity: descriptor.pressure.hazardIntensity,
      minTelegraphMs: null,
    };
  }

  return {
    sourceMode: "INFINITE",
    enemyHealthMultiplier: positiveFiniteOr(
      descriptor.pressure.statMultiplier,
      1,
    ),
    enemyMovementSpeedMultiplier: positiveFiniteOr(
      descriptor.pressure.aggressionMultiplier,
      1,
    ),
    contactDamageMultiplier: positiveFiniteOr(
      descriptor.pressure.statMultiplier,
      1,
    ),
    enemyAttackRateMultiplier: positiveFiniteOr(
      descriptor.pressure.projectileDensityMultiplier,
      1,
    ),
    resourceValueMultiplier: positiveFiniteOr(
      descriptor.rewards.resourceMultiplier,
      1,
    ),
    projectileBudget:
      descriptor.fairness &&
      Number.isFinite(descriptor.fairness.projectileBudget) &&
      descriptor.fairness.projectileBudget > 0
        ? Math.floor(descriptor.fairness.projectileBudget)
        : null,
    spawnSafetyRadius: positiveFiniteOr(
      descriptor.fairness?.spawnSafetyRadius,
      150,
    ),
    hazardIntensity: Math.max(
      0,
      Number.isFinite(descriptor.pressure.hazardIntensity)
        ? descriptor.pressure.hazardIntensity
        : 0,
    ),
    minTelegraphMs:
      descriptor.fairness &&
      Number.isFinite(descriptor.fairness.minTelegraphMs) &&
      descriptor.fairness.minTelegraphMs > 0
        ? descriptor.fairness.minTelegraphMs
        : null,
  };
};
