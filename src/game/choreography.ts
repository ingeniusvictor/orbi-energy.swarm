/**
 * ES-26B — COREOGRAFÍA.
 *
 * Formation, change, Dash: when the pilot strings those three together, the
 * swarm remembers the play, with its rhythm, and one button asks for it again.
 * It never does anything the pilot could not do: the same commands go out, at
 * the same moments, and the Dash waits for its own recharge as always.
 *
 * Simulation only: no DOM and no Math.random.
 */
import { FormationType } from "./types";

export interface Play { first: FormationType; second: FormationType; gaps: readonly [number, number] }
export type PlayStep = { kind: "FORM"; formation: FormationType } | { kind: "DASH" };
export interface PlayRun { play: Play; ageMs: number; next: 0 | 1 | 2 }
export interface Choreography {
  /** The last changes made by hand. */
  hand: { formation: FormationType; atMs: number }[];
  play: Play | null;
  run: PlayRun | null;
  done: number;
}
/** The three steps have to be one gesture, not three separate decisions. */
export const PLAY_WINDOW_MS = 6_000;
/** How far from the pilot's own rhythm a repeated step may fall. */
export const PLAY_MARGIN_MS = 100;

export const createChoreography = (play: Play | null = null): Choreography => ({ hand: [], play, run: null, done: 0 });

export const noteFormation = (state: Choreography, formation: FormationType, nowMs: number): void => {
  state.hand = [...state.hand.filter(({ atMs }) => nowMs - atMs <= PLAY_WINDOW_MS), { formation, atMs: nowMs }].slice(-2);
};
const same = (a: Play | null, b: Play): boolean => a !== null && a.first === b.first && a.second === b.second;

/** A Dash closes the play. Returns it when the swarm has just learned something new. */
export const noteDash = (state: Choreography, nowMs: number): Play | null => {
  const [one, two] = state.hand;
  state.hand = [];
  if (!one || !two || one.formation === two.formation || nowMs - one.atMs > PLAY_WINDOW_MS) return null;
  const play: Play = { first: one.formation, second: two.formation, gaps: [two.atMs - one.atMs, nowMs - two.atMs] };
  const known = same(state.play, play);
  state.play = play;
  return known ? null : play;
};

/** A rhythm learned with a faster swarm is stretched to what this one can do. */
export const fitPlay = (play: Play, changeCooldownMs: number): Play => ({ ...play, gaps: [Math.max(play.gaps[0], changeCooldownMs + 17), play.gaps[1]] });
export const playLength = ({ gaps }: Play): number => gaps[0] + gaps[1];

export interface PlayConditions { changeInMs: number; changeCooldownMs: number; dashInMs: number }
/** It can start only if every step will be possible when its moment comes. */
export const canPerform = (state: Choreography, { changeInMs, changeCooldownMs, dashInMs }: PlayConditions): boolean =>
  state.play !== null && state.run === null && changeInMs <= 0 && dashInMs <= playLength(fitPlay(state.play, changeCooldownMs));
export const performPlay = (state: Choreography, conditions: PlayConditions): boolean => {
  if (!state.play || !canPerform(state, conditions)) return false;
  state.hand = [];
  state.run = { play: fitPlay(state.play, conditions.changeCooldownMs), ageMs: 0, next: 0 };
  return true;
};
/** The pilot's own hand always comes first. */
export const stopPlay = (state: Choreography): void => { state.run = null; };

/** What has to be ordered in this frame, on time. */
export const stepPlay = (state: Choreography, deltaMs: number): PlayStep[] => {
  const { run } = state;
  if (!run) return [];
  const { play } = run, moments = [0, play.gaps[0], play.gaps[0] + play.gaps[1]], orders: PlayStep[] = [];
  run.ageMs += deltaMs;
  while (state.run && run.ageMs >= moments[run.next]) {
    orders.push(run.next === 2 ? { kind: "DASH" } : { kind: "FORM", formation: run.next === 0 ? play.first : play.second });
    if (run.next === 2) { state.run = null; state.done += 1; } else run.next = (run.next + 1) as 1 | 2;
  }
  return orders;
};

// --- the style of this pilot stays from one run to the next ---
const KEY = "orbi_energy_swarm_play_v1";
const FORMS = new Set<string>(Object.values(FormationType));
export const parsePlay = (raw: string | null): Play | null => {
  try {
    const saved = JSON.parse(raw ?? "null") as Partial<Play> | null;
    const [one, two] = Array.isArray(saved?.gaps) ? saved.gaps : [];
    if (!saved || !FORMS.has(saved.first as string) || !FORMS.has(saved.second as string) || saved.first === saved.second) return null;
    if (![one, two].every((gap) => typeof gap === "number" && Number.isFinite(gap) && gap >= 0) || one! + two! > PLAY_WINDOW_MS) return null;
    return { first: saved.first!, second: saved.second!, gaps: [one!, two!] };
  } catch { return null; }
};
export const loadPlay = (): Play | null => { try { return parsePlay(localStorage.getItem(KEY)); } catch { return null; } };
export const savePlay = (play: Play): void => { try { localStorage.setItem(KEY, JSON.stringify(play)); } catch { /* it lasts this run */ } };
export const clearPlay = (): void => { try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ } };
