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
    ctx.globalAlpha = (1 - t) * 0.16;
    ctx.fillStyle = wave.color;
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = (1 - t) * 0.9;
    ctx.strokeStyle = wave.color;
    ctx.lineWidth = Math.max(0.6, wave.width * (1 - t));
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
