/**
 * ES-19E — EL UNIVERSO DEL DÍA.
 *
 * One date, one universe: the same map, worlds, laws, missions, rule of the
 * day, upgrades on offer and boss pact for everyone who plays it, worked out on
 * the device from the date alone. No server and no Math.random. Loose shots
 * and wild cores stay random, as in any other run.
 */
import { ANOMALIES, type Anomaly, type AnomalyId } from "./anomalies";
import { MID_RUN_UPGRADES, type UpgradeDefinition } from "./upgrades";

type Language = "es" | "en";
type Bilingual = Readonly<Record<Language, string>>;

export interface DailyUniverse {
  /** Local calendar date, YYYY-MM-DD. */
  key: string;
  seed: number;
  name: Bilingual;
  /** The rule of the day, which visits the second and the fourth stop. */
  rule: Anomaly;
}

/** The pilot's own calendar: the day changes at local midnight. */
export const dayKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** The same text gives the same number on every device. */
export const hashText = (text: string): number => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }
  // Mixed once more, so that neighbouring dates do not look alike.
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
};

const PLACES: readonly Bilingual[] = [
  { es: "El Umbral", en: "Threshold" }, { es: "El Abismo", en: "Abyss" }, { es: "El Faro", en: "Beacon" },
  { es: "El Jardín", en: "Garden" }, { es: "El Archipiélago", en: "Archipelago" }, { es: "El Eco", en: "Echo" },
  { es: "El Laberinto", en: "Labyrinth" }, { es: "El Puerto", en: "Harbour" }, { es: "El Santuario", en: "Sanctuary" },
  { es: "El Horizonte", en: "Horizon" }, { es: "El Remolino", en: "Maelstrom" }, { es: "El Telar", en: "Loom" },
];
const NATURES: readonly Bilingual[] = [
  { es: "de Ámbar", en: "Amber" }, { es: "de Cobalto", en: "Cobalt" }, { es: "de los Dos Soles", en: "Twin-Sun" },
  { es: "Silencioso", en: "Silent" }, { es: "de Hielo Negro", en: "Black-Ice" }, { es: "Escarlata", en: "Scarlet" },
  { es: "sin Orillas", en: "Shoreless" }, { es: "de las Mareas", en: "Tidal" }, { es: "de Vidrio", en: "Glass" },
  { es: "Errante", en: "Wandering" }, { es: "de Cenizas", en: "Ashen" }, { es: "Invertido", en: "Inverted" },
  { es: "de los Cometas", en: "Comet" },
];

/** Rules that can live with the law of any world, so the day has only one. */
export const DAILY_RULES: readonly Anomaly[] = ANOMALIES.filter(({ avoids }) =>
  !avoids.some((thing) => thing === "GRAVITY" || thing === "CONVEYOR" || thing === "HEAT"));
export const RULE_STOPS: readonly number[] = [2, 4];

export const createDailyUniverse = (key: string): DailyUniverse => {
  const pick = <T,>(items: readonly T[], channel: string): T => items[hashText(`${key}/${channel}`) % items.length];
  const place = pick(PLACES, "place"), nature = pick(NATURES, "nature");
  return {
    key, seed: hashText(`orbi-universe/${key}`), rule: pick(DAILY_RULES, "rule"),
    name: { es: `${place.es} ${nature.es}`, en: `The ${nature.en} ${place.en}` },
  };
};

export const dailyRuleAt = (day: DailyUniverse | null, sector: number): AnomalyId | null =>
  day && RULE_STOPS.includes(Math.ceil(sector / 2)) ? day.rule.id : null;

/**
 * The upgrades on offer: they depend on the day and on how many times something
 * has been offered, never on luck or on the swarm. Only a full upgrade is skipped.
 */
export const dailyOffer = (
  day: DailyUniverse, draw: number, reroll: number, owned: Readonly<Record<string, number>>,
): UpgradeDefinition[] => {
  const order = MID_RUN_UPGRADES
    .map((item) => ({ item, at: hashText(`${day.key}/offer/${draw}/${reroll}/${item.id}`) }))
    .sort((a, b) => a.at - b.at).map(({ item }) => item)
    .filter((item) => (owned[item.id] ?? 0) < item.maxStacks);
  const chosen: UpgradeDefinition[] = [];
  for (const item of order) {
    if (chosen.length >= 3) break;
    if (chosen.length === 2 && chosen.every(({ category }) => category === item.category)) continue;
    chosen.push(item);
  }
  for (const item of order) if (chosen.length < 3 && !chosen.includes(item)) chosen.push(item);
  return chosen;
};

const MONTHS: Readonly<Record<Language, readonly string[]>> = {
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};
export const dayLabel = (key: string, language: Language): string => {
  const [, month, day] = key.split("-").map(Number);
  const name = MONTHS[language][month - 1];
  return language === "es" ? `${day} ${name}` : `${name} ${day}`;
};

const DAILY_KEY = "orbi_energy_swarm_daily_v1";
export interface DailyRecord { key: string; best: number; tries: number }
/** What this device has done today; yesterday's record is not today's. */
export const loadDailyRecord = (key: string): DailyRecord => {
  const none = { key, best: 0, tries: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(DAILY_KEY) ?? "null") as Partial<DailyRecord> | null;
    if (saved?.key !== key || !Number.isFinite(saved.best) || !Number.isFinite(saved.tries)) return none;
    return { key, best: Math.max(0, Number(saved.best)), tries: Math.max(0, Number(saved.tries)) };
  } catch { return none; }
};
export const saveDailyRun = (key: string, score: number): { record: DailyRecord; improved: boolean } => {
  const before = loadDailyRecord(key);
  const record = { key, best: Math.max(before.best, Math.round(score)), tries: before.tries + 1 };
  try { localStorage.setItem(DAILY_KEY, JSON.stringify(record)); } catch { /* private mode */ }
  return { record, improved: record.best > before.best };
};
