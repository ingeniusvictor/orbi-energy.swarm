import { noticeShare } from "./tallView";
import { drawGlow } from "./forgedArt";
import { drawNebula } from "./thirdElementArt";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import {
  activeIn, ANATOMY_TEXT, BUBBLE_ARM_MS, CORONA_REACH, DAZZLE_REACH, DROP_MS, DROP_REACH,
  GHOST_DELAY_MS, MAGNET_MS, MAGNET_REACH, MINE_ARM_MS, PLACE_TEXT, RESERVE_MAX, WHIRL_REACH,
  type AnatomyEnergy, type AnatomyPlace, type AnatomyState,
} from "./swarmAnatomy";

interface Point { x: number; y: number }
interface View { left: number; top: number; right: number; bottom: number }
const FACE = "Rajdhani, Inter, system-ui, sans-serif";
export const anatomyColor = (energy: AnatomyEnergy): string =>
  getCollectibleEnergyDefinition(energy).color;

const circle = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) => {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, radius), 0, Math.PI * 2);
};

const drawRibbon = (
  ctx: CanvasRenderingContext2D, state: AnatomyState, player: Point, energy: AnatomyEnergy, time: number, lite: boolean,
) => {
  const color = anatomyColor(energy);
  const points = [...state.nodes, { x: player.x, y: player.y, ageMs: 0, lifeMs: 1 }];
  const joined = (index: number) =>
    Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y) <= 90;
  // The body is gas, not a band: one small nebula per step, each with its own turn.
  const thin = energy === "MAGNE" || energy === "AERO" ? 0.45 : 0.8;
  state.nodes.forEach((node, index) => {
    const life = Math.max(0, 1 - node.ageMs / node.lifeMs);
    if (life <= 0) return;
    const size = (energy === "TERMO" ? 74 : 92) * (1.25 - 0.25 * life);
    if (!lite) drawNebula(ctx, index % 3 ? "loose" : "torn", color, node.x, node.y, size,
      index * 2.4 + time * 0.0004 * (index % 2 ? 1 : -1), thin * life);
    drawGlow(ctx, node.x, node.y, 36, color, 0.34 * thin * life);
  });
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1], to = points[index];
    const life = 1 - from.ageMs / from.lifeMs;
    // A new stroke never joins two places ENERGY did not walk between.
    if (life <= 0 || !joined(index)) continue;
    const side = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;
    ctx.globalAlpha = 0.85 * life;
    ctx.lineWidth = 2.4;
    const next = points[index + 1];
    if ((energy === "MAGNE" || energy === "HYDRO") && next && joined(index + 1)) {
      // Two field lines, bent from middle to middle: no corner is ever drawn.
      const turn = Math.atan2(next.y - from.y, next.x - from.x) + Math.PI / 2;
      ctx.globalAlpha = 0.5 * life;
      ctx.lineWidth = 1.6;
      for (const offset of [-13, 13]) {
        const wave = offset + Math.sin(time * 0.006 + index * 0.9) * 3;
        const ox = Math.cos(turn) * wave, oy = Math.sin(turn) * wave;
        ctx.beginPath();
        ctx.moveTo((from.x + to.x) / 2 + Math.cos(side) * wave, (from.y + to.y) / 2 + Math.sin(side) * wave);
        const after = Math.atan2(next.y - to.y, next.x - to.x) + Math.PI / 2;
        ctx.quadraticCurveTo(to.x + ox, to.y + oy,
          (to.x + next.x) / 2 + Math.cos(after) * wave, (to.y + next.y) / 2 + Math.sin(after) * wave);
        ctx.stroke();
      }
    }
    if (energy === "AERO") {
      const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
      const out = 10 + (time * 0.03 + index * 7) % 16;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(mx + Math.cos(side) * out * sign, my + Math.sin(side) * out * sign, 7, side - 0.9, side + 0.9);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    if (energy === "TERMO") {
      const flicker = 0.7 + 0.3 * Math.sin(time * 0.02 + index * 2.1);
      drawGlow(ctx, from.x + Math.sin(time * 0.007 + index) * 5, from.y - 6, 30 * flicker + 12,
        index % 2 ? "#ffb347" : "#ff5a1f", 0.7 * life);
    }
    if (energy === "FOTON" && !lite) drawGlow(ctx, from.x, from.y, 46, "#d9ff8a", 0.42 * life);
  }
  ctx.globalAlpha = 1;
};

const drawMines = (ctx: CanvasRenderingContext2D, state: AnatomyState, time: number) => {
  for (const node of state.nodes) {
    const armed = node.ageMs > MINE_ARM_MS;
    const beat = 0.5 + 0.5 * Math.sin(time * 0.011 + node.x);
    drawGlow(ctx, node.x, node.y, armed ? 34 + beat * 10 : 18, "#f472b6", armed ? 0.8 : 0.35);
    ctx.fillStyle = "#1f0f26";
    circle(ctx, node.x, node.y, 9);
    ctx.fill();
    ctx.strokeStyle = armed ? "#f9a8d4" : "#7e5a74";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.lineWidth = 1.8;
    for (let arm = 0; arm < 3; arm += 1) {
      const angle = time * 0.002 + arm * Math.PI / 3;
      ctx.beginPath();
      ctx.ellipse(node.x, node.y, 14, 5, angle, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
};

const drawBubbles = (ctx: CanvasRenderingContext2D, state: AnatomyState, time: number) => {
  for (const node of state.nodes) {
    const ready = node.ageMs > BUBBLE_ARM_MS;
    const float = Math.sin(time * 0.004 + node.x) * 3;
    ctx.globalAlpha = Math.min(1, (node.lifeMs - node.ageMs) / 900) * (ready ? 1 : 0.45);
    drawGlow(ctx, node.x, node.y + float, ready ? 40 : 24, "#67e8f9", 0.55);
    ctx.strokeStyle = "#a5f3fc";
    ctx.lineWidth = 2.2;
    circle(ctx, node.x, node.y + float, ready ? 14 : 9);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    circle(ctx, node.x - 4, node.y + float - 5, 2.6);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

const drawHalo = (ctx: CanvasRenderingContext2D, state: AnatomyState, { x, y }: Point, time: number) => {
  const energy = activeIn(state, "HALO");
  if (!energy) return;
  const color = anatomyColor(energy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  const ring = (radius: number, alpha: number, width: number, dash: number[] = []) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.lineDashOffset = -time * 0.02;
    circle(ctx, x, y, radius);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const ready = (total: number) => Math.max(0, Math.min(1, 1 - state.guardMs / total));
  const gauge = (radius: number, ratio: number) => {
    ring(radius, 0.16, 4);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();
  };
  switch (energy) {
    case "FOTON":
      ring(DAZZLE_REACH, 0.32, 1.6, [3, 11]);
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let ray = 0; ray < 8; ray += 1) {
        const angle = time * 0.0006 + ray * Math.PI / 4;
        ctx.moveTo(x + Math.cos(angle) * 54, y + Math.sin(angle) * 54);
        ctx.lineTo(x + Math.cos(angle) * 112, y + Math.sin(angle) * 112);
      }
      ctx.stroke();
      break;
    case "HYDRO": case "MAGNE": {
      const reach = energy === "HYDRO" ? DROP_REACH : MAGNET_REACH;
      const charge = ready(energy === "HYDRO" ? DROP_MS : MAGNET_MS);
      ring(reach, 0.14 + charge * 0.2, 1.8, energy === "MAGNE" ? [16, 10] : []);
      const angle = time * 0.0022;
      ctx.globalAlpha = 0.35 + charge * 0.65;
      circle(ctx, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 4 + charge * 4);
      ctx.fill();
      break;
    }
    case "AERO":
      ctx.lineWidth = 2.4;
      for (let arm = 0; arm < 3; arm += 1) {
        const angle = time * 0.0034 + arm * Math.PI * 2 / 3;
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.arc(x, y, WHIRL_REACH - arm * 13, angle, angle + 1.25);
        ctx.stroke();
      }
      break;
    case "TERMO":
      ring(CORONA_REACH, 0.5 + 0.15 * Math.sin(time * 0.012), 3);
      ctx.globalAlpha = 1;
      drawGlow(ctx, x, y, CORONA_REACH * 1.35, "#ff5a1f", 0.34);
      break;
    case "ATON": gauge(46, ready(5_000)); break;
    case "KINETRIX": ring(44, 0.55, 2.6, [18, 14]); break;
    case "QUANTUM":
      ring(46, 0.22, 1.6);
      for (let pip = 0; pip < 3; pip += 1) {
        const angle = -Math.PI / 2 + (pip - 1) * 0.5;
        ctx.globalAlpha = pip < state.blows % 4 ? 1 : 0.3;
        circle(ctx, x + Math.cos(angle) * 46, y + Math.sin(angle) * 46, 4);
        ctx.fill();
      }
      break;
    case "H2NOVA": gauge(46, Math.min(1, state.reserve / RESERVE_MAX)); break;
  }
  ctx.globalAlpha = 1;
};

/** Under every fighter: what the Trail left, the reach of the Halo and the Heart's light. */
export const drawAnatomy = (
  ctx: CanvasRenderingContext2D, state: AnatomyState, player: Point, time: number, lite: boolean,
): void => {
  ctx.save();
  const trail = activeIn(state, "TRAIL");
  if (trail === "ATON") drawMines(ctx, state, time);
  else if (trail === "H2NOVA") drawBubbles(ctx, state, time);
  else if (trail === "QUANTUM") {
    const ghost = state.past[0];
    if (ghost && ghost.ageMs >= GHOST_DELAY_MS * 0.8) {
      ctx.globalAlpha = 0.5 + 0.12 * Math.sin(time * 0.01);
      drawGlow(ctx, ghost.x, ghost.y, 44, "#c084fc", 0.7);
      ctx.strokeStyle = "#e9d5ff";
      ctx.lineWidth = 2;
      circle(ctx, ghost.x, ghost.y, 15);
      ctx.stroke();
      circle(ctx, ghost.x + 3, ghost.y, 11);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else if (trail && trail !== "KINETRIX") drawRibbon(ctx, state, player, trail, time, lite);
  drawHalo(ctx, state, player, time);
  const core = activeIn(state, "CORE");
  if (core) drawGlow(ctx, player.x, player.y, 40 + 5 * Math.sin(time * 0.006), anatomyColor(core), 0.75);
  ctx.restore();
};

export const NOTICE_MS = 4_200;
export interface AnatomyNotice { place: AnatomyPlace; energy: AnatomyEnergy; ageMs: number }

/** Two halves of a sentence, cut at the space closest to its middle. */
export const foldLine = (text: string): string[] => {
  let cut = -1;
  for (let at = text.indexOf(" "); at >= 0; at = text.indexOf(" ", at + 1)) {
    if (cut < 0 || Math.abs(at - text.length / 2) < Math.abs(cut - text.length / 2)) cut = at;
  }
  return cut < 0 ? [text] : [text.slice(0, cut), text.slice(cut + 1)];
};

/** One line in the swarm's own colour and what it means, low on the screen. */
export const writeSwarmNotice = (
  ctx: CanvasRenderingContext2D, view: View, compact: boolean, ageMs: number, lifeMs: number,
  title: string, text: string, color: string,
): void => {
  const size = compact ? 1.2 : 1;
  const x = (view.left + view.right) / 2;
  const y = view.bottom - (view.bottom - view.top) * noticeShare(compact);
  const room = (view.right - view.left) * 0.95;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, ageMs / 260, (lifeMs - ageMs) / 500));
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  // Upright there is height to spare: a long rule takes two lines before it shrinks.
  ctx.font = `600 ${13.5 * size}px ${FACE}`;
  const lines = ctx.measureText(text).width > room * 1.12 ? foldLine(text) : [text];
  const write = (line: string, top: number, weight: number, points: number, tone: string, stroke: number) => {
    ctx.font = `${weight} ${points}px ${FACE}`;
    const fit = Math.min(1, room / Math.max(1, ctx.measureText(line).width));
    if (fit < 1) ctx.font = `${weight} ${(points * fit).toFixed(1)}px ${FACE}`;
    ctx.lineWidth = stroke;
    ctx.strokeStyle = "rgba(3,7,18,0.88)";
    ctx.strokeText(line, x, top);
    ctx.fillStyle = tone;
    ctx.fillText(line, x, top);
  };
  write(title, y - (lines.length - 1) * 17 * size, 900, 21 * size, color, 6);
  lines.forEach((line, index) =>
    write(line, y + (20 + (index - lines.length + 1) * 17) * size, 600, 13.5 * size, "#f8fafc", 5));
  ctx.restore();
};

/** The moment an energy finds its place. */
export const drawAnatomyNotice = (
  ctx: CanvasRenderingContext2D, notice: AnatomyNotice, view: View, language: "es" | "en", compact: boolean,
): void => writeSwarmNotice(ctx, view, compact, notice.ageMs, NOTICE_MS,
  `${notice.energy}: ${PLACE_TEXT[notice.place].name[language].toLowerCase()}`,
  ANATOMY_TEXT[notice.place][notice.energy][language], anatomyColor(notice.energy));
