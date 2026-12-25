/**
 * ES-23C — CACERÍA.
 *
 * Every expedition ends against a boss, and that boss has a name. Before the end
 * it prowls two worlds of the chart: whoever goes there meets it, tears pieces
 * off it and sees it run away. What was broken stays broken in the next meeting,
 * in the last duel and in the next expedition, even if the game was closed. When
 * it finally falls, it becomes a trophy and another one takes its place.
 *
 * It only keeps the story. The duel is the engine's own.
 */
import { BREAK_HEALTH } from "./bossBreakage";
import { ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID, type PlayableWorld } from "./ferrumWorld";

export const HUNT_STOPS = [2, 4] as const;
export const PIECES = BREAK_HEALTH.length;
/** How long it stays before running away, once the duel has begun. */
export const HUNT_MS = 42_000;
export const FLEE_MS = 1_500;
/** Cargo for every piece torn off before the last duel. */
export const PIECE_CARGO = 15;

const NAMES = ["KHAROS", "NIXAR", "ORVETH", "TALUM", "VESKA", "IRDUN", "SOMBRAL", "MAERIK", "ULVOR", "ZEPHRA", "GORAM", "ANTHEL"] as const;
const WORLDS: readonly PlayableWorld[] = [ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID];

export interface Quarry {
  name: string;
  world: PlayableWorld;
  /** Pieces it has lost for good. */
  broken: number;
  /** Duels it has walked away from, in this and in earlier expeditions. */
  escapes: number;
}
export interface Trophy { name: string; world: PlayableWorld; day: string }
export interface HuntBook { quarry: Quarry | null; trophies: Trophy[] }

export const createQuarry = (seed: number, world: PlayableWorld, past: readonly string[] = []): Quarry => {
  const free = NAMES.filter((name) => !past.slice(-NAMES.length + 1).includes(name));
  return { name: free[(seed >>> 0) % free.length], world, broken: 0, escapes: 0 };
};

/** Each lost piece costs it 15 % of its health, some of its strength and some of its pace. */
export const PIECE_HEALTH = 0.15;
export const quarryHealth = (broken: number): number => 1 - PIECE_HEALTH * Math.min(PIECES, broken);
export const quarryPower = (broken: number): number => 1 - 0.08 * Math.min(PIECES, broken);
export const quarryPace = (broken: number): number => 1 - 0.06 * Math.min(PIECES, broken);
/** It comes to measure the pilot before it comes to win. */
export const MEETING_POWER: Readonly<Record<number, number>> = { 2: 0.7, 4: 0.85 };
/** Where it gives up and runs: never dead, and never without a chance of tearing the next piece. */
export const fleesAt = (broken: number): number => Math.max(0.24, Math.min(quarryHealth(broken) - 0.5, 0.5));

export interface Meeting {
  stop: number;
  ageMs: number;
  /** Below zero while it fights. */
  fleeMs: number;
  /** Pieces it had when it arrived. */
  before: number;
}
export const createMeeting = (stop: number, quarry: Quarry): Meeting => ({ stop, ageMs: 0, fleeMs: -1, before: quarry.broken });
/** True only on the frame in which it decides to run. */
export const stepMeeting = (meeting: Meeting, healthShare: number, fighting: boolean, deltaMs: number): boolean => {
  if (meeting.fleeMs >= 0) { meeting.fleeMs += deltaMs; return false; }
  if (!fighting) return false;
  meeting.ageMs += deltaMs;
  if (meeting.ageMs < HUNT_MS && healthShare > fleesAt(meeting.before) + 1e-4) return false;
  meeting.fleeMs = 0;
  return true;
};

const HUNT_KEY = "orbi_energy_swarm_hunt_v1";
const TROPHIES_MAX = 60;
const isWorld = (value: unknown): value is PlayableWorld => WORLDS.includes(value as PlayableWorld);
export const parseHunt = (raw: string | null): HuntBook => {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<HuntBook> | null;
    const seen = saved?.quarry;
    const quarry = seen && (NAMES as readonly string[]).includes(seen.name) && isWorld(seen.world) ? {
      name: seen.name, world: seen.world,
      broken: Math.max(0, Math.min(PIECES, Math.trunc(Number(seen.broken)) || 0)),
      escapes: Math.max(0, Math.trunc(Number(seen.escapes)) || 0),
    } : null;
    const trophies = (Array.isArray(saved?.trophies) ? saved.trophies : [])
      .filter((item) => item && typeof item.name === "string" && typeof item.day === "string" && isWorld(item.world)).slice(-TROPHIES_MAX);
    return { quarry, trophies };
  } catch { return { quarry: null, trophies: [] }; }
};
export const loadHunt = (): HuntBook => { try { return parseHunt(localStorage.getItem(HUNT_KEY)); } catch { return { quarry: null, trophies: [] }; } };
export const saveHunt = (book: HuntBook): void => { try { localStorage.setItem(HUNT_KEY, JSON.stringify(book)); } catch { /* the hunt goes on anyway */ } };
/** "una pieza menos", "2 piezas menos": what it is missing, or nothing at all. */
export const lostPieces = (broken: number, language: "es" | "en"): string | null => broken <= 0 ? null
  : language === "es" ? (broken === 1 ? "una pieza menos" : `${broken} piezas menos`) : (broken === 1 ? "missing one piece" : `missing ${broken} pieces`);
/** One line for the menu: who is still out there, or who already fell. */
export const huntLine = ({ quarry, trophies }: HuntBook, language: "es" | "en"): string | null => {
  const es = language === "es";
  if (quarry) {
    const lost = lostPieces(quarry.broken, language);
    return es ? `${quarry.name} se te escapó${lost ? ` con ${lost}` : ""} y te espera.` : `${quarry.name} got away${lost ? ` ${lost}` : ""} and is waiting for you.`;
  }
  if (trophies.length === 0) return null;
  const names = trophies.slice(-3).reverse().map(({ name }) => name).join(", "), more = trophies.length - 3;
  return es ? `Tus trofeos: ${names}${more > 0 ? ` y ${more} más` : ""}.` : `Your trophies: ${names}${more > 0 ? ` and ${more} more` : ""}.`;
};
/** Written the moment a piece comes off: closing the game does not heal it. */
export const keepWounds = (quarry: Quarry): void => saveHunt({ ...loadHunt(), quarry: { ...quarry } });
export const fellQuarry = (quarry: Quarry, day: string): HuntBook => {
  const book = loadHunt();
  const next = { quarry: null, trophies: [...book.trophies, { name: quarry.name, world: quarry.world, day }].slice(-TROPHIES_MAX) };
  saveHunt(next);
  return next;
};
