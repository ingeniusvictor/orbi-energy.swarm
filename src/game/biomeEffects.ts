import { getBiomeConfig } from "./biomes";
import { BiomeType } from "./types";

/** ES-14B — every perk announced in the biome cards, as numbers. */
export interface BiomeEffects {
  enemySpeedMultiplier: number;
  crystalValueMultiplier: number;
  shieldRecoveryMultiplier: number;
  cooldownMultiplier: number;
  damageMultiplier: number;
  scoreMultiplier: number;
  magnetRadiusBonus: number;
  critChanceBonus: number;
}

export const projectBiomeEffects = (biome: BiomeType): BiomeEffects => {
  const config = getBiomeConfig(biome);
  return {
    enemySpeedMultiplier: config.enemySpeedMultiplier,
    crystalValueMultiplier: config.crystalValueMultiplier,
    shieldRecoveryMultiplier: biome === BiomeType.DEEP_WATER ? 2 : 1,
    cooldownMultiplier: biome === BiomeType.CYBER_VOID ? 1 / 1.25 : 1,
    damageMultiplier: biome === BiomeType.ACID_SWAMP ? 1.2 : 1,
    scoreMultiplier: biome === BiomeType.MAGMA_CHAMBER ? 1.5 : 1,
    magnetRadiusBonus: biome === BiomeType.QUANTUM_NEXUS ? 60 : 0,
    critChanceBonus: biome === BiomeType.QUANTUM_NEXUS ? 0.1 : 0,
  };
};
