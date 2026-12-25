/**
 * ES-27B — LA CACOFONÍA.
 *
 * It steals instruments from the orchestra your swarm is, and plays them out of
 * tune against you. Everything it does falls on the beat, announced two beats
 * before, and the beat can be seen: nobody needs to hear it. Touching a stolen
 * instrument takes it back, and what it played is never heard again.
 *
 * Simulation only: no DOM and no Math.random.
 */
import { blow, stepBlows, type Blow, type Point } from "./bossShapes";
import type { OrbiEnergyId } from "./types";

type Bilingual = Readonly<Record<"es" | "en", string>>;
export type Part = "DRUM" | "BASS" | "BELL";
export const PARTS: readonly Part[] = ["DRUM", "BASS", "BELL"];
export const PART_NAMES: Readonly<Record<Part, Bilingual>> = {
  DRUM: { es: "Tambor: anillos que avanzan un paso por golpe", en: "Drum: rings that take one step each beat" },
  BASS: { es: "Bajo: cuerdas que cruzan el espacio", en: "Bass: strings that cross the space" },
  BELL: { es: "Campana: cae donde estabas", en: "Bell: it falls where you were" },
};
export interface Stolen extends Point { energy: OrbiEnergyId; part: Part; free: boolean; flyMs: number; fromX: number; fromY: number }
export interface CacophonyState {
  beatMs: number;
  songMs: number;
  /** The last beat that was already written. */
  beat: number;
  stolen: Stolen[];
  blows: Blow[];
  exposedMs: number;
  /** Silence after losing an instrument. */
  hushMs: number;
  /** It clutches the others until it has played a whole bar again. */
  gripMs: number;
  rounds: number;
  recovered: number;
}
export const BEATS_AHEAD = 2;
export const BAR = 4;
export const BEAT_MARGIN_MS = 50;
export const ORBIT = 124;
export const TAKE_REACH = 31;
export const FLY_MS = 800;
const EXPOSED_MS = 2_700, OPEN_MS = 6_200;

export const createCacophony = (beatMs: number): CacophonyState =>
  ({ beatMs: Math.max(400, Math.min(720, beatMs)), songMs: 0, beat: 0, stolen: [], blows: [], exposedMs: 0, hushMs: 0, gripMs: 0, rounds: 0, recovered: 0 });
export const cacophonyPhase = (health: number, maxHealth: number): 1 | 2 | 3 => health / maxHealth <= 0.35 ? 3 : health / maxHealth <= 0.7 ? 2 : 1;
export const heldParts = (state: CacophonyState): Stolen[] => state.stolen.filter(({ free }) => !free);
/** 0 when it was just clutched, 1 when anybody may take it. */
export const loose = ({ gripMs, exposedMs, beatMs }: CacophonyState): number => exposedMs > 0 ? 0 : Math.max(0, 1 - gripMs / (beatMs * BAR));
/** Whoever has no instrument cannot play: neither in the music nor in the fight. */
export const isMute = (state: CacophonyState | undefined, energy: OrbiEnergyId | undefined): boolean =>
  Boolean(state && energy && state.stolen.some((one) => !one.free && one.energy === energy));
/** 0 on the beat, 1 just before the next one. */
export const beatShare = ({ songMs, beatMs }: CacophonyState): number => songMs % beatMs / beatMs;
export const beatInBar = ({ songMs, beatMs }: CacophonyState): number => Math.floor(songMs / beatMs) % BAR;

/** Each time it takes others, so the whole orchestra is at stake. */
const steal = (state: CacophonyState, boss: Point, swarm: readonly (Point & { energyId?: OrbiEnergyId })[]): Stolen[] => {
  const kinds = [...new Set(swarm.flatMap(({ energyId }) => energyId && energyId !== "GAIA" ? [energyId] : []))].sort();
  // Somebody has to keep playing.
  const count = Math.min(PARTS.length, Math.max(0, kinds.length - 1));
  return Array.from({ length: count }, (_, index): Stolen => {
    const energy = kinds[(state.rounds * PARTS.length + index) % kinds.length], from = swarm.find(({ energyId }) => energyId === energy) ?? boss;
    return { energy, part: PARTS[index], free: false, flyMs: FLY_MS, fromX: from.x, fromY: from.y, x: from.x, y: from.y };
  });
};
/** What each instrument writes for one beat of the bar. */
export const composeBeat = (part: Part, inBar: number, energy: OrbiEnergyId, boss: Point, pilot: Point, inMs: number, damage: number): Blow[] => {
  if (part === "DRUM") return [blow({ kind: "RING", x: boss.x, y: boss.y, reach: 98 + inBar * 84, half: 18 }, energy, inMs, 170, damage)];
  if (part === "BASS") {
    if (inBar % 2) return [];
    const aim = Math.atan2(pilot.y - boss.y, pilot.x - boss.x), across = aim + Math.PI / 2;
    return inBar === 0 ? [blow({ kind: "LANE", x: boss.x, y: boss.y, angle: aim, reach: 900, half: 17 }, energy, inMs, 190, damage)]
      : [blow({ kind: "LANE", x: pilot.x - Math.cos(across) * 460, y: pilot.y - Math.sin(across) * 460, angle: across, reach: 920, half: 17 }, energy, inMs, 190, damage)];
  }
  return inBar === 3 ? [] : [blow({ kind: "DISC", x: pilot.x, y: pilot.y, reach: 50 }, energy, inMs, 180, damage)];
};

export interface CacophonyStep { stole: Stolen[]; took: Stolen | null; silence: boolean; landed: Blow[]; hits: Blow[]; beat: boolean }
export interface CacophonyInput {
  deltaMs: number;
  pilot: Point;
  boss: Point;
  phase: 1 | 2 | 3;
  swarm: readonly (Point & { energyId?: OrbiEnergyId })[];
  /** Milliseconds to the next beat of the music being heard, or null when there is none. */
  musicInMs: number | null;
}
/** The music and the fight lean on each other little by little, and what was already written leans with them. */
const lean = (state: CacophonyState, musicInMs: number, deltaMs: number): void => {
  const own = state.beatMs - state.songMs % state.beatMs, gap = ((musicInMs - own) % state.beatMs + state.beatMs * 1.5) % state.beatMs - state.beatMs / 2;
  const shift = Math.max(-deltaMs * 0.12, Math.min(deltaMs * 0.12, gap));
  if (Math.abs(gap) < 3 || state.songMs < shift) return;
  state.songMs -= shift;
  for (const one of state.blows) if (one.inMs > 0) one.inMs += shift;
};

export const stepCacophony = (state: CacophonyState, input: CacophonyInput): CacophonyStep => {
  const { deltaMs, pilot, boss, phase } = input;
  const step: CacophonyStep = { stole: [], took: null, silence: false, landed: [], hits: [], beat: false };
  if (state.stolen.length === 0 && state.exposedMs <= 0) {
    state.stolen = steal(state, boss, input.swarm);
    state.rounds += 1;
    step.stole = state.stolen;
  }
  if (input.musicInMs !== null) lean(state, input.musicInMs, deltaMs);
  state.songMs += deltaMs;
  const written = stepBlows(state.blows, deltaMs, pilot, 9);
  state.blows = written.blows;
  step.landed = written.landed;
  step.hits = written.hits;
  state.exposedMs = Math.max(0, state.exposedMs - deltaMs);
  state.hushMs = Math.max(0, state.hushMs - deltaMs);
  if (state.exposedMs <= 0) state.gripMs = Math.max(0, state.gripMs - deltaMs);
  // The instruments circle it, each at its place, until somebody comes for them.
  state.stolen.forEach((one, index) => {
    if (one.free) return;
    const angle = state.songMs * 0.00055 + index * Math.PI * 2 / Math.max(1, state.stolen.length);
    const x = boss.x + Math.cos(angle) * ORBIT, y = boss.y + Math.sin(angle) * ORBIT;
    one.flyMs = Math.max(0, one.flyMs - deltaMs);
    const way = 1 - one.flyMs / FLY_MS, ease = way * way * (3 - 2 * way);
    one.x = one.fromX + (x - one.fromX) * ease;
    one.y = one.fromY + (y - one.fromY) * ease;
    if (one.flyMs > 0 || step.took || loose(state) < 1 || Math.hypot(pilot.x - one.x, pilot.y - one.y) > TAKE_REACH) return;
    one.free = true;
    step.took = one;
    state.recovered += 1;
    state.blows = state.blows.filter(({ inMs }) => inMs <= 0);
    state.hushMs = EXPOSED_MS;
    state.exposedMs = EXPOSED_MS;
    state.gripMs = state.beatMs * BAR;
  });
  if (step.took && heldParts(state).length === 0) {
    step.silence = true;
    state.exposedMs = OPEN_MS;
    state.stolen = [];
  }
  const now = Math.floor(state.songMs / state.beatMs);
  while (state.beat < now) {
    state.beat += 1;
    step.beat = true;
    if (state.hushMs > 0 || state.exposedMs > 0) continue;
    const lands = state.beat + BEATS_AHEAD, inBar = lands % BAR, bar = Math.floor(lands / BAR), held = heldParts(state).filter(({ flyMs }) => flyMs <= 0);
    if (held.length === 0) continue;
    const count = Math.min(held.length, phase), inMs = lands * state.beatMs - state.songMs;
    for (let voice = 0; voice < count; voice += 1) {
      const { part, energy } = held[(bar + voice) % held.length];
      state.blows.push(...composeBeat(part, inBar, energy, boss, pilot, inMs, phase === 3 ? 12 : 11));
    }
  }
  return step;
};
export const cacophonyDamage = (state: CacophonyState): number => state.exposedMs > 0 ? 2.2 : 0.9;
