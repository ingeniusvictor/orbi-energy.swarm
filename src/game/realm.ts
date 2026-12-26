/**
 * ES-28 — REINOS.
 *
 * Worlds that are not a list of waves: each one brings its own rule, its own
 * goal and its own ending. The engine asks here for what all of them share:
 * their names, how a run is told, and what is remembered between runs.
 */
import { CORE_REACH, createNight, darkness, NIGHT_POSTS, NIGHTS, wantsCore, type NightState } from "./centralNight";
import type { ForgedArtId } from "./forgedArt";
import { AIM_MS, createNula, NULA_STAGES, type NulaState, type Point } from "./nula";
import type { Omen } from "./omens";
import { createSymbia, HEARTS, SPIT_MS, symbiaPrey, TIZON_AIM_MS, type SymbiaState } from "./symbia";
import { createTide, LUNGE_AIM_MS, PASS_AIM_MS, TIDE_STAGES, VENT_REACH, type TideState } from "./tide";
import type { Enemy } from "./types";

type Bilingual = Readonly<Record<"es" | "en", string>>;
const both = (es: string, en: string): Bilingual => ({ es, en });
export type RealmId = "NULA" | "NIGHT" | "MAREA" | "SIMBIA";
/** Those that are worlds of the Voyage; the station is a challenge. */
export const REALM_WORLDS: readonly RealmId[] = ["NULA", "MAREA", "SIMBIA"];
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
  MAREA: {
    name: both("MAREA", "MAREA"), line: both("El mar que respira", "The sea that breathes"),
    rule: both("Con la marea baja, rompe los nidos del fondo. Cuando suba, busca una isla.", "At low tide, break the nests on the bed. When it rises, look for an island."),
    color: "#63d2ff", sky: "realmMarea", steps: TIDE_STAGES, unit: both("archipiélagos", "archipelagos"),
  },
  SIMBIA: {
    name: both("SIMBIA", "SIMBIA"), line: both("Un mundo que siente", "A world that feels"),
    rule: both("Tu enjambre rompe los corazones enfermos. Si dejas un ORBI junto a uno, lo sana.", "Your swarm breaks the sick hearts. If you leave an ORBI beside one, it heals it."),
    color: "#8ff0a4", sky: "realmSimbia", steps: HEARTS, unit: both("corazones", "hearts"),
  },
};
export type RealmRun = { id: "NULA"; nula: NulaState; endMs: number } | { id: "NIGHT"; night: NightState; endMs: number }
  | { id: "MAREA"; tide: TideState; endMs: number } | { id: "SIMBIA"; symbia: SymbiaState; endMs: number };
export const createRealm = (id: RealmId, seed: number, middle: Point): RealmRun =>
  id === "NULA" ? { id, nula: createNula(seed), endMs: -1 } : id === "NIGHT" ? { id, night: createNight(seed, middle), endMs: -1 }
    : id === "MAREA" ? { id, tide: createTide(seed), endMs: -1 } : { id, symbia: createSymbia(seed, { width: middle.x * 2, height: middle.y * 2 }), endMs: -1 };
/** Sectors crossed, nights survived or hearts with an answer so far. */
export const realmSteps = (run: RealmRun): number => {
  if (run.id === "NULA") return run.nula.stage - 1 + (run.nula.wonMs >= 0 ? 1 : 0);
  if (run.id === "MAREA") return Math.max(0, run.tide.stage - 1) + (run.tide.wonMs >= 0 ? 1 : 0);
  if (run.id === "SIMBIA") return run.symbia.healed + run.symbia.broken;
  return run.night.outcome === "WON" ? NIGHTS : run.night.night - 1 + (run.night.phase === "DAWN" ? 1 : 0);
};
export const realmWon = (run: RealmRun): boolean => run.id === "NIGHT" ? run.night.outcome === "WON" : run.id === "NULA" ? run.nula.wonMs >= 0 : run.id === "MAREA" ? run.tide.wonMs >= 0 : run.symbia.wonMs >= 0;
export const isHushed = (run: RealmRun | null): boolean => run?.id === "NULA" && run.nula.hushed;
/** How much of the picture is taken by the dark. */
export const realmShade = (run: RealmRun): number => run.id === "NULA" ? run.nula.wonMs >= 0 ? Math.max(0, 0.93 - run.nula.wonMs / 2_600) : 0.93 : run.id === "NIGHT" ? darkness(run.night) * 0.7 : 0;
/** ORBI that can be left on guard at once, when the realm says otherwise. */
export const realmPosts = (run: RealmRun | null, usual: number): number => run?.id === "NIGHT" ? NIGHT_POSTS : usual;
/** What an enemy of the engine wants more than the pilot, and how close it gets. */
export const realmPrize = (run: RealmRun | null, enemy: Pick<Enemy, "id" | "x" | "y" | "size">, pilot: Point): (Point & { edge: number }) | null => {
  if (run?.id === "NIGHT" && wantsCore(enemy.id, enemy, pilot)) return { x: run.night.core.x, y: run.night.core.y, edge: CORE_REACH * 0.72 + enemy.size * 0.5 };
  const heart = run?.id === "SIMBIA" && wantsCore(enemy.id, enemy, pilot) ? symbiaPrey(run.symbia, enemy) : null;
  return heart && { x: heart.x, y: heart.y, edge: 62 + enemy.size * 0.5 };
};
/** Everything of a realm that is about to hurt, in the same language as the rest of the game. */
export const realmOmens = (run: RealmRun, foes: readonly Enemy[]): Omen[] => {
  const lane = (foe: Enemy, angle: number, reach: number, half: number, leftMs: number, wholeMs: number): Omen =>
    ({ shape: "LANE", x: foe.x, y: foe.y, angle, reach, half, progress: Math.max(0, Math.min(1, 1 - leftMs / wholeMs)), active: false, soft: false, sourceId: foe.id });
  const spot = (id: string, { x, y }: Point, reach: number, leftMs: number, wholeMs: number): Omen =>
    ({ shape: "SPOT", x, y, angle: 0, reach, half: 0, progress: Math.max(0, Math.min(1, 1 - leftMs / wholeMs)), active: false, soft: false, sourceId: id });
  const omens = foes.flatMap((foe) => {
    if (foe.isDead) return [];
    if (foe.hollow?.mind === "AIM") return [lane(foe, foe.hollow.angle, foe.hollow.length, foe.size * 0.8, foe.hollow.leftMs, AIM_MS)];
    const mind = foe.wild;
    return mind?.mind === "AIM" ? [lane(foe, mind.angle, mind.length, foe.size * 0.8, mind.leftMs, foe.type === "TIDE_UNDERTOW" ? PASS_AIM_MS : foe.type === "SYMBIA_TIZON" ? TIZON_AIM_MS : LUNGE_AIM_MS)] : [];
  });
  const blasts = run.id === "MAREA" ? run.tide.blasts : run.id === "SIMBIA" ? run.symbia.blasts : [];
  blasts.forEach((blast, index) => omens.push(spot(`blast${index}`, blast, blast.r, blast.leftMs, blast.wholeMs || SPIT_MS)));
  if (run.id === "MAREA") run.tide.vents.forEach((vent, index) => { if (vent.stage === "WARN") omens.push(spot(`vent${index}`, vent, VENT_REACH, vent.leftMs, 1_250)); });
  return omens;
};

const KEY = "orbi_energy_swarm_realms_v1";
/** `silent` is the mark that each one is proud of: sectors without a sound in NULA, hearts healed in SIMBIA. */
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
    silent: Math.max(old.silent, run.id === "NULA" ? run.nula.silent : run.id === "SIMBIA" ? run.symbia.healed : 0),
  };
  try { localStorage.setItem(KEY, JSON.stringify({ ...all, [run.id]: record })); } catch { /* the trip was worth it anyway */ }
  return record;
};
