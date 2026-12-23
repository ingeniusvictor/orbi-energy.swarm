import { WORLD_WIDTH } from "./constants";
import { drawGlow, getForgedArt } from "./forgedArt";
import { TAMED_VENT_WARNING_MS } from "./lawTaming";
import {
  BELT_PERIOD_MS, BELT_WARNING_MS, HEAT_HOT, HEAT_MAX, PRESS_HALF_HEIGHT,
  PRESS_HALF_WIDTH, PRESS_IDLE_MS, PRESS_SLAM_MS, PRESS_WARNING_MS, VENT_ERUPT_MS,
  VENT_RADIUS, VENT_WARNING_MS, type ConveyorBelt, type IndustrialPress,
  type LavaVent, type WorldLawState,
} from "./worldLaws";

/** Atlas cells of public/assets/forged/laws.webp, packed by art/blender/pack_laws.py. */
export const LAW_CELLS = {
  belt: [0, 0, 512, 332], rail: [512, 0, 512, 64], press: [0, 340, 448, 350],
  disc: [512, 80, 512, 512], vent: [0, 700, 387, 320], core: [512, 600, 256, 256],
  portal: [772, 600, 248, 248],
} as const;
type Cell = keyof typeof LAW_CELLS;

export interface LawView { left: number; right: number; top: number; bottom: number }

const blit = (
  ctx: CanvasRenderingContext2D, art: HTMLImageElement, cell: Cell,
  x: number, y: number, width: number, height: number,
) => {
  const [sx, sy, sw, sh] = LAW_CELLS[cell];
  ctx.drawImage(art, sx, sy, sw, sh, x, y, width, height);
};

const TILE = 160;

const drawBelt = (
  ctx: CanvasRenderingContext2D, art: HTMLImageElement | null, belt: ConveyorBelt,
  state: WorldLawState, view: LawView,
) => {
  const top = belt.y - belt.half;
  const height = belt.half * 2;
  if (top > view.bottom || top + height < view.top) return;
  const left = Math.max(0, view.left);
  const right = Math.min(WORLD_WIDTH, view.right);
  const width = right - left;
  if (width <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top - 14, width, height + 28);
  ctx.clip();
  // A soft contact shadow separates the belt from the painted city.
  ctx.fillStyle = "rgba(3,7,18,0.45)";
  ctx.fillRect(left, top - 14, width, height + 28);
  const travel = state.beltTravel * belt.direction;
  if (art) {
    const first = Math.floor((left - travel) / TILE);
    const last = Math.ceil((right - travel) / TILE);
    ctx.globalAlpha = 0.94;
    for (let index = first; index < last; index += 1) {
      const x = index * TILE + travel;
      if (belt.direction === 1) {
        blit(ctx, art, "belt", x, top, TILE + 0.6, height);
      } else {
        ctx.save();
        ctx.translate(x + TILE, top);
        ctx.scale(-1, 1);
        blit(ctx, art, "belt", 0, 0, TILE + 0.6, height);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    const railFirst = Math.floor(left / TILE);
    for (let index = railFirst; index * TILE < right; index += 1) {
      blit(ctx, art, "rail", index * TILE, top - 9, TILE + 0.6, 14);
      blit(ctx, art, "rail", index * TILE, top + height - 5, TILE + 0.6, 14);
    }
  } else {
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(left, top, width, height);
  }
  const untilTurn = BELT_PERIOD_MS - state.beltClockMs;
  if (untilTurn < BELT_WARNING_MS && !state.taming.active) {
    // Rails flash and the arrows of the next direction slide in.
    const pulse = 0.35 + 0.35 * Math.sin(untilTurn * 0.024);
    ctx.fillStyle = `rgba(251,146,60,${pulse})`;
    ctx.fillRect(left, top - 9, width, 4);
    ctx.fillRect(left, top + height + 5, width, 4);
    ctx.strokeStyle = `rgba(254,215,170,${0.35 + pulse * 0.6})`;
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    const toward = -belt.direction;
    const slide = ((BELT_WARNING_MS - untilTurn) * 0.09 * toward) % 110;
    for (let x = Math.floor(left / 110) * 110 - 110; x < right + 110; x += 110) {
      ctx.beginPath();
      ctx.moveTo(x + slide - 12 * toward, belt.y - 20);
      ctx.lineTo(x + slide + 12 * toward, belt.y);
      ctx.lineTo(x + slide - 12 * toward, belt.y + 20);
      ctx.stroke();
    }
  }
  ctx.restore();
};

const drawPressTarget = (
  ctx: CanvasRenderingContext2D, press: IndustrialPress, time: number, tamed: boolean,
) => {
  const warning = press.phase === "WARN" ? 1 - press.remainingMs / PRESS_WARNING_MS : 0;
  const { x, y } = press;
  const w = PRESS_HALF_WIDTH;
  const h = PRESS_HALF_HEIGHT;
  ctx.save();
  if (press.phase === "WARN") {
    ctx.fillStyle = tamed ? `rgba(255,209,102,${0.16 + warning * 0.2})`
      : `rgba(239,68,68,${0.14 + warning * 0.22})`;
    ctx.fillRect(x - w, y - h, w * 2, h * 2);
    ctx.fillStyle = "rgba(2,6,23,0.55)";
    const k = 0.35 + warning * 0.65;
    ctx.beginPath();
    ctx.ellipse(x, y, w * k, h * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = press.phase === "IDLE" ? 0.55 : 0.75 + 0.25 * Math.sin(time * 0.02);
  ctx.strokeStyle = press.phase === "IDLE" || tamed ? "#fbbf24" : "#ff485c";
  ctx.lineWidth = press.phase === "IDLE" ? 2 : 3.5;
  const c = 20;
  ctx.beginPath();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.moveTo(x + sx * w, y + sy * (h - c));
    ctx.lineTo(x + sx * w, y + sy * h);
    ctx.lineTo(x + sx * (w - c), y + sy * h);
  }
  ctx.stroke();
  ctx.restore();
};

const drawVentFloor = (
  ctx: CanvasRenderingContext2D, art: HTMLImageElement | null, vent: LavaVent, time: number,
) => {
  const progress = vent.phase === "WARN" ? 1 - vent.remainingMs / (vent.tamed ? TAMED_VENT_WARNING_MS : VENT_WARNING_MS) : 1;
  const size = VENT_RADIUS * 2 * (0.55 + 0.45 * Math.min(1, progress * 1.6));
  ctx.save();
  if (art) {
    ctx.globalAlpha = Math.min(1, progress * 3) *
      (vent.phase === "ERUPT" ? Math.min(1, vent.remainingMs / 220) : 1);
    blit(ctx, art, "vent", vent.x - size / 2, vent.y - size * 0.42, size, size * 0.83);
  }
  drawGlow(ctx, vent.x, vent.y, 46 + progress * 40, "#ff7a1f",
    0.35 + progress * 0.4 + Math.sin(time * 0.03) * 0.08);
  if (vent.phase === "WARN") {
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(254,215,170,0.55)";
    ctx.beginPath();
    ctx.arc(vent.x, vent.y, VENT_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = vent.tamed ? "#ffd166" : "#ff485c";
    ctx.beginPath();
    ctx.arc(vent.x, vent.y, VENT_RADIUS, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
  }
  ctx.restore();
};

/** Everything that lies on the ground: drawn before resources and enemies. */
export const drawWorldLawFloor = (
  ctx: CanvasRenderingContext2D, state: WorldLawState, time: number, view: LawView,
  /** Low quality keeps the shape of every rule and drops the extra light. */
  lite = false,
): void => {
  if (state.law === "NONE") return;
  const art = getForgedArt("laws");
  if (state.law === "CONVEYOR") {
    for (const belt of state.belts) drawBelt(ctx, art, belt, state, view);
    state.presses.forEach((press, index) =>
      drawPressTarget(ctx, press, time, state.taming.active?.index === index));
    return;
  }
  if (state.law === "HEAT") {
    for (const vent of state.vents) drawVentFloor(ctx, art, vent, time);
    return;
  }
  for (const well of state.wells) {
    if (well.x + well.radius < view.left || well.x - well.radius > view.right ||
        well.y + well.radius < view.top || well.y - well.radius > view.bottom) continue;
    ctx.save();
    ctx.translate(well.x, well.y);
    const shade = ctx.createRadialGradient(0, 0, well.radius * 0.2, 0, 0, well.radius);
    shade.addColorStop(0, "rgba(4,8,28,0.62)");
    shade.addColorStop(1, "rgba(4,8,28,0)");
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(0, 0, well.radius, 0, Math.PI * 2);
    ctx.fill();
    if (!lite) drawGlow(ctx, 0, 0, well.radius * 1.15, "#5b7cff", 0.5);
    if (art) {
      const turn = time * 0.00055 * well.spin;
      if (!lite) ctx.globalCompositeOperation = "lighter";
      for (const [size, speed, alpha] of lite ? [[2.12, 1, 0.75]] as const
        : [[2.12, 1, 0.5], [1.4, 1.7, 0.5]] as const) {
        ctx.save();
        // The arms trail behind the spin, whichever way it goes.
        ctx.scale(1, -well.spin);
        ctx.rotate(-turn * speed * well.spin);
        ctx.globalAlpha = alpha;
        const width = well.radius * size;
        blit(ctx, art, "disc", -width / 2, -width / 2, width, width);
        ctx.restore();
      }
      ctx.globalCompositeOperation = "source-over";
      blit(ctx, art, "core", -37, -37, 74, 74);
    } else {
      ctx.strokeStyle = "rgba(125,211,252,0.6)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
};

/** Pieces that stand above the fighters: press heads and lava columns. */
export const drawWorldLawOverlay = (
  ctx: CanvasRenderingContext2D, state: WorldLawState, time: number,
): void => {
  if (state.law === "CONVEYOR") {
    const art = getForgedArt("laws");
    if (!art) return;
    for (const press of state.presses) {
      let lift = 0;
      let alpha = 1;
      if (press.phase === "WARN") {
        const progress = 1 - press.remainingMs / PRESS_WARNING_MS;
        lift = 230 - 150 * progress;
        alpha = Math.min(0.92, progress * 1.6);
      } else if (press.phase === "IDLE") {
        const risen = (PRESS_IDLE_MS - press.remainingMs) / 520;
        if (risen >= 1) continue;
        lift = risen * 200;
        alpha = 1 - risen;
      }
      const jolt = press.phase === "SLAM"
        ? Math.sin(press.remainingMs * 0.12) * 3 * (press.remainingMs / PRESS_SLAM_MS) : 0;
      ctx.save();
      ctx.globalAlpha = alpha;
      const width = PRESS_HALF_WIDTH * 2.18;
      const height = width * 0.78;
      blit(ctx, art, "press", press.x - width / 2, press.y - height * 0.52 - lift + jolt, width, height);
      ctx.restore();
    }
    return;
  }
  if (state.law !== "HEAT") return;
  for (const vent of state.vents) {
    if (vent.phase !== "ERUPT") continue;
    const age = 1 - vent.remainingMs / VENT_ERUPT_MS;
    const power = Math.sin(Math.PI * Math.min(1, age * 1.15 + 0.12));
    for (let index = 0; index < 11; index += 1) {
      const k = index / 10;
      const sway = Math.sin(time * 0.02 + index * 1.7) * 7 * k;
      drawGlow(ctx, vent.x + sway, vent.y - k * 128 * power,
        (54 - k * 30) * (0.6 + power * 0.5), index % 3 === 0 ? "#ffe08a" : "#ff7a1f",
        (0.95 - k * 0.55) * power);
    }
  }
};

/** The heat ENERGY carries: a short gauge under its body. */
export const drawHeatGauge = (
  ctx: CanvasRenderingContext2D, state: WorldLawState, x: number, y: number, time: number,
): void => {
  if (state.law !== "HEAT" || state.heat < 2) return;
  const ratio = state.heat / HEAT_MAX;
  const hot = state.heat >= HEAT_HOT;
  const pulse = hot ? 0.85 + 0.15 * Math.sin(time * 0.016) : 0.75;
  if (hot) drawGlow(ctx, x, y, 44 + ratio * 34, "#ff5a1f", 0.35 * pulse);
  const from = Math.PI * 0.82;
  const sweep = -Math.PI * 0.64;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = "rgba(15,8,6,0.72)";
  ctx.beginPath();
  ctx.arc(x, y, 35, from, from + sweep, true);
  ctx.stroke();
  ctx.globalAlpha = pulse;
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = ratio >= 1 ? "#ff2d2d" : hot ? "#ff7a1f" : "#fbbf24";
  ctx.beginPath();
  ctx.arc(x, y, 35, from, from + sweep * ratio, true);
  ctx.stroke();
  // Where heat starts to pay.
  const mark = from + sweep * (HEAT_HOT / HEAT_MAX);
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#fff7ed";
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(mark) * 31, y + Math.sin(mark) * 31);
  ctx.lineTo(x + Math.cos(mark) * 39, y + Math.sin(mark) * 39);
  ctx.stroke();
  ctx.restore();
};
