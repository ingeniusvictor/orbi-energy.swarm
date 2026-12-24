import { drawGlow, getForgedArt } from "./forgedArt";
import {
  EBB_MS, GALAXY_REACH, MAGMA_DELAY_MS, PLANT_BY_ID, RING_MAX, RING_REACH, SAIL_GRAZES, SAIL_MS,
  STAR_ORBIT, TIDE_REACH, WIND_REACH, type PlantState, type PowerPlant,
} from "./powerPlants";
import { ANATOMY_PLACES, type AnatomyState } from "./swarmAnatomy";
import { anatomyColor, writeSwarmNotice } from "./swarmAnatomyArt";
import { RELIC_CELL, RELIC_COLUMNS, UPGRADE_RELICS } from "./upgradeRelics";
import { LAW_CELLS } from "./worldLawArt";

interface Point { x: number; y: number }
interface View { left: number; top: number; right: number; bottom: number }
const TURN = Math.PI * 2;
/** The three energies at work, joined like a constellation around ENERGY. */
const STARS_AT = 84;

const arc = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, from = 0, to = TURN) => {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, radius), from, to);
  ctx.stroke();
};

const law = (
  ctx: CanvasRenderingContext2D, cell: keyof typeof LAW_CELLS, x: number, y: number,
  width: number, height: number, turn = 0,
) => {
  const art = getForgedArt("laws");
  if (!art) return;
  const [sx, sy, sw, sh] = LAW_CELLS[cell];
  ctx.save();
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  ctx.drawImage(art, sx, sy, sw, sh, -width / 2, -height / 2, width, height);
  ctx.restore();
};

/** The star of FOTON's own upgrade, small. */
const star = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, turn: number) => {
  const art = getForgedArt("relics");
  drawGlow(ctx, x, y, size * 0.9, "#ffe9a8", 0.8);
  if (!art) return;
  const { cell } = UPGRADE_RELICS.solar_overcharge;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.drawImage(art, cell % RELIC_COLUMNS * RELIC_CELL, Math.floor(cell / RELIC_COLUMNS) * RELIC_CELL,
    RELIC_CELL, RELIC_CELL, -size / 2, -size / 2, size, size);
  ctx.restore();
};

const drawConstellation = (
  ctx: CanvasRenderingContext2D, state: PlantState, anatomy: AnatomyState, color: string,
  { x, y }: Point, time: number,
) => {
  const wake = Math.min(1, state.litMs / 700);
  const radius = STARS_AT * (1.7 - 0.7 * wake);
  const points = ANATOMY_PLACES.map((place, index) => {
    const angle = time * 0.0004 - Math.PI / 2 + index * TURN / 3;
    return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius, energy: anatomy.places[place] };
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.3 * wake;
  ctx.beginPath();
  points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  ctx.closePath();
  ctx.stroke();
  // The gauge rides the same orbit: one glance says how close the rule is.
  ctx.globalAlpha = 0.14 * wake;
  ctx.lineWidth = 3;
  arc(ctx, x, y, radius);
  if (state.charge > 0.01) {
    ctx.globalAlpha = (0.55 + 0.4 * state.charge) * wake;
    arc(ctx, x, y, radius, -Math.PI / 2, -Math.PI / 2 + TURN * Math.min(1, state.charge));
  }
  ctx.globalAlpha = wake;
  for (const point of points) {
    const tone = point.energy ? anatomyColor(point.energy) : color;
    drawGlow(ctx, point.x, point.y, 17, tone, 0.95);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2.4, 0, TURN);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

const drawRule = (
  ctx: CanvasRenderingContext2D, state: PlantState, color: string, player: Point, time: number, lite: boolean,
) => {
  const { x, y } = player;
  switch (state.id) {
    case "GREEN_HYDROGEN":
      if (state.charge > 0.25) drawGlow(ctx, x, y, 60 + 40 * state.charge, color, 0.3 * state.charge);
      break;
    case "NUCLEAR": {
      const critical = state.criticalMs > 0;
      drawGlow(ctx, x, y, 66 + 50 * state.charge, critical ? "#ff5a1f" : color, 0.16 + 0.4 * state.charge ** 3);
      if (!critical) break;
      const beat = 0.5 + 0.5 * Math.sin(time * (state.criticalMs < 1_400 ? 0.03 : 0.016));
      ctx.strokeStyle = "#ffd9a0";
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.35 + 0.45 * beat;
      ctx.setLineDash([18, 12]);
      ctx.lineDashOffset = -time * 0.05;
      arc(ctx, x, y, 235);
      ctx.setLineDash([]);
      break;
    }
    case "COMBINED":
      for (const body of state.bodies) {
        const life = Math.min(1, body.ageMs / 260, (body.lifeMs - body.ageMs) / 420);
        ctx.globalAlpha = Math.max(0, life);
        drawGlow(ctx, body.x, body.y, GALAXY_REACH * 0.95, "#ff9d5c", 0.5);
        law(ctx, "disc", body.x, body.y, GALAXY_REACH * 1.9 * life, GALAXY_REACH * 1.9 * life, -time * 0.006);
        ctx.strokeStyle = "#ffe0bd";
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.3 * life;
        for (let arm = 0; arm < (lite ? 1 : 3); arm += 1) {
          const from = -time * 0.007 + arm * TURN / 3;
          arc(ctx, body.x, body.y, GALAXY_REACH * (0.74 + arm * 0.1), from, from + 1.5);
        }
      }
      break;
    case "FUSION": {
      const resting = state.clockMs > 0;
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.globalAlpha = resting ? 0.08 : 0.15 + 0.12 * state.charge;
      arc(ctx, x, y, RING_REACH);
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = resting ? 0.15 : 0.6;
      ctx.setLineDash([26, 14]);
      ctx.lineDashOffset = -time * 0.09;
      arc(ctx, x, y, RING_REACH);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      for (let index = 0; index < state.count; index += 1) {
        const angle = time * 0.0052 + index * TURN / RING_MAX;
        drawGlow(ctx, x + Math.cos(angle) * RING_REACH, y + Math.sin(angle) * RING_REACH, 20, "#ff9df5", 1);
      }
      break;
    }
    case "OFFSHORE": {
      if (!state.target) break;
      const angle = Math.atan2(state.target.y, state.target.x);
      ctx.globalAlpha = 0.5 * state.charge;
      for (let index = 0; index < (lite ? 5 : 10); index += 1) {
        const side = ((index * 61) % 100 / 100 - 0.5) * WIND_REACH * 1.5;
        const along = ((index * 97 + time * 0.55) % (WIND_REACH * 2)) - WIND_REACH;
        const fade = 1 - Math.hypot(side, along) / WIND_REACH;
        if (fade <= 0) continue;
        ctx.globalAlpha = 0.75 * fade * state.charge;
        law(ctx, "streak", x + Math.cos(angle) * along - Math.sin(angle) * side,
          y + Math.sin(angle) * along + Math.cos(angle) * side, 110, 20, angle);
      }
      break;
    }
    case "SOLAR_DISH": {
      const sun = { x, y: y - 74 };
      if (state.charge > 0.05) star(ctx, sun.x, sun.y, 16 + 30 * state.charge, time * 0.0008);
      if (!state.target) break;
      const flicker = 0.85 + 0.15 * Math.sin(time * 0.05);
      const beam = ctx.createLinearGradient(sun.x, sun.y, state.target.x, state.target.y);
      beam.addColorStop(0, "rgba(255,238,170,0.95)");
      beam.addColorStop(1, "rgba(255,160,60,0.75)");
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.strokeStyle = beam;
      for (const [width, alpha] of [[20, 0.16], [9, 0.35], [3, 0.95]] as const) {
        ctx.lineWidth = width * flicker;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.moveTo(sun.x, sun.y);
        ctx.lineTo(state.target.x, state.target.y);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      drawGlow(ctx, state.target.x, state.target.y, 58 * flicker, "#ffb347", 0.9);
      break;
    }
    case "TIDAL": {
      ctx.strokeStyle = color;
      const full = state.clockMs > EBB_MS * 0.8;
      for (let ring = 0; ring < (lite ? 2 : 4); ring += 1) {
        const phase = 1 - (time * 0.00032 + ring / (lite ? 2 : 4)) % 1;
        ctx.lineWidth = full ? 3.4 : 2;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * (full ? 0.55 : 0.32);
        arc(ctx, x, y, 60 + phase * (TIDE_REACH - 60));
      }
      break;
    }
    case "GEOTHERMAL":
      for (const body of state.bodies) {
        const rise = Math.min(1, body.ageMs / MAGMA_DELAY_MS);
        const burst = Math.max(0, (body.ageMs - MAGMA_DELAY_MS) / 420);
        ctx.globalAlpha = 1 - burst;
        drawGlow(ctx, body.x, body.y, 46 + 60 * rise + 50 * burst, "#ff5a1f", 0.75 * rise);
        const size = 44 + 62 * rise * rise + 90 * burst;
        law(ctx, "magma", body.x, body.y, size, size, body.x + time * 0.001);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.7 * (1 - burst);
        arc(ctx, body.x, body.y, 84, -Math.PI / 2, -Math.PI / 2 + TURN * rise);
      }
      break;
    case "SOLAR_SAIL": {
      const blown = state.boostMs / SAIL_MS;
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      for (const side of [-1, 1]) {
        ctx.globalAlpha = 0.25 + 0.6 * blown;
        ctx.lineWidth = 2 + 5 * blown;
        const from = (side < 0 ? Math.PI : 0) - 0.75;
        arc(ctx, x, y, 48 + 8 * blown, from, from + 1.5);
      }
      if (blown > 0) drawGlow(ctx, x, y, 90, color, 0.35 * blown);
      for (let pip = 0; pip < SAIL_GRAZES; pip += 1) {
        const angle = Math.PI / 2 + (pip - (SAIL_GRAZES - 1) / 2) * 0.3;
        ctx.globalAlpha = 1;
        drawGlow(ctx, x + Math.cos(angle) * 62, y + Math.sin(angle) * 62, pip < state.count ? 15 : 7, color, pip < state.count ? 1 : 0.4);
      }
      break;
    }
    case "FLYWHEEL":
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      ctx.lineWidth = 2 + 3 * state.charge;
      for (let blade = 0; blade < 3; blade += 1) {
        const angle = time * 0.004 * (1 + 3 * state.charge) + blade * TURN / 3;
        ctx.globalAlpha = 0.25 + 0.65 * state.charge;
        arc(ctx, x, y, 52 + 6 * state.charge, angle, angle + 0.5 + 1.2 * state.charge);
      }
      if (state.charge > 0.6) drawGlow(ctx, x, y, 80, color, 0.45 * state.charge);
      break;
    case "ENTANGLED": {
      if (!state.twins) break;
      const [one, two] = state.twins;
      const gap = Math.hypot(two.x - one.x, two.y - one.y) || 1;
      const nx = -(two.y - one.y) / gap, ny = (two.x - one.x) / gap;
      const steps = Math.max(8, Math.min(26, Math.round(gap / 16)));
      ctx.strokeStyle = color;
      ctx.lineJoin = "round";
      for (const side of lite ? [1] : [1, -1]) {
        ctx.lineWidth = side > 0 ? 2.6 : 1.5;
        ctx.globalAlpha = side > 0 ? 0.85 : 0.5;
        ctx.beginPath();
        for (let index = 0; index <= steps; index += 1) {
          const t = index / steps;
          const wave = Math.sin(t * Math.PI) * Math.sin(t * 15 - time * 0.012) * 13 * side;
          const px = one.x + (two.x - one.x) * t + nx * wave, py = one.y + (two.y - one.y) * t + ny * wave;
          if (index) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      ctx.lineWidth = 2.2;
      for (const enemy of state.twins) {
        ctx.globalAlpha = 0.9;
        const from = time * 0.003;
        arc(ctx, enemy.x, enemy.y, enemy.size + 11, from, from + 2.2);
        arc(ctx, enemy.x, enemy.y, enemy.size + 11, from + Math.PI, from + Math.PI + 2.2);
        drawGlow(ctx, enemy.x, enemy.y, enemy.size + 34, color, 0.45);
      }
      break;
    }
    case "STAR_CELL":
      for (let index = 0; index < state.count; index += 1) {
        const angle = -time * 0.0021 + index * TURN / Math.max(1, state.count);
        star(ctx, x + Math.cos(angle) * STAR_ORBIT, y + Math.sin(angle) * STAR_ORBIT, 34, time * 0.002);
      }
      break;
    default: break;
  }
  ctx.globalAlpha = 1;
};

/** Under every fighter: which plant the swarm is and what its rule is doing. */
export const drawPlant = (
  ctx: CanvasRenderingContext2D, state: PlantState, anatomy: AnatomyState,
  player: Point, time: number, lite: boolean,
): void => {
  const now = state.id && PLANT_BY_ID.get(state.id);
  if (!now) return;
  ctx.save();
  drawConstellation(ctx, state, anatomy, state.id === "NUCLEAR" && state.criticalMs > 0 ? "#ff8a3d" : now.color, player, time);
  drawRule(ctx, state, now.color, player, time, lite);
  ctx.restore();
};

export interface PlantNotice { plant: PowerPlant; kind: "LIT" | "READY"; ageMs: number }
export const PLANT_NOTICE_MS = 5_200;

export const drawPlantNotice = (
  ctx: CanvasRenderingContext2D, notice: PlantNotice, view: View, language: "es" | "en", compact: boolean,
): void => {
  const { name, rule, color, trio } = notice.plant;
  const es = language === "es";
  writeSwarmNotice(ctx, view, compact, notice.ageMs, PLANT_NOTICE_MS,
    notice.kind === "LIT" ? `${es ? "CENTRAL" : "POWER PLANT"} · ${name[language].toUpperCase()}`
      : `${es ? "YA PUEDES ENCENDER" : "YOU CAN NOW LIGHT"} · ${name[language].toUpperCase()}`,
    notice.kind === "LIT" ? rule[language]
      : `${trio.join(" + ")} — ${es ? "Pausa › Enjambre" : "Pause › Swarm"}`, color);
};
