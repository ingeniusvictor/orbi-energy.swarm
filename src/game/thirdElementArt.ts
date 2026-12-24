import { ENERGY_REACTIONS } from "./energyReactions";
import { drawGlow, getForgedArt, getTintedCell } from "./forgedArt";
import { drawForgedOrbi } from "./forgedOrbis";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import {
  CLOUD_BIRTH_MS, CLOUD_REACH, METEOR_FALL_MS, THIRD_BY_ID, type ActiveChain, type ReactionCloud,
  type ThirdElement, type ThirdElementId, type ThirdState,
} from "./thirdElement";
import { writeSwarmNotice } from "./swarmAnatomyArt";
import type { OrbiEnergyId } from "./types";
import { LAW_CELLS } from "./worldLawArt";

const TURN = Math.PI * 2;
/** Cells of public/assets/forged/clouds.webp, painted by art/blender/clouds.py. */
export const CLOUD_CELLS = { loose: 0, torn: 1, spiral: 2, front: 3 } as const;
const CELL = 256;

/** One of the small nebulae, in the colour of what made it. */
export const drawNebula = (
  ctx: CanvasRenderingContext2D, cell: keyof typeof CLOUD_CELLS, color: string,
  x: number, y: number, size: number, turn: number, alpha: number,
): void => {
  const art = getTintedCell("clouds", [CLOUD_CELLS[cell] * CELL, 0, CELL, CELL], color, 1, "multiply");
  if (!art) { drawGlow(ctx, x, y, size * 0.45, color, alpha * 0.7); return; }
  ctx.save();
  ctx.globalAlpha *= alpha;
  // Screen and not plain addition: over a bright world it glows without burning to white.
  ctx.globalCompositeOperation = "screen";
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.drawImage(art, -size / 2, -size / 2, size, size);
  ctx.restore();
};

const law = (
  ctx: CanvasRenderingContext2D, cell: keyof typeof LAW_CELLS, x: number, y: number, size: number, turn: number,
) => {
  const art = getForgedArt("laws");
  if (!art) return;
  const [sx, sy, sw, sh] = LAW_CELLS[cell];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.drawImage(art, sx, sy, sw, sh, -size / 2, -size * sh / sw / 2, size, size * sh / sw);
  ctx.restore();
};

const ring = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) => {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, radius), 0, TURN);
  ctx.stroke();
};

/** A bolt that breaks in the same places while it lasts, so it never flickers. */
const bolt = (
  ctx: CanvasRenderingContext2D, from: { x: number; y: number }, to: { x: number; y: number }, seed: number,
) => {
  const dx = to.x - from.x, dy = to.y - from.y;
  const long = Math.hypot(dx, dy) || 1;
  const steps = Math.max(3, Math.round(long / 34));
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  for (let step = 1; step < steps; step += 1) {
    const aside = Math.sin(seed * 7.1 + step * 12.9) * 15;
    ctx.lineTo(from.x + dx * step / steps - dy / long * aside, from.y + dy * step / steps + dx / long * aside);
  }
  ctx.lineTo(to.x, to.y);
};

const wanted = (energyId: OrbiEnergyId) => ({
  energyId, color: getCollectibleEnergyDefinition(energyId).color, evolutionStage: 1 as const,
  flashTicks: 0, x: 0, y: 0, targetX: 0, targetY: 0,
});

const drawCloud = (ctx: CanvasRenderingContext2D, cloud: ReactionCloud, time: number, lite: boolean) => {
  const left = cloud.lifeMs - cloud.ageMs;
  const life = Math.min(1, cloud.ageMs / CLOUD_BIRTH_MS, left / 700);
  const { x, y, color } = cloud;
  const size = CLOUD_REACH * 2.7 * (0.72 + 0.28 * life);
  drawNebula(ctx, "loose", color, x, y, size, time * 0.00022, 0.95 * life);
  if (!lite) drawNebula(ctx, "torn", color, x, y, size * 0.86, -time * 0.00031, 0.7 * life);
  // The energy it longs for appears inside it like a memory, and the ring runs out.
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.75 * life;
  ctx.beginPath();
  ctx.arc(x, y, 25, -Math.PI / 2, -Math.PI / 2 + TURN * Math.max(0, left / cloud.lifeMs));
  ctx.stroke();
  cloud.waits.slice(0, 2).forEach((energyId, index, all) => {
    const guest = wanted(energyId);
    const aside = (index - (all.length - 1) / 2) * 27;
    const beat = 0.5 + 0.5 * Math.sin(time * 0.007 + index * 2);
    drawGlow(ctx, x + aside, y, 26, guest.color, (0.5 + 0.4 * beat) * life);
    ctx.save();
    ctx.globalAlpha = (0.62 + 0.3 * beat) * life;
    ctx.translate(x + aside, y);
    drawForgedOrbi(ctx, guest, index, time, 0);
    ctx.restore();
  });
  ctx.restore();
};

type Painter = (
  ctx: CanvasRenderingContext2D, item: ActiveChain, color: string, share: number, time: number, lite: boolean, flash: number,
) => void;
const fadeOut = (share: number) => Math.max(0, 1 - share);

const PAINT: Readonly<Record<ThirdElementId, Painter>> = {
  STAR_STORM: (ctx, item, color, share, time, _lite, flash) => {
    drawNebula(ctx, "torn", color, item.x, item.y, 260, time * 0.0006, 0.95 * Math.min(1, 2 * fadeOut(share)));
    drawGlow(ctx, item.x, item.y, 110, color, 0.7 * fadeOut(share));
    item.marks.forEach((hit, index) => {
      const old = (item.ageMs - hit.atMs) / 340;
      if (old > 1) return;
      ctx.globalAlpha = 1 - old;
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      bolt(ctx, item, hit, index + 1);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      drawGlow(ctx, hit.x, hit.y, 54, "#ffffff", 0.9 * flash);
    });
  },
  DRIFTING_CLOUD: (ctx, item, color, share, time, lite) => {
    const alpha = Math.min(1, share * 12, fadeOut(share) * 6);
    drawNebula(ctx, "spiral", color, item.x, item.y, 238, -time * 0.0018, alpha);
    if (!lite) drawNebula(ctx, "loose", "#ffffff", item.x, item.y, 180, time * 0.0009, 0.5 * alpha);
  },
  PLASMA_RAIL: (ctx, item, color, share) => {
    const alpha = fadeOut(share);
    const end = { x: item.x + Math.cos(item.angle) * 900, y: item.y + Math.sin(item.angle) * 900 };
    ctx.globalCompositeOperation = "lighter";
    for (const [width, strength, tone] of [[56, 0.2, color], [24, 0.45, color], [6, 1, "#fff7ed"]] as const) {
      ctx.globalAlpha = strength * alpha;
      ctx.lineWidth = width * (0.35 + 0.65 * alpha);
      ctx.strokeStyle = tone;
      ctx.beginPath();
      ctx.moveTo(item.x, item.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    drawGlow(ctx, item.x, item.y, 70, color, alpha);
  },
  GEYSER: (ctx, item, color, share, time) => {
    const grow = 1 - (1 - share) ** 3;
    drawNebula(ctx, "front", color, item.x, item.y, 130 + 400 * grow, time * 0.0006, fadeOut(share));
    drawNebula(ctx, "loose", "#ffffff", item.x, item.y, 80 + 250 * grow, -time * 0.0008, 0.7 * fadeOut(share));
  },
  SOLAR_WIND: (ctx, item, color, share, time) => {
    const front = Math.min(1, item.ageMs / 600) * 330;
    drawNebula(ctx, "front", color, item.x, item.y, front * 2.6, time * 0.0004, 0.8 * fadeOut(share));
    ctx.strokeStyle = "#ffffff";
    ctx.globalAlpha = 0.5 * fadeOut(share);
    ctx.lineWidth = 2;
    ring(ctx, item.x, item.y, front);
  },
  HEAVY_WATER: (ctx, item, color, share, time) => {
    const beat = (item.ageMs % 560) / 560;
    drawGlow(ctx, item.x, item.y, 80, color, 0.8 * fadeOut(share));
    drawNebula(ctx, "front", color, item.x, item.y, 60 + 250 * beat, time * 0.0005, 1 - beat);
    ctx.strokeStyle = "#f7fee7";
    ctx.lineWidth = 2;
    for (let orbit = 0; orbit < 3; orbit += 1) {
      ctx.globalAlpha = 0.6 * fadeOut(share);
      ctx.beginPath();
      ctx.ellipse(item.x, item.y, 46, 15, orbit * Math.PI / 3 + time * 0.001, 0, TURN);
      ctx.stroke();
    }
  },
  HYDROGEN_FLARE: (ctx, item, color, share, time, _lite, flash) => {
    const grow = 1 - (1 - share) ** 3;
    drawGlow(ctx, item.x, item.y, 90 + 130 * grow, "#fff7ed", fadeOut(share) * flash);
    drawNebula(ctx, "torn", color, item.x, item.y, 120 + 230 * grow, time * 0.001, Math.min(1, 1.6 * fadeOut(share)));
    drawNebula(ctx, "front", "#fb923c", item.x, item.y, 90 + 260 * grow, -time * 0.0007, fadeOut(share));
  },
  LIGHT_FAN: (ctx, item, color, share) => {
    drawGlow(ctx, item.x, item.y, 60 + 80 * share, color, fadeOut(share));
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.8 * fadeOut(share);
    ctx.beginPath();
    for (let ray = 0; ray < 10; ray += 1) {
      const angle = item.angle + ray / 10 * TURN;
      const from = 16 + 60 * share, to = from + 44;
      ctx.moveTo(item.x + Math.cos(angle) * from, item.y + Math.sin(angle) * from);
      ctx.lineTo(item.x + Math.cos(angle) * to, item.y + Math.sin(angle) * to);
    }
    ctx.stroke();
  },
  SINGULARITY: (ctx, item, color, _share, time, _lite, flash) => {
    if (item.ageMs < 1_900) {
      const grow = Math.min(1, item.ageMs / 420);
      drawNebula(ctx, "spiral", color, item.x, item.y, 400 * grow, -time * 0.003, 0.9 * grow);
      law(ctx, "hole", item.x, item.y, 132 * grow * (1 + 0.03 * Math.sin(time * 0.02)), time * 0.0009);
      return;
    }
    const burst = Math.min(1, (item.ageMs - 1_900) / 300);
    drawGlow(ctx, item.x, item.y, 80 + 140 * burst, "#ffffff", (1 - burst) * flash);
    drawNebula(ctx, "front", color, item.x, item.y, 80 + 260 * burst, time * 0.001, 1 - burst);
  },
  AURORA: (ctx, item, color, share, time, lite) => {
    const alpha = Math.min(1, share * 6, fadeOut(share) * 4);
    ctx.globalCompositeOperation = "lighter";
    for (let veil = 0; veil < (lite ? 2 : 4); veil += 1) {
      const top = item.y - 120 + veil * 66;
      const light = ctx.createLinearGradient(0, top - 58, 0, top + 58);
      const tone = veil % 2 ? "94,234,212" : "165,180,252";
      light.addColorStop(0, `rgba(${tone},0)`);
      light.addColorStop(0.7, `rgba(${tone},0.42)`);
      light.addColorStop(1, `rgba(${tone},0)`);
      ctx.fillStyle = light;
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      const wide = 270 - Math.abs(veil - 1.5) * 34;
      // A curtain that is widest in the middle and closes at both ends.
      for (let step = 0; step <= 32; step += 1) {
        const along = step <= 16 ? step / 16 : (32 - step) / 16;
        const wave = Math.sin(along * 9 + time * 0.0022 + veil * 1.7) * 17;
        const tall = 54 * Math.sin(along * Math.PI) ** 0.7 * (step <= 16 ? -1 : 1);
        ctx.lineTo(item.x - wide + along * wide * 2, top + tall + wave);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    drawGlow(ctx, item.x, item.y, 210, color, 0.3 * alpha);
  },
  METEOR_RAIN: (ctx, item, color, _share, time) => {
    for (const fall of item.marks) {
      if (fall.atMs < 0) {
        const old = (item.ageMs + fall.atMs) / 320;
        if (old < 1) drawNebula(ctx, "front", color, fall.x, fall.y, 40 + 110 * old, 0, 1 - old);
        continue;
      }
      const near = Math.min(1, (item.ageMs - fall.atMs) / METEOR_FALL_MS);
      ctx.globalAlpha = 0.35 + 0.5 * near;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ring(ctx, fall.x, fall.y, 58 * (1.35 - 0.35 * near));
      ctx.globalAlpha = 1;
      const px = fall.x + (1 - near) * 150, py = fall.y - (1 - near) * 330;
      for (let puff = 1; puff < 5; puff += 1) drawGlow(ctx, px + puff * 9, py - puff * 20, 26 - puff * 4, "#fb923c", 0.8);
      law(ctx, "meteor", px, py, 62, time * 0.004);
    }
  },
  SHOCK_FRONT: (ctx, item, color, share, time) => {
    for (let wave = 1; wave <= item.beats; wave += 1) {
      const old = Math.min(1, (item.ageMs - (wave - 1) * 190) / 420);
      drawNebula(ctx, "front", color, item.x, item.y, (60 + wave * 48) * 2.5 * (0.75 + 0.25 * old), time * 0.0005 * wave, (1 - old) * 0.6);
    }
    drawGlow(ctx, item.x, item.y, 60, color, fadeOut(share));
  },
  COLD_LASER: (ctx, item, color, share, time) => {
    drawNebula(ctx, "spiral", color, item.x, item.y, 120, -time * 0.004, Math.min(1, fadeOut(share) * 5));
    const aim = item.marks[0];
    if (!aim) return;
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    const pulse = 0.85 + 0.15 * Math.sin(time * 0.03);
    for (const [width, strength, tone] of [[18, 0.2, color], [8, 0.5, color], [2.6, 1, "#ffffff"]] as const) {
      ctx.globalAlpha = strength * Math.min(1, fadeOut(share) * 5);
      ctx.lineWidth = width * pulse;
      ctx.strokeStyle = tone;
      ctx.beginPath();
      ctx.moveTo(item.x, item.y);
      ctx.lineTo(aim.x, aim.y);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    drawGlow(ctx, aim.x, aim.y, 40, "#e0f2fe", 0.95);
  },
};

interface View { left: number; top: number; right: number; bottom: number }

/** Nebulae and chains: under the actors, over the world. */
export const drawThirdElement = (
  ctx: CanvasRenderingContext2D, state: ThirdState, view: View, time: number, lite: boolean, calm: boolean,
): void => {
  if (state.clouds.length + state.chains.length === 0) return;
  ctx.save();
  for (const cloud of state.clouds) {
    if (cloud.x < view.left - 140 || cloud.x > view.right + 140 ||
      cloud.y < view.top - 140 || cloud.y > view.bottom + 140) continue;
    drawCloud(ctx, cloud, time, lite);
  }
  for (const item of state.chains) {
    const { color, lifeMs } = THIRD_BY_ID.get(item.id)!;
    ctx.save();
    PAINT[item.id](ctx, item, color, Math.min(1, Math.max(0, item.ageMs / lifeMs)), time, lite, calm ? 0.3 : 1);
    ctx.restore();
  }
  ctx.restore();
};

/** Either a nebula that is waiting for someone, or the chain that has just been found. */
export interface ThirdNotice { chain: ThirdElement; found: boolean; ageMs: number }
export const THIRD_NOTICE_MS = 3_600;

export const drawThirdNotice = (
  ctx: CanvasRenderingContext2D, { chain, found, ageMs }: ThirdNotice, view: View,
  language: "es" | "en", compact: boolean,
): void => {
  const es = language === "es";
  const reaction = ENERGY_REACTIONS.find(({ id }) => id === chain.from)!.name[language];
  writeSwarmNotice(ctx, view, compact, ageMs, THIRD_NOTICE_MS,
    found ? `${reaction} + ${chain.with} · ${chain.name[language].toUpperCase()}`
      : es ? "LA NEBULOSA ESPERA UNA TERCERA ENERGÍA" : "THE NEBULA AWAITS A THIRD ENERGY",
    found ? chain.effect[language]
      : es ? `Pasa por ella con ${chain.with} antes de que se apague` : `Cross it with ${chain.with} before it fades`,
    found ? chain.color : "#e0e7ff");
};
