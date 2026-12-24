/**
 * ES-20E — what every moment of the game sounds like, as data.
 *
 * A sound is a few short layers: a body, an edge and, when the moment deserves
 * it, a tail in the hall of deep space. Each energy fires with a voice of its
 * own, so with the eyes closed one can still tell who is in the swarm.
 * Nothing here touches Web Audio: soundStage.ts plays it.
 */
import type { OrbiEnergyId } from "./types";

export type LayerFilter = Readonly<{ type: "lowpass" | "highpass" | "bandpass"; from: number; to?: number; q?: number }>;
export interface SoundLayer {
  /** A pitch, or air. */
  readonly wave: "sine" | "triangle" | "square" | "sawtooth" | "noise";
  /** Hz at the start and at the end. Air has only its filter. */
  readonly from?: number;
  readonly to?: number;
  /** Seconds after the cue. */
  readonly at?: number;
  readonly attack?: number;
  readonly decay: number;
  readonly gain: number;
  readonly filter?: LayerFilter;
  /** Two or three voices a few cents apart. */
  readonly detune?: readonly number[];
  /** Metal and glass: a second pitch that shakes the first. */
  readonly ring?: Readonly<{ ratio: number; depth: number; decay: number }>;
  /** How much of it reaches the hall. */
  readonly hall?: number;
}
export interface SoundRecipe {
  readonly layers: readonly SoundLayer[];
  /** Nothing sounds twice within this time. */
  readonly gapMs: number;
  /** Each time a little higher or lower, in cents, so a volley is never a machine. */
  readonly vary?: number;
  /** Balances it against the others. Measured offline, not guessed. */
  readonly trim?: number;
}

const tone = (wave: SoundLayer["wave"], from: number, to: number, decay: number, gain: number,
  more: Partial<SoundLayer> = {}): SoundLayer => ({ wave, from, to, decay, gain, ...more });
const air = (type: LayerFilter["type"], from: number, to: number, q: number, decay: number, gain: number,
  more: Partial<SoundLayer> = {}): SoundLayer => ({ wave: "noise", decay, gain, filter: { type, from, to, q }, ...more });
const bell = (pitch: number, decay: number, gain: number, at = 0, hall = 0.5): SoundLayer =>
  tone("sine", pitch, pitch, decay, gain, { at, hall, ring: { ratio: 3.5, depth: pitch * 1.4, decay: decay * 0.35 } });
const pad = (pitch: number, decay: number, gain: number, at = 0): SoundLayer =>
  tone("sawtooth", pitch, pitch, decay, gain, { at, attack: 0.09, detune: [-8, 7], hall: 0.6, filter: { type: "lowpass", from: 1500, to: 220 } });

export const SHOTS: Readonly<Record<OrbiEnergyId, SoundRecipe>> = {
  // Light: a clean needle.
  FOTON: { gapMs: 70, vary: 60, layers: [
    tone("sine", 2100, 680, 0.11, 0.05, { hall: 0.12 }), tone("triangle", 1050, 340, 0.09, 0.032), air("highpass", 5200, 3000, 0.7, 0.025, 0.03)] },
  // Water: a drop.
  HYDRO: { gapMs: 70, vary: 160, layers: [
    tone("sine", 360, 1150, 0.09, 0.06, { hall: 0.25 }), tone("sine", 720, 520, 0.12, 0.018)] },
  // Wind: a gust, almost without pitch.
  AERO: { gapMs: 70, vary: 120, layers: [
    air("bandpass", 3200, 900, 1.6, 0.16, 0.12, { attack: 0.012, hall: 0.15 }), tone("sine", 880, 440, 0.1, 0.014)] },
  // Heat: a flare.
  TERMO: { gapMs: 80, vary: 120, layers: [
    air("lowpass", 1800, 260, 1, 0.17, 0.11), tone("sawtooth", 300, 90, 0.12, 0.034, { filter: { type: "lowpass", from: 900, to: 200 } })] },
  // Magnet: struck metal.
  MAGNE: { gapMs: 80, vary: 40, layers: [
    tone("sine", 620, 590, 0.2, 0.046, { hall: 0.2, ring: { ratio: 1.41, depth: 420, decay: 0.12 } }), air("highpass", 6000, 6000, 0.7, 0.02, 0.02)] },
  // Atom: weight.
  ATON: { gapMs: 90, vary: 50, layers: [
    tone("sine", 210, 62, 0.22, 0.105, { hall: 0.2 }), tone("triangle", 840, 210, 0.07, 0.03)] },
  // Motion: a spark.
  KINETRIX: { gapMs: 60, vary: 90, trim: 1.8, layers: [
    tone("square", 1500, 180, 0.07, 0.03, { filter: { type: "bandpass", from: 2600, to: 700, q: 2 } }), air("bandpass", 4800, 2200, 3, 0.05, 0.055)] },
  // Hydrogen: a small ignition.
  H2NOVA: { gapMs: 70, vary: 80, layers: [
    tone("sine", 760, 1560, 0.07, 0.048), air("bandpass", 1800, 3600, 1.2, 0.09, 0.05), tone("sine", 1520, 3040, 0.06, 0.014, { at: 0.02, hall: 0.3 })] },
  // Quantum: two answers at once.
  QUANTUM: { gapMs: 80, vary: 70, layers: [
    tone("sine", 1400, 2350, 0.16, 0.026, { detune: [-14, 14], hall: 0.5 }), tone("sine", 2800, 1750, 0.12, 0.012, { at: 0.05, hall: 0.6 })] },
  // Life: the three notes of a chord, breathed out together.
  GAIA: { gapMs: 90, vary: 40, layers: [
    tone("sine", 523.25, 523.25, 0.2, 0.04, { attack: 0.01, hall: 0.4 }), tone("sine", 783.99, 783.99, 0.18, 0.028, { attack: 0.01, hall: 0.4 }), tone("triangle", 1046.5, 1318.5, 0.14, 0.016, { hall: 0.5 })] },
};

const cue = (gapMs: number, layers: readonly SoundLayer[], vary?: number, trim?: number): SoundRecipe => ({ gapMs, layers, vary, trim });

export const SOUNDS = {
  ENEMY_SHOT: cue(55, [
    tone("sawtooth", 260, 70, 0.2, 0.05, { filter: { type: "lowpass", from: 900, to: 180 } }), air("bandpass", 900, 300, 1.4, 0.14, 0.05)], 160),
  DAMAGE: cue(90, [
    tone("sine", 150, 36, 0.42, 0.3), air("lowpass", 1600, 160, 0.8, 0.26, 0.2, { hall: 0.25 }),
    tone("square", 196, 185, 0.18, 0.05, { detune: [0, 100], filter: { type: "lowpass", from: 1200, to: 300 } })], 0, 0.85),
  KILL: cue(34, [
    air("lowpass", 2600, 110, 0.9, 0.3, 0.16, { hall: 0.3 }), tone("sine", 170, 42, 0.22, 0.15), air("highpass", 4200, 7800, 0.7, 0.09, 0.032)], 220),
  KILL_ELITE: cue(70, [
    air("lowpass", 2000, 70, 0.8, 0.75, 0.24, { hall: 0.6 }), tone("sine", 120, 28, 0.6, 0.27),
    air("bandpass", 900, 200, 1.2, 0.4, 0.1, { at: 0.05 }), tone("sine", 1760, 440, 0.5, 0.018, { hall: 0.8 })], 120),
  RECRUIT: cue(120, [bell(523.25, 0.42, 0.05), bell(659.25, 0.42, 0.048, 0.07), bell(783.99, 0.46, 0.046, 0.14), bell(1046.5, 0.62, 0.044, 0.21, 0.7)]),
  CRYSTAL: cue(38, [bell(880, 0.24, 0.042, 0, 0.3), air("highpass", 7000, 7000, 0.7, 0.018, 0.014)]),
  ENERGY: cue(38, [bell(1046.5, 0.24, 0.036, 0, 0.35), bell(1567.98, 0.3, 0.03, 0.05, 0.5)]),
  WARP: cue(200, [
    air("bandpass", 200, 3600, 2.2, 0.9, 0.17, { attack: 0.5, hall: 0.5 }),
    tone("sawtooth", 55, 220, 0.9, 0.07, { attack: 0.3, detune: [-9, 9], filter: { type: "lowpass", from: 300, to: 2400 } }),
    tone("sine", 160, 34, 0.7, 0.24, { at: 0.72, hall: 0.4 })], 0, 0.85),
  CLICK: cue(30, [tone("sine", 1900, 1400, 0.035, 0.05), tone("sine", 950, 900, 0.07, 0.024, { hall: 0.12 }), air("highpass", 6000, 6000, 0.7, 0.012, 0.026)]),
  PAUSE: cue(80, [tone("sine", 659.25, 659.25, 0.2, 0.05, { attack: 0.006, hall: 0.4 }), tone("sine", 440, 440, 0.38, 0.055, { at: 0.08, attack: 0.006, hall: 0.5 })]),
  UNPAUSE: cue(80, [tone("sine", 440, 440, 0.2, 0.05, { attack: 0.006, hall: 0.4 }), tone("sine", 659.25, 659.25, 0.38, 0.055, { at: 0.08, attack: 0.006, hall: 0.5 })]),
  // A minor that falls to F, and the floor goes with it.
  GAME_OVER: cue(500, [
    pad(220, 1.1, 0.05), pad(261.63, 1.1, 0.045), pad(329.63, 1.1, 0.04), pad(174.61, 2.2, 0.055, 0.7), pad(220, 2.2, 0.045, 0.7), pad(261.63, 2.2, 0.04, 0.7),
    tone("sine", 440, 110, 1.7, 0.028, { hall: 0.8 }), tone("sine", 58, 40, 2.1, 0.2, { at: 0.7, attack: 0.02 })], 0, 0.8),
  VICTORY: cue(500, [
    bell(523.25, 0.6, 0.05), bell(659.25, 0.6, 0.05, 0.1), bell(783.99, 0.6, 0.05, 0.2), bell(1046.5, 0.9, 0.05, 0.3, 0.7), bell(1318.51, 1.4, 0.045, 0.42, 0.8),
    pad(261.63, 2.3, 0.05, 0.42), pad(329.63, 2.3, 0.045, 0.42), pad(392, 2.3, 0.045, 0.42),
    air("highpass", 7000, 9000, 0.7, 1.4, 0.012, { at: 0.3, attack: 0.3, hall: 0.6 }), tone("sine", 65.41, 65.41, 1.8, 0.16, { at: 0.42, attack: 0.02 })], 0, 0.9),
  DRONE_CHARGE: cue(90, [
    tone("sawtooth", 240, 1400, 0.5, 0.024, { attack: 0.22, detune: [-8, 8], filter: { type: "lowpass", from: 600, to: 3800 } }), tone("sine", 480, 2800, 0.5, 0.012, { attack: 0.3, hall: 0.4 })], 0, 1.4),
  DISRUPTOR_CHARGE: cue(120, [
    tone("sawtooth", 70, 330, 1, 0.075, { attack: 0.7, detune: [-11, 11], filter: { type: "lowpass", from: 180, to: 1500, q: 3 } }), air("bandpass", 240, 1700, 2, 1, 0.05, { attack: 0.7 })]),
  DISRUPTOR_PULSE: cue(90, [
    tone("sine", 260, 40, 0.5, 0.2, { hall: 0.3 }), tone("triangle", 420, 60, 0.3, 0.07, { filter: { type: "lowpass", from: 1400, to: 160 } }), air("lowpass", 1100, 120, 1, 0.34, 0.09)]),
  ELITE_CHARGE: cue(90, [
    tone("sawtooth", 70, 380, 0.34, 0.08, { attack: 0.1, detune: [-10, 10], filter: { type: "lowpass", from: 300, to: 1800, q: 2 } }), air("bandpass", 300, 1500, 1.6, 0.3, 0.05, { attack: 0.12 })]),
  DEFLECT: cue(45, [
    tone("sine", 1480, 1440, 0.2, 0.06, { hall: 0.4, ring: { ratio: 2.76, depth: 1800, decay: 0.1 } }), air("highpass", 5200, 6400, 0.7, 0.03, 0.05), tone("sine", 2960, 2600, 0.1, 0.024)], 120),
  HEAVY: cue(70, [tone("sine", 130, 30, 0.42, 0.3, { hall: 0.2 }), air("lowpass", 900, 90, 0.9, 0.3, 0.17, { hall: 0.3 }), tone("triangle", 260, 60, 0.1, 0.06)], 80, 0.8),
  CRIT: cue(60, [
    tone("sine", 1760, 1740, 0.13, 0.046, { hall: 0.25, ring: { ratio: 1.5, depth: 900, decay: 0.05 } }), tone("sine", 240, 80, 0.1, 0.09), air("highpass", 7000, 7000, 0.7, 0.03, 0.035)], 100, 0.8),
  BOSS_ARRIVAL: cue(400, [
    tone("sawtooth", 55, 52, 1.9, 0.15, { attack: 0.06, detune: [-12, 0, 12], hall: 0.4, filter: { type: "lowpass", from: 900, to: 140, q: 2 } }),
    tone("sine", 41, 36, 2, 0.26, { attack: 0.03 }), air("lowpass", 500, 80, 0.8, 1.4, 0.1, { hall: 0.7 }),
    bell(987.77, 0.5, 0.034, 0), bell(739.99, 0.5, 0.034, 0.4), bell(987.77, 0.7, 0.034, 0.8)], 0, 0.74),
  BOSS_PHASE: cue(300, [
    tone("sawtooth", 80, 1100, 0.7, 0.05, { attack: 0.5, detune: [-14, 14], filter: { type: "lowpass", from: 300, to: 5000, q: 3 } }), air("bandpass", 200, 5000, 1.8, 0.7, 0.12, { attack: 0.55 }),
    tone("sine", 110, 28, 0.8, 0.3, { at: 0.7, hall: 0.4 }), air("lowpass", 1800, 80, 0.9, 0.6, 0.18, { at: 0.7, hall: 0.6 })]),
  BOSS_CHARGE: cue(120, [
    tone("sawtooth", 160, 880, 0.45, 0.06, { attack: 0.14, detune: [-9, 9], filter: { type: "lowpass", from: 500, to: 4000, q: 2 } }), air("bandpass", 600, 2800, 1.6, 0.42, 0.045, { attack: 0.16 })], 0, 1.3),
  BOSS_SHARDS: cue(70, [
    tone("triangle", 900, 2200, 0.18, 0.045, { hall: 0.3 }), air("highpass", 3000, 8000, 0.8, 0.16, 0.05), tone("sine", 2100, 2060, 0.18, 0.026, { hall: 0.5, ring: { ratio: 2.2, depth: 1500, decay: 0.08 } })], 140),
  BOSS_PULSE: cue(150, [
    tone("sine", 130, 32, 0.75, 0.3, { hall: 0.3 }), tone("sawtooth", 120, 45, 0.6, 0.09, { filter: { type: "lowpass", from: 900, to: 60, q: 6 } }), air("lowpass", 700, 60, 1, 0.5, 0.12, { hall: 0.5 })], 0, 0.85),
  OVERDRIVE: cue(200, [
    tone("sawtooth", 220, 222, 0.5, 0.05, { detune: [-9, 9], hall: 0.3, filter: { type: "lowpass", from: 600, to: 5000 } }),
    tone("sawtooth", 329.63, 332, 0.5, 0.045, { at: 0.055, detune: [-9, 9], hall: 0.3, filter: { type: "lowpass", from: 700, to: 5400 } }),
    tone("sawtooth", 440, 446, 0.6, 0.045, { at: 0.11, detune: [-9, 9], hall: 0.4, filter: { type: "lowpass", from: 800, to: 6000 } }),
    tone("sine", 95, 42, 0.5, 0.24), air("highpass", 3000, 7000, 0.8, 0.4, 0.03, { attack: 0.12 })]),
  DASH: cue(80, [
    air("bandpass", 500, 4200, 1.4, 0.24, 0.17, { attack: 0.03, hall: 0.2 }), tone("sine", 880, 180, 0.18, 0.045), tone("sine", 95, 46, 0.16, 0.13)]),
  CONVERGE: cue(120, [
    tone("sine", 220, 880, 0.4, 0.045, { attack: 0.24, detune: [-10, 10], hall: 0.4 }), air("bandpass", 400, 3000, 2, 0.4, 0.06, { attack: 0.3 })]),
  CONVERGENCE_FIRE: cue(120, [
    tone("sawtooth", 1500, 80, 0.4, 0.07, { detune: [-16, 16], hall: 0.4, filter: { type: "lowpass", from: 6000, to: 300 } }), tone("sine", 140, 34, 0.55, 0.28, { hall: 0.3 }),
    air("highpass", 2400, 900, 0.7, 0.3, 0.09, { hall: 0.4 })], 0, 0.85),
} as const satisfies Record<string, SoundRecipe>;
export type SoundId = keyof typeof SOUNDS;

/** Pickups in a row climb a pentatonic ladder and start over when the row breaks. */
const LADDER = [0, 200, 400, 700, 900, 1200, 1400, 1600] as const;
export const LADDER_GAP_MS = 900;
export const climbLadder = (step: number): number => LADDER[Math.max(0, Math.min(LADDER.length - 1, step))];

/** A chord of bells over any root: how two or three energies answer each other. */
export const chordOf = (root: number, ratios: readonly number[], stepSeconds: number, decay: number, gain: number): SoundRecipe => ({
  gapMs: 60,
  layers: [...ratios.map((ratio, index) => bell(root * ratio, decay, gain * (index === 0 ? 1 : 0.72), index * stepSeconds, 0.6)),
    tone("sine", root / 2, root / 2, decay * 0.8, gain * 0.9, { attack: 0.008 })],
});

/** When the last layer is over, in seconds. */
export const lengthOf = (recipe: SoundRecipe): number =>
  Math.max(...recipe.layers.map((layer) => (layer.at ?? 0) + (layer.attack ?? 0) + layer.decay));
