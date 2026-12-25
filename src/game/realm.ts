/**
 * ES-28 — REINOS.
 *
 * Worlds that are not a list of waves: each one brings its own rule, its own
 * goal and its own ending. The engine asks here for what all of them share:
 * their names, how a run is told, and what is remembered between runs.
 */
import { createNight, darkness, NIGHTS, type NightState } from "./centralNight";
import type { ForgedArtId } from "./forgedArt";
import { createNula, NULA_STAGES, type NulaState, type Point } from "./nula";

type Bilingual = Readonly<Record<"es" | "en", string>>;
const both = (es: string, en: string): Bilingual => ({ es, en });
export type RealmId = "NULA" | "NIGHT";
export interface RealmSpec {
  name: Bilingual;
  /** Under the name on its card. */
  line: Bilingual;
  /** The rule, in one breath, when the run begins. */
  rule: Bilingual;
  color: string;
  sky: ForgedArtId;
  /** How far it can be taken, and how that is called. */
  steps: number;
  unit: Bilingual;
}
export const REALMS: Readonly<Record<RealmId, RealmSpec>> = {
  NULA: {
    name: both("NULA", "NULA"), line: both("El mundo del silencio", "The world of silence"),
    rule: both("Aquí nadie ve: te buscan por el ruido. Calla a tu enjambre y libera las voces.", "Nobody here can see: they look for you by sound. Hush your swarm and free the voices."),
    color: "#7ff3e6", sky: "realmNula", steps: NULA_STAGES, unit: both("sectores", "sectors"),
  },
  NIGHT: {
    name: both("Noche en la central", "Night at the station"), line: both("De día reúnes, de noche defiendes", "Gather by day, defend by night"),
    rule: both("Reúne energía y deja ORBI de guardia. Al anochecer vendrán por el sol de la central.", "Gather energy and leave ORBI on guard. At nightfall they will come for the sun of the station."),
    color: "#ffc866", sky: "realmCentral", steps: NIGHTS, unit: both("noches", "nights"),
  },
};
export type RealmRun = { id: "NULA"; nula: NulaState; endMs: number } | { id: "NIGHT"; night: NightState; endMs: number };
export const createRealm = (id: RealmId, seed: number, middle: Point): RealmRun =>
  id === "NULA" ? { id, nula: createNula(seed), endMs: -1 } : { id, night: createNight(seed, middle), endMs: -1 };
/** Sectors crossed or nights survived so far. */
export const realmSteps = (run: RealmRun): number => run.id === "NULA" ? run.nula.stage - 1 + (run.nula.wonMs >= 0 ? 1 : 0)
  : run.night.outcome === "WON" ? NIGHTS : run.night.night - 1 + (run.night.phase === "DAWN" ? 1 : 0);
export const isHushed = (run: RealmRun | null): boolean => run?.id === "NULA" && run.nula.hushed;
/** How much of the picture is taken by the dark. */
export const realmShade = (run: RealmRun): number => run.id === "NULA" ? run.nula.wonMs >= 0 ? Math.max(0, 0.93 - run.nula.wonMs / 2_600) : 0.93 : darkness(run.night) * 0.64;

const KEY = "orbi_energy_swarm_realms_v1";
export interface RealmRecord { best: number; wins: number; bestMs: number; silent: number }
const NONE: RealmRecord = { best: 0, wins: 0, bestMs: 0, silent: 0 };
const whole = (value: unknown, most: number): number => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(most, Math.floor(value))) : 0;
const readAll = (): Partial<Record<RealmId, RealmRecord>> => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Record<RealmId, Partial<RealmRecord>>> | null;
    return Object.fromEntries((Object.keys(REALMS) as RealmId[]).filter((id) => raw && typeof raw[id] === "object" && raw[id]).map((id) => {
      const one = raw![id]!;
      return [id, { best: whole(one.best, REALMS[id].steps), wins: whole(one.wins, 999_999), bestMs: whole(one.bestMs, 86_400_000), silent: whole(one.silent, REALMS[id].steps) }];
    }));
  } catch { return {}; }
};
export const loadRealmRecord = (id: RealmId): RealmRecord => readAll()[id] ?? NONE;
export const saveRealmRun = (run: RealmRun, won: boolean, ms: number): RealmRecord => {
  const all = readAll(), old = all[run.id] ?? NONE, record: RealmRecord = {
    best: Math.max(old.best, won ? REALMS[run.id].steps : realmSteps(run)), wins: old.wins + (won ? 1 : 0),
    bestMs: won ? old.bestMs > 0 ? Math.min(old.bestMs, Math.round(ms)) : Math.round(ms) : old.bestMs,
    silent: Math.max(old.silent, run.id === "NULA" ? run.nula.silent : 0),
  };
  try { localStorage.setItem(KEY, JSON.stringify({ ...all, [run.id]: record })); } catch { /* the trip was worth it anyway */ }
  return record;
};
