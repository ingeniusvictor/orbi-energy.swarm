import { WORLD_WIDTH } from "./constants";
import { drawGlow, getForgedArt, getTintedCell } from "./forgedArt";
import { TAMED_VENT_WARNING_MS } from "./lawTaming";
import {
  BELT_PERIOD_MS, BELT_WARNING_MS, HEAT_HOT, HEAT_MAX, PRESS_HALF_HEIGHT,
  PRESS_HALF_WIDTH, PRESS_IDLE_MS, PRESS_SLAM_MS, PRESS_WARNING_MS, VENT_ERUPT_MS,
  VENT_RADIUS, VENT_WARNING_MS, type ConveyorBelt, type IndustrialPress,
  type LavaVent, type WorldLawState,
} from "./worldLaws";

/** Atlas cells of public/assets/forged/laws.webp, packed by art/blender/pack_celestial.py. */
export const LAW_CELLS = {
  plasma: [0, 0, 1024, 256], disc: [0, 256, 512, 512], hole: [512, 256, 384, 384],
  gate: [896, 256, 128, 305], meteor: [512, 640, 256, 256], rift: [768, 640, 256, 208],
  streak: [768, 848, 256, 64], wormhole: [0, 768, 288, 288], magma: [288, 768, 224, 224],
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

const TILE = 480;
/** Accelerator rings the current runs through, at fixed places of the map. */
const GATES = [160, 580, 1_020, 1_440] as const;
const STREAKS = 15;
const streakLoop = () => WORLD_WIDTH + 300;
const wrap = (value: number, size: number) => ((value % size) + size) % size;

/** The clock of a current only counts forward: this remembers which way each stretch went. */
const flows = new WeakMap<ConveyorBelt, { seen: number; offset: number }>();
const flowOf = (belt: ConveyorBelt, travel: number): number => {
  const flow = flows.get(belt) ?? { seen: travel, offset: 0 };
  flow.offset += Math.max(0, travel - flow.seen) * belt.direction;
  flow.seen = travel;
  flows.set(belt, flow);
  return flow.offset;
};

const rivers = new WeakMap<HTMLCanvasElement, CanvasPattern>();
/** A pattern and not a row of tiles: translucent tiles show a line where they meet. */
const riverPattern = (ctx: CanvasRenderingContext2D, tamed: boolean): CanvasPattern | null => {
  const tile = getTintedCell("laws", LAW_CELLS.plasma, "#ffb52e", tamed ? 1 : 0);
  if (!tile) return null;
  const known = rivers.get(tile);
  if (known) return known;
  const pattern = ctx.createPattern(tile, "repeat");
  if (pattern) rivers.set(tile, pattern);
  return pattern;
};

const gateSize = (belt: ConveyorBelt) => {
  const height = belt.half * 2 + 46;
  return { height, width: height * LAW_CELLS.gate[2] / LAW_CELLS.gate[3] };
};

/** A river of plasma between magnetic rings: everything inside goes with it. */
const drawCurrent = (
  ctx: CanvasRenderingContext2D, art: HTMLImageElement | null, belt: ConveyorBelt,
  state: WorldLawState, view: LawView, lite: boolean, tamed: boolean,
) => {
  const top = belt.y - belt.half - 10;
  const height = belt.half * 2 + 20;
  if (top > view.bottom + 20 || top + height < view.top - 20) return;
  const left = Math.max(0, view.left);
  const right = Math.min(WORLD_WIDTH, view.right);
  if (right <= left) return;
  const offset = flowOf(belt, state.beltTravel);
  const untilTurn = BELT_PERIOD_MS - state.beltClockMs;
  const turning = untilTurn < BELT_WARNING_MS && !state.taming.active;
  const pulse = turning ? 0.5 + 0.5 * Math.sin(untilTurn * 0.024) : 0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, height);
  ctx.clip();
  if (art) {
    const river = riverPattern(ctx, tamed);
    const layer = (speed: number, shift: number, flip: boolean) => {
      if (!river) return;
      const [, , width, tall] = LAW_CELLS.plasma;
      river.setTransform(new DOMMatrix([TILE / width, 0, 0, (flip ? -1 : 1) * height / tall,
        wrap(offset * speed + shift, TILE), flip ? top + height : top]));
      ctx.fillStyle = river;
      ctx.fillRect(left, top, right - left, height);
    };
    ctx.globalAlpha = lite ? 0.72 : 0.6;
    layer(1, 0, false);
    if (!lite) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.34;
      layer(1.9, 210, true);
    }
    // Particles at full speed: their heads say where the current goes.
    const streak = LAW_CELLS.streak;
    const gold = tamed ? getTintedCell("laws", streak, "#ffd166") : null;
    ctx.globalAlpha = turning ? 0.35 : 0.9;
    for (let index = 0; index < (lite ? 8 : STREAKS); index += 1) {
      const length = 74 + (index * 37) % 62;
      const x = wrap(index * 431 + offset * (2.1 + (index % 4) * 0.45), streakLoop()) - 150;
      if (x + length < left || x - length > right) continue;
      const y = belt.y + (((index * 53) % 100) / 100 - 0.5) * belt.half * 1.6;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(belt.direction, 1);
      if (gold) ctx.drawImage(gold, -length / 2, -9, length, 18);
      else blit(ctx, art, "streak", -length / 2, -9, length, 18);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  } else {
    // Same place and size while the plasma arrives, without hard edges.
    const glow = ctx.createLinearGradient(0, top, 0, top + height);
    glow.addColorStop(0, "rgba(47,110,216,0)");
    glow.addColorStop(0.5, "rgba(80,150,255,0.5)");
    glow.addColorStop(1, "rgba(47,110,216,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(left, top, right - left, height);
  }
  if (turning) {
    // The current dies out and arrows of light show where it will go next.
    ctx.strokeStyle = `rgba(254,215,170,${(0.4 + pulse * 0.6).toFixed(3)})`;
    ctx.lineWidth = 4;
    ctx.lineJoin = ctx.lineCap = "round";
    const toward = -belt.direction;
    const slide = ((BELT_WARNING_MS - untilTurn) * 0.12 * toward) % 150;
    for (let x = Math.floor(left / 150) * 150 - 150; x < right + 150; x += 150) {
      ctx.beginPath();
      for (const lag of [0, 15]) {
        ctx.moveTo(x + slide - (10 + lag) * toward, belt.y - 17);
        ctx.lineTo(x + slide + (8 - lag) * toward, belt.y);
        ctx.lineTo(x + slide - (10 + lag) * toward, belt.y + 17);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
  if (!art) return;
  const size = gateSize(belt);
  for (const x of GATES) {
    if (x + size.width < view.left || x - size.width > view.right) continue;
    if (!lite) drawGlow(ctx, x, belt.y, size.height * 0.72,
      turning ? "#fb923c" : tamed ? "#ffb52e" : "#3f8dff", turning ? 0.25 + pulse * 0.45 : 0.36);
    blit(ctx, art, "gate", x - size.width / 2, belt.y - size.height / 2, size.width, size.height);
  }
};

const drawImpactZone = (
  ctx: CanvasRenderingContext2D, press: IndustrialPress, time: number, tamed: boolean,
) => {
  const warning = press.phase === "WARN" ? 1 - press.remainingMs / PRESS_WARNING_MS : 0;
  const { x, y } = press;
  const w = PRESS_HALF_WIDTH;
  const h = PRESS_HALF_HEIGHT;
  ctx.save();
  if (press.phase === "WARN") {
    ctx.fillStyle = tamed ? `rgba(255,209,102,${0.16 + warning * 0.2})`
      : `rgba(239,68,68,${0.14 + warning * 0.24})`;
    ctx.beginPath();
    ctx.roundRect(x - w, y - h, w * 2, h * 2, 16);
    ctx.fill();
  }
  ctx.globalAlpha = press.phase === "IDLE" ? 0.38 : 0.75 + 0.25 * Math.sin(time * 0.02);
  ctx.strokeStyle = press.phase === "IDLE" ? "#8fb7ff" : tamed ? "#fbbf24" : "#ff485c";
  ctx.lineWidth = press.phase === "IDLE" ? 2 : 3.5;
  ctx.lineCap = "round";
  const c = 24, r = 16;
  ctx.beginPath();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.moveTo(x + sx * w, y + sy * (h - c));
    ctx.lineTo(x + sx * w, y + sy * (h - r));
    ctx.quadraticCurveTo(x + sx * w, y + sy * h, x + sx * (w - r), y + sy * h);
    ctx.lineTo(x + sx * (w - c), y + sy * h);
  }
  ctx.stroke();
  ctx.restore();
};

/** Iron torn out of the belt by the current: it falls burning, hits and breaks apart. */
const drawMeteor = (
  ctx: CanvasRenderingContext2D, art: HTMLImageElement, press: IndustrialPress, tamed: boolean,
) => {
  const fire = tamed ? "#ffd166" : "#ff7a1f";
  const body = PRESS_HALF_WIDTH * 1.95;
  if (press.phase === "IDLE") {
    const age = (PRESS_IDLE_MS - press.remainingMs) / 620;
    if (age < 0 || age >= 1) return;
    drawGlow(ctx, press.x, press.y, 96 * (1 - age * 0.4), fire, (1 - age) * 0.8);
    ctx.save();
    ctx.globalAlpha = (1 - age) ** 1.5;
    for (let index = 0; index < 6; index += 1) {
      const angle = index * 1.047 + 0.4;
      const far = 18 + age * (62 + index * 9);
      const size = body * (0.42 - index * 0.03) * (1 - age * 0.5);
      ctx.save();
      ctx.translate(press.x + Math.cos(angle) * far, press.y + Math.sin(angle) * far * 0.75);
      ctx.rotate(angle * 3 + age * 2.4);
      blit(ctx, art, "meteor", -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.restore();
    return;
  }
  const progress = press.phase === "WARN" ? 1 - press.remainingMs / PRESS_WARNING_MS : 1;
  // It comes from far away: small and slow at first, then all at once.
  const away = (1 - progress) ** 0.72;
  const x = press.x + away * 210;
  const y = press.y - away * 330;
  const size = body * (0.34 + 0.66 * progress ** 1.5);
  const alpha = Math.min(1, progress * 3.2);
  if (press.phase === "WARN") {
    for (let index = 9; index > 0; index -= 1) {
      drawGlow(ctx, x + index * size * 0.13, y - index * size * 0.205,
        size * (0.62 - index * 0.045), index < 4 ? "#ffd98a" : fire, alpha * (0.62 - index * 0.05));
    }
  } else {
    const blast = 1 - press.remainingMs / PRESS_SLAM_MS;
    drawGlow(ctx, press.x, press.y, 120 + blast * 60, "#fff1c4", 0.95 * (1 - blast * 0.6));
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - blast);
    ctx.strokeStyle = tamed ? "#ffe3a3" : "#ffb27a";
    ctx.lineWidth = 7 * (1 - blast) + 1;
    ctx.beginPath();
    ctx.ellipse(press.x, press.y, 40 + blast * 92, 30 + blast * 66, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(progress * 1.6);
  blit(ctx, art, "meteor", -size / 2, -size / 2, size, size);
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
    const wide = size * 1.12;
    blit(ctx, art, "rift", vent.x - wide / 2, vent.y - wide * 0.41, wide, wide * 0.8125);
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

/** Everything that floats under the fight: drawn before resources and enemies. */
export const drawWorldLawFloor = (
  ctx: CanvasRenderingContext2D, state: WorldLawState, time: number, view: LawView,
  /** Low quality keeps the shape of every rule and drops the extra light. */
  lite = false,
): void => {
  if (state.law === "NONE") return;
  const art = getForgedArt("laws");
  if (state.law === "CONVEYOR") {
    state.belts.forEach((belt, index) =>
      drawCurrent(ctx, art, belt, state, view, lite, state.taming.active?.index === index));
    state.presses.forEach((press, index) =>
      drawImpactZone(ctx, press, time, state.taming.active?.index === index));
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
      blit(ctx, art, "hole", -96, -92, 192, 192);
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

/** Pieces that pass above the fighters: rings, meteors and flares. */
export const drawWorldLawOverlay = (
  ctx: CanvasRenderingContext2D, state: WorldLawState, time: number,
): void => {
  if (state.law === "CONVEYOR") {
    const art = getForgedArt("laws");
    if (!art) return;
    // The near half of each ring passes over whoever crosses it.
    const [sx, sy, sw, sh] = LAW_CELLS.gate;
    for (const belt of state.belts) {
      const size = gateSize(belt);
      for (const x of GATES) {
        ctx.drawImage(art, sx, sy, sw * 0.47, sh,
          x - size.width / 2, belt.y - size.height / 2, size.width * 0.47, size.height);
      }
    }
    state.presses.forEach((press, index) =>
      drawMeteor(ctx, art, press, state.taming.active?.index === index));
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
