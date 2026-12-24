import { expandInfiniteSectorWaves } from "../../src/game/infiniteWaveDirector";
import { generateInfiniteSectorRecipe } from "../../src/game/infiniteSectorDirector";
import { planMission } from "../../src/game/sectorMissions";
import type { AnomalyScene } from "../../src/game/anomalies";

/** Sectors as the game generates them: the four routes and Infinite, one after another. */
export const createCampaignPlan = (count: number): { sector: number; seed: number; scene: AnomalyScene }[] => {
  const routes = [["CAMPAIGN", "NONE"], ["ASTERIA", "GRAVITY"], ["FERRUM", "CONVEYOR"], ["PYRA", "HEAT"]] as const;
  return Array.from({ length: count }, (_, index) => {
    const seed = index % 12;
    if (index % 3 === 0) {
      const [world, law] = routes[Math.floor(index / 3) % 4];
      const sector = 3 + Math.floor(index / 12) % 7;
      return { sector, seed, scene: { mutators: [], law, mission: planMission(world, sector, false) } };
    }
    const sector = 11 + index % 990;
    const recipe = generateInfiniteSectorRecipe(sector, `anomaly-${index}`);
    const mutators = [...new Set(expandInfiniteSectorWaves(recipe).flatMap((wave) => [...wave.activeMutators]))];
    return { sector, seed, scene: { mutators, law: "NONE" as const, mission: planMission("RIFT", sector, true) } };
  });
};
