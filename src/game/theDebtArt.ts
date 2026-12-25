import { drawEnemiesList } from "./EnergySwarmCanvas";
import { drawGlow } from "./forgedArt";
import { ALLY_MS, FORGIVE_MS, KIN_FREE_MS, KIN_MS, KIN_REACH, PLEA_MS, PLEA_REACH, type Debt } from "./theDebt";
import type { Enemy } from "./types";

/** ES-26C — a white light that lowers its weapons, a small one in the dark, and whoever pays what it owes. */
interface Point { x: number; y: number }
interface View { left: number; top: number; right: number; bottom: number }
const TURN = Math.PI * 2, PEACE = "#f4f8ff", GOLD = "#ffd166";
const FACE = "Inter, system-ui, sans-serif";

const ring = (ctx: CanvasRenderingContext2D, x: number, y: number, reach: number, width: number, color: string, alpha: number, share = 1): void => {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.arc(x, y, reach, -Math.PI / 2, -Math.PI / 2 + TURN * share); ctx.stroke();
  ctx.globalAlpha = 1;
};
const word = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void => {
  ctx.font = `800 ${size}px ${FACE}`;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(3,7,18,0.88)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};
const drawBeing = (ctx: CanvasRenderingContext2D, foe: Enemy, at: Point, scale: number, alpha: number, time: number, pilot: Point): void => {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  drawEnemiesList(ctx, [{ ...foe, x: 0, y: 0, isDead: false, health: foe.maxHealth, flashTicks: 0 }], time, { x: pilot.x - at.x, y: pilot.y - at.y });
  ctx.restore();
  ctx.globalAlpha = 1;
};
/** When it cannot be seen, where it is. */
const point = (ctx: CanvasRenderingContext2D, at: Point, view: View, color: string, text: string, compact: boolean): void => {
  const gap = compact ? 34 : 30, foot = compact ? (view.bottom - view.top) * 0.3 : 60;
  if (at.x > view.left && at.x < view.right && at.y > view.top + 40 && at.y < view.bottom - foot * 0.4) return;
  const x = Math.max(view.left + gap, Math.min(view.right - gap, at.x)), y = Math.max(view.top + 74, Math.min(view.bottom - foot, at.y));
  const angle = Math.atan2(at.y - y, at.x - x);
  ctx.save();
  ctx.translate(x, y);
  drawGlow(ctx, 0, 0, 26, color, 0.6);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-7, -10); ctx.lineTo(-2, 0); ctx.lineTo(-7, 10); ctx.closePath(); ctx.fill();
  ctx.restore();
  word(ctx, text, Math.max(view.left + 54, Math.min(view.right - 54, x)), y - 18, compact ? 14 : 12.5, color);
};

export const drawDebt = (
  ctx: CanvasRenderingContext2D, debt: Debt, foe: Enemy | null, pilot: Point, view: View, time: number,
  options: { language: "es" | "en"; compact: boolean; still: boolean },
): void => {
  if (!foe) return;
  const { x, y, ageMs, calmMs } = debt, es = options.language === "es", beat = options.still ? 0.8 : 0.7 + 0.3 * Math.sin(time * 0.006);
  ctx.save();
  if (debt.phase === "PLEA") {
    // It turns its light white, and the circle says what is asked: come in, or run through it.
    const left = 1 - ageMs / PLEA_MS;
    drawGlow(ctx, x, y, PLEA_REACH * 1.05, PEACE, 0.3);
    ctx.setLineDash([4, 8]);
    ring(ctx, x, y, PLEA_REACH, 2, PEACE, 0.75);
    ctx.setLineDash([]);
    ring(ctx, x, y, PLEA_REACH - 7, 2.4, "#9fb4e6", 0.6, Math.max(0, left));
    if (calmMs > 0) ring(ctx, x, y, PLEA_REACH, 6, GOLD, 0.95, Math.min(1, calmMs / FORGIVE_MS));
    drawBeing(ctx, foe, debt, 1, 1, time, pilot);
    drawGlow(ctx, x, y - foe.size - 20, 17 + beat * 6, "#ffffff", 0.95);
    word(ctx, es ? "Tregua" : "Truce", x, y - PLEA_REACH - 9, options.compact ? 16 : 14, PEACE);
    point(ctx, debt, view, PEACE, es ? "Tregua" : "Truce", options.compact);
  } else if (debt.phase === "KIN") {
    const left = Math.max(0, 1 - ageMs / KIN_MS), mouth = 26 + 34 * left;
    // The rift bites: teeth of dark matter that close on it.
    drawGlow(ctx, x, y, mouth * 2.1, "#8b5cf6", 0.5);
    ctx.fillStyle = "#04030f";
    ctx.beginPath(); ctx.ellipse(x, y, mouth * 1.12, mouth * 0.9, 0.3, 0, TURN); ctx.fill();
    ctx.fillStyle = "#3b1f7a";
    ctx.strokeStyle = "#c4a5ff";
    ctx.lineWidth = 1.4;
    for (let tooth = 0; tooth < 10; tooth += 1) {
      const angle = tooth / 10 * TURN + (options.still ? 0 : time * 0.0003), out = mouth * 1.34, inn = mouth * (0.56 + 0.1 * Math.sin(time * 0.004 + tooth * 2));
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle - 0.2) * out, y + Math.sin(angle - 0.2) * out);
      ctx.lineTo(x + Math.cos(angle) * inn, y + Math.sin(angle) * inn);
      ctx.lineTo(x + Math.cos(angle + 0.2) * out, y + Math.sin(angle + 0.2) * out);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    drawBeing(ctx, foe, { x, y: y + (options.still ? 0 : Math.sin(time * 0.02) * 1.6) }, 0.7, 1, time, pilot);
    drawGlow(ctx, x, y - foe.size * 0.7 - 7, 12 + beat * 4, "#ffffff", 0.95);
    ring(ctx, x, y, KIN_REACH + 20, 3, "#c4a5ff", 0.9, left);
    if (calmMs > 0) ring(ctx, x, y, KIN_REACH + 20, 6, GOLD, 0.95, Math.min(1, calmMs / KIN_FREE_MS));
    word(ctx, es ? "Sácala de ahí" : "Get it out", x, y - KIN_REACH - 30, options.compact ? 16 : 14, "#e4d8ff");
    point(ctx, debt, view, "#d8c6ff", es ? "Atrapada" : "Trapped", options.compact);
  } else if (debt.phase === "ALLY") {
    const born = Math.min(1, ageMs / 500), fade = Math.min(1, (ALLY_MS - ageMs) / 900);
    drawGlow(ctx, x, y, foe.size * 3.1, GOLD, 0.5 * fade);
    ring(ctx, x, y, foe.size + 15, 2.4, GOLD, 0.85 * fade, 1 - ageMs / ALLY_MS);
    drawBeing(ctx, foe, debt, 0.6 + 0.4 * born, fade, time, pilot);
    if (debt.clockMs > 480) ring(ctx, x, y, foe.size + 15 + (720 - debt.clockMs) * 0.09, 4, "#fff4cf", (debt.clockMs - 480) / 240);
    word(ctx, es ? "Aliada" : "Ally", x, y - foe.size - 22, options.compact ? 14 : 12.5, GOLD);
  }
  ctx.restore();
};
/** Whoever came to collect is marked: it is not one more. */
export const drawCollector = (ctx: CanvasRenderingContext2D, foe: Enemy, view: View, time: number, es: boolean, compact: boolean): void => {
  point(ctx, foe, view, "#f0b8ff", es ? "Viene a cobrar" : "It came to collect", compact);
  drawGlow(ctx, foe.x, foe.y, foe.size * 3, "#c026d3", 0.42);
  for (let shard = 0; shard < 6; shard += 1) {
    const angle = shard / 6 * TURN - time * 0.0016, reach = foe.size + 17;
    ctx.save();
    ctx.translate(foe.x + Math.cos(angle) * reach, foe.y + Math.sin(angle) * reach);
    ctx.rotate(angle);
    ctx.fillStyle = "#e9a8ff";
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  word(ctx, es ? "Viene a cobrar" : "It came to collect", foe.x, foe.y - foe.size - 26, compact ? 14 : 12.5, "#f0b8ff");
};
