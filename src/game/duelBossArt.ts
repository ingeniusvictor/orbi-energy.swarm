import { BAR, beatInBar, beatShare, FLY_MS, heldParts, isMute, loose, TAKE_REACH, type CacophonyState } from "./bossCacophony";
import type { ReverseState } from "./bossReverse";
import type { Blow } from "./bossShapes";
import { figureOf } from "./closeUp";
import { drawGlow } from "./forgedArt";
import { drawForgedOrbi, drawForgedOrbiCore } from "./forgedOrbis";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import type { Enemy, OrbiEnergyId, OrbiMember } from "./types";

/** ES-27 — what lands, the reflections of whoever was left out, and a beat that can be seen. */
const TURN = Math.PI * 2, FACE = "Inter, system-ui, sans-serif";
const toneOf = (energy: OrbiEnergyId) => getCollectibleEnergyDefinition(energy).color;

/** The warnings belong to the shared omens; this is only the moment in which each blow falls, in the colour of its energy. */
export const drawBlows = (ctx: CanvasRenderingContext2D, blows: readonly Blow[], soft: boolean, lite: boolean): void => {
  ctx.save();
  ctx.lineCap = "round";
  for (const { shape, energy, inMs, holdMs } of blows) {
    if (inMs > 0) continue;
    const age = -inMs, fade = age < holdMs ? 1 : Math.max(0, 1 - (age - holdMs) / 240), color = toneOf(energy), alpha = fade * (soft ? 0.55 : 0.92);
    if (fade <= 0) continue;
    ctx.strokeStyle = color;
    if (shape.kind === "DISC") {
      if (!lite) drawGlow(ctx, shape.x, shape.y, shape.reach * 1.5, color, alpha * 0.75);
      ctx.globalAlpha = alpha * 0.32;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(shape.x, shape.y, shape.reach, 0, TURN); ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 5 * fade + 1;
      ctx.beginPath(); ctx.arc(shape.x, shape.y, shape.reach * (0.7 + 0.3 * Math.min(1, age / 90)), 0, TURN); ctx.stroke();
    } else if (shape.kind === "RING") {
      ctx.globalAlpha = alpha * 0.42;
      ctx.lineWidth = shape.half * 2;
      ctx.beginPath(); ctx.arc(shape.x, shape.y, shape.reach, 0, TURN); ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4;
      ctx.stroke();
    } else {
      const x = shape.x + Math.cos(shape.angle) * shape.reach, y = shape.y + Math.sin(shape.angle) * shape.reach;
      ctx.globalAlpha = alpha * 0.4;
      ctx.lineWidth = shape.half * 2;
      ctx.beginPath(); ctx.moveTo(shape.x, shape.y); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(3, shape.half * 0.55);
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.strokeStyle = color;
    }
  }
  ctx.restore();
};

/** The energies you left out, dark, around whoever took them. The ones that speak now light up. */
export const drawReflections = (ctx: CanvasRenderingContext2D, boss: Enemy, state: ReverseState, time: number, still: boolean, lite: boolean): void => {
  const figure = figureOf("orbi"), reach = boss.size * figureOf("boss") * 1.62;
  state.energies.forEach((energy, index) => {
    const turn = index / state.energies.length * TURN - (still ? 0.6 : time * 0.0007), speaks = state.speaking.includes(energy), color = toneOf(energy);
    const x = boss.x + Math.cos(turn) * reach, y = boss.y + Math.sin(turn) * reach;
    ctx.save();
    ctx.translate(x, y);
    // Upside down and the wrong way round: a reflection.
    ctx.scale(-figure * 1.2, -figure * 1.2);
    if (speaks) drawGlow(ctx, 0, 0, lite ? 24 : 40, color, 0.85);
    ctx.globalAlpha = speaks ? 1 : 0.6;
    if (lite) drawForgedOrbiCore(ctx, energy, 13);
    else drawForgedOrbi(ctx, { x: 0, y: 0, targetX: 0, targetY: 0, color, energyId: energy, evolutionStage: 3, flashTicks: 0 }, index, time, 0);
    ctx.globalAlpha = speaks ? 0.12 : 0.58;
    ctx.fillStyle = "#0b0720";
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, TURN); ctx.fill();
    ctx.restore();
  });
};

const word = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void => {
  ctx.font = `800 ${size}px ${FACE}`;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(3,7,18,0.88)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};
/** The beat closes on it like a circle that arrives; four lights count the bar; and the stolen instruments wait. */
export const drawOrchestra = (
  ctx: CanvasRenderingContext2D, boss: Enemy, state: CacophonyState, swarm: readonly OrbiMember[], time: number, options: { language: "es" | "en"; compact: boolean; soft: boolean; lite: boolean },
): void => {
  const share = beatShare(state), size = boss.size * figureOf("boss"), playing = state.exposedMs <= 0, tone = playing ? "#ff8fd6" : "#8affc1";
  ctx.save();
  ctx.strokeStyle = tone;
  ctx.globalAlpha = (0.15 + 0.7 * share) * (options.soft ? 0.7 : 1);
  ctx.lineWidth = 2 + 3 * share;
  ctx.beginPath(); ctx.arc(boss.x, boss.y, size * 1.34 + (1 - share) * 92, 0, TURN); ctx.stroke();
  if (share < 0.22 && !options.soft && !options.lite) drawGlow(ctx, boss.x, boss.y, size * 2.1, tone, 0.5 * (1 - share / 0.22));
  ctx.globalAlpha = 1;
  const now = beatInBar(state);
  for (let light = 0; light < BAR; light += 1) {
    const x = boss.x + (light - 1.5) * 21, y = boss.y + size * 1.52, lit = light === now, r = lit ? 7 - 2.4 * share : 3.6;
    if (lit && !options.lite) drawGlow(ctx, x, y, 20, tone, 0.9 - 0.5 * share);
    ctx.fillStyle = lit ? "#ffffff" : "#8c7aa6";
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
  }
  // Whoever was robbed flies in the dark, with a rest above: it is not firing.
  for (const { x, y, energyId } of swarm) {
    if (!isMute(state, energyId)) continue;
    ctx.fillStyle = "rgba(10,7,30,0.58)";
    ctx.beginPath(); ctx.arc(x, y, 12 * figureOf("orbi"), 0, TURN); ctx.fill();
    ctx.strokeStyle = "#ff8fd6";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x - 5, y - 25); ctx.lineTo(x + 4, y - 20); ctx.lineTo(x - 4, y - 15); ctx.lineTo(x + 5, y - 10); ctx.stroke();
  }
  const ready = loose(state);
  for (const one of heldParts(state)) {
    const color = toneOf(one.energy), here = one.flyMs <= 0, bounce = here ? 1 + 0.16 * Math.max(0, 1 - share * 3) : 0.8 + 0.2 * (1 - one.flyMs / FLY_MS);
    // What it was tied with.
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "#ff8fd6";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(boss.x, boss.y);
    const mx = (boss.x + one.x) / 2 + Math.sin(time * 0.02) * 7 * (1 - share), my = (boss.y + one.y) / 2 + Math.cos(time * 0.023) * 7 * (1 - share);
    ctx.quadraticCurveTo(mx, my, one.x, one.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (!options.lite) drawGlow(ctx, one.x, one.y, 34 * bounce, color, 0.75);
    ctx.save();
    ctx.translate(one.x, one.y);
    ctx.scale(bounce, bounce);
    drawForgedOrbiCore(ctx, one.energy, 14 * figureOf("orbi"));
    // A stem and a flag: whatever its energy is, it is a note.
    ctx.strokeStyle = "#fff4d6";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(13, -4); ctx.lineTo(13, -33); ctx.quadraticCurveTo(24, -30, 24, -17); ctx.stroke();
    ctx.restore();
    if (here && ready > 0 && ready < 1) {
      // It is letting go: when the ring closes, it can be taken.
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = "#fff4d6";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(one.x, one.y, TAKE_REACH, -Math.PI / 2, -Math.PI / 2 + TURN * ready); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (here && ready >= 1) {
      ctx.globalAlpha = 0.5 + 0.4 * (1 - share);
      ctx.strokeStyle = "#fff4d6";
      ctx.lineWidth = 1.8;
      ctx.setLineDash(options.lite ? [] : [4, 6]);
      ctx.beginPath(); ctx.arc(one.x, one.y, TAKE_REACH, 0, TURN); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (state.recovered < 2) word(ctx, options.language === "es" ? "Tócalo" : "Touch it", one.x, one.y + TAKE_REACH + 16, options.compact ? 14 : 12.5, "#fff4d6");
    }
  }
  ctx.restore();
};
