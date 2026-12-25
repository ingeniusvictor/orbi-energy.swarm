/**
 * ES-14B — short-lived rings for moments that must read at a glance:
 * reactions, repel pulses, perfect shifts and big kills. Presentation only,
 * hard-capped, one stroke each and no shadowBlur.
 */
export interface Shockwave {
  x: number;
  y: number;
  color: string;
  maxRadius: number;
  ageMs: number;
  lifeMs: number;
  width: number;
}

export const MAX_SHOCKWAVES = 20;

export const pushShockwave = (
  waves: Shockwave[], x: number, y: number, color: string,
  maxRadius: number, lifeMs = 420, width = 5,
): void => {
  if (waves.length >= MAX_SHOCKWAVES) waves.shift();
  waves.push({ x, y, color, maxRadius, ageMs: 0, lifeMs, width });
};

export const stepShockwaves = (waves: Shockwave[], deltaMs: number): void => {
  let kept = 0;
  for (const wave of waves) {
    wave.ageMs += deltaMs;
    if (wave.ageMs < wave.lifeMs) waves[kept++] = wave;
  }
  waves.length = kept;
};

const WAVE_CELL = 192;
/** How far into its picture the front of the wave stands. */
const WAVE_FRONT = 0.9;
const waveSprites = new Map<string, HTMLCanvasElement>();

/** One wave of light in one colour, painted once: a bright front that dissolves inwards. */
const waveSprite = (color: string): HTMLCanvasElement | null => {
  const known = waveSprites.get(color);
  if (known) return known;
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = WAVE_CELL;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const half = WAVE_CELL / 2;
  const ring = (stops: readonly (readonly [number, number])[], tone: string) => {
    const light = ctx.createRadialGradient(half, half, 0, half, half, half);
    for (const [at, strength] of stops) light.addColorStop(at, `rgba(0,0,0,${strength})`);
    ctx.globalCompositeOperation = "source-over";
    const layer = document.createElement("canvas");
    layer.width = layer.height = WAVE_CELL;
    const paint = layer.getContext("2d")!;
    paint.fillStyle = tone;
    paint.fillRect(0, 0, WAVE_CELL, WAVE_CELL);
    paint.globalCompositeOperation = "destination-in";
    paint.fillStyle = light;
    paint.fillRect(0, 0, WAVE_CELL, WAVE_CELL);
    ctx.drawImage(layer, 0, 0);
  };
  ring([[0, 0.05], [0.5, 0.07], [0.78, 0.24], [0.87, 0.7], [WAVE_FRONT, 0.95], [0.94, 0.4], [1, 0]], color);
  ring([[0.85, 0], [WAVE_FRONT, 0.85], [0.93, 0]], "#ffffff");
  if (waveSprites.size >= 40) waveSprites.clear();
  waveSprites.set(color, canvas);
  return canvas;
};

export const drawShockwaves = (
  ctx: CanvasRenderingContext2D, waves: readonly Shockwave[],
): void => {
  if (waves.length === 0) return;
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = "lighter";
  for (const wave of waves) {
    const t = wave.ageMs / wave.lifeMs;
    const eased = 1 - (1 - t) * (1 - t) * (1 - t);
    const radius = Math.max(1, wave.maxRadius * eased);
    const sprite = waveSprite(wave.color);
    if (sprite) {
      const reach = radius / WAVE_FRONT;
      // The wider the wave, the thinner its light.
      ctx.globalAlpha = (1 - t) * Math.min(1, 0.5 + wave.width * 0.07) * Math.min(1, 150 / radius);
      ctx.drawImage(sprite, wave.x - reach, wave.y - reach, reach * 2, reach * 2);
      continue;
    }
    ctx.globalAlpha = (1 - t) * 0.9;
    ctx.strokeStyle = wave.color;
    ctx.lineWidth = Math.max(0.6, wave.width * (1 - t));
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
};

/**
 * Elemental charge around ENERGY. The meter existed since the prototype but
 * was never shown; now it fills with crystals and burns down in Overload.
 */
export const drawOverloadMeter = (
  ctx: CanvasRenderingContext2D, x: number, y: number,
  chargeRatio: number, overloadRatio: number, timeMs: number,
): void => {
  const active = overloadRatio > 0;
  const ratio = Math.max(0, Math.min(1, active ? overloadRatio : chargeRatio));
  if (ratio <= 0.01) return;
  const radius = 27;
  const start = -Math.PI / 2;
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.lineCap = "round";
  ctx.lineWidth = active ? 2.6 : 1.5;
  ctx.globalAlpha = active ? 0.75 + Math.sin(timeMs * 0.018) * 0.2 : 0.5;
  ctx.strokeStyle = active ? "#a5f3fc" : "#22d3ee";
  ctx.beginPath();
  ctx.arc(x, y, radius, start, start + Math.PI * 2 * ratio);
  ctx.stroke();
  ctx.restore();
};
