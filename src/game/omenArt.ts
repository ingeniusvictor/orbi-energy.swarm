import { drawGlow } from "./forgedArt";
import type { RankedOmen } from "./omens";
import type { Enemy } from "./types";

/** Danger speaks one colour in the whole game; shelter speaks the opposite one. */
const DANGER = "255,72,92";
const EDGE = "255,214,204";
const SHELTER = "94,234,212";

const capsule = (ctx: CanvasRenderingContext2D, reach: number, half: number) => {
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.lineTo(Math.max(0, reach - half), -half);
  ctx.arc(Math.max(0, reach - half), 0, half, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(0, half);
  ctx.closePath();
};

const drawLane = (ctx: CanvasRenderingContext2D, { omen, threatens }: RankedOmen, time: number) => {
  ctx.rotate(omen.angle);
  const filled = omen.reach * omen.progress;
  if (omen.soft) {
    // The aim of a slow shot: a thin line with a bead that reaches the end.
    ctx.strokeStyle = `rgba(${DANGER},${threatens ? 0.55 : 0.3})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(omen.reach, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(${EDGE},0.9)`;
    ctx.beginPath();
    ctx.arc(14 + (omen.reach - 14) * omen.progress, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (omen.active) {
    const beat = 0.85 + 0.15 * Math.sin(time * 0.05);
    ctx.fillStyle = `rgba(${DANGER},${0.42 * beat})`;
    capsule(ctx, omen.reach, omen.half);
    ctx.fill();
    ctx.fillStyle = `rgba(255,132,128,${0.85 * beat})`;
    ctx.fillRect(0, -omen.half * 0.5, omen.reach, omen.half);
    ctx.fillStyle = "#fff4ee";
    ctx.fillRect(0, -omen.half * 0.2, omen.reach, omen.half * 0.4);
    return;
  }
  ctx.fillStyle = `rgba(${DANGER},${threatens ? 0.2 : 0.11})`;
  capsule(ctx, omen.reach, omen.half);
  ctx.fill();
  ctx.fillStyle = `rgba(${DANGER},${threatens ? 0.4 : 0.24})`;
  ctx.fillRect(0, -omen.half, filled, omen.half * 2);
  ctx.strokeStyle = `rgba(${DANGER},${threatens ? 1 : 0.6})`;
  ctx.lineWidth = threatens ? 2.8 : 1.6;
  ctx.setLineDash(threatens ? [] : [9, 7]);
  capsule(ctx, omen.reach, omen.half);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = `rgba(${EDGE},${threatens ? 1 : 0.65})`;
  ctx.fillRect(filled - 2, -omen.half, 3, omen.half * 2);
};

const drawRound = (ctx: CanvasRenderingContext2D, { omen, threatens }: RankedOmen) => {
  const wedge = omen.shape === "CONE";
  const outline = (reach: number) => {
    ctx.beginPath();
    if (wedge) ctx.moveTo(0, 0);
    ctx.arc(0, 0, Math.max(0.5, reach), wedge ? omen.angle - omen.half : 0,
      wedge ? omen.angle + omen.half : Math.PI * 2);
    if (wedge) ctx.closePath();
  };
  const strong = threatens && !omen.soft;
  ctx.fillStyle = `rgba(${DANGER},${omen.active ? (omen.soft ? 0.14 : 0.36) : strong ? 0.18 : 0.09})`;
  outline(omen.reach);
  ctx.fill();
  if (!omen.active) {
    ctx.fillStyle = `rgba(${DANGER},${omen.soft ? 0.09 : strong ? 0.4 : 0.24})`;
    outline(omen.reach * omen.progress);
    ctx.fill();
  }
  ctx.strokeStyle = `rgba(${DANGER},${strong || omen.active ? 1 : 0.6})`;
  ctx.lineWidth = strong ? 2.8 : 1.6;
  ctx.setLineDash(strong || omen.active ? [] : [9, 7]);
  outline(omen.reach);
  ctx.stroke();
  ctx.setLineDash([]);
};

const drawShelter = (ctx: CanvasRenderingContext2D, { omen }: RankedOmen, time: number) => {
  // Everything burns except one lane: the lane is what must be found at a glance.
  ctx.fillStyle = `rgba(${DANGER},${omen.active ? 0.26 : 0.08 + omen.progress * 0.12})`;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, omen.reach, omen.angle + omen.half, omen.angle - omen.half + Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(${SHELTER},${0.16 + 0.05 * Math.sin(time * 0.012)})`;
  ctx.strokeStyle = `rgba(${SHELTER},0.95)`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, omen.reach, omen.angle - omen.half, omen.angle + omen.half);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};

const drawPath = (ctx: CanvasRenderingContext2D, { omen, threatens }: RankedOmen) => {
  const points = omen.points ?? [];
  if (points.length < 2) return;
  const trace = (count: number) => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < count; index += 1) ctx.lineTo(points[index].x, points[index].y);
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = omen.half * 2;
  ctx.strokeStyle = `rgba(${DANGER},${threatens ? 0.3 : 0.18})`;
  trace(points.length);
  ctx.stroke();
  ctx.strokeStyle = `rgba(${DANGER},${threatens ? 0.55 : 0.34})`;
  trace(Math.max(2, Math.ceil(points.length * omen.progress)));
  ctx.stroke();
};

/** Painted on the ground, under every fighter. */
export const drawOmens = (
  ctx: CanvasRenderingContext2D, ranked: readonly RankedOmen[], time: number, lite: boolean,
): void => {
  // The most urgent ones are painted last, on top.
  for (let index = ranked.length - 1; index >= 0; index -= 1) {
    const item = ranked[index];
    const { omen } = item;
    ctx.save();
    if (omen.shape === "PATH") { drawPath(ctx, item); ctx.restore(); continue; }
    ctx.translate(omen.x, omen.y);
    if (omen.shape === "LANE") drawLane(ctx, item, time);
    else if (omen.shape === "SHELTER") drawShelter(ctx, item, time);
    else if (omen.shape === "RING" && omen.active) {
      ctx.strokeStyle = `rgba(${DANGER},0.5)`;
      ctx.lineWidth = omen.half * 2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, omen.reach), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(${EDGE},0.95)`;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else drawRound(ctx, item);
    ctx.restore();
    if (!lite && omen.active && omen.shape === "LANE") drawGlow(ctx, omen.x, omen.y, 90, "#ff485c", 0.8);
  }
};

/** An enemy out of place wears a broken gold ring: anything that hits there hits it. */
export const drawDisplacedMarks = (
  ctx: CanvasRenderingContext2D, enemies: readonly Enemy[], nowMs: number,
): void => {
  ctx.save();
  ctx.strokeStyle = "#ffd166";
  ctx.lineCap = "round";
  ctx.lineWidth = 2.6;
  for (const enemy of enemies) {
    const left = (enemy.displacedUntilMs ?? 0) - nowMs;
    if (enemy.isDead || left <= 0) continue;
    ctx.globalAlpha = Math.min(0.95, left / 350);
    const radius = enemy.size + 9;
    const spin = nowMs * 0.009;
    ctx.beginPath();
    for (let part = 0; part < 3; part += 1) {
      const from = spin + part * Math.PI * 2 / 3;
      ctx.moveTo(enemy.x + Math.cos(from) * radius, enemy.y + Math.sin(from) * radius);
      ctx.arc(enemy.x, enemy.y, radius, from, from + 1.15);
    }
    ctx.stroke();
  }
  ctx.restore();
};
