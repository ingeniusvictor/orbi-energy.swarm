/**
 * ES-14B — an ENERGY SWARM run must become a swarm. Wild cores were a flat
 * 12% roll, so an unlucky pilot could reach sector 6 with a single ORBI.
 * The roll is unchanged; this only bounds the worst case, tightly for the
 * first companions and loosely once the swarm exists.
 */
const FIRST_COMPANION_DROPS = [3, 5, 6, 8] as const;
export const LATE_COMPANION_DROPS = 14;

export const getRecruitPityDrops = (swarmSize: number): number =>
  FIRST_COMPANION_DROPS[Math.max(1, Math.floor(swarmSize)) - 1] ?? LATE_COMPANION_DROPS;

/** `dropsWithoutCore` counts the current drop too. */
export const isWildCoreGuaranteed = (
  dropsWithoutCore: number,
  swarmSize: number,
): boolean => dropsWithoutCore >= getRecruitPityDrops(swarmSize);

/** Between sectors the whole field flies to ENERGY: wider than the world, and
 * slower per 60 Hz frame than the 30-unit pickup diameter so it never skips. */
export const HARVEST_PULL_RADIUS = 4000;
export const HARVEST_PULL_SPEED = 13;
