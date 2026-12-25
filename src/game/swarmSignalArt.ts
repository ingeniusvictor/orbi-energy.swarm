import { drawGlow } from "./forgedArt";
import { getCollectibleEnergyDefinition } from "./orbiEnergyCanon";
import { writeSwarmNotice } from "./swarmAnatomyArt";
import { CALLINGS, SIGNAL_LIFE_MS, VEIL_REACH, type SignalState } from "./swarmSignal";
import { drawNebula } from "./thirdElementArt";
import type { OrbiEnergyId } from "./types";

interface Point { x: number; y: number }
interface View { left: number; top: number; right: number; bottom: number }
const TURN = Math.PI * 2;

/** The mark in space: a small beacon, what it asks for, and the thread that joins it to ENERGY. */
export const drawSignal = (
  ctx: CanvasRenderingContext2D, state: SignalState, pilot: Point,
  members: readonly (Point & { id: string; energyId?: OrbiEnergyId })[],
  language: "es" | "en", compact: boolean, time: number, lite: boolean,
): void => {
  const { mark } = state;
  for (const item of state.carried) {
    drawGlow(ctx, item.x, item.y, 24, CALLINGS.FETCH.color, 0.7);
  }
  if (!mark) return;
  const { color, verb } = CALLINGS[mark.calling];
  const left = Math.max(0, 1 - mark.ageMs / SIGNAL_LIFE_MS);
  const life = Math.min(1, mark.ageMs / 160, left * 8);
  const { x, y } = mark;
  ctx.save();
  // The thread: beads of light, never a solid line that could look like a wall.
  const gap = Math.hypot(x - pilot.x, y - pilot.y);
  const beads = Math.min(lite ? 7 : 14, Math.floor(gap / 26));
  for (let bead = 1; bead < beads; bead += 1) {
    const t = (bead + (time * 0.0016) % 1) / beads;
    drawGlow(ctx, pilot.x + (x - pilot.x) * t, pilot.y + (y - pilot.y) * t, 6, color, 0.65 * life);
  }
  if (mark.calling === "COVER") {
    drawNebula(ctx, "front", color, x, y, VEIL_REACH * 2.7, time * 0.0005, 0.6 * life);
    drawNebula(ctx, "loose", color, x, y, VEIL_REACH * 1.9, -time * 0.0004, 0.45 * life);
  } else drawNebula(ctx, "spiral", color, x, y, 132, -time * 0.0021, 0.5 * life);
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.9 * life;
  ctx.beginPath();
  ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + TURN * left);
  ctx.stroke();
  const open = 30 + 34 * (1 - Math.min(1, mark.ageMs / 260));
  ctx.lineWidth = 2;
  for (let corner = 0; corner < 4; corner += 1) {
    const angle = corner * TURN / 4 + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(x, y, open + 9, angle - 0.26, angle + 0.26);
    ctx.stroke();
  }
  for (const member of members) {
    if (!member.energyId || !state.crew.includes(member.id)) continue;
    drawGlow(ctx, member.x, member.y, 24, getCollectibleEnergyDefinition(member.energyId).color, 0.8 * life);
  }
  const size = compact ? 1.2 : 1;
  ctx.globalAlpha = life;
  ctx.textAlign = "center";
  ctx.font = `900 ${13.5 * size}px Inter, system-ui, sans-serif`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "rgba(3,7,18,0.9)";
  ctx.strokeText(verb[language], x, y + 60);
  ctx.fillStyle = color;
  ctx.fillText(verb[language], x, y + 60);
  ctx.restore();
};

export const SIGNAL_NOTICE_MS = 6_000;
/** Shown until the pilot gives the first signal of its life. */
export const drawSignalNotice = (
  ctx: CanvasRenderingContext2D, view: View, language: "es" | "en", compact: boolean, touch: boolean, ageMs: number,
): void => {
  const es = language === "es";
  writeSwarmNotice(ctx, view, compact, ageMs, SIGNAL_NOTICE_MS,
    es ? touch ? "Toca el espacio y tus ORBI irán" : "Clic derecho y tus ORBI irán"
      : touch ? "Tap space and your ORBI will go" : "Right-click and your ORBI will go",
    es ? "Un enemigo, una estrella, unos cristales: cada energía sabe qué hacer ahí"
      : "A foe, a star, some crystals: each energy knows what to do there", "#fde68a");
};
