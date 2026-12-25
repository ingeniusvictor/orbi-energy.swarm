/**
 * ES-16B — FUEGO CRUZADO: an enemy attack hurts another enemy, but only when
 * the pilot put it there. Being pushed, pulled or dragged by a tamed law
 * leaves an enemy out of place for a moment, and out of place means exposed.
 *
 * It never kills by itself: it hands the engine an ordinary impact, so damage,
 * deaths, loot and boss rules keep a single pipeline.
 */
export const DISPLACED_MS = 1_100;
/** One victim, one crossfire at a time. */
export const CROSSFIRE_COOLDOWN_MS = 520;
export const CROSSFIRE_SCORE = 60;
export const CROSSFIRE_RESONANCE = 5;
/** Pushes weaker than this are only a nudge. */
export const DISPLACING_PUSH = 1.9;

export interface DisplacedBody {
  isDead: boolean;
  isBoss: boolean;
  maxHealth: number;
  size: number;
  displacedUntilMs?: number;
  crossfireReadyAtMs?: number;
}

export const displace = (enemy: DisplacedBody, nowMs: number): void => {
  if (!enemy.isBoss) enemy.displacedUntilMs = nowMs + DISPLACED_MS;
};

export const isDisplaced = (enemy: DisplacedBody, nowMs: number): boolean =>
  !enemy.isDead && !enemy.isBoss && (enemy.displacedUntilMs ?? 0) > nowMs;

export const canCatchCrossfire = (enemy: DisplacedBody, nowMs: number): boolean =>
  isDisplaced(enemy, nowMs) && (enemy.crossfireReadyAtMs ?? 0) <= nowMs;

/** The big ones feel it too, without being erased by it. */
export const projectCrossfireDamage = (enemy: DisplacedBody, hostileDamage: number): number =>
  hostileDamage * 2 + enemy.maxHealth * (enemy.size > 20 ? 0.16 : 0.4);

export const DASH_SHOVE_REACH = 46;
export const DASH_SHOVE_DISTANCE = 74;

/** Sideways and forward, out of ENERGY's way; the heavy ones move less. */
export const projectDashShove = (
  enemy: { x: number; y: number; size: number },
  x: number, y: number, ux: number, uy: number,
): { x: number; y: number } | null => {
  const dx = enemy.x - x, dy = enemy.y - y;
  if (Math.hypot(dx, dy) > DASH_SHOVE_REACH + enemy.size) return null;
  const side = dx * -uy + dy * ux >= 0 ? 1 : -1;
  const reach = DASH_SHOVE_DISTANCE * (enemy.size > 20 ? 0.5 : 1);
  return { x: (ux * 0.5 - uy * side * 0.87) * reach, y: (uy * 0.5 + ux * side * 0.87) * reach };
};
