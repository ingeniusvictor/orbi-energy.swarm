import {
  composeStep, STEPS_PER_BAR, stepSeconds, type Ensemble, type Instrument, type NoteEvent,
  type ScoreIntensity, type ScoreWorld,
} from "./swarmScore";

/**
 * ES-14E — plays swarmScore with Web Audio. Notes are scheduled ahead of time
 * on the audio clock, so a slow frame never makes the music stumble. World and
 * intensity change on the next bar; the ensemble changes on the next note.
 */
const LOOKAHEAD_SECONDS = 0.22;
const TICK_MS = 60;
const MUSIC_GAIN = 0.42;

export interface Orchestra {
  setScene(world: ScoreWorld, intensity: ScoreIntensity): void;
  setEnsemble(ensemble: Ensemble): void;
  /** Seconds until the next beat that will be heard, for whoever fights to it. */
  nextBeat(): number | null;
  /** Ducks under warnings; 1 is full level. */
  setLevel(level: number): void;
  stop(fadeSeconds?: number): void;
}

/** Per-block automation: per-sample filter sweeps cost several times more. */
const cheap = (parameter: AudioParam): void => {
  try { parameter.automationRate = "k-rate"; } catch { /* fixed by the browser */ }
};

const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

interface Bus {
  ctx: BaseAudioContext;
  dry: GainNode;
  space: GainNode;
  master: GainNode;
  noise: AudioBuffer;
}

const createBus = (ctx: BaseAudioContext, destination: AudioNode, lite: boolean): Bus => {
  // Voices -> mix -> glue -> master: ducking never changes the balance.
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(destination);
  const mix = ctx.createGain();
  mix.gain.value = 0.55;
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -20;
  glue.knee.value = 14;
  glue.ratio.value = 3.2;
  glue.attack.value = 0.008;
  glue.release.value = 0.2;
  mix.connect(glue);
  glue.connect(master);
  const dry = ctx.createGain();
  dry.connect(mix);
  const space = ctx.createGain();
  space.gain.value = 0.55;

  const seconds = 1.9;
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const grains = noise.getChannelData(0);
  for (let index = 0; index < grains.length; index += 1) grains[index] = Math.random() * 2 - 1;
  if (lite) {
    // Weak devices get two echoes instead of a convolution.
    const delay = ctx.createDelay(0.6);
    delay.delayTime.value = 0.27;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.32;
    space.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(mix);
  } else {
    const hall = ctx.createConvolver();
    const length = Math.floor(ctx.sampleRate * seconds);
    const response = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = response.getChannelData(channel);
      let soft = 0;
      for (let index = 0; index < length; index += 1) {
        const t = index / length;
        // The tail loses its highs as it fades, like a real room.
        soft += ((Math.random() * 2 - 1) - soft) * (0.75 - 0.6 * t);
        data[index] = soft * (1 - t) ** 2.6;
      }
    }
    hall.buffer = response;
    space.connect(hall);
    hall.connect(mix);
  }
  return { ctx, dry, space, master, noise };
};

interface VoiceShape {
  wave: OscillatorType;
  /** Extra oscillators, in cents, around the note. */
  detune: readonly number[];
  attack: number;
  release: number;
  cutoff: number;
  /** Cutoff at the end of the note, for plucked sounds. */
  close?: number;
  resonance?: number;
  gain: number;
  space: number;
}

const VOICES: Partial<Record<Instrument, VoiceShape>> = {
  PAD: { wave: "sawtooth", detune: [-9, 8], attack: 0.5, release: 0.9, cutoff: 780, gain: 0.062, space: 0.8 },
  ARP: { wave: "square", detune: [0], attack: 0.004, release: 0.09, cutoff: 2600, close: 700, gain: 0.052, space: 0.35 },
  BREATH: { wave: "sine", detune: [0, 4], attack: 0.09, release: 0.35, cutoff: 3200, gain: 0.085, space: 0.75 },
  STAB: { wave: "sawtooth", detune: [-7, 7], attack: 0.004, release: 0.12, cutoff: 2200, close: 380, resonance: 5, gain: 0.05, space: 0.3 },
  SUB: { wave: "sine", detune: [0], attack: 0.012, release: 0.14, cutoff: 420, gain: 0.17, space: 0 },
  PULSE: { wave: "sawtooth", detune: [0], attack: 0.005, release: 0.07, cutoff: 620, close: 190, resonance: 4, gain: 0.17, space: 0 },
  GLITCH: { wave: "square", detune: [0], attack: 0.002, release: 0.04, cutoff: 5200, close: 1800, gain: 0.034, space: 0.6 },
  CHOIR: { wave: "sawtooth", detune: [-11, 0, 12], attack: 0.11, release: 0.4, cutoff: 1500, resonance: 1.4, gain: 0.06, space: 0.9 },
  BRASS: { wave: "sawtooth", detune: [-6, 6], attack: 0.05, release: 0.22, cutoff: 700, resonance: 2.4, gain: 0.12, space: 0.3 },
  LEAD: { wave: "triangle", detune: [0, 6], attack: 0.015, release: 0.24, cutoff: 3400, gain: 0.1, space: 0.6 },
};

const route = (bus: Bus, source: AudioNode, pan: number, space: number): void => {
  let output = source;
  if (pan !== 0 && typeof bus.ctx.createStereoPanner === "function") {
    const panner = bus.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(panner);
    output = panner;
  }
  output.connect(bus.dry);
  if (space > 0) {
    const send = bus.ctx.createGain();
    send.gain.value = space;
    output.connect(send);
    send.connect(bus.space);
  }
};

const playTone = (bus: Bus, note: NoteEvent, shape: VoiceShape, at: number, seconds: number): void => {
  const { ctx } = bus;
  const end = at + Math.max(shape.attack + 0.02, seconds);
  const stop = end + shape.release;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  for (const p of [filter.frequency, filter.Q, filter.gain, filter.detune]) cheap(p);
  filter.Q.value = shape.resonance ?? 0.7;
  filter.frequency.setValueAtTime(shape.cutoff, at);
  if (shape.close) filter.frequency.exponentialRampToValueAtTime(shape.close, end);
  const envelope = ctx.createGain();
  const peak = shape.gain * note.velocity;
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.linearRampToValueAtTime(peak, at + shape.attack);
  envelope.gain.setValueAtTime(peak, Math.max(at + shape.attack, end - 0.01));
  envelope.gain.exponentialRampToValueAtTime(0.0001, stop);
  for (const cents of shape.detune) {
    const oscillator = ctx.createOscillator();
    oscillator.type = shape.wave;
    cheap(oscillator.frequency);
    cheap(oscillator.detune);
    oscillator.frequency.value = midiToHz(note.midi);
    oscillator.detune.value = cents;
    oscillator.connect(filter);
    oscillator.start(at);
    oscillator.stop(stop + 0.02);
  }
  filter.connect(envelope);
  route(bus, envelope, note.pan, shape.space);
};

const playBell = (bus: Bus, note: NoteEvent, at: number): void => {
  const { ctx } = bus;
  const carrier = ctx.createOscillator();
  const modulator = ctx.createOscillator();
  const depth = ctx.createGain();
  const envelope = ctx.createGain();
  const hz = midiToHz(note.midi);
  carrier.frequency.value = hz;
  modulator.frequency.value = hz * 2.76;
  depth.gain.setValueAtTime(hz * 1.7, at);
  depth.gain.exponentialRampToValueAtTime(hz * 0.02, at + 0.7);
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.linearRampToValueAtTime(0.085 * note.velocity, at + 0.004);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + 1.5);
  modulator.connect(depth);
  depth.connect(carrier.frequency);
  carrier.connect(envelope);
  for (const node of [carrier, modulator]) { node.start(at); node.stop(at + 1.55); }
  route(bus, envelope, note.pan, 0.8);
};

const playDrum = (bus: Bus, note: NoteEvent, at: number): void => {
  const { ctx } = bus;
  const envelope = ctx.createGain();
  if (note.instrument === "KICK" || note.instrument === "BOOM") {
    const deep = note.instrument === "BOOM";
    const length = deep ? 0.55 : 0.24;
    const body = ctx.createOscillator();
    body.frequency.setValueAtTime(deep ? 105 : 140, at);
    body.frequency.exponentialRampToValueAtTime(deep ? 36 : 46, at + (deep ? 0.16 : 0.09));
    envelope.gain.setValueAtTime((deep ? 0.34 : 0.42) * note.velocity, at);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
    body.connect(envelope);
    body.start(at);
    body.stop(at + length + 0.02);
    route(bus, envelope, note.pan, deep ? 0.25 : 0);
    return;
  }
  const snare = note.instrument === "SNARE";
  const length = snare ? 0.17 : 0.05;
  const source = ctx.createBufferSource();
  source.buffer = bus.noise;
  const filter = ctx.createBiquadFilter();
  filter.type = snare ? "bandpass" : "highpass";
  for (const p of [filter.frequency, filter.Q, filter.gain, filter.detune]) cheap(p);
  filter.frequency.value = snare ? 1900 : 7800;
  filter.Q.value = snare ? 0.6 : 0.8;
  envelope.gain.setValueAtTime((snare ? 0.26 : 0.075) * note.velocity, at);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter);
  filter.connect(envelope);
  source.start(at, (note.midi * 0.013 + at * 0.37) % 0.7, length + 0.02);
  if (snare) {
    const tone = ctx.createOscillator();
    const toneGain = ctx.createGain();
    tone.type = "triangle";
    tone.frequency.setValueAtTime(230, at);
    tone.frequency.exponentialRampToValueAtTime(150, at + 0.08);
    toneGain.gain.setValueAtTime(0.13 * note.velocity, at);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
    tone.connect(toneGain);
    toneGain.connect(bus.dry);
    tone.start(at);
    tone.stop(at + 0.13);
  }
  route(bus, envelope, note.pan, snare ? 0.3 : 0.08);
};

const perform = (bus: Bus, note: NoteEvent, at: number, step: number): void => {
  const shape = VOICES[note.instrument];
  if (shape) playTone(bus, note, shape, at, note.steps * step);
  else if (note.instrument === "BELL") playBell(bus, note, at);
  else playDrum(bus, note, at);
};

/** Schedules a whole passage at once. Used offline to measure the mix. */
export const renderPassage = (
  ctx: BaseAudioContext, world: ScoreWorld, intensity: ScoreIntensity,
  ensemble: Ensemble, fromStep: number, steps: number,
): void => {
  const bus = createBus(ctx, ctx.destination, false);
  bus.master.gain.value = MUSIC_GAIN;
  const step = stepSeconds(world, intensity);
  for (let index = 0; index < steps; index += 1) {
    for (const note of composeStep(world, intensity, ensemble, fromStep + index)) {
      perform(bus, note, 0.05 + index * step, step);
    }
  }
};

export const createOrchestra = (
  ctx: AudioContext, world: ScoreWorld, intensity: ScoreIntensity,
  ensemble: Ensemble, lite: boolean, destination: AudioNode = ctx.destination,
): Orchestra => {
  const bus = createBus(ctx, destination, lite);
  bus.master.gain.setTargetAtTime(MUSIC_GAIN, ctx.currentTime, 0.35);
  let scene = { world, intensity };
  let pending: typeof scene | null = null;
  let voices = ensemble;
  let step = 0;
  let nextAt = ctx.currentTime + 0.08;
  let timer: ReturnType<typeof setInterval> | null = null;

  const schedule = () => {
    // After a suspended tab the clock jumped: start again from now, silently.
    if (nextAt < ctx.currentTime - 0.3) nextAt = ctx.currentTime + 0.05;
    while (nextAt < ctx.currentTime + LOOKAHEAD_SECONDS) {
      if (pending && step % STEPS_PER_BAR === 0) {
        if (pending.world !== scene.world) step = 0;
        scene = pending;
        pending = null;
      }
      const seconds = stepSeconds(scene.world, scene.intensity);
      for (const note of composeStep(scene.world, scene.intensity, voices, step)) {
        perform(bus, note, nextAt, seconds);
      }
      nextAt += seconds;
      step += 1;
    }
  };
  schedule();
  timer = setInterval(schedule, TICK_MS);

  return {
    setScene(nextWorld, nextIntensity) {
      pending = nextWorld === scene.world && nextIntensity === scene.intensity
        ? null : { world: nextWorld, intensity: nextIntensity };
    },
    setEnsemble(next) { voices = next; },
    nextBeat() {
      if (ctx.state !== "running") return null;
      // Notes are written ahead: walk back from the next one to the first beat still to be heard.
      const seconds = stepSeconds(scene.world, scene.intensity), beat = seconds * 4;
      return (((nextAt + ((4 - step % 4) % 4) * seconds - ctx.currentTime) % beat) + beat) % beat;
    },
    setLevel(level) {
      bus.master.gain.setTargetAtTime(MUSIC_GAIN * Math.max(0, Math.min(1, level)), ctx.currentTime, 0.12);
    },
    stop(fadeSeconds = 0.35) {
      if (timer) clearInterval(timer);
      timer = null;
      bus.master.gain.cancelScheduledValues(ctx.currentTime);
      bus.master.gain.setTargetAtTime(0, ctx.currentTime, fadeSeconds / 3);
      setTimeout(() => bus.master.disconnect(), fadeSeconds * 1000 + 200);
    },
  };
};
