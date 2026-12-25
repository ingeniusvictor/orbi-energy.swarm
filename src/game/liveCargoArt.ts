import { drawGlow } from "./forgedArt";
import {
  BOLT_MS, BURST_MS, BURST_REACH, CARGO, CARGO_NOTICE_MS, EMBER_PATIENCE_MS, FROST_REACH, type CargoHold, type CargoKind,
} from "./liveCargo";
import { drawLawCell, drawNebula } from "./thirdElementArt";
import { writeSwarmNotice } from "./swarmAnatomyArt";

interface Point { x: number; y: number }
interface View { left: number; top: number; right: number; bottom: number }

const bolt = (ctx: CanvasRenderingContext2D, from: Point, to: Point, seed: number) => {
  const dx = to.x - from.x, dy = to.y - from.y, long = Math.hypot(dx, dy) || 1;
  const steps = Math.max(3, Math.round(long / 26));
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  for (let step = 1; step < steps; step += 1) {
    const aside = Math.sin(seed + step * 12.9) * 13;
    ctx.lineTo(from.x + dx * step / steps - dy / long * aside, from.y + dy * step / steps + dx / long * aside);
  }
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
};

/** What the cargo does to the space around it: each kind can be told apart without reading. */
export const drawCargo = (
  ctx: CanvasRenderingContext2D, hold: CargoHold, carried: readonly (Point & { cargo?: CargoKind })[],
  pilot: Point, time: number, lite: boolean,
): void => {
  if (carried.length === 0 && hold.bolts.length === 0 && hold.bursts.length === 0) return;
  ctx.save();
  if (carried.some(({ cargo }) => cargo === "FROST")) {
    const { color } = CARGO.FROST;
    if (!lite) drawNebula(ctx, "loose", color, pilot.x, pilot.y, FROST_REACH * 2.5, time * 0.0003, 0.34);
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pilot.x, pilot.y, FROST_REACH, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    for (let flake = 0; flake < (lite ? 4 : 9); flake += 1) {
      const angle = flake * 0.698 + time * 0.0004, far = FROST_REACH * (0.45 + 0.5 * ((flake * 0.37 + time * 0.0001) % 1));
      drawGlow(ctx, pilot.x + Math.cos(angle) * far, pilot.y + Math.sin(angle) * far, 9, "#ffffff", 0.75);
    }
  }
  for (const item of carried) {
    if (item.cargo === "VOID") {
      ctx.globalAlpha = 0.95;
      drawLawCell(ctx, "disc", item.x, item.y, 104, -time * 0.0016);
      drawLawCell(ctx, "hole", item.x, item.y, 52, 0);
      ctx.globalAlpha = 1;
    }
    if (item.cargo === "EMBER") {
      const heat = Math.min(1, hold.emberMs / EMBER_PATIENCE_MS);
      drawGlow(ctx, item.x, item.y, 48 + heat * 34, heat >= 1 ? "#ff4d3d" : CARGO.EMBER.color, 0.8);
      ctx.strokeStyle = heat >= 1 ? "#ff4d3d" : "#ffd98a";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(item.x, item.y, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * heat);
      ctx.stroke();
    }
    if (item.cargo === "STORM") {
      for (let spark = 0; spark < 3; spark += 1) {
        const angle = time * 0.011 + spark * 2.1;
        drawGlow(ctx, item.x + Math.cos(angle) * 25, item.y + Math.sin(angle * 1.3) * 25, 10, "#ffffff", 0.9);
      }
    }
  }
  for (const { x, y, kind, ageMs } of hold.bursts) {
    const age = ageMs / BURST_MS, { color } = CARGO[kind], reach = BURST_REACH * Math.min(1, kind === "VOID" ? 1.15 - age : 0.25 + age * 1.1);
    drawGlow(ctx, x, y, BURST_REACH * 1.1, color, 0.85 * (1 - age));
    if (!lite) drawNebula(ctx, kind === "VOID" ? "spiral" : "front", color, x, y, reach * 2.5, (kind === "VOID" ? -1 : 1) * age * 2, 0.75 * (1 - age));
    ctx.globalAlpha = 1 - age;
    ctx.strokeStyle = color;
    ctx.lineWidth = 9 * (1 - age) + 1;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, reach), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.lineJoin = "round";
  for (const { from, to, ageMs } of hold.bolts) {
    ctx.globalAlpha = 1 - ageMs / BOLT_MS * 0.6;
    for (const [width, tone] of [[7, CARGO.STORM.color], [2.4, "#ffffff"]] as const) {
      ctx.strokeStyle = tone;
      ctx.lineWidth = width;
      bolt(ctx, from, to, from.x + to.y);
    }
    ctx.globalAlpha = 1;
    drawGlow(ctx, to.x, to.y, 44, CARGO.STORM.color, 0.9);
  }
  ctx.restore();
};

export const drawCargoNotice = (
  ctx: CanvasRenderingContext2D, hold: CargoHold, view: View, language: "es" | "en", compact: boolean,
): void => {
  if (!hold.notice) return;
  const { name, rule, color } = CARGO[hold.notice.kind];
  writeSwarmNotice(ctx, view, compact, hold.notice.ageMs, CARGO_NOTICE_MS, name[language], rule[language], color);
};
