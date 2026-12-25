import { lengthOf, type SoundLayer, type SoundRecipe } from "./soundRecipes";

/**
 * ES-20E — where every sound of the game meets before leaving the device.
 *
 * Effects are glued together, share one hall and pass through a limiter with
 * the music, so twenty explosions at once get dense instead of breaking up.
 * The noise is made once: a kill used to fill a new buffer every time.
 */
export interface SoundStage {
  readonly ctx: BaseAudioContext;
  /** Close, dry sound. */
  readonly near: GainNode;
  /** What reaches the hall. */
  readonly far: GainNode;
  /** The orchestra comes in here, past the glue of the effects. */
  readonly music: GainNode;
  readonly noise: AudioBuffer;
  voices: number;
  readonly last: Map<SoundRecipe, number>;
}
export interface PlayOptions {
  /** -1 left, 1 right. */
  pan?: number;
  cents?: number;
  gain?: number;
  at?: number;
}

const HALL_SECONDS = 1.5;
/** Beyond this many sounds at once a new one adds nothing but work. */
export const MAX_VOICES = 26;

const whiteNoise = (ctx: BaseAudioContext, seconds: number): AudioBuffer => {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const grains = buffer.getChannelData(0);
  for (let index = 0; index < grains.length; index += 1) grains[index] = Math.random() * 2 - 1;
  return buffer;
};

export const createSoundStage = (ctx: BaseAudioContext, lite: boolean): SoundStage => {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -5;
  limiter.knee.value = 4;
  limiter.ratio.value = 14;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.14;
  limiter.connect(ctx.destination);

  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -17;
  glue.knee.value = 12;
  glue.ratio.value = 3;
  glue.attack.value = 0.004;
  glue.release.value = 0.16;
  glue.connect(limiter);

  const near = ctx.createGain();
  near.gain.value = 0.82;
  near.connect(glue);
  const far = ctx.createGain();
  far.gain.value = 0.5;
  const music = ctx.createGain();
  music.connect(limiter);

  if (lite) {
    // Weak devices hear one soft echo instead of a hall.
    const echo = ctx.createDelay(0.5);
    echo.delayTime.value = 0.19;
    const back = ctx.createGain();
    back.gain.value = 0.28;
    far.connect(echo);
    echo.connect(back);
    back.connect(echo);
    echo.connect(glue);
  } else {
    const hall = ctx.createConvolver();
    const length = Math.floor(ctx.sampleRate * HALL_SECONDS);
    const response = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = response.getChannelData(channel);
      let soft = 0;
      for (let index = 0; index < length; index += 1) {
        const t = index / length;
        soft += ((Math.random() * 2 - 1) - soft) * (0.6 - 0.48 * t);
        data[index] = soft * (1 - t) ** 3 * Math.min(1, index / 260);
      }
    }
    hall.buffer = response;
    far.connect(hall);
    hall.connect(glue);
  }
  return { ctx, near, far, music, noise: whiteNoise(ctx, 2), voices: 0, last: new Map() };
};

const playLayer = (stage: SoundStage, layer: SoundLayer, output: AudioNode, at: number, pitch: number, gain: number): AudioScheduledSourceNode => {
  const { ctx } = stage;
  const start = at + (layer.at ?? 0);
  const attack = Math.max(0.0015, layer.attack ?? 0);
  const end = start + attack + layer.decay;
  const envelope = ctx.createGain();
  const peak = Math.max(0.0002, layer.gain * gain);
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(peak, start + attack);
  // Down to where the ear loses it, and then really to nothing: no click at the end.
  envelope.gain.exponentialRampToValueAtTime(peak * 0.008, end);
  envelope.gain.linearRampToValueAtTime(0, end + 0.012);

  let entry: AudioNode = envelope;
  if (layer.filter) {
    const filter = ctx.createBiquadFilter();
    filter.type = layer.filter.type;
    filter.Q.value = layer.filter.q ?? 0.7;
    filter.frequency.setValueAtTime(layer.filter.from * pitch, start);
    if (layer.filter.to) filter.frequency.exponentialRampToValueAtTime(layer.filter.to * pitch, end);
    filter.connect(envelope);
    entry = filter;
  }
  envelope.connect(output);
  if (layer.hall) {
    const send = ctx.createGain();
    send.gain.value = layer.hall;
    envelope.connect(send);
    send.connect(stage.far);
  }

  if (layer.wave === "noise") {
    const source = ctx.createBufferSource();
    source.buffer = stage.noise;
    source.loop = true;
    source.connect(entry);
    source.start(start, (start * 0.731) % 1.7);
    source.stop(end + 0.03);
    return source;
  }
  let shake: GainNode | null = null;
  if (layer.ring) {
    const modulator = ctx.createOscillator();
    modulator.frequency.value = (layer.from ?? 440) * pitch * layer.ring.ratio;
    shake = ctx.createGain();
    shake.gain.setValueAtTime(layer.ring.depth * pitch, start);
    shake.gain.exponentialRampToValueAtTime(1, start + layer.ring.decay);
    modulator.connect(shake);
    modulator.start(start);
    modulator.stop(end + 0.03);
  }
  const cents = layer.detune ?? [0];
  let last!: OscillatorNode;
  for (const detune of cents) {
    const voice = ctx.createOscillator();
    voice.type = layer.wave;
    voice.detune.value = detune;
    voice.frequency.setValueAtTime((layer.from ?? 440) * pitch, start);
    if (layer.to && layer.to !== layer.from) voice.frequency.exponentialRampToValueAtTime(layer.to * pitch, end);
    shake?.connect(voice.frequency);
    voice.connect(entry);
    voice.start(start);
    voice.stop(end + 0.03);
    last = voice;
  }
  return last;
};

/** Returns false when the sound was dropped: too soon after itself, or too many at once. */
export const playRecipe = (stage: SoundStage, recipe: SoundRecipe, options: PlayOptions = {}): boolean => {
  const { ctx } = stage;
  const at = options.at ?? ctx.currentTime;
  const before = stage.last.get(recipe);
  if (before !== undefined && at >= before && (at - before) * 1000 < recipe.gapMs) return false;
  const important = recipe.gapMs >= 90;
  if (stage.voices >= MAX_VOICES && !important) return false;
  stage.last.set(recipe, at);

  const cents = (options.cents ?? 0) + (recipe.vary ? (Math.random() * 2 - 1) * recipe.vary : 0);
  const pitch = 2 ** (cents / 1200);
  // A crowd of small sounds steps back so that no single one shouts.
  const gain = (options.gain ?? 1) * (recipe.trim ?? 1) * (important ? 1 : 1 / Math.sqrt(1 + stage.voices * 0.24));
  let output: AudioNode = stage.near;
  if (options.pan && typeof ctx.createStereoPanner === "function") {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.85, Math.min(0.85, options.pan));
    panner.connect(stage.near);
    output = panner;
  }
  stage.voices += 1;
  let latest: AudioScheduledSourceNode | null = null, over = -1;
  for (const layer of recipe.layers) {
    const source = playLayer(stage, layer, output, at, pitch, gain);
    const end = (layer.at ?? 0) + (layer.attack ?? 0) + layer.decay;
    if (end > over) { over = end; latest = source; }
  }
  if (latest) latest.onended = () => {
    stage.voices = Math.max(0, stage.voices - 1);
    if (output !== stage.near) output.disconnect();
  };
  return true;
};

/** Seconds of a sound, tail included. */
export const soundingTime = (recipe: SoundRecipe): number => lengthOf(recipe) + HALL_SECONDS;
