/**
 * ES-30 — COORDENADAS DE UNIVERSO.
 *
 * Past the known worlds, every ten sectors a universe is born: a name, a law of
 * its own, a visiting anomaly, the family that lives in it, a colour, a sky and
 * a song. All of it comes out of eight letters, so the same code is the same
 * universe on any device, and a pilot can send it to a friend.
 *
 * Pure data: no DOM, no Math.random and no server.
 */
import { ANOMALIES, type Anomaly, type AnomalyId } from "./anomalies";
import type { AscentPlace } from "./ascentSky";
import { hashText } from "./dailyUniverse";
import { ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID } from "./ferrumWorld";
import type { ForgedArtId } from "./forgedArt";
import { bossOfWorld, INFINITE_FIRST_SECTOR, INFINITE_WORLD_SPAN, selectInfiniteWorldBoss, type InfiniteWorldId } from "./infiniteWorldDirector";
import type { ScoreTune } from "./swarmScore";
import type { BossChassisId } from "./types";
import type { WorldLawId } from "./worldLaws";

type Bilingual = Readonly<Record<"es" | "en", string>>;
const both = (es: string, en: string): Bilingual => ({ es, en });

// --- THE CODE ---
/** Nothing that can be mistaken for something else when it is read aloud or copied by hand. */
const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const SEED_LETTERS = 6;
const SEED_BITS = 30;
export const CODE_LETTERS = 8;
const checkOf = (seed: number): number => hashText(`orbi-coordinates/${seed}`) % 1_024;
const spell = (value: number, letters: number): string =>
  Array.from({ length: letters }, (_, index) => LETTERS[Math.floor(value / 32 ** (letters - 1 - index)) % 32]).join("");
/** Six letters that say which universe and two that say they were copied well. */
export const codeOf = (seed: number): string => {
  const whole = seed >>> 0 & (2 ** SEED_BITS - 1), text = spell(whole, SEED_LETTERS) + spell(checkOf(whole), 2);
  return `${text.slice(0, 4)}-${text.slice(4)}`;
};
/** What somebody typed, tidied: capitals, no spaces, and the letters that look like numbers. */
export const tidyCode = (text: string): string =>
  text.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V").replace(/[^0-9A-Z]/g, "").slice(0, CODE_LETTERS);
/** The seed inside a code, or null when no universe has it. It never throws. */
export const readCode = (text: unknown): number | null => {
  if (typeof text !== "string" || text.length > 64) return null;
  const bare = tidyCode(text);
  if (bare.length !== CODE_LETTERS) return null;
  let value = 0;
  for (const letter of bare) {
    const at = LETTERS.indexOf(letter);
    if (at < 0) return null;
    value = value * 32 + at;
  }
  const seed = Math.floor(value / 1_024);
  return checkOf(seed) === value % 1_024 ? seed : null;
};

// --- THE LAWS ---
export type CosmicLawId = "DENSE" | "SWIFT" | "GLASS" | "THIRST" | "YOUNG" | "FERTILE" | "QUIET" | "PENDULUM";
export interface CosmicLaw {
  id: CosmicLawId;
  name: Bilingual;
  rule: Bilingual;
  /** Everything it changes, as a share of the usual. */
  foeSize: number;
  foeHealth: number;
  foeSpeed: number;
  pilotSpeed: number;
  dash: number;
  damage: number;
  hurt: number;
  /** Chance of a second drop. */
  bounty: number;
  /** Shield that each fallen enemy gives back. */
  sip: number;
}
const USUAL = { foeSize: 1, foeHealth: 1, foeSpeed: 1, pilotSpeed: 1, dash: 1, damage: 1, hurt: 1, bounty: 0, sip: 0 };
export const COSMIC_LAWS: readonly CosmicLaw[] = [
  { ...USUAL, id: "DENSE", name: both("Materia densa", "Dense matter"), rule: both("Todo pesa más: enemigos grandes, duros y lentos, que sueltan el doble.", "Everything weighs more: enemies are large, tough and slow, and drop twice as much."), foeSize: 1.18, foeHealth: 1.32, foeSpeed: 0.78, bounty: 0.5 },
  { ...USUAL, id: "SWIFT", name: both("Tiempo veloz", "Swift time"), rule: both("Aquí todo corre: ellos, tú y la recarga de tu Dash.", "Everything runs here: they do, you do, and so does your Dash."), foeSpeed: 1.2, pilotSpeed: 1.14, dash: 1.9 },
  { ...USUAL, id: "GLASS", name: both("Universo de vidrio", "Universe of glass"), rule: both("Tu enjambre golpea la mitad más fuerte, y a ti también te duele más.", "Your swarm hits half as hard again, and it hurts you more too."), damage: 1.5, hurt: 1.4 },
  { ...USUAL, id: "THIRST", name: both("Espacio sediento", "Thirsty space"), rule: both("Cada enemigo que cae te devuelve escudo, pero sus golpes duelen más.", "Every enemy that falls gives you shield back, but their blows hurt more."), sip: 1.1, hurt: 1.2 },
  { ...USUAL, id: "YOUNG", name: both("Luz joven", "Young light"), rule: both("Enemigos pequeños y frágiles, y mucho más rápidos.", "Small and fragile enemies, and much faster ones."), foeSize: 0.84, foeHealth: 0.62, foeSpeed: 1.26 },
  { ...USUAL, id: "FERTILE", name: both("Espacio fértil", "Fertile space"), rule: both("Casi todo lo que cae deja algo más. Tu enjambre golpea un poco menos.", "Almost everything that falls leaves something more. Your swarm hits a little less."), bounty: 0.75, damage: 0.88 },
  { ...USUAL, id: "QUIET", name: both("Vacío sereno", "Serene void"), rule: both("Nada tiene prisa: los golpes duelen menos y las peleas duran más.", "Nothing is in a hurry: blows hurt less and fights last longer."), hurt: 0.72, foeHealth: 1.22, foeSpeed: 0.9 },
  { ...USUAL, id: "PENDULUM", name: both("Impulso eterno", "Endless momentum"), rule: both("El Dash vuelve al doble de rápido, y ellos resisten más.", "The Dash comes back twice as fast, and they endure more."), dash: 2.4, foeHealth: 1.15 },
];

// --- THE UNIVERSE ---
export const UNIVERSE_SPAN = 10;
/** Worlds in the forged sheet: three across and two down. */
export const PLANETS = 6;
export type Family = Exclude<InfiniteWorldId, "RIFT">;
export interface SkyBody { cell: number; x: number; y: number; size: number; depth: number }
export interface Universe {
  code: string;
  seed: number;
  name: string;
  law: CosmicLaw;
  anomaly: Anomaly;
  /** Who lives here, and who comes to visit. */
  family: Family;
  guest: Family;
  color: string;
  shade: string;
  sky: ForgedArtId;
  ascent: AscentPlace;
  bodies: readonly SkyBody[];
  song: ScoreTune;
}
const HEADS = ["Vel", "Or", "Nay", "Thal", "Kir", "Zer", "Il", "Mar", "Eos", "Drav", "Sol", "Quen", "Ast", "Lum", "Vor", "Hal", "Ery", "Tal", "Ond", "Syr", "Bel", "Cor", "Ulm", "Ryn"] as const;
const HEARTS_ = ["ar", "o", "ethi", "una", "ira", "on", "ebri", "ali", "ude", "ista", "eno", "ivi", "ora", "adi", "uri", "eli"] as const;
const TAILS = ["s", "dis", "ra", "vel", "th", "nia", "x", "lor", "mis", "ne", "ka", "rion"] as const;
/** Colour of the light and of the dark on the other side. */
const LIGHTS: readonly (readonly [string, string])[] = [
  ["#ff8f6b", "#3a1030"], ["#ffd166", "#3a1c0a"], ["#8ff0a4", "#06302c"], ["#63d2ff", "#0a1c4a"], ["#b79bff", "#220c4c"], ["#ff8fc7", "#3a0a34"],
  ["#7ff3e6", "#04283a"], ["#ffb347", "#40120c"], ["#b8f06a", "#0c2a1c"], ["#9db8ff", "#0e1240"], ["#ff7a7a", "#360a18"], ["#f2ddb0", "#2a1c10"],
];
const SKIES: readonly ForgedArtId[] = ["space_SOLAR_PLAINS", "space_DEEP_WATER", "space_CYBER_VOID", "space_ACID_SWAMP", "space_MAGMA_CHAMBER", "space_QUANTUM_NEXUS", "realmNula", "realmCentral", "realmMarea", "realmSimbia"];
const CLIMBS: readonly AscentPlace[] = ["SOLAR_PLAINS", "DEEP_WATER", "CYBER_VOID", "ACID_SWAMP", "MAGMA_CHAMBER", "QUANTUM_NEXUS"];
const FAMILIES: readonly Family[] = [ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID];
const LAW_OF: Readonly<Record<Family, WorldLawId>> = { [ASTERIA_WORLD_CHOICE]: "GRAVITY", [FERRUM_WORLD_ID]: "CONVEYOR", [PYRA_WORLD_ID]: "HEAT" };
export const FAMILY_TEXT: Readonly<Record<Family, { name: string; who: Bilingual }>> = {
  [ASTERIA_WORLD_CHOICE]: { name: "ASTERIA", who: both("Guardianes de anillos y pozos de gravedad", "Ring guardians and gravity wells") },
  [FERRUM_WORLD_ID]: { name: "FERRUM", who: both("Máquinas y corrientes de plasma", "Machines and plasma currents") },
  [PYRA_WORLD_ID]: { name: "PYRA", who: both("Criaturas de magma y calor", "Creatures of magma and heat") },
};
/** Seven notes each: bright, dark, sunken, eastern and dreaming. */
const SCALES: readonly (readonly number[])[] = [[0, 2, 4, 6, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10], [0, 1, 3, 5, 7, 8, 10], [0, 1, 4, 5, 7, 8, 11], [0, 2, 3, 5, 7, 9, 10], [0, 2, 4, 5, 7, 9, 10], [0, 2, 3, 6, 7, 8, 11]];
const TURNS: readonly (readonly number[])[] = [[0, 5, 3, 4, 0, 5, 1, 4], [0, 3, 0, 4, 5, 3, 1, 4], [0, 1, 0, 6, 0, 1, 3, 1], [0, 2, 5, 4, 0, 2, 3, 4], [0, 6, 5, 4, 0, 6, 3, 4], [0, 4, 5, 3, 0, 4, 1, 0]];

export const createUniverse = (seed: number): Universe => {
  const whole = seed >>> 0 & (2 ** SEED_BITS - 1), code = codeOf(whole);
  const roll = (channel: string, count: number): number => hashText(`orbi-universe/${code}/${channel}`) % count;
  const pick = <T,>(items: readonly T[], channel: string): T => items[roll(channel, items.length)];
  const family = pick(FAMILIES, "family"), guest = pick(FAMILIES.filter((one) => one !== family), "guest"), [color, shade] = pick(LIGHTS, "light");
  // The visiting rule never fights the ground it lands on.
  const star = roll("star", PLANETS);
  const anomaly = pick(ANOMALIES.filter(({ avoids }) => !avoids.includes(LAW_OF[family]) && !avoids.includes(LAW_OF[guest])), "anomaly");
  return {
    code, seed: whole, family, guest, color, shade, anomaly, law: pick(COSMIC_LAWS, "law"), sky: pick(SKIES, "sky"), ascent: pick(CLIMBS, "ascent"),
    name: (pick(HEADS, "head") + pick(HEARTS_, "heart") + pick(TAILS, "tail")).toUpperCase(),
    bodies: [
      // Those with rings are drawn smaller in the sheet: here they get their size back.
      { cell: star, x: 0.16 + roll("starX", 68) / 100, y: 0.2 + roll("starY", 40) / 100, size: (250 + roll("starSize", 170)) * (star % 3 === 1 ? 1.5 : 1), depth: 0.2 },
      { cell: roll("moon", PLANETS), x: 0.06 + roll("moonX", 88) / 100, y: 0.12 + roll("moonY", 70) / 100, size: 70 + roll("moonSize", 60), depth: 0.38 },
    ],
    song: { bpm: 92 + roll("bpm", 41), root: 38 + roll("root", 12), scale: pick(SCALES, "scale"), chords: pick(TURNS, "chords") },
  };
};
export const universeFromCode = (text: unknown): Universe | null => { const seed = readCode(text); return seed === null ? null : createUniverse(seed); };

// --- THE JOURNEY ---
/** Where a run is: the known worlds first, or somebody's coordinates from the very first sector. */
export interface Journey {
  /** The code it began with, or null when it began in the known worlds. */
  origin: string | null;
  seed: string;
  universe: Universe | null;
  /** Those it has been to, in order. */
  seen: string[];
}
export const createJourney = (runSeed: string, code: string | null = null): Journey => {
  const origin = code === null ? null : universeFromCode(code);
  return { origin: origin?.code ?? null, seed: origin ? `code/${origin.code}` : runSeed, universe: null, seen: [] };
};
export const blockOf = (sector: number): number => Math.floor((sector - INFINITE_FIRST_SECTOR) / UNIVERSE_SPAN);
export const depthIn = (sector: number): number => (sector - INFINITE_FIRST_SECTOR) % UNIVERSE_SPAN + 1;
/** The universe of a sector: none in the first ten of an ordinary run. */
export const universeAt = (journey: Pick<Journey, "origin" | "seed">, sector: number): Universe | null => {
  if (!Number.isInteger(sector) || sector < INFINITE_FIRST_SECTOR) return null;
  const block = blockOf(sector);
  if (block === 0) return journey.origin ? universeFromCode(journey.origin) : null;
  return createUniverse(hashText(`orbi-birth/${journey.seed}/${block}`));
};
/** Three stops of five are at home; the other two, with whoever visits. */
export const worldIn = (universe: Universe, sector: number): Family =>
  Math.floor((depthIn(sector) - 1) / INFINITE_WORLD_SPAN) % 2 === 0 ? universe.family : universe.guest;
/** One spawn of every four belongs to the other family. */
export const nativeIn = (universe: Universe, sector: number, ordinal: number): Family => {
  const home = worldIn(universe, sector);
  return Math.floor(ordinal) % 4 === 3 ? home === universe.family ? universe.guest : universe.family : home;
};
/** Its boss is the one of whoever lives there; the Devourer and the duels keep their sectors. */
export const bossIn = (universe: Universe, sector: number): BossChassisId | null =>
  sector % 25 === 0 ? null : sector >= 60 && sector % 30 === 0 ? selectInfiniteWorldBoss(sector) : bossOfWorld(worldIn(universe, sector));
export const VISITS: readonly number[] = [3, 6, 9];
export const visitAt = (universe: Universe | null, sector: number): AnomalyId | null => universe && VISITS.includes(depthIn(sector)) ? universe.anomaly.id : null;
/** What it is worth to cross one from end to end. */
export const CROSSING_CREDITS = 100;

// --- WHAT IS REMEMBERED ---
const KEY = "orbi_energy_swarm_universes_v1";
const KEPT = 12;
export interface Landfall { code: string; depth: number }
/** The last ones visited, the most recent first. */
export const loadLandfalls = (): Landfall[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!Array.isArray(saved)) return [];
    const kept = new Map<string, Landfall>();
    for (const one of saved as Partial<Landfall>[]) {
      const seed = readCode(one?.code);
      if (seed === null || !Number.isInteger(one.depth)) continue;
      kept.set(codeOf(seed), { code: codeOf(seed), depth: Math.max(1, Math.min(UNIVERSE_SPAN, one.depth!)) });
      if (kept.size >= KEPT) break;
    }
    return [...kept.values()];
  } catch { return []; }
};
export const saveLandfall = (code: string, depth: number): Landfall[] => {
  const before = loadLandfalls(), old = before.find((one) => one.code === code), now = { code, depth: Math.max(old?.depth ?? 1, Math.max(1, Math.min(UNIVERSE_SPAN, Math.floor(depth)))) };
  const all = [now, ...before.filter((one) => one !== old)].slice(0, KEPT);
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode */ }
  return all;
};
/** The code that somebody's link carries, already checked. */
export const codeInAddress = (search: string): string | null => {
  try { const text = new URLSearchParams(search).get("u"), seed = text === null ? null : readCode(text); return seed === null ? null : codeOf(seed); } catch { return null; }
};
