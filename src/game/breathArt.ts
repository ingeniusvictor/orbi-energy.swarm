import { BREATH_MS, type BreathState } from "./breath";

/** Time bends around ENERGY: the edges of space darken and slow waves leave it. */
export const drawBreath = (
  ctx: CanvasRenderingContext2D, state: BreathState, player: { x: number; y: number },
  view: { left: number; top: number; right: number; bottom: number }, lite: boolean,
): void => {
  if (state.remainingMs <= 0) return;
  const age = BREATH_MS - state.remainingMs;
  const force = Math.min(1, age / 160, state.remainingMs / 360);
  const reach = Math.hypot(view.right - view.left, view.bottom - view.top) * 0.62;
  ctx.save();
  const lens = ctx.createRadialGradient(player.x, player.y, 90, player.x, player.y, reach);
  lens.addColorStop(0, "rgba(120,150,255,0)");
  lens.addColorStop(0.45, `rgba(52,58,170,${(0.2 * force).toFixed(3)})`);
  lens.addColorStop(1, `rgba(8,6,44,${(0.68 * force).toFixed(3)})`);
  ctx.fillStyle = lens;
  ctx.fillRect(view.left - 40, view.top - 40, view.right - view.left + 80, view.bottom - view.top + 80);
  ctx.strokeStyle = "#c7d2fe";
  for (let wave = 0; wave < (lite ? 2 : 4); wave += 1) {
    const phase = (age / BREATH_MS * 1.6 + wave / 4) % 1;
    ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.4 * force;
    ctx.lineWidth = 1 + 7 * (1 - phase);
    ctx.beginPath();
    ctx.arc(player.x, player.y, 70 + phase * 330, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.95 * force;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#e0e7ff";
  ctx.beginPath();
  ctx.arc(player.x, player.y, 104, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.remainingMs / BREATH_MS);
  ctx.stroke();
  ctx.restore();
};
