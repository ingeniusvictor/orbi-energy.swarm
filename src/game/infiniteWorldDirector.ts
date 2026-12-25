import type { BossChassisId } from "./types";
import {
  ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID, type PlayableWorld,
} from "./ferrumWorld";

/**
 * ES-14C — Infinite travels through the multiverse.
 *
 * Until now Infinite used none of the fifteen world-native enemies nor the
 * three world bosses. Every two sectors the run crosses into another world;
 * the fourth stop is a Rift, where natives of all three worlds leak together.
 * Deterministic by sector, so seeds stay reproducible.
 */
export const INFINITE_FIRST_SECTOR = 11;
export const INFINITE_WORLD_SPAN = 2;

export type InfiniteWorldId = PlayableWorld | "RIFT";

export const INFINITE_WORLD_ROTATION: readonly InfiniteWorldId[] = [
  ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID, "RIFT",
];
const NATIVE_WORLDS: readonly PlayableWorld[] = [
  ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID,
];

export const INFINITE_WORLD_NAMES: Readonly<Record<InfiniteWorldId, { es: string; en: string }>> = {
  [ASTERIA_WORLD_CHOICE]: { es: "ASTERIA", en: "ASTERIA" },
  [FERRUM_WORLD_ID]: { es: "FERRUM", en: "FERRUM" },
  [PYRA_WORLD_ID]: { es: "PYRA", en: "PYRA" },
  RIFT: { es: "GRIETA MULTIVERSAL", en: "MULTIVERSE RIFT" },
};

const assertSector = (sector: number) => {
  if (!Number.isInteger(sector) || sector < INFINITE_FIRST_SECTOR) {
    throw new RangeError("Infinite worlds require an integer sector at or above 11.");
  }
};

export const getInfiniteWorld = (sector: number): InfiniteWorldId => {
  assertSector(sector);
  const block = Math.floor((sector - INFINITE_FIRST_SECTOR) / INFINITE_WORLD_SPAN);
  return INFINITE_WORLD_ROTATION[block % INFINITE_WORLD_ROTATION.length];
};

/** World whose natives may take this spawn slot. Rifts interleave all three. */
export const getInfiniteNativeWorld = (
  sector: number, spawnOrdinal: number,
): PlayableWorld => {
  const world = getInfiniteWorld(sector);
  if (world !== "RIFT") return world;
  const slot = Math.max(0, Math.floor(spawnOrdinal));
  return NATIVE_WORLDS[(slot + Math.floor(slot / 5)) % NATIVE_WORLDS.length];
};

const WORLD_BOSS_CHASSIS: Readonly<Record<PlayableWorld, BossChassisId>> = {
  [ASTERIA_WORLD_CHOICE]: "ASTERIA_ARCHON",
  [FERRUM_WORLD_ID]: "FERRUM_OMEGA",
  [PYRA_WORLD_ID]: "PYRA_SOLFERNAX",
};
export const bossOfWorld = (world: PlayableWorld): BossChassisId => WORLD_BOSS_CHASSIS[world];

/** Sectors 25, 50, 75… keep the Devourer families. */
export const selectInfiniteWorldBoss = (sector: number): BossChassisId | null => {
  if (sector % 25 === 0) return null;
  // ES-27: once the three worlds have shown theirs, every third boss is one of the duels.
  if (sector >= 60 && sector % 30 === 0) return sector % 60 === 0 ? "REVERSE" : "CACOPHONY";
  const world = getInfiniteWorld(sector);
  return world === "RIFT" ? null : WORLD_BOSS_CHASSIS[world];
};

/** One upgrade each time the run enters another world. */
export const grantsInfiniteUpgrade = (nextSector: number): boolean =>
  Number.isInteger(nextSector) && nextSector > INFINITE_FIRST_SECTOR &&
  (nextSector - INFINITE_FIRST_SECTOR) % INFINITE_WORLD_SPAN === 0;

/** How many living natives of one type may share the arena. */
export const getNativeTypeCap = (
  infinite: boolean, campaignSector: number,
): number => infinite || campaignSector >= 8 ? 3 : campaignSector >= 5 ? 2 : 1;
