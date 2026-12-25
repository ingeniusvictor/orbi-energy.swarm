/**
 * ES-19F — BITÁCORA.
 *
 * Every reaction, chain, power plant, tamed law and survived anomaly is written
 * down once, as a star in the sky of findings. Each constellation says where to
 * look for its next star. It opens choices (a trail of light for ENERGY), never
 * more strength: nothing in combat reads this file.
 */
import { ANOMALIES, REWARD_TEXT } from "./anomalies";
import { ENERGY_REACTIONS } from "./energyReactions";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import { POWER_PLANTS } from "./powerPlants";
import { GAS_TEXT, SPACE_MIXES } from "./livingSpace";
import { PACTS } from "./orbiPact";
import { THIRD_ELEMENTS } from "./thirdElement";
import type { OrbiEnergyId } from "./types";
import { WORLD_LAW_TEXT } from "./worldLaws";

type Language = "es" | "en";
type Bilingual = Readonly<Record<Language, string>>;
export type SkyId = "REACTIONS" | "CHAINS" | "PLANTS" | "LAWS" | "ANOMALIES" | "SPACE" | "PACTS";
/** Kind and name: "REACTIONS/STEAM". */
export type FindingId = `${SkyId}/${string}`;

export interface Finding {
  id: FindingId;
  name: Bilingual;
  /** What it does, once it is known. */
  effect: Bilingual;
  /** Where to look for it, without giving everything away. */
  hint: Bilingual;
  color: string;
  energies: readonly OrbiEnergyId[];
}
export interface Sky {
  id: SkyId;
  name: Bilingual;
  /** The trail of light that half of its stars opens. */
  trail: Bilingual;
  color: string;
  findings: readonly Finding[];
}

const LAWS = [
  ["GRAVITY", "ASTERIA", "#a5b4fc"], ["CONVEYOR", "FERRUM", "#fbbf24"], ["HEAT", "PYRA", "#fb7185"],
] as const;
const both = (es: string, en: string): Bilingual => ({ es, en });
const pairOf = (from: string) => ENERGY_REACTIONS.find(({ id }) => id === from)!;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

export const LOGBOOK: readonly Sky[] = [
  {
    id: "REACTIONS", name: both("Reacciones", "Reactions"), trail: both("Estela de chispas", "Trail of sparks"), color: "#fde68a",
    findings: ENERGY_REACTIONS.map(({ id, pair, name, color, radius, slowMs, pull, push, shieldRestore }) => ({
      id: `REACTIONS/${id}` as const, color, energies: pair, name: both(capital(name.es), capital(name.en)),
      effect: shieldRestore > 0 ? both("Golpea y te devuelve escudo", "Strikes and gives shield back")
        : pull > 0 ? both("Estalla y atrae a los que están cerca", "Bursts and draws in whoever is near")
        : push > 0 ? both("Estalla y aleja a los que están cerca", "Bursts and pushes away whoever is near")
        : slowMs > 0 ? both("Estalla y deja lentos a los alcanzados", "Bursts and slows whoever it reaches")
        : radius > 0 ? both("Estalla alrededor del golpe", "Bursts around the hit")
        : both("Un solo golpe, casi tres veces más fuerte", "A single hit, almost three times as strong"),
      hint: both(`Golpea con ${pair[0]} a un enemigo que otra energía acaba de tocar`,
        `Hit with ${pair[0]} a foe that another energy has just touched`),
    })),
  },
  {
    id: "CHAINS", name: both("Tercer elemento", "Third element"), trail: both("Estela de nebulosa", "Nebula trail"), color: "#c4b5fd",
    findings: THIRD_ELEMENTS.map(({ id, from, with: third, name, effect, color }) => ({
      id: `CHAINS/${id}` as const, color, name, effect, energies: [...pairOf(from).pair, third],
      hint: both(`${pairOf(from).pair.join(" + ")} dejan una nebulosa: crúzala con una tercera energía`,
        `${pairOf(from).pair.join(" + ")} leave a nebula: cross it with a third energy`),
    })),
  },
  {
    id: "PLANTS", name: both("Centrales", "Power plants"), trail: both("Estela solar", "Solar trail"), color: "#86efac",
    findings: POWER_PLANTS.map(({ id, trio, name, rule, color }) => ({
      id: `PLANTS/${id}` as const, color, name, effect: rule, energies: trio,
      hint: both(`${trio[0]} y ${trio[1]} buscan una compañera: prueba en Pausa › Enjambre`,
        `${trio[0]} and ${trio[1]} need a companion: try Pause › Swarm`),
    })),
  },
  {
    id: "LAWS", name: both("Leyes domadas", "Tamed laws"), trail: both("Estela de gravedad", "Gravity trail"), color: "#a5f3fc",
    findings: LAWS.map(([law, world, color]) => ({
      id: `LAWS/${law}` as const, color, energies: [],
      name: WORLD_LAW_TEXT[law].name, effect: WORLD_LAW_TEXT[law].rule,
      hint: both(`${world}: ${WORLD_LAW_TEXT[law].tame.es.toLowerCase()}`, `${world}: ${WORLD_LAW_TEXT[law].tame.en.toLowerCase()}`),
    })),
  },
  {
    id: "ANOMALIES", name: both("Anomalías", "Anomalies"), trail: both("Estela de otro universo", "Trail from another universe"), color: "#f0abfc",
    findings: ANOMALIES.map(({ id, name, rule, reward, color }) => ({
      id: `ANOMALIES/${id}` as const, color, name, effect: rule, energies: [],
      hint: both(`Un portal con forma de infinito que paga ${REWARD_TEXT[reward].es}`,
        `An infinity-shaped gate that pays ${REWARD_TEXT[reward].en}`),
    })),
  },
  {
    id: "SPACE", name: both("Espacio vivo", "Living space"), trail: both("Estela de escarcha", "Trail of frost"), color: "#a9dcff",
    findings: SPACE_MIXES.map(({ id, gas, with: energies, name, effect, color }) => ({
      id: `SPACE/${id}` as const, color, name, effect, energies: [energies[0]],
      hint: both(`${GAS_TEXT[gas].name.es}: golpea dentro con ${energies.join(" o ")}`,
        `${GAS_TEXT[gas].name.en}: hit inside it with ${energies.join(" or ")}`),
    })),
  },
  {
    id: "PACTS", name: both("Pactos", "Pacts"), trail: both("Estela doble", "Double trail"), color: "#ffb8dc",
    findings: PACTS.map(({ id, pair, name, does, color }) => ({
      id: `PACTS/${id}` as const, color, name, effect: does, energies: pair,
      hint: both(`${pair[0]} busca con quién unirse: espera el botón Pacto en plena pelea`,
        `${pair[0]} is looking for somebody to join: wait for the Pact button in a fight`),
    })),
  },
];
export const FINDINGS: readonly Finding[] = LOGBOOK.flatMap(({ findings }) => findings);
export const FINDING_BY_ID: ReadonlyMap<string, Finding> = new Map(FINDINGS.map((item) => [item.id, item]));
export const energyTone = (id: OrbiEnergyId): string => getCollectibleEnergyDefinition(id).color;

export interface Logbook {
  /** Finding and the day it was made. */
  found: Record<string, string>;
  /** Light that ENERGY leaves behind, if the pilot chose one. */
  trail: SkyId | null;
}
const LOGBOOK_KEY = "orbi_energy_swarm_logbook_v1";
const empty = (): Logbook => ({ found: {}, trail: null });

export const countStars = (book: Logbook, sky: Sky): number =>
  sky.findings.filter(({ id }) => id in book.found).length;
export const trailNeeds = (sky: Sky): number => Math.ceil(sky.findings.length / 2);
export const opensTrail = (book: Logbook, sky: Sky): boolean => countStars(book, sky) >= trailNeeds(sky);
/** The first star of a constellation that is still dark: the only one with a hint. */
export const nextStar = (book: Logbook, sky: Sky): Finding | null =>
  sky.findings.find(({ id }) => !(id in book.found)) ?? null;

export const parseLogbook = (raw: string | null): Logbook => {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<Logbook> | null;
    if (!saved || typeof saved.found !== "object" || saved.found === null) return empty();
    const found = Object.fromEntries(Object.entries(saved.found)
      .filter(([id, day]) => FINDING_BY_ID.has(id) && typeof day === "string"));
    const book: Logbook = { found, trail: null };
    const sky = LOGBOOK.find(({ id }) => id === saved.trail);
    // A trail that is no longer earned is not worn.
    if (sky && opensTrail(book, sky)) book.trail = sky.id;
    return book;
  } catch { return empty(); }
};
export const loadLogbook = (): Logbook => {
  try { return parseLogbook(localStorage.getItem(LOGBOOK_KEY)); } catch { return empty(); }
};
const save = (book: Logbook) => {
  try { localStorage.setItem(LOGBOOK_KEY, JSON.stringify(book)); } catch { /* private mode */ }
};

/** Writes a finding once. Returns it only the first time in the pilot's life. */
export const noteFinding = (book: Logbook, id: FindingId, day: string): Finding | null => {
  const finding = FINDING_BY_ID.get(id);
  if (!finding || id in book.found) return null;
  book.found[id] = day;
  save(book);
  return finding;
};
export const wearTrail = (book: Logbook, id: SkyId | null): boolean => {
  const sky = LOGBOOK.find((item) => item.id === id);
  if (id !== null && (!sky || !opensTrail(book, sky))) return false;
  book.trail = id;
  save(book);
  return true;
};
export const clearLogbook = (): void => {
  try { localStorage.removeItem(LOGBOOK_KEY); } catch { /* private mode */ }
};
