import { FORMATIONS } from "./formations";
import { FormationType } from "./types";

/**
 * ES-14B — formations become plays instead of partially-read passives.
 * Declared damage/crit modifiers are applied, and each guard/assault shape
 * owns one verb: intercept, focus, repel, reach, reflect or pierce.
 */
export type FormationVerb =
  "INTERCEPT" | "FOCUS" | "REPEL" | "REACH" | "REFLECT" | "HUNT";

export const FORMATION_VERBS: Readonly<Record<FormationType, FormationVerb>> = {
  [FormationType.LINE]: "INTERCEPT",
  [FormationType.CIRCLE]: "FOCUS",
  [FormationType.DELTA]: "REPEL",
  [FormationType.SHIELD]: "REACH",
  [FormationType.V_SHAPE]: "REFLECT",
  [FormationType.SCATTERED]: "HUNT",
};

export const GUARD_COOLDOWN_MS: Readonly<Partial<Record<FormationVerb, number>>> = {
  INTERCEPT: 2600,
  REFLECT: 3800,
};
export const REPEL_INTERVAL_MS = 2400;
export const REPEL_RADIUS = 135;
export const REPEL_FORCE = 46;
export const REPEL_DAMAGE = 5;

export interface FormationShotEffects {
  damageMultiplier: number;
  critChanceBonus: number;
  rangeBonus: number;
}

export const projectFormationShotEffects = (
  formation: FormationType,
): FormationShotEffects => {
  const config = FORMATIONS[formation];
  return {
    damageMultiplier: 1 + config.damageMod,
    critChanceBonus: config.critChanceMod,
    rangeBonus: FORMATION_VERBS[formation] === "REACH" ? 100 : 0,
  };
};

/**
 * Perfect Shift: changing formation right before a hit cancels it. The window
 * is short on purpose; the normal formation cooldown is what prevents spam.
 */
export const PERFECT_SHIFT_WINDOW_MS = 300;
export const PERFECT_SHIFT_GRACE_MS = 900;
export const PERFECT_SHIFT_RESONANCE = 18;

export const isPerfectShift = (
  nowMs: number,
  lastFormationChangeMs: number | null,
): boolean =>
  lastFormationChangeMs !== null &&
  nowMs >= lastFormationChangeMs &&
  nowMs - lastFormationChangeMs <= PERFECT_SHIFT_WINDOW_MS;
