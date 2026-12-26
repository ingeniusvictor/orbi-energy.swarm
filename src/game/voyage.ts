import type { RealmId } from "./realm";
import type { OrbiDeed, OrbiTrait, SwarmMemory } from "./orbiMemory";
import type { EnemyType, OrbiEnergyId, OrbiMember } from "./types";

/**
 * ES-25B — what really happened in a voyage. The engine writes facts here and
 * the Nexus talks about them: whatever is not in this record is never said.
 */
export interface VoyageLog {
  ms: number;
  sectors: number;
  /** Lowest shield of the voyage, and who was closest to ENERGY then. */
  lowest: number;
  brink: { id: string; shield: number } | null;
  blows: number;
  /** Who landed the last blow, only when it is known for sure. */
  hurtBy: EnemyType | null;
  bosses: { type: EnemyType; by: OrbiEnergyId | null }[];
  traits: { energy: OrbiEnergyId; trait: OrbiTrait }[];
  rescued: OrbiEnergyId[];
  purified: OrbiEnergyId[];
  taken: OrbiEnergyId[];
  echo: OrbiEnergyId | null;
  /** ES-26: who was one for a while, and how the debt ended. */
  pacts: [OrbiEnergyId, OrbiEnergyId][];
  debt: "PAID" | "BETRAYED" | null;
}
export const createVoyageLog = (): VoyageLog => ({
  ms: 0, sectors: 0, lowest: 100, brink: null, blows: 0, hurtBy: null,
  bosses: [], traits: [], rescued: [], purified: [], taken: [], echo: null, pacts: [], debt: null,
});
export const voyageClock = (log: VoyageLog, deltaMs: number): void => { log.ms += deltaMs; };

export type VoyageMode = "CAMPAIGN" | "WORLD" | "INFINITE" | "EXPEDITION" | "DAILY" | "SUMMIT" | RealmId;
export type VoyageOutcome = "WON" | "HOME" | "LOST";
export interface Hero { energy: OrbiEnergyId; count: number }
export interface Voyage {
  /** Its number among all of them. */
  n: number;
  mode: VoyageMode;
  world: "ASTERIA" | "FERRUM" | "PYRA" | null;
  outcome: VoyageOutcome;
  sector: number;
  minutes: number;
  blows: number;
  lowest: number;
  killer: EnemyType | null;
  ace: Hero | null;
  shield: Hero | null;
  mixer: Hero | null;
  bosses: VoyageLog["bosses"];
  traits: VoyageLog["traits"];
  rescued: OrbiEnergyId[];
  purified: OrbiEnergyId[];
  /** Taken by a Thief and never seen again. */
  gone: OrbiEnergyId[];
  echo: OrbiEnergyId | null;
  /** ES-26: absent in voyages written before. */
  pacts?: VoyageLog["pacts"];
  debt?: VoyageLog["debt"];
  /** Sector missions completed. */
  missions: number;
  record: boolean;
  /** Who came home this time, and who did not. */
  back: OrbiEnergyId[];
  lost: OrbiEnergyId[];
}

export interface Homecomer { energy: OrbiEnergyId; level: number; trait: OrbiTrait | null; count: number }
export interface VoyageInput {
  n: number; mode: VoyageMode; world: Voyage["world"]; outcome: VoyageOutcome; sector: number;
  missions: Voyage["missions"]; record: boolean; gone: readonly (OrbiEnergyId | undefined)[];
}

type Flyer = Pick<OrbiMember, "id" | "energyId" | "level">;
const real = (energy: OrbiEnergyId | undefined): energy is OrbiEnergyId => Boolean(energy && energy !== "GAIA");
const unique = <T,>(list: readonly T[]): T[] => [...new Set(list)];

const heroOf = (memory: SwarmMemory, deed: OrbiDeed): Hero | null => {
  let best: Hero | null = null;
  for (const { energy, deeds } of memory.byId.values()) {
    const count = Math.floor(deeds[deed] ?? 0);
    if (count > 0 && (!best || count > best.count)) best = { energy, count };
  }
  return best;
};

/** The one everybody would send home first: whoever has a story, then the strongest. */
const storyFirst = (a: Homecomer, b: Homecomer): number =>
  Number(Boolean(b.trait)) - Number(Boolean(a.trait)) || b.level - a.level || a.energy.localeCompare(b.energy);

/** Closes the record. A victory brings everyone back; a defeat, only one to tell it. */
export const closeVoyage = (
  log: VoyageLog, memory: SwarmMemory, swarm: readonly Flyer[], input: VoyageInput, deedOf: (trait: OrbiTrait) => OrbiDeed,
): { voyage: Voyage; crew: Homecomer[] } => {
  const flyers = swarm.flatMap((member): Homecomer[] => {
    if (!real(member.energyId)) return [];
    const record = memory.byId.get(member.id), trait = record?.trait ?? null;
    return [{ energy: member.energyId, level: member.level, trait, count: trait ? Math.floor(record!.deeds[deedOf(trait)] ?? 0) : 0 }];
  }).sort(storyFirst);
  const everyone = flyers.filter((one, index) => flyers.findIndex(({ energy }) => energy === one.energy) === index);
  const crew = input.outcome !== "LOST" ? everyone : log.sectors >= 1 ? everyone.slice(0, 1) : [];
  const back = crew.map(({ energy }) => energy);
  return {
    crew,
    voyage: {
      n: input.n, mode: input.mode, world: input.world, outcome: input.outcome, sector: input.sector,
      minutes: Math.round(log.ms / 60_000), blows: log.blows, lowest: Math.round(log.lowest),
      killer: input.outcome === "LOST" ? log.hurtBy : null,
      ace: heroOf(memory, "KILL"), shield: heroOf(memory, "BLOCK"), mixer: heroOf(memory, "REACTION"),
      bosses: [...log.bosses], traits: [...log.traits], rescued: unique(log.rescued), purified: unique(log.purified),
      gone: unique(input.gone.filter(real)), echo: log.echo, pacts: [...log.pacts], debt: log.debt, missions: input.missions, record: input.record,
      back, lost: input.outcome === "LOST" ? everyone.map(({ energy }) => energy).filter((energy) => !back.includes(energy)) : [],
    },
  };
};
