import type { Bestiary } from "./bestiary";
import { TRAITS, type OrbiTrait } from "./orbiMemory";
import { EnemyType, type OrbiEnergyId } from "./types";
import type { Homecomer, Voyage } from "./voyage";

/**
 * ES-25C — EL NEXUS. Home is a power station that went dark, floating in deep
 * space. Voyages light it place by place, and the ORBI that come back live there.
 * It gives stories and paths, never strength.
 */
export const NEXUS_ENERGIES = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM"] as const satisfies readonly OrbiEnergyId[];
export interface Resident {
  energy: OrbiEnergyId;
  level: number;
  trait: OrbiTrait | null;
  count: number;
  /** Voyages it came back from. */
  voyages: number;
}
export interface Spoken { id: string; at: number }
export interface NexusBook {
  version: 1;
  voyages: number;
  residents: Resident[];
  last: Voyage | null;
  spoken: Spoken[];
  /** Lights already celebrated, so each one is only turned on once. */
  seen: string[];
  /** Way of playing chosen last: one tap away. */
  way: NexusWay;
}
export const NEXUS_WAYS = ["CAMPAIGN", "EXPEDITION", "DAILY", "SUMMIT", "ASTERIA", "FERRUM", "PYRA", "INFINITE", "SCORE", "NULA", "NIGHT", "MAREA", "SIMBIA"] as const;
export type NexusWay = typeof NEXUS_WAYS[number];
const KEY = "orbi_energy_swarm_nexus_v1";
/** Voyages before the same words may be heard again. */
export const SILENCE = 10;

export const createNexus = (): NexusBook => ({
  version: 1, voyages: 0, residents: [], last: null, spoken: [], seen: [], way: "CAMPAIGN" });

const isEnergy = (value: unknown): value is OrbiEnergyId => (NEXUS_ENERGIES as readonly unknown[]).includes(value);
const whole = (value: unknown, min: number, max: number): number =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(min, Math.min(max, Math.floor(value))) : min;

/** Anything unexpected in storage is simply not there. */
export const parseNexus = (raw: string | null): NexusBook => {
  const book = createNexus();
  if (!raw) return book;
  try {
    const value = JSON.parse(raw) as Partial<NexusBook>;
    if (value?.version !== 1) return book;
    book.voyages = whole(value.voyages, 0, 1e9);
    if (Array.isArray(value.residents)) for (const one of value.residents) {
      if (!isEnergy(one?.energy) || book.residents.some(({ energy }) => energy === one.energy)) continue;
      book.residents.push({ energy: one.energy, level: whole(one.level, 1, 8), voyages: whole(one.voyages, 1, 1e6),
        trait: one.trait && one.trait in TRAITS ? one.trait : null, count: whole(one.count, 0, 1e6) });
    }
    const { last } = value;
    if (last && typeof last === "object" && Array.isArray(last.back) && Array.isArray(last.lost) && Array.isArray(last.bosses) &&
        Array.isArray(last.traits) && Array.isArray(last.rescued) && Array.isArray(last.purified) && Array.isArray(last.gone) &&
        Number.isFinite(last.missions) && Number.isFinite(last.n) && ["WON", "HOME", "LOST"].includes(last.outcome)) {
      book.last = last;
      // Voyages written before ES-26 say nothing about pacts.
      if (!Array.isArray(last.pacts)) last.pacts = [];
      if (last.debt !== "PAID" && last.debt !== "BETRAYED") last.debt = null;
    }
    if (Array.isArray(value.spoken)) book.spoken = value.spoken.filter((one) => typeof one?.id === "string" && Number.isFinite(one.at)).slice(-80);
    if (Array.isArray(value.seen)) book.seen = value.seen.filter((one) => typeof one === "string").slice(0, 60);
    if ((NEXUS_WAYS as readonly unknown[]).includes(value.way)) book.way = value.way!;
  } catch { /* a page that cannot be read is an empty page */ }
  return book;
};
export const loadNexus = (): NexusBook => { try { return parseNexus(localStorage.getItem(KEY)); } catch { return createNexus(); } };
export const saveNexus = (book: NexusBook): void => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* this visit still counts */ } };
export const clearNexus = (): void => { try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ } };

/** Opens the door: one place for each energy, kept by whoever has the better story. */
export const comeHome = (book: NexusBook, voyage: Voyage, crew: readonly Homecomer[]): void => {
  book.voyages = Math.max(book.voyages + 1, voyage.n);
  book.last = voyage;
  for (const one of crew) {
    if (!isEnergy(one.energy)) continue;
    const at = book.residents.find(({ energy }) => energy === one.energy);
    if (!at) { book.residents.push({ ...one, voyages: 1 }); continue; }
    at.voyages += 1;
    at.level = Math.max(at.level, one.level);
    if (one.trait && (one.trait !== at.trait || one.count > at.count)) { at.trait = one.trait; at.count = one.count; }
  }
};

// --- lights ---------------------------------------------------------------
type Bilingual = Readonly<Record<"es" | "en", string>>;
export type PlaceId = "FLY" | "HANGAR" | "TACTICS" | "CODEX" | "CONTROLS" | "SETTINGS" | "ABOUT";
export type LightId = PlaceId | "ASTERIA" | "FERRUM" | "PYRA" | "SUMMIT" | `ORBI/${OrbiEnergyId}`;
export interface NexusFacts {
  runs: number;
  bestSector: number;
  puzzles: number;
  findings: number;
  plants: number;
  devourer: boolean;
  summit: boolean;
  beaten: Bestiary;
  book: NexusBook;
}
export interface NexusLight { id: LightId; lit: boolean; share: number; name: Bilingual; how: Bilingual }

const both = (es: string, en: string): Bilingual => ({ es, en });
const count = (have: number, need: number) => ({ lit: have >= need, share: Math.max(0, Math.min(1, have / need)) });
const yes = (done: boolean) => ({ lit: done, share: done ? 1 : 0 });

/** Every light of the station. The same saved progress always lights the same ones. */
export const nexusLights = (facts: NexusFacts): NexusLight[] => {
  const { book, beaten } = facts;
  const heroes = book.residents.filter(({ trait }) => trait).length;
  const fell = (type: EnemyType) => yes((beaten[type] ?? 0) > 0);
  return [
    { id: "FLY", ...count(facts.runs, 1), name: both("Reactor", "Reactor"), how: both("Termina tu primer viaje", "Finish your first voyage") },
    { id: "HANGAR", ...count(facts.bestSector, 5), name: both("Hangar", "Hangar"), how: both("Llega al sector 5", "Reach sector 5") },
    { id: "TACTICS", ...count(facts.puzzles, 3), name: both("Táctica", "Tactics"), how: both("Resuelve 3 retos del Laboratorio", "Solve 3 Laboratory puzzles") },
    { id: "CODEX", ...count(facts.findings, 10), name: both("Códice", "Codex"), how: both("Descubre 10 estrellas de la Bitácora", "Discover 10 stars of the Logbook") },
    { id: "SETTINGS", ...count(facts.plants, 3), name: both("Sala de máquinas", "Engine room"), how: both("Enciende 3 centrales distintas en tus viajes", "Light 3 different power plants on your voyages") },
    { id: "CONTROLS", ...count(heroes, 3), name: both("Torre de control", "Control tower"), how: both("Trae a casa 3 ORBI con un rasgo propio", "Bring home 3 ORBI with a trait of their own") },
    { id: "ABOUT", ...yes(facts.devourer), name: both("Observatorio", "Observatory"), how: both("Vence al Devorador", "Beat the Devourer") },
    { id: "ASTERIA", ...fell(EnemyType.BOSS_ARCHON), name: both("Luna de ASTERIA", "Moon of ASTERIA"), how: both("Vence al Arconte del Umbral", "Beat the Threshold Archon") },
    { id: "FERRUM", ...fell(EnemyType.BOSS_OMEGA), name: both("Luna de FERRUM", "Moon of FERRUM"), how: both("Vence a la Fundición Omega", "Beat the Omega Foundry") },
    { id: "PYRA", ...fell(EnemyType.BOSS_SOLFERNAX), name: both("Luna de PYRA", "Moon of PYRA"), how: both("Vence a Solfernax", "Beat Solfernax") },
    { id: "SUMMIT", ...yes(facts.summit), name: both("Corona del reactor", "Crown of the reactor"), how: both("Llega a lo alto de la Cumbre", "Reach the top of the Summit") },
    ...NEXUS_ENERGIES.map((energy): NexusLight => ({ id: `ORBI/${energy}`, ...yes(book.residents.some((one) => one.energy === energy)),
      name: both(`Lámpara de ${energy}`, `Lamp of ${energy}`), how: both(`Trae a ${energy} a casa`, `Bring ${energy} home`) })),
  ];
};

/** What to light next: the place that is closest to it, places before lamps. */
export const nextLight = (lights: readonly NexusLight[]): NexusLight | null => {
  const dark = lights.filter(({ lit }) => !lit);
  // Without the reactor there is no light for anybody else.
  if (dark[0]?.id === "FLY") return dark[0];
  const places = dark.filter(({ id }) => !id.startsWith("ORBI/"));
  return (places.length > 0 ? places : dark).reduce<NexusLight | null>((best, one) => !best || one.share > best.share ? one : best, null);
};
/** Lights that were not there on the last visit. */
export const freshLights = (book: NexusBook, lights: readonly NexusLight[]): NexusLight[] =>
  lights.filter(({ id, lit }) => lit && !book.seen.includes(id));
