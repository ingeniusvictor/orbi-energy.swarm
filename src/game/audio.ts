import {
  extendTacticalPriorityWindow,
  getAudioMixMultiplier,
  type AudioMixLane,
} from "./audioMixPolicy";
import { chordOf, climbLadder, LADDER_GAP_MS, SHOTS, SOUNDS, type SoundRecipe } from "./soundRecipes";
import { createSoundStage, playRecipe, type PlayOptions, type SoundStage } from "./soundStage";
import { createOrchestra, type Orchestra } from "./swarmOrchestra";
import type { Ensemble, ScoreIntensity, ScoreWorld } from "./swarmScore";
import type { OrbiEnergyId } from "./types";

// Procedural Audio Engine for ORBI ENERGY SWARM: no audio files. What each
// moment sounds like is in soundRecipes.ts; soundStage.ts plays and mixes it.

let audioCtx: AudioContext | null = null;
let isMuted = false;
let musicEnabled = true;
let soundEffectsEnabled = true;
let tacticalPriorityUntil = 0;
let liteMusic = false;

const isTacticalPriorityActive = (
  ctx: AudioContext,
) => ctx.currentTime < tacticalPriorityUntil;

const beginTacticalPriority = (
  ctx: AudioContext,
  durationSeconds: number,
) => {
  tacticalPriorityUntil =
    extendTacticalPriorityWindow(
      ctx.currentTime,
      tacticalPriorityUntil,
      durationSeconds,
    );
};

const laneGain = (
  ctx: AudioContext,
  value: number,
  lane: AudioMixLane,
) =>
  value *
  getAudioMixMultiplier(
    lane,
    isTacticalPriorityActive(ctx),
  );

// Safe init function that resumes context upon user gesture
export const initAudio = (): AudioContext | null => {
  if (isMuted) return null;
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch (e) {
      console.warn("Web Audio API is not supported in this environment:", e);
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
};

export const setMuteState = (muted: boolean) => {
  isMuted = muted;
  localStorage.setItem("orbi_audio_muted", String(muted));
  
  if (muted) {
    if (audioCtx) {
      audioCtx.suspend();
    }
    stopBgm();
  } else {
    if (audioCtx) {
      audioCtx.resume();
    }
    // Session owner restarts BGM in the correct gameplay phase, never in menus.
  }
};

export const getMuteState = (): boolean => {
  return isMuted;
};

/** Independent BGM and SFX lanes. Persisted in GameStats by the React owner. */
export const setMusicEnabled = (enabled:boolean):void => {
  musicEnabled=enabled;
  if(!enabled) stopBgm();
};
export const setSoundEffectsEnabled = (enabled:boolean):void => {
  soundEffectsEnabled=enabled;
};
export const getMusicEnabled = ():boolean => musicEnabled;
export const getSoundEffectsEnabled = ():boolean => soundEffectsEnabled;

// --- THE STAGE (ES-20E) ---
let stage: SoundStage | null = null;
const stageOf = (ctx: AudioContext): SoundStage => {
  if (stage?.ctx !== ctx) stage = createSoundStage(ctx, liteMusic);
  return stage;
};

/** One sound, at the level its lane has right now. */
const emit = (ctx: AudioContext, recipe: SoundRecipe, lane: AudioMixLane = "STANDARD", options: PlayOptions = {}): void => {
  playRecipe(stageOf(ctx), recipe, { ...options, gain: laneGain(ctx, options.gain ?? 1, lane) });
};

// --- SOUNDS OF THE GAME ---

// 1. Player/Swarm Shoot Sound: every energy has a voice
export const playShootSound = (energy: OrbiEnergyId = "FOTON", pan = 0) => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SHOTS[energy], "STANDARD", { pan });
};

// 2. Enemy Shoot Sound
export const playEnemyShootSound = (pan = 0) => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.ENEMY_SHOT, "STANDARD", { pan });
};

// 3. Player Took Damage
export const playDamageSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.DAMAGE);
};

// 4. Enemy Exploded
export const playEnemyExplodeSound = (isElite = false, pan = 0) => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, isElite ? SOUNDS.KILL_ELITE : SOUNDS.KILL, "STANDARD", { pan });
};

// 5. Recruit New Swarm Orbi
export const playRecruitSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.RECRUIT);
};

let ladderStep = 0;
let ladderAt = -1e9;
// 6. Gather Crystal / Energy: a row of them climbs a scale
export const playCrystalSound = (isEnergy = false) => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  const now = ctx.currentTime * 1000;
  ladderStep = now - ladderAt < LADDER_GAP_MS ? ladderStep + 1 : 0;
  ladderAt = now;
  emit(ctx, isEnergy ? SOUNDS.ENERGY : SOUNDS.CRYSTAL, "STANDARD", { cents: climbLadder(ladderStep) });
};

// 7. Biome Portal Warp Shift
export const playBiomeChangeSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.WARP);
};

// 8. General Click
export const playClickSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.CLICK);
};

// 9. Pause Sound
export const playPauseSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.PAUSE);
};

// 10. Unpause Sound
export const playUnpauseSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.UNPAUSE);
};

// 11. Game Over
export const playGameOverSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  stopBgm();
  emit(ctx, SOUNDS.GAME_OVER);
};

// 12. Victory
export const playVictorySound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  stopBgm();
  emit(ctx, SOUNDS.VICTORY);
};

// 13. Drone Charge Sound
export const playDroneChargeSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.DRONE_CHARGE);
};

// 14. Disruptor Charge Sound
export const playDisruptorChargeSound = (tacticalPriority = false) => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  if (tacticalPriority) beginTacticalPriority(ctx, 1.0);
  const lane: AudioMixLane = tacticalPriority ? "TACTICAL" : "STANDARD";
  emit(ctx, SOUNDS.DISRUPTOR_CHARGE, lane);
};

// 15. Disruptor Pulse Sound
export const playDisruptorPulseSound = (tacticalPriority = false) => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  if (tacticalPriority) beginTacticalPriority(ctx, 0.4);
  const lane: AudioMixLane = tacticalPriority ? "TACTICAL" : "STANDARD";
  emit(ctx, SOUNDS.DISRUPTOR_PULSE, lane);
};

// 16. Elite Charge Sound
export const playEliteChargeSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.ELITE_CHARGE);
};

// 17. Shield Deflect: struck metal
export const playShieldDeflectSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.DEFLECT);
};

// 18. Heavy Impact Sound
export const playHeavyImpactSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.HEAVY);
};

// 19. Critical Hit
export const playCriticalHitSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.CRIT);
};

// --- BACKGROUND MUSIC: THE SWARM IS THE ORCHESTRA (ES-14E) ---
// Same entry points as before; the score lives in swarmScore.ts and its
// synthesizers in swarmOrchestra.ts. Still generated here, with no audio files.

let orchestra: Orchestra | null = null;
let musicWorld: ScoreWorld = "CAMPAIGN";
let musicEnsemble: Ensemble = {};
let musicDuckTimer: ReturnType<typeof setInterval> | null = null;

export const stopBgm = () => {
  if (musicDuckTimer) clearInterval(musicDuckTimer);
  musicDuckTimer = null;
  orchestra?.stop();
  orchestra = null;
};

export const startBgm = (intensity: ScoreIntensity) => {
  const ctx = initAudio();
  if (!ctx || isMuted || !musicEnabled) return;
  // Already playing: the band changes mood on the next bar, without a cut.
  if (orchestra) {
    orchestra.setScene(musicWorld, intensity);
    return;
  }
  const band = createOrchestra(ctx, musicWorld, intensity, musicEnsemble, liteMusic, stageOf(ctx).music);
  orchestra = band;
  // Boss warnings always win over the music.
  musicDuckTimer = setInterval(() => band.setLevel(laneGain(ctx, 1, "BGM")), 120);
};

export const setMusicWorld = (world: ScoreWorld, intensity: ScoreIntensity): void => {
  if (world === musicWorld) return;
  musicWorld = world;
  orchestra?.setScene(world, intensity);
};

/** Who is in the swarm decides which instruments play. */
export const setMusicEnsemble = (ensemble: Ensemble): void => {
  musicEnsemble = ensemble;
  orchestra?.setEnsemble(ensemble);
};

/** ES-27B: milliseconds to the next beat being heard; null when nothing sounds. */
export const musicBeatInMs = (): number | null => {
  const seconds = orchestra?.nextBeat() ?? null;
  return seconds === null ? null : seconds * 1_000;
};

/** Low quality trades the hall reverb for two echoes. Applies on next start. */
export const setLiteMusic = (lite: boolean): void => {
  // The hall belongs to the stage: the next sound builds the right one.
  if (lite !== liteMusic) stage = null;
  liteMusic = lite;
};

// --- BOSS SPECIAL PROCEDURAL AUDIO LAYERS (PART 2/2) ---

// 20. Boss Arrival Alarm Cue
export const playBossArrivalSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  beginTacticalPriority(ctx, 1.5);
  emit(ctx, SOUNDS.BOSS_ARRIVAL, "TACTICAL");
};

// 21. Boss Phase Transition
export const playBossPhaseTransitionSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  beginTacticalPriority(ctx, 0.8);
  emit(ctx, SOUNDS.BOSS_PHASE, "TACTICAL");
};

// 22. Boss Charge Target Lock Sweeper
export const playBossChargeSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  beginTacticalPriority(ctx, 0.4);
  emit(ctx, SOUNDS.BOSS_CHARGE, "TACTICAL");
};

// 23. Boss Shard Burst
export const playBossShardsSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  beginTacticalPriority(ctx, 0.2);
  emit(ctx, SOUNDS.BOSS_SHARDS, "TACTICAL");
};

// 24. Boss Singularity Pulse
export const playBossPulseSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  beginTacticalPriority(ctx, 0.6);
  emit(ctx, SOUNDS.BOSS_PULSE, "TACTICAL");
};

// ES-13J2D-B: bounded tactical Overdrive activation stinger.
// Called only after a successful explicit activation gesture; never on mount.
export const playOverdriveActivationSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  beginTacticalPriority(ctx, 0.8);
  emit(ctx, SOUNDS.OVERDRIVE, "TACTICAL");
};

/** Short propulsion cue. Independent of the longer Overdrive stinger. */
export const playPropulsionDashSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, SOUNDS.DASH, "TACTICAL");
};

/** UX14-B isolated lightning discharge. Bounded, mix-aware; no persistent voices. */
export const playOrbiConvergenceSound = (phase: "CHARGE" | "FIRE") => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  if (phase === "FIRE") beginTacticalPriority(ctx, .4);
  emit(ctx, phase === "FIRE" ? SOUNDS.CONVERGENCE_FIRE : SOUNDS.CONVERGE, "TACTICAL");
};

const REACTION_ROOT_HZ: Record<string, number> = {
  STEAM: 392, RAIL: 587.33, FIRESTORM: 293.66, FUEL_CELL: 523.25,
  FISSION: 246.94, ELECTROLYSIS: 493.88, PRISM: 659.25, COLLAPSE: 220,
  TEMPEST: 440, METEOR: 261.63, SONIC: 698.46, SUPERCONDUCTOR: 554.37,
};

const reactionChords = new Map<string, SoundRecipe>();
const chordFor = (key: string, root: number, ratios: readonly number[], step: number, decay: number, gain: number): SoundRecipe => {
  let recipe = reactionChords.get(key);
  if (!recipe) reactionChords.set(key, recipe = chordOf(root, ratios, step, decay, gain));
  return recipe;
};

/** ES-14B — each energy reaction answers with its own two-note interval. */
export const playEnergyReactionSound = (id: string) => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, chordFor(id, REACTION_ROOT_HZ[id] ?? 440, [1, 1.5], 0.045, 0.34, 0.055));
};

/** ES-19B — the pair's interval, an octave lower, closed into a full chord by the third. */
export const playThirdElementSound = (from: string) => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, chordFor(`third:${from}`, (REACTION_ROOT_HZ[from] ?? 440) / 2, [1, 1.5, 2, 2.5], 0.06, 0.8, 0.07));
};

/** ES-14B — rising chord for Elemental Overload, distinct from Overdrive. */
export const playEnergyOverloadSound = () => {
  const ctx = initAudio();
  if (!ctx || isMuted || !soundEffectsEnabled) return;
  emit(ctx, chordFor("overload", 261.63, [1, 1.5, 2, 3], 0.07, 0.75, 0.07));
};
