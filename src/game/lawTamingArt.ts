import { clearOfRadar } from "./hudClearance";
import { WORLD_WIDTH } from "./constants";
import { drawGlow, getForgedArt } from "./forgedArt";
import {
  CALDERA_REACH, findTamingSubject, projectTamingGoal, TAMED_MS, TAMED_WELL_REACH,
} from "./lawTaming";
import { LAW_CELLS, type LawView } from "./worldLawArt";
import { WORLD_LAW_TEXT, type WorldLawState } from "./worldLaws";

/** One colour says "this works for you" in the three worlds. */
export const TAMED_GOLD = "#ffd166";
const FACE = "Rajdhani, Inter, system-ui, sans-serif";

const progressArc = (
  ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, ratio: number, width: number,
) => {
  ctx.lineCap = "round";
  ctx.lineWidth = width + 3;
  ctx.strokeStyle = "rgba(12,8,2,0.6)";
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = TAMED_GOLD;
  ctx.beginPath();
  ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, ratio)));
  ctx.stroke();
};

const drawTamedWell = (
  ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, spin: number,
  time: number, left: number, lite: boolean,
) => {
  const reach = radius * TAMED_WELL_REACH;
  drawGlow(ctx, x, y, radius * 1.3, "#ffb020", 0.75);
  ctx.strokeStyle = TAMED_GOLD;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 12]);
  ctx.lineDashOffset = -time * 0.05 * spin;
  ctx.beginPath();
  ctx.arc(x, y, reach, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Threads falling into the core: the reach reads as a pull, not as a wall.
  const threads = lite ? 5 : 11;
  ctx.lineCap = "round";
  for (let index = 0; index < threads; index += 1) {
    const phase = (time * 0.0011 + index / threads * 3.7) % 1;
    const from = reach * (1 - phase);
    const angle = index / threads * Math.PI * 2 + phase * 1.5 * spin;
    ctx.globalAlpha = 0.75 * Math.sin(Math.PI * phase);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * from, y + Math.sin(angle) * from);
    ctx.lineTo(x + Math.cos(angle + 0.12 * spin) * (from - 26), y + Math.sin(angle + 0.12 * spin) * (from - 26));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  progressArc(ctx, x, y, 48, left, 5);
};

const drawCaldera = (
  ctx: CanvasRenderingContext2D, state: WorldLawState, time: number,
) => {
  const { caldera, active, restMs, charge } = state.taming;
  if (!caldera) return;
  const awake = active !== null;
  const ready = restMs <= 0;
  const filled = awake ? 1 : charge[0] ?? 0;
  const art = getForgedArt("laws");
  const size = 158 + filled * 10;
  if (art) {
    const [sx, sy, sw, sh] = LAW_CELLS.magma;
    const bob = Math.sin(time * 0.0016) * 3;
    ctx.globalAlpha = ready || awake ? 1 : 0.6;
    ctx.drawImage(art, sx, sy, sw, sh, caldera.x - size / 2, caldera.y - size / 2 + bob, size, size);
    ctx.globalAlpha = 1;
  }
  const breathe = 0.5 + 0.5 * Math.sin(time * 0.004);
  drawGlow(ctx, caldera.x, caldera.y, 60 + filled * 60 + breathe * 8,
    awake ? "#ffb020" : "#ff7a1f", (ready || awake ? 0.45 : 0.16) + filled * 0.45);
  if (!awake && ready) {
    ctx.strokeStyle = TAMED_GOLD;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 9]);
    ctx.lineDashOffset = -time * 0.02;
    ctx.beginPath();
    ctx.arc(caldera.x, caldera.y, CALDERA_REACH, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
};

/** Lies on the ground, right after the law itself. */
export const drawLawTaming = (
  ctx: CanvasRenderingContext2D, state: WorldLawState,
  player: { x: number; y: number }, time: number, view: LawView, lite: boolean,
): void => {
  if (state.law === "NONE") return;
  const { active, charge } = state.taming;
  const left = active ? active.remainingMs / TAMED_MS : 0;
  ctx.save();
  if (state.law === "GRAVITY") {
    state.wells.forEach((well, index) => {
      if (active?.index === index) drawTamedWell(ctx, well.x, well.y, well.radius, well.spin, time, left, lite);
      else if ((charge[index] ?? 0) > 0.03) progressArc(ctx, well.x, well.y, 48, charge[index], 5);
    });
  }
  if (state.law === "CONVEYOR") {
    const from = Math.max(0, view.left);
    const to = Math.min(WORLD_WIDTH, view.right);
    state.belts.forEach((belt, index) => {
      const mine = active?.index === index;
      const ratio = mine ? left : charge[index] ?? 0;
      if (ratio <= 0.03) return;
      // Both banks light up in gold from ENERGY outwards; the current itself turns gold in worldLawArt.
      const half = (to - from) * ratio;
      const a = Math.max(from, player.x - half);
      const b = Math.min(to, player.x + half);
      ctx.strokeStyle = TAMED_GOLD;
      ctx.lineCap = "round";
      for (const [width, alpha] of [[9, 0.22], [3, mine ? 0.95 : 0.8]] as const) {
        ctx.lineWidth = width;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        for (const y of [belt.y - belt.half - 4, belt.y + belt.half + 4]) {
          ctx.moveTo(a, y);
          ctx.lineTo(b, y);
        }
        ctx.stroke();
      }
    });
  }
  if (state.law === "HEAT") {
    drawCaldera(ctx, state, time);
    const { caldera } = state.taming;
    const ratio = active ? left : charge[0] ?? 0;
    if (caldera && ratio > 0.03) progressArc(ctx, caldera.x, caldera.y, 58, ratio, 5);
  }
  ctx.restore();
};

export const TAME_HINT_REACH = 360;

/** Until the law is tamed once, the object itself says how. */
export const drawLawTamingHint = (
  ctx: CanvasRenderingContext2D, state: WorldLawState,
  player: { x: number; y: number }, view: LawView, language: "es" | "en", compact: boolean, radar = 0,
): void => {
  if (state.law === "NONE") return;
  const goal = projectTamingGoal(state, player.x, player.y);
  if (!goal || Math.hypot(goal.x - player.x, goal.y - player.y) > TAME_HINT_REACH) return;
  const near = findTamingSubject(state, player.x, player.y) >= 0;
  const size = (compact ? 17 : 14) + (near ? 1 : 0);
  const lift = state.law === "CONVEYOR" ? 62 : state.law === "GRAVITY" ? 70 : 106;
  const x = Math.max(view.left + 130, Math.min(view.right - 130, goal.x));
  ctx.save();
  ctx.globalAlpha = near ? 1 : 0.8;
  ctx.textAlign = "center";
  ctx.font = `800 ${size}px ${FACE}`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(3,7,18,0.85)";
  const text = WORLD_LAW_TEXT[state.law].tame[language];
  const y = clearOfRadar(view, radar, x, Math.max(view.top + 86, goal.y - lift),
    ctx.measureText(text).width / 2, size);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = TAMED_GOLD;
  ctx.fillText(text, x, y);
  ctx.restore();
};
