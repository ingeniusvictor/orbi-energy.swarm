import { getActiveLanguage } from "../i18n";
import { drawGlow, getForgedArt } from "./forgedArt";
import { drawForgedOrbi } from "./forgedOrbis";
import { getEvo8VisualStage } from "./orbiEvolution";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import { ECHO_DASH_MS, ECHO_DASH_SPEED, ECHO_REEL_MS, ECHO_WINDUP_MS, echoOrbPosition } from "./runEcho";
import {
  CARTOGRAPHER_BROKEN_MS, CARTOGRAPHER_SURVEY_MS, CARTOGRAPHER_VOLLEY_WARNING_MS,
  CORRUPT_KNEEL_MS, CORRUPT_PURIFY_MS, CORRUPT_PURIFY_RANGE, projectHolograms,
  THIEF_FLEE_MS, THIEF_LATCH_MS,
} from "./swarmRaiders";
import type { Enemy, OrbiMember } from "./types";

const CELL = 224;
const HALF_FRAME = 2.2;
/** Row 6 of foes.webp. */
export const RAIDER_CELLS = { thief: [0, 5], cartographer: [1, 5], shell: [2, 5], echo: [3, 5] } as const;
type Point = { x: number; y: number };

const say = (es: string, en: string) => (getActiveLanguage() === "es" ? es : en);

const body = (ctx: CanvasRenderingContext2D, cell: keyof typeof RAIDER_CELLS, size: number): boolean => {
  const art = getForgedArt("foes");
  if (!art) return false;
  const [column, row] = RAIDER_CELLS[cell];
  const half = size * HALF_FRAME;
  ctx.drawImage(art, column * CELL, row * CELL, CELL, CELL, -half, -half, half * 2, half * 2);
  return true;
};

const label = (ctx: CanvasRenderingContext2D, text: string, y: number, color: string) => {
  ctx.font = "800 10px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 3.5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(3,7,18,0.9)";
  ctx.strokeText(text, 0, y);
  ctx.fillStyle = color;
  ctx.fillText(text, 0, y);
};

const arc = (
  ctx: CanvasRenderingContext2D, radius: number, ratio: number, color: string, width: number,
) => {
  ctx.lineCap = "round";
  ctx.lineWidth = width + 2;
  ctx.strokeStyle = "rgba(3,7,18,0.7)";
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, ratio)));
  ctx.stroke();
};

const healthBar = (ctx: CanvasRenderingContext2D, enemy: Enemy, y: number, color: string) => {
  if (enemy.health >= enemy.maxHealth) return;
  const width = enemy.size * 2.4;
  ctx.fillStyle = "rgba(3,7,18,0.85)";
  ctx.fillRect(-width / 2 - 1, y - 1, width + 2, 5);
  ctx.fillStyle = color;
  ctx.fillRect(-width / 2, y, width * Math.max(0, enemy.health / enemy.maxHealth), 3);
};

const still = (member: Partial<OrbiMember> & Pick<OrbiMember, "energyId" | "color">) => ({
  evolutionStage: 1, flashTicks: 0, x: 0, y: 0, targetX: 0, targetY: 0, ...member,
}) as Parameters<typeof drawForgedOrbi>[1];

const drawThief = (ctx: CanvasRenderingContext2D, enemy: Enemy, time: number) => {
  const state = enemy.thief;
  if (!state) return;
  const heading = Math.atan2(state.headingY, state.headingX || 0.001);
  const size = enemy.size;
  if (state.captive) {
    drawGlow(ctx, 0, 0, size * 3.1, state.captive.color, 0.5 + 0.15 * Math.sin(time * 0.012));
  }
  ctx.save();
  ctx.rotate(heading);
  // Wings beat faster while it runs with the loot.
  const beat = Math.sin(time * (state.phase === "FLEE" ? 0.03 : 0.012));
  ctx.scale(1, 0.94 + beat * 0.08);
  if (!body(ctx, "thief", size)) {
    ctx.fillStyle = "#54467e";
    ctx.beginPath();
    ctx.moveTo(size * 1.3, 0);
    ctx.lineTo(-size, size);
    ctx.lineTo(-size, -size);
    ctx.fill();
  }
  ctx.restore();
  if (state.captive) {
    // The loot glows inside the cage on its back.
    ctx.save();
    ctx.translate(-Math.cos(heading) * 0.8 * size, -Math.sin(heading) * 0.8 * size);
    ctx.scale(0.74, 0.74);
    drawForgedOrbi(ctx, still({ ...state.captive, x: 0, y: 0, targetX: 0, targetY: 0 }), 0, time, 0);
    ctx.restore();
  }
  if (state.phase === "LATCH") arc(ctx, size * 1.7, 1 - state.timerMs / THIEF_LATCH_MS, "#c6ff3d", 3);
  if (state.phase === "FLEE") {
    const left = state.timerMs / THIEF_FLEE_MS;
    arc(ctx, size * 1.9, left, left < 0.3 ? "#f87171" : "#c6ff3d", 3);
    label(ctx, `${say("Rescátalo", "Rescue it")} ${Math.ceil(state.timerMs / 1000)}`, -size * 2.3, "#ecfccb");
  }
  healthBar(ctx, enemy, size * 2.15, "#c6ff3d");
};

const drawCorrupt = (ctx: CanvasRenderingContext2D, enemy: Enemy, time: number) => {
  const state = enemy.corrupt;
  if (!state) return;
  const energy = getCollectibleEnergyDefinition(state.energyId);
  const kneeling = state.phase === "KNEEL";
  const progress = kneeling ? state.purifyMs / CORRUPT_PURIFY_MS : 0;
  if (kneeling) {
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.lineDashOffset = -time * 0.02;
    ctx.lineWidth = 2;
    ctx.strokeStyle = energy.color;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(0, 0, CORRUPT_PURIFY_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.08 + progress * 0.16;
    ctx.fillStyle = energy.color;
    ctx.fill();
    ctx.restore();
  }
  drawGlow(ctx, 0, 0, enemy.size * (2.6 + progress), kneeling ? energy.color : "#ff2f7d", 0.55);
  ctx.save();
  ctx.scale(1.12, 1.12);
  drawForgedOrbi(ctx, still({
    energyId: state.energyId, color: energy.color, evolutionStage: getEvo8VisualStage(state.level),
  }), 1, time, 0);
  ctx.restore();
  if (!kneeling) {
    // The energy underneath is still there, only dimmed.
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#1a0620";
    ctx.beginPath();
    ctx.arc(0, 0, enemy.size * 1.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.rotate(time * 0.0011 * state.spin);
  ctx.globalAlpha = kneeling ? 0.75 * (1 - progress) : 1;
  const grow = 1 + progress * 0.5 + (kneeling ? 0 : Math.sin(time * 0.006) * 0.04);
  ctx.scale(grow, grow);
  body(ctx, "shell", enemy.size * 1.12);
  ctx.restore();
  ctx.globalAlpha = 1;
  if (kneeling) {
    arc(ctx, enemy.size * 1.9, progress > 0 ? progress : state.timerMs / CORRUPT_KNEEL_MS,
      progress > 0 ? "#bbf7d0" : "#94a3b8", 3.4);
    label(ctx, say("Acércate y purifícalo", "Move close to purify"), -enemy.size * 2.6, "#dcfce7");
  } else {
    healthBar(ctx, enemy, enemy.size * 2, "#ff5c9a");
  }
};

const drawCartographer = (
  ctx: CanvasRenderingContext2D, enemy: Enemy, time: number, player: Point,
) => {
  const state = enemy.cartographer;
  if (!state) return;
  const size = enemy.size;
  const holograms = projectHolograms(state, enemy, player, time);
  const warning = state.phase === "MIRROR" && state.volleyMs < CARTOGRAPHER_VOLLEY_WARNING_MS;
  for (const hologram of holograms) {
    const x = hologram.x - enemy.x;
    const y = hologram.y - enemy.y;
    if (warning) {
      ctx.strokeStyle = "rgba(248,113,113,0.5)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(player.x - enemy.x, player.y - enemy.y);
      ctx.stroke();
    }
    drawGlow(ctx, x, y, 22, warning ? "#f87171" : "#59efff", 0.65);
    ctx.strokeStyle = warning ? "#fecaca" : "#a5f3fc";
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.65 + 0.25 * Math.sin(time * 0.02 + x);
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.save();
  const broken = state.phase === "BROKEN";
  ctx.rotate(broken ? 0.5 + Math.sin(time * 0.03) * 0.06 : time * (state.phase === "SURVEY" ? 0.004 : 0.0009));
  if (broken) ctx.globalAlpha = 0.85;
  if (!body(ctx, "cartographer", size)) {
    ctx.strokeStyle = "#e4bd62";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (state.phase === "MIRROR") {
    ctx.strokeStyle = "rgba(165,243,252,0.85)";
    ctx.fillStyle = "rgba(89,239,255,0.10)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = i * Math.PI / 3 + time * 0.0006;
      ctx.lineTo(Math.cos(a) * size * 2, Math.sin(a) * size * 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    label(ctx, say("Cambia de formación", "Change formation"), -size * 2.35, "#cffafe");
  } else if (state.phase === "SURVEY") {
    arc(ctx, size * 1.9, 1 - state.timerMs / CARTOGRAPHER_SURVEY_MS, "#59efff", 3);
    label(ctx, say("Copiando tu formación", "Copying your formation"), -size * 2.35, "#cffafe");
  } else {
    arc(ctx, size * 1.9, state.timerMs / CARTOGRAPHER_BROKEN_MS, "#fde047", 3);
    drawGlow(ctx, 0, 0, size * 1.5, "#fde047", 0.6);
    label(ctx, say("Mapa roto", "Map broken"), -size * 2.35, "#fef9c3");
  }
  healthBar(ctx, enemy, size * 2.2, broken ? "#fde047" : "#59efff");
};

const drawEcho = (
  ctx: CanvasRenderingContext2D, enemy: Enemy, time: number, player: Point,
) => {
  const state = enemy.echo;
  if (!state) return;
  const size = enemy.size;
  if (state.phase === "WINDUP" || state.phase === "DASH") {
    // The whole path is announced before it moves.
    const charge = state.phase === "WINDUP" ? 1 - state.timerMs / ECHO_WINDUP_MS : 1;
    const reach = ECHO_DASH_SPEED * (ECHO_DASH_MS / 16.6) + 26;
    ctx.save();
    ctx.rotate(Math.atan2(state.dashY, state.dashX));
    ctx.fillStyle = `rgba(255,72,92,${0.12 + charge * 0.2})`;
    ctx.fillRect(0, -26, reach, 52);
    ctx.strokeStyle = "#ff485c";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -26, reach, 52);
    ctx.fillStyle = "rgba(255,150,190,0.4)";
    ctx.fillRect(0, -26, reach * charge, 52);
    ctx.restore();
  }
  drawGlow(ctx, 0, 0, size * 3.2, "#ff2f7d", 0.5 + 0.1 * Math.sin(time * 0.008));
  for (let index = 0; index < state.alive; index += 1) {
    const orb = state.record.orbs[index];
    const at = echoOrbPosition(state, index, enemy, player, time);
    const energy = getCollectibleEnergyDefinition(orb.energyId);
    ctx.save();
    ctx.translate(at.x - enemy.x, at.y - enemy.y);
    drawGlow(ctx, 0, 0, 20, "#ff2f7d", 0.7);
    drawForgedOrbi(ctx, still({ energyId: orb.energyId, color: energy.color,
      evolutionStage: getEvo8VisualStage(orb.level) }), index, time, 0);
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = "#1a0620";
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  const lean = state.phase === "DASH" ? state.dashX * 0.35 : Math.sin(time * 0.003) * 0.05;
  ctx.translate(0, state.phase === "REEL" ? 0 : Math.sin(time * 0.004) * 2);
  ctx.rotate(lean + (state.phase === "REEL" ? Math.sin(time * 0.02) * 0.12 : 0));
  body(ctx, "echo", size);
  // Its gaze sits where ENERGY's eyes are in the render.
  const gaze = state.phase === "REEL" ? 0.35 : 0.9;
  drawGlow(ctx, -0.43 * size, 0.165 * size, size * 0.36, "#ff2f5a", gaze);
  drawGlow(ctx, 0.18 * size, 0.195 * size, size * 0.36, "#ff2f5a", gaze);
  ctx.restore();
  if (state.phase === "REEL") {
    arc(ctx, size * 1.7, state.timerMs / ECHO_REEL_MS, "#fde047", 3);
    label(ctx, say("Expuesto", "Exposed"), -size * 2.1, "#fef9c3");
  } else {
    label(ctx, say(`TU ECO DEL SECTOR ${state.record.sector}`, `YOUR ECHO FROM SECTOR ${state.record.sector}`),
      -size * 2.1, "#fecdd3");
  }
  const width = size * 3.4;
  ctx.fillStyle = "rgba(3,7,18,0.9)";
  ctx.fillRect(-width / 2 - 2, size * 1.75, width + 4, 8);
  ctx.fillStyle = "#ff2f7d";
  ctx.fillRect(-width / 2, size * 1.75 + 2, width * Math.max(0, enemy.health / enemy.maxHealth), 4);
};

/** Paints at the enemy's own origin. False for every other hostile. */
export const drawRaider = (
  ctx: CanvasRenderingContext2D, enemy: Enemy, time: number, player: Point,
): boolean => {
  if (!enemy.thief && !enemy.corrupt && !enemy.cartographer && !enemy.echo) return false;
  ctx.save();
  ctx.shadowBlur = 0;
  if (enemy.thief) drawThief(ctx, enemy, time);
  else if (enemy.corrupt) drawCorrupt(ctx, enemy, time);
  else if (enemy.echo) drawEcho(ctx, enemy, time, player);
  else drawCartographer(ctx, enemy, time, player);
  if (enemy.flashTicks > 0) drawGlow(ctx, 0, 0, enemy.size * 1.7, "#ffffff", 0.5);
  ctx.restore();
  return true;
};

/** Points to a stolen or kneeling ORBI that is outside the screen. */
export const drawRaiderGuides = (
  ctx: CanvasRenderingContext2D, enemies: readonly Enemy[], time: number,
  view: { left: number; right: number; top: number; bottom: number },
): void => {
  for (const enemy of enemies) {
    if (enemy.isDead) continue;
    const captive = enemy.thief?.captive;
    const kneeling = enemy.corrupt?.phase === "KNEEL" ? enemy.corrupt : null;
    if (!captive && !kneeling) continue;
    if (enemy.x > view.left && enemy.x < view.right &&
        enemy.y > view.top && enemy.y < view.bottom) continue;
    const pad = 44;
    const x = Math.max(view.left + pad, Math.min(view.right - pad, enemy.x));
    const y = Math.max(view.top + pad + 12, Math.min(view.bottom - pad, enemy.y));
    const energyId = captive?.energyId ?? kneeling?.energyId;
    if (!energyId) continue;
    const color = getCollectibleEnergyDefinition(energyId).color;
    const angle = Math.atan2(enemy.y - y, enemy.x - x);
    const pulse = 1 + Math.sin(time * 0.012) * 0.08;
    ctx.save();
    ctx.translate(x, y);
    drawGlow(ctx, 0, 0, 40, color, 0.8);
    ctx.fillStyle = "rgba(3,7,18,0.8)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 21 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawForgedOrbi(ctx, still({ energyId, color }), 0, time, 0);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(36 * pulse, 0);
    ctx.lineTo(25, 9);
    ctx.lineTo(25, -9);
    ctx.fill();
    ctx.restore();
  }
};
