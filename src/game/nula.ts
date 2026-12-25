/**
 * ES-28A — NULA, EL MUNDO DEL SILENCIO.
 *
 * Nobody here has eyes. What lives in the dark only knows what it hears, and the
 * swarm fires by itself: the game is to hush it, to leave an ORBI singing
 * somewhere else, and to choose when to sound. Sound is also the only light
 * that reaches far: whoever fires sees, and is heard.
 *
 * With the swarm hushed nobody finds you, and every sector can be crossed
 * without a shot. Simulation only: no DOM and no Math.random.
 */
import type { OrbiEnergyId } from "./types";

export interface Point { x: number; y: number }
export type EarMind = "DRIFT" | "SLEEP" | "HUNT" | "SEARCH";
/** What somebody without eyes knows: where it lives, and the last place that made a sound. */
export interface Ear { mind: EarMind; leftMs: number; goal: Point; home: Point; lap: number; range: number }
export type HollowMind = "WANDER" | "AIM" | "RUSH" | "REEL" | "LOST";
/** El Gran Oído. It runs at the last sound with its whole weight. */
export interface Hollow { mind: HollowMind; leftMs: number; angle: number; length: number; gone: number; crashes: number }
export type NulaKind = "NULA_MURMUR" | "NULA_STALKER" | "NULA_LISTENER";
export interface NulaFoe extends Point {
  id: string; type: string; vx: number; vy: number; size: number; isDead: boolean; health: number; maxHealth: number; slowTimer?: number;
  ear?: Ear; hollow?: Hollow;
}
export interface Voice extends Point { progress: number; free: boolean; ageMs: number }
export interface Gong extends Point { broken: boolean; ageMs: number }
export type NoiseKind = "SHOTS" | "SONG" | "CRASH";
export interface Noise extends Point { reach: number; ageMs: number; kind: NoiseKind }
export interface Singer extends Point { id: string; energy: OrbiEnergyId; leftMs: number; beatMs: number }
export interface NulaState {
  readonly seed: number;
  stage: number;
  ageMs: number;
  hushed: boolean;
  voices: Voice[];
  gongs: Gong[];
  gate: Point & { open: boolean; ageMs: number };
  singer: Singer | null;
  /** Until another ORBI finds its voice. */
  singMs: number;
  noises: Noise[];
  /** Noise waiting to be heard in the next step. */
  pending: Noise[];
  shotMs: number;
  /** The swarm has not sounded once in this sector. */
  quiet: boolean;
  /** Sectors crossed without a sound. */
  silent: number;
  freed: number;
  heard: number;
  /** After the last blow, everything lights up. */
  wonMs: number;
}
export const NULA_STAGES = 4;
export const VOICE_REACH = 80;
export const VOICE_MS = 1_500;
export const GATE_REACH = 66;
export const SHOT_NOISE = 340;
export const SONG_NOISE = 460;
export const SONG_MS = 7_500;
export const SONG_REST_MS = 3_000;
export const GONG_REACH = 104;
export const AIM_MS = 950;
export const REEL_MS = 3_400;
export const CRASH_SHARE = 0.34;
const NOISE_LIFE = 1_500;

const VOICES: readonly number[] = [3, 4, 5, 0];
/** Who waits in each sector: those who drift, those who sleep around a voice, and those who follow a sound to its end. */
export const NULA_CAST: readonly { murmurs: number; asleep: number; stalkers: number }[] = [
  { murmurs: 6, asleep: 0, stalkers: 0 }, { murmurs: 5, asleep: 6, stalkers: 2 }, { murmurs: 8, asleep: 6, stalkers: 3 }, { murmurs: 6, asleep: 0, stalkers: 0 },
];

const dice = (seed: number) => () => { seed = Math.imul(seed ^ seed >>> 15, 2_246_822_519) + 0x6d2b79f5 >>> 0; return ((seed ^ seed >>> 13) >>> 0) / 4_294_967_296; };
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** Points far from each other and from whoever arrives. It always finds room: when there is none it asks for less. */
const scatter = (count: number, roll: () => number, arena: { width: number; height: number }, away: readonly Point[], apart: number, margin = 120): Point[] => {
  const found: Point[] = [];
  for (let need = apart, tries = 0; found.length < count; tries += 1) {
    if (tries > 60) { need *= 0.86; tries = 0; }
    const spot = { x: margin + roll() * (arena.width - margin * 2), y: margin + roll() * (arena.height - margin * 2) };
    if ([...found, ...away].every((other) => gap(other, spot) >= need)) found.push(spot);
  }
  return found;
};

export const createNula = (seed: number): NulaState => ({
  seed, stage: 0, ageMs: 0, hushed: false, voices: [], gongs: [], gate: { x: 0, y: 0, open: false, ageMs: 0 }, singer: null, singMs: 0,
  noises: [], pending: [], shotMs: 0, quiet: true, silent: 0, freed: 0, heard: 0, wonMs: -1,
});

export interface NulaBirth extends Point { kind: NulaKind; ear?: Ear; hollow?: Hollow }
const listen = (home: Point, mind: EarMind, lap: number, range: number): Ear => ({ mind, leftMs: 0, goal: { ...home }, home: { ...home }, lap, range });
/** Lays out the next sector around the pilot and says who lives in it. */
export const enterNulaStage = (state: NulaState, stage: number, pilot: Point, arena: { width: number; height: number }): NulaBirth[] => {
  const roll = dice(state.seed * 31 + stage * 977 + 5), cast = NULA_CAST[stage - 1], births: NulaBirth[] = [];
  Object.assign(state, { stage, ageMs: 0, singer: null, singMs: 0, noises: [], pending: [], quiet: true, gongs: [] });
  state.voices = scatter(VOICES[stage - 1], roll, arena, [pilot], 300).map((spot) => ({ ...spot, progress: 0, free: false, ageMs: 0 }));
  // The way out is never next to the last voice nor to whoever arrives.
  const [gate] = scatter(1, roll, arena, [pilot, ...state.voices], 260);
  state.gate = { ...gate, open: false, ageMs: 0 };
  if (stage === NULA_STAGES) {
    const middle = { x: arena.width / 2, y: arena.height / 2 }, turn = roll() * Math.PI * 2;
    state.gongs = Array.from({ length: 5 }, (_, index) => {
      const angle = turn + index / 5 * Math.PI * 2;
      return { x: middle.x + Math.cos(angle) * (arena.width / 2 - 170), y: middle.y + Math.sin(angle) * (arena.height / 2 - 170), broken: false, ageMs: 0 };
    });
    const [den] = scatter(1, roll, arena, [pilot], 420, 200);
    births.push({ kind: "NULA_LISTENER", ...den, ear: listen(den, "DRIFT", 0, 1.8), hollow: { mind: "WANDER", leftMs: 900, angle: 0, length: 0, gone: 0, crashes: 0 } });
  }
  for (const home of scatter(cast.murmurs, roll, arena, [pilot], 230, 100)) births.push({ kind: "NULA_MURMUR", ...home, ear: listen(home, "DRIFT", roll() * 6.28, 1) });
  for (const home of scatter(cast.stalkers, roll, arena, [pilot], 330, 130)) births.push({ kind: "NULA_STALKER", ...home, ear: listen(home, "DRIFT", roll() * 6.28, 1.25) });
  for (let index = 0; index < cast.asleep; index += 1) {
    const guarded = state.voices[index % 2], angle = Math.floor(index / 2) / (cast.asleep / 2) * Math.PI * 2 + 0.5;
    const home = { x: guarded.x + Math.cos(angle) * 96, y: guarded.y + Math.sin(angle) * 96 };
    births.push({ kind: "NULA_MURMUR", ...home, ear: listen(home, "SLEEP", angle, 1) });
  }
  return births;
};

/** Everything that sounds goes through here. */
export const sound = (state: NulaState, kind: NoiseKind, x: number, y: number, reach: number): void => {
  const noise = { kind, x, y, reach, ageMs: 0 };
  state.pending.push(noise);
  state.noises.push(noise);
  if (state.noises.length > 14) state.noises.shift();
};
/** The swarm fired. Many shots in a row are one sound. */
export const hearShot = (state: NulaState, x: number, y: number): void => {
  if (state.shotMs > 0) return;
  state.shotMs = 260;
  state.quiet = false;
  sound(state, "SHOTS", x, y, SHOT_NOISE);
};
/** One ORBI stays behind and sings. Hushed or not, the swarm is not there. */
export const sing = (state: NulaState, id: string, energy: OrbiEnergyId, x: number, y: number): boolean => {
  if (state.singer || state.singMs > 0) return false;
  state.singer = { id, energy, x, y, leftMs: SONG_MS, beatMs: 350 };
  return true;
};

export interface NulaInput<F extends NulaFoe> { deltaMs: number; pilot: Point; foes: readonly F[]; arena: { width: number; height: number } }
export interface NulaStep<F> {
  freed: Voice | null;
  opened: boolean;
  left: boolean;
  returned: Singer | null;
  aimed: F | null;
  crashed: { foe: F; gong: Gong } | null;
  /** Somebody has just heard something. */
  startled: number;
}
const PACE: Readonly<Record<EarMind, number>> = { DRIFT: 1.05, SLEEP: 0, HUNT: 2.7, SEARCH: 1.3 };
const walk = (foe: NulaFoe, goal: Point, pace: number, deltaMs: number): number => {
  const far = gap(foe, goal), step = Math.min(far, pace * (foe.slowTimer && foe.slowTimer > 0 ? 0.45 : 1) * deltaMs / 16.6);
  if (far < 0.5) return far;
  foe.vx = (goal.x - foe.x) / far;
  foe.vy = (goal.y - foe.y) / far;
  foe.x += foe.vx * step;
  foe.y += foe.vy * step;
  return far - step;
};
const stepEar = (foe: NulaFoe, ear: Ear, deltaMs: number): void => {
  const quick = foe.type === "NULA_STALKER" ? 1.25 : 1;
  ear.leftMs -= deltaMs;
  if (ear.mind === "HUNT") {
    if (walk(foe, ear.goal, PACE.HUNT * quick, deltaMs) < 24 || ear.leftMs <= 0) { ear.mind = "SEARCH"; ear.leftMs = 1_700; }
  } else if (ear.mind === "SEARCH") {
    // It turns around the place where the sound was, and finds nobody.
    ear.lap += deltaMs * 0.0042;
    walk(foe, { x: ear.goal.x + Math.cos(ear.lap) * 52, y: ear.goal.y + Math.sin(ear.lap) * 52 }, PACE.SEARCH * quick, deltaMs);
    if (ear.leftMs <= 0) { ear.mind = "DRIFT"; ear.leftMs = 9_000; }
  } else if (ear.mind === "DRIFT") {
    ear.lap += deltaMs * 0.00034;
    walk(foe, { x: ear.home.x + Math.cos(ear.lap) * 118, y: ear.home.y + Math.sin(ear.lap) * 82 }, PACE.DRIFT * quick, deltaMs);
  }
};
const stepHollow = (foe: NulaFoe, hollow: Hollow, state: NulaState, deltaMs: number, arena: { width: number; height: number }): Gong | "AIMED" | null => {
  hollow.leftMs -= deltaMs;
  const ear = foe.ear!;
  if (hollow.mind === "WANDER") {
    walk(foe, { x: arena.width / 2 + Math.cos(ear.lap += deltaMs * 0.00012) * arena.width * 0.16, y: arena.height / 2 + Math.sin(ear.lap) * arena.height * 0.14 }, 0.8, deltaMs);
    if (ear.mind !== "HUNT" || hollow.leftMs > 0) return null;
    hollow.mind = "AIM";
    hollow.leftMs = AIM_MS;
    hollow.angle = Math.atan2(ear.goal.y - foe.y, ear.goal.x - foe.x);
    hollow.length = gap(foe, ear.goal) + 170;
    hollow.gone = 0;
    return "AIMED";
  }
  if (hollow.mind === "AIM") {
    if (hollow.leftMs <= 0) hollow.mind = "RUSH";
  } else if (hollow.mind === "RUSH") {
    const step = Math.min(hollow.length - hollow.gone, 11.5 * deltaMs / 16.6);
    hollow.gone += step;
    foe.vx = Math.cos(hollow.angle);
    foe.vy = Math.sin(hollow.angle);
    foe.x = Math.max(70, Math.min(arena.width - 70, foe.x + foe.vx * step));
    foe.y = Math.max(70, Math.min(arena.height - 70, foe.y + foe.vy * step));
    const gong = state.gongs.find((one) => !one.broken && gap(one, foe) < GONG_REACH);
    if (gong) {
      gong.broken = true;
      gong.ageMs = 0;
      hollow.mind = "REEL";
      hollow.leftMs = REEL_MS;
      hollow.crashes += 1;
      ear.mind = "DRIFT";
      return gong;
    }
    if (hollow.gone >= hollow.length - 0.5) { hollow.mind = "LOST"; hollow.leftMs = 1_100; ear.mind = "DRIFT"; }
  } else if (hollow.leftMs <= 0) {
    hollow.mind = "WANDER";
    hollow.leftMs = 500;
    ear.mind = "DRIFT";
  }
  return null;
};

export const stepNula = <F extends NulaFoe>(state: NulaState, input: NulaInput<F>): NulaStep<F> => {
  const { deltaMs, pilot, foes, arena } = input;
  const step: NulaStep<F> = { freed: null, opened: false, left: false, returned: null, aimed: null, crashed: null, startled: 0 };
  state.ageMs += deltaMs;
  state.shotMs = Math.max(0, state.shotMs - deltaMs);
  if (state.wonMs >= 0) state.wonMs += deltaMs;
  for (const noise of state.noises) noise.ageMs += deltaMs;
  state.noises = state.noises.filter(({ ageMs }) => ageMs < NOISE_LIFE);
  if (state.singer) {
    const { singer } = state;
    singer.leftMs -= deltaMs;
    singer.beatMs -= deltaMs;
    if (singer.beatMs <= 0) { singer.beatMs += 900; sound(state, "SONG", singer.x, singer.y, SONG_NOISE); }
    if (singer.leftMs <= 0) { step.returned = singer; state.singer = null; state.singMs = SONG_REST_MS; }
  } else state.singMs = Math.max(0, state.singMs - deltaMs);
  // First they hear, then they move. What breaks now is heard in the next step.
  const waiting = state.pending.length;
  for (const foe of foes) {
    const { ear, hollow } = foe;
    if (foe.isDead || !ear) continue;
    for (const noise of state.pending.slice(0, waiting)) {
      if (gap(foe, noise) > noise.reach * ear.range || noise.kind === "CRASH" && hollow) continue;
      if (ear.mind !== "HUNT") { step.startled += 1; state.heard += 1; }
      ear.mind = "HUNT";
      ear.leftMs = 6_000;
      ear.goal = { x: noise.x, y: noise.y };
    }
    if (hollow) {
      const what = stepHollow(foe, hollow, state, deltaMs, arena);
      if (what === "AIMED") step.aimed = foe;
      else if (what) { step.crashed = { foe, gong: what }; sound(state, "CRASH", what.x, what.y, 420); }
    } else {
      stepEar(foe, ear, deltaMs);
      foe.x = Math.max(24, Math.min(arena.width - 24, foe.x));
      foe.y = Math.max(24, Math.min(arena.height - 24, foe.y));
    }
  }
  state.pending = state.pending.slice(waiting);
  for (const gong of state.gongs) gong.ageMs += deltaMs;
  for (const voice of state.voices) {
    if (voice.free) { voice.ageMs += deltaMs; continue; }
    const near = gap(voice, pilot) < VOICE_REACH;
    voice.progress = Math.max(0, Math.min(1, voice.progress + (near ? deltaMs / VOICE_MS : -deltaMs / (VOICE_MS * 3))));
    if (voice.progress < 1) continue;
    voice.free = true;
    state.freed += 1;
    step.freed = voice;
  }
  const { gate } = state;
  if (gate.open) gate.ageMs += deltaMs;
  if (!gate.open && state.stage < NULA_STAGES && state.voices.length > 0 && state.voices.every(({ free }) => free)) { gate.open = true; gate.ageMs = 0; step.opened = true; }
  if (gate.open && gate.ageMs > 500 && gap(gate, pilot) < GATE_REACH) {
    step.left = true;
    if (state.quiet) state.silent += 1;
  }
  return step;
};
/** How much a shot does to El Gran Oído: almost nothing, except while it reels. */
export const hollowDamage = ({ mind }: Hollow): number => mind === "REEL" ? 2 : 0.3;

export interface Lamp extends Point { r: number; a: number }
/** Everything that gives light. Sound is the light that reaches farthest, and it fades. */
export const nulaLamps = (state: NulaState, pilot: Point): Lamp[] => {
  const free = state.voices.filter((voice) => voice.free).length, lamps: Lamp[] = [
    { ...pilot, r: (state.hushed ? 205 : 270) + free * 16, a: 1 },
  ];
  if (state.wonMs >= 0) lamps.push({ ...pilot, r: 300 + state.wonMs * 0.9, a: 1 });
  for (const voice of state.voices) lamps.push({ x: voice.x, y: voice.y, r: voice.free ? 170 : 74 + voice.progress * 60, a: voice.free ? 0.95 : 0.75 });
  for (const gong of state.gongs) if (!gong.broken || gong.ageMs < 900) lamps.push({ x: gong.x, y: gong.y, r: 118, a: 0.8 });
  if (state.gate.open) lamps.push({ x: state.gate.x, y: state.gate.y, r: 190, a: 1 });
  if (state.singer) lamps.push({ x: state.singer.x, y: state.singer.y, r: 150, a: 0.95 });
  for (const { x, y, reach, ageMs } of state.noises) {
    const t = ageMs / NOISE_LIFE;
    lamps.push({ x, y, r: reach * (0.35 + 0.65 * (1 - (1 - t) ** 3)), a: 0.62 * (1 - t) ** 1.4 });
  }
  return lamps;
};
