/**
 * ES-16D — EXPEDICIÓN CORTA.
 *
 * Five stops, two sectors each, on a map that hides nothing: the world and its
 * law, the mission, the threat, its reward and the cargo of every stop can be
 * read before choosing. After the third stop the pilot may go home with the
 * whole cargo or risk it for more.
 *
 * It only plans. Combat, worlds, missions and routes are the ones that already
 * exist, and sectors 1 to 10 keep their own difficulty.
 */
import { ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID, type PlayableWorld } from "./ferrumWorld";
import type { MissionKind } from "./sectorMissions";
import { createQuarry, HUNT_STOPS, PIECES, type Meeting, type Quarry } from "./theHunt";
import type { PortalKind } from "./sectorPortals";

export const EXPEDITION_STOPS = 5;
export const SECTORS_PER_STOP = 2;
export const EXPEDITION_LANES = 3;
/** Here the caravan camps: half of the cargo is safe and the way home opens. */
export const CAMP_STOP = 3;
export const CAMP_SHARE = 0.5;
/** What can be rescued from the cargo that was still at risk. */
export const LOST_SHARE = 0.2;
export const VICTORY_BONUS = 1.5;
/** A completed mission fills the hold better. */
export const MISSION_CARGO = 1.5;

export interface ExpeditionNode {
  stop: number;
  lane: number;
  world: PlayableWorld;
  route: PortalKind;
  mission: MissionKind;
  /** Nano Credits this stop puts in the hold. */
  cargo: number;
  boss: boolean;
  /** Lanes of the next stop that can be reached from here. */
  links: number[];
}
export type ExpeditionOutcome = "TRAVELLING" | "RETURNED" | "LOST" | "COMPLETE";
export interface ExpeditionState {
  readonly seed: number;
  readonly map: readonly (readonly ExpeditionNode[])[];
  /** Lane taken at each stop so far. */
  path: number[];
  /** True while the pilot is reading the map. */
  choosing: boolean;
  /** At risk until the way home. */
  cargo: number;
  /** Already home, whatever happens next. */
  secured: number;
  outcome: ExpeditionOutcome;
  /** ES-21A: worlds the Devourer has already swallowed, in order. */
  eaten: ExpeditionNode[];
  /** Stops whose world was bought back with cargo. */
  defended: number[];
  /** ES-23C: the boss of this trip, wherever it was hurt before, and the meetings it already ran away from. */
  quarry: Quarry;
  met: Meeting[];
}

const WORLDS: readonly PlayableWorld[] = [ASTERIA_WORLD_CHOICE, FERRUM_WORLD_ID, PYRA_WORLD_ID];
const RISKS: readonly PortalKind[] = ["HORDE", "ARMOR", "SWIFT", "HUNT"];
const MISSIONS: readonly MissionKind[] =
  ["TOWERS", "SPARKS", "CAGES", "REACTOR", "HAUL", "LIGHT", "ESCORT"];
/** What each stop is worth before counting its threat. */
const STOP_CARGO = [30, 45, 65, 95, 160] as const;
const ROUTE_CARGO: Readonly<Record<PortalKind, number>> = {
  CALM: 1, HORDE: 1.35, ARMOR: 1.35, SWIFT: 1.35, HUNT: 1.5,
};

/** The same number always draws the same map. */
const dice = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const shuffled = <T,>(items: readonly T[], roll: () => number): T[] =>
  items.map((item) => ({ item, order: roll() })).sort((a, b) => a.order - b.order).map(({ item }) => item);

export const createExpeditionMap = (seed: number): ExpeditionNode[][] => {
  const roll = dice(seed);
  let missions: MissionKind[] = [];
  /** Every kind goes around before one repeats, and never twice in a stop. */
  const deal = (count: number): MissionKind[] => {
    if (missions.length < count) {
      const left = missions;
      missions = [...left, ...shuffled(MISSIONS.filter((kind) => !left.includes(kind)), roll)];
    }
    return missions.splice(0, count);
  };
  return Array.from({ length: EXPEDITION_STOPS }, (_, index) => {
    const stop = index + 1;
    const boss = stop === EXPEDITION_STOPS;
    const worlds = shuffled(WORLDS, roll);
    // Two different threats and one quiet way; the first stop is gentler.
    const risks = shuffled(RISKS, roll);
    const routes = shuffled<PortalKind>(stop === 1 ? ["CALM", "CALM", risks[0]] : ["CALM", risks[0], risks[1]], roll);
    const asked = boss ? [] : deal(EXPEDITION_LANES);
    return Array.from({ length: boss ? 1 : EXPEDITION_LANES }, (__, lane): ExpeditionNode => {
      const route = boss ? "CALM" : routes[lane];
      return {
        stop, lane, world: worlds[lane], route, boss,
        mission: boss ? "ZONES" : asked[lane],
        cargo: Math.round(STOP_CARGO[index] * ROUTE_CARGO[route] / 5) * 5,
        links: boss ? [] : stop === EXPEDITION_STOPS - 1 ? [0]
          : [lane - 1, lane, lane + 1].filter((next) => next >= 0 && next < EXPEDITION_LANES),
      };
    });
  });
};

/** A boss that got away before waits in its own world, and the chart ends there. */
export const createExpedition = (seed: number, wounded: Quarry | null = null, past: readonly string[] = []): ExpeditionState => {
  const map = createExpeditionMap(seed), den = map[EXPEDITION_STOPS - 1][0];
  if (wounded) den.world = wounded.world;
  return {
    seed: seed >>> 0, map, path: [], choosing: true, cargo: 0, secured: 0, outcome: "TRAVELLING", eaten: [], defended: [],
    quarry: wounded ? { ...wounded } : createQuarry(seed, den.world, past), met: [],
  };
};

/** Stops already behind; the pilot stands on this one. Zero before leaving. */
export const currentStop = (state: ExpeditionState): number => state.path.length;
export const nodeAt = (state: ExpeditionState, stop: number): ExpeditionNode | null =>
  stop < 1 || stop > state.path.length ? null : state.map[stop - 1][state.path[stop - 1]];

/** Where the pilot can go from here. */
export const reachableNodes = (state: ExpeditionState): ExpeditionNode[] => {
  if (!state.choosing || state.path.length >= EXPEDITION_STOPS) return [];
  const next = state.map[state.path.length];
  const here = nodeAt(state, state.path.length);
  return (here ? here.links.map((lane) => next[lane]) : [...next]).filter((node) => !state.eaten.includes(node));
};

/**
 * ES-21A — EL DEVORADOR AVANZA.
 *
 * While the pilot travels, he eats. Each jump costs the chart one world of the
 * stop after the next one, and the map says which before anybody chooses. A
 * stop never loses more than one of its three, so a way to the end is always
 * left. Cargo thrown overboard sends him elsewhere; what he does swallow
 * travels in the belly of the last boss: a harder fight, and a richer one.
 */
export const HUNGER_HEALTH = 0.08;
export const HOARD_SHARE = 0.5;
export const doomedNode = (state: ExpeditionState): ExpeditionNode | null => {
  const stop = state.path.length + 2;
  if (!state.choosing || state.outcome !== "TRAVELLING" || stop >= EXPEDITION_STOPS || state.defended.includes(stop)) return null;
  return state.map[stop - 1][doomedLane(state, stop)];
};
/** Which world of a stop he has his eye on, from the very beginning. */
const doomedLane = (state: ExpeditionState, stop: number): number =>
  Math.floor(dice(state.seed ^ Math.imul(stop, 0x9e3779b1))() * state.map[stop - 1].length);

/** ES-23C: where the boss of this trip prowls before the end. Never in a world that is about to be eaten, and not once it has nothing left to lose. */
export const prowlsAt = (state: ExpeditionState, node: ExpeditionNode): boolean => {
  if (state.quarry.broken >= PIECES || !(HUNT_STOPS as readonly number[]).includes(node.stop) || state.met.some(({ stop }) => stop === node.stop)) return false;
  const free = state.map[node.stop - 1].filter(({ lane }) => lane !== doomedLane(state, node.stop));
  return free[Math.floor(dice(state.seed ^ Math.imul(node.stop, 0x5bd1e995))() * free.length)] === node;
};
/** It shows itself when the stop is about to close, and only once. */
export const quarryWaits = (state: ExpeditionState, sector: number): boolean => {
  const node = nodeAt(state, stopOfSector(sector));
  return closesStop(sector) && node !== null && !node.boss && prowlsAt(state, node);
};
/** What it costs to throw him off: never a pittance, never everything. */
export const defenceCost = (state: ExpeditionState): number =>
  Math.max(20, Math.round(state.cargo * 0.35 / 5) * 5);
export const canDefend = (state: ExpeditionState): boolean =>
  doomedNode(state) !== null && state.cargo >= defenceCost(state);
export const defendWorld = (state: ExpeditionState): number => {
  const doomed = doomedNode(state);
  if (!doomed || !canDefend(state)) return 0;
  const cost = defenceCost(state);
  state.cargo -= cost;
  state.defended.push(doomed.stop);
  return cost;
};
/** The cargo the last boss carries inside, paid to whoever beats it. */
export const hoardOf = (state: ExpeditionState): number =>
  Math.round(state.eaten.reduce((sum, node) => sum + node.cargo, 0) * HOARD_SHARE);
export const hungerHealth = (state: ExpeditionState | null): number =>
  state && nodeAt(state, state.path.length)?.boss ? 1 + state.eaten.length * HUNGER_HEALTH : 1;

export const chooseNode = (state: ExpeditionState, lane: number): ExpeditionNode | null => {
  const node = reachableNodes(state).find((item) => item.lane === lane);
  if (!node) return null;
  const doomed = doomedNode(state);
  if (doomed) state.eaten.push(doomed);
  state.path.push(lane);
  state.choosing = false;
  return node;
};

export const stopOfSector = (sector: number): number => Math.ceil(sector / SECTORS_PER_STOP);
/** The second sector of a stop closes it. */
export const closesStop = (sector: number): boolean => sector % SECTORS_PER_STOP === 0;

/** The first sector of a stop is for learning its law; the second asks for the mission. */
export const missionOfSector = (state: ExpeditionState, sector: number): MissionKind | null => {
  const node = nodeAt(state, stopOfSector(sector));
  if (!node) return null;
  return node.boss ? (closesStop(sector) ? null : node.mission) : closesStop(sector) ? node.mission : null;
};

/** Loads the hold. Returns what the camp has just made safe. */
export const unloadStop = (state: ExpeditionState, missionDone: boolean): number => {
  const node = nodeAt(state, state.path.length);
  if (!node || node.boss || state.choosing) return 0;
  state.cargo += Math.round(node.cargo * (missionDone ? MISSION_CARGO : 1));
  state.choosing = true;
  if (node.stop !== CAMP_STOP) return 0;
  const safe = Math.round(state.cargo * CAMP_SHARE);
  state.cargo -= safe;
  state.secured += safe;
  return safe;
};

export const canReturn = (state: ExpeditionState): boolean =>
  state.choosing && state.outcome === "TRAVELLING" && state.path.length >= CAMP_STOP;

/** Closes the trip and says what is still to be paid, once. */
export const settleExpedition = (
  state: ExpeditionState, outcome: Exclude<ExpeditionOutcome, "TRAVELLING">,
): number => {
  if (state.outcome !== "TRAVELLING") return 0;
  state.outcome = outcome;
  const last = nodeAt(state, state.path.length);
  if (outcome === "COMPLETE" && last?.boss) state.cargo += last.cargo + hoardOf(state);
  const paid = Math.round(state.cargo *
    (outcome === "LOST" ? LOST_SHARE : outcome === "COMPLETE" ? VICTORY_BONUS : 1));
  state.cargo = 0;
  state.secured += paid;
  return paid;
};
