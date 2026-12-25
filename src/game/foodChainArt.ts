import { drawGlow, getForgedArt } from "./forgedArt";
import { FOODS, GUESTS, type FoodState } from "./foodChain";
import { writeSwarmNotice } from "./swarmAnatomyArt";

type View = { left: number; top: number; right: number; bottom: number };
const TURN = Math.PI * 2;
const CELL = 320, SIZE = 168;

/** The food, the threads and how full each guest is. Under the fighters. */
export const drawFoodChain = (
  ctx: CanvasRenderingContext2D, state: FoodState, pilot: { x: number; y: number }, view: View, time: number, lite: boolean, language: "es" | "en",
): void => {
  if (!state.law) return;
  if (state.phase === "OPEN" || state.phase === "CLOSING") {
    const food = FOODS[state.law], { x, y } = state;
    const left = 1 - state.cut / GUESTS, close = state.phase === "CLOSING" ? Math.max(0, 1 - state.clockMs / 1_600) : 1;
    const born = state.phase === "OPEN" ? Math.min(1, state.clockMs / 700) : 1, rise = 1 - (1 - born) ** 3;
    // Every thread cut puts out a third of its light.
    const life = (0.3 + 0.7 * left) * close, beat = 0.5 + 0.5 * Math.sin(time * 0.003);
    const size = SIZE * rise * (0.74 + 0.26 * left + 0.04 * beat * left) * (0.6 + 0.4 * close);
    ctx.save();
    for (const guest of state.guests) {
      if (guest.state !== "EATING") continue;
      const dx = guest.x - x, dy = guest.y - y, bend = Math.sin(time * 0.0024 + guest.angle * 5) * 17, far = Math.hypot(dx, dy) || 1;
      const cx = x + dx / 2 - dy / far * bend, cy = y + dy / 2 + dx / far * bend;
      ctx.lineCap = "round";
      for (const [width, alpha, tone] of [[8, 0.26, food.color], [2.4, 0.95, "#ffffff"]] as const) {
        ctx.globalAlpha = alpha * close;
        ctx.strokeStyle = tone;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(cx, cy, guest.x, guest.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Mouthfuls of light travel towards whoever eats.
      for (let bite = 0; bite < (lite ? 2 : 4); bite += 1) {
        const t = (time * 0.0007 + bite / (lite ? 2 : 4)) % 1, u = 1 - t;
        drawGlow(ctx, u * u * x + 2 * u * t * cx + t * t * guest.x, u * u * y + 2 * u * t * cy + t * t * guest.y, 9 + 5 * t, food.color, 0.95);
      }
      drawGlow(ctx, guest.x, guest.y, 26 + 26 * guest.fed, food.color, 0.25 + 0.5 * guest.fed);
      ctx.strokeStyle = food.color;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(guest.x, guest.y, 27, -Math.PI / 2, -Math.PI / 2 + TURN * guest.fed);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    drawGlow(ctx, x, y, size * (0.75 + 0.1 * beat), food.color, 0.55 * life);
    const art = getForgedArt("food");
    if (art) {
      ctx.translate(x, y);
      ctx.rotate(time * 0.00012);
      ctx.globalAlpha = Math.min(1, close * 1.4) * (0.62 + 0.38 * left);
      ctx.drawImage(art, food.cell * CELL, 0, CELL, CELL, -size / 2, -size / 2, size, size);
    } else {
      ctx.fillStyle = food.color;
      ctx.globalAlpha = life;
      ctx.beginPath();
      ctx.arc(x, y, size * 0.22, 0, TURN);
      ctx.fill();
    }
    ctx.restore();
    if (state.phase === "OPEN" && Math.hypot(pilot.x - x, pilot.y - y) < 330) {
      ctx.save();
      ctx.font = "700 13px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(3,7,18,0.85)";
      ctx.strokeText(food.name[language], x, y + size * 0.5 + 13);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(food.name[language], x, y + size * 0.5 + 13);
      ctx.restore();
    }
    // Out of sight, a small one at the edge says which way it is.
    const edge = 38, ex = Math.max(view.left + edge, Math.min(view.right - edge, x)), ey = Math.max(view.top + edge + 40, Math.min(view.bottom - edge, y));
    if (state.phase === "OPEN" && Math.hypot(ex - x, ey - y) > 70 && art) {
      const way = Math.atan2(y - ey, x - ex);
      ctx.save();
      ctx.translate(ex, ey);
      drawGlow(ctx, 0, 0, 34, food.color, 0.6 + 0.3 * beat);
      ctx.drawImage(art, food.cell * CELL, 0, CELL, CELL, -23, -23, 46, 46);
      ctx.rotate(way);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(33, 0); ctx.lineTo(24, -7); ctx.lineTo(24, 7);
      ctx.fill();
      ctx.restore();
    }
  }
  // The end that was let go whips back towards the food.
  ctx.save();
  ctx.lineCap = "round";
  for (const cut of state.snaps) {
    const share = cut.ageMs / 420, reach = 1 - share;
    ctx.globalAlpha = 1 - share;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(state.x, state.y);
    const dx = (cut.x - state.x) * reach, dy = (cut.y - state.y) * reach;
    ctx.quadraticCurveTo(state.x + dx * 0.5 - dy * 0.5 * share, state.y + dy * 0.5 + dx * 0.5 * share, state.x + dx, state.y + dy);
    ctx.stroke();
    drawGlow(ctx, cut.x, cut.y, 26 + 44 * share, "#ffffff", 0.9 * (1 - share));
  }
  ctx.restore();
};

export const FOOD_NOTICE_MS = 5_800;
export type FoodNotice = { kind: "EATING" | "HUNGRY"; law: NonNullable<FoodState["law"]>; share: number; ageMs: number };
export const drawFoodNotice = (
  ctx: CanvasRenderingContext2D, notice: FoodNotice, view: View,
  language: "es" | "en", compact: boolean,
): void => {
  const es = language === "es", food = FOODS[notice.law];
  if (notice.kind === "HUNGRY") {
    const percent = Math.round(notice.share * 100);
    writeSwarmNotice(ctx, view, compact, notice.ageMs, FOOD_NOTICE_MS, es ? "Llegan con hambre" : "They arrive hungry",
      es ? `Les cortaste el alimento: esta oleada tiene ${percent} % menos de vida` : `You cut their food: this wave has ${percent}% less health`, food.color);
    return;
  }
  writeSwarmNotice(ctx, view, compact, notice.ageMs, FOOD_NOTICE_MS,
    es ? `Tres comen ${food.from.es}` : `Three are eating ${food.from.en}`,
    es ? "Derríbalos o cruza sus hilos con el Dash: la próxima oleada llegará débil" : "Take them down or cross their threads with the Dash: the next wave will arrive weak", food.color);
};
