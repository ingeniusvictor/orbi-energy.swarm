import { ORBI_MAX_EVOLUTION_LEVEL } from "./orbiEvolution";

/**
 * ES-14B — EVO8 levels finally matter in combat.
 *
 * An E1 and an E8 used to fire the exact same shot. Damage and cadence follow
 * the curve GAIA already used (+12% damage, -3.5% cooldown per level); each
 * new BODY (E3 / E5 / E8) also adds a behaviour the player can see.
 */
export interface Evo8CombatScale {
  damageMultiplier: number;
  cooldownMultiplier: number;
  /** Strength of the energy's own trait: slow, splash, pull, push, shield. */
  signatureMultiplier: number;
  /** Extra side shots per volley and the damage each one keeps. */
  sideShots: 0 | 1 | 2;
  sideShotDamage: number;
}

export const getEvo8CombatScale = (level: number | undefined): Evo8CombatScale => {
  const safe = Math.max(1, Math.min(ORBI_MAX_EVOLUTION_LEVEL,
    Math.floor(Number.isFinite(level) ? level as number : 1)));
  const steps = safe - 1;
  return {
    damageMultiplier: 1 + steps * 0.12,
    cooldownMultiplier: 1 - steps * 0.035,
    signatureMultiplier: safe >= 8 ? 1.5 : safe >= 5 ? 1.3 : safe >= 3 ? 1.15 : 1,
    sideShots: safe >= 8 ? 2 : safe >= 5 ? 1 : 0,
    sideShotDamage: safe >= 8 ? 0.5 : safe >= 5 ? 0.4 : 0,
  };
};

/**
 * Wild cores get denser as the run advances, so a normal campaign reaches E5
 * and Infinite keeps the road to E8 open. The certified 29-acquisition EVO8
 * curve is untouched: a dense core simply counts as several acquisitions.
 */
export const getWildCoreDensity = (sector: number): number => {
  if (!Number.isFinite(sector) || sector < 5) return 1;
  if (sector < 13) return 2;
  if (sector < 21) return 3;
  return 4;
};
