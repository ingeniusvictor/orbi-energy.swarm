import { ALTERNATE_MS, ALTERNATE_WARNING_MS, ANOMALY_BY_ID, anomalyClock, KINETIC_PATIENCE_MS, type AnomalyState } from "./anomalies";
import { drawGlow, getForgedArt } from "./forgedArt";
import { writeSwarmNotice } from "./swarmAnatomyArt";
import { drawNebula } from "./thirdElementArt";
import { LAW_CELLS } from "./worldLawArt";

interface Point { x: number; y: number }
interface View { left: number; top: number; right: number; bottom: number }
type Language = "es" | "en";
const TURN = Math.PI * 2;

const streak = (ctx: CanvasRenderingContext2D, x: number, y: number, long: number, turn: number, alpha: number) => {
  const art = getForgedArt("laws");
  if (!art || alpha <= 0) return;
  const [sx, sy, sw, sh] = LAW_CELLS.streak;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.drawImage(art, sx, sy, sw, sh, -long / 2, -long / 10, long, long / 5);
  ctx.restore();
};

/** The other universe, seen under everything that fights. */
export const drawAnomaly = (
  ctx: CanvasRenderingContext2D, state: AnomalyState, view: View, pilot: Point,
  time: number, language: Language, compact: boolean, lite: boolean,
): void => {
  if (!state.id) return;
  const { color } = ANOMALY_BY_ID.get(state.id)!;
  const wide = view.right - view.left, tall = view.bottom - view.top;
  const wake = Math.min(1, state.ageMs / 900);
  ctx.save();
  // Its sky leaks in through two corners; modest devices only get the smaller one.
  const size = Math.max(wide, tall) * (lite ? 0.34 : 0.7);
  drawNebula(ctx, "loose", color, view.left + wide * 0.05, view.bottom - tall * 0.02, size, time * 0.00003, 0.3 * wake);
  if (!lite) drawNebula(ctx, "torn", color, view.right - wide * 0.04, view.top + tall * 0.1, size, -time * 0.00004, 0.26 * wake);
  const { x, y } = pilot;
  if (state.id === "HEAVY_LIGHT") {
    for (let index = 0; index < (lite ? 4 : 9); index += 1) {
      const px = view.left + ((index * 0.618) % 1) * wide;
      const py = view.top + ((index * 0.377 + time * 0.00022) % 1) * tall;
      streak(ctx, px, py, 90, Math.PI / 2, 0.3 * wake);
    }
  } else if (state.id === "CENTRE") {
    for (let index = 0; index < (lite ? 4 : 10); index += 1) {
      const angle = index * 2.399;
      const reach = 330 * (1 - (time * 0.00045 + index * 0.137) % 1) + 60;
      streak(ctx, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 74, angle, 0.42 * Math.min(1, (390 - reach) / 120) * wake);
    }
  } else if (state.id === "SPIN") {
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.5 * wake;
    for (let arm = 0; arm < 3; arm += 1) {
      const from = state.angle * 1.4 + arm * TURN / 3;
      ctx.beginPath();
      ctx.arc(x, y, 96 + arm * 5, from, from + 1.1);
      ctx.stroke();
    }
  } else if (state.id === "TIDE_CLOCK") {
    // The ring opens while time runs and closes while it crawls.
    const pace = anomalyClock(state);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 + 2 * Math.abs(pace - 1) * 2;
    ctx.globalAlpha = 0.5 * wake;
    ctx.setLineDash([4, 10]);
    ctx.lineDashOffset = -state.ageMs * 0.05;
    ctx.beginPath();
    ctx.arc(x, y, 60 + 70 * pace, 0, TURN);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (state.id === "KINETIC" && state.stillMs > KINETIC_PATIENCE_MS + 250) {
    const beat = 0.6 + 0.4 * Math.sin(time * 0.012);
    drawGlow(ctx, x, y, 60, color, 0.35 * beat);
    word(ctx, language === "es" ? "Muévete" : "Move", x, y - 48, color, compact, beat);
  } else if (state.id === "ALTERNATING" && ALTERNATE_MS - state.clockMs < ALTERNATE_WARNING_MS) {
    const left = (ALTERNATE_MS - state.clockMs) / ALTERNATE_WARNING_MS;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(x, y, 50 + 60 * left, -Math.PI / 2, -Math.PI / 2 + TURN * left);
    ctx.stroke();
  }
  ctx.restore();
};

const word = (
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, compact: boolean, alpha: number,
) => {
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.font = `900 ${compact ? 18 : 15}px Inter, system-ui, sans-serif`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(3,7,18,0.9)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};

export const ANOMALY_NOTICE_MS = 4_800;
export const drawAnomalyNotice = (
  ctx: CanvasRenderingContext2D, state: AnomalyState, view: View, language: Language, compact: boolean,
): void => {
  if (!state.id || state.ageMs >= ANOMALY_NOTICE_MS) return;
  const { name, rule, color } = ANOMALY_BY_ID.get(state.id)!;
  writeSwarmNotice(ctx, view, compact, state.ageMs, ANOMALY_NOTICE_MS,
    `${language === "es" ? "Anomalía" : "Anomaly"}: ${name[language].charAt(0).toLowerCase()}${name[language].slice(1)}`, rule[language], color);
};

/** One line that stays in the corner, so nobody forgets which rule is different. */
export const drawAnomalyTag = (
  ctx: CanvasRenderingContext2D, state: AnomalyState, x: number, y: number, language: Language, compact: boolean,
): void => {
  if (!state.id) return;
  const { short, color } = ANOMALY_BY_ID.get(state.id)!;
  const size = compact ? 1.22 : 1;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.ageMs / 400);
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.font = `800 ${12 * size}px Inter, system-ui, sans-serif`;
  ctx.strokeStyle = "rgba(3,7,18,0.9)";
  ctx.lineWidth = 4;
  ctx.strokeText(short[language], x + 18 * size, y);
  ctx.fillStyle = color;
  ctx.fillText(short[language], x + 18 * size, y);
  // The same knot the gate wore.
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8 * size;
  ctx.beginPath();
  const cx = x + 7 * size, cy = y - 4 * size, r = 6.4 * size;
  for (const side of [-1, 1]) {
    ctx.moveTo(cx, cy);
    ctx.bezierCurveTo(cx + side * r * 0.4, cy - r, cx + side * r * 1.1, cy - r * 0.8, cx + side * r, cy);
    ctx.bezierCurveTo(cx + side * r * 1.1, cy + r * 0.8, cx + side * r * 0.4, cy + r, cx, cy);
  }
  ctx.stroke();
  ctx.restore();
};
