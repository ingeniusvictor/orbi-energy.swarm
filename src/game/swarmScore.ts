/**
 * ES-14E — the swarm is the orchestra.
 *
 * Every energy owns an instrument, so the music is a portrait of the team:
 * it grows with each recruit, loses a voice when a thief takes one away and
 * only plays the full theme once GAIA awakens. One melody runs through every
 * world, rewritten in the scale, tempo and drums of that place.
 *
 * This file only composes: pure data in, note events out. No Web Audio here.
 */
import type { OrbiEnergyId } from "./types";

export type ScoreWorld = "CAMPAIGN" | "ASTERIA" | "FERRUM" | "PYRA" | "RIFT";
export type ScoreIntensity = "EXPLORATION" | "HIGH_INTENSITY" | "BOSS";
export type Instrument =
  | "PAD" | "ARP" | "BREATH" | "STAB" | "SUB" | "BOOM" | "HAT" | "SNARE"
  | "BELL" | "GLITCH" | "CHOIR" | "PULSE" | "KICK" | "BRASS" | "LEAD";

export interface NoteEvent {
  instrument: Instrument;
  midi: number;
  /** Length in sixteenth notes. */
  steps: number;
  velocity: number;
  pan: number;
}
/** Highest level of each energy in the swarm; absent means silent. */
export type Ensemble = Partial<Record<OrbiEnergyId, number>>;

export interface WorldScore {
  bpm: number;
  /** MIDI root around the bass register. */
  root: number;
  scale: readonly number[];
  /** Chord root per bar, as a scale degree. */
  chords: readonly number[];
  /** The leading tone is raised on the last bar of minor scales. */
  leadingTone: boolean;
  kick: string;
  snare: string;
  hat: string;
}

export const STEPS_PER_BAR = 16;
export const SCORE_BARS = 8;
export const SCORE_STEPS = STEPS_PER_BAR * SCORE_BARS;

export const WORLD_SCORES: Readonly<Record<ScoreWorld, WorldScore>> = {
  CAMPAIGN: {
    bpm: 108, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 2, 6, 0, 5, 3, 4],
    leadingTone: true, kick: "x...x...x...x...", snare: "....x.......x...", hat: "..x...x...x...x.",
  },
  // Bright and weightless: Lydian, with room between the hits.
  ASTERIA: {
    bpm: 96, root: 50, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 1, 4, 0, 5, 1, 2, 4],
    leadingTone: false, kick: "x.......x.x.....", snare: "........x.......", hat: "x.x...x.x.x...x.",
  },
  // A factory floor: Phrygian and hammering.
  FERRUM: {
    bpm: 118, root: 40, scale: [0, 1, 3, 5, 7, 8, 10], chords: [0, 0, 1, 0, 0, 5, 1, 6],
    leadingTone: false, kick: "x..x..x.x..x..x.", snare: "....x..x....x...", hat: "x.xxx.x.x.xxx.x.",
  },
  // Fire dance: Phrygian dominant over tribal drums.
  PYRA: {
    bpm: 124, root: 43, scale: [0, 1, 4, 5, 7, 8, 10], chords: [0, 1, 0, 6, 0, 1, 3, 1],
    leadingTone: false, kick: "x..x..x...x.x...", snare: "....x.....x.x...", hat: "x.x.x.xxx.x.x.xx",
  },
  RIFT: {
    bpm: 112, root: 42, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 0, 6, 2, 3, 5, 4],
    leadingTone: false, kick: "x...x..x..x.x...", snare: "....x.......x..x", hat: "..x.x.x...x.x.xx",
  },
};

/** ES-30: what a universe changes in the song of its world. The instruments and the drums stay. */
export type ScoreTune = Pick<WorldScore, "bpm" | "root" | "scale" | "chords">;
let tune: ScoreTune | null = null;
let tuned: Partial<Record<ScoreWorld, WorldScore>> = {};
export const tuneScore = (next: ScoreTune | null): void => { tune = next; tuned = {}; };
export const scoreOf = (world: ScoreWorld): WorldScore => tune ? tuned[world] ??= { ...WORLD_SCORES[world], ...tune, leadingTone: false } : WORLD_SCORES[world];

/** The ORBI theme, eight bars of eighth notes in scale degrees. */
export const ORBI_THEME: readonly (number | null)[] = [
  0, null, 2, null, 4, null, null, 3,
  5, null, 4, null, 2, null, null, null,
  2, null, 4, null, 6, null, null, 5,
  4, null, 3, null, 1, null, null, null,
  0, null, 2, null, 4, null, 6, null,
  7, null, 6, null, 5, null, 4, null,
  5, null, 3, null, 5, null, 7, null,
  6, null, null, null, 4, null, null, null,
];

export const degreeToMidi = (
  score: WorldScore, degree: number, octave: number, raised = false,
): number => {
  const size = score.scale.length;
  const turn = Math.floor(degree / size);
  const index = degree - turn * size;
  return score.root + octave * 12 + turn * 12 + score.scale[index] +
    (raised && score.leadingTone && index === 6 ? 1 : 0);
};

const hit = (pattern: string, step: number) => pattern[step % pattern.length] === "x";

/** Repeatable pseudo-random: the same step always sounds the same. */
const chance = (step: number, salt: number): number => {
  let t = Math.imul(step + 1, 374_761_393) ^ Math.imul(salt + 7, 668_265_263);
  t = Math.imul(t ^ (t >>> 13), 1_274_126_177);
  return ((t ^ (t >>> 16)) >>> 0) / 4_294_967_296;
};

/** Every note that starts on one sixteenth. */
export const composeStep = (
  world: ScoreWorld, intensity: ScoreIntensity, ensemble: Ensemble, absoluteStep: number,
): NoteEvent[] => {
  const score = scoreOf(world);
  const step = ((absoluteStep % SCORE_STEPS) + SCORE_STEPS) % SCORE_STEPS;
  const loop = Math.floor(Math.max(0, absoluteStep) / SCORE_STEPS);
  const bar = Math.floor(step / STEPS_PER_BAR);
  const at = step % STEPS_PER_BAR;
  const chord = score.chords[bar];
  const lastBar = bar === SCORE_BARS - 1;
  const calm = intensity === "EXPLORATION";
  const boss = intensity === "BOSS";
  const notes: NoteEvent[] = [];
  const play = (
    instrument: Instrument, degree: number, octave: number, steps: number, velocity: number, pan = 0,
  ) => notes.push({
    instrument, midi: degreeToMidi(score, degree, octave, lastBar), steps, velocity, pan,
  });
  const level = (energy: OrbiEnergyId) => ensemble[energy] ?? 0;
  const gain = (energy: OrbiEnergyId) => 0.72 + Math.min(8, level(energy)) * 0.035;

  // The floor every run stands on, even with a single ORBI.
  if (at === 0) {
    for (const tone of [0, 2, 4]) play("PAD", chord + tone, 1, 16, calm ? 0.5 : 0.3, (tone - 2) * 0.22);
  }
  if (!calm && hit(boss ? "x.xx.xx.x.xx.xx." : "x..x..x.x..x..x.", at)) {
    play("PULSE", chord + (at === 14 ? 4 : 0), 0, 2, boss ? 0.85 : 0.6);
  }
  if (!calm && hit(boss ? "x...x...x...x.x." : score.kick, at)) play("KICK", 0, 0, 2, boss ? 1 : 0.8);
  if (boss) {
    // Threat: a low brass figure leaning on the second degree.
    if (at === 0 || at === 6) play("BRASS", at === 6 ? chord + 1 : chord, 0, at === 0 ? 6 : 8, 0.8);
    if (hit("..x...x..x....xx", at)) play("BOOM", 0, 0, 2, 0.55, at > 8 ? 0.35 : -0.35);
  }

  if (level("HYDRO") && at === 0) {
    for (const tone of [0, 2, 4, 6]) {
      play("PAD", chord + tone, 2, 18, 0.42 * gain("HYDRO"), (tone - 3) * 0.2);
    }
  }
  if (level("MAGNE") && (at === 0 || (!calm && (at === 8 || (level("MAGNE") >= 4 && at === 14))))) {
    play("SUB", chord, 0, at === 0 ? 7 : 4, 0.9 * gain("MAGNE"));
  }
  if (level("FOTON")) {
    const every = calm ? 4 : level("FOTON") >= 4 ? 1 : 2;
    if (at % every === 0) {
      const path = [0, 2, 4, 7, 4, 2];
      const tone = path[Math.floor(step / every) % path.length];
      play("ARP", chord + tone, 2, every * 0.9,
        (at % 4 === 0 ? 0.62 : 0.42) * gain("FOTON"), Math.sin(step * 0.4) * 0.35);
    }
  }
  if (level("AERO") && (at === 4 || (!calm && at === 11))) {
    play("BREATH", chord + (at === 4 ? 4 : (bar % 2 ? 6 : 5)), 3, at === 4 ? 6 : 5,
      0.5 * gain("AERO"), 0.4);
  }
  if (level("TERMO") && !calm && hit(level("TERMO") >= 4 ? "...x..x....x..x." : "......x.......x.", at)) {
    for (const tone of [0, 2, 4]) play("STAB", chord + tone, 1, 1.6, 0.42 * gain("TERMO"), -0.25);
  }
  if (level("ATON") && !calm && hit(bar % 4 === 3 ? "x.....x...x.x.x." : "x.........x.....", at)) {
    play("BOOM", 0, 0, 3, 0.85 * gain("ATON"));
  }
  if (level("KINETRIX") && !calm) {
    if (hit(score.snare, at)) play("SNARE", 0, 3, 1, 0.75 * gain("KINETRIX"), 0.08);
    if (level("KINETRIX") >= 3 ? at % 2 === 0 || hit(score.hat, at) : hit(score.hat, at)) {
      play("HAT", 0, 5, 0.6, (at % 4 === 2 ? 0.6 : 0.36) * gain("KINETRIX"), at % 4 === 0 ? -0.3 : 0.3);
    }
  }
  if (level("H2NOVA") && hit(calm ? "......x........." : bar % 2 ? "..x....x..x....." : ".......x......x.", at)) {
    play("BELL", chord + [4, 7, 9, 6][Math.floor(step / 5) % 4], 3, 6, 0.5 * gain("H2NOVA"), -0.45);
  }
  if (level("QUANTUM") && !calm && chance(step + loop * SCORE_STEPS, 3) < 0.14 + level("QUANTUM") * 0.02) {
    play("GLITCH", Math.floor(chance(step, 5 + loop) * 10), 3, 0.7,
      0.42 * gain("QUANTUM"), chance(step, 9) * 1.6 - 0.8);
  }

  // The theme: whispered by FOTON every other loop, sung in full by GAIA.
  if (at % 2 === 0) {
    const degree = ORBI_THEME[Math.floor(step / 2)];
    if (degree !== null) {
      let length = 1;
      while (length < 6 && ORBI_THEME[Math.floor(step / 2) + length] === null) length += 1;
      if (level("GAIA")) {
        play("CHOIR", degree, 2, length * 2, (calm ? 0.5 : 0.72) * gain("GAIA"), -0.15);
        play("LEAD", degree, 3, length * 2, (calm ? 0.24 : 0.4) * gain("GAIA"), 0.2);
      } else if (loop % 2 === 1 || calm) {
        play("LEAD", degree, 2, length * 1.8, calm ? 0.3 : 0.34, 0.15);
      }
    }
  }
  return notes;
};

export const stepSeconds = (world: ScoreWorld, intensity: ScoreIntensity): number =>
  60 / (scoreOf(world).bpm * (intensity === "BOSS" ? 1.06 : 1)) / 4;

/** What each voice of the swarm sounds like, for menus and the Codex. */
export const ENERGY_INSTRUMENTS: Readonly<Record<OrbiEnergyId, { es: string; en: string }>> = {
  FOTON: { es: "Arpegio de luz", en: "Light arpeggio" },
  HYDRO: { es: "Cuerdas de agua", en: "Water strings" },
  AERO: { es: "Flauta de viento", en: "Wind flute" },
  TERMO: { es: "Acordes de fuego", en: "Fire chords" },
  MAGNE: { es: "Bajo profundo", en: "Deep bass" },
  ATON: { es: "Tambor nuclear", en: "Nuclear drum" },
  KINETRIX: { es: "Percusión", en: "Percussion" },
  H2NOVA: { es: "Campanas", en: "Bells" },
  QUANTUM: { es: "Destellos al azar", en: "Random sparks" },
  GAIA: { es: "Coro con el tema completo", en: "Choir with the full theme" },
};
